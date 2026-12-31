// The fishing panel. Fight moves are played here the moment they're made, from what the server sent with
// the bite, and go to the server behind the scenes; whatever it says happened replaces what was drawn.
import { mountFishingScene } from "./fishing-scene.js";
import { holdable, Rhythm, Unanswered } from "./instant.js";

/** The fight buttons run the way the tension gauge does: slack on the left, strain on the right. */
const ORDER = ["ease", "steady", "reel"];
const WHAT = { near: "casting", deep: "casting", recast: "casting", reel: "reeling", keep: "keeping", release: "releasing" };
/** Fresh buttons ignore a press meant for whatever was in their place. */
const SETTLE_MS = { landed: 500, hooked: 250 };

export class FishingControls {
  constructor() {
    this.connected = false; this.fresh = false;
    this.base = undefined; this.received = 0; this.moves = new Unanswered(); this.doing = new Unanswered(); this.rhythm = new Rhythm();
    this.stageAt = 0; this.stage = undefined; this.shown = undefined;
  }
  connection(connected) {
    if (!connected || connected !== this.connected) this.fresh = false;
    this.connected = connected;
    if (!connected) this.forget();
    this.refold();
  }
  /** Something other than a fight move that's on its way: a cast, keeping the fish. One at a time. */
  get acting() { return this.doing.list[0]; }
  forget() { this.moves.clear(); this.doing.clear(); this.rhythm.stop(); }
  /** `did` is the number of the last command of ours the server had dealt with when it sent this. */
  update(view, did, now = Date.now()) {
    const last = this.base;
    if (view && last && view.serverNow < last.serverNow) return;
    if (view?.session && view.session === last?.session && view.revision < last.revision) return;
    const known = (x) => x.revision === undefined || view?.revision > x.revision || view?.session !== x.session;
    if (view?.session && view.session === last?.session) this.moves.heard(did, known); else this.moves.clear();
    if (view) this.doing.heard(did, known); else this.doing.clear();
    this.base = view; this.received = now; this.fresh = true;
    this.refold(now);
  }
  /** What to show: the server's last word, with the moves it hasn't answered yet played on top. */
  refold(now = Date.now()) {
    let v = this.base;
    if (v) {
      v = { ...v, deadlineAt: this.received + (v.deadlineMs ?? 0), readyAt: this.received + (v.actionWaitMs ?? 0), biteAt: this.received + (v.waitMs ?? 0), coolAt: this.received + (v.cooldownMs ?? 0) };
      // The water settles by itself: nothing is sent when it has.
      if (v.cooling && now >= v.coolAt + 300) v = { ...v, cooling: false, blocked: undefined, note: "", actions: v.actions.map(a => ({ ...a, enabled: true })) };
      for (const m of this.moves.list) v = play(v, m);
    }
    this.shown = v;
    if (v?.stage !== this.stage) {
      this.stageAt = this.stage ? now : 0; this.stage = v?.stage;
      if (v?.stage !== "hooked") this.rhythm.stop();
    }
  }
  get view() { return this.shown; }
  tick(now = Date.now()) {
    if (this.moves.tooLate(now)) this.refold(now);
    this.doing.tooLate(now);
    if (this.view?.cooling && now >= this.view.coolAt + 300) this.refold(now);
  }
  waiting() { return !this.connected || !this.fresh || !!this.acting; }
  left(field, now = Date.now()) { return Math.max(0, (this.view?.[field] ?? 0) - now); }
  expired(now = Date.now()) { return ["bite", "hooked", "landed"].includes(this.view?.stage) && this.left("deadlineAt", now) <= 0; }
  /** Whether a button does anything. The pause between moves doesn't count: a press then waits its turn. */
  can(id, now = Date.now()) {
    const v = this.view, a = v?.actions.find(x => x.id === id);
    return !!a?.enabled && !v.blocked && !this.waiting() && !this.expired(now) && (v.stage === "hooked" || this.left("readyAt", now) <= 0);
  }
  /** Something to send, or nothing: too soon (it's lined up), or not possible. */
  press(id, now = Date.now()) {
    const v = this.view;
    if (!this.can(id, now) || now - this.stageAt < (SETTLE_MS[v.stage] ?? 0)) return;
    const action = v.actions.find(a => a.id === id);
    if (v.stage === "hooked" && !this.rhythm.take(id, now)) return;
    if (v.stage === "hooked" || id === "hook" && v.fight) {
      const m = this.moves.add({ id, session: v.session, revision: v.revision }, now);
      if (id !== "hook") this.rhythm.pause(v.fight.beatMs, now);
      this.refold(now);
      return { line: `fish @${m.session}:${m.revision} ${id}`, label: action.label, quiet: true, sent: (n) => { m.n = n; } };
    }
    const doing = this.doing.add({ id, what: WHAT[id], session: v.session, revision: v.session ? v.revision : undefined }, now);
    return { line: action.command, label: action.label, sent: (n) => { doing.n = n; } };
  }
  hold(id) { this.rhythm.hold(this.view?.stage === "hooked" ? id : undefined); }
  /** The move that was lined up or is still held down, once its turn has come. */
  due(now = Date.now()) {
    const id = this.rhythm.due(now);
    return id && this.view?.stage === "hooked" ? this.press(id, now) : undefined;
  }
  stop(now = Date.now()) {
    const v = this.view;
    if (!this.connected || !this.fresh || !v?.open || this.acting?.id === "stop") return;
    this.forget();
    const doing = this.doing.add({ id: "stop", session: v.session, revision: v.session ? v.revision : undefined }, now);
    return { line: v.session ? `fish @${v.session}:${v.revision} stop` : "fish close", label: "Put the fishing line away", sent: (n) => { doing.n = n; } };
  }
  /** The command didn't go: show the last thing we know, and wait to hear how the line stands. */
  failed() { this.fresh = false; this.forget(); this.refold(); }
}

/** One move played on a view, by the table the server sent. Mirrors fishingCommand() in src/engine/fishing.ts. */
export function play(v, m) {
  const f = v.fight;
  if (!f) return v;
  if (m.id === "hook") {
    if (v.stage !== "bite") return v;
    return { ...v, stage: "hooked", revision: v.revision + 1, cue: f.cues[f.pull], note: "", deadlineAt: m.at + f.limitMs, actions: f.actions.map(a => ({ ...a, enabled: true })) };
  }
  if (v.stage !== "hooked" || !f.moves[m.id]) return v;
  const move = f.moves[m.id], tension = v.tension + move.tension[f.pull], progress = Math.max(0, v.progress + move.progress);
  const next = { ...v, tension, progress: Math.min(100, progress), revision: v.revision + 1 };
  if (tension >= 100 || tension <= 0) return { ...next, stage: "done", lost: true, note: "", cue: tension >= 100 ? "The line snaps back, empty" : "Too much slack. It's gone", actions: [] };
  if (progress >= 100) return { ...next, stage: "landed", deadlineAt: Infinity, note: "", cue: "Landed!", actions: [] };
  const [pull, ...ahead] = f.ahead;
  // Out of what we know: the buttons wait for the server.
  if (!pull) return { ...next, actions: v.actions.map(a => ({ ...a, enabled: false })) };
  return { ...next, cue: f.cues[pull], fight: { ...f, pull, ahead } };
}

/** `send(line, label, quiet)` answers with the command's number, or false. `icon(name)` gives an icon element. */
export function mountFishingControls(root, send, { icon } = {}) {
  const state = new FishingControls();
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const put = (n, text) => { if (n.textContent !== text) n.textContent = text; };
  const button = (cls, text) => { const b = el("button", cls, text); b.type = "button"; return b; };

  const shell = el("div", "fishing-shell"), head = el("div", "fishing-head"), title = el("strong", "fishing-place"), water = el("span", "fishing-sub");
  const stop = button("fishing-close", "Put away"); stop.title = "Stop fishing and put the line away";
  if (icon) head.append(icon("fish"));
  head.append(title, water, stop);

  const canvas = el("canvas", "fishing-scene"), clock = el("div", "fishing-clock"), frame = el("div", "fishing-frame");
  canvas.setAttribute("aria-hidden", "true"); clock.setAttribute("aria-hidden", "true"); frame.append(canvas, clock);
  const scene = mountFishingScene(canvas);

  const read = el("div", "fishing-read"), top = el("div", "fishing-cueline"), cue = el("strong", "fishing-cue"), timing = el("small", "fishing-timing");
  cue.setAttribute("role", "status"); cue.setAttribute("aria-live", "polite"); top.append(cue, timing);
  const note = el("p", "fishing-note"), gauges = el("div", "fishing-gauges");
  const gauge = (name, cls) => {
    const row = el("div", "fishing-gauge"), label = el("span", "", name), bar = el("div", `fishing-bar ${cls}`), mark = el("i");
    bar.setAttribute("role", "meter"); bar.setAttribute("aria-label", name); bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", "100");
    bar.append(mark); row.append(label, bar); gauges.append(row);
    return (value, text) => { const n = Math.round(Math.min(100, Math.max(0, value))); mark.style?.setProperty("--at", n / 100); bar.setAttribute("aria-valuenow", String(n)); bar.setAttribute("aria-valuetext", text(n)); };
  };
  const tension = gauge("Tension", "tension"), progress = gauge("Line in", "progress");
  read.append(top, note, gauges);

  const actions = el("div", "fishing-actions"), footer = el("div", "fishing-footer"), conditions = el("small"), record = el("small");
  actions.setAttribute("role", "group"); actions.setAttribute("aria-label", "Fishing actions"); footer.append(conditions, record);
  shell.append(head, frame, read, actions, footer); root.replaceChildren(shell);

  const buttons = new Map();
  const dispatch = (command) => {
    if (command) {
      const n = send(command.line, command.label, !!command.quiet);
      if (n === false) state.failed(); else command.sent(n);
      if (command.quiet) pulse(command.line.split(" ").at(-1));
    }
    render();
  };
  /** The pressed button fills over the pause that follows a move. */
  const pulse = (id) => {
    const b = buttons.get(id), ms = state.view?.fight?.beatMs;
    if (b?.fill?.animate && ms) b.fill.animate([{ transform: "scaleX(0)", opacity: .9 }, { transform: "scaleX(1)", opacity: .9 }, { transform: "scaleX(1)", opacity: 0 }], { duration: ms, easing: "linear" });
  };
  const make = (id) => {
    const b = button("", ""), label = el("span", "lbl"), fill = el("i", "fill"); b.dataset.action = id; b.append(fill, label); b.lbl = label; b.fill = fill;
    const fights = ORDER.includes(id);
    holdable(b, { early: () => state.view?.stage === "hooked" || id === "hook", press: () => dispatch(state.press(id)), hold: (on) => state.hold(on && fights ? id : undefined) });
    buttons.set(id, b); actions.append(b);
    return b;
  };
  stop.addEventListener("click", () => dispatch(state.stop()));

  let look = {}, drawn = 0;
  const render = () => {
    const now = drawn = Date.now(), v = state.view, doing = state.acting;
    root.hidden = !v?.open || doing?.id === "stop";
    if (root.hidden) { scene.pause(); return; }
    const fighting = v.stage === "hooked", stage = doing?.what ?? v.stage;
    shell.dataset.stage = stage;
    shell.classList.toggle("fishing-danger", fighting && (v.tension <= 15 || v.tension >= 80));
    put(title, v.place); put(water, v.water);
    const doingCue = { casting: "Casting…", reeling: "Reeling in…", keeping: "Into the pack…", releasing: "Letting it go…" }[doing?.what];
    // Only touched when it changes, so it's read out once.
    put(cue, doingCue ?? (v.catch ? `${v.catch.name.replace(/^a /, "")} · ${v.catch.lengthCm} cm` : v.cue));
    put(note, v.blocked && !v.lost ? v.blocked : v.note ?? "");
    gauges.hidden = !fighting; note.hidden = fighting;
    if (fighting) {
      tension(v.tension, n => `${n} out of 100; keep between slack and breaking point`);
      progress(v.progress, n => `${n} percent reeled in`);
    }
    const timed = ["bite", "hooked", "landed"].includes(v.stage) && Number.isFinite(v.deadlineAt) && !doing;
    const secs = Math.ceil(state.left("deadlineAt", now) / 1000), cool = Math.ceil(state.left("coolAt", now) / 1000);
    put(timing, !state.connected ? "Disconnected" : !state.fresh ? "Checking the line…" : timed ? `${secs}s`
      : v.cooldownMs > 0 && ["done", "ready"].includes(v.stage) && cool ? `Water settles in ${Math.floor(cool / 60)}:${String(cool % 60).padStart(2, "0")}` : "");
    const whole = v.stage === "bite" ? 25_000 : v.stage === "hooked" ? v.fight?.limitMs ?? 90_000 : 120_000;
    clock.hidden = !timed;
    if (timed) clock.style?.setProperty("--left", Math.min(1, state.left("deadlineAt", now) / whole).toFixed(3));
    stop.disabled = !state.connected || !state.fresh;

    // Waiting takes no button: the line stays out until you do something with it.
    const list = fighting ? [...v.actions].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id)) : v.actions.filter(a => a.id !== "wait");
    const available = new Set(list.map(a => a.id));
    const lostFocus = [...buttons].some(([id, b]) => b === document.activeElement && !available.has(id));
    // While we wait to hear what's next, the last buttons stay put, greyed: nothing jumps.
    if (list.length) for (const [id, b] of buttons) b.hidden = !available.has(id);
    else for (const b of buttons.values()) b.disabled = true;
    const key = list.map(a => a.id).join();
    if (list.length && key !== look.key) { look = { key }; for (const a of list) actions.append(buttons.get(a.id) ?? make(a.id)); }
    for (const a of list) {
      const b = buttons.get(a.id);
      b.hidden = false; put(b.lbl, a.label); b.title = a.hint;
      b.disabled = !state.can(a.id, now);
      b.className = ["near", "hook", "reel", "keep"].includes(a.id) && !(a.id === "reel" && !fighting) ? "fishing-primary" : "";
    }
    if (lostFocus && list.length) (list.map(a => buttons.get(a.id)).find(b => !b.disabled) ?? stop).focus();
    put(conditions, [v.gear ?? "No fishing gear at hand", v.conditions].join(" · "));
    put(record, v.record ? `Best ${v.record.bestCm} cm · ${v.record.kept} kept · ${v.record.released} released` : "");
    scene.show({ stage, lost: !!v.lost, cast: doing?.id === "deep" || doing?.id === "near" ? doing.id : v.cast, tension: v.tension, progress: v.progress, pull: v.fight?.pull, caught: v.catch, habitat: v.habitat, conditions: v.conditions, session: v.session });
  };
  /** Runs what's lined up or held, and the clocks. Called every few frames while the panel is open. */
  const refresh = () => {
    state.tick();
    const next = state.due(), now = Date.now();
    if (next) dispatch(next); else if (now - drawn >= 250 || now < drawn) render();
  };
  return {
    connection(connected) { state.connection(connected); render(); },
    update(view, did, sky) { scene.sky(sky); state.update(view, did); render(); },
    refresh,
  };
}
