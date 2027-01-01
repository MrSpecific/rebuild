/**
 * Random looks and names for NPCs, so three raiders are "a tall, scarred raider",
 * "a short, burly raider" and Sledge, not three copies of the same line.
 *
 * Picked once at spawn from the tables below and stored on the entity, so they stay put.
 * Descriptor words go into the name (and keywords), so "attack tall raider" or "skin mangy dog" works.
 */
import { NPC_VARIETY } from "./npc-expansion";
import type { Entity } from "./types";

export interface VarietyTable {
  /** The noun after the descriptors: "raider" in "a tall, scarred raider". */
  noun: string;
  /** Pick one word from each list (an empty string means "skip this one"). */
  looks: string[][];
  /** Chance (0..1) the NPC has a name, and the names to pick from. */
  namedChance?: number;
  names?: string[];
  /** One telling thing about this particular one, added to the description. Whole sentences. */
  details?: string[];
}

const BUILD = ["tall", "short", "stocky", "wiry", "gaunt", "burly", "lanky", "hulking", "scrawny", "broad-shouldered", "slight"];
const FEATURE = ["scarred", "one-eyed", "grey-bearded", "tattooed", "red-haired", "bald", "limping", "soot-streaked", "freckled", "sunburnt", "pockmarked", "braided", ""];
const PEOPLE_NAMES = [
  "Rook", "Jun", "Marlow", "Tamsin", "Ezra", "Sol", "Nico", "Wren", "Quinn", "Harper", "Dell", "Bram",
  "Ione", "Cass", "Tobin", "Lark", "Remy", "Sasha", "Kit", "Ozzie", "Petra", "Abe", "Noor", "Vic",
];

export const VARIETY: Record<string, VarietyTable> = {
  ...NPC_VARIETY,
  raider: {
    noun: "raider", looks: [BUILD, FEATURE], namedChance: 0.3,
    names: ["Sledge", "Knuckles", "Rattle", "Grin", "Spike", "Tin Jaw", "Mange", "Hatchet", "Cinder", "Lugnut", "Wick"],
  },
  highway_bandit: { noun: "highway bandit", looks: [BUILD, ["shifty", "dusty", "quick-eyed"]], namedChance: 0.35, names: PEOPLE_NAMES },
  rust_enforcer: { noun: "Rust Gang enforcer", looks: [["burly", "hulking", "broad-shouldered"], FEATURE], namedChance: 0.3, names: ["Anvil", "Clinker", "Boss Nail"] },
  ash_zealot: { noun: "Ash Circle zealot", looks: [BUILD, ["ash-streaked", "hooded", "tattooed"]] },
  rogue_sentry: { noun: "checkpoint sentry", looks: [BUILD, ["stern", "scarred", "weary"]] },
  wild_boar: { noun: "wild boar", looks: [["bristling", "mud-caked", "scarred", "heavy"]] },
  field_medic: { noun: "field medic", looks: [BUILD, ["patient", "tired", "steady-handed"]], namedChance: 0.6, names: PEOPLE_NAMES },
  drifter: { noun: "drifter", looks: [BUILD, ["wary", "weather-beaten", "nervous"]], namedChance: 0.4, names: PEOPLE_NAMES },
  freelance_mercenary: { noun: "mercenary", looks: [BUILD, FEATURE], namedChance: 0.5, names: PEOPLE_NAMES },
  survivor: { noun: "survivor", looks: [BUILD, ["ragged", "weary", "watchful", "hollow-eyed", "nervous", "soot-streaked"]], namedChance: 0.6, names: PEOPLE_NAMES },
  scavenger: { noun: "scavenger", looks: [BUILD, ["grizzled", "cheerful", "squinting", "patched-up", "talkative", ""]], namedChance: 0.8, names: PEOPLE_NAMES },
  feral_dog: { noun: "feral dog", looks: [["mangy", "lean", "massive", "scrawny", "limping", "one-eared", "grey-muzzled", ""], ["black", "brindled", "tan", "spotted", "yellow-eyed", ""]] },
  deer: { noun: "white-tailed deer", looks: [["young", "large", "skittish", "heavy", "limping", "sleek"]] },
  rabbit: { noun: "rabbit", looks: [["brown", "grey", "fat", "tiny", "lop-eared", "speckled"]] },
  feral_chicken: { noun: "chicken", looks: [["speckled", "red", "bald-necked", "scrawny", "plump", "black"]] },
};

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function article(word: string): string {
  return /^(?!one\b|uni|use|eu)[aeiou]/i.test(word) ? "an" : "a";
}

/** What an NPC would be called with a given seed. Pure, so tests can check it. */
export function varietyFor(table: VarietyTable, seed: string): { name: string; words: string[]; given?: string; title: string } {
  let h = hash(seed);
  const next = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    h = (h ^ (h >>> 13)) >>> 0;
    return h;
  };
  const words = table.looks.map((list) => list[next() % list.length]!).filter(Boolean);
  const looks = words.join(", ");
  const title = looks ? `${article(looks)} ${looks} ${table.noun}` : `${article(table.noun)} ${table.noun}`;
  const named = table.names?.length && (next() % 1000) / 1000 < (table.namedChance ?? 0);
  const given = named ? table.names![next() % table.names!.length] : undefined;
  return { name: given ?? title, words, given, title };
}

/**
 * Give a freshly spawned NPC its looks (and maybe a name), avoiding a name already used nearby.
 * `taken` is the names of others in the same place.
 */
export function applyVariety(e: Entity, taken: Set<string>): void {
  const table = e.template ? VARIETY[e.template] : undefined;
  if (!table || e.kind !== "npc") return;
  let v = varietyFor(table, e.id);
  for (let i = 1; i < 6 && taken.has(v.name.toLowerCase()); i++) v = varietyFor(table, `${e.id}#${i}`);
  e.name = v.name;
  const kw = new Set(e.keywords);
  for (const w of v.words) for (const part of w.split("-")) kw.add(part);
  if (v.given) kw.add(v.given.toLowerCase());
  e.keywords = [...kw];
  const attrs = (e.attrs ??= {});
  attrs.looks = v.words;
  if (v.given) {
    attrs.title = `${v.given}, ${v.title}`;
  }
  if (v.words.length) e.desc = `${e.desc} This one is ${v.words.join(" and ")}.`;
  if (table.details?.length) e.desc = `${e.desc} ${table.details[hash(`${e.id}:detail`) % table.details.length]}`;
}

/** How an NPC appears in a room listing: "Sledge, a burly raider" or "a tall, scarred raider". */
export function listName(e: Entity): string {
  return (e.attrs?.title as string | undefined) ?? e.name;
}

/**
 * Looks that only make sense on someone alive: a corpse doesn't limp or look nervous.
 * They drop out of the name (and keywords) once the NPC dies.
 */
export const LIVING_ONLY = new Set([
  "limping", "nervous", "skittish", "cheerful", "talkative", "watchful", "weary", "squinting", "lean", "sleek",
]);

/** The words describing an NPC as it is now (all its looks, or only the lasting ones once dead). */
export function looksNow(e: Entity, dead = false): string[] {
  const words = (e.attrs?.looks as string[] | undefined) ?? [];
  return dead ? words.filter((w) => !LIVING_ONLY.has(w)) : words;
}

/** listName for a dead NPC: "the corpse of a broad-shouldered raider", not "...limping raider". */
export function deadName(e: Entity): string {
  const table = e.template ? VARIETY[e.template] : undefined;
  const all = (e.attrs?.looks as string[] | undefined) ?? [];
  if (!table || !all.length) return listName(e);
  const words = looksNow(e, true);
  if (words.length === all.length) return listName(e);
  const looks = words.join(", ");
  const title = looks ? `${article(looks)} ${looks} ${table.noun}` : `${article(table.noun)} ${table.noun}`;
  const given = e.attrs?.title ? e.name : undefined;
  return given ? `${given}, ${title}` : title;
}

/** Keywords without the looks that no longer apply. */
export function deadKeywords(e: Entity): string[] {
  const gone = new Set(looksNow(e).filter((w) => LIVING_ONLY.has(w)).flatMap((w) => w.split("-")));
  return e.keywords.filter((k) => !gone.has(k));
}
