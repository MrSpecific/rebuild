import type { AreaState } from "./state";
import type { Entity } from "./types";

export const CHARACTER_NAME_RULE = /^[A-Za-z][A-Za-z'-]{1,15}$/;
export const CHARACTER_NAME_HELP = "Names are 2-16 letters (apostrophes and hyphens allowed).";
export const normalizeCharacterName = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();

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
