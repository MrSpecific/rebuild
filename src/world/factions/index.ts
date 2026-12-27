// The factions in the world: registered by src/world/world.ts. The rules of standing with them are in
// src/engine/factions.ts.

import { BATTLES } from "../../engine/battles";
import { CHARACTERS } from "../../engine/characters";
import { TEMPLATES } from "../../engine/content";
import { PLOTS, QUESTS } from "../../engine/quests";
import type { AreaDef } from "../../engine/types";
import { ARCS } from "./arcs";
import { BATTLE_TEMPLATES, FACTION_BATTLES } from "./battles";
import { CONTESTS } from "./contests";
import { DELEGATE_CHARACTERS, DELEGATE_HOMES, DELEGATE_QUESTS, DELEGATE_TEMPLATES } from "./delegates";
import { NEIGHBOUR_CHARACTERS, NEIGHBOUR_HOMES, NEIGHBOUR_QUESTS, NEIGHBOUR_SCENERY, NEIGHBOUR_TEMPLATES, newBusiness } from "./neighbours";
import { FACTION_CHARACTERS, FACTION_QUESTS, FACTION_TEMPLATES, moreFromOldFriends } from "./people";
import { FACTION_LINKS, FACTION_SCENERY } from "./rooms";
import { HEARTLAND_PLOTS, NORTHWEST_PLOTS } from "./storylines";
import { BACKING, STRENGTHS } from "./strength";
import { registerPresence } from "./presence";

export { FACTION_AREAS, FACTION_PLACES } from "./rooms";

export function registerFactions(): void {
  registerPresence();
  for (const [id, t] of Object.entries({ ...FACTION_TEMPLATES, ...NEIGHBOUR_TEMPLATES, ...DELEGATE_TEMPLATES, ...BATTLE_TEMPLATES })) TEMPLATES[id] ??= t;
  for (const [id, q] of Object.entries({ ...FACTION_QUESTS, ...NEIGHBOUR_QUESTS, ...DELEGATE_QUESTS })) QUESTS[id] ??= q;
  for (const [id, p] of Object.entries({ ...NORTHWEST_PLOTS, ...HEARTLAND_PLOTS, ...ARCS, ...CONTESTS, ...STRENGTHS })) PLOTS[id] ??= p;
  for (const [id, c] of Object.entries({ ...FACTION_CHARACTERS, ...NEIGHBOUR_CHARACTERS, ...DELEGATE_CHARACTERS })) CHARACTERS[id] ??= c;
  for (const [plot, stages] of Object.entries(BACKING)) {
    for (const [stage, holds] of Object.entries(stages)) {
      const st = PLOTS[plot]?.stages[stage];
      if (!st) throw new Error(`no stage ${plot}/${stage} to back a faction`);
      st.holds ??= holds;
    }
  }
  for (const [id, b] of Object.entries(FACTION_BATTLES)) BATTLES[id] ??= b;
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
  for (const [id, spawns] of [...Object.entries(NEIGHBOUR_HOMES), ...Object.entries(DELEGATE_HOMES)]) {
    const a = areas.get(id);
    if (a) areas.set(id, { ...a, spawns: [...(a.spawns ?? []), ...spawns] });
    else failed.push(id);
  }
  return failed;
}
