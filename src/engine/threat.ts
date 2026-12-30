/** How dangerous somebody is, how well they fight together, and how they like to go about it. No behaviour here: that's squads.ts. */
import { TEMPLATES } from "./content";
import { mod, parseDice } from "./rng";
import { weaponDamage } from "./ballistics";
import type { Entity, FightStyle, Weapon } from "./types";

export type Threat = 1 | 2 | 3 | 4 | 5;
export const THREAT_WORDS = ["easy", "fair", "tough", "hard", "deadly"] as const;
export type ThreatWord = (typeof THREAT_WORDS)[number];

/** Average damage of one blow with this, before anybody's strength. */
export function averageBlow(w: Weapon | undefined): number {
  const d = parseDice(w ? w.ranged ? weaponDamage(w) : w.damage : "1d2");
  return d.count * (d.sides + 1) / 2 + d.bonus;
}

/** Broad strength bands from real health, physical attributes and starting weapons and armor. Read off the template, so a wound doesn't change it. */
export function threatOf(who: Entity | string): Threat {
  const t = TEMPLATES[typeof who === "string" ? who : who.template ?? ""];
  const set = (typeof who === "string" ? undefined : who.npc?.threat) ?? t?.npc?.threat;
  if (set) return Math.max(1, Math.min(5, set)) as Threat;
  const stats = t?.stats ?? (typeof who === "string" ? undefined : who.stats);
  if (!stats) return 1;
  const armor = t?.wear ? TEMPLATES[t.wear]?.armor?.soak ?? 0 : 0;
  // What's written on the gun, not what the round does: a gun changes how a fight goes, not how good they are at it.
  const dice = parseDice(((t?.wield && TEMPLATES[t.wield]?.weapon) || (t?.npc ?? (who as Entity).npc)?.attack)?.damage ?? "1d2");
  const damage = dice.count * (dice.sides + 1) / 2 + dice.bonus;
  const score = stats.maxHp + 2 * mod(stats.str) + mod(stats.agi) + 4 * damage + 5 * armor;
  return score <= 30 ? 1 : score <= 48 ? 2 : score <= 70 ? 3 : 4;
}

/** What that threat amounts to for somebody of this level: a sergeant is never easy, but a raider becomes so. */
export function threatWord(threat: Threat, level: number): ThreatWord {
  const par = Math.min(4, 1.5 + (Math.max(1, level) - 1) * 0.15), over = threat - par;
  return THREAT_WORDS[over < -0.9 ? 0 : over < 0.2 ? 1 : over < 1.2 ? 2 : over < 2.2 ? 3 : 4]!;
}

/** 0: everybody for themselves. 1: used to each other. 2: they've a plan. 3: trained for it. */
export type Drill = 0 | 1 | 2 | 3;
const FACTION_DRILL: Record<string, Drill> = {
  continuity: 3, canada: 3, mexico: 3, redoubt: 2, vancouver: 2, trail_wardens: 2, caravan_cooperative: 2, checkpoint_deserters: 3, outlaw_hunters: 2,
  council: 1, commons: 1, town_watch: 1, ash_circle: 1, marsh_raiders: 1, rust_gang: 1, bridge_racket: 1, road_thieves: 0, independent: 0,
};
export function drillOf(e: Entity): Drill {
  const set = e.npc?.drill ?? TEMPLATES[e.template ?? ""]?.npc?.drill;
  if (set !== undefined) return Math.max(0, Math.min(3, set)) as Drill;
  if (e.npc?.role === "predator") return 0;
  return FACTION_DRILL[String(e.attrs?.faction ?? "")] ?? 0;
}

const LEADERS = new Set(["pdx_rust_boss", "pdx_road_captain", "wa_garrison_sergeant", "wa_militia_captain"]);
export const leads = (e: Entity): boolean => !!(e.npc?.leads ?? TEMPLATES[e.template ?? ""]?.npc?.leads) || LEADERS.has(e.template ?? "");

export function styleOf(e: Entity): FightStyle {
  const set = e.npc?.style ?? TEMPLATES[e.template ?? ""]?.npc?.style;
  if (set) return set;
  if (["prey", "predator", "livestock"].includes(e.npc?.role ?? "")) return "brawler";
  const t = threatOf(e), st = TEMPLATES[e.template ?? ""]?.stats ?? e.stats;
  if (drillOf(e) >= 2) return "soldier";
  if (t >= 3 && (st?.str ?? 10) >= 16) return "brute";
  if (t >= 2 && (st?.agi ?? 10) >= 16) return "skirmisher";
  return "brawler";
}
