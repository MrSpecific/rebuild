/** Concealment is observer-specific. Detection rolls are remembered, not rerolled by 'look'. */
import { gearBonus } from "./carry";
import { MINUTE } from "./config";
import { conditions, exposure } from "./conditions";
import { practice, skillLevel } from "./progression";
import { mod } from "./rng";
import { statusMod } from "./statuses";
import { capitalize, isAwake, type AreaState, type Out } from "./state";
import type { Entity } from "./types";

export function concealed(s: AreaState, e: Entity, now: number): boolean {
  return !!e.concealment && e.concealment.area === s.area.id && e.concealment.until > now && isAwake(e, now) && !e.conditions?.bound;
}
export function canSee(s: AreaState, observer: Entity, target: Entity, now: number): boolean {
  return observer.id === target.id || !concealed(s, target, now) || !!target.concealment!.observers[observer.id]?.detected;
}
export function reveal(s: AreaState, e: Entity, out?: Out): void {
  if (!e.concealment) return;
  delete e.concealment;
  if (e.attrs) delete e.attrs.stalking;
  s.touch(e);
  out?.to(e.id, "You leave concealment.");
}
export function stealthReady(s: AreaState, e: Entity, now: number): boolean {
  return e.stealthAttemptAt === undefined || now - e.stealthAttemptAt >= s.config.stealth.retrySeconds * 1000;
}

export function beginConcealment(s: AreaState, e: Entity, mode: "hiding" | "sneaking", now: number): void {
  const armor = s.get(e.equipment?.armor);
  const bulk = armor?.armor?.bulk ?? 0;
  const burden = s.carried(e.id) > s.capacity(e) ? 4 : 0;
  const cover = s.area.tags?.some((x) => x === "wild" || x === "shelter") || !!s.area.scenery?.some((x) => !x.talk);
  const bonus = mode === "hiding" ? (cover ? 4 : 1) : 0;
  e.concealment = { mode, area: s.area.id, until: now + s.config.stealth.durationMinutes * MINUTE,
    score: s.rng.die(20) + mod((e.stats?.agi ?? 10) + statusMod(e, "agi", now)) + skillLevel(s, e, "stealth") + gearBonus(s, e, "stealth") + bonus - bulk - burden,
    observers: {} };
  e.stealthAttemptAt = now;
  if (e.conditions?.resting) delete e.conditions.resting;
  s.touch(e);
}

/** Sight and hearing both oppose stealth. The hour and the weather hinder one, the other or both (conditions.ts). */
export function detect(s: AreaState, observer: Entity, target: Entity, now: number, out: Out, sense?: "perception" | "hearing", tell = true): boolean {
  if (!concealed(s, target, now) || observer.id === target.id) return true;
  if (!isAwake(observer, now) || observer.conditions?.resting === "sleep" || observer.conditions?.bound || observer.loc.area !== s.area.id) return false;
  const c = target.concealment!;
  const previous = c.observers[observer.id];
  if (previous?.detected) return true;
  if (previous && now - previous.at < s.config.stealth.detectionSeconds * 1000) return false;
  const wits = mod((observer.stats?.wits ?? 10) + statusMod(observer, "wits", now));
  const alert = observer.attrs?.target === target.id ? 5 : 0;
  const seen = exposure(s, target, c.mode, now);
  const sight = sense === "hearing" ? -Infinity : s.rng.die(20) + wits + skillLevel(s, observer, "perception") + alert + seen.sight;
  const sound = sense === "perception" ? -Infinity : s.rng.die(20) + wits + skillLevel(s, observer, "hearing") + alert - (c.mode === "hiding" ? 3 : 0) + seen.sound;
  const spotted = Math.max(sight, sound) >= c.score;
  // Bound per-attempt memory even in crowded areas; existing detections are retained preferentially.
  if (Object.keys(c.observers).length >= 64 && !previous) {
    const oldest = Object.entries(c.observers).sort((a, b) => Number(a[1].detected) - Number(b[1].detected) || a[1].at - b[1].at)[0];
    if (oldest) delete c.observers[oldest[0]];
  }
  c.observers[observer.id] = { at: now, detected: spotted };
  s.touch(target);
  if (sense !== "hearing") practice(s, observer, "perception", now, out, sight >= c.score);
  if (sense !== "perception") practice(s, observer, "hearing", now, out, sound >= c.score);
  if (spotted) {
    if (tell) out.to(target.id, `${capitalize(observer.name)} ${sound > sight ? "hears" : "spots"} you through your concealment.`);
    if (observer.player) out.to(observer.id, `You ${sound > sight ? "hear and locate" : "spot"} ${target.name} in concealment.`);
  }
  return spotted;
}

/** "The registrar and a Continuity soldier (x2) have noticed" */
function noticers(names: string[]): string {
  const n = new Map<string, number>();
  for (const x of names) n.set(x, (n.get(x) ?? 0) + 1);
  const each = [...n].map(([name, k]) => (k > 1 ? `${name} (x${k})` : name));
  return `${capitalize(each.length > 1 ? `${each.slice(0, -1).join(", ")} and ${each.at(-1)}` : each[0]!)} ${names.length > 1 ? "have" : "has"} noticed`;
}

export function checkObservers(s: AreaState, actor: Entity, now: number, out: Out): void {
  const observers = s.here().filter((e) => e.id !== actor.id && !!e.stats && isAwake(e, now) && e.conditions?.resting !== "sleep" && !e.conditions?.bound && (e.kind !== "player" || e.player?.online));
  const found: string[] = [];
  let hiddenFromAny = false;
  for (const observer of observers) {
    if (!detect(s, observer, actor, now, out, undefined, false)) {
      hiddenFromAny = true;
      if (observer.npc && observer.attrs?.target === actor.id) { delete observer.attrs.target; s.touch(observer); }
    } else found.push(observer.name);
  }
  if (observers.length) practice(s, actor, "stealth", now, out, hiddenFromAny);
  const cover = observers.length && hiddenFromAny ? conditions(s, now).cover : undefined;
  out.to(actor.id, observers.length ? hiddenFromAny ? `${cover ? `${cover} ` : ""}${found.length ? `${noticers(found)} you. Nobody else has.` : "Nobody has noticed you."}` : `${noticers(found)} you.` : "You settle into concealment. Nobody nearby is watching.");
}
