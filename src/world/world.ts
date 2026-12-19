// The world: regions (zones) and their areas. Two hand-built starter regions
// live here. Regions generated from real map data (npm run world:import) can be
// added with addGeneratedZone() — see docs/DESIGN.md "Real-world data".

import type { AreaDef, Zone } from "../engine/types";

const OLD_TOWN: AreaDef[] = [
  {
    id: "camp_square", zone: "oldtown", region: "oldtown", outdoor: true, safe: true,
    name: "Camp Square",
    desc: "A ring of shipping containers and burnt-out buses walls off what used to be a town square. " +
      "Cookfires smoke under tarps, and a hand-painted sign reads REBUILD TOGETHER. A trader's cart is " +
      "parked by the old fountain.",
    exits: [
      { dir: "north", to: "pump_yard" },
      { dir: "east", to: "main_street", desc: "the camp gate" },
      { dir: "down", to: "camp_bunker", desc: "a hatch into the bunker" },
    ],
    spawns: [
      { template: "scavenger", max: 1, respawnMinutes: 60 },
      { template: "old_tom", max: 1, respawnMinutes: 30 },
      { template: "survivor", max: 1, respawnMinutes: 60 },
    ],
    tags: ["shelter", "hub", "fire"],
  },
  {
    id: "camp_bunker", zone: "oldtown", region: "oldtown", outdoor: false, safe: true,
    name: "The Bunker",
    desc: "A concrete civil-defence shelter, cool and dry. Cots line the walls under flickering battery lamps. " +
      "A good place to sleep. Steel lockers stand by the ladder.",
    exits: [{ dir: "up", to: "camp_square" }],
    fixtures: ["locker", "locker", "locker"],
    tags: ["shelter"],
  },
  {
    id: "pump_yard", zone: "oldtown", region: "oldtown", outdoor: true,
    name: "Pump House Yard",
    desc: "Hoses snake across cracked concrete toward a squat brick pump house. Rain barrels line the fence. " +
      "A steel door in the pump house floor leads down.",
    exits: [
      { dir: "south", to: "camp_square" },
      { dir: "down", to: "pump_house", desc: "the pump house cellar" },
    ],
    spawns: [{ template: "mara", max: 1, respawnMinutes: 30 }],
    tags: ["water"],
  },
  {
    id: "pump_house", zone: "oldtown", region: "oldtown", outdoor: false,
    name: "Pump House Cellar",
    desc: "Dripping pipes and the hum of an old pump. Something squeaks and scurries in the dark corners.",
    exits: [{ dir: "up", to: "pump_yard" }],
    spawns: [{ template: "rat_swarm", max: 2, respawnMinutes: 20 }],
    tags: ["loot:scrap", "water"],
  },
  {
    id: "main_street", zone: "oldtown", region: "oldtown", outdoor: true,
    name: "Main Street",
    desc: "Rusted cars sit nose-to-tail where they ran out of fuel years ago. Weeds split the asphalt. " +
      "Shopfronts gape on both sides.",
    exits: [
      { dir: "west", to: "camp_square" },
      { dir: "north", to: "pharmacy" },
      { dir: "south", to: "feed_store" },
      { dir: "east", to: "overpass" },
    ],
    tags: ["loot:scrap"],
  },
  {
    id: "pharmacy", zone: "oldtown", region: "oldtown", outdoor: false,
    name: "Looted Pharmacy",
    desc: "Shelves tipped over, a drift of empty pill bottles on the floor. Something has been sleeping behind the counter.",
    exits: [{ dir: "south", to: "main_street" }],
    spawns: [{ template: "feral_dog", max: 1, respawnMinutes: 45 }],
    tags: ["loot:medical", "shelter"],
  },
  {
    id: "feed_store", zone: "oldtown", region: "oldtown", outdoor: false,
    name: "Farm & Feed Store",
    desc: "Torn sacks of feed spill across the floor, and half-wild chickens have moved in. Through the loading " +
      "dock to the east, overgrown fields stretch away.",
    exits: [
      { dir: "north", to: "main_street" },
      { dir: "east", to: "fields" },
    ],
    spawns: [{ template: "feral_chicken", max: 2, respawnMinutes: 60, wildlife: { capacity: 4 } }],
    fixtures: ["rope", "grain", "grain"],
    tags: ["loot:food", "loot:supplies"],
  },
  {
    id: "fields", zone: "oldtown", region: "oldtown", outdoor: true,
    name: "Overgrown Fields",
    desc: "What was a park and a ball field is now waist-high grass and young trees. Deer trails wind through it. " +
      "Hunt here too often and the animals will move on.",
    exits: [{ dir: "west", to: "feed_store" }],
    spawns: [
      { template: "rabbit", max: 3, respawnMinutes: 30, wildlife: { capacity: 8 } },
      { template: "deer", max: 1, respawnMinutes: 90, wildlife: { capacity: 3 } },
    ],
    tags: ["wild"],
  },
  {
    id: "overpass", zone: "oldtown", region: "oldtown", outdoor: true,
    name: "The Overpass",
    desc: "A highway overpass, half collapsed. Rust Gang graffiti covers every pillar. A warehouse squats to the " +
      "east behind a jammed roller shutter.",
    exits: [
      { dir: "west", to: "main_street" },
      { dir: "east", to: "warehouse", desc: "a jammed roller shutter", needsPeople: 2 },
    ],
    spawns: [{ template: "raider", max: 2, respawnMinutes: 45 }],
    tags: ["loot:scrap"],
  },
  {
    id: "warehouse", zone: "oldtown", region: "oldtown", outdoor: false,
    name: "Sealed Warehouse",
    desc: "Nobody has been in here since the Collapse. Pallets of supplies under dust sheets, and in the corner " +
      "a red generator on wheels.",
    exits: [{ dir: "west", to: "overpass", needsPeople: 2 }],
    fixtures: ["generator", "pistol", "ammo_9mm"],
    tags: ["loot:weapons", "loot:tools"],
  },
];

const RIVERSIDE: AreaDef[] = [
  {
    id: "river_landing", zone: "riverside", region: "riverside", outdoor: true, safe: true,
    name: "River Landing",
    desc: "A floating village of lashed-together barges moored under a dead bridge. Fishing nets dry on the rails, " +
      "and a ferryman calls out the day's catch.",
    exits: [
      { dir: "north", to: "old_bridge" },
      { dir: "in", to: "barge_hall" },
    ],
    spawns: [
      { template: "scavenger", max: 1, respawnMinutes: 60 },
      { template: "survivor", max: 2, respawnMinutes: 60 },
    ],
    tags: ["water", "hub"],
  },
  {
    id: "barge_hall", zone: "riverside", region: "riverside", outdoor: false, safe: true,
    name: "Barge Hall",
    desc: "The biggest barge, roofed over and strung with lanterns. Hammocks sway with the river. Lockers line the hull.",
    exits: [{ dir: "out", to: "river_landing" }],
    fixtures: ["locker", "locker"],
    tags: ["shelter", "fire"],
  },
  {
    id: "old_bridge", zone: "riverside", region: "riverside", outdoor: true,
    name: "The Old Bridge",
    desc: "Four lanes of cracked concrete arc over brown water. Packs of dogs den in the abandoned cars, and deer " +
      "cross at dawn.",
    exits: [
      { dir: "south", to: "river_landing" },
      { dir: "north", to: "rail_yard" },
    ],
    spawns: [
      { template: "feral_dog", max: 2, respawnMinutes: 40 },
      { template: "deer", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } },
    ],
    tags: ["loot:scrap", "water"],
  },
  {
    id: "rail_yard", zone: "riverside", region: "riverside", outdoor: true,
    name: "Rail Yard",
    desc: "Rows of rusted boxcars, some pried open, some still sealed. Raider sign is chalked on the nearest one.",
    exits: [{ dir: "south", to: "old_bridge" }],
    spawns: [{ template: "raider", max: 1, respawnMinutes: 60 }],
    tags: ["loot:tools", "loot:supplies"],
  },
];

export const ZONES: Zone[] = [
  {
    id: "oldtown", name: "Old Town", hub: "camp_square",
    desc: "A walled survivor camp in the ruins of a small town. Good for new arrivals: work, trade and friends.",
  },
  {
    id: "riverside", name: "Riverside", hub: "river_landing",
    desc: "A floating barge village by a dead bridge. Fishing, dogs and boxcars full of secrets.",
  },
];

const AREAS = new Map<string, AreaDef>();
for (const a of [...OLD_TOWN, ...RIVERSIDE]) AREAS.set(a.id, a);

export function getArea(id: string): AreaDef | undefined {
  return AREAS.get(id);
}

export function allAreas(): AreaDef[] {
  return [...AREAS.values()];
}

/**
 * Register a region generated from OpenStreetMap (see scripts/import-osm.ts).
 * The first area becomes the hub unless one is given.
 */
export function addGeneratedZone(zone: Omit<Zone, "hub"> & { hub?: string }, areas: AreaDef[]): void {
  if (!areas.length) return;
  for (const a of areas) AREAS.set(a.id, { ...a, zone: zone.id });
  const hub = zone.hub ?? areas[0]!.id;
  const hubArea = AREAS.get(hub)!;
  AREAS.set(hub, { ...hubArea, safe: true });
  ZONES.push({ ...zone, hub, coords: zone.coords ?? hubArea.coords });
}

/** Apply real-world coordinates to a hand-built zone so it gets real weather. */
export function setZoneCoords(zoneId: string, lat: number, lon: number): void {
  for (const [id, a] of AREAS) {
    if (a.zone === zoneId) AREAS.set(id, { ...a, coords: { lat, lon } });
  }
  const z = ZONES.find((x) => x.id === zoneId);
  if (z) z.coords = { lat, lon };
}

export function neighbourNames(a: AreaDef): Record<string, string> {
  const out: Record<string, string> = {};
  for (const x of a.exits) {
    const n = AREAS.get(x.to);
    if (n) out[x.to] = n.name;
  }
  return out;
}
