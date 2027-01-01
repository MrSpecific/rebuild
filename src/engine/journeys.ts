import { weatherWind } from "./weather-details";
/** Short-lived roadside scenes. Route clocks and paid needs survive every stop. */
import { lookupArea } from "./bookmarks";
import { MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { idleSince } from "./idle";
import { environmentOf } from "./environment";
import { roadsideEnemies } from "./encounter-scaling";
import { lightHere } from "./interact";
import { varyLine } from "./narration";
import { prosePick } from "./surfaces";
import { autoOf, pauseAuto, startAuto } from "./auto-travel";
import { Out, isAlive, isAwake, type AreaState } from "./state";
import { rideOf, ridingWork } from "./transport";
import { staysPut, advanceTrips, endTrip, isLongTrip, ownTrip, realTravelTime, tripOf, returning, routePosition, tripFraction, type Trip } from "./trips";
import { t as mk } from "./markup";
import type { AreaDef, Entity, RoadFork } from "./types";
import { fillWay, wayWord, WAYSIDE_MEMORY, buildWayside, countryAlong, planPause, planWayside, sightWayside, type RouteCountry, type WaysidePlan } from "./waysides";

export type StopKind = NonNullable<AreaDef["journeyStop"]>["kind"];
export interface JourneyRest { trip: Trip; leader: string; stop: string; remaining: number }
export const restOf = (p: Entity): JourneyRest | undefined => p.attrs?.journeyRest as JourneyRest | undefined;
export const canJourneyStop = (trip: Trip | undefined): boolean => !!trip?.destination && !staysPut(trip) && (isLongTrip(trip) || trip.total >= 10_000);
export const JOURNEY_MEMORY_MS = 30 * 60_000;
/** An undirected route with a position measured from its lexically first endpoint. */
export function journeyRoute(origin: string, destination: string, fraction: number): { route: string; position: number } {
  const forward = origin < destination, position = Math.max(0, Math.min(1, Number.isFinite(fraction) ? fraction : 0));
  return { route: JSON.stringify([origin, destination].sort()), position: forward ? position : 1 - position };
}
export const journeyFraction = routePosition;
const offerWords = (offer: NonNullable<NonNullable<Trip["journey"]>["offer"]>) => offer.area
  ? offer.description ?? "You see somewhere to stop, just off to one side."
  : offer.sight ?? AMBUSH;
const AMBUSH = "Somebody steps out in front of you, armed, and isn't moving. You have to stop!";
/** What a journey might come upon. Repeats make a thing likelier. */
export const SIGHTS = ["none", "none", "none", "shelter", "shelter", "natural", "natural", "friendly", "friendly", "hostile", "ambush"] as const;
/** On a short road, and after the first thing on a long one, nobody is lying in wait. */
export const QUIET_SIGHTS = ["none", "none", "none", "none", "shelter", "shelter", "natural", "natural", "friendly"] as const;
/** A glimpse of what is there now, never the NPC/loot fixtures from its original generation. */
export function journeySceneDescription(s: AreaState): string {
  if (s.weather?.condition === "fog") return "There's somewhere to stop, just visible through the fog.";
  if (!lightHere(s, s.now)) return "It's dark, but it looks as if there's somewhere to stop, off to one side.";
  const feature = `Just off the ${wayHere(s)} you see ${s.area.journeyStop?.look ?? "room to stop"}.`;
  const people = s.here().some(e => (e.npc || e.player?.online) && isAlive(e) && !e.concealment);
  const loose = s.here().some(e => e.kind === "item" && !e.fixed);
  return `${feature} ${people ? "Someone is already there." : "No one is in plain sight."}${loose ? " Something has been left on the ground." : ""}`;
}
const detailsEvery = (seed: string) => prosePick(seed, [28_000, 34_000, 41_000]);
const waterRoute = (s: AreaState, trip: Trip) => trip.goal.kind === "way" && s.area.exits.find(x => x.dir === (trip.goal as { dir: string }).dir)?.kind === "boat";

export function turnBackProblem(s: AreaState, p: Entity, realNow: number): string | undefined {
  const rest = restOf(p), trip = tripOf(s, p) ?? rest?.trip;
  if (!trip?.destination || staysPut(trip) || trip.goal.kind === "flee") return "You are not travelling anywhere to turn back from.";
  if (rest ? rest.leader !== p.id : ownTrip(s, p) !== trip) return "Ask whoever is leading this journey to turn back.";
  if (returning(trip)) return "You are already on your way back.";
  if (!rest && realNow >= trip.until) return "You are already arriving. Set off back from there.";
  const origin = rest ? lookupArea(trip.area) : s.area;
  if (trip.goal.kind === "way" && origin?.exits.find(x => x.dir === (trip.goal as { dir: string }).dir)?.kind === "boat") return "This crossing must reach its landing before you can head back.";
}

/** Retrace the distance already covered, keeping costs already paid and charging for the return leg. */
function reversedTrip(old: Trip, realNow: number): Trip {
  const trip = structuredClone(old), position = routePosition(old, realNow);
  const span = Math.abs((old.leg?.to ?? 1) - (old.leg?.from ?? old.journey?.covered ?? 0));
  const scale = span > 0 ? position / span : 0;
  trip.total = Math.max(1, Math.round(old.total * scale));
  trip.until = realNow + trip.total;
  trip.leg = { from: position, to: 0 };
  trip.returnFrom = position;
  if (trip.progress) {
    trip.progress.fraction = 0;
    for (const cost of Object.values(trip.progress.people)) {
      cost.energy *= scale; cost.hunger *= scale; cost.thirst *= scale;
    }
  }
  if (trip.journey) {
    trip.journey.seed += `:back:${realNow}`;
    trip.journey.nextDetail = realNow + detailsEvery(trip.journey.seed);
    trip.journey.encounterAt = realNow + trip.total / 2;
    delete trip.journey.offer; delete trip.journey.discovering;
  }
  return trip;
}

export function turnBack(s: AreaState, p: Entity, realNow: number): Out {
  const problem = turnBackProblem(s, p, realNow);
  if (problem) return new Out().to(p.id, problem);
  if (restOf(p)) return resumeJourney(s, p, realNow, false, true);
  advanceTrips(s, realNow);
  const old = ownTrip(s, p)!, people = s.here().filter(e => tripOf(s, e) === old);
  const trip = reversedTrip(old, realNow);
  p.attrs!.trip = trip;
  for (const member of people) {
    delete member.attrs?.heading;
    s.touch(member);
  }
  return new Out().to(people.map(e => e.id), `You turn back toward ${s.area.name}. About ${realTravelTime(trip.total)} to retrace your steps.`);
}

/** The next fork on the road they're on, and how long until they reach it. */
export function forkAhead(s: AreaState, trip: Trip | undefined, realNow: number): (RoadFork & { inMs: number }) | undefined {
  if (!trip || trip.goal.kind !== "way" || trip.goal.fork || trip.goal.verb === "haul" || realNow >= trip.until) return undefined;
  const { dir } = trip.goal, road = s.area.exits.find(x => x.dir === dir);
  if (!road?.forks || road.to !== trip.destination) return undefined;
  const at = routePosition(trip, realNow), to = trip.leg?.to ?? 1, left = Math.abs(to - at);
  const next = road.forks.filter(f => to > at ? f.at > at && f.at < to : f.at < at && f.at > to).sort((a, b) => Math.abs(a.at - at) - Math.abs(b.at - at))[0];
  return next && { ...next, inMs: Math.abs(next.at - at) / left * (trip.until - realNow) };
}

/**
 * The rest of this trip, ending somewhere else on the same road: at the same pace, for the same cost a mile.
 * `at` and the leg are measured along the way to wherever it now ends.
 */
function reroute(trip: Trip, goal: Trip["goal"], destination: string, leg: { from: number; to: number }, ms: number, realNow: number): Trip {
  const next = structuredClone(trip), share = ms / Math.max(1, trip.total);
  Object.assign(next, { goal, destination, leg, total: Math.max(1, Math.round(ms)) });
  next.until = realNow + next.total;
  delete next.returnFrom;
  if (next.progress) {
    next.progress.fraction = 0;
    for (const cost of Object.values(next.progress.people)) { cost.energy *= share; cost.hunger *= share; cost.thirst *= share; }
  }
  if (next.journey) {
    next.journey.covered = Math.min(1, leg.from);
    next.journey.nextDetail = realNow + detailsEvery(next.journey.seed);
    delete next.journey.offer; delete next.journey.discovering;
  }
  return next;
}

/** Leave the road at the next fork, instead of carrying on past it. */
export function turnOff(s: AreaState, p: Entity, realNow: number): Out {
  const trip = tripOf(s, p), fork = forkAhead(s, trip, realNow), out = new Out();
  if (trip?.goal.kind === "way" && trip.goal.fork) return out.to(p.id, "You're turning off already.");
  if (!trip || !fork) return out.to(p.id, "There's no turning ahead.");
  if (ownTrip(s, p) !== trip) return out.to(p.id, "Ask whoever is leading this journey to turn off.");
  advanceTrips(s, realNow);
  const people = s.here().filter(e => tripOf(s, e) === trip);
  // Turning off by hand is a change of plan, so what they were travelling to can wait.
  out.merge(pauseAuto(s, p));
  p.attrs!.trip = reroute(trip, { ...trip.goal as Extract<Trip["goal"], { kind: "way" }>, fork: fork.to }, fork.to, { from: routePosition(trip, realNow) / fork.at, to: 1 }, fork.inMs, realNow);
  s.touch(p);
  return out.to(people.map(e => e.id), `You'll turn off at ${fork.name}.`);
}

/** Go on past the fork they were going to turn off at. */
export function passFork(s: AreaState, p: Entity, realNow: number): Out {
  const trip = tripOf(s, p), goal = trip?.goal, out = new Out();
  const road = goal?.kind === "way" ? s.area.exits.find(x => x.dir === goal.dir) : undefined;
  const fork = goal?.kind === "way" ? road?.forks?.find(f => f.to === goal.fork) : undefined;
  if (!trip || !road || !fork || returning(trip) || realNow >= trip.until) return out.to(p.id, "You're not turning off anywhere.");
  if (ownTrip(s, p) !== trip) return out.to(p.id, "Ask whoever is leading this journey to carry on.");
  advanceTrips(s, realNow);
  const at = routePosition(trip, realNow) * fork.at, from = (trip.leg?.from ?? trip.journey?.covered ?? 0) * fork.at;
  const ms = trip.total * (1 - at) / Math.max(0.001, Math.abs(fork.at - from));
  const next = reroute(trip, { kind: "way", dir: road.dir, verb: (goal as { verb: string }).verb }, road.to, { from: at, to: 1 }, ms, realNow);
  const spent = Object.entries(next.progress?.people ?? {}).some(([id, cost]) => cost.energy + s.config.energy.minToMove > (s.get(id)?.needs?.energy ?? 100));
  if (spent) return out.to(p.id, `That's further than you can go without a rest. Stop at ${fork.name} first.`);
  const people = s.here().filter(e => tripOf(s, e) === trip);
  p.attrs!.trip = next;
  s.touch(p);
  return out.to(people.map(e => e.id), `You'll carry on past ${fork.name}. About ${realTravelTime(next.total)} to go.`);
}

function memory(s: AreaState, p: Entity, trip: Trip): NonNullable<Trip["journey"]> {
  if (!trip.journey) {
    const start = trip.until - trip.total, seed = `${p.id}:${trip.area}:${trip.destination}:${start}`;
    trip.journey = { seed, stops: 0, nextDetail: start + detailsEvery(seed), encounterAt: start + trip.total * prosePick(seed, [0.35, 0.45, 0.55]), checked: false };
    s.touch(p);
  }
  return trip.journey;
}

/** What people stopped here would call what they came along. */
const wayHere = (s: AreaState) => wayWord(!s.area.journeyStop?.trail);

/** Only describe known route context and the actual regional weather/ground state. */
export function journeyDetail(s: AreaState, p: Entity): string {
  const trip = tripOf(s, p);
  if (!trip) return "";
  const env = s.area.environment, sky = s.weather?.condition, way = wayWord(countryOf(s, trip).road), water = waterRoute(s, trip);
  const lines = water ? ["The bank you left is a good way behind you now.", "Water goes by. It's hard to say how fast.", "There's nothing to do but wait for the other side."]
    : ["You try to work out how far you've come, and give up.", "You look back, and where you started is already gone.", `The ${way} goes round a bend, and there's more of it.`, "Nothing happens for a while. It makes a change.",
      ...(p.attrs?.riding ? [] : ["One foot, then the other. You stop noticing after a while.", "You shift the weight on your shoulders and keep going.", "You catch yourself counting steps, and lose count."])];
  if (!water) {
    if ((env?.treeCover ?? 0) > 0.5 || s.area.tags?.includes("forest")) lines.push(`The trees meet over the ${way} here.`, "Trees, and then more trees. Now and then there's a gap, and something a long way off in it.");
    else if ((env?.buildingDensity ?? 0) > 0.4 || s.area.tags?.includes("urban")) lines.push("Empty houses go by, and you look in the windows without meaning to.", "You pass a row of shops, and then another just like it.");
    else if (env?.terrain === "mountains" || env?.terrain === "hills") lines.push(`The ${way} goes up, and then down, and you can never see more than one hill of it.`);
    if (s.ground?.snowCm && s.ground.snowCm >= 1) lines.push(`There's snow on the ${way}, and it makes everything look farther off.`);
  }
  if (sky === "rain" || sky === "drizzle") lines.push("The rain gets in at your collar.", "You've stopped trying to keep dry.");
  if (sky === "snow") lines.push("Snow is collecting on your shoulders.");
  if (sky === "fog") lines.push("Things come up out of the fog one at a time, and turn out to be nothing much.");
  if (sky === "storm") lines.push("The rain is coming at you sideways.");
  if (sky === "heatwave") lines.push("It's hot, and there's less shade than you were hoping for.");
  if (s.weather && weatherWind(s.weather) > 25) lines.push("The wind has hold of every loose strap you've got.");
  if (s.weather?.visibilityM !== undefined && s.weather.visibilityM < 500) lines.push("You can't see far. You keep your eyes on the next few yards.");
  if (s.weather?.weatherCode === 66 || s.weather?.weatherCode === 67) lines.push("The rain is half ice, and it stings.");
  if (s.weather?.weatherCode === 96 || s.weather?.weatherCode === 99) lines.push("Hail bounces off your pack, and off you.");
  return varyLine(s, p, "journey:detail", lines);
}
/** "There's a turning ahead for Harrisburg. [turn off]" */
const forkWords = (f: RoadFork) => `There's a turning ahead for ${f.sign}. ${mk("dir", "turn off")}`;
export function journeyLook(s: AreaState, p: Entity): string | undefined {
  const trip = tripOf(s, p);
  if (!trip || staysPut(trip)) return;
  const to = returning(trip) ? s.area.name : trip.destination && (lookupArea(trip.destination)?.name ?? s.neighbourNames[trip.destination]);
  const offer = trip.journey?.offer, fork = forkAhead(s, trip, trip.until - trip.total * (1 - tripFraction(trip)));
  return `${returning(trip) ? "On the way back" : "On the way"}${to ? ` to ${to}` : ""}. ${journeyDetail(s, p)}${offer ? `\n${offerWords(offer)} Use 'journey stop' to investigate or 'journey pass' to keep going.` : ""}${fork ? `\n${forkWords(fork)}` : ""}\n${canJourneyStop(trip) ? "'stop' pauses at a roadside stop; 'journey resume' continues from there." : "You are still on your way."}${!returning(trip) && !waterRoute(s, trip) ? " Use 'turn back' to return the way you came." : ""}`;
}
/** The country they're passing through, at this point of the way. */
function countryOf(s: AreaState, trip: Trip): RouteCountry {
  const goal = trip.goal, way = goal.kind === "way" ? s.area.exits.find(x => x.dir === goal.dir) : undefined;
  return countryAlong(s, trip.destination ? lookupArea(trip.destination) : undefined, journeyFraction(trip), way?.kind === "trail");
}
const lately = (p: Entity) => (p.attrs?.waysides as string[] | undefined) ?? [];
/**
 * Pulling over with nothing in sight. It may turn out to be worth it, but not again for a while, so
 * stopping every few steps isn't a way to live. Everyone who stopped shares the wait.
 */
function pauseHere(s: AreaState, p: Entity, trip: Trip, people: Entity[], seed: string, realNow: number): WaysidePlan | undefined {
  const { pauseMs, dangerMs } = s.config.trips.sights;
  if (people.some(e => realNow - Number(e.attrs?.pausedAt ?? -Infinity) < pauseMs)) return;
  for (const e of people) { (e.attrs ??= {}).pausedAt = realNow; s.touch(e); }
  const dest = trip.destination ? lookupArea(trip.destination) : undefined;
  const near = dest && journeyFraction(trip) >= 0.5 ? dest : s.area;
  const robbers = trip.total >= dangerMs ? roadsideEnemies(s, people.filter(e => e.player?.online), seed) : [];
  return comeUpon(s, p, trip, "rest", seed, planPause(s, countryOf(s, trip), seed, lately(p), { water: !!near.tags?.includes("water"), robbers }));
}
/** Settle on a place for them to come upon, and don't bring the same sort round again too soon. */
function comeUpon(s: AreaState, p: Entity, trip: Trip, kind: StopKind, seed: string, plan = planWayside(s, countryOf(s, trip), kind, seed, lately(p))): WaysidePlan {
  (p.attrs ??= {}).waysides = [...lately(p).filter(id => id !== plan.place), plan.place].slice(-WAYSIDE_MEMORY);
  s.touch(p);
  return plan;
}
function offerPlace(s: AreaState, p: Entity, trip: Trip, kind: StopKind, realNow: number): void {
  const m = trip.journey!, seed = `${m.seed}:sight:${m.checks ?? 0}`, plan = comeUpon(s, p, trip, kind, seed);
  const seeing = s.weather?.condition === "fog" ? "fog" : lightHere(s, s.now) ? "clear" : "dark";
  m.offer = { kind, plan, sight: sightWayside(plan, kind, seed, seeing, countryOf(s, trip).road), expires: Math.min(trip.until, realNow + 20_000) };
}

function canCreateRoadside(s: AreaState, trip: Trip, kind: StopKind | "none"): boolean {
  return kind !== "hostile" && kind !== "ambush" || roadsideEnemies(s, s.onlinePlayers().filter(e => tripOf(s, e) === trip), trip.journey?.seed ?? trip.area).length > 0;
}

export function makeJourneyStop(s: AreaState, p: Entity, trip: Trip, kind: StopKind, plan?: WaysidePlan): AreaDef {
  const m = memory(s, p, trip), destination = trip.destination!;
  const id = `journey:${m.seed}:${m.stops}`;
  const dest = lookupArea(destination), fraction = journeyFraction(trip), country = countryOf(s, trip);
  const settled = plan ?? comeUpon(s, p, trip, kind, id);
  const room = buildWayside(settled, country, id, fraction >= 0.5 && dest ? dest : s.area, kind === "rest" && !settled.luck);
  const originEnvironment = environmentOf(s.area), destinationEnvironment = dest ? environmentOf(dest) : originEnvironment;
  const coords = s.area.coords && dest?.coords ? { lat: s.area.coords.lat + (dest.coords.lat - s.area.coords.lat) * fraction, lon: s.area.coords.lon + (dest.coords.lon - s.area.coords.lon) * fraction } : s.area.coords;
  return { ...room, id, outdoor: true, region: s.area.region, zone: s.area.zone, coords, exits: [],
    journeyStop: { origin: trip.area, destination, fraction, kind, wayside: settled.place, look: fillWay(settled.look, country.road), ...(country.road ? {} : { trail: true }),
      ...(settled.visitor ? { visitor: settled.visitor } : {}),
      ...(settled.company.kind === "people" && settled.company.hurt ? { hurt: true } : {}) },
    environment: { ...room.environment, building: undefined, heightAboveGroundM: 0,
      elevationM: Math.round(originEnvironment.elevationM + (destinationEnvironment.elevationM - originEnvironment.elevationM) * fraction),
      elevationSource: { kind: "route" } },
    fixtures: kind === "hostile" || kind === "ambush" ? roadsideEnemies(s, s.onlinePlayers().filter(e => tripOf(s, e) === trip), id) : room.fixtures ?? [],
  };
}

/** Called after fixtures are spawned; these people refer to the scene they actually occupy. */
export function prepareJourneyStop(s: AreaState): void {
  const stop = s.area.journeyStop;
  if (!stop) return;
  for (const npc of s.here().filter(e => e.npc)) {
    if (stop.kind === "friendly") settleTraveller(s, npc, stop.hurt);
    s.touch(npc);
  }
}

function settleTraveller(s: AreaState, npc: Entity, hurt = false): void {
  if (!hurt && npc.template !== "survivor" && npc.template !== "drifter") return;
  const from = lookupArea(s.area.journeyStop!.destination)?.name, back = from ? `"I've come from ${from}. It took longer than I meant it to."` : undefined;
  npc.npc!.talk = hurt
    ? ['"I came down badly on my side. I can breathe. I just can\'t breathe and walk."', '"If you\'ve a bandage to spare I\'d take it. If you haven\'t, sit a minute anyway."', '"I\'ll get up in a bit. I\'ve been saying that since this morning."']
    : ['"I stopped to get the weight off my shoulders. There\'s room, if you need the same."', '"I\'ve only just arrived myself. I couldn\'t tell you whose place this was."', ...(back ? [back] : [])];
  npc.npc!.talkIn = undefined;
  s.give(npc, "water_bottle", s.now); s.give(npc, "trail_mix", s.now);
  if (hurt && npc.stats) npc.stats.hp = Math.max(1, Math.round(npc.stats.maxHp * 0.6));
}

/** Whoever comes along while people are stopped here: once per stop, with a moment's warning if they mean harm. */
export function wayVisitors(s: AreaState, now: number): Out {
  const out = new Out(), visitor = s.area.journeyStop?.visitor, clock = s.interactionClock;
  if (!visitor) return out;
  if (clock["stop:came"] !== undefined) return passThrough(s, now);
  // Nobody is robbed while they're away from the keyboard, asleep or out cold.
  const alert = s.onlinePlayers().filter(p => isAlive(p) && isAwake(p, now) && p.conditions?.resting !== "sleep" && idleSince(s, p, now) === undefined);
  if (!alert.length) return out;
  const since = clock["stop:since"] ??= now;
  if (now < since + visitor.after * MINUTE || s.here().some(e => e.npc && isAlive(e) && s.get(e.attrs?.target as string)?.loc.area === s.area.id)) return out;
  const pick = <T>(what: string, xs: readonly T[]) => prosePick(`${s.area.id}:${what}`, xs);
  const harm = TEMPLATES[visitor.templates[0]!]?.npc?.temper === "aggressive", dark = !lightHere(s, now);
  if (harm && clock["stop:warned"] === undefined) {
    clock["stop:warned"] = now;
    return out.room(visitor.kind === "animal" ? pick("near", ["Something is circling, just out of sight.", "You hear a growl, not far off."])
      : dark ? pick("near", [`You hear boots on the ${wayHere(s)}, and somebody telling somebody else to hush.`, `A light comes bobbing along the ${wayHere(s)}, and goes out.`].slice(visitor.templates.length > 1 ? 0 : 1))
        : pick("near", [`Someone has left the ${wayHere(s)} and is coming your way, weapon out.`, "Something glints. It's a weapon, and whoever has it is working their way toward you."]));
  }
  if (harm && now < clock["stop:warned"]! + MINUTE) return out;
  clock["stop:came"] = now;
  const came = visitor.templates.filter(id => Number(s.worldFlags[`spawn:${id}`] ?? 1) > 0).map(id => s.spawn(id, { area: s.area.id }, now));
  if (!came.length) return out;
  for (const npc of came) {
    if (visitor.kind === "traveller") { settleTraveller(s, npc); (npc.attrs ??= {}).passing = now + pick("stay", [10, 14, 20]) * MINUTE; }
    else if (harm) (npc.attrs ??= {}).target = alert[0]!.id;
    s.touch(npc);
    out.event({ type: "spawn", at: now, target: npc.id, text: `${npc.name} came by` });
  }
  const names = came.map(e => e.name), who = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]!, many = names.length > 1;
  const Who = who[0]!.toUpperCase() + who.slice(1);
  return out.room(visitor.kind === "traveller" ? `${Who} ${many ? "come" : "comes"} along the ${wayHere(s)}, ${many ? "see" : "sees"} you, and ${many ? "stop" : "stops"}.`
    : visitor.kind === "animal" ? `${Who} ${harm ? "comes straight at you" : "wanders into view"}.`
      : `${Who} ${many ? "come" : "comes"} at you from the ${wayHere(s)}.`);
}

/** A traveller who stopped by goes on their way, unless somebody here has given them a reason to stay. */
function passThrough(s: AreaState, now: number): Out {
  const out = new Out();
  for (const e of s.here()) {
    const until = e.npc ? e.attrs?.passing : undefined;
    if (typeof until !== "number" || now < until || !isAlive(e) || !isAwake(e, now) || e.conditions?.bound) continue;
    if (e.npc!.owner || e.npc!.mind?.deals?.length || e.npc!.mind?.goal?.kind === "follow" || s.get(e.attrs?.target as string)?.loc.area === s.area.id) continue;
    // Not in the middle of a conversation.
    if (Object.values(e.npc!.mind?.relationships ?? {}).some(r => now - (r.talk?.last ?? -Infinity) < 4 * MINUTE)) continue;
    out.room(`${e.name[0]!.toUpperCase()}${e.name.slice(1)} nods to you and goes on along the ${wayHere(s)}.`);
    out.event({ type: "despawn", at: now, target: e.id, text: `${e.name} moved on` });
    s.remove(e.id);
  }
  return out;
}

export function stopJourney(s: AreaState, p: Entity, realNow: number, kind?: StopKind): Out {
  const out = new Out(), trip = tripOf(s, p);
  if (!canJourneyStop(trip) || !trip) return out.to(p.id, "There is no long journey to pause.");
  const leader = s.here().find(e => ownTrip(s, e) === trip);
  if (leader !== p) return out.to(p.id, "Ask whoever is leading this journey to stop.");
  if (waterRoute(s, trip)) return out.to(p.id, "There is nowhere to step off during this crossing. Wait for the landing.");
  if (realNow >= trip.until) return out.to(p.id, "You are already reaching the end of this journey.");
  trip.progress ??= { long: isLongTrip(trip), fraction: tripFraction(trip, realNow), people: {} };
  advanceTrips(s, realNow);
  const people = s.here().filter(e => tripOf(s, e) === trip);
  const rides = s.here().filter(e => people.some(p => p.attrs?.riding === e.id));
  if (rides.some(ride => s.here().some(e => e.attrs?.riding === ride.id && !people.includes(e)))) return out.to(p.id, "Everyone aboard must be travelling together before you can pull over.");
  const m = memory(s, p, trip);
  const shared = !kind && m.offer && realNow <= m.offer.expires ? m.offer.area : undefined;
  const chosen = kind ?? (m.offer && realNow <= m.offer.expires ? m.offer.kind : "rest"), plan = kind ? undefined : m.offer?.plan;
  delete m.offer;
  delete m.discovering;
  if (!shared && !canCreateRoadside(s, trip, chosen)) {
    s.touch(p);
    return out.to(p.id, "There's nothing there now. You keep going.");
  }
  m.stops++;
  const area = shared ?? makeJourneyStop(s, p, trip, chosen, chosen === "rest" ? pauseHere(s, p, trip, people, `${m.seed}:pause:${m.stops}`, realNow) : plan);
  for (const member of people) {
    (member.attrs ??= {}).journeyRest = { trip: structuredClone(trip), leader: p.id, stop: area.id, remaining: Math.max(1, trip.until - realNow) } satisfies JourneyRest;
    endTrip(s, member); pauseAuto(s, member); s.touch(member);
    out.to(member.id, `${chosen === "ambush" && !shared ? AMBUSH : "You turn aside and stop."} Your remaining journey is saved. Use 'journey resume' after exploring, or 'flee' if you need to escape.`);
  }
  for (const e of [...rides, ...people]) out.transfers.push({ entity: e.id, to: area.id, journey: { area, existing: !!shared, seed: m.seed, seen: m.seen ?? [] } });
  return out;
}

/** Late world lookups cannot interrupt a cancelled, replaced, completed or offline journey. */
export function discoveredJourney(s: AreaState, p: Entity, seed: string, kind: StopKind | "none", realNow: number, area?: AreaDef, description?: string): Out {
  const out = new Out(), trip = ownTrip(s, p), m = trip?.journey;
  if (!trip || !m || m.seed !== seed || m.discovering === undefined) return out;
  const requested = m.discovering; delete m.discovering; s.touch(p);
  if (!p.player?.online || !isAwake(p, s.now) || realNow - requested > 15_000 || realNow >= trip.until) return out;
  if (area) {
    const stop = area.journeyStop;
    if (!stop || stop.closed || m.seen?.includes(area.id)) return out;
    const here = journeyRoute(trip.area, trip.destination!, journeyFraction(trip)), there = journeyRoute(stop.origin, stop.destination, stop.fraction ?? 0.5);
    if (here.route !== there.route || Math.abs(here.position - there.position) > 0.2) return out;
    m.offer = { kind: stop.kind, area, description, expires: Math.min(trip.until, realNow + 20_000) };
  } else {
    if (!canCreateRoadside(s, trip, kind)) return out;
    if (kind === "ambush") return stopJourney(s, p, realNow, kind);
    if (kind === "none") return out;
    offerPlace(s, p, trip, kind, realNow);
  }
  m.nextDetail = realNow + detailsEvery(seed);
  return out.to(s.onlinePlayers().filter(e => tripOf(s, e) === trip).map(e => e.id), `${offerWords(m.offer!)} 'journey stop' to investigate; 'journey pass' to keep going. You will pass by if you do nothing.`);
}

/** Rescale only unpaid needs. Time spent stopped cannot consume the remaining route. */
export function resumeJourney(s: AreaState, p: Entity, realNow: number, escaping = false, back = false): Out {
  const saved = restOf(p), out = new Out();
  if (!s.area.journeyStop || !saved || saved.stop !== s.area.id) return out.to(p.id, "You have no paused journey here.");
  const group = saved.leader === p.id ? s.here().filter(e => restOf(e)?.stop === saved.stop && restOf(e)?.leader === p.id && isAlive(e) && isAwake(e, s.now) && !e.conditions?.bound) : [p];
  if (!group.includes(p)) return out.to(p.id, "You cannot set off right now.");
  const rides = s.here().filter(e => group.some(p => p.attrs?.riding === e.id));
  if (rides.some(ride => s.here().some(e => e.attrs?.riding === ride.id && !group.includes(e)))) return out.to(p.id, "Everyone aboard must be ready before you pull away.");
  let trip = structuredClone(saved.trip);
  // Seats and drivers can change at a stop; do not keep passenger privileges after dismounting.
  trip.work = Object.fromEntries(group.flatMap(member => {
    const ride = rideOf(s, member);
    return ride ? [[member.id, ridingWork(s, ride, member, String(ride.attrs?.driver ?? p.id))]] : [];
  }));
  const fraction = tripFraction(trip, trip.until - saved.remaining);
  trip.leg = { from: routePosition(saved.trip, saved.trip.until - saved.remaining), to: saved.trip.leg?.to ?? 1 };
  trip.total = saved.remaining; trip.until = realNow + saved.remaining;
  if (trip.progress) {
    trip.progress.people = Object.fromEntries(Object.entries(trip.progress.people).filter(([id]) => group.some(e => e.id === id)).map(([id, cost]) => [id, { energy: cost.energy * (1 - fraction), hunger: cost.hunger * (1 - fraction), thirst: cost.thirst * (1 - fraction) }]));
    trip.progress.fraction = 0;
  }
  if (trip.journey) {
    const covered = trip.journey.covered ?? 0;
    trip.journey.covered = covered + (1 - covered) * fraction;
    trip.journey.nextDetail = realNow + detailsEvery(trip.journey.seed);
    trip.journey.encounterAt = realNow + Math.max(0, saved.trip.journey!.encounterAt - (saved.trip.until - saved.remaining));
    delete trip.journey.offer;
  }
  if (back) trip = reversedTrip(trip, realNow);
  else if (!escaping && autoOf(p)) startAuto(s, p);
  for (const e of [...rides, ...group]) {
    if (back) delete e.attrs?.heading;
    if (e.player && e !== p && !e.attrs?.riding) { e.player.following = p.name; delete e.player.followingNpc; }
    if (e === p && saved.leader !== p.id && e.player) delete e.player.following;
    // Keep journeyRest until the receiving area accepts the transfer, so failures are retryable.
    out.transfers.push({ entity: e.id, to: trip.area, journey: { resume: trip, leader: p.id } });
    if (e.player) out.to(e.id, `${back ? "You set off again, back toward " + (lookupArea(trip.area)?.name ?? "where you set off") + "." : escaping ? "You get clear, and keep going." : "You pick up the journey where you left off."} About ${realTravelTime(trip.total)} remain.`);
    s.touch(e);
  }
  return out;
}

/** Something to stop for every so often, and more of it the longer the road; no backlog and no ambushes for disconnected players. */
export function journeyTurns(s: AreaState, realNow: number): Out {
  const out = new Out(), sights = s.config.trips.sights;
  for (const p of s.here()) {
    const trip = ownTrip(s, p);
    if (!trip || staysPut(trip) || realNow >= trip.until) continue;
    const m = memory(s, p, trip);
    if (m.offer && realNow > m.offer.expires) { delete m.offer; s.touch(p); }
    if (!p.player?.online || !isAwake(p, s.now)) continue;
    const audience = s.onlinePlayers().filter(e => tripOf(s, e) === trip).map(e => e.id);
    const fork = forkAhead(s, trip, realNow);
    if (fork && fork.inMs <= s.config.trips.forkMs && !m.forks?.includes(fork.to)) {
      (m.forks ??= []).push(fork.to); s.touch(p);
      out.to(audience, forkWords(fork));
      m.nextDetail = Math.max(m.nextDetail, realNow + 10_000);
    }
    if (canJourneyStop(trip) && trip.total >= sights.leastMs && !waterRoute(s, trip) && !m.checked && realNow >= m.encounterAt && trip.until - realNow >= 12_000) {
      const nth = m.checks ?? 0;
      m.checks = nth + 1; s.touch(p);
      // Look again further on, if there'll be enough road left by then to stop on.
      m.checked = m.checks >= sights.most || trip.until - (realNow + sights.gapMs) < 12_000;
      if (!m.checked) m.encounterAt = realNow + sights.gapMs;
      const kind = prosePick(`${m.seed}:encounter${nth ? `:${nth}` : ""}`, nth || trip.total < sights.dangerMs ? QUIET_SIGHTS : SIGHTS);
      if (s.sharedJourneyStops) {
        m.discovering = realNow;
        out.host.push({ type: "journey-discover", player: p.id, seed: m.seed, kind, origin: trip.area, destination: trip.destination!, fraction: journeyFraction(trip), seen: m.seen ?? [] });
        continue;
      }
      if (!canCreateRoadside(s, trip, kind)) continue;
      if (kind === "ambush") { out.merge(stopJourney(s, p, realNow, kind)); continue; }
      if (kind !== "none") {
        offerPlace(s, p, trip, kind, realNow);
        out.to(audience, `${offerWords(m.offer!)} 'journey stop' to investigate; 'journey pass' to keep going. You will pass by if you do nothing.`);
        m.nextDetail = realNow + detailsEvery(m.seed); continue;
      }
    }
    if (realNow >= m.nextDetail) {
      m.nextDetail = realNow + detailsEvery(`${m.seed}:${realNow}`); s.touch(p);
      out.to(audience, journeyDetail(s, p));
    }
  }
  return out;
}
