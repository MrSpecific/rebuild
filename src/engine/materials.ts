/**
 * How much there is in a thing. A plank is a sheaf of arrows, a coil of rope is a lot of short
 * lengths, a roll of tape goes round more than one handle. So:
 *
 * - BATCHES are small things made many at a time. How many depends on what they're made from
 *   ("craft arrows", "craft 6 bolts from willow rods"), and what's left over is kept as pieces.
 * - OFFCUTS is what's left of a big piece of wood when only a handle or a haft comes out of it.
 * - takeBit is for jobs that need a little of something: a length off the rope, a turn of tape.
 *
 * To add a material, give it a number in the tables it belongs in.
 */
import type { AreaState } from "./state";
import { Out } from "./state";
import { findWith, type Capability } from "./capabilities";
import { atHand } from "./carry";
import { TEMPLATES } from "./content";
import { wear } from "./interact";
import { t as mk } from "./markup";
import { practice } from "./progression";
import type { Entity } from "./types";
import { staysPut, tripOf } from "./trips";

/** Pieces to be had from one of each. The piece itself comes first, so odds and ends get used up. */
export const PIECES = {
  shaft: { piece: "wood_shaft", of: { wood_shaft: 1, willow_rods: 10, reed_bundle: 8, firewood: 8, plank: 16, pdx_log_slab: 24 } },
  point: { piece: "arrowhead", of: { arrowhead: 1, scrap: 3, bone: 4, glass_shard: 2, nails: 8, fasteners: 6, street_sign: 10, metal_plate: 10, fish_hook: 1 } },
  cord: { piece: "cord_length", of: { cord_length: 1, rope: 8, paracord: 8 } },
  pellet: { piece: undefined, of: { scrap: 3, fasteners: 5, nails: 5, metal_plate: 10, street_sign: 10 } },
} as const satisfies Record<string, { piece?: string; of: Record<string, number> }>;
type Piece = keyof typeof PIECES;

/** What's left when just one handle, haft or stave is cut from it. */
const OFFCUTS: Record<string, number> = { plank: 8, firewood: 5, willow_rods: 5, pdx_log_slab: 16 };
/** Recipes where one lot of materials makes several, by recipe id. */
export const YIELDS: Record<string, number> = { fish_hook: 4, leather_strip: 4, lamp_wick: 2, cut_bait: 4, dry_fly: 2 };
/** Things used a bit at a time: how many bits. */
const BITS: Record<string, number> = { duct_tape: 6, wire: 4 };

interface Batch { words: string[]; makes: string; needs: Piece[]; tool?: Capability; /** As many as this, unless they ask for more. */ usual: number }
const BATCHES: Batch[] = [
  { words: ["arrow", "arrows"], makes: "pdx_arrow", needs: ["shaft", "point"], tool: "blade", usual: 24 },
  { words: ["bolt", "bolts", "quarrel", "quarrels"], makes: "pdx_bolt", needs: ["shaft", "point"], tool: "blade", usual: 24 },
  { words: ["shot", "pellets", "slingshot ammo", "sling stones", "steel shot"], makes: "pdx_steel_shot", needs: ["pellet"], usual: 10 },
  { words: ["shaft", "shafts", "arrow shafts", "sticks"], makes: "wood_shaft", needs: ["shaft"], tool: "blade", usual: 24 },
  { words: ["arrowhead", "arrowheads", "arrow heads", "points", "arrow points"], makes: "arrowhead", needs: ["point"], usual: 12 },
  { words: ["cord", "cordage", "lengths of cord", "cord lengths", "string"], makes: "cord_length", needs: ["cord"], tool: "blade", usual: 8 },
];
/** The same thing for another weapon. */
const FITS_ALSO: Record<string, string> = { pdx_arrow: "field_arrow", pdx_bolt: "field_bolt" };

const NUMBERS: Record<string, number> = { a: 0, an: 0, some: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, ten: 10, twelve: 12, dozen: 12, "a dozen": 12, "two dozen": 24, "half a dozen": 6 };
const PATTERN = /^(?:(\d+|half a dozen|two dozen|a dozen|dozen|[a-z]+)\s+)?(.+?)(?:\s+(?:from|out of|with|using)\s+(.+))?$/;

export const isBatch = (template: string) => BATCHES.some((b) => b.makes === template);
const plainName = (id: string) => (TEMPLATES[id]?.name ?? id).replace(/^(?:a|an|some|the)\s+/i, "");

/** What of theirs (or lying here) could be cut into these, odds and ends first and the cheapest next. */
function sources(s: AreaState, me: Entity, kind: Piece, words = ""): { e: Entity; per: number }[] {
  const of = PIECES[kind].of as Record<string, number>;
  const said = (e: Entity) => Number(!!words && e.template !== PIECES[kind].piece && e.keywords.some((k) => new RegExp(`\\b${k}s?\\b`).test(words)));
  const trip = tripOf(s, me), travelling = !!trip && !staysPut(trip);
  return [...atHand(s, me), ...(travelling ? [] : s.here().filter((e) => e.kind === "item" && !e.fixed))]
    .filter((e) => TEMPLATES[e.template ?? ""] && of[e.template!])
    .map((e) => ({ e, per: of[e.template!]! }))
    .sort((a, b) => said(b.e) - said(a.e) || Number(b.per === 1) - Number(a.per === 1) || (a.e.item?.value ?? 0) / a.per - (b.e.item?.value ?? 0) / b.per);
}
const total = (list: { e: Entity; per: number }[]) => list.reduce((n, x) => n + x.per * (x.e.item?.qty ?? 1), 0);

/** Why a batch can't be made now, for the recipe list. */
export function batchMissing(s: AreaState, me: Entity, makes: string): string[] {
  const b = BATCHES.find((x) => x.makes === makes)!;
  const out = b.needs.filter((n) => !sources(s, me, n).some((x) => x.e.template !== makes)).map(kinds);
  if (b.tool && !findWith(atHand(s, me), b.tool)) out.push("a blade (kept)");
  return out;
}
const SAY: Record<Piece, string> = { shaft: "wood for shafts", point: "something for points", cord: "rope", pellet: "small metal" };
const kinds = (n: Piece) => `${SAY[n]} (${Object.keys(PIECES[n].of).filter((id) => TEMPLATES[id] && id !== PIECES[n].piece).slice(0, 5).map(plainName).join(", ")})`;

/** "arrows", "20 arrows", "bolts from willow rods": undefined if it's some other thing they're making. */
export function makeBatch(s: AreaState, me: Entity, raw: string, now: number): Out | undefined {
  const m = PATTERN.exec(raw.trim().toLowerCase());
  if (!m) return undefined;
  const counted = m[1] !== undefined && (/^\d+$/.test(m[1]) || NUMBERS[m[1]] !== undefined);
  const noun = counted ? m[2]! : `${m[1] ? `${m[1]} ` : ""}${m[2]}`;
  const b = BATCHES.find((x) => x.words.includes(noun))
    // "willow arrows", "glass-tipped bolts": the last word is the thing. Only for what's shot.
    ?? BATCHES.slice(0, 2).find((x) => x.words.includes(noun.split(/\s+/).at(-1)!));
  if (!b || !TEMPLATES[b.makes]) return undefined;
  const words = `${noun.split(/[\s-]+/).filter((w) => !b.words.includes(w)).join(" ")} ${m[3] ?? ""}`.trim();
  const asked = counted ? (/^\d+$/.test(m[1]!) ? Number(m[1]) : NUMBERS[m[1]!]!) : 0;

  const from = b.needs.map((kind) => ({ kind, list: sources(s, me, kind, words).filter((x) => x.e.template !== b.makes) }));
  const missing = [...from.filter((f) => !f.list.length).map((f) => kinds(f.kind)), ...(b.tool && !findWith(atHand(s, me), b.tool) ? ["a blade (kept)"] : [])];
  if (missing.length) return new Out().to(me.id, `To make ${plainName(b.makes)} you need: ${missing.join("; ")}.`);
  // One lot of the main stuff, unless they said how many; loose pieces make up a lot of their own.
  const main = from[0]!.list[0]!, lot = main.per === 1 ? main.e.item?.qty ?? 1 : main.per;
  const n = Math.min(asked > 0 ? Math.min(asked, 60) : Math.min(b.usual, lot), ...from.map((f) => total(f.list)));

  const used = new Map<string, number>(), over: string[] = [];
  for (const f of from) {
    let left = n;
    for (const { e, per } of f.list) {
      if (left <= 0) break;
      const units = Math.min(e.item?.qty ?? 1, Math.ceil(left / per));
      const spare = units * per - left, piece = PIECES[f.kind].piece;
      left -= units * per;
      used.set(e.template!, (used.get(e.template!) ?? 0) + units);
      if (units >= (e.item?.qty ?? 1)) s.remove(e.id);
      else { e.item!.qty! -= units; s.touch(e); }
      // Cutting shafts is all there is to making shafts: the spare ones are more of the same.
      if (spare > 0 && piece) { s.give(me, piece, now, spare); over.push(`${spare} ${plainName(piece)}`); }
    }
  }
  // Whatever their own bow or crossbow takes.
  const other = FITS_ALSO[b.makes], bows = atHand(s, me).filter((e) => e.weapon?.ammo);
  const makes = other && TEMPLATES[other] && (/\bfield\b/.test(raw) || (bows.some((e) => e.weapon!.ammo === other) && !bows.some((e) => e.weapon!.ammo === b.makes))) ? other : b.makes;
  s.give(me, makes, now, n);
  const out = new Out(), what = n === 1 ? plainName(makes).replace(/s$/, "") : plainName(makes);
  practice(s, me, "crafting", now, out);
  return out.to(me.id, `You make ${n} ${what} from ${[...used].map(([id, k]) => (k > 1 || TEMPLATES[id]!.item?.qty !== undefined ? `${k} ${plainName(id)}` : TEMPLATES[id]!.name)).join(" and ")}.${over.length ? ` ${mk("sys", `(Left over: ${over.join(", ")}.)`)}` : ""}`)
    .room(`${me.name} makes some ${plainName(makes)}.`, me.id)
    .event({ type: "craft", at: now, actor: me.id, text: `${me.name} crafted ${n} ${plainName(makes)}` });
}

/** The batch two materials would make between them, if they do: shafts and points are arrows. */
export function batchOf(a: Entity, b: Entity): string | undefined {
  const has = (e: Entity, k: Piece) => !!(PIECES[k].of as Record<string, number>)[e.template ?? ""];
  return (has(a, "shaft") && has(b, "point")) || (has(b, "shaft") && has(a, "point")) ? "arrows" : undefined;
}

/** One handle came out of a whole plank: the rest is still good for shafts. Returns how it's told. */
export function offcuts(s: AreaState, me: Entity, template: string, now: number): string | undefined {
  const n = OFFCUTS[template];
  if (!n) return undefined;
  s.give(me, "wood_shaft", now, n);
  return `${n} ${plainName("wood_shaft")}`;
}

/** What a little of something weighs and is worth, and what you'd get back if it came off again. */
export interface Bit { weight: number; value: number; back?: string }

/**
 * Use `n` of a material for a small job: lengths cut from a rope, a few turns of tape. What's cut and not used goes
 * back in the pack.
 */
export function takeBit(s: AreaState, me: Entity, template: string, n: number, now: number, out: Out): Bit {
  const t = TEMPLATES[template]!, whole = { weight: (t.item?.weight ?? 0) * n, value: (t.item?.value ?? 0) * n };
  const lengths = (PIECES.cord.of as Record<string, number>)[template] ?? 1;
  if (lengths > 1) {
    s.consume(me.id, template, Math.ceil(n / lengths));
    const spare = Math.ceil(n / lengths) * lengths - n;
    if (spare) s.give(me, "cord_length", now, spare);
    const c = TEMPLATES.cord_length!.item!;
    return { weight: (c.weight ?? 0) * n, value: (c.value ?? 0) * n, back: "cord_length" };
  }
  const bits = BITS[template];
  if (bits) {
    const e = s.held(me.id).filter((x) => x.template === template).sort((x, y) => Number(y.attrs?.worn ?? 0) - Number(x.attrs?.worn ?? 0))[0]!;
    e.durability ??= t.durability ?? bits;
    wear(s, me, e, out, n);
    return { weight: whole.weight / bits, value: whole.value / bits };
  }
  s.consume(me.id, template, n);
  return { ...whole, back: template };
}
