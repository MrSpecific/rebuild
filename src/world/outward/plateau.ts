// East along the plateau, beyond the old heartland towns (src/world/plateau.ts): Pendleton and the
// McKay Creek refuge on the way up to Pilot Rock; the Walla Walla valley by Athena and
// Milton-Freewater; and down the Columbia from McNary past Hat Rock and Wallula Gap to the
// Tri-Cities, with Richland, the Hanford gate and I-82 on up the Yakima valley through Prosser.

import type { Template } from "../../engine/content";
import type { CharacterDef } from "../../engine/dialog";
import type { QuestDef } from "../../engine/quests";
import type { AreaDef, Zone } from "../../engine/types";
import type { PlaceSeed } from "../atlas";
import type { NorthWay } from "../north/ways";
import { person } from "../portland/characters";
import { CITY_ENV, FARM, GARAGE, OPEN_ENV, SHORE, TOWN, TOWN_ENV, WILD, body, door, indoor, lines, road, roomsFor, sc, stats, trail, water } from "./kit";

const room = roomsFor("oldtown", "hand:plateau");
const P = "or_pendleton", W = "wa_walla_walla", T = "wa_tri_cities";
const DRY_ENV = { buildingDensity: 0.02, treeCover: 0.05 };
const WHEAT = { easy: ["wild_greens", "grain"], medium: ["grain", "egg"], hard: ["pdx_seed_packet"] };
const VALLEY_FARM = { easy: ["onion", "potato"], medium: ["apple", "cherries"], hard: ["pdx_seed_packet"] };
const SAGE = { easy: ["firewood", "wild_greens"], medium: ["medicinal_herbs", "feather"], hard: ["hide"] };

export const PLATEAU_ZONES: Zone[] = [
  { id: P, name: "Pendleton", hub: "or_pendleton_main", region: "heartland", coords: { lat: 45.6721, lon: -118.7886 },
    desc: "The cattle and wheat town on the Umatilla River below the Blue Mountains: a brick Main Street over a warren of old tunnels, the woolen mill, and the Round-Up grounds where the whole county still comes to trade horses.",
    environment: { terrain: "hills", biome: "grassland", treeCover: 0.15, buildingDensity: 0.3, waterCover: 0.04, elevationM: 330 } },
  { id: W, name: "The Walla Walla valley", hub: "wa_walla_walla_main", region: "heartland", coords: { lat: 46.0665, lon: -118.338 },
    desc: "Wheat hills and orchards running north from Athena and Milton-Freewater over the state line to Walla Walla: sweet onions, vineyards, an old fort, and the penitentiary on the edge of town.",
    environment: { terrain: "hills", biome: "grassland", treeCover: 0.15, buildingDensity: 0.12, waterCover: 0.02, elevationM: 290 } },
  { id: T, name: "The Tri-Cities", hub: "wa_kennewick", region: "heartland", coords: { lat: 46.2112, lon: -119.1372 },
    desc: "Kennewick, Pasco and Richland, where the Snake and the Yakima meet the Columbia, with the Hanford site's fence running north into the sage. Below them, the river cuts through Wallula Gap toward McNary.",
    environment: { terrain: "plains", biome: "arid", treeCover: 0.08, buildingDensity: 0.25, waterCover: 0.1, elevationM: 120 } },
];

export const PLATEAU_AREAS: AreaDef[] = [
  // ---- Pendleton
  room(P, 45.6721, -118.7886, {
    id: "or_pendleton_main", name: "Pendleton Main Street", outdoor: true, safe: true,
    desc: "A street of two-storey brick fronts with iron cornices, saddle shops and bars with swinging doors painted on the glass. Somebody has hung a Round-Up banner across the street again. Stairs at the corner lead down into the old tunnels under the sidewalks.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [sc("the brick fronts", ["fronts", "brick", "cornices", "saddle shops"], "Old brick, cast-iron cornices and the faded names of saddleries and hotels."), sc("the banner", ["banner", "round-up banner"], "A canvas banner, much mended: LET 'ER BUCK.", { read: "LET 'ER BUCK. HORSE SALE AT THE GROUNDS, FIRST SATURDAY." })],
    environment: TOWN_ENV, finds: TOWN,
  }),
  room(P, 45.6721, -118.7886, {
    id: "or_pendleton_underground", name: "The Pendleton Underground", outdoor: false,
    desc: "Dull light comes down through the skylight glass set in the pavement overhead. These brick tunnels run under half of downtown Pendleton. Once there were laundries, card rooms and an ice-cream parlour down here. Now there are bunks, and a market of things nobody wants to sell in daylight.",
    spawns: [{ template: "drifter", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the skylight glass", ["skylights", "glass", "prisms", "purple glass"], "Little squares of purple glass in the pavement overhead, letting down a dim violet light."), sc("the bunks", ["bunks", "beds", "cots"], "Cots along the tunnel wall, each with a pack chained to it.")],
    environment: indoor("commercial", "masonry"), tags: ["shelter"], finds: { easy: ["rag", "paper"], medium: ["matches", "rope"], hard: ["bandage"] },
  }),
  room(P, 45.67, -118.7735, {
    id: "or_woolen_mills", name: "Pendleton Woolen Mills", outdoor: false,
    desc: "Two of the big looms are running again, slowly, on belts pieced together from harness leather. This is the long brick mill by the river where the blankets were woven. The weave is the old pattern. People come a long way for a blanket.",
    spawns: [{ template: "or_mill_boss", max: 1, respawnMinutes: 30 }],
    scenery: [sc("the looms", ["looms", "loom", "belts", "shuttles"], "Jacquard looms the size of a truck, two of them clattering, the rest under dust sheets."), sc("the blankets", ["blankets", "bolts", "pattern"], "Bright patterned blankets folded on a trestle, each one tagged with a name.")],
    environment: indoor("industrial", "masonry", 2), finds: { easy: ["rag"], medium: ["rope", "wool_blanket"], hard: ["wool_blanket"] },
  }),
  room(P, 45.6712, -118.8044, {
    id: "or_roundup_grounds", name: "The Round-Up grounds", outdoor: true,
    desc: "The arena's grass has been churned to mud by horses, and the grandstand round it is grey and splintered. This is where Pendleton holds its Round-Up. On sale days the whole county comes: horses, mules, cattle, and stories about all three.",
    spawns: [{ template: "or_sale_boss", max: 1, respawnMinutes: 30 }, { template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the grandstand", ["grandstand", "stands", "seats"], "Wooden bleachers, weathered silver, with a painted cowboy on a bucking horse along the top."), sc("the pens", ["pens", "corrals", "horses", "mules"], "Corrals of rough timber with a few horses and a mule that looks at you as if it knows you.")],
    environment: OPEN_ENV, finds: { easy: ["rope", "hide"], medium: ["grain", "rope"], hard: ["hide"] },
  }),
  room(P, 45.6772, -118.7905, {
    id: "or_river_parkway", name: "The Umatilla River parkway", outdoor: true,
    desc: "A path along the levee where the Umatilla River runs fast and shallow through town under cottonwoods. Kids fish from the footbridge. Downstream, the river goes off west toward Echo and the Columbia.",
    scenery: [water("the Umatilla River", ["river", "umatilla", "water"], "Clear, quick water over stones.", "You kneel on the bank and drink. Cold, with a taste of snowmelt."), sc("the cottonwoods", ["cottonwoods", "trees", "levee"], "Big cottonwoods shedding fluff along the levee.")],
    environment: { treeCover: 0.5, buildingDensity: 0.05 }, finds: SHORE,
  }),
  room(P, 45.6035, -118.8155, {
    id: "or_mckay_refuge", name: "McKay Creek refuge", outdoor: true,
    desc: "A reservoir in the hills south of Pendleton, low and grey-green, with marsh at its upper end full of ducks and geese. The old refuge sign still stands. US 395 runs past on its way up to Pilot Rock.",
    spawns: [{ template: "coyote", max: 1, respawnMinutes: 90 }],
    scenery: [water("the reservoir", ["reservoir", "water", "lake", "mckay"], "A long irrigation reservoir, its margins of dried mud.", "You scoop up a drink. Warm and a little green."), sc("the refuge sign", ["sign", "refuge sign"], "A brown wooden sign.", { read: "McKAY CREEK NATIONAL WILDLIFE REFUGE. Someone has added: GOOD DUCKS. BRING A BOAT." })],
    environment: { treeCover: 0.05, buildingDensity: 0, waterCover: 0.4 }, finds: { easy: ["feather", "wild_greens"], medium: ["fish", "egg"], hard: ["fishing_line"] },
  }),

  // ---- The Walla Walla valley
  room(W, 45.8118, -118.4902, {
    id: "or_athena", name: "Athena", outdoor: true,
    desc: "Athena's grain elevator shows white above the wheat long before the town does. There are a few blocks round a brick main street, in a fold of the hills. The wheat is planted again, by hand and by horse, and stands gold to the skyline every summer.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the grain elevator", ["elevator", "grain elevator", "silo"], "A white concrete elevator, the tallest thing for twenty miles, with a ladder up the side."), sc("the wheat", ["wheat", "fields", "hills"], "Rolling hills of wheat, combed by the wind.")],
    environment: { buildingDensity: 0.1, treeCover: 0.05 }, finds: WHEAT,
  }),
  room(W, 45.9326, -118.3877, {
    id: "or_milton_freewater", name: "Milton-Freewater", outdoor: true,
    desc: "Nobody can say where Milton stops and Freewater starts, so the name has both. It's all orchards here at the foot of the Blue Mountains: apples, cherries, peaches on the trellises. There's a fat bronze frog on the main street, for no reason anyone can remember.",
    spawns: [{ template: "or_frog_grower", max: 1, respawnMinutes: 30 }, { template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the frog", ["frog", "statue", "bronze frog"], "A bronze frog the size of a dog, sitting on a bench, wearing someone's knitted hat."), sc("the orchards", ["orchards", "trellises", "trees"], "Rows of trees on wire trellises, some tied up neatly, some sprawling.")],
    environment: TOWN_ENV, finds: VALLEY_FARM,
  }),
  room(W, 46.0665, -118.338, {
    id: "wa_walla_walla_main", name: "Walla Walla", outdoor: true, safe: true,
    desc: "A tree-lined brick downtown, its old hotel still the tallest building, its tasting rooms turned into a market. Sweet onions hang in braids from every awning. The college's lawns are cut by sheep.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [sc("the onion braids", ["onions", "braids", "awnings"], "Braids of fat, pale-gold sweet onions."), sc("the old hotel", ["hotel", "marcus whitman", "tower"], "A twelve-storey brick hotel with a lit window on every floor.")],
    environment: TOWN_ENV, finds: VALLEY_FARM,
  }),
  room(W, 46.0815, -118.3665, {
    id: "wa_ww_penitentiary", name: "The penitentiary", outdoor: true,
    desc: "The penitentiary's grey walls go on for longer than you'd think a town this size would need. When the guards stopped being paid, some of them stayed, and so did a lot of the inmates. They run the place together now, as a walled town with a farm inside. The yard is open by day.",
    spawns: [{ template: "wa_pen_sergeant", max: 1, respawnMinutes: 30 }, { template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the walls", ["walls", "wall", "towers"], "Grey concrete walls and towers. The razor wire on top has been rolled up and sold."), sc("the yard", ["yard", "farm", "beds"], "The exercise yard is vegetable beds now, with a chicken run along the fence.")],
    environment: { buildingDensity: 0.4, treeCover: 0.05 }, finds: FARM,
  }),
  room(W, 46.0545, -118.3665, {
    id: "wa_fort_walla_walla", name: "Fort Walla Walla", outdoor: true,
    desc: "An old army fort and pioneer village, rebuilt as a museum, now lived in for real: log cabins with smoke from the chimneys, a schoolhouse, a blacksmith's forge working again.",
    scenery: [sc("the cabins", ["cabins", "cabin", "village"], "Log cabins with sod roofs, the museum labels still nailed by the doors."), sc("the forge", ["forge", "anvil", "smithy"], "A coal forge, glowing, and an anvil that rings out over the village.")],
    environment: { buildingDensity: 0.15, treeCover: 0.3 }, finds: TOWN,
  }),
  room(W, 46.023, -118.356, {
    id: "wa_ww_vineyards", name: "The Walla Walla vineyards", outdoor: true,
    desc: "Rows of vines over the stony ground south of town, running down to the state line. Some rows are tended and some are wild. The cellars still have wine in them, which matters to some people more than you would think.",
    scenery: [sc("the vines", ["vines", "rows", "grapes"], "Gnarled vines on wires, heavy in autumn."), sc("the stones", ["stones", "cobbles", "rocks"], "Round river cobbles, the old riverbed, hot underfoot in summer.")],
    environment: { buildingDensity: 0.02, treeCover: 0.1 }, finds: VALLEY_FARM,
  }),
  room(W, 46.0445, -118.577, {
    id: "wa_lowden", name: "Lowden", outdoor: true,
    desc: "A schoolhouse winery and a few farms on US 12 west of Walla Walla, where the valley opens out toward the Columbia. The old schoolhouse keeps a lamp in the window for travellers.",
    scenery: [sc("the schoolhouse", ["schoolhouse", "school", "lamp"], "A white schoolhouse with a bell, a winery once, a shelter now.")],
    environment: OPEN_ENV, finds: WHEAT, tags: ["shelter"],
  }),

  // ---- The Tri-Cities, and the river road from McNary
  room(T, 45.917, -119.172, {
    id: "or_hat_rock", name: "Hat Rock", outdoor: true,
    desc: "A basalt knob shaped like a top hat above the Columbia east of McNary. Lewis and Clark wrote it down on their way to the sea. A pond under it has carp in it, and US 730 runs past on the way to Wallula.",
    scenery: [sc("the rock", ["rock", "hat rock", "basalt"], "A column of dark basalt, flat-topped, with swallows nesting in the cracks."), water("the pond", ["pond", "water", "carp"], "A small pond, reedy at the edges.", "You drink from the pond. It tastes of weed.")],
    environment: DRY_ENV, finds: SAGE,
  }),
  room(T, 46.031, -118.907, {
    id: "wa_wallula_gap", name: "Wallula Gap", outdoor: true,
    desc: "Where the Columbia turns west and pushes through a gap in the basalt walls, a thousand feet deep. Two pillars of rock stand above the road, called the Two Sisters. The wind never stops here.",
    spawns: [{ template: "highway_bandit", max: 1, respawnMinutes: 90 }],
    scenery: [sc("the Two Sisters", ["sisters", "two sisters", "pillars"], "Two basalt pillars side by side on the cliff, like two figures looking at the river."), sc("the gap", ["gap", "walls", "cliffs"], "Layered basalt cliffs on both sides of the river, cut by the old floods.")],
    environment: DRY_ENV, finds: SAGE,
  }),
  room(T, 46.2112, -119.1372, {
    id: "wa_kennewick", name: "Kennewick", outdoor: true, safe: true,
    desc: "The riverside park of Kennewick, a long lawn by the Columbia now planted in rows, with a market under the trees and the cable bridge to Pasco hanging over the water upstream.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [sc("the market", ["market", "stalls", "trees"], "Stalls under the trees: melons, fish, salvage, a man mending bicycles."), sc("the river", ["river", "columbia"], "The Columbia, wide and slow above McNary's pool.")],
    environment: CITY_ENV, finds: TOWN,
  }),
  room(T, 46.2205, -119.104, {
    id: "wa_blue_bridge", name: "The Blue Bridge", outdoor: true,
    desc: "The blue steel arch bridge between Kennewick and Pasco, rusting at the joints. People cross on foot and on horseback, and fish off the railings.",
    scenery: [sc("the arches", ["arches", "steel", "railings"], "Blue-painted steel arches, flaking.")],
    environment: { buildingDensity: 0.05, treeCover: 0 }, finds: SHORE,
  }),
  room(T, 46.237, -119.0915, {
    id: "wa_pasco", name: "Pasco", outdoor: true,
    desc: "The farmers' market in downtown Pasco is open every day now, under its long roof. Most of what grows in the Columbia Basin comes through here: asparagus, onions, melons, potatoes.",
    spawns: [{ template: "wa_market_cook", max: 1, respawnMinutes: 30 }, { template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the market roof", ["market", "roof", "stalls"], "A long open shed with tables under it, sacks and crates stacked behind each."), sc("the trains", ["trains", "rail", "yard"], "The rail yard east of town, with a line of grain cars nobody is moving.")],
    environment: TOWN_ENV, finds: FARM,
  }),
  room(T, 46.201, -119.042, {
    id: "wa_sacajawea_park", name: "Sacajawea Park", outdoor: true,
    desc: "A green point where the Snake River comes into the Columbia, below Pasco. Lewis and Clark camped here. The water is wide and slow and there are always people fishing.",
    scenery: [water("the confluence", ["confluence", "river", "snake", "water"], "Two rivers meeting, the Snake a little greener than the Columbia.", "You drink from the river. Cold and clean."), sc("the lawn", ["lawn", "point", "trees"], "Shaggy grass and old shade trees out on the point.")],
    environment: { treeCover: 0.3, buildingDensity: 0.02 }, finds: SHORE,
  }),
  room(T, 46.2805, -119.2752, {
    id: "wa_richland", name: "Richland", outdoor: true,
    desc: "The streets of Richland are lined with neat little government houses, A to Z by type, built for the people who worked at Hanford. There's a riverside park, and a science museum about the bomb. Most of the people who stayed worked at the site and know what is in the tanks out there.",
    spawns: [{ template: "wa_tank_engineer", max: 1, respawnMinutes: 30 }, { template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the houses", ["houses", "alphabet houses", "duplexes"], "Wartime government houses, all built from a dozen plans."), sc("the road north", ["road", "north", "route 240"], "Route 240, running north out of town into the sage toward the Hanford fence.")],
    environment: TOWN_ENV, finds: GARAGE,
  }),
  room(T, 46.355, -119.31, {
    id: "wa_hanford_gate", name: "The Hanford gate", outdoor: true,
    desc: "A checkpoint on the road north into the Hanford site, with a fence running off both ways into the sage. Soldiers of the Continuity keep it. Nobody goes in. They say they are keeping the tanks from leaking into the river, and nobody can tell if that is true.",
    spawns: [{ template: "cont_regular", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the fence", ["fence", "wire", "signs"], "Chain-link and wire with yellow trefoil signs every fifty feet."), sc("the checkpoint", ["checkpoint", "booth", "barrier"], "A guard booth and a pole barrier, freshly painted, which tells you something.")],
    environment: DRY_ENV, finds: SAGE,
  }),
  room(T, 46.2105, -119.769, {
    id: "wa_prosser", name: "Prosser", outdoor: true,
    desc: "I-82 climbs out of Prosser toward the Yakima valley, and the town keeps to the river below it. Vineyards on the slopes, hop fields on the flats, and a bridge over the river that still holds a truck.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the hop fields", ["hops", "hop fields", "poles"], "Tall poles and wires, the bines climbing them."), water("the Yakima River", ["river", "yakima", "water"], "A brown river under the bridge.", "You drink from the Yakima. It needs boiling, really.")],
    environment: TOWN_ENV, finds: FARM,
  }),
];

export const PLATEAU_WAYS: NorthWay[] = [
  // Pendleton
  door("or_pendleton_main", "or_pendleton_underground", "down the stairs into the tunnels", "up the stairs to Main Street", "down"),
  road("or_pendleton_main", "or_river_parkway", "north to the river levee", "south into town"),
  road("or_pendleton_main", "or_woolen_mills", "east along Court Avenue to the woolen mill", "west along Court Avenue into town"),
  road("or_pendleton_main", "or_roundup_grounds", "west to the Round-Up grounds", "east to Main Street"),
  trail("or_river_parkway", "or_roundup_grounds", "along the levee to the Round-Up grounds", "along the levee to the river parkway"),
  trail("or_river_parkway", "or_woolen_mills", "along the levee to the mill", "along the levee to the parkway"),
  road("or_roundup_grounds", "or_mckay_refuge", "south up US 395 to McKay Creek", "north down US 395 to Pendleton"),
  road("or_woolen_mills", "or_mckay_refuge", "up the old mill road to the reservoir", "down the old mill road to the woolen mill"),
  // Walla Walla valley
  road("or_pendleton_main", "or_athena", "north-east up OR 11 through the wheat to Athena", "south-west down OR 11 to Pendleton"),
  road("or_athena", "or_milton_freewater", "north up OR 11 to Milton-Freewater", "south down OR 11 to Athena"),
  road("or_milton_freewater", "wa_ww_vineyards", "north over the state line into the vineyards", "south over the state line to Milton-Freewater"),
  road("or_milton_freewater", "wa_walla_walla_main", "north up the highway to Walla Walla", "south down the highway to Milton-Freewater"),
  road("wa_walla_walla_main", "wa_ww_penitentiary", "out to the penitentiary", "back into town"),
  road("wa_walla_walla_main", "wa_fort_walla_walla", "out to the fort", "into town"),
  trail("wa_fort_walla_walla", "wa_ww_vineyards", "through the fields to the vineyards", "through the fields to the fort"),
  road("wa_ww_penitentiary", "wa_lowden", "west on US 12 to Lowden", "east on US 12 to the penitentiary"),
  road("wa_lowden", "wa_wallula_gap", "west down US 12 to Wallula Gap", "east up US 12 to Lowden"),
  // The river road and the Tri-Cities
  road("or_hat_rock", "wa_wallula_gap", "north-east up US 730 along the river to Wallula Gap", "south-west down US 730 to Hat Rock"),
  road("wa_wallula_gap", "wa_kennewick", "north up US 395 to Kennewick", "south down US 395 to Wallula Gap"),
  road("wa_wallula_gap", "wa_sacajawea_park", "north along the river to the Snake", "south along the river to Wallula Gap"),
  road("wa_kennewick", "wa_blue_bridge", "up onto the Blue Bridge", "down into Kennewick"),
  road("wa_blue_bridge", "wa_pasco", "across into Pasco", "back across the bridge to Kennewick"),
  road("wa_pasco", "wa_sacajawea_park", "down to the point where the Snake comes in", "up into Pasco"),
  road("wa_kennewick", "wa_richland", "up the river to Richland", "down the river to Kennewick"),
  road("wa_richland", "wa_hanford_gate", "north on Route 240 to the Hanford gate", "south on Route 240 to Richland"),
  road("wa_richland", "wa_prosser", "west up I-82 to Prosser", "east down I-82 to Richland"),
  road("wa_hanford_gate", "wa_prosser", "west by Horn Rapids and Benton City to Prosser", "east by Benton City and Horn Rapids to the Hanford gate"),
];

/** The ways in from the old heartland towns and the Yakima valley. */
export const PLATEAU_ENTRANCES: NorthWay[] = [
  road("i_onramp", "or_pendleton_main", "east along I-84 to Pendleton", "west along I-84 to Echo"),
  road("cv_switchbacks", "or_mckay_refuge", "north down US 395 to McKay Creek and Pendleton", "south up US 395 to Pilot Rock"),
  road("rb_levee", "or_hat_rock", "east along US 730 past McNary Dam to Hat Rock", "west along US 730 to McNary"),
  road("i_offramp", "wa_kennewick", "north up I-82 to Kennewick", "south down I-82 to Plymouth"),
  road("wa_prosser", "wa_toppenish", "north-west up I-82 and the Yakima valley to Toppenish", "south-east down I-82 to Prosser"),
];

export const PLATEAU_PLACES: PlaceSeed[] = [
  { id: "or_pendleton_main", name: "Pendleton", kind: "street" },
  { id: "or_woolen_mills", name: "Pendleton Woolen Mills", kind: "industrial" },
  { id: "or_roundup_grounds", name: "The Round-Up grounds", kind: "stadium" },
  { id: "or_mckay_refuge", name: "McKay Creek refuge", kind: "wetland" },
  { id: "or_athena", name: "Athena", kind: "street" },
  { id: "or_milton_freewater", name: "Milton-Freewater", kind: "street" },
  { id: "wa_walla_walla_main", name: "Walla Walla", kind: "street" },
  { id: "wa_ww_penitentiary", name: "The penitentiary", kind: "camp" },
  { id: "wa_fort_walla_walla", name: "Fort Walla Walla", kind: "landmark" },
  { id: "wa_ww_vineyards", name: "The Walla Walla vineyards", kind: "farm" },
  { id: "or_hat_rock", name: "Hat Rock", kind: "landmark" },
  { id: "wa_wallula_gap", name: "Wallula Gap", kind: "landmark" },
  { id: "wa_kennewick", name: "Kennewick", kind: "park" },
  { id: "wa_blue_bridge", name: "The Blue Bridge", kind: "bridge" },
  { id: "wa_pasco", name: "Pasco", kind: "street" },
  { id: "wa_sacajawea_park", name: "Sacajawea Park", kind: "park" },
  { id: "wa_richland", name: "Richland", kind: "street" },
  { id: "wa_hanford_gate", name: "The Hanford gate", kind: "camp" },
  { id: "wa_prosser", name: "Prosser", kind: "street" },
];
export const PLATEAU_PLACE_OF: Record<string, string> = { or_pendleton_underground: "or_pendleton_main" };

const talker = (name: string, keywords: string[], desc: string, st: ReturnType<typeof stats>, talk: string[], quests: string[], weight: number) =>
  body(name, keywords, desc, st, { temper: "defensive", role: "survivor", moralCode: "honorable", roams: false, attack: { damage: "1d6", verb: "swings at", styles: ["bash"] }, talk },
    { attrs: { quests, weight } });

export const PLATEAU_TEMPLATES: Record<string, Template> = {
  or_mill_boss: talker("the mill boss", ["mill boss", "boss", "weaver"],
    "A tall, stooped weaver in a canvas apron with lint in their eyebrows, who has kept two of the Pendleton looms running on harness leather and stubbornness. Try 'talk boss'.",
    stats(12, 12, 11, 12, 15), ["\"Every blanket that leaves here keeps somebody alive one more winter.\"", "\"Two looms. Give me belts and it's four.\""], ["or_belts_for_the_looms"], 80),
  or_sale_boss: talker("the sale boss", ["sale boss", "auctioneer", "horse trader"],
    "A bow-legged auctioneer in a big hat with a voice that carries across the whole arena, who runs the horse sale at the Round-Up grounds. Try 'talk auctioneer'.",
    stats(14, 13, 13, 14, 12), ["\"Sound mare, six years, who'll give me forty, forty, do I hear forty?\"", "\"First Saturday. Every month. Rain or snow.\""], ["or_word_of_the_sale"], 75),
  wa_pen_sergeant: talker("the sergeant", ["sergeant", "guard sergeant", "warden"],
    "A grey-haired corrections sergeant in a mended uniform shirt who stayed when the pay stopped, and now keeps the peace inside the walls by agreement rather than by keys. Try 'talk sergeant'.",
    stats(16, 14, 11, 15, 13), ["\"Nobody's locked in. That's the deal. Nobody's locked out, either.\"", "\"We grow more food in that yard than the whole of downtown.\""], ["wa_dressings_for_the_pen"], 85),
  or_frog_grower: talker("the cherry grower", ["grower", "cherry grower", "farmer"],
    "A sunburnt grower with cherry-stained hands and a ladder over one shoulder, who has rewired half the trellises in Milton-Freewater. Try 'talk grower'.",
    stats(12, 12, 12, 13, 13), ["\"Cherries in June, apples in October, mud the rest of the year.\"", "\"Trellis wire's worth more than gold round here.\""], ["or_wire_for_the_trellises"], 70),
  wa_tank_engineer: talker("the tank engineer", ["engineer", "tank engineer", "scientist"],
    "A small, tired woman in a fleece with a Hanford badge still clipped to it, who spent thirty years watching the waste tanks and has not stopped worrying about them. Try 'talk engineer'.",
    stats(11, 10, 11, 12, 17), ["\"Fifty-three million gallons, and the soldiers think a fence is enough.\"", "\"I just want to know what's getting into the river.\""], ["wa_samples_below_hanford"], 72),
  wa_market_cook: talker("the market cook", ["market cook", "cook", "chef"],
    "A big, cheerful cook with a steel pot on a gas ring at the Pasco market, who feeds half the market every noon. Try 'talk cook'.",
    stats(13, 13, 11, 13, 12), ["\"Soup's on at noon. Bring a bowl.\"", "\"A soup without onions is just hot water feeling sorry for itself.\""], ["wa_onions_for_pasco"], 78),
};

const visit = (area: string, label: string) => ({ type: "visit" as const, area, label });
const collect = (template: string, count: number, label: string) => ({ type: "collect" as const, template, count, label });

export const PLATEAU_QUESTS: Record<string, QuestDef> = {
  or_belts_for_the_looms: { id: "or_belts_for_the_looms", title: "Belts for the Looms", giver: "or_mill_boss",
    returnTo: "Talk to the mill boss at the Pendleton Woolen Mills ('talk boss').",
    offer: "The boss slaps a dead loom. \"Belts. That's all it needs. Bring me four hides and I'll cut belting, and we'll have four looms running before the snow.\"",
    reminder: "\"Four hides, for the belting.\"", complete: "The boss is cutting leather before you've set it down. By evening a third loom is clattering.",
    objectives: [collect("hide", 4, "Bring the mill boss four hides")], rewards: { xp: 110, scrap: 15, items: ["wool_blanket"] } },
  or_word_of_the_sale: { id: "or_word_of_the_sale", title: "Word of the Sale", giver: "or_sale_boss",
    returnTo: "Talk to the auctioneer at the Round-Up grounds ('talk auctioneer').",
    offer: "The auctioneer leans on the rail. \"I've forty head to sell and nobody up the valley knows it. Get word to Athena and to Walla Walla, would you?\"",
    reminder: "\"Athena, then Walla Walla.\"", complete: "\"They'll come. They always come for horses.\" The auctioneer slips you a coin and a promise.",
    objectives: [visit("or_athena", "Carry word to Athena"), visit("wa_walla_walla_main", "And on to Walla Walla")], rewards: { xp: 120, scrap: 20, items: ["rope"] } },
  wa_dressings_for_the_pen: { id: "wa_dressings_for_the_pen", title: "Dressings for the Infirmary", giver: "wa_pen_sergeant",
    returnTo: "Talk to the sergeant at the penitentiary ('talk sergeant').",
    offer: "The sergeant nods at the infirmary block. \"Two hundred people inside the walls and a dozen dressings. Four more bandages would see us to the next market.\"",
    reminder: "\"Four bandages.\"", complete: "\"Good.\" The sergeant writes your name on the board by the gate, in the column headed FRIENDS.",
    objectives: [collect("bandage", 4, "Bring the sergeant four bandages")], rewards: { xp: 100, scrap: 20, items: ["canned_food"] } },
  or_wire_for_the_trellises: { id: "or_wire_for_the_trellises", title: "Wire for the Trellises", giver: "or_frog_grower",
    returnTo: "Talk to the grower in Milton-Freewater ('talk grower').",
    offer: "The grower holds up a snapped wire. \"Windstorm took a whole row down. Four lengths of wire and I'll have it standing again before the cherries come.\"",
    reminder: "\"Four lengths of wire.\"", complete: "\"Lovely.\" The grower fills your pack with fruit and won't hear a word about it.",
    objectives: [collect("wire", 4, "Bring the grower four lengths of wire")], rewards: { xp: 90, scrap: 10, items: ["cherries", "apple"] } },
  wa_samples_below_hanford: { id: "wa_samples_below_hanford", title: "Below Hanford", giver: "wa_tank_engineer",
    returnTo: "Talk to the engineer in Richland ('talk engineer').",
    offer: "The engineer unfolds a map of the site. \"I need to know what's at the gate, and I need river water to test. Go and look at the checkpoint, and bring me two jars of water from the river.\"",
    reminder: "\"The gate, and two jars of river water.\"", complete: "The engineer holds a jar up to the light for a long time. \"Not yet,\" she says at last. \"Not yet.\"",
    objectives: [visit("wa_hanford_gate", "Look at the Hanford checkpoint"), collect("murky_water", 2, "Bring the engineer two jars of river water")], rewards: { xp: 130, scrap: 25, items: ["bandage"] } },
  wa_onions_for_pasco: { id: "wa_onions_for_pasco", title: "Walla Walla Sweets", giver: "wa_market_cook",
    returnTo: "Talk to the cook at the Pasco market ('talk cook').",
    offer: "The cook stirs the pot and frowns into it. \"It needs onions. Proper ones, Walla Walla sweets. Bring me four.\"",
    reminder: "\"Four sweet onions.\"", complete: "The cook sniffs, chops, and stirs. \"Now that's a soup.\" You get the first bowl.",
    objectives: [collect("onion", 4, "Bring the cook four onions")], rewards: { xp: 80, scrap: 15, items: ["canned_food"] } },
};

const who = (id: string, name: string, voice: string, summary: string, past: string[], wants: string[], fears: string[], secret: string, secretAsk: string, pastAsk: string, pastSays: string, hello: string[], chat: [string, string], quest: [string, ReturnType<typeof lines>], topic: { keywords: string[]; says: string[] }) =>
  person({ id, name, templates: [id], voice,
    backstory: { summary, past, wants, fears, secrets: [{ text: secret, trust: 4 }], ties: [] },
    hello, warm: "\"Good to see you again!\"", cold: "\"Busy.\"", pastAsk, past: pastSays, secretAsk, secretTrust: 4, chat: [chat], quests: [quest], topics: [topic] });

export const PLATEAU_CHARACTERS: Record<string, CharacterDef> = Object.fromEntries([
  who("or_mill_boss", "the mill boss", "Dry, patient, proud of the work.", "Keeps the Pendleton looms running.",
    ["Worked the looms for twenty-six years.", "Came back to the mill the first winter, when people needed blankets more than anything.", "Taught twelve people to weave since."], ["belting", "wool", "more weavers"], ["a hard winter with no wool", "the mill roof"],
    "\"The pattern on the new blankets isn't the old one. I made it up. Nobody's noticed yet.\"", "Is that the old pattern?", "How long have you been at the mill?", "\"Since I was nineteen. I know every one of these machines by its noise.\"",
    ["\"Mind the shuttles.\"", "The boss looks up from a loom. \"Yes?\""], ["Who gets the blankets?", "\"Whoever needs one. Whoever can pay pays. It works out.\""],
    ["or_belts_for_the_looms", lines("Can I help?", "\"Belting.\"", "\"Four hides.\"", "The boss eyes your pack.", "Here are the hides.")],
    { keywords: ["blankets", "wool", "looms"], says: ["\"Wool's the best thing there is. Warm wet or dry, and it doesn't burn easy.\""] }),
  who("or_sale_boss", "the auctioneer", "Loud, fast, warm-hearted.", "Runs the monthly horse sale at the Round-Up grounds.",
    ["Called the rodeo for thirty years.", "Started the horse sale the first spring, when the trucks stopped.", "Knows every horse in the county by name."], ["buyers", "sound horses", "a dry sale day"], ["horse thieves", "an empty arena"],
    "\"Some of the best horses I sell, I sold once before. The thieves bring them back round. I know, and I sell them anyway, and I tell the old owner where they went.\"", "Where do your horses come from?", "Always an auctioneer?", "\"Always a talker. The auctioneering came later.\"",
    ["\"Howdy!\"", "The auctioneer tips the hat. \"Buying or selling?\""], ["Can I buy a horse?", "\"First Saturday. Bring cash or something better.\""],
    ["or_word_of_the_sale", lines("Need a hand?", "\"Spread the word.\"", "\"Athena, then Walla Walla.\"", "The auctioneer grins.", "I spread the word.")],
    { keywords: ["horses", "rodeo", "round-up"], says: ["\"Let 'er buck! That's all you need to know about Pendleton.\""] }),
  who("wa_pen_sergeant", "the sergeant", "Calm, slow, impossible to rattle.", "Keeps the peace in the penitentiary town.",
    ["Was a corrections sergeant for twenty years.", "Stayed when the pay stopped, and so did most of the people inside.", "Wrote the agreement they all live by."], ["medicine", "seed", "the agreement kept"], ["the Continuity coming back for the keys", "a bad winter"],
    "\"I've still got the keys. All of them. I've never told anyone where they are.\"", "Who has the keys?", "How long were you a guard?", "\"Twenty years. I knew most of these men better than my own family.\"",
    ["\"Afternoon.\"", "The sergeant looks you over, then nods."], ["Is it safe in here?", "\"Safer than out there. Everybody inside has a reason to keep it that way.\""],
    ["wa_dressings_for_the_pen", lines("Anything you need?", "\"Bandages.\"", "\"Four bandages.\"", "The sergeant waits.", "Here are the bandages.")],
    { keywords: ["prison", "penitentiary", "agreement"], says: ["\"The agreement's one page. Work, share, no knives. It's held four years.\""] }),
  who("or_frog_grower", "the cherry grower", "Cheerful, talkative, always eating.", "Grows cherries and apples in Milton-Freewater.",
    ["Took over the family orchard at nineteen.", "Kept the trees watered by hand the first dry summer.", "Sends fruit up to Walla Walla every week."], ["wire", "pickers", "no late frost"], ["frost in May", "the wind"],
    "\"The frog was my idea. Back when. Don't tell anyone.\"", "Who put the frog there?", "Always grown fruit?", "\"My grandmother planted the oldest trees. They still bear.\"",
    ["\"Cherry?\"", "The grower waves from a ladder."], ["Where does the fruit go?", "\"Walla Walla, Pendleton, anywhere a cart can get to.\""],
    ["or_wire_for_the_trellises", lines("Can I help?", "\"Wire!\"", "\"Four lengths of wire.\"", "The grower climbs down.", "Here's the wire.")],
    { keywords: ["cherries", "orchard", "frog"], says: ["\"Muddy Frogwater, we used to call it. Still do, when the creek's up.\""] }),
  who("wa_tank_engineer", "the tank engineer", "Precise, quiet, worried.", "Watched the Hanford tank farms for thirty years.",
    ["Was a tank-farm engineer at Hanford.", "Stayed in Richland when the site was abandoned.", "Tests the river every month with what she can find."], ["river samples", "to get inside the fence", "someone to listen"], ["a tank leak into the river", "being right"],
    "\"I still have a site badge that opens the inner gates. The soldiers don't know.\"", "Can you get inside?", "What did you do at Hanford?", "\"Tank farms. Thirty years watching steel rust from the inside.\"",
    ["\"Hello.\"", "The engineer looks up from a notebook. \"Oh. Hello.\""], ["What's in the tanks?", "\"The waste from forty years of making plutonium. You don't want to know the rest.\""],
    ["wa_samples_below_hanford", lines("Can I help?", "\"Water samples, and eyes on the gate.\"", "\"The gate, and two jars of river water.\"", "The engineer checks your pack.", "I've been to the gate, and I have the water.")],
    { keywords: ["hanford", "tanks", "reactor"], says: ["\"The river's fine for now. I test it every month. For now.\""] }),
  who("wa_market_cook", "the market cook", "Booming, generous, opinionated about onions.", "Feeds the Pasco market every noon.",
    ["Ran a taqueria on Lewis Street.", "Kept cooking for the market when the power went.", "Has fed thousands of people from one pot."], ["onions", "a second pot", "chilis"], ["an empty pot", "the market closing"],
    "\"The soup's the same every day. I just tell people it's different.\"", "What's in the soup today?", "Always a cook?", "\"My mother's kitchen, then my own. Same recipes.\"",
    ["\"Hungry?\"", "The cook waves a ladle. \"Bowl?\""], ["Where does the food come from?", "\"The whole basin. Farmers bring it, I cook it, everybody eats.\""],
    ["wa_onions_for_pasco", lines("Need anything?", "\"Onions.\"", "\"Four sweet onions.\"", "The cook peers into your pack.", "Here are your onions.")],
    { keywords: ["soup", "market", "onions"], says: ["\"Walla Walla sweets. You can eat them like apples. Don't, but you can.\""] }),
].map((c) => [c.id, c]));
