/**
 * Travelling by itself: pick somewhere, and the same steps are taken that the player would take by
 * hand. Every one goes through the ordinary commands, so the pace, energy, fares, doors, guards and
 * dangers are the same; this only decides what to do next, between one step and another.
 *
 * It lives on the traveller (attrs.auto) beside the destination ('navigate'), and counts for nothing
 * once that changes. The host asks for each turn (autoTurn in engine.ts, autoGo in area-do.ts) while
 * the player is connected and not already on their way.
 */
import { changingCourse, headingOf, navigationFrom, routeNow, type RouteStep } from "./bookmarks";
import { barrierOn, mayPass } from "./building";
import { can } from "./capabilities";
import { blockedExits, canAct, carriedBy, inFight, stepEnergy, travelBlock } from "./commands";
import { t } from "./markup";
import { energyRate } from "./recovery";
import { attitudeOf } from "./relationships";
import { isCargo } from "./runs";
import { sheltered } from "./shelter";
import { Out, isAlive, isAwake, type AreaState } from "./state";
import { canSee } from "./stealth";
import { rideOf } from "./transport";
import { onJourney, ownTrip, tripOf } from "./trips";
import type { Entity } from "./types";
import { needsUrination } from "./urination";

export interface Auto {
  area: string;
  on: boolean;
  /** Real ms to let pass before the next turn, when it isn't the usual beat. */
  wait?: number;
  /** Sitting down until they have this much energy. */
  restTo?: number;
  /** Moves left when last worked out. */
  left?: number;
  /** Health they were content to go on with. */
  hp?: number;
  /** The same step tried over and over gets nowhere. */
  tried?: { step: string; times: number };
}

export interface AutoView { to: string; on: boolean; /** How it stands: "12 moves to go", "resting, about 5 min". */ note: string }

/** Their auto travel, going or paused, if it's still about where they're heading. */
export function autoOf(me: Entity | undefined): Auto | undefined {
  const a = me?.attrs?.auto as Auto | undefined;
  return a && headingOf(me)?.area === a.area ? a : undefined;
}
export const autoOn = (me: Entity | undefined): boolean => !!autoOf(me)?.on;

/** Start for wherever they're heading, or carry on after a pause. */
export function startAuto(s: AreaState, me: Entity): void {
  const area = headingOf(me)?.area;
  if (!area) return;
  const route = s.area.journeyStop ? undefined : routeNow(s, me, area, navigationFrom(s, me));
  const left = s.area.journeyStop ? autoOf(me)?.left : route && route.length + (changingCourse(s, me) ? 1 : 0);
  me.attrs!.auto = { area, on: true, wait: s.config.trips.auto.startMs, hp: me.stats?.hp, ...(left ? { left } : {}) } satisfies Auto;
  s.touch(me);
}

/** Stop taking steps, keeping the destination. Says so, unless what stopped them says it already. */
export function pauseAuto(s: AreaState, me: Entity, why?: string): Out {
  const a = autoOf(me), out = new Out();
  if (!a?.on) return out;
  me.attrs!.auto = { area: a.area, on: false, ...(a.left ? { left: a.left } : {}) } satisfies Auto;
  s.touch(me);
  return why === undefined ? out : out.to(me.id, t("sys", `${why ? `${why} ` : ""}You pause on your way to ${headingOf(me)!.label}.`));
}

/** Trouble doesn't wait for the next step. */
export function pauseForTrouble(s: AreaState, now: number): Out {
  const out = new Out();
  for (const p of s.onlinePlayers()) if (autoOn(p) && !onJourney(s, p) && (!isAwake(p, now) || inFight(s, p, now))) out.merge(pauseAuto(s, p, ""));
  return out;
}

export function autoView(s: AreaState, me: Entity, now: number): AutoView | undefined {
  const a = autoOf(me);
  if (!a || a.area === s.area.id && !changingCourse(s, me)) return undefined;
  const restMs = a.on && a.restTo !== undefined && me.conditions?.resting ? restLeft(s, me, a.restTo, now) : undefined;
  const note = restMs ? restMs < 60_000 ? "resting a moment" : `resting, about ${Math.round(restMs / 60_000)} min` : a.left ? `${a.left} move${a.left === 1 ? "" : "s"} to go` : "on your way";
  return { to: headingOf(me)!.label, on: a.on, note };
}

function restLeft(s: AreaState, me: Entity, to: number, now: number): number {
  const hours = Math.max(0, to - (me.needs?.energy ?? 100)) / Math.max(1, energyRate(s, me, now, false));
  return Math.ceil(hours * 3_600_000 / s.config.time.scale);
}

/** Something plain they're carrying for it: nothing they'd mind losing, and the one that wastes least. */
export function ration(s: AreaState, me: Entity, need: "hunger" | "thirst"): Entity | undefined {
  const much = (i: Entity) => need === "thirst" ? i.food?.water ?? 0 : i.food?.nutrition ?? 0, want = me.needs?.[need] ?? 0;
  return carriedBy(s, me)
    .filter((i) => i.food && much(i) > 0 && can(i, "drink") === (need === "thirst") && !i.medicine && (!i.portions || i.portions.remaining > 0)
      && !i.food.alcohol && !i.food.caffeine && !(i.attrs?.effects as unknown[] | undefined)?.length && !isCargo(i) && !i.attrs?.keepsake)
    .sort((a, b) => Math.abs(want - much(a)) - Math.abs(want - much(b)) || (a.id < b.id ? -1 : 1))[0];
}

/** How much energy to sit down for, if they should: enough for the walk ahead, or a good rest's worth. */
function restFor(s: AreaState, me: Entity, route: RouteStep[], now: number): number | undefined {
  const cfg = s.config.trips.auto, energy = me.needs?.energy ?? 100, step = stepEnergy(s, me, route[0]!.exit), least = s.config.energy.minToMove;
  // Long roads have their own stops for rest (planLongTravel), so only the walk as far as one counts.
  const road = route.findIndex((x) => x.exit.overland), enough = least + step * (road < 0 ? route.length : road);
  if (energy >= enough || energy >= (sheltered(s, me) ? cfg.shelterBelow : cfg.restBelow)) return undefined;
  // Not beside somebody who means them harm, while they can still walk.
  const near = s.here().some((e) => e.npc && isAlive(e) && isAwake(e, now) && !e.conditions?.bound && canSee(s, me, e, now) && (e.npc.temper === "aggressive" || attitudeOf(e, me) === "hostile"));
  if (near && energy >= least + step) return undefined;
  return Math.min(cfg.restTo, Math.ceil(enough));
}

/**
 * One thing: a step, a drink, sitting down, getting up. `run` is the player's own command line.
 * `again` is when to ask next (real ms); without it, there's nothing to do until something happens.
 */
export function autoStep(s: AreaState, me: Entity, now: number, run: (line: string) => Out): { out: Out; again?: number } {
  const a = autoOf(me), beat = s.config.trips.auto.beatMs;
  if (!a?.on || !me.player?.online || tripOf(s, me) || a.area === s.area.id) return { out: new Out() };
  const stop = (why: string) => ({ out: pauseAuto(s, me, why) });
  delete a.wait;
  s.touch(me);
  if (canAct(s, me, now) || inFight(s, me, now) || s.area.journeyStop) return stop("");
  const { hp = 0, maxHp = 1 } = me.stats ?? {};
  if (hp < (a.hp ?? 0) && hp < maxHp * s.config.trips.auto.hurtBelow) return stop("You're hurt.");

  const route = routeNow(s, me, a.area), next = route?.[0];
  if (!route || !next) return stop("You can't find the way from here.");
  a.left = route.length;

  if (needsUrination(me, now)) return { out: run("urinate"), again: beat };
  const n = me.needs;
  for (const need of ["thirst", "hunger"] as const) {
    if (!n || n[need] < s.config.needs.warnAt) continue;
    const item = ration(s, me, need), was = n[need];
    if (!item) continue;
    const out = run(`${need === "thirst" ? "drink" : "eat"} #${item.id}`);
    if (n[need] < was) return { out, again: beat };
  }

  if (me.conditions?.resting) {
    if (a.restTo !== undefined && (n?.energy ?? 100) < a.restTo) return { out: new Out(), again: Math.min(6000, Math.max(1000, restLeft(s, me, a.restTo, now))) };
    delete a.restTo;
    return { out: run("stand"), again: beat };
  }
  delete a.restTo;
  const rest = rideOf(s, me) ? undefined : restFor(s, me, route, now);
  if (rest !== undefined) {
    const out = run("rest");
    if (!me.conditions?.resting) return { out: out.merge(pauseAuto(s, me, "")) };
    a.restTo = rest;
    return { out, again: 1000 };
  }

  const held = blockedExits(s, me, now)[next.dir];
  if (held) return stop(`${held.by[0]!.toUpperCase()}${held.by.slice(1)} is in the way.`);
  // By hand, going at a shut door means breaking it down. That's for them to choose.
  const bar = barrierOn(s, next.exit);
  if (bar && !mayPass(s, me, bar.b)) return stop(`${bar.b.door ? "A locked door" : "A barricade"} blocks the way ${next.dir}.`);
  const behind = s.onlinePlayers().find((p) => p !== me && p.player!.following === me.name && !p.player!.followingNpc && isAwake(p, now) && !!travelBlock(s, p, !!next.exit.overland));
  if (behind) return stop(`${behind.name} can't keep up.`);

  const step = `${s.area.id}:${next.go}`, times = a.tried?.step === step ? a.tried.times + 1 : 1;
  if (times > 3) return stop("You aren't getting anywhere.");
  a.tried = { step, times };
  const out = run(next.go);
  // It said why not.
  if (!ownTrip(s, me) && !out.transfers.some((x) => x.entity === me.id)) out.merge(pauseAuto(s, me, ""));
  return { out };
}

/** How long to let pass before the next turn: long enough to see where they are, longer somewhere new. */
export function autoWait(s: AreaState, me: Entity): number {
  return autoOf(me)?.wait ?? s.config.trips.auto.beatMs;
}

/** One move nearer, until the way is worked out again. */
export function nearer(s: AreaState, me: Entity | undefined): void {
  const a = autoOf(me);
  if (!a?.left || a.left < 2) return;
  a.left--;
  s.touch(me!);
}

/** Somewhere they've never been takes longer to take in. */
export function lookRound(s: AreaState, me: Entity): void {
  const a = autoOf(me);
  if (!a?.on) return;
  a.wait = s.config.trips.auto.newMs;
  s.touch(me);
}

