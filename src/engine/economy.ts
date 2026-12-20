/**
 * Trade. Prices are worked out here in value units; currencies.ts turns them into
 * dollars, scrap or rounds, depending on what's taken locally.
 *
 * A price is: base value × markup (or buyback) × world price flags × local scarcity × trader mood.
 * - World flags come from the WorldDO (plots and later the game master set them):
 *   "economy:prices" scales everything, "price:<template>" one ware.
 * - Each trader keeps stock per ware. Buying draws it down and the price rises; selling raises it
 *   and the price falls. Stock drifts back toward the target over game time (lazily, on access).
 * - A happy trader gives a little discount; an angry one charges more.
 *
 * Players earn money from quests, selling, and odd jobs ('work') at hubs.
 */
import { HOUR } from "./config";
import { PANTRY_FOODS, TEMPLATES } from "./content";
import { varyLine } from "./narration";
import { REFRESHMENT_STOCK } from "./refreshments";
import { EXPEDITION_STOCK } from "./expedition-gear";
import { FIELD_STOCK } from "./field-gear";
import { FIREARM_STOCK } from "./firearms";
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
  // Existing wandering traders keep their saved wares across deploys. Add the food expansion
  // once, retaining their stock counts and any extra wares they already sell.
  if (trader.template === "scavenger" && !attrs.pantryStockV1) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...PANTRY_FOODS])];
    attrs.pantryStockV1 = true;
    s.touch(trader);
  }
  if (trader.template === "scavenger" && !attrs.refreshmentStockV1) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...REFRESHMENT_STOCK])];
    attrs.refreshmentStockV1 = true;
    s.touch(trader);
  }
  if (trader.template === "scavenger" && !attrs.fieldStockV1) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...FIELD_STOCK])];
    attrs.fieldStockV1 = true;
    s.touch(trader);
  }
  if (trader.template === "scavenger" && !attrs.firearmsStockV1) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...FIREARM_STOCK])];
    attrs.firearmsStockV1 = true;
    s.touch(trader);
  }
  if (trader.template === "scavenger" && !attrs.expeditionStockV1) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...EXPEDITION_STOCK])];
    attrs.expeditionStockV1 = true;
    s.touch(trader);
  }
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

/**
 * What one of a template costs (side "buy") or fetches (side "sell"), in value units.
 * currencies.ts turns a value into dollars, scrap or rounds at local rates.
 */
export function priceFor(s: AreaState, trader: Entity | undefined, id: string, side: Side, instance?: Entity): number {
  const cfg = s.config.trade;
  const base = instance?.item?.value ?? TEMPLATES[id]?.item?.value ?? 0;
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
  const r = (n: number) => Math.round(n * 100) / 100;
  if (side === "buy") return r(base * cfg.markup * flags * scarcity * mood);
  // When selling, a trader short of something pays more; mood works the other way round.
  return r(base * cfg.buyback * flags * scarcity * (2 - mood));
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

export function jobFor(s: AreaState, worker: Entity): string {
  const list = JOBS[s.area.id] ?? JOBS[""]!;
  return varyLine(s, worker, `work:${s.area.id}`, list) || "do odd jobs";
}
