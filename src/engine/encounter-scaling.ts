/** Scale new encounter composition, never the stats of people already in the shared world. */
import { TEMPLATES } from "./content";
import { idleSince } from "./idle";
import { levelFor } from "./progression";
import { mod, mulberry32, parseDice, type Rng } from "./rng";
import { isAlive, isAwake, type AreaState } from "./state";
import { tripOf } from "./trips";
import type { Entity } from "./types";

export const ENCOUNTER_SCALING = { fullAtLevel: 20, maxGroup: 4, maxLocalEnemies: 12 };
const progress = (level: number) => Number.isFinite(level) ? Math.max(0, Math.min(1, (level - 1) / (ENCOUNTER_SCALING.fullAtLevel - 1))) : 0;

/** Travellers do not make their departure room harder. A mixed-level audience uses its lowest level. */
export function encounterLevel(s: AreaState, participants?: Entity[]): number {
  const players = (participants ?? s.onlinePlayers().filter(p => !tripOf(s, p))).filter(p => p.player?.online
    && p.loc.area === s.area.id && isAlive(p) && isAwake(p, s.now) && p.conditions?.resting !== "sleep"
    && idleSince(s, p, s.now) === undefined);
  return players.length ? Math.min(...players.map(p => Math.max(1, levelFor(s, Number.isFinite(p.player!.xp) ? p.player!.xp : 0)))) : 1;
}

/** Human enemies only: civilians, named guards and population-backed wildlife keep their own rules. */
export function scalableEnemy(id: string): boolean {
  const npc = TEMPLATES[id]?.npc;
  return npc?.role === "raider" && npc.temper === "aggressive";
}

/** Broad strength bands from real health, physical attributes and starting weapons/armor. */
export function enemyTier(id: string): number {
  const t = TEMPLATES[id];
  if (!t?.stats) return 1;
  const weapon = (t.wield && TEMPLATES[t.wield]?.weapon) || t.npc?.attack;
  const dice = parseDice(weapon?.damage ?? "1d2");
  const damage = dice.count * (dice.sides + 1) / 2 + dice.bonus;
  const armor = t.wear ? TEMPLATES[t.wear]?.armor?.soak ?? 0 : 0;
  const score = t.stats.maxHp + 2 * mod(t.stats.str) + mod(t.stats.agi) + 4 * damage + 5 * armor;
  return score <= 30 ? 1 : score <= 48 ? 2 : score <= 70 ? 3 : 4;
}

export function encounterWeight(id: string, level: number): number {
  return 1 + (scalableEnemy(id) ? 3 * progress(level) * (enemyTier(id) - 1) : 0);
}

export function chooseEncounter(candidates: string[], level: number, rng: Rng): string | undefined {
  if (progress(level) === 0) return rng.pick(candidates);
  const weights = candidates.map(id => encounterWeight(id, level));
  let roll = rng.next() * weights.reduce((sum, w) => sum + w, 0);
  for (let i = 0; i < candidates.length; i++) { roll -= weights[i]!; if (roll < 0) return candidates[i]; }
  return candidates.at(-1);
}

export function encounterCount(id: string, level: number, rng: Rng, room = ENCOUNTER_SCALING.maxGroup): number {
  let count = 1;
  const tier = enemyTier(id), chance = progress(level) * (tier <= 1 ? 0.85 : tier === 2 ? 0.6 : tier === 3 ? 0.2 : 0);
  if (scalableEnemy(id) && chance > 0) for (let i = 1; i < Math.min(room, ENCOUNTER_SCALING.maxGroup); i++) if (rng.next() < chance) count++;
  return Math.max(0, Math.min(room, count));
}

/** Extra slots refill at the authored rate, and only weak enemies can occupy the extra slots. */
export function enemyExtraSlots(id: string, level: number): number {
  return scalableEnemy(id) && enemyTier(id) <= 2 ? Math.floor(3 * progress(level)) : 0;
}

/** This roster is stored in the shared roadside area. Returning/reconnecting cannot reroll it. */
export function roadsideEnemies(s: AreaState, participants: Entity[], seed: string): string[] {
  const level = encounterLevel(s, participants);
  let hash = 2166136261;
  for (const char of seed) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  const rng = mulberry32(hash);
  const candidates = (level <= 1 ? ["raider"] : ["raider", "roadside_cutpurse", "highway_bandit", "supply_raider", "road_marauder", "road_marksman", "rust_enforcer", "verge_cutpurse", "pass_ambusher", "camp_plunderer"])
    .filter(id => scalableEnemy(id) && Number(s.worldFlags[`spawn:${id}`] ?? 1) > 0);
  const id = chooseEncounter(candidates, level, rng);
  return id ? Array.from({ length: encounterCount(id, level, rng) }, () => id) : [];
}
