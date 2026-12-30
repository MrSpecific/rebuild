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

/** A compact receiver: settings, real channel activity, and the messages actually heard. */
export function mountRadioControls(root, send, opener) {
  const state = new RadioControls();
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const button = (text, cls = "") => { const b = el("button", cls, text); b.type = "button"; return b; };
  const options = (select, rows) => select.replaceChildren(...rows.map(([value, text]) => { const o = el("option", "", text); o.value = value; return o; }));
  let open = localStorage.getItem("rebuild.radioOpen") === "1", sentAt, scanning, scanTimer, scanTimeout, scanNotice = "", dispatching = false;
  let tuning, tuneTimer, tuneTimeout;
  const TUNE_DELAY = 150;
  const shell = el("div", "radio-shell"), head = el("div", "radio-head"), name = el("div", "radio-name"), title = el("strong"), radios = el("select"), status = el("span", "radio-status"), toggle = button("Power on", "radio-power");
  const headActions = el("div", "radio-head-actions"), listen = button("Listen");
  radios.setAttribute("aria-label", "Radio"); status.setAttribute("role", "status");
  const meta = el("div", "radio-meta");
  name.append(title, radios, meta); headActions.append(listen, toggle); head.append(name, headActions);
  const readout = el("div", "radio-readout"), frequency = el("div", "radio-frequency"), band = el("span", "radio-caption"), tuner = el("div", "radio-tuner"), channelLabel = el("label", "radio-channel"), channel = el("input"), previous = button("−", "radio-step"), next = button("+", "radio-step");
  channel.type = "number"; channel.inputMode = "numeric"; channel.min = "1"; channel.step = "1"; channel.setAttribute("aria-label", "Channel");
  previous.setAttribute("aria-label", "Previous channel"); previous.title = "Previous channel · wraps at the end";
  next.setAttribute("aria-label", "Next channel"); next.title = "Next channel · wraps at the end";
  channelLabel.append(el("span", "", "CH"), channel); tuner.append(previous, channelLabel, next); frequency.append(band, tuner);
  const powerField = el("div", "radio-power-field"), powerOptions = el("div", "radio-power-options"), low = button("Low"), high = button("High");
  powerOptions.setAttribute("role", "group"); powerOptions.setAttribute("aria-label", "Transmit power");
  low.setAttribute("aria-label", "Low transmit power"); low.title = "Low power · save battery";
  high.setAttribute("aria-label", "High transmit power"); high.title = "High power · more range";
  powerOptions.append(low, high); powerField.append(el("span", "radio-caption", "Power"), powerOptions);
  const batteryBox = el("div", "radio-battery"), charge = el("span"), meter = el("meter"), battery = button("Replace battery", "radio-small"), tuneHint = el("small", "radio-tune-hint");
  tuneHint.id = `${root.id || "radio"}-tune-hint`; tuneHint.setAttribute("role", "status"); tuneHint.hidden = true; channel.setAttribute("aria-describedby", tuneHint.id);
  meter.min = 0; meter.max = 100; meter.low = 20; meter.high = 50; meter.optimum = 100; meter.setAttribute("aria-label", "Battery charge");
  batteryBox.append(meter, charge); meta.append(status, batteryBox);
  const activity = el("section", "radio-activity"), scan = button("Scan", "radio-scan"), scanStatus = el("p", "radio-hint"), signals = el("div", "radio-signals");
  scan.setAttribute("aria-label", "Scan channels"); scan.title = "Scan channels";
  readout.append(frequency, powerField, scan, tuneHint);
  scanStatus.setAttribute("role", "status"); activity.append(scanStatus, signals);
  const traffic = el("details", "radio-traffic"), trafficSummary = el("summary"), trafficCount = el("span", "radio-traffic-count");
  trafficSummary.append(el("span", "", "Traffic"), trafficCount);
  trafficCount.setAttribute("role", "status");
  const history = el("section", "radio-history"), summary = el("div", "radio-history-title", "Received traffic"), inbox = el("div", "radio-inbox"); history.append(summary, inbox);
  const form = el("form", "radio-compose"), message = el("input"), transmit = el("button", "radio-transmit", "Transmit"), composeHint = el("small", "radio-hint");
  message.type = "text"; message.maxLength = 280; message.autocomplete = "off"; message.enterKeyHint = "send"; message.placeholder = "Message on this channel…"; message.setAttribute("aria-label", "Radio message");
  transmit.type = "submit"; form.append(message, transmit, composeHint);
  traffic.append(trafficSummary, activity, history, battery);
  shell.append(head, readout, form, traffic); root.replaceChildren(shell);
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
    root.classList.toggle("radio-is-on", !!r?.on);
    root.classList.toggle("radio-is-scanning", !!scanning);
    const key = JSON.stringify([view.sets.map(x => [x.id, x.name]), !r]);
    if (key !== radioKey) { radioKey = key; options(radios, [...(r ? [] : [["", "Choose a radio"]]), ...view.sets.map(x => [x.id, bareName(x.name)])]); }
    const single = !!r && view.sets.length === 1;
    radios.hidden = single; title.hidden = !single; title.textContent = r ? bareName(r.name) : "";
    if (document.activeElement !== radios) radios.value = r?.id ?? "";
    radios.disabled = state.blocked() || !!tuning; headActions.hidden = !r; readout.hidden = !r;
    activity.hidden = !r || r.band === "weather"; scan.hidden = activity.hidden; form.hidden = !r?.canTransmit;
    traffic.hidden = !r || r.band === "weather" && !view.inbox?.length && !r.canReplaceBattery;
    history.hidden = !view.inbox?.length;
    const wait = Math.max(0, (view.readyAt - now) / 1000);
    const weak = r?.on && r.canTransmit && r.charge < Math.max(1, Math.ceil(r.watts / 2));
    status.textContent = !state.connected ? "Disconnected" : !view.canAct ? "Cannot operate right now" : scanning ? "Sweeping channels…" : tuning ? `Tuning to channel ${tuning.target}…` : !r ? "Choose a set to begin" : !r.on ? "Powered off" : "Receiver on";
    if (!r) return;
    band.textContent = r.band;
    charge.textContent = `${r.charge}%`; charge.title = `Battery charge: ${r.charge}%`; meter.value = r.charge; battery.hidden = !r.canReplaceBattery;
    const shown = shownChannel(), nextKey = `${r.id}:${shown}:${r.channels}`;
    if (channelKey !== nextKey || document.activeElement !== channel && tuneHint.hidden) channel.value = String(shown);
    if (channelKey !== nextKey) { channelKey = nextKey; clearTuneHint(); }
    if (scanning) channel.value = String(scanning.display);
    readout.setAttribute("aria-busy", String(!!scanning || !!tuning));
    channel.max = String(r.channels); channel.title = `Channel 1–${r.channels}. Type a number and press Enter, or use arrow keys to cycle.`; channel.disabled = !canTune();
    previous.disabled = next.disabled = !canTune() || r.channels < 2;
    powerField.hidden = !r.canTransmit;
    for (const [control, mode] of [[low, "low"], [high, "high"]]) {
      control.setAttribute("aria-pressed", String(r.power === mode)); control.disabled = state.blocked() || !!tuning || !r.canTransmit;
    }
    toggle.textContent = r.on ? "Power off" : "Power on"; toggle.setAttribute("aria-pressed", String(r.on)); toggle.disabled = !allowed(r.on ? "off" : "on");
    listen.textContent = r.band === "weather" ? "Bulletin" : "Listen"; listen.disabled = !allowed("listen"); battery.disabled = !allowed("battery");
    scan.textContent = scanning ? "Scan…" : "Scan"; scan.disabled = !allowed("scan"); activity.setAttribute("aria-busy", String(!!scanning));
    const result = view.scan;
    scanStatus.textContent = scanning ? "Checking for receivable transmissions…" : scanNotice || (result?.error ?? (!r.on ? "Power on to scan. Previous results stay in your notes." : !result ? "Scan for recent signals and tune to an active channel." : result.signals.length ? `Scanned ${signalAge(result.at, now)} · activity from the last 10 minutes, not guaranteed live.` : "No recent signals reached this location. Try another location or scan again later."));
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
      inboxKey = logKey; summary.textContent = `Received traffic · ${view.inbox?.length ?? 0}`;
      inbox.replaceChildren(...(view.inbox ?? []).map(x => { const row = el("div", "radio-receipt"); row.append(el("small", "radio-caption", `CH ${x.channel} · ${x.from} · ${signalAge(x.at, now)}${x.quality === "scratchy" ? " · static" : ""}`), el("p", "", x.text)); return row; }));
    }
    message.disabled = !state.connected || !view.canAct; transmit.disabled = !allowed("say", message.value);
    message.placeholder = `Message on channel ${r.channel}…`;
    composeHint.textContent = !r.on ? "Power on to transmit." : weak ? "Low battery. Lower power or replace it." : wait > 0 ? `Channel clears in ${Math.ceil(wait)}s` : `${r.watts} W · ~${r.rangeKm} km · ${message.value.length}/280`;
    composeHint.title = "Estimated range before terrain losses. Messages can be up to 280 characters.";
  };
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
    stopSweep(); state.busy = false; render();
    if (target !== undefined) act("tune", target);
  };
  const startSweep = () => {
    const r = state.selected(); clearTuneHint(); scanNotice = "";
    scanning = { id: r.id, start: r.channel, channels: r.channels, display: r.channel, steps: 0, before: state.view?.scan?.at };
    const reducedMotion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    scanTimer = setInterval(() => {
      if (!scanning) return;
      scanning.steps++;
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
    clearTuneHint();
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
    render();
    let sent;
    dispatching = true;
    try { sent = send(request.line, request.label); } finally { dispatching = false; }
    if (sent === false) { state.busy = false; stopSweep(); render(); return false; }
    return true;
  };
  opener.addEventListener("click", () => { open = !open; localStorage.setItem("rebuild.radioOpen", open ? "1" : "0"); render(); });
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
  channel.addEventListener("input", clearTuneHint);
  channel.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); commitChannel(); }
    if (e.key === "Escape") { e.preventDefault(); clearTuneHint(); channel.value = String(shownChannel()); }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault(); clearTuneHint();
      const current = /^\d+$/.test(channel.value) ? Number(channel.value) : shownChannel();
      stepChannel(e.key === "ArrowUp" ? 1 : -1, current);
    }
  });
  previous.addEventListener("click", () => stepChannel(-1));
  next.addEventListener("click", () => stepChannel(1));
  low.addEventListener("click", () => act("power", "low")); high.addEventListener("click", () => act("power", "high"));
  toggle.addEventListener("click", () => act(state.selected()?.on ? "off" : "on"));
  listen.addEventListener("click", () => act("listen")); scan.addEventListener("click", () => act("scan")); battery.addEventListener("click", () => act("battery"));
  form.addEventListener("submit", e => { e.preventDefault(); const before = state.view?.readyAt; if (act("say", message.value)) sentAt = before; });
  message.addEventListener("input", render);
  return { update(view) {
    if (sentAt !== undefined && view && view.readyAt !== sentAt) { message.value = ""; sentAt = undefined; }
    const r = view?.sets.find(r => r.id === view.selected);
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
