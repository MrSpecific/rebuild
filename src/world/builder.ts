/**
 * Building the world while it runs: admins and the game master add areas, places, rooms and
 * links, and every player sees them. Each addition is a BuildOp. check() validates one against
 * the current world (caps, free directions, names) and fills in everything replay needs (ids,
 * coordinates, the way back), so the stored log replays the same everywhere. apply() adds it.
 *
 * The World object keeps the log; every area loads it before it looks up a room, so a room the
 * game master made a minute ago works like one written in the code. 'unbuild' removes the last
 * thing someone built (or a named op), and only additions can be removed, never authored rooms.
 *
 * Pure: no I/O. The world registry is passed in.
 */
import type { AreaDef, Coordinates, Direction, Exit, Zone } from "../engine/types";
import { LIMITS, PLACE_KINDS, REGIONS, getPlace, placeOf, placesIn, type PlaceKind, type PlaceSeed } from "./atlas";

export const DIRECTIONS: Direction[] = ["north", "south", "east", "west", "northeast", "northwest", "southeast", "southwest", "up", "down", "in", "out"];
export const BACK: Record<Direction, Direction> = {
  north: "south", south: "north", east: "west", west: "east", northeast: "southwest", southwest: "northeast",
  northwest: "southeast", southeast: "northwest", up: "down", down: "up", in: "out", out: "in",
};
const STEP: Partial<Record<Direction, [number, number]>> = {
  north: [1, 0], south: [-1, 0], east: [0, 1], west: [0, -1], northeast: [0.7, 0.7], northwest: [0.7, -0.7], southeast: [-0.7, 0.7], southwest: [-0.7, -0.7],
};

export type BuildOp =
  /** A new place beside an existing room, with its first room. Lands one grid step away in that direction. */
  | { op: "place"; name: string; kind: PlaceKind; desc: string; from: string; dir: Direction; outdoor?: boolean; id?: string; room?: string; zone?: string; coords?: Coordinates; exitDesc?: string }
  /** Another room in an existing place, through a door or stair from one of its rooms. */
  | { op: "room"; name: string; desc: string; from: string; dir: Direction; outdoor?: boolean; id?: string; place?: string }
  /** A new way between two existing rooms (both directions). */
  | { op: "link"; from: string; dir: Direction; to: string; back?: Direction; kind?: Exit["kind"]; desc?: string }
  /** A new area (zone) in a region, with a hub place built beside an existing room. */
  | { op: "area"; name: string; desc: string; region: string; hubName: string; hubDesc: string; hubKind: PlaceKind; from: string; dir: Direction; id?: string; room?: string };

export interface BuildRecord { seq: number; by: string; at: number; op: BuildOp }

export interface World {
  getRoom(id: string): AreaDef | undefined;
  zones: Zone[];
}

const MAX_NAME = 60, MAX_DESC = 600;
export const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 32) || "place";
const clean = (s: string, n: number) => s.replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

function freeId(base: string, w: World, taken: Set<string> = new Set()): string {
  let id = base;
  for (let i = 2; w.getRoom(id) || getPlace(id) || taken.has(id); i++) id = `${base}_${i}`;
  return id;
}

function stepFrom(c: Coordinates | undefined, dir: Direction): Coordinates | undefined {
  const st = STEP[dir];
  if (!c || !st) return c;
  const m = 100; // one grid cell
  return { lat: c.lat + (st[0] * m) / 110_540, lon: c.lon + (st[1] * m) / (111_320 * Math.cos((c.lat * Math.PI) / 180)) };
}

function dirFree(room: AreaDef, dir: Direction): boolean {
  return !room.exits.some((x) => x.dir === dir);
}

/** Validate an op and fill in ids, zone, coordinates and the way back. Returns the op to store, or an error. */
export function check(op: BuildOp, w: World): { ok: true; op: BuildOp } | { ok: false; error: string } {
  if (!op || typeof op !== "object" || !("op" in op)) return { ok: false, error: "Not a build." };
  if (op.op === "link") {
    const a = w.getRoom(op.from), b = w.getRoom(op.to);
    if (!a || !b) return { ok: false, error: "Both rooms must exist." };
    if (a.id === b.id) return { ok: false, error: "A room can't lead to itself." };
    if (!DIRECTIONS.includes(op.dir)) return { ok: false, error: `Unknown direction ${op.dir}.` };
    const back = op.back ?? BACK[op.dir];
    if (!dirFree(a, op.dir)) return { ok: false, error: `${a.name} already has a way ${op.dir}.` };
    if (!dirFree(b, back)) return { ok: false, error: `${b.name} already has a way ${back}.` };
    return { ok: true, op: { ...op, back, desc: op.desc ? clean(op.desc, 120) : undefined } };
  }
  const name = clean((op as { name?: string }).name ?? "", MAX_NAME);
  const desc = clean((op as { desc?: string }).desc ?? "", MAX_DESC);
  if (op.op !== "area" && (!name || desc.length < 20)) return { ok: false, error: "Give it a name and a description (a sentence or two)." };
  const from = w.getRoom(op.from);
  if (!from) return { ok: false, error: `No room ${op.from}.` };
  if (!DIRECTIONS.includes(op.dir)) return { ok: false, error: `Unknown direction ${op.dir}.` };
  if (!dirFree(from, op.dir)) return { ok: false, error: `${from.name} already has a way ${op.dir}.` };

  if (op.op === "room") {
    const place = placeOf(from.id);
    if (!place) return { ok: false, error: "That room isn't part of a place." };
    const rule = PLACE_KINDS[place.kind];
    if (place.rooms.length >= rule.maxRooms) return { ok: false, error: `${place.name} is a ${rule.label} and already has ${place.rooms.length} rooms, the most it can have.` };
    const id = op.id ?? freeId(`gm_${slug(place.id)}_${slug(name)}`, w);
    return { ok: true, op: { ...op, name, desc, id, place: place.id, outdoor: op.outdoor ?? false } };
  }

  if (op.op === "place") {
    if (!PLACE_KINDS[op.kind]) return { ok: false, error: `Unknown place type ${op.kind}. Types: ${Object.keys(PLACE_KINDS).join(", ")}.` };
    if (["in", "out", "up", "down"].includes(op.dir)) return { ok: false, error: "A new place goes beside this one: use a compass direction. (Use a room for in/out/up/down.)" };
    const zone = op.zone ?? from.zone ?? "";
    if (placesIn(zone).length >= LIMITS.placesPerArea) return { ok: false, error: `This area already has ${LIMITS.placesPerArea} places, the most it can have.` };
    const id = op.id ?? freeId(`gm_${slug(name)}`, w);
    const room = op.room ?? id;
    const outdoor = op.outdoor ?? !["building", "house", "shop", "venue", "warehouse", "mall", "tower", "tunnel"].includes(op.kind);
    return { ok: true, op: { ...op, name, desc, id, room, zone, outdoor, coords: op.coords ?? stepFrom(from.coords, op.dir) } };
  }

  // area
  const region = REGIONS.find((r) => r.id === op.region);
  if (!region) return { ok: false, error: `Unknown region ${op.region}. Regions: ${REGIONS.map((r) => r.id).join(", ")}.` };
  if (w.zones.filter((z) => z.region === region.id).length >= LIMITS.areasPerRegion) return { ok: false, error: `${region.name} already has ${LIMITS.areasPerRegion} areas.` };
  if (!PLACE_KINDS[op.hubKind]) return { ok: false, error: `Unknown place type ${op.hubKind}.` };
  const aname = clean(op.name, MAX_NAME), adesc = clean(op.desc, 240), hubName = clean(op.hubName, MAX_NAME), hubDesc = clean(op.hubDesc, MAX_DESC);
  if (!aname || !hubName || hubDesc.length < 20) return { ok: false, error: "An area needs a name, a description, and a hub place with a name and description." };
  const id = op.id ?? `gm_${slug(aname)}`;
  if (w.zones.some((z) => z.id === id)) return { ok: false, error: `There's already an area ${id}.` };
  return { ok: true, op: { ...op, name: aname, desc: adesc, hubName, hubDesc, id, room: op.room ?? freeId(`${id}_${slug(hubName)}`, w) } };
}

/** What applying a checked op adds: new rooms, exits on existing rooms, place seeds, a zone. */
export interface BuildResult {
  rooms: AreaDef[];
  exits: { room: string; exit: Exit }[];
  places: PlaceSeed[];
  zone?: Zone;
}

/** Turn a checked op into world changes. The caller (world.ts) adds them and rebuilds the atlas. */
export function expand(op: BuildOp, w: World): BuildResult {
  const res: BuildResult = { rooms: [], exits: [], places: [] };
  if (op.op === "link") {
    res.exits.push({ room: op.from, exit: { dir: op.dir, to: op.to, kind: op.kind, desc: op.desc } });
    res.exits.push({ room: op.to, exit: { dir: op.back ?? BACK[op.dir], to: op.from, kind: op.kind } });
    return res;
  }
  const from = w.getRoom(op.from)!;
  const base = (id: string, name: string, desc: string, outdoor: boolean, zone: string | undefined, coords: Coordinates | undefined, place: string): AreaDef => ({
    id, name, desc, outdoor, region: from.region, zone, coords, place, source: "build", exits: [{ dir: BACK[op.dir], to: from.id }],
    scenery: [], tags: outdoor ? [] : ["shelter"],
  });
  if (op.op === "room") {
    res.rooms.push(base(op.id!, op.name, op.desc, !!op.outdoor, from.zone, from.coords, op.place!));
    res.exits.push({ room: from.id, exit: { dir: op.dir, to: op.id!, kind: ["in", "out"].includes(op.dir) ? "door" : op.dir === "up" || op.dir === "down" ? "climb" : undefined } });
    return res;
  }
  if (op.op === "place") {
    res.rooms.push(base(op.room!, op.name, op.desc, !!op.outdoor, op.zone, op.coords, op.id!));
    res.exits.push({ room: from.id, exit: { dir: op.dir, to: op.room!, desc: op.exitDesc } });
    res.places.push({ id: op.id!, name: op.name, kind: op.kind });
    return res;
  }
  const hub = base(op.room!, op.hubName, op.hubDesc, true, op.id!, stepFrom(from.coords, op.dir), op.room!);
  hub.safe = true;
  hub.tags = ["hub", "fire"];
  res.rooms.push(hub);
  res.exits.push({ room: from.id, exit: { dir: op.dir, to: op.room! } });
  res.places.push({ id: op.room!, name: op.hubName, kind: op.hubKind });
  res.zone = { id: op.id!, name: op.name, desc: op.desc, hub: op.room!, region: op.region, coords: hub.coords };
  return res;
}

/** One line saying what an op made, for the builder and the log. */
export function describe(op: BuildOp): string {
  switch (op.op) {
    case "place": return `a ${PLACE_KINDS[op.kind]?.label ?? op.kind}, ${op.name} (${op.id}), ${op.dir} of ${op.from}`;
    case "room": return `a room, ${op.name} (${op.id}), ${op.dir} of ${op.from} in ${op.place}`;
    case "link": return `a way ${op.dir} from ${op.from} to ${op.to} (back ${op.back})`;
    case "area": return `an area, ${op.name} (${op.id}), with its hub ${op.hubName} ${op.dir} of ${op.from}`;
  }
}

/** Ids an op created, so 'unbuild' can refuse to remove something others built on. */
export function created(op: BuildOp): string[] {
  if (op.op === "place") return [op.room!, op.id!];
  if (op.op === "room") return [op.id!];
  if (op.op === "area") return [op.room!, op.id!];
  return [];
}
