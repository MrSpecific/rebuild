// West from Portland: a bigger Sauvie Island, the lower Columbia to Astoria and the river mouth, and
// the Oregon coast from Seaside through Brookings, with the Coast Range between it and the
// city. Rooms in rooms.ts and sauvie.ts, ways in ways.ts, people in people.ts, boats and rides in
// transport.ts. Real places, hand-written from general knowledge with approximate coordinates.

import type { AreaDef } from "../../engine/types";
import type { PlaceSeed } from "../atlas";
import { joinWay } from "../north/ways";
import { COAST_ENTRANCES, COAST_WAYS, SAUVIE_WAYS } from "./ways";

import { COAST_AREAS as BASE_AREAS, COAST_ZONES as BASE_ZONES } from "./rooms";
import { WRECK_AREAS, WRECK_WAYS } from "./wrecks";
import { SOUTH_AREAS, SOUTH_ZONES, SOUTH_WAYS } from "./south";
import { ROCK_AREAS, ROCK_WAYS, ROCK_TEMPLATES, ROCK_CHARACTERS, withCoastalTide } from "./settlements";
export { COAST_REGION } from "./rooms";
export const COAST_AREAS = [...BASE_AREAS, ...SOUTH_AREAS, ...ROCK_AREAS, ...WRECK_AREAS].map(withCoastalTide);
export const COAST_ZONES = [...BASE_ZONES, ...SOUTH_ZONES];
export { SAUVIE_MORE } from "./sauvie";
import { COAST_CHARACTERS as BASE_CHARACTERS, COAST_TEMPLATES as BASE_TEMPLATES } from "./people";
export { COAST_QUESTS } from "./people";
export const COAST_CHARACTERS = { ...BASE_CHARACTERS, ...ROCK_CHARACTERS };
export const COAST_TEMPLATES = { ...BASE_TEMPLATES, ...ROCK_TEMPLATES };
export { COAST_RIDES, COAST_WATERS } from "./transport";

export const COAST_PLACES: PlaceSeed[] = [
  ...[...SOUTH_AREAS, ...ROCK_AREAS, ...WRECK_AREAS].map(a => ({ id: a.id, name: a.name, kind: "shore" as const })),
  { id: "pdx_sauvie_stables", name: "Howell Territorial Park", kind: "farm" },
  { id: "pdx_sauvie_houseboats", name: "The Multnomah Channel houseboats", kind: "dock" },
  { id: "pdx_sauvie_warrior_rock", name: "Warrior Rock", kind: "landmark" },
  { id: "or_astoria_waterfront", name: "The Astoria waterfront", kind: "dock" },
  { id: "or_astoria_column", name: "The Astoria Column", kind: "landmark" },
  { id: "or_megler_bridge", name: "The Astoria-Megler Bridge", kind: "bridge" },
  { id: "wa_cape_disappointment", name: "Cape Disappointment", kind: "landmark" },
  { id: "or_air_station", name: "The Warrenton air station", kind: "industrial" },
  { id: "or_fort_stevens", name: "Fort Stevens", kind: "landmark" },
  { id: "or_seaside", name: "Seaside", kind: "plaza" },
  { id: "or_cannon_beach", name: "Cannon Beach", kind: "shore" },
  { id: "or_neahkahnie", name: "Neahkahnie Mountain", kind: "trail" },
  { id: "or_tillamook", name: "Tillamook", kind: "plaza" },
  { id: "or_hangar_b", name: "Hangar B", kind: "warehouse" },
  { id: "or_yaquina_head", name: "Yaquina Head", kind: "landmark" },
  { id: "or_newport_bayfront", name: "The Newport bayfront", kind: "dock" },
  { id: "or_south_beach", name: "South Beach", kind: "shore" },
  { id: "or_heceta_head", name: "Heceta Head", kind: "landmark" },
  { id: "or_dunes", name: "The Oregon Dunes", kind: "park" },
];

const PLACE_OF: Record<string, string> = {
  or_astoria_column_top: "or_astoria_column",
  wa_cape_light: "wa_cape_disappointment",
  or_yaquina_light: "or_yaquina_head",
  or_hatfield: "or_south_beach",
  or_sea_lion_caves: "or_heceta_head",
  or_haystack_pools: "or_cannon_beach",
  or_neahkahnie_summit: "or_neahkahnie",
};
export function withCoastPlace(a: AreaDef): AreaDef {
  const place = PLACE_OF[a.id] ?? (COAST_PLACES.some((p) => p.id === a.id) ? a.id : undefined);
  return place ? { ...a, place } : a;
}

/** Join every way west (and the ways in). Returns the ones that wouldn't fit. */
export function withCoastWays(get: (id: string) => AreaDef | undefined, set: (a: AreaDef) => void): string[] {
  const failed: string[] = [];
  for (const way of [...SAUVIE_WAYS, ...COAST_WAYS, ...COAST_ENTRANCES, ...SOUTH_WAYS, ...ROCK_WAYS, ...WRECK_WAYS]) if (!joinWay(get, set, way)) failed.push(`${way.a} <-> ${way.b}`);
  return failed;
}
