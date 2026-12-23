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
    if (action === "tune") return /^\d+$/.test(String(value)) && Number(value) >= 1 && Number(value) <= r.channels;
    if (action === "on") return !r.on && r.charge > 0;
    if (action === "off") return r.on;
    if (action === "battery") return r.canReplaceBattery;
    if (action === "power") return r.canTransmit && ["low", "high"].includes(value);
    if (action === "listen" || action === "scan") return r.on && r.charge > 0;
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

/** The controls take no room until the button on the command line opens them (remembered). */
export function mountRadioControls(root, send, opener) {
  const state = new RadioControls();
  const el = (tag, text) => { const node = document.createElement(tag); if (text) node.textContent = text; return node; };
  const summary = el("p", "Radio"), body = el("div"); summary.className = "radio-head"; body.className = "radio-body";
  let open = localStorage.getItem("rebuild.radioOpen") === "1";
  const radios = el("select"), channels = el("select"), power = el("select");
  radios.setAttribute("aria-label", "Selected radio"); channels.setAttribute("aria-label", "Radio channel"); power.setAttribute("aria-label", "Transmitter power");
  const label = (title, control) => { const row = el("label", title); row.append(control); return row; };
  const stats = el("p"), settings = el("div"); settings.className = "radio-settings";
  const powerLabel = label("Power", power);
  settings.append(label("Channel", channels), powerLabel);
  const buttons = el("div"); buttons.className = "radio-buttons";
  const toggle = el("button"), listen = el("button", "Listen"), scan = el("button", "Scan"), battery = el("button", "Replace battery");
  for (const button of [toggle, listen, scan, battery]) { button.type = "button"; buttons.append(button); }
  const form = el("form"), message = el("textarea"), transmit = el("button", "Transmit"), hint = el("p");
  message.rows = 2; message.maxLength = 280; message.placeholder = "Message on this channel…"; message.setAttribute("aria-label", "Radio message");
  transmit.type = "submit"; form.append(message, transmit);
  const setLabel = label("Radio", radios);
  body.append(setLabel, stats, settings, buttons, form, hint); root.append(summary, body);
  let radioKey = "", channelKey = "";
  const options = (select, rows) => {
    select.replaceChildren();
    for (const [value, name] of rows) { const option = el("option", name); option.value = value; select.append(option); }
  };
  options(power, [["low", "Low"], ["high", "High"]]);
  const render = () => {
    const view = state.view, r = state.selected();
    opener.hidden = !view?.sets.length;
    root.hidden = opener.hidden || !open;
    opener.setAttribute("aria-expanded", String(open));
    opener.classList.toggle("ready", !!r?.on);
    opener.title = `${open ? "Hide" : "Show"} radio${r ? ` (${r.band} ${r.channel}, ${r.on ? "on" : "off"})` : ""}`;
    opener.setAttribute("aria-label", opener.title);
    if (root.hidden) return;
    const key = JSON.stringify(view.sets.map(r => [r.id, r.name]));
    if (key !== radioKey) { radioKey = key; options(radios, [["", "Choose a set"], ...view.sets.map(r => [r.id, r.name])]); }
    setLabel.hidden = !!r && view.sets.length === 1; // nothing to choose between
    radios.value = r?.id ?? ""; radios.disabled = state.blocked();
    summary.textContent = r ? `Radio · ${r.band} ${r.channel} · ${r.on ? "On" : "Off"} · ${r.charge}%` : "Radio · Choose a set";
    stats.textContent = r ? `${r.name} · ${r.canTransmit ? `${r.watts} W · about ${r.rangeKm} km in open country` : "Receive only"}. Terrain and weather affect reception.` : "Select a radio to use its controls.";
    settings.hidden = buttons.hidden = !r;
    form.hidden = !r?.canTransmit;
    if (!r) { hint.textContent = ""; return; }
    const nextChannelKey = `${r.id}:${r.channels}`;
    if (channelKey !== nextChannelKey) { channelKey = nextChannelKey; options(channels, Array.from({ length: r.channels }, (_, i) => [String(i + 1), `Channel ${i + 1}`])); }
    channels.value = String(r.channel); channels.disabled = state.blocked();
    powerLabel.hidden = !r.canTransmit; power.value = r.power; power.disabled = state.blocked();
    toggle.textContent = r.on ? "Switch off" : "Switch on"; toggle.disabled = !state.allowed(r.on ? "off" : "on");
    listen.disabled = !state.allowed("listen"); scan.disabled = !state.allowed("scan"); battery.disabled = !state.allowed("battery");
    battery.title = r.canReplaceBattery ? "Use one replacement battery pack" : r.charge === 100 ? "Battery is full" : "Carry a replacement radio battery pack";
    message.disabled = state.blocked(); transmit.disabled = !state.allowed("say", message.value || "");
    const wait = Math.max(0, (view.readyAt - Date.now()) / 1000);
    hint.textContent = !state.connected ? "Reconnect to use the radio." : !state.fresh ? "Waiting for radio status…" : state.busy ? "Waiting for your action…"
      : !view.canAct ? "Radio controls unavailable while incapacitated or bound." : !r.on ? "Switch on to listen or transmit."
      : !r.canTransmit ? "Listen for the local weather bulletin." : r.charge < Math.max(1, Math.ceil(r.watts / 2)) ? "Battery too low for this power setting."
      : wait > 0 ? `Channel clearing · ${wait.toFixed(1)}s` : "";
  };
  const act = (action, value = "") => {
    const request = state.command(action, value); render();
    if (request && !send(request.line, request.label)) { state.busy = false; render(); }
  };
  opener.addEventListener("click", () => {
    open = !open; localStorage.setItem("rebuild.radioOpen", open ? "1" : "0"); render();
  });
  radios.addEventListener("change", () => act("select", radios.value));
  channels.addEventListener("change", () => act("tune", channels.value));
  power.addEventListener("change", () => act("power", power.value));
  toggle.addEventListener("click", () => act(state.selected()?.on ? "off" : "on"));
  listen.addEventListener("click", () => act("listen")); scan.addEventListener("click", () => act("scan")); battery.addEventListener("click", () => act("battery"));
  form.addEventListener("submit", event => { event.preventDefault(); act("say", message.value); });
  message.addEventListener("input", render);
  return { update(view) { state.update(view); render(); }, connection(connected) { state.connection(connected); render(); },
    pending() { state.busy = true; render(); }, refresh: render };
}
