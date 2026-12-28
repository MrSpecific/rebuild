/** Pronouns are chosen independently of gender, appearance, name and game statistics. */
import type { Entity } from "./types";

export interface Pronouns {
  label: string;
  subject: string;
  object: string;
  determiner: string;
  possessive: string;
  reflexive: string;
  /** Grammatical agreement: singular they still takes 'are' and 'have'. */
  plural: boolean;
  nameOnly?: boolean;
}
const set = (label: string, subject: string, object: string, determiner: string, possessive: string, reflexive: string, plural = false): Pronouns =>
  ({ label, subject, object, determiner, possessive, reflexive, plural });
export const PRONOUNS: Record<string, Pronouns> = {
  "they/them": set("they/them", "they", "them", "their", "theirs", "themself", true),
  "she/her": set("she/her", "she", "her", "her", "hers", "herself"),
  "he/him": set("he/him", "he", "him", "his", "his", "himself"),
  "xe/xem": set("xe/xem", "xe", "xem", "xyr", "xyrs", "xemself"),
  "ze/hir": set("ze/hir", "ze", "hir", "hir", "hirs", "hirself"),
  "it/its": set("it/its", "it", "it", "its", "its", "itself"),
  "name": { ...set("name only", "", "", "", "", ""), nameOnly: true },
};
for (const [label, first] of [["she/they", "she/her"], ["he/they", "he/him"], ["they/she", "they/them"], ["they/he", "they/them"]]) {
  PRONOUNS[label!] = { ...PRONOUNS[first!]!, label: label! };
}

/** Missing settings use singular they for people. Animals are not assigned human identities. */
export function pronounsOf(e: Entity): Pronouns {
  const p = e.pronouns ?? PRONOUNS[e.kind === "item" || e.npc && ["prey", "predator", "livestock"].includes(e.npc.role ?? "") ? "it/its" : "they/them"]!;
  if (!p.nameOnly) return p;
  const own = `${e.name}${/s$/i.test(e.name) ? "'" : "'s"}`;
  return { ...p, subject: e.name, object: e.name, determiner: own, possessive: own, reflexive: e.name };
}
const cap = (text: string) => text.replace(/^./u, c => c.toUpperCase());
export function pronoun(e: Entity, form: "subject" | "object" | "determiner" | "possessive" | "reflexive", capital = false): string {
  const word = pronounsOf(e)[form];
  return capital ? cap(word) : word;
}
export function agree(e: Entity, singular: string, plural: string, capital = true): string {
  return `${pronoun(e, "subject", capital)} ${pronounsOf(e).plural ? plural : singular}`;
}
export function contractedBe(e: Entity): string {
  const p = pronounsOf(e);
  return ["he", "she", "it", "they"].includes(p.subject) && !p.nameOnly ? `${cap(p.subject)}'${p.plural ? "re" : "s"}` : agree(e, "is", "are");
}
export const pronounLine = (e: Entity): string => `Pronouns: ${pronounsOf(e).label}.`;
export const isPronounQuestion = (text: string): boolean => /^(?:(?:(?:what are|what're)\s+)?(?:(?:your|their)\s+)?pronouns|what pronouns do you (?:use|go by)|how should i refer to you)[?.!]*$/i.test(text.trim());

/** Only explicit placeholders change. Quoted speech and references to other people stay intact. */
export function personText(e: Entity, text: string): string {
  const p = pronounsOf(e);
  const words: Record<string, string> = { subject: p.subject, object: p.object, their: p.determiner, theirs: p.possessive, self: p.reflexive,
    be: p.plural ? "are" : "is", have: p.plural ? "have" : "has", do: p.plural ? "do" : "does", was: p.plural ? "were" : "was" };
  return text.replace(/\{verb:([^{}|]+)\|([^{}|]+)\}/g, (_, singular: string, plural: string) => p.plural ? plural : singular)
    .replace(/\{(subject|object|their|theirs|self|be|have|do|was)\}/gi, (token, key: string) => {
    const word = words[key.toLowerCase()];
    return word === undefined ? token : key[0] === key[0]!.toUpperCase() ? cap(word) : word;
  });
}

/** Import only explicit author-supplied pronoun labels, never guesses from names or appearance. */
export function voicePronouns(voice: string): Pronouns | undefined {
  const match = /\b(they\/them|she\/her|he\/him|she\/they|he\/they|they\/she|they\/he|xe\/xem|ze\/hir)\b/i.exec(voice);
  return match ? { ...PRONOUNS[match[1]!.toLowerCase()]! } : undefined;
}

export function parsePronouns(input: string): Pronouns | undefined {
  const text = input.trim().toLowerCase().replace(/\s*\/\s*/g, "/");
  const key = text === "name only" ? "name" : text === "reset" || text === "clear" ? "they/them" : text;
  if (Object.hasOwn(PRONOUNS, key)) return { ...PRONOUNS[key]! };
  const custom = /^custom\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(singular|plural)$/.exec(text);
  if (!custom) return undefined;
  const forms = custom.slice(1, 6);
  if (forms.some(w => !/^[a-z]{1,16}(?:-[a-z]{1,12})?$/.test(w))) return undefined;
  const [subject, object, determiner, possessive, reflexive] = forms as [string, string, string, string, string];
  return set(`${subject}/${object}`, subject, object, determiner, possessive, reflexive, custom[6] === "plural");
}
