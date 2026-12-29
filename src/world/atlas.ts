/**
 * The atlas: how the world is organised, from biggest to smallest.
 *
 *   region   "The Pacific Northwest"           REGIONS here; a zone names its region
 *   area     "Portland: Downtown"              a Zone in the code (src/engine/types.ts)
 *   place    "Powell's City of Books"          a PlaceDef: one location on the world grid
 *   room     "the Rare Book Room"              an AreaDef in the code: what you stand in, one Durable Object each
 *
 * A place is a building, a street corner, a bridge, a park: somewhere with a single spot on the
 * map. It has one or more rooms (outside the front, the shop floor, the roof). Rooms of different
 * places connect, so places connect. A place type sets how many rooms it may have, and an area
 * and a region have caps too, so the world (and the game master) can grow it without it sprawling.
 *
 * Rooms say which place they belong to with AreaDef.place. Rooms that don't are grouped
 * automatically: rooms joined by in/out/up/down (a door, a stair) within a short walk make one place,
 * entered from its outdoor room.
 *
 * The world grid: every place with coordinates gets a cell on a global grid of GRID_M metres,
 * from its latitude and longitude. No two places share a cell; a crowded spot nudges the newer
 * place to the nearest free cell. The grid is used for layout and distances, behind the scenes.
 *
 * Pure data and functions: no I/O. world.ts builds the atlas when the world loads, and again
 * when the game master adds to it (builder.ts).
 */
import type { AreaDef, Coordinates, Zone } from "../engine/types";

export interface RegionDef {
  id: string;
  name: string;
  desc: string;
}

export const REGIONS: RegionDef[] = [
  { id: "pacific_northwest", name: "The Pacific Northwest", desc: "Rain, rivers and forest, volcanoes on the horizon, and Portland at the meeting of the Willamette and the Columbia." },
  { id: "heartland", name: "The Columbia Plateau", desc: "Sagebrush, wheat and irrigated farms east of The Dalles: small towns strung along I-84 and the Columbia, from Biggs and Boardman to Umatilla, Hermiston and Echo, and up to the mill town of Pilot Rock in the Blue Mountain foothills." },
];

export type PlaceKind =
  | "corner" | "street" | "plaza" | "park" | "garden" | "trail" | "wetland" | "shore"
  | "building" | "house" | "shop" | "venue" | "warehouse" | "industrial" | "tower" | "mall"
  | "campus" | "stadium" | "station" | "tunnel" | "bridge" | "dock" | "landmark" | "cemetery" | "farm" | "camp";

export interface KindRule {
  label: string;
  /** Most rooms a place of this type may have. */
  maxRooms: number;
}

/** What each type of place is, and how big it may get. */
export const PLACE_KINDS: Record<PlaceKind, KindRule> = {
  corner: { label: "street corner", maxRooms: 2 },
  street: { label: "street", maxRooms: 3 },
  plaza: { label: "plaza", maxRooms: 4 },
  park: { label: "park", maxRooms: 8 },
  garden: { label: "garden", maxRooms: 6 },
  trail: { label: "trail", maxRooms: 6 },
  wetland: { label: "wetland", maxRooms: 6 },
  shore: { label: "shore", maxRooms: 4 },
  building: { label: "building", maxRooms: 8 },
  house: { label: "house", maxRooms: 6 },
  shop: { label: "shop", maxRooms: 4 },
  venue: { label: "theatre or hall", maxRooms: 8 },
  warehouse: { label: "warehouse", maxRooms: 8 },
  industrial: { label: "industrial site", maxRooms: 10 },
  tower: { label: "tower", maxRooms: 12 },
  mall: { label: "mall", maxRooms: 20 },
  campus: { label: "campus", maxRooms: 20 },
  stadium: { label: "stadium", maxRooms: 12 },
  station: { label: "station", maxRooms: 6 },
  tunnel: { label: "tunnel", maxRooms: 8 },
  bridge: { label: "bridge", maxRooms: 4 },
  dock: { label: "dock", maxRooms: 6 },
  landmark: { label: "landmark", maxRooms: 6 },
  cemetery: { label: "cemetery", maxRooms: 4 },
  farm: { label: "farm", maxRooms: 8 },
  camp: { label: "camp", maxRooms: 6 },
};

export const LIMITS = {
  /** Places in one area (zone). */
  placesPerArea: 400,
  /** Areas (zones) in one region. */
  areasPerRegion: 60,
  /** Share of places with one way out or none, above which the world check complains. */
  deadEndShare: 0.1,
};

/** Grid cell size, metres. */
export const GRID_M = 100;

export interface PlaceDef {
  id: string;
  name: string;
  kind: PlaceKind;
  /** The area (zone) it is in. */
  zone: string;
  /** Its rooms; the first is the entry (where you arrive from outside). */
  rooms: string[];
  coords?: Coordinates;
  grid?: { x: number; y: number };
  /** A dead end on purpose (a summit, the end of a pier): not counted against the dead-end share. */
  deadEnd?: boolean;
  source?: string;
}

/** Explicit place records, beyond what's derived from rooms (street grids, the game master's additions). */
export interface PlaceSeed {
  id: string;
  name: string;
  kind: PlaceKind;
  deadEnd?: boolean;
}

// ---------------------------------------------------------------------------
// Building the atlas

const INNER = new Set(["in", "out", "up", "down"]);

/** Guess a place's type from its entry room, for rooms that don't say. */
export function guessKind(a: AreaDef): PlaceKind {
  const t = `${a.name} ${a.id}`.toLowerCase();
  const tags = new Set(a.tags ?? []);
  const rules: [RegExp, PlaceKind][] = [
    [/bridge|crossing|trestle/, "bridge"],
    [/cemetery|graveyard|mausoleum/, "cemetery"],
    [/station|depot|terminal|max\b/, "station"],
    [/tunnel/, "tunnel"],
    [/stadium|coliseum|arena|providence park|raceway|pitch/, "stadium"],
    [/mall|lloyd/, "mall"],
    [/university|college|hospital|ohsu|reed|airport|campus|omsi|museum/, "campus"],
    [/tower|cupola|mansion/, "tower"],
    [/theat|music hall|cinema|bagdad|rink/, "venue"],
    [/market|square|plaza|fountain|blocks/, "plaza"],
    [/garden|arboretum|grotto/, "garden"],
    [/farm|orchard/, "farm"],
    [/dock|moorage|houseboat|marina|ferry|waterfront|floating/, "dock"],
    [/wetland|slough|marsh|lake|bottom/, "wetland"],
    [/beach|shore|point|island/, "shore"],
    [/park|crest|butte|summit|tabor/, "park"],
    [/trail|wildwood|creek|canyon|forest|macleay/, "trail"],
    [/warehouse|brewery|forge|garage/, "warehouse"],
    [/industrial|yard|tank|shipyard|dry dock|port/, "industrial"],
    [/shop|store|books|powell|peculiarium|clinic|library/, "shop"],
    [/house|home|bungalow|castle/, "house"],
    [/camp\b|commune/, "camp"],
    [/avenue|street|boulevard|blvd|road|district|row|village|town|addition|corridor|esplanade|highway|linnton|kenton/, "street"],
  ];
  for (const [re, k] of rules) if (re.test(t)) return k;
  if (tags.has("wild")) return a.outdoor ? "trail" : "building";
  return a.outdoor ? "street" : "building";
}

/** Global grid cell for a coordinate. */
export function gridOf(c: Coordinates): { x: number; y: number } {
  const ref = Math.cos((45 * Math.PI) / 180);
  return { x: Math.round(((c.lon + 180) * 111_320 * ref) / GRID_M), y: Math.round(((90 - c.lat) * 110_540) / GRID_M) };
}

function distanceM(a: Coordinates, b: Coordinates): number {
  const dy = (a.lat - b.lat) * 110_540, dx = (a.lon - b.lon) * 111_320 * Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
  return Math.hypot(dx, dy);
}

interface Built {
  places: Map<string, PlaceDef>;
  placeOfRoom: Map<string, string>;
}

let atlas: Built = { places: new Map(), placeOfRoom: new Map() };
const seeds = new Map<string, PlaceSeed>();

/** Declare places by id (name, type, dead-end flag). Rooms join them with AreaDef.place. */
export function seedPlaces(list: PlaceSeed[]): void {
  for (const p of list) seeds.set(p.id, p);
}

/**
 * Work out every place from the rooms: explicit AreaDef.place first, then rooms joined by doors
 * and stairs (in/out/up/down, a short walk apart) grouped under their outdoor room.
 */
export function buildAtlas(areas: AreaDef[], _zones: Zone[]): void {
  const byId = new Map(areas.map((a) => [a.id, a]));
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    let r = x;
    while (parent.get(r) && parent.get(r) !== r) r = parent.get(r)!;
    return r;
  };
  const union = (a: string, b: string) => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent.set(rb, ra);
  };
  for (const a of areas) parent.set(a.id, a.id);
  for (const a of areas) {
    if (a.place) continue;
    for (const x of a.exits) {
      const b = byId.get(x.to);
      if (!b || b.place || !INNER.has(x.dir) || x.kind === "overland" || x.kind === "boat") continue;
      if (a.zone !== b.zone) continue;
      if (a.coords && b.coords && distanceM(a.coords, b.coords) > 250) continue;
      union(a.id, b.id);
    }
  }
  const groups = new Map<string, AreaDef[]>();
  for (const a of areas) {
    const key = a.place ?? `@${find(a.id)}`;
    const list = groups.get(key) ?? [];
    list.push(a);
    groups.set(key, list);
  }
  const places = new Map<string, PlaceDef>();
  const placeOfRoom = new Map<string, string>();
  const taken = new Set<string>();
  // Explicit places first, so derived ones nudge around them on the grid.
  const keys = [...groups.keys()].sort((a, b) => Number(a.startsWith("@")) - Number(b.startsWith("@")));
  for (const key of keys) {
    const rooms = groups.get(key)!;
    // Entry: the outdoor room, or the one the rest hang off.
    rooms.sort((a, b) => Number(b.outdoor) - Number(a.outdoor) || (key.startsWith("@") ? Number(b.id === key.slice(1)) - Number(a.id === key.slice(1)) : 0));
    const entry = rooms[0]!;
    const id = key.startsWith("@") ? entry.id : key;
    const seed = seeds.get(id);
    const p: PlaceDef = {
      id,
      name: seed?.name ?? entry.name,
      kind: seed?.kind ?? guessKind(entry),
      zone: entry.zone ?? "",
      rooms: rooms.map((r) => r.id),
      coords: entry.coords,
      deadEnd: seed?.deadEnd,
      source: entry.source,
    };
    if (p.coords) {
      let g = gridOf(p.coords);
      for (let ring = 0; taken.has(`${g.x},${g.y}`) && ring < 20; ring++) {
        const base = gridOf(p.coords);
        const free = ringCells(base, ring + 1).find((c) => !taken.has(`${c.x},${c.y}`));
        if (free) g = free;
      }
      taken.add(`${g.x},${g.y}`);
      p.grid = g;
    }
    places.set(id, p);
    for (const r of rooms) placeOfRoom.set(r.id, id);
  }
  atlas = { places, placeOfRoom };
}

function ringCells(c: { x: number; y: number }, r: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r) out.push({ x: c.x + dx, y: c.y + dy });
  return out;
}

export function getPlace(id: string): PlaceDef | undefined {
  return atlas.places.get(id);
}
export function placeOf(roomId: string): PlaceDef | undefined {
  const id = atlas.placeOfRoom.get(roomId);
  return id ? atlas.places.get(id) : undefined;
}
export function allPlaces(): PlaceDef[] {
  return [...atlas.places.values()];
}
export function placesIn(zone: string): PlaceDef[] {
  return allPlaces().filter((p) => p.zone === zone);
}
export function regionOf(zone: Zone | undefined): RegionDef | undefined {
  return REGIONS.find((r) => r.id === zone?.region);
}

/** The other places you can walk (or ride, or climb) to directly from this one. */
export function neighbourPlaces(placeId: string, getRoom: (id: string) => AreaDef | undefined): string[] {
  const p = atlas.places.get(placeId);
  if (!p) return [];
  const out = new Set<string>();
  for (const id of p.rooms) for (const x of getRoom(id)?.exits ?? []) {
    const other = atlas.placeOfRoom.get(x.to);
    if (other && other !== placeId) out.add(other);
  }
  return [...out];
}

// ---------------------------------------------------------------------------
// Checks

export interface AtlasReport {
  issues: string[];
  places: number;
  deadEnds: string[];
  deadEndShare: number;
}

/** Caps and connectedness. Issues are errors; dead ends are reported, and too many is an issue. */
export function checkAtlas(zones: Zone[], getRoom: (id: string) => AreaDef | undefined, opts: { zonePrefix?: string } = {}): AtlasReport {
  const issues: string[] = [];
  const places = allPlaces().filter((p) => !opts.zonePrefix || p.zone.startsWith(opts.zonePrefix));
  for (const p of places) {
    const rule = PLACE_KINDS[p.kind];
    if (!rule) issues.push(`place ${p.id}: unknown type ${p.kind}`);
    else if (p.rooms.length > rule.maxRooms) issues.push(`place ${p.id}: ${p.rooms.length} rooms, but a ${rule.label} may have ${rule.maxRooms}`);
  }
  const perZone = new Map<string, number>();
  for (const p of allPlaces()) perZone.set(p.zone, (perZone.get(p.zone) ?? 0) + 1);
  for (const [z, n] of perZone) if (n > LIMITS.placesPerArea) issues.push(`area ${z}: ${n} places, over the cap of ${LIMITS.placesPerArea}`);
  const perRegion = new Map<string, number>();
  for (const z of zones) {
    if (z.region && !REGIONS.some((r) => r.id === z.region)) issues.push(`area ${z.id}: unknown region ${z.region}`);
    if (z.region) perRegion.set(z.region, (perRegion.get(z.region) ?? 0) + 1);
  }
  for (const [r, n] of perRegion) if (n > LIMITS.areasPerRegion) issues.push(`region ${r}: ${n} areas, over the cap of ${LIMITS.areasPerRegion}`);
  const deadEnds = places.filter((p) => !p.deadEnd && neighbourPlaces(p.id, getRoom).length <= 1).map((p) => p.id);
  const share = places.length ? deadEnds.length / places.length : 0;
  if (share > LIMITS.deadEndShare) issues.push(`${deadEnds.length} of ${places.length} places are dead ends (${Math.round(share * 100)}%); keep it under ${Math.round(LIMITS.deadEndShare * 100)}%`);
  return { issues, places: places.length, deadEnds, deadEndShare: share };
}
