/** Scale new encounter composition, never the stats of people already in the shared world. */
import { TEMPLATES } from "./content";
import { PARTIES } from "./enemy-ranks";
import { idleSince } from "./idle";
import { levelFor } from "./progression";
import { mulberry32, type Rng } from "./rng";
import { threatOf } from "./threat";
import { isAlive, isAwake, type AreaState } from "./state";
import { tripOf } from "./trips";
import type { Entity } from "./types";

export const ENCOUNTER_SCALING = { fullAtLevel: 20, maxGroup: 4, maxLocalEnemies: 12, perLevel: 0.42 };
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

/** Strength bands, 1 to 5 (threat.ts). */
export const enemyTier = (id: string): number => threatOf(id);

/** The level from which each band turns up at all: nobody new to the road meets a sergeant on it. */
export const THREAT_FROM = [1, 1, 4, 8, 16] as const;
const suits = (id: string, level: number) => !scalableEnemy(id) || level >= THREAT_FROM[threatOf(id) - 1]!;

export function encounterWeight(id: string, level: number): number {
  if (!suits(id, level)) return 0;
  return 1 + (scalableEnemy(id) ? 3 * progress(level) * (enemyTier(id) - 1) : 0);
}

export function chooseEncounter(all: string[], level: number, rng: Rng): string | undefined {
  const fit = all.filter(id => suits(id, level)), candidates = fit.length ? fit : all;
  if (progress(level) === 0) return rng.pick(candidates);
  const weights = candidates.map(id => encounterWeight(id, level) || 1);
  let roll = rng.next() * weights.reduce((sum, w) => sum + w, 0);
  for (let i = 0; i < candidates.length; i++) { roll -= weights[i]!; if (roll < 0) return candidates[i]; }
  return candidates.at(-1);
}

/** What one of each band is worth when making up a party, and how much there is to spend on one: more by level, and by how many of you there are. */
const COST = [1, 1.8, 3, 5, 7.5];
const budgetFor = (level: number, people: number, rng: Rng) => (1.2 + ENCOUNTER_SCALING.perLevel * (Math.min(level, 40) - 1)) * (1.35 - 0.7 * rng.next()) * (1 + 0.6 * (Math.min(4, people) - 1));

/**
 * Who comes along with this one: people they'd really be with (PARTIES), as many as the level can bear. The strong
 * tend to come alone or with a few hands, the weak in numbers. Always the lead first, and never more than four.
 */
export function encounterParty(lead: string, level: number, rng: Rng, opts: { room?: number; people?: number; allowed?: (id: string) => boolean } = {}): string[] {
  const most = Math.min(opts.room ?? ENCOUNTER_SCALING.maxGroup, ENCOUNTER_SCALING.maxGroup, level < 3 ? 1 + Number((opts.people ?? 1) > 1) : level < 6 ? 3 : 4);
  if (most <= 0) return [];
  const party = [lead];
  if (!scalableEnemy(lead) || most === 1) return party;
  const mates = (PARTIES.find(p => p.lead === lead)?.with ?? [lead]).filter(id => scalableEnemy(id) && suits(id, level) && (opts.allowed?.(id) ?? true));
  let left = budgetFor(level, opts.people ?? 1, rng) - COST[threatOf(lead) - 1]!;
  while (party.length < most) {
    const can = mates.filter(id => COST[threatOf(id) - 1]! <= left);
    if (!can.length) break;
    const next = rng.pick(can)!;
    party.push(next);
    left -= COST[threatOf(next) - 1]!;
  }
  // Whoever leads stands first.
  return party;
}

/** A believable fight for somebody of this level, out on the road (the fight report uses it too). */
export const ROAD_ENEMIES = ["raider", "roadside_cutpurse", "highway_bandit", "supply_raider", "road_marauder", "road_marksman", "rust_enforcer", "verge_cutpurse", "pass_ambusher", "camp_plunderer",
  "hungry_scrapper", "roadside_drunk", "rust_hanger_on", "road_crew_boss", "road_knifer", "deserter_rifleman", "deserter_breacher", "deserter_sergeant", "pit_fighter", "bounty_captain"];
export function fightParty(level: number, rng: Rng, people = 1, allowed: (id: string) => boolean = () => true): string[] {
  const lead = chooseEncounter(ROAD_ENEMIES.filter(id => scalableEnemy(id) && allowed(id)), level, rng);
  return lead ? encounterParty(lead, level, rng, { people, allowed }) : [];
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
  return fightParty(level, rng, participants.length, id => Number(s.worldFlags[`spawn:${id}`] ?? 1) > 0);
}
