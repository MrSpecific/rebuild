/** Shared, persistent skills for players and NPCs. All practice comes from resolved actions. */
import type { AreaState } from "./state";
import { Out, capitalize } from "./state";
import { TEMPLATES } from "./content";
import { t } from "./markup";
import type { Ability, Entity, Skill } from "./types";

export const SKILLS: Record<Skill, { name: string; stat: Ability; use: string }> = {
  melee: { name: "Melee", stat: "str", use: "Close combat; improves attack accuracy." },
  marksmanship: { name: "Marksmanship", stat: "agi", use: "Shooting and throwing; improves ranged accuracy." },
  athletics: { name: "Athletics", stat: "end", use: "Travel, fleeing and rushing; improves defense and escape rolls." },
  survival: { name: "Survival", stat: "wits", use: "Searching, tracking, fishing, butchering and approaching animals; improves searches, tracking and gentle animal contact." },
  crafting: { name: "Crafting", stat: "str", use: "Making equipment; improves the durability of crafted gear." },
  cooking: { name: "Cooking", stat: "wits", use: "Cooking and brewing; improves the food and energy in your results." },
  medicine: { name: "Medicine", stat: "wits", use: "Treating injuries; improves bandage healing." },
  stealth: { name: "Stealth", stat: "agi", use: "Hiding and sneaking past observers; improves concealment." },
  sleight: { name: "Sleight of Hand", stat: "agi", use: "Picking pockets and lifting things unnoticed." },
  lockpicking: { name: "Lockpicking", stat: "agi", use: "Opening locks quietly with picks." },
  perception: { name: "Perception", stat: "wits", use: "Scanning and observing; improves visual detection and noticing useful items." },
  hearing: { name: "Hearing", stat: "wits", use: "Listening for concealed people; improves detection by sound." },
};
const ABILITIES: Ability[] = ["str", "agi", "end", "wits"];

/** Defaults also apply to saved NPCs that predate skills; an explicit component overrides them. */
function npcDefault(e: Entity, skill: Skill): number {
  if (!e.npc) return 0;
  const role = e.npc.role;
  if (skill === "perception") return role === "guard" ? 5 : role === "raider" || role === "prey" ? 3 : 1;
  if (skill === "hearing") return role === "predator" ? 6 : role === "prey" ? 4 : role === "guard" ? 3 : 1;
  if (skill === "stealth") return role === "predator" ? 4 : role === "raider" ? 2 : 0;
  return 0;
}
export function skillThreshold(s: AreaState, level: number): number {
  return s.config.progression.skillXpStep * level * (level + 1) / 2;
}
export function skillXp(s: AreaState, e: Entity, skill: Skill): number {
  return e.skills?.[skill]?.xp ?? TEMPLATES[e.template ?? ""]?.skills?.[skill]?.xp ?? skillThreshold(s, npcDefault(e, skill));
}
export function skillLevel(s: AreaState, e: Entity, skill: Skill): number {
  const xp = skillXp(s, e, skill);
  let level = 0;
  while (level < s.config.progression.skillCap && xp >= skillThreshold(s, level + 1)) level++;
  return level;
}
export function skillBonus(s: AreaState, e: Entity, skill: Skill): number { return Math.floor(skillLevel(s, e, skill) / 2); }

export function levelFor(s: AreaState, xp: number): number { return 1 + Math.floor(xp / s.config.xp.perLevel); }

/** Each new character level grows the most-practiced eligible stat; no-history saves grow endurance. */
export function grantXp(s: AreaState, p: Entity, gain: number, note = ""): Out {
  const out = new Out();
  if (!p.player || !Number.isFinite(gain) || gain <= 0) return out;
  const before = levelFor(s, p.player.xp);
  p.player.xp += gain;
  const after = levelFor(s, p.player.xp);
  out.to(p.id, t("xp", `You gain ${gain} XP${note}.`));
  if (after > before && p.stats) {
    const evidence = { str: 0, agi: 0, end: 0, wits: 0, ...p.statPractice };
    const total = Object.values(evidence).reduce((a, b) => a + b, 0);
    const gains: Partial<Record<Ability, number>> = {};
    for (let level = before; level < after; level++) {
      const eligible = ABILITIES.filter((stat) => p.stats![stat] < s.config.progression.statCap);
      eligible.sort((a, b) => evidence[b] - evidence[a] || Number(b === "end") - Number(a === "end") || p.stats![a] - p.stats![b]);
      const stat = eligible[0];
      if (!stat) break;
      p.stats[stat]++;
      gains[stat] = (gains[stat] ?? 0) + 1;
      evidence[stat] = Math.max(0, evidence[stat] - Math.max(1, total / (after - before)));
    }
    p.statPractice = {};
    p.stats.maxHp += 4 * (after - before) + (gains.end ?? 0) * s.config.health.hpPerEnd;
    p.stats.hp = p.stats.maxHp;
    p.stats.hpCarry = 0;
    const growth = Object.entries(gains).map(([stat, n]) => `${stat.toUpperCase()} +${n}`).join(", ");
    out.to(p.id, t("xp", `*** You reach level ${after}! ${growth ? `Your practice pays off: ${growth}. ` : ""}Max HP ${p.stats.maxHp}. ***`));
    out.room(`${capitalize(p.name)} looks more confident. (Level ${after})`, p.id);
  }
  s.touch(p);
  return out;
}

/** Failed meaningful attempts teach a little. Invalid actions and repeated commands don't. */
export function practice(s: AreaState, e: Entity, skill: Skill, now: number, out: Out, success = true): void {
  if (!e.stats || e.conditions?.dead || e.stats.hp <= 0) return;
  const cfg = s.config.progression;
  const old = e.skills?.[skill];
  if (old?.practicedAt !== undefined && now - old.practicedAt < cfg.practiceCooldownSeconds * 1000) return;
  const before = skillLevel(s, e, skill);
  const gain = success ? cfg.successXp : cfg.failureXp;
  (e.skills ??= {})[skill] = { xp: Math.min(skillThreshold(s, cfg.skillCap), skillXp(s, e, skill) + gain), practicedAt: now };
  if (e.player) (e.statPractice ??= {})[SKILLS[skill].stat] = Math.min(10_000, (e.statPractice?.[SKILLS[skill].stat] ?? 0) + gain);
  const after = skillLevel(s, e, skill);
  if (after > before && e.player) {
    out.to(e.id, `Your ${SKILLS[skill].name} improves to ${after}/${cfg.skillCap}.`);
    out.merge(grantXp(s, e, cfg.characterXpPerSkillLevel * (after - before), " for developing your skills"));
  }
  s.touch(e);
}

export function skillsText(s: AreaState, e: Entity): string {
  return Object.entries(SKILLS).map(([key, def]) => {
    const skill = key as Skill, level = skillLevel(s, e, skill), capped = level >= s.config.progression.skillCap;
    return `${def.name}: ${level}/${s.config.progression.skillCap}${capped ? " (mastered)" : ` (${skillXp(s, e, skill) - skillThreshold(s, level)}/${skillThreshold(s, level + 1) - skillThreshold(s, level)} practice to next)`} — ${def.use} Trains ${def.stat.toUpperCase()}.`;
  }).join("\n");
}

export function improveMade(s: AreaState, maker: Entity, item: Entity, skill: "cooking" | "crafting"): void {
  const bonus = skillBonus(s, maker, skill);
  if (!bonus) return;
  if (skill === "cooking" && item.food) {
    item.food.nutrition = Math.round(item.food.nutrition * (1 + bonus * 0.05));
    if (item.food.energy) item.food.energy = Math.round(item.food.energy * (1 + bonus * 0.05));
  }
  if (skill === "crafting" && item.durability) item.durability = Math.ceil(item.durability * (1 + bonus * 0.1));
  s.touch(item);
}
