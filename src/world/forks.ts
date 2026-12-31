// Forks on the long roads: junctions part-way between two places, where a traveller can turn off for
// somewhere the road would otherwise carry them past. The road itself stays one way and one journey,
// and carrying on is the default (src/engine/forks.ts, docs/TRAVEL.md).
//
// Each entry is a small room on a road that already exists. It's joined after every other way, gets a
// way back to both ends of its road, a signpost, and the turnings in `ways`. How far along it stands
// comes from its coordinates. Zone and weather are the nearer end's, unless `near` says otherwise.

import { distanceM } from "../data/places";
import { forkExit } from "../engine/forks";
import type { AreaDef, Coordinates, Exit, Scenery } from "../engine/types";
import type { PlaceKind, PlaceSeed } from "./atlas";
import { joinWay, type NorthWay } from "./north/ways";
import { FARM, FOREST_ENV, MOUNTAIN, OPEN_ENV, sc, SHORE, TOWN, TOWN_ENV, WILD } from "./outward/kit";

export interface Fork {
  id: string;
  /** The two ends of the road it's on: an overland way that already runs between them. */
  road: [string, string];
  lat: number;
  lon: number;
  name: string;
  /** What the turning is signed for: "a turning for Harrisburg". */
  sign: string;
  desc: string;
  scenery: Scenery[];
  ways: (Pick<NorthWay, "there" | "back" | "kind" | "hours" | "dir"> & { to: string })[];
  /** A room whose zone and weather it shares, when that isn't the nearer end of the road. */
  near?: string;
  kind?: PlaceKind;
  environment?: AreaDef["environment"];
  finds?: AreaDef["finds"];
  tags?: string[];
}

const dry = { terrain: "plains" as const, treeCover: 0.05, buildingDensity: 0.01 };
const hills = { ...FOREST_ENV, terrain: "hills" as const };
const peaks = { ...FOREST_ENV, terrain: "mountains" as const };

export const FORKS: Fork[] = [
  // ---- Portland and the way to the coast ----
  {
    id: "fork_cornelius_pass", road: ["pdx_zoo", "or_banks"], lat: 45.546, lon: -122.9, name: "Cornelius Pass Turning", sign: "Sauvie Island",
    desc: "The Sunset Highway runs flat and straight between dead office parks and hazelnut rows. An overpass crosses it here, and Cornelius Pass Road climbs away north-east into the Tualatin Mountains. Blackberries have the off-ramp to themselves.",
    environment: { ...TOWN_ENV, terrain: "plains" }, finds: TOWN,
    scenery: [sc("the overpass", ["overpass", "bridge", "ramp", "off-ramp", "blackberries"], "Tyre marks curve down the ramp and stop at the brambles. The deck above looks sound."),
      sc("the office parks", ["office parks", "offices", "buildings", "hazelnuts", "orchard"], "Long low buildings with every ground-floor window gone. The hazelnut rows next to them still bear.")],
    ways: [{ to: "pdx_sauvie_bridge", there: "over Cornelius Pass and down to the channel at the Sauvie Island bridge", back: "up over Cornelius Pass to the Sunset Highway", hours: 3 }],
  },
  {
    id: "fork_mcdougal", road: ["pdx_multnomah_village", "or_van_duzer"], near: "or_dayton_square", lat: 45.232, lon: -123.09, name: "McDougal Corner", sign: "Dayton and Lafayette",
    desc: "The two old highways part here among vineyards gone shaggy, the wires sagging under years of unpruned growth. A fruit stand with its shutters down stands in the wedge between them. Small roads lead off to Dayton and Lafayette.",
    environment: { ...OPEN_ENV, terrain: "hills" }, finds: FARM,
    scenery: [sc("the fruit stand", ["fruit stand", "stand", "shutters"], "The price board still says peaches. Wasps have built under the eaves."),
      sc("the vineyards", ["vineyards", "vines", "wires", "grapes"], "The vines have climbed their posts and kept going. What fruit there is, the birds find first.")],
    ways: [{ to: "or_dayton_square", there: "down the short road to Dayton's square", back: "up the short road to the highway at McDougal Corner", kind: "overland", hours: 0.5 },
      { to: "or_lafayette_locks", there: "north by Lafayette to the old locks", back: "south through Lafayette to McDougal Corner", kind: "overland", hours: 1 }],
  },
  {
    id: "fork_oldsville", road: ["pdx_multnomah_village", "or_van_duzer"], near: "or_erratic_rock", lat: 45.142, lon: -123.325, name: "Oldsville Road", sign: "Erratic Rock and McMinnville",
    desc: "A farm road comes down to Highway 18 between grass fields that nobody has cut. The Coast Range fills the west. On a hill to the east, one dark boulder stands out where no boulder should be.",
    environment: { ...OPEN_ENV, terrain: "hills" }, finds: FARM,
    scenery: [sc("the boulder on the hill", ["boulder", "rock", "hill"], "Forty tons of stone that came down the Columbia in an iceberg, the story goes, and was left when the flood drained."),
      sc("the grass fields", ["grass", "fields", "field"], "Seed grass, once. It has gone to a silver-brown sea, with deer paths through it.")],
    ways: [{ to: "or_erratic_rock", there: "up the farm road to the path for the Erratic Rock", back: "down the farm road to Highway 18", kind: "overland", hours: 0.5 },
      { to: "or_mcminnville", there: "east on Highway 18 to McMinnville", back: "west on Highway 18 to Oldsville Road", hours: 3 }],
  },
  {
    id: "fork_foss_road", road: ["or_elsie", "or_wheeler"], lat: 45.77, lon: -123.74, name: "Foss Road Corner", sign: "the Wilson River, by forest roads",
    desc: "Highway 53 drops through dripping alders to the river. A logging road turns off south across a one-lane bridge, its gravel striped with moss. The hills beyond are second growth to the skyline, all one height, like a mown lawn.",
    environment: hills, finds: WILD, tags: ["wild", "road", "forest"],
    scenery: [sc("the one-lane bridge", ["bridge", "one-lane bridge", "planks"], "Heavy timbers, built for log trucks. It will take a walker for a century yet."),
      sc("the logging road", ["logging road", "gravel", "moss", "alders"], "Two ruts and a green strip between them. Elk use it more than anything on wheels.")],
    ways: [{ to: "or_wilson_river", there: "south over the forest roads to the Wilson River", back: "north over the forest roads to Highway 53", kind: "trail", hours: 6 }],
  },
  // ---- The Willamette Valley ----
  {
    id: "fork_sublimity", road: ["or_salem_riverfront", "or_detroit_lake"], lat: 44.822, lon: -122.79, name: "Sublimity Turning", sign: "Silver Falls",
    desc: "Highway 22 leaves the last of the valley floor and starts to feel its way toward the mountains. An overpass carries the road to Sublimity across it, and north of that Christmas trees run up the foothills in rows, thirty feet tall and still in line.",
    environment: { ...OPEN_ENV, terrain: "hills", treeCover: 0.4 }, finds: FARM,
    scenery: [sc("the Christmas trees", ["christmas trees", "trees", "rows"], "Nobody came for them. They've grown up shoulder to shoulder, and it's night-dark underneath."),
      sc("the overpass", ["overpass", "bridge"], "Swallows have plastered the underside with mud nests.")],
    ways: [{ to: "or_silver_falls", there: "north through Sublimity and up Highway 214 to Silver Falls", back: "down Highway 214 through Sublimity to Highway 22", hours: 4 }],
  },
  {
    id: "fork_ankeny", road: ["or_salem_capitol", "or_albany"], lat: 44.79, lon: -123.04, name: "Ankeny Hill", sign: "Independence, by the Buena Vista ferry",
    desc: "The freeway tops a low hill, and the marshes of Ankeny Bottom spread out to the west, loud with geese. A road goes down through them toward the river. Someone has laid pallets over the wettest part.",
    environment: { terrain: "wetlands", treeCover: 0.2, waterCover: 0.25, buildingDensity: 0.02 }, finds: SHORE, kind: "wetland", tags: ["wild", "road"],
    scenery: [sc("the marshes", ["marshes", "marsh", "bottom", "geese", "ponds"], "Shallow ponds and drowned fields. The geese go up all together when anything moves, then settle again."),
      sc("the pallets", ["pallets", "boards", "wet"], "Grey pallets sunk end to end in the mud. They tip a little underfoot, and hold.")],
    ways: [{ to: "or_independence", there: "west through the marshes, over the river on the old Buena Vista cable ferry and up to Independence", back: "south to the Buena Vista cable ferry, and through the marshes to the freeway", hours: 3 }],
  },
  {
    id: "fork_halsey", road: ["or_albany", "or_eugene"], lat: 44.384, lon: -123.065, name: "Halsey Interchange", sign: "Harrisburg and the Peoria road",
    desc: "The freeway crosses Highway 228 on a flat so wide that the grain elevators at Halsey look close enough to touch. They aren't. A truck stop has burned down to its canopy posts beside the ramp.",
    environment: { ...OPEN_ENV, terrain: "plains" }, finds: TOWN,
    scenery: [sc("the truck stop", ["truck stop", "canopy", "posts", "ruin"], "Blackened posts, a melted ice machine, and a row of pumps with their hoses gone."),
      sc("the grain elevators", ["elevators", "grain", "halsey"], "Tall grey cylinders to the west. In this country you walk toward a thing like that all morning.")],
    ways: [{ to: "or_harrisburg_riverfront", there: "south-west across the flat to Harrisburg's riverfront", back: "north-east across the flat to the freeway", hours: 3 },
      { to: "or_peoria_park", there: "west through Halsey to the river at Peoria", back: "east through Halsey to the freeway", hours: 3 }],
  },
  {
    id: "fork_harrisburg", road: ["or_corvallis", "or_eugene"], lat: 44.236, lon: -123.205, name: "Harrisburg Turning", sign: "Harrisburg and Junction City",
    desc: "Highway 99 comes back together here, having gone down both banks of the river from Portland. The east fork makes for the bridge at Harrisburg. Junction City's water tower stands over the fields to the south.",
    environment: { ...OPEN_ENV, terrain: "plains", treeCover: 0.1 }, finds: FARM,
    scenery: [sc("the water tower", ["water tower", "tower", "town"], "Painted with a flag that isn't an American one: Danish, by the cross."),
      sc("the fork in the highway", ["fork", "highway", "road", "lanes"], "Someone has poured a line of white gravel down the east fork, so it can be found in the dark.")],
    ways: [{ to: "or_harrisburg_riverfront", there: "north-east on 99E over the bridge to Harrisburg", back: "south-west on 99E over the bridge to where the highways join", hours: 1.5 },
      { to: "or_junction_city", there: "on into the streets of Junction City", back: "north out of town to where the highways join", kind: "overland", hours: 0.5 }],
  },
  {
    id: "fork_philomath", road: ["or_corvallis", "or_toledo"], lat: 44.55, lon: -123.47, name: "Woods Creek Road", sign: "Marys Peak",
    desc: "Highway 20 follows a narrow valley of Christmas-card barns into the Coast Range. A forest road turns off south beside a creek. Above the firs, bald and pale, is the top of Marys Peak.",
    environment: hills, finds: WILD, tags: ["wild", "road", "forest"],
    scenery: [sc("the barns", ["barns", "barn", "valley"], "One has folded onto its hay. The other two are standing, and somebody has mended the doors."),
      sc("Marys Peak", ["marys peak", "peak", "mountain", "firs"], "The highest thing in the Coast Range. The meadow on top catches the light well after the valley has lost it.")],
    ways: [{ to: "or_marys_peak", there: "up the forest road and the north ridge trail to Marys Peak", back: "down the north ridge to Highway 20", kind: "trail", hours: 4 }],
  },
  {
    id: "fork_alpine", road: ["or_alsea", "or_corvallis"], lat: 44.428, lon: -123.5, name: "Alpine Road", sign: "Monroe, over the hills",
    desc: "The Alsea highway crests a wooded summit and starts down toward the valley. A paved lane, one car wide, slips off south under the trees. Ferns have closed over its edges until there's barely a cart's width left.",
    environment: hills, finds: WILD, tags: ["wild", "road", "forest"],
    scenery: [sc("the lane", ["lane", "ferns", "pavement"], "Leaf mould over old tar. A few fresh hoof prints, and none of them shod."),
      sc("the summit", ["summit", "trees", "crest"], "No view, only trees, but the creeks run the other way from here.")],
    ways: [{ to: "or_monroe", there: "south-east down the lane through Alpine to Monroe", back: "north-west through Alpine and up the lane to the summit", hours: 5 }],
  },
  {
    id: "fork_veneta", road: ["or_eugene", "or_mapleton"], lat: 44.049, lon: -123.352, name: "Territorial Highway Crossing", sign: "Orchard Point and Fern Ridge",
    desc: "Highway 126 comes off the causeway across the lake and meets the Territorial Highway at Veneta. The older road runs north along the shore. Reeds have moved up through a drowned parking lot until only the light poles show.",
    environment: { ...TOWN_ENV, terrain: "plains", waterCover: 0.2, buildingDensity: 0.15 }, finds: TOWN, tags: ["road", "loot:scrap"],
    scenery: [sc("the drowned parking lot", ["parking lot", "poles", "light poles", "reeds"], "Red-winged blackbirds have a pole each, and argue about it."),
      sc("the lake", ["lake", "shore", "causeway"], "Fern Ridge, wide and shallow. The dam still holds, so the lake still comes and goes with the seasons.")],
    ways: [{ to: "or_orchard_point", there: "north by the Territorial Highway and round the lake to Orchard Point", back: "round the lake and south by the Territorial Highway to Highway 126", hours: 3 }],
  },
  // ---- Mount Hood ----
  {
    id: "fork_lolo_pass", road: ["or_zigzag", "or_lost_lake"], lat: 45.427, lon: -121.796, name: "Lolo Pass", sign: "the Gorge, by the ridge trail",
    desc: "The road tops out under a swathe of dead power lines, and the west face of Mount Hood stands up over the clearing, too big to be real. The Pacific Crest Trail crosses here, and goes north along the ridge with the wind.",
    environment: peaks, finds: MOUNTAIN, kind: "trail", tags: ["wild", "forest"],
    scenery: [sc("Mount Hood", ["mount hood", "mountain", "hood", "face"], "Every gully on it is plain from here. When cloud covers the top, the bottom half is still taller than anything else in sight."),
      sc("the power lines", ["power lines", "lines", "pylons", "clearing"], "They used to hum. Now the wires only whistle, and huckleberries have the ground beneath them.")],
    ways: [{ to: "gorge_multnomah_top", there: "north along the ridge on the old trails to the top of Multnomah Falls", back: "south up the ridge to Lolo Pass", kind: "trail", hours: 9 }],
  },
  // ---- The Columbia Plateau ----
  {
    id: "fork_bickleton", road: ["long_road_west", "long_road_ridge"], near: "wa_goldendale", lat: 45.875, lon: -120.615, name: "Bickleton Road Corner", sign: "Goldendale and Brooks Memorial",
    desc: "The road up from the river meets the Bickleton road on open bench land. Hundreds of little blue birdhouses are nailed to the fence posts, one to a post, away into the distance. There's nothing else here taller than the wheat.",
    environment: dry, finds: FARM,
    scenery: [sc("the birdhouses", ["birdhouses", "birdhouse", "posts", "fence"], "White roofs, blue walls, and a bluebird looking out of the nearest. Somebody is still painting them."),
      sc("the bench land", ["bench", "wheat", "land", "distance"], "Volunteer wheat and bunchgrass. On a clear day you can count four volcanoes.")],
    ways: [{ to: "wa_goldendale", there: "west along the Bickleton road to Goldendale", back: "east along the Bickleton road to the corner", hours: 4 },
      { to: "wa_brooks_memorial", there: "north-west across the benches and into the pines at Brooks Memorial", back: "down out of the pines and across the benches to the Bickleton road", kind: "trail", hours: 2.5 }],
  },
  {
    id: "fork_umatilla", road: ["long_road_east", "i_rest_stop"], lat: 45.808, lon: -119.4, name: "Westland Interchange", sign: "the river marsh",
    desc: "The freeways to Portland and to Washington knot together here in a cloverleaf of drifted sand. Rows of concrete igloos, the old weapons depot, march off to the west. North, a line of cottonwoods marks the river going down to its marsh.",
    environment: dry, finds: TOWN, tags: ["road", "loot:scrap"],
    scenery: [sc("the igloos", ["igloos", "depot", "bunkers", "concrete"], "Earth-covered bunkers, a thousand of them, all shut. The fence round them is better kept than the road."),
      sc("the cottonwoods", ["cottonwoods", "river", "trees", "marsh"], "The Umatilla River, or where it is this year. It spreads into reeds before it gets to the Columbia.")],
    ways: [{ to: "reeds", there: "north along the river to the reeds at the edge of the marsh", back: "south along the river, out of the marsh, to the interchange", kind: "trail", hours: 3 }],
  },
  {
    id: "fork_bramble_lane", road: ["i_rest_stop", "i_offramp"], lat: 45.835, lon: -119.3, name: "Hermiston Turning", sign: "Bramble Hollow",
    desc: "I-82 passes the edge of Hermiston behind a wall of tumbleweed. A lane leaves the ramp between two rows of blackberry canes, and the ruts in it are fresh. There's a smell of woodsmoke and apples when the wind is east.",
    environment: { ...dry, buildingDensity: 0.1 }, finds: TOWN,
    scenery: [sc("the tumbleweed", ["tumbleweed", "wall", "fence"], "It has piled up against the noise wall as high as the wall, and started over the top."),
      sc("the ruts", ["ruts", "lane", "canes", "blackberry"], "Handcart wheels, mostly, going both ways.")],
    ways: [{ to: "bh_lane", there: "east down the lane to Bramble Hollow", back: "west along the lane to the I-82 ramp", kind: "overland", hours: 0.5, dir: "east" }],
  },
  {
    id: "fork_union_gap", road: ["wa_goldendale", "wa_ellensburg"], lat: 46.557, lon: -120.475, name: "Union Gap", sign: "Yakima",
    desc: "The Yakima River has cut a door through the ridge just wide enough for itself, a railway and a highway. North of it the valley opens out in orchards. South, it's a hot straight road through old hop yards.",
    environment: { terrain: "hills", treeCover: 0.1, waterCover: 0.1, buildingDensity: 0.1 }, finds: FARM,
    scenery: [sc("the gap", ["gap", "ridge", "door", "cliffs"], "Brown basalt on either hand. Swallows go in and out of it like thoughts."),
      sc("the hop yards", ["hop yards", "hops", "poles", "orchards"], "Poles and wire, and bines gone wild up both. They smell of beer in August.")],
    ways: [{ to: "wa_yakima_sportsman", there: "over the river to the park on Yakima's floodplain", back: "back over the river to Union Gap", hours: 1 }],
  },
  // ---- Washington's coast and mountains ----
  {
    id: "fork_grayland", road: ["wa_westport_harbor", "wa_raymond"], lat: 46.797, lon: -124.08, name: "Grayland Beach Approach", sign: "Grayland Beach",
    desc: "Highway 105 runs behind the dunes past cranberry bogs, square and dark red. A sand track turns west between shore pines. The surf is out of sight, but you can feel it in the ground.",
    environment: { terrain: "coast", treeCover: 0.35, waterCover: 0.2, buildingDensity: 0.03 }, finds: SHORE,
    scenery: [sc("the cranberry bogs", ["bogs", "bog", "cranberry", "cranberries"], "Dyked fields with the water let in. Berries float in the corners in a crimson scum."),
      sc("the sand track", ["track", "sand", "pines", "dunes"], "It goes up over the foredune in two deep ruts, and the wind is slowly filling them.")],
    ways: [{ to: "wa_grayland_beach", there: "west on the sand track to Grayland Beach", back: "back on the sand track to Highway 105", kind: "overland", hours: 0.5 }],
  },
  {
    id: "fork_tokeland", road: ["wa_westport_harbor", "wa_raymond"], lat: 46.728, lon: -124.01, name: "Tokeland Turning", sign: "Tokeland",
    desc: "The highway bends inland here because the sea took the old one. Slabs of the lost road stick out of the bank below, white line and all. The way out to Tokeland follows what's left of the shore.",
    environment: { terrain: "coast", treeCover: 0.25, waterCover: 0.35, buildingDensity: 0.03 }, finds: SHORE, kind: "shore",
    scenery: [sc("the lost road", ["lost road", "slabs", "slab", "bank", "line"], "It runs out from the bank for ten yards and stops in mid-air. Below, there's a mailbox in the surf."),
      sc("Willapa Bay", ["bay", "willapa", "shore", "sea"], "Grey water and greyer sandbars. The tide goes out of it like a plug has been pulled.")],
    ways: [{ to: "wa_tokeland_marina", there: "out along the shore to the marina at Tokeland", back: "back along the shore to Highway 105", kind: "overland", hours: 1 }],
  },
  {
    id: "fork_goodman_creek", road: ["wa_rialto_beach", "wa_ruby_beach"], lat: 47.825, lon: -124.512, name: "Goodman Creek", sign: "the Bogachiel, through the forest",
    desc: "A creek the colour of tea comes out of the rainforest and loses itself in the beach. Ropes hang down the headland where the shore can't be walked. An elk trail goes up the creek into trees so big that the light under them is green.",
    environment: { terrain: "coast", biome: "temperate_forest", treeCover: 0.7, waterCover: 0.2, buildingDensity: 0 }, finds: SHORE, kind: "shore", tags: ["wild", "water", "forest"],
    scenery: [sc("the creek", ["creek", "goodman creek", "water", "tea"], "Stained by cedar, cold, and clean enough once it's boiled.", { waterSource: { quality: "raw" } }),
      sc("the ropes", ["ropes", "rope", "headland"], "Old hauling line, knotted every foot. Rangers put them here, and hikers have kept them up.")],
    ways: [{ to: "wa_bogachiel_park", there: "inland up the elk trail to the Bogachiel River", back: "down the elk trail to the beach at Goodman Creek", kind: "trail", hours: 4 }],
  },
  {
    id: "fork_deception_creek", road: ["wa_snoqualmie_pass", "wa_stevens_pass"], lat: 47.585, lon: -121.14, name: "Deception Creek Trail", sign: "Deception Falls and Highway 2",
    desc: "The Pacific Crest Trail crosses a wooded saddle deep in the Alpine Lakes. A second path drops away north under hemlocks, following a creek you can hear and not see. Snow lies in the shade here into July.",
    environment: peaks, finds: MOUNTAIN, kind: "trail", tags: ["wild", "forest"],
    scenery: [sc("the saddle", ["saddle", "hemlocks", "trees", "snow"], "Flat enough for one tent, and somebody has cut a log bench to go with it."),
      sc("the second path", ["path", "creek", "second path"], "Steep, rooty and overgrown, with a blaze on every tenth tree.")],
    ways: [{ to: "wa_deception_falls", there: "north down Deception Creek to the falls on Highway 2", back: "south up Deception Creek to the Pacific Crest Trail", kind: "trail", hours: 5 }],
  },
  // ---- Vancouver Island ----
  {
    id: "fork_mckenzie", road: ["bc_inner_harbour", "bc_swartz_bay"], lat: 48.472, lon: -123.4, name: "McKenzie Avenue Crossing", sign: "Goldstream, over the Malahat road",
    desc: "The highway up the peninsula crosses the one that goes round the top of Victoria and out over the Malahat. Between them is a park of Garry oaks on bare rock, with the towers of the city behind it.",
    environment: { ...TOWN_ENV, terrain: "hills" }, finds: TOWN,
    scenery: [sc("the Garry oaks", ["oaks", "oak", "park", "trees"], "Low, crooked, and older than the city. In spring the ground under them goes blue with camas."),
      sc("the crossing", ["crossing", "highway", "highways", "overpass", "towers"], "Four ramps and one direction that matters. Somebody has painted MALAHAT on the retaining wall, with an arrow.")],
    ways: [{ to: "bc_goldstream", there: "west by the Trans-Canada to Goldstream", back: "east by the Trans-Canada to the edge of Victoria", hours: 3 }],
  },
  // ---- The plateau, the Blue Mountains and the Wallowas (src/world/outward/blues.ts, east.ts) ----
  {
    id: "fork_deschutes_mouth", road: ["long_road_west", "or_the_dalles"], lat: 45.632, lon: -120.905, name: "Deschutes Mouth", sign: "Miller Island, by boat",
    desc: "I-84 crosses the mouth of the Deschutes where it pours green into the Columbia. Below the bridge is the old state park, a grassy flat with a boat ramp, and out in the big river the long dry back of Miller Island.",
    environment: { ...dry, waterCover: 0.3 }, finds: SHORE, kind: "shore",
    scenery: [sc("the boat ramp", ["boat ramp", "ramp", "park", "flat"], "A concrete ramp into the river, and a couple of skiffs pulled up on the grass for anyone who'll bring them back."),
      sc("Miller Island", ["miller island", "island"], "A long brown island of basalt and sage, empty from end to end.")],
    ways: [{ to: "or_miller_island", there: "out by skiff from the ramp to Miller Island", back: "back by skiff to the Deschutes ramp", kind: "boat", hours: 0.5 }],
  },
  {
    id: "fork_saddle_mountain", road: ["or_elsie", "or_seaside"], lat: 45.928, lon: -123.716, name: "Saddle Mountain Road", sign: "Saddle Mountain",
    desc: "A narrow paved road turns off the Sunset Highway and winds north into the timber toward the trailhead for Saddle Mountain. Its double summit shows bare above the trees when the cloud lifts.",
    environment: hills, finds: WILD, tags: ["wild", "road", "forest"],
    scenery: [sc("the side road", ["side road", "road", "sign"], "A brown sign, peppered with shot: SADDLE MOUNTAIN STATE NATURAL AREA 7."),
      sc("the summit", ["summit", "mountain", "saddle mountain"], "Two bare humps of rock above the forest, often in cloud.")],
    ways: [{ to: "or_saddle_mountain", there: "north up the side road and the trail to Saddle Mountain", back: "down the trail and the side road to the highway", kind: "trail", hours: 3 }],
  },
  {
    id: "fork_weston", road: ["or_athena", "or_tollgate"], lat: 45.8135, lon: -118.4237, name: "Weston", sign: "Milton-Freewater",
    desc: "A little brick town at the foot of the Blue Mountains where Route 204 starts its climb to Tollgate. The old potato shed is a market on Saturdays. The highway north runs through the orchards to Milton-Freewater.",
    environment: { ...TOWN_ENV, terrain: "hills" }, finds: FARM,
    scenery: [sc("the potato shed", ["potato shed", "shed", "market"], "A long wooden shed with its big doors open and trestles set out inside."),
      sc("the brick blocks", ["brick", "blocks", "main street"], "A short street of red brick fronts from the 1880s, one of them a tavern still.")],
    ways: [{ to: "or_milton_freewater", there: "north through the orchards to Milton-Freewater", back: "south through the orchards to Weston", hours: 3.5 }],
  },
  {
    id: "fork_zumwalt", road: ["or_enterprise", "or_joseph_canyon"], lat: 45.55, lon: -117.25, name: "Zumwalt Road", sign: "Buckhorn and the canyon rim",
    desc: "A gravel road leaves the Rattlesnake grade and heads north-east across the Zumwalt Prairie, the biggest bunchgrass grassland left in the country, rolling and treeless to the edge of Hells Canyon. Hawks hang over it all day.",
    environment: dry, finds: { easy: ["wild_greens", "feather"], medium: ["medicinal_herbs", "hide"], hard: ["hide"] }, tags: ["wild", "road"],
    scenery: [sc("the prairie", ["prairie", "bunchgrass", "grassland", "zumwalt"], "Grass to the horizon, silver when the wind moves it, with a few old homestead barns in the folds."),
      sc("the gravel road", ["gravel road", "road", "sign"], "A washboard gravel road and a sign: BUCKHORN 40. NO SERVICES.")],
    ways: [{ to: "or_buckhorn", there: "north-east across the Zumwalt Prairie to the rim at Buckhorn", back: "south-west across the Zumwalt Prairie to the Rattlesnake grade", kind: "trail", hours: 9 }],
  },
];

export const FORK_PLACES: PlaceSeed[] = FORKS.map((f) => ({ id: f.id, name: f.name, kind: f.kind ?? "street" }));

const hoursOn = (h: number) => `${h < 1 ? "under an hour" : h === 1 ? "an hour" : `${Math.round(h)} hours`}`;

/** Put every fork on its road. Returns the ones that wouldn't fit, and why. */
export function joinForks(get: (id: string) => AreaDef | undefined, set: (a: AreaDef) => void, forks: Fork[] = FORKS): string[] {
  const failed: string[] = [];
  const roads = new Map<string, Fork[]>();
  for (const f of forks) { const key = [...f.road].sort().join("|"); roads.set(key, [...(roads.get(key) ?? []), f]); }
  for (const list of roads.values()) {
    const [from, to] = list[0]!.road, a = get(from), b = get(to);
    const out = a?.exits.find((x) => x.to === to), back = b?.exits.find((x) => x.to === from);
    const why = !a?.coords || !b?.coords ? "no such places" : !out?.overland || !back?.overland ? "no long road there" : out.forks ? "already forked"
      : [out, back].some((x) => x.kind === "boat" || x.hidden || x.tide || x.water || x.requires || x.fare || x.guarded || x.opensWhen || x.needsPeople) ? "not an open road by land"
        : out.dir === back.dir ? "both ends set off the same way" : undefined;
    if (why) { failed.push(...list.map((f) => `${f.id}: ${why}`)); continue; }
    const along = (c: Coordinates) => { const p = distanceM(a!.coords!, c), q = distanceM(c, b!.coords!); return p / (p + q); };
    const stops = list.map((f) => ({ f, at: along({ lat: f.lat, lon: f.lon }) })).sort((p, q) => p.at - q.at);
    /** The road as it runs from one point of it to its end, with the forks still ahead. */
    const stretch = (x: Exit, start: number, forward: boolean): Exit => {
      const left = 1 - start, ahead = stops.map((s) => ({ s, at: forward ? s.at : 1 - s.at })).filter((s) => s.at > start + 1e-9).sort((p, q) => p.at - q.at);
      const { forks: _, fork: __, ...road } = forkExit(x, { to: x.to, at: left, name: "", sign: "" });
      return { ...road, desc: x.desc, overland: start ? road.overland : x.overland,
        ...(ahead.length ? { forks: ahead.map(({ s, at }) => ({ to: s.f.id, at: (at - start) / left, name: s.f.name, sign: s.f.sign })) } : {}) };
    };
    for (const { f, at } of stops) {
      const near = (f.near ? get(f.near) : undefined) ?? (at < 0.5 ? a! : b!), on = stretch(out!, at, true), home = stretch(back!, 1 - at, false);
      const end = (id: string) => get(id)?.name.replace(/^The /, "the ") ?? id;
      set({
        id: f.id, name: f.name, desc: f.desc, outdoor: true, region: near.region, zone: near.zone, coords: { lat: f.lat, lon: f.lon }, source: "hand:forks", place: f.id,
        tags: f.tags ?? ["wild", "road"], environment: f.environment, finds: f.finds ?? WILD, exits: [home, on],
        scenery: [...f.scenery, sc("the signpost", ["signpost", "sign", "post", "finger post"], "A finger post, repainted by hand since.", {
          read: [`${end(from)}, ${hoursOn(home.overland!.hours)}`, `${end(to)}, ${hoursOn(on.overland!.hours)}`, ...f.ways.map((w) => `${end(w.to)}${w.hours ? `, ${hoursOn(w.hours)}` : ""}`)].join(". ") + ".",
        })],
      });
      for (const { to: turn, ...w } of f.ways) if (!joinWay(get, set, { a: f.id, b: turn, ...w })) failed.push(`${f.id} -> ${turn}`);
    }
    // Read again: a turning may have led back to one of the ends.
    for (const [id, x, forward] of [[from, out!, true], [to, back!, false]] as const) {
      const room = get(id)!;
      set({ ...room, exits: room.exits.map((o) => (o.dir === x.dir ? stretch(x, 0, forward) : o)) });
    }
  }
  return failed;
}
