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
/** The controls take no room until the button on the command line opens them (remembered): one line while the set is off, three while it's on. */
export function mountRadioControls(root, send, opener) {
  const state = new RadioControls();
  const el = (tag, cls, text) => { const node = document.createElement(tag); if (cls) node.className = cls; if (text) node.textContent = text; return node; };
  const button = text => { const b = el("button", "", text); b.type = "button"; return b; };
  let open = localStorage.getItem("rebuild.radioOpen") === "1", sentAt;
  const head = el("div", "radio-row"), name = el("div", "radio-name"), title = el("span"), radios = el("select"), status = el("small"), battery = button("New battery"), toggle = button();
  radios.setAttribute("aria-label", "Radio"); status.setAttribute("role", "status");
  name.append(title, radios, status); head.append(name, battery, toggle);
  const set = el("div", "radio-row radio-set"), channels = el("select"), power = el("select"), listen = button("Listen"), scan = button("Scan");
  channels.setAttribute("aria-label", "Channel"); power.setAttribute("aria-label", "Transmitter power");
  set.append(channels, power, listen, scan);
  const form = el("form", "radio-row"), message = el("input"), transmit = el("button", "", "Transmit");
  message.type = "text"; message.maxLength = 280; message.autocomplete = "off"; message.enterKeyHint = "send"; message.setAttribute("aria-label", "Radio message");
  transmit.type = "submit"; form.append(message, transmit);
  root.replaceChildren(head, set, form);
  let radioKey = "", channelKey = "";
  const options = (select, rows) => select.replaceChildren(...rows.map(([value, text]) => { const option = el("option", "", text); option.value = value; return option; }));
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
    const key = JSON.stringify([view.sets.map(r => [r.id, r.name]), !r]);
    if (key !== radioKey) { radioKey = key; options(radios, [...(r ? [] : [["", "Choose a radio"]]), ...view.sets.map(r => [r.id, bareName(r.name)])]); }
    const single = !!r && view.sets.length === 1; // nothing to choose between
    radios.hidden = single; title.hidden = !single; title.textContent = r ? bareName(r.name) : "";
    if (document.activeElement !== radios) radios.value = r?.id ?? "";
    radios.disabled = state.blocked();
    battery.hidden = !r?.canReplaceBattery; toggle.hidden = !r; set.hidden = !r?.on; form.hidden = !r?.on || !r.canTransmit;
    const wait = Math.max(0, (view.readyAt - Date.now()) / 1000);
    const weak = r?.on && r.canTransmit && r.charge < Math.max(1, Math.ceil(r.watts / 2));
    const say = !state.connected ? "Not connected" : !view.canAct ? "Out of your hands right now"
      : r ? [`${r.band} ${r.channel}`, `${r.charge}% battery`, !r.on ? "off" : wait > 0 ? `clear in ${Math.ceil(wait)}s` : weak ? "too weak to transmit" : r.canTransmit ? `about ${r.rangeKm} km` : ""].filter(Boolean).join(" · ") : "";
    if (status.textContent !== say) status.textContent = say;
    if (!r) return;
    const nextChannelKey = `${r.id}:${r.channels}`;
    if (channelKey !== nextChannelKey) { channelKey = nextChannelKey; options(channels, Array.from({ length: r.channels }, (_, i) => [String(i + 1), `Ch ${i + 1}`])); }
    if (document.activeElement !== channels) channels.value = String(r.channel);
    if (document.activeElement !== power) power.value = r.power;
    channels.disabled = state.blocked(); power.hidden = !r.canTransmit; power.disabled = state.blocked();
    toggle.textContent = r.on ? "Switch off" : "Switch on"; toggle.disabled = !state.allowed(r.on ? "off" : "on");
    listen.disabled = !state.allowed("listen"); scan.disabled = !state.allowed("scan"); battery.disabled = !state.allowed("battery");
    transmit.disabled = !state.allowed("say", message.value);
  };
  const act = (action, value = "") => {
    const request = state.command(action, value); render();
    if (!request) return false;
    if (send(request.line, request.label) === false) { state.busy = false; render(); return false; }
    return true;
  };
  opener.addEventListener("click", () => {
    open = !open; localStorage.setItem("rebuild.radioOpen", open ? "1" : "0"); render();
  });
  for (const [select, action] of [[radios, "select"], [channels, "tune"], [power, "power"]]) select.addEventListener("change", () => { select.blur(); act(action, select.value); });
  toggle.addEventListener("click", () => act(state.selected()?.on ? "off" : "on"));
  listen.addEventListener("click", () => act("listen")); scan.addEventListener("click", () => act("scan")); battery.addEventListener("click", () => act("battery"));
  form.addEventListener("submit", event => { event.preventDefault(); const before = state.view?.readyAt; if (act("say", message.value)) sentAt = before; });
  message.addEventListener("input", render);
  return { update(view) {
    if (sentAt !== undefined && view && view.readyAt !== sentAt) { message.value = ""; sentAt = undefined; } // it went out; a refused one stays to try again
    state.update(view); render();
  }, connection(connected) { state.connection(connected); render(); },
    pending() { state.busy = true; render(); }, refresh: render };
}
