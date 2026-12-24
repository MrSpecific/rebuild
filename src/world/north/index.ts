// Washington, north from Portland to the Canadian line: Vancouver and its militia fort, Longview
// and Mount St. Helens, Olympia, the Continuity's garrison at Lewis-McChord, Tacoma's union port,
// Seattle, the Kitsap shipyards, Everett, the islands, Bellingham, and the Canadian line at Blaine.
//
// Rooms are in rooms.ts, the ways between them in ways.ts, the people who stay put in people.ts.
// Real places, hand-written from public knowledge with approximate coordinates.

import type { AreaDef } from "../../engine/types";
import type { PlaceSeed } from "../atlas";
import { NORTH_ENTRANCES, NORTH_WAYS, joinWay } from "./ways";

export { NORTH_AREAS, NORTH_ZONES, NORTH_REGION } from "./rooms";
export { NORTH_CHARACTERS, NORTH_QUESTS, NORTH_TEMPLATES } from "./people";

export const NORTH_PLACES: PlaceSeed[] = [
  { id: "wa_fort_vancouver", name: "Fort Vancouver", kind: "landmark" },
  { id: "wa_officers_row", name: "Officers Row", kind: "street" },
  { id: "wa_longview", name: "Longview", kind: "plaza" },
  { id: "wa_johnston_ridge", name: "Johnston Ridge", kind: "landmark" },
  { id: "wa_ape_cave", name: "Ape Cave", kind: "tunnel" },
  { id: "wa_olympia_capitol", name: "The Washington State Capitol", kind: "landmark" },
  { id: "wa_jblm_gate", name: "Joint Base Lewis-McChord", kind: "campus" },
  { id: "wa_tacoma_dome", name: "The Tacoma Dome", kind: "stadium" },
  { id: "wa_tacoma_port", name: "The Port of Tacoma", kind: "dock" },
  { id: "wa_pike_place", name: "Pike Place Market", kind: "plaza" },
  { id: "wa_pioneer_square", name: "Seattle's Pioneer Square", kind: "plaza" },
  { id: "wa_seattle_center", name: "Seattle Center", kind: "landmark" },
  { id: "wa_volunteer_park", name: "Volunteer Park", kind: "park" },
  { id: "wa_ballard_locks", name: "The Ballard Locks", kind: "industrial" },
  { id: "wa_mothball_fleet", name: "The mothball fleet", kind: "dock" },
  { id: "wa_paine_field", name: "Paine Field", kind: "industrial" },
  { id: "wa_deception_pass", name: "Deception Pass", kind: "bridge" },
  { id: "wa_peace_arch", name: "The Peace Arch", kind: "landmark" },
];

/** Rooms that belong to a place but aren't joined to it by a door or stair alone. */
const PLACE_OF: Record<string, string> = {
  wa_chief_factors_house: "wa_fort_vancouver",
  wa_capitol_rotunda: "wa_olympia_capitol", wa_capitol_dome: "wa_olympia_capitol",
  wa_jblm_garrison: "wa_jblm_gate",
  wa_tacoma_dome_floor: "wa_tacoma_dome",
  wa_seattle_underground: "wa_pioneer_square", wa_smith_tower: "wa_pioneer_square",
  wa_space_needle: "wa_seattle_center",
  wa_volunteer_water_tower: "wa_volunteer_park",
  wa_boeing_factory: "wa_paine_field",
  wa_line_hospital: "wa_peace_arch",
};
export function withPlaces(a: AreaDef): AreaDef {
  const place = PLACE_OF[a.id] ?? (NORTH_PLACES.some((p) => p.id === a.id) ? a.id : undefined);
  return place ? { ...a, place } : a;
}

/** Join every way north (and the ways in from Portland and the Gorge). Returns the ones that wouldn't fit. */
export function withNorthWays(get: (id: string) => AreaDef | undefined, set: (a: AreaDef) => void): string[] {
  const failed: string[] = [];
  for (const way of [...NORTH_WAYS, ...NORTH_ENTRANCES]) if (!joinWay(get, set, way)) failed.push(`${way.a} <-> ${way.b}`);
  return failed;
}
