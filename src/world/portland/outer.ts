// The outer neighbourhoods: Northeast (Hollywood, the Grotto), Sauvie Island, and new corners of
// existing zones: Lone Fir Cemetery (Southeast), Kenton and St. Johns (North).
// Real places, years after the Collapse. See util.ts for how this data was made.

import type { AreaDef } from "../../engine/types";
import { pdx } from "./util";

const NE = "pdx_northeast";
const SAUVIE = "pdx_sauvie";

export const NORTHEAST: AreaDef[] = [
  pdx(NE, 45.5350, -122.6210, {
    id: "pdx_hollywood", name: "The Hollywood District", outdoor: true, safe: true,
    desc: "Where Sandy Boulevard cuts across the grid on the diagonal, a little main street grew up around a 1920s movie palace. " +
      "Now a barter market fills the old transit center, under the freeway. The theatre's ornate tower still rises over it all, " +
      "its marquee letters long fallen.",
    exits: [
      { dir: "south", to: "pdx_laurelhurst", desc: "south through the old houses to Laurelhurst Park" },
      { dir: "east", to: "pdx_grotto", kind: "overland", overland: { hours: 1 }, desc: "the long walk out Sandy Boulevard to the Grotto" },
      { dir: "in", to: "pdx_hollywood_theatre", kind: "door", desc: "the Hollywood Theatre's lobby doors" },
    ],
    spawns: [
      { template: "survivor", max: 2, respawnMinutes: 60 },
      { template: "scavenger", max: 1, respawnMinutes: 60 },
    ],
    tags: ["hub", "fire", "jobs", "loot:general"],
    scenery: [
      { name: "the barter market", keywords: ["market", "stalls", "transit", "freeway"], desc: "Tarps and folding tables under the freeway overpass: bike parts, seeds, batteries, knitting, jars of pickles. Everything costs scrap or a trade." },
      { name: "the theatre tower", keywords: ["tower", "theatre", "marquee", "palace"], desc: "An ornate terracotta tower over the theatre entrance, all scrolls and masks. The marquee frame below is empty." },
    ],
    views: { south: "Rooftops and the tall firs of Laurelhurst Park.", east: "Sandy Boulevard running out toward the airport and the mountain." },
    finds: { easy: ["rag", "paper", "pdx_bike_tube"], medium: ["canned_food", "matches", "pdx_transit_map"], hard: ["pdx_rain_shell", "backpack"] },
  }),
  pdx(NE, 45.5353, -122.6207, {
    id: "pdx_hollywood_theatre", name: "The Hollywood Theatre", outdoor: false, dark: true,
    desc: "A 1926 movie palace: gilded plaster, a domed ceiling with faded murals, rows of velvet seats gone grey with dust. " +
      "A narrow stair climbs to the projection booth. Something scuttles in the orchestra pit.",
    exits: [{ dir: "out", to: "pdx_hollywood", kind: "door", desc: "back out to the market" }],
    spawns: [{ template: "rat_swarm", max: 1, respawnMinutes: 90 }],
    tags: ["shelter", "loot:general"],
    scenery: [
      { name: "the projection booth", keywords: ["booth", "projector", "stair", "reels", "cans"], desc: "A cramped booth at the top of a steep stair, with two great carbon-arc projectors and a rack of empty film cans.",
        actions: [{ verbs: ["search", "take", "open"], label: "Search the film cans", text: "Most of the cans are empty, but one is heavy. Inside, a reel labelled 'THE GOONIES. REEL 1 OF 2'.", room: "{name} rummages through the film cans in the booth.", give: { template: "pdx_film_reel" }, once: "player", every: 48 }] },
      { name: "the domed ceiling", keywords: ["ceiling", "dome", "murals", "plaster"], desc: "Faded murals of gods and muses on the dome, cracked by damp. Pigeons nest in the plasterwork." },
      { name: "the seats", keywords: ["seats", "velvet", "rows", "pit"], desc: "Velvet seats, row after row, grey with dust. Someone's sleeping bag lies in row G, long abandoned." },
    ],
    finds: { easy: ["paper", "rag"], medium: ["pdx_record", "matches"], hard: ["pdx_vacuum_tube", "flashlight"] },
  }),
  pdx(NE, 45.5510, -122.5730, {
    id: "pdx_grotto", name: "The Grotto", outdoor: true, safe: true,
    desc: "A sanctuary garden at the foot of a basalt cliff: a cave carved into the rock holds a shrine, and paths wind among " +
      "ferns and old statuary. It is very quiet. A hand-cranked elevator climbs the cliff to the upper gardens. A keeper " +
      "tends the place and takes in anyone who needs rest.",
    exits: [
      { dir: "west", to: "pdx_hollywood", kind: "overland", overland: { hours: 1 }, desc: "back in along Sandy Boulevard to Hollywood" },
      { dir: "up", to: "pdx_grotto_cliff", kind: "climb", desc: "the elevator, or the long stair, up the cliff" },
    ],
    spawns: [{ template: "pdx_grotto_keeper", max: 1, respawnMinutes: 30 }],
    tags: ["shelter", "water"],
    scenery: [
      { name: "the cave shrine", keywords: ["cave", "shrine", "grotto", "statue"], desc: "A cave cut into the cliff, with a marble statue inside and rows of votive jars, some still lit by visitors." },
      { name: "the elevator crank", keywords: ["elevator", "crank", "winch"], desc: "The cliff elevator, its motor long dead, refitted with a hand crank. Ten minutes of cranking gets you up." },
      { name: "the spring", keywords: ["spring", "water", "basin", "font"], desc: "Spring water runs from the cliff into a stone basin.",
        actions: [{ verbs: ["drink"], label: "Drink from the spring", text: "Cold, clean spring water. You drink.", thirst: 35 }] },
    ],
    finds: { easy: ["wild_greens", "firewood"], medium: ["medicinal_herbs", "pdx_elderberry_syrup"], hard: ["pdx_salve"] },
  }),
  pdx(NE, 45.5515, -122.5725, {
    id: "pdx_grotto_cliff", name: "The Grotto's Upper Gardens", outdoor: true,
    desc: "Gardens on top of the cliff, among tall firs: a reflection pond, a meditation chapel walled in glass, and a " +
      "viewpoint over the Columbia valley. Beehives hum among the herb beds.",
    exits: [{ dir: "down", to: "pdx_grotto", kind: "climb", desc: "the elevator or the stair back down" }],
    tags: ["wild", "water"],
    scenery: [
      { name: "the chapel", keywords: ["chapel", "glass", "windows"], desc: "A small chapel with a wall of glass looking out over the valley. A bench, a candle, a view." },
      { name: "the pond", keywords: ["pond", "reflection", "water"], desc: "A still reflection pond with lilies. Frogs plop in as you come near." },
      { name: "the hives", keywords: ["hives", "beehives", "bees", "herbs"], desc: "Hives among the herb beds. The keeper's elderberry syrup needs honey, and these never make enough." },
    ],
    views: { view: "The Columbia valley, the airport, and Mount St. Helens to the north; Mount Hood to the east, very close.", north: "The airport's runways, the river, and Washington beyond." },
    finds: { easy: ["wild_greens", "medicinal_herbs"], medium: ["pdx_honey", "feather"], hard: ["pdx_seed_packet"] },
  }),
];

export const SAUVIE_ISLAND: AreaDef[] = [
  pdx(SAUVIE, 45.6295, -122.8125, {
    id: "pdx_sauvie_bridge", name: "The Sauvie Island Bridge", outdoor: true,
    desc: "A short arched bridge over the Multnomah Channel, the only road onto Sauvie Island. A hay wagon blocks half the " +
      "deck, and a hand-painted sign tells visitors the rules. Farm dogs bark from the far side.",
    exits: [
      { dir: "southeast", to: "pdx_st_johns_bridge", kind: "overland", overland: { hours: 2 }, desc: "Highway 30, south along the river to the St. Johns Bridge" },
      { dir: "north", to: "pdx_sauvie_farms", desc: "across the bridge onto the island and its farms" },
    ],
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 60 }],
    tags: ["water"],
    scenery: [
      { name: "the hand-painted sign", keywords: ["sign", "rules", "board"], desc: "A plywood sign nailed to the railing.", read: "SAUVIE ISLAND FARM CO-OP. TRADERS WELCOME. RAIDERS: WE REMEMBER. NO DOGS OFF LEADS (OURS EXCEPTED)." },
      { name: "the hay wagon", keywords: ["wagon", "hay", "barricade"], desc: "A hay wagon on its side across half the deck, with dents from something hitting it hard, once." },
      { name: "the Multnomah Channel", keywords: ["channel", "river", "water", "houseboats"], desc: "A slow green channel full of houseboats, some lived in, many sunk." },
    ],
    views: { north: "Flat farmland, barns and long rows of berry canes.", south: "The industrial river and the Linnton hills." },
    finds: { easy: ["murky_water", "firewood"], medium: ["fish", "fishing_line", "rope"], hard: ["pdx_harpoon"] },
  }),
  pdx(SAUVIE, 45.6480, -122.8050, {
    id: "pdx_sauvie_farms", name: "Sauvie Island Farms", outdoor: true, safe: true,
    desc: "Flat, rich farmland between the Columbia and the channel: barns, berry canes, orchards, and a pumpkin patch that " +
      "was for tourists and is now for eating. The co-op's farmer runs things from a red barn with a bell on its roof.",
    exits: [
      { dir: "south", to: "pdx_sauvie_bridge", desc: "back down to the bridge" },
      { dir: "north", to: "pdx_sauvie_lake", kind: "overland", overland: { hours: 1 }, desc: "the long dike road north to Sturgeon Lake" },
    ],
    spawns: [
      { template: "pdx_farmer", max: 1, respawnMinutes: 30 },
      { template: "survivor", max: 2, respawnMinutes: 60 },
      { template: "raccoon", max: 2, respawnMinutes: 60, wildlife: { capacity: 5 } },
      { template: "feral_chicken", max: 2, respawnMinutes: 60, wildlife: { capacity: 4 } },
    ],
    tags: ["hub", "fire", "jobs", "water", "loot:food"],
    scenery: [
      { name: "the u-pick field", keywords: ["field", "berries", "canes", "marionberries", "u-pick"], desc: "Long rows of marionberry canes, heavy with fruit in summer.",
        actions: [{ verbs: ["take", "search", "use"], label: "Pick marionberries", text: "You pick a handful of dark, sweet berries, and eat as many as you keep.", room: "{name} picks berries in the u-pick field.", give: { template: "pdx_marionberries" }, once: "player", every: 12 }] },
      { name: "the red barn", keywords: ["barn", "bell", "red barn"], desc: "A big red barn, the co-op's store and meeting hall, with a bell on the roof for meetings and alarms.",
        actions: [{ verbs: ["ring"], label: "Ring the barn bell", text: "The bell clangs out across the fields. Heads pop up from the rows.", room: "{name} rings the barn bell.", shout: "A farm bell rings out across Sauvie Island." }] },
      { name: "the orchards", keywords: ["orchards", "orchard", "apples", "trees", "hazelnuts"], desc: "Apple and hazelnut orchards, the trees old and gnarled. Cider apples go to the brewer in the Pearl." },
      { name: "the pumpkin patch", keywords: ["pumpkins", "patch", "pumpkin"], desc: "A field of pumpkins and squash. A hand-painted sign from before says HAYRIDES 10AM-6PM." },
    ],
    views: { view: "Fields and barns to the dikes, the Columbia beyond them, and Mount St. Helens to the north." },
    finds: { easy: ["wild_greens", "potato", "pdx_marionberries"], medium: ["grain", "egg", "pdx_hazelnuts"], hard: ["pdx_seed_packet", "shovel"] },
  }),
  pdx(SAUVIE, 45.7000, -122.8000, {
    id: "pdx_sauvie_lake", name: "Sturgeon Lake", outdoor: true,
    desc: "A wide shallow lake in the middle of the island, ringed by wetland and cottonwoods. Herons stalk the shallows, " +
      "geese by the thousand cover the water in winter, and a herd of elk grazes the meadows at dawn.",
    exits: [{ dir: "south", to: "pdx_sauvie_farms", kind: "overland", overland: { hours: 1 }, desc: "the dike road back to the farms" }],
    spawns: [
      { template: "elk", max: 2, respawnMinutes: 180, wildlife: { capacity: 5 } },
      { template: "heron", max: 1, respawnMinutes: 60, wildlife: { capacity: 3 } },
      { template: "beaver", max: 1, respawnMinutes: 120, wildlife: { capacity: 3 } },
      { template: "deer", max: 1, respawnMinutes: 120, wildlife: { capacity: 3 } },
    ],
    tags: ["wild", "water"],
    scenery: [
      { name: "the lake", keywords: ["lake", "shallows", "water", "wetland"], desc: "Shallow, brown, warm in summer. Good for fishing; not for drinking without boiling." },
      { name: "the geese", keywords: ["geese", "goose", "flock"], desc: "Snow geese and Canada geese by the thousand, rising all at once with a sound like applause." },
      { name: "the elk meadow", keywords: ["meadow", "elk", "herd", "tracks"], desc: "Trampled grass and deep tracks where the herd beds down. Take only what you need." },
    ],
    views: { view: "Flat wetland in every direction, and Mount St. Helens, close and white, to the north-east." },
    finds: { easy: ["murky_water", "firewood", "feather"], medium: ["fish", "egg", "medicinal_herbs"], hard: ["pdx_compound_bow"] },
  }),
];

export const NEIGHBOURHOODS: AreaDef[] = [
  pdx("pdx_southeast", 45.5180, -122.6440, {
    id: "pdx_lone_fir", name: "Lone Fir Cemetery", outdoor: true,
    desc: "The city's oldest cemetery, thirty acres of leaning headstones under huge old trees, with an iron gate and a lantern " +
      "on a post beside it. A caretaker keeps a ledger of every name. At night, grave robbers dig for rings.",
    exits: [
      { dir: "east", to: "pdx_laurelhurst", desc: "east along Stark Street to Laurelhurst Park" },
      { dir: "south", to: "pdx_ladds", desc: "south across Hawthorne into Ladd's Addition" },
    ],
    spawns: [
      { template: "pdx_caretaker", max: 1, respawnMinutes: 30 },
      { template: "raider", max: 2, respawnMinutes: 90 },
      { template: "raccoon", max: 1, respawnMinutes: 90, wildlife: { capacity: 2 } },
    ],
    tags: ["wild"],
    scenery: [
      { name: "the gate lantern", keywords: ["lantern", "gate", "post", "iron gate"], desc: "An iron lantern on a post by the gate, its glass smoked black.",
        actions: [{ verbs: ["light"], label: "Light the gate lantern", needs: { item: "ignite" }, text: "The wick catches and the lantern glows. Across the graves, shadows slip away toward the fence.", room: "{name} lights the lantern at the cemetery gate.", worldFlag: "pdx_lone_fir_lit", xp: 10, once: "area", every: 24 }] },
      { name: "the headstones", keywords: ["headstones", "graves", "stones", "tombs", "names"], desc: "Leaning headstones from the 1850s on: pioneers, sea captains, a governor, and fresh wooden markers in neat rows." },
      { name: "the open graves", keywords: ["holes", "dug", "robbed", "open graves"], desc: "Fresh holes, dug at night, the coffins smashed open. Someone was looking for rings." },
    ],
    finds: { easy: ["firewood", "wild_greens"], medium: ["bone", "medicinal_herbs", "shovel"], hard: ["dollars", "lighter"] },
  }),
  pdx("pdx_north", 45.5830, -122.6860, {
    id: "pdx_kenton", name: "Kenton", outdoor: true,
    desc: "A small, old main street on Denver Avenue, watched over by a thirty-foot statue of Paul Bunyan with his axe. Sparks " +
      "fly from an old machine shop, where a smith hammers blades. The street smells of coal smoke and hot iron.",
    exits: [
      { dir: "northeast", to: "pdx_vanport", desc: "north up Denver Avenue onto the Vanport floodplain" },
      { dir: "in", to: "pdx_kenton_forge", kind: "door", desc: "the machine shop, sparks flying" },
    ],
    spawns: [
      { template: "survivor", max: 1, respawnMinutes: 60 },
      { template: "feral_dog", max: 1, respawnMinutes: 90 },
    ],
    tags: ["loot:tools", "loot:scrap"],
    scenery: [
      { name: "Paul Bunyan", keywords: ["bunyan", "statue", "paul", "giant"], desc: "A thirty-foot Paul Bunyan from 1959, red-checked shirt, black beard, axe at his feet. Somebody keeps his paint fresh.",
        read: "A plaque at his feet: PAUL BUNYAN. KENTON, 1959. Below, painted: STILL STANDING." },
    ],
    views: { up: "Paul Bunyan's painted face, smiling down at the end of the world." },
    finds: { easy: ["scrap", "nails", "rag"], medium: ["pipe", "wire", "pdx_steel_shot"], hard: ["pdx_hatchet", "crowbar"] },
  }),
  pdx("pdx_north", 45.5832, -122.6858, {
    id: "pdx_kenton_forge", name: "The Kenton Forge", outdoor: false, safe: true,
    desc: "A machine shop turned smithy: a forge built from a brake drum, an anvil cut from railroad rail, racks of blades and " +
      "spearheads on the wall. It's hot as summer in here, whatever the weather.",
    exits: [{ dir: "out", to: "pdx_kenton", kind: "door", desc: "back out onto Denver Avenue" }],
    spawns: [{ template: "pdx_smith", max: 1, respawnMinutes: 30 }],
    tags: ["shelter", "fire"],
    scenery: [
      { name: "the forge", keywords: ["forge", "drum", "coals", "fire"], desc: "A brake-drum forge with a hair-dryer bellows, coals glowing white." },
      { name: "the anvil", keywords: ["anvil", "rail"], desc: "A length of railroad rail, ground flat on top: the anvil. Ringing marks all over it." },
      { name: "the blade racks", keywords: ["racks", "blades", "spearheads", "wall"], desc: "Machetes, hatchets, spearheads and arrowheads, all for sale. 'list' to see." },
    ],
    finds: { easy: ["scrap", "charcoal"], medium: ["nails", "pipe"], hard: ["pdx_rivet_hammer"] },
  }),
  pdx("pdx_north", 45.5900, -122.7530, {
    id: "pdx_st_johns_town", name: "St. Johns Town Center", outdoor: true,
    desc: "A little town within the city, at the north tip of the peninsula: brick storefronts around a plaza, a hardware store " +
      "with its doors chained, and a weekly market. The St. Johns Bridge's green towers rise over the roofs to the west.",
    exits: [{ dir: "west", to: "pdx_cathedral_park", desc: "down the hill to Cathedral Park" }],
    spawns: [
      { template: "survivor", max: 2, respawnMinutes: 60 },
      { template: "scavenger", max: 1, respawnMinutes: 60 },
    ],
    tags: ["fire", "jobs", "loot:tools", "loot:general"],
    scenery: [
      { name: "the plaza", keywords: ["plaza", "market", "stalls"], desc: "A brick plaza with a weekly market of tools, fish and preserves." },
      { name: "the hardware store", keywords: ["hardware", "store", "chains", "doors"], desc: "An old hardware store, doors chained, windows boarded. Someone's guarding what's left inside, carefully." },
    ],
    views: { west: "The St. Johns Bridge's gothic green towers, and Forest Park beyond the river." },
    finds: { easy: ["nails", "rag", "scrap"], medium: ["duct_tape", "rope", "pdx_bike_tube"], hard: ["pdx_fire_axe", "shovel"] },
  }),
];
