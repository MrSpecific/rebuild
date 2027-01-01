// A player's map: every place they know of in their part of the world, on one sheet.
//
// - It shows places, not rooms (atlas.ts): a building's floors are one mark. Street corners are
//   where the streets drawn between them cross.
// - Known four ways: been there, seen from somewhere high (vantage.ts), heard of from someone
//   (hearsay.ts), or passed by (its name is on an exit they've stood at). Other ways nobody has taken yet show as the start of a road and nothing more.
// - Where a region has real coordinates (Portland, the Gorge) places sit where they really are,
//   in metres, over the real rivers, sea and lakes (waters.ts), with the highways, bridges, dams,
//   lights and peaks (works.ts). Elsewhere they're laid out from their exits.
// - The view holds only what this player knows. The client (public/map.js) does the drawing.

import { goWords, withForks } from "../engine/forks";
import { heardOf } from "../engine/hearsay";
import { mapIntel, type MapIntel } from "../engine/territory";
import { bookmarkedAreas, passedRooms } from "../engine/bookmarks";
import { destinationOf } from "../engine/guide";
import { ownTrip, returning, staysPut, tripOf, tripFraction } from "../engine/trips";
import { forkAhead, restOf, turnBackProblem } from "../engine/journeys";
import type { AreaState } from "../engine/state";
import type { AreaDef, Direction, Entity, Zone } from "../engine/types";
import { guessKind, placeOf, regionOf, PLACE_KINDS, type PlaceDef, type PlaceKind } from "./atlas";
import { BODIES, WATERS } from "./waters";
import { ALWAYS, NEAR_M, WORKS, type WorkKind } from "./works";

export interface Point {
  x: number;
  y: number;
}

/** Screen-space step for each exit direction (y grows downward). */
export const STEP: Record<Direction, Point> = {
  north: { x: 0, y: -1 }, south: { x: 0, y: 1 }, east: { x: 1, y: 0 }, west: { x: -1, y: 0 },
  northeast: { x: 1, y: -1 }, northwest: { x: -1, y: -1 }, southeast: { x: 1, y: 1 }, southwest: { x: -1, y: 1 },
  // Vertical and in/out exits have no compass direction: draw them diagonally off to the side.
  up: { x: 0.7, y: -0.7 }, down: { x: -0.7, y: 0.7 }, in: { x: 0.7, y: 0.7 }, out: { x: -0.7, y: -0.7 },
};

const key = (p: Point) => `${Math.round(p.x * 10)},${Math.round(p.y * 10)}`;

/** Positions for every area of a zone, in abstract units (about 1 unit per exit step). */
export function layoutZone(areas: AreaDef[], hub?: string): Record<string, Point> {
  const pos: Record<string, Point> = {};
  if (!areas.length) return pos;
  const byId = new Map(areas.map((a) => [a.id, a]));

  // Grid placement by walking exits from the hub (breadth first).
  const taken = new Set<string>();
  const place = (id: string, p: Point) => {
    pos[id] = p;
    taken.add(key(p));
  };
  for (const a of areas) if (a.pos) place(a.id, a.pos);
  const start = hub && byId.has(hub) ? hub : areas[0]!.id;
  if (!pos[start]) place(start, { x: 0, y: 0 });
  const queue = [start, ...areas.filter((a) => a.pos).map((a) => a.id)];
  const seen = new Set(queue);
  while (queue.length) {
    const id = queue.shift()!;
    const a = byId.get(id);
    if (!a) continue;
    for (const ex of a.exits) {
      if (!byId.has(ex.to) || seen.has(ex.to)) continue;
      seen.add(ex.to);
      queue.push(ex.to);
      if (pos[ex.to]) continue;
      const step = STEP[ex.dir];
      let p = { x: pos[id]!.x + step.x, y: pos[id]!.y + step.y };
      // Nudge further along the same direction (then sideways) until the spot is free.
      for (let i = 1; taken.has(key(p)) && i < 8; i++) {
        p = i % 2
          ? { x: pos[id]!.x + step.x * (1 + i / 2), y: pos[id]!.y + step.y * (1 + i / 2) }
          : { x: p.x + (step.y || 0.5), y: p.y + (step.x || 0.5) };
      }
      place(ex.to, p);
    }
  }
  // Anything unreachable from the hub goes in a row underneath.
  const maxY = Math.max(0, ...Object.values(pos).map((p) => p.y));
  let col = 0;
  for (const a of areas) if (!pos[a.id]) place(a.id, { x: col++, y: maxY + 2 });
  return pos;
}

/** Metres to one step of a laid-out map. */
const STEP_M = 150;
const M_LAT = 110_540, M_LON = 111_320;

export interface MapNode {
  intel?: MapIntel;
  /** The place, and the room to head for to reach it. */
  id: string;
  room: string;
  name: string;
  /** Metres east and south of the middle of the map. */
  x: number;
  y: number;
  kind: PlaceKind;
  /** Which of the view's zones it's in. */
  zone: number;
  /** How it's known, if they haven't been: seen from a height, heard about, or gone past. */
  how?: "seen" | "heard" | "passed";
  /** A street corner, or a building on one: the city between the places people talk about. */
  minor?: boolean;
  safe?: boolean;
  /** The player's bookmark name(s) for this place. */
  bookmark?: string;
  /** The first move toward it along known ways, and how many moves it is. */
  step?: string;
  steps?: number;
}

export interface MapEdge {
  /** Positions in `nodes`. */
  a: number;
  b: number;
  kind?: "bridge" | "boat" | "trail" | "far";
  /** Needs a group, a tool or a key to pass. */
  locked?: boolean;
}

/** The start of a way they haven't taken: from a node, toward somewhere. */
export interface MapStub {
  a: number;
  x: number;
  y: number;
  /** The first move of getting there. */
  step?: string;
  steps?: number;
}

export interface Water {
  name: string;
  /** Down the middle of the channel: metres east and south, and how wide it is there. */
  line: [number, number, number][];
  /** Islands in it, as outlines. */
  islands?: [number, number][][];
}

/** Open water: the sea, a bay or a lake, as an outline. */
export interface WaterBody {
  name: string;
  kind: "sea" | "bay" | "lake";
  outline: [number, number][];
  islands?: [number, number][][];
  /** Where its name goes. */
  label: [number, number];
}

/** Something built (a highway, bridge, dam, light, ferry crossing) or a peak, printed on the map. */
export interface MapWork {
  name: string;
  kind: WorkKind;
  /** Metres east and south: one point, or a line. */
  line: [number, number][];
  short?: string;
}

export interface MapView {
  region: string;
  regionName: string;
  zones: string[];
  /** Real distances (there's a scale to draw), or laid out from the exits. */
  surveyed: boolean;
  /** Geographic projection used for live route endpoints, including across map sheets. */
  projection?: { lat: number; lon: number; xPerLon: number; yPerLat: number };
  nodes: MapNode[];
  edges: MapEdge[];
  stubs: MapStub[];
  /** Roads continuing onto another map sheet. Their coordinates must not be mixed. */
  gateways?: { from: string; via: string; to: string; name: string; region: string; regionName: string; dir: Direction; hours?: number; step?: Direction }[];
  water: Water[];
  /** The sea, bays and lakes. */
  bodies: WaterBody[];
  /** Highways, bridges, dams, lights, ferries and peaks. */
  works: MapWork[];
  /** The place they're in, when the map is of this part of the world. */
  current?: string;
  /** Where they're navigating to ('navigate', 'goto'), or the friend they follow is, if anywhere. */
  heading?: string;
  /** Every part of the world they know anything of, to turn to. */
  regions: { id: string; name: string }[];
}

export interface World {
  now?: number;
  /** A room as it is now, or undefined if it's gone. */
  get(id: string): AreaDef | undefined;
  zones: Zone[];
  all(): AreaDef[];
}

export interface TravelView {
  origin: { id: string; name: string; region: string; coords?: { lat: number; lon: number } };
  destination: TravelView["origin"];
  from: number; to: number; returnFrom?: number; fraction: number; totalMs: number; remainingMs: number;
  paused: boolean; returning: boolean; canTurnBack: boolean;
  /** Final route target, distinct from the current leg's endpoint. */
  heading?: { id: string; name: string };
  canChangeDestination?: boolean;
  /** The next fork they could turn off at, and whether they're already going to. */
  fork?: { name: string; sign: string; inMs: number }; turning?: string;
}

/** Only route endpoints and its clock; never reveal unseen places, inhabitants, or encounter contents. */
export function travelView(w: World, s: AreaState, p: Entity, realNow: number): TravelView | undefined {
  const rest = restOf(p), trip = tripOf(s, p) ?? rest?.trip;
  if (!trip?.destination || staysPut(trip) || trip.goal.kind === "flee") return;
  const fork = rest || ownTrip(s, p) !== trip ? undefined : forkAhead(s, trip, realNow);
  const heading = destinationOf(p)?.heading;
  const endpoint = (id: string): TravelView["origin"] => {
    const a = id === s.area.id ? s.area : w.get(id), place = a && placeFor(a);
    return { id: place?.id ?? id, name: a?.name ?? s.neighbourNames[id] ?? "the destination",
      region: zoneRegion(w.zones.find(z => z.id === a?.zone)), coords: place?.coords ?? a?.coords };
  };
  return { origin: endpoint(trip.area), destination: endpoint(trip.destination),
    from: trip.leg?.from ?? trip.journey?.covered ?? 0, to: trip.leg?.to ?? 1, returnFrom: trip.returnFrom,
    fraction: tripFraction(trip, rest ? trip.until - rest.remaining : realNow),
    totalMs: trip.total, remainingMs: rest ? rest.remaining : Math.max(0, trip.until - realNow),
    paused: !!rest, returning: returning(trip), canTurnBack: !turnBackProblem(s, p, realNow),
    canChangeDestination: !rest && ownTrip(s, p) === trip,
    ...(heading ? { heading: { id: heading.area, name: heading.label } } : {}),
    ...(fork ? { fork: { name: fork.name, sign: fork.sign, inMs: fork.inMs } } : {}),
    ...(!rest && trip.goal.kind === "way" && trip.goal.fork && ownTrip(s, p) === trip && trip.leg ? { turning: s.neighbourNames[trip.goal.fork] ?? "the fork" } : {}) };
}

export type How = "been" | "seen" | "heard" | "passed";
const RANK: Record<How, number> = { been: 0, seen: 1, heard: 2, passed: 3 };

const strings = (p: Entity, key: string) => (p.attrs?.[key] as string[] | undefined) ?? [];
const zoneRegion = (z: Zone | undefined) => z?.region ?? z?.id ?? "";

/** A room's place. Rooms made up on the spot (tests, a game master's addition) are their own. */
function placeFor(a: AreaDef): PlaceDef {
  return placeOf(a.id) ?? { id: a.id, name: a.name, kind: guessKind(a), zone: a.zone ?? "", rooms: [a.id], coords: a.coords };
}

/** Every place this player knows, the best way they know it, and which of its rooms. */
export function knownPlaces(w: World, p: Entity, here: string): Map<string, { place: PlaceDef; how: How; rooms: string[] }> {
  const out = new Map<string, { place: PlaceDef; how: How; rooms: string[] }>();
  const add = (ids: string[], how: How) => {
    for (const id of ids) {
      const a = w.get(id);
      if (!a) continue;
      const place = placeFor(a);
      const k = out.get(place.id);
      if (!k) out.set(place.id, { place, how, rooms: [id] });
      else if (RANK[k.how] === RANK[how] && !k.rooms.includes(id)) k.rooms.push(id);
    }
  };
  add([here, ...strings(p, "visited")], "been");
  add(strings(p, "spotted"), "seen");
  add(Object.keys(heardOf(p)), "heard");
  // One more street corner isn't somewhere to remember: the start of the street is enough.
  add(passedRooms(p, w.get).filter((id) => !id.includes("_x_")), "passed");
  return out;
}

/** "Portland: North" reads as "North Portland", and "Portland: The Pearl" as "The Pearl". */
export function zoneLabel(name: string): string {
  const [city, part] = name.split(": ");
  return !part ? name : /^(north|south|east|west)+$/i.test(part) ? `${part} ${city!.replace(/^the /i, "")}` : part;
}

/** Where each place of a region goes, in metres from the middle, and how to place anything else on it. */
interface Sheet {
  surveyed: boolean;
  projection?: MapView["projection"];
  at(place: PlaceDef): Point | undefined;
  project(c: { lat: number; lon: number }): Point;
}

function sheetFor(w: World, region: string): Sheet {
  const zones = w.zones.filter((z) => zoneRegion(z) === region);
  const ids = new Set(zones.map((z) => z.id));
  const rooms = w.all().filter((a) => a.zone && ids.has(a.zone));
  // A whole zone given one point (for its weather) hasn't been surveyed.
  const points = new Set(rooms.flatMap((a) => (a.coords ? [`${a.coords.lat},${a.coords.lon}`] : [])));
  const surveyed = points.size > zones.length && points.size > rooms.length / 5;
  const mid = zones.find((z) => z.coords)?.coords ?? { lat: 0, lon: 0 };
  const project = (c: { lat: number; lon: number }): Point => ({
    x: (c.lon - mid.lon) * M_LON * Math.cos((mid.lat * Math.PI) / 180),
    y: -(c.lat - mid.lat) * M_LAT,
  });
  if (surveyed) return { surveyed, project, projection: { ...mid, xPerLon: M_LON * Math.cos(mid.lat * Math.PI / 180), yPerLat: -M_LAT }, at: (p) => p.coords && project(p.coords) };
  const pos = layoutRegion(zones, rooms);
  return { surveyed, project, at: (p) => pos[p.id] && { x: pos[p.id]!.x * STEP_M, y: pos[p.id]!.y * STEP_M } };
}

/** Lay out each zone's places from their exits, then set the zones beside each other the way the roads run. */
function layoutRegion(zones: Zone[], rooms: AreaDef[]): Record<string, Point> {
  const byId = new Map(rooms.map((a) => [a.id, a]));
  const places = new Map<string, AreaDef>();
  for (const a of rooms) {
    const p = placeFor(a);
    const node = places.get(p.id) ?? { ...a, id: p.id, zone: p.zone, exits: [] };
    for (const x of a.exits) {
      const to = byId.get(x.to);
      if (to && placeFor(to).id !== p.id) node.exits.push({ ...x, to: placeFor(to).id });
    }
    places.set(p.id, node);
  }
  const inZone = (z: Zone) => [...places.values()].filter((a) => a.zone === z.id);
  const local = new Map(zones.map((z) => [z.id, layoutZone(inZone(z), byId.has(z.hub) ? placeFor(byId.get(z.hub)!).id : undefined)]));
  const pos: Record<string, Point> = {};
  const box = (ps: Point[]) => ({ x0: Math.min(...ps.map((p) => p.x)), x1: Math.max(...ps.map((p) => p.x)), y0: Math.min(...ps.map((p) => p.y)), y1: Math.max(...ps.map((p) => p.y)) });
  const set: ReturnType<typeof box>[] = [];
  const settle = (z: string, off: Point) => {
    const moved = Object.entries(local.get(z)!).map(([id, p]) => [id, { x: p.x + off.x, y: p.y + off.y }] as const);
    Object.assign(pos, Object.fromEntries(moved));
    set.push(box(moved.map(([, p]) => p)));
    local.delete(z);
  };
  while (local.size) {
    // A road out of what's already down, into a zone that isn't; failing that, start again further south.
    const road = [...places.values()].filter((a) => pos[a.id]).flatMap((a) => a.exits.map((x) => ({ a, x, to: places.get(x.to)! }))).find((r) => r.to.zone !== r.a.zone && local.has(r.to.zone!));
    const z = road?.to.zone ?? [...local.keys()][0]!;
    const mine = Object.values(local.get(z)!);
    if (!mine.length) { local.delete(z); continue; }
    const b = box(mine);
    if (!road) { settle(z, { x: 0, y: set.length ? Math.max(...set.map((s) => s.y1)) + 3 - b.y0 : 0 }); continue; }
    const from = pos[road.a.id]!, entry = local.get(z)![road.to.id]!, step = STEP[road.x.dir];
    const clear = (o: Point) => set.every((s) => b.x1 + o.x < s.x0 - 1 || b.x0 + o.x > s.x1 + 1 || b.y1 + o.y < s.y0 - 1 || b.y0 + o.y > s.y1 + 1);
    let off = { x: 0, y: 0 };
    for (let k = 2; k < 40; k++) {
      off = { x: from.x + step.x * k - entry.x, y: from.y + step.y * k - entry.y };
      if (clear(off)) break;
    }
    settle(z, off);
  }
  return pos;
}

/** What one player knows of a part of the world: where they are, unless `region` says to look elsewhere. */
export function mapView(w: World, p: Entity, here: string, region?: string): MapView {
  const cache = new Map<string, AreaDef | undefined>();
  const get = (id: string) => { if (!cache.has(id)) cache.set(id, w.get(id)); return cache.get(id); };
  const zoneById = new Map(w.zones.map((z) => [z.id, z]));
  const regionAt = (place: PlaceDef) => zoneRegion(zoneById.get(place.zone));
  const homeRegion = zoneRegion(zoneById.get(get(here)?.zone ?? ""));
  const everything = knownPlaces({ ...w, get }, p, here);
  const regions = [...new Set([homeRegion, ...[...everything.values()].map((k) => regionAt(k.place))])];
  const shown = region && regions.includes(region) ? region : homeRegion;
  const sheet = sheetFor(w, shown);
  const marks = bookmarkedAreas(p);
  const found = new Set(strings(p, "foundExits"));
  const nameOf = (id: string) => { const z = w.zones.find((x) => zoneRegion(x) === id); return regionOf(z)?.name ?? zoneLabel(z?.name ?? id); };

  // ---- Places
  const known = new Map([...everything].filter(([, k]) => regionAt(k.place) === shown));
  const at = new Map<string, Point>();
  for (const [id, k] of known) { const q = sheet.at(k.place); if (q) at.set(id, q); }
  // Built since the survey, with no position of their own: a step from whatever they're joined to.
  for (const [id, k] of known) {
    if (at.has(id)) continue;
    const via = k.rooms.flatMap((r) => get(r)?.exits ?? []).find((x) => { const a = get(x.to); return a && at.has(placeFor(a).id); });
    const q = via ? at.get(placeFor(get(via.to)!).id)! : { x: 0, y: 0 };
    at.set(id, { x: q.x - (via ? STEP[via.dir].x : 0) * STEP_M, y: q.y - (via ? STEP[via.dir].y : 0) * STEP_M });
  }
  const zoneNames: string[] = [];
  const nodes: MapNode[] = [];
  const spot = new Map<string, number>();
  const herePlace = placeFor(get(here)!).id;
  for (const [id, k] of known) {
    const { place, how } = k;
    const entry = get(k.rooms.includes(place.rooms[0]!) ? place.rooms[0]! : k.rooms[0]!)!;
    const label = zoneLabel(zoneById.get(place.zone)?.name ?? "");
    if (!zoneNames.includes(label)) zoneNames.push(label);
    const q = at.get(id)!;
    spot.set(id, nodes.length);
    nodes.push({
      id, room: entry.id, name: entry.tags?.includes("ruin") ? entry.name : place.name, x: Math.round(q.x), y: Math.round(q.y), kind: place.kind, zone: zoneNames.indexOf(label),
      ...(how === "been" ? {} : { how }),
      ...(id.includes("_x_") ? { minor: true } : {}),
      ...(k.rooms.some((r) => get(r)?.safe) ? { safe: true } : {}),
      ...(mapIntel(p, place.rooms, w.now ?? p.updatedAt) ? { intel: mapIntel(p, place.rooms, w.now ?? p.updatedAt) } : {}),
      ...(() => { const names = place.rooms.flatMap((r) => (marks[r] ? [marks[r]!] : [])); return names.length ? { bookmark: names.join(", ") } : {}; })(),
    });
  }

  // ---- Ways between them, and ways not taken
  const edges: MapEdge[] = [];
  const stubs: MapStub[] = [];
  const gateways: NonNullable<MapView["gateways"]> = [];
  const ways = new Set<string>();
  const stubTo: string[] = [];
  for (const [id, k] of known) {
    if (k.how === "heard" || k.how === "passed") continue; // told where it is, not what's round it
    for (const r of k.how === "been" ? k.rooms : k.place.rooms) for (const x of get(r)?.exits ?? []) {
      const to = get(x.to);
      if (!to) continue;
      const next = placeFor(to), j = spot.get(next.id);
      if (next.id === id) continue;
      if (x.hidden && !found.has(`${r}:${x.dir}`) && !(known.get(next.id)?.how === "been" && k.how === "been")) continue; // don't give away secret ways
      if (regionAt(next) !== shown) {
        if (k.how !== "been") continue;
        const key = `${r}:${x.dir}:${x.to}`;
        if (ways.has(key)) continue;
        ways.add(key);
        const region = regionAt(next);
        if (!regions.includes(region)) regions.push(region);
        gateways.push({ from: id, via: r, to: x.to, name: next.name, region, regionName: nameOf(region), dir: x.dir,
          ...(x.overland ? { hours: x.overland.hours } : {}), ...(r === here && shown === homeRegion ? { step: x.dir } : {}) });
        continue;
      }
      const i = spot.get(id)!;
      const key = [id, next.id].sort().join("|");
      if (ways.has(key)) continue;
      // A road with a fork they know of runs through it, not past it.
      const via = (x.forks ?? []).flatMap((f) => { const n = spot.get(f.to); return n === undefined ? [] : [{ id: f.to, n }]; });
      if (via.length) {
        ways.add(key);
        for (const [n, stop] of [...via, ...(j === undefined ? [] : [{ id: next.id, n: j }])].entries()) {
          const last = n ? via[n - 1]! : { id, n: i }, part = [last.id, stop.id].sort().join("|");
          if (!ways.has(part)) edges.push({ a: last.n, b: stop.n, kind: x.kind === "trail" ? "trail" : "far" });
          ways.add(part);
        }
        continue;
      }
      if (j === undefined) {
        const q = k.how === "been" ? sheet.at(next) : undefined;
        if (!q) continue;
        ways.add(key);
        stubs.push({ a: i, x: Math.round(q.x), y: Math.round(q.y) });
        stubTo.push(x.to);
        continue;
      }
      ways.add(key);
      const kind = x.kind === "boat" ? "boat" : k.place.kind === "bridge" || next.kind === "bridge" ? "bridge" : x.overland ? "far" : x.kind === "trail" || x.kind === "climb" ? "trail" : undefined;
      edges.push({ a: i, b: j, ...(kind ? { kind } : {}), ...(x.needsPeople || x.requires ? { locked: true } : {}) });
    }
  }

  // ---- How to get to each from here, over ways they know
  const view: MapView = {
    region: shown, regionName: nameOf(shown), zones: zoneNames, surveyed: sheet.surveyed, projection: sheet.projection, nodes, edges, stubs, gateways,
    water: sheet.surveyed ? (WATERS[shown] ?? []).map((r) => ({
      name: r.name,
      line: r.line.map(([lat, lon, wide]) => { const q = sheet.project({ lat, lon }); return [Math.round(q.x), Math.round(q.y), wide]; }),
      ...(r.islands ? { islands: r.islands.map((o) => o.map(([lat, lon]) => { const q = sheet.project({ lat, lon }); return [Math.round(q.x), Math.round(q.y)] as [number, number]; })) } : {}),
    })) : [],
    bodies: [],
    works: [],
    regions: regions.map((id) => ({ id, name: nameOf(id) })),
  };
  if (sheet.surveyed) {
    const xy = ([lat, lon]: [number, number]): [number, number] => { const q = sheet.project({ lat, lon }); return [Math.round(q.x), Math.round(q.y)]; };
    view.bodies = (BODIES[shown] ?? []).map((b) => {
      const outline = b.outline.map(xy);
      const label = b.label ? xy(b.label) : ([Math.round(outline.reduce((t, q) => t + q[0], 0) / outline.length), Math.round(outline.reduce((t, q) => t + q[1], 0) / outline.length)] as [number, number]);
      return { name: b.name, kind: b.kind, outline, label, ...(b.islands ? { islands: b.islands.map((o) => o.map(xy)) } : {}) };
    });
    // Built things show near what they know; highways and peaks are on everyone's map.
    const near = (q: [number, number]) => nodes.some((n) => Math.abs(n.x - q[0]) < NEAR_M && Math.abs(n.y - q[1]) < NEAR_M);
    view.works = (WORKS[shown] ?? []).flatMap((x) => {
      const line = x.line.map(xy);
      return ALWAYS.includes(x.kind) || line.some(near) ? [{ name: x.name, kind: x.kind, line, ...(x.short ? { short: x.short } : {}) }] : [];
    });
  }
  if (shown !== homeRegion) return view;
  view.current = herePlace;
  const heading = destinationOf(p)?.heading.area, headed = heading ? get(heading) : undefined;
  if (headed) view.heading = placeFor(headed).id;
  const first = new Map<string, { step: string; steps: number }>([[here, { step: "in", steps: 0 }]]);
  const reached = new Map<string, { step: string; steps: number }>();
  const queue = [here];
  for (let n = 0; n < queue.length; n++) {
    const id = queue[n]!, a = get(id)!, prev = first.get(id)!;
    const place = placeFor(a).id;
    if (!reached.has(place)) reached.set(place, prev);
    const how = everything.get(place)?.how;
    if (!how || how === "heard" || how === "passed") continue;
    for (const x of withForks(a.exits)) {
      if (first.has(x.to) || !get(x.to) || (x.hidden && !found.has(`${id}:${x.dir}`) && !strings(p, "visited").includes(x.to))) continue;
      first.set(x.to, { step: id === here ? goWords(a, x) : prev.step, steps: prev.steps + 1 });
      queue.push(x.to);
    }
  }
  for (const n of nodes) {
    const r = reached.get(n.id);
    if (r && n.id !== herePlace) Object.assign(n, r);
  }
  stubs.forEach((s, i) => Object.assign(s, first.get(stubTo[i]!) ?? {}));
  return view;
}

/** Everything a player can call to mind about one place on their map. */
export interface PlaceCard {
  intel?: MapIntel;
  id: string;
  name: string;
  /** "park, in North Portland". */
  what: string;
  how: How;
  /** Who told them, or where they saw it from. */
  by?: string;
  desc?: string;
  /** The rooms of it they've been in, when there's more than one. */
  rooms?: { id: string; name: string }[];
}

export function placeCard(w: World, p: Entity, here: string, id: string): PlaceCard | undefined {
  const k = knownPlaces(w, p, here).get(id);
  if (!k) return undefined;
  const entry = w.get(k.rooms.includes(k.place.rooms[0]!) ? k.place.rooms[0]! : k.rooms[0]!)!;
  const zone = w.zones.find((z) => z.id === k.place.zone);
  const from = k.how === "seen" ? (p.attrs?.seenFrom as Record<string, string> | undefined)?.[k.rooms[0]!] : undefined;
  const by = k.how === "heard" ? k.rooms.map((r) => heardOf(p)[r]).find(Boolean) : from && w.get(from)?.name;
  const rooms = k.rooms.flatMap((r) => { const a = w.get(r); return a ? [{ id: r, name: a.name }] : []; });
  return {
    id, name: entry.tags?.includes("ruin") ? entry.name : k.place.name, how: k.how,
    what: `${PLACE_KINDS[k.place.kind].label}, ${zoneLabel(zone?.name ?? "")}`,
    ...(mapIntel(p, k.place.rooms, w.now ?? p.updatedAt) ? { intel: mapIntel(p, k.place.rooms, w.now ?? p.updatedAt) } : {}),
    ...(by ? { by } : {}),
    ...(k.how === "been" ? { desc: (entry.desc.match(/^.*?[.!?](?=\s|$)(?:.*?[.!?](?=\s|$))?/s)?.[0] ?? entry.desc).slice(0, 320) } : {}),
    ...(k.how === "been" && rooms.length > 1 ? { rooms } : {}),
  };
}
