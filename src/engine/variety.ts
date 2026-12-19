/**
 * Random looks and names for NPCs, so three raiders are "a tall, scarred raider",
 * "a short, burly raider" and Sledge, not three copies of the same line.
 *
 * Picked once at spawn from the tables below and stored on the entity, so they stay put.
 * Descriptor words go into the name (and keywords), so "attack tall raider" or "skin mangy dog" works.
 */
import type { Entity } from "./types";

export interface VarietyTable {
  /** The noun after the descriptors: "raider" in "a tall, scarred raider". */
  noun: string;
  /** Pick one word from each list (an empty string means "skip this one"). */
  looks: string[][];
  /** Chance (0..1) the NPC has a name, and the names to pick from. */
  namedChance?: number;
  names?: string[];
}

const BUILD = ["tall", "short", "stocky", "wiry", "gaunt", "burly", "lanky", "hulking", "scrawny", "broad-shouldered", "slight"];
const FEATURE = ["scarred", "one-eyed", "grey-bearded", "tattooed", "red-haired", "bald", "limping", "soot-streaked", "freckled", "sunburnt", "pockmarked", "braided", ""];
const PEOPLE_NAMES = [
  "Rook", "Jun", "Marlow", "Tamsin", "Ezra", "Sol", "Nico", "Wren", "Quinn", "Harper", "Dell", "Bram",
  "Ione", "Cass", "Tobin", "Lark", "Remy", "Sasha", "Kit", "Ozzie", "Petra", "Abe", "Noor", "Vic",
];

export const VARIETY: Record<string, VarietyTable> = {
  raider: {
    noun: "raider", looks: [BUILD, FEATURE], namedChance: 0.3,
    names: ["Sledge", "Knuckles", "Rattle", "Grin", "Spike", "Tin Jaw", "Mange", "Hatchet", "Cinder", "Lugnut", "Wick"],
  },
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
  return /^[aeiou]/i.test(word) ? "an" : "a";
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
}

/** How an NPC appears in a room listing: "Sledge, a burly raider" or "a tall, scarred raider". */
export function listName(e: Entity): string {
  return (e.attrs?.title as string | undefined) ?? e.name;
}
