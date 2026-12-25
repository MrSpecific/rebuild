// North Portland: the Fremont Bridge, Mississippi and Alberta, the Overlook bluff, Swan Island,
// St. Johns and the rivers' meeting at Kelley Point. Real places, years after the Collapse.
// See util.ts for how this data was made.

import type { AreaDef } from "../../engine/types";
import { pdx } from "./util";

const Z = "pdx_north";

export const NORTH: AreaDef[] = [
  pdx(Z, 45.5500, -122.6755, {
    id: "pdx_mississippi", name: "Mississippi Avenue", outdoor: true, safe: true,
    desc: "A street of old storefronts and food carts that became North Portland's market town. Bunting is strung between " +
      "the light poles, a reclaimed-lumber yard sells boards and doors, and the old music hall still has a show on Fridays. " +
      "A quartermaster with a ledger runs the stalls. North-east of here, on Alberta, the street murals begin.",
    exits: [
      { dir: "south", to: "pdx_rose_quarter", kind: "road", desc: "down Williams Avenue to the Rose Quarter" },
      { dir: "southwest", to: "pdx_fremont_bridge", desc: "toward the Fremont Bridge" },
      { dir: "west", to: "pdx_overlook", desc: "west to the Overlook bluff" },
      { dir: "east", to: "pdx_alberta", desc: "east along Skidmore to Alberta Street" },
      { dir: "in", to: "pdx_music_hall", kind: "door", desc: "the old music hall" },
      { dir: "north", to: "pdx_vanport", kind: "overland", overland: { hours: 1 }, desc: "Interstate Avenue north, to the Columbia floodplain" },
    ],
    spawns: [
      { template: "scavenger", max: 2, respawnMinutes: 60 },
      { template: "survivor", max: 1, respawnMinutes: 60 },
      { template: "pdx_cart_cook", max: 1, respawnMinutes: 30 },
    ],
    tags: ["hub", "fire", "jobs", "loot:supplies"],
    scenery: [
      {
        name: "the quartermaster", keywords: ["quartermaster", "ledger", "clerk", "boss"],
        desc: "Round spectacles, a leather apron, a fat ledger under one arm. Everything on Mississippi goes through the ledger.",
        talk: [
          "\"You want a stall, you see me. You want a fight, you go somewhere else.\"",
          "\"The Fremont Bridge is south-west. You can climb up onto the arch if you've a head for heights. Don't.\"",
          "\"Swan Island's down the bluff, past the Overlook. The shipyard. Dry docks, cranes and a lot of steel. And the Rust Gang, some days.\"",
          "\"St. Johns is a long walk north-west. The bridge there looks like a cathedral. The park under it is called one.\"",
          "\"Kelley Point is where the two rivers meet. Elk on the beach at dawn, they say. Further than it looks.\"",
        ],
      },
      { name: "the lumber yard", keywords: ["lumber", "yard", "boards", "doors", "planks"], desc: "Stacks of salvaged boards, old doors and windows, sorted by size. A sign: TAKE A BOARD, LEAVE A BOARD." },
      { name: "the bunting", keywords: ["bunting", "flags", "poles"], desc: "Faded triangles of cloth strung pole to pole, mended over and over." },
    ],
    views: { south: "Down Williams, the Rose Quarter's arenas and the towers beyond the river." },
    finds: { easy: ["plank", "nails", "rag"], medium: ["pdx_coffee", "canned_peaches", "rope", "matches"], hard: ["backpack", "peanut_butter"] },
  }),
  pdx(Z, 45.5502, -122.6760, {
    id: "pdx_music_hall", name: "The Old Music Hall", outdoor: false, safe: true, musicSetting: "social",
    desc: "A narrow wooden hall with a stage at one end and a bar at the other. Bedrolls line the walls on weeknights; on " +
      "Fridays they're rolled up for the show. Posters from fifty years of bands cover every inch.",
    exits: [{ dir: "out", to: "pdx_mississippi", kind: "door", desc: "back onto Mississippi Avenue" }],
    fixtures: ["locker", "locker"],
    tags: ["shelter", "fire"],
    scenery: [
      { name: "the old tube amps", keywords: ["amps", "amp", "amplifiers", "tubes", "speakers"], desc: "A stack of vintage tube amplifiers by the stage, their backs open. A few glass tubes are still in their sockets.", actions: [{ verbs: ["take", "search", "pry", "open"], label: "Ease a vacuum tube out of an amp", check: { stat: "agi", dc: 9, fail: "Your fingers slip and the glass cracks. That one's ruined." }, text: "You rock a glass tube gently out of its socket. The filament looks intact.", give: { template: "pdx_vacuum_tube" }, once: "player", every: 72 }] },
      { name: "the posters", keywords: ["posters", "poster", "walls", "bands"], desc: "Layers of gig posters, decades deep.", read: "The newest, hand-lettered: FRIDAY. THE FLOODWATERS + DR. SALVAGE. BRING SOMETHING TO TRADE OR SOMETHING TO SING." },
      { name: "the stage", keywords: ["stage", "amps", "drums"], desc: "A low stage with a drum kit missing half its drums and an amp run off a car battery." },
    ],
    finds: { easy: ["pdx_record", "rag", "paper"], medium: ["matches", "crackers", "dried_apples", "tambourine", "hand_drum"], hard: ["lighter", "acoustic_guitar", "banjo", "mandolin"] },
  }),
  pdx(Z, 45.5590, -122.6450, {
    id: "pdx_alberta", name: "Alberta Street", outdoor: true,
    desc: "Twenty blocks of murals: every wall painted, every painting painted over, and new ones since the end: faces, " +
      "rivers, burning cities, gardens. The galleries are workshops now, the old food-cart pod is a smithy, and beehives crowd every flat roof.",
    exits: [{ dir: "west", to: "pdx_mississippi", desc: "west back to Mississippi" }],
    spawns: [
      { template: "pdx_beekeeper", max: 1, respawnMinutes: 60 },
      { template: "survivor", max: 1, respawnMinutes: 60 },
      { template: "raider", max: 1, respawnMinutes: 120 },
    ],
    tags: ["loot:general", "loot:tools"],
    scenery: [
      { name: "the murals", keywords: ["murals", "mural", "walls", "paintings", "graffiti"], desc: "Layer on layer of paint. The newest shows the city from above, with every camp marked by a little fire.", read: "Painted beside the camps: SQUARE. OMSI. ROSES. OAKS. MISSISSIPPI. And far out on the edge, small, unlabelled fires nobody has visited." },
      { name: "the hives", keywords: ["hives", "hive", "bees", "roofs"], desc: "White boxes on every flat roof, humming. Bees work the weeds and the wild gardens all down the street." },
      { name: "the smithy", keywords: ["smithy", "forge", "carts", "anvil"], desc: "A forge built from a food truck's grill, an anvil made from a railroad rail." },
    ],
    finds: { easy: ["spray_paint", "scrap", "rag"], medium: ["knife", "nails", "charcoal"], hard: ["crowbar"] },
  }),
  pdx(Z, 45.5500, -122.6830, {
    id: "pdx_overlook", name: "Overlook Bluff", outdoor: true,
    desc: "A grassy bluff at the edge of the neighbourhood, dropping away to the rail yards and the river. Below, the " +
      "Swan Island shipyard's cranes stand over the water. Going Street winds down the bluff toward them.",
    exits: [
      { dir: "east", to: "pdx_mississippi", desc: "back to Mississippi Avenue" },
      { dir: "northwest", to: "pdx_swan_island", kind: "road", desc: "Going Street, down the bluff to Swan Island" },
    ],
    spawns: [{ template: "coyote", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } }],
    tags: ["wild"],
    scenery: [{ name: "the bench", keywords: ["bench", "grass", "edge"], desc: "A park bench at the very edge, facing the river, with a plaque worn smooth." }],
    views: {
      view: "The rail yards below, the river, the shipyard's cranes, and across the water the West Hills and Forest Park.",
      down: "Rail yards: hundreds of freight cars, rusting in rows.",
      southwest: "Downtown, and the Fremont Bridge's arch.",
    },
    finds: { easy: ["firewood", "wild_greens"], medium: ["medicinal_herbs", "feather"], hard: ["flint"] },
  }),
  pdx(Z, 45.5385, -122.6830, {
    id: "pdx_fremont_bridge", name: "The Fremont Bridge", outdoor: true,
    desc: "A long, high bridge whose middle span hangs from a single green steel arch. The double deck is jammed with " +
      "cars from the evacuation. A maintenance ladder climbs onto the arch itself, if you're mad enough.",
    exits: [
      { dir: "south", to: "pdx_tanner_springs", desc: "down the ramp into the Pearl District" },
      { dir: "northeast", to: "pdx_mississippi", desc: "down into North Portland" },
      { dir: "up", to: "pdx_fremont_arch", kind: "climb", desc: "the maintenance ladder onto the arch" },
    ],
    spawns: [{ template: "feral_dog", max: 1, respawnMinutes: 90 }],
    tags: ["loot:scrap", "water"],
    scenery: [{ name: "the evacuation traffic", keywords: ["cars", "traffic", "deck", "wrecks"], desc: "Cars bumper to bumper on both decks, doors open, abandoned where they stopped moving. A few have been made into shelters." }],
    views: { down: "The river, a long way down.", view: "Downtown to the south, the hills to the west, North Portland to the east." },
    finds: { easy: ["scrap", "glass_shard", "rag"], medium: ["water_bottle", "duct_tape"], hard: ["fuel_can"] },
  }),
  pdx(Z, 45.5385, -122.6832, {
    id: "pdx_fremont_arch", name: "Top of the Fremont Arch", outdoor: true,
    desc: "The top of the green steel arch, a narrow walkway with a single cable for a handrail and the wind trying to " +
      "take you off it. Peregrine falcons nest up here. The whole city is spread out below.",
    exits: [{ dir: "down", to: "pdx_fremont_bridge", kind: "climb", desc: "the ladder back down to the deck" }],
    tags: ["loot:general"],
    scenery: [{ name: "the falcons' nest", keywords: ["nest", "falcons", "falcon", "peregrines"], desc: "A scrape of gravel in a nest box someone bolted here decades ago, still used. A falcon screams at you from the cable." }],
    views: {
      view: "Everything: the West Hills, downtown, the rivers, the bridges stacked one after another, Mount Hood, St. Helens, Adams. On a clear day, Rainier.",
      down: "Cars like toys on the deck, and the river far below that.",
    },
    finds: { easy: ["feather", "scrap"], medium: ["egg"], hard: ["flashlight"] },
  }),
  pdx(Z, 45.5620, -122.7120, {
    id: "pdx_swan_island", name: "Swan Island Shipyard", outdoor: true,
    desc: "Not really an island any more: a peninsula of dry docks, cranes and steel sheds. A half-repaired ship still sits " +
      "in the big dry dock, propped on blocks. The Rust Gang come here for steel, and so does everyone else.",
    exits: [
      { dir: "southeast", to: "pdx_overlook", kind: "road", desc: "Going Street, up the bluff" },
      { dir: "northwest", to: "pdx_cathedral_park", kind: "overland", overland: { hours: 1 }, desc: "the long road north-west along the river to St. Johns" },
      { dir: "in", to: "pdx_dry_dock", kind: "door", desc: "down the steps into the dry dock" },
    ],
    spawns: [
      { template: "raider", max: 2, respawnMinutes: 60 },
      { template: "scavenger", max: 1, respawnMinutes: 120 },
    ],
    tags: ["water", "loot:scrap", "loot:tools", "loot:fuel", "dangerous"],
    scenery: [
      { name: "the cranes", keywords: ["cranes", "gantry"], desc: "Red gantry cranes over the docks, one with its hook still holding a steel plate in mid-air." },
      { name: "the steel sheds", keywords: ["sheds", "shed", "steel", "plates"], desc: "Long sheds full of steel plate and pipe. Most of it is too heavy to carry; some isn't." },
    ],
    views: { view: "The river and the rail yards, and the bluff rising behind them." },
    finds: { easy: ["scrap", "nails", "wire"], medium: ["pipe", "oil_can", "rope"], hard: ["crowbar", "fuel_can"] },
  }),
  pdx(Z, 45.5622, -122.7125, {
    id: "pdx_dry_dock", name: "The Dry Dock", outdoor: false, dark: true,
    desc: "Down at the bottom of the dry dock, under the hull of a ship on its keel blocks. Water stands ankle-deep, and the " +
      "ship rises over you like a cliff of rust. A hatch in the hull hangs open.",
    exits: [{ dir: "out", to: "pdx_swan_island", kind: "door", desc: "up the dock steps" }],
    spawns: [{ template: "rat_swarm", max: 2, respawnMinutes: 60 }],
    tags: ["water", "loot:tools", "loot:electronics"],
    scenery: [
      { name: "the hull hatch", keywords: ["hatch", "hull", "ship"], desc: "An access hatch, rusted half open. Inside: the ship's engine room, stripped, except for a locked tool cage.",
        actions: [{ verbs: ["pry", "open"], label: "Pry open the tool cage", needs: { item: "pry" }, check: { stat: "str", dc: 12, fail: "The cage bends but holds." }, text: "The cage door rips free. Inside: a ship's lantern and a can of diesel.", give: { template: "fuel_can" }, once: "area", every: 96 }] },
    ],
    finds: { easy: ["scrap", "murky_water"], medium: ["pdx_rivet_hammer", "oil_can", "wire", "filter_cartridge"], hard: ["pdx_welding_leathers", "generator"] },
  }),
  pdx(Z, 45.5880, -122.7620, {
    id: "pdx_cathedral_park", name: "Cathedral Park", outdoor: true,
    desc: "A riverside park under the St. Johns Bridge, whose gothic concrete piers rise in pointed arches like a " +
      "cathedral's nave. A fishing camp lives under them. The bridge deck is high above; a stair climbs the pier.",
    exits: [
      { dir: "southeast", to: "pdx_swan_island", kind: "overland", overland: { hours: 1 }, desc: "the road back along the river to Swan Island" },
      { dir: "up", to: "pdx_st_johns_bridge", kind: "climb", desc: "the stair up the pier" },
      { dir: "north", to: "pdx_kelley_point", kind: "overland", overland: { hours: 2 }, desc: "the long road north through the port to Kelley Point" },
      { dir: "east", to: "pdx_st_johns_town", desc: "up the hill to the St. Johns town center" },
    ],
    spawns: [
      { template: "survivor", max: 2, respawnMinutes: 60 },
      { template: "heron", max: 1, respawnMinutes: 60, wildlife: { capacity: 3 } },
    ],
    tags: ["water", "fire", "shelter"],
    scenery: [
      { name: "the piers", keywords: ["piers", "arches", "pier", "nave", "cathedral"], desc: "Concrete piers rising into pointed gothic arches, a hundred feet tall. Sound echoes under them like a church." },
      { name: "the fishing camp", keywords: ["camp", "nets", "lines", "smokers", "fishing"], desc: "Nets, rods, smoking racks and a dozen tents. They catch salmon in season and trade it up and down the river." },
    ],
    views: { up: "The St. Johns Bridge's deck and its two green gothic towers, high overhead.", view: "The river, wide here, and Forest Park's dark ridge across it." },
    finds: { easy: ["murky_water", "firewood", "fish"], medium: ["fishing_line", "rope", "fish"], hard: ["fishing_line"] },
  }),
  pdx(Z, 45.5850, -122.7640, {
    id: "pdx_st_johns_bridge", name: "The St. Johns Bridge", outdoor: true,
    desc: "A suspension bridge with two green gothic towers like church spires, the most beautiful bridge in the city. " +
      "The far end is blocked by a barricade of trucks. The view is enormous.",
    exits: [
      { dir: "down", to: "pdx_cathedral_park", kind: "climb", desc: "the stair down the pier" },
      { dir: "west", to: "pdx_linnton", desc: "over the bridge and up Highway 30 to Linnton" },
    ],
    spawns: [{ template: "raider", max: 1, respawnMinutes: 120 }],
    tags: ["loot:scrap"],
    scenery: [
      { name: "the towers", keywords: ["towers", "tower", "spires", "cables"], desc: "Two steel towers with pointed gothic windows, holding the cables that hold the deck. Green paint, rust, and gulls." },
      { name: "the barricade", keywords: ["barricade", "trucks", "wall"], desc: "Semi trucks jammed across the west end. Painted on one: LINNTON CLOSED." },
    ],
    views: { view: "North, the Willamette running to meet the Columbia. West, Forest Park's endless trees. South, the whole city.", down: "The fishing camp's smoke, far below." },
    finds: { easy: ["scrap", "feather"], medium: ["wire", "pipe"], hard: ["crowbar"] },
  }),
  pdx(Z, 45.6510, -122.7630, {
    id: "pdx_kelley_point", name: "Kelley Point", outdoor: true,
    desc: "At the very tip of the city, where the Willamette pours into the Columbia, a park of cottonwoods and sand " +
      "beaches. Ships rust at anchor out in the channel. Elk come down to the beach at dawn. North along the sand there's a white tent, and a queue.",
    exits: [
      { dir: "south", to: "pdx_cathedral_park", kind: "overland", overland: { hours: 2 }, desc: "the long road back to St. Johns" },
      { dir: "southeast", to: "pdx_houseboats", kind: "boat", desc: "a skiff up the Columbia to the floating homes", fare: { template: "scrap", qty: 2 } },
    ],
    spawns: [
      { template: "elk", max: 1, respawnMinutes: 180, wildlife: { capacity: 3 } },
      { template: "deer", max: 1, respawnMinutes: 90, wildlife: { capacity: 3 } },
      { template: "coyote", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } },
      { template: "heron", max: 1, respawnMinutes: 60, wildlife: { capacity: 4 } },
    ],
    tags: ["wild", "water"],
    scenery: [
      { name: "the confluence", keywords: ["confluence", "rivers", "columbia", "willamette", "beach"], desc: "Two rivers meeting, brown and green water braiding together. Washington is on the far shore." },
      { name: "the ships", keywords: ["ships", "ship", "freighters", "anchor"], desc: "Two freighters at anchor in the channel, listing, rusting. Somebody's signal light blinks on one at night." },
    ],
    views: { view: "The Columbia, a mile wide, and Mount St. Helens to the north-east over Washington.", north: "Across the Columbia: Washington, and St. Helens." },
    finds: { easy: ["firewood", "wild_greens", "murky_water"], medium: ["medicinal_herbs", "feather", "fish"], hard: ["flint"] },
  }),
];
