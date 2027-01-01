// East of the Blue Mountains (blues.ts): down the Minam grade from Elgin to the Wallowa valley
// (Wallowa, Lostine, Enterprise, Joseph, Wallowa Lake, Imnaha and Buckhorn); over from Baker City
// by Richland to Halfway, Oxbow and Hells Canyon, with the Wallowa Mountain Loop back north to
// Joseph; and up the Snake from Walla Walla by Waitsburg, Dayton and Pomeroy to Clarkston and
// Lewiston, on to Pullman and Steptoe Butte, with the Rattlesnake grade south through Anatone
// and Flora to the Wallowas.

import type { Template } from "../../engine/content";
import type { CharacterDef } from "../../engine/dialog";
import type { QuestDef } from "../../engine/quests";
import type { AreaDef, Zone } from "../../engine/types";
import type { PlaceSeed } from "../atlas";
import type { NorthWay } from "../north/ways";
import { person } from "../portland/characters";
import { FARM, FOREST_ENV, MOUNTAIN, OPEN_ENV, SHORE, TOWN, TOWN_ENV, body, lines, road, roomsFor, sc, stats, trail, water } from "./kit";

const room = roomsFor("oldtown", "hand:east");
const WA = "or_wallowa", HC = "or_hells_canyon", SN = "wa_snake_river";
const ROCK = { easy: ["firewood", "building_stone"], medium: ["medicinal_herbs", "feather"], hard: ["hide"] };
const CANYON_ENV = { buildingDensity: 0.01, treeCover: 0.15 };

export const EAST_ZONES: Zone[] = [
  { id: WA, name: "The Wallowa country", hub: "or_enterprise", region: "heartland", coords: { lat: 45.4263, lon: -117.2788 },
    desc: "A high green valley under the granite wall of the Wallowa Mountains: cattle towns strung along the river from Minam to Joseph, a glacial lake at the head of it, and beyond Imnaha the land falls away into Hells Canyon. Nez Perce country, and everyone here knows it.",
    environment: { terrain: "hills", biome: "grassland", treeCover: 0.25, buildingDensity: 0.04, waterCover: 0.02, elevationM: 1150 } },
  { id: HC, name: "Hells Canyon", hub: "or_halfway", region: "heartland", coords: { lat: 44.8796, lon: -117.1108 },
    desc: "Pine Valley and the town of Halfway, then the long drop to the Snake at Oxbow, where the river runs green between canyon walls a mile and more deep. The dams still stand. Nobody is sure who keeps them.",
    environment: { terrain: "mountains", biome: "grassland", treeCover: 0.2, buildingDensity: 0.02, waterCover: 0.03, elevationM: 800 } },
  { id: SN, name: "The Snake River country", hub: "wa_clarkston", region: "heartland", coords: { lat: 46.4163, lon: -117.056 },
    desc: "The Palouse wheat hills and the deep Snake River canyon, from Waitsburg and Dayton by Pomeroy down the Alpowa grade to Clarkston and Lewiston where the Clearwater comes in, and north up the Lewiston grade to Pullman.",
    environment: { terrain: "hills", biome: "grassland", treeCover: 0.06, buildingDensity: 0.08, waterCover: 0.03, elevationM: 450 } },
];

export const EAST_AREAS: AreaDef[] = [
  // ---- The Wallowa country
  room(WA, 45.621, -117.721, {
    id: "or_minam", name: "Minam", outdoor: true,
    desc: "The bottom of the Minam grade, where the Minam River runs into the Wallowa in a narrow canyon of pine and basalt. An old motel and a fly shop stand by the bridge. Rafters used to put in here; now it's where the valley watches the road from Elgin.",
    spawns: [{ template: "highway_bandit", max: 1, respawnMinutes: 100 }],
    scenery: [water("the Minam River", ["river", "minam", "wallowa river", "water"], "Two clear rivers meeting over green stones.", "You drink from the river. Very cold."), sc("the fly shop", ["fly shop", "shop", "motel"], "A plank shop with FLIES TACKLE painted on the wall, and a motel with no doors left.")],
    environment: { buildingDensity: 0.02, treeCover: 0.55, waterCover: 0.08 }, finds: SHORE,
  }),
  room(WA, 45.5718, -117.5285, {
    id: "or_wallowa_town", name: "Wallowa", outdoor: true,
    desc: "Wallowa is a farm town in the lower valley, with a grain elevator, a feed store and the big Nez Perce homeland grounds on the edge of town, where the Tamkaliks celebration is still held every summer and the people who came back are building longhouses.",
    scenery: [sc("the homeland grounds", ["grounds", "homeland", "longhouse", "arbor"], "A dance arbor and new longhouse frames on a meadow by the river."), sc("the elevator", ["elevator", "grain elevator", "feed store"], "A wooden grain elevator, sagging but in use.")],
    environment: { buildingDensity: 0.08, treeCover: 0.2 }, finds: FARM,
  }),
  room(WA, 45.4893, -117.4304, {
    id: "or_lostine", name: "Lostine", outdoor: true,
    desc: "A strip of old storefronts along the highway at the mouth of the Lostine River canyon. The road up the canyon goes deep into the mountains toward the wilderness trailheads, and the people here mostly make their living by what comes down it.",
    scenery: [sc("the storefronts", ["storefronts", "stores", "flea market"], "False-fronted stores with junk and treasures stacked on the boardwalk."), sc("the canyon road", ["canyon", "canyon road", "lostine river"], "A gravel road disappearing up between steep forested walls.")],
    environment: { buildingDensity: 0.05, treeCover: 0.3 }, finds: { easy: ["scrap", "rag"], medium: ["rope", "wire"], hard: ["claw_hammer"] },
  }),
  room(WA, 45.4263, -117.2788, {
    id: "or_enterprise", name: "Enterprise", outdoor: true, safe: true,
    desc: "The county seat, with a stone courthouse, a brewery in an old house and wide streets laid out for cattle drives. The Wallowa Mountains fill the whole southern sky. Ranchers and packers come in from every side to trade.",
    spawns: [{ template: "or_outfitter", max: 1, respawnMinutes: 30 }, { template: "survivor", max: 3, respawnMinutes: 45 }],
    scenery: [sc("the courthouse", ["courthouse", "stone", "lawn"], "A courthouse of dark local stone with a clock that someone keeps wound."), sc("the mountains", ["mountains", "wallowas", "peaks"], "Granite peaks, snow in the gullies even in August.")],
    environment: TOWN_ENV, finds: TOWN,
  }),
  room(WA, 45.3543, -117.2296, {
    id: "or_joseph", name: "Joseph", outdoor: true,
    desc: "Joseph sits at the head of the valley, an arts town with its main street lined with bronze statues from the foundry: elk, horses, Nez Perce riders, a cowboy with a rope. The foundry is pouring again, mostly bells and tools. The road south climbs away into the mountains on the long loop to Halfway.",
    scenery: [sc("the bronzes", ["bronzes", "statues", "statue", "foundry"], "Life-size bronze animals and riders, green with weather, along both sidewalks."), sc("the loop road sign", ["sign", "loop sign"], "A brown sign.", { read: "WALLOWA MOUNTAIN LOOP. HALFWAY 72. CLOSED IN WINTER." })],
    environment: TOWN_ENV, finds: { easy: ["scrap", "rag"], medium: ["wire", "nails"], hard: ["claw_hammer"] },
  }),
  room(WA, 45.3285, -117.2155, {
    id: "or_wallowa_lake", name: "Wallowa Lake", outdoor: true,
    desc: "The north shore of a deep glacial lake held in by long moraines, with mountains rising straight from its far end. Old Chief Joseph's grave is on the hill above. The tramway cables still hang up the side of Mount Howard, and the cabins at the south end are full of people who like the quiet.",
    scenery: [water("the lake", ["lake", "wallowa lake", "water"], "Cold, clear, very deep water, green near the shore and black farther out.", "You drink from the lake. It tastes of snow."), sc("the moraine", ["moraine", "ridge", "grave"], "A long ridge of glacial gravel along the lake, and a fenced grave on the hill.")],
    environment: { buildingDensity: 0.02, treeCover: 0.45, waterCover: 0.5 }, tags: ["water"], finds: SHORE,
  }),
  room(WA, 45.5626, -116.8341, {
    id: "or_imnaha", name: "Imnaha", outdoor: true,
    desc: "A store, a tavern and a few ranches at the bottom of a canyon, where the pavement ends. The Imnaha River runs fast past the store. Above, the road goes on as gravel to the canyon rim at Buckhorn and Hat Point. People come here to disappear.",
    scenery: [sc("the store and tavern", ["store", "tavern", "dollar bills"], "A log store and tavern with dollar bills stapled all over the ceiling."), water("the Imnaha River", ["river", "imnaha", "water"], "A quick, clear river in a deep canyon.", "You drink from the river. Cold and clean.")],
    environment: CANYON_ENV, finds: { easy: ["firewood", "raw_meat"], medium: ["fish", "hide"], hard: ["jerky"] },
  }),
  room(WA, 45.757, -116.823, {
    id: "or_buckhorn", name: "Buckhorn Lookout", outdoor: true, surface: "stone",
    desc: "A bare rock point on the rim of Hells Canyon, with an empty fire lookout on top and nothing else for miles. The canyon falls away a mile deep in ridges and benches to the Snake. Nobody lives up here. It is a fine place to be left alone, and you can see anyone coming a day off.",
    scenery: [sc("the fire lookout", ["lookout", "fire lookout", "cabin", "tower"], "A one-room lookout cab on stone footings, its windows boarded, its door unlocked."), sc("the canyon", ["canyon", "hells canyon", "snake", "rim"], "Ridges and benches falling away for miles to a thread of green river.")],
    environment: { buildingDensity: 0, treeCover: 0.1 }, tags: ["wild", "deserted"], finds: ROCK,
  }),
  room(WA, 45.86, -117.234, {
    id: "or_joseph_canyon", name: "Joseph Canyon viewpoint", outdoor: true,
    desc: "A pull-off on the Rattlesnake grade above Joseph Canyon, where the land drops away into a deep basalt gorge. The Nez Perce wintered down there. Up on the rim the wind blows through the bunchgrass, and the road runs on north to Flora and the Washington line.",
    scenery: [sc("the canyon", ["canyon", "gorge", "basalt"], "Tiers of dark basalt cliffs falling to a creek far below."), sc("the marker", ["marker", "sign", "plaque"], "A weathered plaque.", { read: "JOSEPH CANYON. WINTER HOME OF THE WALLOWA BAND OF THE NEZ PERCE." })],
    environment: OPEN_ENV, tags: ["wild"], finds: ROCK,
  }),
  room(WA, 45.903, -117.307, {
    id: "or_flora", name: "Flora", outdoor: true,
    desc: "Flora is a ghost town on the high prairie: a big wooden schoolhouse, a church, and a few houses gone silver with age. Somebody has re-roofed the school and keeps a stove going in it for travellers on the Rattlesnake grade.",
    scenery: [sc("the schoolhouse", ["schoolhouse", "school", "stove"], "A two-storey wooden school with a new tin roof and smoke from one chimney."), sc("the church", ["church", "steeple"], "A small white church, leaning slightly.")],
    environment: OPEN_ENV, tags: ["shelter"], finds: { easy: ["firewood", "paper"], medium: ["rag", "matches"], hard: ["canned_food"] },
  }),

  // ---- Hells Canyon
  room(HC, 44.7685, -117.1688, {
    id: "or_richland", name: "Richland", outdoor: true,
    desc: "Richland stands where Eagle Valley opens onto the Powder River arm of Brownlee Reservoir. The reservoir has dropped and left a wide grey shore of mud and stumps. A boat ramp runs out into nothing, and the cafe still serves breakfast to whoever comes over the hill from Baker City.",
    scenery: [sc("the boat ramp", ["boat ramp", "ramp", "mud", "stumps"], "A concrete ramp ending a long way from the water."), sc("the cafe", ["cafe", "café", "breakfast"], "A diner with a hand-lettered sign: EGGS WHEN THE HENS FEEL LIKE IT.")],
    environment: { buildingDensity: 0.06, treeCover: 0.1 }, finds: FARM,
  }),
  room(HC, 44.8796, -117.1108, {
    id: "or_halfway", name: "Halfway", outdoor: true, safe: true,
    desc: "Halfway is the only town in Pine Valley, a green bowl of hayfields under the south side of the Wallowas. Halfway once renamed itself after a website for a while; nobody here mentions that. The mill and the grange hall run the valley, and the grange has never been busier.",
    spawns: [{ template: "or_grange_miller", max: 1, respawnMinutes: 30 }, { template: "survivor", max: 2, respawnMinutes: 45 }],
    scenery: [sc("the grange hall", ["grange", "hall", "grange hall"], "A big white frame hall with a notice board covered in trades and offers."), sc("the hayfields", ["hayfields", "hay", "fields"], "Hayfields running to the foot of the mountains, stacked with loaves of loose hay.")],
    environment: TOWN_ENV, finds: TOWN,
  }),
  room(HC, 44.9707, -116.8457, {
    id: "or_oxbow", name: "Oxbow", outdoor: true,
    desc: "Oxbow is the dam town on the Snake, where the river makes a great bend between walls of red rock. The powerhouse hums, which is more than most dams can say. Across the river is Idaho. The road runs north from here along the water toward Hells Canyon Dam.",
    scenery: [sc("the dam", ["dam", "oxbow dam", "powerhouse"], "A rock-fill dam and a concrete powerhouse that is still, somehow, humming."), water("the Snake River", ["river", "snake", "water"], "Wide, green, fast water.", "You drink from the river. It tastes of rock.")],
    environment: { buildingDensity: 0.04, treeCover: 0.1, waterCover: 0.2 }, finds: { easy: ["scrap", "wire"], medium: ["fish", "fuel_can"], hard: ["car_battery"] },
  }),
  room(HC, 45.2435, -116.7015, {
    id: "or_hells_canyon_dam", name: "Hells Canyon Dam", outdoor: true,
    desc: "The end of the road, twenty-odd miles down the canyon from Oxbow: a dam wedged between sheer walls, and below it the wild river running free into the deepest gorge in North America. The visitor center is shut. The canyon swallows every sound.",
    spawns: [{ template: "or_dam_watcher", max: 1, respawnMinutes: 30 }],
    scenery: [sc("the dam", ["dam", "spillway", "visitor center"], "A tall concrete dam filling the canyon, its spillway roaring."), sc("the canyon walls", ["walls", "canyon", "cliffs"], "Black and rust-red cliffs going straight up out of sight.")],
    environment: CANYON_ENV, tags: ["water"], finds: { easy: ["scrap", "firewood"], medium: ["fish", "wire"], hard: ["fishing_line"] },
  }),
  room(HC, 45.16, -117.035, {
    id: "or_loop_road", name: "The Wallowa Mountain Loop", outdoor: true,
    desc: "A gravel forest road through the high pines on the east side of the Wallowas, linking Joseph to Halfway by way of Lick Creek. There is no one up here but elk. In winter the snow closes it altogether, and in summer the dust hangs in the trees for an hour after a wagon passes.",
    spawns: [{ template: "elk", max: 2, respawnMinutes: 90 }],
    scenery: [sc("the forest road", ["road", "gravel", "dust"], "A rutted gravel road between tall ponderosa pines."), sc("the campground", ["campground", "lick creek", "fire ring"], "A forest campground by a creek, with stone fire rings and a pit toilet.")],
    environment: FOREST_ENV, tags: ["wild"], finds: MOUNTAIN,
  }),

  // ---- The Snake River country
  room(SN, 46.2704, -118.153, {
    id: "wa_waitsburg", name: "Waitsburg", outdoor: true,
    desc: "Waitsburg is a tidy little wheat town on the Touchet River, with a flour mill, a brick main street and a restaurant that was famous for a while. The mill grinds again. Wagons of wheat roll in from the hills all autumn.",
    scenery: [sc("the flour mill", ["mill", "flour mill", "flour"], "A tall wooden mill by the river with a waterwheel someone has rebuilt."), sc("the main street", ["main street", "brick", "storefronts"], "A short street of brick fronts, half of them open.")],
    environment: TOWN_ENV, finds: FARM,
  }),
  room(SN, 46.3207, -117.9722, {
    id: "wa_dayton", name: "Dayton", outdoor: true,
    desc: "A quiet county seat with the oldest train depot in the state and the oldest courthouse too, both kept painted. Big Victorian houses stand under the elms. The Blue Mountains rise to the south, and the road runs on east into the wheat toward Pomeroy.",
    scenery: [sc("the depot", ["depot", "train depot", "station"], "A yellow two-storey wooden depot with a deep roof."), sc("the courthouse", ["courthouse", "clock"], "An Italianate courthouse with a white clock tower.")],
    environment: TOWN_ENV, finds: TOWN,
  }),
  room(SN, 46.4749, -117.6024, {
    id: "wa_pomeroy", name: "Pomeroy", outdoor: true,
    desc: "Pomeroy lies in a fold of the hills, with a courthouse topped by a statue of Justice and grain elevators at both ends. It's the last town before the long drop to the Snake, and travellers rest their horses here before the grade.",
    scenery: [sc("the elevators", ["elevators", "grain elevators", "silos"], "Concrete grain elevators standing over the town."), sc("the statue of Justice", ["statue", "justice", "courthouse"], "A painted statue of Justice on the courthouse dome, missing her scales.")],
    environment: TOWN_ENV, finds: FARM,
  }),
  room(SN, 46.4163, -117.056, {
    id: "wa_clarkston", name: "Clarkston", outdoor: true, safe: true,
    desc: "The Washington side of the confluence, on a flat of orchards and houses below the canyon walls, looking across the Snake to Lewiston. The greenbelt along the river is a market now, and boats tie up at the old marina to trade upriver and down.",
    scenery: [sc("the greenbelt", ["greenbelt", "market", "stalls"], "A long riverside park full of market stalls and fishing lines."), sc("the marina", ["marina", "boats", "docks"], "A small marina with rowboats and a few powered boats running on who knows what.")],
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    environment: TOWN_ENV, finds: TOWN,
  }),
  room(SN, 46.417, -117.01, {
    id: "id_lewiston", name: "Lewiston", outdoor: true,
    desc: "The Idaho side, a mill town where the Clearwater comes into the Snake, 465 miles from the sea and still a seaport: the barges came all the way up here once. The paper mill's stacks are cold. Down at the port, a river pilot is trying to get a boat through the locks again.",
    spawns: [{ template: "id_river_pilot", max: 1, respawnMinutes: 30 }],
    scenery: [sc("the port", ["port", "docks", "barges"], "Grain terminals and an empty barge dock on the Snake."), sc("the mill stacks", ["stacks", "mill", "paper mill"], "Tall cold stacks over the paper mill.")],
    environment: { buildingDensity: 0.3, treeCover: 0.15 }, finds: { easy: ["scrap", "rag"], medium: ["fish", "rope"], hard: ["fuel_can"] },
  }),
  room(SN, 46.7313, -117.1796, {
    id: "wa_pullman", name: "Pullman", outdoor: true,
    desc: "Pullman is a college town on the rolling Palouse, built over a set of steep hills. The university's barns and greenhouses have become the heart of the place: a seed bank, a dairy and fields of wheat run by people who used to teach about them.",
    spawns: [{ template: "wa_seed_keeper", max: 1, respawnMinutes: 30 }, { template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the greenhouses", ["greenhouses", "glasshouses", "seed bank"], "Rows of glasshouses on the hill, some panes replaced with plastic."), sc("the Palouse hills", ["palouse", "hills", "wheat"], "Round loess hills of wheat rolling to the horizon like a green sea.")],
    environment: TOWN_ENV, finds: { easy: ["grain", "paper"], medium: ["pdx_seed_packet", "egg"], hard: ["bandage"] },
  }),
  room(SN, 46.7324, -116.9999, {
    id: "id_moscow", name: "Moscow", outdoor: true,
    desc: "Moscow, Idaho, is the other college town of the Palouse, eight miles over the state line from Pullman, with a brick Main Street and a farmers' market that never stopped. The two towns trade back and forth all week, and the market keeps a board of who needs what across the whole region.",
    scenery: [sc("the market board", ["board", "market board", "notices"], "A big chalkboard covered in offers: SEED POTATOES, HARNESS MENDED, WILL TRADE LENTILS FOR NAILS."), sc("Main Street", ["main street", "brick", "storefronts"], "Two-storey brick blocks with awnings and a co-op at the corner.")],
    environment: TOWN_ENV, finds: TOWN,
  }),
  room(SN, 46.135, -117.134, {
    id: "wa_anatone", name: "Anatone", outdoor: true,
    desc: "A crossroads hamlet on the high prairie south of Clarkston, a few houses and a store at the top of the long grade out of the Snake canyon. The road goes on south over the Rattlesnake grade to Oregon and the Wallowas.",
    scenery: [sc("the store", ["store", "porch"], "A small general store with a bench on the porch and a view of nothing but grass."), sc("the prairie", ["prairie", "grass", "fields"], "Wide grassland running to the edge of the canyon.")],
    environment: OPEN_ENV, finds: FARM,
  }),
  room(SN, 47.0331, -117.2978, {
    id: "wa_steptoe_butte", name: "Steptoe Butte", outdoor: true, surface: "stone",
    desc: "An old quartzite peak standing alone above the Palouse, with a road winding round and round it to a bare summit. From the top the wheat hills roll out in every direction. Nobody lives up here, there's no water but what the rain leaves, and you can see anyone coming for twenty miles.",
    scenery: [sc("the summit", ["summit", "top", "quartzite"], "A bare cap of pale rock and a few radio masts, long silent."), sc("the view", ["view", "palouse", "wheat"], "The whole Palouse laid out like a rumpled green blanket.")],
    environment: { buildingDensity: 0, treeCover: 0.02 }, tags: ["wild", "deserted"], finds: ROCK,
  }),
];

export const EAST_WAYS: NorthWay[] = [
  road("or_minam", "or_wallowa_town", "east up the valley to Wallowa", "west down the valley to Minam"),
  road("or_wallowa_town", "or_lostine", "south-east up the valley to Lostine", "north-west down the valley to Wallowa"),
  road("or_lostine", "or_enterprise", "south-east to Enterprise", "north-west to Lostine"),
  road("or_enterprise", "or_joseph", "south to Joseph", "north to Enterprise"),
  road("or_joseph", "or_wallowa_lake", "south to the lake", "north to Joseph"),
  road("or_joseph", "or_imnaha", "north-east down Little Sheep Creek to Imnaha", "south-west up Little Sheep Creek to Joseph"),
  trail("or_imnaha", "or_buckhorn", "north up the gravel to the canyon rim at Buckhorn", "south down the gravel to Imnaha", { hours: 6 }),
  trail("or_wallowa_lake", "or_loop_road", "east over the moraine and up into the pines to the loop road", "west down to Wallowa Lake", { hours: 4 }),
  road("or_enterprise", "or_joseph_canyon", "north up the Rattlesnake grade to Joseph Canyon", "south down the grade to Enterprise", { hours: 11 }),
  road("or_joseph_canyon", "or_flora", "on north to Flora", "south to the Joseph Canyon viewpoint"),
  road("or_flora", "wa_anatone", "north over the Grande Ronde and the state line to Anatone", "south over the state line and the Grande Ronde to Flora", { hours: 7.5 }),
  road("wa_anatone", "wa_clarkston", "north down the long grade to Clarkston", "south up the long grade to Anatone"),
  road("or_richland", "or_halfway", "north over the ridge to Halfway", "south over the ridge to Richland"),
  road("or_halfway", "or_oxbow", "east down Pine Creek to Oxbow", "west up Pine Creek to Halfway"),
  road("or_oxbow", "or_hells_canyon_dam", "north down the canyon to Hells Canyon Dam", "south up the canyon to Oxbow", { hours: 7 }),
  road("or_oxbow", "or_richland", "south-west along the Brownlee shore to Richland", "north-east along the Brownlee shore to Oxbow", { hours: 8 }),
  road("or_halfway", "or_loop_road", "north up the Wallowa Mountain Loop", "south down the loop road to Halfway", { hours: 8 }),
  road("wa_waitsburg", "wa_dayton", "east up the Touchet to Dayton", "west down the Touchet to Waitsburg"),
  road("wa_dayton", "wa_pomeroy", "north-east over the wheat to Pomeroy", "south-west over the wheat to Dayton"),
  road("wa_pomeroy", "wa_clarkston", "east down the Alpowa grade to Clarkston", "west up the Alpowa grade to Pomeroy"),
  road("wa_clarkston", "id_lewiston", "east over the bridge to Lewiston", "west over the bridge to Clarkston"),
  road("id_lewiston", "wa_pullman", "north up the Lewiston grade to Pullman", "south down the Lewiston grade to Lewiston", { hours: 10 }),
  road("wa_pullman", "id_moscow", "east over the state line to Moscow", "west over the state line to Pullman"),
  road("id_moscow", "id_lewiston", "south down US 95 and the Lewiston Hill to Lewiston", "north up the Lewiston Hill and US 95 to Moscow", { hours: 10 }),
  road("wa_pullman", "wa_pomeroy", "south-west down to the Snake at Almota and over the Lower Granite dam road to Pomeroy", "north-east over the Lower Granite dam road and up from Almota to Pullman", { hours: 11 }),
  road("wa_pullman", "wa_steptoe_butte", "north by Colfax to Steptoe Butte", "south by Colfax to Pullman", { hours: 8.5 }),
];

/** The ways in from the Blue Mountains and the Walla Walla valley. */
export const EAST_ENTRANCES: NorthWay[] = [
  road("or_elgin", "or_minam", "east down the Minam grade to Minam", "west up the Minam grade to Elgin"),
  road("or_flagstaff_hill", "or_richland", "east along Route 86 to Richland", "west along Route 86 to Flagstaff Hill", { hours: 10.5 }),
  road("wa_walla_walla_main", "wa_waitsburg", "north-east up US 12 to Waitsburg", "south-west down US 12 to Walla Walla"),
];

export const EAST_PLACES: PlaceSeed[] = [
  { id: "or_minam", name: "Minam", kind: "shore" },
  { id: "or_wallowa_town", name: "Wallowa", kind: "street" },
  { id: "or_lostine", name: "Lostine", kind: "street" },
  { id: "or_enterprise", name: "Enterprise", kind: "street" },
  { id: "or_joseph", name: "Joseph", kind: "street" },
  { id: "or_wallowa_lake", name: "Wallowa Lake", kind: "shore" },
  { id: "or_imnaha", name: "Imnaha", kind: "street" },
  { id: "or_buckhorn", name: "Buckhorn Lookout", kind: "landmark", deadEnd: true },
  { id: "or_joseph_canyon", name: "Joseph Canyon viewpoint", kind: "landmark" },
  { id: "or_flora", name: "Flora", kind: "street" },
  { id: "or_richland", name: "Richland", kind: "street" },
  { id: "or_halfway", name: "Halfway", kind: "street" },
  { id: "or_oxbow", name: "Oxbow", kind: "shore" },
  { id: "or_hells_canyon_dam", name: "Hells Canyon Dam", kind: "shore", deadEnd: true },
  { id: "or_loop_road", name: "The Wallowa Mountain Loop", kind: "trail" },
  { id: "wa_waitsburg", name: "Waitsburg", kind: "street" },
  { id: "wa_dayton", name: "Dayton", kind: "street" },
  { id: "wa_pomeroy", name: "Pomeroy", kind: "street" },
  { id: "wa_clarkston", name: "Clarkston", kind: "park" },
  { id: "id_lewiston", name: "Lewiston", kind: "street" },
  { id: "wa_pullman", name: "Pullman", kind: "campus" },
  { id: "id_moscow", name: "Moscow", kind: "street" },
  { id: "wa_anatone", name: "Anatone", kind: "street" },
  { id: "wa_steptoe_butte", name: "Steptoe Butte", kind: "landmark", deadEnd: true },
];
export const EAST_PLACE_OF: Record<string, string> = {};
/** Ends of the road on purpose: one way in. */
export const EAST_POCKETS = ["or_buckhorn", "or_hells_canyon_dam", "wa_steptoe_butte"];

const talker = (name: string, keywords: string[], desc: string, st: ReturnType<typeof stats>, talk: string[], quests: string[], weight: number) =>
  body(name, keywords, desc, st, { temper: "defensive", role: "survivor", moralCode: "honorable", roams: false, attack: { damage: "1d6", verb: "swings at", styles: ["bash"] }, talk },
    { attrs: { quests, weight } });

export const EAST_TEMPLATES: Record<string, Template> = {
  or_outfitter: talker("the outfitter", ["outfitter", "packer", "mule packer"],
    "A weathered packer in a battered felt hat, who runs mule strings into the Wallowas from Enterprise and knows every trail and every lie told about them. Try 'talk outfitter'.",
    stats(14, 14, 12, 15, 12), ["\"Mules know the trail better than any map.\"", "\"Lash it tight or lose it in the first creek.\""], ["or_rope_for_the_strings"], 78),
  or_grange_miller: talker("the grange miller", ["miller", "grange miller", "granger"],
    "A floury, cheerful miller who runs the grange hall and the little gristmill at Halfway, and keeps the valley's accounts in a ledger nobody else can read. Try 'talk miller'.",
    stats(13, 13, 11, 13, 13), ["\"Bring grain, take flour, leave a tithe. That's the whole system.\"", "\"Halfway to where? Everybody asks.\""], ["or_grain_for_halfway"], 76),
  or_dam_watcher: talker("the dam watcher", ["dam watcher", "watcher", "operator"],
    "A gaunt operator in a faded utility jacket who stayed with the dams when everyone else left, and has been walking between them ever since, keeping the gates from failing. Try 'talk operator'.",
    stats(12, 11, 12, 14, 15), ["\"If Brownlee goes, everything below goes with it.\"", "\"Three dams. One of me.\""], ["or_word_down_the_canyon"], 72),
  id_river_pilot: talker("the river pilot", ["river pilot", "pilot", "skipper"],
    "A stocky river pilot with a captain's cap and a tug's worth of opinions, who is trying to get a boat down the Snake through the locks to the Columbia. Try 'talk pilot'.",
    stats(14, 13, 12, 14, 13), ["\"Eight locks between here and the sea. Somebody's got to work them.\"", "\"The river doesn't care who's in charge.\""], ["id_fish_for_the_crew"], 76),
  wa_seed_keeper: talker("the seed keeper", ["seed keeper", "keeper", "botanist"],
    "A small, intense botanist in a cardigan with seed packets in every pocket, who runs what's left of the university's seed bank and trades seed across half the West. Try 'talk keeper'.",
    stats(10, 9, 11, 11, 17), ["\"Every packet is ten thousand years of somebody's work.\"", "\"Wheat, peas, lentils. The Palouse feeds people again.\""], ["wa_seeds_for_the_bank"], 74),
};

const visit = (area: string, label: string) => ({ type: "visit" as const, area, label });
const collect = (template: string, count: number, label: string) => ({ type: "collect" as const, template, count, label });

export const EAST_QUESTS: Record<string, QuestDef> = {
  or_rope_for_the_strings: { id: "or_rope_for_the_strings", title: "Rope for the Strings", giver: "or_outfitter",
    returnTo: "Talk to the outfitter in Enterprise ('talk outfitter').",
    offer: "The outfitter holds up a frayed lash rope. \"Got a string of mules going in to the lakes and not a sound rope among 'em. Four ropes and you can ride along next time, if you like.\"",
    reminder: "\"Four ropes.\"", complete: "The outfitter tests each rope with a hard yank and grins. \"These'll do.\"",
    objectives: [collect("rope", 4, "Bring the outfitter four ropes")], rewards: { xp: 100, usd: 100, scrap: 15, items: ["jerky"] } },
  or_grain_for_halfway: { id: "or_grain_for_halfway", title: "Grist for the Mill", giver: "or_grange_miller",
    returnTo: "Talk to the miller at Halfway ('talk miller').",
    offer: "The miller dusts off their hands. \"The hayfields came good and the wheat didn't. Six measures of grain and I can keep the mill turning through the winter.\"",
    reminder: "\"Six measures of grain.\"", complete: "The miller pours the grain into the hopper and writes your name in the ledger. \"You've a credit here now.\"",
    objectives: [collect("grain", 6, "Bring the miller six measures of grain")], rewards: { xp: 100, scrap: 15, items: ["canned_food"] } },
  or_word_down_the_canyon: { id: "or_word_down_the_canyon", title: "Word Down the Canyon", giver: "or_dam_watcher",
    returnTo: "Talk to the operator at Hells Canyon Dam ('talk operator').",
    offer: "The operator rubs their eyes. \"I need someone to carry word up to Oxbow and Halfway that the gates are holding, and that I need a relief. Will you go?\"",
    reminder: "\"Oxbow, then Halfway.\"", complete: "\"Thank you.\" For the first time the operator sits down. \"Maybe they'll send someone.\"",
    objectives: [visit("or_oxbow", "Carry word to Oxbow"), visit("or_halfway", "And on to Halfway")], rewards: { xp: 130, scrap: 25, items: ["bandage"] } },
  id_fish_for_the_crew: { id: "id_fish_for_the_crew", title: "Feeding the Crew", giver: "id_river_pilot",
    returnTo: "Talk to the river pilot at Lewiston ('talk pilot').",
    offer: "The pilot jerks a thumb at the boat. \"Crew of six, and they eat like a crew of twelve. Four fish and we'll make the first lock.\"",
    reminder: "\"Four fish.\"", complete: "The pilot tosses the fish to a deckhand. \"Next time we sail, there's a berth for you.\"",
    objectives: [collect("fish", 4, "Bring the river pilot four fish")], rewards: { xp: 100, scrap: 20, items: ["rope"] } },
  wa_seeds_for_the_bank: { id: "wa_seeds_for_the_bank", title: "Seeds for the Bank", giver: "wa_seed_keeper",
    returnTo: "Talk to the seed keeper at Pullman ('talk keeper').",
    offer: "The keeper's eyes light up. \"Seed packets, any you find. Old garden varieties especially. Bring me three and I'll trade you something that grows.\"",
    reminder: "\"Three packets of seed.\"", complete: "The keeper reads every label twice. \"Oh, this one. I haven't seen this in years.\"",
    objectives: [collect("pdx_seed_packet", 3, "Bring the seed keeper three seed packets")], rewards: { xp: 110, scrap: 22, items: ["potato", "grain"] } },
};

const who = (id: string, name: string, voice: string, summary: string, past: string[], wants: string[], fears: string[], secret: string, secretAsk: string, pastAsk: string, pastSays: string, hello: string[], chat: [string, string], quest: [string, ReturnType<typeof lines>], topic: { keywords: string[]; says: string[] }) =>
  person({ id, name, templates: [id], voice,
    backstory: { summary, past, wants, fears, secrets: [{ text: secret, trust: 4 }], ties: [] },
    hello, warm: "\"Good to see you again!\"", cold: "\"Busy.\"", pastAsk, past: pastSays, secretAsk, secretTrust: 4, chat: [chat], quests: [quest], topics: [topic] });

export const EAST_CHARACTERS: Record<string, CharacterDef> = Object.fromEntries([
  who("or_outfitter", "the outfitter", "Laconic, wry, patient with animals and not with people.", "Packs mule strings into the Wallowas from Enterprise.",
    ["Guided hunters and fishermen into the Eagle Cap for twenty years.", "Kept the mules when the clients stopped coming.", "Now hauls supplies to the people living up at the lakes."], ["rope", "good mules", "a dry trail"], ["a mule lost off a ledge", "the snow coming early"],
    "\"There are more people living up at the lakes than anyone down here knows. I keep it that way.\"", "Who lives up in the mountains?", "Always a packer?", "\"Since I was fourteen. My uncle's mules, then mine.\"",
    ["\"Mind the mule. He kicks.\"", "The outfitter nods from beside a pack saddle."], ["Can you take me into the mountains?", "\"If you can walk and keep your mouth shut.\""],
    ["or_rope_for_the_strings", lines("Need anything?", "\"Rope.\"", "\"Four ropes.\"", "The outfitter eyes your pack.", "Here's the rope.")],
    { keywords: ["mules", "wallowas", "trail"], says: ["\"The Eagle Cap's the best country on earth. Don't tell anybody.\""] }),
  who("or_grange_miller", "the grange miller", "Warm, chatty, a born organiser.", "Runs the grange hall and gristmill at Halfway.",
    ["Kept the books for the grange for years.", "Got the old mill turning the second spring.", "Organises the valley's work days."], ["grain", "millstones", "more hands at harvest"], ["a bad harvest", "the valley splitting into factions"],
    "\"The ledger has a page for every family in the valley. Some of them owe more than they'll ever pay. I don't collect.\"", "Does everybody pay their tithe?", "How did you end up running the mill?", "\"Nobody else could read the old manuals. I could.\"",
    ["\"Come in, come in.\"", "The miller waves a floury hand."], ["Why is it called Halfway?", "\"Halfway between the mine and the railroad, once. Halfway between everything, now.\""],
    ["or_grain_for_halfway", lines("Can I help?", "\"Grain.\"", "\"Six measures.\"", "The miller checks your pack.", "Here's the grain.")],
    { keywords: ["grange", "mill", "halfway"], says: ["\"The grange is just neighbours with a building. That's all it ever was.\""] }),
  who("or_dam_watcher", "the dam watcher", "Exhausted, careful, quietly proud.", "Keeps the gates on the Hells Canyon dams from failing.",
    ["Was a dam operator for the power company.", "Stayed when the crews left, because someone had to.", "Walks between three dams, alone."], ["a relief", "grease and gaskets", "sleep"], ["Brownlee failing", "being forgotten"],
    "\"I could open the gates and drain the lot. Some nights I think about it, just to see the river run free.\"", "Do you ever think of letting it all go?", "How long have you been here?", "\"Five years. Feels like fifty.\"",
    ["\"Careful on the walkway.\"", "The operator looks up from a gauge."], ["Is the dam safe?", "\"For now. Ask me after the spring melt.\""],
    ["or_word_down_the_canyon", lines("Anything I can do?", "\"Carry word up the canyon.\"", "\"Oxbow, then Halfway.\"", "The operator waits.", "I carried word up the canyon.")],
    { keywords: ["dam", "river", "canyon"], says: ["\"The Snake wants to run free. My whole job is telling it no.\""] }),
  who("id_river_pilot", "the river pilot", "Bluff, loud, fond of the river.", "Wants to take a boat from Lewiston down the Snake to the Columbia.",
    ["Piloted tugs and barges between Lewiston and Portland.", "Was stranded upriver when the locks stopped.", "Has been rebuilding a boat ever since."], ["fish for the crew", "fuel", "someone to work the locks"], ["a lock that won't open", "running aground"],
    "\"I've been through the locks once already, at night, with no lights. Nobody knows. I'm the only one who's done it.\"", "Has anyone been through the locks?", "Always on the river?", "\"Thirty years on the Snake and the Columbia.\"",
    ["\"Ahoy!\"", "The pilot waves from the wheelhouse."], ["When do you sail?", "\"When the crew's fed and the river's kind.\""],
    ["id_fish_for_the_crew", lines("Need anything?", "\"Fish.\"", "\"Four fish.\"", "The pilot looks in your pack.", "Here are the fish.")],
    { keywords: ["river", "locks", "boat"], says: ["\"Lewiston to Portland, three days with the current. Used to be, anyway.\""] }),
  who("wa_seed_keeper", "the seed keeper", "Intense, precise, delighted by plants.", "Runs the university seed bank at Pullman.",
    ["Was a botanist at the university.", "Moved into the seed vault the first winter to keep it cold.", "Has traded seed as far as Montana."], ["seed packets", "glass for the greenhouses", "students"], ["a fire in the vault", "a variety lost for good"],
    "\"There's a sealed case of seed in the vault that I'm not allowed to open. I opened it. It was wheat. Just wheat.\"", "What's in the sealed case?", "Always a botanist?", "\"Since I was nine and grew a bean in a jar.\"",
    ["\"Hello! Do you garden?\"", "The keeper looks up from a tray of seedlings."], ["What does the seed bank do?", "\"Keeps every crop we've ever grown from being lost.\""],
    ["wa_seeds_for_the_bank", lines("Can I help?", "\"Seeds.\"", "\"Three packets.\"", "The keeper peers into your pack.", "Here are the seeds.")],
    { keywords: ["seeds", "palouse", "wheat"], says: ["\"The Palouse grows the best lentils in the world. That's not an opinion.\""] }),
].map((c) => [c.id, c]));
