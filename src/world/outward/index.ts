// Regions further out, pushing the map's edges: the Willamette Valley (valley.ts), Mount
// Hood and The Dalles (hood.ts), the Olympic Peninsula and Grays Harbor (olympic.ts), over the Cascades and into British Columbia (cascades.ts), and east along the Columbia Plateau to Pendleton, Walla Walla and the Tri-Cities (plateau.ts), over the Blue Mountains to La Grande and Baker City (blues.ts), on east to the Wallowas, Hells Canyon and Lewiston (east.ts),
// and islands and bare summits all over the map with nobody living on them (hideouts.ts).
// Each part exports zones, rooms, ways, ways in, places, people and jobs; this file gathers them.

import type { Template } from "../../engine/content";
import type { CharacterDef } from "../../engine/dialog";
import type { QuestDef } from "../../engine/quests";
import type { AreaDef, Zone } from "../../engine/types";
import type { PlaceSeed } from "../atlas";
import { joinWay, type NorthWay } from "../north/ways";
import * as hood from "./hood";
import * as olympic from "./olympic";
import * as cascades from "./cascades";
import * as valley from "./valley";
import * as plateau from "./plateau";
import * as blues from "./blues";
import * as east from "./east";
import * as hideouts from "./hideouts";

interface Part { zones: Zone[]; areas: AreaDef[]; ways: NorthWay[]; entrances: NorthWay[]; places: PlaceSeed[]; placeOf: Record<string, string>;
  templates: Record<string, Template>; quests: Record<string, QuestDef>; characters: Record<string, CharacterDef> }

const PARTS: Part[] = [
  { zones: valley.VALLEY_ZONES, areas: valley.VALLEY_AREAS, ways: valley.VALLEY_WAYS, entrances: valley.VALLEY_ENTRANCES, places: valley.VALLEY_PLACES, placeOf: valley.VALLEY_PLACE_OF,
    templates: valley.VALLEY_TEMPLATES, quests: valley.VALLEY_QUESTS, characters: valley.VALLEY_CHARACTERS },
  { zones: hood.HOOD_ZONES, areas: hood.HOOD_AREAS, ways: hood.HOOD_WAYS, entrances: hood.HOOD_ENTRANCES, places: hood.HOOD_PLACES, placeOf: hood.HOOD_PLACE_OF,
    templates: hood.HOOD_TEMPLATES, quests: hood.HOOD_QUESTS, characters: hood.HOOD_CHARACTERS },
  { zones: olympic.OLYMPIC_ZONES, areas: olympic.OLYMPIC_AREAS, ways: olympic.OLYMPIC_WAYS, entrances: olympic.OLYMPIC_ENTRANCES, places: olympic.OLYMPIC_PLACES, placeOf: olympic.OLYMPIC_PLACE_OF,
    templates: olympic.OLYMPIC_TEMPLATES, quests: olympic.OLYMPIC_QUESTS, characters: olympic.OLYMPIC_CHARACTERS },
  { zones: cascades.CASCADES_ZONES, areas: cascades.CASCADES_AREAS, ways: cascades.CASCADES_WAYS, entrances: cascades.CASCADES_ENTRANCES, places: cascades.CASCADES_PLACES, placeOf: cascades.CASCADES_PLACE_OF,
    templates: cascades.CASCADES_TEMPLATES, quests: cascades.CASCADES_QUESTS, characters: cascades.CASCADES_CHARACTERS },
  { zones: plateau.PLATEAU_ZONES, areas: plateau.PLATEAU_AREAS, ways: plateau.PLATEAU_WAYS, entrances: plateau.PLATEAU_ENTRANCES, places: plateau.PLATEAU_PLACES, placeOf: plateau.PLATEAU_PLACE_OF,
    templates: plateau.PLATEAU_TEMPLATES, quests: plateau.PLATEAU_QUESTS, characters: plateau.PLATEAU_CHARACTERS },
  { zones: blues.BLUES_ZONES, areas: blues.BLUES_AREAS, ways: blues.BLUES_WAYS, entrances: blues.BLUES_ENTRANCES, places: blues.BLUES_PLACES, placeOf: blues.BLUES_PLACE_OF,
    templates: blues.BLUES_TEMPLATES, quests: blues.BLUES_QUESTS, characters: blues.BLUES_CHARACTERS },
  { zones: east.EAST_ZONES, areas: east.EAST_AREAS, ways: east.EAST_WAYS, entrances: east.EAST_ENTRANCES, places: east.EAST_PLACES, placeOf: east.EAST_PLACE_OF,
    templates: east.EAST_TEMPLATES, quests: east.EAST_QUESTS, characters: east.EAST_CHARACTERS },
  { zones: [], areas: hideouts.HIDEOUT_AREAS, ways: [], entrances: hideouts.HIDEOUT_WAYS, places: hideouts.HIDEOUT_PLACES, placeOf: {},
    templates: {}, quests: {}, characters: {} },
];

export const OUTWARD_ZONES = PARTS.flatMap((p) => p.zones);
export const OUTWARD_PLACES = PARTS.flatMap((p) => p.places);
export const OUTWARD_TEMPLATES: Record<string, Template> = Object.assign({}, ...PARTS.map((p) => p.templates));
export const OUTWARD_QUESTS: Record<string, QuestDef> = Object.assign({}, ...PARTS.map((p) => p.quests));
export const OUTWARD_CHARACTERS: Record<string, CharacterDef> = Object.assign({}, ...PARTS.map((p) => p.characters));
const PLACE_OF: Record<string, string> = Object.assign({}, ...PARTS.map((p) => p.placeOf));
const seeded = new Set(OUTWARD_PLACES.map((p) => p.id));
export const OUTWARD_AREAS: AreaDef[] = PARTS.flatMap((p) => p.areas).map((a) => {
  const place = PLACE_OF[a.id] ?? (seeded.has(a.id) ? a.id : undefined);
  return place ? { ...a, place } : a;
});

/** Join every way (and the ways in). Returns the ones that wouldn't fit. */
export function withOutwardWays(get: (id: string) => AreaDef | undefined, set: (a: AreaDef) => void): string[] {
  const failed: string[] = [];
  for (const way of PARTS.flatMap((p) => [...p.ways, ...p.entrances])) if (!joinWay(get, set, way)) failed.push(`${way.a} <-> ${way.b}`);
  return failed;
}

/** Out-of-the-way on purpose: one way in. */
export const OUTWARD_POCKETS = [...east.EAST_POCKETS, ...hideouts.HIDEOUT_IDS];
