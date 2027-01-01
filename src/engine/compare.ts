/**
 * Is this better than what I've got? One answer for the pack, shops, trades, finds and 'inspect'.
 *
 * Things are only weighed against others that do the same job: melee against melee, guns and bows
 * against each other, clothing and bags by the body slot they'd take, lamps, radios, and tools by
 * what they're for. Something you carry is weighed against what you're using; something you don't,
 * against the best you own. The numbers are the ones the engine rolls with, so grime, grades and
 * your own practice with that kind of weapon all count.
 */
import { weaponDamage } from "./ballistics";
import { givenName, inFull, isGear } from "./item-names";
import { qualityOf, type Capability } from "./capabilities";
import { SLOT_NAMES } from "./carry";
import { TEMPLATES } from "./content";
import { maxDurability } from "./interact";
import { wareKind } from "./listing";
import { plain, t as mk } from "./markup";
import { foodEnergy } from "./nutrition";
import { skillBonus } from "./progression";
import { averageRoll } from "./quality";
import { mod } from "./rng";
import { stackName } from "./stacks";
import type { AreaState } from "./state";
import { weaponTraits } from "./tactics";
import type { Armor, DamageType, Entity, Weapon } from "./types";
import { upkeepAccuracy, upkeepDamage } from "./upkeep";

const graded = (i: Entity) => (isGear(i) ? inFull(i) : stackName(i));

export type Verdict = "better" | "worse" | "mixed" | "same";
export interface Difference { text: string; good: boolean }
export interface Versus {
  verdict: Verdict;
  /** What it was weighed against ("hunting knife"); absent when you have nothing of the kind. */
  with?: string;
  /** What's different, the things that matter most first. */
  diffs: Difference[];
  /** The one or two that matter most, for a row. */
  short: string;
  /** The whole comparison as a sentence. */
  line: string;
}

/** One thing worth comparing. `say` words a difference (a plain "+2 damage" otherwise). */
interface Trait { id: string; label: string; value: number; say?: (by: number) => string; /** Only decides between things that are otherwise equal. */ minor?: boolean; /** Smaller differences than this aren't worth a mention. */ least?: number }
interface Measure { group: string; traits: Trait[]; /** How good it is all told, for when it's better in one way and worse in another. */ score: number; notes: string[]; /** It only takes certain things, so bigger isn't simply better. */ only?: string }

/** What tools are compared by: the jobs where a better one makes a difference. */
const TOOL_JOBS: Partial<Record<Capability, string>> = {
  pry: "prying", unlock: "locks", dig: "digging", hammer: "hammering", climb: "climbing", fishing: "fishing", cookware: "cooking",
  bedding: "sleeping on", scope: "seeing far", sharpen: "sharpening", gun_care: "cleaning guns", bow_care: "bowstrings", ignite: "lighting fires", repair: "repairs",
};
const AGAINST: Record<DamageType, string> = { ballistic: "against gunfire", slash: "against cuts", pierce: "against stabs", blunt: "against blows" };
/** Scores closer than this share of each other are a toss-up. */
const CLOSE = 0.1;

const num = (n: number) => String(Math.round(Math.abs(n) * 10) / 10);
const signed = (n: number) => `${n > 0 ? "+" : "−"}${num(n)}`;
const bare = (name: string) => name.replace(/^(a|an|the|some) /i, "");

function weaponMeasure(s: AreaState, me: Entity, item: Entity): Measure {
  const w: Weapon = { ...TEMPLATES[item.template ?? ""]?.weapon, ...item.weapon! };
  const traits = weaponTraits(w, item), cc = s.config.combat;
  const style = w.styles?.[0] ?? (w.ranged ? "shoot" : "bash");
  const str = mod(me.stats?.str ?? 10), agi = mod(me.stats?.agi ?? 10);
  const damage = Math.max(1, averageRoll(weaponDamage(w)) + upkeepDamage(item) + (!w.ranged ? str : traits.draw ? Math.max(0, str) : 0));
  const accuracy = (w.accuracy ?? 0) + (cc.styles[style]?.accuracy ?? 0) + upkeepAccuracy(item)
    + skillBonus(s, me, !w.ranged ? "melee" : traits.draw ? "archery" : "marksmanship") + (w.ranged ? traits.profile.near ?? -4 : 0);
  const far = w.ranged ? traits.profile.far ?? -6 : 0;
  const hits = Math.min(0.95, Math.max(0.05, (21 - cc.baseDefense + accuracy + (w.ranged ? agi : str)) / 20));
  return {
    group: w.ranged ? "ranged" : "melee",
    traits: [
      { id: "damage", label: "damage", value: damage },
      { id: "accuracy", label: "accuracy", value: accuracy },
      { id: "far", label: "at long range", value: far, least: 2, say: (by) => `${by > 0 ? "better" : "worse"} at long range` },
      ...(traits.magazine ? [{ id: "magazine", label: "rounds loaded", value: traits.magazine, minor: true }] : []),
      ...wearTrait(item),
    ],
    score: hits * damage * (1 + 0.03 * far),
    notes: [traits.twoHanded ? "Needs both hands" : "", w.ammo && !s.countOf(me.id, w.ammo) ? `You have no ${bare(TEMPLATES[w.ammo]?.name ?? "ammunition")} for it` : ""].filter(Boolean),
  };
}

function wearTrait(item: Entity): Trait[] {
  const max = maxDurability(item);
  // A quarter more life is worth having; a few scratches aren't.
  return max ? [{ id: "wear", label: "uses left", value: Math.max(0, max - Number(item.attrs?.worn ?? 0)), minor: true, least: max / 4, say: (by) => by > 0 ? "lasts longer" : "wears out sooner" }] : [];
}

function armorMeasure(item: Entity): Measure {
  const a: Armor = { ...TEMPLATES[item.template ?? ""]?.armor, ...item.armor! };
  const warmth = Number(item.attrs?.insulation ?? 0);
  const resist = Object.keys(AGAINST) as DamageType[];
  return {
    group: item.wearable ? `wear:${item.wearable.slot}` : "armor",
    traits: [
      { id: "soak", label: "protection", value: a.soak },
      { id: "dodge", label: "dodging", value: -(a.bulk ?? 0) },
      ...resist.map((r) => ({ id: r, label: AGAINST[r], value: a.resist?.[r] ?? 0 })),
      { id: "warmth", label: "warmth", value: warmth },
      ...wearTrait(item),
    ],
    score: 1 + a.soak + resist.reduce((n, r) => n + (a.resist?.[r] ?? 0), 0) / 4 - 0.4 * (a.bulk ?? 0) + 0.2 * warmth,
    notes: [],
  };
}

function wearableMeasure(item: Entity): Measure {
  const g = item.wearable!, of = (key: string) => Number(item.attrs?.[key] ?? 0);
  const traits: Trait[] = [
    { id: "carry", label: "carry", value: g.carry },
    { id: "space", label: "space inside", value: item.container?.capacity ?? 0 },
    { id: "warmth", label: "warmth", value: of("insulation") },
    { id: "stealth", label: "stealth", value: of("stealth") },
    { id: "search", label: "searching", value: of("search") },
    { id: "shade", label: "shade", value: of("shade") },
  ];
  return {
    group: `wear:${g.slot}`, traits, score: traits.reduce((n, t) => n + t.value * (t.id === "carry" || t.id === "space" ? 0.3 : 1), 0),
    only: g.holds?.join(),
    notes: [g.holds?.length ? `Only takes ${g.holdsLabel ?? "certain things"}` : ""].filter(Boolean),
  };
}

/** What sort of job a thing does and how well, or undefined for things that aren't chosen between. */
function measure(s: AreaState, me: Entity, item: Entity): Measure | undefined {
  if (item.kind !== "item") return undefined;
  if (item.weapon) return weaponMeasure(s, me, item);
  if (item.armor) return armorMeasure(item);
  if (item.wearable) return wearableMeasure(item);
  if (item.lamp) return { group: "lamp", score: item.lamp.hours, notes: [], traits: [
    { id: "hours", label: "hours of light", value: item.lamp.hours },
    { id: "charge", label: item.lamp.flame ? "% fuel" : "% battery", value: Math.ceil(item.lamp.charge), minor: true, least: 10, say: (by) => `${signed(by)}${item.lamp!.flame ? "% fuel" : "% battery"}` },
  ] };
  if (item.radio) {
    const range = item.radio.rangePerWattKm * Math.sqrt(item.radio.maxPowerW);
    return { group: `radio:${item.radio.band}`, score: 1 + range, notes: item.radio.maxPowerW ? [] : ["Only listens"], traits: [
      { id: "range", label: "km range", value: range, least: 0.1 }, { id: "channels", label: "channels", value: item.radio.channels, minor: true },
    ] };
  }
  const heals = item.attrs?.heals ? averageRoll(String(item.attrs.heals)) : 0;
  if (heals) return { group: "healing", score: heals, notes: [], traits: [{ id: "heals", label: "health", value: heals }] };
  if (item.food) {
    const f = item.food, energy = foodEnergy(item);
    return { group: "food", score: f.nutrition + f.water + energy, notes: [], traits: [
      { id: "nutrition", label: "against hunger", value: f.nutrition }, { id: "water", label: "against thirst", value: f.water }, { id: "energy", label: "energy", value: energy },
      ...(item.portions ? [{ id: "portions", label: "servings", value: item.portions.remaining, minor: true }] : []),
    ] };
  }
  const kind = wareKind(item.template, item);
  if (kind !== "tools" && kind !== "outdoors") return undefined;
  const job = (Object.keys(TOOL_JOBS) as Capability[]).map((cap) => ({ cap, q: qualityOf(item, cap) })).sort((a, b) => b.q - a.q)[0]!;
  return job.q ? toolMeasure(item, job.cap) : undefined;
}

function toolMeasure(item: Entity, cap: Capability): Measure {
  const q = qualityOf(item, cap);
  return { group: `tool:${cap}`, score: q, notes: [], traits: [{ id: "quality", label: TOOL_JOBS[cap]!, value: q, say: (by) => `${by > 0 ? "better" : "worse"} for ${TOOL_JOBS[cap]}` }, ...(item.weapon ? [] : wearTrait(item))] };
}

/** Eaten and used up, not chosen between: only compared when asked. */
const usedUp = (group: string) => group === "food" || group === "healing";

function differences(a: Measure, b: Pick<Measure, "traits"> | undefined): { main: Difference[]; minor: Difference[] } {
  const main: Difference[] = [], minor: Difference[] = [];
  for (const id of new Set([...a.traits, ...(b?.traits ?? [])].map((x) => x.id))) {
    const x = a.traits.find((t) => t.id === id), y = b?.traits.find((t) => t.id === id), t = (x ?? y)!;
    if (t.minor && (!x || !y)) continue;
    const by = (x?.value ?? 0) - (y?.value ?? 0);
    if (Math.abs(by) < Math.max(0.05, x?.least ?? 0, y?.least ?? 0)) continue;
    (t.minor ? minor : main).push({ text: t.say?.(by) ?? `${signed(by)} ${t.label}`, good: by > 0 });
  }
  return { main, minor };
}

function verdictOf(a: Measure, b: Measure | undefined, main: Difference[], minor: Difference[]): Verdict {
  const deciding = main.length ? main : minor;
  if (!deciding.length) return "same";
  if (deciding.every((d) => d.good)) return "better";
  if (deciding.every((d) => !d.good)) return "worse";
  const mine = a.score, theirs = b?.score ?? 0, gap = mine - theirs;
  if (!main.length || Math.abs(gap) <= CLOSE * Math.max(Math.abs(mine), Math.abs(theirs))) return "mixed";
  return gap > 0 ? "better" : "worse";
}

const WORDS: Record<Verdict, string> = { better: "Better than", worse: "Worse than", mixed: "A toss-up with", same: "No better or worse than" };

function weigh(a: Measure, b: Measure | undefined, other: { name?: string; said: string; nothing?: boolean }): Versus {
  const { main, minor } = differences(a, b);
  const diffs = [...main, ...minor], found = verdictOf(a, b, main, minor);
  const verdict = found === "better" && b && a.only && a.only !== b.only ? "mixed" : found;
  const notes = a.notes.filter((n) => !b?.notes.includes(n));
  const list = diffs.map((d) => mk(d.good ? "good" : "bad", d.text)).join(", ");
  return { verdict, with: other.name, diffs, short: (main.length ? main : minor).slice(0, 2).map((d) => d.text).join(", "), line: [`${other.nothing ? other.said : `${WORDS[verdict]} ${other.said}`}${list ? `: ${list}` : ""}.`, ...notes.map((n) => `${n}.`)].join(" ") };
}

/** Everything someone owns: in hand, worn, loose, and in bags whether worn or not. */
function owned(s: AreaState, me: Entity): Entity[] {
  return s.held(me.id).filter((e) => e.kind === "item");
}

/** Weighs things against what someone has. Make one for a whole list: it only looks through the pack once. */
export function comparer(s: AreaState, me: Entity): (item: Entity) => Versus | undefined {
  const eq = me.equipment ?? {};
  const inUse = new Set([eq.weapon, eq.offhand, eq.armor, ...Object.values(eq.gear ?? {})].filter((id) => id !== undefined));
  let mine: { item: Entity; m: Measure }[] | undefined;
  return (item) => {
    if (inUse.has(item.id) && item.loc.in === me.id) return undefined;
    const m = measure(s, me, item);
    if (!m || usedUp(m.group)) return undefined;
    mine ??= owned(s, me).flatMap((e) => { const has = measure(s, me, e); return has ? [{ item: e, m: has }] : []; });
    const carried = mine.some((x) => x.item.id === item.id);
    const cap = m.group.startsWith("tool:") ? m.group.slice(5) as Capability : undefined;
    // A hatchet you have already does for a hammer, so tools are weighed against anything that can do the job.
    const rivals = cap ? owned(s, me).filter((e) => e.id !== item.id && qualityOf(e, cap)).map((e) => ({ item: e, m: toolMeasure(e, cap) }))
      : mine.filter((x) => x.item.id !== item.id && x.m.group === m.group);
    const using = (x: { item: Entity }) => Number(x.item.id === eq.weapon) * 2 + Number(inUse.has(x.item.id));
    rivals.sort((a, b) => (carried ? using(b) - using(a) : 0) || b.m.score - a.m.score || using(b) - using(a));
    const best = rivals[0];
    if (best) return weigh(m, best.m, { name: givenName(best.item) ?? bare(graded(best.item)), said: givenName(best.item) ?? `your ${bare(graded(best.item))}` });
    if (m.group === "melee") {
      const fists = weaponMeasure(s, me, { ...item, template: undefined, attrs: undefined, durability: undefined, weapon: { damage: s.config.combat.unarmed, styles: ["unarmed"] } });
      fists.traits = fists.traits.filter((t) => !t.minor);
      return weigh(m, fists, { said: "your bare hands" });
    }
    const slot = item.wearable ? `You have nothing ${SLOT_NAMES[item.wearable.slot]}` : item.armor ? "You have no armor" : undefined;
    if (!slot) return undefined;
    m.traits = m.traits.filter((t) => !t.minor);
    const against = weigh(m, undefined, { said: slot, nothing: true });
    return against.diffs.length ? against : undefined;
  };
}

/** Two particular things, or why they can't be compared. */
export function compareTwo(s: AreaState, me: Entity, a: Entity, b: Entity): Versus | undefined {
  const x = measure(s, me, a), y = measure(s, me, b);
  if (!x || !y || x.group !== y.group) return undefined;
  return weigh(x, y, { name: givenName(b) ?? bare(graded(b)), said: graded(b).replace(/^(a|an|some) /i, "the ") });
}

/** A trader's ware, which isn't a thing in the world until it's bought. */
export function wareEntity(s: AreaState, id: string): Entity {
  return { ...TEMPLATES[id]!, id: `catalog:${id}`, template: id, loc: { area: s.area.id }, updatedAt: s.now } as Entity;
}

/** What a row shows: the verdict and the difference or two that matter most. */
export interface Mark { verdict: Verdict; text: string; line: string }
export function markOf(v: Versus | undefined): Mark | undefined {
  return v && { verdict: v.verdict, text: v.short, line: plain(v.line) };
}
