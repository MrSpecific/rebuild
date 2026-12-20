// Round three: places built for the new tactical combat (range and cover), and the city's edges.
//   Providence Park and its pitch (downtown), the Peculiarium (northwest), the raceway and its pits and
//   Smith and Bybee Wetlands (the Columbia), and Linnton with the fuel tank farm under the hills.
// Areas with Rust Gang shooters always offer something solid to get behind (see tactics.ts COVER_WORDS).
// Real places, years after the Collapse. See util.ts for how this data was made.

import type { AreaDef } from "../../engine/types";
import { pdx } from "./util";

export const LINNTON = "pdx_linnton";

export const FRONTIER: AreaDef[] = [
  // ---------- Downtown: Providence Park ----------
  pdx("pdx_downtown", 45.5215, -122.6917, {
    id: "pdx_providence_park", name: "Providence Park", outdoor: true, safe: true,
    desc: "The old soccer stadium, its stands draped in green and gold scarves gone grey. The concourse is a market and " +
      "the stands a dormitory, and on fight nights the whole city comes to watch bouts on the pitch below. The arena " +
      "master keeps order from a seat made of a log slab.",
    exits: [
      { dir: "northwest", to: "pdx_nw_23rd", desc: "up 18th and into NW 23rd" },
      { dir: "down", to: "pdx_the_pitch", desc: "down the steps onto the pitch" },
    ],
    spawns: [
      { template: "pdx_arena_master", max: 1, respawnMinutes: 30 },
      { template: "survivor", max: 2, respawnMinutes: 60 },
    ],
    tags: ["fire", "shelter", "jobs", "loot:general"],
    scenery: [
      { name: "the stands", keywords: ["stands", "seats", "scarves", "north end"], desc: "Steep stands hung with scarves, banners and laundry. The north end still sings on fight nights, the old chants with new words." },
      { name: "the log", keywords: ["log", "logs", "slabs", "saw"], desc: "A great Douglas fir log on trestles behind the goal, with a hand saw. A slab is cut from it for every champion.",
        read: "Branded slabs hang along the wall behind it, each with a name and a date." },
    ],
    views: { down: "The pitch: patchy grass, chalk lines, and a ring of torches for fight nights." },
    finds: { easy: ["rag", "paper", "scrap"], medium: ["pdx_hard_cider", "bandage", "pdx_hockey_stick"], hard: ["pdx_throwing_knife"] },
    environment: { building: { kind: "public", material: "concrete", condition: "damaged", floors: 3 } },
  }),
  pdx("pdx_downtown", 45.5213, -122.6919, {
    id: "pdx_the_pitch", name: "The Pitch at Providence Park", outdoor: true,
    desc: "Grass and chalk under a ring of torches, the stands rising on every side. Fighters wait at the touchline for " +
      "challengers, taped up and grinning. Fair fights only: no blades, no guns, nobody dies.",
    exits: [{ dir: "up", to: "pdx_providence_park", desc: "up the steps into the stands" }],
    spawns: [{ template: "pdx_pit_fighter", max: 2, respawnMinutes: 20 }],
    tags: ["fire"],
    scenery: [
      { name: "the torches", keywords: ["torches", "ring", "fire"], desc: "Torches on poles in a ring around the fighting ground, smoking in the drizzle." },
      { name: "the goalposts", keywords: ["goal", "goalposts", "net", "posts"], desc: "Goalposts with no nets. Fighters lean on them between bouts." },
    ],
    finds: { easy: ["rag"], medium: ["bandage"], hard: ["pdx_log_slab"] },
  }),

  // ---------- Northwest: the Peculiarium ----------
  pdx("pdx_northwest", 45.5352, -122.6997, {
    id: "pdx_peculiarium", name: "The Peculiarium", outdoor: false, safe: true,
    desc: "A tiny museum of oddities in a storefront on Thurman: a looming Bigfoot, an alien on an autopsy table, jars of " +
      "things with too many legs, and walls covered in strange newspaper clippings. The curio keeper buys and sells " +
      "the unusual, and believes in at least half of it.",
    exits: [{ dir: "west", to: "pdx_lower_macleay", desc: "west along Thurman to Lower Macleay Park" }],
    spawns: [{ template: "pdx_curio_keeper", max: 1, respawnMinutes: 30 }],
    tags: ["shelter", "loot:general"],
    scenery: [
      { name: "the Bigfoot", keywords: ["bigfoot", "sasquatch", "statue"], desc: "An eight-foot Bigfoot in matted brown fur, one arm raised in a wave. Somebody has put a scarf on it for winter." },
      { name: "the alien", keywords: ["alien", "autopsy", "table"], desc: "A grey alien on an autopsy table under a sheet, its chest open on a tangle of very convincing organs. A sign says DO NOT TOUCH (IT'S STILL ALIVE)." },
      { name: "the clippings", keywords: ["clippings", "newspapers", "walls", "articles"], desc: "Newspaper clippings floor to ceiling: UFOs over the Gorge, a giant octopus in the Willamette, a ghost on the Shanghai tunnels tour.",
        read: "The newest clipping is handwritten: BIGFOOT PRINTS ON THE WILDWOOD TRAIL, BALCH CREEK. EIGHTEEN INCHES. REWARD FOR A CAST." },
    ],
    finds: { easy: ["paper", "rag"], medium: ["pdx_record", "pdx_transit_map"], hard: ["pdx_bigfoot_cast"] },
  }),

  // ---------- The Columbia: the raceway, its pits, and Smith and Bybee ----------
  pdx("pdx_columbia", 45.5960, -122.6930, {
    id: "pdx_raceway", name: "Portland International Raceway", outdoor: true,
    desc: "The old racetrack on the floodplain, a loop of cracked asphalt between concrete barriers and tire walls. The Rust " +
      "Gang races scrap cars here, and wrecks lie where they crashed. Riflemen watch the road from behind the barriers; " +
      "anyone crossing the track is fair game.",
    exits: [
      { dir: "east", to: "pdx_vanport", desc: "east across the floodplain to Vanport" },
      { dir: "in", to: "pdx_pit_garage", kind: "door", desc: "the pit garages, under the grandstand" },
      { dir: "northwest", to: "pdx_smith_bybee", kind: "trail", desc: "the levee trail north-west to Smith and Bybee Wetlands" },
    ],
    spawns: [
      { template: "pdx_rust_gunner", max: 2, respawnMinutes: 90 },
      { template: "raider", max: 1, respawnMinutes: 90 },
    ],
    tags: ["loot:scrap", "loot:fuel"],
    scenery: [
      { name: "the concrete barriers", keywords: ["barriers", "barricade", "wall", "concrete"], desc: "Waist-high concrete barriers lining the track. The only safe place to stand when the shooting starts." },
      { name: "the wrecked cars", keywords: ["cars", "wreck", "wrecks", "car"], desc: "Scrap cars stripped to the frame and welded with spikes, crashed and abandoned where they stopped. Good cover, if you don't mind the rust." },
      { name: "the tire walls", keywords: ["tires", "tire wall", "tyres"], desc: "Stacks of old tires at the corners, some burned black." },
    ],
    views: { view: "The flat track, the grandstand, and the Interstate Bridge's towers rising to the north-east." },
    finds: { easy: ["scrap", "rag", "pdx_bike_tube"], medium: ["pdx_tire_iron", "fuel_can", "ammo_22lr"], hard: ["pdx_spark_plugs", "ruger_1022"] },
    environment: { terrain: "plains", treeCover: 0.05, buildingDensity: 0.1 },
  }),
  pdx("pdx_columbia", 45.5962, -122.6928, {
    id: "pdx_pit_garage", name: "The Raceway Pit Garages", outdoor: false,
    desc: "A row of garages under the grandstand, full of engine blocks on chains, tool chests and half-built racers. Road " +
      "Captain Vee holds court here from the cab of a stripped pickup, shotgun across the knees. Oil drums and stacked " +
      "tires make a maze between the bays.",
    exits: [{ dir: "out", to: "pdx_raceway", kind: "door", desc: "out to the track" }],
    spawns: [
      { template: "pdx_road_captain", max: 1, respawnMinutes: 720 },
      { template: "pdx_rust_gunner", max: 1, respawnMinutes: 120 },
    ],
    tags: ["shelter", "loot:tools", "loot:fuel"],
    scenery: [
      { name: "the oil drums", keywords: ["drums", "barrels", "barrel", "oil"], desc: "Oil drums, some full, stacked two high between the bays. Thick enough to stop a round. Don't light a match." },
      { name: "the engine hoists", keywords: ["hoists", "engines", "engine", "chains", "machinery"], desc: "Engine blocks swinging on chain hoists over half-built racers." },
      { name: "the parts room", keywords: ["parts", "parts room", "shelves", "tool chests", "boxes"], desc: "A caged parts room behind the bays, shelves of filters, belts and plugs.",
        actions: [{ verbs: ["search", "open", "take", "pry"], label: "Search the parts room", text: "Behind the filters and belts, a dusty box of new spark plugs. You take it.", room: "{name} rummages in the raceway's parts room.", give: { template: "pdx_spark_plugs" }, once: "player", every: 72 }] },
    ],
    finds: { easy: ["scrap", "oil_can", "rag"], medium: ["pdx_tire_iron", "duct_tape", "fuel_can"], hard: ["mossberg_500", "generator"] },
    environment: { building: { kind: "industrial", material: "concrete", condition: "damaged", floors: 1 } },
  }),
  pdx("pdx_columbia", 45.6170, -122.7400, {
    id: "pdx_smith_bybee", name: "Smith and Bybee Wetlands", outdoor: true,
    desc: "Two shallow lakes among cottonwoods and willows, between the port and the river: the largest urban wetland in the " +
      "country. Painted turtles bask on logs, otters play in the channels, and a warden's blind stands on stilts over the " +
      "water. Somewhere in the reeds, poachers hunt with crossbows.",
    exits: [{ dir: "southeast", to: "pdx_raceway", kind: "trail", desc: "the levee trail back to the raceway" }],
    spawns: [
      { template: "pdx_warden", max: 1, respawnMinutes: 30 },
      { template: "pdx_otter", max: 2, respawnMinutes: 90, wildlife: { capacity: 4 } },
      { template: "beaver", max: 1, respawnMinutes: 120, wildlife: { capacity: 3 } },
      { template: "heron", max: 1, respawnMinutes: 60, wildlife: { capacity: 3 } },
      { template: "pdx_rust_archer", max: 1, respawnMinutes: 120 },
    ],
    tags: ["wild", "water"],
    scenery: [
      { name: "the warden's blind", keywords: ["blind", "stilts", "hide", "platform"], desc: "A wooden blind on stilts over the water, with a slot to watch through and a ladder you could pull up after you." },
      { name: "the basking logs", keywords: ["logs", "log", "turtles", "turtle"], desc: "Half-sunk logs covered in painted turtles, their red bellies flashing when they slide off. Solid enough to crouch behind, too." },
      { name: "the reeds", keywords: ["reeds", "willows", "cottonwoods", "trees"], desc: "Dense reeds and willows. You can hide in them, and so can anyone else." },
    ],
    views: { view: "Flat water and trees, the port's cranes on one side, and Mount St. Helens floating over the Columbia." },
    finds: { easy: ["murky_water", "feather", "firewood"], medium: ["fish", "medicinal_herbs", "pdx_bolt"], hard: ["pdx_crossbow"] },
    environment: { terrain: "wetlands", biome: "wetland", treeCover: 0.4, buildingDensity: 0, waterCover: 0.6, elevationM: 4 },
  }),

  // ---------- Linnton and the tank farm ----------
  pdx(LINNTON, 45.5960, -122.7830, {
    id: "pdx_linnton", name: "Linnton", outdoor: true, safe: true,
    desc: "An old mill town squeezed between Highway 30, the river and the steep wall of Forest Park. A few dozen people " +
      "live in the houses on the hillside and keep a market in the old feed store. South along the highway, the fuel " +
      "tanks rise above the trees; nobody goes there without a reason.",
    exits: [
      { dir: "southeast", to: "pdx_st_johns_bridge", desc: "Highway 30 south to the St. Johns Bridge" },
      { dir: "northwest", to: "pdx_sauvie_bridge", kind: "overland", overland: { hours: 1 }, desc: "Highway 30 north along the channel to Sauvie Island" },
      { dir: "south", to: "pdx_tank_farm", desc: "south along the highway to the tank farm" },
    ],
    spawns: [
      { template: "survivor", max: 2, respawnMinutes: 60 },
      { template: "scavenger", max: 1, respawnMinutes: 60 },
    ],
    tags: ["hub", "fire", "jobs", "loot:supplies"],
    scenery: [
      { name: "the feed store", keywords: ["store", "feed store", "market"], desc: "An old feed store turned market: seeds, chicken wire, nails, salted fish and gossip." },
      { name: "the notice board", keywords: ["notice", "board", "noticeboard"], desc: "A board by the feed store door, thick with notes.",
        read: "TANK FARM: RUST GANG RIFLEMEN ON THE TANKS. GO AROUND. / LOST DOG, 3 LEGS, ANSWERS TO TRIPOD. / FUEL WANTED BY THE SKIPPER AT THE FLOATING HOMES. PAYS WELL." },
    ],
    views: { up: "Forest Park, steep and dark green, right behind the houses.", east: "The industrial riverfront and the St. Johns Bridge's towers." },
    finds: { easy: ["nails", "rag", "firewood"], medium: ["fish", "rope", "pdx_bike_tube"], hard: ["shovel"] },
    environment: { terrain: "hills", treeCover: 0.6, buildingDensity: 0.2, waterCover: 0.2, elevationM: 15 },
  }),
  pdx(LINNTON, 45.5750, -122.7560, {
    id: "pdx_tank_farm", name: "The Tank Farm", outdoor: true,
    desc: "Rows of huge white fuel tanks on the flats under the hills, ringed by berms and pipe racks, where half of Oregon's " +
      "fuel used to sit. Most tanks are dry or leaking; a few still hold diesel. Rust Gang riflemen and crossbowmen watch " +
      "from the catwalks, and every approach is open ground but for the pipes and the berms.",
    exits: [
      { dir: "north", to: "pdx_linnton", desc: "north along the highway to Linnton" },
      { dir: "up", to: "pdx_tank_top", kind: "climb", desc: "the spiral stair up the side of a tank" },
    ],
    spawns: [
      { template: "pdx_rust_gunner", max: 1, respawnMinutes: 90 },
      { template: "pdx_rust_archer", max: 1, respawnMinutes: 120 },
    ],
    tags: ["loot:fuel", "loot:scrap"],
    flammable: true,
    scenery: [
      { name: "the berms", keywords: ["berm", "berms", "embankment"], desc: "Earth berms around each tank, built to hold a spill. Built, as it turns out, to hide behind." },
      { name: "the pipe racks", keywords: ["pipes", "pipe racks", "pipe", "racks", "machinery"], desc: "Racks of fat pipes between the tanks, valves rusted shut, some leaking a rainbow sheen." },
      { name: "the fuel tanks", keywords: ["tank", "tanks", "fuel"], desc: "White steel tanks the size of houses, streaked with rust. One still has a working tap at the bottom.",
        actions: [{ verbs: ["open", "use", "turn", "take"], label: "Draw diesel from the tank tap", check: { stat: "str", dc: 10, fail: "The tap is rusted solid. You strain until your hands slip." }, text: "The tap groans open and diesel glugs out. You fill a can that was lying by the berm.", room: "{name} draws diesel from a tank tap.", give: { template: "fuel_can" }, once: "player", every: 24 }] },
    ],
    views: { up: "Riflemen moving on the catwalks of the nearest tank.", west: "Forest Park's dark slope, very close." },
    finds: { easy: ["scrap", "oil_can"], medium: ["fuel_can", "pipe", "ammo_22lr"], hard: ["fuel_can", "pdx_bolt"] },
    environment: { terrain: "industrial", treeCover: 0.1, buildingDensity: 0.4, elevationM: 10 },
  }),
  pdx(LINNTON, 45.5752, -122.7558, {
    id: "pdx_tank_top", name: "On Top of a Fuel Tank", outdoor: true,
    desc: "The wide, gently domed roof of a fuel tank, ringed by a railing, rust underfoot. Spent casings roll in the " +
      "gutters. From up here you can see the whole farm, and anyone crossing it.",
    exits: [{ dir: "down", to: "pdx_tank_farm", kind: "climb", desc: "the spiral stair back down" }],
    spawns: [{ template: "pdx_rust_gunner", max: 1, respawnMinutes: 120 }],
    tags: [],
    scenery: [
      { name: "the railing", keywords: ["railing", "rail", "catwalk"], desc: "A waist-high steel railing around the roof's edge, the only thing between you and a long fall. Something to crouch behind." },
      { name: "the casings", keywords: ["casings", "shells", "brass", "gutters"], desc: "Spent .22 casings, hundreds of them, rolling in the roof gutters. Someone spends a lot of time up here." },
    ],
    views: { view: "The tank farm laid out below, the river, the St. Johns Bridge, and Forest Park climbing behind." },
    finds: { easy: ["scrap"], medium: ["ammo_22lr", "pdx_bolt"], hard: ["ruger_1022"] },
    environment: { elevationM: 30, treeCover: 0 },
  }),
];
