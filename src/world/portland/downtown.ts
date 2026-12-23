// Downtown and Old Town Chinatown, Portland: west bank of the Willamette.
// Real places, years after the Collapse. See util.ts for how this data was made.

import type { AreaDef } from "../../engine/types";
import { pdx } from "./util";

const Z = "pdx_downtown";

export const DOWNTOWN: AreaDef[] = [
  pdx(Z, 45.5189, -122.6793, {
    id: "pdx_pioneer_square", name: "Pioneer Courthouse Square", outdoor: true, safe: true,
    desc: "Portland's old living room: a city block of red brick stepped down like an amphitheatre. Tents and tarps fill " +
      "the terraces now, and cookfires smoke where the coffee kiosk stood. The Square's steward keeps the peace. " +
      "A brass and steel contraption on a column, the Weather Machine, still points at the sky. The old courthouse " +
      "stands across Sixth Avenue to the east, and a stair leads down under the steps.",
    exits: [
      { dir: "east", to: "pdx_courthouse", desc: "across Sixth Avenue" },
      { dir: "northwest", to: "pdx_powells", desc: "up Burnside toward the bookshop" },
      { dir: "northeast", to: "pdx_old_town", desc: "toward Old Town and the Chinatown gate" },
      { dir: "south", to: "pdx_portlandia", desc: "down Fifth Avenue" },
      { dir: "southwest", to: "pdx_park_blocks", desc: "toward the Park Blocks" },
      { dir: "down", to: "pdx_square_vault", desc: "the stair under the steps" },
    ],
    spawns: [
      { template: "pdx_steward", max: 1, respawnMinutes: 30 },
      { template: "survivor", max: 2, respawnMinutes: 60 },
      { template: "scavenger", max: 1, respawnMinutes: 60 },
    ],
    tags: ["hub", "fire", "jobs"],
    scenery: [
      {
        name: "the Weather Machine", keywords: ["machine", "weather", "column", "contraption", "sculpture"],
        desc: "A tall column topped with a sphere, built long ago to forecast the next day: a sun for clear skies, a blue heron for drizzle, a dragon for storms. Someone has rigged a crank at its base.",
        states: [
          { when: "machine=heron", desc: "The Weather Machine's heron stands raised on its rod, wings out, pointing west. Drizzle, then." },
          { when: "machine=dragon", desc: "The Weather Machine's copper dragon is up, mouth open. Storm coming, it says." },
          { when: "machine=sun", desc: "The Weather Machine shows its golden sun. Optimistic, as ever." },
        ],
        actions: [
          { verbs: ["turn", "wind"], label: "Crank the Weather Machine", when: "!machine=heron", text: "You lean on the crank. Gears grind, a puff of mist hisses from the column, and up rises... the heron. Drizzle tomorrow. It's always the heron.", room: "{name} cranks the Weather Machine. Up rises the heron.", set: { machine: "heron" } },
          { verbs: ["turn", "wind"], label: "Crank the Weather Machine again", when: "machine=heron", text: "The heron sinks, the column shudders, and the copper dragon jerks up, steam curling from its jaws. A cheer goes up from the tents.", room: "{name} cranks the Weather Machine. The dragon rises, and somebody cheers.", set: { machine: "dragon" } },
        ],
      },
      {
        name: "the signpost", keywords: ["signpost", "post", "arrows", "milepost"],
        desc: "An old milepost of arrows pointing to far-off sister cities. Newer arrows, hand-cut from fence boards, are nailed over them.",
        read: "Old arrows: SAPPORO. GUADALAJARA. BOLOGNA. ULSAN. Newer ones, in marker: BURNSIDE BRIDGE 4 BLOCKS. OMSI (ACROSS RIVER). ROSE GARDEN (UPHILL, BRING WATER). OAKS PARK (FOLLOW THE SPRINGWATER). WATER TONIGHT: SKIDMORE FOUNTAIN.",
      },
      { name: "the bricks", keywords: ["bricks", "brick", "steps", "names"], desc: "Every brick carries a name, bought by someone decades ago. People sit on them, sleep on them, and sometimes find their own family's." },
      { name: "the tents", keywords: ["tents", "tarps", "cookfires", "cookfire", "fires"], desc: "Blue tarps, scavenged canvas and old festival tents, tied off to light poles. Anyone can cook at the marked fires." },
    ],
    views: {
      view: "Towers on every side, windows dark, some with gardens growing on their balconies. East, on a clear day, Mount Hood floats white above the haze.",
      east: "Past the courthouse cupola and the river, Mount Hood, if the clouds allow.",
      up: "Grey cloud low over the towers. Rain is never far off here.",
      ground: "Red brick, worn smooth, each one stamped with a name.",
    },
    finds: { easy: ["rag", "paper", "scrap"], medium: ["water_bottle", "matches", "crackers", "canned_soup"], hard: ["lighter"] },
  }),
  pdx(Z, 45.5188, -122.6795, {
    id: "pdx_square_vault", name: "Under the Square", outdoor: false, safe: true,
    desc: "The old transit ticket office under the steps, all concrete and glass, now a shelter. Bedrolls line the walls under " +
      "battery lamps, and a row of steel lockers stands by the stair. The rain only gets in when the drains back up.",
    exits: [{ dir: "up", to: "pdx_pioneer_square", desc: "the stair up to the square" }],
    fixtures: ["locker", "locker", "locker"],
    tags: ["shelter"],
    scenery: [
      { name: "the transit map", keywords: ["map", "transit", "maps"], desc: "A faded wall map of the MAX lines: red, blue, green, yellow, orange.", read: "Blue line west, through the tunnel under Washington Park, to the zoo station. Someone has written over it: DEEPEST STATION IN AMERICA. STAY OUT. Orange line south, over Tilikum Crossing. Green and yellow over the Steel Bridge." },
    ],
    finds: { easy: ["rag", "paper"], medium: ["tarp", "water_bottle"], hard: ["flashlight"] },
  }),
  pdx(Z, 45.5194, -122.6776, {
    id: "pdx_courthouse", name: "Pioneer Courthouse", outdoor: false,
    desc: "The oldest federal building in the Northwest, all sandstone and tall windows. The post office on the ground floor " +
      "still has its rows of brass sorting boxes, stuffed with letters that were never delivered. A narrow stair climbs to the cupola.",
    exits: [
      { dir: "west", to: "pdx_pioneer_square", desc: "back across Sixth Avenue" },
      { dir: "up", to: "pdx_cupola", kind: "climb", desc: "the cupola stair" },
    ],
    spawns: [{ template: "rat_swarm", max: 1, respawnMinutes: 90 }],
    tags: ["shelter", "loot:knowledge", "loot:supplies"],
    scenery: [
      {
        name: "the sorting boxes", keywords: ["boxes", "sorting", "letters", "mail", "post"],
        desc: "Hundreds of little brass doors, most forced open. Bundles of letters, curling with damp.",
        actions: [
          { verbs: ["search"], label: "Go through the old letters", text: "You thumb through bundles of letters. Bills, birthday cards, a wedding invitation for a date that never came. One envelope is still sealed. You keep it.", give: { template: "note" }, once: "player" },
        ],
      },
      { name: "the courtroom", keywords: ["courtroom", "bench", "court"], desc: "Upstairs, the old courtroom: dark wood, a judge's bench, and a jury box someone has turned into a bed." },
    ],
    views: { ground: "Marble tiles, gritty with plaster dust and loose envelopes." },
    finds: { easy: ["paper", "rag"], medium: ["marker", "duct_tape", "matches"], hard: ["pdx_police_vest", "backpack"] },
  }),
  pdx(Z, 45.5194, -122.6776, {
    id: "pdx_cupola", name: "Courthouse Cupola", outdoor: true,
    desc: "A little octagonal belvedere on top of the courthouse, open to the wind on all sides. Pigeons have claimed it.",
    exits: [{ dir: "down", to: "pdx_courthouse", kind: "climb" }],
    tags: ["loot:general"],
    scenery: [{ name: "the pigeons", keywords: ["pigeons", "pigeon", "birds"], desc: "Fat, grey and unafraid. They were here before the city and they'll be here after." }],
    views: {
      view: "Downtown in every direction: the Square's tarps below, the river a block of grey to the east, the bridges stitched across it. East, Mount Hood. North, the Fremont Bridge's long green arch.",
      east: "The Willamette, the Burnside and Morrison bridges, and beyond them the warehouses of the east side. Mount Hood stands over all of it.",
      west: "The West Hills, dark with forest. Somewhere up there is the Rose Garden, and the mansion on the ridge.",
      down: "The Square, a quilt of blue tarps and cookfire smoke.",
    },
    finds: { easy: ["feather", "scrap"], medium: ["water_bottle"], hard: ["flashlight"] },
  }),
  pdx(Z, 45.5231, -122.6812, {
    id: "pdx_powells", name: "Powell's City of Books", outdoor: false,
    desc: "A whole city block of books, room after colour-coded room: Blue, Gold, Rose, Purple. The shelves are still mostly full, " +
      "because books turned out to be poor food and worse fuel. Daylight comes in grey through the high windows. A stone pillar " +
      "carved with book spines stands by the door, and a stair climbs to the Pearl Room and the Rare Book Room.",
    exits: [
      { dir: "southeast", to: "pdx_pioneer_square", desc: "down Burnside toward the Square" },
      { dir: "north", to: "pdx_tanner_springs", desc: "north into the Pearl District" },
      { dir: "west", to: "pdx_brewery_blocks", desc: "across Burnside to the Brewery Blocks" },
      { dir: "up", to: "pdx_rare_books", kind: "door", desc: "the locked Rare Book Room", requires: "unlock" },
    ],
    spawns: [{ template: "scavenger", max: 1, respawnMinutes: 120 }],
    tags: ["shelter", "loot:knowledge", "loot:general"],
    scenery: [
      { name: "the pillar of books", keywords: ["pillar", "column", "spines"], desc: "A stone column carved with the spines of great books, stacked like a library's backbone. People leave notes tucked into the cracks." },
      { name: "the store map", keywords: ["map", "directory", "rooms"], desc: "A big printed directory by the door.", read: "BLUE ROOM: literature. GOLD ROOM: genre fiction. ROSE ROOM: children's books. ORANGE ROOM: cooking, gardening, home. RED ROOM: history. PEARL ROOM: art. Someone has circled ORANGE ROOM: gardening and written CANNING + SEEDS + FIRST AID, 2ND FLOOR." },
      { name: "the shelves", keywords: ["shelves", "books", "shelf", "stacks"], desc: "Endless rows of spines. The gardening, first aid and repair shelves are bare; everything else is untouched.",
        actions: [{ verbs: ["search", "take"], label: "Hunt the shelves for something useful", text: "You find a water-swollen field guide, Edible Plants of the Pacific Northwest, and tear out the pages that matter.", give: { template: "paper" }, once: "player" }] },
    ],
    views: { ground: "Worn carpet, stained where the roof leaks, and a drift of paperbacks someone knocked over." },
    finds: { easy: ["paper", "paper", "charcoal"], medium: ["marker", "matches", "tarp"], hard: ["lockpick", "flashlight"] },
  }),
  pdx(Z, 45.5232, -122.6810, {
    id: "pdx_rare_books", name: "The Rare Book Room", outdoor: false, dark: true,
    desc: "A small, still room behind a steel door: glass cases of first editions, maps of the old Oregon Territory and a dusty " +
      "reading table. Nobody has been in here in a long time.",
    exits: [{ dir: "down", to: "pdx_powells", kind: "door", desc: "the steel door (it opens from inside)" }],
    tags: ["shelter", "loot:knowledge", "loot:curios"],
    scenery: [
      { name: "the old maps", keywords: ["maps", "map", "territory", "cases"], desc: "Hand-drawn maps of the Willamette and Columbia rivers from the eighteen-hundreds.", read: "A map of the Willamette, with the falls at Oregon City and the islands below Portland marked: Ross Island, Hardtack Island, Swan Island. Someone has pencilled a canoe beside Ross Island and written: HERONS. EAGLES. NOBODY ELSE." },
    ],
    finds: { easy: ["paper", "charcoal"], medium: ["spray_paint", "lighter"], hard: ["flashlight", "backpack"] },
  }),
  pdx(Z, 45.5229, -122.6738, {
    id: "pdx_old_town", name: "Old Town Chinatown", outdoor: true,
    desc: "Brick warehouses and cast-iron storefronts, older than anything else downtown. The Chinatown gate stands over NW Fourth, " +
      "its green tiles and bronze lions still proud. On a rooftop to the east, the big White Stag sign still shows its leaping deer, " +
      "though no neon has lit it in years. The Union Station clock tower rises to the north.",
    exits: [
      { dir: "southwest", to: "pdx_pioneer_square", desc: "toward the Square" },
      { dir: "north", to: "pdx_lan_su", desc: "the garden wall on Everett" },
      { dir: "northwest", to: "pdx_union_station", desc: "up Sixth toward the station" },
      { dir: "southeast", to: "pdx_skidmore", desc: "toward the market under the bridge" },
      { dir: "down", to: "pdx_tunnels", hidden: { dc: 12 }, desc: "a basement trapdoor behind a bar" },
    ],
    spawns: [
      { template: "raider", max: 1, respawnMinutes: 90 },
      { template: "rat_swarm", max: 1, respawnMinutes: 60 },
      { template: "pickpocket", max: 1, respawnMinutes: 180 },
    ],
    tags: ["loot:scrap", "loot:general"],
    scenery: [
      { name: "the Chinatown gate", keywords: ["gate", "lions", "tiles", "chinatown"], desc: "Five tiered roofs of green tile over red pillars, with two bronze lions guarding the street. Someone has hung red paper lanterns from it again." },
      { name: "the White Stag sign", keywords: ["sign", "stag", "deer", "white"], desc: "PORTLAND OREGON in big letters under the outline of a leaping stag. At Christmas, they say, its nose used to glow red." },
      { name: "the storefronts", keywords: ["storefronts", "warehouses", "bars", "shops"], desc: "Old bars and noodle shops behind cast-iron columns. Some are boarded; one has a trapdoor behind the bar, if you know to look." },
    ],
    views: {
      north: "The Union Station clock tower and its sign: GO BY TRAIN.",
      east: "The White Stag sign on its rooftop, and beyond it the Burnside Bridge.",
      ground: "Cracked sidewalk, old cobbles showing through, and a lot of broken glass.",
    },
    finds: { easy: ["scrap", "glass_shard", "rag"], medium: ["pipe", "matches", "duct_tape"], hard: ["crowbar", "lighter"] },
  }),
  pdx(Z, 45.5253, -122.6735, {
    id: "pdx_lan_su", name: "Lan Su Chinese Garden", outdoor: true, safe: true,
    desc: "A walled garden a whole block wide: covered walkways, carved stone, and a green lake in the middle with a teahouse " +
      "on its shore. Inside the walls the city goes quiet. A gardener tends the beds, which grow cabbages and herbs now " +
      "between the old plum trees.",
    exits: [{ dir: "south", to: "pdx_old_town", desc: "the moon gate onto Everett" }],
    tags: ["water", "wild"],
    scenery: [
      {
        name: "the gardener", keywords: ["gardener", "gardner", "keeper", "tender"],
        desc: "Mud to the elbows, sleeves rolled, a pruning knife on a cord around their neck.",
        talk: [
          "\"The walls kept the garden. The garden keeps us. Take what you need from the beds, not more.\"",
          "\"The lake's fine to drink if you boil it. The koi are not for eating. Ask me how I know.\"",
          "\"There used to be tea in the teahouse. Now there's mint. It's still tea.\"",
        ],
      },
      { name: "the lake", keywords: ["lake", "pond", "water", "koi"], desc: "Still green water, lilies, and the flash of an old koi under the zigzag bridge.",
        actions: [{ verbs: ["drink"], label: "Drink from the lake", text: "Cool, green and faintly of moss. You drink your fill.", room: "{name} kneels to drink from the lake.", thirst: 25 }] },
      { name: "the teahouse", keywords: ["teahouse", "tower", "tea"], desc: "A two-storey pavilion over the water, its upper windows open. There's mint tea on the brazier." },
      { name: "the beds", keywords: ["beds", "cabbages", "herbs", "plum", "trees"], desc: "Cabbage, bok choy, garlic and mint, in neat rows between the old flowering trees." },
    ],
    views: { view: "Rooflines, carved windows and the lake. You'd never know there was a dead city outside." },
    finds: { easy: ["wild_greens", "firewood"], medium: ["medicinal_herbs", "fishing_line"], hard: ["medicinal_herbs"] },
  }),
  pdx(Z, 45.5289, -122.6765, {
    id: "pdx_union_station", name: "Union Station", outdoor: true,
    desc: "A long red-brick station with a clock tower, its four faces stopped at different times. The sign on the tower still " +
      "reads GO BY TRAIN. Passenger cars sit at the platforms with curtains in their windows; people live in some of them. " +
      "Tracks run off north and the Steel Bridge crosses the river to the east. Far west, a road climbs into the forested hills.",
    exits: [
      { dir: "southeast", to: "pdx_old_town", desc: "down Sixth to Old Town" },
      { dir: "east", to: "pdx_steel_bridge", desc: "the tracks to the Steel Bridge" },
      { dir: "up", to: "pdx_clock_tower", kind: "climb", desc: "the clock tower ladder" },
      { dir: "west", to: "pdx_witch_castle", kind: "overland", overland: { hours: 1 }, desc: "NW Thurman and the long climb up Balch Creek" },
      { dir: "southwest", to: "pdx_tanner_springs", desc: "into the Pearl District" },
    ],
    spawns: [
      { template: "scavenger", max: 1, respawnMinutes: 90 },
      { template: "survivor", max: 1, respawnMinutes: 90 },
    ],
    tags: ["shelter", "loot:tools", "loot:supplies"],
    scenery: [
      { name: "the passenger cars", keywords: ["cars", "carriages", "train", "trains", "coaches"], desc: "Old silver coaches with homemade curtains, pots of herbs on the steps and laundry on lines between them." },
      { name: "the clock and its sign", keywords: ["clock", "faces", "sign", "tower"], desc: "Four clock faces, four different times; nobody agrees which one stopped first. Above them, the big letters GO BY TRAIN, dark. The ladder up the tower reaches the sign's wiring." },
    ],
    views: {
      up: "The clock tower and its sign: GO BY TRAIN. The letters are dark.",
      north: "Rail yards and the long green arch of the Fremont Bridge.",
      west: "The West Hills: Forest Park, dark green to the ridge.",
    },
    finds: { easy: ["pdx_transit_map", "scrap", "nails", "rag"], medium: ["oil_can", "rope", "pipe"], hard: ["crowbar", "backpack"] },
  }),
  pdx(Z, 45.5290, -122.6763, {
    id: "pdx_clock_tower", name: "Union Station Clock Tower", outdoor: true,
    desc: "A cramped platform behind the GO BY TRAIN sign, all rusted conduit and dead bulbs. The wind up here has teeth.",
    exits: [{ dir: "down", to: "pdx_union_station", kind: "climb" }],
    tags: ["loot:electronics"],
    scenery: [
      {
        name: "the GO BY TRAIN sign", keywords: ["sign", "letters", "neon", "bulbs", "wiring"],
        desc: "Six-foot letters on a steel frame. The wiring behind GO has been chewed through, and the rest looks like it only needs splicing.",
        states: [{ when: "sign=lit", desc: "GO BY TRAIN burns red over Old Town, run from a bank of salvaged batteries. You can see it from the bridges." }],
        actions: [
          { verbs: ["repair"], label: "Splice the sign's wiring", when: "!sign=lit", needs: { item: "wire", consume: true }, check: { stat: "wits", dc: 12, fail: "You splice and twist, but the circuit won't close. Something's still wrong." },
            text: "You strip the chewed wire back, splice in new, and close the box. With a buzz and a flicker, GO BY TRAIN lights red over the city.", room: "{name} fixes the wiring, and the GO BY TRAIN sign flickers to life.",
            set: { sign: "lit" }, worldFlag: "pdx_go_by_train_lit", xp: 25, shout: "Over Old Town, the GO BY TRAIN sign flickers on, red against the cloud." },
        ],
      },
    ],
    views: { view: "The rail yards, the river, the Steel Bridge's twin decks, and the city lights that aren't there any more." },
    finds: { easy: ["wire", "scrap"], medium: ["duct_tape", "wire"], hard: ["flashlight"] },
  }),
  pdx(Z, 45.5236, -122.6722, {
    id: "pdx_tunnels", name: "The Shanghai Tunnels", outdoor: false, dark: true,
    desc: "Brick passages under Old Town, linking basement to basement. The old stories say sailors were drugged in the bars above " +
      "and carried down here to the river. Whatever the truth, the tunnels are real: low, damp and full of things that skitter. " +
      "A passage runs east toward the waterfront.",
    exits: [
      { dir: "up", to: "pdx_old_town", desc: "the trapdoor into a bar" },
      { dir: "east", to: "pdx_skidmore", kind: "trail", desc: "a passage to a cellar hatch by the fountain" },
      { dir: "down", to: "pdx_lamp_room", desc: "worn steps, and lamplight under a hung carpet" },
    ],
    spawns: [{ template: "rat_swarm", max: 2, respawnMinutes: 45 }],
    tags: ["shelter", "loot:supplies", "loot:weapons"],
    scenery: [
      { name: "the cells", keywords: ["cells", "cell", "bars", "holding"], desc: "Little brick alcoves with iron bars, called 'holding cells' by the old tour guides. One holds a rusted bedframe; another, a stack of crates." },
      { name: "the crates", keywords: ["crates", "crate", "stash"], desc: "Somebody's stash, nailed shut and stencilled with a rusty anchor.",
        actions: [{ verbs: ["pry", "open"], label: "Pry open a crate", needs: { item: "pry" }, text: "The lid squeals off. Inside, wrapped in oilcloth: a box of 9mm rounds.", give: { template: "ammo_9mm", qty: 6 }, once: "area", every: 72 }] },
    ],
    views: { ground: "Packed earth, broken bottles, and old shoes. Lots of old shoes." },
    finds: { easy: ["rag", "glass_shard", "bone"], medium: ["knife", "matches", "rope"], hard: ["pistol", "lockpick"] },
  }),
  pdx(Z, 45.5224, -122.6722, {
    id: "pdx_lamp_room", place: "pdx_lamp_room", name: "The Lamp Room", outdoor: false, safe: true,
    desc: "A dry brick cellar behind a hung carpet, warm with the light of a dozen mismatched lamps. Shelves climb the walls, " +
      "and nothing on them matches anything else on them. Whoever comes in here lowers their voice without being asked.",
    exits: [{ dir: "up", to: "pdx_tunnels", desc: "past the carpet and up into the tunnels" }],
    spawns: [{ template: "pdx_fence", max: 1, respawnMinutes: 60 }],
    tags: ["shelter", "lit"],
    scenery: [
      { name: "the shelves", keywords: ["shelves", "shelf", "goods"], desc: "One boot. A trumpet. Eleven watches, all telling different times. A framed photograph of somebody else's family, dusted more often than the rest." },
      { name: "the lamps", keywords: ["lamps", "lamp", "lights"], desc: "Railway lamps, a child's night-light, a brass thing from a ship. Each has a paper tag with a name on it, and none of the names is the lamp-keeper's." },
      { name: "the house rule", keywords: ["rule", "sign", "notice"], desc: "A card pinned to a beam, in a careful hand.", read: "NOT IN HERE. NOT FROM EACH OTHER. NOT FROM ANYONE HUNGRY." },
    ],
    views: { ground: "Swept brick, and a rug that was once in a much better room." },
    finds: { easy: ["paper", "rag"], medium: ["matches"], hard: ["marker"] },
  }),
  pdx(Z, 45.5226, -122.6705, {
    id: "pdx_skidmore", name: "Skidmore Fountain Market", outdoor: true, safe: true,
    desc: "Under the west end of the Burnside Bridge, the old Saturday Market runs every day now: stalls of tarps and pallets, " +
      "selling fish, salvage, seedlings and rumours. In the middle, the Skidmore Fountain's two bronze maidens still hold up " +
      "their basin, and it still runs, fed by a hand pump. Traders shout over each other. A stair climbs to the bridge deck.",
    exits: [
      { dir: "northwest", to: "pdx_old_town", desc: "back into Old Town" },
      { dir: "south", to: "pdx_waterfront", desc: "along the seawall into Waterfront Park" },
      { dir: "up", to: "pdx_burnside_bridge", kind: "climb", desc: "the stair up to the bridge deck" },
      { dir: "down", to: "pdx_tunnels", hidden: { dc: 14 }, desc: "a cellar hatch behind a stall" },
    ],
    spawns: [
      { template: "scavenger", max: 2, respawnMinutes: 45 },
      { template: "survivor", max: 1, respawnMinutes: 60 },
    ],
    tags: ["hub", "fire", "water", "jobs"],
    scenery: [
      { name: "the Skidmore Fountain", keywords: ["fountain", "maidens", "basin", "pump"], desc: "Two bronze maidens holding a basin over a granite trough, built in the 1880s for 'horses, men and dogs.' The water is clean. People queue for it at dawn.",
        actions: [{ verbs: ["drink"], label: "Drink from the fountain", text: "You work the pump and drink. Clean, cold and tasting faintly of iron.", room: "{name} pumps a drink from the fountain.", thirst: 40 }] },
      { name: "the stalls", keywords: ["stalls", "stall", "market", "tarps", "pallets"], desc: "Smoked fish, bundles of copper wire, jars of honey from the eastside hives, seedlings in tin cans, and an old phone booth turned into a tea stand." },
      { name: "the bridge", keywords: ["bridge", "burnside", "underside"], desc: "The Burnside Bridge's steel underside keeps the rain off half the market." },
    ],
    views: { east: "The river, grey and fast, and the east bank's warehouses beyond.", up: "The Burnside Bridge's steel girders, dripping." },
    finds: { easy: ["scrap", "rag", "dollars"], medium: ["fish", "matches", "fishing_line"], hard: ["lighter"] },
  }),
  pdx(Z, 45.5230, -122.6675, {
    id: "pdx_burnside_bridge", name: "The Burnside Bridge", outdoor: true,
    desc: "A drawbridge over the Willamette, its two leaves locked down for good. Cars sit where they stopped, pushed to the rails " +
      "to leave a lane in the middle. The bridge operator's little towers stand empty at the midpoint. East, the bridge comes down " +
      "among the warehouses; the market is below to the west.",
    exits: [
      { dir: "down", to: "pdx_skidmore", kind: "climb", desc: "the stair down to the market" },
      { dir: "east", to: "pdx_burnside_skatepark", desc: "the east end of the bridge" },
    ],
    spawns: [{ template: "feral_dog", max: 1, respawnMinutes: 60 }],
    tags: ["loot:scrap", "water"],
    scenery: [
      { name: "the operator's tower", keywords: ["tower", "towers", "operator", "booth", "controls", "desk", "locker", "lockers", "crew locker"], desc: "A little Italianate tower with a peaked roof and windows on all sides. Inside, the control desk and a locker for the bridge crew.",
        actions: [{ verbs: ["search", "open"], label: "Search the bridge crew's locker", text: "Under a moth-eaten rain jacket you find a can of machine oil, still half full.", give: { template: "oil_can" }, once: "area", every: 48 }] },
      { name: "the cars", keywords: ["cars", "car", "wrecks"], desc: "Rusted hatchbacks and a city bus, pushed to the rails. Everything worth taking was taken long ago." },
    ],
    views: {
      view: "Upriver, the Morrison and Hawthorne bridges; downriver, the Steel Bridge and the Broadway. Mount Hood to the east if the clouds lift.",
      down: "Brown water, fast and cold, swirling round the piers.",
    },
    finds: { easy: ["scrap", "glass_shard"], medium: ["pipe", "duct_tape"], hard: ["fuel_can"] },
  }),
  pdx(Z, 45.5155, -122.6730, {
    id: "pdx_waterfront", name: "Tom McCall Waterfront Park", outdoor: true,
    desc: "A long lawn along the seawall, gone to meadow. Cherry trees still flower in spring along the Japanese American " +
      "Historical Plaza, where stones carved with poems stand in the grass. The Salmon Street Springs fountain is dry. " +
      "A rope ferry crosses the river to the Eastbank Esplanade; the Hawthorne Bridge climbs off to the south-east, and the path runs on south beneath it.",
    exits: [
      { dir: "north", to: "pdx_skidmore", desc: "north along the seawall to the market" },
      { dir: "west", to: "pdx_portlandia", desc: "up Main Street" },
      { dir: "south", to: "pdx_south_waterfront", kind: "trail", desc: "the riverside path under the Hawthorne Bridge" },
      { dir: "southeast", to: "pdx_hawthorne_bridge", desc: "up onto the Hawthorne Bridge" },
      { dir: "east", to: "pdx_esplanade", kind: "boat", desc: "the rope ferry across the river", fare: { template: "scrap", qty: 1 } },
    ],
    spawns: [
      { template: "rabbit", max: 2, respawnMinutes: 40, wildlife: { capacity: 5 } },
      { template: "heron", max: 1, respawnMinutes: 60, wildlife: { capacity: 3 } },
      { template: "coyote", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } },
    ],
    tags: ["water", "wild"],
    scenery: [
      { name: "the poem stones", keywords: ["stones", "poems", "plaza", "memorial"], desc: "Basalt stones carved with short poems, remembering Japanese American families sent to camps in the war.", read: "One stone reads: 'Military Area No. 1. Leaving my beloved Portland.' Another, newer, chalked beside it: 'We remember. We came back. We will again.'" },
      { name: "the ferry", keywords: ["ferry", "rope", "raft", "pontoon"], desc: "A raft of oil drums and decking on a rope strung to the east bank. One scrap a crossing, paid into a tin." },
      { name: "the cherry trees", keywords: ["cherry", "trees", "tree", "blossom"], desc: "A double row of old cherry trees, gnarled and still flowering in spring." },
    ],
    views: {
      east: "Across the river, the Eastbank Esplanade and the dead lanes of I-5 stacked above it. Mount Hood above everything.",
      south: "The Hawthorne Bridge's green lift towers, and beyond, the Tilikum Crossing's white cables.",
    },
    finds: { easy: ["firewood", "wild_greens", "murky_water"], medium: ["fishing_line", "feather"], hard: ["flint"] },
  }),
  pdx(Z, 45.5158, -122.6792, {
    id: "pdx_portlandia", name: "Portlandia", outdoor: true,
    desc: "Above the door of the Portland Building, a huge copper figure kneels on a ledge, one hand reaching down, a trident in the " +
      "other. She is the second-largest hammered copper statue in the country, and every scrapper in the city has looked at her " +
      "and done the sums. Nobody has dared. A ring of offerings lies on the steps below.",
    exits: [
      { dir: "north", to: "pdx_pioneer_square", desc: "up Fifth Avenue to the Square" },
      { dir: "east", to: "pdx_waterfront", desc: "down Main Street to the river" },
      { dir: "west", to: "pdx_park_blocks", desc: "toward the Park Blocks" },
    ],
    spawns: [{ template: "raider", max: 1, respawnMinutes: 120 }],
    tags: ["loot:scrap"],
    scenery: [
      { name: "Portlandia", keywords: ["portlandia", "statue", "copper", "trident", "lady"], desc: "Green-bronze with weather, three storeys tall even kneeling. Her reaching hand is just out of reach of a tall man on a ladder. Someone has tied ribbons to her trident." },
      { name: "the offerings", keywords: ["offerings", "steps", "ribbons", "candles"], desc: "Candle stubs, buttons, bottle caps, a child's drawing of her. People leave her things for luck." },
    ],
    views: { up: "Portlandia's face, calm and enormous, looking out over the street." },
    finds: { easy: ["scrap", "dollars"], medium: ["wire", "pipe"], hard: ["crowbar"] },
  }),
  pdx(Z, 45.5135, -122.6838, {
    id: "pdx_park_blocks", name: "South Park Blocks", outdoor: true,
    desc: "A long green strip of old elms down the middle of the university district, with statues of Lincoln and a Rough Rider " +
      "on horseback. The lawns are vegetable plots now, fenced with bedframes. On Saturdays the farmers' market still sets up " +
      "under the trees. West, the road climbs toward Goose Hollow and the hills.",
    exits: [
      { dir: "northeast", to: "pdx_pioneer_square", desc: "back toward the Square" },
      { dir: "east", to: "pdx_portlandia", desc: "toward the Portland Building" },
      { dir: "west", to: "pdx_vista_bridge", kind: "road", desc: "up Jefferson Street toward Goose Hollow" },
    ],
    spawns: [
      { template: "survivor", max: 1, respawnMinutes: 60 },
      { template: "rabbit", max: 2, respawnMinutes: 40, wildlife: { capacity: 5 } },
      { template: "coyote", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } },
    ],
    tags: ["wild"],
    scenery: [
      { name: "the elms", keywords: ["elms", "elm", "trees"], desc: "Huge old American elms, some of the last in the country. Their roots have heaved the paths." },
      { name: "the statues", keywords: ["statues", "statue", "lincoln", "roosevelt", "rider", "horse"], desc: "Lincoln, brooding, and Teddy Roosevelt on a rearing horse. Someone has put a gardening hat on Lincoln." },
      { name: "the plots", keywords: ["plots", "gardens", "beds", "vegetables", "bedframes", "potatoes", "potato"], desc: "Potatoes, kale, beans up poles. A hand-painted sign: TAKE ONE, PLANT ONE.",
        actions: [{ verbs: ["harvest", "dig", "take", "gather"], label: "Lift a potato and replant a sprouting piece", once: "area", every: 48,
          give: { template: "potato" }, text: "You lift a potato from the loose soil and replant a sprouting piece from the seed tray. Enough for one meal; leave the rest to grow.",
          repeatText: "This patch has been harvested recently. Leave the young plants to grow." }] },
    ],
    views: { west: "The road climbs into the West Hills, through Goose Hollow and under the high span of the Vista Bridge." },
    finds: { easy: ["wild_greens", "firewood", "grain", "potato"], medium: ["medicinal_herbs", "plank"], hard: ["shovel"] },
  }),
  pdx(Z, 45.5276, -122.6694, {
    id: "pdx_steel_bridge", name: "The Steel Bridge", outdoor: true,
    desc: "A double-decker lift bridge, rails on the lower deck and roadway above, with two steel towers to lift the middle. " +
      "The lower deck's narrow walkway hangs just over the water. The station is west; the Rose Quarter is east.",
    exits: [
      { dir: "west", to: "pdx_union_station", desc: "the tracks into Union Station" },
      { dir: "east", to: "pdx_rose_quarter", desc: "the east bank and the Rose Quarter" },
    ],
    spawns: [{ template: "raider", max: 1, respawnMinutes: 90 }],
    tags: ["loot:scrap", "water"],
    scenery: [{ name: "the lift towers", keywords: ["towers", "tower", "counterweights", "lift"], desc: "Two black steel towers, their counterweights hanging huge and still. Gulls nest on the cross-beams." }],
    views: { down: "The river runs close under the lower deck; you could almost touch it." },
    finds: { easy: ["scrap", "nails"], medium: ["pipe", "wire"], hard: ["crowbar"] },
  }),
];
