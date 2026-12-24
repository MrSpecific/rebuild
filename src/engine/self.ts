/**
 * What somebody is like, in a sentence: "good with bartering and archery, fit, muscled, and stealthy".
 *
 * Built from their stats and skills, never listing either. Stats show as looks once they stand out
 * from an ordinary person's; a few skills are things you'd say someone is (stealthy, light-fingered),
 * and the rest are things they're good with. The numbers are still in 'skills'.
 */
import { SKILLS, skillLevel } from "./progression";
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
/** Skills that are something you are. */
const ARE: Partial<Record<Skill, string>> = {
  stealth: "stealthy", sleight: "light-fingered", perception: "sharp-eyed", hearing: "keen-eared",
  athletics: "light on your feet", coercion: "intimidating", persuasion: "easy to listen to",
};
/** And the rest, as things you're good with. */
const WITH: Partial<Record<Skill, string>> = {
  melee: "fists and blades", marksmanship: "guns", archery: "archery", survival: "living off the land", crafting: "making things", cooking: "cooking",
  medicine: "patching people up", lockpicking: "locks", building: "building things", mechanics: "machines", animals: "animals", hacking: "computers", bartering: "bartering",
};
/** Level at which it's worth mentioning, and at which it's worth more than that. */
const GOOD = 2, GREAT = 6;

const list = (x: string[], and = "and") => (x.length < 3 ? x.join(` ${and} `) : `${x.slice(0, -1).join(", ")}, ${and} ${x.at(-1)}`);
const theirs = (text: string, you: boolean) => (you ? text : text.replace(/\byour\b/g, "their"));

export function buildWords(e: Entity): string[] {
  return (Object.keys(BUILD) as Stat[]).flatMap((k) => BUILD[k].find(([n]) => (e.stats?.[k] ?? 0) >= n)?.[1] ?? []);
}

/** The sentence. `skills`: which of theirs the observer knows about (all of your own). */
export function describe(s: AreaState, e: Entity, you: boolean, skills?: Skill[]): string | undefined {
  const known = (skills ?? (Object.keys(SKILLS) as Skill[])).map((k) => ({ k, n: skillLevel(s, e, k) })).filter((x) => x.n >= GOOD).sort((a, b) => b.n - a.n);
  const withs = known.filter((x) => WITH[x.k]);
  const great = withs.filter((x) => x.n >= GREAT).slice(0, 3), good = withs.filter((x) => x.n < GREAT).slice(0, Math.max(0, 4 - great.length));
  const words = (xs: typeof withs) => list(xs.map((x) => theirs(WITH[x.k]!, you)));
  const parts = [
    ...(great.length ? [`very good with ${words(great)}`] : []),
    ...(good.length ? [`good with ${words(good)}`] : []),
    ...buildWords(e),
    ...known.filter((x) => ARE[x.k]).slice(0, 4).map((x) => theirs(ARE[x.k]!, you)),
  ];
  return parts.length ? `${you ? "You're" : "They're"} ${list(parts)}.` : undefined;
}

/** You, as you'd put it yourself. */
export function describeSelf(s: AreaState, me: Entity): string {
  const learning = (Object.keys(SKILLS) as Skill[]).filter((k) => skillLevel(s, me, k) === 1).slice(0, 3).map((k) => SKILLS[k].name.toLowerCase());
  const known = describe(s, me, true);
  const getting = learning.length ? `You're getting the hang of ${list(learning)}.` : "";
  return [known ?? (getting ? "" : "Nothing much sets you apart yet, except that you're still here."), getting].filter(Boolean).join(" ");
}

/** Wounds, in words. */
export function woundWords(e: Entity, you: boolean): string {
  const p = e.stats ? e.stats.hp / e.stats.maxHp : 1;
  const be = you ? "You're" : "They're";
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
    isAwake(me, now) ? "" : `You're out cold, and will be for about ${minutesUntilWake(s, me, now)} minutes.`,
    describeSelf(s, me),
    `${woundWords(me, true)} ${needsWords(s, me)}`,
    on.length ? `${capitalize(list(on))}.` : "",
    [worn.length ? `You're wearing ${list(worn)}.` : "", hands.length ? `In your hands: ${list(hands)}.` : ""].filter(Boolean).join(" "),
  ].filter(Boolean).join("\n");
}

export { list as wordList };
/** A template's name without its article. */
export const bareName = (id: string) => (TEMPLATES[id]?.name ?? id).replace(/^(a|an|the|some) /, "");
