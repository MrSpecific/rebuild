/**
 * What somebody is like, in a sentence: "good with bartering and archery, fit, muscled, and stealthy".
 *
 * Built from their stats and skills, never listing either. Stats show as looks once they stand out
 * from an ordinary person's; a few skills are things you'd say someone is (stealthy, light-fingered),
 * and the rest are things they're good with. The numbers are still in 'skills'.
 */
import { SKILLS, skillLevel } from "./progression";
import { hygieneDescription } from "./hygiene";
import { contractedBe, pronoun, pronounLine } from "./pronouns";
import { TEMPLATES } from "./content";
import { capitalize, isAwake, minutesUntilWake, type AreaState } from "./state";
import { statusView } from "./statuses";
import type { Entity, Skill } from "./types";

type Stat = "str" | "agi" | "end" | "wits";
/** What shows from outside, from noticeable to remarkable. */
const BUILD: Record<Stat, [number, string][]> = {
  end: [[21, "tireless"], [17, "tough"], [14, "fit"]],
  str: [[21, "built like a truck"], [17, "muscled"], [14, "strong"]],
  agi: [[21, "lightning quick"], [17, "quick"], [14, "nimble"]],
  wits: [[21, "sharp as a tack"], [17, "sharp"], [14, "quick-witted"]],
};
/** And how they've kept it up (fitness.ts). */
const SHAPE: [number, string][] = [[80, "in superb shape"], [60, "in great shape"], [40, "in good shape"]];
/** Skills that are something you are. */
const ARE: Partial<Record<Skill, string>> = {
  stealth: "stealthy", sleight: "light-fingered", perception: "sharp-eyed", hearing: "keen-eared",
  athletics: "light on your feet", coercion: "intimidating", persuasion: "easy to listen to",
};
/** And the rest, as things you're good with. */
const WITH: Partial<Record<Skill, string>> = {
  melee: "fists and blades", marksmanship: "guns", archery: "archery", survival: "living off the land", crafting: "making things", cooking: "cooking",
  medicine: "patching people up", lockpicking: "locks", building: "building things", mechanics: "machines", animals: "animals", hacking: "computers", bartering: "bartering", meditation: "sitting still",
};
/** How well, by skill level. Below the last of these it isn't worth mentioning, only learning. */
const HOW: [number, string, string][] = [
  [85, "legendary", "famously "], [60, "masterful", "remarkably "], [36, "superb", "remarkably "], [18, "very good", "very "], [6, "good", ""],
];
const GOOD = 6, LEARNING = 3;
const how = (n: number) => HOW.find(([at]) => n >= at)!;

const list = (x: string[], and = "and") => (x.length < 3 ? x.join(` ${and} `) : `${x.slice(0, -1).join(", ")}, ${and} ${x.at(-1)}`);
const theirs = (text: string, you: boolean, e: Entity) => (you ? text : text.replace(/\byour\b/g, pronoun(e, "determiner")));

export function buildWords(e: Entity): string[] {
  const shape = SHAPE.find(([n]) => (e.player?.fitness?.level ?? 0) >= n)?.[1];
  return [...(Object.keys(BUILD) as Stat[]).flatMap((k) => BUILD[k].find(([n]) => (e.stats?.[k] ?? 0) >= n)?.[1] ?? []), ...(shape ? [shape] : [])];
}

/** The sentence. `skills`: which of theirs the observer knows about (all of your own). */
export function describe(s: AreaState, e: Entity, you: boolean, skills?: Skill[]): string | undefined {
  const known = (skills ?? (Object.keys(SKILLS) as Skill[])).map((k) => ({ k, n: skillLevel(s, e, k) })).filter((x) => x.n >= GOOD).sort((a, b) => b.n - a.n);
  const withs = known.filter((x) => WITH[x.k]);
  const words = (xs: typeof withs) => list(xs.map((x) => theirs(WITH[x.k]!, you, e)));
  const parts = [
    ...HOW.flatMap(([, word]) => {
      const xs = withs.slice(0, 4).filter((x) => how(x.n)[1] === word);
      return xs.length ? [`${word} with ${words(xs)}`] : [];
    }),
    ...buildWords(e),
    ...known.filter((x) => ARE[x.k]).slice(0, 4).map((x) => how(x.n)[2] + theirs(ARE[x.k]!, you, e)),
  ];
  return parts.length ? `${you ? "You're" : contractedBe(e)} ${list(parts)}.` : undefined;
}

/** You, as you'd put it yourself. */
export function describeSelf(s: AreaState, me: Entity): string {
  const learning = (Object.keys(SKILLS) as Skill[]).filter((k) => { const n = skillLevel(s, me, k); return n >= LEARNING && n < GOOD; }).slice(0, 3).map((k) => SKILLS[k].name.toLowerCase());
  const known = describe(s, me, true);
  const getting = learning.length ? `You're getting the hang of ${list(learning)}.` : "";
  return [known ?? (getting ? "" : "Nothing much sets you apart yet, except that you're still here."), getting].filter(Boolean).join(" ");
}

/** Wounds, in words. */
export function woundWords(e: Entity, you: boolean): string {
  const p = e.stats ? e.stats.hp / e.stats.maxHp : 1;
  const be = you ? "You're" : contractedBe(e);
  return p >= 1 ? `${be} unhurt.` : p >= 0.75 ? `${be} scratched and bruised, nothing worse.` : p >= 0.5 ? `${be} hurt, and it shows.` : p >= 0.25 ? `${be} badly hurt.` : `${be} barely standing.`;
}

export function needsWords(s: AreaState, me: Entity): string {
  const n = me.needs!, c = s.config;
  const en = n.energy ?? 100;
  return `You feel ${n.hunger < 30 ? "well fed" : n.hunger < c.needs.warnAt ? "peckish" : n.hunger < 100 ? "hungry" : "starving"}, ${n.thirst < 30 ? "hydrated" : n.thirst < c.needs.warnAt ? "a bit thirsty" : n.thirst < 100 ? "thirsty" : "parched"} and ${en > 70 ? "rested" : en > c.energy.warnAt ? "a little tired" : en > c.energy.minToMove ? "tired" : "exhausted"}.`;
}

/** 'inspect self'. */
export function lookAtSelf(s: AreaState, me: Entity, now: number): string {
  const eq = me.equipment ?? {};
  const mine = (id: string | undefined) => { const e = s.get(id); return e?.loc.in === me.id ? e : undefined; };
  const hands = [mine(eq.weapon), mine(eq.offhand)].filter((e): e is Entity => !!e).map((e) => e.name);
  const worn = [...new Set([mine(eq.armor), ...Object.values(eq.gear ?? {}).map(mine)])].filter((e): e is Entity => !!e).map((e) => e.name);
  const on = statusView(s, me, now).map((x) => x.name);
  return [
    pronounLine(me),
    isAwake(me, now) ? "" : `You're out cold, and will be for about ${minutesUntilWake(s, me, now)} minutes.`,
    describeSelf(s, me),
    hygieneDescription(me, true, now),
    `${woundWords(me, true)} ${needsWords(s, me)}`,
    on.length ? `${capitalize(list(on))}.` : "",
    [worn.length ? `You're wearing ${list(worn)}.` : "", hands.length ? `In your hands: ${list(hands)}.` : ""].filter(Boolean).join(" "),
  ].filter(Boolean).join("\n");
}

export { list as wordList };
/** A template's name without its article. */
export const bareName = (id: string) => (TEMPLATES[id]?.name ?? id).replace(/^(a|an|the|some) /, "");
