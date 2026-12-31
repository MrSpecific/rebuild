// Over the Blue Mountains from the plateau (plateau.ts): up I-84 from Pendleton by Deadman Pass,
// Meacham and the summit, down to Hilgard and the Grande Ronde valley (La Grande, Island City,
// Cove, Union, Hot Lake, Elgin), and on over the hill to North Powder and Baker City. Back ways:
// US 395 south from Pilot Rock to Ukiah and Lehman Hot Springs, and Route 204 from Athena over
// Tollgate to Elgin.

import type { Template } from "../../engine/content";
import type { CharacterDef } from "../../engine/dialog";
import type { QuestDef } from "../../engine/quests";
import type { AreaDef, Zone } from "../../engine/types";
import type { PlaceSeed } from "../atlas";
import type { NorthWay } from "../north/ways";
import { person } from "../portland/characters";
import { FARM, FOREST_ENV, GARAGE, MOUNTAIN, OPEN_ENV, TOWN, TOWN_ENV, body, door, indoor, lines, road, roomsFor, sc, stats, trail, water } from "./kit";

const room = roomsFor("oldtown", "hand:blues");
const B = "or_blue_mountains", G = "or_grande_ronde", K = "or_powder_river";
const PINES = { easy: ["firewood", "wild_greens"], medium: ["medicinal_herbs", "feather"], hard: ["hide"] };
const PASS_ENV = { buildingDensity: 0.02, treeCover: 0.55 };

export const BLUES_ZONES: Zone[] = [
  { id: B, name: "The Blue Mountains", hub: "or_meacham", region: "heartland", coords: { lat: 45.5068, lon: -118.424 },
    desc: "The long timbered range between the plateau and the Grande Ronde: I-84 climbing Emigrant Hill to Deadman Pass and the summit, the old railroad town of Meacham, and the back roads south to Ukiah and north over Tollgate. Snow closes the passes for weeks at a time.",
    environment: { terrain: "mountains", biome: "temperate_forest", treeCover: 0.7, buildingDensity: 0.01, waterCover: 0.01, elevationM: 1150 } },
  { id: G, name: "The Grande Ronde valley", hub: "or_la_grande", region: "heartland", coords: { lat: 45.3246, lon: -118.0877 },
    desc: "A round, flat valley ringed by mountains, with La Grande at its western edge and Island City, Cove, Union and Elgin scattered across the farmland. The railroad still runs through it, and so, slowly, does the Grande Ronde River.",
    environment: { terrain: "plains", biome: "grassland", treeCover: 0.15, buildingDensity: 0.1, waterCover: 0.02, elevationM: 840 } },
  { id: K, name: "The Powder River country", hub: "or_baker_city", region: "heartland", coords: { lat: 44.7765, lon: -117.832 },
    desc: "High sagebrush valley under the Elkhorns: North Powder at the top, Baker City in the middle with its brick Main Street and its gold-rush hotel, and Flagstaff Hill above, where the Oregon Trail ruts still show.",
    environment: { terrain: "plains", biome: "grassland", treeCover: 0.1, buildingDensity: 0.08, waterCover: 0.01, elevationM: 1040 } },
];

export const BLUES_AREAS: AreaDef[] = [
  // ---- The Blue Mountains
  room(B, 45.605, -118.505, {
    id: "or_deadman_pass", name: "Deadman Pass", outdoor: true,
    desc: "The rest area at the top of Emigrant Hill, where I-84 levels out after the long climb from Pendleton. The view goes back down over the whole plateau, brown and gold to the Columbia. Truckers' chains still hang on the fence where somebody meant to come back for them.",
    spawns: [{ template: "highway_bandit", max: 1, respawnMinutes: 90 }],
    scenery: [sc("the view", ["view", "plateau", "emigrant hill"], "The highway falls away in long curves to the wheat, and Pendleton is a smudge by its river."), sc("the chains", ["chains", "fence", "tire chains"], "Rusted tire chains hung over the rest-area fence, a dozen sets.")],
    environment: PASS_ENV, finds: { easy: ["scrap", "rag"], medium: ["rope", "wire"], hard: ["fuel_can"] },
  }),
  room(B, 45.5398, -118.4626, {
    id: "or_emigrant_springs", name: "Emigrant Springs", outdoor: true,
    desc: "A state park in the pines where the wagon trains stopped for water on their way west. The spring still runs into a stone basin. People camp under the big trees and the log shelter keeps the snow off a few of them.",
    scenery: [water("the spring", ["spring", "basin", "water"], "Clear water bubbling into a stone basin.", "You drink from the spring. It is cold enough to ache."), sc("the trail marker", ["marker", "plaque", "oregon trail"], "A bronze plaque on a rock.", { read: "OREGON TRAIL. EMIGRANTS CAMPED HERE BEFORE THE DESCENT TO THE UMATILLA." })],
    environment: FOREST_ENV, tags: ["wild"], finds: PINES,
  }),
  room(B, 45.5068, -118.424, {
    id: "or_meacham", name: "Meacham", outdoor: true, safe: true,
    desc: "Snow fences lean along the meadow at Meacham, where the railroad once kept snowplows and a pusher engine. There's a handful of houses and a closed store. Everybody crossing the mountains stops here, so a little inn has come back, with a woodstove and a pot of something always on.",
    spawns: [{ template: "or_pass_keeper", max: 1, respawnMinutes: 30 }, { template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the inn", ["inn", "woodstove", "stove", "pot"], "A two-storey frame house with smoke from its chimney and boots lined up on the porch."), sc("the snowplow", ["snowplow", "plow", "rotary", "railroad"], "A rusted rotary snowplow on a stub of track, its blades taller than a person.")],
    environment: { buildingDensity: 0.05, treeCover: 0.35 }, finds: TOWN,
  }),
  room(B, 45.4415, -118.3965, {
    id: "or_blue_summit", name: "Blue Mountain summit", outdoor: true,
    desc: "The top of the range on I-84, over four thousand feet, where the highway runs through a cut in the pines and the wind never really stops. A green sign marks the summit. In winter the drifts bury the guardrails and the road is shut until the pass crew digs it out.",
    spawns: [{ template: "elk", max: 2, respawnMinutes: 90 }],
    scenery: [sc("the summit sign", ["sign", "summit sign"], "A green highway sign.", { read: "BLUE MOUNTAIN SUMMIT. ELEV 4193." }), sc("the drifts", ["drifts", "snow", "guardrails"], "Old snow banked grey against the guardrails, even late in spring.")],
    environment: PASS_ENV, tags: ["wild"], finds: MOUNTAIN,
  }),
  room(B, 45.3423, -118.2347, {
    id: "or_hilgard", name: "Hilgard Junction", outdoor: true,
    desc: "Where the highway comes down out of the mountains to the Grande Ronde River, in a narrow canyon of pines and basalt. Route 244 turns off up the river toward Ukiah. The state park on the bank is a good place to rest before the last miles into La Grande.",
    scenery: [water("the Grande Ronde River", ["river", "grande ronde", "water"], "A clear mountain river over round stones.", "You drink from the river. Cold and clean."), sc("the junction sign", ["sign", "junction sign", "244"], "A highway sign.", { read: "OR 244 UKIAH 50. LA GRANDE 8." })],
    environment: { buildingDensity: 0.01, treeCover: 0.6, waterCover: 0.1 }, tags: ["wild"], finds: { easy: ["firewood", "feather"], medium: ["fish", "fish_hook"], hard: ["fishing_line"] },
  }),
  room(B, 45.1338, -118.9311, {
    id: "or_ukiah", name: "Ukiah", outdoor: true,
    desc: "The road up from Pilot Rock climbs all day and comes out at Ukiah, in a high valley of meadows and pine. Elk hunters used to fill it every fall. Now the hunters live here, and the one store trades in hides, meat and ammunition.",
    spawns: [{ template: "or_elk_hunter", max: 1, respawnMinutes: 30 }, { template: "elk", max: 1, respawnMinutes: 120 }],
    scenery: [sc("the store", ["store", "hides", "racks"], "A false-fronted store with elk racks nailed over the door and hides drying on the porch rail."), sc("the meadow", ["meadow", "camas", "valley"], "Wet meadow full of blue camas flowers in spring.")],
    environment: { buildingDensity: 0.04, treeCover: 0.4 }, finds: { easy: ["firewood", "raw_meat"], medium: ["hide", "jerky"], hard: ["hide"] },
  }),
  room(B, 45.2181, -118.5976, {
    id: "or_lehman_springs", name: "Lehman Hot Springs", outdoor: true,
    desc: "Hot water steaming out of the hillside into an old resort pool, deep in the forest on Route 244. The lodge has fallen in, but the pool is clean and warm, and travellers soak here between Ukiah and the Grande Ronde.",
    scenery: [water("the hot pool", ["pool", "hot springs", "springs", "water"], "A big concrete pool full of steaming, faintly sulphurous water.", "You drink a little. Warm and tasting of eggs."), sc("the lodge", ["lodge", "ruin", "roof"], "A log lodge with its roof collapsed into the middle.")],
    environment: FOREST_ENV, tags: ["wild", "shelter"], finds: PINES,
  }),
  room(B, 45.7814, -118.0889, {
    id: "or_tollgate", name: "Tollgate", outdoor: true,
    desc: "The cabins at Tollgate stand on the very crest of the Blue Mountains, where Route 204 crosses from the Walla Walla side to the Grande Ronde. There was a real tollgate here once, for the wagon road. Snow lies deep in winter, and the cabins are full of people who would rather be snowed in than anywhere else.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 60 }],
    scenery: [sc("the cabins", ["cabins", "cabin", "chimneys"], "Small log and plank cabins under the firs, half of them smoking."), sc("the old tollgate", ["tollgate", "gate", "post"], "A replica tollgate pole by the road, painted white and red.", { read: "TOLL. WAGONS 50 CENTS." })],
    environment: FOREST_ENV, finds: MOUNTAIN,
  }),

  // ---- The Grande Ronde valley
  room(G, 45.3246, -118.0877, {
    id: "or_la_grande", name: "La Grande", outdoor: true, safe: true,
    desc: "Adams Avenue, the main street of La Grande, with brick blocks and an old theatre marquee, and the Blue Mountains rising straight up behind the town. It is the biggest town between Pendleton and Boise, and people come from all over the valley to trade.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [sc("the marquee", ["marquee", "theatre", "theater"], "A tall marquee with half its bulbs.", { read: "NOW SHOWING: MARKET SATURDAY." }), sc("the brick blocks", ["blocks", "brick", "storefronts"], "Two-storey brick fronts with tin cornices, some of them open for business.")],
    environment: TOWN_ENV, finds: TOWN,
  }),
  room(G, 45.3185, -118.0845, {
    id: "or_eou", name: "Eastern Oregon University", outdoor: true,
    desc: "A small college on the hill above town, its lawns turned to vegetable beds and its dorms full of families. The library is open, after a fashion: you can read anything you like as long as you read it there.",
    scenery: [sc("the library", ["library", "books", "stacks"], "A brick library with its windows propped open and readers at every table."), sc("the beds", ["beds", "vegetables", "lawns"], "Raised beds of potatoes and squash where the quad used to be.")],
    environment: { buildingDensity: 0.3, treeCover: 0.3 }, finds: { easy: ["paper", "potato"], medium: ["matches", "pdx_seed_packet"], hard: ["bandage"] },
  }),
  room(G, 45.3335, -118.079, {
    id: "or_la_grande_yard", name: "The La Grande rail yard", outdoor: true,
    desc: "The Union Pacific line comes down off the mountains into La Grande and spreads out into a dozen tracks along the east side of town. A switch engine is running again on wood gas, shunting a few boxcars of grain. The dispatcher keeps the line from here.",
    spawns: [{ template: "or_dispatcher", max: 1, respawnMinutes: 30 }, { template: "survivor", max: 1, respawnMinutes: 60 }],
    scenery: [sc("the switch engine", ["engine", "switch engine", "switch", "locomotive", "switcher", "wood gas"], "A yellow switch engine with a homemade gas generator bolted behind its cab, smoking."), sc("the boxcars", ["boxcars", "cars", "grain"], "A few boxcars, doors open, full of sacked grain.")],
    environment: { buildingDensity: 0.1, treeCover: 0.05 }, finds: GARAGE,
  }),
  room(G, 45.3412, -118.0472, {
    id: "or_island_city", name: "Island City", outdoor: true,
    desc: "The road splits for Elgin and Cove at Island City, on the flat between two arms of the Grande Ronde River. The big grain elevator still stands over everything, and the co-op weighs and buys from its old scale house.",
    scenery: [sc("the grain elevator", ["elevator", "grain elevator", "silos"], "A tall concrete elevator, white and stained, the tallest thing in the valley."), sc("the scale house", ["scale house", "scales", "co-op"], "A tin shed by a truck scale, with a chalkboard of prices.")],
    environment: { buildingDensity: 0.12, treeCover: 0.1 }, finds: FARM,
  }),
  room(G, 45.2965, -117.8074, {
    id: "or_cove", name: "Cove", outdoor: true,
    desc: "Cherry trees run up the slope behind Cove until the mountains get too steep for them, on the east side of the valley. The swimming pool is fed by a warm spring. Cove is quieter than La Grande and likes it that way.",
    scenery: [sc("the orchards", ["orchards", "orchard", "cherry trees"], "Cherry trees in rows up the hillside."), water("the warm pool", ["pool", "warm spring", "water"], "An old outdoor pool fed by a warm spring.", "You drink a handful. Warm and slightly mineral.")],
    environment: { buildingDensity: 0.05, treeCover: 0.35 }, finds: { easy: ["wild_greens", "apple"], medium: ["cherries", "egg"], hard: ["pdx_seed_packet"] },
  }),
  room(G, 45.2085, -117.8648, {
    id: "or_union", name: "Union", outdoor: true,
    desc: "Union has a street of Victorian houses, the experiment station's fields and a stockyard, and on sale days the stockyard wins. It's the old county seat, at the south end of the valley. The cattle sale runs here now that the trucks don't, and you can hear it from a mile off.",
    scenery: [sc("the stockyard", ["stockyard", "pens", "cattle"], "Plank pens full of cattle, and men on the rails arguing."), sc("the Victorian houses", ["houses", "victorians", "porches"], "Tall painted houses with deep porches.")],
    environment: TOWN_ENV, finds: FARM,
  }),
  room(G, 45.244, -117.9595, {
    id: "or_hot_lake", name: "Hot Lake Springs", outdoor: true,
    desc: "A great brick hotel beside a steaming lake, at the foot of the hills between La Grande and Union. It was a sanatorium once, then an asylum, then a hotel again. Now it is an infirmary run by a nurse who doesn't believe in ghosts and won't go upstairs after dark anyway.",
    spawns: [{ template: "or_hot_lake_nurse", max: 1, respawnMinutes: 30 }],
    scenery: [sc("the hotel", ["hotel", "sanatorium", "building"], "Three storeys of brick, with a long porch and rows of narrow windows."), water("the hot lake", ["lake", "hot lake", "steam", "water"], "A shallow lake steaming even in summer.", "You scoop up a little. It is hot and tastes of minerals.")],
    environment: { buildingDensity: 0.08, treeCover: 0.1, waterCover: 0.3 }, tags: ["shelter"], finds: { easy: ["rag", "wild_greens"], medium: ["medicinal_herbs", "bandage"], hard: ["bandage"] },
  }),
  room(G, 45.5646, -117.9177, {
    id: "or_elgin", name: "Elgin", outdoor: true,
    desc: "Logs lie stacked at both ends of Elgin, where the Grande Ronde comes out of its canyon at the north end of the valley. The old opera house and city hall share one big brick building. Logs still come down from the hills, and Route 204 climbs away west over Tollgate.",
    scenery: [sc("the opera house", ["opera house", "city hall", "brick building"], "A two-storey brick building, the opera house above and city hall below."), sc("the log deck", ["logs", "log deck", "mill"], "A deck of pine logs waiting by the old mill.")],
    environment: { buildingDensity: 0.1, treeCover: 0.4 }, finds: { easy: ["firewood", "scrap"], medium: ["plank", "nails"], hard: ["rope"] },
  }),

  // ---- The Powder River country
  room(K, 45.029, -117.918, {
    id: "or_north_powder", name: "North Powder", outdoor: true,
    desc: "The wind has the main street of North Powder to itself most days. The highway comes over the hill here from the Grande Ronde into the Powder River valley. The Elkhorn Mountains stand up white to the west. A café has opened in the old gas station, and travellers swap news over bad coffee and good pie.",
    scenery: [sc("the café", ["cafe", "café", "gas station", "pie"], "An old gas station with tables where the pumps were and a hand-lettered sign: PIE."), sc("the Elkhorns", ["elkhorns", "mountains", "peaks"], "A wall of snowy peaks across the valley.")],
    environment: OPEN_ENV, finds: { easy: ["grain", "rag"], medium: ["canned_food", "egg"], hard: ["fuel_can"] },
  }),
  room(K, 44.7765, -117.832, {
    id: "or_baker_city", name: "Baker City", outdoor: true, safe: true,
    desc: "Main Street in Baker City: a long run of stone and brick from the gold-rush years, with the Geiser Grand's corner tower over all of it. The Powder River runs behind the stores. Prospectors are back in the hills, and gold dust is good money here again.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [sc("the stone fronts", ["fronts", "stone", "brick", "stores"], "Old stone and brick, with the dates cut over the doors: 1889, 1901."), water("the Powder River", ["river", "powder river", "water"], "A small clear river behind the stores.", "You drink from the river. Cold, with a faint taste of iron.")],
    environment: TOWN_ENV, finds: TOWN,
  }),
  room(K, 44.7765, -117.832, {
    id: "or_geiser_grand", name: "The Geiser Grand", outdoor: false,
    desc: "Stained glass covers the whole ceiling over the dining room of the grand old hotel on Main Street, and the bar is mahogany. The assayer has a table in the corner where the gold is weighed, and everything else in town is priced from that table.",
    spawns: [{ template: "or_assayer", max: 1, respawnMinutes: 30 }],
    scenery: [sc("the stained-glass ceiling", ["ceiling", "stained glass", "glass"], "A big stained-glass ceiling, cracked in two places and lit from above."), sc("the assay scales", ["scales", "assay scales", "gold"], "A pair of brass scales under a glass dome, and a tin of gold dust.")],
    environment: indoor("commercial", "masonry", 3), tags: ["shelter"], finds: { easy: ["rag", "paper"], medium: ["matches", "canned_food"], hard: ["bandage"] },
  }),
  room(K, 44.8137, -117.7286, {
    id: "or_flagstaff_hill", name: "Flagstaff Hill", outdoor: true,
    desc: "A sagebrush hill above the valley east of Baker City, where the interpretive center looks out over the Oregon Trail. The wagon ruts still run across the slope below, as clear as the day they were cut. From up here you can see anyone coming for miles.",
    scenery: [sc("the ruts", ["ruts", "wagon ruts", "oregon trail", "trail"], "Twin grooves worn into the hillside by thousands of wagons."), sc("the interpretive center", ["center", "centre", "museum", "wagons"], "A long low building with life-size wagons inside, its windows shuttered.")],
    environment: { buildingDensity: 0.01, treeCover: 0.02 }, tags: ["wild"], finds: { easy: ["firewood", "wild_greens"], medium: ["medicinal_herbs", "feather"], hard: ["hide"] },
  }),
];

export const BLUES_WAYS: NorthWay[] = [
  road("or_deadman_pass", "or_emigrant_springs", "south-east along I-84 to Emigrant Springs", "north-west along I-84 to Deadman Pass"),
  road("or_emigrant_springs", "or_meacham", "east along I-84 to Meacham", "west along I-84 to Emigrant Springs"),
  road("or_meacham", "or_blue_summit", "south up I-84 to the summit", "north down I-84 to Meacham"),
  road("or_blue_summit", "or_hilgard", "south-east down the long grade to Hilgard", "north-west up the long grade to the summit", { hours: 4.5 }),
  road("or_hilgard", "or_la_grande", "east down the river to La Grande", "west up the river to Hilgard"),
  road("or_hilgard", "or_lehman_springs", "south-west up Route 244 to Lehman Hot Springs", "north-east down Route 244 to Hilgard", { hours: 8.5 }),
  road("or_lehman_springs", "or_ukiah", "west on Route 244 to Ukiah", "east on Route 244 to Lehman Hot Springs"),
  road("or_la_grande", "or_eou", "up the hill to the university", "down the hill to Adams Avenue"),
  road("or_la_grande", "or_la_grande_yard", "across to the rail yard", "back to Adams Avenue"),
  road("or_la_grande", "or_island_city", "east to Island City", "west to La Grande"),
  road("or_la_grande", "or_hot_lake", "south-east along the hills to Hot Lake", "north-west along the hills to La Grande"),
  trail("or_eou", "or_hot_lake", "south-east along the foot of the hills to Hot Lake", "north-west along the foot of the hills to the university"),
  trail("or_la_grande_yard", "or_island_city", "east along the tracks to Island City", "west along the tracks to the rail yard"),
  road("or_island_city", "or_elgin", "north up Route 82 to Elgin", "south down Route 82 to Island City"),
  road("or_island_city", "or_cove", "east across the valley to Cove", "west across the valley to Island City"),
  road("or_cove", "or_union", "south along the foothills to Union", "north along the foothills to Cove"),
  road("or_hot_lake", "or_union", "south-east to Union", "north-west to Hot Lake"),
  road("or_elgin", "or_tollgate", "west up Route 204 to Tollgate", "east down Route 204 to Elgin", { hours: 9 }),
  road("or_union", "or_north_powder", "south over the hill to North Powder", "north over the hill to Union"),
  road("or_north_powder", "or_baker_city", "south down the valley to Baker City", "north up the valley to North Powder"),
  door("or_baker_city", "or_geiser_grand", "into the Geiser Grand", "out to Main Street"),
  trail("or_flagstaff_hill", "or_north_powder", "north-west along the Oregon Trail ruts to North Powder", "south-east along the Oregon Trail ruts to Flagstaff Hill"),
  road("or_baker_city", "or_flagstaff_hill", "north-east up to Flagstaff Hill", "south-west down to Baker City"),
];

/** The ways in from the plateau. */
export const BLUES_ENTRANCES: NorthWay[] = [
  road("or_pendleton_main", "or_deadman_pass", "south-east up I-84 over Emigrant Hill to Deadman Pass", "north-west down Emigrant Hill to Pendleton", { hours: 7 }),
  road("cv_mill_yard", "or_ukiah", "south up US 395 into the Blue Mountains to Ukiah", "north down US 395 to Pilot Rock", { hours: 10 }),
  road("or_athena", "or_tollgate", "east by Weston and up Route 204 to Tollgate", "west down Route 204 by Weston to Athena", { hours: 10 }),
];

export const BLUES_PLACES: PlaceSeed[] = [
  { id: "or_deadman_pass", name: "Deadman Pass", kind: "landmark" },
  { id: "or_emigrant_springs", name: "Emigrant Springs", kind: "park" },
  { id: "or_meacham", name: "Meacham", kind: "street" },
  { id: "or_blue_summit", name: "Blue Mountain summit", kind: "landmark" },
  { id: "or_hilgard", name: "Hilgard Junction", kind: "park" },
  { id: "or_ukiah", name: "Ukiah", kind: "street" },
  { id: "or_lehman_springs", name: "Lehman Hot Springs", kind: "landmark" },
  { id: "or_tollgate", name: "Tollgate", kind: "camp" },
  { id: "or_la_grande", name: "La Grande", kind: "street" },
  { id: "or_eou", name: "Eastern Oregon University", kind: "campus" },
  { id: "or_la_grande_yard", name: "The La Grande rail yard", kind: "station" },
  { id: "or_island_city", name: "Island City", kind: "street" },
  { id: "or_cove", name: "Cove", kind: "farm" },
  { id: "or_union", name: "Union", kind: "street" },
  { id: "or_hot_lake", name: "Hot Lake Springs", kind: "building" },
  { id: "or_elgin", name: "Elgin", kind: "street" },
  { id: "or_north_powder", name: "North Powder", kind: "street" },
  { id: "or_baker_city", name: "Baker City", kind: "street" },
  { id: "or_flagstaff_hill", name: "Flagstaff Hill", kind: "landmark" },
];
export const BLUES_PLACE_OF: Record<string, string> = { or_geiser_grand: "or_baker_city" };

const talker = (name: string, keywords: string[], desc: string, st: ReturnType<typeof stats>, talk: string[], quests: string[], weight: number) =>
  body(name, keywords, desc, st, { temper: "defensive", role: "survivor", moralCode: "honorable", roams: false, attack: { damage: "1d6", verb: "swings at", styles: ["bash"] }, talk },
    { attrs: { quests, weight } });

export const BLUES_TEMPLATES: Record<string, Template> = {
  or_pass_keeper: talker("the pass keeper", ["pass keeper", "keeper", "innkeeper"],
    "A broad, red-faced innkeeper in a wool cap who keeps the stove going at Meacham and the road open over the summit, as far as one person and a shovel can. Try 'talk keeper'.",
    stats(15, 14, 11, 15, 12), ["\"Pass is open. For today.\"", "\"Nobody freezes on my mountain if I can help it.\""], ["or_wood_for_the_summit"], 80),
  or_elk_hunter: talker("the elk hunter", ["elk hunter", "hunter", "storekeeper"],
    "A lean, quiet hunter in faded camouflage who runs the store at Ukiah and knows every elk trail from here to the John Day. Try 'talk hunter'.",
    stats(14, 13, 14, 14, 13), ["\"Herd's coming down early. Hard winter.\"", "\"Hides, meat, cartridges. That's what we trade.\""], ["or_hides_for_ukiah"], 75),
  or_dispatcher: talker("the dispatcher", ["dispatcher", "railroader", "yardmaster"],
    "A wiry railroader in a striped cap with a pencil behind one ear and a timetable in every pocket, who means to get a train running from La Grande to Baker City before the snow. Try 'talk dispatcher'.",
    stats(12, 11, 12, 13, 15), ["\"One engine, three cars, sixty miles of track. How hard can it be?\"", "\"Track's the thing. You can't run a train on hope.\""], ["or_walk_the_line"], 78),
  or_hot_lake_nurse: talker("the nurse", ["nurse", "matron", "healer"],
    "A brisk nurse in a cardigan over scrubs who runs the infirmary at Hot Lake and has no patience for talk of ghosts. Try 'talk nurse'.",
    stats(12, 11, 12, 13, 15), ["\"Wash your hands. Then we can talk.\"", "\"There are no ghosts. The third floor is closed for the drafts.\""], ["or_herbs_for_hot_lake"], 82),
  or_assayer: talker("the assayer", ["assayer", "gold buyer", "banker"],
    "A neat, careful assayer in a waistcoat and sleeve garters who weighs gold at a corner table in the Geiser Grand, and whose word on what it's worth is law in Baker City. Try 'talk assayer'.",
    stats(11, 10, 11, 12, 16), ["\"Gold's honest. People less so.\"", "\"Twenty grains to the pennyweight, and don't try to tell me otherwise.\""], ["or_riders_on_the_trail"], 76),
};

const visit = (area: string, label: string) => ({ type: "visit" as const, area, label });
const collect = (template: string, count: number, label: string) => ({ type: "collect" as const, template, count, label });

export const BLUES_QUESTS: Record<string, QuestDef> = {
  or_wood_for_the_summit: { id: "or_wood_for_the_summit", title: "Wood for the Summit", giver: "or_pass_keeper",
    returnTo: "Talk to the pass keeper at Meacham ('talk keeper').",
    offer: "The keeper jerks a thumb at the woodpile. \"There's a warming hut at the summit, and it's empty. Bring me six armloads of firewood and I'll get it stocked before somebody gets caught up there.\"",
    reminder: "\"Six armloads of firewood.\"", complete: "The keeper loads the wood onto a sled. \"That's a few people who'll see spring.\"",
    objectives: [collect("firewood", 6, "Bring the pass keeper six armloads of firewood")], rewards: { xp: 100, scrap: 15, items: ["wool_blanket"] } },
  or_hides_for_ukiah: { id: "or_hides_for_ukiah", title: "Hides for Winter", giver: "or_elk_hunter",
    returnTo: "Talk to the hunter at Ukiah ('talk hunter').",
    offer: "The hunter looks at the empty racks. \"Need hides for the winter trade, and the herd's high up yet. Bring me three and I'll make it worth your while.\"",
    reminder: "\"Three hides.\"", complete: "The hunter runs a hand over each hide, nods, and hands you a parcel of jerky.",
    objectives: [collect("hide", 3, "Bring the hunter three hides")], rewards: { xp: 110, scrap: 20, items: ["jerky", "jerky"] } },
  or_walk_the_line: { id: "or_walk_the_line", title: "Walk the Line", giver: "or_dispatcher",
    returnTo: "Talk to the dispatcher at the La Grande rail yard ('talk dispatcher').",
    offer: "The dispatcher unrolls a track chart. \"I need somebody to walk the line and tell me what's on it. Go down by Union, over to North Powder, and on to Baker City, and come back and tell me.\"",
    reminder: "\"Union, North Powder, Baker City.\"", complete: "The dispatcher scribbles on the chart for a long time. \"A rockfall and two bad culverts. We can fix that.\"",
    objectives: [visit("or_union", "Walk the line to Union"), visit("or_north_powder", "Then over the hill to North Powder"), visit("or_baker_city", "And on to Baker City")], rewards: { xp: 150, scrap: 25, items: ["canned_food"] } },
  or_herbs_for_hot_lake: { id: "or_herbs_for_hot_lake", title: "Herbs for Hot Lake", giver: "or_hot_lake_nurse",
    returnTo: "Talk to the nurse at Hot Lake Springs ('talk nurse').",
    offer: "The nurse checks a shelf of jars. \"Willow bark, yarrow, anything that grows on those hills and does some good. Four bunches of medicinal herbs, please.\"",
    reminder: "\"Four bunches of herbs.\"", complete: "The nurse sorts the herbs into jars and labels them in neat capitals. \"Thank you. Truly.\"",
    objectives: [collect("medicinal_herbs", 4, "Bring the nurse four bunches of medicinal herbs")], rewards: { xp: 100, scrap: 15, items: ["bandage", "bandage"] } },
  or_riders_on_the_trail: { id: "or_riders_on_the_trail", title: "Riders on the Trail", giver: "or_assayer",
    returnTo: "Talk to the assayer at the Geiser Grand in Baker City ('talk assayer').",
    offer: "The assayer lowers their voice. \"There's talk of riders coming for the gold. Go up to Flagstaff Hill and look, and then ask at North Powder whether anyone's come through.\"",
    reminder: "\"Flagstaff Hill, then North Powder.\"", complete: "The assayer listens and writes nothing down. \"Good. Then we have time.\"",
    objectives: [visit("or_flagstaff_hill", "Look out from Flagstaff Hill"), visit("or_north_powder", "Ask at North Powder")], rewards: { xp: 120, scrap: 30, items: ["rope"] } },
};

const who = (id: string, name: string, voice: string, summary: string, past: string[], wants: string[], fears: string[], secret: string, secretAsk: string, pastAsk: string, pastSays: string, hello: string[], chat: [string, string], quest: [string, ReturnType<typeof lines>], topic: { keywords: string[]; says: string[] }) =>
  person({ id, name, templates: [id], voice,
    backstory: { summary, past, wants, fears, secrets: [{ text: secret, trust: 4 }], ties: [] },
    hello, warm: "\"Good to see you again!\"", cold: "\"Busy.\"", pastAsk, past: pastSays, secretAsk, secretTrust: 4, chat: [chat], quests: [quest], topics: [topic] });

export const BLUES_CHARACTERS: Record<string, CharacterDef> = Object.fromEntries([
  who("or_pass_keeper", "the pass keeper", "Gruff, generous, always busy.", "Keeps the inn at Meacham and the road over the summit open.",
    ["Drove a snowplow for the state for twenty years.", "Opened the inn the first winter, when people started dying on the pass.", "Has dug out more stuck travellers than anyone can count."], ["firewood", "a second shovel", "an early spring"], ["a whiteout with people on the road", "the roof"],
    "\"I've a stash of diesel for the old plow, enough for one big storm. I've never used it. I keep waiting for a worse one.\"", "Could the old plow run again?", "Always lived up here?", "\"Came up for a season, thirty years ago. Never went down.\"",
    ["\"Shut the door, you're letting the heat out.\"", "The keeper looks up from the stove. \"Coming or going?\""], ["Is the pass open?", "\"Today it is. Ask me again tomorrow.\""],
    ["or_wood_for_the_summit", lines("Can I help?", "\"Firewood for the summit hut.\"", "\"Six armloads.\"", "The keeper eyes your load.", "Here's the firewood.")],
    { keywords: ["pass", "snow", "summit"], says: ["\"The mountain decides when you cross. You just get to pick when you try.\""] }),
  who("or_elk_hunter", "the elk hunter", "Quiet, wry, says little.", "Runs the trading store at Ukiah.",
    ["Guided elk hunters out of Ukiah for years.", "Stayed when the hunters stopped coming and the town emptied.", "Feeds half the valley through the winter."], ["hides", "cartridges", "a good winter for the herd"], ["the herd moving off", "wolves coming down from the Wallowas"],
    "\"There's a cow elk I've let walk past my sights three years running. I don't know why.\"", "Do you ever let one go?", "Always a hunter?", "\"Since I could carry a rifle. My father's, then mine.\"",
    ["\"Mm.\"", "The hunter nods without looking up from a hide."], ["Where's the herd?", "\"Up high still. They'll be down with the first snow.\""],
    ["or_hides_for_ukiah", lines("Need anything?", "\"Hides.\"", "\"Three hides.\"", "The hunter looks over your pack.", "Here are the hides.")],
    { keywords: ["elk", "hunting", "herd"], says: ["\"You don't hunt elk. You learn where they'll be, and wait.\""] }),
  who("or_dispatcher", "the dispatcher", "Fast-talking, hopeful, a little manic.", "Wants a train running from La Grande to Baker City.",
    ["Dispatched trains for Union Pacific out of La Grande.", "Got the switch engine running on wood gas the second year.", "Has walked every mile of track in the valley."], ["track walkers", "spikes", "a working boiler"], ["a washout", "nobody believing a train can run"],
    "\"I've got a steam engine. A real one, in a shed in Baker City. Nobody knows it runs.\"", "Is there a bigger engine somewhere?", "Always on the railroad?", "\"Thirty-one years, man and boy. Railroads are in the blood.\"",
    ["\"Clear the track!\"", "The dispatcher looks up from a timetable. \"You heading south?\""], ["When does the train run?", "\"Soon as the line's sound. Soon.\""],
    ["or_walk_the_line", lines("Need a hand?", "\"Walk the line for me.\"", "\"Union, North Powder, Baker City.\"", "The dispatcher grabs a pencil.", "I walked the line.")],
    { keywords: ["train", "railroad", "track"], says: ["\"One train a week to Baker City, and this valley could feed half of Oregon.\""] }),
  who("or_hot_lake_nurse", "the nurse", "Brisk, kind, unshakeable.", "Runs the infirmary at Hot Lake Springs.",
    ["Was a nurse at the hospital in La Grande.", "Moved the patients to Hot Lake when the hospital roof failed.", "Delivers most of the babies in the valley."], ["medicine", "clean linen", "a doctor"], ["an epidemic", "the third floor, a little"],
    "\"I've heard the piano on the third floor. Twice. There isn't a piano on the third floor.\"", "Have you seen anything strange?", "Always a nurse?", "\"Twenty-two years. It's the only thing I'm any good at.\"",
    ["\"Hands.\"", "The nurse looks up from a chart. \"Are you hurt, or visiting?\""], ["Is this place haunted?", "\"No. Drafty. Very drafty.\""],
    ["or_herbs_for_hot_lake", lines("Can I help?", "\"Herbs.\"", "\"Four bunches.\"", "The nurse checks your pack.", "Here are the herbs.")],
    { keywords: ["infirmary", "hot lake", "ghosts"], says: ["\"The water helps with joints. The rest is rest and luck.\""] }),
  who("or_assayer", "the assayer", "Precise, wary, dry.", "Weighs the gold in Baker City and sets its price.",
    ["Ran a pawn shop on Main Street.", "Started weighing gold when the prospectors came back.", "Keeps the only honest scales in the county."], ["peace on the road", "honest weights", "a stronger safe"], ["riders coming for the gold", "a run on the scales"],
    "\"Half the gold in my safe belongs to people who never came back for it. I keep a list.\"", "Whose gold is in the safe?", "What did you do before?", "\"Pawned things. Same work, really. You learn what's worth what.\"",
    ["\"Selling or buying?\"", "The assayer looks at you over the scales."], ["How much is gold worth?", "\"More than last year. Less than people think.\""],
    ["or_riders_on_the_trail", lines("Anything I can do?", "\"Eyes on the trail.\"", "\"Flagstaff Hill, then North Powder.\"", "The assayer waits.", "I've looked around.")],
    { keywords: ["gold", "baker", "scales"], says: ["\"Baker City was built on gold. It's being built on it again.\""] }),
].map((c) => [c.id, c]));
