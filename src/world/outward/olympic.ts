// The Olympic Peninsula and Grays Harbor: across the Hood Canal bridge from Kitsap to Port
// Townsend and Sequim, Port Angeles and Hurricane Ridge, Lake Crescent and Sol Duc, Forks and the
// rainforest, the wild beaches, Lake Quinault, Aberdeen, Ocean Shores, Westport and Willapa Bay,
// joined back to Olympia, Long Beach and the Columbia. A great loop round the mountains.

import type { Template } from "../../engine/content";
import type { CharacterDef } from "../../engine/dialog";
import type { QuestDef } from "../../engine/quests";
import type { AreaDef, Zone } from "../../engine/types";
import type { PlaceSeed } from "../atlas";
import type { NorthWay } from "../north/ways";
import { person } from "../portland/characters";
import { FOREST_ENV, GARAGE, MOUNTAIN, OPEN_ENV, SHORE, TOWN, TOWN_ENV, WILD, body, boat, door, indoor, lines, road, roomsFor, sc, stats, trail, w, water } from "./kit";

const room = roomsFor("olympic", "hand:olympic");
const N = "wa_olympic_north", W = "wa_olympic_west", G = "wa_grays_harbor";
const BEACH = { easy: ["firewood", "feather"], medium: ["razor_clams", "sea_salt"], hard: ["fishing_line"] };
const SHORE_ENV = { buildingDensity: 0.01, treeCover: 0.2 };

export const OLYMPIC_ZONES: Zone[] = [
  { id: N, name: "Port Angeles and the Strait", hub: "wa_port_angeles", region: "pacific_northwest", coords: { lat: 48.118, lon: -123.43 },
    desc: "The north shore of the Olympic Peninsula along the Strait of Juan de Fuca: Victorian Port Townsend, the lavender fields of Sequim in the mountains' rain shadow, Port Angeles and its ferry to Victoria, and the Olympics rising straight up behind.",
    environment: { terrain: "hills", biome: "temperate_forest", treeCover: 0.55, buildingDensity: 0.06, waterCover: 0.35, elevationM: 40 } },
  { id: W, name: "The rainforest and the wild coast", hub: "wa_forks", region: "pacific_northwest", coords: { lat: 47.95, lon: -124.385 },
    desc: "The wettest country in the lower forty-eight: rainforests of moss-hung maple and spruce in the river valleys, logging towns, and a coast of sea stacks and driftwood with no road along most of it.",
    environment: { terrain: "hills", biome: "temperate_forest", treeCover: 0.85, buildingDensity: 0.01, waterCover: 0.25, elevationM: 60 } },
  { id: G, name: "Grays Harbor and Willapa Bay", hub: "wa_aberdeen", region: "pacific_northwest", coords: { lat: 46.975, lon: -123.815 },
    desc: "Mill towns at the mouth of the Chehalis, a harbour of log rafts and fishing boats, long beaches running north and south, and the oyster flats of Willapa Bay, the quietest corner of the coast.",
    environment: { terrain: "plains", biome: "temperate_forest", treeCover: 0.5, buildingDensity: 0.06, waterCover: 0.4, elevationM: 10 } },
];

export const OLYMPIC_AREAS: AreaDef[] = [
  // ---- North ----
  room(N, 47.86, -122.627, {
    id: "wa_hood_canal_bridge", name: "The Hood Canal floating bridge", outdoor: true,
    desc: "The road moves. For a mile and a half it floats on concrete pontoons across the salt water of Hood Canal, riding up and down with the swell, with the Olympics white across the water. A section has broken loose and been lashed back with chains. People cross it fast.",
    scenery: [sc("the pontoons", ["pontoons", "deck", "chains"], "Great concrete boxes floating end to end, chained where one broke away."), sc("the Olympics", ["olympics", "mountains", "peaks"], "A wall of snowy peaks over the water to the west.")],
    environment: SHORE_ENV, finds: { easy: ["scrap"], medium: ["rope"], hard: ["wire"] },
  }),
  room(N, 48.1171, -122.7604, {
    id: "wa_port_townsend", name: "Port Townsend", outdoor: true,
    desc: "Port Townsend was built to be a great city and stopped at a handsome one: a brick downtown on the waterfront at the mouth of Puget Sound, and painted mansions on the bluff above. Wooden boats have always been built here, and they're the only boats being built now. The town runs on sail.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "wa_boatwright", max: 1, respawnMinutes: 30 }],
    scenery: [sc("the boatyard", ["boatyard", "wooden boats", "shed"], "Wooden hulls in every stage, planking, caulking and paint, the smell of tar and cedar."), sc("the mansions", ["mansions", "bluff", "houses"], "Turreted Victorian houses on the bluff, painted every colour.")],
    environment: TOWN_ENV, finds: { easy: ["rope", "scrap"], medium: ["fish", "fishing_line"], hard: ["duct_tape"] },
  }),
  room(N, 48.1355, -122.7655, {
    id: "wa_fort_worden", name: "Fort Worden", outdoor: true,
    desc: "The gun batteries at Fort Worden are hidden in the hill, all tunnels and dark rooms. Above them are the white officers' houses, round a parade ground on the point north of town. A lighthouse stands on the beach below, looking out across the strait to Canada.",
    spawns: [{ template: "deer", max: 1, respawnMinutes: 120, wildlife: { capacity: 3 } }],
    scenery: [sc("the batteries", ["batteries", "bunkers", "tunnels"], "Concrete gun emplacements in the hillside, black doorways into echoing rooms."), sc("the lighthouse", ["lighthouse", "light", "point"], "A small white lighthouse on the beach at Point Wilson, Victoria faint across the water.")],
    environment: OPEN_ENV, finds: SHORE,
  }),
  room(N, 48.0794, -123.1018, {
    id: "wa_sequim", name: "Sequim", outdoor: true,
    desc: "The rain misses Sequim. The Olympics keep it off, and the fields are purple with lavender in summer. It grows more food than anywhere on the peninsula and sends it east and west by cart.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the lavender fields", ["lavender", "fields", "rows"], "Rows of lavender, humming with bees, the smell carrying for miles."), sc("the farm stalls", ["stalls", "farm stands", "produce"], "Farm stands along the road heaped with vegetables.")],
    environment: OPEN_ENV, finds: { easy: ["wild_greens", "potato"], medium: ["grain", "medicinal_herbs"], hard: ["pdx_seed_packet"] },
  }),
  room(N, 48.1817, -123.1102, {
    id: "wa_dungeness_spit", name: "The Dungeness Spit", outdoor: true,
    desc: "A thin curve of sand goes out into the strait for five miles, with driftwood piled along its spine. Whoever walks to the lighthouse at the far end keeps it lit. Seals haul out on the inside shore. It takes all morning to walk out and all afternoon back.",
    spawns: [{ template: "or_sea_lion", max: 1, respawnMinutes: 120, wildlife: { capacity: 3 } }],
    scenery: [sc("the driftwood", ["driftwood", "logs", "spine"], "Bleached logs piled the whole length of the spit."), sc("the lighthouse", ["lighthouse", "light", "far end"], "A white tower with a red roof at the very end of the spit, a long walk away.")],
    environment: SHORE_ENV, finds: BEACH,
  }),
  room(N, 48.118, -123.43, {
    id: "wa_port_angeles", name: "Port Angeles", outdoor: true, safe: true,
    desc: "A long hook of sand shelters the harbour at Port Angeles, and the mountains stand straight up behind the town. Nowhere on the peninsula is bigger. The old Coho ferry to Victoria still makes the crossing when the Canadians allow it, and the town trades timber and fish across the strait.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "can_sailor", max: 1, respawnMinutes: 60 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [sc("the Coho ferry", ["coho", "ferry", "terminal"], "A blue-and-white ferry at its dock, the crossing to Victoria chalked up as maybe."), sc("Ediz Hook", ["ediz hook", "hook", "harbour"], "A long hooked sand spit sheltering the harbour, an old Coast Guard station at its tip.")],
    environment: TOWN_ENV, finds: GARAGE,
  }),
  room(N, 47.9693, -123.4983, {
    id: "wa_hurricane_ridge", name: "Hurricane Ridge", outdoor: true, height: 30,
    desc: "A high meadow a mile above the sea, reached by a winding road from Port Angeles, with the whole of the Olympics laid out in front of you: Mount Olympus and its glaciers, valley after valley of untouched forest. Marmots whistle. Deer graze by the old visitor lodge.",
    spawns: [{ template: "deer", max: 2, respawnMinutes: 120, wildlife: { capacity: 4 } }],
    scenery: [sc("the meadows", ["meadows", "flowers", "marmots"], "Subalpine meadows of lupine and paintbrush, marmots whistling from the rocks."), sc("Mount Olympus", ["olympus", "mountains", "glaciers"], "Mount Olympus white with glaciers, the heart of the range, nobody there.")],
    environment: { buildingDensity: 0.01, treeCover: 0.3 }, finds: MOUNTAIN,
  }),
  room(N, 48.06, -123.59, {
    id: "wa_elwha", name: "The Elwha valley", outdoor: true,
    desc: "A river valley west of Port Angeles where two dams were torn out years ago and the river runs free again, salmon spawning where nobody living had seen them. The old lake beds are young forest. A trail climbs south over the high country.",
    spawns: [{ template: "elk", max: 2, respawnMinutes: 120, wildlife: { capacity: 4 } }, { template: "black_bear", max: 1, respawnMinutes: 240, wildlife: { capacity: 1 } }],
    scenery: [sc("the river", ["river", "elwha", "salmon"], "A wide braided river of grey-green glacier water, salmon holding in the pools."), sc("the old lake bed", ["lake bed", "young forest", "stumps"], "Young alders and willows where a reservoir used to be, old stumps still showing.")],
    environment: FOREST_ENV, finds: WILD,
  }),
  room(N, 48.059, -123.795, {
    id: "wa_lake_crescent", name: "Lake Crescent", outdoor: true,
    desc: "A long glacier-cut lake, impossibly clear and deep blue, held between steep forested mountains. An old lodge of 1915 sits on the south shore, and the highway winds along the water for miles. They say the lake is so cold it never gives back its drowned.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 90 }],
    scenery: [sc("the lodge", ["lodge", "porch", "cabins"], "A shingled lodge with a long porch on the water, cabins in the trees."), water("the lake", ["lake", "water", "shore"], "Water so clear you can see fifty feet down.", "Cold and perfectly clean.")],
    environment: FOREST_ENV, finds: SHORE,
  }),
  room(N, 47.969, -123.863, {
    id: "wa_sol_duc", name: "Sol Duc hot springs", outdoor: true,
    desc: "A valley of old-growth forest with hot mineral springs at the bottom, the old resort pools still full of steaming water, and up the trail a waterfall splitting into three over a mossy gorge. People soak here for days to get the cold out of their bones.",
    scenery: [sc("the pools", ["pools", "hot springs", "springs"], "Concrete pools of hot mineral water steaming in the cold air."), sc("the falls", ["falls", "waterfall", "gorge"], "A waterfall splitting into channels over a moss-green slot.")],
    environment: FOREST_ENV, finds: WILD,
  }),

  // ---- West ----
  room(W, 47.95, -124.385, {
    id: "wa_forks", name: "Forks", outdoor: true, safe: true,
    desc: "Log trucks rust in every yard in Forks, along a single street of shops and taverns on Highway 101. It got famous once for a vampire novel and has never quite recovered. Now it's the only town for fifty miles, and everyone comes through.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "wa_logger_boss", max: 1, respawnMinutes: 30 }],
    scenery: [sc("the log trucks", ["log trucks", "trucks", "yards"], "Log trucks on blocks in yards, their bunks empty, moss on the cabs."), sc("the vampire shops", ["shops", "souvenirs", "vampire"], "Faded souvenir shops for a vampire story, their posters curling, used as storerooms.")],
    environment: TOWN_ENV, finds: GARAGE,
  }),
  room(W, 47.919, -124.638, {
    id: "wa_rialto_beach", name: "Rialto Beach", outdoor: true,
    desc: "Driftwood logs as thick as you are tall lie heaped along the top of this wild beach, thrown there by the sea. Below them are grey cobbles, sea stacks crowned with trees, and a hole in the rock up the beach you can walk through at low tide. Fog most mornings. No road goes on from here; only the shore does.",
    scenery: [sc("the sea stacks", ["sea stacks", "stacks", "islands"], "Steep rock islands topped with wind-bent spruce, surf around their feet."), sc("Hole-in-the-Wall", ["hole in the wall", "arch", "rock"], "A natural arch in a headland, passable at low tide.")],
    environment: SHORE_ENV, finds: BEACH,
  }),
  room(W, 47.8606, -123.9348, {
    id: "wa_hoh", name: "The Hoh Rainforest", outdoor: true,
    desc: "The light comes through green. Moss hangs off every branch of the giant spruce and bigleaf maples, ferns cover the ground, and fallen logs grow rows of new trees. It rains twelve feet a year. The silence is total. Elk wander through like they own it, and they do.",
    spawns: [{ template: "elk", max: 3, respawnMinutes: 120, wildlife: { capacity: 6 } }],
    scenery: [sc("the Hall of Mosses", ["hall of mosses", "moss", "maples"], "Maples draped in hanging moss like curtains, everything green."), sc("the nurse logs", ["nurse logs", "logs", "colonnades"], "Fallen giants with rows of young trees growing straight out of them.")],
    environment: FOREST_ENV, finds: WILD,
  }),
  room(W, 47.7104, -124.4155, {
    id: "wa_ruby_beach", name: "Ruby Beach", outdoor: true,
    desc: "A beach of red-tinged sand and dark stones below a bluff of spruce, a sea stack standing just offshore, and driftwood thrown up the beach like matchsticks. The highway touches the sea here for the first time after the rainforest.",
    scenery: [sc("the sea stack", ["sea stack", "abbey island", "rock"], "A tall rock island just offshore, its top furred with trees."), sc("the driftwood", ["driftwood", "logs"], "Whole trees thrown up the beach and piled like a jam.")],
    environment: SHORE_ENV, finds: BEACH,
  }),
  room(W, 47.6, -124.374, {
    id: "wa_kalaloch", name: "Kalaloch", outdoor: true,
    desc: "A lodge and a scatter of cabins on a bluff above a long beach, the only place to stop on this stretch of the coast. A spruce grows suspended over a gap where the bank has washed out from under it, the Tree of Life, holding on by its roots.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 90 }],
    scenery: [sc("the Tree of Life", ["tree of life", "spruce", "roots"], "A Sitka spruce hanging across a hollow in the bluff, its roots gripping both sides."), sc("the lodge", ["lodge", "cabins", "bluff"], "A plain old lodge and a row of cabins looking out to sea.")],
    environment: SHORE_ENV, finds: BEACH,
  }),
  room(W, 47.4667, -123.85, {
    id: "wa_lake_quinault", name: "Lake Quinault", outdoor: true,
    desc: "A lake in a rainforest valley with a grand old lodge on its south shore, cedar-shingled with a big lawn to the water, and in the woods nearby the world's largest Sitka spruce. The lodge keeps a fire going and takes in anyone soaked through.",
    spawns: [{ template: "elk", max: 1, respawnMinutes: 150, wildlife: { capacity: 3 } }],
    scenery: [{ ...sc("the lodge", ["lodge", "lawn", "fire", "fireplace", "hearth"], "A cedar lodge with a lawn running down to the lake. Its keepers tend the great fireplace, leaving a cooking grate over the coals for soaked travellers."), cooking: true }, sc("the giant spruce", ["spruce", "giant", "tree"], "A spruce nearly sixty feet round, a thousand years old.")],
    environment: FOREST_ENV, finds: SHORE,
  }),

  // ---- Grays Harbor and Willapa ----
  room(G, 46.975, -123.815, {
    id: "wa_aberdeen", name: "Aberdeen", outdoor: true, safe: true,
    desc: "Logs are stacked along the wharves at Aberdeen and the taverns are full. It's a rough old mill town at the head of Grays Harbor, with bridges over the Wishkah and the Chehalis. A famous rock singer grew up here and hated it. The town hated him back, and then put up a sign.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "raider", max: 1, respawnMinutes: 150 }],
    scenery: [sc("the wharves", ["wharves", "logs", "harbour"], "Log rafts and stacked timber on the wharves, waiting for a ship that comes once a month."), sc("the bridges", ["bridges", "bridge", "wishkah"], "Steel drawbridges over the rivers, raised and lowered by hand."), sc("the welcome sign", ["sign", "welcome sign"], "A sign at the bridge: COME AS YOU ARE, the paint flaking.")],
    environment: TOWN_ENV, finds: GARAGE,
  }),
  room(G, 46.973, -124.164, {
    id: "wa_ocean_shores", name: "Ocean Shores", outdoor: true, surface: "sand",
    desc: "Grass grows on hundreds of building lots at Ocean Shores that never got their houses. There are canals, and motels, and miles of flat beach on the north spit of Grays Harbor. People ride horses on the sand and dig clams on the low tides, and a ferry of sorts crosses the harbour mouth to Westport.",
    scenery: [sc("the beach", ["beach", "sand", "surf"], "Miles of flat hard sand, wide enough to drive on."), sc("the canals", ["canals", "lots", "motels"], "A grid of canals and empty lots, a resort that was never finished.")],
    environment: SHORE_ENV, finds: BEACH,
  }),
  room(G, 46.89, -124.104, {
    id: "wa_westport_harbor", name: "Westport harbour", outdoor: true,
    desc: "Trawlers and charter boats fill the marina at Westport, on the south spit of Grays Harbor. A tall viewing tower stands by the jetty and a lighthouse in the dunes. The fleet goes out over the bar most mornings and comes back with salmon and crab.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the marina", ["marina", "trawlers", "boats"], "Trawlers and charter boats rafted three deep."), sc("the lighthouse", ["lighthouse", "grays harbor light", "dunes"], "A tall white tower in the dunes, the tallest on the coast.")],
    environment: TOWN_ENV, finds: SHORE,
  }),
  room(G, 46.664, -123.8, {
    id: "wa_raymond", name: "Raymond and South Bend", outdoor: true,
    desc: "Rusting metal figures of people stand along the roads into Raymond, and more than one traveller has said good evening to them. Down the Willapa River is South Bend, with its oyster sheds, a courthouse with a stained-glass dome, and the bay full of oyster beds beyond.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the metal sculptures", ["sculptures", "figures", "metal"], "Life-size steel silhouettes of loggers, children and dogs along the roads."), sc("the oyster sheds", ["oyster sheds", "oysters", "shells"], "Sheds on pilings, mountains of oyster shell outside.")],
    environment: TOWN_ENV, finds: SHORE,
  }),
  room(G, 47.2154, -123.1007, {
    id: "wa_shelton", name: "Shelton", outdoor: true,
    desc: "A huge sawmill stands on the water at Shelton, at the head of a long inlet of the Sound, with logs floating in the bay beside it. Highway 101 runs north from here along Hood Canal and east to Olympia, and the logging roads go everywhere else.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the sawmill", ["sawmill", "mill", "logs"], "A huge mill on the water, one saw going again on water power."), sc("the inlet", ["inlet", "bay", "log booms"], "Log booms in the still green water of the inlet.")],
    environment: TOWN_ENV, finds: GARAGE,
  }),
  room(G, 47.4057, -123.1426, {
    id: "wa_hoodsport", name: "Hoodsport and Hood Canal", outdoor: true,
    desc: "The Olympics rise straight up from the water at Hoodsport, and at low tide the beaches in front are all oysters. The water is Hood Canal, which is a fjord. The highway follows the shore for fifty miles north, and a road climbs west into the mountains to Lake Cushman.",
    scenery: [sc("the canal", ["canal", "hood canal", "fjord"], "A long arm of salt water between steep forested shores."), sc("the oyster beds", ["oysters", "beds", "beach"], "Oyster shells crunching underfoot on the beach.")],
    environment: TOWN_ENV, finds: SHORE,
  }),
];

export const OLYMPIC_WAYS: NorthWay[] = [
  road("wa_hood_canal_bridge", "wa_port_townsend", "north to Port Townsend", "south to the Hood Canal bridge"),
  road("wa_port_townsend", "wa_fort_worden", "north out to Fort Worden", "south into town"),
  road("wa_hood_canal_bridge", "wa_sequim", "west on Highway 104 and 101 to Sequim", "east to the Hood Canal bridge"),
  road("wa_port_townsend", "wa_sequim", "west round Discovery Bay to Sequim", "east round Discovery Bay to Port Townsend"),
  boat("wa_fort_worden", "wa_dungeness_spit", "west along the strait by boat to the Dungeness lighthouse", "east along the strait by boat to Fort Worden"),
  boat("wa_dungeness_spit", "wa_port_angeles", "west along the strait by boat to Port Angeles", "east along the strait by boat to the Dungeness lighthouse"),
  trail("wa_sequim", "wa_dungeness_spit", "north out onto the Dungeness Spit", "back to the mainland and Sequim"),
  road("wa_sequim", "wa_port_angeles", "west on Highway 101 to Port Angeles", "east on Highway 101 to Sequim"),
  road("wa_port_angeles", "wa_hurricane_ridge", "up the long winding road to Hurricane Ridge", "down the winding road to Port Angeles"),
  road("wa_port_angeles", "wa_elwha", "west to the Elwha valley", "east to Port Angeles"),
  trail("wa_hurricane_ridge", "wa_elwha", "west along the ridge and down into the Elwha", "up out of the Elwha to the ridge"),
  road("wa_elwha", "wa_lake_crescent", "west on Highway 101 to Lake Crescent", "east to the Elwha"),
  road("wa_lake_crescent", "wa_sol_duc", "south up the valley road to Sol Duc", "north down the valley to Lake Crescent"),
  road("wa_lake_crescent", "wa_forks", "west and south on Highway 101 to Forks", "north on Highway 101 to Lake Crescent"),
  trail("wa_sol_duc", "wa_forks", "west down the Sol Duc river trail to Forks", "east up the Sol Duc trail"),
  road("wa_forks", "wa_rialto_beach", "west to the coast at Rialto Beach", "east to Forks"),
  road("wa_forks", "wa_hoh", "south-east up the Hoh River road into the rainforest", "down the Hoh River road to Forks"),
  trail("wa_rialto_beach", "wa_ruby_beach", "south along the wild coast, round the headlands at low tide, to Ruby Beach", "north along the wild coast to Rialto Beach"),
  road("wa_hoh", "wa_ruby_beach", "west down the Hoh to the coast at Ruby Beach", "up the Hoh into the rainforest"),
  road("wa_ruby_beach", "wa_kalaloch", "south along the coast to Kalaloch", "north along the coast to Ruby Beach"),
  road("wa_kalaloch", "wa_lake_quinault", "south-east on Highway 101 to Lake Quinault", "north-west on Highway 101 to Kalaloch"),
  trail("wa_hoh", "wa_lake_quinault", "south over the passes by the old trails to Lake Quinault", "north over the passes to the Hoh"),
  road("wa_lake_quinault", "wa_aberdeen", "south on Highway 101 to Aberdeen", "north on Highway 101 to Lake Quinault"),
  trail("wa_kalaloch", "wa_ocean_shores", "south along the beaches to Ocean Shores", "north along the beaches to Kalaloch"),
  road("wa_aberdeen", "wa_ocean_shores", "west along the north shore of the harbour to Ocean Shores", "east to Aberdeen"),
  road("wa_aberdeen", "wa_westport_harbor", "south-west along the south shore to Westport", "back along the shore to Aberdeen"),
  boat("wa_ocean_shores", "wa_westport_harbor", "across the harbour mouth by boat to Westport", "across the harbour mouth by boat to Ocean Shores"),
  road("wa_aberdeen", "wa_raymond", "south on Highway 101 to Raymond", "north on Highway 101 to Aberdeen"),
  road("wa_westport_harbor", "wa_raymond", "south-east on Highway 105 round the bay to Raymond", "west on Highway 105 to Westport"),
  road("wa_aberdeen", "wa_shelton", "east on Highway 8 to Shelton", "west to Aberdeen"),
  road("wa_shelton", "wa_hoodsport", "north along Hood Canal to Hoodsport", "south along the canal to Shelton"),
  road("wa_hoodsport", "wa_hood_canal_bridge", "north along the canal on Highway 101 to the bridge", "south along the canal to Hoodsport"),
  trail("wa_hoodsport", "wa_hurricane_ridge", "north-west over the mountains on the old high trails to Hurricane Ridge", "south-east over the mountains to Hood Canal"),
];

export const OLYMPIC_ENTRANCES: NorthWay[] = [
  road("wa_kingston", "wa_hood_canal_bridge", "west to the Hood Canal bridge", "east to Kingston"),
  road("wa_shelton", "wa_olympia_capitol", "east on Highway 101 to Olympia", "north-west on Highway 101 to Shelton"),
  road("wa_aberdeen", "wa_centralia", "east up the Chehalis valley to Centralia", "west down the Chehalis valley to Aberdeen"),
  road("wa_raymond", "wa_long_beach", "south down Highway 101 round Willapa Bay to Long Beach", "north up Highway 101 to Raymond"),
  boat("wa_port_townsend", "wa_coupeville", "across Admiralty Inlet by boat to Whidbey Island", "across the inlet by boat to Port Townsend"),
];

export const OLYMPIC_PLACES: PlaceSeed[] = [
  { id: "wa_port_townsend", name: "Port Townsend", kind: "plaza" },
  { id: "wa_port_angeles", name: "Port Angeles", kind: "dock" },
  { id: "wa_hurricane_ridge", name: "Hurricane Ridge", kind: "landmark" },
  { id: "wa_hoh", name: "The Hoh Rainforest", kind: "trail" },
  { id: "wa_dungeness_spit", name: "The Dungeness Spit", kind: "shore" },
  { id: "wa_forks", name: "Forks", kind: "plaza" },
  { id: "wa_aberdeen", name: "Aberdeen", kind: "plaza" },
];
export const OLYMPIC_PLACE_OF: Record<string, string> = {};

export const OLYMPIC_TEMPLATES: Record<string, Template> = {
  wa_boatwright: body("the boatwright", ["boatwright", "builder", "shipwright"],
    "A wooden-boat builder in a cedar-shaving-covered sweater, a pencil behind one ear and a plane in one hand, who talks about hulls the way other people talk about their children. Try 'talk boatwright'.",
    stats(14, 13, 11, 13, 14), { temper: "defensive", role: "survivor", moralCode: "honorable", roams: false, attack: { damage: "1d6", verb: "swings an adze at", styles: ["slash"] },
      talk: ["\"Sail and oar. No fuel, no parts, no problem.\"", "\"Cedar for planking, oak for the frames. And patience for everything.\""] },
    { attrs: { quests: ["wa_canvas_for_sails"], weight: 78 } }),
  wa_logger_boss: body("the logging boss", ["logging boss", "boss", "logger"],
    "Suspenders, a hard hat with a hundred stickers, caulked boots, and a voice like a chainsaw. They run what's left of the logging crews and keep Forks fed. Try 'talk boss'.",
    stats(17, 15, 11, 15, 11), { temper: "defensive", role: "survivor", moralCode: "honorable", roams: false, attack: { damage: "1d8", verb: "swings an axe at", styles: ["slash"] },
      talk: ["\"We cut what we need and plant twice what we cut. Learned that the hard way.\"", "\"The rain? You stop noticing. Then it's all you notice.\""] },
    { attrs: { quests: ["wa_saw_chain"], weight: 95 } }),
};

export const OLYMPIC_QUESTS: Record<string, QuestDef> = {
  wa_canvas_for_sails: { id: "wa_canvas_for_sails", title: "Rope for the Rigging", giver: "wa_boatwright",
    returnTo: "Talk to the boatwright in Port Townsend ('talk boatwright').",
    offer: "The boatwright shows you a half-rigged hull. \"She's ready for her rigging and I'm out of line. Four lengths of rope and she sails to Victoria next week.\"",
    reminder: "\"Four lengths of rope.\"", complete: "The boatwright is up the mast before you've put it down. \"She'll sail Thursday. You're on board, if you want.\"",
    objectives: [{ type: "collect", template: "rope", count: 4, label: "Bring the boatwright four lengths of rope" }],
    rewards: { xp: 80, usd: 85, scrap: 15, items: ["fishing_line"] } },
  wa_saw_chain: { id: "wa_saw_chain", title: "The Rainforest Survey", giver: "wa_logger_boss",
    returnTo: "Talk to the logging boss in Forks ('talk boss').",
    offer: "The boss spreads a soggy chart. \"Before we cut anything new, I want to know what's standing. Go and look at the Hoh and Lake Quinault, and come back and tell me what's down and what's still up.\"",
    reminder: "\"The Hoh, and Lake Quinault.\"", complete: "The boss marks the chart with a thick pencil. \"Good. We leave those be. Here's for your boots.\"",
    objectives: [{ type: "visit", area: "wa_hoh", label: "Walk the Hoh Rainforest" }, { type: "visit", area: "wa_lake_quinault", label: "Go on to Lake Quinault" }],
    rewards: { xp: 130, scrap: 20, items: ["wool_sweater"] } },
};

export const OLYMPIC_CHARACTERS: Record<string, CharacterDef> = Object.fromEntries([
  person({ id: "wa_boatwright", name: "the boatwright", templates: ["wa_boatwright"], voice: "Enthusiastic, technical, a little dreamy.",
    backstory: { summary: "Builds wooden sailing boats in Port Townsend.", past: ["Taught at the wooden boat school for twenty years.", "Built the first sailing ferry across to Whidbey.", "Has launched eleven boats in four years."], wants: ["rope", "cedar", "a boat to Victoria every week"], fears: ["fire in the shop", "a bad launch"],
      secrets: [{ text: "\"The Canadians pay me in diesel I never use. I've got a tank of it buried under the shop. For emergencies. I don't know what kind.\"", trust: 4 }], ties: [{ who: "the shipwright in Bremerton", how: "trade wood for steel" }] },
    hello: ["\"Hello! Mind the shavings.\"", "The boatwright looks up from a plank. \"Morning.\""], warm: "\"My favourite deckhand!\"", cold: "\"Shop's busy.\"",
    pastAsk: "How did you learn to build boats?", past: "\"From an old man who learned from an older man. That's the only way it's ever been learned.\"", secretAsk: "What do the Canadians pay you?", secretTrust: 4,
    chat: [["Can I get to Victoria from here?", "\"On one of mine, when the weather's right. Or the Coho from Port Angeles, when the Canadians feel like it.\""]],
    quests: [["wa_canvas_for_sails", lines("Need a hand?", "\"I need rope.\"", "\"Four lengths of rope.\"", "The boatwright wipes their hands.", "Rope for the rigging.")]],
    topics: [{ keywords: ["boats", "sail", "wooden boats"], says: ["\"Wood floats, wind's free. That's the whole economy of the future.\""] }] }),
  person({ id: "wa_logger_boss", name: "the logging boss", templates: ["wa_logger_boss"], voice: "Loud, blunt, surprisingly thoughtful.",
    backstory: { summary: "Runs the logging crews out of Forks.", past: ["Fourth generation logger.", "Lost two crew to a falling snag the first winter.", "Started replanting after that."], wants: ["the town fed", "the forest standing for their grandkids", "a working saw"], fears: ["fire", "the Continuity wanting timber"],
      secrets: [{ text: "\"I used to cut old growth. Before. Big ones, the last ones. I think about them every time I see a stump. That's why we survey now.\"", trust: 4 }], ties: [{ who: "Aberdeen's mill", how: "sends logs down the coast" }] },
    hello: ["\"What do you want?\"", "The boss squints at you. \"Yeah?\""], warm: "\"Hey! Get in out of the rain.\"", cold: "\"We're working.\"",
    pastAsk: "How long have you logged?", past: "\"Since I could hold a saw. My dad, his dad, his dad. Now me, and I'm the last one who'll do it the old way.\"", secretAsk: "Do you regret anything?", secretTrust: 4,
    chat: [["What's Forks like?", "\"Wet. Small. Proud. Everyone knows everyone and everyone's related.\""]],
    quests: [["wa_saw_chain", lines("Any work going?", "\"Survey work.\"", "\"The Hoh and Quinault.\"", "The boss unrolls the chart.", "I've seen what's standing.")]],
    topics: [{ keywords: ["logging", "trees", "forest"], says: ["\"We cut one, we plant two. That's the deal now.\""] }] }),
].map((c) => [c.id, c]));
