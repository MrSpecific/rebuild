import { ANNEX_PEOPLE } from "./annex";
import { NEIGHBOR_PEOPLE } from "./neighbors";
import { SOUTH_BEACH_PEOPLE } from "./south-beach";
// The people who live all over the world. The ones with names and stories are in the files beside
// this one (how to write another is at the top of soul.ts). The trades and types you pass on the
// street are in src/engine/street-people.ts, and are put on their corners here.

import { CHARACTERS } from "../../engine/characters";
import { TEMPLATES } from "../../engine/content";
import type { EncounterHabitat } from "../../engine/npc-expansion";
import { QUESTS } from "../../engine/quests";
import { COUNTRY_PEOPLE, EVERYDAY, STREET_PEOPLE } from "../../engine/street-people";
import { AUTHORED_PERSONAL_TOPICS } from "../../engine/npc-personalities";
import type { AreaDef } from "../../engine/types";
import { VARIETY } from "../../engine/variety";
import { FACTION_PEOPLE, GORGE_PEOPLE, HEARTLAND_PEOPLE } from "./beyond";
import { DOWNTOWN_PEOPLE } from "./downtown";
import { EASTSIDE_PEOPLE } from "./eastside";
import { KINFOLK } from "./kinfolk";
import { MORE_STORIES } from "./more-stories";
import { FURTHER_STORIES } from "./stories-further";
import { OUTWARD_PEOPLE } from "./outward";
import { PLATEAU_PEOPLE } from "./plateau";
import { soul, type Soul } from "./soul";
import { WEST_NORTH_PEOPLE } from "./westnorth";

const ESTABLISHED_PEOPLE: Soul[] = [...DOWNTOWN_PEOPLE, ...EASTSIDE_PEOPLE, ...WEST_NORTH_PEOPLE, ...FACTION_PEOPLE, ...GORGE_PEOPLE, ...HEARTLAND_PEOPLE, ...ANNEX_PEOPLE]
  .map((p) => ({ ...p, ...MORE_STORIES[p.id], ...FURTHER_STORIES[p.id] }));
export const PEOPLE: Soul[] = [...ESTABLISHED_PEOPLE, ...NEIGHBOR_PEOPLE, ...SOUTH_BEACH_PEOPLE, ...PLATEAU_PEOPLE, ...OUTWARD_PEOPLE, ...KINFOLK];

const SOULS = ESTABLISHED_PEOPLE.map(soul);
const NEIGHBORS = NEIGHBOR_PEOPLE.map(soul);
const COAST_RESIDENTS = SOUTH_BEACH_PEOPLE.map(soul);
const FURTHER_OUT = [...PLATEAU_PEOPLE, ...OUTWARD_PEOPLE].map(soul);
const RELATIONS = KINFOLK.map(soul);

/** Put them in the shared catalogs. */
export function registerPeople(): void {
  for (const { template, character, quest, personal } of [...SOULS, ...NEIGHBORS, ...COAST_RESIDENTS, ...FURTHER_OUT, ...RELATIONS]) {
    TEMPLATES[character.id] ??= template;
    CHARACTERS[character.id] ??= character;
    if (quest) QUESTS[quest.id] ??= quest;
    if (personal) AUTHORED_PERSONAL_TOPICS[character.id] ??= personal;
  }
  for (const [id, p] of Object.entries(STREET_PEOPLE)) {
    TEMPLATES[id] ??= p.template;
    VARIETY[id] ??= p.variety;
  }
  for (const [id, day] of Object.entries(EVERYDAY)) {
    const npc = TEMPLATES[id]?.npc;
    if (npc) npc.day ??= day;
  }
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h ^ (h >>> 15)) >>> 0;
}

/** One room in this many gets somebody: street corners, buildings, and country with nobody in it. */
const CORNERS = 4, INDOORS = 9, ELSEWHERE = 3;
/** And one in this many of those who turn up somewhere rough means you harm. */
const TROUBLE = 9;
/** Some keep to ground there isn't much of, so they're given somewhere to be. */
const KNOWN_HAUNTS: Record<string, string[]> = {
  st_angler: ["pdx_sauvie_bridge", "pdx_waterfront", "reeds"],
  st_trapper: ["fields", "pdx_hoyt"],
  st_redoubt_trader: ["gorge_stevenson", "gorge_corbett"],
  st_column_scout: ["i_offramp", "river_landing"],
  st_forager: ["pdx_lower_macleay"],
  st_shore_medic: ["pdx_cathedral_park", "pdx_linnton"],
};

const isPerson = (template: string): boolean => {
  const role = TEMPLATES[template]?.npc?.role;
  return !!role && ["survivor", "trader", "guard", "raider"].includes(role);
};

/** What sort of ground a room is, read from the room itself: what the world is made of isn't worked out yet. */
export function groundOf(a: AreaDef): Set<EncounterHabitat> {
  const tags = new Set(a.tags ?? []);
  const text = `${a.name} ${a.desc}`.toLowerCase();
  const ground = new Set<EncounterHabitat>();
  if (a.safe || tags.has("hub") || tags.has("jobs")) ground.add("settlement");
  if (!a.outdoor) return ground.add(a.safe ? "settlement" : "ruins");
  if (/\b(warehouses?|rail ?yard|shipyard|factory|foundry|tanks|machine shop|loading docks?|depot)\b/.test(text)) ground.add("industrial");
  if (tags.has("water") && /\b(river|creek|pond|lake|marsh|slough|channel|dock|reeds)\b/.test(text)) ground.add("water");
  if (tags.has("wild") || tags.has("forest")) ground.add("wild");
  if (a.id.startsWith("pdx_x_") || tags.has("road") || a.exits.some((x) => x.kind === "road")) ground.add("road");
  if (a.id.startsWith("pdx_x_") && !a.safe && hash(`${a.id}:kept`) % 2) ground.add("settlement");
  if (!ground.size) ground.add("ruins");
  return ground;
}

/** Who turns up in a room, if anyone: the same answer every time the world is put together. */
export function passerBy(a: AreaDef, spawns: { template: string }[]): string | undefined {
  // "deserted": islands and bare rocks kept empty for hideouts (src/world/outward/hideouts.ts).
  if (a.starter || a.tags?.includes("deserted")) return undefined;
  const people = spawns.filter((s) => isPerson(s.template));
  if (people.length) return undefined;
  const corner = a.id.startsWith("pdx_x_");
  const odds = !a.outdoor ? INDOORS : corner ? CORNERS : ELSEWHERE;
  if (hash(`${a.id}:passer`) % odds) return undefined;
  const ground = groundOf(a);
  const rough = !a.safe && hash(`${a.id}:trouble`) % TROUBLE === 0;
  const pool = Object.entries(STREET_PEOPLE).filter(([id, p]) => !COUNTRY_PEOPLE[id] &&
    p.where.some((g) => ground.has(g)) && (!p.zones || p.zones.test(a.zone ?? "")) && (p.template.npc!.temper === "aggressive") === rough);
  if (!pool.length) return undefined;
  return pool[hash(`${a.id}:who`) % pool.length]![0];
}

/**
 * One of the plateau's, the coast's or the mountains' own trades, for a room out there with nobody in it, or only
 * one other person. About one room in two: these are the parts with the fewest people.
 */
export function countryPasserBy(a: AreaDef, spawns: { template: string }[]): string | undefined {
  if (a.starter || a.tags?.includes("deserted") || !a.outdoor || spawns.filter((s) => isPerson(s.template)).length > 1) return undefined;
  if (hash(`${a.id}:country`) % 2) return undefined;
  const ground = groundOf(a);
  const rough = !a.safe && hash(`${a.id}:trouble`) % TROUBLE === 0;
  const pool = Object.entries(COUNTRY_PEOPLE).filter(([, p]) =>
    p.where.some((g) => ground.has(g)) && p.zones!.test(a.zone ?? "") && (p.template.npc!.temper === "aggressive") === rough);
  return pool.length ? pool[hash(`${a.id}:country who`) % pool.length]![0] : undefined;
}

/**
 * Put everybody in their rooms, after whoever was there already: a saved world remembers who's due
 * back by their place in the list. Returns anybody whose room isn't there.
 */
export function withPeople(areas: Map<string, AreaDef>): string[] {
  const lost: string[] = [];
  const add = (a: AreaDef, template: string, respawnMinutes: number) => areas.set(a.id, { ...a, spawns: [...(a.spawns ?? []), { template, max: 1, respawnMinutes }] });
  for (const { character, at } of SOULS) {
    const a = areas.get(at);
    if (a) add(a, character.id, 240);
    else lost.push(`${character.id} at ${at}`);
  }
  for (const [template, homes] of Object.entries(KNOWN_HAUNTS)) for (const id of homes) {
    const a = areas.get(id);
    // One trader to a room, so "list" and "buy" are never a guess.
    const sells = TEMPLATES[template]!.npc!.role === "trader" && a?.spawns?.some((s) => TEMPLATES[s.template]?.npc?.role === "trader");
    if (a && !sells) add(a, template, 240);
  }
  for (const a of [...areas.values()]) {
    const who = passerBy(a, a.spawns ?? []);
    if (who) add(a, who, 240);
  }
  // New residents come after all established spawns; saved respawn keys use list positions.
  for (const { character, at } of [...NEIGHBORS, ...COAST_RESIDENTS, ...FURTHER_OUT]) {
    const a = areas.get(at);
    if (a) add(a, character.id, 240);
    else lost.push(`${character.id} at ${at}`);
  }
  for (const a of [...areas.values()]) {
    const who = countryPasserBy(a, a.spawns ?? []);
    if (who) add(a, who, 240);
  }
  return lost;
}

/** Family and unfinished business of people already here. They come after the markets, for the same reason. */
export function withKinfolk(areas: Map<string, AreaDef>): string[] {
  const lost: string[] = [];
  for (const { character, at } of RELATIONS) {
    const a = areas.get(at);
    if (a) areas.set(at, { ...a, spawns: [...(a.spawns ?? []), { template: character.id, max: 1, respawnMinutes: 240 }] });
    else lost.push(`${character.id} at ${at}`);
  }
  return lost;
}
