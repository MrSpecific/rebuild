/** Incidental visitors reuse the authored catalog without bypassing wildlife populations. */
import { TEMPLATES } from "./content";
import { RANKED_HABITATS } from "./enemy-ranks";
import { environmentOf } from "./environment";
import { NEW_NPCS, NPC_HOMES, type EncounterHabitat } from "./npc-expansion";
import { isAlive, type AreaState } from "./state";
import { STREET_PEOPLE } from "./street-people";

export function encounterHabitats(s: AreaState): Set<EncounterHabitat> {
  const a = s.area, tags = new Set(a.tags ?? []);
  const env = environmentOf(a, s.zones.find(z => z.id === a.zone));
  const habitats = new Set<EncounterHabitat>();
  if (a.safe || tags.has("hub") || tags.has("jobs")) habitats.add("settlement");
  if (a.zone === "interstate" || a.exits.some(x => x.kind === "road") || tags.has("road")) habitats.add("road");
  if (env.terrain === "industrial" || env.building?.kind === "industrial" || tags.has("loot:tools") || tags.has("loot:electronics")) habitats.add("industrial");
  if (a.outdoor && (tags.has("water") || env.waterCover >= 0.25)) habitats.add("water");
  if (a.outdoor && (tags.has("wild") || tags.has("forest") || env.treeCover >= 0.5)) habitats.add("wild");
  if (!a.safe && (!a.outdoor || tags.has("loot:scrap") || env.buildingDensity >= 0.4)) habitats.add("ruins");
  if (!habitats.size) habitats.add(a.safe ? "settlement" : "ruins");
  return habitats;
}

export function encounterPool(s: AreaState, noisy: boolean): string[] {
  if (noisy && s.area.safe) return [];
  const habitats = encounterHabitats(s);
  const wild = habitats.has("wild");
  const base = noisy ? wild ? ["feral_dog", "wild_boar"] : ["highway_bandit", "ash_zealot"]
    : s.area.safe ? ["drifter", "survivor"] : ["drifter", "survivor", wild ? "feral_dog" : "highway_bandit"];
  const present = s.here().filter(e => e.npc && isAlive(e));
  const hasTrader = present.some(e => e.npc!.role === "trader");
  const additions = Object.keys(NEW_NPCS).filter(id => {
    const home = NPC_HOMES[id]!, npc = NEW_NPCS[id]!.npc!;
    // New wildlife is hunted through regular population-backed spawners, never minted by observe/shout.
    if (home.wildlife || !home.habitats.some(h => habitats.has(h))) return false;
    if (noisy && npc.temper !== "aggressive" || s.area.safe && npc.temper === "aggressive") return false;
    return !(hasTrader && npc.role === "trader");
  });
  const street = Object.entries(STREET_PEOPLE).filter(([, p]) => {
    const npc = p.template.npc!;
    if (!p.where.some(h => habitats.has(h)) || p.zones && !p.zones.test(s.area.zone ?? "")) return false;
    if (noisy && npc.temper !== "aggressive" || s.area.safe && npc.temper === "aggressive") return false;
    return !(hasTrader && npc.role === "trader");
  }).map(([id]) => id);
  const ranked = s.area.safe ? [] : Object.keys(RANKED_HABITATS).filter(id => RANKED_HABITATS[id]!.some(h => habitats.has(h)));
  return [...new Set([...base, ...additions, ...street, ...ranked])].filter(id => TEMPLATES[id]?.npc
    && Number(s.worldFlags[`spawn:${id}`] ?? 1) > 0
    && !present.some(npc => npc.template === id));
}
