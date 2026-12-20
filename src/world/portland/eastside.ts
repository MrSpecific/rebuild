// The Central Eastside, OMSI, the river crossings and Mount Tabor, Portland.
// Real places, years after the Collapse. See util.ts for how this data was made.

import type { AreaDef } from "../../engine/types";
import { pdx } from "./util";

const Z = "pdx_eastside";

export const EASTSIDE: AreaDef[] = [
  pdx(Z, 45.5084, -122.6655, {
    id: "pdx_omsi", name: "OMSI", outdoor: false, safe: true,
    desc: "The Oregon Museum of Science and Industry: a brick power station turned museum, turned workshop. The Turbine Hall " +
      "rings with hammering; benches are covered in salvaged motors, solar panels and half-built radios. The curator runs the " +
      "place like a guild. A gangway leads west to a submarine moored at the riverbank, and the Springwater trail starts south.",
    exits: [
      { dir: "north", to: "pdx_esplanade", kind: "trail", desc: "the Esplanade along the river" },
      { dir: "northeast", to: "pdx_eastside_industrial", desc: "into the warehouse district" },
      { dir: "southwest", to: "pdx_tilikum", desc: "the Tilikum Crossing" },
      { dir: "west", to: "pdx_blueback", kind: "door", desc: "the gangway to the submarine" },
      { dir: "south", to: "pdx_springwater", kind: "trail", desc: "the Springwater Corridor trail" },
    ],
    spawns: [
      { template: "pdx_curator", max: 1, respawnMinutes: 30 },
      { template: "scavenger", max: 1, respawnMinutes: 60 },
      { template: "survivor", max: 1, respawnMinutes: 60 },
    ],
    tags: ["hub", "shelter", "fire", "jobs", "loot:electronics", "loot:tools"],
    scenery: [
      { name: "the Turbine Hall", keywords: ["hall", "turbine", "benches", "workbenches", "motors"], desc: "A high brick hall where the power plant's turbines stood. Now it's the city's best workshop: lathes, vises, a forge in an oil drum." },
      { name: "the planetarium", keywords: ["planetarium", "dome", "stars"], desc: "A dark dome. Once a month they run the old projector off a bicycle generator, and the whole camp comes to see the stars without the clouds." },
    ],
    views: { west: "Through the tall windows: the river, the submarine's black hull, and downtown's dead towers beyond." },
    finds: { easy: ["wire", "scrap", "nails"], medium: ["duct_tape", "filter_cartridge", "oil_can"], hard: ["flashlight", "generator"] },
  }),
  pdx(Z, 45.5086, -122.6672, {
    id: "pdx_blueback", name: "USS Blueback", outdoor: false, dark: true,
    desc: "A black submarine moored to the bank, her hatch open. Inside, a long steel tube of pipes, valves and dials, bunks " +
      "stacked three high and the smell of old diesel. Her conning tower still carries a periscope.",
    exits: [{ dir: "out", to: "pdx_omsi", kind: "door", desc: "the gangway back to OMSI" }],
    fixtures: ["locker", "locker"],
    tags: ["shelter", "loot:electronics", "loot:tools"],
    scenery: [
      { name: "the periscope", keywords: ["periscope", "scope", "conning"], desc: "A brass-handled periscope in the control room. It still turns.",
        actions: [{ verbs: ["use", "turn"], label: "Look through the periscope", text: "You fold down the handles and swing it round. The river, the Tilikum's white cables, the dead towers downtown, and, far east, the cone of Mount Tabor with smoke rising from it.", room: "{name} swings the periscope around." }] },
      { name: "the torpedo room", keywords: ["torpedo", "torpedoes", "tubes", "bow"], desc: "Six empty tubes in the bow. Somebody has used one as a pantry." },
      { name: "the bunks", keywords: ["bunks", "bunk", "racks", "beds"], desc: "Narrow racks, three high, with curtains. Dry, at least." },
    ],
    finds: { easy: ["wire", "scrap"], medium: ["filter_cartridge", "oil_can", "duct_tape"], hard: ["flashlight"] },
  }),
  pdx(Z, 45.5185, -122.6680, {
    id: "pdx_esplanade", name: "Eastbank Esplanade", outdoor: true,
    desc: "A riverside path under the double-decked freeway, where I-5 runs on concrete stilts above the water. A long " +
      "stretch of it floats, a walkway of pontoons that rises and falls with the river. Herons fish from the pilings. " +
      "A rope ferry crosses to Waterfront Park on the west bank.",
    exits: [
      { dir: "northeast", to: "pdx_burnside_skatepark", desc: "up under the Burnside Bridge" },
      { dir: "south", to: "pdx_omsi", kind: "trail", desc: "along the river to OMSI" },
      { dir: "west", to: "pdx_waterfront", kind: "boat", desc: "the rope ferry across the river", fare: { template: "scrap", qty: 1 } },
    ],
    spawns: [
      { template: "feral_dog", max: 1, respawnMinutes: 90 },
      { template: "heron", max: 2, respawnMinutes: 60, wildlife: { capacity: 4 } },
    ],
    tags: ["water", "loot:scrap"],
    scenery: [
      { name: "the floating walkway", keywords: ["walkway", "pontoons", "dock", "floating"], desc: "Concrete pontoons chained together. When the river runs high it bucks like a boat." },
      { name: "the herons", keywords: ["herons", "heron", "birds"], desc: "Great blue herons, still as posts, then suddenly not. Portland's city bird." },
      { name: "the freeway", keywords: ["freeway", "i-5", "interstate", "overpass", "stilts"], desc: "Two decks of dead traffic overhead. Rainwater pours off it in ropes." },
    ],
    views: { west: "Across the water, Waterfront Park's long meadow and the downtown towers.", up: "The underside of I-5, grey and dripping." },
    finds: { easy: ["murky_water", "scrap"], medium: ["fishing_line", "fish"], hard: ["fishing_line"] },
  }),
  pdx(Z, 45.5227, -122.6643, {
    id: "pdx_burnside_skatepark", name: "Burnside Skatepark", outdoor: true,
    desc: "Under the east end of the Burnside Bridge, a concrete skatepark that skaters poured themselves, decades ago, without " +
      "asking anyone. Its bowls and ramps are a camp now, walled with pallets. The bridge climbs west over the river.",
    exits: [
      { dir: "west", to: "pdx_burnside_bridge", desc: "up onto the Burnside Bridge" },
      { dir: "southwest", to: "pdx_esplanade", desc: "down to the Esplanade" },
      { dir: "south", to: "pdx_eastside_industrial", desc: "into the warehouses" },
      { dir: "north", to: "pdx_rose_quarter", desc: "up toward the Rose Quarter" },
    ],
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    tags: ["shelter", "fire", "loot:general"],
    scenery: [
      { name: "the bowls", keywords: ["bowls", "bowl", "ramps", "concrete"], desc: "Smooth grey concrete curves. Kids still ride them on planks with wheels. The deep bowl is the camp's fire pit." },
      { name: "the pallet walls", keywords: ["pallets", "walls", "pallet", "barricade"], desc: "Shipping pallets wired together into a wall, with a gate of chain-link. Dry pallet wood burns well, if anyone lets you take it.", heavy: true, flammable: true },
    ],
    views: { up: "The bridge deck overhead, and the roar of nothing at all." },
    finds: { easy: ["firewood", "plank", "scrap"], medium: ["spray_paint", "nails", "matches"], hard: ["lighter"] },
  }),
  pdx(Z, 45.5150, -122.6600, {
    id: "pdx_eastside_industrial", name: "Central Eastside Warehouses", outdoor: true,
    desc: "Blocks of brick warehouses and loading docks, the old produce row and the breweries and furniture shops that " +
      "came after. Doors are rolled half up on dark interiors. The Rust Gang paint their mark on everything they've cleared. " +
      "East, Hawthorne Boulevard runs off through Ladd's Addition toward Mount Tabor; west, the Hawthorne Bridge crosses the river.",
    exits: [
      { dir: "north", to: "pdx_burnside_skatepark", desc: "back toward the bridge" },
      { dir: "southwest", to: "pdx_omsi", desc: "toward OMSI and the river" },
      { dir: "east", to: "pdx_ladds", desc: "SE Hawthorne, toward Ladd's Addition" },
      { dir: "west", to: "pdx_hawthorne_bridge", desc: "the east end of the Hawthorne Bridge" },
    ],
    spawns: [
      { template: "raider", max: 2, respawnMinutes: 60 },
      { template: "rat_swarm", max: 1, respawnMinutes: 60 },
    ],
    tags: ["loot:scrap", "loot:tools", "loot:fuel"],
    scenery: [
      { name: "the loading docks", keywords: ["docks", "dock", "doors", "warehouses", "warehouse"], desc: "Roller doors half up, forklifts and pallet jacks frozen where they stopped. Some interiors are cleared; some are not." },
      { name: "the brewery tanks", keywords: ["tanks", "brewery", "vats", "fermenters"], desc: "Tall steel fermenters behind a shattered window. One of them is still sealed.",
        actions: [{ verbs: ["open", "pry"], label: "Crack the sealed tank's valve", needs: { item: "pry" }, check: { stat: "str", dc: 11, fail: "The valve won't budge." }, text: "The valve groans open and pours out... water. The brewery's last batch of brewing water, sealed for years. You fill up.", give: { template: "water_bottle" }, once: "area", every: 24 }] },
    ],
    views: { east: "Hawthorne Boulevard runs straight east toward the green hump of Mount Tabor." },
    finds: { easy: ["scrap", "nails", "wire"], medium: ["pipe", "oil_can", "rope"], hard: ["crowbar", "fuel_can"] },
  }),
  pdx(Z, 45.5049, -122.6670, {
    id: "pdx_tilikum", name: "Tilikum Crossing", outdoor: true,
    desc: "A white cable-stayed bridge built only for trains, buses, bikes and people: never cars. Its two spires hold up the " +
      "deck on fans of cable. Its lights once changed colour with the river's temperature and speed; now they're dark. " +
      "West, it lands at the South Waterfront under the aerial tram.",
    exits: [
      { dir: "northeast", to: "pdx_omsi", desc: "back to OMSI" },
      { dir: "west", to: "pdx_south_waterfront", desc: "across to the South Waterfront" },
    ],
    tags: ["water", "loot:scrap"],
    scenery: [
      { name: "the cables", keywords: ["cables", "cable", "spires", "towers", "fans"], desc: "Steel cables singing in the wind, running up to two white spires." },
      { name: "the stalled streetcar", keywords: ["streetcar", "tram", "train", "car"], desc: "An orange MAX train stopped mid-span, doors open, its seats now somebody's bed." },
    ],
    views: { view: "Upriver, Ross Island's green hump; downriver, every bridge in the city stacked one behind the other.", down: "The river, wide and grey." },
    finds: { easy: ["scrap", "wire"], medium: ["duct_tape", "pipe"], hard: ["filter_cartridge"] },
  }),
  pdx(Z, 45.4991, -122.6714, {
    id: "pdx_south_waterfront", name: "South Waterfront Tram Terminal", outdoor: true,
    desc: "Glass condo towers on old shipyard land, half of them empty. Above, the Portland Aerial Tram's cables run up the " +
      "hillside to the hospital on Marquam Hill; one of its silver cabins hangs stuck halfway, swaying. A long stair climbs " +
      "the hill beside the cables. The river path runs north to Waterfront Park.",
    exits: [
      { dir: "east", to: "pdx_tilikum", desc: "onto the Tilikum Crossing" },
      { dir: "north", to: "pdx_waterfront", kind: "trail", desc: "the riverside path north" },
      { dir: "up", to: "pdx_ohsu", kind: "climb", desc: "the long stair up Marquam Hill" },
    ],
    spawns: [{ template: "feral_dog", max: 2, respawnMinutes: 60 }],
    tags: ["shelter", "loot:supplies"],
    scenery: [
      { name: "the stuck tram cabin", keywords: ["tram", "cabin", "gondola", "cables", "car"], desc: "A silver pod hanging off the cable halfway up the hill, swaying in the wind. People say there's still someone's luggage in it." },
      { name: "the condo towers", keywords: ["towers", "condos", "condo", "glass"], desc: "Glass and steel, built for a future that didn't come. Ground floor lobbies are picked clean; upper floors, less so." },
    ],
    views: { up: "The tram cables climbing to the hospital, and the stuck cabin turning slowly.", south: "The river bends toward Ross Island and the Sellwood Bridge." },
    finds: { easy: ["rag", "paper", "glass_shard"], medium: ["water_bottle", "canned_sardines", "tarp"], hard: ["backpack", "ration_pack"] },
  }),
  pdx(Z, 45.4990, -122.6860, {
    id: "pdx_ohsu", name: "Marquam Hill Hospital", outdoor: false,
    desc: "The university hospital on its hilltop, linked by skybridges. Corridors of overturned gurneys and quarantine tape; " +
      "the cafeteria is a barricade. The pharmacy cage was cut open long ago, but this place was huge, and not every supply " +
      "closet has been found.",
    exits: [
      { dir: "down", to: "pdx_south_waterfront", kind: "climb", desc: "the long stair down to the tram terminal" },
      { dir: "west", to: "pdx_marquam_trail", kind: "trail", desc: "the Marquam Trail into the woods" },
    ],
    spawns: [
      { template: "raider", max: 1, respawnMinutes: 120 },
      { template: "rat_swarm", max: 2, respawnMinutes: 60 },
    ],
    tags: ["shelter", "loot:medical", "dangerous"],
    scenery: [
      { name: "the skybridge", keywords: ["skybridge", "bridge", "walkway", "windows"], desc: "A glass tube between two buildings, high over the road. The view is wonderful; the floor creaks." },
      { name: "the quarantine notices", keywords: ["notices", "notice", "quarantine", "tape", "posters"], desc: "Layer on layer of printed notices, the dates getting closer together toward the end.", read: "The top one: ALL NON-CRITICAL PATIENTS TO BE TRANSFERRED. STAFF REPORT TO LEVEL 2. Under it, in pen: we stayed." },
    ],
    views: { view: "The whole of the river valley: downtown, the bridges, the east side to Mount Tabor, and Mount Hood over all of it." },
    finds: { easy: ["rag", "bandage"], medium: ["bandage", "medicinal_herbs", "filter_cartridge"], hard: ["bandage", "backpack"] },
  }),
  pdx(Z, 45.5316, -122.6668, {
    id: "pdx_rose_quarter", name: "The Rose Quarter", outdoor: true,
    desc: "Two arenas by the river: the glass box of the old Memorial Coliseum and the big curved one beside it. The Rust Gang " +
      "have made the Coliseum their hall, with sheet-metal walls between its glass panes. The Steel Bridge crosses west; " +
      "the Lloyd Center mall is east, and Williams Avenue runs north.",
    exits: [
      { dir: "west", to: "pdx_steel_bridge", desc: "onto the Steel Bridge" },
      { dir: "south", to: "pdx_burnside_skatepark", desc: "south toward the Burnside Bridge" },
      { dir: "east", to: "pdx_lloyd_center", desc: "east to the Lloyd Center" },
      { dir: "north", to: "pdx_mississippi", kind: "road", desc: "up Williams Avenue to North Portland" },
    ],
    spawns: [
      { template: "raider", max: 3, respawnMinutes: 45 },
      { template: "pdx_rust_boss", max: 1, respawnMinutes: 720 },
    ],
    tags: ["loot:weapons", "loot:scrap", "dangerous"],
    scenery: [
      { name: "the Coliseum", keywords: ["coliseum", "arena", "glass", "box", "hall"], desc: "A glass box on concrete legs. Behind the panes: flags of the Rust Gang, a scrap-metal throne, and a lot of people who'd rather you left." },
      { name: "the Rust Gang graffiti", keywords: ["graffiti", "mark", "paint", "gang"], desc: "A rusty red cog with a fist through it, on every wall. RUST NEVER SLEEPS." },
    ],
    views: { west: "The Steel Bridge's black towers and the river." },
    finds: { easy: ["scrap", "nails"], medium: ["pdx_hockey_stick", "knife", "ammo_9mm", "pipe"], hard: ["pdx_hockey_pads", "pistol", "riot_vest"] },
  }),
  pdx(Z, 45.5320, -122.6540, {
    id: "pdx_lloyd_center", name: "Lloyd Center", outdoor: false,
    desc: "A dead shopping mall, three levels around an ice rink. The rink melted long ago into a black pond, and something " +
      "drinks from it at night. Escalators stand frozen; shop grilles are pried up. The dogs den in the department stores.",
    exits: [{ dir: "west", to: "pdx_rose_quarter", desc: "back toward the Rose Quarter" }],
    spawns: [
      { template: "feral_dog", max: 2, respawnMinutes: 60 },
      { template: "rat_swarm", max: 1, respawnMinutes: 60 },
      { template: "raccoon", max: 1, respawnMinutes: 90, wildlife: { capacity: 3 } },
    ],
    tags: ["shelter", "water", "loot:supplies", "loot:general"],
    scenery: [
      { name: "the mall cinema", keywords: ["cinema", "movies", "multiplex", "screens"], desc: "A multiplex on the top floor, its screens slashed, its projection hall a maze of dead machines.", actions: [{ verbs: ["search", "open", "take"], label: "Search the projection hall", text: "Behind a dead digital projector, a forgotten film tin: 'THE GOONIES. REEL 2 OF 2'. Someone kept it for sentiment.", room: "{name} searches the old cinema's projection hall.", give: { template: "pdx_film_reel_two" }, once: "player", every: 48 }] },
      { name: "the rink", keywords: ["rink", "ice", "pond", "skating"], desc: "An oval of black water where the ice rink was, with a skate's blade rusting at the edge." },
      { name: "the escalators", keywords: ["escalators", "escalator", "stairs"], desc: "Three storeys of frozen escalators, steps furred with dust." },
    ],
    views: { up: "Skylights, half of them broken, pigeons in the girders." },
    finds: { easy: ["rag", "paper", "scrap"], medium: ["leather_jacket", "backpack", "trail_mix"], hard: ["flashlight", "lighter"] },
  }),
  pdx(Z, 45.5118, -122.5945, {
    id: "pdx_mt_tabor", name: "Mount Tabor Reservoirs", outdoor: true,
    desc: "A volcano in the middle of the city: a forested cinder cone, long extinct, with old open reservoirs stepped down " +
      "its west side behind iron fences and Victorian gatehouses. The water is the best in the city. Deer browse the slopes, " +
      "and a path climbs to the summit.",
    exits: [
      { dir: "west", to: "pdx_hawthorne_blvd", kind: "road", desc: "down the hill to Hawthorne Boulevard" },
      { dir: "up", to: "pdx_tabor_summit", kind: "trail", desc: "the path to the summit" },
    ],
    spawns: [
      { template: "deer", max: 1, respawnMinutes: 90, wildlife: { capacity: 3 } },
      { template: "rabbit", max: 2, respawnMinutes: 40, wildlife: { capacity: 6 } },
      { template: "coyote", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } },
    ],
    tags: ["water", "wild"],
    scenery: [
      { name: "the reservoirs", keywords: ["reservoirs", "reservoir", "water", "basin"], desc: "Big open basins of clear water behind iron railings, with ornate lamp posts and gatehouses.",
        actions: [{ verbs: ["drink"], label: "Drink from the reservoir", text: "You climb the railing and drink. Clean, cold, and the best water you've had in weeks.", room: "{name} climbs the railing to drink from the reservoir.", thirst: 50 }] },
      { name: "the gatehouses", keywords: ["gatehouses", "gatehouse", "valves"], desc: "Little stone houses with valve wheels inside, painted green." },
    ],
    views: { west: "Downtown's towers, small and far away across the river." },
    finds: { easy: ["firewood", "wild_greens", "murky_water"], medium: ["medicinal_herbs", "pale_mushrooms", "water_bottle"], hard: ["flint"] },
  }),
  pdx(Z, 45.5122, -122.5937, {
    id: "pdx_tabor_summit", name: "Mount Tabor Summit", outdoor: true,
    desc: "The top of the cone: a ring of tall firs around a grassy clearing, and a bronze statue of an old newspaperman " +
      "glaring at the city. On a clear day you can see four volcanoes from here.",
    exits: [{ dir: "down", to: "pdx_mt_tabor", kind: "trail", desc: "the path down to the reservoirs" }],
    spawns: [{ template: "deer", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } }],
    tags: ["wild"],
    scenery: [
      { name: "the statue", keywords: ["statue", "bronze", "newspaperman", "scott"], desc: "Harvey Scott, editor of the Oregonian, frowning down at the city he scolded for forty years. Someone has given him a scarf." },
      { name: "the firs", keywords: ["firs", "fir", "trees", "forest"], desc: "Douglas firs, tall and straight, dropping cones and dry branches." },
    ],
    views: {
      view: "Mount Hood to the east, huge and white. North, St. Helens with its top blown off, and Adams beyond. Downtown is a grey cluster on the river to the west.",
      east: "Mount Hood, close enough to touch.",
      north: "Mount St. Helens, flat-topped, and Mount Adams behind it.",
      west: "The city, the river, the West Hills.",
    },
    finds: { easy: ["firewood", "wild_greens"], medium: ["medicinal_herbs", "feather"], hard: ["flint"] },
  }),
];
