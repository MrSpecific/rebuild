// North-east: across Lake Washington to Bellevue and up I-90 over Snoqualmie Pass to Roslyn and
// Ellensburg, round by Wenatchee and Leavenworth, back over Stevens Pass to Monroe and Everett; and
// south from Ellensburg down US 97 to Goldendale. Then over the Canadian line: White Rock, the
// Canadians' intake camp at Surrey, Abbotsford, Fort Langley, New Westminster and Vancouver itself,
// with ferries across to Victoria and over the strait to Port Angeles.

import type { Template } from "../../engine/content";
import type { CharacterDef } from "../../engine/dialog";
import type { QuestDef } from "../../engine/quests";
import type { AreaDef, Zone } from "../../engine/types";
import type { PlaceSeed } from "../atlas";
import type { NorthWay } from "../north/ways";
import { person } from "../portland/characters";
import { CITY_ENV, FARM, FOREST_ENV, GARAGE, MOUNTAIN, OPEN_ENV, SHORE, TOWN, TOWN_ENV, WILD, body, boat, lines, road, roomsFor, sc, stats, trail, water } from "./kit";

const room = roomsFor("puget", "hand:cascades");
const bc = roomsFor("puget", "hand:bc");
const E = "wa_eastside", C = "wa_cascades", D = "wa_kittitas", F = "bc_fraser", V = "bc_vancouver", I = "bc_victoria";
const DRY_ENV = { buildingDensity: 0.03, treeCover: 0.1 };

export const CASCADES_ZONES: Zone[] = [
  { id: E, name: "The Eastside", hub: "wa_bellevue", region: "pacific_northwest", coords: { lat: 47.61, lon: -122.2 },
    desc: "Across Lake Washington from Seattle: the glass towers of Bellevue, the old mill towns up the Snoqualmie valley, and the falls that lit Seattle's first electric lights.",
    environment: { terrain: "hills", biome: "temperate_forest", treeCover: 0.55, buildingDensity: 0.2, waterCover: 0.1, elevationM: 100 } },
  { id: C, name: "The Cascade passes", hub: "wa_snoqualmie_pass", region: "pacific_northwest", coords: { lat: 47.42, lon: -121.41 },
    desc: "The two passes over the Cascades, Snoqualmie on I-90 and Stevens on US 2, with the Pacific Crest Trail running between them along the top of the range. Snow eight months of the year.",
    environment: { terrain: "mountains", biome: "temperate_forest", treeCover: 0.75, buildingDensity: 0.01, waterCover: 0.05, elevationM: 900 } },
  { id: D, name: "The dry side", hub: "wa_ellensburg", region: "pacific_northwest", coords: { lat: 47.0, lon: -120.55 },
    desc: "East of the mountains the rain stops: cattle range and hay fields round Ellensburg, old coal towns in the pines, a Bavarian village in the canyon and the apple orchards of Wenatchee along the Columbia.",
    environment: { terrain: "hills", biome: "grassland", treeCover: 0.2, buildingDensity: 0.04, waterCover: 0.04, elevationM: 480 } },
  { id: F, name: "The Fraser valley", hub: "bc_surrey_camp", region: "pacific_northwest", coords: { lat: 49.1, lon: -122.7 },
    desc: "Over the Canadian line: farms and suburbs along the Fraser River, where the Canadians take in whoever comes north, look them over, feed them and send them on.",
    environment: { terrain: "plains", biome: "temperate_forest", treeCover: 0.35, buildingDensity: 0.2, waterCover: 0.1, elevationM: 30 } },
  { id: V, name: "Vancouver", hub: "bc_gastown", region: "pacific_northwest", coords: { lat: 49.285, lon: -123.11 },
    desc: "A city of glass towers between the mountains and the sea, half-emptied, still lit at night, run carefully by a Canadian government that has never quite admitted how bad things are south of the line.",
    environment: { terrain: "hills", biome: "coastal", treeCover: 0.25, buildingDensity: 0.55, waterCover: 0.3, elevationM: 20 } },
  { id: I, name: "Victoria and the island", hub: "bc_inner_harbour", region: "pacific_northwest", coords: { lat: 48.422, lon: -123.37 },
    desc: "The south tip of Vancouver Island across the strait: the old provincial capital round its harbour, the navy base at Esquimalt, and the ferries in and out.",
    environment: { terrain: "hills", biome: "temperate_forest", treeCover: 0.4, buildingDensity: 0.25, waterCover: 0.35, elevationM: 20 } },
];

export const CASCADES_AREAS: AreaDef[] = [
  // ---- The Eastside
  room(E, 47.6101, -122.2015, {
    id: "wa_bellevue", name: "Bellevue", outdoor: true, safe: true,
    desc: "Bellevue's glass towers were built for software companies, and there's nobody in them now. They stand across the lake from Seattle and reflect each other. People live on the lower floors and farm the plazas. The towers' windows catch the sunset over Seattle every evening and nobody has stopped looking at it.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [sc("the towers", ["towers", "glass towers", "offices"], "Glass towers forty floors high, the lower windows curtained, the upper ones dark."), sc("the plaza gardens", ["gardens", "plaza", "beds"], "Raised beds of kale and beans where the corporate fountains were.")],
    environment: CITY_ENV, finds: TOWN,
  }),
  room(E, 47.5301, -122.0326, {
    id: "wa_issaquah", name: "Issaquah", outdoor: true,
    desc: "Salmon still come up the creek through the middle of Issaquah every autumn, past the old hatchery, as they always did. The town keeps the hatchery running because it always has.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the hatchery", ["hatchery", "creek", "salmon"], "Concrete runs beside the creek, salmon finning in them, a hand-painted sign about not taking any."), sc("the Alps", ["alps", "hills", "forest"], "Forested foothills rising south of town, crossed with trails.")],
    environment: TOWN_ENV, finds: SHORE,
  }),
  room(E, 47.5417, -121.8377, {
    id: "wa_snoqualmie_falls", name: "Snoqualmie Falls", outdoor: true,
    desc: "A river dropping three hundred feet over a cliff into a mist-filled gorge, with an old timber lodge on the rim and a powerhouse built into the rock below that lit Seattle before anywhere else. Somebody has the turbines turning again. Light shows in the lodge windows at night.",
    spawns: [{ template: "wa_falls_keeper", max: 1, respawnMinutes: 30 }],
    scenery: [sc("the falls", ["falls", "waterfall", "mist"], "A white wall of water thundering into the gorge, mist rising in rainbows."), sc("the powerhouse", ["powerhouse", "turbines", "plant"], "An old brick powerhouse at the foot of the falls, humming faintly."), sc("the lodge", ["lodge", "rim", "windows"], "A big timber lodge on the cliff edge, lit at night.")],
    environment: FOREST_ENV, finds: GARAGE,
  }),
  room(E, 47.4957, -121.7868, {
    id: "wa_north_bend", name: "North Bend", outdoor: true,
    desc: "Mount Si's rock face goes straight up behind North Bend and takes most of the sky. A diner on the main street still serves coffee and pie, of a kind, to anyone heading up the pass. The last town before the mountains. People stop here to decide whether to go on.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("Mount Si", ["mount si", "rock face", "mountain"], "A great grey rock face rising four thousand feet straight out of the valley."), sc("the diner", ["diner", "pie", "coffee"], "A diner with a neon sign that doesn't light, a counter, and a pie under a glass dome.")],
    environment: TOWN_ENV, finds: TOWN,
  }),
  room(E, 47.8554, -121.9709, {
    id: "wa_monroe", name: "Monroe", outdoor: true,
    desc: "The old reformatory's brick tower stands over Monroe, where the Skykomish valley opens out into farmland. The prison is a granary now, its cells stacked to the ceiling with grain. US 2 goes east from here up into the mountains.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the reformatory", ["reformatory", "prison", "tower"], "A brick prison with a clock tower, its gates open, its cells full of grain."), sc("the fairgrounds", ["fairgrounds", "barns", "fields"], "Fairground barns and fields, cows grazing the racetrack.")],
    environment: OPEN_ENV, finds: FARM,
  }),

  // ---- The passes
  room(C, 47.4245, -121.4137, {
    id: "wa_snoqualmie_pass", name: "Snoqualmie Pass", outdoor: true, safe: true,
    desc: "The low pass over the Cascades on I-90, ski lifts standing still on the slopes either side, the freeway buried in snow half the year. A camp of travellers and plough crews winters in the old ski lodges, and everyone crossing the mountains stops here.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 45 }, { template: "wa_pass_ranger", max: 1, respawnMinutes: 30 }],
    scenery: [sc("the ski lifts", ["ski lifts", "lifts", "chairs"], "Chairlifts hanging still up the slopes, the chairs swinging in the wind."), sc("the ploughs", ["ploughs", "snow ploughs", "trucks"], "Big yellow ploughs parked in a row, two of them kept running.")],
    environment: { buildingDensity: 0.04, treeCover: 0.6 }, finds: MOUNTAIN,
  }),
  room(C, 47.7448, -121.089, {
    id: "wa_stevens_pass", name: "Stevens Pass", outdoor: true,
    desc: "The higher, wilder pass on US 2, a ski area at the top and the old railway tunnel bored eight miles through the mountain below. The Pacific Crest Trail crosses the highway here, and a cairn marks where it goes on north toward Canada and south toward Snoqualmie.",
    scenery: [sc("the cairn", ["cairn", "trail marker", "crest trail"], "A tall cairn by the highway, a weathered sign: PACIFIC CREST TRAIL, CANADA 185 MI, MEXICO 2465."), sc("the tunnel", ["tunnel", "railway", "cascade tunnel"], "The black mouth of a railway tunnel far below the highway.")],
    environment: FOREST_ENV, finds: MOUNTAIN,
  }),
  room(C, 47.7093, -121.36, {
    id: "wa_skykomish", name: "Skykomish", outdoor: true,
    desc: "There's room in Skykomish for a railway, a river and a few streets of houses, and only just. The hotel and the station face each other in a narrow valley on the way up to Stevens Pass. The trains stopped. The hotel didn't. It takes in travellers for a day's work.",
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 90 }],
    scenery: [sc("the hotel", ["hotel", "porch", "rooms"], "A three-storey wooden hotel by the tracks, lamps in the windows."), sc("the river", ["river", "skykomish", "rapids"], "A clear green river running fast over boulders.")],
    environment: FOREST_ENV, finds: WILD,
  }),

  // ---- The dry side
  room(D, 47.2232, -120.9929, {
    id: "wa_roslyn", name: "Roslyn", outdoor: true,
    desc: "There are cemeteries all over the hillside at Roslyn, one for every country the miners came from. Below them are brick storefronts, tall pines, and a famous painted mural on the cafe wall. The mines are open again, after a fashion, and Roslyn trades coal for everything.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the cafe mural", ["mural", "cafe", "wall"], "A big painted mural on the cafe's side wall, faded but still bright."), sc("the cemeteries", ["cemeteries", "graves", "hillside"], "Two dozen small cemeteries on the hill, Croatian, Italian, Welsh, Slovak, each with its own gate.")],
    environment: TOWN_ENV, finds: { easy: ["scrap", "firewood"], medium: ["rope", "wire"], hard: ["duct_tape"] },
  }),
  room(D, 46.9965, -120.5478, {
    id: "wa_ellensburg", name: "Ellensburg", outdoor: true, safe: true,
    desc: "The rodeo grounds at Ellensburg are still used every Labor Day. The town is brick, with a college, in a wide valley of hay fields. The wind never stops. Cattle drives come through to the railhead, and there's always someone selling a horse.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "wa_rancher", max: 1, respawnMinutes: 30 }],
    scenery: [sc("the rodeo grounds", ["rodeo", "arena", "grandstand"], "A rodeo arena and grandstand on the hill, chutes and pens, a horse being worked."), sc("the hay fields", ["hay", "fields", "bales"], "Flat green hay fields to the mountains, bales stacked like walls.")],
    environment: DRY_ENV, finds: FARM,
  }),
  room(D, 47.4235, -120.3103, {
    id: "wa_wenatchee", name: "Wenatchee", outdoor: true,
    desc: "Orchards climb every terrace above the Columbia at Wenatchee until the brown hills get too steep for them. By its own account it's the apple capital of the world. The warehouses still pack apples into wooden crates and send them down the river and over the mountains. The smell in autumn is the smell of cider.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "wa_orchardist", max: 1, respawnMinutes: 30 }],
    scenery: [sc("the orchards", ["orchards", "apples", "trees"], "Rows of apple trees on terraces above the river, ladders leaning in them."), sc("the packing sheds", ["packing sheds", "warehouses", "crates"], "Long warehouses stacked with wooden apple crates.")],
    environment: DRY_ENV, finds: FARM,
  }),
  room(D, 47.5962, -120.6615, {
    id: "wa_leavenworth", name: "Leavenworth", outdoor: true,
    desc: "Leavenworth turned itself into a Bavarian village sixty years ago to bring in the tourists, and it has never turned back: painted gables, window boxes, a maypole, a bandstand. The tourists stopped. The town kept the costumes, the beer and the dancing, and now it's the most cheerful place in the mountains.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "wa_innkeeper", max: 1, respawnMinutes: 30 }],
    scenery: [sc("the maypole", ["maypole", "bandstand", "square"], "A striped maypole and a bandstand in the square, ribbons faded."), sc("the painted gables", ["gables", "chalets", "window boxes"], "Chalet-style shopfronts painted with flowers, window boxes full of real ones.")],
    environment: TOWN_ENV, finds: { easy: ["wild_greens", "firewood"], medium: ["grain", "rope"], hard: ["bandage"] },
  }),

  // ---- Over the line: the Fraser valley
  bc(F, 49.0166, -122.8, {
    id: "bc_white_rock", name: "White Rock", outdoor: true,
    desc: "The boulder that White Rock is named for sits on the beach, as big as a house, beside a long wooden pier. This is the first town on the Canadian side of the bay. Canadian soldiers in clean uniforms check everyone coming up from the Peace Arch and point them to the camp at Surrey.",
    spawns: [{ template: "wa_can_soldier", max: 2, respawnMinutes: 45 }, { template: "survivor", max: 1, respawnMinutes: 60 }],
    scenery: [sc("the white rock", ["rock", "white rock", "boulder"], "A huge boulder on the beach, painted white."), sc("the pier", ["pier", "promenade", "shallows"], "A long wooden pier out over the tide flats, people fishing off the end.")],
    environment: TOWN_ENV, finds: SHORE,
  }),
  bc(F, 49.105, -122.735, {
    id: "bc_surrey_camp", name: "The Surrey intake camp", outdoor: true, safe: true,
    desc: "The old Cloverdale fairgrounds turned into an intake camp: rows of white tents, a field kitchen, a clinic in the exhibition hall, and a queue of people from the south with everything they own. The Canadians feed everyone, write down their names, and send them on. Most of them cry at the kitchen.",
    spawns: [{ template: "wa_can_soldier", max: 2, respawnMinutes: 45 }, { template: "survivor", max: 3, respawnMinutes: 45 }, { template: "bc_intake_officer", max: 1, respawnMinutes: 30 }],
    scenery: [sc("the tents", ["tents", "rows", "camp"], "Rows of white canvas tents, numbered, laundry between them."), sc("the field kitchen", ["kitchen", "field kitchen", "soup"], "Big steel pots of soup and stacks of bread, a long queue."), sc("the clinic", ["clinic", "exhibition hall", "doctors"], "The exhibition hall full of cots and curtains, nurses moving between them.")],
    environment: OPEN_ENV, finds: TOWN,
  }),
  bc(F, 49.05, -122.33, {
    id: "bc_abbotsford", name: "Abbotsford", outdoor: true,
    desc: "Canadian transport planes stand where the airshow used to be, at Abbotsford's airport. Round it are berry fields, dairy barns and Sikh temples, at the head of the valley. Canadian army trucks run from here to the crossing at Sumas and back all day.",
    spawns: [{ template: "wa_can_soldier", max: 1, respawnMinutes: 60 }, { template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the berry fields", ["berry fields", "raspberries", "blueberries"], "Fields of raspberry canes and blueberry bushes to the hills."), sc("the transport planes", ["planes", "transports", "airport"], "Grey military transports on the apron, a cargo door open.")],
    environment: OPEN_ENV, finds: FARM,
  }),
  bc(F, 49.168, -122.578, {
    id: "bc_fort_langley", name: "Fort Langley", outdoor: true,
    desc: "A palisade and bastion stand over the Fraser at Fort Langley, rebuilt from the fur-trading fort of 1827. The cafes and antique shops keep to one main street outside the wall. The fort has been rebuilt again, for real this time, as a storehouse.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the palisade", ["palisade", "fort", "bastion"], "A tall log palisade with a corner bastion, flag flying."), sc("the river", ["river", "fraser", "boats"], "The wide brown Fraser sliding past, a few boats on it.")],
    environment: TOWN_ENV, finds: SHORE,
  }),
  bc(F, 49.207, -122.91, {
    id: "bc_new_westminster", name: "New Westminster", outdoor: true,
    desc: "New Westminster's streets go straight down a steep hill to the Fraser, and so does anything you drop. It was the first capital of British Columbia. Tugs and log booms fill its riverfront quay. The SkyTrain still runs from here into Vancouver on Canadian power, and people stand on the platform just to watch it come.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the SkyTrain", ["skytrain", "train", "platform"], "A driverless train sliding into the station on its elevated track."), sc("the quay", ["quay", "tugs", "log booms"], "A riverside boardwalk, tugs nosing log booms downriver.")],
    environment: CITY_ENV, finds: TOWN,
  }),
  bc(F, 49.125, -123.183, {
    id: "bc_steveston", name: "Steveston", outdoor: true,
    desc: "At Steveston they sell the fish straight off the decks of the boats, along docks at the mouth of the Fraser. The old cannery stands over the water on pilings. The big ferries to the island run from here now, and the small boats too.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "can_sailor", max: 1, respawnMinutes: 90 }],
    scenery: [sc("the cannery", ["cannery", "pilings", "museum"], "A long wooden cannery on pilings, its machinery working again."), sc("the fishboats", ["fishboats", "boats", "docks"], "Gillnetters and trollers at the floats, fish sold off the deck.")],
    environment: TOWN_ENV, finds: SHORE,
  }),

  // ---- Vancouver
  bc(V, 49.2835, -123.106, {
    id: "bc_gastown", name: "Gastown", outdoor: true, clock: "the steam clock", safe: true,
    desc: "A steam clock whistles the quarter hours in Gastown, among cobbles and brick warehouses, with the glass towers of downtown Vancouver rising behind. Traders from all over the coast set up on the cobbles, and a Canadian patrol walks through every hour.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "wa_can_soldier", max: 1, respawnMinutes: 60 }, { template: "bc_gastown_trader", max: 1, respawnMinutes: 30 }],
    scenery: [sc("the steam clock", ["steam clock", "clock", "whistle"], "A brass-and-glass clock on the corner, puffing steam and whistling the hour."), sc("the warehouses", ["warehouses", "brick", "cobbles"], "Old brick warehouses on cobbled streets, shops on the ground floors.")],
    environment: CITY_ENV, finds: TOWN,
  }),
  bc(V, 49.302, -123.144, {
    id: "bc_stanley_park", name: "Stanley Park", outdoor: true,
    desc: "A seawall goes the whole way round Stanley Park, and inside it are a thousand acres of giant cedars and firs. A cluster of carved totem poles stands by the water. People walk the seawall at sunset as if nothing had happened.",
    spawns: [{ template: "deer", max: 1, respawnMinutes: 150, wildlife: { capacity: 2 } }],
    scenery: [sc("the totem poles", ["totem poles", "poles", "carvings"], "Tall carved cedar poles, painted red and black and green."), sc("the seawall", ["seawall", "path", "shore"], "A stone seawall path running round the whole park.")],
    environment: FOREST_ENV, finds: WILD,
  }),
  bc(V, 49.315, -123.138, {
    id: "bc_lions_gate", name: "Lions Gate Bridge", outdoor: true,
    desc: "The harbour mouth is far below, the mountains are ahead and the city's behind. The bridge is a long green suspension span, high over the First Narrows. Ships still pass under it, a few a week, all Canadian.",
    scenery: [sc("the cables", ["cables", "towers", "suspension"], "Green steel towers and cables swooping between them."), sc("the lions", ["lions", "statues", "stone lions"], "Two stone lions guarding the bridge's south end.")],
    environment: { buildingDensity: 0.01, treeCover: 0.2 }, finds: { easy: ["scrap"], medium: ["wire"], hard: ["rope"] },
  }),
  bc(V, 49.31, -123.083, {
    id: "bc_lonsdale", name: "Lonsdale Quay", outdoor: true,
    desc: "A market on the water on the North Shore, the SeaBus to Gastown leaving every half-hour from the end of it, the mountains rising straight up behind with the ski runs cut down their sides. It smells of fish and coffee.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [sc("the SeaBus", ["seabus", "ferry", "terminal"], "A squat passenger ferry at the dock, loading."), sc("the market", ["market", "stalls", "fish"], "Market halls on the quay, stalls of fish and bread.")],
    environment: TOWN_ENV, finds: SHORE,
  }),
  bc(V, 49.271, -123.134, {
    id: "bc_granville_island", name: "Granville Island", outdoor: true,
    desc: "Little ferries putter across False Creek to the tin sheds on Granville Island, under the bridge. The sheds are a public market and artists' studios now. The market is the best-stocked in the Northwest, and everyone knows it.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }],
    scenery: [sc("the public market", ["market", "public market", "stalls"], "A huge tin-roofed market hall, stalls of everything."), sc("the little ferries", ["ferries", "little ferries", "boats"], "Tiny blue ferries crossing False Creek.")],
    environment: TOWN_ENV, finds: TOWN,
  }),

  // ---- Victoria
  bc(I, 48.422, -123.368, {
    id: "bc_inner_harbour", name: "Victoria's Inner Harbour", outdoor: true, safe: true,
    desc: "Strings of lights run along every roofline round Victoria's harbour, as they always did: the grand old Empress hotel, the domed legislature. Floatplanes and water taxis lie below. The Canadians keep it that way on purpose.",
    spawns: [{ template: "survivor", max: 3, respawnMinutes: 45 }, { template: "can_sailor", max: 1, respawnMinutes: 60 }, { template: "bc_harbour_master", max: 1, respawnMinutes: 30 }],
    scenery: [sc("the Empress", ["empress", "hotel", "ivy"], "A huge ivy-covered chateau of a hotel on the harbour."), sc("the floatplanes", ["floatplanes", "planes", "water taxis"], "Floatplanes and little water taxis moored along the causeway.")],
    environment: CITY_ENV, finds: SHORE,
  }),
  bc(I, 48.4196, -123.3703, {
    id: "bc_legislature", name: "The legislature lawn", outdoor: true,
    desc: "A gilded captain stands on top of the biggest dome of the parliament buildings, and Queen Victoria stands on the lawn in front. The province meets inside every week. The lawn is full of people waiting to be heard.",
    scenery: [sc("the dome", ["dome", "parliament", "buildings"], "A grand stone building with a green dome and a gilded statue on top."), sc("the statue", ["statue", "queen", "victoria"], "A bronze Queen Victoria, stern on her plinth.")],
    environment: OPEN_ENV, finds: TOWN,
  }),
  bc(I, 48.43, -123.43, {
    id: "bc_esquimalt", name: "Esquimalt", outdoor: true,
    desc: "Grey ships lie along the jetties at Esquimalt, the Canadian navy's Pacific base. There's a dry dock and a dockyard, and sailors who'll tell you the frigates go south to help as often as they're allowed. The base is open by day to anyone with business.",
    spawns: [{ template: "can_sailor", max: 2, respawnMinutes: 45 }],
    scenery: [sc("the jetties", ["jetties", "ships", "frigates"], "Grey frigates alongside, flags at the stern, sailors on deck."), sc("the dry dock", ["dry dock", "dock", "hull"], "A huge dry dock with a ship's hull propped inside it.")],
    environment: TOWN_ENV, finds: GARAGE,
  }),
  bc(I, 48.688, -123.41, {
    id: "bc_swartz_bay", name: "Swartz Bay", outdoor: true,
    desc: "The ferry terminal at the north end of the peninsula, big white ferries coming in through the islands from the mainland twice a day. There's a queue of cars that never moves and a queue of people on foot that does.",
    scenery: [sc("the ferries", ["ferries", "ferry", "terminal"], "Big white car ferries docking at the berths."), sc("the islands", ["islands", "gulf islands", "channels"], "Forested islands in every direction, channels between them.")],
    environment: SHORE_ENV(), finds: SHORE,
  }),
  bc(I, 48.374, -123.73, {
    id: "bc_sooke", name: "Sooke", outdoor: true,
    desc: "Fishboats tie up in Sooke's small harbour, west of Victoria at the edge of the wild coast, and little boats cross the strait to Port Angeles when the weather allows. The river has worn its bed into a park full of potholes. Beyond here, nothing but forest and surf.",
    scenery: [sc("the harbour", ["harbour", "fishboats", "basin"], "A sheltered basin with fishboats at their moorings."), sc("the potholes", ["potholes", "river", "pools"], "Smooth rock pools in the river, deep and green.")],
    environment: FOREST_ENV, finds: SHORE,
  }),
];
function SHORE_ENV() { return { buildingDensity: 0.05, treeCover: 0.3 }; }

export const CASCADES_WAYS: NorthWay[] = [
  // Eastside and the passes
  road("wa_bellevue", "wa_issaquah", "east on I-90 to Issaquah", "west on I-90 to Bellevue"),
  road("wa_issaquah", "wa_snoqualmie_falls", "north-east up the valley to Snoqualmie Falls", "back down the valley to Issaquah"),
  road("wa_snoqualmie_falls", "wa_north_bend", "south-east to North Bend", "north-west to Snoqualmie Falls"),
  road("wa_issaquah", "wa_north_bend", "east on I-90 to North Bend", "west on I-90 to Issaquah"),
  road("wa_north_bend", "wa_snoqualmie_pass", "up I-90 over to Snoqualmie Pass", "down I-90 to North Bend"),
  road("wa_snoqualmie_pass", "wa_roslyn", "east down the dry side to Roslyn", "west up to Snoqualmie Pass"),
  road("wa_roslyn", "wa_ellensburg", "south-east down the Yakima to Ellensburg", "north-west up the Yakima to Roslyn"),
  road("wa_roslyn", "wa_leavenworth", "north over Blewett Pass to Leavenworth", "south over Blewett Pass to Roslyn"),
  road("wa_ellensburg", "wa_wenatchee", "north over the hills to Wenatchee", "south over the hills to Ellensburg"),
  road("wa_wenatchee", "wa_leavenworth", "west up US 2 to Leavenworth", "east down US 2 to Wenatchee"),
  road("wa_leavenworth", "wa_stevens_pass", "west up Tumwater Canyon to Stevens Pass", "east down the canyon to Leavenworth"),
  road("wa_stevens_pass", "wa_skykomish", "west down US 2 to Skykomish", "east up US 2 to Stevens Pass"),
  road("wa_skykomish", "wa_monroe", "west down the valley to Monroe", "east up the valley to Skykomish"),
  road("wa_monroe", "wa_bellevue", "south on 522 and 405 to Bellevue", "north on 405 and 522 to Monroe"),
  trail("wa_snoqualmie_pass", "wa_stevens_pass", "north along the Pacific Crest Trail to Stevens Pass", "south along the Pacific Crest Trail to Snoqualmie Pass"),
  // Over the line
  road("bc_white_rock", "bc_surrey_camp", "north up the hill to the intake camp", "south down to White Rock"),
  road("bc_surrey_camp", "bc_abbotsford", "east up the valley to Abbotsford", "west down the valley to the intake camp"),
  road("bc_surrey_camp", "bc_fort_langley", "north-east to Fort Langley", "south-west to the intake camp"),
  road("bc_fort_langley", "bc_abbotsford", "east along the river to Abbotsford", "west along the river to Fort Langley"),
  road("bc_surrey_camp", "bc_new_westminster", "north-west over the river to New Westminster", "south-east over the river to the intake camp"),
  road("bc_new_westminster", "bc_gastown", "west into Vancouver to Gastown", "east out of the city to New Westminster"),
  road("bc_new_westminster", "bc_steveston", "south-west down the river to Steveston", "north-east up the river to New Westminster"),
  road("bc_steveston", "bc_granville_island", "north up Highway 99 into the city to Granville Island", "south out of the city to Steveston"),
  road("bc_granville_island", "bc_gastown", "north-east downtown to Gastown", "south-west to Granville Island"),
  road("bc_gastown", "bc_stanley_park", "north-west along the seawall to Stanley Park", "east along the waterfront to Gastown"),
  road("bc_stanley_park", "bc_lions_gate", "north onto the Lions Gate Bridge", "south off the bridge into Stanley Park"),
  road("bc_lions_gate", "bc_lonsdale", "east along the North Shore to Lonsdale Quay", "west to the Lions Gate Bridge"),
  boat("bc_lonsdale", "bc_gastown", "across the harbour on the SeaBus to Gastown", "across the harbour on the SeaBus to Lonsdale Quay"),
  // The island
  road("bc_inner_harbour", "bc_legislature", "round the harbour to the legislature", "back round the harbour"),
  road("bc_legislature", "bc_esquimalt", "west to Esquimalt", "east to the legislature"),
  road("bc_inner_harbour", "bc_esquimalt", "west across the bridge to Esquimalt", "east across the bridge to the harbour"),
  road("bc_inner_harbour", "bc_swartz_bay", "north up the peninsula to Swartz Bay", "south down the peninsula to Victoria"),
  road("bc_esquimalt", "bc_sooke", "west along the coast road to Sooke", "east to Esquimalt"),
  boat("bc_sooke", "wa_port_angeles", "south across the strait by boat to Port Angeles", "north-west across the strait by boat to Sooke"),
  boat("bc_swartz_bay", "bc_steveston", "across the strait by ferry to the mainland", "across the strait by ferry to the island"),
];

export const CASCADES_ENTRANCES: NorthWay[] = [
  road("wa_capitol_hill", "wa_bellevue", "east across the floating bridge to Bellevue", "west across the floating bridge to Seattle"),
  road("wa_everett", "wa_monroe", "south-east up US 2 to Monroe", "north-west down US 2 to Everett"),
  road("wa_ellensburg", "wa_goldendale", "south down US 97 over the hills to Goldendale", "north up US 97 to Ellensburg"),
  road("wa_peace_arch", "bc_white_rock", "north through the Canadian line to White Rock", "south to the Peace Arch"),
  road("wa_sumas", "bc_abbotsford", "north through the Canadian line to Abbotsford", "south through the line to Sumas"),
  boat("wa_port_angeles", "bc_inner_harbour", "north across the strait on the Coho to Victoria", "south across the strait on the Coho to Port Angeles"),
  boat("bc_swartz_bay", "wa_friday_harbor", "east through the islands by ferry to Friday Harbor", "west through the islands by ferry to Swartz Bay"),
];

export const CASCADES_PLACES: PlaceSeed[] = [
  { id: "wa_bellevue", name: "Bellevue", kind: "plaza" },
  { id: "wa_snoqualmie_falls", name: "Snoqualmie Falls", kind: "landmark" },
  { id: "wa_snoqualmie_pass", name: "Snoqualmie Pass", kind: "landmark" },
  { id: "wa_ellensburg", name: "Ellensburg", kind: "plaza" },
  { id: "wa_leavenworth", name: "Leavenworth", kind: "plaza" },
  { id: "bc_surrey_camp", name: "The Surrey intake camp", kind: "camp" },
  { id: "bc_gastown", name: "Gastown", kind: "plaza" },
  { id: "bc_stanley_park", name: "Stanley Park", kind: "park" },
  { id: "bc_lions_gate", name: "Lions Gate Bridge", kind: "bridge" },
  { id: "bc_lonsdale", name: "Lonsdale Quay", kind: "dock" },
  { id: "bc_steveston", name: "Steveston", kind: "dock" },
  { id: "bc_inner_harbour", name: "Victoria's Inner Harbour", kind: "dock" },
  { id: "bc_esquimalt", name: "Esquimalt", kind: "dock" },
  { id: "bc_swartz_bay", name: "Swartz Bay", kind: "dock" },
];
export const CASCADES_PLACE_OF: Record<string, string> = {};

const talker = (name: string, keywords: string[], desc: string, st: ReturnType<typeof stats>, talk: string[], quests: string[], weight: number, faction?: string) =>
  body(name, keywords, desc, st, { temper: "defensive", role: "survivor", moralCode: "honorable", roams: false, attack: { damage: "1d6", verb: "swings at", styles: ["bash"] }, talk },
    { attrs: { quests, weight, ...(faction ? { faction } : {}) } });

export const CASCADES_TEMPLATES: Record<string, Template> = {
  wa_falls_keeper: talker("the falls keeper", ["falls keeper", "keeper", "engineer"],
    "A wiry engineer in a rain shell and headlamp who has spent four years coaxing the old powerhouse under the falls back to life, one turbine at a time. Try 'talk keeper'.",
    stats(12, 11, 12, 12, 16), ["\"Water falls, wheel turns, lights come on. People forgot it was that simple.\"", "\"One turbine's running. Give me wire and I'll have two.\""], ["wa_wire_for_the_falls"], 70),
  wa_pass_ranger: talker("the pass ranger", ["ranger", "pass ranger", "warden"],
    "A broad, weatherbeaten person in a faded ranger's jacket with a rifle and snowshoes, who keeps the pass open in winter and the road safe in summer. Try 'talk ranger'.",
    stats(16, 14, 12, 15, 12), ["\"Snow I can deal with. It's the people who wait in the snow for travellers I mind.\"", "\"Pass is open. For now.\""], ["wa_clear_the_pass"], 82),
  wa_rancher: talker("the rancher", ["rancher", "cowhand", "horse trader"],
    "A lean rancher in a sweat-stained hat with a coil of rope on one shoulder, who runs cattle in the Kittitas valley and sells horses to anyone going anywhere. Try 'talk rancher'.",
    stats(14, 14, 13, 14, 12), ["\"Horse'll get you anywhere a road won't. Best deal in the valley.\"", "\"Wind? This is calm.\""], ["wa_word_over_the_mountains"], 80),
  wa_orchardist: talker("the orchardist", ["orchardist", "grower", "apple grower"],
    "A cheerful grower with an apple in each pocket and a pruning saw on their belt, who knows every tree on the terraces by name. Try 'talk orchardist'.",
    stats(12, 12, 12, 13, 13), ["\"Honeycrisp, Gala, Fuji, Braeburn. Want one?\"", "\"The river takes the crates south, the mountains take them west.\""], ["wa_apple_road"], 72),
  wa_innkeeper: talker("the innkeeper", ["innkeeper", "brewer", "host"],
    "A round, red-faced innkeeper in lederhosen and a fleece, of no German descent whatever, who brews the beer and runs the dancing in the square. Try 'talk innkeeper'.",
    stats(13, 12, 10, 13, 13), ["\"Prost! Sit, sit.\"", "\"We dance on Saturdays. Everyone dances. That's the rule.\""], ["wa_grain_for_the_brewhouse"], 90),
  bc_intake_officer: talker("the intake officer", ["intake officer", "officer", "clerk"],
    "A tired Canadian officer with a clipboard and a kind face, who has written down ten thousand names and remembers more of them than you'd think. Try 'talk officer'.",
    stats(13, 11, 11, 13, 14), ["\"Name? Where from? Anyone with you? Alright. Soup's that way.\"", "\"Nobody gets turned away. Nobody.\""], ["bc_supplies_for_the_clinic"], 74, "canada"),
  bc_harbour_master: talker("the harbour master", ["harbour master", "master", "harbourmaster"],
    "A crisp Canadian harbour master in a peaked cap with a radio on their belt and every sailing on the coast in their head. Try 'talk master'.",
    stats(13, 11, 12, 13, 14), ["\"Coho's running Tuesdays and Fridays, when the Americans are behaving.\"", "\"Everything that floats, I know where it is.\""], ["bc_ferry_survey"], 76, "canada"),
  bc_gastown_trader: talker("the Gastown trader", ["trader", "gastown trader", "merchant"],
    "A fast-talking trader with a cart of everything under a tarp by the steam clock, who buys from the south and sells to the north and has an opinion on all of it. Try 'talk trader'.",
    stats(12, 10, 13, 12, 15), ["\"Fish from the south's cheap, fish from the north's dear. Don't ask me why.\"", "\"I'll buy anything. Almost.\""], ["bc_fish_for_gastown"], 70),
};

const visit = (area: string, label: string) => ({ type: "visit" as const, area, label });
const collect = (template: string, count: number, label: string) => ({ type: "collect" as const, template, count, label });

export const CASCADES_QUESTS: Record<string, QuestDef> = {
  wa_wire_for_the_falls: { id: "wa_wire_for_the_falls", title: "A Second Turbine", giver: "wa_falls_keeper",
    returnTo: "Talk to the falls keeper at Snoqualmie Falls ('talk keeper').",
    offer: "The keeper shows you a rewound coil. \"Turbine two needs rewinding. Bring me five lengths of wire and the lodge has light every night, not every other.\"",
    reminder: "\"Five lengths of wire.\"", complete: "The keeper is already stripping it. That night every window in the lodge is lit.",
    objectives: [collect("wire", 5, "Bring the keeper five lengths of wire")], rewards: { xp: 100, scrap: 20, items: ["bandage"] } },
  wa_clear_the_pass: { id: "wa_clear_the_pass", title: "Clear the Pass", giver: "wa_pass_ranger",
    returnTo: "Talk to the ranger at Snoqualmie Pass ('talk ranger').",
    offer: "The ranger points down the freeway. \"There's a crew robbing travellers on the dry side. I can't leave the pass. Deal with three of them.\"",
    reminder: "\"Three of them, down the road.\"", complete: "The ranger nods. \"Road's safer. Here, you've earned these.\"",
    objectives: [{ type: "kill", template: "raider", count: 3, label: "Deal with three road robbers" }], rewards: { xp: 140, scrap: 30, items: ["rope"] } },
  wa_word_over_the_mountains: { id: "wa_word_over_the_mountains", title: "Word Over the Mountains", giver: "wa_rancher",
    returnTo: "Talk to the rancher in Ellensburg ('talk rancher').",
    offer: "The rancher coils their rope. \"I've cattle to sell and nobody west of the mountains knows it. Get word to Bellevue, and to the folk at Snoqualmie Falls.\"",
    reminder: "\"Bellevue, and the falls.\"", complete: "\"Good. They'll come.\" The rancher gives you a hard handshake and a bag.",
    objectives: [visit("wa_bellevue", "Carry word to Bellevue"), visit("wa_snoqualmie_falls", "And to Snoqualmie Falls")], rewards: { xp: 130, usd: 160, scrap: 20, items: ["canned_food"] } },
  wa_apple_road: { id: "wa_apple_road", title: "The Apple Road", giver: "wa_orchardist",
    returnTo: "Talk to the orchardist in Wenatchee ('talk orchardist').",
    offer: "The orchardist tosses you an apple. \"I need to know if the road's open both ways, to Leavenworth and over Stevens Pass. Walk it for me?\"",
    reminder: "\"Leavenworth, then Stevens Pass.\"", complete: "\"Open both ways! The crates go Monday.\" The orchardist fills your pack with apples.",
    objectives: [visit("wa_leavenworth", "Walk to Leavenworth"), visit("wa_stevens_pass", "Go on up to Stevens Pass")], rewards: { xp: 120, scrap: 26, items: ["canned_food"] } },
  wa_grain_for_the_brewhouse: { id: "wa_grain_for_the_brewhouse", title: "Grain for the Brewhouse", giver: "wa_innkeeper",
    returnTo: "Talk to the innkeeper in Leavenworth ('talk innkeeper').",
    offer: "The innkeeper sighs into an empty mash tun. \"No grain, no beer. No beer, no dancing. No dancing, no Leavenworth. Four sacks of grain.\"",
    reminder: "\"Four sacks of grain, for the beer!\"", complete: "\"Wunderbar!\" The innkeeper kisses you on both cheeks. \"First stein is yours, forever.\"",
    objectives: [collect("grain", 4, "Bring the innkeeper four sacks of grain")], rewards: { xp: 90, scrap: 15, items: ["canned_food"] } },
  bc_supplies_for_the_clinic: { id: "bc_supplies_for_the_clinic", title: "Supplies for the Clinic", giver: "bc_intake_officer",
    returnTo: "Talk to the intake officer at the Surrey camp ('talk officer').",
    offer: "The officer glances at the queue. \"The clinic's out of dressings and the next convoy's a week off. Five bandages would see us through.\"",
    reminder: "\"Five bandages, for the clinic.\"", complete: "\"Thank you. Truly.\" The officer writes your name down, in a different book.",
    objectives: [collect("bandage", 5, "Bring the officer five bandages")], rewards: { xp: 110, usd: 80, scrap: 20, standing: { canada: 10 } } },
  bc_ferry_survey: { id: "bc_ferry_survey", title: "Every Sailing", giver: "bc_harbour_master",
    returnTo: "Talk to the harbour master in Victoria ('talk master').",
    offer: "The harbour master taps the schedule. \"I want eyes on the landings: Swartz Bay, and Steveston across the strait. Go and look, and tell me who's waiting.\"",
    reminder: "\"Swartz Bay, then Steveston.\"", complete: "\"That's more than I hoped for.\" The harbour master corrects three lines of the schedule.",
    objectives: [visit("bc_swartz_bay", "Go up to Swartz Bay"), visit("bc_steveston", "Cross to Steveston")], rewards: { xp: 130, scrap: 25, standing: { canada: 5 } } },
  bc_fish_for_gastown: { id: "bc_fish_for_gastown", title: "Fish for Gastown", giver: "bc_gastown_trader",
    returnTo: "Talk to the trader in Gastown ('talk trader').",
    offer: "The trader rubs their hands. \"North-side fish is dear. Bring me four from anywhere and I'll make it worth your while.\"",
    reminder: "\"Four fish!\"", complete: "\"Lovely, lovely.\" The trader counts out more than you expected.",
    objectives: [collect("fish", 4, "Bring the trader four fish")], rewards: { xp: 70, scrap: 35 } },
};

const who = (id: string, name: string, voice: string, summary: string, past: string[], wants: string[], fears: string[], secret: string, secretAsk: string, pastAsk: string, pastSays: string, hello: string[], chat: [string, string], quest: [string, ReturnType<typeof lines>], topic: { keywords: string[]; says: string[] }) =>
  person({ id, name, templates: [id], voice,
    backstory: { summary, past, wants, fears, secrets: [{ text: secret, trust: 4 }], ties: [] },
    hello, warm: "\"Good to see you again!\"", cold: "\"Busy.\"", pastAsk, past: pastSays, secretAsk, secretTrust: 4, chat: [chat], quests: [quest], topics: [topic] });

export const CASCADES_CHARACTERS: Record<string, CharacterDef> = Object.fromEntries([
  who("wa_falls_keeper", "the falls keeper", "Quick, precise, delighted by machines.", "Brought the Snoqualmie Falls powerhouse back to life.",
    ["Was a utility engineer in Seattle.", "Walked out here the first winter with a toolbox.", "Got turbine one turning in the second spring."], ["wire", "a second turbine", "a line to Bellevue"], ["floods", "someone taking the plant"],
    "\"There's enough power here for half of Bellevue, if I had the line. I haven't told Bellevue.\"", "Who gets the power?", "How did you end up here?", "\"I knew this plant from the drawings. When the city went dark I thought, somebody should try.\"",
    ["\"Hi. Watch the cables.\"", "The keeper looks up from a panel. \"Hello.\""], ["Is it safe here?", "\"Safer than most. People don't rob the person who keeps the lights on.\""],
    ["wa_wire_for_the_falls", lines("Can I help?", "\"Wire, mostly.\"", "\"Five lengths of wire.\"", "The keeper looks at your pack hopefully.", "Here's the wire.")],
    { keywords: ["power", "turbine", "electricity"], says: ["\"Hydro. Clean, quiet, forever. As long as it rains, and it always rains.\""] }),
  who("wa_pass_ranger", "the pass ranger", "Slow, dry, watchful.", "Keeps Snoqualmie Pass open and the road safe.",
    ["Was a ski patroller.", "Dug out a bus of travellers the first winter.", "Has kept the pass open every winter since."], ["the road safe", "a good plough", "a quiet winter"], ["avalanches", "the robbers on the dry side"],
    "\"I knew one of the robbers. Patrolled with them for years. That's why I can't go down there myself.\"", "Why don't you go after them?", "How long have you worked the pass?", "\"Twenty winters. I know every slide path on these slopes.\"",
    ["\"Afternoon.\"", "The ranger nods. \"Crossing?\""], ["Where can I break the journey down the pass?", "\"Hyak Trailhead first. Then the railway path beside Keechelus Lake to Lake Easton State Park. I stop there to wring my socks out. Not heroic, but neither is losing your feet because you were too proud to sit down.\""],
    ["wa_clear_the_pass", lines("Anything I can do?", "\"There's a crew on the road.\"", "\"Three of them.\"", "The ranger looks at you steadily.", "It's done.")],
    { keywords: ["snow", "pass", "avalanche"], says: ["\"Snow's the only thing up here that never lies to you.\""] }),
  who("wa_rancher", "the rancher", "Laconic, wry, fair.", "Runs cattle and sells horses in the Kittitas valley.",
    ["Family's ranched here a hundred years.", "Kept the herd alive the first winter on hay and luck.", "Now trades horses all over the state."], ["buyers", "rain in July", "a good stallion"], ["rustlers", "drought"],
    "\"The Continuity came for horses last year. I sold them the worst ones I had, at the best price I ever got.\"", "Who buys your horses?", "How long have you ranched?", "\"Since I could sit on a horse. That was about age two.\"",
    ["\"Howdy.\"", "The rancher touches their hat."], ["Can I buy a horse?", "\"If you've the money. They're out back.\""],
    ["wa_word_over_the_mountains", lines("Need anything?", "\"Word carried.\"", "\"Bellevue, and the falls.\"", "The rancher looks you over.", "I carried the word.")],
    { keywords: ["horses", "cattle", "rodeo"], says: ["\"A good horse is worth more than a truck now. Doesn't need a battery.\""] }),
  who("wa_orchardist", "the orchardist", "Sunny, chatty, generous.", "Grows apples on the terraces above Wenatchee.",
    ["Third generation on the same orchard.", "Grafted a thousand new trees the second spring.", "Sends crates over the mountains every week."], ["the roads open", "pickers", "a good frost-free spring"], ["late frosts", "codling moth"],
    "\"I've been grafting a new apple. Nobody's ever grown it. I'm going to name it after my mother.\"", "What are you working on?", "Always grown apples?", "\"Always. My grandfather planted the first trees on this hill.\"",
    ["\"Apple?\"", "The orchardist waves from a ladder."], ["Do you ever get away from the packing sheds?", "\"Wenatchee Confluence State Park, up the waterfront trail. I watch the two rivers meet. Sometimes I catch myself estimating how many crates a boat could carry and have to start my break again.\""],
    ["wa_apple_road", lines("Can I help?", "\"Walk the road for me.\"", "\"Leavenworth, then Stevens Pass.\"", "The orchardist climbs down.", "The road's open.")],
    { keywords: ["apples", "orchard", "trees"], says: ["\"Prune hard, water deep, and talk to them. They like it.\""] }),
  who("wa_innkeeper", "the innkeeper", "Booming, jolly, a terrible German accent.", "Brews the beer and runs the inn in Leavenworth.",
    ["Ran the inn for twenty years of tourists.", "Kept the dances going the first winter for morale.", "Now brews with whatever grain comes over the pass."], ["grain", "hops", "more dancers"], ["a dry Saturday", "the town giving up"],
    "\"I'm from Spokane. I've never been to Germany. Nobody here has. We don't talk about it.\"", "Where are you really from?", "How did you end up here?", "\"Came for Oktoberfest in '09 and never left.\"",
    ["\"Willkommen!\"", "The innkeeper waves you in. \"Grüß Gott!\""], ["Why Bavaria?", "\"The town was dying. Somebody had an idea. Ideas are what keep towns alive.\""],
    ["wa_grain_for_the_brewhouse", lines("Need a hand?", "\"Grain!\"", "\"Four sacks of grain.\"", "The innkeeper looks at your pack.", "Here's your grain.")],
    { keywords: ["beer", "dancing", "bavaria"], says: ["\"Beer is bread you drink. Dancing is the rest.\""] }),
  who("bc_intake_officer", "the intake officer", "Calm, warm, very tired.", "Runs intake at the Canadian camp in Surrey.",
    ["Was a social worker in Burnaby.", "Volunteered for the camp the first month.", "Has never taken a day off."], ["bandages", "more cots", "the convoys on time"], ["running out", "Ottawa closing the line"],
    "\"There's talk in Ottawa of closing the line. I've told them I'll resign the day they do. Loudly.\"", "Will the line stay open?", "How long have you done this?", "\"Since the first week. I said I'd do a month.\"",
    ["\"Hello. Are you alright?\"", "The officer looks up from the clipboard. \"Name?\""], ["What happens to people here?", "\"We feed them, see the doctor, and find them somewhere. Kamloops, the island, Alberta.\""],
    ["bc_supplies_for_the_clinic", lines("Can I help?", "\"The clinic needs dressings.\"", "\"Five bandages.\"", "The officer smiles at your pack.", "Bandages for the clinic.")],
    { keywords: ["camp", "refugees", "intake"], says: ["\"Everybody who comes north gets soup and a name. That's the rule.\""] }),
  who("bc_harbour_master", "the harbour master", "Brisk, precise, secretly funny.", "Runs the harbour at Victoria.",
    ["Spent twenty years with the coast guard.", "Took over the harbour when the last master went east.", "Knows every sailing on the coast."], ["the schedule kept", "fuel", "calm water"], ["storms", "American boats with guns"],
    "\"Half the sailings on the schedule don't exist. I put them there so people have something to wait for.\"", "Are all those sailings real?", "Always been on the water?", "\"Born on a ferry, actually. Halfway to Tsawwassen.\"",
    ["\"Morning.\"", "The harbour master checks a watch. \"Yes?\""], ["Can I get to the mainland?", "\"Swartz Bay, twice a day. Or the Coho to Port Angeles if you're going south.\""],
    ["bc_ferry_survey", lines("Anything needed?", "\"Eyes on the landings.\"", "\"Swartz Bay and Steveston.\"", "The harbour master consults the schedule.", "I've seen the landings.")],
    { keywords: ["ferries", "harbour", "boats"], says: ["\"If it floats, I know where it is. If it sinks, I know why.\""] }),
  who("bc_gastown_trader", "the Gastown trader", "Fast, funny, always selling.", "Trades on the cobbles by the steam clock.",
    ["Sold tourist trinkets on this corner.", "Started trading food the first winter.", "Now runs goods up and down the coast."], ["fish", "a bigger cart", "a boat"], ["the patrol", "a bad deal"],
    "\"Half my stock comes over the line without paperwork. The patrol knows. They buy from me too.\"", "Where does your stock come from?", "Always a trader?", "\"Always. Trinkets then, food now. Same corner.\"",
    ["\"What can I get you?\"", "The trader flips back the tarp. \"Look, look.\""], ["What sells?", "\"Fish, salt, batteries, boots. Never books, sadly.\""],
    ["bc_fish_for_gastown", lines("Buying anything?", "\"Fish!\"", "\"Four fish.\"", "The trader sniffs your pack.", "Here's your fish.")],
    { keywords: ["trade", "prices", "market"], says: ["\"Buy south, sell north. That's the whole secret.\""] }),
].map((c) => [c.id, c]));
