// Portland, Oregon: four regions built from real places, reimagined years after the Collapse.
//
//   Downtown & Old Town   Pioneer Courthouse Square, Powell's, Chinatown, Union Station, the market under the Burnside Bridge
//   The Eastside          OMSI and the submarine, the Esplanade, the warehouses, the Rose Quarter, Tilikum Crossing, Mount Tabor
//   The West Hills        Rose Garden, Japanese Garden, the zoo and its deep station, Pittock Mansion, Forest Park
//   Oaks Bottom & Sellwood  The Springwater trail, the heron refuge, Oaks Park's floating roller rink, Ross Island
//   North Portland        Mississippi and Alberta, the Fremont Bridge and its arch, Swan Island, St. Johns, Kelley Point
//   Southeast             Hawthorne and the Bagdad, Ladd's Addition, Laurelhurst, Crystal Springs, Reed's canyon and library
//
// They connect by real routes: the Burnside, Steel and Tilikum bridges, a rope ferry, the MAX tunnel,
// the Springwater Corridor and the long walks up the hills. See util.ts for how the data was made.

import type { AreaDef, Zone } from "../../engine/types";
import { DOWNTOWN } from "./downtown";
import { EASTSIDE } from "./eastside";
import { HILLS } from "./hills";
import { NORTH } from "./north";
import { registerPortlandContent } from "./npcs";
import { PEARL } from "./pearl";
import { OAKS } from "./river";
import { SOUTHEAST } from "./southeast";

// Portland's animals (coyote, elk, heron), its organisers and their quests.
registerPortlandContent();

export { PDX_CENTER, PDX_REGION } from "./util";

export const PORTLAND_AREAS: AreaDef[] = [...DOWNTOWN, ...PEARL, ...EASTSIDE, ...HILLS, ...OAKS, ...NORTH, ...SOUTHEAST];

export const PORTLAND_ZONES: Zone[] = [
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
];
