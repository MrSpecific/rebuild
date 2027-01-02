import { Unanswered } from "./instant.js";

/** One tap, one command. It never retries by itself, and goes again only while Attack is held down on the same enemy; a tap while you recover is sent at once and waits its turn on the server. */
export class ActionControls {
  /** `ways` holds the way of attacking last chosen for each weapon; hand in one that's saved to remember it. */
  constructor(ways = {}) {
    this.preferred = ways;
    this.strike = undefined;
    this.aimed = undefined;
    this.holding = new Set();
    this.connected = false;
    this.fresh = false;
    this.busy = false;
    this.area = "";
    this.targets = [];
    this.selected = "";
    this.chosen = false;
    this.combatOpen = null;
    /** The target went (dead, fled) rather than being let go: whoever comes for you next takes their place. */
    this.lost = false;
    this.serverSelection = undefined;
    this.canAct = false;
    this.recovery = undefined;
    this.readyAt = 0;
    this.readyWhy = "";
    this.repeat = undefined;
    this.recent = [];
    /** An attack is waiting its turn. */
    this.lined = false;
    /** Swings and the like we've started the clock on before hearing back. */
    this.guesses = new Unanswered(4000);
    this.aims = new Unanswered(10000); // as long as the page goes on trying to send it
    /** Whoever Attack is being held down on. */
    this.holdingOn = undefined;
  }
  /** Start the clock now: the server says how long it takes with each update, and its answer to this replaces the guess. */
  guess(ms, why, now) {
    if (!(ms > 0)) return;
    this.guesses.add({ ms, why }, now);
    this.readyAt = now + ms; this.readyWhy = why; this.busy = false;
  }
  /** What was just sent has this number. */
  sent(n) { for (const g of [...this.guesses.list, ...this.aims.list]) g.n ??= n; }
  /** Something has been sent. The buttons wait for the answer, unless it's plain what follows. */
  pending() { this.busy = !this.guesses.size; }
  connection(connected) {
    this.connected = connected;
    if (!connected) { this.fresh = false; this.busy = false; this.guesses.clear(); this.holdingOn = undefined; }
  }
  /** What's in your hands and the ways to use it, how your aim is coming on, and who you've got hold of. */
  arm(strike, holding = [], now = Date.now(), did = undefined) {
    this.strike = strike;
    this.holding = new Set(holding);
    this.aims.tooLate(now); this.aims.heard(did);
    const a = strike?.aim;
    if (!this.aims.size) this.aimed = a && { target: a.target, total: a.total, steadyAt: now + a.ms, until: now + a.holdMs };
  }
  update(view, readyMs = 0, why = "", now = Date.now(), did = undefined) {
    if (!view) { this.fresh = false; return; }
    const guess = this.guesses.list.at(-1);
    this.guesses.tooLate(now); this.guesses.heard(did);
    // As we thought. What's sent when our clock runs out reaches the server when its own does, so ours goes on: no jumping back.
    if (guess && !this.guesses.size && readyMs > 0 && why === guess.why && readyMs <= guess.ms) readyMs = Math.min(readyMs, Math.max(1, guess.at + guess.ms + 80 - now));
    // Sent before our swing got there, so it doesn't know of it.
    if (this.guesses.size && this.remaining(now) > readyMs) { readyMs = this.remaining(now); why = this.readyWhy; }
    if (view.area !== this.area) {
      this.area = view.area; this.selected = ""; this.chosen = this.lost = false;
      this.combatOpen = null;
      this.serverSelection = undefined; this.repeat = undefined; this.recent = [];
    }
    this.targets = view.targets;
    if (view.selected !== this.serverSelection) {
      this.selected = view.selected || "";
      this.lost = false;
      this.chosen = true; // An explicit clear must not automatically pick another enemy.
      this.serverSelection = view.selected;
    }
    if (this.selected && !this.targets.some((t) => t.id === this.selected)) { this.selected = ""; this.lost = true; }
    if (this.lost) {
      const next = this.targets.find((t) => t.hostile && t.after === "you");
      if (next) { this.selected = next.id; this.lost = false; }
    }
    if (!this.chosen) {
      const hostile = this.targets.find((t) => t.hostile);
      if (hostile) { this.selected = hostile.id; this.chosen = true; }
    }
    this.canAct = view.canAct;
    this.recovery = view.recovery;
    const readyAt = now + Math.max(0, readyMs);
    // It has had its turn once you're ready, or recovering from something newer.
    if (readyMs <= 0 || readyAt > this.readyAt + 300 && this.readyAt <= now + 100) this.lined = false;
    this.readyAt = readyAt;
    this.readyWhy = why;
    const changed = view.repeat && view.repeat.line !== this.repeat?.line;
    this.repeat = view.repeat;
    if (Array.isArray(view.recent)) this.recent = view.recent.filter(r => r.available && this.targetAvailable(r)).slice(0, 5);
    else {
      // Compatibility with older servers: at least remove unavailable combat targets and refreshed repeats.
      if (changed) this.recent = [{ ...view.repeat }, ...this.recent.filter((r) => r.line !== view.repeat.line)].slice(0, 5);
      this.recent = this.recent.map(r => r.line === view.repeat?.line ? { ...view.repeat } : r)
        .filter(r => r.available && this.targetAvailable(r));
    }
    this.fresh = true;
    this.busy = false;
  }
  select(id) {
    if (!this.targets.some((t) => t.id === id)) return false;
    this.selected = id; this.chosen = true; this.lost = false;
    return true;
  }
  clear() { this.selected = ""; this.chosen = true; this.lost = false; }
  /** Who "Next" goes through: not friends and bystanders while there's anybody else, so nobody is hit by a slip of the thumb. */
  nextPool() {
    const others = this.targets.filter((t) => !t.friendly && t.stance !== "friendly");
    return others.length ? others : this.targets;
  }
  next() {
    const pool = this.nextPool();
    if (!pool.length) return undefined;
    const index = pool.findIndex((t) => t.id === this.selected);
    const target = pool[(index + 1) % pool.length];
    this.select(target.id);
    return target;
  }
  combatVisible(activeCombat = false) {
    return this.recovery === undefined && (activeCombat ||
      (this.combatOpen ?? this.targets.some(t => !t.friendly || t.id === this.selected)));
  }
  toggleCombat() { this.combatOpen = !this.combatVisible(); }
  remaining(now = Date.now()) { return Math.max(0, this.readyAt - now); }
  blocked(combat, now = Date.now()) {
    return !this.connected || !this.fresh || this.busy || !this.canAct ||
      (this.remaining(now) > 0 && (combat || this.readyWhy === "searching" || this.readyWhy === "stunned"));
  }
  targetAvailable(action) { return !action.target || this.targets.some((t) => t.id === action.target); }
  /** The ways of attacking with what you're holding. An older server only knows the plain one. */
  ways() {
    const ways = this.strike?.ways?.length ? this.strike.ways : [{ id: "attack", label: "Attack", cmd: "attack {t}" }];
    // Once you have hold of somebody, it's their neck you go for.
    return this.holding.has(this.selected) ? ways.map((w) => (w.id === "grapple" ? { ...w, label: "Choke", note: "until they pass out", icon: "choke" } : w)) : ways;
  }
  /** The one the button uses: the last picked for this weapon, or the weapon's own. */
  way() {
    const ways = this.ways();
    return ways.find((w) => w.id === this.preferred[this.strike?.weapon]) ?? ways[0];
  }
  pickWay(id) {
    if (!this.strike || !this.ways().some((w) => w.id === id)) return false;
    if (id === this.ways()[0].id) delete this.preferred[this.strike.weapon];
    else this.preferred[this.strike.weapon] = id;
    return true;
  }
  /** The gun is empty and there's something to put in it, so that comes before shooting. */
  mustReload() {
    const gun = this.strike?.gun;
    return !!gun && gun.ready <= 0 && gun.canReload && this.way().id === "shoot";
  }
  /** How steady your aim on whoever's chosen is, from 0 to 1; undefined when you aren't aiming at them. */
  steadiness(now = Date.now()) {
    const a = this.aimed;
    if (!a || !this.selected || a.target !== this.selected || this.connected && now > a.until) return undefined;
    return a.total > 0 ? Math.max(0, Math.min(1, 1 - (a.steadyAt - now) / a.total)) : 1;
  }
  /** Who pressing Aim would be for: whoever's chosen, or the only one there is. */
  aimTarget() {
    const pool = this.nextPool();
    return this.targets.find((t) => t.id === this.selected) ?? (pool.length === 1 ? pool[0] : undefined);
  }
  aim(now = Date.now()) {
    const target = this.aimTarget();
    if (!target || !this.strike || this.blocked(false, now)) return undefined;
    // Still on its way: pressing again is impatience, not a change of mind.
    if (this.aims.size && this.steadiness(now) !== undefined) return undefined;
    this.busy = true;
    this.select(target.id);
    const settling = this.steadiness(now) !== undefined, ms = this.strike.aimMs;
    if (ms > 0) {
      const steadyAt = now + this.remaining(now) + ms;
      this.aimed = settling ? undefined : { target: target.id, total: ms, steadyAt, until: steadyAt + 10000 };
      this.aims.add({}, now);
    }
    return settling ? { line: "aim off", label: "Stop aiming" } : { line: `aim #${target.id}`, label: `Aim at ${target.name}` };
  }
  reload(now = Date.now()) {
    if (!this.strike?.gun?.canReload || this.blocked(true, now)) return undefined;
    this.busy = true;
    this.guess(this.strike.recoverMs, "reloading", now);
    return { line: "reload", label: "Reload" };
  }
  attack(now = Date.now()) {
    if (this.mustReload()) return this.reload(now);
    const target = this.targets.find((t) => t.id === this.selected);
    if (!target || this.blocked(true, now)) return undefined;
    this.busy = true;
    const way = this.way();
    this.guess(this.strike?.recoverMs, "recovering", now);
    return { line: way.cmd.replace("{t}", `#${target.id}`), label: `${way.label} ${target.name}` };
  }
  /** Holding Attack down goes on hitting the same enemy, each time you've recovered. Never anybody who isn't against you, and it stops at an empty gun. */
  hold(on) {
    this.holdingOn = on && !["throw", "grapple"].includes(this.way().id) ? this.selected || undefined : undefined;
    this.holdingWith = this.strike?.weapon;
  }
  due(now = Date.now()) {
    if (!this.holdingOn) return undefined;
    const target = this.targets.find((t) => t.id === this.holdingOn);
    if (!target || this.selected !== this.holdingOn || this.strike?.weapon !== this.holdingWith || this.mustReload() || this.recovery !== undefined) { this.holdingOn = undefined; return undefined; }
    // Not until the last one has been answered: on a slow connection they'd pile up, and land all at once.
    return target.hostile && !this.lined && !this.guesses.size && this.remaining(now) <= 0 ? this.attack(now) : undefined;
  }
  /** A change of weapon takes as long as the menu said. */
  switchTo(weapon, now = Date.now()) { this.guess(weapon.ms, "switching", now); }
  /** An attack asked for while you're still recovering from the last: only on somebody you're fighting, so nobody is hit by a slip of the thumb. */
  lineUp(now = Date.now()) {
    if (this.blocked(false, now) || this.lined || !this.canLineUp(now)) return undefined;
    const target = this.targets.find((t) => t.id === this.selected);
    this.busy = this.lined = true;
    const way = this.way();
    return { line: way.cmd.replace("{t}", `#${target.id}`), label: `${way.label} ${target.name}, next` };
  }
  canLineUp(now = Date.now()) {
    return this.remaining(now) > 0 && ["recovering", "switching", "reloading"].includes(this.readyWhy) && !this.mustReload()
      && !!this.targets.find((t) => t.id === this.selected && t.hostile);
  }
  repeatLast(now = Date.now()) {
    const action = this.repeat;
    if (!action?.available || !this.targetAvailable(action) || this.blocked(action.combat, now)) return undefined;
    this.busy = true;
    return { line: "again", label: `Repeat: ${action.label}` };
  }
  useRecent(index, now = Date.now()) {
    const action = this.recent[index];
    if (!action?.available || !this.targetAvailable(action) || this.blocked(action.combat, now)) return undefined;
    this.busy = true;
    return { line: action.line, label: action.label };
  }
}
