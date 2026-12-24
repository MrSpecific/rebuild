// Where boats can go and where rides turn up, on the coast and Sauvie Island. Plain data: the
// transport rules (src/world/transport.ts and the engine) join it up. Each water's stops are rooms in
// order along it; neighbours in the list are joined, and the distance comes from their coordinates.

export type RideKind = "canoe" | "rowboat" | "skiff" | "horse" | "motorbike" | "car" | "pickup" | "van";

export const COAST_WATERS: { water: string; stops: string[] }[] = [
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
  { water: "the Pacific coast", stops: ["wa_ilwaco", "or_astoria_waterfront", "or_garibaldi", "or_pacific_city", "or_depoe_bay", "or_newport_bayfront", "or_florence"] },
];

export const COAST_RIDES: { area: string; ride: RideKind; price?: number; needs?: string[] }[] = [
  { area: "pdx_sauvie_stables", ride: "horse", price: 60 },
  { area: "pdx_sauvie_houseboats", ride: "canoe", price: 15 },
  { area: "pdx_sauvie_walton", ride: "car", needs: ["battery_cells", "fuel_can"] },
  { area: "or_westport", ride: "rowboat", price: 20 },
  { area: "wa_ilwaco", ride: "skiff", price: 80 },
  { area: "or_warrenton", ride: "motorbike", needs: ["wire"] },
  { area: "or_gearhart", ride: "horse", price: 50 },
  { area: "or_wheeler", ride: "canoe", price: 15 },
  { area: "or_tillamook", ride: "pickup", needs: ["battery_cells"] },
  { area: "or_pacific_city", ride: "skiff", price: 70 },
  { area: "or_dunes", ride: "motorbike", needs: ["fuel_can", "duct_tape"] },
];
