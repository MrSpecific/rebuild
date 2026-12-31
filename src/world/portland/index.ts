// Portland, Oregon: twelve regions built from real places, reimagined years after the Collapse.
//
//   Downtown & Old Town   Pioneer Courthouse Square, Powell's, Chinatown, Union Station, the market under the Burnside Bridge
//   The Eastside          OMSI and the submarine, the Esplanade, the warehouses, the Rose Quarter, Tilikum Crossing, Mount Tabor
//   The West Hills        Rose Garden, Japanese Garden, the zoo and its deep station, Pittock Mansion, Forest Park
//   Oaks Bottom & Sellwood  The Springwater trail, the heron refuge, Oaks Park's floating roller rink, Ross Island
//   North Portland        Mississippi and Alberta, the Fremont Bridge and its arch, Swan Island, St. Johns, Kelley Point
//   Southeast             Hawthorne and the Bagdad, Ladd's Addition, Laurelhurst, Crystal Springs, Reed's canyon and library
//   Northwest             NW 23rd and its clinic, Montgomery Park and its roof garden, Lower Macleay
//   The Columbia          Vanport's floodplain, the slough, the airport and its tower, the floating homes, the Interstate Bridge
//   Southwest Hills       The Marquam Trail, Council Crest and its towers, Multnomah Village, Tryon Creek
//   Northeast             The Hollywood District and its movie palace, the Grotto and its cliff garden
//   Sauvie Island         The farm co-op, its bridge, and Sturgeon Lake's elk
//   Linnton               The mill town under Forest Park, and the fuel tank farm the Rust Gang holds
//   (and Providence Park, the Peculiarium, the raceway, Smith and Bybee Wetlands, Lone Fir Cemetery, Kenton and its forge, St. Johns town center, in their zones)
//
// They connect by real routes: the Burnside, Steel and Tilikum bridges, a rope ferry, the MAX tunnel,
// the Springwater Corridor and the long walks up the hills. See util.ts for how the data was made.

import type { AreaDef, Zone } from "../../engine/types";
import { DOWNTOWN } from "./downtown";
import { EASTSIDE } from "./eastside";
import { HILLS } from "./hills";
import { NORTH } from "./north";
import { PLOTS } from "../../engine/quests";
import { registerPortlandContent } from "./npcs";
import { PORTLAND_PLOTS } from "./storylines";
import { PEARL } from "./pearl";
import { OAKS } from "./river";
import { SOUTHEAST } from "./southeast";
import { NORTHWEST } from "./northwest";
import { COLUMBIA } from "./columbia";
import { SOUTHWEST } from "./southwest";
import { NEIGHBOURHOODS, NORTHEAST, SAUVIE_ISLAND } from "./outer";
import { FRONTIER } from "./frontier";
import { buildStreets } from "./streets";
import { LANDMARK_AREAS, LANDMARK_CHARACTERS, LANDMARK_QUESTS, LANDMARK_TEMPLATES } from "./landmarks";
import { CHARACTERS } from "../../engine/characters";
import { QUESTS } from "../../engine/quests";
import { TEMPLATES } from "../../engine/content";

// Portland's animals (coyote, elk, heron), its organisers and their quests.
registerPortlandContent();
// The landmarks inside the street grids (landmarks.ts): their people, quests and dialogue.
for (const [id, t] of Object.entries(LANDMARK_TEMPLATES)) if (!TEMPLATES[id]) TEMPLATES[id] = t;
for (const [id, q] of Object.entries(LANDMARK_QUESTS)) if (!QUESTS[id]) QUESTS[id] = q;
for (const [id, c] of Object.entries(LANDMARK_CHARACTERS)) if (!CHARACTERS[id]) CHARACTERS[id] = c;

export { PDX_CENTER, PDX_REGION } from "./util";

/** The hand-built places (copied: joining them to the street grid adds exits). */
const LANDMARKS: AreaDef[] = [...DOWNTOWN, ...PEARL, ...EASTSIDE, ...HILLS, ...OAKS, ...NORTH, ...SOUTHEAST, ...NORTHWEST, ...COLUMBIA, ...SOUTHWEST, ...NORTHEAST, ...SAUVIE_ISLAND, ...NEIGHBOURHOODS, ...FRONTIER, ...LANDMARK_AREAS]
  .map((a) => ({ ...a, exits: [...a.exits] }));

/** Every street corner of the gridded neighbourhoods, each a place of its own (streets.ts). */
export const PORTLAND_CORNERS: AreaDef[] = [];

export const PORTLAND_AREAS: AreaDef[] = [];

let initialized = false;
/** Street generation belongs to world initialization, not Worker module evaluation. */
export function initializePortland(): void {
  if (initialized) return;
  PORTLAND_CORNERS.push(...buildStreets(LANDMARKS));
  PORTLAND_AREAS.push(...LANDMARKS, ...PORTLAND_CORNERS);
  initialized = true;
}

export const PORTLAND_ZONES: Zone[] = [
  {
    id: "pdx_pearl", name: "Portland: The Pearl", hub: "pdx_x_w_10th_johnson", coords: { lat: 45.5292, lon: -122.6818 },
    desc: "Brick warehouses turned lofts and glass towers north of Burnside. Its people meet at Jamison Square, garden on the rooftops and brew in the old brewery blocks.",
  },
  {
    id: "pdx_irvington", name: "Portland: Irvington and the Lloyd", hub: "pdx_x_ne_21st_broadway", coords: { lat: 45.5348, lon: -122.6445 },
    desc: "Grand old houses under huge elms, north of the sunken freeway. Broadway's little shops, the dead Lloyd towers to the west, and a church lawn that's become the neighbourhood's commons.",
  },
  {
    id: "pdx_downtown", name: "Portland: Downtown", hub: "pdx_pioneer_square", coords: { lat: 45.5189, lon: -122.6793 },
    desc: "A tent city on the bricks of Pioneer Courthouse Square, among dead towers. Powell's books, Old Town's tunnels and a daily market under the Burnside Bridge.",
  },
  {
    id: "pdx_eastside", name: "Portland: The Eastside", hub: "pdx_omsi", coords: { lat: 45.5084, lon: -122.6655 },
    desc: "A science museum turned workshop guild, with a submarine at the dock. Warehouses, the Rust Gang's arena, and Mount Tabor's clean water an hour east.",
  },
  {
    id: "pdx_hills", name: "Portland: The West Hills", hub: "pdx_rose_garden", coords: { lat: 45.519, lon: -122.7056 },
    desc: "A commune in the Rose Garden, above the city. Forest, gardens, an emptied zoo, the deepest station in America and a mansion someone won't share.",
  },
  {
    id: "pdx_oaks", name: "Portland: Oaks Bottom & Sellwood", hub: "pdx_oaks_park", coords: { lat: 45.4722, lon: -122.6614 },
    desc: "An old amusement park by the river, its people living in a roller rink with a floating floor. Herons, wetlands, a canoe to Ross Island. Quiet and green.",
  },
  {
    id: "pdx_north", name: "Portland: North", hub: "pdx_mississippi", coords: { lat: 45.55, lon: -122.6755 },
    desc: "A market street of food carts and a music hall. Murals on Alberta, a shipyard full of steel, the gothic St. Johns Bridge, and elk where the rivers meet.",
  },
  {
    id: "pdx_southeast", name: "Portland: Southeast", hub: "pdx_hawthorne_blvd", coords: { lat: 45.512, lon: -122.63 },
    desc: "A barricaded boulevard of bungalows and a bike-powered movie palace. Rose gardens, duck ponds, spring water and a college library that still teaches.",
  },
  {
    id: "pdx_northwest", name: "Portland: Northwest", hub: "pdx_nw_23rd", coords: { lat: 45.5285, lon: -122.6985 }, environment: { terrain: "urban", biome: "temperate_forest", treeCover: 0.35, buildingDensity: 0.6, elevationM: 40 },
    desc: "Victorian houses under bottle-lanterns, a street clinic, a warehouse with a garden on its roof, and the forest's edge at Lower Macleay.",
  },
  {
    id: "pdx_columbia", name: "Portland: The Columbia", hub: "pdx_houseboats", coords: { lat: 45.614, lon: -122.685 }, environment: { terrain: "wetlands", biome: "wetland", treeCover: 0.2, buildingDensity: 0.15, waterCover: 0.45, elevationM: 6 },
    desc: "Floating homes on the big river, the militia wall on the Interstate Bridge, Vanport's lost city, beaver sloughs and an airport with one light still on.",
  },
  {
    id: "pdx_southwest", name: "Portland: Southwest Hills", hub: "pdx_multnomah_village", coords: { lat: 45.467, lon: -122.712 }, environment: { terrain: "hills", biome: "temperate_forest", treeCover: 0.65, buildingDensity: 0.2, elevationM: 180 },
    desc: "A small-town main street with a fire bell and a crier, the city's highest summit and its radio masts, and a bear in Tryon Creek.",
  },
  {
    id: "pdx_northeast", name: "Portland: Northeast", hub: "pdx_hollywood", coords: { lat: 45.535, lon: -122.621 }, environment: { terrain: "urban", biome: "temperate_forest", treeCover: 0.3, buildingDensity: 0.55, elevationM: 60 },
    desc: "A barter market under the freeway by a 1926 movie palace, and out along Sandy, the Grotto: a cave shrine, a cliff garden, and quiet.",
  },
  {
    id: "pdx_sauvie", name: "Portland: Sauvie Island", hub: "pdx_sauvie_farms", coords: { lat: 45.648, lon: -122.805 }, environment: { terrain: "plains", biome: "grassland", treeCover: 0.15, buildingDensity: 0.03, waterCover: 0.35, elevationM: 5 },
    desc: "The farm island that feeds North Portland: berry fields, orchards, a red barn with a bell, and elk at Sturgeon Lake.",
  },
  {
    id: "pdx_linnton", name: "Portland: Linnton", hub: "pdx_linnton", coords: { lat: 45.596, lon: -122.783 },
    environment: { terrain: "hills", biome: "temperate_forest", treeCover: 0.6, buildingDensity: 0.2, waterCover: 0.2, elevationM: 15 },
    desc: "A mill town between the highway, the river and Forest Park's steep wall, and south of it the fuel tank farm, where Rust Gang riflemen hold the catwalks.",
  },
];

// Portland's own stories are talked about in Portland.
for (const id of Object.keys(PORTLAND_PLOTS)) {
  PLOTS[id]!.zones ??= PORTLAND_ZONES.map((z) => z.id);
  PLOTS[id]!.region ??= "pacific_northwest";
}
