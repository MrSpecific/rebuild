/**
 * What to call people and animals, for each player reading.
 *
 * NPCs carry their looks in their name ("a gaunt, sunburnt raider"), which is right when you first
 * see one and tiresome by the third line of a fight. Engine code always writes the full name;
 * personal() runs as text goes out to a player and, once they've met that NPC, shortens it:
 *
 *   "the raider"         when there's only one here
 *   "the gaunt raider"   when there are several: just the word that tells this one apart
 *   "Mara", "Harper"     for people with a name of their own
 *   "your dog"           for an animal of yours
 *
 * Looking at a room or a person always gives the full description, and so does the first mention
 * after a while apart. What each player has seen is kept in memory only: losing it costs nothing
 * but one full description.
 */
import { CHARACTERS } from "./characters";
import { HOUR } from "./config";
import { canSee } from "./stealth";
import { capitalize, isAlive, type AreaState } from "./state";
import type { Entity } from "./types";
import { looksNow } from "./variety";
import { personText } from "./pronouns";

/** How long (game time) someone stays familiar without being mentioned. */
export const FAMILIAR_FOR = 4 * HOUR;

export interface Familiar {
  name: string;
  title?: string;
  short: string;
  at: number;
}

const ARTICLE = /^(?:a|an)\s+/i;
const escape = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The name without its looks: "a gaunt, sunburnt raider" is "raider". */
function noun(e: Entity): string {
  let name = e.name.replace(ARTICLE, "");
  for (const w of looksNow(e)) name = name.replace(new RegExp(`(^|\\s)${escape(w)}(?:,\\s*|\\s+)`, "i"), "$1");
  return name;
}

/** What people call them when they weren't there: "a raider", "Mara", "Ana's dog". No looks. */
export function commonName(e: Entity): string {
  if (e.kind !== "npc") return e.name;
  // Nobody tells the story with a raider's name in it.
  const title = e.attrs?.title as string | undefined;
  if (title && e.npc?.temper === "aggressive") return kindName(e);
  if (ARTICLE.test(e.name)) return article(noun(e));
  const known = Object.values(CHARACTERS).find((c) => !!e.template && c.appliesTo.templates?.includes(e.template));
  return known && e.name.startsWith(`${known.name} `) ? known.name : noun(e);
}

/** What somebody is, name and looks aside: "Kai, a wiry, comfortable tea seller" is "a tea seller". */
export function kindName(e: Entity): string {
  const title = (e.attrs?.title as string | undefined) ?? e.name;
  return article(noun({ ...e, name: title.replace(`${e.name}, `, "") }));
}

/** The same for a name written down earlier: "a gaunt, bald raider" is "a raider". */
export function plainly(text: string): string {
  return text.replace(/\ban? [\w-]+(?:, [\w-]+)*, [\w-]+ (?=[\w-])/gi, (m) => (/^A/.test(m) ? "A " : "a "))
    .replace(/\ba (?!one\b|uni|use|eu)(?=[aeiou])/gi, (m) => (m[0] === "A" ? "An " : "an "));
}

const article = (x: string) => `${/^[aeiou]/i.test(x) ? "an" : "a"} ${x}`;

/** What `viewer` would call this NPC once they know who's meant. */
export function shortName(s: AreaState, viewer: Entity, e: Entity, now: number): string {
  if (e.kind !== "npc") return e.name;
  const mine = e.npc?.owner === viewer.name && e.name.startsWith(`${viewer.name}'s `);
  const owned = !!e.npc?.owner && /^\S+'s /.test(e.name);
  if (!owned && !ARTICLE.test(e.name)) {
    // "Mara the pump-keeper" is Mara.
    const known = Object.values(CHARACTERS).find((c) => !!e.template && c.appliesTo.templates?.includes(e.template));
    return known && e.name.startsWith(`${known.name} `) ? known.name : e.name;
  }
  const plain = noun(e);
  const alike = s.here().filter((o) => o.id !== e.id && o.kind === "npc" && isAlive(o) && canSee(s, viewer, o, now)
    && (owned || ARTICLE.test(o.name)) && noun(o).toLowerCase() === plain.toLowerCase());
  const call = (words: string) => {
    if (!owned) return `the ${words ? `${words} ` : ""}${plain}`;
    const [, who, what] = /^(\S+'s) (.*)$/.exec(plain)!;
    return `${mine ? "your" : who} ${words ? `${words} ` : ""}${what}`;
  };
  if (!alike.length) return call("");
  const looks = looksNow(e);
  const telling = looks.find((w) => !alike.some((o) => looksNow(o).includes(w)));
  if (telling) return call(telling);
  // No one word will do: all of them, unless even that fits someone else.
  const all = looks.join(", ");
  return all && !alike.some((o) => looksNow(o).join(", ") === all) ? call(all) : mine ? e.name.replace(/^\S+'s /, "your ") : e.name;
}

/** Text as one player should read it. Remembers who it introduced them to. */
export function personal(s: AreaState, viewerId: string, text: string, now: number): string {
  const viewer = s.get(viewerId);
  if (!viewer) return text;
  let met = s.familiar.get(viewerId);
  if (!met) s.familiar.set(viewerId, (met = new Map()));
  for (const [id, f] of met) if (now - f.at > FAMILIAR_FOR) met.delete(id);

  const lower = text.toLowerCase();
  // Who the text could mean: everyone here, and those just gone (killed, or walked off).
  const who = new Map<string, { id: string; name: string; short: string; title?: string } | undefined>();
  const add = (id: string, name: string, title: string | undefined, short: () => string) => {
    const forms = [name, ...(title ? [title] : [])].filter((x) => lower.includes(x.toLowerCase()));
    if (!forms.length) return;
    const entry = { id, name, title, short: short() };
    // Two people with the very same name can't be told apart by it: leave the text alone.
    for (const f of forms) who.set(f.toLowerCase(), who.has(f.toLowerCase()) ? undefined : entry);
  };
  const here = new Set<string>();
  for (const e of s.here()) {
    if (e.kind !== "npc") continue;
    here.add(e.id);
    add(e.id, e.name, e.attrs?.title as string | undefined, () => shortName(s, viewer, e, now));
  }
  for (const [id, f] of met) if (!here.has(id) && !who.has(f.name.toLowerCase())) add(id, f.name, f.title, () => f.short);
  if (!who.size) return text;

  const described = (id: string) => { const e = s.get(id); return !!e?.desc && text.includes(personText(e, e.desc)); };
  const room = text.includes("⟦title|");
  const names = [...who.keys()].sort((a, b) => b.length - a.length).map(escape);
  return text.replace(new RegExp(`(?<![\\w'-])(?:${names.join("|")})(?![\\w-])(,)?`, "gi"), (m, _comma: string | undefined, at: number) => {
    const said = m.replace(/,$/, "");
    const e = who.get(said.toLowerCase());
    if (!e) return m;
    const familiar = met.has(e.id) || e.short.startsWith("your ");
    met.set(e.id, { name: e.name, title: e.title, short: e.short, at: now });
    if (!familiar || room || described(e.id)) return m;
    // "Ana's dog" always starts with a capital, so look at where it stands instead.
    const starts = /^(?:a|an)\s/i.test(said) ? /^A/.test(said) : !/[\w,;:'()-]\s*$/.test(text.slice(0, at));
    // "Harper, a weary survivor, looks up" loses both commas.
    const comma = m !== said && said.toLowerCase() !== e.title?.toLowerCase() ? "," : "";
    return (starts ? capitalize(e.short) : e.short) + comma;
  });
}
