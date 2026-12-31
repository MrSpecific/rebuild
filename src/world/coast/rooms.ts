// The Oregon coast and the mouth of the Columbia: the rooms. Ways between them are in ways.ts.
//
//   or_lower_columbia  Highway 30 west from Rainier: Clatskanie, the Westport ferry to Puget Island
//                      and Cathlamet, Knappa, Tongue Point, Astoria (waterfront, cannery, column,
//                      lightship), the Megler bridge to Chinook, Ilwaco, Cape Disappointment and
//                      Long Beach, Warrenton's airfield, Fort Stevens and Fort Clatsop
//   or_north_coast     Seaside and Gearhart, Tillamook Head, Ecola, Cannon Beach and Haystack Rock,
//                      Arch Cape, Neahkahnie, Manzanita, Wheeler, Rockaway, Garibaldi, Tillamook and
//                      its creamery and blimp hangar, Cape Meares, Netarts, Pacific City; and inland,
//                      the Coast Range on the Sunset Highway and the Wilson River road
//   or_central_coast   Neskowin, Lincoln City, the Van Duzer corridor, Depoe Bay, Otter Rock, Yaquina
//                      Head, Newport (Nye Beach, the bayfront, the bridge, South Beach), Waldport,
//                      Yachats, Cape Perpetua, Heceta Head, the sea lion caves, Florence and the dunes
//
// Real places, hand-written from general knowledge with approximate coordinates, as in north/.

import type { AreaDef, Scenery, Zone } from "../../engine/types";

export const COAST_REGION = "coast";

const sc = (name: string, keywords: string[], desc: string, more: Partial<Scenery> = {}): Scenery => ({ name, keywords, desc, ...more });
const water = (name: string, keywords: string[], desc: string, text: string): Scenery =>
  ({ name, keywords, desc, actions: [{ verbs: ["drink"], label: `Drink from ${name}`, text, thirst: 30 }] });

const WILD = { easy: ["firewood", "wild_greens"], medium: ["medicinal_herbs", "feather"], hard: ["pale_mushrooms"] };
const TOWN = { easy: ["rag", "paper", "scrap"], medium: ["canned_food", "matches", "rope"], hard: ["bandage"] };
const BEACH = { easy: ["firewood", "feather"], medium: ["razor_clams", "sea_salt"], hard: ["fishing_line"] };
const HARBOUR = { easy: ["scrap", "rope"], medium: ["fish", "fish_hook"], hard: ["dungeness_crab"] };
const TOWN_ENV = { buildingDensity: 0.35, treeCover: 0.3 };
const SHORE_ENV = { buildingDensity: 0.02, treeCover: 0.1 };

type Room = Omit<AreaDef, "zone" | "region" | "coords" | "source" | "exits">;
const room = (zone: string, lat: number, lon: number, a: Room): AreaDef => ({ ...a, zone, region: COAST_REGION, coords: { lat, lon }, source: "hand:coast", exits: [] });
const indoor = (kind: "commercial" | "public" | "industrial" | "residential" | "vehicle", material: "wood" | "masonry" | "concrete" | "metal", floors = 1) =>
  ({ treeCover: 0, building: { kind, material, condition: "damaged" as const, floors } });

const A = "or_lower_columbia", N = "or_north_coast", C = "or_central_coast";

export const COAST_ZONES: Zone[] = [
  { id: A, name: "Astoria and the mouth of the Columbia", hub: "or_astoria_waterfront", region: "pacific_northwest", coords: { lat: 46.189, lon: -123.832 },
    desc: "Where the Columbia meets the Pacific: Astoria's canneries and painted houses on their hill, the long bridge to Washington, old forts in the dunes, and the river bar that has wrecked two thousand ships.",
    environment: { terrain: "hills", biome: "temperate_forest", treeCover: 0.55, buildingDensity: 0.1, waterCover: 0.45, elevationM: 20 } },
  { id: N, name: "The north coast and the Coast Range", hub: "or_seaside", region: "pacific_northwest", coords: { lat: 45.993, lon: -123.923 },
    desc: "Beach towns under green headlands, sea stacks and tide pools, dairy country round Tillamook Bay, and behind it all the Coast Range: logging roads, elk, and the long highways back to Portland.",
    environment: { terrain: "hills", biome: "temperate_forest", treeCover: 0.6, buildingDensity: 0.06, waterCover: 0.3, elevationM: 40 } },
  { id: C, name: "The central coast", hub: "or_newport_bayfront", region: "pacific_northwest", coords: { lat: 44.627, lon: -124.056 },
    desc: "Highway 101 south along the cliffs: Lincoln City's long beach, the tiny harbour at Depoe Bay, Newport's fishing fleet and its sea lions, the lighthouses and blowholes of Cape Perpetua and Heceta Head, and the dunes past Florence.",
    environment: { terrain: "hills", biome: "temperate_forest", treeCover: 0.5, buildingDensity: 0.05, waterCover: 0.4, elevationM: 30 } },
];

export const COAST_AREAS: AreaDef[] = [
  // ---------------- Astoria and the mouth of the Columbia ----------------
  room(A, 46.1015, -123.2068, {
    id: "or_clatskanie", name: "Clatskanie", outdoor: true,
    desc: "There's a castle of a house on the slope above Main Street in Clatskanie, where Highway 30 leaves the river for the hills. Farms in the diked lowlands send milk and hay into town, and the café on the corner has become a waystation for anybody walking to the coast.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the Flippin Castle", ["castle", "flippin", "house", "turrets"], "A Victorian house with two round turrets, built by a logging man in 1900. Somebody lives in it and has painted the turrets red."),
      sc("the café", ["café", "cafe", "waystation", "stove"], "A diner with a woodstove, its booths full of walkers' packs."),
    ],
    environment: TOWN_ENV, finds: TOWN,
  }),
  room(A, 46.134, -123.372, {
    id: "or_westport", name: "The Westport ferry landing", outdoor: true,
    desc: "The slip at Westport is empty, its planks worn into two grooves by cars. The last ferry on the lower Columbia used to run from here to Puget Island. Its little car ferry is beached, but a cable and a flat barge do the job now, hauled across the side channel by a hand winch and whoever's waiting. The river's wide and slow here, full of sloughs and willows.",
    scenery: [
      sc("the cable barge", ["barge", "cable", "winch", "ferry"], "A flat barge on a steel cable across the channel. You wind it over yourself, or wait for someone going your way."),
      sc("the old ferry", ["old ferry", "wahkiakum", "beached ferry"], "A twelve-car ferry, its ramp up, slowly settling into the mud. Swallows nest in its wheelhouse."),
    ],
    environment: SHORE_ENV, finds: HARBOUR,
  }),
  room(A, 46.165, -123.39, {
    id: "wa_puget_island", name: "Puget Island", outdoor: true,
    desc: "You can walk all the way round Puget Island on top of its dike, with the Columbia on one side and dairy farms and Scandinavian barns on the other. It's on the Washington side, and quiet, and the cows outnumber the people. A bridge on the north end lands in Cathlamet.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 90 }, { template: "heron", max: 1, respawnMinutes: 90, wildlife: { capacity: 3 } }],
    scenery: [
      sc("the dike", ["dike", "levee", "path"], "A grassy dike all the way round the island, the river on one side and pasture on the other."),
      sc("the barns", ["barns", "barn", "dairy", "cows"], "Big gambrel-roofed barns painted red and white, the cows inside them warm and loud."),
    ],
    environment: { buildingDensity: 0.05, treeCover: 0.1 }, finds: { easy: ["wild_greens", "feather"], medium: ["fish", "grain"], hard: ["medicinal_herbs"] },
  }),
  room(A, 46.2034, -123.3829, {
    id: "wa_cathlamet", name: "Cathlamet", outdoor: true,
    desc: "Cathlamet clings to its bluff over the river, one quiet main street of old storefronts and a marina tucked behind Puget Island. Highway 4 leaves it east along the river for Longview, a long day's walk under cliffs.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the marina", ["marina", "boats", "slips"], "Gillnet boats and skiffs in a sheltered marina, a few with fresh paint."),
      sc("the bluff", ["bluff", "pioneer church", "church"], "A little white church on the bluff looking out over the island and the river."),
    ],
    environment: TOWN_ENV, finds: TOWN,
  }),
  room(A, 46.18, -123.59, {
    id: "or_knappa", name: "Knappa and Svensen", outdoor: true,
    desc: "Old Finnish halls stand by themselves among the farms and sloughs at Knappa and Svensen, along Highway 30 by the river, with a store at the crossroads. Logging roads go up into the hills to the south, and people here dry fish and split shakes and watch the road.",
    spawns: [{ template: "elk", max: 2, respawnMinutes: 120, wildlife: { capacity: 4 } }],
    scenery: [
      sc("the Finnish hall", ["hall", "finnish hall", "sauna"], "A plain wooden hall with a sauna round the back that still gets fired up on Saturdays."),
      sc("the sloughs", ["sloughs", "slough", "marsh"], "Dark water channels between the pastures and the river, full of ducks."),
    ],
    environment: { buildingDensity: 0.04, treeCover: 0.5 }, finds: WILD,
  }),
  room(A, 46.2075, -123.765, {
    id: "or_tongue_point", name: "Tongue Point", outdoor: true,
    desc: "A wooded knob sticking out into the river east of Astoria, with the old navy seaplane piers along its flank. A grey Canadian frigate lies at the longest pier now, its ensign snapping, and sailors in blue work on the dock among stacks of supplies brought up the coast.",
    spawns: [{ template: "can_sailor", max: 2, respawnMinutes: 45 }, { template: "or_can_commander", max: 1, respawnMinutes: 30 }],
    scenery: [
      sc("the frigate", ["frigate", "ship", "kitimat", "warship"], "HMCS Kitimat, grey and salt-streaked, a helicopter hangar on her stern with no helicopter in it. Her gangway is guarded, politely."),
      sc("the seaplane piers", ["piers", "seaplane piers", "hangars"], "Long concrete piers and old hangars from the war before last, half reclaimed by blackberries."),
    ],
    environment: { buildingDensity: 0.1, treeCover: 0.5 }, finds: HARBOUR,
  }),
  room(A, 46.189, -123.832, {
    id: "or_astoria_waterfront", name: "The Astoria waterfront", outdoor: true, safe: true,
    desc: "A riverwalk of planks on pilings along the whole town, warehouses and canneries standing over the water, the old trolley line rusting beside the path. Sea lions bark from the docks. Fishing boats unload, smokehouses smoke, and the hill behind is stacked with painted wooden houses all the way up.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "scavenger", max: 1, respawnMinutes: 90 }, { template: "or_sea_lion", max: 2, respawnMinutes: 120, wildlife: { capacity: 4 } }],
    scenery: [
      sc("the riverwalk", ["riverwalk", "planks", "pilings", "trolley"], "Miles of plank walkway over the river, the trolley tracks beside it, gulls on every post."),
      sc("the houses on the hill", ["houses", "hill", "victorians"], "Wooden houses painted every colour, stacked up a hill so steep the streets are stairs."),
      sc("the smokehouses", ["smokehouses", "smoke", "salmon"], "Shacks on the pier puffing alder smoke, the smell of salmon everywhere."),
    ],
    environment: { buildingDensity: 0.45, treeCover: 0.15 }, finds: HARBOUR,
  }),
  room(A, 46.1905, -123.8395, {
    id: "or_astoria_cannery", name: "The cannery pier", outdoor: false,
    desc: "The floor slopes, for hosing down. This long cannery building stands out over the river on pilings, with steel tables and old canning lines along both walls. The fishing families run it together now, and on a good day the whole place is gutting, salting and smoking from dawn to dark.",
    spawns: [{ template: "or_cannery_steward", max: 1, respawnMinutes: 30 }, { template: "council_picket", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the canning lines", ["canning lines", "lines", "tables", "steel tables"], "Rows of steel tables and dead conveyors. The work's done by hand now, and fast."),
      sc("the salt bins", ["salt bins", "bins", "salt"], "Big bins of coarse grey salt, boiled out of seawater down at the beach."),
    ],
    environment: indoor("industrial", "wood"), finds: HARBOUR,
  }),
  room(A, 46.1895, -123.8235, {
    id: "or_lightship", name: "The lightship Columbia", outdoor: true,
    desc: "COLUMBIA, it says, in white letters taller than you, down the side of a red lightship moored by the old maritime museum. She once anchored off the bar to guide ships in. Now she's a bunkhouse for travellers and the place the bar pilots drink.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the lamp mast", ["mast", "lamp", "light"], "A lattice mast with a big lamp at the top, dark now except on the worst nights."),
      sc("the museum", ["museum", "maritime museum", "boats"], "A big museum of boats, half the roof gone, a Coast Guard rescue boat still tilted on its wave in the window."),
    ],
    environment: SHORE_ENV, finds: HARBOUR,
  }),
  room(A, 46.181, -123.8174, {
    id: "or_astoria_column", name: "Coxcomb Hill and the Astoria Column", outdoor: true,
    desc: "A tall concrete column stands at the top of the hill, painted all the way up in a spiral of faded scenes from Astoria's history. The town and the river are spread out below. A stair inside climbs to a little balcony at the top.",
    scenery: [
      sc("the column", ["column", "spiral", "frieze", "murals"], "A hundred and twenty-five feet of concrete, painted in a spiral frieze: canoes, ships, forts, railways. Some of it is still bright."),
      sc("the view", ["view", "river", "bridge"], "The river five miles wide, the bridge curving away to Washington, the ocean grey on the horizon."),
    ],
    environment: { buildingDensity: 0.02, treeCover: 0.4 }, finds: WILD,
  }),
  room(A, 46.181, -123.8174, {
    id: "or_astoria_column_top", name: "The top of the Astoria Column", outdoor: true, height: 38,
    desc: "The balcony at the top of the column is about as big as a table, with a railing, a hundred and twenty-five feet above the hill. The wind tugs at you. On a clear day you can see the bar breaking white, Saddle Mountain, Mount St. Helens, and every boat on the river.",
    scenery: [sc("the railing", ["railing", "balcony"], "An iron rail, cold and wet. People throw little wooden gliders off it for luck.")],
    environment: SHORE_ENV, finds: { easy: ["feather"], medium: ["scrap"], hard: ["scrap"] },
  }),
  room(A, 46.216, -123.863, {
    id: "or_megler_bridge", name: "The Astoria-Megler Bridge", outdoor: true,
    desc: "Four miles of bridge across the mouth of the Columbia: a steep climb on the Astoria side under the big truss, then low trestles skimming over the water to Washington. The wind comes straight in off the ocean. Walkers lean into it and don't stop.",
    scenery: [
      sc("the truss", ["truss", "span", "steel"], "A great steel truss high over the shipping channel, the deck climbing up to it like a ramp."),
      sc("the trestles", ["trestles", "water", "piers"], "Miles of low concrete trestle, the water close below and the wind across it."),
    ],
    environment: SHORE_ENV, finds: { easy: ["scrap"], medium: ["feather"], hard: ["wire"] },
  }),
  room(A, 46.27, -123.945, {
    id: "wa_chinook", name: "Chinook and Fort Columbia", outdoor: true,
    desc: "White barracks look down from the headland onto Chinook, where the fishing village keeps to the shore and the old army fort has the view. The village keeps salmon traps in the bay, and the fort's batteries look over the river mouth at nothing at all.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("Fort Columbia", ["fort", "fort columbia", "barracks", "batteries"], "White wooden barracks and concrete gun batteries, empty, in a mown field above the river."),
      sc("the salmon traps", ["traps", "salmon traps", "stakes"], "Lines of stakes and netting in the shallows, an old way of fishing that came back."),
    ],
    environment: TOWN_ENV, finds: HARBOUR,
  }),
  room(A, 46.305, -124.043, {
    id: "wa_ilwaco", name: "Ilwaco harbour", outdoor: true,
    desc: "Crab pots are stacked higher than the sheds along the harbour at Ilwaco, just inside the mouth of the river. There are charter boats and crabbers in rows, a boatyard, and the old port office. People here know the bar better than anyone alive, and charge to take you across it.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the crab pots", ["pots", "crab pots", "crab"], "Round steel crab pots in towers, buoys painted in each family's colours."),
      sc("the boatyard", ["boatyard", "travel lift", "hulls"], "Hulls on stands, a travel lift with its slings rotted, people scraping and caulking."),
    ],
    environment: TOWN_ENV, finds: HARBOUR,
  }),
  room(A, 46.276, -124.052, {
    id: "wa_cape_disappointment", name: "Cape Disappointment", outdoor: true,
    desc: "The Columbia ends here. Black cliffs drop into the surf from a wooded headland, and a stubby white lighthouse stands on the point. Below, the river bar breaks in long white lines. It's where Lewis and Clark saw the Pacific, and where every ship's crew still holds its breath.",
    spawns: [{ template: "deer", max: 1, respawnMinutes: 120, wildlife: { capacity: 3 } }],
    scenery: [
      sc("the lighthouse", ["lighthouse", "light", "tower"], "A white lighthouse with a black lantern room, the oldest on the coast. A ladder goes up inside."),
      sc("the bar", ["bar", "surf", "breakers", "river mouth"], "Where the river meets the ocean, the waves stand up and break in rows. Nothing crosses it lightly."),
    ],
    environment: { buildingDensity: 0.01, treeCover: 0.6 }, finds: WILD,
  }),
  room(A, 46.276, -124.052, {
    id: "wa_cape_light", name: "The Cape Disappointment lantern room", outdoor: true, height: 20,
    desc: "There's just room for you and the lamp. The great lens is gone from this iron lantern room at the top of the lighthouse, and somebody keeps the smaller one trimmed. The whole river mouth is below you: the bar, the jetties, the ocean going on and on.",
    scenery: [sc("the lamp", ["lamp", "lens", "wick"], "A ship's lamp in a cradle, its glass polished. Someone lights it when boats are out.")],
    environment: SHORE_ENV, finds: { easy: ["feather"], medium: ["lamp_oil"], hard: ["lamp_oil"] },
  }),
  room(A, 46.352, -124.054, {
    id: "wa_long_beach", name: "Long Beach", outdoor: true,
    desc: "Twenty-eight miles of flat sand run north from here without a bend. A wooden boardwalk goes through the dunes, and behind it is a town of motels and kite shops gone quiet. Razor clams are the reason to be here. On a low tide the whole town is out on the sand with shovels.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the boardwalk", ["boardwalk", "dunes", "planks"], "A raised wooden walk through the dune grass, half a mile long, sanded smooth by the wind."),
      sc("the sand", ["sand", "beach", "clams", "shovels"], "Flat hard sand to the horizon, dimpled where clams are breathing."),
    ],
    environment: SHORE_ENV, finds: BEACH,
  }),
  room(A, 46.158, -123.879, {
    id: "or_air_station", name: "The Warrenton air station", outdoor: true,
    desc: "Two orange helicopters sit in the open mouth of a hangar on the airfield south of Astoria, both still flyable, both under guard. This was the Coast Guard's. The Continuity holds it with a small detachment who keep the fences mended and the fuel locked up, and fly out sometimes, nobody knows where.",
    spawns: [{ template: "cont_regular", max: 2, respawnMinutes: 45 }, { template: "or_air_warrant", max: 1, respawnMinutes: 30 }],
    scenery: [
      sc("the helicopters", ["helicopters", "helicopter", "jayhawk"], "Two orange-and-white rescue helicopters, polished, fuelled, and watched day and night."),
      sc("the fence", ["fence", "wire", "perimeter"], "A chain-link fence topped with wire, mended in a dozen places, lit at night by a single lamp on a pole."),
    ],
    environment: { buildingDensity: 0.15, treeCover: 0.05 }, finds: { easy: ["scrap", "wire"], medium: ["oil_can", "rope"], hard: ["battery_cells"] },
  }),
  room(A, 46.165, -123.924, {
    id: "or_warrenton", name: "Warrenton", outdoor: true,
    desc: "The big-box stores south of Astoria were looted long ago, and Warrenton has turned them into barns and boat sheds. The rest is marinas, sand and flat streets. The road south to Seaside starts here, and the side road west runs out to Fort Stevens and the jetty.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "raider", max: 1, respawnMinutes: 150 }],
    scenery: [
      sc("the big-box stores", ["stores", "box stores", "barns", "car park"], "Warehouse stores with their doors off, hay stacked inside and boats on trailers in the car park."),
      sc("the marina", ["marina", "skipanon", "slips"], "A marina on a creek, its slips half empty, a few gillnetters tied up."),
    ],
    environment: TOWN_ENV, finds: TOWN,
  }),
  room(A, 46.204, -123.963, {
    id: "or_fort_stevens", name: "Fort Stevens and the wreck of the Peter Iredale", outdoor: true,
    desc: "Grass-grown concrete gun batteries hide in the dunes at the tip of Oregon, and on the beach below, the rusted ribs of a sailing ship wrecked in 1906 stick out of the sand. Beyond, the south jetty runs out a mile into the surf.",
    spawns: [{ template: "elk", max: 1, respawnMinutes: 120, wildlife: { capacity: 3 } }],
    scenery: [
      sc("the batteries", ["batteries", "battery russell", "guns", "bunkers"], "Concrete gun pits and dark magazines in the dunes, the only place on the mainland shelled in the war."),
      sc("the wreck", ["wreck", "peter iredale", "ribs", "ship"], "The bow and ribs of a four-masted barque, rust red, standing in the sand like a skeleton."),
      sc("the jetty", ["jetty", "rocks"], "A mile of piled black boulders running out into the surf."),
    ],
    environment: SHORE_ENV, finds: BEACH,
  }),
  room(A, 46.134, -123.88, {
    id: "or_fort_clatsop", name: "Fort Clatsop", outdoor: true,
    desc: "A small log stockade in the woods by the Lewis and Clark River, a replica of the fort where the expedition spent a wet, miserable winter. Its cabins have people in them again, for much the same reasons. A trail runs south through the forest towards the coast.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 60 }, { template: "elk", max: 1, respawnMinutes: 120, wildlife: { capacity: 3 } }],
    scenery: [
      sc("the stockade", ["stockade", "fort", "cabins", "logs"], "Two rows of log cabins facing each other inside a log wall, smoke from every chimney."),
      water("the spring", ["spring", "water"], "A little spring by the canoe landing.", "Cold and clean."),
    ],
    environment: { buildingDensity: 0.02, treeCover: 0.75 }, finds: WILD,
  }),

  // ---------------- The north coast and the Coast Range ----------------
  room(N, 45.6187, -123.1137, {
    id: "or_banks", name: "Banks", outdoor: true,
    desc: "Two roads to the sea split at Banks: the Sunset Highway goes on west, and the Wilson River road turns off south-west for Tillamook. The town sits at the foot of the Coast Range. Fields of hops and berries, a grain elevator, and travellers resting before the mountains.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the grain elevator", ["elevator", "grain elevator", "silo"], "A tall grey elevator by the old rail line, the town's landmark."),
      sc("the fields", ["fields", "hops", "berries"], "Hop poles and berry rows, tended, the first real farmland west of the city."),
    ],
    environment: { buildingDensity: 0.08, treeCover: 0.2 }, finds: { easy: ["wild_greens", "firewood"], medium: ["grain", "rope"], hard: ["medicinal_herbs"] },
  }),
  room(N, 45.865, -123.591, {
    id: "or_elsie", name: "The Sunset Highway at Elsie", outdoor: true,
    desc: "The highway winds through the Coast Range under dripping hemlock and alder, past an old roadhouse at Elsie and a clearing where elk graze by the road. It's a long, wet, empty stretch, and the people who live here like it that way.",
    spawns: [{ template: "elk", max: 3, respawnMinutes: 120, wildlife: { capacity: 6 } }, { template: "black_bear", max: 1, respawnMinutes: 240, wildlife: { capacity: 1 } }],
    scenery: [
      sc("the roadhouse", ["roadhouse", "café", "cafe", "porch"], "A roadhouse with a mossy roof and a porch, smoke from its chimney, a place to dry off."),
      sc("the forest", ["forest", "hemlock", "alder", "moss"], "Steep green hillsides, every branch hung with moss, logging scars healing over."),
    ],
    environment: { buildingDensity: 0.01, treeCover: 0.85 }, finds: WILD,
  }),
  room(N, 45.933, -123.5, {
    id: "or_jewell", name: "Jewell Meadows", outdoor: true,
    desc: "A broad meadow in the hills where the state used to feed the elk in winter. They still come, hundreds of them, and the hay barns are full again. The back road north climbs through the woods to Astoria.",
    spawns: [{ template: "elk", max: 4, respawnMinutes: 90, wildlife: { capacity: 8 } }, { template: "deer", max: 1, respawnMinutes: 120, wildlife: { capacity: 3 } }],
    scenery: [
      sc("the meadow", ["meadow", "grass", "herd"], "Wide wet grass in a ring of forest, elk lying in it like rocks."),
      sc("the hay barns", ["barns", "hay barns", "hay"], "Open-sided barns full of hay for the winter herd."),
    ],
    environment: { buildingDensity: 0.01, treeCover: 0.4 }, finds: WILD,
  }),
  room(N, 45.585, -123.53, {
    id: "or_wilson_river", name: "The Wilson River road", outdoor: true,
    desc: "Highway 6 follows the Wilson River down through the Tillamook State Forest, the young trees planted after the great fires now grown tall. The river is green and fast over its boulders. Up a side road, the old forest centre's footbridge still hangs over the water, and a Redoubt checkpoint stands by the road.",
    spawns: [{ template: "redoubt_rifle", max: 1, respawnMinutes: 90 }, { template: "deer", max: 2, respawnMinutes: 120, wildlife: { capacity: 4 } }],
    scenery: [
      sc("the footbridge", ["footbridge", "suspension bridge", "bridge"], "A long wooden suspension bridge over the river, bouncing as you cross."),
      sc("the checkpoint", ["checkpoint", "barrier", "logs"], "Logs across half the road and a tarp shelter. They want to know who you are, not what you've got. So far."),
      water("the river", ["river", "wilson", "pools"], "Green pools between the rapids.", "Cold and clean."),
    ],
    environment: { buildingDensity: 0.01, treeCover: 0.85 }, finds: WILD,
  }),
  room(N, 46.0245, -123.911, {
    id: "or_gearhart", name: "Gearhart", outdoor: true,
    desc: "Sheep graze the old golf links at Gearhart, behind the dunes just north of Seaside. The shingled cottages are quiet and the wide beach is empty. The Necanicum estuary comes out to the sea here, and herons work its edges.",
    spawns: [{ template: "heron", max: 1, respawnMinutes: 90, wildlife: { capacity: 3 } }],
    scenery: [
      sc("the cottages", ["cottages", "shingles"], "Grey-shingled beach houses in the dune grass, some lived in, some full of sand."),
      sc("the links", ["links", "golf", "sheep"], "The oldest golf links in the West, rough with grass, a flock of sheep on the greens."),
    ],
    environment: SHORE_ENV, finds: BEACH,
  }),
  room(N, 45.9932, -123.9226, {
    id: "or_seaside", name: "Seaside", outdoor: true, safe: true,
    desc: "A concrete promenade runs the whole length of the beach at Seaside, with the sea on one side and dead arcades on the other. The candy shops on Broadway have turned into a market and workshops. At the turnaround a bronze statue marks the end of Lewis and Clark's trail. People here boil seawater for salt and trade it up and down the coast.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the promenade", ["promenade", "prom", "turnaround", "statue"], "A mile and a half of concrete walk above the sand, and a bronze of the explorers at the turnaround."),
      sc("the salt pans", ["salt pans", "pans", "salt", "fires"], "Big shallow iron pans over driftwood fires on the beach, steaming seawater down to salt."),
      sc("Broadway", ["broadway", "arcades", "market"], "The arcade street, its machines long dead, its storefronts full of stalls."),
    ],
    environment: TOWN_ENV, finds: BEACH,
  }),
  room(N, 45.945, -123.985, {
    id: "or_tillamook_head", name: "The Tillamook Head trail", outdoor: true,
    desc: "The mud on this trail will take your boot off if you let it. It goes steeply over the forested headland between Seaside and Cannon Beach, the way Clark came to see a beached whale. Old-growth spruce, deep mud, and a gap in the trees where you can see the lighthouse on its rock offshore.",
    spawns: [{ template: "elk", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } }],
    scenery: [
      sc("the spruce", ["spruce", "trees", "old growth"], "Sitka spruce as wide as cars, their roots twisted over the path."),
      sc("Tillamook Rock", ["rock", "tillamook rock", "lighthouse", "terrible tilly"], "A lighthouse on a rock a mile out to sea, 'Terrible Tilly', battered by every storm. Nobody's lived there for decades."),
    ],
    environment: { buildingDensity: 0, treeCover: 0.9 }, finds: WILD,
  }),
  room(N, 45.9205, -123.974, {
    id: "or_ecola", name: "Ecola Point", outdoor: true,
    desc: "Waves explode white on the sea stacks below, and the whole coast south to Cannon Beach is laid out beyond them. Sea lions haul out on the stacks, and the elk come down to the meadow in the evening.",
    spawns: [{ template: "or_sea_lion", max: 1, respawnMinutes: 120, wildlife: { capacity: 3 } }],
    scenery: [
      sc("the sea stacks", ["sea stacks", "stacks", "cove"], "Black rocks standing in the surf, crowned with birds."),
      sc("the meadow", ["meadow", "grass"], "Open grass at the top of the cliff, bitten short by elk."),
    ],
    environment: SHORE_ENV, finds: WILD,
  }),
  room(N, 45.8918, -123.9615, {
    id: "or_cannon_beach", name: "Cannon Beach", outdoor: true,
    desc: "Haystack Rock stands in the surf off Cannon Beach, a great black dome of basalt with puffins on top, and at low tide you can walk to it. Behind the wide beach are streets of cedar-shingled galleries and inns. The galleries trade in salt, smoked fish and painted driftwood now.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("Haystack Rock", ["haystack rock", "haystack", "rock", "puffins"], "A two-hundred-foot dome of black rock on the beach, birds wheeling round its top."),
      sc("the galleries", ["galleries", "inns", "shingles"], "Shingled shops with carved signboards, half of them selling, half of them sleeping."),
    ],
    environment: TOWN_ENV, finds: BEACH,
  }),
  room(N, 45.884, -123.968, {
    id: "or_haystack_pools", name: "The tide pools at Haystack Rock", outdoor: true,
    desc: "At low tide you can walk right up to the foot of Haystack Rock, where the pools are thick with green anemones, purple sea stars and mussels. The tide comes back fast. Everyone has a story about someone who left it too late.",
    scenery: [
      sc("the pools", ["pools", "tide pools", "anemones", "sea stars", "mussels"], "Clear water in hollows of black rock, full of soft green anemones and starfish the colour of bruises."),
      sc("the tide", ["tide", "water", "waves"], "Out for now. Watch it."),
    ],
    environment: SHORE_ENV, finds: { easy: ["feather"], medium: ["razor_clams", "fish"], hard: ["dungeness_crab"] },
  }),
  room(N, 45.803, -123.964, {
    id: "or_arch_cape", name: "Arch Cape", outdoor: true,
    desc: "Highway 101 dives into the headland here and comes out the other side. Beside the tunnel are a creek mouth and a handful of houses. The beach runs north to Cannon Beach at low tide, round the rocks if you time it right, and the Oregon Coast Trail climbs south into the forest.",
    scenery: [
      sc("the tunnel", ["tunnel", "highway", "101"], "A short concrete tunnel through the rock, dark and dripping."),
      sc("the creek", ["creek", "arch cape creek", "bridge"], "A little creek under a footbridge, sinking into the sand before it reaches the sea."),
    ],
    environment: SHORE_ENV, finds: BEACH,
  }),
  room(N, 45.744, -123.955, {
    id: "or_neahkahnie", name: "Neahkahnie Mountain", outdoor: true,
    desc: "Highway 101 clings to the cliff of Neahkahnie Mountain, hundreds of feet above the breakers, with a trail up through the forest to the bald summit. Legend says a Spanish galleon's treasure is buried on the slope. People still dig.",
    spawns: [{ template: "elk", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } }],
    scenery: [
      sc("the cliff road", ["road", "cliff", "highway"], "The road notched into the mountainside, the sea far below with nothing in between."),
      sc("the diggings", ["diggings", "holes", "treasure"], "Old holes in the hillside where people looked for the galleon's gold."),
    ],
    environment: { buildingDensity: 0, treeCover: 0.65 }, finds: WILD,
  }),
  room(N, 45.744, -123.955, {
    id: "or_neahkahnie_summit", name: "The summit of Neahkahnie Mountain", outdoor: true, height: 30,
    desc: "From this bald, grassy top you can see the whole coast from Tillamook Head to Cape Meares, with Nehalem Bay a silver curve in the middle of it. The sea is sixteen hundred feet down. The wind up here never stops.",
    scenery: [sc("the coast", ["coast", "view", "bay"], "Headlands and beaches fading into haze both ways, the ocean filling half the sky.")],
    environment: { buildingDensity: 0, treeCover: 0.1 }, finds: WILD,
  }),
  room(N, 45.7186, -123.9351, {
    id: "or_manzanita", name: "Manzanita", outdoor: true,
    desc: "You can smell bread over the dunes at Manzanita, from a bakery on the little main street that never closed, somehow. Seven miles of sand curve south from the foot of Neahkahnie to the mouth of Nehalem Bay.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the bakery", ["bakery", "bread", "oven"], "A clay oven behind a shop, fired every morning on driftwood."),
      sc("the beach", ["beach", "sand", "spit"], "A long curve of sand running south to the bay spit."),
    ],
    environment: TOWN_ENV, finds: BEACH,
  }),
  room(N, 45.689, -123.881, {
    id: "or_wheeler", name: "Wheeler", outdoor: true,
    desc: "The remains of a sawmill stand on pilings in Nehalem Bay, and Wheeler's few blocks of wooden houses climb the bank behind it. Crabbers go out from the dock, and an excursion train once ran along the bay to Garibaldi; its tracks still make the easiest walk south.",
    scenery: [
      sc("the bay", ["bay", "nehalem bay", "marina"], "Wide, shallow and quiet, sea birds on the mud flats."),
      sc("the rail line", ["rails", "tracks", "railway"], "A rusty track along the bayshore, its ties soft, still the flattest way south."),
    ],
    environment: TOWN_ENV, finds: HARBOUR,
  }),
  room(N, 45.613, -123.942, {
    id: "or_rockaway", name: "Rockaway Beach", outdoor: true,
    desc: "The Twin Rocks stand in the surf off Rockaway Beach, one of them with a hole right through it. The motels and saltwater-taffy shops along 101 are empty. The old rail line and the highway run side by side past a chain of lakes.",
    scenery: [
      sc("Twin Rocks", ["twin rocks", "rocks", "arch"], "Two sea stacks just offshore, the bigger one pierced by an arch you could sail through."),
      sc("the motels", ["motels", "taffy", "shops"], "Faded motel signs with every letter gone."),
    ],
    environment: SHORE_ENV, finds: BEACH,
  }),
  room(N, 45.56, -123.911, {
    id: "or_garibaldi", name: "Garibaldi", outdoor: true,
    desc: "A tall brick smokestack, all that's left of the mill, marks Garibaldi from miles out in Tillamook Bay. Below it are the harbour and an old lifeboat station. The fleet works the bay and the bar, and the docks smell of diesel and crab.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "raider", max: 1, respawnMinutes: 150 }],
    scenery: [
      sc("the smokestack", ["smokestack", "stack", "chimney"], "A brick chimney taller than anything else for miles, standing alone where the mill was."),
      sc("the docks", ["docks", "fleet", "boats"], "Boats rafted three deep at the dock, nets drying on the rails."),
    ],
    environment: TOWN_ENV, finds: HARBOUR,
  }),
  room(N, 45.456, -123.844, {
    id: "or_tillamook", name: "Tillamook", outdoor: true,
    desc: "Tillamook has more cows than you'd believe, in green pastures in every direction, and the wind usually brings you the news before you see them. The town is at the head of the bay. The creamery north of town still makes cheese, and the whole valley runs on it: milk in, cheese out, everyone fed.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "commons_hand", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the pastures", ["pastures", "fields", "cows", "dairy"], "Wet green fields full of black-and-white cows, the barns steaming in the mornings."),
      sc("the courthouse square", ["square", "courthouse", "market"], "A market under the courthouse trees, cheese and butter and smoked fish."),
    ],
    environment: TOWN_ENV, finds: { easy: ["wild_greens", "rag"], medium: ["grain", "canned_food"], hard: ["tillamook_cheese"] },
  }),
  room(N, 45.471, -123.844, {
    id: "or_creamery", name: "The Tillamook creamery", outdoor: false,
    desc: "The steel vats and presses at the creamery are running again, on water power and a lot of arms. A viewing gallery looks down on the factory floor. It's run as a mutual by everyone who brings milk. Wheels of cheddar age on racks to the ceiling.",
    spawns: [{ template: "or_cheesemaker", max: 1, respawnMinutes: 30 }],
    scenery: [
      sc("the vats", ["vats", "presses", "factory"], "Steel vats of curds and whey, presses squeezing out the cheese, everyone in white aprons."),
      sc("the racks", ["racks", "cheese", "wheels", "cheddar"], "Wheels and blocks of cheese on racks up to the ceiling, aging."),
    ],
    environment: indoor("industrial", "concrete", 2), finds: { easy: ["rag"], medium: ["paper"], hard: ["tillamook_cheese"] },
  }),
  room(N, 45.419, -123.81, {
    id: "or_hangar_b", name: "Hangar B", outdoor: false,
    desc: "The hangar is a thousand feet long and fifteen storeys high, all timber, and so big it has weather of its own. It was built for blimps, in the war. The air museum's planes are still parked inside in rows, and people live in a village of tents and caravans under the curved roof.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the roof", ["roof", "arch", "timber"], "A curved timber roof so high it vanishes in haze, pigeons and swallows flying under it."),
      sc("the planes", ["planes", "aircraft", "museum"], "Old warplanes in rows, a few cannibalised for parts, one with laundry on its wings."),
    ],
    environment: indoor("industrial", "wood", 1), finds: { easy: ["scrap", "rag"], medium: ["wire", "oil_can"], hard: ["copper_coil"] },
  }),
  room(N, 45.486, -123.978, {
    id: "or_cape_meares", name: "Cape Meares", outdoor: true,
    desc: "One Sitka spruce here has no trunk to speak of, only great arms going out and up like a candelabra. They call it the Octopus Tree. Round it are steep cliffs, seabird colonies, and the shortest lighthouse in Oregon, perched on the edge.",
    scenery: [
      sc("the lighthouse", ["lighthouse", "light"], "A squat little lighthouse, barely forty feet tall, on a cliff so high it doesn't need to be."),
      sc("the Octopus Tree", ["octopus tree", "spruce", "tree"], "A huge spruce with no main trunk, six great limbs curving up like arms."),
    ],
    environment: { buildingDensity: 0, treeCover: 0.6 }, finds: WILD,
  }),
  room(N, 45.43, -123.945, {
    id: "or_netarts", name: "Netarts and Oceanside", outdoor: true,
    desc: "Rows of stakes mark out the oyster beds in the bay at Netarts, sheltered behind a long sand spit. Over the hill is the village of Oceanside, with its three arch rocks offshore. People rake clams and oysters and sell them to anyone coming past.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the oyster beds", ["oyster beds", "oysters", "stakes", "flats"], "Mud flats staked out in rows, oysters growing on strings."),
      sc("Three Arch Rocks", ["three arch rocks", "arches", "rocks"], "Three big rocks offshore, each with a hole through it, sea lions sprawled on the ledges."),
    ],
    environment: SHORE_ENV, finds: BEACH,
  }),
  room(N, 45.202, -123.962, {
    id: "or_pacific_city", name: "Pacific City and Cape Kiwanda", outdoor: true,
    desc: "The dory fleet launches straight off the sand here. Boats are pushed into the surf by hand, and run up the beach again on the waves. Above, the sandstone cape is a dune you climb on all fours, and offshore stands another Haystack Rock, bigger than Cannon Beach's.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the dories", ["dories", "dory", "boats", "fleet"], "Flat-bottomed boats on trailers on the sand, launched into the surf by hand."),
      sc("the cape", ["cape", "kiwanda", "dune", "sandstone"], "A tall dune of golden sand over sandstone cliffs, carved by the waves into caves and channels."),
    ],
    environment: SHORE_ENV, finds: BEACH,
  }),

  // ---------------- The central coast ----------------
  room(C, 45.1, -123.981, {
    id: "or_neskowin", name: "Neskowin", outdoor: true,
    desc: "Proposal Rock is a wooded island at high tide and part of the beach at low, and Neskowin is the few houses beside it where a creek meets the sea. When storms scour the sand, a ghost forest of ancient spruce stumps appears on the beach, two thousand years old.",
    scenery: [
      sc("Proposal Rock", ["proposal rock", "rock", "island"], "A wooded rock island at the creek mouth, cut off at high tide."),
      sc("the ghost forest", ["ghost forest", "stumps"], "Dozens of old stumps standing in the surf, killed when the land dropped in an earthquake."),
    ],
    environment: SHORE_ENV, finds: BEACH,
  }),
  room(C, 44.958, -124.017, {
    id: "or_lincoln_city", name: "Lincoln City", outdoor: true,
    desc: "The shortest river in the world runs out of a lake here, across the sand and into the sea. Lincoln City is strung along Highway 101 on either side of it for seven miles, all motels and outlet stores. Kites still fly here every windy day, mended and patched, because people need something to look at.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "raider", max: 1, respawnMinutes: 150 }],
    scenery: [
      sc("the D River", ["d river", "river"], "A river a hundred and twenty feet long, from Devils Lake to the sea, across the beach."),
      sc("the kites", ["kites", "kite"], "Big patched kites tugging at lines staked in the sand, dragons and fish and octopuses."),
    ],
    environment: TOWN_ENV, finds: BEACH,
  }),
  room(C, 45.035, -123.79, {
    id: "or_van_duzer", name: "The Van Duzer corridor", outdoor: true,
    desc: "Highway 18 climbs east out of Lincoln City through a corridor of old forest along the Salmon River, the trees left standing for the view. Past it the road drops into the Yamhill valley's vineyards and on, a long way, to Portland's southwest hills.",
    spawns: [{ template: "deer", max: 2, respawnMinutes: 120, wildlife: { capacity: 4 } }, { template: "raider", max: 1, respawnMinutes: 180 }],
    scenery: [
      sc("the old forest", ["forest", "trees", "fir", "spruce"], "Tall firs and spruce close on both sides of the road, the light green and dim."),
      water("the Salmon River", ["salmon river", "river"], "A clear little river by the road.", "Clean and cold."),
    ],
    environment: { buildingDensity: 0, treeCover: 0.9 }, finds: WILD,
  }),
  room(C, 44.809, -124.063, {
    id: "or_depoe_bay", name: "Depoe Bay", outdoor: true,
    desc: "The channel out of Depoe Bay is so narrow that boats slip through it with inches to spare. Behind it is a rock bowl that they call the smallest harbour in the world. A sea wall runs along the street where you can watch grey whales blow just offshore, and the spouting horns throw spray up over the road.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the harbour", ["harbour", "harbor", "channel", "boats"], "A tiny round harbour in the rocks, entered through a gap barely wider than a boat."),
      sc("the spouting horns", ["spouting horns", "horns", "spray", "sea wall"], "Holes in the basalt that blast spray over the sea wall when the waves come in."),
      sc("the whales", ["whales", "whale", "blows"], "Grey whales feeding in the kelp just offshore, blowing every few minutes."),
    ],
    environment: TOWN_ENV, finds: HARBOUR,
  }),
  room(C, 44.75, -124.064, {
    id: "or_otter_rock", name: "Otter Rock and the Devil's Punchbowl", outdoor: true,
    desc: "A headland with a collapsed sea cave in it: a great round bowl of rock that churns and boils when the tide comes in. Below it, the cove has the best surf on the coast. Lately, too, the wreckers' fires, lit on stormy nights to draw boats onto the rocks.",
    spawns: [{ template: "or_wrecker", max: 2, respawnMinutes: 120 }],
    scenery: [
      sc("the Punchbowl", ["punchbowl", "devil's punchbowl", "bowl", "cave"], "A round rock pit open to the sea, white water surging and sucking inside it."),
      sc("the fire pits", ["fires", "fire pits", "beacons"], "Blackened rings of stones on the point, where false beacons are lit."),
    ],
    environment: SHORE_ENV, finds: BEACH,
  }),
  room(C, 44.677, -124.079, {
    id: "or_yaquina_head", name: "Yaquina Head", outdoor: true,
    fishing: { habitat: "rocky" },
    desc: "A finger of black lava runs out into the sea, with the tallest lighthouse in Oregon at the end of it, white with a black lantern. Below the cliffs, cobble beaches rattle in the waves, the pools are full of life, and harbour seals sprawl on the rocks.",
    spawns: [{ template: "or_sea_lion", max: 1, respawnMinutes: 120, wildlife: { capacity: 3 } }],
    scenery: [
      sc("the lighthouse", ["lighthouse", "light", "tower"], "Ninety-three feet of white brick, its stair spiralling up to the lantern."),
      sc("the cobble beach", ["cobbles", "cobble beach", "pools", "tide pools"], "Round black stones that roar as the waves drag them, pools full of anemones between."),
    ],
    environment: SHORE_ENV, finds: BEACH,
  }),
  room(C, 44.677, -124.079, {
    id: "or_yaquina_light", name: "The Yaquina Head lantern", outdoor: true, height: 28,
    desc: "The coast runs off north and south, a hundred and fifty feet below the lantern gallery. Newport's bridge arches to the south, and on a clear day the whales' blows are everywhere.",
    scenery: [sc("the lantern", ["lantern", "lens", "lamp"], "The great lens is still here, cracked in one panel, catching the light.")],
    environment: SHORE_ENV, finds: { easy: ["feather"], medium: ["scrap"], hard: ["lamp_oil"] },
  }),
  room(C, 44.638, -124.06, {
    id: "or_nye_beach", name: "Nye Beach", outdoor: true,
    desc: "People come to Nye Beach to get warm. There's a bathhouse on the bluff where you can wash in hot seawater heated on driftwood fires, among a few streets of old wooden hotels and cottages.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the hotels", ["hotels", "cottages", "sylvia beach"], "Old wooden hotels with porches, one of them still letting rooms."),
      sc("the bathhouse", ["bathhouse", "baths", "hot water"], "A steamy shed with tubs of hot seawater, a few coins a soak."),
    ],
    environment: TOWN_ENV, finds: BEACH,
  }),
  room(C, 44.627, -124.056, {
    id: "or_newport_bayfront", name: "The Newport bayfront", outdoor: true, safe: true,
    desc: "Hundreds of sea lions bark and fight under the docks, on floats of their own. Above them is a working waterfront of fish plants, chandlers and taverns, with the fishing fleet tied up in front. The harbour office still runs the port, and the arched bridge stands over everything to the west.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "or_harbourmaster", max: 1, respawnMinutes: 30 }, { template: "or_sea_lion", max: 2, respawnMinutes: 120, wildlife: { capacity: 6 } }],
    scenery: [
      sc("the sea lion docks", ["sea lion docks", "floats", "docks"], "Floats sunk under heaps of brown sea lions, barking like a riot."),
      sc("the fish plants", ["fish plants", "plants", "chandlers", "taverns"], "Corrugated sheds on pilings where the catch is cleaned, salted and packed."),
    ],
    environment: { buildingDensity: 0.4, treeCover: 0.1 }, finds: HARBOUR,
  }),
  room(C, 44.6215, -124.056, {
    id: "or_yaquina_bridge", name: "The Yaquina Bay Bridge", outdoor: true,
    desc: "Concrete arches march out from both shores to meet one great green steel one, over the mouth of Yaquina Bay. There are art deco spires at the ends. It shook in the last earthquake and held. You cross it fast anyway.",
    scenery: [
      sc("the arch", ["arch", "steel arch", "span"], "A green steel arch high over the channel, rusting at the joints."),
      sc("the spires", ["spires", "obelisks", "pylons"], "Concrete spires at each end, art deco, streaked with salt."),
    ],
    environment: SHORE_ENV, finds: { easy: ["scrap"], medium: ["feather"], hard: ["wire"] },
  }),
  room(C, 44.617, -124.047, {
    id: "or_south_beach", name: "South Beach", outdoor: true,
    desc: "The south shore of Yaquina Bay: the marina, the old aquarium in the dunes with its great tanks, and the marine science centre beside it, where a few researchers kept working after everyone else left, and still are.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the aquarium", ["aquarium", "tanks"], "Low buildings in the dunes, their big outdoor pools now holding fish for food."),
      sc("the marina", ["marina", "south beach marina"], "A big marina full of sailboats that haven't sailed in years."),
    ],
    environment: SHORE_ENV, finds: BEACH,
  }),
  room(C, 44.617, -124.047, {
    id: "or_hatfield", name: "The marine science centre", outdoor: false,
    desc: "Crabs, anemones and baby fish fill rows of seawater tables, down the length of a long building on the bay. Salt water is pumped through by hand. Charts and tide tables cover the walls. It's a lab, a hatchery and a school, all at once.",
    spawns: [{ template: "or_marine_biologist", max: 1, respawnMinutes: 30 }],
    scenery: [
      sc("the seawater tables", ["tables", "seawater tables", "tanks", "crabs"], "Shallow tanks with seawater running through them, full of creatures being counted."),
      sc("the charts", ["charts", "tide tables", "walls"], "Tide tables in pencil, years of them, and charts of the coast with notes in three hands."),
    ],
    environment: indoor("public", "concrete"), finds: { easy: ["paper"], medium: ["first_aid_kit"], hard: ["fishing_line"] },
  }),
  room(C, 44.4268, -124.069, {
    id: "or_waldport", name: "Waldport", outdoor: true,
    desc: "A long bridge carries 101 over the Alsea at Waldport, and the bay beneath it is dotted with crab rings and clammers. Fog sits in the bay most mornings, and the town gets on with things in it.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the Alsea Bay bridge", ["bridge", "alsea bridge"], "A long concrete bridge over the bay, its arch at the south end."),
      sc("the clam flats", ["flats", "clam flats", "crab rings"], "Wide flats at low tide, people bent over them with rakes."),
    ],
    environment: TOWN_ENV, finds: HARBOUR,
  }),
  room(C, 44.311, -124.104, {
    id: "or_yachats", name: "Yachats", outdoor: true,
    desc: "The rocks at Yachats are black, and the sea goes off among them like guns. The village sits right behind, where the river comes down from the forest, and a stone path called the 804 Trail runs along the edge. Smelt run up the beach here in summer and the whole village turns out with nets.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the 804 Trail", ["804 trail", "trail", "path"], "An old wagon road turned footpath along the rocks, wild roses on one side and the sea on the other."),
      sc("the rocks", ["rocks", "basalt", "shore"], "Black lava rock, waves bursting over it, pools in every hollow."),
    ],
    environment: TOWN_ENV, finds: BEACH,
  }),
  room(C, 44.281, -124.108, {
    id: "or_cape_perpetua", name: "Cape Perpetua", outdoor: true,
    desc: "Where the forested mountain comes right down to the sea: Thor's Well, a hole in the rock that drains the ocean and fills again, the Devil's Churn, a narrow chasm where the waves explode, and old spruce on the slopes above. The wreckers have been seen here too.",
    spawns: [{ template: "or_wrecker", max: 1, respawnMinutes: 150 }, { template: "deer", max: 1, respawnMinutes: 120, wildlife: { capacity: 3 } }],
    scenery: [
      sc("the well in the rock", ["well", "thor's well", "hole"], "A round hole in the flat rock shelf that swallows the sea and then spits it out again."),
      sc("the churn", ["churn", "devil's churn", "chasm"], "A slot in the rock where the waves run in and burst upward, white and roaring."),
    ],
    environment: { buildingDensity: 0, treeCover: 0.7 }, finds: WILD,
  }),
  room(C, 44.137, -124.128, {
    id: "or_heceta_head", name: "Heceta Head", outdoor: true,
    desc: "The brightest light on the coast is lit again every night, in a white lighthouse on a cliff over a sheltered cove. The keeper's white house stands below on the slope, and the beach beyond runs south all the way to Florence.",
    spawns: [{ template: "or_lighthouse_keeper", max: 1, respawnMinutes: 30 }],
    scenery: [
      sc("the lighthouse", ["lighthouse", "light", "lens"], "A slim white tower with a red-roofed lantern, its lens turning at night, lit by hand."),
      sc("the keeper's house", ["house", "keeper's house", "cottage"], "A big white Queen Anne house on the slope, its lamp in the window at night."),
    ],
    environment: SHORE_ENV, finds: BEACH,
  }),
  room(C, 44.122, -124.126, {
    id: "or_sea_lion_caves", name: "The sea lion caves", outdoor: false,
    desc: "You smell it before the elevator shaft, and before the long stair: an enormous sea cave in the cliff south of Heceta Head. Inside, the roar of the waves and the barking of hundreds of sea lions fills a cavern as tall as a church.",
    spawns: [{ template: "or_sea_lion", max: 3, respawnMinutes: 120, wildlife: { capacity: 8 } }],
    scenery: [
      sc("the cavern", ["cavern", "cave", "ceiling"], "A huge vaulted space of dark rock, the sea surging in at the bottom."),
      sc("the elevator shaft", ["elevator", "shaft", "stair"], "An old elevator shaft and a stair in the rock, the elevator long dead."),
    ],
    environment: { buildingDensity: 0, treeCover: 0, building: { kind: "public", material: "concrete", condition: "damaged", floors: 1 } }, finds: { easy: ["feather"], medium: ["fish"], hard: ["fish"] },
  }),
  room(C, 43.968, -124.105, {
    id: "or_florence", name: "Florence", outdoor: true,
    desc: "A lovely art deco bridge crosses the Siuslaw at Florence, beside a row of wooden storefronts on the waterfront. Boats come up from the bar to unload, and the dunes begin just across the water.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the Siuslaw bridge", ["bridge", "siuslaw bridge", "spires"], "A drawbridge with art deco towers, its lift span stuck up, a ferry of planks running under it."),
      sc("Old Town", ["old town", "storefronts", "waterfront"], "A street of wooden storefronts along the river, lamps in their windows."),
    ],
    environment: TOWN_ENV, finds: HARBOUR,
  }),
  room(C, 43.958, -124.13, {
    id: "or_south_jetty", name: "The Siuslaw south jetty", outdoor: true,
    desc: "Driftwood lies piled above the tide line where the long rock jetty runs out from the mouth of the Siuslaw. Crabbers work from its dock. The beach runs south from here along the edge of the dunes for forty miles.",
    scenery: [
      sc("the jetty", ["jetty", "rocks", "crab dock"], "Piled boulders out into the surf, and a crabbing dock off the side."),
      sc("the driftwood", ["driftwood", "logs"], "Whole trees thrown up on the beach, silvered and smooth."),
    ],
    environment: SHORE_ENV, finds: BEACH,
  }),
  room(C, 43.9, -124.13, {
    id: "or_dunes", name: "The Oregon Dunes", outdoor: true,
    desc: "Whole trees stand up to their necks in sand here. The dunes go on for miles between the forest and the sea, hundreds of feet high and rippled by the wind. Walking here is slow and hot even in fog. Old dune buggies lie half buried, and the wind never stops reshaping everything.",
    scenery: [
      sc("the dunes", ["dunes", "sand", "ridges"], "Ridges of pale sand rolling away like a frozen sea."),
      sc("the dune buggies", ["buggies", "dune buggies", "wrecks"], "Sand-filled buggies with roll cages, buried to their seats."),
    ],
    environment: { buildingDensity: 0, treeCover: 0.1 }, finds: { easy: ["firewood"], medium: ["scrap", "sea_salt"], hard: ["fishing_line"] },
  }),
];
