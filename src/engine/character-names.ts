import type { AreaState } from "./state";
import type { Entity } from "./types";

export const NAME_MIN = 2;
export const NAME_MAX = 24;
export const CHARACTER_NAME_HELP = `Names are ${NAME_MIN}-${NAME_MAX} characters: letters, numbers, spaces and . _ - '`;

/** Words commands already use for somebody, so nobody can be called them. */
const NOT_NAMES = new Set(["me", "myself", "self", "you", "yourself", "all", "everyone", "everybody", "everything", "anyone", "someone", "somebody",
  "nobody", "none", "no one", "him", "her", "them", "it", "here", "there", "the", "to", "for", "from", "with", "at", "in", "on",
  "admin", "administrator", "moderator", "system", "server", "game master", "gamemaster", "gm"]);

/** How a name is shown: as typed, but tidy. Phones type curly apostrophes; an all-lowercase name gets a capital. */
export function normalizeCharacterName(name: string): string {
  const tidy = name.normalize("NFKC").replace(/[\u2018\u2019\u02BC`]/g, "'").replace(/[\u2010-\u2014]/g, "-").replace(/\s+/g, " ").trim();
  return tidy === tidy.toLowerCase() ? tidy.replace(/^\p{L}/u, (c) => c.toUpperCase()) : tidy;
}

const PLAIN: Record<string, string> = { ß: "ss", æ: "ae", œ: "oe", ø: "o", đ: "d", ð: "d", ł: "l", þ: "th", ı: "i" };

/**
 * A name as one plain word: "José Old-Bear" → "jose_old-bear". Names that come out the same are the same
 * name, so nobody can pass for somebody else with an accent or an underscore. New accounts use it as their key.
 */
export function plainName(name: string): string {
  return normalizeCharacterName(name).toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[ßæœøđðłþı]/g, (c) => PLAIN[c]!).replace(/ /g, "_");
}

/** What's wrong with a name, if anything. */
export function characterNameProblem(requested: string): string | undefined {
  const name = normalizeCharacterName(requested);
  if (!name) return "Choose a name.";
  const length = [...name].length;
  if (length < NAME_MIN) return `That's too short. Names need at least ${NAME_MIN} characters.`;
  if (length > NAME_MAX) return `That's too long by ${length - NAME_MAX}. Names can have up to ${NAME_MAX} characters.`;
  const odd = [...name].find((c) => !/[\p{Script=Latin}\d ._'-]/u.test(c));
  if (odd) return `Names can't use ${odd === '"' ? "quote marks" : `"${odd}"`}. ${CHARACTER_NAME_HELP}`;
  if (!/\p{L}/u.test(name)) return "Names need at least one letter.";
  // "2.dog" means the second dog.
  if (!/^[\p{L}\d_]/u.test(name) || !/[\p{L}\d_]$/u.test(name) || /^\d+\./.test(name)) return "Names start and end with a letter or number.";
  if (NOT_NAMES.has(name.toLowerCase())) return "That word means something else here. Try another name.";
  return undefined;
}

/** Commands whose words are somebody's own, or which find the name in them for themselves. */
const OWN_WORDS = /^(?:['":]|(?:say|emote|me|shout|yell|write|carve|scrawl|paint|note|rename|party|group|psay|friends?|visit|travel|radio|transmit|mail)\b)/i;

/**
 * Commands take one word for a person. "give knife to Old Bear" reads as "give knife to old_bear"
 * (a keyword of theirs) while Old Bear is in the room.
 */
export function joinNames(line: string, names: string[]): string {
  if (OWN_WORDS.test(line.trim())) return line;
  const message = /^\s*(?:tell|whisper)\s/i.test(line);
  for (const name of names.filter((n) => n.includes(" ")).sort((a, b) => b.length - a.length)) {
    const words = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+");
    const at = new RegExp(message ? `(?<=^\\s*\\w+\\s+)${words}(?![\\p{L}\\p{N}_])` : `(?<![\\p{L}\\p{N}_])${words}(?![\\p{L}\\p{N}_])`, message ? "iu" : "giu");
    line = line.replace(at, plainName(name));
  }
  return line;
}

/** "Old Bear are you there" → the longest name at the front that somebody has, and the rest. */
export function nameAtStart(words: string, known: (name: string) => boolean): { name: string; rest: string } | undefined {
  const parts = words.trim().split(/\s+/);
  for (let n = Math.min(parts.length - 1, NAME_MAX / 2); n > 0; n--) {
    const name = parts.slice(0, n).join(" ");
    if (known(name)) return { name, rest: words.trim().replace(new RegExp(`^(?:\\S+\\s+){${n}}`), "") };
  }
  return undefined;
}

/** Account keys and entity IDs never change. Every former name remains reserved. */
export interface CharacterIdentity { account: string; display: string; aliases: string[] }

export function nameDirectory(identities: CharacterIdentity[]): Map<string, string> {
  return new Map(identities.flatMap(i => [i.account, ...i.aliases, i.display].map(n => [n.toLowerCase(), i.display] as const)));
}

// These are references to people, not prose. Do not rewrite notes, chat, descriptions,
// item names, party names, entity IDs, or remembered dialogue.
const PERSON_FIELDS = new Set(["owner", "ownerName", "by", "claimedBy", "boundBy", "leftToDieBy", "following", "playerName", "player", "leader"]);
const PEOPLE_LISTS = new Set(["members", "allow", "foundBy"]);

export function updateNameReferences(value: unknown, directory: Map<string, string>, field = ""): boolean {
  if (!value || typeof value !== "object") return false;
  let changed = false;
  const replace = (name: string, lower = false) => {
    const next = directory.get(name.toLowerCase());
    return next ? (lower || name === name.toLowerCase() ? next.toLowerCase() : next) : name;
  };
  if (Array.isArray(value)) {
    value.forEach((v, i) => {
      if (typeof v === "string" && PEOPLE_LISTS.has(field)) {
        const next = replace(v, field !== "members");
        if (next !== v) { value[i] = next; changed = true; }
      } else changed = updateNameReferences(v, directory) || changed;
    });
    return changed;
  }
  const record = value as Record<string, unknown>;
  for (const [key, v] of Object.entries(record)) {
    if (typeof v === "string" && PERSON_FIELDS.has(key)) {
      const next = replace(v);
      if (next !== v) { record[key] = next; changed = true; }
    } else changed = updateNameReferences(v, directory, key) || changed;
    if (field === "invites") {
      const next = replace(key, true);
      if (next !== key) { record[next] = record[key]; delete record[key]; changed = true; }
    }
  }
  return changed;
}

/** Base records are JSON strings; their owner indexes and PvP flags are keyed by name. */
export function updateNameFlags(flags: Record<string, string | number | boolean>, directory: Map<string, string>): boolean {
  let changed = false;
  for (const [key, value] of Object.entries(flags)) {
    if (key.startsWith("base:") && typeof value === "string" && value.startsWith("{")) {
      try {
        const data: unknown = JSON.parse(value);
        if (updateNameReferences(data, directory)) { flags[key] = JSON.stringify(data); changed = true; }
      } catch { /* An unrelated malformed flag is not a name reference. */ }
    }
    const match = /^(base:of:|pvp:)(.+)$/.exec(key);
    const display = match && directory.get(match[2]!.toLowerCase());
    if (match && display) {
      const next = match[1]! + display.toLowerCase();
      if (next !== key) {
        if (!(next in flags)) flags[next] = flags[key]!;
        delete flags[key]; changed = true;
      }
    }
  }
  return changed;
}

export function updateEntityNames(entity: Entity, identities: CharacterIdentity[], directory = nameDirectory(identities)): boolean {
  const oldOwner = entity.npc?.owner;
  let changed = updateNameReferences(entity, directory);
  if (oldOwner && entity.npc?.owner !== oldOwner && entity.name.startsWith(`${oldOwner}'s `)) {
    entity.name = entity.npc!.owner + entity.name.slice(oldOwner.length); changed = true;
  }
  const identity = entity.player && identities.find(i => entity.id === `p:${i.account}`);
  if (identity) {
    const oldName = entity.name;
    if (oldName !== identity.display) {
      if (entity.desc === `${oldName}, a survivor with a road-worn look.`) entity.desc = `${identity.display}, a survivor with a road-worn look.`;
      entity.name = identity.display; changed = true;
    }
    const keywords = [...new Set([identity.display.toLowerCase(), ...identity.aliases, identity.account, ...entity.keywords])];
    if (JSON.stringify(keywords) !== JSON.stringify(entity.keywords)) { entity.keywords = keywords; changed = true; }
  }
  return changed;
}

/** Run before using a saved area and on incoming transfers, so remote possessions follow a rename too. */
export function applyCharacterNames(state: AreaState, identities: CharacterIdentity[]): boolean {
  if (!identities.length) return false;
  const directory = nameDirectory(identities);
  let changed = false;
  for (const e of state.entities.values()) if (updateEntityNames(e, identities, directory)) { state.touch(e); changed = true; }
  for (const value of [state.writings, state.traces, state.efforts, state.gmPending, state.partyBook]) changed = updateNameReferences(value, directory) || changed;
  return updateNameFlags(state.worldFlags, directory) || changed;
}
