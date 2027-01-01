/** Concealment is observer-specific. Detection rolls are remembered, not rerolled by 'look'. */
import { gearBonus } from "./carry";
import { MINUTE } from "./config";
import { conditions, exposure } from "./conditions";
import { practice, skillPower } from "./progression";
import { mod } from "./rng";
import { statusMod } from "./statuses";
import { capitalize, isAwake, type AreaState, type Out } from "./state";
import type { Entity } from "./types";
import { ownTrip, tripOf } from "./trips";

/** Travellers share their route with companions, not with people left at the departure point. */
function separatedByJourney(s: AreaState, a: Entity, b: Entity): boolean {
  if (a.id === b.id || a.kind === "item" || b.kind === "item") return false;
  const one = tripOf(s, a), two = tripOf(s, b);
  return (!!one && !["shift", "exercise", "flee"].includes(one.goal.kind) || !!two && !["shift", "exercise", "flee"].includes(two.goal.kind)) && one !== two;
}

/** Hiding and a single sneaking move wear off; sneaking on purpose lasts until something ends it. */
const lasts = (e: Entity, now: number): boolean => !!e.concealment?.steady || (e.concealment?.until ?? 0) > now;
/** Going about quietly ('sneak'), not just making one quiet move. */
export const sneaking = (e: Entity): boolean => !!e.concealment?.steady;

export function concealed(s: AreaState, e: Entity, now: number): boolean {
  return !!e.concealment && e.concealment.area === s.area.id && lasts(e, now) && isAwake(e, now) && !e.conditions?.bound;
}
export function canSee(s: AreaState, observer: Entity, target: Entity, now: number): boolean {
  if (separatedByJourney(s, observer, target)) return false;
  return observer.id === target.id || !concealed(s, target, now) || !!target.concealment!.observers[observer.id]?.detected;
}
export function reveal(s: AreaState, e: Entity, out?: Out): void {
  if (!e.concealment) return;
  if (e.player && sneaking(e)) (e.attrs ??= {}).sneakEnded = true;
  delete e.concealment;
  if (e.attrs) delete e.attrs.stalking;
  s.touch(e);
  out?.to(e.id, "You leave concealment.");
}
/** Tell whoever was sneaking a moment ago that they no longer are, whatever it was that ended it. */
export function noteSneakEnds(s: AreaState, out: Out): void {
  for (const p of s.here()) if (p.attrs?.sneakEnded) {
    delete p.attrs.sneakEnded;
    s.touch(p);
    if (!sneaking(p)) out.to(p.id, "You're no longer sneaking.");
  }
}
/** Straighten up on purpose. */
export function stopSneaking(s: AreaState, e: Entity): void {
  reveal(s, e);
  delete e.attrs?.sneakEnded;
  // A timed quiet approach must not re-enable concealment when the player arrives.
  const trip = ownTrip(s, e);
  if (trip?.goal.kind === "way" && trip.goal.verb === "sneak") {
    trip.goal.verb = "go";
    s.touch(e);
  }
}
export function stealthReady(s: AreaState, e: Entity, now: number): boolean {
  return e.stealthAttemptAt === undefined || now - e.stealthAttemptAt >= s.config.stealth.retrySeconds * 1000;
}

/** How well somebody keeps out of sight this time: a roll, their skill, and what they're wearing and carrying. */
function stealthRoll(s: AreaState, e: Entity, mode: "hiding" | "sneaking", now: number): number {
  const armor = s.get(e.equipment?.armor);
  const bulk = armor?.armor?.bulk ?? 0;
  const burden = s.carried(e.id) > s.capacity(e) ? 4 : 0;
  const cover = s.area.tags?.some((x) => x === "wild" || x === "shelter") || !!s.area.scenery?.some((x) => !x.talk);
  const bonus = mode === "hiding" ? (cover ? 4 : 1) : 0;
  return s.rng.die(20) + mod((e.stats?.agi ?? 10) + statusMod(e, "agi", now)) + skillPower(s, e, "stealth") + gearBonus(s, e, "stealth") + bonus - bulk - burden;
}

export function beginConcealment(s: AreaState, e: Entity, mode: "hiding" | "sneaking", now: number, steady = mode === "sneaking" && sneaking(e)): void {
  e.concealment = { mode, area: s.area.id, until: now + s.config.stealth.durationMinutes * MINUTE, score: stealthRoll(s, e, mode, now), observers: {}, ...(steady ? { steady } : {}) };
  e.stealthAttemptAt = now;
  if (e.conditions?.resting) delete e.conditions.resting;
  s.touch(e);
}

/** Sight and hearing both oppose stealth. The hour and the weather hinder one, the other or both (conditions.ts). */
export function detect(s: AreaState, observer: Entity, target: Entity, now: number, out: Out, sense?: "perception" | "hearing", tell = true): boolean {
  if (separatedByJourney(s, observer, target)) return false;
  if (!concealed(s, target, now) || observer.id === target.id) return true;
  if (!isAwake(observer, now) || observer.conditions?.resting === "sleep" || observer.conditions?.bound || observer.loc.area !== s.area.id) return false;
  const c = target.concealment!;
  const previous = c.observers[observer.id];
  if (previous?.detected) return true;
  if (previous && now - previous.at < s.config.stealth.detectionSeconds * 1000) return false;
  const wits = mod((observer.stats?.wits ?? 10) + statusMod(observer, "wits", now));
  const alert = observer.attrs?.target === target.id ? 5 : 0;
  const seen = exposure(s, target, c.mode, now);
  const sight = sense === "hearing" ? -Infinity : s.rng.die(20) + wits + skillPower(s, observer, "perception") + alert + seen.sight;
  const sound = sense === "perception" ? -Infinity : s.rng.die(20) + wits + skillPower(s, observer, "hearing") + alert - (c.mode === "hiding" ? 3 : 0) + seen.sound;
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

/** Into a new place without straightening up: what's here gets a fresh chance to notice. Undefined if they weren't sneaking. */
export function sneakIn(s: AreaState, e: Entity, now: number, out: Out): boolean {
  if (e.concealment?.mode !== "sneaking" || !lasts(e, now)) return false;
  if (sneaking(e)) e.concealment.score = stealthRoll(s, e, "sneaking", now);
  e.concealment.area = s.area.id;
  e.concealment.observers = {};
  s.touch(e);
  checkObservers(s, e, now, out);
  return true;
}

/** Somebody they've struck without being seen is on their guard: the next look is a fresh one. */
export function startle(e: Entity, target: Entity): void {
  const seen = e.concealment?.observers[target.id];
  if (seen) seen.at = 0;
}

/** What it takes to be noticed shooting, worked out where the shooter is, so it can be sent to another area. */
export interface ShooterStealth { hidden: boolean; score: number }
export function shooterStealth(s: AreaState, shooter: Entity, now: number): ShooterStealth {
  const hidden = concealed(s, shooter, now);
  return { hidden, score: hidden ? shooter.concealment!.score : stealthRoll(s, shooter, "sneaking", now) };
}
/**
 * Does somebody here notice who's shooting at them from another place? `s` is where the one being
 * shot at is. `modifier` is added to their roll: negative for distance, or a shooter high up.
 */
export function noticesShot(s: AreaState, target: Entity, shooter: ShooterStealth, now: number, opts: { silenced?: boolean; modifier?: number } = {}): boolean {
  if (!isAwake(target, now) || target.conditions?.resting === "sleep" || target.conditions?.bound) return false;
  const c = conditions(s, now), cfg = s.config.stealth;
  const sight = skillPower(s, target, "perception") + c.sight;
  const sound = opts.silenced ? -Infinity : skillPower(s, target, "hearing") + c.sound + cfg.shotLoud;
  return s.rng.die(20) + mod((target.stats?.wits ?? 10) + statusMod(target, "wits", now)) + Math.max(sight, sound)
    + (shooter.hidden ? 0 : cfg.shotOpen) + (opts.modifier ?? 0) >= shooter.score;
}

/**
 * Putting somebody down hand to hand, unseen. They may get a cry out first, and anyone else about
 * gets a fresh chance to notice, both against a new stealth roll. True if nobody's the wiser.
 */
export function quietTakedown(s: AreaState, actor: Entity, target: Entity, now: number, out: Out): boolean {
  const c = actor.concealment;
  if (!c) return false;
  c.score = stealthRoll(s, actor, c.mode, now);
  const bare = capitalize(target.name);
  if (isAwake(target, now) && target.conditions?.resting !== "sleep" && !target.conditions?.bound) {
    const senses = Math.max(skillPower(s, target, "perception"), skillPower(s, target, "hearing"));
    const cry = s.rng.die(20) + mod((target.stats?.wits ?? 10) + statusMod(target, "wits", now)) + senses + exposure(s, actor, c.mode, now).sound;
    if (cry >= c.score) { out.to(actor.id, `${bare} gets a cry out before going down.`); return false; }
  }
  const friends = s.groupmatesHere(actor).map((p) => p.id);
  const saw: string[] = [];
  for (const w of s.here()) {
    if (w.id === actor.id || w.id === target.id || !w.stats || !isAwake(w, now) || friends.includes(w.id) || w.npc?.owner === actor.name) continue;
    if (w.kind === "player" ? !w.player?.online : ["prey", "livestock"].includes(w.npc?.role ?? "")) continue;
    if (!c.observers[w.id]?.detected) delete c.observers[w.id];
    if (detect(s, w, actor, now, out, undefined, false)) saw.push(w.name);
  }
  practice(s, actor, "stealth", now, out, !saw.length);
  out.to(actor.id, saw.length ? `${noticers(saw)}.` : "Nobody notices.");
  return !saw.length;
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
  if (!observers.length && sneaking(actor)) return;
  out.to(actor.id, observers.length ? hiddenFromAny ? `${cover ? `${cover} ` : ""}${found.length ? `${noticers(found)} you. Nobody else has.` : "Nobody has noticed you."}` : `${noticers(found)} you.` : "You settle into concealment. Nobody nearby is watching.");
}
