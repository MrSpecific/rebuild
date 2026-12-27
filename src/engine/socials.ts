// Small gestures: smile, nod, wave at someone. Plain data; the engine answers them itself so they
// never need the game master. Anything longer than "<gesture> [at someone]" still goes to it.

import type { Entity } from "./types";
import { Out, type AreaState } from "./state";

/** verb: [what you do, what others see, joining word before a target ("at", "" for none)] */
export const SOCIALS: Record<string, [you: string, they: string, link: string]> = {
  smile: ["smile", "smiles", "at"], grin: ["grin", "grins", "at"], frown: ["frown", "frowns", "at"],
  scowl: ["scowl", "scowls", "at"], glare: ["glare", "glares", "at"], wink: ["wink", "winks", "at"],
  nod: ["nod", "nods", "to"], wave: ["wave", "waves", "to"], salute: ["salute", "salutes", ""],
  shrug: ["shrug", "shrugs", "at"], laugh: ["laugh", "laughs", "at"], chuckle: ["chuckle", "chuckles", "at"],
  giggle: ["giggle", "giggles", "at"], sigh: ["sigh", "sighs", "at"], cry: ["cry quietly", "cries quietly", "with"],
  yawn: ["yawn", "yawns", "at"], cough: ["cough", "coughs", "at"], whistle: ["whistle a few bars", "whistles a few bars", "to"],
  hum: ["hum an old tune", "hums an old tune", "to"], sing: ["sing a verse you half remember", "sings a half-remembered verse", "to"],
  dance: ["dance a few steps", "dances a few steps", "with"], clap: ["clap", "claps", "for"], applaud: ["applaud", "applauds", ""],
  hug: ["hug", "hugs", ""], shiver: ["shiver", "shivers", "at"], stretch: ["stretch", "stretches", ""], point: ["point", "points", "at"],
};

/** Gestures that make no sense without somebody (hug) or with somebody (stretch). */
const NEEDS_TARGET = new Set(["hug", "point"]);
export const NO_TARGET = new Set(["stretch"]);

/**
 * A gesture typed as a command. Undefined when it isn't one, or when there's more to it than a
 * gesture ("wave the flag from the roof"), which is for the game master.
 */
export function social(s: AreaState, me: Entity, verb: string, args: string, people: Entity[], now: number): Out | undefined {
  const g = Object.hasOwn(SOCIALS, verb) ? SOCIALS[verb] : undefined;
  if (!g) return undefined;
  const q = args.trim().replace(/[.!?]+$/, "").replace(/^(?:at|to|with|for)\s+/i, "");
  const all = /^(everyone|everybody|all|them all)$/i.test(q);
  const target = q && !all ? s.find(q, people) : undefined;
  if (q && (NO_TARGET.has(verb) || (!all && !target)) || !q && NEEDS_TARGET.has(verb)) return undefined;
  const to = (name: string) => (q ? ` ${g[2] ? `${g[2]} ` : ""}${name}` : "");
  const whom = all ? "everyone" : target?.name ?? "";
  const seen = `${me.name} ${g[1]}${to(whom)}`;
  const out = new Out().to(me.id, `You ${g[0]}${to(whom)}.`);
  if (target?.kind === "player") out.to(target.id, `${me.name} ${g[1]}${to("you")}.`);
  return out.room(`${seen}.`, me.id, ...(target ? [target.id] : [])).event({ type: "emote", at: now, actor: me.id, target: target?.id, text: seen });
}
