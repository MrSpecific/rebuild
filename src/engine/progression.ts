/** Shared, persistent skills for players and NPCs. All practice comes from resolved actions. */
import type { AreaState } from "./state";
import { Out, capitalize } from "./state";
import { TEMPLATES } from "./content";
import { t } from "./markup";
import { jot } from "./journal";
import { fitnessOf } from "./fitness";
import type { Ability, Entity, Skill } from "./types";

export const SKILLS: Record<Skill, { name: string; stat: Ability; use: string }> = {
  melee: { name: "Melee", stat: "str", use: "Close combat; improves attack accuracy." },
  marksmanship: { name: "Marksmanship", stat: "agi", use: "Guns and throwing; improves ranged accuracy." },
  athletics: { name: "Athletics", stat: "end", use: "Travel, fleeing and rushing; improves defense and escape rolls." },
  survival: { name: "Survival", stat: "wits", use: "Searching, tracking, fishing, butchering and approaching animals; improves searches, tracking and gentle animal contact." },
  crafting: { name: "Crafting", stat: "str", use: "Making equipment; improves the durability of crafted gear." },
  cooking: { name: "Cooking", stat: "wits", use: "Cooking and brewing; improves the food and energy in your results." },
  medicine: { name: "First Aid", stat: "wits", use: "Bandaging, reviving and nursing people through sickness." },
  stealth: { name: "Stealth", stat: "agi", use: "Hiding and sneaking past observers; improves concealment." },
  sleight: { name: "Sleight of Hand", stat: "agi", use: "Picking pockets and lifting things unnoticed." },
  lockpicking: { name: "Lockpicking", stat: "agi", use: "Opening locks quietly with picks." },
  perception: { name: "Perception", stat: "wits", use: "Scanning and observing; improves visual detection and noticing useful items." },
  hearing: { name: "Hearing", stat: "wits", use: "Listening for concealed people; improves detection by sound." },
  archery: { name: "Archery", stat: "agi", use: "Shooting with bows and crossbows." },
  building: { name: "Building", stat: "str", use: "Putting up barricades, doors and shelters; they stand up to more." },
  mechanics: { name: "Mechanics", stat: "wits", use: "Repairs, weapon care and stripping machines for parts." },
  animals: { name: "Animal Handling", stat: "wits", use: "Gentling and taming animals." },
  hacking: { name: "Hacking", stat: "wits", use: "Getting old machines and computers to talk." },
  bartering: { name: "Bartering", stat: "wits", use: "Better prices, both ways, and haggling." },
  persuasion: { name: "Persuasion", stat: "wits", use: "Calming people down and holding their attention." },
  coercion: { name: "Coercion", stat: "str", use: "Frightening people into giving way." },
  meditation: { name: "Meditation", stat: "wits", use: "Getting your energy back quickly, somewhere quiet." },
};

/**
 * Skills that used to be part of a broader one. Until it's practised itself, one of these starts from
 * half of what the broader skill has (all of it for NPCs, whose templates were written before the split).
 */
const PART_OF: Partial<Record<Skill, Skill>> = { archery: "marksmanship", building: "crafting", mechanics: "crafting", animals: "survival" };
const ABILITIES: Ability[] = ["str", "agi", "end", "wits"];

/** Defaults also apply to saved NPCs that predate skills; an explicit component overrides them. */
function npcDefault(e: Entity, skill: Skill): number {
  if (!e.npc) return 0;
  const role = e.npc.role;
  if (skill === "perception") return role === "guard" ? 5 : role === "raider" || role === "prey" ? 3 : 1;
  if (skill === "hearing") return role === "predator" ? 6 : role === "prey" ? 4 : role === "guard" ? 3 : 1;
  if (skill === "stealth") return role === "predator" ? 4 : role === "raider" ? 2 : 0;
  if (skill === "bartering") return role === "trader" ? 4 : 0;
  return 0;
}
/**
 * Two scales. A skill's *level* is what the player sees: 0 to the configured cap, each one costing more practice than the last.
 * Its *power* is what the dice see: a point every 3 levels up to 30, then one every 10, so mastery counts for
 * something but never makes a d20 pointless. Levels are read off saved practice, so changing either changes nobody's save.
 */
const tables = new Map<string, number[]>();
/** Practice needed for each level, 0 to the cap. */
function thresholds(s: AreaState): number[] {
  const c = s.config.progression;
  const key = [c.skillCap, c.skillXpStep, c.earlyLevels, c.levelsPerPower, c.lateGrowth].join();
  const known = tables.get(key);
  if (known) return known;
  const table = [0];
  let total = 0;
  for (let level = 1; level <= c.skillCap; level++) {
    const early = Math.min(level, c.earlyLevels);
    total += c.skillXpStep * Math.ceil(early / c.levelsPerPower) / c.levelsPerPower * c.lateGrowth ** Math.max(0, level - c.earlyLevels);
    table.push(Math.ceil(total - 1e-6));
  }
  tables.set(key, table);
  return table;
}
export function skillThreshold(s: AreaState, level: number): number { return thresholds(s)[Math.max(0, Math.min(level, s.config.progression.skillCap))]!; }
/** Practice that gives this much power (NPCs' skills are written as power). */
export function powerThreshold(s: AreaState, power: number): number {
  const c = s.config.progression, early = c.earlyLevels / c.levelsPerPower;
  return skillThreshold(s, power <= early ? power * c.levelsPerPower : c.earlyLevels + (power - early) * c.lateLevelsPerPower);
}
export function skillXp(s: AreaState, e: Entity, skill: Skill): number {
  const own = e.skills?.[skill]?.xp ?? TEMPLATES[e.template ?? ""]?.skills?.[skill]?.xp;
  if (own !== undefined) return own;
  const whole = PART_OF[skill];
  if (whole) return e.npc ? skillXp(s, e, whole) : Math.floor(skillXp(s, e, whole) / 2);
  return powerThreshold(s, npcDefault(e, skill));
}
export function skillLevel(s: AreaState, e: Entity, skill: Skill): number {
  const xp = skillXp(s, e, skill), table = thresholds(s);
  let level = 0;
  while (level < table.length - 1 && xp >= table[level + 1]!) level++;
  return level;
}
/** Power with its fraction, for prices, chances and percentages, so every level is worth a little. */
export function skillEdge(s: AreaState, e: Entity, skill: Skill): number {
  const c = s.config.progression, level = skillLevel(s, e, skill);
  return Math.min(level, c.earlyLevels) / c.levelsPerPower + Math.max(0, level - c.earlyLevels) / c.lateLevelsPerPower;
}
/** Power in whole points, for rolls: 0 to 10 over the first 30 levels, 17 at 100, 27 at 200. */
export function skillPower(s: AreaState, e: Entity, skill: Skill): number { return Math.floor(skillEdge(s, e, skill) + 1e-9); }
export function skillBonus(s: AreaState, e: Entity, skill: Skill): number { return Math.floor(skillPower(s, e, skill) / 2); }

/**
 * Character levels: 100 XP to level 2, then every level is 50 XP further than the last (150, 200, 250...), with no cap.
 * Early levels come quickly, and later ones are something you've worked for.
 */
export function xpForLevel(cfg: AreaState["config"], level: number): number {
  const n = Math.max(0, level - 1);
  return n * cfg.xp.perLevel + n * (n - 1) / 2 * cfg.xp.stepGrowth;
}
export function levelFor(s: Pick<AreaState, "config">, xp: number): number {
  const { perLevel: a, stepGrowth: g } = s.config.xp;
  if (!(xp > 0)) return 1;
  if (!g) return 1 + Math.floor(xp / a);
  // Solve n*a + n(n-1)/2*g = xp for whole steps taken.
  let level = 1 + Math.floor((g / 2 - a + Math.sqrt((a - g / 2) ** 2 + 2 * g * xp)) / g);
  while (xpForLevel(s.config, level + 1) <= xp) level++;
  while (level > 1 && xpForLevel(s.config, level) > xp) level--;
  return level;
}

/** Which curve a player's XP is counted on. Saves from before every step was longer keep their level, and how far through it they were. */
export const XP_CURVE = 2;
export function keepLevel(cfg: AreaState["config"], p: Entity): boolean {
  if (!p.player || p.player.xpCurve === XP_CURVE) return false;
  const old = Number.isFinite(p.player.xp) ? Math.max(0, p.player.xp) / 100 : 0, level = 1 + Math.floor(old);
  const from = xpForLevel(cfg, level);
  p.player.xp = Math.floor(from + (old % 1) * (xpForLevel(cfg, level + 1) - from));
  p.player.xpCurve = XP_CURVE;
  return true;
}

/** Each new character level grows the most-practiced eligible stat; no-history saves grow endurance. */
export function grantXp(s: AreaState, p: Entity, gain: number, note: string | undefined = ""): Out {
  const out = new Out();
  if (!p.player || !Number.isFinite(gain) || gain <= 0) return out;
  const before = levelFor(s, p.player.xp);
  p.player.xp += gain;
  const after = levelFor(s, p.player.xp);
  if (note !== undefined) out.to(p.id, t("xp", `You gain ${gain} XP${note}.`));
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
    // A second wind, not a cure.
    if (p.stats.hp > 0) p.stats.hp = Math.min(p.stats.maxHp, p.stats.hp + Math.round(p.stats.maxHp * s.config.health.levelUpHeal));
    const growth = Object.entries(gains).map(([stat, n]) => `${stat.toUpperCase()} +${n}`).join(", ");
    out.to(p.id, t("xp", `*** You reach level ${after}! ${growth ? `Your practice pays off: ${growth}. ` : ""}Max HP ${p.stats.maxHp}. ***`));
    jot(p, { at: s.now, kind: "self", text: `Reached level ${after}`, area: s.area.id });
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
  // The people of the world get better at things too, but only so far.
  const most = Math.max(skillXp(s, e, skill), skillThreshold(s, e.player ? cfg.skillCap : cfg.earlyLevels));
  // The better a player is, the less one more go teaches them.
  const gain = Math.round((success ? cfg.successXp : cfg.failureXp) / (e.player ? 1 + before / cfg.practiceHalvesAt : 1) * 100) / 100;
  (e.skills ??= {})[skill] = { xp: Math.min(most, skillXp(s, e, skill) + gain), practicedAt: now };
  if (e.player) (e.statPractice ??= {})[SKILLS[skill].stat] = Math.min(10_000, (e.statPractice?.[SKILLS[skill].stat] ?? 0) + (success ? cfg.successXp : cfg.failureXp));
  const after = skillLevel(s, e, skill);
  if (after > before && e.player) {
    out.to(e.id, `Your ${SKILLS[skill].name} improves to ${after}.`);
    out.merge(grantXp(s, e, Math.max(cfg.characterXpPerSkillLevel, Math.round(after / 10)) * (after - before), undefined));
  }
  s.touch(e);
}

/** What you've worked at, best first, then what you haven't. */
export function skillsText(s: AreaState, e: Entity): string {
  const cap = s.config.progression.skillCap;
  const all = (Object.keys(SKILLS) as Skill[]).map((skill) => ({ skill, xp: skillXp(s, e, skill), level: skillLevel(s, e, skill) }));
  const worked = all.filter((x) => x.xp > 0).sort((a, b) => b.xp - a.xp);
  const fresh = all.filter((x) => x.xp <= 0).map((x) => SKILLS[x.skill].name);
  const st = e.stats;
  return [
    ...worked.map(({ skill, xp, level }) => `${SKILLS[skill].name}: ${level}/${cap}${level >= cap ? " (mastered)" : ` (${Math.floor(xp - skillThreshold(s, level))}/${skillThreshold(s, level + 1) - skillThreshold(s, level)} to next)`}`),
    ...(fresh.length ? [`${worked.length ? "Not yet tried" : "Nothing practised yet"}: ${fresh.join(", ")}.`] : []),
    ...(st ? [`STR ${st.str}  AGI ${st.agi}  END ${st.end}  WITS ${st.wits}${e.player ? `  Fitness ${Math.floor(fitnessOf(s, e))}/100` : ""}`] : []),
  ].join("\n");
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
