// East of Portland, beyond the Gorge: Mount Hood (Sandy, the Hoodland villages, Government Camp,
// Timberline Lodge, Trillium Lake, Hood River's upper valley) and the dry country of the mid-Columbia
// (Mosier, Rowena, The Dalles and its dam, Maryhill, White Salmon, Goldendale, Maupin on the
// Deschutes). A loop: out the Gorge, round the mountain, back down Highway 26.

import type { Template } from "../../engine/content";
import type { CharacterDef } from "../../engine/dialog";
import type { QuestDef } from "../../engine/quests";
import type { AreaDef, Zone } from "../../engine/types";
import type { PlaceSeed } from "../atlas";
import type { NorthWay } from "../north/ways";
import { person } from "../portland/characters";
import { FARM, FOREST_ENV, GARAGE, MOUNTAIN, OPEN_ENV, SHORE, TOWN, TOWN_ENV, WILD, body, door, indoor, lines, road, roomsFor, sc, stair, stats, trail, w, water } from "./kit";

const H = "or_mount_hood", D = "or_mid_columbia";
const hoodRoom = roomsFor("hood", "hand:hood");
const dryRoom = roomsFor("dalles", "hand:dalles");
const DRY_ENV = { buildingDensity: 0.02, treeCover: 0.05 };
const DRY = { easy: ["firewood", "feather"], medium: ["medicinal_herbs", "wild_greens"], hard: ["pale_mushrooms"] };

export const HOOD_ZONES: Zone[] = [
  { id: H, name: "Mount Hood", hub: "or_government_camp", region: "pacific_northwest", coords: { lat: 45.3025, lon: -121.7535 },
    desc: "Oregon's great volcano, white over everything, with the old ski town of Government Camp on its shoulder, Timberline Lodge above it, and the forest roads round it to Hood River's orchards on one side and Portland on the other.",
    environment: { terrain: "mountains", biome: "temperate_forest", treeCover: 0.75, buildingDensity: 0.02, waterCover: 0.05, elevationM: 1200 } },
  { id: D, name: "The Dalles and the dry side", hub: "or_the_dalles", region: "pacific_northwest", coords: { lat: 45.6018, lon: -121.1848 },
    desc: "East of the Cascades the rain stops: bare brown hills, oak and pine, cherry orchards, the Columbia wide and blue between basalt cliffs, wind farms on the ridges, and the canyon of the Deschutes running south into the high desert.",
    environment: { terrain: "hills", biome: "grassland", treeCover: 0.1, buildingDensity: 0.03, waterCover: 0.1, elevationM: 150 } },
];

export const HOOD_AREAS: AreaDef[] = [
  // ---- Mount Hood ----
  hoodRoom(H, 45.3973, -122.2612, {
    id: "or_sandy", name: "Sandy", outdoor: true, surface: "pavement",
    desc: "After Sandy, the trees close in on Highway 26 and stay that way to the mountain. The old main street of bakeries and ski shops is a trading post now, for everything that comes down from the forest: firewood, venison, huckleberries and news. Mount Hood stands right over the end of the street.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [sc("the bakery", ["bakery", "donuts", "ovens"], "A bakery that was famous for doughnuts, its ovens fired on wood now, and still famous."), sc("the mountain", ["mountain", "mount hood", "hood"], "White and enormous at the end of the street, closer than seems possible.")],
    environment: TOWN_ENV, finds: GARAGE,
  }),
  hoodRoom(H, 45.3487, -121.9443, {
    id: "or_zigzag", name: "Zigzag and the Hoodland villages", outdoor: true,
    desc: "Cabins and lodges scattered along the highway and the Sandy River under huge firs: Welches, Rhododendron, Zigzag. The old ranger station has a hand-drawn chart of every trail on the mountain, and the trail north over Lolo Pass starts just up the road.",
    spawns: [{ template: "deer", max: 2, respawnMinutes: 120, wildlife: { capacity: 4 } }, { template: "survivor", max: 1, respawnMinutes: 90 }],
    scenery: [sc("the ranger station", ["ranger station", "station", "trails"], "A log ranger station with a porch, a big trail chart pinned up inside and annotated in a dozen hands."), sc("the cabins", ["cabins", "lodges", "chimneys"], "Log cabins in the trees, smoke from most chimneys, firewood stacked to the eaves.")],
    environment: FOREST_ENV, finds: WILD,
  }),
  hoodRoom(H, 45.3025, -121.7535, {
    id: "or_government_camp", name: "Government Camp", outdoor: true, safe: true,
    desc: "Snow slides off the chalet roofs at Government Camp and piles up to the windowsills for half the year. The village sits on the pass at the mountain's shoulder, its one street a market for anybody crossing the Cascades. The mountain rises straight up behind it, and the road to Timberline climbs away through the trees.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "or_pass_warden", max: 1, respawnMinutes: 30 }],
    scenery: [sc("the chalets", ["chalets", "lodges", "village"], "Steep-roofed chalets with snow to the windows, their porches stacked with skis and firewood."), sc("the snow", ["snow", "drifts", "banks"], "Banks of snow along the street, cut into walls by shovels.")],
    environment: { buildingDensity: 0.2, treeCover: 0.6 }, finds: MOUNTAIN,
  }),
  hoodRoom(H, 45.3311, -121.7113, {
    id: "or_timberline", name: "Timberline Lodge", outdoor: true,
    desc: "A great stone and timber lodge at the tree line, built by hand in the Depression, its steep roof deep in snow and the mountain's glaciers right above. The lodge takes in travellers as it always did, and the snowfield above it is the way to the summit, for the foolish.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the lodge", ["lodge", "stone", "timber", "roof"], "Massive stone walls and huge timbers, hand-carved animals on every newel post, a chimney like a tower."), sc("the glaciers", ["glaciers", "glacier", "snowfield", "summit"], "The Palmer snowfield and the glaciers above it, white and blinding, the summit ridge beyond.")],
    environment: { buildingDensity: 0.05, treeCover: 0.2 }, finds: MOUNTAIN,
  }),
  hoodRoom(H, 45.3311, -121.7113, {
    id: "or_timberline_hall", name: "The Timberline great hall", outdoor: false,
    desc: "A stone chimney goes up through the middle of the hall for three storeys, with fires on every side of it. The room round it is hexagonal, full of carved wooden furniture, handwoven rugs and wrought iron. Travellers sleep in the rooms upstairs and eat at long tables down here, and the lodge's keepers run it as an inn.",
    spawns: [{ template: "or_lodge_host", max: 1, respawnMinutes: 30 }],
    scenery: [{ ...sc("the great chimney", ["chimney", "fireplace", "fire", "hearth"], "A stone chimney ninety feet high with a fireplace on each of its sides, always lit. A grate beside the inn's pots is available for cooking travelers' food."), cooking: true }, sc("the carvings", ["carvings", "newel posts", "animals", "rugs"], "Owls, bears and beavers carved on the newel posts, rugs woven from old uniforms.")],
    environment: indoor("public", "masonry", 3), finds: { easy: ["rag", "firewood"], medium: ["canned_food", "lamp_oil"], hard: ["wool_sweater"] },
  }),
  hoodRoom(H, 45.3411, -121.705, {
    id: "or_palmer_snowfield", name: "The Palmer snowfield", outdoor: true, height: 40,
    desc: "The old ski lift towers go up the snow like a line of crosses, into air that's thin and bright. This long white slope is above Timberline, and above most things. Above you the mountain's summit; below, the whole of Oregon's Cascades marching south, Jefferson, the Sisters, all of them white.",
    scenery: [sc("the lift towers", ["lift towers", "towers", "chairlift"], "Steel towers holding up a cable that doesn't move, chairs swinging in the wind."), sc("the view", ["view", "cascades", "volcanoes"], "Volcano after volcano going south into haze.")],
    environment: { buildingDensity: 0, treeCover: 0 }, finds: { easy: ["feather"], medium: ["scrap"], hard: ["scrap"] },
  }),
  hoodRoom(H, 45.2696, -121.7357, {
    id: "or_trillium_lake", name: "Trillium Lake", outdoor: true,
    fishing: { habitat: "lake", species: ["rainbow_trout", "brook_trout"] },
    desc: "A small lake in a meadow south of Government Camp with the whole mountain reflected in it on still mornings, the picture on a thousand postcards. People fish from the old dock and camp in the trees, and the road on south towards Highway 26's long descent to the high desert starts here.",
    spawns: [{ template: "deer", max: 1, respawnMinutes: 120, wildlife: { capacity: 3 } }],
    scenery: [sc("the reflection", ["reflection", "lake", "mountain"], "Mount Hood upside down in the water, perfect until a fish breaks it."), water("the lake", ["water", "shore", "dock"], "Clear, cold lake water.", "Clean and very cold.")],
    environment: FOREST_ENV, finds: SHORE,
  }),
  hoodRoom(H, 45.4502, -121.6569, {
    id: "or_parkdale", name: "Parkdale and the upper Hood River valley", outdoor: true,
    desc: "Pear and apple orchards run right up to the mountain's skirts at Parkdale, at the top of the Hood River valley. The orchards are worked by everybody, and the packing sheds trade fruit down the valley to the river.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the orchards", ["orchards", "pears", "apples", "trees"], "Rows of pear and apple trees, ladders leaning in them, the mountain filling the sky behind."), sc("the packing shed", ["packing shed", "shed", "crates"], "A long shed full of fruit crates and the smell of pears.")],
    environment: OPEN_ENV, finds: { easy: ["wild_greens", "firewood"], medium: ["grain", "rope"], hard: ["pdx_seed_packet"] },
  }),
  hoodRoom(H, 45.4993, -121.8278, {
    id: "or_lost_lake", name: "Lost Lake", outdoor: true,
    desc: "A deep blue lake in old-growth forest on the mountain's north side, the peak framed perfectly at its far end. An old resort of cabins sits on the shore. The trail from Lolo Pass comes in from the west, and a road winds down east to the orchards.",
    spawns: [{ template: "black_bear", max: 1, respawnMinutes: 240, wildlife: { capacity: 1 } }, { template: "elk", max: 1, respawnMinutes: 150, wildlife: { capacity: 2 } }],
    scenery: [sc("the old-growth", ["old growth", "cedars", "firs", "trees"], "Cedars and firs so big three people can't reach round them."), water("the lake", ["lake", "water", "shore"], "Deep, clear blue water.", "Cold and sweet.")],
    environment: FOREST_ENV, finds: WILD,
  }),

  // ---- The Dalles and the dry side ----
  dryRoom(D, 45.6843, -121.3965, {
    id: "or_mosier", name: "Mosier and the Twin Tunnels", outdoor: true,
    desc: "The Gorge starts to dry out at Mosier, and the green stops along a line you can nearly see. Above town on the old highway are the Twin Tunnels: two short stone tunnels with windows cut in the cliff, now a walking and riding trail from Hood River. Cherries grow everywhere.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 60 }],
    scenery: [sc("the tunnels", ["tunnels", "twin tunnels", "windows"], "Two tunnels through the basalt with arched windows looking out over the river."), sc("the cherry orchards", ["cherries", "orchards", "trees"], "Cherry trees on the slopes, the fruit dark red in June.")],
    environment: DRY_ENV, finds: FARM,
  }),
  dryRoom(D, 45.6779, -121.3006, {
    id: "or_rowena", name: "The Rowena Loops", outdoor: true,
    desc: "The old highway climbs onto a grassy plateau high over the river and then spirals down the cliff in a tight set of loops. Wildflowers cover the plateau in spring, the wind never stops, and you can see for fifty miles up and down the Gorge.",
    spawns: [{ template: "deer", max: 1, respawnMinutes: 120, wildlife: { capacity: 3 } }],
    scenery: [sc("the loops", ["loops", "road", "curves"], "The road coiling down the cliff in hairpins, stone walls on the outside of every bend."), sc("the plateau", ["plateau", "wildflowers", "grass"], "Balsamroot and lupine everywhere in spring, ponds in the hollows.")],
    environment: DRY_ENV, finds: DRY,
  }),
  dryRoom(D, 45.6018, -121.1848, {
    id: "or_the_dalles", name: "The Dalles", outdoor: true, safe: true,
    desc: "Brick and stone buildings step up the hill from the river at The Dalles, with murals on every wall. This was the end of the Oregon Trail. It's dry and hot, and it trades wheat, cherries and cattle from the plateau with everyone who comes down the river or over the mountain.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [sc("the murals", ["murals", "walls", "paintings"], "Wagon trains, steamboats and fishing platforms painted on the brick."), sc("the grain elevators", ["elevators", "grain", "silos"], "Tall concrete elevators by the river, the wheat from the plateau stored inside.")],
    environment: TOWN_ENV, finds: TOWN,
  }),
  dryRoom(D, 45.6141, -121.1342, {
    id: "or_dalles_dam", name: "The Dalles Dam", outdoor: true,
    desc: "The Dalles Dam goes nearly the whole way across the Columbia before it bends, its spillway gates mostly shut. There's a navigation lock on the Washington side. A Rust Gang crew holds the powerhouse road and charges anyone crossing, and keeps the turbines turning for whoever pays them.",
    spawns: [{ template: "pdx_rust_gunner", max: 1, respawnMinutes: 120 }, { template: "raider", max: 2, respawnMinutes: 120 }],
    scenery: [sc("the barricade", ["barricade", "cars", "toll"], "Burnt cars pushed across the road, a gap left for paying customers."), sc("the spillway", ["spillway", "gates", "dam"], "Concrete gates in a row, water roaring under two of them."), sc("the powerhouse", ["powerhouse", "turbines"], "A long building humming with turbines, a few of them turning.")],
    environment: { buildingDensity: 0.1, treeCover: 0 }, finds: { easy: ["scrap"], medium: ["wire", "fuel_can"], hard: ["copper_coil"] },
  }),
  dryRoom(D, 45.6943, -120.8054, {
    id: "wa_maryhill", name: "Maryhill", outdoor: true,
    desc: "On a bare bluff over the river on the Washington side, a lonely mansion built as a museum for no particular reason, and down the road, a full-size concrete Stonehenge built as a war memorial. Peaches and wine grapes grow on the slope below, and the wind turbines on the ridge turn over all of it.",
    spawns: [{ template: "or_maryhill_keeper", max: 1, respawnMinutes: 30 }],
    scenery: [sc("Stonehenge", ["stonehenge", "stones", "memorial"], "A concrete Stonehenge, whole as the real one never was, its altar stone pointed at the summer sunrise."), sc("the mansion", ["mansion", "museum", "castle"], "A great concrete house on a bluff, its rooms full of strange collections, French dolls and Rodin sculptures."), sc("the wind turbines", ["turbines", "wind turbines", "ridge"], "Huge white turbines along the ridge, a few still turning.")],
    environment: DRY_ENV, finds: FARM,
  }),
  dryRoom(D, 45.7275, -121.4865, {
    id: "wa_white_salmon", name: "White Salmon and Bingen", outdoor: true,
    desc: "You can see the river through the grated deck of the toll bridge from Hood River, all the way across to the Washington side. Two towns wait at the far end: Bingen by the water, and White Salmon on the bluff above.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the toll bridge", ["toll bridge", "bridge", "grating"], "A narrow steel bridge with a grated deck, the river far below your feet."), sc("the bluff", ["bluff", "town", "view"], "White Salmon's houses on the bluff, looking straight across at Mount Hood.")],
    environment: TOWN_ENV, finds: TOWN,
  }),
  dryRoom(D, 45.8207, -120.8212, {
    id: "wa_goldendale", name: "Goldendale and its observatory", outdoor: true,
    desc: "On the hill above Goldendale is an observatory, with one of the biggest public telescopes in the country. The town below farms the plateau north of the river. The skies here are dark and dry, and people come to look through it at the things that never changed.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 60 }],
    scenery: [sc("the observatory", ["observatory", "dome", "telescope"], "A white dome on a hill, a big old telescope inside it on a pier."), sc("the wheat", ["wheat", "fields", "plateau"], "Gold wheat to the horizon, and Mount Adams white over it.")],
    environment: DRY_ENV, finds: FARM,
  }),
  dryRoom(D, 45.8207, -120.8212, {
    id: "wa_goldendale_dome", name: "Under the observatory dome", outdoor: false, height: 10,
    desc: "Inside the dome, round and dark, the long telescope tilted at the slot in the roof. On a clear night the slot shows a wedge of stars so thick they look like frost. The volunteers who keep it running take turns at the eyepiece and write everything down.",
    scenery: [sc("the telescope", ["telescope", "eyepiece", "pier"], "A great tube on a heavy mount, turned by a crank, pointing at the slot.")],
    environment: indoor("public", "concrete"), finds: { easy: ["paper"], medium: ["scrap"], hard: ["led_module"] },
  }),
  dryRoom(D, 45.1757, -121.0817, {
    id: "or_maupin", name: "Maupin and the Deschutes", outdoor: true,
    fishing: { habitat: "river", species: ["redband_trout", "mountain_whitefish"] },
    desc: "Rafts and drift boats are pulled up on the bank at Maupin, at the bottom of the Deschutes canyon, where the river runs green and fast between brown cliffs. Highway 197 crosses here, north to The Dalles and south to the high desert, and the road west climbs to Mount Hood.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 60 }, { template: "raider", max: 1, respawnMinutes: 150 }],
    scenery: [sc("the rafts", ["rafts", "drift boats", "boats"], "Rafts and drift boats on the gravel, oars stacked against the shed."), water("the Deschutes", ["river", "deschutes", "rapids"], "A fast green river between canyon walls.", "Cold and clean.")],
    environment: DRY_ENV, finds: SHORE,
  }),
];

export const HOOD_WAYS: NorthWay[] = [
  road("or_sandy", "or_zigzag", "east up Highway 26 into the forest to Zigzag", "west down Highway 26 to Sandy"),
  road("or_zigzag", "or_government_camp", "up the highway to the pass at Government Camp", "down the highway through the forest to Zigzag"),
  road("or_government_camp", "or_timberline", "up the winding road to Timberline Lodge", "down the road to Government Camp"),
  door("or_timberline", "or_timberline_hall", "in through the great doors", "out into the snow"),
  w("or_timberline", "or_palmer_snowfield", "up the snowfield", "down to the lodge", { kind: "trail", dir: "up" }),
  road("or_government_camp", "or_trillium_lake", "south down the forest road to Trillium Lake", "north up to Government Camp"),
  trail("or_trillium_lake", "or_timberline", "north-east up the old ski trails to Timberline", "down the ski trails to Trillium Lake"),
  road("or_government_camp", "or_parkdale", "east over Barlow Pass and down Highway 35 to the Hood River valley", "up Highway 35 and over the pass to Government Camp"),
  trail("or_zigzag", "or_lost_lake", "north over Lolo Pass to Lost Lake", "south over Lolo Pass to Zigzag"),
  road("or_lost_lake", "or_parkdale", "east down the forest road to Parkdale", "west up the forest road to Lost Lake"),
  road("or_trillium_lake", "or_maupin", "south-east down Highway 26 and across the plateau on 216 to Maupin", "west across the plateau and up into the mountains"),
  // Dry side
  trail("or_mosier", "or_rowena", "east along the old highway to the Rowena plateau", "west along the old highway to Mosier"),
  road("or_rowena", "or_the_dalles", "down the loops and east to The Dalles", "west and up the loops to Rowena"),
  road("or_mosier", "or_the_dalles", "east on I-84 to The Dalles", "west on I-84 to Mosier"),
  road("or_the_dalles", "or_dalles_dam", "east along the river to the dam", "west to The Dalles"),
  road("or_dalles_dam", "wa_maryhill", "across the dam and east on Highway 14 to Maryhill", "west on Highway 14 and across the dam"),
  road("wa_maryhill", "wa_goldendale", "north up the Maryhill grade to Goldendale", "south down the grade to the river"),
  door("wa_goldendale", "wa_goldendale_dome", "up the hill and into the observatory", "out of the dome"),
  road("wa_goldendale", "wa_white_salmon", "west across the plateau to White Salmon", "east across the plateau to Goldendale"),
  road("wa_white_salmon", "wa_maryhill", "east along Highway 14 under the cliffs to Maryhill", "west along Highway 14 to White Salmon"),
  road("or_the_dalles", "or_maupin", "south on Highway 197 across the plateau to Maupin", "north on Highway 197 to The Dalles"),
  road("or_parkdale", "or_mosier", "north-east on the orchard roads over the hills to Mosier", "south-west over the hills to Parkdale"),
];

export const HOOD_ENTRANCES: NorthWay[] = [
  road("gorge_troutdale", "or_sandy", "south-east up the Sandy River road to Sandy", "north-west down the river road to Troutdale"),
  road("gorge_hood_river", "or_parkdale", "south up Highway 35 through the orchards to Parkdale", "north down Highway 35 to Hood River"),
  trail("gorge_hood_river", "or_mosier", "east on the old highway trail through the Twin Tunnels to Mosier", "west through the Twin Tunnels to Hood River"),
  road("gorge_hood_river", "wa_white_salmon", "north across the grated toll bridge to White Salmon", "south across the toll bridge to Hood River"),
  road("wa_white_salmon", "gorge_stevenson", "west on Highway 14 along the Washington shore to Stevenson", "east on Highway 14 to White Salmon"),
];

export const HOOD_PLACES: PlaceSeed[] = [
  { id: "or_government_camp", name: "Government Camp", kind: "plaza" },
  { id: "or_timberline", name: "Timberline Lodge", kind: "landmark" },
  { id: "or_the_dalles", name: "The Dalles", kind: "plaza" },
  { id: "or_dalles_dam", name: "The Dalles Dam", kind: "industrial" },
  { id: "wa_maryhill", name: "Maryhill", kind: "landmark" },
  { id: "wa_goldendale", name: "Goldendale Observatory", kind: "landmark" },
];
export const HOOD_PLACE_OF: Record<string, string> = { or_timberline_hall: "or_timberline", or_palmer_snowfield: "or_timberline", wa_goldendale_dome: "wa_goldendale" };

export const HOOD_TEMPLATES: Record<string, Template> = {
  or_pass_warden: body("the pass warden", ["warden", "pass warden", "ranger"],
    "A big wool coat, snowshoes on the back, a shovel and a radio, and the face of somebody who's dug people out of drifts more times than they can count. They keep the pass open and know who's on the mountain. Try 'talk warden'.",
    stats(16, 13, 11, 15, 13), { temper: "defensive", role: "guard", moralCode: "honorable", roams: false, attack: { damage: "1d6", verb: "swings a shovel at", styles: ["bash"] },
      talk: ["\"Nobody crosses in a storm. Not on my watch.\"", "\"Tell me where you're going. If you don't come back, I'll know where to dig.\""] },
    { attrs: { quests: ["or_rope_for_the_pass"], weight: 86 } }),
  or_lodge_host: body("the lodge host", ["host", "innkeeper", "lodge host"],
    "A cardigan, reading glasses on a chain, a ledger of guests going back four years, and an unshakeable belief that the lodge is the finest building in the world. They're probably right. Try 'talk host'.",
    stats(12, 10, 10, 12, 14), { temper: "passive", role: "trader", moralCode: "peaceful", roams: false,
      talk: ["\"Every guest signs the book. Even the ones who don't pay.\"", "\"Built by hand, every stone. You can feel it, can't you?\""] },
    { attrs: { quests: ["or_firewood_for_timberline"], weight: 68 } }),
  or_maryhill_keeper: body("the curator of Maryhill", ["curator", "keeper", "custodian"],
    "A small, fierce person in a sun hat and overalls who looks after the museum's strange collection and the concrete Stonehenge with equal devotion, and harvests the peaches in between. Try 'talk curator'.",
    stats(11, 9, 11, 12, 15), { temper: "passive", role: "survivor", moralCode: "peaceful", roams: false,
      talk: ["\"A museum in the middle of nowhere. It always was. Now everywhere's the middle of nowhere.\"", "\"The Rust Gang want the copper off the roof. Over my body.\""] },
    { attrs: { quests: ["or_the_dam_toll"], weight: 58 } }),
};

export const HOOD_QUESTS: Record<string, QuestDef> = {
  or_rope_for_the_pass: { id: "or_rope_for_the_pass", title: "Rope for the Pass", giver: "or_pass_warden",
    returnTo: "Talk to the pass warden in Government Camp ('talk warden').",
    offer: "The warden holds up a frayed line. \"Every winter we string ropes across the worst of the pass so people can find their way in a whiteout. Mine are rotten. Three lengths of good rope.\"",
    reminder: "\"Three lengths of rope.\"", complete: "The warden coils it with care. \"Someone'll live because of this. Probably several someones.\"",
    objectives: [{ type: "collect", template: "rope", count: 3, label: "Bring the pass warden three lengths of rope" }],
    rewards: { xp: 70, usd: 70, items: ["wool_sweater"] } },
  or_firewood_for_timberline: { id: "or_firewood_for_timberline", title: "Firewood for Timberline", giver: "or_lodge_host",
    returnTo: "Talk to the lodge host in Timberline's great hall ('talk host').",
    offer: "The host looks at the great chimney. \"Four fires, day and night, all winter. Bring me five armfuls of firewood and you'll have a room whenever you want one.\"",
    reminder: "\"Five armfuls of firewood.\"", complete: "The host writes your name in the ledger with a flourish. \"A room, whenever you like.\"",
    objectives: [{ type: "collect", template: "firewood", count: 5, label: "Bring the lodge host five armfuls of firewood" }],
    rewards: { xp: 60, scrap: 10, items: ["ration_pack"] } },
  or_the_dam_toll: { id: "or_the_dam_toll", title: "The Dam Toll", giver: "or_maryhill_keeper",
    returnTo: "Talk to the curator at Maryhill ('talk curator').",
    offer: "The curator's jaw sets. \"The Rust Gang at the dam take a cut of every cart of peaches and every family going east. Three of them gone, and the river road is ours again.\"",
    reminder: "\"Three of the dam crew.\"", complete: "The curator nods, once. \"Good. Take some peaches. Take a lot of peaches.\"",
    objectives: [{ type: "kill", template: "raider", count: 3, label: "Deal with three of the dam crew" }],
    rewards: { xp: 130, scrap: 25, standing: { rust_gang: -10 } } },
};

export const HOOD_CHARACTERS: Record<string, CharacterDef> = Object.fromEntries([
  person({ id: "or_pass_warden", name: "the pass warden", templates: ["or_pass_warden"], voice: "Terse, practical, dry humour, kind underneath.",
    backstory: { summary: "Keeps the Highway 26 pass over Mount Hood open.", past: ["A ski patroller at Timberline for twenty years.", "Dug out a busload of travellers the first winter.", "Has kept the pass open ever since, more or less alone."], wants: ["rope", "shovels", "nobody lost"], fears: ["a whiteout with people on the pass", "the mountain waking"],
      secrets: [{ text: "\"There's a body on the Palmer I never brought down. I know who. I visit, sometimes. I'll bring them down in the spring. I've said that four springs running.\"", trust: 5 }], ties: [{ who: "the lodge host", how: "neighbours, and old friends" }] },
    hello: ["\"Where you headed?\"", "The warden looks up from a shovel. \"Yeah?\""], warm: "\"You. Good. Come in out of the cold.\"", cold: "\"Pass is closed.\"",
    pastAsk: "How long have you kept the pass?", past: "\"Since there was nobody else to do it. Before that I patrolled the ski runs. Same job, really, but nobody paid for lift tickets.\"", secretAsk: "Have you lost anyone on the mountain?", secretTrust: 5,
    chat: [["Is it safe to climb the mountain?", "\"No. People do it anyway. Tell me before you go.\""]],
    quests: [["or_rope_for_the_pass", lines("Can I help keep the pass open?", "\"Rope. I need rope.\"", "\"Three lengths of rope.\"", "The warden puts down the shovel.", "Rope for the pass.")]],
    topics: [{ keywords: ["mountain", "hood", "volcano"], says: ["\"She's a volcano. People forget. She hasn't.\""] }] }),
  person({ id: "or_lodge_host", name: "the lodge host", templates: ["or_lodge_host"], voice: "Proud, fussy, generous, theatrical.",
    backstory: { summary: "Runs Timberline Lodge as an inn.", past: ["Worked the front desk for thirty years.", "Refused to leave when the lodge closed.", "Has kept every fire lit since."], wants: ["firewood", "guests", "the lodge kept as it was built"], fears: ["fire", "the roof collapsing under snow"],
      secrets: [{ text: "\"There's a sealed room in the attic with the original furniture the WPA carvers made. Nobody's seen it in years. I go up and dust it.\"", trust: 4 }], ties: [{ who: "the pass warden", how: "old friends" }] },
    hello: ["\"Welcome to Timberline. Sign the book, please.\"", "The host peers over the glasses. \"Checking in?\""], warm: "\"Our favourite guest! Your room's ready.\"", cold: "\"We're full.\"",
    pastAsk: "How long have you been here?", past: "\"Thirty-one years. I started as a bellhop. Now I'm the manager, the bellhop, the cook and the chimney sweep.\"", secretAsk: "Is there anything hidden in the lodge?", secretTrust: 4,
    chat: [["Who built this place?", "\"Out-of-work craftsmen in the Depression. Every hinge, every carving, by hand. That's why it's still standing.\""]],
    quests: [["or_firewood_for_timberline", lines("Do you need anything for the lodge?", "\"Firewood, always.\"", "\"Five armfuls of firewood.\"", "The host opens the ledger.", "Firewood for the fires.")]],
    topics: [{ keywords: ["lodge", "timberline"], says: ["\"The finest building in the world. I'll fight anyone who says otherwise.\""] }] }),
  person({ id: "or_maryhill_keeper", name: "the curator of Maryhill", templates: ["or_maryhill_keeper"], voice: "Sharp, eccentric, fond of strange facts.",
    backstory: { summary: "Looks after the Maryhill museum and its Stonehenge.", past: ["A volunteer docent for twenty years.", "Stayed when the staff left.", "Has fought off three attempts to strip the museum."], wants: ["the Rust Gang gone from the dam", "the collection kept", "a good peach crop"], fears: ["fire", "the Rust Gang"],
      secrets: [{ text: "\"I buried the Rodins in the orchard. Under the peach trees. If the Gang wants them, they'll have to dig up every tree.\"", trust: 4 }], ties: [{ who: "the people of Goldendale", how: "neighbours who help" }] },
    hello: ["\"Welcome to the strangest museum in America.\"", "The curator looks up from a peach. \"Hello.\""], warm: "\"Ah, you're back! Come and see the dolls.\"", cold: "\"Museum's closed.\"",
    pastAsk: "Why is there a museum here?", past: "\"A rich man built a mansion in the desert for his wife, who never lived in it. Then a queen opened it as a museum. It makes exactly as much sense as everything else.\"", secretAsk: "Where are the sculptures?", secretTrust: 4,
    chat: [["Why a Stonehenge?", "\"A memorial to the dead of the first war. He thought the real one was an altar to sacrifice. He wanted people to remember what wars cost.\""]],
    quests: [["or_the_dam_toll", lines("Is there trouble here?", "\"The dam. Always the dam.\"", "\"Three of the dam crew.\"", "The curator sets down the peach.", "The dam crew won't be charging tolls.")]],
    topics: [{ keywords: ["stonehenge", "museum", "maryhill"], says: ["\"Concrete Stonehenge. Built 1929. Lined up with the solstice sunrise, roughly.\""] }] }),
].map((c) => [c.id, c]));
