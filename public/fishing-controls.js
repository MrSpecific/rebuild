/** Server-issued commands carry the cast and revision. Rendering never sends an action. */
export class FishingControls {
  constructor() { this.connected = false; this.fresh = false; this.busy = false; this.view = undefined; this.received = 0; }
  connection(connected) { if (!connected || connected !== this.connected) this.fresh = false; this.connected = connected; if (!connected) this.busy = false; }
  update(view, now = Date.now()) {
    if (view && this.view && view.serverNow < this.view.serverNow) return;
    if (view?.session && view.session === this.view?.session && view.revision < this.view.revision) return;
    this.view = view; this.received = now; this.fresh = true; this.busy = false;
  }
  blocked() { return !this.connected || !this.fresh || this.busy; }
  remaining(field, now = Date.now()) { return Math.max(0, (this.view?.[field] ?? 0) - Math.max(0, now - this.received)); }
  expired() { return ["bite", "hooked", "landed"].includes(this.view?.stage) && this.remaining("deadlineMs") <= 0; }
  command(id) {
    if (this.blocked()) return;
    const action = this.view?.actions.find(a => a.id === id);
    if (!action?.enabled || this.view.blocked || this.remaining("actionWaitMs") > 0 || this.expired()) return;
    this.busy = true;
    return { line: action.command, label: action.label };
  }
  stop() {
    if (this.blocked() || !this.view?.open) return;
    this.busy = true;
    return { line: this.view.session ? `fish @${this.view.session}:${this.view.revision} stop` : "fish close", label: "Put the fishing line away" };
  }
}

export function mountFishingControls(root, send) {
  const state = new FishingControls();
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const shell = el("div", "fishing-shell"), head = el("div", "fishing-head"), heading = el("div"), title = el("strong", "", "At the water"), place = el("span", "fishing-place");
  const stop = el("button", "fishing-close", "Put away"); stop.type = "button";
  stop.title = "Stop fishing and put the line away";
  heading.append(title, place); head.append(heading, stop);
  const water = el("div", "fishing-water"), shimmer = el("div", "fishing-shimmer"), bobber = el("div", "fishing-bobber"), ripple = el("div", "fishing-ripple"), line = el("div", "fishing-line");
  water.setAttribute("aria-hidden", "true"); water.append(shimmer, line, ripple, bobber);
  const scene = el("div", "fishing-scene"), conditions = el("small", "fishing-conditions"); scene.append(water, conditions);
  const details = el("div", "fishing-details"), cue = el("strong", "fishing-cue"), note = el("p", "fishing-note"), gauges = el("div", "fishing-gauges"), timing = el("small", "fishing-timing");
  cue.setAttribute("role", "status"); cue.setAttribute("aria-live", "polite");
  const gauge = (name, cls) => {
    const row = el("div", "fishing-gauge"), label = el("span", "", name), meter = el("meter", cls), value = el("span");
    meter.min = 0; meter.max = 100; meter.setAttribute("aria-label", name); row.append(label, meter, value); gauges.append(row);
    return { meter, value };
  };
  const tension = gauge("Tension", "fishing-tension"), progress = gauge("Landed", "fishing-progress");
  tension.meter.low = 15; tension.meter.high = 80; tension.meter.optimum = 45;
  details.append(cue, note, gauges, timing);
  const body = el("div", "fishing-body"); body.append(scene, details);
  const actions = el("div", "fishing-actions"), footer = el("div", "fishing-footer"), gear = el("small"), record = el("small");
  actions.setAttribute("role", "group"); actions.setAttribute("aria-label", "Fishing actions"); footer.append(gear, record);
  shell.append(head, body, actions, footer); root.replaceChildren(shell);
  const buttons = new Map();
  const dispatch = command => {
    if (!command) return;
    if (send(command.line, command.label) === false) { state.busy = false; state.fresh = false; }
    render();
  };
  stop.addEventListener("click", () => dispatch(state.stop()));
  const render = () => {
    const v = state.view;
    root.hidden = !v?.open;
    if (!v?.open) return;
    shell.dataset.stage = v.stage;
    shell.classList.toggle("fishing-running", v.stage === "hooked" && v.cue.startsWith("Running"));
    shell.classList.toggle("fishing-danger", v.stage === "hooked" && (v.tension <= 15 || v.tension >= 80));
    place.textContent = v.place;
    title.textContent = v.catch ? `${v.catch.name.replace(/^a /, "")} · ${v.catch.lengthCm} cm` : "At the water";
    // Refresh countdowns without repeatedly announcing an unchanged live-region cue.
    if (cue.textContent !== v.cue) cue.textContent = v.cue;
    note.textContent = v.note;
    conditions.textContent = `${v.water} · ${v.conditions}`;
    gauges.hidden = v.stage !== "hooked";
    tension.meter.value = Math.min(100, Math.max(0, v.tension)); tension.value.textContent = `${Math.round(v.tension)}%`;
    progress.meter.value = v.progress; progress.value.textContent = `${Math.round(v.progress)}%`;
    tension.meter.setAttribute("aria-valuetext", `${v.tension} out of 100; keep between slack and breaking point`);
    progress.meter.setAttribute("aria-valuetext", `${v.progress} percent reeled in`);
    let hint = v.blocked ?? "";
    if (state.blocked()) hint = !state.connected ? "Disconnected — reconnect to check your line." : !state.fresh ? "Waiting for a fresh view of the water…" : "Waiting for your move to settle…";
    else if (v.stage === "waiting") hint = "Leave the line out for a strike, or reel in and recast. You can rest while waiting.";
    else if (v.stage === "bite") hint = `Set the hook · ${Math.ceil(state.remaining("deadlineMs") / 1000)}s remaining`;
    else if (v.stage === "hooked") hint = state.remaining("actionWaitMs") > 0 ? "Let the line settle…" : `Keep tension above 0 and below 100 · ${Math.ceil(state.remaining("deadlineMs") / 1000)}s left`;
    else if (!hint && v.stage === "landed") hint = `Keep it for supper, or let it swim · ${Math.ceil(state.remaining("deadlineMs") / 1000)}s to decide`;
    if (v.cooldownMs > 0 && ["done", "ready"].includes(v.stage) && !state.blocked()) {
      const seconds = Math.ceil(state.remaining("cooldownMs") / 1000);
      hint = seconds ? `Let the water settle · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : "The water is settling — waiting for an update.";
    }
    timing.textContent = hint;
    stop.disabled = state.blocked();
    const available = new Set(v.actions.map(a => a.id));
    const lostFocus = [...buttons].some(([id, b]) => b === document.activeElement && !available.has(id));
    for (const [id, b] of buttons) b.hidden = !available.has(id);
    for (const a of v.actions) {
      let b = buttons.get(a.id);
      if (!b) { b = el("button"); b.type = "button"; b.dataset.action = a.id; b.addEventListener("click", () => dispatch(state.command(a.id))); buttons.set(a.id, b); actions.append(b); }
      b.hidden = false; b.textContent = a.label; b.title = a.hint;
      b.disabled = state.blocked() || !a.enabled || !!v.blocked || state.remaining("actionWaitMs") > 0 || state.expired();
      b.className = ["near", "hook", "reel", "keep"].includes(a.id) ? "fishing-primary" : "";
    }
    if (lostFocus) (v.actions.map(a => buttons.get(a.id)).find(b => !b.disabled) ?? stop).focus();
    gear.textContent = v.gear ?? "No fishing gear at hand";
    record.textContent = v.record ? `Best ${v.record.bestCm} cm · ${v.record.kept} kept · ${v.record.released} released` : "Take your time. Every catch is your choice.";
  };
  return {
    connection(connected) { state.connection(connected); render(); },
    update(view) { state.update(view); render(); },
    pending() { state.busy = true; render(); },
    refresh: render,
  };
}
