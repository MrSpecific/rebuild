// Washington, north from Portland to the Canadian line: the rooms. Ways between them are in ways.ts.
//
//   wa_clark      Vancouver and its fort, the I-205 bridge, Camas, Cape Horn, Ridgefield, Woodland
//   wa_cowlitz    Kalama, Longview and Kelso, St. Helens and Rainier on the Oregon bank, Castle Rock,
//                 Mount St. Helens (Silver Lake, Coldwater, Johnston Ridge, Cougar, Ape Cave), Toledo
//   wa_south_sound  Centralia, Olympia and the Capitol, the Nisqually delta, Lewis-McChord
//   wa_tacoma     Union Station, the Dome, the port, Point Defiance, the Narrows, Vashon
//   wa_seattle    Pike Place, Pioneer Square, the ferry dock, Seattle Center, Capitol Hill, Fremont,
//                 the locks, the university, SoDo, West Seattle, Sea-Tac, Northgate
//   wa_kitsap     Bainbridge, Bremerton and the mothball fleet, Port Orchard, Gig Harbor, Kingston
//   wa_north_sound  Edmonds, Everett, the Boeing plant, Mukilteo, Whidbey, Deception Pass,
//                 Anacortes, La Conner, the Skagit, Mount Vernon, Friday Harbor
//   wa_whatcom    Chuckanut Drive, Fairhaven, Bellingham, Ferndale, Glacier and Artist Point,
//                 Sumas, Blaine, the Peace Arch and the Canadians' line
//
// Real places, hand-written from general knowledge with approximate coordinates, as in portland/
// and gorge/. Not copied from any map.

import type { AreaDef, Scenery, Zone } from "../../engine/types";

export const NORTH_REGION = "puget";

const sc = (name: string, keywords: string[], desc: string, more: Partial<Scenery> = {}): Scenery => ({ name, keywords, desc, ...more });
const water = (name: string, keywords: string[], desc: string, text: string): Scenery =>
  ({ name, keywords, desc, actions: [{ verbs: ["drink"], label: `Drink from ${name}`, text, thirst: 30 }] });

const WILD = { easy: ["firewood", "wild_greens"], medium: ["medicinal_herbs", "feather"], hard: ["pale_mushrooms"] };
const TOWN = { easy: ["rag", "paper", "scrap"], medium: ["canned_food", "matches", "rope"], hard: ["bandage"] };
const SHORE = { easy: ["firewood", "feather"], medium: ["fish", "fish_hook"], hard: ["fishing_line"] };
const PORT = { easy: ["scrap", "rope"], medium: ["wire", "oil_can"], hard: ["paracord"] };
const TOWN_ENV = { buildingDensity: 0.4, treeCover: 0.25 };
const CITY_ENV = { buildingDensity: 0.75, treeCover: 0.1 };

type Room = Omit<AreaDef, "zone" | "region" | "coords" | "source" | "exits">;
const room = (zone: string, lat: number, lon: number, a: Room): AreaDef => ({ ...a, zone, region: NORTH_REGION, coords: { lat, lon }, source: "hand:north", exits: [] });
const indoor = (kind: "commercial" | "public" | "industrial" | "residential" | "vehicle", material: "wood" | "masonry" | "concrete" | "metal", floors = 1) =>
  ({ treeCover: 0, building: { kind, material, condition: "damaged" as const, floors } });

const C = "wa_clark", L = "wa_cowlitz", S = "wa_south_sound", T = "wa_tacoma", SEA = "wa_seattle", K = "wa_kitsap", N = "wa_north_sound", WH = "wa_whatcom";

export const NORTH_ZONES: Zone[] = [
  { id: C, name: "Vancouver and Clark County", hub: "wa_fort_vancouver", region: "pacific_northwest", coords: { lat: 45.6253, lon: -122.661 },
    desc: "Across the Columbia from Portland: Vancouver, walled and wary behind its militia, with farm country and wetlands spreading north and the Gorge opening to the east.",
    environment: { terrain: "plains", biome: "temperate_forest", treeCover: 0.4, buildingDensity: 0.2, waterCover: 0.15, elevationM: 40 } },
  { id: L, name: "Longview and Mount St. Helens", hub: "wa_longview", region: "pacific_northwest", coords: { lat: 46.1382, lon: -122.9382 },
    desc: "Mill towns where the Cowlitz meets the Columbia, and east of them the broken mountain, grey and steaming, with its blast zone still grey forty-odd years on.",
    environment: { terrain: "hills", biome: "temperate_forest", treeCover: 0.6, buildingDensity: 0.08, waterCover: 0.1, elevationM: 120 } },
  { id: S, name: "Olympia and the South Sound", hub: "wa_olympia_capitol", region: "pacific_northwest", coords: { lat: 47.0358, lon: -122.9048 },
    desc: "The state capital under its stone dome, the delta of the Nisqually, and the great army base the Continuity holds, all at the bottom of Puget Sound.",
    environment: { terrain: "plains", biome: "temperate_forest", treeCover: 0.55, buildingDensity: 0.15, waterCover: 0.2, elevationM: 30 } },
  { id: T, name: "Tacoma", hub: "wa_tacoma_station", region: "pacific_northwest", coords: { lat: 47.247, lon: -122.436 },
    desc: "A port city of cranes and copper domes on Commencement Bay, its docks held by the longshore crews, its parks and its great bridge looking out over the Narrows.",
    environment: { terrain: "hills", biome: "temperate_forest", treeCover: 0.3, buildingDensity: 0.5, waterCover: 0.3, elevationM: 40 } },
  { id: SEA, name: "Seattle", hub: "wa_pike_place", region: "pacific_northwest", coords: { lat: 47.6097, lon: -122.3422 },
    desc: "The big city on the Sound: the market, the towers, the Needle, the hills and lakes and canals, emptied out and filled up again by people who wouldn't leave.",
    environment: { terrain: "hills", biome: "temperate_forest", treeCover: 0.2, buildingDensity: 0.7, waterCover: 0.35, elevationM: 50 } },
  { id: K, name: "The Kitsap shore", hub: "wa_bremerton", region: "pacific_northwest", coords: { lat: 47.565, lon: -122.626 },
    desc: "Across the water from Seattle: island towns, the navy yard at Bremerton with its grey ships, and harbours reached by ferry, bridge or a long walk round.",
    environment: { terrain: "hills", biome: "temperate_forest", treeCover: 0.65, buildingDensity: 0.12, waterCover: 0.4, elevationM: 30 } },
  { id: N, name: "The North Sound", hub: "wa_everett", region: "pacific_northwest", coords: { lat: 47.979, lon: -122.202 },
    desc: "Everett and the biggest building in the world, the islands and their ferries, the tulip flats of the Skagit, and the bridge over Deception Pass.",
    environment: { terrain: "plains", biome: "temperate_forest", treeCover: 0.45, buildingDensity: 0.15, waterCover: 0.35, elevationM: 20 } },
  { id: WH, name: "Bellingham and the Line", hub: "wa_bellingham", region: "pacific_northwest", coords: { lat: 48.752, lon: -122.479 },
    desc: "The last towns before Canada: Bellingham on its bay, the cliffs of Chuckanut, Mount Baker white in the east, and at Blaine the Peace Arch, where the Canadians hold the line.",
    environment: { terrain: "hills", biome: "temperate_forest", treeCover: 0.55, buildingDensity: 0.12, waterCover: 0.25, elevationM: 40 } },
];

export const NORTH_AREAS: AreaDef[] = [
  // ======================= Vancouver and Clark County =======================
  room(C, 45.6225, -122.6705, {
    id: "wa_vancouver_waterfront", name: "Vancouver waterfront", outdoor: true,
    desc: "A wall of shipping containers closes off the north end of the Interstate Bridge, facing south across the river. Below it, the old waterfront park: a long pier, the stub of a cable-stayed walkway, and grass gone to hay, with Portland's towers small across the water.",
    spawns: [{ template: "pdx_militia", max: 2, respawnMinutes: 45 }],
    scenery: [
      sc("the container wall", ["wall", "containers", "wire", "barricade"], "The back of the militia's barricade: containers two high, a firing step of pallet wood, and a door the size of a person. From this side it looks less like a wall and more like a promise."),
      sc("the pier", ["pier", "walkway", "river"], "A long concrete pier over the Columbia, the stub of the old walkway rising off it like a ski jump. People fish from the end."),
    ],
    environment: TOWN_ENV, finds: SHORE,
  }),
  room(C, 45.6301, -122.6728, {
    id: "wa_vancouver_downtown", name: "Esther Short Park", outdoor: true,
    desc: "There's a bell tower with no bell in downtown Vancouver's square, and a Victorian bandstand. Round them is a market of tables and tarps where the militia lets farmers sell to townsfolk. Apartment blocks stand round it with their windows boarded and their balconies full of washing.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "pdx_militia", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the market tables", ["market", "tables", "tarps", "stalls"], "Eggs, potatoes, wool, honey, smoked fish, and a table of second-hand boots. Everybody here has a militia chit for their stall, pinned where you can see it."),
      sc("the bandstand", ["bandstand", "bell tower", "tower"], "A white bandstand and an empty bell tower. On Sundays the militia band plays in it, badly and with great feeling."),
    ],
    environment: CITY_ENV, finds: TOWN,
  }),
  room(C, 45.6253, -122.661, {
    id: "wa_fort_vancouver", name: "Fort Vancouver", outdoor: true, safe: true,
    desc: "The old Hudson's Bay stockade, rebuilt by historians and rebuilt again by the militia: a square of sharpened logs with a three-storey bastion at the corner and cannon that are mostly for show. Inside, gardens, a forge, and the Washington flag over the Chief Factor's house.",
    spawns: [{ template: "pdx_militia", max: 2, respawnMinutes: 45 }, { template: "survivor", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the stockade", ["stockade", "logs", "palisade", "wall"], "Twenty-foot logs, sharpened at the top, with a walkway behind for riflemen. It was built for tourists. It has since been tested."),
      sc("the gardens", ["gardens", "garden", "beds", "vegetables"], "The fort's kitchen gardens, as they were in 1845 and are again: beans, cabbages, onions, potatoes, in long tidy beds."),
      sc("the forge", ["forge", "blacksmith", "anvil"], "A working blacksmith's shop, its fire kept in day and night. Hinges, nails, hooks, and lately a great many arrowheads."),
    ],
    tags: ["hub"], finds: TOWN,
  }),
  room(C, 45.6256, -122.6605, {
    id: "wa_chief_factors_house", name: "The Chief Factor's House", outdoor: false, safe: true,
    desc: "A white clapboard house with a long veranda, the militia's headquarters: a parlour turned into a war room, a table covered in hand-drawn plans of the bridges, and a woodstove that never goes out. The captain works at the dining table.",
    environment: indoor("public", "wood", 2),
    spawns: [{ template: "wa_militia_captain", max: 1, respawnMinutes: 30 }],
    scenery: [
      sc("the war room table", ["table", "plans", "bridges", "drawings"], "Pencil plans of the Interstate Bridge and the I-205 bridge, every sentry post marked, every container numbered."),
      { ...sc("the woodstove", ["woodstove", "stove", "fire"], "A cast-iron stove with a kettle on it and four pairs of wet socks drying on the rail. The fire is kept lit; a clear plate beside the kettle is available for cooking."), cooking: true },
    ],
    finds: TOWN,
  }),
  room(C, 45.6292, -122.6645, {
    id: "wa_officers_row", name: "Officers Row", outdoor: true,
    desc: "Huge old maples meet over the avenue, and grand Victorian houses stand back behind them in a row, built for army officers in the 1800s. The militia's families live in them now, a household to every floor, and the lawns are vegetable plots. Grant's house is at the end, with a chicken run on the porch.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "feral_chicken", max: 2, respawnMinutes: 240 }],
    scenery: [
      sc("the houses", ["houses", "porches", "victorians", "grant's house"], "Big painted houses with wraparound porches, smoke from every chimney and washing on every rail."),
      sc("the maples", ["maples", "trees", "leaves"], "Maples older than the state, their roots heaving up the sidewalk."),
    ],
    environment: TOWN_ENV, finds: { easy: ["firewood", "egg"], medium: ["rope", "canned_food"], hard: ["wool_sweater"] },
  }),
  room(C, 45.5925, -122.5505, {
    id: "wa_glenn_jackson", name: "The I-205 bridge", outdoor: true,
    desc: "Two long flat decks of concrete stride across the Columbia on tall piers, with the river far below and Government Island green in the middle. This is the Glenn Jackson Bridge. The militia keeps a lighter post here than on the old bridge, and people who'd rather not be counted come this way.",
    spawns: [{ template: "pdx_militia", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the decks", ["deck", "decks", "lanes", "cars"], "Eight lanes of concrete, a few dead cars pushed into a chicane, and the wind coming hard down the river."),
      sc("Government Island", ["island", "government island", "river"], "A long wooded island in the river below, cattle grazing on it again, swum out there by somebody determined."),
    ],
    views: { down: "The Columbia, a very long way down, moving fast round the piers." },
    finds: { easy: ["scrap", "rag"], medium: ["fuel_can", "wire"], hard: ["dollars"] },
  }),
  room(C, 45.7100, -122.6560, {
    id: "wa_salmon_creek", name: "Salmon Creek interchange", outdoor: true,
    desc: "Where I-5 and I-205 meet north of Vancouver in a knot of ramps and sound walls. The creek runs under it through a strip of woods and wetland, and a cluster of fast-food buildings has become a roadhouse for travellers going north.",
    spawns: [{ template: "scavenger", max: 1, respawnMinutes: 90 }, { template: "survivor", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the ramps", ["ramps", "interchange", "overpass", "freeway"], "Flyover ramps curling over each other, grass on the shoulders taller than a car."),
      sc("the roadhouse", ["roadhouse", "fast food", "buildings"], "A drive-through with the drive blocked up and a stovepipe through the roof. Soup, a bunk, news from up the road."),
    ],
    finds: { easy: ["scrap", "paper"], medium: ["canned_food", "fuel_can"], hard: ["water_bottle"] },
  }),
  room(C, 45.5871, -122.399, {
    id: "wa_camas", name: "Camas", outdoor: true,
    desc: "The mill's stacks still stand over Camas's main street, though nothing has come out of them for years. Its yards are full of rolls of paper nobody will ever print on. Camas trades paper to the whole river: wrapping, writing, rolling, and for the outhouse.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the paper mill", ["mill", "stacks", "paper", "rolls"], "A sprawl of sheds and stacks, and rolls of paper taller than a person stacked in the yards like hay bales."),
      sc("the main street", ["main street", "street", "shops"], "A small-town main street of brick shops, a theatre with its letters half gone, a café open."),
    ],
    environment: TOWN_ENV, finds: { easy: ["paper", "rag"], medium: ["paper", "matches"], hard: ["book"] },
  }),
  room(C, 45.5955, -122.196, {
    id: "wa_cape_horn", name: "Cape Horn", outdoor: true,
    desc: "Highway 14 runs along the top of a basalt cliff here, the Columbia hundreds of feet below and the whole western Gorge laid out east. A pull-out with a stone wall makes a natural camp for people walking the Washington side.",
    scenery: [
      sc("the cliff", ["cliff", "edge", "wall", "basalt"], "A sheer drop to the river, a low stone wall, and nothing else between you and it."),
      sc("the view", ["view", "gorge", "river", "east"], "East, the Gorge: Crown Point's Vista House tiny on its rock across the water, and the cliffs going on and on."),
    ],
    views: { south: "Across the river, Crown Point and its little domed house." },
    finds: WILD,
  }),
  room(C, 45.8155, -122.7425, {
    id: "wa_ridgefield", name: "Ridgefield refuge", outdoor: true,
    desc: "Wetlands, oak groves and grassy islands along the Columbia, loud with geese, and in the middle of it a cedar plankhouse built in the old way. A Chinook family has kept it as a waystation, and boats put in at its landing from across the river.",
    spawns: [{ template: "heron", max: 1, respawnMinutes: 180 }, { template: "deer", max: 1, respawnMinutes: 240 }, { template: "beaver", max: 1, respawnMinutes: 360 }],
    scenery: [
      sc("the plankhouse", ["plankhouse", "cedar", "house", "longhouse"], "A long cedar house of split planks, smoke rising through the roof boards, a canoe drawn up outside."),
      sc("the wetlands", ["wetlands", "marsh", "geese", "ponds"], "Ponds and sloughs and grass, geese in thousands, and herons standing in the shallows like grey posts."),
      water("the slough", ["slough", "water", "landing"], "A slow green slough by the landing.", "Muddy, cold, and it'll do."),
    ],
    finds: SHORE,
  }),
  room(C, 45.9046, -122.744, {
    id: "wa_woodland", name: "Woodland", outdoor: true,
    desc: "Fields of bulbs and berries fill the flats where the Lewis River comes down to the Columbia at Woodland. In May people still walk out from Vancouver to see the old lilac garden. The road east up the Lewis climbs toward the mountain.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "feral_chicken", max: 1, respawnMinutes: 240 }],
    scenery: [
      sc("the lilac garden", ["lilacs", "garden", "lilac garden"], "An old farmhouse in a garden of lilacs, dozens of kinds, kept by somebody who thinks it matters. It does."),
      sc("the fields", ["fields", "bulbs", "berries", "tulips"], "Rows of berries and bulb beds, people working them in hats."),
    ],
    environment: TOWN_ENV, finds: { easy: ["wild_greens", "egg"], medium: ["potato", "apple"], hard: ["pdx_honey"] },
  }),

  // ======================= Longview and Mount St. Helens =======================
  room(L, 46.0084, -122.844, {
    id: "wa_kalama", name: "Kalama", outdoor: true,
    desc: "Kalama's grain terminal is bigger than Kalama, its silos and conveyors standing out over the river. In the park is a totem pole that used to be the tallest in the world. Barges still tie up here, and the terminal's crew trades grain up and down the river.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the grain terminal", ["terminal", "silos", "conveyors", "grain"], "Concrete silos and long conveyor arms reaching out over the river. Some of it still turns, by hand."),
      sc("the totem pole", ["totem", "totem pole", "pole"], "A carved cedar pole as tall as a ten-storey building, weathered silver."),
    ],
    environment: TOWN_ENV, finds: { easy: ["grain", "scrap"], medium: ["rope", "grain"], hard: ["oil_can"] },
  }),
  room(L, 46.1382, -122.9382, {
    id: "wa_longview", name: "Longview civic center", outdoor: true, safe: true,
    desc: "Longview was drawn with a ruler in the 1920s, and everything still faces the grand green in the middle: the library, the hotel, the churches. Over one street the squirrels still have their rope bridge, the Nutty Narrows, and the town has quietly taken charge of keeping it.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "wa_longview_mayor", max: 1, respawnMinutes: 30 }],
    scenery: [
      sc("the civic green", ["green", "civic center", "lawn", "park"], "A big oval of grass with the library at one end, children playing on it and sheep keeping it short."),
      sc("the Nutty Narrows", ["bridge", "squirrel bridge", "nutty narrows", "squirrels"], "A little rope-and-wire bridge high over the street, for squirrels. A squirrel is on it. It's been repaired recently, with care."),
      sc("Lake Sacajawea", ["lake", "sacajawea", "ducks"], "A long thin lake through the middle of town, ducks on it, people fishing."),
    ],
    tags: ["hub"], environment: TOWN_ENV, finds: TOWN,
  }),
  room(L, 46.1100, -122.968, {
    id: "wa_longview_port", name: "Longview mills and port", outdoor: true,
    desc: "A shore of sawmills, pulp mills and log yards, the logs still stacked high where the last trucks left them. Ships rust at the berths. Somebody's got one of the mills cutting boards again with a steam engine, and the noise carries for miles.",
    spawns: [{ template: "scavenger", max: 2, respawnMinutes: 90 }],
    scenery: [
      sc("the log yards", ["logs", "log yard", "yards"], "Logs stacked three storeys high in long ranks, grey and checked with weather."),
      sc("the steam engine", ["engine", "steam engine", "mill", "saw"], "An old steam engine in a shed, belts to a big saw, three people stoking it."),
    ],
    finds: { easy: ["firewood", "scrap"], medium: ["nails", "wire"], hard: ["oil_can"] },
  }),
  room(L, 46.1060, -122.962, {
    id: "wa_lewis_clark_bridge", name: "The Lewis and Clark Bridge", outdoor: true,
    desc: "The road goes up like a ramp into the sky, over the Columbia from Longview to Rainier on the Oregon side, on a steel cantilever bridge high enough for ships to pass under. The deck is narrow, the rail is low, and the wind across it can stop you dead.",
    scenery: [
      sc("the steel span", ["span", "bridge", "steel", "truss"], "Green-painted steel, rivets as big as a fist, and the deck rising steeply to the middle."),
      sc("the river", ["river", "columbia", "ships"], "The river far below, a ship rusting at anchor in it."),
    ],
    views: { down: "The Columbia, two hundred feet down, and the mills of Longview along the shore." },
    finds: { easy: ["scrap"], medium: ["wire"], hard: ["dollars"] },
  }),
  room(L, 46.0890, -122.938, {
    id: "or_rainier", name: "Rainier, Oregon", outdoor: true,
    desc: "Rainier is squeezed in between the river and the hills, with the end of the bridge coming down on top of it. There's a riverfront park, a row of old shops, and to the south, standing over everything, the cooling tower of the dead Trojan nuclear plant.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the shops", ["shops", "street", "storefronts"], "Brick storefronts on a street that climbs the hill, a few open."),
      sc("the cooling tower stump", ["tower", "cooling tower", "trojan", "plant"], "Where the cooling tower stood until they blew it up, a long time ago. People still call the place the Tower, and steer round it."),
    ],
    environment: TOWN_ENV, finds: TOWN,
  }),
  room(L, 45.8640, -122.806, {
    id: "or_st_helens", name: "St. Helens, Oregon", outdoor: true,
    desc: "The grey stone courthouse at St. Helens faces the water, not the town, and looks straight across at the Washington shore. The marina is a fleet of fishing boats again, and the town sells smoked salmon to anyone walking the river road.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the courthouse", ["courthouse", "stone", "columns"], "A grey stone courthouse with columns, looking out over the river like it's waiting for something."),
      sc("the marina", ["marina", "boats", "fishing boats", "docks"], "Wooden docks crowded with fishing boats, nets drying, smokehouses behind."),
    ],
    environment: TOWN_ENV, finds: { easy: ["rag", "rope"], medium: ["fish", "pdx_smoked_salmon"], hard: ["fishing_line"] },
  }),
  room(L, 46.1468, -122.908, {
    id: "wa_kelso", name: "Kelso", outdoor: true,
    desc: "Longview's older, rougher neighbour across the Cowlitz, where I-5 comes through. The truck stops and the mall by the freeway are a market town now, and not everybody at the market is a friend.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "raider", max: 1, respawnMinutes: 120 }],
    scenery: [
      sc("the truck stop", ["truck stop", "trucks", "pumps", "diesel"], "A truck stop with a dozen rigs parked for good, living quarters in every sleeper cab."),
      sc("the Cowlitz", ["river", "cowlitz", "levee"], "The Cowlitz River behind its levee, grey with ash silt even now."),
    ],
    environment: TOWN_ENV, finds: { easy: ["scrap", "rag"], medium: ["fuel_can", "canned_food"], hard: ["ammo_22lr"] },
  }),
  room(L, 46.2751, -122.9076, {
    id: "wa_castle_rock", name: "Castle Rock", outdoor: true,
    desc: "A wooded rock stands over Castle Rock where the Spirit Lake Highway leaves I-5 for the mountain. The streets run round it to the Cowlitz. An old exhibit hall about the eruption has become a trading post for anybody going up, full of ash jewellery and warnings.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the rock", ["rock", "castle rock", "hill"], "A steep wooded knob of rock behind the town, which is where the name comes from."),
      sc("the trading post", ["trading post", "exhibit hall", "ash jewellery"], "A low building full of the eruption: photographs, ash in jars, and a long shelf of things for sale."),
    ],
    environment: TOWN_ENV, finds: TOWN,
  }),
  room(L, 46.2958, -122.822, {
    id: "wa_silver_lake", name: "Silver Lake", outdoor: true,
    desc: "Reeds and lily pads have covered half of Silver Lake, and the far shore has given up and become marsh. The old volcano visitor centre stands on the near bank. On a clear day Mount St. Helens shows at the end of the valley, flat-topped and grey.",
    spawns: [{ template: "heron", max: 1, respawnMinutes: 180 }, { template: "beaver", max: 1, respawnMinutes: 360 }],
    scenery: [
      water("the lake", ["lake", "silver lake", "reeds", "water"], "Shallow and reedy, frogs everywhere.", "Warm and weedy. You'd want to boil it, really."),
      sc("the visitor centre", ["visitor centre", "visitor center", "building", "models"], "A wooden building with a model of the mountain inside, before and after. People stand in front of the after for a long time."),
    ],
    finds: SHORE,
  }),
  room(L, 46.2880, -122.265, {
    id: "wa_coldwater_lake", name: "Coldwater Lake", outdoor: true,
    desc: "Before 1980 this lake wasn't here. The eruption's landslide dammed a creek, and the creek did the rest. Its water is clear and blue between bare grey hills where the trees are only now coming back. Everything here is young, and everything here is quiet.",
    spawns: [{ template: "elk", max: 2, respawnMinutes: 240 }],
    scenery: [
      water("the lake", ["lake", "coldwater", "water"], "Clear blue water over grey stones.", "Cold, clean, and tasting faintly of stone."),
      sc("the hummocks", ["hummocks", "hills", "landslide", "debris"], "Grey hills of landslide debris, scattered with boulders the size of houses and young alders."),
    ],
    finds: WILD,
  }),
  room(L, 46.2770, -122.217, {
    id: "wa_johnston_ridge", name: "Johnston Ridge", outdoor: true, height: 30,
    desc: "The ridge looks straight into the crater of Mount St. Helens, five miles off. The mountain's open side is a vast grey amphitheatre with a lava dome steaming inside it. The old observatory is roofless now. From here you can see half of southern Washington, and a long way into everybody's business.",
    spawns: [{ template: "elk", max: 1, respawnMinutes: 240 }],
    scenery: [
      sc("the crater", ["crater", "mountain", "st. helens", "dome", "steam"], "The mountain's blown-out side, a crater a mile wide, steam rising from the dome inside. It's very big and very close."),
      sc("the observatory", ["observatory", "building", "ruins"], "A low concrete observatory dug into the ridge, its windows long gone, wind moaning through it."),
    ],
    views: { south: "Mount St. Helens fills the south: the crater, the dome, the steam." },
    finds: { easy: ["feather"], medium: ["medicinal_herbs"], hard: ["headlamp"] },
  }),
  room(L, 46.0520, -122.301, {
    id: "wa_cougar", name: "Cougar", outdoor: true,
    desc: "The road up the Lewis River ends, more or less, at Cougar: a handful of cabins, a store and a tavern on Yale Lake at the south foot of the mountain. Climbers and loggers used to stop here. People still do, and the tavern still has a fire.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 60 }, { template: "black_bear", max: 1, respawnMinutes: 360 }],
    scenery: [
      sc("the tavern", ["tavern", "bar", "fire"], "A log tavern with a mounted elk head and a fire, the only lit windows for miles."),
      water("Yale Lake", ["lake", "yale lake", "water", "reservoir"], "A long reservoir in the trees.", "Cold reservoir water. Fine."),
    ],
    environment: TOWN_ENV, finds: { easy: ["firewood", "rag"], medium: ["canned_food", "fish"], hard: ["zippo_lighter"] },
  }),
  room(L, 46.1080, -122.212, {
    id: "wa_ape_cave", name: "Ape Cave", outdoor: false, dark: true,
    desc: "The lava ran out of this tunnel and left it empty, two miles long and round as a subway. Its walls are glazed black, and its floor is rough with frozen ropes of lava. It's cold and pitch dark, and it goes on and on. People have hidden things down here, and some of them didn't come back for them.",
    environment: { treeCover: 0 },
    scenery: [
      sc("the lava walls", ["walls", "lava", "tube", "ceiling"], "Black walls glazed like pottery, with ledges where the flow dropped and set."),
      sc("the meatball", ["meatball", "boulder", "rock"], "A round boulder wedged in the ceiling of the tube, stuck there when the lava stopped."),
    ],
    finds: { easy: ["scrap"], medium: ["lamp_oil", "bandage"], hard: ["led_flashlight"] },
  }),
  room(L, 46.4398, -122.8468, {
    id: "wa_toledo", name: "Toledo", outdoor: true,
    desc: "Whatever Toledo needs deciding gets decided at the grange. The town sits on a bend of the Cowlitz in hilly farm country, with a prairie of camas and oak and a cheese plant on the highway. Ten miles of I-5 here belong to nobody, and the grange posts riders on it.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the cheese plant", ["cheese plant", "cheese", "dairy"], "A low white dairy by the highway, cows outside, cheese inside. Barter only."),
      sc("the prairie", ["prairie", "oaks", "camas", "fields"], "Open grass and white oaks, and in spring the blue of camas flowers."),
    ],
    environment: TOWN_ENV, finds: { easy: ["egg", "wild_greens"], medium: ["potato", "canned_food"], hard: ["pdx_honey"] },
  }),

  // ======================= Olympia and the South Sound =======================
  room(S, 46.7162, -122.9543, {
    id: "wa_centralia", name: "Centralia", outdoor: true,
    desc: "The railroad runs right through the middle of Centralia, past murals and old brick hotels, halfway between Portland and Seattle. Trains don't run, but people walk the tracks, and Centralia feeds them.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the murals", ["murals", "walls", "paintings"], "Murals on every brick wall: loggers, trains, the town's history in faded paint."),
      sc("the tracks", ["tracks", "railroad", "rails", "depot"], "The main line through town, rails rusty, the depot a soup kitchen."),
    ],
    environment: TOWN_ENV, finds: TOWN,
  }),
  room(S, 47.0358, -122.9048, {
    id: "wa_olympia_capitol", name: "The Capitol campus", outdoor: true, safe: true,
    desc: "The Capitol's great stone dome stands on its hill over the bottom of the Sound, with lawns and memorials round it and the old government buildings in a ring. Whoever runs Olympia now runs it from here, by meetings, which take a long time.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }],
    scenery: [
      sc("the Legislative Building", ["capitol", "legislative building", "dome", "columns", "steps"], "A huge temple of grey sandstone, its dome one of the tallest of its kind in the world. The doors are open; the meetings are inside."),
      sc("the lawns", ["lawns", "lawn", "memorials", "cherry trees"], "Lawns gone to vegetable beds round the memorials, cherry trees in rows."),
    ],
    tags: ["hub"], environment: TOWN_ENV, finds: TOWN,
  }),
  room(S, 47.0360, -122.905, {
    id: "wa_capitol_rotunda", name: "Under the Capitol dome", outdoor: false, safe: true,
    desc: "A chandelier hangs like a falling star down the middle of the rotunda, over marble and bronze. Benches have been dragged in, and the Olympia assembly sits here in a ring, arguing, voting and arguing about the vote.",
    environment: indoor("public", "masonry", 4),
    scenery: [
      sc("the chandelier", ["chandelier", "dome", "ceiling"], "Five tons of bronze and glass hanging on a chain from the top of the dome. Nobody sits directly under it."),
      sc("the assembly", ["assembly", "benches", "ring", "meeting"], "A ring of benches, half full, everyone with a view."),
    ],
    finds: { easy: ["paper"], medium: ["book", "note"], hard: ["dollars"] },
  }),
  room(S, 47.0362, -122.905, {
    id: "wa_capitol_dome", name: "The Capitol dome gallery", outdoor: true, height: 25,
    desc: "The town is a long way down. A narrow walk goes round the outside of the Capitol dome, with a stone rail to hold. The whole south Sound spreads out below: the inlets, the islands, the smoke of Olympia, and on a clear day the Olympics white to the north-west and Rainier huge to the east.",
    scenery: [
      sc("the view", ["view", "sound", "inlets", "rainier", "olympics"], "Water and forest in every direction, Rainier like a cloud that doesn't move."),
      sc("the railing", ["railing", "rail", "gallery"], "A bronze rail, green with age, and a long drop on the other side."),
    ],
    finds: { easy: ["feather"], medium: ["paper"], hard: ["dollars"] },
  }),
  room(S, 47.0475, -122.903, {
    id: "wa_olympia_market", name: "Percival Landing", outdoor: true,
    desc: "Olympia's waterfront boardwalk along the head of Budd Inlet, its farmers' market under a long timber roof, oyster boats tied up alongside. The water's still good here for shellfish, and the market smells of smoke and salt.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 45 }, { template: "heron", max: 1, respawnMinutes: 180 }],
    scenery: [
      sc("the market hall", ["market", "hall", "stalls", "oysters"], "A long open-sided market, oysters by the bucket, bread, cheese, wool."),
      sc("the boardwalk", ["boardwalk", "landing", "inlet", "boats"], "Planks along the water, oyster boats moored, gulls on every post."),
    ],
    environment: TOWN_ENV, finds: { easy: ["rag", "feather"], medium: ["fish", "canned_food"], hard: ["fishing_line"] },
  }),
  room(S, 47.0730, -122.713, {
    id: "wa_nisqually", name: "The Nisqually delta", outdoor: true,
    desc: "Where the Nisqually River meets the Sound, a mile of tideflats and salt marsh crossed by a long boardwalk out to the water. Eagles sit in the cottonwoods. The Nisqually tribe fishes the river and watches the freeway, and the freeway minds its manners here.",
    spawns: [{ template: "heron", max: 1, respawnMinutes: 180 }, { template: "deer", max: 1, respawnMinutes: 240 }],
    scenery: [
      sc("the boardwalk", ["boardwalk", "walk", "planks"], "A boardwalk running out over the marsh for a mile, ending in a shelter at the open water."),
      sc("the tideflats", ["tideflats", "mud", "marsh", "flats"], "Grey mud and channels, birds everywhere, the tide coming in fast."),
    ],
    finds: SHORE,
  }),
  room(S, 47.0860, -122.58, {
    id: "wa_jblm_gate", name: "Lewis-McChord main gate", outdoor: true,
    desc: "The main gate of the great army base, still manned: concrete barriers, a sandbagged booth, a flag on the pole, and a queue of people with papers in their hands. Beyond it the barracks go on for miles. The Continuity's northern garrison holds this ground, and it holds it properly.",
    spawns: [{ template: "cont_regular", max: 3, respawnMinutes: 45 }, { template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the gate", ["gate", "barriers", "booth", "sandbags"], "Concrete barriers in a chicane, a booth with sandbags round it, and a soldier with a clipboard under a sign that says BE PREPARED TO SHOW CARD.", { read: "BE PREPARED TO SHOW CARD. NO WEAPONS BEYOND THIS POINT EXCEPT AS AUTHORIZED. REGISTRATION 0600-1200 DAILY. YOU ARE NOT FORGOTTEN." }),
      sc("the queue", ["queue", "line", "papers"], "Thirty people in a patient line, holding papers. Some have been coming every day for weeks."),
    ],
    finds: { easy: ["paper", "scrap"], medium: ["ration_pack", "bandage"], hard: ["first_aid_kit"] },
  }),
  room(S, 47.0950, -122.565, {
    id: "wa_jblm_garrison", name: "The garrison headquarters", outdoor: false,
    desc: "Framed photographs line the hallways of the garrison headquarters, and most of the units in them no longer exist. The floors are polished, and there's a flag in every room of this low brick building. The garrison runs on paper: forms in triplicate, rosters on clipboards, and a sergeant who knows every name.",
    environment: indoor("public", "masonry", 2),
    spawns: [{ template: "wa_garrison_sergeant", max: 1, respawnMinutes: 30 }, { template: "cont_regular", max: 1, respawnMinutes: 45 }],
    scenery: [
      sc("the photographs", ["photographs", "photos", "frames", "units"], "Battalion photographs going back eighty years, rows of faces under unit crests."),
      sc("the rosters", ["rosters", "forms", "paper", "files"], "Filing cabinets, open trays of forms, and a wall of rosters in pencil, rubbed out and rewritten."),
    ],
    finds: { easy: ["paper"], medium: ["note", "ration_pack"], hard: ["battery_cells"] },
  }),
  room(S, 47.1380, -122.476, {
    id: "wa_mcchord_field", name: "McChord Field", outdoor: true,
    desc: "An airfield of grey concrete, huge cargo planes parked on the apron with their tails up like whales, and a control tower still lit at night. Two of the planes are being kept ready for something. The Continuity won't say what, and the guards at the fence don't know.",
    spawns: [{ template: "cont_regular", max: 2, respawnMinutes: 45 }],
    scenery: [
      sc("the cargo planes", ["planes", "cargo planes", "aircraft", "apron"], "Big grey four-engined transports in a row, covers on their engines, two of them with ladders up and fuel trucks beside."),
      sc("the control tower", ["control tower", "tower"], "A tall tower with green glass at the top and a light in it."),
    ],
    finds: { easy: ["scrap", "wire"], medium: ["fuel_can", "oil_can"], hard: ["battery_cells"] },
  }),

  // ======================= Tacoma =======================
  room(T, 47.2470, -122.436, {
    id: "wa_tacoma_station", name: "Tacoma Union Station", outdoor: true, safe: true,
    desc: "Glass art hangs like seaweed and flowers in the great arched window of Union Station, under a copper dome on the hill above the waterway. It's Tacoma's meeting place: a market in the rotunda, a courthouse in the back, and a glass footbridge down to the museums.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "council_picket", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the copper dome", ["dome", "copper dome", "station"], "A great green copper dome over the station, the town's landmark."),
      sc("the glass art", ["glass", "art", "chandelier", "window"], "Blown-glass shapes hanging in the arched window, catching the light in every colour."),
      sc("the Bridge of Glass", ["bridge of glass", "footbridge", "glass bridge"], "A footbridge over the freeway with glass sculptures set into its roof, many of them still whole."),
    ],
    tags: ["hub"], environment: CITY_ENV, finds: TOWN,
  }),
  room(T, 47.2368, -122.427, {
    id: "wa_tacoma_dome", name: "Outside the Tacoma Dome", outdoor: true,
    desc: "The Tacoma Dome squats by the freeway, grey and low and the size of a hill. Its car parks have been turned to cattle pens and vegetable plots. Smoke rises from a hole cut in the top. The tracks and the tideflat roads all meet here, and so does everybody going anywhere in Tacoma.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the car parks", ["car parks", "parking", "pens", "plots"], "Acres of tarmac broken up into pens and raised beds, cattle and kale side by side."),
      sc("the dome", ["dome", "roof", "smoke"], "A shallow wooden dome, shingled and patched, smoke drifting from the top."),
    ],
    environment: TOWN_ENV, finds: TOWN,
  }),
  room(T, 47.2368, -122.427, {
    id: "wa_tacoma_dome_floor", name: "Under the Tacoma Dome", outdoor: false,
    desc: "One of the biggest wooden domes in the world: a vast arena roofed with timber, dim and echoing, the floor a town of tents, sheds and cookfires under the trusses. Smoke climbs to a hole cut in the top. It's warm and loud and it smells of everything.",
    environment: indoor("public", "wood", 5),
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the timber roof", ["roof", "dome", "trusses", "timber"], "A web of curved wooden beams overhead, smoke-blackened round the hole in the top."),
      { ...sc("the tent town", ["tents", "sheds", "town", "cookfires", "fire"], "Streets of tents and shacks laid out on the arena floor, with names chalked on the posts. Tended cookfires in metal braziers give everyone somewhere to heat a meal."), cooking: true },
    ],
    finds: TOWN,
  }),
  room(T, 47.2650, -122.410, {
    id: "wa_tacoma_port", name: "The Port of Tacoma", outdoor: true,
    desc: "Red cranes stand like herons over the container yards and berths along the tideflat waterways. The longshore crews hold the port, and they've made it work again: ships come in under sail and oar, and nothing leaves the docks without the dispatcher's say.",
    spawns: [{ template: "council_picket", max: 2, respawnMinutes: 45 }, { template: "wa_dispatcher", max: 1, respawnMinutes: 30 }],
    scenery: [
      sc("the cranes", ["cranes", "crane", "gantry"], "Red container cranes taller than any building in town, their booms raised. One of them still moves, slowly, on a hand winch."),
      sc("the container yards", ["containers", "yards", "stacks"], "Containers stacked five high in long streets, every one numbered in chalk."),
      sc("the hiring hall", ["hiring hall", "hall", "dispatch"], "A low building with a counter and a chalkboard of jobs and names. Work is handed out here in turn, fairly, and loudly."),
    ],
    finds: PORT,
  }),
  room(T, 47.3050, -122.515, {
    id: "wa_point_defiance", name: "Point Defiance", outdoor: true,
    desc: "Some of these trees were here before anybody wrote down that they were. The park fills a whole point into the Sound, with cliffs and beaches round it, a replica fort in the trees and the old zoo's empty enclosures. At the point's tip, the ferry landing for Vashon Island.",
    spawns: [{ template: "deer", max: 1, respawnMinutes: 240 }, { template: "raccoon", max: 1, respawnMinutes: 240 }],
    scenery: [
      sc("the old growth", ["trees", "firs", "forest", "old growth"], "Douglas firs eight feet through, their tops out of sight, ferns to your waist."),
      sc("the old zoo", ["zoo", "enclosures", "cages"], "Empty enclosures. Something lives in the polar bear pool now, and it isn't a polar bear."),
    ],
    finds: WILD,
  }),
  room(T, 47.2690, -122.553, {
    id: "wa_narrows_bridge", name: "The Tacoma Narrows Bridge", outdoor: true,
    desc: "The current runs like a river through the Narrows, two hundred feet below a pair of great suspension bridges standing side by side. One famously fell down in a breeze in 1940. Its replacements haven't. People cross with their hats tied on.",
    scenery: [
      sc("the cables", ["cables", "towers", "suspension"], "Cables as thick as a person, swooping from tower to tower."),
      sc("the Narrows", ["narrows", "water", "current", "sound"], "Green water pouring through the gap with the tide, whirlpools in it."),
    ],
    views: { down: "The Narrows, two hundred feet down, the tide pouring through." },
    finds: { easy: ["scrap"], medium: ["wire"], hard: ["dollars"] },
  }),
  room(T, 47.4470, -122.460, {
    id: "wa_vashon", name: "Vashon Island", outdoor: true,
    desc: "There's no bridge to Vashon, and there never was. It's all farms, woods and small orchards, green to the waterline, in the middle of the Sound. Vashon decided early that it would rather be an island than a part of anything, and has been doing well out of it.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "deer", max: 1, respawnMinutes: 240 }],
    scenery: [
      sc("the farms", ["farms", "orchards", "fields"], "Little farms behind hedges, orchards, sheep. The island grows its own and sells the rest."),
      sc("the ferry docks", ["docks", "ferry", "landing", "boats"], "A ferry dock at each end of the island, the big ferries gone, rowing boats and sailboats doing their job."),
    ],
    environment: TOWN_ENV, finds: { easy: ["apple", "egg"], medium: ["potato", "pdx_hard_cider"], hard: ["pdx_honey"] },
  }),

  // ======================= Seattle =======================
  room(SEA, 47.6097, -122.3422, {
    id: "wa_pike_place", name: "Pike Place Market", outdoor: true, safe: true,
    desc: "Pike Place Market is crowded again: stalls of fish, bread, apples, flowers and everything else fill the arcades under the big red clock, on the bluff over the water. The bronze pig still stands at the entrance. It's the heart of Seattle now, as it always was.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 30 }, { template: "wa_market_master", max: 1, respawnMinutes: 30 }],
    scenery: [
      sc("the market clock", ["clock", "public market", "neon"], "The big red PUBLIC MARKET CENTER clock and neon letters, unlit, still the place everyone says 'meet me under'."),
      sc("the fish stalls", ["fish", "stalls", "ice"], "Fish on beds of snow carried down from the mountains, and fishmongers who still throw them."),
      sc("the bronze pig", ["pig", "bronze pig", "rachel"], "A bronze piggy bank the size of a calf, its snout polished bright by hands."),
    ],
    tags: ["hub"], environment: CITY_ENV, finds: { easy: ["apple", "rag"], medium: ["fish", "canned_food"], hard: ["pdx_honey"] },
  }),
  room(SEA, 47.6015, -122.3343, {
    id: "wa_pioneer_square", name: "Seattle's Pioneer Square", outdoor: true,
    desc: "Seattle's oldest streets, red brick and cast iron, with a glass-and-iron pergola on the square and a totem pole beside it. Under the pavement runs the old underground city, and people go down into it for shelter, trade and worse.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the pergola", ["pergola", "iron", "shelter"], "A Victorian iron-and-glass shelter on the square, people sleeping under it out of the rain."),
      sc("the underground", ["underground", "skylights", "pavement"], "Purple glass skylights set in the pavement, light for the buried streets beneath."),
    ],
    environment: CITY_ENV, finds: TOWN,
  }),
  room(SEA, 47.6012, -122.334, {
    id: "wa_seattle_underground", name: "The Seattle Underground", outdoor: false, dark: true,
    desc: "The brick shopfronts down here look out on walls of earth. This was the ground floor of the city, buried when the streets were raised a century ago, wooden sidewalks and all. There's purple glass in the pavement overhead, too caked to let anything through. People live down here, and trade down here, and some of them don't like visitors.",
    environment: indoor("commercial", "masonry", 1),
    spawns: [{ template: "scavenger", max: 2, respawnMinutes: 90 }],
    scenery: [
      sc("the buried shopfronts", ["shopfronts", "shops", "windows", "doorways"], "Old shop windows and doors facing a wall of dirt, a few with lamps inside."),
      sc("the wooden sidewalk", ["sidewalk", "boards", "planks"], "Rotting planks under your feet, and old pipes overhead."),
    ],
    finds: { easy: ["scrap", "rag"], medium: ["lamp_oil", "canned_food"], hard: ["lockpick"] },
  }),
  room(SEA, 47.6019, -122.3318, {
    id: "wa_smith_tower", name: "Smith Tower, the observatory", outdoor: true, height: 35,
    desc: "Thirty-five floors up the old white tower, a narrow balcony goes round a little room with a Chinese ceiling. Elevator operators ran the brass cages for a hundred years; now it's the stairs. From the deck you can see down every street in the old city.",
    scenery: [
      sc("the balcony", ["balcony", "deck", "railing", "view"], "A narrow balcony with a waist-high rail, the city falling away on every side."),
      sc("the Chinese room", ["chinese room", "ceiling", "wishing chair"], "A small room of carved wood and porcelain, and the Wishing Chair, said to get you married within the year."),
    ],
    finds: { easy: ["feather"], medium: ["paper"], hard: ["dollars"] },
  }),
  room(SEA, 47.6025, -122.3385, {
    id: "wa_colman_dock", name: "Colman Dock", outdoor: true,
    desc: "The big ferries are long gone, or rusting at the slips. Small boats under sail and oar run the crossings from Colman Dock now. A chalkboard gives the next sailings to Bainbridge and Bremerton, weather permitting, which it often doesn't.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 45 }],
    scenery: [
      sc("the sailings", ["sailings", "chalkboard", "times", "schedule"], "A chalkboard: BAINBRIDGE - WHEN FULL. BREMERTON - TUES, FRI. NO LIVESTOCK ON THE KESTREL.", { read: "BAINBRIDGE - WHEN FULL. BREMERTON - TUES, FRI. NO LIVESTOCK ON THE KESTREL. FARES: 1 DOLLAR OR WORK YOUR PASSAGE." }),
      sc("the ferries", ["ferries", "ferry", "slips", "boats"], "Two big green-and-white car ferries rusting at the slips, and a crowd of small boats doing their job."),
    ],
    environment: CITY_ENV, finds: SHORE,
  }),
  room(SEA, 47.6205, -122.3493, {
    id: "wa_seattle_center", name: "Seattle Center", outdoor: true,
    desc: "The Space Needle stands over everything on its three legs. Round its feet are the old world's fair grounds: the monorail track running off downtown, a glass museum, a crumpled metal music hall, and a fountain that plays when somebody remembers to run the pump by hand.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the Space Needle", ["needle", "space needle", "legs", "tower"], "The Needle: a flying saucer on three curved legs, six hundred feet up. A stair goes up inside one leg, a very long way."),
      sc("the fountain", ["fountain", "pump", "water"], "A big dome-shaped fountain. Somebody's rigged a hand pump to it, and on hot days children work it in turns.", { actions: [{ verbs: ["drink"], label: "Drink from the fountain", text: "Rainwater, pumped. Fine.", thirst: 25 }] }),
      sc("the monorail", ["monorail", "track", "train"], "The monorail's concrete track running off toward downtown, one of the trains stopped halfway along it."),
    ],
    environment: CITY_ENV, finds: TOWN,
  }),
  room(SEA, 47.6205, -122.3493, {
    id: "wa_space_needle", name: "The top of the Space Needle", outdoor: true, height: 50,
    desc: "Seattle lies at your feet, five hundred and twenty feet down, and the wind whistles through the safety bars. Beyond the city are the Sound, the Olympics, Rainier, the Cascades and the lakes. Smoke rises from a thousand chimneys. You can see who's moving and who isn't.",
    scenery: [
      sc("the safety bars", ["bars", "railing", "deck", "glass"], "Steel bars round the deck, and glass panels between, a few gone."),
      sc("the view", ["view", "city", "sound", "mountains"], "The whole of Seattle and the Sound in one turn of the head."),
    ],
    finds: { easy: ["feather"], medium: ["paper"], hard: ["dollars"] },
  }),
  room(SEA, 47.6175, -122.3200, {
    id: "wa_capitol_hill", name: "Capitol Hill", outdoor: true,
    desc: "Broadway runs along the top of Capitol Hill, between old brick apartments, bars and churches, with downtown laid out at the bottom. Cal Anderson Park is a camp and a garden at once, and the Commons runs kitchens out of three church halls. Everybody here has an opinion and a pot of soup.",
    spawns: [{ template: "commons_hand", max: 2, respawnMinutes: 45 }, { template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("Cal Anderson Park", ["park", "cal anderson", "camp", "garden"], "A park of tents and raised beds round a reservoir fountain, people arguing at a long table."),
      sc("Broadway", ["broadway", "street", "bars", "apartments"], "The hill's main street: bars turned kitchens, record shops turned clinics, murals everywhere."),
    ],
    environment: CITY_ENV, finds: { easy: ["rag", "paper"], medium: ["canned_food", "pdx_record"], hard: ["bandage"] },
  }),
  room(SEA, 47.6303, -122.3149, {
    id: "wa_volunteer_park", name: "Volunteer Park", outdoor: true,
    desc: "Through the hole in a black stone doughnut, you can see the Space Needle. It's a sculpture, and it stands in an old park at the top of the hill, with a glass conservatory and a brick water tower you can climb. Big houses stand round it, one of them the old asylum of a rich family, now a clinic.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 60 }, { template: "raccoon", max: 1, respawnMinutes: 240 }],
    scenery: [
      sc("the conservatory", ["conservatory", "glass house", "plants"], "A Victorian glass house of tropical plants, half its panes gone, banana trees still growing inside."),
      sc("the black sun", ["sculpture", "black sun", "doughnut", "stone"], "A big ring of black granite, the Space Needle framed in the hole."),
    ],
    finds: WILD,
  }),
  room(SEA, 47.6303, -122.3149, {
    id: "wa_volunteer_water_tower", name: "The Volunteer Park water tower", outdoor: true, height: 10,
    desc: "A hundred and seven steps go up in a spiral round the old brick water tower's tank, and come out in a ring of arched windows over the whole of Seattle. There are faded plaques under each window naming what you're looking at.",
    scenery: [
      sc("the arched windows", ["windows", "arches", "view"], "A ring of round-topped windows, each with a view."),
      sc("the plaques", ["plaques", "brass", "names"], "Brass plaques under the windows naming the hills, lakes and mountains.", { read: "OLYMPIC MOUNTAINS. QUEEN ANNE HILL. LAKE UNION. MOUNT RAINIER 14,410 FT. UNIVERSITY OF WASHINGTON. CASCADE RANGE." }),
    ],
    finds: { easy: ["feather"], medium: ["paper"], hard: ["dollars"] },
  }),
  room(SEA, 47.6510, -122.3475, {
    id: "wa_fremont", name: "Fremont", outdoor: true,
    desc: "A huge concrete troll clutches a real car under the Aurora Bridge. This is Fremont, by the ship canal, which once declared itself the centre of the universe and put up a statue of Lenin in the square. Fremont still holds a solstice parade, with less clothing than you'd expect for the climate.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the troll", ["troll", "concrete troll", "car"], "An eighteen-foot concrete troll under the bridge, one eye a hubcap, crushing a Volkswagen in its fist."),
      sc("the Lenin statue", ["lenin", "statue"], "A big bronze Lenin, striding, salvaged from Slovakia years ago. Somebody's put a scarf on him."),
      sc("the Aurora Bridge", ["bridge", "aurora bridge", "span"], "A tall arched bridge high over the canal."),
    ],
    environment: CITY_ENV, finds: TOWN,
  }),
  room(SEA, 47.6456, -122.3344, {
    id: "wa_gas_works", name: "Gas Works Park", outdoor: true,
    desc: "Rusting towers and pipes stand on a green hill at the edge of Lake Union. The old gasworks was left as a monument, and is a workshop again. Kites still fly from the hill, and the view across the lake to the city is the best in town.",
    spawns: [{ template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the gas towers", ["towers", "gasworks", "pipes", "rust"], "Tall rusting towers of pipe and tank, painted once, rusted again, with a forge going in the shed beneath."),
      water("Lake Union", ["lake", "lake union", "water"], "The lake, houseboats along the far side.", "Lake water, a bit oily. You could do worse."),
    ],
    finds: { easy: ["scrap", "wire"], medium: ["copper_coil", "oil_can"], hard: ["paracord"] },
  }),
  room(SEA, 47.6655, -122.3972, {
    id: "wa_ballard_locks", name: "The Ballard Locks", outdoor: true,
    desc: "Salt water stops here and fresh water starts, with only the gates in between. The Sound is on one side of the locks and the lakes are on the other, with a fish ladder beside them and gardens on the bank. Boats still lock through, the gates worked by hand. Salmon run here every summer, and the sea lions come for them.",
    spawns: [{ template: "heron", max: 1, respawnMinutes: 180 }, { template: "survivor", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the locks", ["locks", "lock", "chamber", "gates"], "Two lock chambers, big and small, their gates worked by a crew with long bars."),
      sc("the fish ladder", ["ladder", "fish ladder", "salmon", "windows"], "A concrete ladder of pools, with underwater windows where you can watch the salmon climb."),
    ],
    finds: SHORE,
  }),
  room(SEA, 47.6553, -122.3080, {
    id: "wa_university", name: "The University of Washington", outdoor: true,
    desc: "The university's library stands like a cathedral at one end of Red Square, which is really brick. Gothic halls go off round it, and beyond is the Quad with its cherry trees. Professors still teach here, to whoever comes, for free or a meal.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("Red Square", ["red square", "plaza", "bricks"], "A huge plaza of red brick, wind-swept, with a tall obelisk and the library's spires."),
      sc("Suzzallo Library", ["library", "suzzallo", "reading room"], "A Gothic library with a reading room like a cathedral nave and stained glass in its windows. It's full of readers."),
    ],
    environment: CITY_ENV, finds: { easy: ["paper", "book"], medium: ["book", "note"], hard: ["medicinal_herbs"] },
  }),
  room(SEA, 47.5850, -122.3330, {
    id: "wa_sodo", name: "SoDo and the stadiums", outdoor: true,
    desc: "South of downtown, two great stadiums stand among warehouses and railyards, one of them roofed. The roofed one is a granary now, the other a pasture, and the rail yards between are a city of boxcars where people live and trade.",
    spawns: [{ template: "scavenger", max: 2, respawnMinutes: 90 }, { template: "raider", max: 1, respawnMinutes: 120 }],
    scenery: [
      sc("the stadiums", ["stadiums", "stadium", "granary", "pasture"], "Two stadiums, one with a sliding roof stuck half open, grain stored under it; the other grazed by cattle."),
      sc("the boxcars", ["boxcars", "railyard", "rail yards", "cars"], "Long lines of boxcars with stovepipes through their roofs."),
    ],
    finds: { easy: ["scrap", "grain"], medium: ["grain", "rope"], hard: ["oil_can"] },
  }),
  room(SEA, 47.5300, -122.3020, {
    id: "wa_boeing_field", name: "Boeing Field", outdoor: true,
    desc: "A Concorde is parked in the open here, beside an old Air Force One, with bombers and airliners all round them. It was a museum, on the edge of an airfield along the Duwamish. Salvagers strip them a little at a time, and argue with the people who think they should be left alone.",
    spawns: [{ template: "scavenger", max: 2, respawnMinutes: 90 }],
    scenery: [
      sc("the planes", ["planes", "concorde", "air force one", "airliners"], "Historic aircraft parked on the grass: the Concorde's needle nose, a blue-and-white presidential jet, bombers under covers."),
      sc("the runway", ["runway", "field", "tarmac"], "A long runway with grass in its cracks, goats on it."),
    ],
    finds: { easy: ["scrap", "wire"], medium: ["copper_coil", "battery_cells"], hard: ["led_module"] },
  }),
  room(SEA, 47.5700, -122.3650, {
    id: "wa_west_seattle_bridge", name: "The West Seattle Bridge", outdoor: true,
    desc: "You can see the crack from here. It runs through the middle of the high concrete bridge from the Duwamish to West Seattle, patched, and cracked again. People cross it in single file and don't stop. Below, Harbor Island's terminals and the river mouth.",
    scenery: [
      sc("the crack", ["crack", "patch", "deck"], "A dark seam across the deck, rebar showing, a plank laid over it."),
      sc("Harbor Island", ["harbor island", "terminals", "cranes"], "An island of container cranes and tank farms in the river mouth below."),
    ],
    views: { down: "The Duwamish mouth and Harbor Island far below." },
    finds: { easy: ["scrap"], medium: ["wire"], hard: ["dollars"] },
  }),
  room(SEA, 47.5230, -122.3930, {
    id: "wa_fauntleroy", name: "Fauntleroy ferry dock", outdoor: true,
    desc: "Small boats run to Vashon from the ferry dock at the foot of this wooded West Seattle ravine. A cove, a beach, a creek with salmon in it, and a little café made from the old ticket booth.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the dock", ["dock", "ferry", "boats"], "A ferry dock built for big boats, served by small ones."),
      sc("the café", ["cafe", "café", "booth", "ticket booth"], "A ticket booth turned café, smoke from a tin chimney."),
    ],
    finds: SHORE,
  }),
  room(SEA, 47.6573, -122.4055, {
    id: "wa_discovery_park", name: "Discovery Park", outdoor: true,
    desc: "A white lighthouse stands at the end of a long beach, under bluffs, and you'd never think there was a city behind you. The rest of the park is meadows and forest, high over the Sound. The old fort's barracks are a school. Eagles nest in the bluffs.",
    spawns: [{ template: "deer", max: 1, respawnMinutes: 240 }, { template: "coyote", max: 1, respawnMinutes: 240 }],
    scenery: [
      sc("the lighthouse", ["lighthouse", "point", "light"], "A small white lighthouse on the point, lit again with oil on foggy nights."),
      sc("the bluff", ["bluff", "meadow", "sound"], "Meadows on top of a sandy bluff, the Sound below, the Olympics beyond."),
    ],
    finds: WILD,
  }),
  room(SEA, 47.4490, -122.3090, {
    id: "wa_seatac", name: "Sea-Tac Airport", outdoor: true,
    desc: "The jets are parked at the gates where they stopped, their windows dark, somewhere between Seattle and Tacoma. The concourse is a town and the runways are fields. Travellers on I-5 stop here because the parking garage is dry and the toll is cheap.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "raider", max: 1, respawnMinutes: 120 }],
    scenery: [
      sc("the jets", ["jets", "planes", "gates", "airliners"], "Airliners nosed into their gates, tyres flat, birds nesting in the engines."),
      sc("the parking garage", ["garage", "parking", "levels"], "Eight levels of parking, a camp on every level."),
    ],
    finds: { easy: ["scrap", "rag"], medium: ["fuel_can", "water_bottle"], hard: ["backpack"] },
  }),
  room(SEA, 47.7060, -122.3260, {
    id: "wa_northgate", name: "Northgate", outdoor: true,
    desc: "The north edge of Seattle where I-5 runs between a dead mall and a light-rail station. It's the city's back door: people coming down from Everett stop here, and the mall's roof is a watch post over anything coming down the freeway.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 60 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the mall", ["mall", "roof", "stores"], "A long, low mall with its doors chained and a camp on its roof."),
      sc("the station", ["station", "light rail", "platform", "trains"], "A light-rail station on stilts over the road, a train stopped at the platform for years."),
    ],
    environment: CITY_ENV, finds: TOWN,
  }),

  // ======================= The Kitsap shore =======================
  room(K, 47.6230, -122.511, {
    id: "wa_bainbridge", name: "Winslow, Bainbridge Island", outdoor: true,
    desc: "The ferry lands among sailboats at Bainbridge, below a tidy main street of cafés and galleries. Bainbridge grows food, builds boats and runs the sailing ferries to Seattle, and does all of it with an air of having been right.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the harbour", ["harbour", "harbor", "sailboats", "marina"], "A sheltered harbour full of sailboats, half of them working boats now."),
      sc("Winslow Way", ["main street", "winslow way", "cafes", "galleries"], "A short main street, the galleries now selling rope and oilskins."),
    ],
    environment: TOWN_ENV, finds: { easy: ["rope", "rag"], medium: ["fish", "apple"], hard: ["sewing_kit"] },
  }),
  room(K, 47.5650, -122.626, {
    id: "wa_bremerton", name: "Bremerton", outdoor: true, safe: true,
    desc: "The navy yard's cranes stand over every roof in Bremerton. The ferry lands at the foot of the main street, right under them. The town lives off the yard now in a new way: cutting up the old grey ships for steel, piece by piece, and building boats out of them.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }],
    scenery: [
      sc("the shipyard", ["shipyard", "yard", "cranes", "dry docks"], "A naval shipyard of dry docks and cranes, sparks flying where cutting crews work."),
      sc("the ferry landing", ["ferry", "landing", "dock"], "The ferry landing, a sailing ferry tied up, loading barrels of nails."),
    ],
    tags: ["hub"], environment: TOWN_ENV, finds: PORT,
  }),
  room(K, 47.5550, -122.645, {
    id: "wa_mothball_fleet", name: "The mothball fleet", outdoor: true,
    desc: "The grey warships lie side by side in the inlet, streaked with rust, kept in reserve for a war that never needed them: an aircraft carrier long as a city block, cruisers, supply ships. A gangway leads up to the carrier's hangar deck, where the shipwright's crews have their workshops.",
    spawns: [{ template: "wa_shipwright", max: 1, respawnMinutes: 30 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the carrier", ["carrier", "aircraft carrier", "ship", "flight deck"], "A grey cliff of a ship, its flight deck a field of rust and seagulls, its island tower empty."),
      sc("the cutting crews", ["cutting", "torches", "steel", "workshops"], "Crews cutting plates off a cruiser with saws and the last of the acetylene, stacking the steel on barges."),
    ],
    finds: { easy: ["scrap", "wire"], medium: ["copper_coil", "nails"], hard: ["oil_can"] },
  }),
  room(K, 47.5400, -122.636, {
    id: "wa_port_orchard", name: "Port Orchard", outdoor: true,
    desc: "Port Orchard looks across the inlet at Bremerton's cranes from a long boardwalk. There's a market, and a marina full of boats that row across. The road south runs through the woods toward Gig Harbor and the bridges.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the boardwalk", ["boardwalk", "waterfront", "marina"], "A boardwalk along the water, boats bobbing below."),
      sc("the market", ["market", "stalls", "produce"], "A Saturday market under awnings: produce, bread, knitted things."),
    ],
    environment: TOWN_ENV, finds: TOWN,
  }),
  room(K, 47.3290, -122.580, {
    id: "wa_gig_harbor", name: "Gig Harbor", outdoor: true,
    desc: "Net sheds stand on pilings all round the deep, narrow harbour at Gig Harbor, with Mount Rainier filling the gap at its mouth. Croatian fishing families built it, and their great-grandchildren still fish it.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "heron", max: 1, respawnMinutes: 180 }],
    scenery: [
      sc("the net sheds", ["net sheds", "sheds", "nets", "pilings"], "Red and white sheds on pilings over the water, nets hung inside to dry."),
      sc("the harbour", ["harbour", "harbor", "boats", "rainier"], "A narrow harbour of fishing boats, Rainier filling the view at its mouth."),
    ],
    environment: TOWN_ENV, finds: SHORE,
  }),
  room(K, 47.7960, -122.4950, {
    id: "wa_kingston", name: "Kingston", outdoor: true,
    desc: "Kingston smells of cardamom and diesel, though the diesel is mostly memory. The ferry crosses to Edmonds from here, and a road goes back down the Kitsap shore through Poulsbo's Norwegian bakeries to Bremerton.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the ferry dock", ["dock", "ferry", "boats"], "A ferry dock and a holding lot full of dead cars, which nobody has bothered to move."),
      sc("the bakery", ["bakery", "bread", "cardamom"], "A tiny bakery, cardamom buns on a tray, paid in flour or eggs."),
    ],
    environment: TOWN_ENV, finds: TOWN,
  }),

  // ======================= The North Sound =======================
  room(N, 47.8110, -122.3830, {
    id: "wa_edmonds", name: "Edmonds", outdoor: true,
    desc: "Hanging baskets still line the street that climbs from the water at Edmonds, planted with beans now instead of flowers. Below are the ferry dock and a beach of driftwood. The railway runs along the beach, and people walk it north to Everett because the freeway is worse.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the beach", ["beach", "driftwood", "sound"], "A driftwood beach, the Olympics across the water, kids digging clams."),
      sc("the railway", ["railway", "tracks", "rails"], "The main line running along the shore between the beach and the bluffs."),
    ],
    environment: TOWN_ENV, finds: SHORE,
  }),
  room(N, 47.9790, -122.2020, {
    id: "wa_everett", name: "Everett", outdoor: true, safe: true,
    desc: "Everett sits high on a peninsula between the Snohomish and the Sound, with its big marina down below. The naval station's piers are a dockyard now, and Everett is the North Sound's market, its law and its loudest town.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }],
    scenery: [
      sc("the marina", ["marina", "boats", "piers"], "A huge marina, hundreds of boats, half of them homes."),
      sc("the downtown", ["downtown", "hill", "hotels", "streets"], "Old brick hotels and a theatre on the hill, the windows lit at night."),
    ],
    tags: ["hub"], environment: TOWN_ENV, finds: TOWN,
  }),
  room(N, 47.9230, -122.2720, {
    id: "wa_paine_field", name: "Paine Field", outdoor: true,
    desc: "Nobody ever came for these jets. They stand wingtip to wingtip on the apron outside the Boeing factory, rows of them, half finished and still in primer green. The factory itself rises behind them, the biggest building in the world, its doors big enough to sail a ship through.",
    spawns: [{ template: "scavenger", max: 2, respawnMinutes: 90 }],
    scenery: [
      sc("the green jets", ["jets", "planes", "airliners", "primer"], "Brand-new airliners in green primer, engines missing, never flown by anyone."),
      sc("the factory doors", ["doors", "factory", "hangar doors"], "Hangar doors each the size of a football field, painted with a mural of jets long out of date."),
    ],
    finds: { easy: ["scrap", "wire"], medium: ["copper_coil", "battery_cells"], hard: ["led_module"] },
  }),
  room(N, 47.9235, -122.2715, {
    id: "wa_boeing_factory", name: "Inside the Boeing factory", outdoor: false,
    desc: "This one room is so big that it has its own weather. A line of jets goes off down the assembly floor, each one a little less finished than the one before, under overhead cranes on rails and a hundred acres of steel roof. The salvage crews have their camp in a fuselage, and their boss runs it from the nose.",
    environment: indoor("industrial", "metal", 3),
    spawns: [{ template: "wa_hangar_boss", max: 1, respawnMinutes: 30 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the assembly line", ["assembly line", "jets", "fuselages", "wings"], "A line of airliners in every state of building, from a bare fuselage to one almost ready, all waiting."),
      sc("the overhead cranes", ["cranes", "overhead cranes", "rails", "roof"], "Bridge cranes on rails high under the roof, one of them parked over a wing."),
    ],
    finds: { easy: ["wire", "scrap"], medium: ["copper_coil", "duct_tape"], hard: ["led_flashlight"] },
  }),
  room(N, 47.9480, -122.3040, {
    id: "wa_mukilteo", name: "Mukilteo", outdoor: true,
    desc: "Boats cross to Whidbey Island from the dock at Mukilteo, beside a white lighthouse on the point. The treaty that took this land was signed on this beach in 1855, and there's a stone that says so, and people who remember.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the lighthouse", ["lighthouse", "light", "point"], "A white wooden lighthouse with a red roof, still lit."),
      sc("the treaty stone", ["stone", "treaty", "marker"], "A stone by the beach marking the Treaty of Point Elliott.", { read: "POINT ELLIOTT TREATY, SIGNED HERE JANUARY 22, 1855." }),
    ],
    environment: TOWN_ENV, finds: SHORE,
  }),
  room(N, 48.2200, -122.6860, {
    id: "wa_coupeville", name: "Coupeville, Whidbey Island", outdoor: true,
    desc: "A long wharf runs out over Penn Cove at Coupeville to a red barn on stilts. Sea captains built the town behind it, and mussel rafts lie in rows on the water. Ebey's Prairie behind it is farmed as it was in the 1850s, and Whidbey's farms feed half the North Sound.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the wharf", ["wharf", "barn", "pier"], "A long wharf with a red barn at the end, boats unloading mussels."),
      sc("Ebey's Prairie", ["prairie", "farms", "fields"], "Open farmland running to the bluffs, worked with horses."),
    ],
    environment: TOWN_ENV, finds: { easy: ["egg", "wild_greens"], medium: ["fish", "potato"], hard: ["pdx_honey"] },
  }),
  room(N, 48.4050, -122.6430, {
    id: "wa_deception_pass", name: "Deception Pass Bridge", outdoor: true,
    desc: "The tide roars through the pass like a river in flood, far below a steel arch bridge between Whidbey and Fidalgo islands. Old forest on the cliffs, and a pull-out where people stop and stare.",
    scenery: [
      sc("the bridge", ["bridge", "arch", "span"], "A green steel arch over the pass, a narrow deck with a rail."),
      sc("the pass", ["pass", "channel", "tide", "whirlpools"], "Green water racing through the gap, whirlpools and standing waves."),
    ],
    views: { down: "The tide boiling through the pass, a hundred and eighty feet down." },
    finds: WILD,
  }),
  room(N, 48.5126, -122.6127, {
    id: "wa_anacortes", name: "Anacortes", outdoor: true,
    desc: "Anacortes is the end of Fidalgo Island and the start of the San Juans, and most of the people on its docks are on their way to one or the other. Two refineries stand dead on March Point, and the ferry landing west of town runs sailboats out among the islands. Fishing boats, boatyards and a lot of very good rope.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the refineries", ["refineries", "refinery", "tanks", "march point"], "Two refineries on the point, tanks and towers, silent. People siphon what's left, carefully."),
      sc("the boatyards", ["boatyards", "boats", "harbour", "harbor"], "Boats on blocks, being caulked and painted and rigged."),
    ],
    environment: TOWN_ENV, finds: { easy: ["rope", "scrap"], medium: ["fuel_can", "paracord"], hard: ["fishing_line"] },
  }),
  room(N, 48.5343, -123.0171, {
    id: "wa_friday_harbor", name: "Friday Harbor, San Juan Island", outdoor: true,
    desc: "Sailboats fill the harbour below Friday Harbor's hill of old houses, with green islands all round and orcas in the strait. Boats come and go from here to Anacortes, Bellingham and, quietly, Canada.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the harbour", ["harbour", "harbor", "boats", "sailboats"], "A harbour full of sailboats and fishing boats, and a seaplane rotting on its floats."),
      sc("the strait", ["strait", "water", "orcas", "whales"], "Haro Strait, and black fins in it some days."),
    ],
    environment: TOWN_ENV, finds: SHORE,
  }),
  room(N, 48.3920, -122.4960, {
    id: "wa_la_conner", name: "La Conner", outdoor: true,
    desc: "La Conner stands on stilts along the Swinomish Channel, its wooden back porches right over the water. An orange arched bridge crosses to the reservation. Painters and fishermen's families, and the tulip fields of the Skagit flats starting just behind it.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the channel", ["channel", "swinomish", "water"], "The Swinomish Channel, boats tied along its wharves."),
      sc("the rainbow bridge", ["bridge", "rainbow bridge", "arch"], "A tall orange arched bridge over the channel."),
    ],
    environment: TOWN_ENV, finds: SHORE,
  }),
  room(N, 48.4300, -122.4200, {
    id: "wa_skagit_flats", name: "The Skagit tulip fields", outdoor: true,
    desc: "In spring these fields are striped with tulips and daffodils in every colour, dead flat from the mountains to the sea. There are red barns, and eagles in the cottonwoods. The bulbs are food in a pinch, and the flowers are traded north as far as Canada.",
    spawns: [{ template: "deer", max: 1, respawnMinutes: 240 }, { template: "rabbit", max: 2, respawnMinutes: 180 }],
    scenery: [
      sc("the tulip fields", ["tulips", "fields", "flowers", "daffodils"], "Stripes of colour running to the horizon. Or, out of season, flat brown fields and red barns."),
      sc("the red barns", ["barns", "barn", "farms"], "Big red barns with hip roofs, each with its family."),
    ],
    finds: { easy: ["wild_greens", "feather"], medium: ["potato", "egg"], hard: ["medicinal_herbs"] },
  }),
  room(N, 48.4210, -122.3340, {
    id: "wa_mount_vernon", name: "Mount Vernon", outdoor: true,
    desc: "A floodwall runs the length of Mount Vernon's brick downtown, with the Skagit sliding by on the other side. This is the valley's market town. Farmers bring everything here, and I-5 runs straight through on its way to Bellingham, with the old Chuckanut road going north along the coast instead.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the floodwall", ["floodwall", "river", "skagit", "wall"], "A concrete floodwall along the Skagit, panels in place, the river high behind it."),
      sc("the market", ["market", "stalls", "farm stands"], "Farm stands under the old parking garage: potatoes, apples, cheese, wool."),
    ],
    environment: TOWN_ENV, finds: TOWN,
  }),

  // ======================= Bellingham and the Line =======================
  room(WH, 48.6650, -122.4950, {
    id: "wa_chuckanut", name: "Chuckanut Drive", outdoor: true,
    desc: "The road is cut into the sandstone cliffs above Samish Bay, just wide enough, with oysters in the bay below and the San Juans in the west. It's the slow way between the Skagit and Bellingham, and the beautiful one, and in places a car-width from a long fall.",
    spawns: [{ template: "deer", max: 1, respawnMinutes: 240 }],
    scenery: [
      sc("the cliffs", ["cliffs", "sandstone", "rock"], "Honeycombed sandstone cliffs over the water, ferns in every hollow."),
      sc("the oyster beds", ["oysters", "bay", "beds", "samish bay"], "Oyster beds at low tide, people with buckets out on them."),
    ],
    finds: SHORE,
  }),
  room(WH, 48.7210, -122.5020, {
    id: "wa_fairhaven", name: "Fairhaven", outdoor: true,
    desc: "The railroad boom that Fairhaven was built for never came. The red brick did, blocks of it, and it's all still here beside Bellingham. The Alaska ferry terminal is here, and its last ferry sits at the dock, used as a hostel and a watch post over the bay.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the brick blocks", ["brick", "buildings", "blocks"], "Ornate red-brick buildings from the 1890s, bookshops and taverns in them still."),
      sc("the Alaska ferry", ["ferry", "alaska ferry", "ship", "terminal"], "A big blue-and-white ferry tied up for good, washing on its rails."),
    ],
    environment: TOWN_ENV, finds: TOWN,
  }),
  room(WH, 48.7520, -122.4790, {
    id: "wa_bellingham", name: "Bellingham", outdoor: true, safe: true,
    desc: "Mount Baker hangs white over the end of every street in Bellingham that points the right way. The downtown runs down through brick and timber to the bay, and the college sits up the hill. Bellingham is the last big town before the Line, and it's full of people waiting for the Canadians to say yes.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }],
    scenery: [
      sc("the downtown", ["downtown", "streets", "brick", "timber"], "Brick blocks, a big old theatre, a farmers' market on the square."),
      sc("Mount Baker", ["mountain", "baker", "mount baker"], "The mountain, huge and white, filling the east on clear days."),
    ],
    tags: ["hub"], environment: TOWN_ENV, finds: TOWN,
  }),
  room(WH, 48.8460, -122.5910, {
    id: "wa_ferndale", name: "Ferndale and Cherry Point", outdoor: true,
    desc: "Tanks and pipes stand like a forest along the shore at Cherry Point, west of the farm town of Ferndale on the Nooksack. These were the refineries and the smelter. The tanks still hold something, and a lot of people want it.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 60 }, { template: "raider", max: 1, respawnMinutes: 120 }],
    scenery: [
      sc("the refinery", ["refinery", "tanks", "pipes", "cherry point"], "Tanks, towers and miles of pipe on the shore, fenced and watched."),
      sc("the Nooksack", ["river", "nooksack"], "The Nooksack River through the town, grey with glacier silt."),
    ],
    environment: TOWN_ENV, finds: { easy: ["scrap", "rag"], medium: ["fuel_can", "oil_can"], hard: ["wire"] },
  }),
  room(WH, 48.8880, -121.9450, {
    id: "wa_glacier", name: "Glacier", outdoor: true,
    desc: "After Glacier there's nothing on the Mount Baker Highway but the mountain. It's a few cabins, a store and a ranger station in the big trees by the Nooksack. Above it the highway switchbacks up to Artist Point, and a forest road runs north to Sumas and the border.",
    spawns: [{ template: "black_bear", max: 1, respawnMinutes: 360 }, { template: "survivor", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the store", ["store", "cabins", "ranger station"], "A log store with a porch, and a ranger station with its flag still up."),
      sc("the big trees", ["trees", "cedars", "firs", "forest"], "Cedars and firs so big three people can't reach round them."),
    ],
    finds: WILD,
  }),
  room(WH, 48.8460, -121.6930, {
    id: "wa_artist_point", name: "Artist Point", outdoor: true, height: 40,
    desc: "There's a mountain in the tarn, upside down. The road ends here on a ridge of snow and heather, with Mount Baker on one side and the black spire of Shuksan on the other. From here you can see into Canada, and down every valley to the sea.",
    scenery: [
      sc("Mount Shuksan", ["shuksan", "mountain", "spire"], "A dark rock spire hung with glaciers, the most photographed mountain in the state."),
      sc("the tarn", ["tarn", "lake", "pool"], "A little lake of snowmelt with Shuksan upside down in it."),
    ],
    views: { north: "Canada: the Fraser valley, and mountains as far as the eye goes." },
    finds: { easy: ["feather"], medium: ["medicinal_herbs"], hard: ["headlamp"] },
  }),
  room(WH, 49.0000, -122.2650, {
    id: "wa_sumas", name: "Sumas", outdoor: true,
    desc: "The mountains start at Sumas, and so does Canada. Concrete blocks and a fence close off the old crossing. Across it, Canadian soldiers watch, and wave, and don't open it. People here trade with the other side over the fence, one thing at a time.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "wa_can_soldier", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the closed crossing", ["crossing", "fence", "blocks", "border"], "Concrete blocks and a tall fence across the road, a maple leaf flag on the far side."),
      sc("the trading hole", ["trading hole", "hole", "fence"], "A gap at the bottom of the fence the width of a loaf of bread, worn smooth."),
    ],
    environment: TOWN_ENV, finds: TOWN,
  }),
  room(WH, 48.9930, -122.7470, {
    id: "wa_blaine", name: "Blaine", outdoor: true,
    desc: "The street stops at Canada. Blaine is full of people who have walked a very long way and are waiting to go a little further. Everyone has a number from the Canadians, and the numbers are called each morning.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }],
    scenery: [
      sc("the waiting camp", ["camp", "waiting", "tents", "numbers"], "Tents on every lawn, a chalked number on every tent."),
      sc("Drayton Harbor", ["harbor", "harbour", "bay", "water"], "A shallow bay, the Semiahmoo spit across it, White Rock's lights in Canada beyond."),
    ],
    environment: TOWN_ENV, finds: TOWN,
  }),
  room(WH, 49.0020, -122.7560, {
    id: "wa_peace_arch", name: "The Peace Arch", outdoor: true,
    desc: "A white arch standing on the border in a garden, one foot in each country, BRETHREN DWELLING TOGETHER IN UNITY carved on one side. The Canadians have made it their line: a checkpoint of tents and trucks, a field hospital, and soldiers who are kind and firm and very tired.",
    spawns: [{ template: "wa_can_soldier", max: 2, respawnMinutes: 45 }, { template: "can_sailor", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the arch", ["arch", "peace arch", "inscription", "monument"], "A white concrete arch with iron gates standing open in it, carved with words.", { read: "On the US side: CHILDREN OF A COMMON MOTHER. On the Canadian side: BRETHREN DWELLING TOGETHER IN UNITY. Somebody has chalked under it: AND THE COUSINS?" }),
      sc("the checkpoint", ["checkpoint", "tents", "trucks", "line"], "Green tents and trucks in a row, a barrier pole, a queue, and a soldier with a list."),
    ],
    finds: { easy: ["paper", "rag"], medium: ["bandage", "ration_pack"], hard: ["first_aid_kit"] },
  }),
  room(WH, 49.0025, -122.7555, {
    id: "wa_line_hospital", name: "The field hospital at the Line", outdoor: false, safe: true,
    desc: "Rows of cots with grey blankets run the length of a long green tent, with a plank floor under them, a stove at each end and the smell of disinfectant. The Canadians treat anyone who comes, whatever side of the arch they're going to end up on. The major runs it from a folding table by the door.",
    environment: indoor("public", "wood", 1),
    spawns: [{ template: "wa_can_major", max: 1, respawnMinutes: 30 }, { template: "can_sailor", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the cots", ["cots", "beds", "blankets", "patients"], "Rows of cots, most of them full, people sleeping like they haven't in months."),
      sc("the folding table", ["table", "folding table", "forms"], "A folding table with a kettle, a stack of forms and a box of tea."),
    ],
    finds: { easy: ["bandage"], medium: ["ibuprofen", "medicinal_herbs"], hard: ["first_aid_kit"] },
  }),
  room(WH, 48.9900, -122.7800, {
    id: "wa_semiahmoo", name: "Semiahmoo Spit", outdoor: true,
    desc: "Gulls have the resort hotel at the end of Semiahmoo Spit. The sand runs all the way across the mouth of Drayton Harbor, with an old cannery's buildings at the tip. Small boats slip out from here at night, north round the point into Canadian water, and the Canadians mostly pretend not to see.",
    spawns: [{ template: "heron", max: 1, respawnMinutes: 180 }],
    scenery: [
      sc("the cannery", ["cannery", "buildings", "pilings"], "Red cannery buildings on pilings at the spit's end, roofs sagging."),
      sc("the boats", ["boats", "skiffs", "beach"], "Skiffs pulled up on the sand, oars under them, waiting for dark."),
    ],
    finds: SHORE,
  }),
];
