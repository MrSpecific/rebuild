/**
 * Money and trade. Scrap is the currency (a stackable item, so it can be dropped, stolen,
 * stashed and looted like anything else).
 *
 * A price is: base value × markup (or buyback) × world price flags × local scarcity × trader mood.
 * - World flags come from the WorldDO (plots and later the game master set them):
 *   "economy:prices" scales everything, "price:<template>" one ware.
 * - Each trader keeps stock per ware. Buying draws it down and the price rises; selling raises it
 *   and the price falls. Stock drifts back toward the target over game time (lazily, on access).
 * - A happy trader gives a little discount; an angry one charges more.
 *
 * Players earn scrap from quests, selling, and odd jobs ('work') at hubs.
 */
import { HOUR } from "./config";
import { TEMPLATES } from "./content";
import type { AreaState } from "./state";
import type { Entity } from "./types";

export type Side = "buy" | "sell";

export function stockOf(s: AreaState, trader: Entity, id: string): number {
  const stock = (trader.attrs?.stock as Record<string, number> | undefined) ?? {};
  return stock[id] ?? s.config.trade.stockTarget;
}

function setStock(s: AreaState, trader: Entity, id: string, n: number): void {
  const attrs = (trader.attrs ??= {});
  const stock = ((attrs.stock as Record<string, number> | undefined) ??= {});
  stock[id] = Math.max(0, Math.round(n * 100) / 100);
  s.touch(trader);
}

/** Bring stock back toward the target for the time that's passed. */
export function restock(s: AreaState, trader: Entity, now: number): void {
  const attrs = (trader.attrs ??= {});
  const last = (attrs.stockAt as number | undefined) ?? now;
  const hours = Math.max(0, (now - last) / HOUR);
  attrs.stockAt = now;
  if (hours <= 0) return;
  const cfg = s.config.trade;
  const stock = (attrs.stock as Record<string, number> | undefined) ?? {};
  for (const [id, n] of Object.entries(stock)) {
    const step = cfg.restockPerHour * hours;
    stock[id] = n < cfg.stockTarget ? Math.min(cfg.stockTarget, n + step) : Math.max(cfg.stockTarget, n - step);
  }
  s.touch(trader);
}

/** Price in scrap for the player to buy (side "buy") or sell (side "sell") one of a template. */
export function priceFor(s: AreaState, trader: Entity | undefined, id: string, side: Side): number {
  const cfg = s.config.trade;
  const base = TEMPLATES[id]?.item?.value ?? 0;
  if (base <= 0) return 0;
  const flags = Number(s.worldFlags["economy:prices"] ?? 1) * Number(s.worldFlags[`price:${id}`] ?? 1);
  let scarcity = 1;
  let mood = 1;
  if (trader) {
    const gap = cfg.stockTarget - stockOf(s, trader, id);
    scarcity = Math.min(cfg.scarcityRange[1], Math.max(cfg.scarcityRange[0], 1 + gap * cfg.scarcityPerUnit));
    const m = trader.npc?.mind?.mood ?? 0;
    mood = 1 - (m / 100) * cfg.moodDiscount;
  }
  if (side === "buy") return Math.max(1, Math.ceil(base * cfg.markup * flags * scarcity * mood));
  // When selling, a trader short of something pays more; mood works the other way round.
  return Math.max(1, Math.floor(base * cfg.buyback * flags * scarcity * (2 - mood)));
}

export function onBought(s: AreaState, trader: Entity, id: string): void {
  setStock(s, trader, id, stockOf(s, trader, id) - 1);
}

export function onSold(s: AreaState, trader: Entity, id: string): void {
  setStock(s, trader, id, stockOf(s, trader, id) + 1);
}

/** Flavour for odd jobs, by area (falls back to generic). */
export const JOBS: Record<string, string[]> = {
  camp_square: ["haul water from the pump", "patch tarps", "stand a watch on the gate", "scrub the cookpots"],
  river_landing: ["mend fishing nets", "bail out a leaky barge", "unload the day's catch"],
  fish_market: ["gut and smoke fish", "carry crates of smoked fish"],
  i_rest_stop: ["siphon diesel", "flip burgers on the grill", "help rotate the semis"],
  stilt_village: ["tie new rope bridges", "weed the floating gardens", "re-tar a stilt house roof"],
  "": ["do odd jobs around camp"],
};

export function jobFor(s: AreaState): string {
  const list = JOBS[s.area.id] ?? JOBS[""]!;
  return s.rng.pick(list) ?? "do odd jobs";
}
