// The coast and Sauvie Island: the ways between the rooms in rooms.ts and sauvie.ts, and the ways in
// from Portland and Washington. Joined by joinWay (north/ways.ts): compass by bearing, hours by
// distance. Highways are "road" (cars and wagons), beach walks and headland paths "trail" (feet,
// horses, motorbikes), crossings "boat".

import { type NorthWay } from "../north/ways";

const w = (a: string, b: string, there: string, back: string, more: Partial<NorthWay> = {}): NorthWay => ({ a, b, there, back, ...more });
const road = (a: string, b: string, there: string, back: string, more: Partial<NorthWay> = {}) => w(a, b, there, back, { kind: "road", ...more });
const trail = (a: string, b: string, there: string, back: string, more: Partial<NorthWay> = {}) => w(a, b, there, back, { kind: "trail", ...more });
const boat = (a: string, b: string, there: string, back: string, more: Partial<NorthWay> = {}) => w(a, b, there, back, { kind: "boat", ...more });
const door = (a: string, b: string, there: string, back: string, dir: NorthWay["dir"] = "in") => w(a, b, there, back, { kind: "door", dir });
const stair = (a: string, b: string, there: string, back: string) => w(a, b, there, back, { kind: "climb", dir: "up" });

export const SAUVIE_WAYS: NorthWay[] = [
  road("pdx_sauvie_farms", "pdx_sauvie_stables", "west along Sauvie Island Road to the stables", "east along the road to the farms"),
  road("pdx_sauvie_stables", "pdx_sauvie_houseboats", "down to the channel and the houseboats", "up from the channel to the stables"),
  road("pdx_sauvie_houseboats", "pdx_sauvie_bridge", "along the channel to the bridge", "along the channel to the houseboats"),
  road("pdx_sauvie_stables", "pdx_sauvie_gilbert", "north up Sauvie Island Road, miles of flat farmland, to the Gilbert River", "south down Sauvie Island Road to the stables"),
  road("pdx_sauvie_gilbert", "pdx_sauvie_oak_island", "east along Oak Island Road", "west along the road to the Gilbert River"),
  trail("pdx_sauvie_oak_island", "pdx_sauvie_lake", "along the lake shore to the south end of Sturgeon Lake", "along the lake shore to Oak Island"),
  road("pdx_sauvie_lake", "pdx_sauvie_reeder", "east to Reeder Road on the Columbia dike", "west off the dike to Sturgeon Lake"),
  road("pdx_sauvie_farms", "pdx_sauvie_reeder", "north up Reeder Road along the Columbia", "south down Reeder Road to the farms"),
  road("pdx_sauvie_reeder", "pdx_sauvie_collins", "north along the dike to Collins Beach", "south along the dike"),
  road("pdx_sauvie_collins", "pdx_sauvie_walton", "north to the end of the road at Walton Beach", "south along Reeder Road to Collins Beach"),
  trail("pdx_sauvie_walton", "pdx_sauvie_warrior_rock", "north on the trail through the cottonwoods to Warrior Rock", "south on the trail to Walton Beach"),
  trail("pdx_sauvie_warrior_rock", "pdx_sauvie_gilbert", "south-west across the wildlife area on the hunters' track to the Gilbert River", "north across the wildlife area to Warrior Rock"),
  boat("pdx_sauvie_gilbert", "pdx_sauvie_houseboats", "by boat down the Multnomah Channel to the houseboats", "by boat up the channel to the Gilbert River"),
];

export const COAST_WAYS: NorthWay[] = [
  // ---- Highway 30 and the lower Columbia ----
  road("or_clatskanie", "or_westport", "west along Highway 30 to Westport", "east along Highway 30 to Clatskanie"),
  boat("or_westport", "wa_puget_island", "across the side channel on the cable barge to Puget Island", "across the channel on the cable barge to Westport"),
  road("wa_puget_island", "wa_cathlamet", "north over the bridge into Cathlamet", "south over the bridge onto Puget Island"),
  road("or_westport", "or_knappa", "west along Highway 30 through the sloughs", "east along Highway 30 to Westport"),
  road("or_knappa", "or_tongue_point", "west along the highway to Tongue Point", "east along the highway to Knappa"),
  road("or_tongue_point", "or_astoria_waterfront", "west along the river into Astoria", "east along the river to Tongue Point"),
  trail("or_tongue_point", "or_lightship", "along the riverwalk to the lightship", "east along the riverwalk to Tongue Point"),
  w("or_lightship", "or_astoria_waterfront", "along the riverwalk to the waterfront", "east along the riverwalk to the lightship"),
  door("or_astoria_waterfront", "or_astoria_cannery", "out along the pier into the cannery", "back along the pier to the riverwalk"),
  road("or_astoria_waterfront", "or_astoria_column", "up the steep streets to Coxcomb Hill", "down the steep streets to the waterfront"),
  road("or_astoria_column", "or_lightship", "down the east side of the hill to the river", "up the hill to the Column"),
  stair("or_astoria_column", "or_astoria_column_top", "up the spiral stair inside the Column", "down the spiral stair"),
  road("or_astoria_waterfront", "or_megler_bridge", "onto the Astoria-Megler Bridge", "down off the bridge into Astoria"),
  road("or_megler_bridge", "wa_chinook", "across the river to the Washington shore and Chinook", "back across the bridge to Astoria"),
  road("wa_chinook", "wa_ilwaco", "west round Baker Bay to Ilwaco", "east round the bay to Chinook"),
  road("wa_ilwaco", "wa_cape_disappointment", "out to the headland", "back into Ilwaco"),
  stair("wa_cape_disappointment", "wa_cape_light", "up the ladder inside the lighthouse", "down the ladder"),
  road("wa_ilwaco", "wa_long_beach", "north up the peninsula to Long Beach", "south down the peninsula to Ilwaco"),
  trail("wa_cape_disappointment", "wa_long_beach", "north along Benson Beach and the sand to Long Beach", "south along the beach to the cape"),
  road("wa_chinook", "wa_cathlamet", "east on Highway 4 through Naselle and the hills to Cathlamet", "west on Highway 4 through the hills to Chinook"),
  boat("or_astoria_waterfront", "wa_ilwaco", "by fishing boat down the river to Ilwaco", "by fishing boat up the river to Astoria"),
  road("or_astoria_waterfront", "or_warrenton", "south-west over the Youngs Bay bridge to Warrenton", "over the Youngs Bay bridge to Astoria"),
  road("or_warrenton", "or_air_station", "east to the airfield", "west to Warrenton"),
  road("or_air_station", "or_fort_clatsop", "south down the road to Fort Clatsop", "north up the road to the airfield"),
  road("or_warrenton", "or_fort_stevens", "west out to Fort Stevens and the jetty", "back into Warrenton"),
  boat("or_fort_stevens", "wa_cape_disappointment", "across the bar by boat, if you dare, to Cape Disappointment", "across the bar by boat to Fort Stevens"),
  road("or_warrenton", "or_gearhart", "south down Highway 101 to Gearhart", "north up Highway 101 to Warrenton"),
  trail("or_fort_clatsop", "or_seaside", "south on the Fort to Sea trail, through the forest and the dunes, to Seaside", "north on the Fort to Sea trail to Fort Clatsop"),

  // ---- The north coast and the Coast Range ----
  road("or_banks", "or_elsie", "west up the Sunset Highway into the Coast Range", "east down the Sunset Highway to Banks"),
  road("or_banks", "or_wilson_river", "south-west on Highway 6 into the Tillamook Forest", "north-east on Highway 6 to Banks"),
  road("or_elsie", "or_jewell", "north on Highway 103 to Jewell Meadows", "south on Highway 103 to the Sunset Highway"),
  road("or_jewell", "or_astoria_waterfront", "north on Highway 202 through the hills to Astoria", "south-east on Highway 202 into the hills"),
  road("or_elsie", "or_seaside", "west on the Sunset Highway to the sea at Seaside", "east up the Sunset Highway into the mountains"),
  road("or_elsie", "or_wheeler", "south-west on Highway 53 down the Nehalem valley to Wheeler", "north-east on Highway 53 up the Nehalem valley"),
  road("or_wilson_river", "or_tillamook", "west down the Wilson River to Tillamook", "east up the Wilson River road"),
  road("or_gearhart", "or_seaside", "south to Seaside", "north to Gearhart"),
  road("or_seaside", "or_cannon_beach", "south on Highway 101 to Cannon Beach", "north on Highway 101 to Seaside"),
  trail("or_seaside", "or_tillamook_head", "south up the trail over Tillamook Head", "north down the trail to Seaside"),
  trail("or_tillamook_head", "or_ecola", "south along the headland to Ecola Point", "north into the forest over Tillamook Head"),
  road("or_ecola", "or_cannon_beach", "down the park road to Cannon Beach", "up the park road to Ecola"),
  trail("or_cannon_beach", "or_haystack_pools", "down the beach to Haystack Rock", "up the beach into town"),
  trail("or_haystack_pools", "or_arch_cape", "south along the sand at low tide, round the points, to Arch Cape", "north along the sand at low tide to Haystack Rock", { extra: { tide: { station: "9437540", belowM: 0.55 } } }),
  road("or_cannon_beach", "or_arch_cape", "south on Highway 101 to Arch Cape", "north on Highway 101 to Cannon Beach"),
  road("or_arch_cape", "or_neahkahnie", "south through the tunnel and along the cliffs to Neahkahnie", "north along the cliffs to Arch Cape"),
  w("or_neahkahnie", "or_neahkahnie_summit", "up the switchbacks to the summit", "down the switchbacks to the road", { kind: "trail", dir: "up" }),
  road("or_neahkahnie", "or_manzanita", "down into Manzanita", "up onto the mountain road"),
  road("or_manzanita", "or_wheeler", "round Nehalem Bay to Wheeler", "round the bay to Manzanita"),
  road("or_wheeler", "or_rockaway", "south along the bay and the coast to Rockaway Beach", "north to Wheeler"),
  road("or_rockaway", "or_garibaldi", "south to Garibaldi", "north to Rockaway Beach"),
  road("or_garibaldi", "or_tillamook", "round the bay to Tillamook", "north round the bay to Garibaldi"),
  door("or_tillamook", "or_creamery", "north up the highway and into the creamery", "out and back into town"),
  w("or_tillamook", "or_hangar_b", "south past the airfield and in under Hangar B's great doors", "out of the hangar and back into town", { kind: "door" }),
  road("or_tillamook", "or_cape_meares", "west round the bay on the Three Capes road to Cape Meares", "east round the bay to Tillamook"),
  road("or_cape_meares", "or_netarts", "south to Oceanside and Netarts", "north to Cape Meares"),
  road("or_netarts", "or_pacific_city", "south on the Three Capes road to Pacific City", "north on the Three Capes road to Netarts"),
  road("or_tillamook", "or_pacific_city", "south on Highway 101 through the dairy valleys to Pacific City", "north on Highway 101 to Tillamook"),
  boat("or_garibaldi", "or_cape_meares", "across Tillamook Bay by boat to the Bayocean spit and Cape Meares", "across the bay by boat to Garibaldi"),

  // ---- The central coast ----
  road("or_pacific_city", "or_neskowin", "south on Highway 101 to Neskowin", "north on Highway 101 to Pacific City"),
  road("or_pacific_city", "or_van_duzer", "east on Highway 22 over the hills to the Van Duzer corridor", "west on Highway 22 to Pacific City"),
  road("or_neskowin", "or_lincoln_city", "south over Cascade Head to Lincoln City", "north over Cascade Head to Neskowin"),
  road("or_lincoln_city", "or_van_duzer", "east on Highway 18 into the forest", "west on Highway 18 to Lincoln City"),
  road("or_lincoln_city", "or_depoe_bay", "south on Highway 101 to Depoe Bay", "north on Highway 101 to Lincoln City"),
  road("or_depoe_bay", "or_otter_rock", "south on the Otter Crest loop to Otter Rock", "north on the Otter Crest loop to Depoe Bay"),
  road("or_otter_rock", "or_yaquina_head", "south down the coast to Yaquina Head", "north up the coast to Otter Rock"),
  stair("or_yaquina_head", "or_yaquina_light", "up the spiral stair in the lighthouse", "down the spiral stair"),
  road("or_yaquina_head", "or_nye_beach", "south into Newport and Nye Beach", "north to Yaquina Head"),
  road("or_depoe_bay", "or_nye_beach", "south on Highway 101, inland of the capes, to Newport", "north on Highway 101 to Depoe Bay"),
  road("or_nye_beach", "or_newport_bayfront", "down the hill to the bayfront", "up the hill to Nye Beach"),
  road("or_newport_bayfront", "or_yaquina_bridge", "up onto the Yaquina Bay Bridge", "down off the bridge to the bayfront"),
  road("or_yaquina_bridge", "or_south_beach", "south off the bridge to South Beach", "north onto the bridge"),
  door("or_south_beach", "or_hatfield", "into the marine science centre", "out to the dunes"),
  boat("or_newport_bayfront", "or_south_beach", "across the bay by skiff to South Beach", "across the bay by skiff to the bayfront"),
  road("or_south_beach", "or_waldport", "south on Highway 101 to Waldport", "north on Highway 101 to South Beach"),
  road("or_waldport", "or_yachats", "south to Yachats", "north to Waldport"),
  road("or_yachats", "or_cape_perpetua", "south to Cape Perpetua", "north to Yachats"),
  road("or_cape_perpetua", "or_heceta_head", "south along the cliffs to Heceta Head", "north along the cliffs to Cape Perpetua"),
  door("or_heceta_head", "or_sea_lion_caves", "south and down the long stair into the sea lion caves", "back up the stair to the road", "down"),
  road("or_heceta_head", "or_florence", "south on Highway 101 to Florence", "north on Highway 101 to Heceta Head"),
  trail("or_heceta_head", "or_south_jetty", "south down the long beach to the jetties at Florence", "north up the long beach to Heceta Head"),
  road("or_florence", "or_south_jetty", "out the jetty road", "back into Florence"),
  trail("or_south_jetty", "or_dunes", "south along the beach into the dunes", "north along the beach to the jetty"),
  road("or_florence", "or_dunes", "south on Highway 101 to the dunes", "north on Highway 101 to Florence"),
  boat("or_newport_bayfront", "or_florence", "south by coasting boat, outside the capes, to Florence", "north by coasting boat to Newport"),
];

/** The ways in from Portland and Washington. */
export const COAST_ENTRANCES: NorthWay[] = [
  road("or_rainier", "or_clatskanie", "west on Highway 30 to Clatskanie", "east on Highway 30 to Rainier"),
  road("wa_cathlamet", "wa_longview", "east on Highway 4 along the river to Longview", "west on Highway 4 along the river to Cathlamet"),
  road("pdx_zoo", "or_banks", "west on the Sunset Highway, through the tunnel and out past the suburbs to Banks", "east on the Sunset Highway into Portland", { dir: "west" }),
  road("pdx_multnomah_village", "or_van_duzer", "south-west on the old highways through the Yamhill vineyards to the coast road", "north-east through the vineyards to Portland", { dir: "southwest", hours: 14 }),
  boat("pdx_sauvie_warrior_rock", "or_st_helens", "across the river by boat to St. Helens", "across the river by boat to Warrior Rock"),
];
