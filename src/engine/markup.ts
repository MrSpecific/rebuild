/**
 * Light semantic markup for game text: ⟦kind|text⟧.
 * Someone you can talk to also carries who they are, ⟦npc#id|text⟧, so a click reaches the right one;
 * a group of people carries an empty id, ⟦npc#|two survivors⟧, and a click asks which.
 *
 * The engine tags what something *is* (a room title, an exit, a hostile NPC, damage), never how it
 * looks. The web client turns tags into styled spans (colors live in public/index.html's CSS);
 * plain() strips them for tests, logs and a future SSH front end, and ansi() colors them for a terminal.
 */

export type Tag =
  | "title" | "desc" | "exits" | "dir" | "weather" | "safe"
  | "npc" | "hostile" | "friendly" | "player" | "item"
  | "dmg" | "heal" | "crit" | "miss"
  | "say" | "tell" | "mail" | "sys" | "warn" | "good" | "bad" | "xp"
  // "dir" is a way to go: a button that sends its text ("north", "sneak north", "travel riverside").
  // Menus and help: a numbered option (clickable: sends its number), a command (clickable: runs
  // it), a command word in the help pages (clickable: fills the input), an argument placeholder, and a heading.
  // "thing" is something here worth a look (clickable: looks at it).
  // "asked" is an option that has been picked before with this person.
  | "opt" | "asked" | "branch" | "thing" | "cmd" | "verb" | "arg" | "head" | "note" | "fire"
  // An empty tag that says what a line of a fight is to whoever reads it (see `beat`).
  | "beat";

const OPEN = "⟦";
const CLOSE = "⟧";
const TAG_RE = /⟦([a-z]+)(?:#[^|⟦⟧]*)?\|([^⟦⟧]*)⟧/g;

/** Wrap text in a tag. */
export function t(kind: Tag, text: string | number): string {
  return `${OPEN}${kind}|${clean(String(text))}${CLOSE}`;
}

/** A numbered reply, with what kind of thing it is to say when it's more than plain talk: ⟦opt#lie|2) No. Sorry.⟧ (tones.ts). */
export function reply(kind: "opt" | "asked", text: string, tone?: string): string {
  return tone ? `${OPEN}${kind}#${tone}|${clean(text)}${CLOSE}` : t(kind, text);
}

/** What a line of a fight is to its reader: their blow landing, one landing on them, either missing, somebody going down, a warning. */
export type Beat = "hit" | "hurt" | "miss" | "dodge" | "down" | "warn";
/** Ends a line of a fight. It has no text of its own; the web page styles the whole line by it. */
export const beat = (kind: Beat): string => `${OPEN}beat#${kind}|${CLOSE}`;

/** A readable action whose exact command stays in metadata, never in the visible label. */
export function commandLink(command: string, label: string): string {
  return `${OPEN}cmd#${encodeURIComponent(command)}|${clean(label)}${CLOSE}`;
}

/** Somebody to talk to, by entity id ("" for a group). With no id it's an ordinary tag. */
export function person(kind: Tag, text: string, id: string | undefined): string {
  return id === undefined ? t(kind, text) : `${OPEN}${kind}#${id}|${clean(text)}${CLOSE}`;
}

/** Wrap text that already holds tags (a way out, a command): those stay themselves, the rest gets this kind. */
export function around(kind: Tag, text: string): string {
  let last = 0;
  const out: string[] = [];
  const plainPart = (part: string) => { if (part) out.push(t(kind, part)); };
  for (const m of text.matchAll(TAG_RE)) {
    plainPart(text.slice(last, m.index));
    out.push(m[0]);
    last = m.index! + m[0].length;
  }
  plainPart(text.slice(last));
  return out.join("");
}

/** Remove markup characters from text a player typed, so they can't fake tags. */
export function clean(text: string): string {
  return text.replace(/[⟦⟧]/g, "");
}

/** The text without any tags. */
export function plain(text: string): string {
  return text.replace(TAG_RE, "$2");
}

/** Split tagged text into segments, for a client to render. */
export function segments(text: string): { kind?: Tag; text: string }[] {
  const out: { kind?: Tag; text: string }[] = [];
  let last = 0;
  for (const m of text.matchAll(TAG_RE)) {
    if (m.index! > last) out.push({ text: text.slice(last, m.index) });
    out.push({ kind: m[1] as Tag, text: m[2]! });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

const ANSI: Partial<Record<Tag, string>> = {
  title: "1;33", exits: "36", dir: "1;36", weather: "34", safe: "32",
  npc: "37", hostile: "1;31", friendly: "32", player: "1;35", item: "33",
  dmg: "31", heal: "32", crit: "1;31", miss: "2",
  say: "1;37", tell: "35", mail: "35", sys: "2", warn: "33", good: "32", bad: "31", xp: "1;32",
  opt: "1;36", asked: "2;36", branch: "36", cmd: "1;37", verb: "1;37", arg: "3;36", head: "1;33", note: "3;37", fire: "1;31",
};

/** ANSI-colored text, for an SSH or terminal front end. */
export function ansi(text: string): string {
  return text.replace(TAG_RE, (_, k: Tag, body: string) => (ANSI[k] ? `\x1b[${ANSI[k]}m${body}\x1b[0m` : body));
}
