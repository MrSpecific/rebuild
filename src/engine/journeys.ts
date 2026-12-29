/** Short-lived roadside scenes. Route clocks and paid needs survive every stop. */
import { lookupArea } from "./bookmarks";
import { environmentOf } from "./environment";
import { roadsideEnemies } from "./encounter-scaling";
import { lightHere } from "./interact";
import { varyLine } from "./narration";
import { baseSurface, prosePick } from "./surfaces";
import { Out, isAlive, isAwake, type AreaState } from "./state";
import { advanceTrips, endTrip, isLongTrip, ownTrip, realTravelTime, tripOf, returning, routePosition, tripFraction, type Trip } from "./trips";
import type { AreaDef, Entity } from "./types";

export type StopKind = NonNullable<AreaDef["journeyStop"]>["kind"];
export interface JourneyRest { trip: Trip; leader: string; stop: string; remaining: number }
export const restOf = (p: Entity): JourneyRest | undefined => p.attrs?.journeyRest as JourneyRest | undefined;
export const canJourneyStop = (trip: Trip | undefined): boolean => !!trip?.destination && trip.goal.kind !== "shift" && (isLongTrip(trip) || trip.total >= 10_000);
export const JOURNEY_MEMORY_MS = 30 * 60_000;
/** An undirected route with a position measured from its lexically first endpoint. */
export function journeyRoute(origin: string, destination: string, fraction: number): { route: string; position: number } {
  const forward = origin < destination, position = Math.max(0, Math.min(1, Number.isFinite(fraction) ? fraction : 0));
  return { route: JSON.stringify([origin, destination].sort()), position: forward ? position : 1 - position };
}
export const journeyFraction = routePosition;
const offerWords = (offer: NonNullable<NonNullable<Trip["journey"]>["offer"]>) => offer.area
  ? offer.description ?? "You notice a stopping place just off the route."
  : sighting(offer.kind);
/** A glimpse of what is there now, never the NPC/loot fixtures from its original generation. */
export function journeySceneDescription(s: AreaState): string {
  if (s.weather?.condition === "fog") return "Through the fog, you make out a stopping place beside the route.";
  if (!lightHere(s, s.now)) return "You can just make out a stopping place in the darkness beside the route.";
  const kind = s.area.journeyStop?.kind;
  const feature = kind === "shelter" ? "A roofless maintenance hut stands beside the route." : kind === "natural" ? "A rocky hollow offers shelter beside the route." : "A narrow verge offers room to stop beside the route.";
  const people = s.here().some(e => (e.npc || e.player?.online) && isAlive(e) && !e.concealment);
  const loose = s.here().some(e => e.kind === "item" && !e.fixed);
  return `${feature} ${people ? "Someone is already there." : "No one is in plain sight."}${loose ? " Something has been left on the ground." : ""}`;
}
const detailsEvery = (seed: string) => prosePick(seed, [28_000, 34_000, 41_000]);
const waterRoute = (s: AreaState, trip: Trip) => trip.goal.kind === "way" && s.area.exits.find(x => x.dir === (trip.goal as { dir: string }).dir)?.kind === "boat";

export function turnBackProblem(s: AreaState, p: Entity, realNow: number): string | undefined {
  const rest = restOf(p), trip = tripOf(s, p) ?? rest?.trip;
  if (!trip?.destination || trip.goal.kind === "shift" || trip.goal.kind === "flee") return "You are not travelling anywhere to turn back from.";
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

function memory(s: AreaState, p: Entity, trip: Trip): NonNullable<Trip["journey"]> {
  if (!trip.journey) {
    const start = trip.until - trip.total, seed = `${p.id}:${trip.area}:${trip.destination}:${start}`;
    trip.journey = { seed, stops: 0, nextDetail: start + detailsEvery(seed), encounterAt: start + trip.total * prosePick(seed, [0.35, 0.45, 0.55]), checked: false };
    s.touch(p);
  }
  return trip.journey;
}

/** Only describe known route context and the actual regional weather/ground state. */
export function journeyDetail(s: AreaState, p: Entity): string {
  const trip = tripOf(s, p);
  if (!trip) return "";
  const lines = ["The route bends ahead, then disappears from sight.", "For a while there is only the rhythm of the journey.", "You glance back along the way you came, then turn toward the road ahead."];
  const env = s.area.environment;
  if ((env?.treeCover ?? 0) > 0.5 || s.area.tags?.includes("forest")) lines.push("Branches overlap above the edge of the route.", "Gaps between the trees offer brief views of the country beyond.");
  else if ((env?.buildingDensity ?? 0) > 0.4 || s.area.tags?.includes("urban")) lines.push("The dark shapes of buildings interrupt the view along the route.", "Empty windows slide past at the edge of your vision.");
  else if (env?.terrain === "mountains" || env?.terrain === "hills") lines.push("The ground rises and falls ahead, hiding the next stretch of the route.");
  if (s.ground?.snowCm && s.ground.snowCm >= 1) lines.push("Snow softens the edges of the route. Distances are harder to judge.");
  const sky = s.weather?.condition;
  if (sky === "rain" || sky === "drizzle") lines.push("Rain beads on your belongings; the view ahead shimmers through it.", "A passing shower blurs the route ahead.");
  if (sky === "snow") lines.push("Snowflakes drift across your path and cling to your clothes.");
  if (sky === "fog") lines.push("Fog hides the distance. The next stretch only resolves as you approach.");
  if (sky === "storm") lines.push("A gust drives the rain sideways across the route.");
  if (sky === "heatwave") lines.push("The heat hangs over the route, making every exposed stretch feel longer.");
  if ((s.weather?.windKph ?? 0) > 25) lines.push("The wind tugs at loose straps and clothing.");
  return varyLine(s, p, "journey:detail", lines);
}
export function journeyLook(s: AreaState, p: Entity): string | undefined {
  const trip = tripOf(s, p);
  if (!trip || trip.goal.kind === "shift") return;
  const to = returning(trip) ? s.area.name : trip.destination && (lookupArea(trip.destination)?.name ?? s.neighbourNames[trip.destination]);
  const offer = trip.journey?.offer;
  return `${returning(trip) ? "On the way back" : "On the way"}${to ? ` to ${to}` : ""}. ${journeyDetail(s, p)}${offer ? `\n${offerWords(offer)} Use 'journey stop' to investigate or 'journey pass' to keep going.` : ""}\n${canJourneyStop(trip) ? "'stop' pauses at a roadside stop; 'journey resume' continues from there." : "You are still on your way."}${!returning(trip) && !waterRoute(s, trip) ? " Use 'turn back' to return the way you came." : ""}`;
}
const sighting = (kind: StopKind) => ({
  rest: "There is room to step clear of the route.", shelter: "A small, roofless maintenance building stands just off the route.",
  natural: "A low outcrop offers a sheltered hollow beside the route.", friendly: "A traveller resting beside the route raises an open hand.",
  hostile: "Someone armed watches the route from cover. You have room to keep your distance.", ambush: "An armed figure steps into your path, blocking the route. You have to stop!",
})[kind];

function canCreateRoadside(s: AreaState, trip: Trip, kind: StopKind | "none"): boolean {
  return kind !== "hostile" && kind !== "ambush" || roadsideEnemies(s, s.onlinePlayers().filter(e => tripOf(s, e) === trip), trip.journey?.seed ?? trip.area).length > 0;
}

export function makeJourneyStop(s: AreaState, p: Entity, trip: Trip, kind: StopKind): AreaDef {
  const m = memory(s, p, trip), destination = trip.destination!;
  const id = `journey:${m.seed}:${m.stops}`;
  const rocky = kind === "natural", building = kind === "shelter";
  const names: Record<StopKind, string> = { rest: "A pause beside the route", shelter: "A roofless maintenance hut", natural: "A hollow beside the rocks", friendly: "A traveller's resting place", hostile: "A watched bend in the route", ambush: "An ambush on the route" };
  const feature = building ? "maintenance hut" : rocky ? "rocky hollow" : "verge";
  const desc = building ? "The roof has fallen in, leaving a strip of sky above cracked walls. Debris covers the floor, but there is room to sit beside the doorway."
    : rocky ? "Low rocks fold around a shallow hollow just clear of the route. The lee of the outcrop offers a little shelter from the wind."
      : "A narrow patch of ground lies just clear of the route. You can set your belongings down here without blocking the way.";
  const dest = lookupArea(destination), fraction = journeyFraction(trip);
  const originEnvironment = environmentOf(s.area), destinationEnvironment = dest ? environmentOf(dest) : originEnvironment;
  const coords = s.area.coords && dest?.coords ? { lat: s.area.coords.lat + (dest.coords.lat - s.area.coords.lat) * fraction, lon: s.area.coords.lon + (dest.coords.lon - s.area.coords.lon) * fraction } : s.area.coords;
  return { id, name: names[kind], desc: `${desc} This is a temporary stop along your journey. Use 'journey resume' when you are ready to leave.`,
    journeyStop: { origin: trip.area, destination, fraction, kind }, outdoor: true, region: s.area.region, zone: s.area.zone, coords,
    surface: building ? "stone" : rocky ? "dirt" : baseSurface(s.area) === "floor" ? "ground" : baseSurface(s.area),
    environment: { ...originEnvironment, building: undefined, heightAboveGroundM: 0,
      elevationM: Math.round(originEnvironment.elevationM + (destinationEnvironment.elevationM - originEnvironment.elevationM) * fraction),
      elevationSource: { kind: "route" } }, tags: ["road"], exits: [],
    scenery: [{ name: feature, keywords: feature.split(" "), desc }],
    fixtures: kind === "friendly" ? ["survivor"] : kind === "hostile" || kind === "ambush"
      ? roadsideEnemies(s, s.onlinePlayers().filter(e => tripOf(s, e) === trip), id) : [],
    finds: { easy: building ? ["scrap", "rag"] : rocky ? ["flint"] : [], medium: building ? ["wire"] : [], hard: [], resources: {} },
  };
}

/** Called after fixtures are spawned; these people refer to the scene they actually occupy. */
export function prepareJourneyStop(s: AreaState): void {
  const stop = s.area.journeyStop;
  if (!stop) return;
  for (const npc of s.here().filter(e => e.npc)) {
    if (stop.kind === "friendly") {
      npc.npc!.talk = ['"I stopped to get the weight off my shoulders. There is room on the verge if you need the same."', '"I have only just arrived myself. I cannot tell you what lies further on."'];
      npc.npc!.talkIn = undefined;
      s.give(npc, "water_bottle", s.now); s.give(npc, "trail_mix", s.now);
    }
    s.touch(npc);
  }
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
  const chosen = kind ?? (m.offer && realNow <= m.offer.expires ? m.offer.kind : "rest");
  delete m.offer;
  delete m.discovering;
  if (!shared && !canCreateRoadside(s, trip, chosen)) {
    s.touch(p);
    return out.to(p.id, "The route is quiet now. You keep travelling.");
  }
  m.stops++;
  const area = shared ?? makeJourneyStop(s, p, trip, chosen);
  for (const member of people) {
    (member.attrs ??= {}).journeyRest = { trip: structuredClone(trip), leader: p.id, stop: area.id, remaining: Math.max(1, trip.until - realNow) } satisfies JourneyRest;
    endTrip(s, member); s.touch(member);
    out.to(member.id, `${chosen === "ambush" && !shared ? sighting(chosen) : "You leave the route and stop."} Your remaining journey is saved. Use 'journey resume' after exploring, or 'flee' if you need to escape.`);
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
    m.offer = { kind, expires: Math.min(trip.until, realNow + 20_000) };
  }
  m.nextDetail = realNow + detailsEvery(seed);
  return out.to(s.onlinePlayers().filter(e => tripOf(s, e) === trip).map(e => e.id), `${offerWords(m.offer)} 'journey stop' to investigate; 'journey pass' to keep going. You will pass by if you do nothing.`);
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
  for (const e of [...rides, ...group]) {
    if (back) delete e.attrs?.heading;
    if (e.player && e !== p && !e.attrs?.riding) { e.player.following = p.name; delete e.player.followingNpc; }
    if (e === p && saved.leader !== p.id && e.player) delete e.player.following;
    // Keep journeyRest until the receiving area accepts the transfer, so failures are retryable.
    out.transfers.push({ entity: e.id, to: trip.area, journey: { resume: trip, leader: p.id } });
    if (e.player) out.to(e.id, `${back ? "You rejoin the route and turn back toward " + (lookupArea(trip.area)?.name ?? "where you set off") + "." : escaping ? "You break away and regain the route." : "You pick up the journey where you left off."} About ${realTravelTime(trip.total)} remain.`);
    s.touch(e);
  }
  return out;
}

/** At most one optional scene per trip; no backlog and no ambushes for disconnected players. */
export function journeyTurns(s: AreaState, realNow: number): Out {
  const out = new Out();
  for (const p of s.here()) {
    const trip = ownTrip(s, p);
    if (!trip || trip.goal.kind === "shift" || realNow >= trip.until) continue;
    const m = memory(s, p, trip);
    if (m.offer && realNow > m.offer.expires) { delete m.offer; s.touch(p); }
    if (!p.player?.online || !isAwake(p, s.now)) continue;
    const audience = s.onlinePlayers().filter(e => tripOf(s, e) === trip).map(e => e.id);
    if (canJourneyStop(trip) && trip.total >= 45_000 && !waterRoute(s, trip) && !m.checked && realNow >= m.encounterAt && trip.until - realNow >= 12_000) {
      m.checked = true; s.touch(p);
      const kind = prosePick(`${m.seed}:encounter`, ["none", "none", "none", "none", "shelter", "natural", "friendly", "hostile", "ambush"] as const);
      if (s.sharedJourneyStops) {
        m.discovering = realNow;
        out.host.push({ type: "journey-discover", player: p.id, seed: m.seed, kind, origin: trip.area, destination: trip.destination!, fraction: journeyFraction(trip), seen: m.seen ?? [] });
        continue;
      }
      if (!canCreateRoadside(s, trip, kind)) continue;
      if (kind === "ambush") { out.merge(stopJourney(s, p, realNow, kind)); continue; }
      if (kind !== "none") {
        m.offer = { kind, expires: Math.min(trip.until, realNow + 20_000) };
        out.to(audience, `${sighting(kind)} 'journey stop' to investigate; 'journey pass' to keep going. You will pass by if you do nothing.`);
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
