/**
 * A player's journal: what they've seen and done, kept on the player so it travels with them.
 *
 * Only what nothing else remembers is written down here, as it happens: when they first came to a
 * place, who they met, how a job ended, what they read, a look out from somewhere high, news of the
 * world that reached them. Deeds (reputation.ts), finished jobs (quests.ts) and places visited
 * before journals existed are read from where they already live. journal-view.ts puts it together.
 */
import type { Entity } from "./types";

export type NoteKind = "place" | "person" | "job" | "sight" | "read" | "news" | "deed" | "self";

export interface Note {
  at: number;
  kind: NoteKind;
  /** A place's name, a person's, a job's title, or a short sentence, depending on the kind. */
  text: string;
  /** More of it, when the page is opened. */
  more?: string;
  /** The room it happened in. */
  area?: string;
  /** What it's about, so the same thing is only written once. */
  ref?: string;
  /** Another player it's about. */
  player?: string;
  /** The deed people tell of the same thing, so the journal doesn't tell it twice. */
  deed?: string;
  count?: number;
  unseen?: true;
}

export const JOURNAL = {
  /** Most notes kept. The oldest places go first (the map still has them), then the oldest of anything. */
  max: 300,
  more: 400,
};

export function notesOf(p: Entity | undefined): Note[] {
  return p?.player?.journal ?? [];
}

const TAGS = /⟦[a-z]+(?:#[^|⟦⟧]*)?\|([^⟦⟧]*)⟧/g;
const clean = (x: string) => x.replace(TAGS, "$1").trim();
/** "Try 'talk tom'." and "Type 'list' to see their wares.": advice for the moment, not for a diary. */
const TIPS = /\s*\b(?:Try|Type) '[^']*'[^.!?]*[.!?]/g;

/** Write something down, once per `ref`. The caller saves the player (s.touch). */
export function jot(p: Entity, note: Note): boolean {
  if (!p.player) return false;
  const notes = (p.player.journal ??= []);
  if (note.ref && notes.some((n) => n.kind === note.kind && n.ref === note.ref)) return false;
  const more = note.more && clean(note.more.replace(TIPS, ""));
  notes.push({ ...note, text: clean(note.text), ...(more ? { more: more.length > JOURNAL.more ? `${more.slice(0, JOURNAL.more).trimEnd()}…` : more } : {}) });
  while (notes.length > JOURNAL.max) {
    const place = notes.findIndex((n) => n.kind === "place");
    notes.splice(place >= 0 ? place : 0, 1);
  }
  return true;
}
