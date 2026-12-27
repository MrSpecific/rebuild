// Getting somewhere takes a moment of real time, shown on the bar over the command line.
//
// The rules are checked when a player sets off and again when they get there, and nothing is paid
// or moved until then: stopping on the way costs nothing. The host (area-do.ts) holds the timer and
// calls finishTrip in engine.ts when it's up. Anything that runs commands without `ctx.trips`
// (tests, NPCs, the game master) still moves at once.

import type { GameConfig } from "./config";
import type { AreaState } from "./state";
import type { Direction, Entity } from "./types";

/** What they're on their way to do: take a way out of here, or make a long journey. */
export type TripGoal =
  | { kind: "way"; dir: Direction; verb: string }
  | { kind: "flee" }
  | { kind: "travel"; to: string }
  | { kind: "visit"; to: string }
  /** Not a journey, but it takes a moment just the same: one of the jobs on a shift (shifts.ts). */
  | { kind: "shift"; way: string; task: number };

export interface Trip { goal: TripGoal; /** Where they set off from. */ area: string; until: number; total: number }

/** Real ms for one step out of doors, or a road this many hours long (at the pace they're going). */
export function stepMs(cfg: GameConfig["trips"], pace: number, how: string): number {
  const by = how === "sneak" ? cfg.sneak : how === "rush" ? cfg.rush : 1;
  return Math.round(Math.max(cfg.leastMs, cfg.stepMs * pace) * by);
}
export function roadMs(cfg: GameConfig["trips"], hours: number, how: string): number {
  const by = how === "sneak" ? cfg.sneak : how === "rush" ? cfg.rush : 1;
  return Math.round(Math.min(cfg.mostMs, (cfg.roadMs + cfg.roadHourMs * Math.sqrt(hours)) * by));
}

/** The trip this player is making from here, if any. */
export function ownTrip(s: AreaState, p: Entity | undefined): Trip | undefined {
  const trip = p?.attrs?.trip as Trip | undefined;
  return trip?.area === s.area.id ? trip : undefined;
}

/** Their own trip, or that of whoever they're following or riding with: it's the same wait. */
export function tripOf(s: AreaState, p: Entity): Trip | undefined {
  const own = ownTrip(s, p);
  if (own) return own;
  const lead = p.player?.following && !p.player.followingNpc ? s.playerByName(p.player.following) : undefined;
  const ride = s.get(p.attrs?.riding as string | undefined);
  const driver = ride?.loc.area === s.area.id ? s.get(ride.attrs?.driver as string | undefined) : undefined;
  return [lead, driver].map((x) => (x && x.id !== p.id && x.loc.area === s.area.id ? ownTrip(s, x) : undefined)).find((x) => x && x.goal.kind !== "shift");
}

/** Set off. Asking again for the way they're already going changes nothing. */
export function startTrip(s: AreaState, me: Entity, goal: TripGoal, ms: number, realNow: number): { fresh: boolean } {
  const was = ownTrip(s, me);
  const same = was && was.until > realNow && JSON.stringify(was.goal) === JSON.stringify(goal);
  (me.attrs ??= {}).trip = same ? { ...was } : { goal, area: s.area.id, until: realNow + ms, total: ms } satisfies Trip;
  s.touch(me);
  return { fresh: !same };
}

export function endTrip(s: AreaState, me: Entity | undefined): boolean {
  if (!me?.attrs?.trip) return false;
  delete me.attrs.trip;
  s.touch(me);
  return true;
}

/** Things you can do without breaking step: looking about, talking, and checking what you have. Anything else stops you. */
const ON_THE_MOVE = /^\s*(?:$|['":]|(?:look|l)(?!\s+for\b)\b|(?:examine|x|read|say|yell|shout|whisper|tell|emote|me|gsay|psay|inventory|inv|i|score|status|map|exits|help|commands|who|news|time|weather|friends|jobs|quests|journal|skills|standing|factions|compare|inspect|wave|nod|smile|bookmarks|route|unsneak|stop sneaking)\b|\?)/i;
export const keepsWalking = (line: string): boolean => ON_THE_MOVE.test(line);
