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
      this.area = view.area; this.selected = ""; this.chosen = false;
      this.serverSelection = undefined; this.repeat = undefined; this.recent = [];
    }
    this.targets = view.targets;
    if (view.selected !== this.serverSelection) {
      this.selected = view.selected || "";
      this.chosen = true; // An explicit clear must not automatically pick another enemy.
      this.serverSelection = view.selected;
    }
    if (this.selected && !this.targets.some((t) => t.id === this.selected)) this.selected = "";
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
    this.selected = id; this.chosen = true;
    return true;
  }
  next() {
    if (!this.targets.length) return undefined;
    const index = this.targets.findIndex((t) => t.id === this.selected);
    const target = this.targets[(index + 1) % this.targets.length];
    this.select(target.id);
    return target;
  }
  combatVisible() {
    return this.recovery === undefined && this.targets.some(t => !t.friendly || t.id === this.selected);
  }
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
