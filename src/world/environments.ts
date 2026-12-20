/** Authored gameplay profiles; elevations and cover are approximate world-building values. */
import type { EnvironmentProfile } from "../engine/types";

export const REGION_ENVIRONMENTS: Record<string, Partial<EnvironmentProfile>> = {
  oldtown: { terrain: "urban", biome: "temperate_forest", treeCover: 0.2, buildingDensity: 0.55, elevationM: 45 },
  riverside: { terrain: "plains", biome: "temperate_forest", treeCover: 0.3, buildingDensity: 0.2, waterCover: 0.4, elevationM: 10 },
  interstate: { terrain: "plains", biome: "grassland", treeCover: 0.1, buildingDensity: 0.12, elevationM: 65 },
  marsh: { terrain: "wetlands", biome: "wetland", treeCover: 0.2, buildingDensity: 0.05, waterCover: 0.7, elevationM: 3 },
  pdx_downtown: { terrain: "urban", biome: "temperate_forest", treeCover: 0.12, buildingDensity: 0.9, elevationM: 20 },
  pdx_eastside: { terrain: "industrial", biome: "temperate_forest", treeCover: 0.15, buildingDensity: 0.7, elevationM: 15 },
  pdx_hills: { terrain: "hills", biome: "temperate_forest", treeCover: 0.75, buildingDensity: 0.1, elevationM: 200 },
  pdx_oaks: { terrain: "wetlands", biome: "wetland", treeCover: 0.55, buildingDensity: 0.1, waterCover: 0.5, elevationM: 8 },
  pdx_north: { terrain: "urban", biome: "temperate_forest", treeCover: 0.3, buildingDensity: 0.5, elevationM: 35 },
  pdx_southeast: { terrain: "urban", biome: "temperate_forest", treeCover: 0.45, buildingDensity: 0.45, elevationM: 55 },
};

export const AREA_ENVIRONMENTS: Record<string, Partial<EnvironmentProfile>> = {
  camp_bunker: { terrain: "underground", treeCover: 0, building: { kind: "bunker", material: "concrete", condition: "intact", floors: 1 } },
  pump_house: { terrain: "underground", building: { kind: "industrial", material: "concrete", condition: "damaged", floors: 1 } },
  fields: { terrain: "plains", biome: "grassland", treeCover: 0.05, buildingDensity: 0.02 },
  warehouse: { terrain: "industrial", building: { kind: "industrial", material: "metal", condition: "damaged", floors: 1 } },
  rail_yard: { terrain: "industrial", treeCover: 0.05, buildingDensity: 0.35 },
  boxcar: { building: { kind: "vehicle", material: "metal", condition: "intact", floors: 1 } },
  barge_hall: { building: { kind: "vehicle", material: "wood", condition: "damaged", floors: 1 } },
  bell_tower: { elevationM: 80, treeCover: 0.05 },
  tower_top: { elevationM: 100, treeCover: 0.05 },
  pharmacy: { building: { kind: "commercial", material: "masonry", condition: "damaged", floors: 2 } },
  feed_store: { building: { kind: "commercial", material: "wood", condition: "damaged", floors: 1 } },
  reeds: { treeCover: 0.1, buildingDensity: 0, waterCover: 0.85 },
  mall_atrium: { buildingDensity: 0.8, building: { kind: "commercial", material: "concrete", condition: "ruined", floors: 3 } },
  pdx_max_station: { terrain: "underground", building: { kind: "public", material: "concrete", condition: "damaged", floors: 1 } },
  pdx_max_tunnel: { terrain: "underground", building: { kind: "public", material: "concrete", condition: "damaged", floors: 1 } },
  pdx_blueback: { terrain: "water", waterCover: 1, building: { kind: "vehicle", material: "metal", condition: "damaged", floors: 2 } },
  pdx_omsi: { building: { kind: "public", material: "concrete", condition: "damaged", floors: 3 } },
  pdx_wildwood: { terrain: "hills", treeCover: 0.95, buildingDensity: 0, elevationM: 250 },
  pdx_hoyt: { terrain: "hills", treeCover: 0.9, buildingDensity: 0.03, elevationM: 200 },
  pdx_mt_tabor: { terrain: "hills", treeCover: 0.65, buildingDensity: 0.1, waterCover: 0.2, elevationM: 150 },
  pdx_tabor_summit: { terrain: "hills", treeCover: 0.5, buildingDensity: 0.03, elevationM: 190 },
};
