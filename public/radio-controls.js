import { radioSound } from "./radio-sound.js";

/** Exact radio IDs travel with every tap; a changed selection never redirects a stale action. */
export class RadioControls {
  constructor() { this.view = undefined; this.connected = false; this.fresh = false; this.busy = false; }
  connection(connected) { if (connected !== this.connected || !connected) this.fresh = false; this.connected = connected; }
  update(view) { this.view = view; this.fresh = true; this.busy = false; }
  selected() { return this.view?.sets.find(r => r.id === this.view.selected); }
  blocked() { return !this.connected || !this.fresh || this.busy || !this.view?.canAct; }
  allowed(action, value = "", now = Date.now()) {
    if (this.blocked()) return false;
    if (action === "select") return this.view.sets.some(r => r.id === value);
    const r = this.selected(); if (!r) return false;
    if (action === "tune") return /^\d+$/.test(String(value)) && Number(value) >= 1 && Number(value) <= r.channels && Number(value) !== r.channel;
    if (action === "on") return !r.on && r.charge > 0;
    if (action === "off") return r.on;
    if (action === "battery") return r.canReplaceBattery;
    if (action === "power") return r.canTransmit && ["low", "high"].includes(value) && value !== r.power;
    if (action === "listen" || action === "scan") return r.on && r.charge > 0 && (action !== "scan" || now >= (this.view.scanReadyAt ?? 0));
    if (action === "say") return r.canTransmit && r.on && r.charge >= Math.max(1, Math.ceil(r.watts / 2))
      && now >= this.view.readyAt && value.trim().length > 0 && value.trim().length <= 280;
    return false;
  }
  command(action, value = "", now = Date.now()) {
    if (!this.allowed(action, value, now)) return;
    const r = action === "select" ? this.view.sets.find(r => r.id === value) : this.selected();
    this.busy = true;
    return { line: `radio #${r.id}${action === "select" ? "" : ` ${action}${value !== "" ? ` ${String(value).trim()}` : ""}`}`,
      label: action === "select" ? `Select ${r.name}` : `${r.name}: ${action}${value !== "" ? ` ${String(value).trim()}` : ""}` };
  }
}

const bareName = name => { const bare = name.replace(/^(a|an|the|some) /i, ""); return bare[0].toUpperCase() + bare.slice(1); };
export function signalAge(at, now = Date.now()) {
  const seconds = Math.max(0, Math.floor((now - at) / 1000));
  return seconds < 60 ? "just now" : `${Math.floor(seconds / 60)}m ago`;
}

const span = (first, count) => Array.from({ length: count }, (_, i) => (first + i * .025).toFixed(4));
const CB = "26.965 26.975 26.985 27.005 27.015 27.025 27.035 27.055 27.065 27.075 27.085 27.105 27.115 27.125 27.135 27.155 27.165 27.175 27.185 27.205 27.215 27.225 27.255 27.235 27.245 27.265 27.275 27.285 27.295 27.305 27.315 27.325 27.335 27.345 27.355 27.365 27.375 27.385 27.395 27.405".split(" ");
const FREQUENCIES = {
  "FRS/GMRS": [...span(462.5625, 7), ...span(467.5625, 7), ...span(462.55, 8)],
  CB, weather: ["162.550", "162.400", "162.475", "162.425", "162.450", "162.500", "162.525"],
};
/** The real frequency of a channel. Ham sets hold their own presets, so they show a memory number instead. */
export const channelFrequency = (band, channel) => FREQUENCIES[band]?.[channel - 1] ?? `M-${String(channel).padStart(2, "0")}`;
/** Which casing a set wears. */
const LOOKS = { frs_radio: "frs", gmrs_radio: "gmrs", ham_handheld: "vhf", ham_field_radio: "field", cb_radio: "cb", weather_radio: "weather" };
const BAND_LOOKS = { "ham VHF": "vhf", "ham HF": "field", CB: "cb", weather: "weather" };
const SEGMENTS = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"];
const METER = 8, RX_MS = 6000, TX_MS = 2500, NOTE_MS = 6000;

/** The radio itself: a lit display, a channel knob, and the messages actually heard. */
export function mountRadioControls(root, send, opener) {
  const state = new RadioControls();
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const button = (text, cls = "") => { const b = el("button", cls, text); b.type = "button"; return b; };
  const options = (select, rows) => select.replaceChildren(...rows.map(([value, text]) => { const o = el("option", "", text); o.value = value; return o; }));
  let open = localStorage.getItem("rebuild.radioOpen") === "1", sentAt, scanning, scanTimer, scanTimeout, scanNotice = "", dispatching = false;
  let tuning, tuneTimer, tuneTimeout;
  const TUNE_DELAY = 150;
  let muted = localStorage.getItem("rebuild.radioMuted") === "1";
  const play = radioSound(() => muted);
  // Lights are timed against this clock and settle on the next refresh, so they need no timers of their own.
  let rx, txUntil = 0, txId, note, heardAt = new Map();
  const shell = el("div", "radio-shell"), head = el("div", "radio-head"), led = el("i", "radio-led"), name = el("div", "radio-name"), title = el("strong"), radios = el("select"), status = el("span", "radio-status"), toggle = button("Pwr", "radio-power");
  const headActions = el("div", "radio-head-actions"), speaker = button("", "radio-speaker"), grille = el("i", "radio-grille");
  radios.setAttribute("aria-label", "Radio"); status.setAttribute("role", "status");
  for (const n of [led, grille]) n.setAttribute("aria-hidden", "true");
  name.append(title, radios); headActions.append(speaker, toggle); head.append(led, name, grille, headActions, status);
  const readout = el("div", "radio-readout"), lcd = el("div", "radio-lcd"), top = el("div", "radio-lcd-top"), band = el("span"), powerText = el("span"), batteryBox = el("span", "radio-battery"), charge = el("span"), gauge = el("i", "radio-cell"), fill = el("b");
  gauge.append(fill); batteryBox.append(gauge, charge); top.append(band, powerText, batteryBox);
  const main = el("div", "radio-lcd-main"), channelLabel = el("label", "radio-channel"), digits = el("span", "radio-digits"), channel = el("input"), side = el("div", "radio-lcd-side"), frequency = el("span", "radio-frequency"), meter = el("div", "radio-meter");
  const segments = [0, 1].map(() => { const digit = el("span"), parts = [..."abcdefg"].map(k => el("i", k)); digit.append(...parts); digits.append(digit); return parts; });
  digits.setAttribute("aria-hidden", "true");
  channel.type = "number"; channel.inputMode = "numeric"; channel.min = "1"; channel.step = "1"; channel.setAttribute("aria-label", "Channel");
  channelLabel.append(el("small", "", "CH"), digits, channel);
  const bars = Array.from({ length: METER }, () => el("i")); meter.append(...bars); meter.setAttribute("role", "img");
  const mode = el("span", "radio-mode"), sideTop = el("div"); sideTop.append(frequency, mode); side.append(sideTop, meter); main.append(channelLabel, side);
  const ticker = el("p", "radio-ticker"), dial = el("div", "radio-dial"), needle = el("b"), scale = el("div"); dial.append(scale, needle); dial.setAttribute("aria-hidden", "true");
  lcd.append(top, main, ticker, dial);
  const tuner = el("div", "radio-tuner"), knob = el("div", "radio-knob"), cap = el("i"), previous = button("−", "radio-step"), next = button("+", "radio-step");
  knob.append(cap); knob.setAttribute("role", "slider"); knob.setAttribute("aria-label", "Channel knob"); knob.setAttribute("aria-valuemin", "1");
  previous.setAttribute("aria-label", "Previous channel"); next.setAttribute("aria-label", "Next channel");
  tuner.append(knob, previous, next);
  const tuneHint = el("small", "radio-tune-hint");
  tuneHint.id = `${root.id || "radio"}-tune-hint`; tuneHint.setAttribute("role", "status"); tuneHint.hidden = true; channel.setAttribute("aria-describedby", tuneHint.id);
  readout.append(lcd, tuner, tuneHint);
  const keys = el("div", "radio-keys"), powerField = el("div", "radio-power-field"), low = button("Low"), high = button("High"), scan = button("Scan", "radio-scan"), listen = button("Listen"), battery = button("Replace battery", "radio-small");
  powerField.setAttribute("role", "group"); powerField.setAttribute("aria-label", "Transmit power");
  low.setAttribute("aria-label", "Low transmit power"); high.setAttribute("aria-label", "High transmit power");
  scan.setAttribute("aria-label", "Scan channels"); powerField.append(low, high); keys.append(powerField, scan, listen);
  const activity = el("section", "radio-activity"), scanStatus = el("p", "radio-hint"), signals = el("div", "radio-signals");
  scanStatus.setAttribute("role", "status"); activity.append(scanStatus, signals);
  const traffic = el("details", "radio-traffic"), trafficSummary = el("summary"), trafficCount = el("span", "radio-traffic-count");
  trafficSummary.append(el("span", "", "Traffic"), trafficCount);
  trafficCount.setAttribute("role", "status");
  const history = el("section", "radio-history"), inbox = el("div", "radio-inbox"); history.append(inbox);
  const form = el("form", "radio-compose"), message = el("input"), transmit = el("button", "radio-transmit", "Talk"), composeHint = el("small", "radio-hint");
  message.type = "text"; message.maxLength = 280; message.autocomplete = "off"; message.enterKeyHint = "send"; message.setAttribute("aria-label", "Radio message");
  transmit.type = "submit"; form.append(message, transmit, composeHint);
  traffic.append(trafficSummary, activity, history);
  shell.append(head, readout, keys, form, traffic); root.replaceChildren(shell);
  let turned = 0, turnedTo, dialKey = "", batteryHome;
  const detent = () => Math.max(15, Math.min(30, 360 / (state.selected()?.channels ?? 12)));
  const heardOn = ch => [...(state.view?.inbox ?? []), ...(state.view?.scan?.signals ?? [])].filter(x => x.channel === ch).sort((a, b) => b.at - a.at)[0];
  let radioKey = "", channelKey = "", signalKey = "", inboxKey = "";
  const clearTuneHint = () => { tuneHint.hidden = true; tuneHint.textContent = ""; channel.setAttribute("aria-invalid", "false"); };
  const canTune = () => !!state.selected() && state.connected && state.fresh && !!state.view?.canAct && !scanning && (!state.busy || !!tuning?.flight);
  const allowed = (action, value = "") => !tuning && state.allowed(action, value);
  const shownChannel = () => tuning?.target ?? state.selected()?.channel ?? 1;
  const render = () => {
    const view = state.view, r = state.selected(), now = Date.now();
    opener.hidden = !view?.sets.length; root.hidden = opener.hidden || !open;
    opener.setAttribute("aria-expanded", String(open)); opener.classList.toggle("ready", !!r?.on);
    opener.title = `${open ? "Hide" : "Show"} radio${r ? ` (${r.band} ${r.channel}, ${r.on ? "on" : "off"})` : ""}`; opener.setAttribute("aria-label", opener.title);
    if (root.hidden) return;
    const sending = now < txUntil && !!r?.on && txId === r.id, hearing = !!rx && now < rx.until && !!r?.on && rx.id === r.id && rx.channel === r.channel;
    root.classList.toggle("radio-is-on", !!r?.on); root.classList.toggle("radio-is-scanning", !!scanning);
    root.classList.toggle("radio-is-sending", sending); root.classList.toggle("radio-is-hearing", hearing);
    shell.dataset.look = LOOKS[r?.model] ?? BAND_LOOKS[r?.band] ?? "gmrs";
    const key = JSON.stringify([view.sets.map(x => [x.id, x.name]), !r]);
    if (key !== radioKey) { radioKey = key; options(radios, [...(r ? [] : [["", "Choose a radio"]]), ...view.sets.map(x => [x.id, bareName(x.name)])]); }
    const single = !!r && view.sets.length === 1;
    radios.hidden = single; title.hidden = !single; title.textContent = r ? bareName(r.name) : "";
    if (document.activeElement !== radios) radios.value = r?.id ?? "";
    radios.disabled = state.blocked() || !!tuning; toggle.hidden = readout.hidden = keys.hidden = !r;
    activity.hidden = !r || r.band === "weather"; scan.hidden = activity.hidden; form.hidden = !r?.canTransmit;
    traffic.hidden = !r || r.band === "weather" && !view.inbox?.length && !r.canReplaceBattery;
    history.hidden = !view.inbox?.length;
    const weak = r?.canTransmit && r.charge < Math.max(1, Math.ceil(r.watts / 2));
    status.textContent = !state.connected ? "Disconnected" : !view.canAct ? "Cannot operate right now" : scanning ? "Sweeping channels…" : tuning ? `Tuning to channel ${tuning.target}…` : !r ? "Choose a set to begin" : !r.on ? "Powered off" : sending ? "Transmitting" : "Receiver on";
    speaker.title = muted ? "Turn radio sound on" : "Mute radio sound"; speaker.setAttribute("aria-label", speaker.title); speaker.classList.toggle("muted", muted);
    if (!r) return;
    band.textContent = r.band; powerText.textContent = r.canTransmit ? `${r.power === "high" ? "HI" : "LO"} ${r.rangeKm}km` : "RX only";
    powerText.title = r.canTransmit ? `${r.watts} W. Range over open country` : "";
    charge.textContent = `${r.charge}%`; batteryBox.title = `Battery ${r.charge}%`; fill.style.width = `${r.charge}%`; batteryBox.classList.toggle("low", r.charge <= 20);
    battery.hidden = !r.canReplaceBattery;
    // A set that's running down keeps its battery catch where you can see it.
    const home = r.charge <= 20 ? keys : traffic;
    if (home !== batteryHome) { batteryHome = home; home.append(battery); }
    const shown = shownChannel(), nextKey = `${r.id}:${shown}:${r.channels}`;
    if (channelKey !== nextKey || document.activeElement !== channel && tuneHint.hidden) channel.value = String(shown);
    if (channelKey !== nextKey) { channelKey = nextKey; clearTuneHint(); }
    if (scanning) channel.value = String(scanning.display);
    drawDigits(); drawDial(r);
    const at = scanning?.display ?? shown, live = hearing ? rx.strength : 0;
    frequency.textContent = channelFrequency(r.band, at);
    if (turnedTo?.id === r.id && turnedTo.channels === r.channels) {
      let way = shown - turnedTo.channel; if (Math.abs(way) > r.channels / 2) way -= Math.sign(way) * r.channels;
      turned += way * detent();
    } else turned = (shown - 1) * detent();
    turnedTo = { id: r.id, channels: r.channels, channel: shown };
    cap.style.transform = `rotate(${turned}deg)`;
    knob.tabIndex = canTune() ? 0 : -1; knob.setAttribute("aria-disabled", String(!canTune()));
    knob.setAttribute("aria-valuemax", String(r.channels)); knob.setAttribute("aria-valuenow", String(shown)); knob.setAttribute("aria-valuetext", `Channel ${shown}`);
    const lit = !r.on ? 0 : sending ? (r.power === "high" ? METER : METER / 2) : Math.ceil(live / 100 * METER);
    bars.forEach((bar, i) => bar.classList.toggle("lit", i < lit));
    meter.setAttribute("aria-label", sending ? "Transmitting" : hearing ? `Signal ${Math.round(live)}%` : "No signal");
    mode.textContent = !r.on ? "" : sending ? "TX" : hearing ? "RX" : scanning ? "SCAN" : "";
    const last = !scanning && !sending ? heardOn(shown) : undefined;
    ticker.textContent = !state.connected ? "Disconnected" : !view.canAct ? "You can't work it right now" : !r.on ? (r.charge > 0 ? "" : "Battery flat")
      : sending ? "On the air" : hearing ? `${rx.from}: “${rx.text}”` : note && now < note.until ? note.text : last && now - last.at < 600_000 ? `${last.from}: “${last.text}”` : "";
    ticker.classList.toggle("stale", !hearing && !!last && !(note && now < note.until)); ticker.classList.toggle("scratchy", hearing && rx.quality === "scratchy");
    readout.setAttribute("aria-busy", String(!!scanning || !!tuning));
    channel.max = String(r.channels); channel.disabled = !canTune();
    previous.disabled = next.disabled = !canTune() || r.channels < 2;
    powerField.hidden = !r.canTransmit;
    for (const [control, level] of [[low, "low"], [high, "high"]]) {
      control.setAttribute("aria-pressed", String(r.power === level)); control.disabled = state.blocked() || !!tuning || !r.canTransmit;
    }
    toggle.setAttribute("aria-label", r.on ? "Power off" : "Power on"); toggle.title = r.on ? "Power off" : "Power on"; toggle.setAttribute("aria-pressed", String(r.on)); toggle.disabled = !allowed(r.on ? "off" : "on");
    listen.textContent = r.band === "weather" ? "Bulletin" : "Listen"; listen.disabled = !allowed("listen"); battery.disabled = !allowed("battery");
    scan.disabled = !allowed("scan"); activity.setAttribute("aria-busy", String(!!scanning));
    const result = view.scan;
    scanStatus.textContent = scanning ? "" : scanNotice || (result?.error ?? (!result ? "" : result.signals.length ? `Scanned ${signalAge(result.at, now)}` : "No recent signals reach here."));
    scanStatus.hidden = !scanStatus.textContent;
    const count = scanning ? "Scanning…" : scanNotice ? "Scan timed out" : result?.error ? "Scan unavailable" :
      [result ? `${result.signals.length} channel${result.signals.length === 1 ? "" : "s"}` : "Not scanned", view.inbox?.length ? `${view.inbox.length} received` : ""].filter(Boolean).join(" · ");
    if (trafficCount.textContent !== count) trafficCount.textContent = count;
    trafficCount.title = scanStatus.textContent;
    const resultKey = JSON.stringify([r.id, result, Math.floor(now / 60_000)]);
    if (signalKey !== resultKey) {
      signalKey = resultKey;
      signals.replaceChildren(...(result?.signals ?? []).map(x => {
        const b = button("", "radio-signal"), top = el("span", "radio-signal-top"), strength = el("span", `radio-quality ${x.quality}`, `${x.quality} · ${x.strength}%`);
        top.append(el("strong", "", `CH ${String(x.channel).padStart(2, "0")}`), strength, el("small", "", signalAge(x.at, now)));
        b.append(top, el("span", "radio-preview", `${x.from}: “${x.text}”`)); b.dataset.channel = String(x.channel);
        b.setAttribute("aria-label", `Tune channel ${x.channel}, ${x.quality} signal from ${x.from}`);
        b.addEventListener("click", () => act("tune", x.channel)); return b;
      }));
    }
    for (const b of signals.children) { b.disabled = !r.on || !canTune() || Number(b.dataset.channel) === shown; b.setAttribute("aria-pressed", String(Number(b.dataset.channel) === r.channel)); }
    const logKey = JSON.stringify([view.inbox, Math.floor(now / 60_000)]);
    if (inboxKey !== logKey) {
      inboxKey = logKey;
      inbox.replaceChildren(...(view.inbox ?? []).map(x => { const row = el("div", "radio-receipt"); row.append(el("small", "radio-caption", `CH ${x.channel} · ${x.from} · ${signalAge(x.at, now)}${x.quality === "scratchy" ? " · static" : ""}`), el("p", "", x.text)); return row; }));
    }
    message.disabled = !state.connected || !view.canAct; transmit.disabled = !allowed("say", message.value);
    message.placeholder = `Message on channel ${r.channel}…`;
    composeHint.textContent = weak ? (r.charge <= 0 ? "Battery flat." : r.power === "high" ? "Battery too low for high power." : "Battery too low to transmit.")
      : message.value.length > 220 ? `${message.value.length}/280` : "";
    composeHint.hidden = !composeHint.textContent;
  };
  function drawDigits() {
    const shown = /^\d{1,2}$/.test(channel.value) ? channel.value.padStart(2, "0") : "";
    segments.forEach((parts, i) => parts.forEach((part, k) => part.classList.toggle("lit", !!shown && SEGMENTS[shown[i]].includes("abcdefg"[k]))));
  }
  /** One tick a channel; the ones where somebody was heard stand up. */
  function drawDial(r) {
    const heard = [...(state.view?.scan?.signals ?? []), ...(state.view?.inbox ?? [])].map(x => x.channel), key = JSON.stringify([r.id, r.channels, heard]);
    if (key !== dialKey) { dialKey = key; scale.replaceChildren(...Array.from({ length: r.channels }, (_, i) => el("i", heard.includes(i + 1) ? "heard" : i % 5 === 4 || !i ? "major" : ""))); }
    needle.style.left = `${((scanning?.display ?? shownChannel()) - .5) / r.channels * 100}%`;
  }
  const stopSweep = () => {
    clearInterval(scanTimer); clearTimeout(scanTimeout); scanning = undefined;
    channel.value = String(state.selected()?.channel ?? "");
  };
  const finishSweep = () => {
    if (!scanning || scanning.steps < scanning.channels || !scanning.result) return;
    const { result, start, channels } = scanning;
    // Search in the same wrapping order as the display. Only real scan results can retune.
    const order = ch => (ch - start + channels - 1) % channels;
    const target = result.error ? undefined : result.signals.filter(x => Number.isInteger(x.channel) && x.channel >= 1 && x.channel <= channels)
      .sort((a, b) => order(a.channel) - order(b.channel))[0]?.channel;
    const found = result.signals?.length ?? 0;
    note = { text: result.error ? "Scan failed" : found ? `${found} signal${found === 1 ? "" : "s"}` : "Nothing heard", until: Date.now() + (target === undefined ? NOTE_MS : 1500) };
    stopSweep(); state.busy = false; render();
    if (target !== undefined) act("tune", target);
  };
  const startSweep = () => {
    const r = state.selected(); clearTuneHint(); scanNotice = "";
    scanning = { id: r.id, start: r.channel, channels: r.channels, display: r.channel, steps: 0, before: state.view?.scan?.at };
    const reducedMotion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    scanTimer = setInterval(() => {
      if (!scanning) return;
      scanning.steps++; play("scan");
      if (!reducedMotion) scanning.display = (scanning.start - 1 + scanning.steps) % scanning.channels + 1;
      if (scanning.steps >= scanning.channels) clearInterval(scanTimer);
      render(); finishSweep();
    }, 80);
    scanTimeout = setTimeout(() => {
      stopSweep(); state.busy = false;
      scanNotice = "The sweep timed out. Still on your original channel; try again."; render();
    }, 12_000);
  };
  function cancelTune() {
    clearTimeout(tuneTimer); clearTimeout(tuneTimeout); tuning = undefined;
  }
  function scheduleTune() {
    clearTimeout(tuneTimer);
    if (tuning && !tuning.flight) tuneTimer = setTimeout(flushTune, Math.max(0, tuning.due - Date.now()));
  }
  function flushTune() {
    if (!tuning || tuning.flight || !canTune()) return;
    const r = state.selected();
    if (r.channel === tuning.target) { cancelTune(); render(); return; }
    const request = state.command("tune", tuning.target);
    if (!request) return;
    tuning.flight = tuning.target;
    tuneTimeout = setTimeout(() => {
      cancelTune(); state.busy = false; state.fresh = false; render();
      tuneHint.textContent = "Couldn't confirm the channel. Waiting for a fresh radio update."; tuneHint.hidden = false;
    }, 10_000);
    dispatching = true;
    let sent;
    try { sent = send(request.line, request.label); } finally { dispatching = false; }
    if (sent === false) { cancelTune(); state.busy = false; }
    render();
  }
  function tune(value, immediate = false) {
    const r = state.selected();
    if (!canTune() || !/^\d+$/.test(String(value)) || Number(value) < 1 || Number(value) > r.channels) return false;
    clearTuneHint(); note = undefined;
    if (Number(value) !== shownChannel()) play("click");
    tuning ??= { id: r.id, channels: r.channels };
    tuning.target = Number(value); tuning.due = Date.now() + (immediate ? 0 : TUNE_DELAY);
    if (!tuning.flight && tuning.target === r.channel) cancelTune();
    else if (immediate) { clearTimeout(tuneTimer); flushTune(); }
    else scheduleTune();
    render(); return true;
  }
  function stepChannel(step, current = shownChannel()) {
    const r = state.selected(); if (!r) return;
    tune(((current - 1 + step) % r.channels + r.channels) % r.channels + 1);
  }
  const act = (action, value = "") => {
    if (action === "tune") return tune(value, true);
    if (tuning) return false;
    const request = state.command(action, value);
    if (!request) return false;
    if (action === "scan") startSweep();
    if (action === "listen") play("listen");
    if (action === "power" || action === "battery") play("click");
    render();
    let sent;
    dispatching = true;
    try { sent = send(request.line, request.label); } finally { dispatching = false; }
    if (sent === false) { state.busy = false; stopSweep(); render(); return false; }
    return true;
  };
  opener.addEventListener("click", () => { open = !open; localStorage.setItem("rebuild.radioOpen", open ? "1" : "0"); opener.classList.toggle("heard", false); render(); });
  opener.addEventListener("animationend", () => opener.classList.toggle("heard", false));
  speaker.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-speaker"/></svg>';
  speaker.addEventListener("click", () => { muted = !muted; localStorage.setItem("rebuild.radioMuted", muted ? "1" : "0"); render(); play("click"); });
  radios.addEventListener("change", () => { radios.blur(); act("select", radios.value); });
  const commitChannel = () => {
    const r = state.selected(); if (!r || !canTune()) return;
    if (!/^\d+$/.test(channel.value) || Number(channel.value) < 1 || Number(channel.value) > r.channels) {
      tuneHint.textContent = `Choose a whole channel from 1 to ${r.channels}.`; tuneHint.hidden = false; channel.setAttribute("aria-invalid", "true"); return;
    }
    const value = Number(channel.value); clearTuneHint();
    act("tune", value);
  };
  channel.addEventListener("change", commitChannel);
  channel.addEventListener("input", () => { clearTuneHint(); drawDigits(); });
  channel.addEventListener("focus", () => channel.select?.());
  channel.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); commitChannel(); }
    if (e.key === "Escape") { e.preventDefault(); clearTuneHint(); channel.value = String(shownChannel()); drawDigits(); }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault(); clearTuneHint();
      const current = /^\d+$/.test(channel.value) ? Number(channel.value) : shownChannel();
      stepChannel(e.key === "ArrowUp" ? 1 : -1, current);
    }
  });
  // The knob turns with a finger, the wheel or the arrow keys, one click a channel.
  let grip, wheel = 0;
  const angleAt = e => {
    const box = knob.getBoundingClientRect(), x = e.clientX - box.left - box.width / 2, y = e.clientY - box.top - box.height / 2;
    return Math.hypot(x, y) < 6 ? undefined : Math.atan2(y, x) * 180 / Math.PI;
  };
  knob.addEventListener("pointerdown", e => {
    if (!canTune() || e.button) return;
    e.preventDefault(); knob.focus({ preventScroll: true }); knob.setPointerCapture(e.pointerId); grip = { angle: angleAt(e), turn: 0 };
  });
  knob.addEventListener("pointermove", e => {
    if (!grip) return;
    const angle = angleAt(e); if (angle === undefined) return;
    if (grip.angle !== undefined) grip.turn += ((angle - grip.angle + 540) % 360) - 180;
    grip.angle = angle;
    for (const size = detent(); Math.abs(grip.turn) >= size;) { const way = Math.sign(grip.turn); grip.turn -= way * size; stepChannel(way); }
  });
  for (const end of ["pointerup", "pointercancel", "lostpointercapture"]) knob.addEventListener(end, () => { grip = undefined; });
  knob.addEventListener("wheel", e => {
    if (!canTune()) return;
    e.preventDefault(); wheel += e.deltaMode ? e.deltaY * 30 : e.deltaY;
    for (; Math.abs(wheel) >= 40; wheel -= Math.sign(wheel) * 40) stepChannel(wheel > 0 ? -1 : 1);
  }, { passive: false });
  knob.addEventListener("keydown", e => {
    const way = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key], r = state.selected();
    if (!r || !way && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault(); if (way) stepChannel(way); else tune(e.key === "Home" ? 1 : r.channels);
  });
  // Tapping the dial goes to that spot, leaning towards a channel where somebody was heard.
  dial.addEventListener("click", e => {
    const r = state.selected(), box = dial.getBoundingClientRect(); if (!r || !canTune()) return;
    const at = (e.clientX - box.left) / box.width * r.channels + .5, reach = 14 / box.width * r.channels;
    const near = [...(state.view.scan?.signals ?? []), ...(state.view.inbox ?? [])].map(x => x.channel).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0];
    act("tune", near && Math.abs(near - at) <= reach ? near : Math.max(1, Math.min(r.channels, Math.round(at))));
  });
  previous.addEventListener("click", () => stepChannel(-1));
  next.addEventListener("click", () => stepChannel(1));
  low.addEventListener("click", () => act("power", "low")); high.addEventListener("click", () => act("power", "high"));
  toggle.addEventListener("click", () => act(state.selected()?.on ? "off" : "on"));
  listen.addEventListener("click", () => act("listen")); scan.addEventListener("click", () => act("scan")); battery.addEventListener("click", () => act("battery"));
  form.addEventListener("submit", e => { e.preventDefault(); const before = state.view?.readyAt; if (act("say", message.value)) sentAt = before; });
  message.addEventListener("input", render);
  /** What changed since the last word from the world: that's what lights up and makes a noise, however it was asked for. */
  function react(view, r) {
    if (!view || !r) return;
    const before = state.view, was = before?.sets.find(x => x.id === r.id), now = Date.now();
    const latest = view.inbox?.[0], known = heardAt.get(r.band);
    heardAt.set(r.band, Math.max(known ?? 0, latest?.at ?? 0));
    if (known !== undefined && latest && latest.at > known && r.on && latest.channel === r.channel) {
      rx = { ...latest, id: r.id, strength: latest.strength ?? (latest.quality === "clear" ? 75 : 25), until: now + RX_MS };
      txUntil = 0; note = undefined; play(latest.quality); if (!open) opener.classList.toggle("heard", true);
    }
    if (!was) return;
    if (view.readyAt > before.readyAt) { txUntil = now + TX_MS; txId = r.id; rx = undefined; note = undefined; play("talk"); }
    else if (was.on !== r.on) play(r.on ? "on" : "off");
    else if (was.channel !== r.channel && r.on) play("tuned");
  }
  return { update(view) {
    if (sentAt !== undefined && view && view.readyAt !== sentAt) { message.value = ""; sentAt = undefined; }
    const r = view?.sets.find(r => r.id === view.selected);
    react(view, r);
    if (view?.selected !== state.view?.selected) scanNotice = "";
    if (scanning && (view?.selected !== scanning.id || !view?.canAct || !r?.on || !r.charge || r.channel !== scanning.start || r.channels !== scanning.channels)) stopSweep();
    if (scanning && view?.scan?.radio === scanning.id && view.scan.at !== scanning.before) scanning.result = view.scan;
    state.update(view);
    if (tuning) {
      if (!view?.canAct || view.selected !== tuning.id || !r || r.channels !== tuning.channels) cancelTune();
      else if (tuning.flight && r.channel === tuning.flight) {
        clearTimeout(tuneTimeout); tuning.flight = undefined;
        if (r.channel === tuning.target) cancelTune(); else scheduleTune();
      }
    }
    if (scanning || tuning?.flight) state.busy = true;
    render(); finishSweep();
  }, connection(connected) { if (!connected) { stopSweep(); cancelTune(); } state.connection(connected); render(); },
  pending() { if (!dispatching) { stopSweep(); cancelTune(); } state.busy = true; render(); }, refresh: render,
  destroy() { stopSweep(); cancelTune(); } };
}
