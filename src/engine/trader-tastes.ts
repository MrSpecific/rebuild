/**
 * What sets one trader apart from another: what they know, what they're after, and how much money they have.
 *
 * - Expertise: the kinds that make up a fair share of their wares. They sell those for a little less, and pay
 *   more for them. General dealers have none.
 * - Interests: kinds they want without selling much of them: what their work needs (INTERESTS), what
 *   attrs.interests says, and one or two of their own. They pay more for those too.
 * - Money: a purse in value units. It goes down when they buy and up when they sell, and drifts back to
 *   what they usually keep. They can't buy what it doesn't cover. Whoever deals in dear things carries more.
 *
 * Tastes are worked out from the trader, not saved; only the purse is (attrs.purse).
 */
import { HOUR } from "./config";
import { TEMPLATES } from "./content";
import { priceText } from "./currencies";
import { WARE_KINDS, wareKind, type WareKind } from "./listing";
import type { AreaState } from "./state";
import type { Entity } from "./types";

export const TASTES = {
  /** A kind is a trader's own line when it's at least this share of their wares... */
  share: 0.2,
  /** ...unless they carry this many kinds, and so deal in everything. */
  general: 10,
  /** What they charge for their own line, and for a sideline. */
  ownLine: 0.95, sideline: 1.05,
  /** What they pay for a thing they want, for one they've no use for, and (general dealers) for one they don't care for. */
  wanted: 1.2, unwanted: 0.75, cool: 0.9,
};

/** What a kind of trader buys for their work, besides more of what they sell. */
const INTERESTS: Record<string, WareKind[]> = {
  salvage_mechanic: ["materials", "radios"], itinerant_tailor: ["materials", "armor"], camp_cook: ["drinks", "outdoors"],
  herbalist: ["alcohol", "reading"], radio_tinker: ["materials", "lights"], river_outfitter: ["materials", "clothing"],
  seed_keeper: ["tools", "reading"], toolsmith: ["materials"], stationer: ["reading", "lights"],
  orchard_keeper: ["tools", "outdoors"], preserves_cook: ["outdoors", "alcohol"], orchard_cooper: ["materials", "tools"],
  cellar_brewer: ["food", "drinks"], reedbank_chandler: ["materials", "alcohol"], net_mender: ["materials", "outdoors"],
  river_cook: ["outdoors", "drinks"], pump_keeper: ["materials", "tools"],
};

export interface Tastes {
  own: Set<WareKind>;
  wants: Set<WareKind>;
  /** General dealers only: the kind they'd rather not be left with. */
  cool?: WareKind;
  /** The dearest thing they sell, in value units. */
  dearest: number;
}

function hash(text: string): number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** By their list of wares, which is replaced rather than changed when it grows. */
const known = new WeakMap<string[], { length: number; name: string; tastes: Tastes }>();

export function tastesOf(trader: Entity): Tastes {
  const sells = (trader.attrs?.sells as string[] | undefined) ?? [];
  const had = known.get(sells);
  if (had && had.length === sells.length && had.name === trader.name) return had.tastes;
  const count = new Map<WareKind, number>();
  let dearest = 0;
  const old = new Set(trader.attrs?.secondhand as string[] | undefined);
  for (const id of sells) {
    if (old.has(id)) continue; // something a player sold them isn't their trade
    const kind = wareKind(id);
    count.set(kind, (count.get(kind) ?? 0) + 1);
    dearest = Math.max(dearest, TEMPLATES[id]?.item?.value ?? 0);
  }
  const general = count.size >= TASTES.general;
  const own = new Set<WareKind>(general ? [] : [...count].filter(([kind, n]) => kind !== "other" && n / sells.length >= TASTES.share).map(([kind]) => kind));
  const wants = new Set<WareKind>([...((trader.attrs?.interests as WareKind[] | undefined) ?? INTERESTS[trader.template ?? ""] ?? [])]);
  // Everybody has a soft spot. It goes by name, so it's the same tomorrow.
  const kinds = WARE_KINDS.map((k) => k.id).filter((k) => k !== "other" && !own.has(k) && !wants.has(k));
  const seed = hash(`${trader.template}:${trader.name}`);
  const pick = (n: number) => kinds.splice(Math.floor(seed / n) % kinds.length, 1)[0]!;
  wants.add(pick(1));
  if (general) wants.add(pick(31));
  const tastes: Tastes = { own, wants, cool: general ? pick(977) : undefined, dearest };
  known.set(sells, { length: sells.length, name: trader.name, tastes });
  return tastes;
}

/** What a trader's line of business does to a price: what they charge ("buy") or what they pay ("sell"). */
export function tasteFactor(trader: Entity, id: string, side: "buy" | "sell", instance?: Entity): number {
  const { own, wants, cool } = tastesOf(trader), kind = wareKind(id, instance);
  if (side === "buy") return !own.size ? 1 : own.has(kind) ? TASTES.ownLine : TASTES.sideline;
  if (own.has(kind) || wants.has(kind)) return TASTES.wanted;
  return own.size ? TASTES.unwanted : kind === cool ? TASTES.cool : 1;
}

const SAID: Partial<Record<WareKind, string>> = { armor: "armor", outdoors: "camping gear", reading: "books", ammo: "ammunition", drinks: "drinks" };

/** "tools, materials and radios": what they pay best for, their own line first. */
export function wantsText(trader: Entity): string {
  const { own, wants } = tastesOf(trader);
  const names = [...new Set([...own, ...wants])].slice(0, 3).map((k) => SAID[k] ?? k);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0] ?? "";
}

// ---------- Money ----------

/** What this trader usually has to spend, in value units. */
export function usualPurse(s: AreaState, trader: Entity): number {
  const cfg = s.config.trade.purse;
  const set = trader.attrs?.purseUsual as number | undefined;
  if (set !== undefined) return set;
  const luck = 1 - cfg.varies + (hash(`purse:${trader.template}:${trader.name}`) % 1000) / 1000 * cfg.varies * 2;
  return Math.round((cfg.base + tastesOf(trader).dearest * cfg.perDearest) * luck * (trader.attrs?.fence ? cfg.fence : 1));
}

/** What they have to spend now, in value units: on its way back to the usual since they last traded. */
export function purseOf(s: AreaState, trader: Entity, now: number): number {
  const usual = usualPurse(s, trader);
  const saved = trader.attrs?.purse as { left: number; at: number } | undefined;
  if (!saved) return usual;
  const step = usual * Math.max(0, now - saved.at) / (s.config.trade.purse.refillHours * HOUR);
  return saved.left < usual ? Math.min(usual, saved.left + step) : Math.max(usual, saved.left - step);
}

/** Money in (positive) or out. Someone who isn't a trader has no purse to change. */
export function changePurse(s: AreaState, trader: Entity, by: number, now: number): void {
  if (!Array.isArray(trader.attrs?.sells) || !by) return;
  trader.attrs!.purse = { left: Math.max(0, Math.round((purseOf(s, trader, now) + by) * 100) / 100), at: now };
  s.touch(trader);
}

/** Can they pay this much? (Within a coin.) */
export function covers(s: AreaState, trader: Entity, value: number, now: number): boolean {
  return value <= purseOf(s, trader, now) + 0.05;
}

/** "$85 or 17 scrap": what they have to spend, in the money taken here. */
export function purseText(s: AreaState, trader: Entity, now: number): string {
  const left = purseOf(s, trader, now);
  return left < 0.2 ? "nothing" : priceText(s, left, now, trader, "get");
}
