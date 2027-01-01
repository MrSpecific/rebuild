import { weatherExposure } from "./weather-exposure";
import { exert } from "./fitness";
// Getting somewhere takes a moment of real time, shown on the bar over the command line.
//
// The route is checked on departure and arrival. Saved needs budgets are paid as time passes;
// stopping keeps the costs of the distance already walked. The host holds a durable alarm and
// calls finishTrip in engine.ts when it's up. Anything that runs commands without `ctx.trips`
// (tests, NPCs, the game master) still moves at once unless recovery stops are needed.

import type { GameConfig } from "./config";
import type { AreaState } from "./state";
import type { Direction, Entity } from "./types";

/** What they're on their way to do: take a way out of here, or make a long journey. */
export type TripGoal =
  | { kind: "way"; dir: Direction; verb: string; /** Only as far as this fork on it (forks.ts). */ fork?: string }
  | { kind: "flee" }
  | { kind: "travel"; to: string }
  | { kind: "visit"; to: string }
  /** Not a journey, but it takes a moment just the same: one of the jobs on a shift (shifts.ts). */
  | { kind: "shift"; way: string; task: number }
  /** Nor is this: a set of something (exercise.ts). */
  | { kind: "exercise"; id: string };

/** Takes a moment, but goes nowhere. */
export const staysPut = (trip: Trip | undefined): boolean => trip?.goal.kind === "shift" || trip?.goal.kind === "exercise";

export interface LongTravel { extraMs: number; arrivalEnergy: number; recoveries: Record<string, { cost: number; energy: number }> }
export interface TravelNeeds { energy: number; hunger: number; thirst: number }
export interface Trip { goal: TripGoal; /** Where they set off from. */ area: string; until: number; total: number; destination?: string; longTravel?: LongTravel;
  /** Saved with the departure plan: sitting in a parked ride is not travelling aboard it. */
  work?: Record<string, "riding" | "steering">;
  /** Current leg on the original route: 0 is departure, 1 is destination. */
  leg?: { from: number; to: number };
  returnFrom?: number;
  journey?: { seed: string; stops: number; covered?: number; nextDetail: number; encounterAt: number; checked: boolean; /** Times something has been looked for so far. */ checks?: number; discovering?: number; seen?: string[]; /** Forks they've been told are coming up. */ forks?: string[]; offer?: { kind: NonNullable<import("./types").AreaDef["journeyStop"]>["kind"]; expires: number; plan?: import("./waysides").WaysidePlan; /** What they were told of it. */ sight?: string; area?: import("./types").AreaDef; description?: string } };
  progress?: { long: boolean; fraction: number; people: Record<string, TravelNeeds> } }

export const isLongTrip = (trip: Trip | undefined): boolean => !!trip && (trip.progress?.long ?? (!!trip.longTravel || trip.goal.kind === "travel" || trip.goal.kind === "visit"));
export const onJourney = (s: AreaState, p: Entity): boolean => { const trip = tripOf(s, p); return !!trip && !staysPut(trip) && trip.goal.kind !== "flee"; };
export function travelWork(s: AreaState, p: Entity): "walking" | "riding" | "steering" {
  const trip = tripOf(s, p);
  if (!trip || staysPut(trip) || trip.goal.kind === "flee") return "walking";
  if (trip.work?.[p.id]) return trip.work[p.id]!;
  // Ferry trips saved before work roles were recorded still have their actual crossing.
  const goal = trip.goal;
  const exit = goal.kind === "way" ? s.area.exits.find(x => x.dir === goal.dir) : undefined;
  return exit?.kind === "boat" && !exit.afloat ? "riding" : "walking";
}

export const tripFraction = (trip: Trip, realNow?: number): number => realNow === undefined
  ? trip.progress?.fraction ?? 0
  : Math.min(1, Math.max(0, (realNow - (trip.until - trip.total)) / Math.max(1, trip.total)));
export const routePosition = (trip: Trip, realNow?: number): number => {
  const from = trip.leg?.from ?? trip.journey?.covered ?? 0, to = trip.leg?.to ?? 1;
  return from + (to - from) * tripFraction(trip, realNow);
};
export const returning = (trip: Trip | undefined): boolean => trip?.leg?.to === 0;

/** Apply only the newly travelled fraction. Food and drink remain useful; never reset arrival needs. */
export function advanceTrips(s: AreaState, realNow: number): void {
  for (const owner of s.here()) {
    const trip = ownTrip(s, owner), progress = trip?.progress;
    if (!trip || !progress) continue;
    const fraction = tripFraction(trip, realNow);
    const delta = fraction - progress.fraction;
    if (delta <= 0) continue;
    for (const [id, cost] of Object.entries(progress.people)) {
      const p = s.get(id);
      if (!p?.needs || p.loc.area !== s.area.id || tripOf(s, p) !== trip) continue;
      const climate = weatherExposure(s, p, s.now, true);
      const hours = trip.total * delta * s.config.time.scale / 3_600_000;
      p.needs.hunger = Math.min(100, p.needs.hunger + cost.hunger * delta * climate.hungerMult);
      p.needs.thirst = Math.min(100, p.needs.thirst + cost.thirst * delta * climate.thirstMult);
      p.needs.energy = Math.max(0, Math.min(100, (p.needs.energy ?? 100) - cost.energy * delta - climate.energyDrain * hours));
      if (travelWork(s, p) === "walking") exert(s, p, cost.energy * delta, s.now);
      s.touch(p);
    }
    progress.fraction = fraction;
    s.touch(owner);
  }
}

/** Rest stops bridge an energy deficit; they do not replenish food, water, fares or fuel. */
export function planLongTravel(cfg: GameConfig, people: { id: string; energy: number; cost: number }[], load = 1): LongTravel | undefined {
  const recoveries = Object.fromEntries(people.filter(p => p.cost + cfg.energy.minToMove > p.energy).map(p => [p.id, { cost: p.cost, energy: p.energy }]));
  if (!Object.keys(recoveries).length) return;
  const deficit = Math.max(...Object.values(recoveries).map(p => p.cost + cfg.energy.minToMove - p.energy));
  const r = cfg.trips.longTravel;
  return { recoveries, extraMs: Math.round(Math.min(r.mostMs, Math.max(r.leastMs, deficit * r.perEnergyMs) * load)), arrivalEnergy: r.arrivalEnergy };
}

export function realTravelTime(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return seconds < 60 ? `${seconds} seconds` : `${Math.floor(seconds / 60)} minute${seconds >= 120 ? "s" : ""}${seconds % 60 ? ` ${seconds % 60} seconds` : ""}`;
}

/** Real ms for one step out of doors, or a road this many hours long (at the pace they're going). */
export function stepMs(cfg: GameConfig["trips"], pace: number, how: string): number {
  const by = how === "sneak" ? cfg.sneak : how === "rush" ? cfg.rush : how === "haul" ? cfg.haul : 1;
  return Math.round(Math.max(cfg.leastMs, cfg.stepMs * pace) * by);
}
export function roadMs(cfg: GameConfig["trips"], hours: number, how: string): number {
  const by = how === "sneak" ? cfg.sneak : how === "rush" ? cfg.rush : how === "haul" ? cfg.haul : 1;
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
  return [lead, driver].map((x) => (x && x.id !== p.id && x.loc.area === s.area.id ? ownTrip(s, x) : undefined)).find((x) => x && !staysPut(x));
}

/** Set off. Asking again for the way they're already going changes nothing. */
export function startTrip(s: AreaState, me: Entity, goal: TripGoal, ms: number, realNow: number, details: Pick<Trip, "longTravel" | "destination" | "progress" | "work"> = {}): { fresh: boolean } {
  const was = ownTrip(s, me);
  const same = was && was.until > realNow && JSON.stringify(was.goal) === JSON.stringify(goal);
  if (!same && details.progress) {
    const hours = ms * s.config.time.scale / 3_600_000;
    for (const cost of Object.values(details.progress.people)) {
      cost.hunger = Math.max(cost.hunger, s.config.needs.hungerPerHour * hours);
      cost.thirst = Math.max(cost.thirst, s.config.needs.thirstPerHour * hours);
    }
  }
  (me.attrs ??= {}).trip = same ? { ...was } : { goal, area: s.area.id, until: realNow + ms, total: ms, ...details } satisfies Trip;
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
const ON_THE_MOVE = /^\s*(?:$|['":]|(?:look|l)(?!\s+for\b)\b|(?:turn back|turn around|turn off$|carry on$|pronouns|examine|x|read|say|yell|shout|whisper|tell|emote|me|gsay|psay|inventory|inv|i|pack|score|status|map|exits|help|commands|who|news|time|weather|friends|friend|jobs|quests|journal|skills|standing|factions|compare|inspect|wave|nod|smile|bookmarks|route|unsneak|stop sneaking|eat|drink|sip|snack|radio|transmit|recipes|cook|fry|craft|make|journey|auto|autotravel|pause|resume|continue)\b|\?)/i;
export const keepsWalking = (line: string): boolean => ON_THE_MOVE.test(line) || /^\s*(?:navigate|nav|heading|goto|headto|travel|go\s+(?:to|towards?)|focus|unfocus|star|unstar|abandon(?!\s+base\b)|maintain|sharpen|hone|whet|clean|wax)\b/i.test(line);
