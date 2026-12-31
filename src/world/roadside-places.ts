// Real places on sparse travel corridors. Geography and terrain sources: docs/ROADSIDE-PLACES.md.
// Camps, repair jobs and supplies are fictional post-Collapse additions.
import type { AreaDef, Scenery } from "../engine/types";
import type { PlaceKind, PlaceSeed } from "./atlas";
import { joinWay, type NorthWay } from "./north/ways";
import { FOREST_ENV, MOUNTAIN, SHORE, TOWN, TOWN_ENV, WILD, road, roomsFor, sc, type Room } from "./outward/kit";

const places: PlaceSeed[] = [];
const dry = { terrain: "plains" as const, treeCover: 0.1, buildingDensity: 0.02 };
const wet = { terrain: "wetlands" as const, treeCover: 0.65, waterCover: 0.25, buildingDensity: 0.02 };
const river = (name: string, keywords: string[], desc: string): Scenery => sc(name, keywords, desc, { waterSource: { quality: "raw" } });
const hearth = () => sc("the camp hearth", ["hearth", "fire", "cooking fire", "grate"], "A working cooking fire sits in a cleared hearth with a grate. You can cook here.");
const person = (template: string) => ({ template, max: 1, respawnMinutes: 90 });
function place(zone: string, kind: PlaceKind, lat: number, lon: number, room: Room): AreaDef {
  places.push({ id: room.id, name: room.name, kind });
  return { ...roomsFor(zone === "or_south_valley" ? "valley" : "puget", "hand:roadside-places")(zone, lat, lon, room), place: room.id };
}
const K = "wa_kittitas", O = "wa_olympic_west", V = "or_south_valley";

export const ROADSIDE_AREAS: AreaDef[] = [
  // Continue the existing Umtanum branch through the Yakima valley to US 97.
  place(K, "shore", 46.7639, -120.4559, {
    id: "wa_roza", name: "Roza Recreation Site", outdoor: true,
    desc: "Basalt slopes squeeze the Yakima River beside the Canyon Road. A concrete launch slopes into the water at Roza; worn picnic tables stand above the bank. The road carries on toward Selah, leaving the quieter canyon behind.",
    tags: ["wild", "water"], environment: { ...dry, waterCover: 0.3 }, finds: SHORE,
    scenery: [river("the Yakima River", ["river", "yakima", "water", "launch", "bank"], "River water is reachable at the launch. It needs boiling or purification before drinking."),
      sc("the picnic tables", ["tables", "picnic tables", "basalt", "slopes"], "The heavy tables have survived beside the river. There is no treated-water tap here.")],
  }),
  place(K, "street", 46.654, -120.531, {
    id: "wa_selah", name: "Selah", outdoor: true, safe: true,
    desc: "Orchard roads meet low shopfronts in Selah. Empty fruit bins are stacked beneath an awning, where a mending bench offers somewhere to set down a pack. The canyon road leads north; the Naches valley opens to the west.",
    tags: ["shelter", "loot:general"], environment: TOWN_ENV, finds: TOWN,
    spawns: [person("itinerant_tailor")],
    scenery: [sc("the mending bench", ["bench", "awning", "pack", "bins", "fruit bins"], "A bench under the awning has room for sorting straps and seams. The fruit bins are empty; their labels record old harvest weights."),
      sc("the shopfronts", ["shopfronts", "orchard", "roads"], "Small storefronts face the valley roads. The route west follows the existing roads toward Naches, rather than cutting across orchard fences.")],
  }),
  place(K, "street", 46.730, -120.699, {
    id: "wa_naches", name: "Naches", outdoor: true, safe: true,
    desc: "The foothills draw closer around the streets of Naches. A broad shop canopy shelters a worktable, with drawers made from old fruit boxes. The highway follows the valley southeast toward Yakima; another road returns east to Selah.",
    tags: ["shelter", "loot:tools"], environment: { ...TOWN_ENV, treeCover: 0.4 }, finds: TOWN,
    spawns: [person("salvage_mechanic")],
    scenery: [sc("the worktable", ["worktable", "table", "canopy", "boxes", "drawers"], "The shallow drawers have been sorted down to scraps of wire and a few reusable fasteners.", { states: [{ when: "naches_spares=empty", desc: "The drawers hold only bent scraps. The useful spares have been taken." }], actions: [{ verbs: ["search"], label: "Check the spare fasteners", once: "area", set: { naches_spares: "empty" }, give: [{ template: "fasteners" }, { template: "wire" }], text: "You find a small packet of fasteners and a usable length of wire.", repeatText: "The useful spares have already been taken." }] }),
      sc("the foothills", ["foothills", "hills", "highway", "valley"], "Wooded slopes rise beyond the valley. The roads to Selah and Yakima stay in the valley beneath the mountains.")],
  }),
  place(K, "park", 46.5919, -120.4629, {
    id: "wa_yakima_sportsman", name: "Yakima Sportsman State Park", outdoor: true, safe: true,
    desc: "Cottonwoods shade the park's floodplain beside Yakima. Beyond the picnic shelter, reeds mark wet ground against the dry hills. A cooking hearth and a patched sleeping platform turn the shelter into a useful pause before the road south.",
    tags: ["water", "shelter", "fire"], environment: wet, finds: SHORE,
    spawns: [person("camp_cook")],
    scenery: [hearth(), river("the river access", ["river", "water", "reeds", "floodplain"], "A bank path reaches the Yakima River. This is untreated river water, separate from the park's old plumbing."),
      sc("the picnic shelter", ["shelter", "platform", "cottonwoods", "roof"], "A dry platform beneath the roof leaves space for bedrolls. The hearth is kept clear of the sleeping end.")],
  }),
  place(K, "street", 46.377, -120.31, {
    id: "wa_toppenish", name: "Toppenish", outdoor: true, safe: true,
    desc: "Painted walls break up the brick storefronts of Toppenish. Faded scenes of work and travel remain legible above the pavement. A sheltered arcade covers a water tank; beyond town, US 97 begins the long climb toward Satus Pass.",
    tags: ["shelter", "loot:general"], environment: TOWN_ENV, finds: TOWN,
    spawns: [person("st_messenger")],
    scenery: [sc("the painted walls", ["walls", "murals", "paint", "storefronts", "arcade"], "Large murals cover several walls. Their scenes belong to the town's history, not a report of something that happened today."),
      sc("the drinking tank", ["tank", "water tank", "outlet", "collar", "water"], "A covered camp tank holds treated water. A loose collar prevents anyone drawing it cleanly.", {
        waterSource: { quality: "clean", when: "toppenish_tank=fixed" },
        states: [{ when: "toppenish_tank=fixed", desc: "The outlet collar holds snugly. The covered tank can supply clean drinking water and fill containers." }],
        actions: [{ verbs: ["repair", "fix"], label: "Tighten the tank outlet", needs: { item: "adjustable_wrench" }, when: "!toppenish_tank=fixed", set: { toppenish_tank: "fixed" }, xp: 2, text: "You tighten the collar without splitting it. The covered camp supply is ready to use." }],
      })],
  }),
  place(K, "trail", 45.9847, -120.6536, {
    id: "wa_satus_pass", name: "Satus Pass", outdoor: true,
    desc: "US 97 crests Satus Pass among the Simcoe Hills. Pine needles gather along the road's edge, and the ground falls away toward the Klickitat country. A low stone windbreak marks a place to shoulder off a pack before the descent.",
    tags: ["wild", "road"], environment: { ...FOREST_ENV, terrain: "mountains", treeCover: 0.5 }, finds: MOUNTAIN,
    scenery: [sc("the windbreak", ["windbreak", "stones", "stone", "pack"], "A low crescent of stones breaks the wind at ground level. It has no roof or water supply."),
      sc("the pass", ["pass", "road", "pines", "hills"], "The highway crosses the crest here. Brooks Memorial lies down the southern side, before Goldendale.")],
  }),
  place(K, "park", 45.942, -120.680, {
    id: "wa_brooks_memorial", name: "Brooks Memorial State Park", outdoor: true, safe: true,
    desc: "Ponderosa pines surround the campground below Satus Pass. A picnic shelter stands back from US 97, with a cooking hearth and a firewood rack under its eaves. Pine cones collect around the legs of the heavy benches.",
    tags: ["shelter", "fire", "wild"], environment: FOREST_ENV, finds: WILD,
    scenery: [hearth(), sc("the firewood rack", ["rack", "firewood", "wood", "eaves"], "Dry wood has been put aside beneath the eaves.", { states: [{ when: "brooks_rack=empty", desc: "The rack is empty beneath the eaves." }], actions: [{ verbs: ["search", "gather"], label: "Gather the dry firewood", once: "area", set: { brooks_rack: "empty" }, give: { template: "firewood", qty: 2 }, text: "You gather two dry bundles from the rack.", repeatText: "The rack is empty. You will have to gather wood elsewhere." }] }),
      sc("the picnic shelter", ["shelter", "benches", "pines", "cones", "campground"], "The roof covers enough bench space to rest before walking down to Goldendale.")],
  }),

  // The west Olympic road now has northern, rainforest and coastal stages.
  place(O, "street", 48.070, -124.2794, {
    id: "wa_sappho", name: "Sappho Junction", outdoor: true,
    desc: "The highway bends at Sappho beneath wooded hills. A weathered junction sign still distinguishes the Strait road from US 101. The usable walking routes here continue west toward Beaver or east toward Lake Crescent.",
    tags: ["road", "loot:scrap"], environment: FOREST_ENV, finds: TOWN,
    scenery: [sc("the junction sign", ["sign", "junction sign", "junction", "highway"], "Old road numbers remain beneath newer walking directions.", { read: "US 101: Beaver and Forks west; Lake Crescent east. SR 113 branches toward the Strait, beyond the routes charted here." }),
      sc("the wooded hills", ["hills", "woods", "trees"], "Close-growing trees obscure most of the country beyond the road. Following the verge is easier than pushing straight through.")],
  }),
  place(O, "street", 48.0572, -124.3475, {
    id: "wa_beaver", name: "Beaver", outdoor: true, safe: true,
    desc: "The road passes scattered buildings at Beaver. A covered porch offers a dry place for wet packs; beside it, a narrow cupboard is marked for shared trail supplies. Forest hems in the gaps between the buildings.",
    tags: ["shelter", "loot:general"], environment: { ...TOWN_ENV, treeCover: 0.75 }, finds: TOWN,
    spawns: [person("itinerant_tailor")],
    scenery: [sc("the trail cupboard", ["cupboard", "supplies", "porch", "packs"], "A shallow shared cupboard contains a waxed packet.", { states: [{ when: "beaver_cupboard=empty", desc: "The shallow cupboard is empty. Only a torn wrapper remains." }], actions: [{ verbs: ["search", "open"], label: "Check the trail supplies", once: "area", set: { beaver_cupboard: "empty" }, give: [{ template: "bandage" }, { template: "matches" }], text: "You find a clean bandage and dry matches inside the packet.", repeatText: "The trail cupboard has already been emptied." }] }),
      sc("the roadside buildings", ["buildings", "forest", "road"], "Modest buildings cluster near the road. Forks lies south; Sappho is back to the east.")],
  }),
  place(O, "park", 47.8967, -124.3606, {
    id: "wa_bogachiel_park", name: "Bogachiel State Park", outdoor: true, safe: true,
    desc: "A wooded campground lies beside the Bogachiel River. Moss covers the outer beams of a picnic shelter, while the benches beneath its roof remain usable. A camp hearth stands on cleared ground nearby, away from the low branches.",
    tags: ["shelter", "water", "fire"], environment: wet, finds: SHORE,
    scenery: [hearth(), river("the Bogachiel River", ["river", "bogachiel", "water", "bank"], "The river is reachable from the bank path. Treat any water you collect before drinking it."),
      sc("the picnic shelter", ["shelter", "benches", "beams", "moss", "campground"], "The sheltered benches make a useful resting place between Forks and the Hoh road.")],
  }),
  place(O, "bridge", 47.540, -124.334, {
    id: "wa_queets_bridge", name: "Queets: US 101 Bridge", outdoor: true,
    desc: "US 101 crosses the broad Queets River between wooded banks. Driftwood lies caught against gravel bars downstream. The highway continues toward Amanda Park; the nearby community sits beyond the road, separate from this river crossing.",
    tags: ["water", "road"], environment: wet, finds: SHORE,
    scenery: [sc("the Queets River", ["river", "queets", "water", "gravel", "bars", "driftwood"], "Tidal influence reaches this crossing. Treat it as a fishing stop rather than a reliable drinking-water supply; the gravel bars are not a shortcut across the river.", { waterSource: { quality: "raw", accessible: false } }),
      sc("the highway bridge", ["bridge", "highway", "crossing", "banks"], "The walking route follows the road over the river, rather than fording it. Kalaloch is north; Amanda Park is farther southeast along US 101.")],
  }),
  place(O, "street", 47.4539, -123.9014, {
    id: "wa_amanda_park", name: "Amanda Park", outdoor: true, safe: true,
    desc: "The highway reaches Amanda Park near the western end of Lake Quinault. A deep shop awning shelters a workbench and a covered resting space. Road signs distinguish the lake road from the route back toward Queets.",
    tags: ["shelter", "loot:tools"], environment: { ...TOWN_ENV, treeCover: 0.7 }, finds: TOWN,
    spawns: [person("salvage_mechanic")],
    scenery: [sc("the workbench", ["bench", "workbench", "awning", "shop", "resting space"], "The work surface is scarred by repairs, but the space under the awning is dry enough to rest."),
      sc("the road signs", ["signs", "road signs", "lake", "highway"], "The lake route meets the existing Lake Quinault stop. The coast road to Moclips uses the Moclips Highway, south of the lake; it does not cut straight through the forest.")],
  }),
  place(O, "shore", 47.235, -124.2028, {
    id: "wa_moclips", name: "Moclips", outdoor: true,
    desc: "Salt-worn buildings stand behind the broad shore at Moclips. The river mouth opens beyond the roadside, and piles of driftwood mark the reach of the sea. A broken-backed information board has been braced upright with two salvaged planks.",
    tags: ["water", "wild"], environment: { terrain: "coast", treeCover: 0.25, waterCover: 0.5, buildingDensity: 0.1 }, finds: SHORE,
    scenery: [sc("the river mouth", ["river", "water", "mouth", "sea", "shore", "driftwood"], "Tidal water meets the ocean here. This is a fishing shore, not a supply of drinking water.", { waterSource: { quality: "raw", accessible: false } }),
      sc("the information board", ["board", "information board", "planks", "buildings"], "The board has been braced up beside the road.", { read: "South: Ocean Shores by SR 109 and SR 115. Inland: Amanda Park by Moclips Highway and US 101. Do not follow the beach as though it were a road to Queets." })],
  }),

  // Two valley itineraries, joined by the actual Harrisburg road bridge.
  place(V, "park", 44.454, -123.205, {
    id: "or_peoria_park", name: "Peoria County Park", outdoor: true,
    desc: "The Willamette curves past the small park north of Peoria. A launch slopes down from the picnic ground, with tall trees along the east bank. Peoria Road follows the valley south; the route to Corvallis returns north to the highway bridge.",
    tags: ["water", "wild"], environment: wet, finds: SHORE,
    scenery: [river("the Willamette River", ["river", "willamette", "water", "launch", "bank"], "River water is reachable at the launch. Boil or purify what you gather."),
      sc("the picnic ground", ["ground", "park", "trees", "road"], "The park occupies the east bank. There is no footbridge straight across to the west-bank refuge.")],
  }),
  place(V, "park", 44.417, -123.324, {
    id: "or_finley_refuge", name: "William L. Finley National Wildlife Refuge", outdoor: true,
    desc: "Wet prairie and oak edges spread out from Finley Refuge Road. A viewing shelter faces the open ground, with an old habitat panel under its roof. The access road leads back toward Highway 99W and the farms between Corvallis and Monroe.",
    tags: ["wild", "shelter"], environment: { ...wet, treeCover: 0.3, waterCover: 0.08 }, finds: WILD,
    spawns: [person("herbalist")],
    scenery: [sc("the habitat panel", ["panel", "habitat panel", "prairie", "oaks"], "The panel distinguishes wet prairie, oak savanna and seasonal wetland.", { read: "The refuge preserves several of the Willamette Valley's remaining native habitats. Wet prairie is not simply an abandoned field.", actions: [{ verbs: ["study"], label: "Study the habitat panel", once: "player", xp: 3, text: "You compare the panel with the prairie and learn to pick out its different habitats.", repeatText: "You already recognize the habitats described here." }] }),
      sc("the viewing shelter", ["shelter", "roof", "road", "farms"], "The small roof offers a rest without promising a stocked camp or a drinking-water tap.")],
  }),
  place(V, "street", 44.315, -123.299, {
    id: "or_monroe", name: "Monroe, Oregon", outdoor: true, safe: true,
    desc: "Highway 99W runs through Monroe among low buildings and the folds of the farm country. A roadside porch has been turned into a modest stopping place, with a dry bench and a working cooking hearth on the gravel beside it.",
    tags: ["shelter", "fire", "loot:general"], environment: TOWN_ENV, finds: TOWN,
    spawns: [person("camp_cook")],
    scenery: [hearth(), sc("the roadside porch", ["porch", "bench", "buildings", "highway", "gravel"], "The bench is dry beneath the porch roof. Finley lies north along the 99W corridor; Junction City is south.")],
  }),
  place(V, "park", 44.273, -123.173, {
    id: "or_harrisburg_riverfront", name: "Harrisburg Riverfront Park", outdoor: true, safe: true,
    desc: "A gazebo overlooks the Willamette from Harrisburg's riverfront. Benches face the east-bank water, and the town streets run just behind the park. Farther south, the road bridge carries the walking route across toward Junction City.",
    tags: ["water", "shelter"], environment: wet, finds: SHORE,
    scenery: [river("the Willamette bank", ["bank", "river", "willamette", "water"], "The park has access to untreated river water. The current separates this bank from the west-side fields."),
      sc("the gazebo", ["gazebo", "benches", "streets", "bridge"], "The gazebo roof shelters several benches. Use the road bridge south of town to reach Junction City; the park itself has no river crossing.")],
  }),
  place(V, "street", 44.219, -123.205, {
    id: "or_junction_city", name: "Junction City", outdoor: true, safe: true,
    desc: "The valley roads come together at Junction City. Shop canopies cover a row of repair benches, with bicycle rims hung against one wall. The road north divides toward Monroe and Harrisburg; smaller roads lead toward Fern Ridge and Eugene.",
    tags: ["shelter", "loot:tools"], environment: TOWN_ENV, finds: TOWN,
    spawns: [person("salvage_mechanic")],
    scenery: [sc("the repair benches", ["benches", "bench", "canopies", "rims", "wall", "shops"], "The covered benches provide space to work on gear. The rims on the wall are too bent to make a reliable wheel."),
      sc("the valley roads", ["roads", "junction", "valley"], "The Harrisburg route crosses the Willamette on the road bridge. Monroe stays on the west side; Orchard Point lies southwest via the local roads.")],
  }),
  place(V, "shore", 44.113, -123.277, {
    id: "or_orchard_point", name: "Orchard Point: Fern Ridge Reservoir", outdoor: true,
    desc: "Paved paths curve around Orchard Point beside Fern Ridge Reservoir. The launch apron slopes toward open water, while the picnic ground sits back among trees. A faded depth marker shows how far the reservoir can draw down.",
    tags: ["water", "wild"], environment: { ...wet, treeCover: 0.35, waterCover: 0.5 }, finds: SHORE,
    scenery: [river("the reservoir", ["reservoir", "lake", "water", "launch", "apron"], "Reachable reservoir water needs treatment before drinking. The exposed shore is not a walking route across the lake."),
      sc("the depth marker", ["marker", "depth marker", "paths", "picnic ground", "trees"], "The faded marks record changing water levels. The land route leaves by the park entrance and Clear Lake Road.")],
  }),
  place(V, "park", 44.058, -123.071, {
    id: "or_alton_baker", name: "Alton Baker Park", outdoor: true, safe: true,
    desc: "Paths thread through Alton Baker Park on the north bank of the Willamette. A picnic shelter sits back from the river, beside a separate cooking hearth. Across the water lies central Eugene, reached by the nearby road and footbridges.",
    tags: ["water", "shelter", "fire"], environment: { ...wet, buildingDensity: 0.12 }, finds: SHORE,
    scenery: [hearth(), river("the river path", ["river", "path", "water", "willamette", "bank"], "The path reaches the riverbank. Any water gathered here needs treatment."),
      sc("the picnic shelter", ["shelter", "roof", "bridges", "footbridges"], "The shelter offers a place to rest outside the city streets. The route downtown uses the existing bridges rather than a river crossing on foot.")],
  }),
];
export const ROADSIDE_PLACES: PlaceSeed[] = places;

export const ROADSIDE_WAYS: NorthWay[] = [
  road("wa_umtanum", "wa_roza", "along Canyon Road beside the Yakima to Roza", "back through the canyon to Umtanum", { hours: 3 }),
  road("wa_roza", "wa_selah", "down Canyon Road and into Selah", "north out of Selah to Roza", { hours: 4 }),
  road("wa_selah", "wa_yakima_sportsman", "through Yakima and across the river to the park", "back across the river and through Yakima to Selah", { hours: 3.5 }),
  road("wa_selah", "wa_naches", "along the valley roads west to Naches", "east along the valley roads to Selah", { hours: 4.5 }),
  road("wa_naches", "wa_yakima_sportsman", "down the US 12 corridor through Yakima to the park", "back through Yakima and up the valley to Naches", { hours: 6 }),
  road("wa_yakima_sportsman", "wa_toppenish", "by the valley roads through Union Gap and Wapato to Toppenish", "back through Wapato and Union Gap to the park", { hours: 7 }),
  road("wa_toppenish", "wa_satus_pass", "up US 97 to Satus Pass", "down US 97 into the valley at Toppenish", { hours: 13 }),
  road("wa_satus_pass", "wa_brooks_memorial", "down the southern side of US 97 to Brooks Memorial", "up US 97 to Satus Pass", { hours: 1.5 }),
  road("wa_brooks_memorial", "wa_goldendale", "down US 97 and into Goldendale", "out of Goldendale and up US 97 to Brooks Memorial", { hours: 5 }),
  road("wa_lake_crescent", "wa_sappho", "west along US 101 past the lake and on to Sappho", "east along US 101 to Lake Crescent", { hours: 9 }),
  road("wa_sappho", "wa_beaver", "west along US 101 to Beaver", "east along US 101 to Sappho", { hours: 1.5 }),
  road("wa_beaver", "wa_forks", "south along US 101 into Forks", "north out of Forks to Beaver", { hours: 3.5 }),
  road("wa_forks", "wa_bogachiel_park", "south along US 101 to the Bogachiel campground", "north along US 101 back to Forks", { hours: 2 }),
  road("wa_bogachiel_park", "wa_hoh", "south on US 101, then inland along Upper Hoh Road", "back along Upper Hoh Road and north to Bogachiel", { hours: 9 }),
  road("wa_kalaloch", "wa_queets_bridge", "south along US 101 to the Queets crossing", "north along US 101 to Kalaloch", { hours: 2.5 }),
  road("wa_queets_bridge", "wa_amanda_park", "over the bridge and southeast on US 101 to Amanda Park", "northwest along US 101 to the Queets bridge", { hours: 10 }),
  road("wa_amanda_park", "wa_lake_quinault", "along the lake access roads to Lake Quinault", "back along the lake roads to Amanda Park", { hours: 1.5 }),
  road("wa_amanda_park", "wa_moclips", "south on US 101, then west on Moclips Highway to the coast", "inland on Moclips Highway, then north on US 101", { hours: 10 }),
  road("wa_moclips", "wa_ocean_shores", "south by SR 109 and SR 115 to Ocean Shores", "north by SR 115 and SR 109 to Moclips", { hours: 8 }),
  road("or_albany", "or_peoria_park", "south along the east-bank Peoria Road to the park", "north along Peoria Road to Albany", { hours: 6 }),
  road("or_corvallis", "or_finley_refuge", "south along 99W and into Finley Refuge Road", "back to 99W and north to Corvallis", { hours: 5 }),
  road("or_corvallis", "or_peoria_park", "across the Highway 34 bridge and south on Peoria Road", "north on Peoria Road and across the Highway 34 bridge", { hours: 4.5 }),
  road("or_peoria_park", "or_harrisburg_riverfront", "south on Peoria Road to Harrisburg's riverfront", "north on Peoria Road to the county park", { hours: 6 }),
  road("or_finley_refuge", "or_monroe", "back to 99W and south to Monroe", "north on 99W and into Finley Refuge Road", { hours: 4 }),
  road("or_monroe", "or_junction_city", "south along 99W to Junction City", "north along 99W to Monroe", { hours: 3.5 }),
  road("or_harrisburg_riverfront", "or_junction_city", "south through town and over the OR 99E bridge to Junction City", "over the OR 99E bridge and north to Harrisburg's riverfront", { hours: 2.5 }),
  road("or_junction_city", "or_orchard_point", "by High Pass, Territorial and Clear Lake roads to Orchard Point", "back by Clear Lake, Territorial and High Pass roads", { hours: 6 }),
  road("or_junction_city", "or_alton_baker", "south toward Eugene, then by River Road and the city bridges to the park", "back through north Eugene to Junction City", { hours: 6 }),
  road("or_orchard_point", "or_alton_baker", "east by Clear Lake and Prairie roads, then into Eugene and across to the park", "back through north Eugene and out Clear Lake Road to the reservoir", { hours: 6 }),
  road("or_alton_baker", "or_eugene", "over the Ferry Street Bridge and into central Eugene", "across the Ferry Street Bridge to Alton Baker Park", { hours: 0.75 }),
];

/** Append reciprocal links without displacing established routes. */
export function withRoadsideWays(get: (id: string) => AreaDef | undefined, set: (a: AreaDef) => void): string[] {
  return ROADSIDE_WAYS.filter(way => !joinWay(get, set, way)).map(way => `${way.a} <-> ${way.b}`);
}

/** The route boards, from the links actually installed: run once every road and fork is down. */
export function withRouteBoards(get: (id: string) => AreaDef | undefined, set: (a: AreaDef) => void): string[] {
  const missing: string[] = [];
  for (const room of ROADSIDE_AREAS) {
    const area = get(room.id);
    if (!area) { missing.push(room.id); continue; }
    const routes = area.exits.map(exit => `${exit.dir.toUpperCase()}: ${get(exit.to)?.name ?? "unmarked road"}.`).join(" ");
    set({ ...area, scenery: [...area.scenery ?? [], sc("the route board", ["route board", "routes", "directions"], "A small board lists the connected walking routes.", { read: routes })] });
  }
  return missing;
}
