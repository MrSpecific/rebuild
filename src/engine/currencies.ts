/**
 * Money. US dollars are the main currency, but the Collapse left them scarce and of uncertain
 * worth, so goods that everyone needs (scrap, ammunition) trade as money too.
 *
 * Every currency is an ordinary stackable item (it can be dropped, stashed, looted). Prices are
 * worked out in "value units" (an item template's `value`) and then turned into a currency:
 *
 *   worth of 1 unit of a currency here = base rate × local trust × stability × flag × daily drift
 *
 * - base rate: value units one unit is worth (a dollar is 0.2, so an item of value 3 is about $15).
 * - local trust: config.money.accepted[zone][currency]. A region that doesn't list a currency
 *   won't take it at all. A trader can override with attrs.accepts.
 * - stability: world flag "economy:stability" (1 = normal, 0 = collapse). Volatile currencies
 *   lose worth as it falls; scrap barely notices.
 * - flag: world flag "currency:<id>" scales one currency (for plots and the game master).
 * - daily drift: a small, deterministic wobble per game day, times the currency's volatility.
 */
import { HOUR } from "./config";
import { TEMPLATES } from "./content";
import type { AreaState } from "./state";
import type { Entity } from "./types";

export interface Currency {
  id: string;
  /** The item template that is this money. */
  template: string;
  name: string;
  plural: string;
  /** Written before the amount ("$12") instead of the name. */
  symbol?: string;
  /** Value units one unit is worth, everywhere it is fully trusted, in normal times. */
  rate: number;
  /** 0..1: how much its worth swings with stability and from day to day. */
  volatility: number;
  /** Words players type for it ("with cash", "for bucks"). */
  words: string[];
}

export const CURRENCIES: Record<string, Currency> = {
  usd: { id: "usd", template: "dollars", name: "dollar", plural: "dollars", symbol: "$", rate: 0.2, volatility: 1, words: ["usd", "dollar", "dollars", "cash", "bucks", "money", "$"] },
  scrap: { id: "scrap", template: "scrap", name: "scrap", plural: "scrap", rate: 1, volatility: 0.2, words: ["scrap"] },
  ammo: { id: "ammo", template: "ammo_9mm", name: "9mm round", plural: "9mm rounds", rate: 3, volatility: 0.5, words: ["ammo", "rounds", "bullets", "9mm", "9mm round", "9mm rounds"] },
};

export const PRIMARY = "usd";

export function currencyOfTemplate(template: string | undefined): Currency | undefined {
  return Object.values(CURRENCIES).find((c) => c.template === template);
}

/** A currency from what a player typed ("cash", "scrap", "bullets"). */
export function currencyFromWord(word: string): Currency | undefined {
  const w = word.trim().toLowerCase();
  return Object.values(CURRENCIES).find((c) => c.id === w || c.words.includes(w));
}

export function fmt(id: string, n: number): string {
  const c = CURRENCIES[id];
  if (!c) return `${n} ${id}`;
  if (c.symbol) return `${c.symbol}${n}`;
  return `${n} ${n === 1 ? c.name : c.plural}`;
}

/** Currencies taken here (local favourite first) with how far each is trusted. */
export function accepted(s: AreaState, trader?: Entity): [string, number][] {
  const own = trader?.attrs?.accepts as Record<string, number> | undefined;
  const table = own ?? s.config.money.accepted[s.area.zone ?? ""] ?? s.config.money.accepted[""] ?? { [PRIMARY]: 1 };
  return Object.entries(table).filter(([id, trust]) => CURRENCIES[id] && trust > 0);
}

function wobble(id: string, day: number): number {
  let h = 2166136261;
  for (const ch of `${id}:${day}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) / 0xffffffff) * 2 - 1;
}

/** Value units one unit of this currency is worth here, now (0 if it isn't taken here). */
export function worthHere(s: AreaState, id: string, now: number, trader?: Entity): number {
  const c = CURRENCIES[id];
  if (!c) return 0;
  const trust = accepted(s, trader).find(([x]) => x === id)?.[1] ?? 0;
  if (!trust) return 0;
  const stability = Number(s.worldFlags["economy:stability"] ?? 1);
  const shaken = Math.max(0.1, 1 - c.volatility * (1 - stability));
  const flag = Number(s.worldFlags[`currency:${id}`] ?? 1);
  const drift = 1 + wobble(id, Math.floor(now / (24 * HOUR))) * s.config.money.dailyDrift * c.volatility;
  return c.rate * trust * shaken * flag * drift;
}

/** A value in a currency: rounded up when the player pays, down (but at least 1) when paid. */
export function amountFor(s: AreaState, value: number, id: string, now: number, side: "pay" | "get", trader?: Entity): number {
  const w = worthHere(s, id, now, trader);
  if (!w || value <= 0) return 0;
  // A hair either side of a whole number (daily drift) rounds to it.
  const x = value / w;
  return side === "pay" ? Math.max(1, Math.ceil(x - 0.05)) : Math.max(1, Math.floor(x + 0.05));
}

export function balance(s: AreaState, me: Entity, id: string): number {
  const c = CURRENCIES[id];
  return c ? s.countOf(me.id, c.template) : 0;
}

/** "$15 or 3 scrap": a value in the currencies taken here. */
export function priceText(s: AreaState, value: number, now: number, trader?: Entity, side: "pay" | "get" = "pay"): string {
  return accepted(s, trader).map(([id]) => fmt(id, amountFor(s, value, id, now, side, trader))).join(" or ");
}

export interface Part { id: string; amount: number }
export type Payment = { parts: Part[] } | { error: string };

/**
 * How the player pays a value here: in the currency they asked for; with "auto" or no preference,
 * the first currency taken here that covers it; else a mix (local favourite first, then the rest).
 * Trade commands ask the player to choose before using this automatic fallback.
 */
export function choosePayment(s: AreaState, me: Entity, value: number, now: number, trader?: Entity, prefer?: string, available: (id: string) => number = id => balance(s, me, id)): Payment {
  const ok = accepted(s, trader);
  if (prefer && prefer !== "auto") {
    if (!ok.some(([id]) => id === prefer)) return { error: `They don't take ${CURRENCIES[prefer]?.plural ?? prefer} here. They take ${ok.map(([id]) => CURRENCIES[id]!.plural).join(", ")}.` };
    const amount = amountFor(s, value, prefer, now, "pay", trader);
    if (available(prefer) < amount) return { error: `That's ${fmt(prefer, amount)}, and you have ${fmt(prefer, available(prefer))}.` };
    return { parts: [{ id: prefer, amount }] };
  }
  for (const [id] of ok) {
    const amount = amountFor(s, value, id, now, "pay", trader);
    if (available(id) >= amount) return { parts: [{ id, amount }] };
  }
  let left = value;
  const parts: Part[] = [];
  for (const [id] of ok) {
    const w = worthHere(s, id, now, trader);
    const use = Math.min(available(id), Math.max(0, Math.ceil(left / w - 0.05)));
    if (use <= 0) continue;
    parts.push({ id, amount: use });
    left -= use * w;
    if (left <= value * 0.02) return { parts };
  }
  return { error: `That's ${priceText(s, value, now, trader)}, and you have ${walletShort(s, me)}.` };
}

export function pay(s: AreaState, me: Entity, p: { parts: Part[] }): void {
  for (const x of p.parts) s.consume(me.id, CURRENCIES[x.id]!.template, x.amount);
}

export function paidText(parts: Part[]): string {
  return parts.map((x) => fmt(x.id, x.amount)).join(" and ");
}

export function receive(s: AreaState, me: Entity, id: string, amount: number, now: number): void {
  if (amount > 0) s.give(me, CURRENCIES[id]!.template, now, amount);
}

/** The currency a player is paid in here: the one they asked for if it's taken, else the local favourite. */
export function payoutCurrency(s: AreaState, trader?: Entity, prefer?: string): string {
  const ok = accepted(s, trader);
  return prefer && ok.some(([id]) => id === prefer) ? prefer : ok[0]?.[0] ?? PRIMARY;
}

export function walletShort(s: AreaState, me: Entity): string {
  const parts = Object.keys(CURRENCIES).filter((id) => balance(s, me, id) > 0).map((id) => fmt(id, balance(s, me, id)));
  return parts.length ? parts.join(", ") : "no money";
}

/** Total worth of everything in the wallet, in value units, at local rates. */
export function walletValue(s: AreaState, me: Entity, now: number): number {
  return Object.keys(CURRENCIES).reduce((sum, id) => sum + balance(s, me, id) * worthHere(s, id, now), 0);
}

/** Pull an optional "with cash" / "for scrap" off the end of a command. */
export function splitCurrency(args: string, joiner: "with" | "for" | "in"): { rest: string; currency?: string } {
  const m = new RegExp(`^(.*?)\\s+(?:${joiner}|using|in)\\s+(.+)$`, "i").exec(args.trim());
  if (m && joiner === "with" && /^(auto|mixed)$/i.test(m[2]!.trim())) return { rest: m[1]!, currency: "auto" };
  const c = m ? currencyFromWord(m[2]!) : undefined;
  return c ? { rest: m![1]!, currency: c.id } : { rest: args.trim() };
}

/** Value units of an item template (0 for unknown). */
export function valueOf(template: string): number {
  return TEMPLATES[template]?.item?.value ?? 0;
}
