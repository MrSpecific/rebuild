import { WRECK_WATERS } from "./wrecks";
import { ROCK_SETTLEMENTS } from "./settlements";
// Where boats can go and where rides turn up, on the coast and Sauvie Island. Plain data: the
// transport rules (src/world/transport.ts and the engine) join it up. Each water's stops are rooms in
// order along it; neighbours in the list are joined, and the distance comes from their coordinates.

export type RideKind = "canoe" | "rowboat" | "skiff" | "horse" | "motorbike" | "car" | "pickup" | "van";

export const COAST_WATERS: { water: string; stops: string[] }[] = [
  ...WRECK_WATERS,
  ...ROCK_SETTLEMENTS.map(r => ({ water: `${r.name} landing channel`, stops: [r.shore, `${r.id}_landing`, r.id] })),
  { water: "the lower Columbia", stops: [
    "pdx_sauvie_reeder", "pdx_sauvie_collins", "pdx_sauvie_walton", "pdx_sauvie_warrior_rock", "or_st_helens", "or_rainier", "wa_longview_port",
    "or_westport", "wa_puget_island", "wa_cathlamet", "or_knappa", "or_tongue_point", "or_lightship", "or_astoria_waterfront",
    "or_warrenton", "or_fort_stevens", "wa_cape_disappointment", "wa_ilwaco", "wa_chinook",
  ] },
  { water: "the Multnomah Channel", stops: ["pdx_sauvie_bridge", "pdx_sauvie_houseboats", "pdx_sauvie_gilbert"] },
  { water: "Sturgeon Lake", stops: ["pdx_sauvie_lake", "pdx_sauvie_oak_island"] },
  { water: "Nehalem Bay", stops: ["or_manzanita", "or_wheeler"] },
  { water: "Tillamook Bay", stops: ["or_garibaldi", "or_cape_meares", "or_tillamook"] },
  { water: "Yaquina Bay", stops: ["or_newport_bayfront", "or_south_beach"] },
  { water: "the Siuslaw", stops: ["or_florence", "or_south_jetty"] },
  // The Willamette above the falls at Oregon City (outward/valley.ts).
  { water: "the upper Willamette", stops: ["or_champoeg", "or_canby", "or_salem_riverfront", "or_independence", "or_albany", "or_corvallis"] },
  // The Columbia above Hood River (outward/hood.ts).
  { water: "the Columbia above the Gorge", stops: ["gorge_hood_waterfront", "or_mosier", "or_the_dalles", "or_dalles_dam", "wa_maryhill"] },
  // The Olympic Peninsula and Grays Harbor (outward/olympic.ts).
  { water: "the Strait of Juan de Fuca", stops: ["wa_port_townsend", "wa_fort_worden", "wa_dungeness_spit", "wa_port_angeles"] },
  { water: "Grays Harbor", stops: ["wa_aberdeen", "wa_westport_harbor", "wa_ocean_shores"] },
  // British Columbia (outward/cascades.ts).
  { water: "the Fraser", stops: ["bc_fort_langley", "bc_new_westminster", "bc_steveston"] },
  { water: "the Pacific coast", stops: ["wa_ilwaco", "or_astoria_waterfront", "or_garibaldi", "or_pacific_city", "or_depoe_bay", "or_newport_bayfront", "or_florence", "or_winchester_bay", "or_charleston", "or_bandon", "or_port_orford", "or_gold_beach", "or_brookings"] },
];

export const COAST_RIDES: { area: string; ride: RideKind; price?: number; needs?: string[] }[] = [
  { area: "or_charleston", ride: "skiff", price: 120 },
  { area: "or_brookings", ride: "rowboat", price: 35 },
  { area: "or_bandon", ride: "skiff", price: 120 },
  { area: "pdx_sauvie_stables", ride: "horse", price: 80 },
  { area: "pdx_sauvie_houseboats", ride: "canoe", price: 25 },
  { area: "pdx_sauvie_walton", ride: "car", needs: ["car_battery", "fan_belt"] },
  { area: "or_westport", ride: "rowboat", price: 35 },
  { area: "wa_ilwaco", ride: "skiff", price: 120 },
  { area: "or_warrenton", ride: "motorbike", needs: ["pdx_spark_plugs"] },
  { area: "or_gearhart", ride: "horse", price: 80 },
  { area: "or_wheeler", ride: "canoe", price: 25 },
  { area: "or_tillamook", ride: "pickup", needs: ["car_battery"] },
  { area: "or_pacific_city", ride: "skiff", price: 120 },
  { area: "or_dunes", ride: "motorbike", needs: ["drive_chain"] },
  // The Willamette Valley (outward/valley.ts).
  { area: "or_dundee_hills", ride: "horse", price: 80 },
  { area: "or_woodburn", ride: "van", needs: ["car_battery", "car_tire"] },
  { area: "or_salem_riverfront", ride: "canoe", price: 25 },
  { area: "or_albany", ride: "pickup", needs: ["fan_belt"] },
  { area: "or_eugene", ride: "motorbike", needs: ["drive_chain", "pdx_spark_plugs"] },
  { area: "or_independence", ride: "horse", price: 80 },
  // Mount Hood and the dry side (outward/hood.ts).
  { area: "or_parkdale", ride: "horse", price: 80 },
  { area: "or_sandy", ride: "motorbike", needs: ["pdx_spark_plugs"] },
  { area: "or_the_dalles", ride: "pickup", needs: ["car_tire", "fan_belt"] },
  { area: "or_maupin", ride: "horse", price: 80 },
  // The Olympic Peninsula (outward/olympic.ts).
  { area: "wa_port_townsend", ride: "skiff", price: 120 },
  { area: "wa_sequim", ride: "horse", price: 80 },
  { area: "wa_forks", ride: "pickup", needs: ["car_battery", "car_tire"] },
  { area: "wa_aberdeen", ride: "car", needs: ["fan_belt"] },
  { area: "wa_ocean_shores", ride: "horse", price: 80 },
  // Over the Cascades and into British Columbia (outward/cascades.ts).
  { area: "wa_bellevue", ride: "car", needs: ["car_battery"] },
  { area: "wa_north_bend", ride: "motorbike", needs: ["pdx_spark_plugs"] },
  { area: "wa_ellensburg", ride: "horse", price: 80 },
  { area: "wa_wenatchee", ride: "pickup", needs: ["car_tire"] },
  { area: "wa_leavenworth", ride: "horse", price: 80 },
  { area: "bc_fort_langley", ride: "canoe", price: 25 },
  { area: "bc_steveston", ride: "skiff", price: 120 },
];
