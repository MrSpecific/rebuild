// Portland's street grids: every crossing is a place of its own (a street corner).
//
// The hand-built landmarks (Pioneer Courthouse Square, Powell's, OMSI...) are the city's
// destinations; these corners are the city between them, so that walking from one to another
// is a walk through real streets, block by block, with more than one way to go.
//
// Street names and their order are real. Positions are approximate (to about a block), worked
// out from a few anchor points and block lengths, not copied from any map, as with util.ts.
// Each corner's description is put together from what's true of its two streets plus a few
// lines picked by a stable hash of its id, so the same corner always reads the same.

import { bearing, distanceM } from "../../data/places";
import type { AreaDef, Coordinates, Direction, Exit, Finds, Scenery } from "../../engine/types";
import { seedPlaces, type PlaceKind } from "../atlas";
import { BACKS, INTERIORS, LIVED_IN, MORE_BUILDINGS, USES, type RoomSpec } from "./interiors";
import { BACK_NOTES, FLOORS, LOOKS, MORE_BACKS, VIEWS, WORDINGS, type Wordings } from "./more-rooms";
import { PDX_REGION } from "./util";
import { BUILDING_LINES, DETAILS_BY_FEEL, DETAILS_BY_ZONE, NORTHWEST_ROWS, SLABTOWN_ROWS, STREET_LINES, GROUND, MORE_SKY } from "./wording";

// ---------------------------------------------------------------------------
// Streets

export type Flavour = "towers" | "transit" | "oldtown" | "lofts" | "industrial" | "main" | "homes" | "victorian" | "arterial";

interface Line {
  /** Global key: corners on the same key, on the same side of the river, are linked in order. */
  key: string;
  name: string;
  /** How this street feels, which picks the buildings and the finds. */
  feel: Flavour;
  /** A few true things about this street, one is used per corner. */
  lines: string[];
  scenery?: Scenery;
}

interface Grid {
  id: string;
  avenues: Line[];
  streets: Line[];
  /** Where a crossing is, or undefined if it doesn't exist (rail yards, freeways, parks). */
  at(av: number, st: number): { lat: number; lon: number } | undefined;
  zone(av: number, st: number): string;
  name(av: number, st: number): string;
}

const M_LAT = 111_320;
const mLon = (lat: number) => M_LAT * Math.cos((lat * Math.PI) / 180);

/** A rotated grid: offsets in metres west (along the streets) and south (along the avenues). */
function rotated(lat0: number, lon0: number, deg: number) {
  const r = (deg * Math.PI) / 180;
  return (westM: number, southM: number) => {
    const e = -westM, n = -southM;
    const east = e * Math.cos(r) + n * Math.sin(r);
    const north = -e * Math.sin(r) + n * Math.cos(r);
    return { lat: +(lat0 + north / M_LAT).toFixed(5), lon: +(lon0 + east / mLon(lat0)).toFixed(5) };
  };
}

const line = (key: string, name: string, feel: Flavour, lines: string[], scenery?: Scenery): Line => ({ key, name, feel, lines, scenery });

// ---- The west side: downtown, Old Town and the Pearl ------------------------------------------

// Avenues, metres west of Naito Parkway (the waterfront), and streets, metres south of Burnside
// (negative: north). The downtown grid leans about 12° off true north.
const W_AV: [Line, number][] = [
  [line("w_naito", "Naito", "arterial", [
    "Naito Parkway runs along the seawall, the river a grey sheet just past it.",
    "Naito Parkway's lanes are cracked by roots pushing up from Waterfront Park.",
  ], { name: "the seawall", keywords: ["seawall", "river", "willamette", "rail"], desc: "A concrete seawall with an iron rail. The Willamette slides by below, brown and fast in winter, slow and green in summer." }), 0],
  [line("w_1st", "1st", "oldtown", [
    "First Avenue's cast-iron fronts lean together, columns rusted the colour of dried blood.",
    "The old light-rail rails run along First, sunk in the cobbles and full of moss.",
  ], { name: "the cast-iron columns", keywords: ["columns", "cast-iron", "iron", "fronts"], desc: "Fluted iron columns from the 1880s, made to be bolted on and taken off again. Some have been." }), 100],
  [line("w_2nd", "2nd", "oldtown", [
    "Second Avenue is narrow and brick-paved here and there, where the asphalt has worn through.",
    "Fire escapes zig-zag down the brick on Second Avenue.",
  ]), 180],
  [line("w_3rd", "3rd", "towers", [
    "Third Avenue runs between parking garages stacked with dead cars.",
    "On Third, the old food-cart lot has become a lot of rusted carts used as sheds.",
  ]), 260],
  [line("w_4th", "4th", "towers", [
    "Fourth Avenue is a canyon of office blocks, glass mostly out, wind whistling through.",
    "Fourth Avenue's bus shelters have become little rooms, walls of cardboard and tarp.",
  ]), 340],
  [line("w_5th", "5th", "transit", [
    "Fifth Avenue was the transit mall: wide granite sidewalks, bus shelters of glass and steel, rails down the middle.",
    "The light-rail wires sag over Fifth Avenue, and the rails are bright where carts still run on them.",
  ], { name: "the rails", keywords: ["rails", "tracks", "wires", "light rail", "max"], desc: "Light-rail tracks set in the pavement, overhead wires sagging between poles. People push hand-carts along them: the rails make it easy going." }), 420],
  [line("w_6th", "6th", "transit", [
    "Sixth Avenue was the other half of the transit mall, northbound, its shelters still standing.",
    "Bronze animals stand along Sixth Avenue's sidewalks: a beaver, a bear, some sea lions, polished by hands.",
  ], { name: "the bronze animals", keywords: ["bronze", "animals", "beaver", "bear", "sea lions", "statues"], desc: "Small bronze animals set on the sidewalk long ago for children to climb on. Their noses are shiny. People still pat them for luck." }), 500],
  [line("w_broadway", "Broadway", "towers", [
    "Broadway was the theatre street; its marquees still hang out over the sidewalk, letters fallen like teeth.",
    "Broadway is wide and empty, its hotels staring down with a thousand dark windows.",
  ], { name: "the marquees", keywords: ["marquee", "marquees", "letters", "theatre"], desc: "Old marquees over the sidewalk, studded with dead bulbs. Someone has rearranged the remaining letters into rude words." }), 580],
  [line("w_park", "Park", "towers", [
    "Park Avenue runs beside the Park Blocks: a long ribbon of elms, now a hayfield and an orchard.",
    "The elms of the Park Blocks arch over Park Avenue, roots heaving up the pavement.",
  ], { name: "the elms", keywords: ["elms", "elm", "trees", "park blocks"], desc: "Old American elms, a hundred years tall, in a double row. Their roots have lifted the sidewalks into little hills." }), 660],
  [line("w_9th", "9th", "lofts", [
    "Ninth Avenue runs beside the North Park Blocks, where goats graze the old playground.",
  ]), 740],
  [line("w_10th", "10th", "lofts", [
    "The streetcar rails run up Tenth Avenue, grass in the grooves.",
    "Tenth Avenue's old storefronts are bricked up to waist height, with windows left above.",
  ], { name: "the streetcar rails", keywords: ["streetcar", "rails", "tracks", "grooves"], desc: "Narrow streetcar rails in the pavement, worn bright where cart wheels still use them." }), 820],
  [line("w_11th", "11th", "lofts", [
    "Eleventh Avenue has the streetcar's other rail, and a tangle of fallen wire on the corner.",
    "Eleventh Avenue is quiet, apartment balconies above hung with drying laundry.",
  ]), 900],
  [line("w_12th", "12th", "lofts", [
    "Twelfth Avenue is lined with brick warehouses turned lofts, their loading docks turned porches.",
    "Twelfth Avenue runs along the edge of the freeway trench, the noise of it long gone.",
  ]), 980],
  [line("w_13th", "13th", "lofts", [
    "Thirteenth Avenue is the Pearl's old loading-dock street: raised concrete platforms on both sides, under steel awnings.",
  ], { name: "the loading docks", keywords: ["docks", "loading docks", "platforms", "awnings"], desc: "Waist-high concrete docks under steel awnings, built for trucks, now used as porches, workbenches and beds." }), 1060],
  [line("w_14th", "14th", "lofts", [
    "Fourteenth Avenue runs along the freeway trench; the old interstate below is a river of weeds.",
  ]), 1140],
];

const W_ST: [Line, number][] = [
  [line("w_northrup", "Northrup", "lofts", ["Northrup Street was the streetcar line, rails still in the cobbles."]), -960],
  [line("w_marshall", "Marshall", "lofts", ["Marshall Street is quiet, the old mid-rises along it fenced in by gardens."]), -880],
  [line("w_lovejoy", "Lovejoy", "lofts", [
    "Lovejoy Street rises toward the old Lovejoy ramp, long gone, and the Fremont Bridge's arch hangs in the sky to the north.",
  ]), -800],
  [line("w_kearney", "Kearney", "lofts", ["Kearney Street is a row of brick and glass, ivy climbing both."]), -720],
  [line("w_johnson", "Johnson", "lofts", ["Johnson Street's old condo towers are planted on every balcony."]), -640],
  [line("w_irving", "Irving", "lofts", ["Irving Street is cobbled in stretches, and its old warehouses have big painted names."]), -560],
  [line("w_hoyt", "Hoyt", "lofts", ["Hoyt Street runs past brick lofts with sliding iron doors."]), -480],
  [line("w_glisan", "Glisan", "lofts", ["Glisan Street (say 'GLEE-son') runs flat and wide, the Pearl's old bistros boarded along it."]), -400],
  [line("w_flanders", "Flanders", "oldtown", ["Flanders Street is short-blocked and shady, a bike-street once, painted bike symbols still on it."]), -320],
  [line("w_everett", "Everett", "oldtown", ["Everett Street runs between old Chinatown buildings, upper balconies of wood and iron."]), -240],
  [line("w_davis", "Davis", "oldtown", ["Davis Street is narrow, lantern hooks still screwed into the brick."]), -160],
  [line("w_couch", "Couch", "oldtown", ["Couch Street (say 'cooch') is a short, crooked block of old brick."]), -80],
  [line("w_burnside", "Burnside", "arterial", [
    "Burnside is the great divide: north of it is NW, south of it SW, and it runs from the river clear out of town.",
    "Burnside is six lanes wide and empty, its median planted with corn.",
  ], { name: "Burnside", keywords: ["burnside", "lanes", "median", "corn"], desc: "The widest street on the west side, the line between NW and SW. Its median has been dug up and planted with corn." }), 0],
  [line("w_oak", "Oak", "towers", ["Oak Street runs between bank buildings, their revolving doors jammed."]), 320],
  [line("w_stark", "Stark", "towers", ["Stark Street is lined with old banks: granite, columns, and vaults that someone has surely tried."]), 400],
  [line("w_washington", "Washington", "towers", ["Washington Street ran the light-rail east-west; the tracks curve here in a long silver arc."]), 480],
  [line("w_alder", "Alder", "towers", ["Alder Street was the shopping street: department stores with their windows smashed and their mannequins still posed."]), 560],
  [line("w_morrison", "Morrison", "towers", ["Morrison Street runs toward the Morrison Bridge, its sidewalk full of old shop awnings."]), 640],
  [line("w_yamhill", "Yamhill", "towers", ["Yamhill Street carries the westbound rails, and the old Yamhill market's brick runs along it."]), 720],
  [line("w_taylor", "Taylor", "towers", ["Taylor Street is steep toward the west, the old hotels along it shuttered."]), 800],
  [line("w_salmon", "Salmon", "towers", ["Salmon Street runs down to the old Salmon Street fountain on the waterfront."]), 880],
  [line("w_main", "Main", "towers", ["Main Street passes the old city buildings: columns, carved stone and a lot of pigeons."]), 960],
  [line("w_madison", "Madison", "towers", ["Madison Street climbs gently west, its office towers in a row like dominoes."]), 1040],
  [line("w_jefferson", "Jefferson", "towers", ["Jefferson Street is a ramp street, cars still queued for the freeway that never let them on."]), 1120],
  [line("w_columbia", "Columbia", "towers", ["Columbia Street runs downhill to the river, its gutters a small creek when it rains."]), 1200],
  [line("w_clay", "Clay", "towers", ["Clay Street passes the old parking towers and a park of fountains gone green."]), 1280],
  [line("w_market", "Market", "towers", ["Market Street is the edge of the old downtown, the university's buildings beginning south of it."]), 1360],
];

const westAt = rotated(45.5236, -122.6706, 12);

const WEST: Grid = {
  id: "w",
  avenues: W_AV.map(([l]) => l),
  streets: W_ST.map(([l]) => l),
  at(av, st) {
    const [, west] = W_AV[av]!;
    const [s, south] = W_ST[st]!;
    const a = W_AV[av]![0].key;
    if (south > 0 && (a === "w_9th" || a === "w_13th" || a === "w_14th")) return undefined; // south: Park Blocks, freeway
    if (south < 0 && west <= 580 && south <= -480) return undefined; // the rail yards and Union Station
    if (south < -240 && (a === "w_naito" || a === "w_1st")) return undefined; // the steel bridge ramps
    if (a === "w_park" && south < 0) return undefined; // north of Burnside the Park is Broadway / 8th
    void s;
    return westAt(west, south);
  },
  // North of Burnside and west of Broadway is the Pearl, an area of its own.
  zone: (av, st) => (W_ST[st]![1] < 0 && W_AV[av]![1] > 580 ? "pdx_pearl" : "pdx_downtown"),
  name(av, st) {
    const [a] = W_AV[av]!;
    const [s, south] = W_ST[st]!;
    const q = south < 0 ? "NW" : "SW";
    if (s.key === "w_burnside") return a.key === "w_naito" ? "Naito & Burnside" : `${a.name} & Burnside`;
    if (a.key === "w_naito") return `Naito & ${s.name}`;
    if (a.key === "w_broadway" || a.key === "w_park") return `${q} ${a.name} & ${s.name}`;
    return `${q} ${a.name} & ${s.name}`;
  },
};

// ---- The east side: the Central Eastside and inner Southeast ------------------------------------

const ord = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
const eLon = (n: number) => +(-122.6535 - (12 - n) * 0.00108).toFixed(5);

const E_AV: [Line, number][] = [
  [line("e_water", "Water", "industrial", [
    "Water Avenue runs under the freeway viaducts, concrete pillars marching off in both directions.",
    "Water Avenue's warehouses back onto the river, their loading bays open to the weather.",
  ], { name: "the viaduct pillars", keywords: ["viaduct", "pillars", "freeway", "concrete"], desc: "Grey concrete pillars holding up the dead freeway overhead. Pigeons and swallows nest on the ledges; people shelter underneath." }), -122.6650],
  [line("e_mlk", "MLK", "arterial", [
    "Martin Luther King Jr. Boulevard runs north-south, four lanes, stalled trucks pushed up onto the sidewalks.",
  ]), -122.6615],
  [line("e_grand", "Grand", "arterial", [
    "Grand Avenue is MLK's partner, one way the other way, its old furniture showrooms full of rain.",
  ]), -122.6600],
  [line("e_7th", "7th", "industrial", ["Seventh Avenue passes old print shops and a tile warehouse."]), -122.6582],
  [line("e_9th", "9th", "industrial", ["Ninth Avenue is all loading docks and roll-up doors."]), -122.6565],
  [line("e_11th", "11th", "industrial", ["Eleventh Avenue was a busy brewery block; the smell of old malt still hangs in the brick."]), -122.6547],
  [line("e_12th", "12th", "arterial", ["Twelfth Avenue is a bus street, shelters every few blocks, the overpass at Burnside cracked."]), eLon(12)],
  [line("e_16th", "16th", "homes", ["Sixteenth Avenue is narrow and leafy, old houses close to the street."]), eLon(16)],
  [line("e_20th", "20th", "homes", ["Twentieth Avenue runs straight and long, maples meeting overhead."]), eLon(20)],
  [line("e_26th", "26th", "homes", ["Twenty-Sixth Avenue's houses are deep-porched, most of them lived in again."]), eLon(26)],
  [line("e_28th", "28th", "main", ["Twenty-Eighth Avenue was a restaurant row; its old menus are still taped up in windows."]), eLon(28)],
  [line("e_30th", "30th", "homes", ["Thirtieth Avenue is quiet, the corner houses fenced with old doors and wire."]), eLon(30)],
  [line("e_34th", "34th", "homes", ["Thirty-Fourth Avenue dips toward a little hollow where water pools in winter."]), eLon(34)],
  [line("e_37th", "37th", "homes", ["Thirty-Seventh Avenue runs past old churches and their overgrown lots."]), eLon(37)],
  [line("e_39th", "César Chávez", "arterial", [
    "César Chávez Boulevard, old 39th, is a wide north-south road, its bus stops turned into swap posts.",
  ]), eLon(39)],
  [line("e_43rd", "43rd", "homes", ["Forty-Third Avenue is shady and slow, chickens loose in the street."]), eLon(43)],
  [line("e_50th", "50th", "homes", ["Fiftieth Avenue climbs gently toward Mount Tabor, the volcano's green dome close now."]), eLon(50)],
];

const E_ST: [Line, number][] = [
  [line("e_glisan", "Glisan", "arterial", ["Glisan Street runs east toward the hospitals, the freeway trench just north of it."]), 45.5266],
  [line("e_everett", "Everett", "industrial", ["Everett Street is lined with old produce warehouses."]), 45.5253],
  [line("e_couch", "Couch", "industrial", ["Couch Street is short and cobbled under the Burnside Bridgehead."]), 45.5238],
  [line("e_burnside", "Burnside", "arterial", [
    "Burnside runs east from the bridge, the line between NE and SE, all the way to the mountains, they say.",
  ], { name: "Burnside", keywords: ["burnside", "lanes"], desc: "East Burnside, the line between NE and SE. Long and straight, with the bridge at one end and Mount Hood, faintly, at the other." }), 45.5230],
  [line("e_stark", "Stark", "main", ["Stark Street has a run of old bars, their neon tubes dead in the windows."]), 45.5193],
  [line("e_morrison", "Morrison", "industrial", ["Morrison Street carries the bridge traffic that isn't there any more."]), 45.5172],
  [line("e_belmont", "Belmont", "main", [
    "Belmont Street is an old streetcar main street: low brick shops, apartments above, an old theatre's tower.",
    "Belmont Street's shops have become workshops: a bicycle smith, a seamstress's window, a seed swap.",
  ]), 45.5163],
  [line("e_salmon", "Salmon", "homes", ["Salmon Street is a quiet side street, its curbs edged with herbs."]), 45.5139],
  [line("e_hawthorne", "Hawthorne", "main", [
    "Hawthorne Boulevard was the funky street: vintage shops, record stores, and murals of strange creatures.",
    "Hawthorne Boulevard's storefronts are painted bright, peeled, and painted again.",
  ], { name: "the murals", keywords: ["murals", "mural", "paintings", "creatures"], desc: "Murals on every side wall: octopuses, owls, a giant hand holding a teacup. Some are old; some were painted last month." }), 45.5121],
  [line("e_clay", "Clay", "industrial", ["Clay Street runs between brick warehouses toward the river and the science museum."]), 45.5110],
  [line("e_division", "Division", "main", [
    "Division Street was a food street, all new condos and old taverns; the condos leak, the taverns don't.",
  ]), 45.5048],
  [line("e_clinton", "Clinton", "homes", ["Clinton Street is a bike street, painted bike symbols faded on the asphalt, a little theatre on the corner."]), 45.5031],
];

const EAST: Grid = {
  id: "e",
  avenues: E_AV.map(([l]) => l),
  streets: E_ST.map(([l]) => l),
  at(av, st) {
    const [a, lon] = E_AV[av]!;
    const [s, lat] = E_ST[st]!;
    const west = lon <= eLon(12) + 1e-6; // Central Eastside, up to 12th
    if (a.key === "e_water" && (lat > 45.5231 || lat < 45.5105)) return undefined; // freeway ramps north, river south
    if (west && s.key === "e_clinton") return undefined; // rail yard
    if (west && s.key === "e_division" && a.key !== "e_12th") return undefined;
    if (!west && lat > 45.5231) return undefined; // the freeway trench cuts north of Burnside
    if (!west && s.key === "e_morrison" && lon < eLon(20)) return undefined;
    if (lon < eLon(20) && lon > eLon(13) && (s.key === "e_salmon" || s.key === "e_division")) return undefined; // Ladd's diagonals
    if (lon > eLon(44) && s.key === "e_clinton") return undefined;
    return { lat, lon };
  },
  zone: (av) => (E_AV[av]![1] <= eLon(12) + 1e-6 ? "pdx_eastside" : "pdx_southeast"),
  name(av, st) {
    const [a] = E_AV[av]!;
    const [s, lat] = E_ST[st]!;
    const q = lat > 45.5231 ? "NE" : "SE";
    if (s.key === "e_burnside") return `${a.name} & Burnside`;
    return `${q} ${a.name} & ${s.name}`;
  },
};

// ---- North and Northeast: Mississippi, Williams, Alberta ---------------------------------------

const N_AV: [Line, number][] = [
  [line("n_interstate", "Interstate", "arterial", ["Interstate Avenue ran the yellow line's rails north; they're still there, on a grassy median."]), -122.6817],
  [line("n_mississippi", "Mississippi", "main", [
    "Mississippi Avenue is a short, bright main street of old storefronts, pubs and a hardware co-op.",
  ]), -122.6756],
  [line("n_williams", "Williams", "arterial", ["Williams Avenue was the bike highway, a painted lane as wide as a car."]), -122.6668],
  [line("e_mlk", "MLK", "arterial", ["Martin Luther King Jr. Boulevard runs north, wide and empty, toward the Columbia."]), -122.6616],
  [line("n_7th", "7th", "homes", ["Seventh Avenue is a wide, tree-lined residential street."]), -122.6585],
  [line("n_15th", "15th", "homes", ["Fifteenth Avenue is a bike street, small houses close together."]), eLon(15)],
  [line("n_22nd", "22nd", "homes", ["Twenty-Second Avenue runs past a park with a big old sequoia."]), eLon(22)],
  [line("n_30th", "30th", "main", ["Thirtieth Avenue has a little business strip: a corner bakery, an old bike shop."]), eLon(30)],
  [line("n_42nd", "42nd", "arterial", ["Forty-Second Avenue runs north toward the airport flats."]), eLon(42)],
];

const N_ST: [Line, number][] = [
  [line("n_russell", "Russell", "homes", ["Russell Street runs between the old hospital campus and a few brick storefronts."]), 45.5413],
  [line("n_fremont", "Fremont", "main", ["Fremont Street runs east-west along the top of the bluff, little shops at its corners."]), 45.5484],
  [line("n_skidmore", "Skidmore", "homes", ["Skidmore Street is quiet, tidy, a row of old bungalows with deep porches."]), 45.5541],
  [line("n_prescott", "Prescott", "homes", ["Prescott Street is a bike route, speed bumps and painted bikes."]), 45.5559],
  [line("n_alberta", "Alberta", "main", [
    "Alberta Street is the arts street: every wall painted, every fence hung with something somebody made.",
  ], { name: "the painted walls", keywords: ["walls", "murals", "paintings", "art", "fences"], desc: "Murals, mosaics, a fence of bicycle wheels, a wall of painted plates. Alberta never stopped making things." }), 45.5590],
  [line("n_killingsworth", "Killingsworth", "arterial", ["Killingsworth Street is broad, the community college's buildings along it."]), 45.5626],
];

const NORTH: Grid = {
  id: "n",
  avenues: N_AV.map(([l]) => l),
  streets: N_ST.map(([l]) => l),
  at(av, st) {
    const [a, lon] = N_AV[av]!;
    const [s, lat] = N_ST[st]!;
    if (s.key === "n_russell" && lon > -122.66) return undefined;
    if (a.key === "n_42nd" && lat < 45.55) return undefined;
    return { lat, lon };
  },
  zone: (av) => (N_AV[av]![1] < -122.664 ? "pdx_north" : "pdx_northeast"),
  name(av, st) {
    const [a, lon] = N_AV[av]!;
    const [s] = N_ST[st]!;
    return `${lon < -122.664 ? "N" : "NE"} ${a.name} & ${s.name}`;
  },
};

// ---- Irvington, the Lloyd and Hollywood: north of the Banfield freeway -----------------------

// Avenues that cross the freeway share their keys with the Southeast grid, and those that run on
// north with the North grid, so the grids join up along them.
const NE_AV: [Line, number][] = [
  [line("e_12th", "12th", "arterial", ["Twelfth Avenue crosses the freeway on a cracked overpass, the Lloyd's towers to the west."]), eLon(12)],
  [line("n_15th", "15th", "victorian", ["Fifteenth Avenue is Irvington: big old houses with deep lawns, gone to meadow."]), eLon(15)],
  [line("ne_21st", "21st", "victorian", ["Twenty-First Avenue runs under huge elms between Irvington's grand old houses."]), eLon(21)],
  [line("ne_24th", "24th", "homes", ["Twenty-Fourth Avenue is lined with bungalows and a long run of chestnut trees."]), eLon(24)],
  [line("e_28th", "28th", "homes", ["Twenty-Eighth Avenue crosses the freeway on a narrow bridge, the trench below full of blackberries."]), eLon(28)],
  [line("n_30th", "30th", "homes", ["Thirtieth Avenue is quiet and shady, its gardens fenced against deer."]), eLon(30)],
  [line("ne_33rd", "33rd", "arterial", ["Thirty-Third Avenue is a long north-south road, its old grocery's lot full of carts."]), eLon(33)],
  [line("ne_37th", "37th", "homes", ["Thirty-Seventh Avenue meets Sandy Boulevard at a slant, a wedge of old shops on the point."]), eLon(37)],
  [line("e_39th", "César Chávez", "arterial", ["César Chávez Boulevard crosses the freeway here, the old transit center below it."]), eLon(39)],
  [line("n_42nd", "42nd", "main", ["Forty-Second Avenue is Hollywood's main street, the old movie palace's tower up the block."]), eLon(42)],
  [line("ne_47th", "47th", "homes", ["Forty-Seventh Avenue climbs gently toward Rose City, the golf course's meadows beyond."]), eLon(47)],
];
const NE_ST: [Line, number][] = [
  [line("e_halsey", "Halsey", "arterial", [
    "Halsey Street runs along the top of the freeway trench, the old light-rail line down in it, trains rusting where they stopped.",
  ], { name: "the freeway trench", keywords: ["trench", "freeway", "banfield", "light rail", "trains"], desc: "The freeway sunk in its trench, the light-rail line beside it. Dead trains sit on the rails. Blackberries have taken the slopes." }), 45.5326],
  [line("e_broadway", "Broadway", "main", [
    "Broadway is a long street of little shops, its streetcar-era storefronts lived in again.",
    "Broadway runs east from the Lloyd toward Hollywood, its shop awnings patched with tarps.",
  ]), 45.5348],
  [line("e_tillamook", "Tillamook", "homes", ["Tillamook Street is a bike street, roundabouts at every crossing planted with flowers."]), 45.5378],
];

const IRVINGTON: Grid = {
  id: "ne",
  avenues: NE_AV.map(([l]) => l),
  streets: NE_ST.map(([l]) => l),
  at(av, st) {
    const [a, lon] = NE_AV[av]!;
    const [s, lat] = NE_ST[st]!;
    if (a.key === "e_12th" && s.key === "e_tillamook") return undefined;
    return { lat, lon };
  },
  zone: (av) => (NE_AV[av]![1] < eLon(33) ? "pdx_irvington" : "pdx_northeast"),
  name(av, st) {
    const [a] = NE_AV[av]!;
    const [s] = NE_ST[st]!;
    return `NE ${a.name} & ${s.name}`;
  },
};

// ---- Northwest: Nob Hill and Slabtown ------------------------------------------------------

const nwLon = (n: number) => +(-122.6941 - (n - 21) * 0.0022).toFixed(5);
const NW_AV: [Line, number][] = [
  [line("w_18th", "18th", "victorian", ["Eighteenth Avenue runs along the freeway's edge, old row houses facing it."]), nwLon(18)],
  [line("w_19th", "19th", "victorian", ["Nineteenth Avenue is lined with tall Victorians, gingerbread trim rotting gently."]), nwLon(19)],
  [line("w_20th", "20th", "victorian", ["Twentieth Avenue is steep-roofed and shady, its old apartment courts full of herbs."]), nwLon(20)],
  [line("w_21st", "21st", "main", [
    "Twenty-First Avenue was a restaurant street; the patios are gardens now and the bars are bars again.",
  ]), nwLon(21)],
  [line("w_22nd", "22nd", "victorian", ["Twenty-Second Avenue is a short quiet street of painted houses."]), nwLon(22)],
  [line("w_23rd", "23rd", "main", [
    "Twenty-Third Avenue, 'Trendy-Third', is all little shops in old houses: their porches are stalls again.",
  ]), nwLon(23)],
  [line("w_24th", "24th", "victorian", ["Twenty-Fourth Avenue climbs toward the hills, the houses getting bigger."]), nwLon(24)],
  [line("w_25th", "25th", "victorian", ["Twenty-Fifth Avenue runs up against the forest; you can hear the woods from here."]), nwLon(25)],
];
const NW_ROWS = ["Burnside", "Couch", "Davis", "Everett", "Flanders", "Glisan", "Hoyt", "Irving", "Johnson", "Kearney", "Lovejoy", "Marshall", "Northrup", "Overton", "Pettygrove", "Quimby", "Raleigh", "Savier", "Thurman"];
const NW_KEEP = new Set(["Burnside", "Couch", "Everett", "Glisan", "Irving", "Johnson", "Kearney", "Lovejoy", "Marshall", "Northrup", "Overton", "Pettygrove", "Quimby", "Raleigh", "Savier", "Thurman"]);
const NW_ST: [Line, number][] = NW_ROWS.map((n, k) => [n, k] as const).filter(([n]) => NW_KEEP.has(n)).map(([n, k]) => [
  line(`w_${n.toLowerCase()}`, n, n === "Thurman" || n === "Savier" ? "industrial" : "victorian", [
    n === "Burnside" ? "Burnside climbs west here toward the hills and the forest." :
    n === "Thurman" ? "Thurman Street runs to the forest's edge and the old bridge over Balch Creek." :
    k > 12 ? `${n} Street is Slabtown: old mill-workers' cottages, small and close.` :
    `${n} Street runs between old houses split into flats, each with its own little garden.`,
  ]),
  +(45.5226 + k * 0.00076).toFixed(5),
]);
// Pearl rows carry their own text; NW shares their keys (w_glisan etc.) so the two grids join across the freeway.

const NORTHWEST: Grid = {
  id: "nw",
  avenues: NW_AV.map(([l]) => l),
  streets: NW_ST.map(([l]) => l),
  at(av, st) {
    const [a, lon] = NW_AV[av]!;
    const [s, lat] = NW_ST[st]!;
    if ((a.key === "w_18th" || a.key === "w_19th") && lat > 45.5317) return undefined; // freeway and industry
    void s;
    return { lat, lon };
  },
  zone: () => "pdx_northwest",
  name(av, st) {
    const [a] = NW_AV[av]!;
    const [s] = NW_ST[st]!;
    if (s.name === "Burnside") return `${a.name} & Burnside`;
    return `NW ${a.name} & ${s.name}`;
  },
};

// ---------------------------------------------------------------------------
// What's on the corners

export interface Bit { text: string; scenery?: Scenery }

const sc = (name: string, keywords: string[], desc: string): Scenery => ({ name, keywords, desc });

/** Buildings by the feel of the street. "{corner}" becomes a compass corner. */
const BUILDINGS: Record<Flavour, Bit[]> = {
  towers: [
    { text: "On the {corner} corner a bank tower rises, its lobby full of leaves.", scenery: sc("the bank tower", ["tower", "bank", "lobby"], "Twenty storeys of granite and glass. The lobby's marble floor is drifted with leaves, and the elevators stand open on empty shafts.") },
    { text: "A parking garage fills the {corner} corner, a ramp spiralling up into the dark.", scenery: sc("the parking garage", ["garage", "ramp", "parking"], "Six concrete levels of dead cars, nose to tail. Something lives on the top deck: you can see its smoke.") },
    { text: "The {corner} corner is a department store, its revolving door frozen half-turned.", scenery: sc("the department store", ["store", "department", "revolving door", "door"], "A grand old store, five floors of it. The revolving door is stuck; people climb through the broken display windows instead.") },
    { text: "A hotel stands on the {corner} corner, its awning in tatters.", scenery: sc("the hotel", ["hotel", "awning"], "An old hotel, its name in brass letters. Curtains hang from a few windows, and one window on the third floor has a candle in it some nights.") },
    { text: "A little plaza sits on the {corner} corner: benches, a sculpture of bent steel, and a pool of rainwater.", scenery: sc("the steel sculpture", ["sculpture", "steel", "benches", "pool"], "A twist of rusted steel that meant something to somebody. Rainwater pools at its foot; birds drink there.") },
    { text: "On the {corner} corner, the ground floor of an office block has been walled off with doors laid sideways.", scenery: sc("the walled-off lobby", ["lobby", "doors", "office"], "Old office doors stacked and wired together into a wall. Through the gaps: a dark lobby, a ring of chairs, the ash of a fire.") },
    { text: "A skybridge crosses the street overhead, between two blocks of offices.", scenery: sc("the skybridge", ["skybridge", "bridge", "walkway"], "A glass tube between two buildings, two floors up. Most of the glass is gone; somebody has strung a hammock across it.") },
  ],
  transit: [
    { text: "A glass bus shelter stands on the {corner} corner, its route maps sun-faded to white.", scenery: sc("the bus shelter", ["shelter", "bus", "glass"], "Glass and steel, with a bench and a faded screen that once told you when the next bus was coming. It still says 4 MIN.") },
    { text: "A light-rail stop runs along the {corner} side: a platform, a ticket machine, a stopped clock.", scenery: sc("the light-rail platform", ["platform", "stop", "ticket machine", "clock"], "A low platform with a ticket machine, its coin slot pried out long ago. The clock above stopped at 4:12.") },
    { text: "A dead train sits on the rails here, two cars long, doors open.", scenery: sc("the dead train", ["train", "cars", "car", "light rail"], "A light-rail train, stopped where the power died. Its seats have been taken out; its floor is someone's dry place to sleep. The steel sides give good cover.") },
  ],
  oldtown: [
    { text: "A red brick building with a cast-iron front stands on the {corner} corner, its upper windows arched.", scenery: sc("the cast-iron front", ["front", "brick", "building", "windows"], "Iron columns and arched windows from the 1880s. The ground floor is a workshop now; you can hear a hammer.") },
    { text: "On the {corner} corner, a dim old bar still has its neon dragon, unlit.", scenery: sc("the neon dragon", ["dragon", "neon", "bar"], "A long green neon dragon over a bar door. The glass tubes are intact. One day someone will have the power to light it.") },
    { text: "A shuttered noodle house sits on the {corner} corner, red lanterns faded to pink.", scenery: sc("the red lanterns", ["lanterns", "lantern", "noodle house"], "Paper lanterns, rain-faded, strung across the front of a closed restaurant. The menu painted on the window promises duck.") },
    { text: "A grate in the {corner} sidewalk opens on the dark: the old shanghai tunnels run under here, they say.", scenery: sc("the sidewalk grate", ["grate", "tunnels", "glass"], "A rusty grate with small purple glass prisms set in the sidewalk beside it, skylights for basements below. Cold air breathes up.") },
    { text: "A boarded single-room hotel fills the {corner} corner, five floors of small windows.", scenery: sc("the old hotel", ["hotel", "windows"], "A narrow old hotel for working men, built a century and more ago. Plants grow on the fire escape.") },
  ],
  lofts: [
    { text: "A brick warehouse turned lofts stands on the {corner} corner, its loading dock now a terrace of pots.", scenery: sc("the loft building", ["lofts", "warehouse", "terrace", "pots"], "Five storeys of brick with big steel-framed windows. Tomatoes and beans climb strings on the dock.") },
    { text: "A glass condo tower stands on the {corner} corner, its lower floors gutted, its upper ones curtained.", scenery: sc("the condo tower", ["condo", "tower", "glass"], "Glass and green steel, twelve floors. The lower two are open to the weather; higher up, curtains and laundry say people live there.") },
    { text: "On the {corner} corner, an old gallery's white walls are covered in charcoal drawings.", scenery: sc("the gallery", ["gallery", "drawings", "charcoal", "walls"], "A white room with track lights that don't work. The walls are covered, floor to ceiling, in charcoal: faces, mostly. The names of the dead, some of them.") },
    { text: "A pocket park fills the {corner} corner, its fountain dry and its lawn a vegetable patch.", scenery: sc("the pocket park", ["park", "fountain", "patch", "vegetables"], "A little square of green. Kale, chard and onions where the lawn was, around a dry fountain. A hand-painted card asks you to take only what you'll eat today.") },
    { text: "A brewery's old copper tanks show through the {corner} corner's windows.", scenery: sc("the copper tanks", ["tanks", "copper", "brewery"], "Big copper brew kettles behind glass, green with age. One has been cleaned up. Something is brewing in it again.") },
  ],
  industrial: [
    { text: "A warehouse with roll-up doors takes the {corner} corner, one door rolled up a foot.", scenery: sc("the warehouse", ["warehouse", "doors", "roll-up"], "A long corrugated-steel warehouse. One roll-up door is jammed a foot open. It's dark inside and smells of oil.") },
    { text: "Semi-trailers are parked nose to tail on the {corner} side, a wall of rust.", scenery: sc("the semi-trailers", ["trailers", "trailer", "semis", "trucks"], "Three dead semi-trailers in a row. One is padlocked; one has been opened and emptied; one has a stovepipe sticking out of its roof. Heavy steel to hide behind.") },
    { text: "On the {corner} corner, an old machine shop's yard is full of lathes left out in the rain.", scenery: sc("the machine shop yard", ["yard", "machinery", "lathes", "machine shop"], "Lathes and drill presses dragged out and abandoned. Rusted, but people still come to strip them for parts. They'd stop a bullet.") },
    { text: "Rail tracks cross the street here at a slant, with a dead freight car beside them.", scenery: sc("the freight car", ["freight car", "boxcar", "car", "tracks"], "A boxcar with its door half open, faded spray-paint tags on its sides. Inside, straw and a ring of stones for a fire.") },
    { text: "A furniture warehouse fills the {corner} corner, sofas stacked to the ceiling behind glass.", scenery: sc("the furniture warehouse", ["furniture", "sofas", "showroom"], "Sofas, lamps and beds behind smashed plate glass. Half the city's beds came from here.") },
  ],
  main: [
    { text: "On the {corner} corner, a corner store's windows are full of jars and a hand-lettered price card.", scenery: sc("the corner store", ["store", "jars", "card", "windows"], "Pickles, honey, dried beans, rendered fat, all in jars. The card in the window says what it's trading for this week: candles, salt, nails.") },
    { text: "An old movie theatre's vertical name rises over the {corner} corner.", scenery: sc("the theatre", ["theatre", "theater", "movie"], "A small old cinema, its tall name in tin letters running up the front. The doors are chained, but somebody runs films some nights on a hand-cranked projector, they say.") },
    { text: "A row of food carts sits rusting on the {corner} corner, their awnings rotted, one of them still smoking.", scenery: sc("the food carts", ["carts", "food carts", "awnings"], "Old food trucks parked in a horseshoe. Most are dead; one has a chimney, a grill and a line of people with bowls on good days.") },
    { text: "A bicycle shop on the {corner} corner has bikes hung by the dozen from its ceiling.", scenery: sc("the bicycle shop", ["bicycle", "bikes", "bike shop", "shop"], "A bike shop, still working. Bikes hang from hooks; parts are sorted into cans. Bikes are how Portland gets around again.") },
    { text: "On the {corner} corner, a pub's door stands open, and the smell of woodsmoke drifts out.", scenery: sc("the pub", ["pub", "tavern", "bar"], "A low wooden pub with a fire going. Somebody's always inside. The beer is thin and the stories are long.") },
    { text: "A record store's window on the {corner} corner is stacked with sleeves, sun-bleached.", scenery: sc("the record store", ["records", "record store", "sleeves"], "Vinyl, by the thousand. There's a wind-up gramophone in the back that still plays.") },
    { text: "An old bank on the {corner} corner is a library now, people reading on its steps.", scenery: sc("the old bank", ["bank", "library", "steps", "books"], "Columns, steps, a heavy door propped with a brick. Inside, shelves of salvaged books; the vault is the rare-books room.") },
  ],
  homes: [
    { text: "Bungalows line both sides, porches deep, a few with smoke from the chimney.", scenery: sc("the bungalows", ["bungalows", "houses", "porches", "chimney"], "Craftsman bungalows a century old, low and wide. Some are lived in, some are stripped, some are gardens on a foundation.") },
    { text: "On the {corner} corner, a house has been turned into a chicken yard, fence and all.", scenery: sc("the chicken yard", ["chickens", "coop", "fence", "yard"], "A whole lot fenced with old doors. Chickens everywhere. A rooster considers you from the porch rail.") },
    { text: "An old church on the {corner} corner has its doors open, and the pews are full of drying beans.", scenery: sc("the church", ["church", "pews", "beans", "steeple"], "A wooden church with a short steeple. Inside, the pews are racks for drying beans, seed corn and herbs.") },
    { text: "A little free library box stands on a post at the {corner} corner, crammed full.", scenery: sc("the little library", ["library", "box", "books", "post"], "A box on a post with a glass door, full of paperbacks swollen with damp. Take one, leave one. People still do.") },
    { text: "The {corner} corner's yard is all apple trees, gnarled and heavy.", scenery: sc("the apple trees", ["apple trees", "trees", "apples", "orchard"], "A dozen old apple trees, half wild. In autumn the street smells of cider.") },
    { text: "A street-corner shelter of old doors and corrugated plastic stands on the {corner} corner.", scenery: sc("the shelter", ["shelter", "doors", "plastic"], "Somebody's little shelter, open-fronted, with a bench and a shelf. A place to sit out the rain.") },
    { text: "Cars still sit at the curb, flat-tyred and mossy, as they were left.", scenery: sc("the parked cars", ["cars", "car", "curb"], "A row of parked cars, green with moss, their windows fogged from inside. Good cover in a fight.") },
  ],
  victorian: [
    { text: "A tall Victorian stands on the {corner} corner, its turret leaning.", scenery: sc("the Victorian house", ["house", "victorian", "turret"], "Three storeys of wood and fancy trim, painted once in five colours. The turret leans, but people live in it.") },
    { text: "A courtyard apartment opens off the {corner} corner, its garden gone wild.", scenery: sc("the courtyard", ["courtyard", "apartments", "garden"], "A U of old apartments around a garden. The garden has won: roses, blackberries and a fig tree taller than the roof.") },
    { text: "A corner market on the {corner} corner has its awning rolled out and bins of apples under it.", scenery: sc("the corner market", ["market", "awning", "bins", "apples"], "An old corner grocery, open again. Apples, potatoes and greens in wooden bins, prices chalked on slate.") },
    { text: "On the {corner} corner, a big leaf maple has cracked the sidewalk wide open.", scenery: sc("the maple", ["maple", "tree", "sidewalk", "roots"], "An old bigleaf maple, its roots heaving up slabs of sidewalk. Moss and ferns grow along its limbs.") },
  ],
  arterial: [
    { text: "Cars sit abandoned across the lanes here, doors open, rusted to the same brown.", scenery: sc("the abandoned cars", ["cars", "car", "lanes"], "A jam of cars, stopped where they were left. Some have been pushed aside; some have people's things in them. Good cover.") },
    { text: "A gas station takes the {corner} corner, its canopy sagging over dry nozzles.", scenery: sc("the gas station", ["gas station", "canopy", "nozzles", "station"], "A gas station canopy over dry nozzles. The tanks underneath were pumped dry by hand in the first winter.") },
    { text: "A traffic light hangs dead over the crossing, swaying on its cable.", scenery: sc("the traffic light", ["traffic light", "light", "cable"], "A dead traffic light on a sagging cable. Somebody has hung a bundle of feathers from it.") },
    { text: "A concrete barricade blocks half the street, painted with the date someone put it there.", scenery: sc("the barricade", ["barricade", "jersey barrier", "concrete"], "Concrete barriers dragged into a half-wall across the lanes. Chips and pocks show it's been shot at. Good cover.") },
  ],
};

const DRINK = (text: string) => [{ verbs: ["drink"], label: "Drink from the hydrant", text, room: "{name} drinks a cupful from the hydrant.", thirst: 20 }];
const hydrant = (text: string, keywords: string[], desc: string, drink: string): Bit =>
  ({ text, scenery: { name: "the fire hydrant", keywords: ["hydrant", "fire hydrant", ...keywords], desc, actions: DRINK(drink) } });

/** Every hydrant gives the same drink. They needn't all have the same cup. */
const HYDRANTS: Bit[] = [
  hydrant("A fire hydrant has been opened with a wrench and capped again; a cup hangs from it on a string.", ["cup", "string"],
    "A yellow hydrant, its cap loosened by somebody with a big wrench. There's still a little pressure in the old mains: rainwater from the reservoirs, mostly. A tin cup hangs on a string.", "You crack the cap and catch a cupful. Rusty-tasting, but cold."),
  hydrant("A fire hydrant drips steadily into a stone dog bowl.", ["bowl", "dog bowl", "drip"],
    "A stubby red hydrant that has never quite shut. The bowl under it says REX, and brims over into the gutter.", "You hold your hands under the drip until they fill. It takes a minute, and it's worth it."),
  hydrant("A length of garden hose runs from a fire hydrant to a row of buckets.", ["hose", "buckets", "bucket"],
    "A green hydrant with a hose clamped on where the fire hose went. There's a clip on the end to shut it off, and five buckets waiting their turn.", "You take the clip off the hose and drink from the end of it. It tastes of rubber and then of nothing at all."),
  hydrant("Somebody has painted a fire hydrant with a face, a blue coat and brass buttons.", ["face", "buttons", "coat"],
    "It's a small stout admiral. His hat is the cap, and it turns. His paint's been touched up where hands have worn it.", "You take the admiral's hat off and drink. He bears it well."),
  hydrant("A brass kitchen tap has been fitted to the side of a fire hydrant.", ["tap", "faucet", "kitchen tap"],
    "It's a neat job: a brass tap, a bushing, a lot of white tape. SHUT ME, says a tag on the handle, and somebody always has.", "You turn the tap, drink from your palm and turn it off again. It's hard, cold water, with a bit of iron in it."),
  hydrant("Ferns have grown up all round a leaking fire hydrant, thick as a hedge.", ["ferns", "fern", "leak"],
    "You have to part the ferns to see it: a silver hydrant, weeping from one seam. Nothing for a block around is as green.", "You reach through the ferns and catch the leak in your hand, a few mouthfuls. It's very cold."),
  hydrant("A wrench hangs on a chain from a fire hydrant, for anybody who needs a drink.", ["wrench", "chain"],
    "Yellow paint, a square nut on top rounded off by use, and a wrench as long as your arm. QUARTER TURN, NO MORE is stamped on a tin tag.", "You give it a quarter turn and no more, and drink what comes. It coughs a little rust at you first."),
  hydrant("A row of jam jars stands upside down along the curb beside a fire hydrant.", ["jars", "jam jars", "jar"],
    "The hydrant's cap comes off by hand. There are six jars, rinsed, and nobody seems to have gone off with one.", "You fill a jar at the hydrant, drink it, rinse it and put it back where it was."),
];
const HYDRANT = HYDRANTS[0]!;

/** Small things, any corner. */
const DETAILS: Bit[] = [
  { text: "A storm drain gurgles at the curb." },
  { text: "Moss softens every edge, and ferns grow from the gutters." },
  { text: "Blackberry canes have taken a vacant lot nearby, heavy with fruit in late summer." },
  { text: "A bike frame is chained to a pole, every useful part long gone." },
  { text: "Chalk arrows on the pavement point the way somebody went." },
  { text: "Pigeons crowd a ledge overhead." },
  { text: "A crow watches from a wire." },
  { text: "Rain drips from every awning." },
  { text: "Wild fennel grows waist-high in the cracks, smelling of liquorice." },
  { text: "A shopping cart lies on its side in the gutter." },
  { text: "Somebody has planted potatoes in a strip of dirt along the curb." },
  { text: "The crosswalk's white stripes have almost worn away." },
  HYDRANT,
  { text: "Two dead streetlamps lean toward each other like they're talking." },
  { text: "Paper lanterns of wax-paper and wire hang from a tree, burned out." },
];

const FINDS: Record<Flavour, Finds> = {
  towers: { easy: ["paper", "rag", "scrap"], medium: ["water_bottle", "crackers", "matches", "wire"], hard: ["lighter", "bandage"] },
  transit: { easy: ["paper", "scrap"], medium: ["wire", "water_bottle", "crackers"], hard: ["lighter"] },
  oldtown: { easy: ["rag", "scrap", "paper"], medium: ["matches", "canned_soup", "rope"], hard: ["bandage"] },
  lofts: { easy: ["rag", "paper"], medium: ["canned_food", "water_bottle", "rope"], hard: ["lighter"] },
  industrial: { easy: ["scrap", "wire", "rag"], medium: ["pipe", "oil_can", "rope"], hard: ["crowbar"] },
  main: { easy: ["paper", "rag"], medium: ["canned_soup", "crackers", "matches"], hard: ["bandage", "lighter"] },
  homes: { easy: ["rag", "firewood"], medium: ["canned_food", "matches", "rope"], hard: ["bandage"] },
  victorian: { easy: ["rag", "firewood", "paper"], medium: ["canned_peaches", "matches"], hard: ["lighter"] },
  arterial: { easy: ["scrap", "rag"], medium: ["water_bottle", "oil_can", "wire"], hard: ["crowbar"] },
};

const SKY: Record<string, string> = {
  pdx_downtown: "Dark towers on every side. East, over the river, the bridges; west, the forested hills.",
  pdx_eastside: "Downtown's towers stand across the river to the west, and the freeway viaducts loom overhead.",
  pdx_southeast: "Low roofs and tall trees. Mount Tabor's green hump rises to the east; downtown is a cluster of towers to the west.",
  pdx_north: "The Fremont Bridge's white arch to the south, the cranes of the port to the west.",
  pdx_northeast: "Flat streets and big trees. To the east, Mount Hood, when the clouds allow.",
  pdx_pearl: "Brick lofts and glass towers. The Fremont Bridge's arch fills the sky to the north; the West Hills rise to the west.",
  pdx_irvington: "Big trees and big old houses. Downtown's towers to the southwest, across the river; Mount Hood to the east, sometimes.",
  pdx_northwest: "The forested West Hills rise close above the roofs; the Fremont Bridge arches to the north.",
};

// ---------------------------------------------------------------------------
// Building the corners

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
const pick = <T>(xs: T[], h: number, salt: number): T => xs[(h >>> salt) % xs.length]!;

const CORNERS: Direction[] = ["northeast", "northwest", "southeast", "southwest"];

interface Corner { def: AreaDef; av: Line; st: Line; building: Bit; quadrant: Direction; hash: number }

function slug(s: string) {
  return s.replace(/^[nesw]+_/, "").replace(/[^a-z0-9]+/g, "_");
}

/** Everything there is to say about a street, in this grid. */
function linesOf(g: Grid, l: Line): string[] {
  const rows = g.id === "nw" && g.streets.includes(l) && l.name !== "Burnside" ? (l.lines[0]!.includes("Slabtown") || l.name === "Thurman" ? SLABTOWN_ROWS : NORTHWEST_ROWS) : [];
  return [...l.lines, ...(STREET_LINES[`${g.id}:${l.key}`] ?? []), ...rows.map((x) => x.replace("{st}", l.name))];
}

/**
 * The line for one place along a street. Neighbours always differ, and so do the ones the street
 * opens with (every third place), until they've all been used.
 */
const along = (lines: string[], place: number, shift = 0): string => lines[(Math.floor(place / 3) + (place % 3) + shift) % lines.length]!;

/**
 * Hands out wordings so that they're spread evenly over the city instead of falling as they may:
 * a fresh one each time the same thing comes up, all of them once before any of them twice.
 */
class Deal {
  private used = new Map<string, number>();
  private count(key: string): number {
    const n = this.used.get(key) ?? 0;
    this.used.set(key, n + 1);
    return n;
  }
  /** `turn` keeps two sets of wordings for the same building from always pairing up the same way. */
  next<T>(key: string, xs: readonly T[], turn = 0): T {
    const n = this.count(key);
    return xs[(n + turn * Math.floor(n / xs.length)) % xs.length]!;
  }
  private told = new Map<string, Set<string>>();
  /** The wording used least so far that isn't already up on a corner next to this one. */
  apart(key: string, xs: readonly string[], grid: string, ai: number, si: number): string {
    const near = [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => this.told.get(`${grid}:${ai + a}:${si + b}`)));
    const free = xs.filter((x) => !near.some((t) => t?.has(x)));
    const uses = (x: string) => this.used.get(`${key}:${x}`) ?? 0;
    const x = (free.length ? free : [...xs]).reduce((a, b) => (uses(b) < uses(a) ? b : a));
    this.count(`${key}:${x}`);
    const here = `${grid}:${ai}:${si}`;
    this.told.set(here, (this.told.get(here) ?? new Set()).add(x));
    return x;
  }
  /** Whichever has been used least so far, from any mixture of lists. */
  rarest(xs: Bit[], h: number): Bit {
    const uses = (x: Bit) => this.used.get(`bit:${x.text}`) ?? 0;
    const least = Math.min(...xs.map(uses)), free = xs.filter((x) => uses(x) === least);
    const x = free[h % free.length]!;
    this.count(`bit:${x.text}`);
    return x;
  }
}

function makeCorner(g: Grid, ai: number, si: number, deal: Deal): Corner | undefined {
  const at = g.at(ai, si);
  if (!at) return undefined;
  const av = g.avenues[ai]!, st = g.streets[si]!;
  const id = `pdx_x_${g.id}_${slug(av.key)}_${slug(st.key)}`;
  const zone = g.zone(ai, si);
  const name = g.name(ai, si);
  const h = hash(id);
  // The busier street sets the buildings.
  const rank: Flavour[] = ["towers", "transit", "main", "oldtown", "lofts", "industrial", "arterial", "victorian", "homes"];
  const feel = rank.indexOf(av.feel) <= rank.indexOf(st.feel) ? av.feel : st.feel;
  let b1 = pick(BUILDINGS[feel], h, 0);
  // Where the main feature is something you can't go into, a building you can often stands instead.
  const more = MORE_BUILDINGS[feel];
  if (more && !(b1.scenery && INTERIORS[b1.scenery.name]) && (h >>> 27) % 4 !== 0) b1 = pick(more, h, 19);
  const other = BUILDINGS[av.feel === feel ? st.feel : av.feel];
  let b2 = pick(other, h, 5);
  if (b2 === b1) b2 = pick(BUILDINGS[feel], h + 1, 0);
  // The same building seen again isn't told in the same words.
  const seen = (x: Scenery): Scenery => LOOKS[x.name] ? { ...x, desc: deal.apart(`look:${x.name}`, [x.desc, ...LOOKS[x.name]!], g.id, ai, si) } : x;
  const looked = (b: Bit): Bit => (b.scenery ? { ...b, scenery: seen(b.scenery) } : b);
  const twice = b2 === b1;
  b1 = looked(b1);
  b2 = twice ? b1 : looked(b2);
  // What there is to use stays where it is; the rest is only colour, and dealt out evenly.
  const kept = pick(DETAILS, h, 9);
  const detail = kept === HYDRANT ? deal.next("hydrant", HYDRANTS) : kept.scenery ? kept : deal.rarest([...DETAILS.filter((x) => !x.scenery), ...DETAILS_BY_FEEL[feel], ...(DETAILS_BY_ZONE[zone] ?? [])], h);
  const c1 = pick(CORNERS, h, 13);
  const c2 = CORNERS[(CORNERS.indexOf(c1) + 1 + ((h >>> 17) % 3)) % 4]!;
  const say = (bit: Bit, corner: Direction) => deal.apart(bit.scenery?.name ?? bit.text, [bit.text, ...(BUILDING_LINES[bit.scenery?.name ?? ""] ?? [])], g.id, ai, si).replace("{corner}", corner);
  // Corner by corner, the avenue, the street and the building take turns to come first: the first
  // sentence is all somebody walking in for the first time reads, so a walk doesn't repeat itself.
  const lead = (ai + si) % 3;
  const avenue = along(linesOf(g, av), si + (ai % 3)), street = along(linesOf(g, st), ai + (si % 3) + 2, si * 3);
  const building = say(b1, c1);
  const parts = [
    ...(lead === 0 ? [avenue, street, building] : lead === 1 ? [street, building, avenue] : [building, avenue, street]),
    b2 !== b1 ? say(b2, c2) : "",
    detail.text,
  ].filter(Boolean);
  const scenery: Scenery[] = [];
  for (const s of [b1.scenery, b2 !== b1 ? b2.scenery : undefined, av.scenery, st.scenery, detail.scenery]) {
    if (s && !scenery.some((x) => x.name === s.name)) scenery.push(s === av.scenery || s === st.scenery ? seen(s) : s);
  }
  scenery.push({ name: "the street names", keywords: ["street names", "names", "corner", "crossing", "streets"], desc: `The old green street-name blades are still up on their pole: ${name.replace(" & ", " and ")}.` });
  // A few corners have company: mostly animals and passers-by, scattered by the hash.
  const roll = (h >>> 21) % 20;
  const spawns = roll === 0 ? [{ template: "rat_swarm", max: 1, respawnMinutes: 120 }]
    : roll === 1 ? [{ template: "feral_dog", max: 1, respawnMinutes: 180 }]
    : roll === 2 ? [{ template: "scavenger", max: 1, respawnMinutes: 120 }]
    : roll === 3 ? [{ template: "survivor", max: 1, respawnMinutes: 120 }]
    : roll === 4 && (feel === "homes" || feel === "victorian") ? [{ template: "raccoon", max: 1, respawnMinutes: 240 }]
    : roll === 5 && (feel === "homes" || feel === "main") ? [{ template: "feral_chicken", max: 2, respawnMinutes: 240 }]
    : undefined;
  const hub = HUBS[id];
  if (hub) { parts.push(hub.text); scenery.unshift(hub.scenery); }
  const def: AreaDef = {
    id, name, desc: parts.join(" "), ...(hub ? { safe: true } : {}), outdoor: true, zone, region: PDX_REGION, coords: at, source: "grid:portland",
    place: id, exits: [], scenery, finds: FINDS[feel],
    views: {
      view: deal.next(`sky:${zone}`, [SKY[zone] ?? SKY.pdx_downtown!, ...(MORE_SKY[SKY[zone] ? zone : "pdx_downtown"] ?? [])]),
      ground: deal.next(`ground:${feel}`, GROUND[feel]),
    },
    tags: ["street"],
    ...(spawns ? { spawns } : {}),
  };
  return { def, av, st, building: b1, quadrant: c1, hash: h };
}

/** Corners that are the heart of their area: safe ground, somewhere to meet. */
const HUBS: Record<string, { text: string; scenery: Scenery }> = {
  pdx_x_w_10th_johnson: {
    text: "Jamison Square opens off the corner: a stepped stone fountain that floods and drains like a tide pool, where the Pearl's people meet, trade and keep the peace.",
    scenery: { name: "Jamison Square", keywords: ["jamison", "square", "fountain", "steps", "tide pool"], desc: "A plaza of stone steps that a fountain once flooded and drained like a tide. Rain does it now. Stalls stand on the steps on market days, and the Pearl's watch keeps the square a place nobody fights.",
      actions: [{ verbs: ["drink"], label: "Drink from the fountain pool", text: "You scoop up rainwater from the fountain's top step. Clean enough.", thirst: 20 }] },
  },
  pdx_x_ne_21st_broadway: {
    text: "A big old church on the corner has become Irvington's commons, its lawn a market and its hall open to anyone who keeps the peace.",
    scenery: { name: "Irvington commons", keywords: ["commons", "church", "lawn", "hall", "market"], desc: "A brick church and its lawn. Stalls on the grass, a hall inside with long tables and a stove, and a rule painted over the door: NO WEAPONS DRAWN." },
  },
};

const COMPASS: Direction[] = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
const OPP: Record<string, Direction> = { north: "south", south: "north", east: "west", west: "east", northeast: "southwest", southwest: "northeast", northwest: "southeast", southeast: "northwest" };

const off = (deg: number, d: Direction) => Math.abs(((deg - COMPASS.indexOf(d) * 45 + 540) % 360) - 180);

function dirsFor(deg: number): Direction[] {
  const i = Math.round(deg / 45) % 8;
  const lean = deg / 45 - Math.round(deg / 45) >= 0 ? 1 : -1;
  return [COMPASS[i]!, COMPASS[(i + lean + 8) % 8]!, COMPASS[(i - lean + 8) % 8]!];
}

/** Link a to b two ways, choosing a free compass direction close to the real bearing. */
function link(a: AreaDef, b: AreaDef, descAB: string, descBA: string, extra: Partial<Exit> = {}): boolean {
  if (a.exits.some((x) => x.to === b.id) || b.exits.some((x) => x.to === a.id)) return false;
  const deg = bearing(a.coords!, b.coords!);
  // Within a block, which way the door faces is a matter of taste; further off, stay near the real bearing.
  const near = distanceM(a.coords!, b.coords!) < 150;
  const order = near ? [...COMPASS].sort((p, q) => off(deg, p) - off(deg, q)) : dirsFor(deg);
  for (const d of order) {
    const back = OPP[d]!;
    if (a.exits.some((x) => x.dir === d) || b.exits.some((x) => x.dir === back)) continue;
    a.exits.push({ dir: d, to: b.id, desc: descAB, ...extra });
    b.exits.push({ dir: back, to: a.id, desc: descBA, ...extra });
    return true;
  }
  return false;
}

const GRIDS = [WEST, EAST, NORTH, IRVINGTON, NORTHWEST];

/** How far apart two corners on the same street can be and still be linked (a long block, a gap). */
const STREET_LINK_M = 1800;
/** How near a landmark has to be to its nearest corner to be joined to it. */
const LANDMARK_M = 400;

/** Open-air places that are reached by a stair from somewhere, but stand on the street themselves. */
const ON_THE_STREET = ["pdx_skidmore"];

/** Reject distant corners cheaply before trigonometry/allocation. The generous latitude/longitude
 * bounds enclose the search circle across Portland; exact distances and stable tie order are unchanged.
 */
function nearCorners(corners: Corner[], at: Coordinates, metres: number): { c: Corner; d: number }[] {
  const lat = metres / 110_000, lon = lat / Math.cos((Math.abs(at.lat) + lat) * Math.PI / 180);
  const near: { c: Corner; d: number }[] = [];
  for (const c of corners) {
    const coords = c.def.coords!;
    if (Math.abs(coords.lat - at.lat) > lat || Math.abs(coords.lon - at.lon) > lon) continue;
    const d = distanceM(at, coords);
    if (d <= metres) near.push({ c, d });
  }
  return near.sort((a, b) => a.d - b.d);
}

/**
 * Build every corner, link them along their streets, and join the hand-built landmarks to their
 * nearest corners. Returns the new rooms; the landmark rooms passed in get exits added in place
 * (pass copies).
 */
export function buildStreets(landmarks: AreaDef[]): AreaDef[] {
  const corners: Corner[] = [];
  const deal = new Deal();
  const cornerIds = new Set<string>();
  for (const g of GRIDS) {
    for (let ai = 0; ai < g.avenues.length; ai++) {
      for (let si = 0; si < g.streets.length; si++) {
        const c = makeCorner(g, ai, si, deal);
        if (c && !cornerIds.has(c.def.id)) { corners.push(c); cornerIds.add(c.def.id); }
      }
    }
  }
  // Along each street and avenue: link each corner to the next one along.
  const byKey = new Map<string, { c: Corner; along: "av" | "st" }[]>();
  for (const c of corners) {
    for (const [k, along] of [[c.av.key, "av"], [c.st.key, "st"]] as const) {
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k)!.push({ c, along });
    }
  }
  for (const [, list] of byKey) {
    const along = list[0]!.along;
    // Avenues run north-south: order by latitude; streets east-west: by longitude.
    list.sort((p, q) => (along === "av" ? p.c.def.coords!.lat - q.c.def.coords!.lat : p.c.def.coords!.lon - q.c.def.coords!.lon));
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1]!.c, b = list[i]!.c;
      const d = distanceM(a.def.coords!, b.def.coords!);
      if (d > STREET_LINK_M) continue;
      const via = along === "av" ? a.av.name : a.st.name;
      const long = d > 500 ? `, a long walk` : "";
      link(a.def, b.def, `along ${via} to ${b.def.name}${long}`, `along ${via} to ${a.def.name}${long}`);
    }
  }
  // Landmarks: their front door opens on the nearest corner.
  // Rooms inside or under something (a shop floor, a cellar, a rooftop) aren't on the street.
  const inner = new Set<string>();
  for (const a of landmarks) {
    // A room tagged "entrance" opens on the street even if its only ways so far are in and up.
    const street = a.exits.some((x) => COMPASS.includes(x.dir)) || !!a.tags?.includes("entrance");
    if (!street) inner.add(a.id);
    // Below or above a street-level room: a cellar, a tunnel, a rooftop.
    for (const x of a.exits) if (x.dir === "in" || (street && a.outdoor && (x.dir === "down" || x.dir === "up"))) inner.add(x.to);
  }
  for (const id of ON_THE_STREET) inner.delete(id);
  const join = (lm: AreaDef) => {
    if (!lm.coords || inner.has(lm.id) || !lm.id.startsWith("pdx_")) return;
    const near = nearCorners(corners, lm.coords, LANDMARK_M);
    let linked = 0;
    for (const { c } of near) {
      if (linked >= 2) break;
      if (link(lm, c.def, `out to ${c.def.name}`, `toward ${lm.name}`)) {
        linked++;
        const dir = c.def.exits.find((x) => x.to === lm.id)!.dir;
        c.def.desc += ` ${lm.name} is just ${dir === "north" || dir === "south" || dir === "east" || dir === "west" ? `to the ${dir}` : dir}.`;
      }
    }
  };
  // The first landmarks, then the corner buildings, then the newer landmarks (tagged "entrance"),
  // so that adding a landmark never takes the doorway of a building somebody may be standing in.
  const entrance = (a: AreaDef) => !!a.tags?.includes("entrance");
  for (const lm of landmarks) if (!entrance(lm)) join(lm);
  const defs = corners.map((c) => c.def);
  seedPlaces(defs.map((d) => ({ id: d.id, name: d.name, kind: "corner" })));
  const buildings = buildBuildings(corners, deal);
  for (const lm of landmarks) if (entrance(lm)) join(lm);
  hiddenLanes(corners, buildings);
  backWays(corners, buildings);
  return [...defs, ...buildings];
}

// ---------------------------------------------------------------------------
// Buildings you can go into

const Q: Record<string, string> = { northeast: "ne", northwest: "nw", southeast: "se", southwest: "sw" };
const BEARING: Record<string, number> = { northeast: 45, southeast: 135, southwest: 225, northwest: 315 };

function offset(c: { lat: number; lon: number }, deg: number, m: number) {
  const r = (deg * Math.PI) / 180;
  return { lat: +(c.lat + (m * Math.cos(r)) / M_LAT).toFixed(5), lon: +(c.lon + (m * Math.sin(r)) / mLon(c.lat)).toFixed(5) };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** How many corners get a building you can enter (out of 20). */
const BUILDING_ODDS = 9;

/**
 * Turn the main building on some corners into a place of its own: the sidewalk out front, the
 * inside, upstairs for taller buildings, and a way out the back to another corner, so a building
 * is a shortcut through the block and never a dead end.
 */
function buildBuildings(corners: Corner[], deal: Deal): AreaDef[] {
  const out: AreaDef[] = [];
  const seeds: { id: string; name: string; kind: PlaceKind }[] = [];
  for (const c of corners) {
    const inner = c.building.scenery && INTERIORS[c.building.scenery.name];
    if (!inner || (c.hash >>> 25) % 20 >= BUILDING_ODDS) continue;
    const q = c.quadrant, back = OPP[q]!;
    const corner = c.def;
    if (corner.exits.some((x) => x.dir === q)) continue;
    const id = `${corner.id}_${Q[q]}`;
    const at = corner.coords!;
    const title = inner.title;
    const what = c.building.scenery!.name;
    const told = (part: keyof Wordings, desc: string, turn: number) => deal.next(`${what}:${part}`, [desc, ...(WORDINGS[what]?.[part] ?? [])], turn);
    const where = corner.name;
    const room = (suffix: string, spec: RoomSpec, outdoor: boolean, coords: { lat: number; lon: number }, extra: Partial<AreaDef> = {}): AreaDef => ({
      id: `${id}${suffix}`, name: `${spec.name}, ${where}`, desc: spec.desc, outdoor, zone: corner.zone, region: PDX_REGION, coords,
      source: "grid:portland", place: id, exits: [], scenery: [...spec.scenery], finds: spec.finds ?? corner.finds,
      ...(outdoor ? {} : { environment: { building: inner.building, treeCover: 0 } }),
      ...extra,
    });
    const frontAt = offset(at, BEARING[q]!, 30);
    const front = room("", { name: `Outside ${title}`, desc: `${told("front", inner.front, 0)} The corner of ${where} is just ${back}.`, scenery: c.building.scenery ? [c.building.scenery] : [] }, true, frontAt, { finds: corner.finds });
    const uses = LIVED_IN.has(what) ? USES.filter((x) => !x.empty) : USES;
    const use = inner.inside.outdoor ? USES[0]! : deal.next(uses === USES ? "use" : "use:lived in", uses);
    const stashKey = "stash";
    const prize = inner.stash.give[(c.hash >>> 11) % inner.stash.give.length]!;
    const inside = room("_in", { ...inner.inside, desc: [told("inside", inner.inside.desc, 1), use.text].filter(Boolean).join(" ") }, !!inner.inside.outdoor, frontAt);
    if (use.scenery) inside.scenery!.push(use.scenery);
    inside.scenery!.push({
      name: inner.stash.name, keywords: inner.stash.keywords, desc: inner.stash.desc,
      states: [{ when: `${stashKey}=empty`, desc: `${cap(inner.stash.name)}: searched already, nothing left worth having.` }],
      actions: [{ verbs: ["search", "rummage"], label: `Search ${inner.stash.name}`, when: `!${stashKey}=empty`, once: "area",
        set: { [stashKey]: "empty" }, give: { template: prize }, text: `You go through ${inner.stash.name} carefully, and find something worth keeping.`, room: `{name} searches ${inner.stash.name}.` }],
    });
    const kind = inner.building.kind;
    const behind = kind === "residential" ? "home" : kind === "industrial" ? "work" : "city";
    const bspec = deal.next(`back:${behind}`, [...BACKS[behind]!, ...MORE_BACKS[behind]!]);
    const note = deal.next("back note", BACK_NOTES);
    const backRoom = room("_back", { ...bspec, name: `${bspec.name} behind ${title}`, desc: [bspec.desc, note.text].filter(Boolean).join(" "), scenery: [...bspec.scenery, ...(note.scenery ? [note.scenery] : [])] }, true, offset(at, BEARING[q]!, 60), { finds: corner.finds });
    front.exits.push({ dir: back, to: corner.id, desc: `back to the corner of ${where}` }, { dir: "in", to: inside.id, desc: `into ${title}` });
    corner.exits.push({ dir: q, to: front.id, desc: `to ${title}` });
    inside.exits.push({ dir: "out", to: front.id, desc: "out the front" }, { dir: q, to: backRoom.id, desc: "through to the back" });
    backRoom.exits.push({ dir: back, to: inside.id, desc: `back inside ${title}` });
    const rooms = [front, inside, backRoom];
    if (inner.tall) rooms.push(...floorsOf(inner, c, inside, room, frontAt, told, deal));
    else if (inner.up) {
      const up = room("_up", { ...inner.up, desc: told("up", inner.up.desc, 2) }, !!inner.up.outdoor, frontAt);
      inside.exits.push({ dir: "up", to: up.id, desc: "upstairs" });
      up.exits.push({ dir: "down", to: inside.id, desc: "back down" });
      rooms.push(up);
    }
    // Out the back: on to the nearest other corner.
    const others = nearCorners(corners, backRoom.coords!, 320).filter(x => x.c !== c && x.d < 320);
    for (const { c: o } of others) {
      if (link(backRoom, o.def, `through to ${o.def.name}`, `through a gap to the back of ${title}`)) break;
    }
    out.push(...rooms);
    seeds.push({ id, name: `${cap(title)} at ${where}`, kind: inner.kind });
  }
  seedPlaces(seeds);
  return out;
}

/** About one back yard in this many has a hidden lane out of it. */
const LANE_ODDS = 7;
const LANES = [
  ["a gap behind the dumpsters, along a fence, out", "a gap in the fence, behind the dumpsters"],
  ["a cut through a collapsed garage, out", "a cut through a fallen-in garage"],
  ["over a low wall and down a weedy passage, out", "a weedy passage, and over a low wall"],
  ["a plank across the rooftops of the sheds, down", "a plank over the shed roofs"],
  ["a crawl under a fallen billboard and on", "a crawl under a fallen billboard"],
  ["a path worn through somebody's old garden, on", "a path through an old garden"],
];

/**
 * A few back yards have a second way out that nobody uses: a gap in a fence, a cut through a
 * garage, a plank over the sheds. Hidden, so found by searching or by looking down from up high.
 * Runs after everything else on the grid and only adds, so no room or way that exists moves.
 */
function hiddenLanes(corners: Corner[], rooms: AreaDef[]): void {
  for (const r of rooms) {
    if (!r.id.endsWith("_back") || !r.outdoor) continue;
    const h = hash(`lane:${r.id}`);
    if (h % LANE_ODDS !== 0) continue;
    const near = nearCorners(corners, r.coords!, 400)
      .filter(({ c: o, d }) => d < 400 && !r.exits.some(x => x.to === o.def.id) && o.def.id !== r.place?.replace(/_(ne|nw|se|sw)$/, ""));
    const [there, here] = LANES[(h >>> 5) % LANES.length]!;
    for (const { c: o } of near) {
      if (link(r, o.def, `${there} to ${o.def.name}`, `${here}, to ${r.name}`, { kind: "trail", hidden: { dc: 12 + ((h >>> 9) % 3) } })) break;
    }
  }
}

/** How far a back yard at the edge of the grid will reach for a corner, when none was close. */
const BACK_WAY_M = 900;

/**
 * A back yard at the edge of the grid that found no corner close enough to lead on to: give it
 * the nearest one further off, so going through a building never means coming back out the front.
 * Runs last and only adds.
 */
function backWays(corners: Corner[], rooms: AreaDef[]): void {
  for (const r of rooms) {
    if (!r.id.endsWith("_back") || r.exits.some((x) => !x.hidden && x.to.startsWith("pdx_x_") && !x.to.startsWith(r.place ?? "-"))) continue;
    const near = nearCorners(corners, r.coords!, BACK_WAY_M)
      .filter(({ c: o, d }) => d < BACK_WAY_M && !r.exits.some(x => x.to === o.def.id));
    for (const { c: o } of near) {
      if (link(r, o.def, `on through the yards to ${o.def.name}`, `through the yards to ${r.name}`)) break;
    }
  }
}

type MakeRoom = (suffix: string, spec: RoomSpec, outdoor: boolean, coords: { lat: number; lon: number }, extra?: Partial<AreaDef>) => AreaDef;

/** What a window shows, by how high it is. */
function windowView(level: number, deal: Deal): Scenery {
  const height = level <= 3 ? "low" : level <= 10 ? "middle" : "high";
  return { name: "the windows", keywords: ["windows", "window", "view", "glass"], desc: deal.next(`view:${height}`, VIEWS[height]) };
}

/**
 * The upper floors of a tall building: a few floors to stop at on the way up (the first keeps the
 * "_up" id that shorter buildings use), then the roof. Each floor is named by its number, has
 * windows, and is one of the building's rooms, so a fire or a lookout can treat it as such.
 */
function floorsOf(inner: (typeof INTERIORS)[string], c: Corner, inside: AreaDef, room: MakeRoom, at: { lat: number; lon: number }, told: (part: keyof Wordings, desc: string, turn: number) => string, deal: Deal): AreaDef[] {
  const t = inner.tall!;
  const floors = [...t.floors, ...(FLOORS[c.building.scenery!.name] ?? [])];
  const storeys = t.min + ((c.hash >>> 5) % (t.max - t.min + 1));
  const stops = Math.min(4, storeys - 1);
  const levels = Array.from({ length: stops }, (_, i) => (stops === 1 ? storeys : Math.round(2 + ((storeys - 2) * i) / (stops - 1))));
  const label = cap(inner.title.replace(/^the /, ""));
  const out: AreaDef[] = [];
  let below = inside;
  levels.forEach((level, i) => {
    const spec = i === 0 && inner.up ? { ...inner.up, desc: told("up", inner.up.desc, 2) } : deal.next(`floor:${inner.title}`, floors);
    const r = room(i === 0 ? "_up" : `_f${level}`, { ...spec, name: `${label}, ${ord(level)} floor`, scenery: [...spec.scenery, windowView(level, deal)] }, false, at, { tags: ["floor"] });
    below.exits.push({ dir: "up", to: r.id, desc: i === 0 ? "up the stairs" : `up the stairs to the ${ord(level)} floor` });
    r.exits.push({ dir: "down", to: below.id, desc: "down the stairs" });
    out.push(r);
    below = r;
  });
  const roof = room("_roof", { ...t.roof, name: `${label} roof, above the ${ord(storeys)} floor` }, true, at, { tags: ["roof"] });
  const top = told("roof", t.roof.desc, 1);
  roof.desc = /whole city|roofs/.test(top) ? top : `${top} ${storeys > 10 ? "From up here you can see the whole city." : "From up here you can see over the neighborhood's roofs."}`;
  below.exits.push({ dir: "up", to: roof.id, desc: "up to the roof" });
  roof.exits.push({ dir: "down", to: below.id, desc: "back inside" });
  out.push(roof);
  return out;
}
