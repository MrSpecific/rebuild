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
      "parked by the old fountain. A chapel steeple rises to the west.",
    exits: [
      { dir: "north", to: "pump_yard" },
      { dir: "west", to: "church" },
      { dir: "east", to: "main_street", desc: "the camp gate" },
      { dir: "down", to: "camp_bunker", desc: "a hatch into the bunker" },
    ],
    spawns: [
      { template: "scavenger", max: 1, respawnMinutes: 60 },
      { template: "old_tom", max: 1, respawnMinutes: 30 },
      { template: "survivor", max: 1, respawnMinutes: 60 },
    ],
    tags: ["shelter", "hub", "fire"],
    scenery: [
      { name: "the cookfires", keywords: ["cookfires", "cookfire", "fires", "tarps"], desc: "Pots of something brown bubble over low fires. Anyone can cook here." },
      { name: "the sign", keywords: ["sign", "rebuild"], desc: "REBUILD TOGETHER, in red house paint, with a dozen handprints around it." },
      { name: "the old fountain", keywords: ["fountain", "cart"], desc: "Dry for years. The trader's cart is parked against it." },
    ],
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
      "A steel door in the pump house floor leads down. North, past the fence, an old school stands empty.",
    exits: [
      { dir: "south", to: "camp_square" },
      { dir: "north", to: "school_yard" },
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
      "Hunt here too often and the animals will move on. A rusty water tower stands at the north edge.",
    exits: [
      { dir: "west", to: "feed_store" },
      { dir: "north", to: "water_tower" },
    ],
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
      "east behind a jammed roller shutter, and a ramp climbs north onto the interstate.",
    exits: [
      { dir: "west", to: "main_street" },
      { dir: "north", to: "i_onramp", kind: "road" },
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
    // The shutter lifts easily from inside, so nobody gets shut in.
    exits: [{ dir: "west", to: "overpass", desc: "the roller shutter (it lifts easily from inside)" }],
    fixtures: ["generator", "pistol", "ammo_9mm"],
    tags: ["loot:weapons", "loot:tools"],
  },
];

const RIVERSIDE: AreaDef[] = [
  {
    id: "river_landing", zone: "riverside", region: "riverside", outdoor: true, safe: true,
    name: "River Landing",
    desc: "A floating village of lashed-together barges moored under a dead bridge. Fishing nets dry on the rails, " +
      "and a ferryman calls out the day's catch. His ferry runs south to the marshes; the fish market is east along the moorings.",
    exits: [
      { dir: "north", to: "old_bridge" },
      { dir: "in", to: "barge_hall" },
      { dir: "east", to: "fish_market" },
      { dir: "south", to: "marsh_jetty", kind: "boat", desc: "the ferry to the marshes", fare: { template: "scrap", qty: 2, waivedBy: "ferry_pass" } },
    ],
    spawns: [
      { template: "scavenger", max: 1, respawnMinutes: 60 },
      { template: "survivor", max: 2, respawnMinutes: 60 },
    ],
    tags: ["water", "hub"],
    scenery: [
      {
        name: "the ferryman", keywords: ["ferryman", "boatman", "fisherman", "ferry", "man", "boat"],
        desc: "A broad, sun-cured man in a rubber apron, standing on the deck of a flat ferry barge. He takes 2 scrap a head for the run south to the marshes ('south').",
        talk: [
          "\"Pike, carp, and something with too many fins. Day's catch is at the market, east.\"",
          "\"Ferry runs south to the marsh villages. Two scrap a head, and you bail if it leaks.\"",
          "\"Dogs on the bridge again. If you cross, cross in a group.\"",
          "\"Under the bridge there's a ladder down to the levee path. Long walk to the marsh, but it's free.\"",
        ],
      },
      { name: "the fishing nets", keywords: ["nets", "net", "rails", "rail"], desc: "Patched nylon nets, stiff with river mud, hung over the barge rails to dry." },
      { name: "the dead bridge", keywords: ["bridge"], desc: "The Old Bridge arcs overhead to the north. You can reach it from here." },
    ],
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
      "cross at dawn. A maintenance ladder leads down under the deck.",
    exits: [
      { dir: "south", to: "river_landing" },
      { dir: "north", to: "rail_yard" },
      { dir: "down", to: "under_bridge", kind: "climb", desc: "the maintenance ladder" },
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
    desc: "Rows of rusted boxcars, some pried open, some still sealed. Raider sign is chalked on the nearest one. " +
      "A signal box perches above the tracks, and the access road runs west toward the interstate.",
    exits: [
      { dir: "south", to: "old_bridge" },
      { dir: "up", to: "signal_box", kind: "climb", desc: "the signal box ladder" },
      { dir: "in", to: "boxcar", kind: "door", desc: "a sealed boxcar", requires: "pry" },
      { dir: "west", to: "i_offramp", kind: "road" },
    ],
    spawns: [{ template: "raider", max: 1, respawnMinutes: 60 }],
    tags: ["loot:tools", "loot:supplies"],
  },
];


// ---------- More of Old Town ----------
const OLD_TOWN_MORE: AreaDef[] = [
  {
    id: "church", zone: "oldtown", region: "oldtown", outdoor: false, safe: true,
    name: "St. Brigid's Chapel",
    desc: "Pews pushed into a barricade, candles in jars, and a hand-lettered list of the missing pinned by the door. " +
      "A narrow stair climbs to the bell tower.",
    exits: [
      { dir: "east", to: "camp_square" },
      { dir: "up", to: "bell_tower", kind: "climb", desc: "the bell tower stair" },
      { dir: "down", to: "crypt", hidden: { dc: 11 }, desc: "a flagstone that lifts" },
    ],
    tags: ["shelter"],
    scenery: [
      { name: "the list of the missing", keywords: ["list", "missing", "names", "door"], desc: "Hundreds of names. Some crossed out with FOUND beside them. Most not." },
      { name: "the candles", keywords: ["candles", "candle", "jars"], desc: "Stubs of wax in jam jars. Someone keeps them lit." },
    ],
  },
  {
    id: "bell_tower", zone: "oldtown", region: "oldtown", outdoor: true,
    name: "Bell Tower",
    desc: "Wind whistles through the louvres. From up here you can see the whole of Old Town, the river to the north-east and the interstate's grey ribbon.",
    exits: [{ dir: "down", to: "church", kind: "climb" }],
    tags: ["loot:general"],
    scenery: [{ name: "the bell", keywords: ["bell"], desc: "Cracked, and missing its clapper. Someone took it for scrap." }],
  },
  {
    id: "crypt", zone: "oldtown", region: "oldtown", outdoor: false,
    name: "Chapel Crypt",
    desc: "Cold stone and old bones. Someone has been storing supplies down here, behind the coffins.",
    exits: [{ dir: "up", to: "church" }],
    fixtures: ["canned_food", "bandage"],
    tags: ["loot:supplies", "loot:medical"],
  },
  {
    id: "school_yard", zone: "oldtown", region: "oldtown", outdoor: true,
    name: "School Yard",
    desc: "A playground gone to rust and nettles. The school's front doors hang open into the gym.",
    exits: [
      { dir: "south", to: "pump_yard" },
      { dir: "in", to: "school_gym", kind: "door" },
    ],
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 90 }],
    tags: ["loot:general"],
  },
  {
    id: "school_gym", zone: "oldtown", region: "oldtown", outdoor: false,
    name: "School Gym",
    desc: "Bleachers, a collapsed basketball hoop and a sea of old camp beds. A fire ladder runs up to the roof hatch.",
    exits: [
      { dir: "out", to: "school_yard" },
      { dir: "up", to: "school_roof", kind: "climb", desc: "the fire ladder" },
    ],
    spawns: [{ template: "rat_swarm", max: 1, respawnMinutes: 60 }],
    tags: ["loot:supplies", "shelter"],
  },
  {
    id: "school_roof", zone: "oldtown", region: "oldtown", outdoor: true,
    name: "School Roof",
    desc: "Tar paper and rain puddles. Someone has set out buckets and a solar still.",
    exits: [{ dir: "down", to: "school_gym", kind: "climb" }],
    tags: ["water", "loot:electronics"],
  },
  {
    id: "water_tower", zone: "oldtown", region: "oldtown", outdoor: true,
    name: "Foot of the Water Tower",
    desc: "Four rusted legs stand in the long grass, and a ladder goes all the way up.",
    exits: [
      { dir: "south", to: "fields" },
      { dir: "up", to: "tower_top", kind: "climb", desc: "the long ladder" },
    ],
    spawns: [{ template: "rabbit", max: 2, respawnMinutes: 40, wildlife: { capacity: 4 } }],
    tags: ["wild"],
  },
  {
    id: "tower_top", zone: "oldtown", region: "oldtown", outdoor: true,
    name: "Top of the Water Tower",
    desc: "The catwalk sways. A raider's old lookout nest: a tarp, a chair, a pile of bottle caps.",
    exits: [{ dir: "down", to: "water_tower", kind: "climb" }],
    tags: ["loot:weapons"],
  },
];

// ---------- More of Riverside ----------
const RIVERSIDE_MORE: AreaDef[] = [
  {
    id: "fish_market", zone: "riverside", region: "riverside", outdoor: true, safe: true,
    name: "Fish Market",
    desc: "Planks laid across three barges, slick with scales. Ice is a memory; fish are smoked over drums instead.",
    exits: [{ dir: "west", to: "river_landing" }],
    spawns: [{ template: "scavenger", max: 1, respawnMinutes: 90 }],
    tags: ["water", "fire", "jobs"],
    scenery: [{ name: "the smoking drums", keywords: ["drums", "drum", "smoke", "fish"], desc: "Oil drums with racks of fish over smouldering wood. You could cook here." }],
  },
  {
    id: "signal_box", zone: "riverside", region: "riverside", outdoor: false,
    name: "Signal Box",
    desc: "Levers frozen in rust, a desk of yellowed logbooks, and a view down the whole rail yard.",
    exits: [{ dir: "down", to: "rail_yard", kind: "climb" }],
    tags: ["loot:electronics", "shelter"],
  },
  {
    id: "boxcar", zone: "riverside", region: "riverside", outdoor: false,
    name: "Sealed Boxcar",
    desc: "Crates stencilled RELIEF SUPPLIES, most of them still nailed shut.",
    exits: [{ dir: "out", to: "rail_yard", kind: "door" }],
    fixtures: ["canned_food", "water_bottle", "backpack"],
    tags: ["loot:supplies", "loot:food"],
  },
  {
    id: "under_bridge", zone: "riverside", region: "riverside", outdoor: true,
    name: "Under the Bridge",
    desc: "Pigeons and shadows under the deck. A levee path runs off south through the reeds, a long walk toward the marshes.",
    exits: [
      { dir: "up", to: "old_bridge", kind: "climb", desc: "the maintenance ladder" },
      { dir: "south", to: "reeds", kind: "overland", overland: { hours: 2 }, desc: "the levee path" },
    ],
    tags: ["water", "loot:scrap"],
  },
];

// ---------- The Interstate ----------
const INTERSTATE: AreaDef[] = [
  {
    id: "i_onramp", zone: "interstate", region: "oldtown", outdoor: true,
    name: "Interstate On-Ramp",
    desc: "The ramp climbs out of Old Town onto six lanes of dead traffic. North, the highway runs on for hours toward a rest stop.",
    exits: [
      { dir: "south", to: "overpass", kind: "road" },
      { dir: "north", to: "i_rest_stop", kind: "overland", overland: { hours: 2 }, desc: "the highway" },
    ],
    spawns: [{ template: "feral_dog", max: 1, respawnMinutes: 60 }],
    tags: ["loot:scrap"],
  },
  {
    id: "i_rest_stop", zone: "interstate", region: "oldtown", outdoor: true, safe: true,
    name: "Mile 40 Rest Stop",
    desc: "A truck stop turned trading post: a ring of semis, a diesel generator, and a cook who never stops talking. " +
      "A motel is west, a jack-knifed truck east, and the highway runs on north and south.",
    exits: [
      { dir: "south", to: "i_onramp", kind: "overland", overland: { hours: 2 }, desc: "the highway back toward Old Town" },
      { dir: "north", to: "i_offramp", kind: "overland", overland: { hours: 2 }, desc: "the highway toward Riverside" },
      { dir: "west", to: "i_motel" },
      { dir: "east", to: "i_truck_wreck" },
    ],
    spawns: [
      { template: "scavenger", max: 1, respawnMinutes: 60 },
      { template: "survivor", max: 1, respawnMinutes: 60 },
    ],
    tags: ["hub", "fire", "shelter"],
    scenery: [
      {
        name: "the cook", keywords: ["cook", "chef", "woman", "man", "talker"],
        desc: "An apron over a flak vest, a spatula in each hand. The grill never goes out.",
        talk: [
          "\"Two hours north and you're at the Riverside off-ramp. Two hours south, Old Town. Eat first.\"",
          "\"Motel's picked over, but nobody checks the ice machine.\"",
          "\"That truck east? Raiders tried to tow it. The trailer's still locked. Bring a crowbar.\"",
        ],
      },
      { name: "the semis", keywords: ["semis", "trucks", "ring"], desc: "Eight trailers parked nose to tail, a wall against the road." },
    ],
  },
  {
    id: "i_motel", zone: "interstate", region: "oldtown", outdoor: false,
    name: "Starlite Motel",
    desc: "Two floors of open doors and stripped beds. The ice machine hums, impossibly. An outside stair climbs to the roof.",
    exits: [
      { dir: "east", to: "i_rest_stop" },
      { dir: "up", to: "i_motel_roof", kind: "climb", desc: "the outside stair" },
    ],
    tags: ["loot:supplies", "shelter"],
  },
  {
    id: "i_motel_roof", zone: "interstate", region: "oldtown", outdoor: true,
    name: "Motel Roof",
    desc: "A sign with half its letters (S AR I E) and a clear view down the highway both ways.",
    exits: [{ dir: "down", to: "i_motel", kind: "climb" }],
    tags: ["loot:electronics"],
  },
  {
    id: "i_truck_wreck", zone: "interstate", region: "oldtown", outdoor: true,
    name: "Jack-knifed Truck",
    desc: "A tanker cab on its side and a box trailer still padlocked shut. Someone has tried, and failed, to pry it.",
    exits: [
      { dir: "west", to: "i_rest_stop" },
      { dir: "in", to: "i_trailer", kind: "door", desc: "the padlocked trailer", requires: "pry" },
    ],
    spawns: [{ template: "raider", max: 1, respawnMinutes: 60 }],
    tags: ["loot:scrap"],
  },
  {
    id: "i_trailer", zone: "interstate", region: "oldtown", outdoor: false,
    name: "Inside the Trailer",
    desc: "Pallets of bottled water and tinned food, untouched since the Collapse.",
    exits: [{ dir: "out", to: "i_truck_wreck", kind: "door" }],
    fixtures: ["water_bottle", "water_bottle", "canned_food", "canned_food"],
    tags: ["loot:food"],
  },
  {
    id: "i_offramp", zone: "interstate", region: "riverside", outdoor: true,
    name: "Riverside Off-Ramp",
    desc: "The highway sweeps down toward the river. An access road runs east into the rail yard.",
    exits: [
      { dir: "south", to: "i_rest_stop", kind: "overland", overland: { hours: 2 }, desc: "the highway" },
      { dir: "east", to: "rail_yard", kind: "road" },
    ],
    tags: ["loot:scrap"],
  },
];

// ---------- The Marshes ----------
const MARSH: AreaDef[] = [
  {
    id: "marsh_jetty", zone: "marsh", region: "riverside", outdoor: true,
    name: "Marsh Jetty",
    desc: "A rickety jetty where the ferry ties up. Stilt houses stand east over the water; the reeds roll away south; " +
      "to the west a drowned shopping mall rises out of the swamp.",
    exits: [
      { dir: "north", to: "river_landing", kind: "boat", desc: "the ferry back upriver", fare: { template: "scrap", qty: 2, waivedBy: "ferry_pass" } },
      { dir: "east", to: "stilt_village" },
      { dir: "south", to: "reeds", kind: "trail" },
      { dir: "west", to: "drowned_mall", kind: "trail" },
    ],
    tags: ["water"],
  },
  {
    id: "stilt_village", zone: "marsh", region: "riverside", outdoor: true, safe: true,
    name: "Stilt Village",
    desc: "Houses on stilts joined by rope bridges, gardens in floating tyres, and smoke from a dozen stovepipes.",
    exits: [{ dir: "west", to: "marsh_jetty" }],
    spawns: [
      { template: "survivor", max: 2, respawnMinutes: 60 },
      { template: "scavenger", max: 1, respawnMinutes: 90 },
    ],
    tags: ["hub", "fire", "shelter", "water"],
    scenery: [{ name: "the floating gardens", keywords: ["gardens", "garden", "tyres", "tires"], desc: "Beans and squash in old tyres, roped together and bobbing on the water." }],
  },
  {
    id: "reeds", zone: "marsh", region: "riverside", outdoor: true,
    name: "The Reeds",
    desc: "Reeds taller than you, and channels of black water. Ducks and rabbits everywhere, if you're quiet. " +
      "The levee path runs north, a long walk back to the bridge.",
    exits: [
      { dir: "north", to: "under_bridge", kind: "overland", overland: { hours: 2 }, desc: "the levee path" },
      { dir: "northeast", to: "marsh_jetty", kind: "trail" },
    ],
    spawns: [
      { template: "rabbit", max: 3, respawnMinutes: 30, wildlife: { capacity: 8 } },
      { template: "deer", max: 1, respawnMinutes: 90, wildlife: { capacity: 2 } },
    ],
    tags: ["wild", "water"],
  },
  {
    id: "drowned_mall", zone: "marsh", region: "riverside", outdoor: true,
    name: "Drowned Mall",
    desc: "Half a parking lot, half a lake. The mall's glass doors stand open, water lapping at the escalators inside.",
    exits: [
      { dir: "east", to: "marsh_jetty", kind: "trail" },
      { dir: "in", to: "mall_atrium", kind: "door" },
    ],
    spawns: [{ template: "feral_dog", max: 1, respawnMinutes: 60 }],
    tags: ["loot:scrap", "water"],
  },
  {
    id: "mall_atrium", zone: "marsh", region: "riverside", outdoor: false,
    name: "Mall Atrium",
    desc: "Shop signs above knee-deep water. A dead escalator climbs to the upper level and a skylight.",
    exits: [
      { dir: "out", to: "drowned_mall", kind: "door" },
      { dir: "up", to: "mall_roof", kind: "climb", desc: "the dead escalator" },
    ],
    spawns: [{ template: "raider", max: 1, respawnMinutes: 90 }],
    tags: ["loot:supplies", "loot:general"],
  },
  {
    id: "mall_roof", zone: "marsh", region: "riverside", outdoor: true,
    name: "Mall Roof",
    desc: "Gravel, air vents and a raider's signal fire, cold for now. The marsh spreads out silver to every horizon.",
    exits: [{ dir: "down", to: "mall_atrium", kind: "climb" }],
    tags: ["loot:weapons"],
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
  {
    id: "interstate", name: "The Interstate", hub: "i_rest_stop",
    desc: "A truck-stop trading post halfway between Old Town and Riverside. Long walks, locked trailers, good trade.",
  },
  {
    id: "marsh", name: "The Marshes", hub: "stilt_village",
    desc: "Stilt houses, reeds full of game and a drowned mall. Reach it by ferry from Riverside, or the long levee path.",
  },
];

const AREAS = new Map<string, AreaDef>();
for (const a of [...OLD_TOWN, ...OLD_TOWN_MORE, ...RIVERSIDE, ...RIVERSIDE_MORE, ...INTERSTATE, ...MARSH]) AREAS.set(a.id, a);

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
