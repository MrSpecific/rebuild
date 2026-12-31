import { JOURNAL } from "./journal";
import type { AreaState } from "./state";
import type { Entity, Skill } from "./types";

export interface ProgressRecovery {
  id: string;
  resetAt: number;
  resetHome: string;
  before: Pick<Entity, "id" | "stats" | "skills" | "statPractice" | "equipment" | "attrs"> & { player: Partial<NonNullable<Entity["player"]>> };
}

const keyOf = (v: unknown): string => {
  if (v && typeof v === "object") {
    const r = v as Record<string, unknown>;
    if (r.id) return String(r.id);
    if (r.kind && r.ref) return `${r.kind}:${r.ref}`;
  }
  return JSON.stringify(v);
};
function merge(old: unknown, current: unknown, addNumbers = false): unknown {
  if (current === undefined) return structuredClone(old);
  if (Array.isArray(old) && Array.isArray(current)) return [...new Map([...old, ...current].map(v => [keyOf(v), structuredClone(v)])).values()];
  if (old && current && typeof old === "object" && typeof current === "object" && !Array.isArray(old) && !Array.isArray(current)) {
    const result = structuredClone(current) as Record<string, unknown>;
    for (const [k, v] of Object.entries(old)) result[k] = merge(v, result[k], addNumbers);
    return result;
  }
  return addNumbers && typeof old === "number" && typeof current === "number" ? old + current : structuredClone(current);
}

/** An incident-specific merge, never an inventory replacement or a repeatable XP grant. */
export function recoveredProgress(s: AreaState, live: Entity, recovery: ProgressRecovery): Entity | undefined {
  const old = recovery.before, marker = live.attrs?.progressRecoveries;
  if (live.id !== old.id || !live.player || !old.player || Array.isArray(marker) && marker.includes(recovery.id)) return;
  // Refuse an intact veteran, a different reset, or incompatible XP accounting.
  if (live.player.home !== recovery.resetHome || live.player.xpCurve !== old.player.xpCurve
    || !Number.isFinite(old.player.xp) || live.player.xp >= old.player.xp!
    || live.player.journal?.some(n => n.at < recovery.resetAt)) return;

  const result = structuredClone(live), p = result.player!, attrs = result.attrs ??= {};
  // The recovery seed is deliberately restricted to persistent progress, not timers or live UI state.
  for (const [key, value] of Object.entries(old.attrs ?? {})) {
    if (key === "quests") {
      // A newly completed/abandoned/restarted mission must keep its current state.
      attrs.quests = { ...(value as object), ...(attrs.quests as object ?? {}) };
    } else attrs[key] = merge(value, attrs[key], ["searchCount", "runsDone", "fishingLog", "trust"].includes(key));
  }
  p.xp += old.player.xp!;
  p.home = old.player.home;
  p.journal = (merge(old.player.journal ?? [], p.journal ?? []) as NonNullable<typeof p.journal>)
    .sort((a, b) => a.at - b.at).slice(-JOURNAL.max);
  for (const key of ["deeds", "personalJobs", "kin", "scores"] as const) {
    if (old.player[key]) Object.assign(p, { [key]: merge(old.player[key], p[key]) });
  }
  for (const [faction, standing] of Object.entries(old.player.standing ?? {})) {
    const current = p.standing?.[faction];
    (p.standing ??= {})[faction] = { n: Math.max(-100, Math.min(100, standing.n + (current?.n ?? 0))), at: Math.max(standing.at, current?.at ?? 0) };
  }
  for (const [skill, progress] of Object.entries(old.skills ?? {})) {
    const current = result.skills?.[skill as Skill];
    (result.skills ??= {})[skill as Skill] = { xp: progress.xp + (current?.xp ?? 0), practicedAt: Math.max(progress.practicedAt ?? 0, current?.practicedAt ?? 0) };
  }
  result.statPractice = merge(old.statPractice ?? {}, result.statPractice ?? {}, true) as Entity["statPractice"];
  if (old.stats && result.stats) {
    const ratio = result.stats.hp / Math.max(1, result.stats.maxHp);
    for (const stat of ["str", "agi", "end", "wits", "maxHp"] as const) result.stats[stat] = Math.max(old.stats[stat], result.stats[stat]);
    result.stats.hp = live.stats!.hp <= 0 ? live.stats!.hp : Math.max(1, Math.round(result.stats.maxHp * Math.min(1, ratio)));
  }
  // Only fill empty slots for still-carried items; never resurrect sold/lost equipment.
  const held = new Set(s.tree(live.id).slice(1).map(e => e.id)), eq = result.equipment ??= {};
  for (const slot of ["weapon", "offhand", "armor"] as const) {
    const id = old.equipment?.[slot];
    if (!eq[slot] && id && held.has(id)) eq[slot] = id;
  }
  for (const [slot, id] of Object.entries(old.equipment?.gear ?? {})) {
    if (!eq.gear?.[slot as keyof NonNullable<typeof eq.gear>] && id && held.has(id)) Object.assign(eq.gear ??= {}, { [slot]: id });
  }
  attrs.progressRecoveries = [...(Array.isArray(marker) ? marker : []), recovery.id];
  return result;
}
