/** One tap, one command. This controller never schedules or automatically retries actions. */
export class ActionControls {
  constructor() {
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
  }
  connection(connected) {
    this.connected = connected;
    if (!connected) { this.fresh = false; this.busy = false; }
  }
  update(view, readyMs = 0, why = "", now = Date.now()) {
    if (!view) { this.fresh = false; return; }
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
    this.readyAt = now + Math.max(0, readyMs);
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
  attack(now = Date.now()) {
    const target = this.targets.find((t) => t.id === this.selected);
    if (!target || this.blocked(true, now)) return undefined;
    this.busy = true;
    return { line: `attack #${target.id}`, label: `Attack ${target.name}` };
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
