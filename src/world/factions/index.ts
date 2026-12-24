// The factions in the world: registered by src/world/world.ts. The rules of standing with them are in
// src/engine/factions.ts.

import { CHARACTERS } from "../../engine/characters";
import { TEMPLATES } from "../../engine/content";
import { PLOTS, QUESTS } from "../../engine/quests";
import type { AreaDef } from "../../engine/types";
import { ARCS } from "./arcs";
import { NEIGHBOUR_CHARACTERS, NEIGHBOUR_HOMES, NEIGHBOUR_QUESTS, NEIGHBOUR_SCENERY, NEIGHBOUR_TEMPLATES, newBusiness } from "./neighbours";
import { FACTION_CHARACTERS, FACTION_QUESTS, FACTION_TEMPLATES, moreFromOldFriends } from "./people";
import { FACTION_LINKS, FACTION_SCENERY } from "./rooms";
import { HEARTLAND_PLOTS, NORTHWEST_PLOTS } from "./storylines";

export { FACTION_AREAS, FACTION_PLACES } from "./rooms";

export function registerFactions(): void {
  for (const [id, t] of Object.entries({ ...FACTION_TEMPLATES, ...NEIGHBOUR_TEMPLATES })) TEMPLATES[id] ??= t;
  for (const [id, q] of Object.entries({ ...FACTION_QUESTS, ...NEIGHBOUR_QUESTS })) QUESTS[id] ??= q;
  for (const [id, p] of Object.entries({ ...NORTHWEST_PLOTS, ...HEARTLAND_PLOTS, ...ARCS })) PLOTS[id] ??= p;
  for (const [id, c] of Object.entries({ ...FACTION_CHARACTERS, ...NEIGHBOUR_CHARACTERS })) CHARACTERS[id] ??= c;
  moreFromOldFriends(CHARACTERS);
  newBusiness(CHARACTERS);
}

/** Ways to the factions' ground, and things of theirs, in rooms that were there before them. Returns what couldn't be added. */
export function withFactions(areas: Map<string, AreaDef>): string[] {
  const failed: string[] = [];
  for (const [from, exit] of FACTION_LINKS) {
    const a = areas.get(from);
    if (!a || a.exits.some((x) => x.dir === exit.dir)) failed.push(`${from} ${exit.dir}`);
    else areas.set(from, { ...a, exits: [...a.exits, exit] });
  }
  for (const [id, scenery] of [...Object.entries(FACTION_SCENERY), ...Object.entries(NEIGHBOUR_SCENERY)]) {
    const a = areas.get(id);
    if (a) areas.set(id, { ...a, scenery: [...(a.scenery ?? []), ...scenery] });
    else failed.push(id);
  }
  for (const [id, spawns] of Object.entries(NEIGHBOUR_HOMES)) {
    const a = areas.get(id);
    if (a) areas.set(id, { ...a, spawns: [...(a.spawns ?? []), ...spawns] });
    else failed.push(id);
  }
  return failed;
}
