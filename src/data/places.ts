// Real-world places from OpenStreetMap, turned into post-apocalyptic areas.
//
// Licence and usage notes:
// - Map data © OpenStreetMap contributors, available under the Open Database
//   Licence (ODbL 1.0, https://www.openstreetmap.org/copyright). A world file
//   generated from it (world/generated/*.json) is a derivative database: keep the
//   attribution string with it, show "© OpenStreetMap contributors" to players
//   (e.g. a `credits` command), and if the derived database is shared publicly it
//   must be offered under the ODbL too. Our own descriptions/templates are not OSM data.
// - Overpass API (https://overpass-api.de) is a shared, donated service. Its usage
//   policy asks for low volume (well under ~10k queries/day and ~1 GB/day), no
//   tight loops, and an identifying User-Agent. We only call it from the offline
//   import script, once per world build, with the User-Agent "rebuild-game-importer"
//   (no personal info). The game server never calls Overpass at runtime.

import type { AreaDef, Coordinates, Direction, Exit, Finds, Scenery, Spawner } from "../engine/types";
import { hashString, type FetchLike } from "./weather";

export const OSM_ATTRIBUTION =
  "Map data © OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright). " +
  "This world file is a derivative database of OpenStreetMap data.";
export const OVERPASS_ENDPOINT = "https://overpass-api.de/api/interpreter";
export const OVERPASS_USER_AGENT = "rebuild-game-importer";

export interface Place {
  /** "node/123", "way/456" or "relation/789". */
  osmId: string;
  name: string;
  category: string;
  lat: number;
  lon: number;
  tags: Record<string, string>;
}

/** Max elements requested from Overpass. */
export const MAX_RESULTS = 150;

// ---------- Overpass query ----------

const AMENITIES = [
  "hospital", "pharmacy", "fuel", "school", "police", "fire_station",
  "place_of_worship", "library", "restaurant", "bar", "cafe",
  "university", "theatre", "ferry_terminal", "marketplace",
];
const SHOPS = ["supermarket", "convenience", "hardware", "doityourself", "mall"];

/** Overpass QL for named, game-relevant places within radiusM of center. */
export function overpassQuery(center: Coordinates, radiusM: number, limit = MAX_RESULTS): string {
  const r = Math.max(1, Math.round(radiusM));
  const around = `(around:${r},${center.lat.toFixed(5)},${center.lon.toFixed(5)})`;
  const sel = [
    `nwr["amenity"~"^(${AMENITIES.join("|")})$"]["name"]${around};`,
    `nwr["shop"~"^(${SHOPS.join("|")})$"]["name"]${around};`,
    `nwr["leisure"="park"]["name"]${around};`,
    `nwr["man_made"~"^(water_tower|tower)$"]["name"]${around};`,
    `nwr["railway"="station"]["name"]${around};`,
    `way["bridge"="yes"]["name"]${around};`,
    `nwr["man_made"="bridge"]["name"]${around};`,
    `nwr["tourism"="museum"]["name"]${around};`,
    `nwr["landuse"="industrial"]["name"]${around};`,
    `nwr["power"="substation"]["name"]${around};`,
    `nwr["tourism"~"^(viewpoint|zoo)$"]["name"]${around};`,
    `nwr["leisure"~"^(garden|marina|stadium)$"]["name"]${around};`,
    `nwr["landuse"="cemetery"]["name"]${around};`,
    `nwr["craft"="brewery"]["name"]${around};`,
  ];
  return `[out:json][timeout:25];\n(\n  ${sel.join("\n  ")}\n);\nout center tags ${limit};\n`;
}

// ---------- parsing ----------

/** Game category for a set of OSM tags, or undefined if we do not use it. */
export function categorize(tags: Record<string, string>): string | undefined {
  const a = tags.amenity;
  if (a && AMENITIES.includes(a)) return a;
  const s = tags.shop;
  if (s === "doityourself" || s === "hardware") return "hardware";
  if (s && SHOPS.includes(s)) return s;
  if (tags.railway === "station") return "station";
  if (tags.tourism === "museum") return "museum";
  if (tags.tourism === "zoo") return "zoo";
  if (tags.tourism === "viewpoint") return "viewpoint";
  if (tags.leisure === "garden") return "garden";
  if (tags.leisure === "marina") return "marina";
  if (tags.leisure === "stadium") return "stadium";
  if (tags.landuse === "cemetery") return "cemetery";
  if (tags.craft === "brewery") return "brewery";
  if (tags.power === "substation") return "substation";
  if (tags.man_made === "water_tower") return "water_tower";
  if (tags.man_made === "tower") return "tower";
  if (tags.man_made === "bridge" || tags.bridge === "yes") return "bridge";
  if (tags.leisure === "park") return "park";
  if (tags.landuse === "industrial") return "industrial";
  return undefined;
}

interface OverpassElement {
  type?: string;
  id?: number | string;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
}

/** Approximate ground distance in metres (equirectangular; fine at city scale). */
export function distanceM(a: Coordinates, b: Coordinates): number {
  const { dx, dy } = offsetM(a, b);
  return Math.hypot(dx, dy);
}

function offsetM(a: Coordinates, b: Coordinates): { dx: number; dy: number } {
  const meanLat = ((a.lat + b.lat) / 2) * (Math.PI / 180);
  return {
    dx: (b.lon - a.lon) * 111_320 * Math.cos(meanLat),
    dy: (b.lat - a.lat) * 110_540,
  };
}

/** Parse an Overpass JSON response into places. Skips unnamed or unlocated elements and near-duplicates. */
export function parseOverpass(json: unknown): Place[] {
  const elements = (json as { elements?: unknown })?.elements;
  if (!Array.isArray(elements)) return [];
  const out: Place[] = [];
  for (const raw of elements as OverpassElement[]) {
    if (!raw || typeof raw !== "object") continue;
    const tags = raw.tags ?? {};
    const name = (tags.name ?? "").trim();
    if (!name) continue;
    const lat = raw.lat ?? raw.center?.lat;
    const lon = raw.lon ?? raw.center?.lon;
    if (typeof lat !== "number" || typeof lon !== "number" || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    if (!raw.type || raw.id === undefined) continue;
    const category = categorize(tags);
    if (!category) continue;
    const place: Place = { osmId: `${raw.type}/${raw.id}`, name, category, lat, lon, tags: { ...tags } };
    // Bridges and parks come in many segments/polygons with the same name: dedupe wider.
    const dedupeM = category === "bridge" ? 400 : category === "park" ? 200 : 50;
    const key = name.toLowerCase();
    if (out.some((p) => p.osmId === place.osmId)) continue;
    if (out.some((p) => p.name.toLowerCase() === key && distanceM(p, place) <= dedupeM)) continue;
    out.push(place);
  }
  return out;
}

/** Fetch places from Overpass. Throws on network/HTTP errors; the caller decides what to do. */
export async function fetchPlaces(
  fetch: FetchLike,
  center: Coordinates,
  radiusM: number,
  opts: { endpoint?: string; timeoutMs?: number } = {},
): Promise<Place[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 60_000);
  try {
    const res = await fetch(opts.endpoint ?? OVERPASS_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": OVERPASS_USER_AGENT,
      },
      body: `data=${encodeURIComponent(overpassQuery(center, radiusM))}`,
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`);
    return parseOverpass(await res.json());
  } finally {
    clearTimeout(timer);
  }
}

// ---------- place -> area ----------

export interface Profile {
  /** Name patterns; {name} is the real place name, {bare} drops a leading "The ". */
  names: string[];
  descs: string[];
  outdoor: boolean;
  tags: string[];
  spawns: Spawner[];
  safe?: boolean;
  /**
   * Things the descriptions mention, so players can look at and use them. Must cover every
   * person or interactable any of the profile's descriptions names (test/places.test.ts checks).
   */
  scenery?: Scenery[];
  views?: Record<string, string>;
  /** Search table; otherwise defaults from the loot tags. */
  finds?: Finds;
}

const sp = (template: string, max: number, respawnMinutes: number): Spawner => ({ template, max, respawnMinutes });

const EATERY: Profile = {
  names: ["Ruins of {name}", "The Gutted {bare}", "What's Left of {name}"],
  descs: [
    "Booths slashed open for their stuffing, a counter scarred with knife marks. The kitchen still smells faintly of old grease and something worse. A hand-painted sign on the wall reads NO FOOD HERE in red letters.",
    "The front windows are long gone, and leaves drift across checkered tile. Someone has pried open every cabinet; a walk-in cooler stands ajar, dark and silent since the grid failed.",
    "Chairs are stacked into a crude barricade at the back. Water-stained menus still list prices nobody can pay. The bar shelves are bare, though broken glass glitters under them.",
  ],
  outdoor: false,
  tags: ["shelter", "loot:food"],
  spawns: [sp("rat_swarm", 1, 90)],
};

const PROFILES: Record<string, Profile> = {
  hospital: {
    names: ["The Old {bare}", "Ruins of {name}", "{name} (Abandoned)"],
    descs: [
      "Gurneys clog the corridor, some still strapped closed. Emergency lighting died years ago; daylight leaks through cracked skylights onto triage tags scattered like confetti. The pharmacy cage at the end of the hall has been cut open.",
      "The ambulance bay is a nest of wrecked vehicles, doors flung wide. Inside, faded quarantine notices cover every wall, layered one over another as the dates got closer together.",
      "A smell of mildew and old antiseptic. Waiting-room chairs face a television screen that will never turn on again. Supply closets hang open, most of their shelves picked clean, but not all.",
    ],
    outdoor: false,
    tags: ["shelter", "loot:medical", "dangerous"],
    spawns: [sp("rat_swarm", 2, 60), sp("raider", 1, 180)],
  },
  pharmacy: {
    names: ["Looted {name}", "Ruins of {name}", "The Old {bare}"],
    descs: [
      "The security grille was bent back with a car jack, which still lies on the floor. Aisles of empty hooks and toppled displays lead to a pharmacy counter buried in empty pill bottles.",
      "Someone painted DRY on the door years ago. They were mostly right, but the stockroom ceiling collapsed early, and the rubble may hide what the first looters missed.",
    ],
    outdoor: false,
    tags: ["shelter", "loot:medical"],
    spawns: [sp("raider", 1, 180)],
  },
  fuel: {
    names: ["The Dry Pumps at {name}", "Ruins of {name}", "{name} Wreck"],
    descs: [
      "Pump hoses hang cut, their nozzles taken. The canopy sags over a forecourt crowded with gutted cars. The underground tanks were drained long ago, though the air still carries a faint sting of fuel.",
      "The minimart's windows are boarded with car hoods. Faded price boards show numbers that stopped making sense near the end. Tyre tracks in the dust show someone still comes by.",
    ],
    outdoor: true,
    tags: ["loot:fuel", "loot:scrap", "vehicles"],
    spawns: [sp("raider", 1, 120), sp("feral_dog", 1, 120)],
  },
  school: {
    names: ["The Old {bare}", "Ruins of {name}", "{name} Grounds"],
    descs: [
      "A playground overgrown with thistle surrounds a low brick building. Inside, desks were dragged into the gym to hold up cots; the evacuation shelter here did not last long.",
      "Lockers line the hallways, most forced open. Children's drawings still curl on the walls, sun-bleached to ghosts. The cafeteria doors are chained from the inside.",
    ],
    outdoor: false,
    tags: ["shelter", "loot:supplies"],
    spawns: [sp("feral_dog", 2, 120)],
  },
  police: {
    names: ["The Fallen {bare}", "Ruins of {name}", "The Old {bare}"],
    descs: [
      "Sandbags slump in front of a station whose last stand is written in bullet holes. The armory door hangs off one hinge. Holding cells at the back are open and empty.",
      "Riot shields are stacked as a wall across the lobby, scorched black. Paper files carpet the floor, nameless now. A radio on the desk is smashed, as if someone got tired of the silence.",
    ],
    outdoor: false,
    tags: ["shelter", "loot:weapons", "dangerous"],
    spawns: [sp("raider", 2, 180)],
  },
  fire_station: {
    names: ["The Old {bare}", "Ruins of {name}"],
    descs: [
      "The engine bay doors are rolled up and the engine is gone. Turnout coats hang on their hooks like a row of tired men. The tower behind still gives a good view, if the ladder holds.",
      "Hoses lie unrolled across the floor where someone drained the station's water tank. A chalkboard still lists the last shift's roster, names crossed off one by one.",
    ],
    outdoor: false,
    tags: ["shelter", "loot:tools", "lookout"],
    spawns: [sp("scavenger", 1, 240)],
  },
  place_of_worship: {
    names: ["{name}", "The Sanctuary of {bare}", "The Old {bare}"],
    descs: [
      "Candles in tin cans burn low before the altar; someone still tends them. Pews have been pushed aside to make room for bedrolls. By common agreement, no blood is spilled here.",
      "Light falls through broken stained glass in coloured shards. A noticeboard by the door is crowded with notes: names, dates, 'gone north', 'wait for me'. It is quiet, and people keep it that way.",
    ],
    outdoor: false,
    tags: ["shelter", "sanctuary", "meeting"],
    spawns: [sp("scavenger", 1, 240)],
    safe: true,
  },
  library: {
    names: ["The Old {bare}", "Ruins of {name}"],
    descs: [
      "Shelves stand mostly full; books turned out to be poor food and worse fuel. Rain has found the upper floor, but the reading room below is dry, with maps of the old city still pinned to a board.",
      "The returns slot is jammed with paperbacks somebody kept returning out of habit. Tables are pushed together under the windows where the light is best. Someone has been teaching here.",
    ],
    outdoor: false,
    tags: ["shelter", "loot:knowledge", "maps"],
    spawns: [],
  },
  restaurant: EATERY,
  bar: {
    ...EATERY,
    tags: ["shelter", "loot:food", "loot:alcohol", "loot:drinks"],
    names: ["Ruins of {name}", "{name}, Last Call", "The Gutted {bare}"],
  },
  cafe: { ...EATERY, tags: ["shelter", "loot:food", "loot:coffee", "loot:drinks"] },
  supermarket: {
    names: ["Ruins of {name}", "The Stripped {bare}", "What's Left of {name}"],
    descs: [
      "Shopping carts lie tangled across the car park like the bones of some animal. Inside, the aisles are a maze of fallen shelving, and the frozen section has rotted into something that hums with flies.",
      "The sliding doors were forced long ago. Price tags still cling to empty shelves. The loading dock out back is walled off with pallets, and something has made a nest in the bakery.",
    ],
    outdoor: false,
    tags: ["shelter", "loot:food", "loot:drinks", "loot:coffee", "loot:alcohol", "trade"],
    spawns: [sp("rat_swarm", 2, 60), sp("scavenger", 1, 240)],
  },
  convenience: {
    names: ["Ruins of {name}", "Looted {name}", "The Old {bare}"],
    descs: [
      "A cramped shop of bent racks and a cracked counter. The drinks fridge is open and empty, its light long dead. Lottery tickets drift across the floor.",
      "Plywood over the windows, a buzzing absence where the neon sign was. The till drawer lies open on the floor, full of money nobody bothers with.",
    ],
    outdoor: false,
    tags: ["shelter", "loot:food", "loot:drinks", "loot:coffee", "loot:alcohol"],
    spawns: [sp("rat_swarm", 1, 90)],
  },
  hardware: {
    names: ["Ruins of {name}", "The Old {bare}", "Picked-Over {name}"],
    descs: [
      "The tool aisles went first, then the lumber, then the shelving itself. What remains is a cavern of bare racks, loose screws and paint tins gone solid. Bargain hunters still sift the bins.",
      "A forklift sits where it was abandoned in the garden centre, rows of dead plants behind it. The paint counter has been turned into a workbench by someone who means to come back.",
    ],
    outdoor: false,
    tags: ["shelter", "loot:tools", "loot:scrap", "crafting"],
    spawns: [sp("scavenger", 1, 180), sp("raider", 1, 180)],
  },
  park: {
    names: ["{name}", "The Overgrown {bare}", "What's Left of {name}"],
    descs: [
      "Grass gone wild to waist height, paths swallowed. A rusted swing set creaks in the wind. Rows of garden beds have been dug here, some tended, some trampled.",
      "Trees have pushed through the asphalt of the old car park. A dry fountain holds rainwater and leaves. Tracks in the mud show something with four legs travels in packs here.",
    ],
    outdoor: true,
    tags: ["water", "forage", "open"],
    spawns: [sp("feral_dog", 2, 90)],
  },
  water_tower: {
    names: ["The {bare}", "Rusting {name}"],
    descs: [
      "A water tower stands on rust-streaked legs, its painted name half flaked away. A ladder climbs to a catwalk with a view of the whole broken district. The tank rings hollow, but not entirely empty.",
    ],
    outdoor: true,
    tags: ["water", "lookout"],
    spawns: [],
  },
  tower: {
    names: ["The {bare}", "The Dead {bare}"],
    descs: [
      "A steel lattice tower, its antennas silent, its warning lights dark. Cables droop from it to the ground. From the first platform you can see smoke rising from far-off camps.",
    ],
    outdoor: true,
    tags: ["lookout", "loot:electronics"],
    spawns: [],
  },
  station: {
    names: ["The Old {bare}", "Ruins of {name}", "{name} Platforms"],
    descs: [
      "Platforms stand under a canopy missing half its panels. A train sits on the tracks, doors open, carriages turned into a warren of curtains and cookfires. Traders call out from the ticket hall.",
      "Departure boards hang dark. Rails run off in both directions, rust-red and quiet: the safest roads left, some say. Graffiti on a pillar marks which lines are clear.",
    ],
    outdoor: true,
    tags: ["trade", "travel", "shelter"],
    spawns: [sp("scavenger", 2, 180), sp("rat_swarm", 1, 120)],
  },
  bridge: {
    names: ["{name}", "The Broken {bare}", "The Barricaded {bare}"],
    descs: [
      "Abandoned cars choke the span, pushed into a crooked lane wide enough for one person at a time. Wind howls off the water below. Someone has built a toll gate from shopping carts.",
      "The deck is cracked and one rail has fallen away into the water. Ropes are strung across the gap where the asphalt slumped, and the river below runs fast and brown.",
    ],
    outdoor: true,
    tags: ["chokepoint", "travel"],
    spawns: [sp("raider", 2, 120)],
  },
  museum: {
    names: ["The Old {bare}", "Ruins of {name}"],
    descs: [
      "Display cases stand smashed, the plaques beneath them describing a past that now feels very close. The weapons gallery was emptied first. Dust lies thick in the quiet halls.",
      "A vaulted lobby with a skeleton suspended from the ceiling, untouched; there was nothing to eat on it. Exhibits of old tools have become a shopping list for anyone rebuilding.",
    ],
    outdoor: false,
    tags: ["shelter", "loot:tools", "loot:curios"],
    spawns: [sp("rat_swarm", 1, 120)],
  },
  industrial: {
    names: ["{name} Yards", "Ruins of {name}", "The Rusted {bare}"],
    descs: [
      "Warehouses with doors rolled half open, forklifts frozen mid-task. Shipping containers stack in rusting rows, some converted into homes, some into traps.",
      "Chain-link fences sag around silent machinery. Oil sheens the puddles. Scrap here is plentiful, but so are the people who think it belongs to them.",
    ],
    outdoor: true,
    tags: ["loot:scrap", "loot:tools", "crafting", "dangerous"],
    spawns: [sp("raider", 2, 120), sp("feral_dog", 1, 120)],
  },
  substation: {
    names: ["The Dead {bare}", "{name} Substation Ruins"],
    descs: [
      "Transformers squat behind a fence hung with faded DANGER signs, warnings that stopped being true years ago. Copper is worth a lot to someone who has a use for it.",
    ],
    outdoor: true,
    tags: ["loot:electronics", "loot:scrap"],
    spawns: [sp("feral_dog", 1, 120)],
  },
};

// New categories (zoo, viewpoints, gardens, cemeteries, marinas, stadiums, malls, campuses,
// theatres, ferry terminals, markets, breweries).
Object.assign(PROFILES, {
  zoo: {
    names: ["{name}", "The Empty {bare}", "What's Left of {name}"],
    descs: [
      "Enclosures with their gates hanging open, faded signs about animals that may or may not still be inside. Some cages were opened in the last days; some weren't. Big tracks in the mud lead off into the trees.",
    ],
    outdoor: true,
    tags: ["wild", "loot:food"],
    spawns: [sp("feral_dog", 2, 90), sp("deer", 1, 120)],
  },
  viewpoint: {
    names: ["{name}", "The Lookout at {bare}"],
    descs: [
      "A railed overlook with a weathered plaque naming the peaks and landmarks on the horizon. From here you can see smoke from distant camps, and which roads still have traffic.",
    ],
    outdoor: true,
    tags: ["lookout"],
    spawns: [],
  },
  garden: {
    names: ["{name}", "The Overgrown {bare}"],
    descs: [
      "Paths between beds gone wild, a pond green with algae, and a toolshed with its door kicked in. Somebody has planted vegetables among the ornamentals.",
    ],
    outdoor: true,
    tags: ["water", "wild"],
    spawns: [sp("rabbit", 2, 60)],
  },
  cemetery: {
    names: ["{name}", "The Quiet Rows of {bare}"],
    descs: [
      "Rows of headstones in long grass, old trees, and a caretaker's shed. Newer graves near the gate are marked with sticks and painted stones, and dated after the Collapse.",
    ],
    outdoor: true,
    tags: ["wild"],
    spawns: [sp("feral_dog", 1, 120)],
  },
  marina: {
    names: ["{name}", "The Sunken {bare}", "{name} Moorings"],
    descs: [
      "Floating docks and sailboats, half of them swamped, masts leaning. Some boats have people living aboard; some have been stripped to the hull. Gulls everywhere.",
    ],
    outdoor: true,
    tags: ["water", "loot:scrap", "loot:fuel"],
    spawns: [sp("scavenger", 1, 180)],
  },
  stadium: {
    names: ["{name}", "The Gutted {bare}"],
    descs: [
      "Tiers of empty seats around a pitch gone to meadow. The concourse was an evacuation centre once: cots, crates and old relief banners. Now whoever holds the gates holds a fortress.",
    ],
    outdoor: true,
    tags: ["shelter", "loot:supplies", "dangerous"],
    spawns: [sp("raider", 2, 120)],
  },
  mall: {
    names: ["Ruins of {name}", "The Dead {bare}"],
    descs: [
      "Three levels of shuttered shops around a dry fountain, escalators frozen, skylights cracked. The department stores were picked over first; the little kiosks, sometimes, not at all.",
    ],
    outdoor: false,
    tags: ["shelter", "loot:general", "loot:supplies"],
    spawns: [sp("feral_dog", 1, 120), sp("rat_swarm", 1, 90)],
  },
  university: {
    names: ["{name}", "The Old {bare} Campus"],
    descs: [
      "Lecture halls and labs around a quad gone to meadow. The labs were stripped for chemicals early; the libraries and workshops were not. Chalkboards still hold half-finished equations.",
    ],
    outdoor: true,
    tags: ["shelter", "loot:knowledge", "loot:electronics"],
    spawns: [sp("scavenger", 1, 180)],
  },
  theatre: {
    names: ["{name}", "The Dark {bare}"],
    descs: [
      "Velvet seats mouldering in the dark, gilt peeling off the balconies. The stage curtain is still up. Someone has been sleeping in the dressing rooms, and someone else in the orchestra pit.",
    ],
    outdoor: false,
    tags: ["shelter", "loot:curios"],
    spawns: [sp("rat_swarm", 1, 120)],
  },
  ferry_terminal: {
    names: ["{name}", "The Old {bare}"],
    descs: [
      "A ramp down to the water and a waiting room of plastic chairs. The big ferries are gone or sunk, but small boats still tie up here, and the ticket window has become a toll booth.",
    ],
    outdoor: true,
    tags: ["water", "travel"],
    spawns: [sp("scavenger", 1, 180)],
  },
  marketplace: {
    names: ["{name}", "The Market at {bare}"],
    descs: [
      "Stalls of tarps and pallets where the old market hall stood. On market days traders come from all around: salvage, seedlings, smoked fish, rumours.",
    ],
    outdoor: true,
    tags: ["trade", "loot:general"],
    spawns: [sp("scavenger", 2, 120)],
    safe: true,
  },
  brewery: {
    names: ["{name}", "The Old {bare}", "Ruins of {name}"],
    descs: [
      "Tall steel fermenters behind broken windows, kegs stacked to the ceiling, hoses everywhere. The beer went first. The clean brewing water, sealed in its tanks, lasted longer.",
    ],
    outdoor: false,
    tags: ["shelter", "loot:scrap", "loot:tools"],
    spawns: [sp("rat_swarm", 1, 120)],
  },
} satisfies Record<string, Profile>);

// What players can look at and use in each kind of place, and how searching goes there.
const EXTRAS: Record<string, Pick<Profile, "scenery" | "views" | "finds">> = {
  hospital: {
    scenery: [
      { name: "the gurneys", keywords: ["gurneys", "gurney", "corridor", "tags"], desc: "Gurneys end to end down the corridor, some still strapped closed. Triage tags in four colours litter the floor." },
      { name: "the quarantine notices", keywords: ["notices", "notice", "quarantine"], desc: "Layer upon layer of printed notices.", read: "The top one: ALL NON-CRITICAL PATIENTS TO BE TRANSFERRED. Under it, in pen: we stayed." },
      { name: "the supply closets", keywords: ["closets", "closet", "cage", "pharmacy", "shelves"], desc: "Most hang open and empty. Not all." },
      { name: "the nurses' station computer", keywords: ["computer", "terminal", "station", "nurses"], desc: "A squat grey computer behind the nurses' station, its screen dead, its keyboard full of dust." },
    ],
    finds: { easy: ["rag", "paper"], medium: ["bandage", "medicinal_herbs"], hard: ["bandage", "flashlight"] },
  },
  pharmacy: {
    scenery: [
      { name: "the pharmacy counter", keywords: ["counter", "bottles", "pharmacy", "aisles"], desc: "A drift of empty pill bottles over a counter, and the shelves behind it bare." },
      { name: "the car jack", keywords: ["jack", "grille"], desc: "The car jack someone used to bend the grille back. Too heavy to be worth carrying." },
    ],
  },
  fuel: {
    scenery: [
      { name: "the pumps", keywords: ["pumps", "pump", "hoses", "canopy", "tanks"], desc: "Dry pumps with cut hoses under a sagging canopy. The underground tanks are empty, mostly." },
      { name: "the price boards", keywords: ["boards", "board", "prices", "minimart"], desc: "Faded numbers that stopped making sense near the end." },
    ],
  },
  school: {
    scenery: [
      { name: "the lockers", keywords: ["lockers", "hallways", "desks", "cots"], desc: "Rows of lockers, most forced open, and desks dragged into the gym to hold up cots." },
      { name: "the drawings", keywords: ["drawings", "pictures", "walls", "playground"], desc: "Children's drawings curling on the walls, sun-bleached to ghosts." },
      { name: "the computer lab", keywords: ["computer lab", "computers", "computer", "lab"], desc: "Two rows of beige computers under plastic dust covers, waiting for a class." },
    ],
  },
  police: {
    scenery: [
      { name: "the armory", keywords: ["armory", "armoury", "cells", "door"], desc: "The armory door hangs off one hinge; the racks inside are bare. The holding cells at the back stand open." },
      { name: "the riot shields", keywords: ["shields", "files", "sandbags", "radio", "desk"], desc: "Scorched riot shields, sandbags, paper files, and a smashed radio on the desk." },
      { name: "the dispatch computer", keywords: ["dispatch", "computer", "terminal"], desc: "The dispatcher's computer, a headset still hung over the dark screen." },
    ],
  },
  fire_station: {
    scenery: [
      { name: "the turnout coats", keywords: ["coats", "hooks", "hoses", "bay"], desc: "Heavy firefighting coats on their hooks, and hoses unrolled across the bay floor." },
      { name: "the chalkboard", keywords: ["chalkboard", "roster", "board"], desc: "The last shift's roster.", read: "Names, crossed off one by one. The last one isn't." },
    ],
    views: { view: "From the drill tower: rooftops, smoke from far-off camps, and the roads in and out." },
  },
  place_of_worship: {
    scenery: [
      { name: "the candles", keywords: ["candles", "altar", "pews", "bedrolls"], desc: "Candles in tin cans before the altar, and pews pushed aside for bedrolls. Someone keeps them lit." },
      { name: "the noticeboard", keywords: ["noticeboard", "board", "notes", "glass"], desc: "Crowded with notes.", read: "Names, dates. 'Gone north.' 'Wait for me.' 'Found her. Thank you.'" },
    ],
  },
  library: {
    scenery: [
      { name: "the shelves", keywords: ["shelves", "books", "returns", "tables"], desc: "Shelves still mostly full, and tables pushed together under the windows." },
      { name: "the map board", keywords: ["maps", "map", "board"], desc: "Maps of the old city pinned to a board, annotated in pencil with what's safe and what isn't." },
      { name: "the catalogue terminal", keywords: ["terminal", "computer", "catalogue"], desc: "A terminal for looking up books, on a stand by the door. Dead, like the rest, for want of a plug." },
    ],
  },
  restaurant: { scenery: [{ name: "the kitchen", keywords: ["kitchen", "booths", "counter", "cooler", "bar", "menus", "list", "sign", "chairs", "grease"], desc: "Slashed booths, a scarred counter, an empty walk-in cooler, old grease on every surface, and water-stained menus with a price list nobody can pay." }] },
  supermarket: {
    scenery: [
      { name: "the aisles", keywords: ["aisles", "shelving", "carts", "shelves", "bakery"], desc: "A maze of fallen shelving and tangled carts. Out back, the loading dock is walled off with pallets." },
      {
        name: "the loading dock pallets", keywords: ["pallets", "pallet", "dock", "loading dock", "boards"],
        desc: "Stacked pallets wall off the loading dock. A few loose outer boards could be pried off without disturbing the whole pile.",
        states: [{ when: "pallets=salvaged", desc: "The loose outer boards have been salvaged. The remaining pallets are rotten or pinned beneath the pile." }],
        actions: [{
          verbs: ["pry", "salvage", "pull"], label: "Pry loose boards from the pallets", needs: { item: "pry" }, once: "area",
          give: { template: "plank", qty: 2 }, set: { pallets: "salvaged" },
          text: "You work {tool} under the loose boards and lever two sound planks free. The rest would crumble or bring the pile down.",
          room: "{name} pries loose boards from the loading dock pallets.",
        }],
      },
    ],
  },
  convenience: { scenery: [{ name: "the counter", keywords: ["counter", "racks", "fridge", "till", "tickets", "sign", "neon"], desc: "Bent racks, a cracked counter, an empty drinks fridge and a till drawer full of useless money." }] },
  hardware: {
    scenery: [
      { name: "the bins", keywords: ["bins", "racks", "aisles", "forklift", "counter", "workbench"], desc: "Bare racks, bins of loose screws, and the old paint counter turned into a workbench." },
    ],
  },
  park: {
    scenery: [
      { name: "the garden beds", keywords: ["beds", "garden", "swing", "fountain", "grass"], desc: "Garden beds dug into the old lawns, a rusty swing set, and a dry fountain full of rainwater and leaves." },
      { name: "the tracks", keywords: ["tracks", "mud", "paths"], desc: "Paw prints in the mud. More than one animal, travelling together." },
    ],
  },
  water_tower: {
    scenery: [{ name: "the water tower", keywords: ["tower", "tank", "ladder", "catwalk"], desc: "A tank on rust-streaked legs, a ladder up to a catwalk. It rings hollow, but not entirely empty." }],
    views: { view: "From the catwalk, the whole broken district." },
  },
  tower: {
    scenery: [{ name: "the tower", keywords: ["tower", "antennas", "cables", "platform"], desc: "A steel lattice of dead antennas, cables drooping to the ground." }],
    views: { view: "From the first platform, smoke rising from far-off camps." },
  },
  station: {
    scenery: [
      { name: "the train", keywords: ["train", "carriages", "platforms", "canopy", "rails"], desc: "A train stopped at the platform, its carriages a warren of curtains and cookfires." },
      { name: "the departure boards", keywords: ["boards", "board", "pillar", "graffiti", "hall"], desc: "Dead departure boards, and graffiti on a pillar marking which lines are clear." },
      { name: "the ticket machine", keywords: ["ticket machine", "machine", "tickets"], desc: "A ticket machine with a cracked touchscreen. It still has its cash box, going by the scratches around the lock." },
    ],
  },
  bridge: {
    scenery: [
      { name: "the cars", keywords: ["cars", "span", "gate", "carts", "toll", "rail", "ropes", "deck"], desc: "Abandoned cars pushed into a crooked lane, ropes strung where the deck slumped, and a toll gate built of shopping carts." },
    ],
    views: { down: "The water below, fast and brown." },
  },
  museum: {
    scenery: [{ name: "the display cases", keywords: ["cases", "exhibits", "plaques", "skeleton", "gallery", "list", "tools"], desc: "Smashed display cases and plaques about a past that feels very close now. The tools exhibit reads like a shopping list." }],
  },
  industrial: {
    scenery: [{ name: "the containers", keywords: ["containers", "warehouses", "forklifts", "machinery", "fences", "doors"], desc: "Rusting shipping containers, silent machinery and warehouses with their doors rolled half open." }],
  },
  substation: { scenery: [{ name: "the transformers", keywords: ["transformers", "fence", "signs", "copper"], desc: "Squat transformers behind a fence of faded DANGER signs. There's copper in there." }, { name: "the control panel", keywords: ["control panel", "panel", "switches"], desc: "A steel cabinet of switches and a little dark screen, behind a door somebody has already jimmied." }] },
  zoo: {
    scenery: [
      { name: "the enclosures", keywords: ["enclosures", "enclosure", "cages", "cage", "gates"], desc: "Open gates, empty moats, and a bear grotto you'd rather not look into for long." },
      { name: "the signs", keywords: ["signs", "sign", "map"], desc: "Faded animal signs and a park map.", read: "Animal names, and beside the big cats, scratched into the paint: STILL HERE?" },
    ],
    views: { ground: "Mud and tracks: deer, dog, and something with very big paws." },
  },
  viewpoint: {
    scenery: [{ name: "the plaque", keywords: ["plaque", "rail", "overlook"], desc: "A weathered bronze plaque on the rail.", read: "An outline of the horizon, every peak and landmark named. Someone has scratched in where the fires were last night." }],
    views: { view: "Miles in every direction: rooftops, roads, rivers and smoke." },
  },
  garden: {
    scenery: [
      { name: "the pond", keywords: ["pond", "water"], desc: "Green water, lilies, and frogs.",
        actions: [{ verbs: ["drink"], label: "Drink from the pond", text: "Green and cool. You drink, and hope.", thirst: 20 }] },
      { name: "the toolshed", keywords: ["toolshed", "shed", "beds", "paths"], desc: "A toolshed with its door kicked in, and beds of vegetables between the old flowers." },
    ],
    finds: { easy: ["wild_greens", "firewood"], medium: ["medicinal_herbs", "pale_mushrooms"], hard: ["shovel"] },
  },
  cemetery: {
    scenery: [
      { name: "the headstones", keywords: ["headstones", "graves", "stones", "names"], desc: "Old stones in long grass, and by the gate, new graves marked with sticks and painted stones.", read: "Names and dates. The newest are chalked on stones, the dates after the Collapse." },
      { name: "the shed", keywords: ["shed", "trees", "gate"], desc: "A shed of rakes, spades and a wheelbarrow, mostly taken." },
    ],
    finds: { easy: ["firewood", "wild_greens"], medium: ["medicinal_herbs", "rope"], hard: ["shovel"] },
  },
  marina: {
    scenery: [{ name: "the boats", keywords: ["boats", "boat", "docks", "masts", "sailboats", "hull"], desc: "Sailboats, some swamped, some lived in, some stripped to the hull." }],
    finds: { easy: ["rope", "scrap", "murky_water"], medium: ["fishing_line", "tarp", "oil_can"], hard: ["fuel_can"] },
  },
  stadium: { scenery: [{ name: "the stands", keywords: ["stands", "seats", "pitch", "concourse", "cots", "crates", "banners", "gates"], desc: "Tiers of empty seats, and on the concourse, the cots and crates of an old evacuation centre." }] },
  mall: { scenery: [{ name: "the shops", keywords: ["shops", "kiosks", "escalators", "fountain", "skylights", "stores"], desc: "Shuttered shops, frozen escalators and a dry fountain full of coins nobody wants." }, { name: "the security cameras", keywords: ["security cameras", "cameras", "monitors"], desc: "A row of cameras under the ceiling, and behind a half-open door, the screens they used to feed." }] },
  university: { scenery: [{ name: "the chalkboards", keywords: ["chalkboards", "chalkboard", "halls", "labs", "quad", "libraries"], desc: "Lecture halls with half-finished equations on the boards, and labs stripped bare." }] },
  theatre: { scenery: [{ name: "the stage", keywords: ["stage", "curtain", "seats", "balconies", "pit", "rooms"], desc: "Velvet seats, peeling gilt and a stage curtain still raised on nothing." }] },
  ferry_terminal: { scenery: [{ name: "the ticket window", keywords: ["window", "ramp", "chairs", "booth", "ferries"], desc: "A ticket window turned toll booth, and a ramp down to the water where small boats tie up." }] },
  marketplace: { scenery: [{ name: "the stalls", keywords: ["stalls", "tarps", "pallets", "hall"], desc: "Stalls of tarps and pallets: salvage, seedlings, smoked fish." }] },
  brewery: {
    scenery: [
      { name: "the fermenters", keywords: ["fermenters", "tanks", "kegs", "hoses", "windows"], desc: "Tall steel tanks. One is still sealed.",
        actions: [{ verbs: ["open", "pry"], label: "Crack the sealed tank's valve", needs: { item: "pry" }, text: "The valve groans open and pours clean brewing water, sealed for years. You fill up.", give: { template: "water_bottle" }, once: "area", every: 24 }] },
    ],
  },
};
EXTRAS.bar = EXTRAS.restaurant!;
EXTRAS.cafe = EXTRAS.restaurant!;
for (const [k, x] of Object.entries(EXTRAS)) if (PROFILES[k]) Object.assign(PROFILES[k]!, x);

/** Every category the importer knows. */
export const CATEGORIES: string[] = Object.keys(PROFILES);

/** Category profiles, for tests and tools. */
export function profileFor(category: string): Profile {
  return PROFILES[category] ?? FALLBACK;
}

const FALLBACK: Profile = {
  names: ["Ruins of {name}"],
  descs: ["Collapsed walls and broken glass, picked over by scavengers long ago."],
  outdoor: true,
  tags: [],
  spawns: [],
  scenery: [{ name: "the ruins", keywords: ["ruins", "walls", "glass", "rubble"], desc: "Collapsed walls and broken glass. Picked over, but rubble hides things." }],
};

function pick<T>(arr: T[], seed: string): T {
  return arr[hashString(seed) % arr.length]!;
}

function fill(pattern: string, name: string): string {
  const bare = name.replace(/^the\s+/i, "");
  return pattern.replace("{name}", name).replace("{bare}", bare);
}

/** Lower-case URL-safe slug. */
export function slugify(s: string): string {
  return (
    s
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40)
      .replace(/-+$/g, "") || "place"
  );
}

/** Coarse weather region key (~10 km cells). */
export function regionKey(c: Coordinates): string {
  return `r:${c.lat.toFixed(1)},${c.lon.toFixed(1)}`;
}

/** Turn a real place into a post-apocalyptic area with no exits yet. */
export function placeToArea(place: Place): AreaDef {
  const profile = PROFILES[place.category] ?? FALLBACK;
  const name = fill(pick(profile.names, `${place.osmId}:name`), place.name);
  const desc = pick(profile.descs, `${place.osmId}:desc`);
  const coords = { lat: place.lat, lon: place.lon };
  const area: AreaDef = {
    id: `${slugify(place.name)}-${hashString(place.osmId).toString(36).slice(0, 5)}`,
    name,
    desc,
    outdoor: profile.outdoor,
    region: regionKey(coords),
    coords,
    source: `osm:${place.osmId}`,
    exits: [],
    tags: [...profile.tags, `category:${place.category}`],
  };
  if (profile.spawns.length) area.spawns = profile.spawns.map((s) => ({ ...s }));
  if (profile.scenery?.length) area.scenery = structuredClone(profile.scenery);
  if (profile.views) area.views = { ...profile.views };
  if (profile.finds) area.finds = structuredClone(profile.finds);
  if (profile.safe) area.safe = true;
  return area;
}

// ---------- linking ----------

const COMPASS: Direction[] = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
const OPPOSITE: Record<Direction, Direction> = {
  north: "south", south: "north", east: "west", west: "east",
  northeast: "southwest", southwest: "northeast", northwest: "southeast", southeast: "northwest",
  up: "down", down: "up", in: "out", out: "in",
};

export function opposite(d: Direction): Direction {
  return OPPOSITE[d];
}

/** Bearing in degrees (0 = north, clockwise) from a to b. */
export function bearing(a: Coordinates, b: Coordinates): number {
  const { dx, dy } = offsetM(a, b);
  const deg = (Math.atan2(dx, dy) * 180) / Math.PI;
  return (deg + 360) % 360;
}

/** Compass directions ordered by how well they match a bearing (best first). */
function directionsByFit(deg: number, spread: number): Direction[] {
  const exact = deg / 45;
  const best = Math.round(exact) % 8;
  const order = [best];
  // Prefer the side the bearing leans toward.
  const leanUp = exact - Math.round(exact) >= 0;
  for (let k = 1; k <= spread; k++) {
    const a = (best + (leanUp ? k : -k) + 8) % 8;
    const b = (best + (leanUp ? -k : k) + 8) % 8;
    order.push(a);
    if (b !== a) order.push(b);
  }
  return [...new Set(order)].map((i) => COMPASS[i]!);
}

export interface BuildWorldOptions {
  /** How many nearest neighbours each place tries to link to. Default 3. */
  maxNeighbors?: number;
}

/**
 * Build linked areas from places. Each area links to its nearest neighbours with
 * compass exits matching the real bearing; exits are always two-way with opposite
 * directions, at most one exit per direction per area, and extra shortest links are
 * added until the whole world is connected. Pure and deterministic.
 */
export function buildWorld(places: Place[], opts: BuildWorldOptions = {}): AreaDef[] {
  const k = Math.max(1, opts.maxNeighbors ?? 3);
  const sorted = [...places].sort((a, b) => (a.osmId < b.osmId ? -1 : a.osmId > b.osmId ? 1 : 0));
  const areas = sorted.map(placeToArea);
  // Guarantee unique ids even on a hash collision.
  const seen = new Map<string, number>();
  for (const a of areas) {
    const n = seen.get(a.id) ?? 0;
    seen.set(a.id, n + 1);
    if (n > 0) a.id = `${a.id}-${n + 1}`;
  }
  const n = areas.length;
  if (n <= 1) return areas;

  const pos = sorted.map((p) => ({ lat: p.lat, lon: p.lon }));
  const dist = (i: number, j: number) => distanceM(pos[i]!, pos[j]!);
  const used = areas.map(() => new Set<Direction>());
  const linked = new Set<string>();
  const pairKey = (i: number, j: number) => (i < j ? `${i}:${j}` : `${j}:${i}`);

  // Union-find for connectivity.
  const parent = areas.map((_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]!]!;
      i = parent[i]!;
    }
    return i;
  };

  const tryLink = (i: number, j: number, spread: number, allowVertical: boolean): boolean => {
    if (i === j || linked.has(pairKey(i, j))) return false;
    const candidates = directionsByFit(bearing(pos[i]!, pos[j]!), spread);
    if (allowVertical) candidates.push("in", "out", "up", "down");
    for (const d of candidates) {
      const o = OPPOSITE[d];
      if (used[i]!.has(d) || used[j]!.has(o)) continue;
      used[i]!.add(d);
      used[j]!.add(o);
      areas[i]!.exits.push({ dir: d, to: areas[j]!.id } satisfies Exit);
      areas[j]!.exits.push({ dir: o, to: areas[i]!.id } satisfies Exit);
      linked.add(pairKey(i, j));
      parent[find(i)] = find(j);
      return true;
    }
    return false;
  };

  // All pairs sorted by distance, ties broken by index (deterministic).
  const pairs: [number, number, number][] = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) pairs.push([dist(i, j), i, j]);
  pairs.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);

  // 1. Nearest-neighbour links.
  const nearest: Set<number>[] = areas.map(() => new Set());
  for (let i = 0; i < n; i++) {
    const order = [...Array(n).keys()]
      .filter((j) => j !== i)
      .sort((a, b) => dist(i, a) - dist(i, b) || a - b)
      .slice(0, k);
    for (const j of order) nearest[i]!.add(j);
  }
  for (const [, i, j] of pairs) {
    if (nearest[i]!.has(j) || nearest[j]!.has(i)) tryLink(i, j, 1, false);
  }

  // 2. Connect components with the shortest available links (Kruskal-style).
  for (const spread of [2, 4]) {
    for (const [, i, j] of pairs) if (find(i) !== find(j)) tryLink(i, j, spread, false);
  }
  // 3. Last resort when compass directions are exhausted: in/out, up/down.
  for (const [, i, j] of pairs) if (find(i) !== find(j)) tryLink(i, j, 4, true);

  return areas;
}
