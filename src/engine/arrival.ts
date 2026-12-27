/**
 * What somebody takes in as they walk into a place: the short version of a room (docs/SCENES.md).
 * Who's there is told in one line, "Charlie, a tea seller and a few small animals are here.", and
 * the rest waits for `look`. Anyone who means harm isn't summed up: commands.ts gives them a line each.
 */
import { person, t, type Tag } from "./markup";
import { FAMILIAR_FOR, commonName, kindName } from "./naming";
import { relationship } from "./relationships";
import { capitalize, type AreaState } from "./state";
import type { Entity } from "./types";
import { pluralOf } from "./word";

export const ARRIVAL = { strangers: 3, things: 3, manyAnimals: 7 };

/** Full stops that don't end a sentence: "under the St. Johns Bridge", "Martin Luther King Jr. Boulevard". */
const ABBREVIATED = /\b(?:St|Mt|Ft|Dr|Mr|Mrs|Ms|Jr|Sr|Ave|Blvd|Rev|Lt|Sgt|Capt|Col|Gen|No|[A-Z])\.$/;

/** The first sentence of a description. */
export function firstSentence(text: string): string {
  for (const m of text.matchAll(/[.!?]["')\u201d]*(?=\s+["'(\u201c]?[A-Z0-9])/g)) {
    const upTo = text.slice(0, m.index + m[0].length);
    if (!ABBREVIATED.test(upTo)) return upTo;
  }
  return text;
}

/** "a", "a and b", "a, b and c" */
export function inWords(parts: string[]): string {
  return parts.length < 2 ? parts[0] ?? "" : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** The first few, and how many more there are. */
export function aFew(labels: string[], show: (label: string) => string, max = ARRIVAL.things): string {
  if (labels.length <= max) return inWords(labels.map(show));
  const named = labels.slice(0, max - 1);
  return inWords([...named.map(show), `${labels.length - named.length} other things`]);
}

const COUNTS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const count = (n: number) => COUNTS[n] ?? String(n);

/** Too big to be a small animal. */
const LARGE = /\b(deer|elk|sea lion|horse|cow|bull|goat|sheep|pig|boar|bear|moose|heron)\b/i;
const beast = (e: Entity) => ["prey", "livestock", "predator"].includes(e.npc?.role ?? "");
const harmless = (e: Entity) => (e.npc?.role === "prey" || e.npc?.role === "livestock") && e.npc.temper === "passive" && !e.npc.owner;

/** Somebody this player has had to do with, or was introduced to a little while ago. */
function knows(s: AreaState, me: Entity, e: Entity, now: number): boolean {
  const seen = s.familiar.get(me.id)?.get(e.id);
  if (seen && now - seen.at <= FAMILIAR_FOR) return true;
  return !!relationship(e, me)?.memories.some((m) => m.kind !== "heard" && m.kind !== "saw");
}

export interface Present { e: Entity; kind: Tag; /** " (wounded)", or "". */ state: string; /** They'd answer if spoken to. */ talks?: boolean }

/** One line for everybody here who isn't a threat. */
export function whoIsHere(s: AreaState, me: Entity, present: Present[], now: number): string | undefined {
  const known: string[] = [], singly: string[] = [], animals: string[] = [];
  // By what they are. An animal that might turn on you keeps its name: "a black bear".
  const strangers = new Map<string, Entity[]>(), beasts = new Map<string, Entity[]>();
  let heads = 0;
  const talks = new Set(present.filter((p) => p.talks).map((p) => p.e));
  /** Who a click on the name talks to. */
  const ref = (list: Entity[]) => (!list.some((e) => talks.has(e)) ? undefined : list.length > 1 ? "" : list[0]!.id);
  for (const { e, kind, state } of present) {
    if (!state && harmless(e)) { animals.push(commonName(e)); continue; }
    heads++;
    const own = e.npc?.owner === me.name;
    const name = own ? commonName(e).replace(`${me.name}'s `, "your ") : commonName(e);
    const stranger = e.kind === "npc" && !own && !!e.attrs?.title && !knows(s, me, e, now);
    if (stranger && !state) strangers.set(kindName(e), [...(strangers.get(kindName(e)) ?? []), e]);
    else if (stranger) singly.push(person(kind, `${kindName(e)} named ${e.name}`, ref([e])) + state);
    else if (e.kind === "npc" && !state && /^an? /i.test(name)) { const m = beast(e) ? beasts : strangers; m.set(name, [...(m.get(name) ?? []), e]); }
    else known.push(person(kind, name, ref([e])) + state);
  }
  const others = [...strangers.values()].reduce((n, list) => n + list.length, 0);
  const groups: string[] = [];
  if (strangers.size > 1 && others > ARRIVAL.strangers) {
    groups.push(person("npc", `${count(others)} ${known.length || singly.length ? "other " : ""}people`, ref([...strangers.values()].flat())));
  }
  for (const [kind, list] of [...(groups.length ? [] : strangers), ...beasts]) {
    const one = list[0]!;
    groups.push(list.length > 1 ? person("npc", `${count(list.length)} ${pluralOf(kind)}`, ref(list))
      : person(present.find((p) => p.e === one)!.kind, one.attrs?.title ? `${kind} named ${one.name}` : kind, ref(list)));
  }
  if (animals.length) {
    const kinds = new Set(animals), n = animals.length;
    const what = kinds.size === 1 ? pluralOf(animals[0]!) : animals.some((a) => LARGE.test(a)) ? "animals" : "small animals";
    groups.push(t("npc", n === 1 ? animals[0]! : `${n === 2 ? "a couple of" : n < ARRIVAL.manyAnimals ? "a few" : "a lot of"} ${what}`));
  }
  const all = [...known, ...singly, ...groups];
  if (!all.length) return undefined;
  const line = inWords(all).replace(/^(⟦[^|]+\|)(.)/u, (_, tag: string, c: string) => tag + c.toUpperCase());
  return `${capitalize(line)} ${heads + animals.length === 1 ? "is" : "are"} here.`;
}
