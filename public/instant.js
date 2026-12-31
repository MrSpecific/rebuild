// What activities share so a press shows at once instead of after a trip to the server.
//
// The server still decides everything. The page draws what it already knows will follow (a move's effect,
// how long a swing takes), sends the command, and drops its guess when the answer to that command comes.
// `did` on a status is the number of the last command of ours it had dealt with. See docs/DESIGN.md, 2.2.

/** Commands we've drawn the outcome of but not heard back about, oldest first. */
export class Unanswered {
  constructor(giveUpMs = 8000) { this.list = []; this.giveUpMs = giveUpMs; }
  get size() { return this.list.length; }
  /** `n`, its number, is filled in once it's sent. */
  add(x, now = Date.now()) { x.at = now; this.list.push(x); return x; }
  /** The server has dealt with everything up to `did`. `known` decides for one without a number. */
  heard(did, known = () => true) {
    this.list = this.list.filter(x => !(did === undefined || typeof x.n !== "number" ? known(x) : x.n <= did));
  }
  /** True when an answer is so late that the guesses have been dropped. */
  tooLate(now = Date.now()) {
    if (!this.list.length || now - this.list[0].at <= this.giveUpMs) return false;
    this.list = [];
    return true;
  }
  clear() { this.list = []; }
}

/** One move a beat. A press during the pause waits its turn (only the last one), and a held button goes again each beat. */
export class Rhythm {
  constructor() { this.nextAt = 0; this.queued = undefined; this.held = undefined; }
  /** True if it can go now; otherwise it's lined up. */
  take(id, now = Date.now()) {
    if (now < this.nextAt) { this.queued = id; return false; }
    this.queued = undefined;
    return true;
  }
  pause(ms, now = Date.now()) { this.nextAt = now + ms; }
  hold(id) { this.held = id; }
  stop() { this.held = undefined; this.queued = undefined; }
  /** What should go now by itself: lined up, or still held down. */
  due(now = Date.now()) { return now < this.nextAt ? undefined : this.queued ?? this.held; }
}

/**
 * A button that acts when it's pressed, not when it's let go, and says when it's being held.
 * `early()` false leaves a press to the ordinary click. Keyboards and screen readers click without a pointer.
 */
export function holdable(b, { press, hold, early = () => true }) {
  let byPointer = false;
  b.addEventListener("pointerdown", (e) => {
    byPointer = false;
    if (e.button || b.disabled || !early()) return;
    byPointer = true;
    press();
    hold(true);
  });
  const over = () => hold(false);
  for (const type of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(type, over);
  // A button greyed or gone since it was pressed doesn't hear the finger lift.
  for (const type of ["pointerup", "pointercancel", "blur"]) globalThis.window?.addEventListener(type, over);
  b.addEventListener("contextmenu", (e) => { if (byPointer) e.preventDefault(); });
  b.addEventListener("click", (e) => { const done = byPointer && e?.detail !== 0; byPointer = false; if (!done) press(); });
}

/**
 * Redraws for something the server said, but never between a finger going down and its click: that would take
 * the button away and lose the press. What the player does themselves is drawn at once, without this.
 */
export function betweenPresses(root, draw) {
  let down = false, late = false, timer;
  const lifted = () => { clearTimeout(timer); down = false; if (late) { late = false; draw(); } };
  root.addEventListener("pointerdown", () => { clearTimeout(timer); down = true; });
  root.addEventListener("click", lifted);
  // The click comes just after the finger lifts, if there is one.
  for (const type of ["pointerup", "pointercancel"]) globalThis.window?.addEventListener(type, () => { if (down) { clearTimeout(timer); timer = setTimeout(lifted, 80); } });
  return () => { if (down) late = true; else draw(); };
}
