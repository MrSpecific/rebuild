import { CONSTRUCTION_STOCK } from "./construction-catalog";
import { PACK_STOCK, PACK_STARTER_STOCK, PACK_SPECIALIST_STOCK } from "./pack-catalog";
import { ENERGY_SNACK_STOCK, ENERGY_SNACK_STARTER_STOCK } from "./energy-snacks";
import { WORKSHOP_STOCK, WORKSHOP_SPECIALIST_STOCK } from "./workshop-catalog";
import { OUTFITTING_STOCK, OUTFITTING_STARTER_STOCK, OUTFITTING_SPECIALIST_STOCK } from "./outfitting-catalog";
import { REEDBANK_STOCK, REEDBANK_SPECIALIST_STOCK } from "./reedbank-catalog";
import { ORCHARD_STOCK, ORCHARD_SPECIALIST_STOCK } from "./orchard-catalog";
/**
 * Trade. Prices are worked out here in value units; currencies.ts turns them into
 * dollars, scrap or rounds, depending on what's taken locally.
 *
 * A price is: base value × markup (or buyback) × world price flags × local scarcity × trader mood
 *   × what the trader deals in and is after (trader-tastes.ts) × how this player gets on with them (dealFactor).
 * - World flags come from the WorldDO (plots and later the game master set them):
 *   "economy:prices" scales everything, "price:<template>" one ware.
 * - Each trader has a usual amount of each ware for the day (trader-stock.ts). Buying draws it down and the
 *   price rises; selling raises it and the price falls. Stock drifts back over game time (lazily, on access).
 * - A happy trader gives a little discount; an angry one charges more.
 * - Whatever else moves it, a trader never pays more than RESALE of what they'd charge the same player for the
 *   same thing, so nobody can buy something and sell it straight back at a profit.
 *
 * Players earn money from quests, selling, and shifts (shifts.ts).
 */
import { HOUR } from "./config";
import { PANTRY_FOODS, TEMPLATES } from "./content";
import { profileOf } from "./minds";
import { skillEdge } from "./progression";
import { opinionOf, SOCIAL_RULES } from "./relationships";
import { clearSecondhand, shelfOf, takeSecondhand } from "./trader-stock";
import { tasteFactor } from "./trader-tastes";
import { BEERS, ENERGY_REFRESHMENT_STOCK, ENERGY_STARTER_STOCK, REFRESHMENT_STOCK } from "./refreshments";
import { EXPEDITION_STOCK } from "./expedition-gear";
import { EVERYDAY_SPECIALIST_STOCK, EVERYDAY_STARTER_STOCK, EVERYDAY_STOCK } from "./everyday-catalog";
import { APOTHECARY_SPECIALIST_STOCK, APOTHECARY_STOCK } from "./apothecary-catalog";
import { HOMESTEAD_SPECIALIST_STOCK, HOMESTEAD_STOCK } from "./homestead-catalog";
import { FIELD_STOCK, HYGIENE_STOCK } from "./field-gear";
import { QUIET_STOCK, USEFUL_STOCK } from "./useful-gear";
import { TACKLE_SPECIALIST_STOCK, TACKLE_STARTER_STOCK, TACKLE_STOCK } from "./tackle-catalog";
import { TIMEPIECE_STARTER_STOCK, TIMEPIECE_STOCK } from "./timepieces";
import { INSTRUMENT_STOCK } from "./instruments";
import { FIREARM_STOCK, FIREARM_STARTER_STOCK, FIREARM_SPECIALIST_STOCK } from "./firearms";
import { OPTIC_SPECIALIST_STOCK, OPTIC_STOCK } from "./optics";
import type { AreaState } from "./state";
import type { Entity } from "./types";

export type Side = "buy" | "sell";

export function stockOf(s: AreaState, trader: Entity, id: string): number {
  const stock = (trader.attrs?.stock as Record<string, number> | undefined) ?? {};
  return stock[id] ?? shelfOf(s, trader, id).usual;
}

function setStock(s: AreaState, trader: Entity, id: string, n: number): void {
  const attrs = (trader.attrs ??= {});
  const stock = ((attrs.stock as Record<string, number> | undefined) ??= {});
  stock[id] = Math.max(0, Math.round(n * 100) / 100);
  s.touch(trader);
}

/** How much of a ware comes in (or sells) in an hour. A whole pile takes the same time whatever its size. */
export const restockRate = (s: AreaState, usual: number): number => s.config.trade.restockPerHour * Math.max(1, usual) / s.config.trade.stockTarget;

/** What the trader where new players land carries: food, drink, clothes and tools for a first week. */
export const STARTER_STOCK = [
  ...PANTRY_FOODS, "water_bottle", "grain", "cola", "root_beer", "ground_coffee", "herbal_tea", "lager", "pilsner", "pale_ale", "amber_ale", "wheat_beer", "stout",
  "bandage", "aspirin", "knife", "ammo_9mm", "whetstone",
  "backpack", "satchel", "belt_pouch", "wool_beanie", "wool_gloves", "flannel_shirt", "canvas_coat", "hiking_boots",
  "rope", "paracord", "fishing_line", "fish_hook", "firewood", "lighter", "sewing_kit", "led_flashlight", "battery_cells",
  "frs_radio", "radio_battery", "canteen", "purification_tablets", "tomato_seeds",
  ...EVERYDAY_STARTER_STOCK.filter(id => !PANTRY_FOODS.includes(id)),
  ...OUTFITTING_STARTER_STOCK,
  ...ENERGY_STARTER_STOCK,
  ...ENERGY_SNACK_STARTER_STOCK,
  "preserving_salt", "cider_vinegar",
  ...FIREARM_STARTER_STOCK.filter(id => id !== "ammo_9mm"),
  ...PACK_STARTER_STOCK,
  ...TIMEPIECE_STARTER_STOCK,
  ...TACKLE_STARTER_STOCK,
  ...HYGIENE_STOCK,
  "radio_headset",
];

/** Cut a starting place's wandering trader down to everyday goods, once; anything unusual they've picked up stays. */
export function settleWares(s: AreaState, trader: Entity): void {
  const attrs = (trader.attrs ??= {});
  if (!s.area.starter || trader.template !== "scavenger" || attrs.starterStockV1) return;
  const usual = new Set(TEMPLATES.scavenger!.attrs!.sells as string[]);
  const extra = ((attrs.sells as string[] | undefined) ?? []).filter((id) => !usual.has(id));
  attrs.sells = [...new Set([...STARTER_STOCK, ...extra])];
  // The older one-time additions below must not put the rest back.
  attrs.starterStockV1 = attrs.pantryStockV1 = attrs.refreshmentStockV1 = attrs.fieldStockV1 = attrs.fieldStockV2 = attrs.firearmsStockV1 = attrs.expeditionStockV1 = attrs.usefulStockV1 = attrs.preservationStockV1 = true;
  s.touch(trader);
}

/** Bring stock back toward the usual amounts for the time that's passed. */
export function restock(s: AreaState, trader: Entity, now: number): void {
  settleWares(s, trader);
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
  if (trader.template === "scavenger" && !attrs.energyRefreshmentStockV1) {
    const added = s.area.starter ? ENERGY_STARTER_STOCK : ENERGY_REFRESHMENT_STOCK;
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...added])];
    attrs.energyRefreshmentStockV1 = true;
    s.touch(trader);
  }
  if (trader.template === "scavenger" && !attrs.energySnackStockV1) {
    const added = s.area.starter ? ENERGY_SNACK_STARTER_STOCK : ENERGY_SNACK_STOCK;
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...added])];
    attrs.energySnackStockV1 = true;
    s.touch(trader);
  }
  if (trader.template === "scavenger" && !attrs.fieldStockV1) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...FIELD_STOCK])];
    attrs.fieldStockV1 = true;
    s.touch(trader);
  }
  if (trader.template === "scavenger" && !attrs.fieldStockV2) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), "radio_headset"])];
    attrs.fieldStockV2 = true;
    s.touch(trader);
  }
  if (trader.template === "scavenger" && !attrs.hygieneStockV1) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...HYGIENE_STOCK])];
    attrs.hygieneStockV1 = true;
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
  if (trader.template === "scavenger" && !attrs.preservationStockV1) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), "preserving_salt", "cider_vinegar"])];
    attrs.preservationStockV1 = true;
    s.touch(trader);
  }
  if (trader.template === "scavenger" && !attrs.usefulStockV1) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...USEFUL_STOCK])];
    attrs.usefulStockV1 = true;
    s.touch(trader);
  }
  if (trader.template === "scavenger" && !attrs.quietStockV1) {
    if (!s.area.starter) attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...QUIET_STOCK])];
    attrs.quietStockV1 = true;
    s.touch(trader);
  }
  if (trader.template === "scavenger" && !attrs.instrumentStockV1) {
    if (!s.area.starter) attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...INSTRUMENT_STOCK])];
    attrs.instrumentStockV1 = true;
    s.touch(trader);
  }
  const everyday = trader.template === "scavenger" ? (s.area.starter ? EVERYDAY_STARTER_STOCK : EVERYDAY_STOCK)
    : EVERYDAY_SPECIALIST_STOCK[trader.template ?? ""];
  if (everyday && !attrs.everydayStockV1) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...everyday])];
    attrs.everydayStockV1 = true;
    s.touch(trader);
  }
  const homestead = trader.template === "scavenger" ? (s.area.starter ? [] : HOMESTEAD_STOCK)
    : HOMESTEAD_SPECIALIST_STOCK[trader.template ?? ""];
  if (homestead && !attrs.homesteadStockV2) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...homestead])];
    attrs.homesteadStockV1 = true;
    attrs.homesteadStockV2 = true;
    s.touch(trader);
  }
  if (["scavenger", "toolsmith"].includes(trader.template ?? "") && !attrs.constructionStockV1) {
    const added = trader.template === "scavenger" && s.area.starter ? [] : CONSTRUCTION_STOCK;
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...added])];
    attrs.constructionStockV1 = true;
    s.touch(trader);
  }
  const apothecary = trader.template === "scavenger" ? (s.area.starter ? [] : APOTHECARY_STOCK)
    : APOTHECARY_SPECIALIST_STOCK[trader.template ?? ""];
  if (apothecary && !attrs.apothecaryStockV1) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...apothecary])];
    attrs.apothecaryStockV1 = true;
    s.touch(trader);
  }
  const orchard = trader.template === "scavenger" ? (s.area.starter ? [] : ORCHARD_STOCK)
    : ORCHARD_SPECIALIST_STOCK[trader.template ?? ""];
  if (orchard && !attrs.orchardStockV1) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...orchard])];
    attrs.orchardStockV1 = true;
    s.touch(trader);
  }
  const reedbank = trader.template === "scavenger" ? (s.area.starter ? [] : REEDBANK_STOCK)
    : REEDBANK_SPECIALIST_STOCK[trader.template ?? ""];
  if (reedbank && !attrs.reedbankStockV1) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...reedbank])];
    attrs.reedbankStockV1 = true;
    s.touch(trader);
  }
  const outfitting = trader.template === "scavenger" ? (s.area.starter ? OUTFITTING_STARTER_STOCK : OUTFITTING_STOCK)
    : OUTFITTING_SPECIALIST_STOCK[trader.template ?? ""];
  if (outfitting && !attrs.outfittingStockV1) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...outfitting])];
    attrs.outfittingStockV1 = true;
    s.touch(trader);
  }
  const workshop = trader.template === "scavenger" ? (s.area.starter ? [] : WORKSHOP_STOCK)
    : WORKSHOP_SPECIALIST_STOCK[trader.template ?? ""];
  if (workshop && (!attrs.workshopStockV1 || !attrs.workshopStockV2)) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...workshop])];
    attrs.workshopStockV1 = true;
    attrs.workshopStockV2 = true;
    s.touch(trader);
  }
  const optics = trader.template === "scavenger" ? (s.area.starter ? [] : OPTIC_STOCK) : OPTIC_SPECIALIST_STOCK[trader.template ?? ""];
  if (optics && (!attrs.opticStockV1 || !attrs.opticStockV2)) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...optics])];
    attrs.opticStockV1 = true;
    attrs.opticStockV2 = true;
    s.touch(trader);
  }
  if (trader.template === "scavenger" && !attrs.timepieceStockV1) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...(s.area.starter ? TIMEPIECE_STARTER_STOCK : TIMEPIECE_STOCK)])];
    attrs.timepieceStockV1 = true;
    s.touch(trader);
  }
  const tackle = trader.template === "scavenger" ? (s.area.starter ? TACKLE_STARTER_STOCK : TACKLE_STOCK) : TACKLE_SPECIALIST_STOCK[trader.template ?? ""];
  if (tackle && !attrs.tackleStockV1) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...tackle])];
    attrs.tackleStockV1 = true;
    s.touch(trader);
  }
  const firearms = trader.template === "scavenger" ? (s.area.starter ? FIREARM_STARTER_STOCK : FIREARM_STOCK)
    : FIREARM_SPECIALIST_STOCK[trader.template ?? ""];
  if (firearms && !attrs.firearmsStockV2) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...firearms])];
    attrs.firearmsStockV2 = true;
    s.touch(trader);
  }
  const packs = trader.template === "scavenger" ? (s.area.starter ? PACK_STARTER_STOCK : PACK_STOCK)
    : PACK_SPECIALIST_STOCK[trader.template ?? ""];
  if (packs && !attrs.packStockV1) {
    attrs.sells = [...new Set([...((attrs.sells as string[] | undefined) ?? []), ...packs])];
    attrs.packStockV1 = true;
    s.touch(trader);
  }
  // Existing food stalls and bars get a small, stable selection; specialized shops keep their identity.
  if (!attrs.beerSelectionV1 && Array.isArray(attrs.sells)) {
    const sells = attrs.sells as string[];
    const foodShop = sells.filter(id => (TEMPLATES[id]?.food?.nutrition ?? 0) >= 10).length >= 3;
    const drinksShop = sells.some(id => !!TEMPLATES[id]?.food?.alcohol);
    if (trader.template === "scavenger" || foodShop || drinksShop) {
      let seed = 0;
      for (const ch of `${trader.template}:${trader.name}`) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
      const added = trader.template === "scavenger" ? (s.area.starter ? ["lager", "pilsner", "pale_ale", "amber_ale", "wheat_beer", "stout"] : BEERS)
        : [0, 3, 6, 9].map(offset => BEERS[(seed + offset) % BEERS.length]!);
      attrs.sells = [...new Set([...sells, ...added])];
    }
    attrs.beerSelectionV1 = true;
    s.touch(trader);
  }
  const last = (attrs.stockAt as number | undefined) ?? now;
  const hours = Math.max(0, (now - last) / HOUR);
  attrs.stockAt = now;
  if (hours <= 0) return;
  const cfg = s.config.trade;
  const stock = (attrs.stock as Record<string, number> | undefined) ?? {};
  for (const [id, n] of Object.entries(stock)) {
    const { usual } = shelfOf(s, trader, id, now), step = restockRate(s, usual) * hours;
    stock[id] = n < usual ? Math.min(usual, n + step) : Math.max(usual, n - step);
  }
  clearSecondhand(trader);
  s.touch(trader);
}

/**
 * What bartering moves prices by, a point of power (progression.ts): off what you pay, onto what you're paid. It's
 * less past 10 points, 10% at level 30 and 13.5% at 100, because with a haggle on top any more than that
 * would let a master buy a thing and sell it straight back for a profit.
 */
const DEAL = {
  early: 0.01, late: 0.005,
  /** What they think of you, a point of opinion: 10% either way at the ends. */
  opinion: 0.001,
  /** Persuasion with someone who'll listen, or coercion with someone who scares: a point of power, before their nature. */
  leverage: 0.005,
  /** All of it together, haggling included. */
  best: 0.28, worst: 0.25,
};
/** The most a trader pays for a thing, against what they'd charge the same player for it. */
const RESALE = 0.85;

/**
 * What charm or menace is worth with this trader, whichever does more. Charm works on sociable people who don't
 * dislike you; menace works on timid ones, and half as well where somebody keeps order.
 */
function leverage(s: AreaState, trader: Entity, me: Entity, opinion: number): number {
  const p = profileOf(trader).personality;
  const charm = opinion > SOCIAL_RULES.hostileAt ? skillEdge(s, me, "persuasion") * (0.5 + p.sociability / 2) : 0;
  const menace = skillEdge(s, me, "coercion") * (1 - p.bravery) * (s.area.safe ? 0.5 : 1);
  return Math.max(charm, menace) * DEAL.leverage;
}
/** What this player's prices are multiplied by with this trader: their skills, any haggle, and (unless it's counted elsewhere) the trader's opinion of them. */
export function dealFactor(s: AreaState, trader: Entity | undefined, me: Entity | undefined, side: "buy" | "sell", now = s.now, withOpinion = true): number {
  if (!me?.player) return 1;
  const h = trader?.npc?.mind?.relationships?.[me.id]?.haggle, power = skillEdge(s, me, "bartering");
  const opinion = trader?.npc ? opinionOf(trader, me, now) : 0;
  const sum = Math.min(10, power) * DEAL.early + Math.max(0, power - 10) * DEAL.late + (h && h.until > now ? h.off : 0)
    + (withOpinion ? opinion * DEAL.opinion : 0) + (trader?.npc ? leverage(s, trader, me, opinion) : 0);
  const edge = Math.max(-DEAL.worst, Math.min(DEAL.best, sum));
  return side === "buy" ? 1 - edge : 1 + edge;
}

/** What a fence pays for stolen goods, against what anyone else would. Below cost, so nothing can be bought to sell. */
export const FENCE_PREMIUM = 1.5;

/** What one unit's price is made of, so the page can work out the next ones as the shelf empties or fills (public/trade-balance.js). */
export interface Pricing {
  /** Its value when the shelf holds the normal amount, before rounding. */
  unit: number;
  stock: number;
  normal: number;
  /** How far one more or less on the shelf moves the price; 0 when it doesn't. */
  each: number;
  /** Not something they deal in: the first one sold to them leaves 1.9 on the shelf (see onSold). */
  odd: boolean;
}

/** `charged` is their buying dealFactor, for a caller pricing a whole stall at once. */
export function pricing(s: AreaState, trader: Entity | undefined, id: string, side: Side, instance?: Entity, me?: Entity, charged = dealFactor(s, trader, me, "buy")): Pricing {
  const cfg = s.config.trade;
  const base = instance?.item?.value ?? TEMPLATES[id]?.item?.value ?? 0;
  const out: Pricing = { unit: 0, stock: 0, normal: 0, each: 0, odd: false };
  if (base <= 0) return out;
  const flags = Number(s.worldFlags["economy:prices"] ?? 1) * Number(s.worldFlags[`price:${id}`] ?? 1);
  let mood = 1;
  if (trader) {
    const { normal, usual } = shelfOf(s, trader, id);
    // One more or less matters less in a big pile. It's never more than scarcityPerUnit, which keeps RESALE honest.
    out.each = cfg.scarcityPerUnit * Math.min(1, cfg.stockTarget / Math.max(1, normal));
    out.normal = normal; out.stock = stockOf(s, trader, id); out.odd = !usual;
    const m = trader.npc?.mind?.mood ?? 0;
    mood = 1 - (m / 100) * cfg.moodDiscount;
  }
  const charge = base * cfg.markup * flags * mood * (trader ? tasteFactor(trader, id, "buy", instance) : 1) * charged;
  if (side === "buy") { out.unit = charge; return out; }
  const deal = dealFactor(s, trader, me, "sell") * (trader ? tasteFactor(trader, id, "sell", instance) : 1);
  // Fences pay over the odds for things with a history.
  const premium = trader?.attrs?.fence && instance?.attrs?.stolen ? FENCE_PREMIUM : 1;
  // Mood works the other way round when selling.
  out.unit = Math.min(base * cfg.buyback * premium * flags * (2 - mood) * deal, charge * RESALE);
  return out;
}

/** The value of one unit with the shelf as it is: what's short costs more, and fetches more. */
export function priceAt(s: AreaState, p: Pricing): number {
  const [low, high] = s.config.trade.scarcityRange;
  return Math.round(p.unit * Math.min(high, Math.max(low, 1 + (p.normal - p.stock) * p.each)) * 100) / 100;
}

/**
 * What one of a template costs `me` (side "buy") or fetches (side "sell"), in value units.
 * currencies.ts turns a value into dollars, scrap or rounds at local rates.
 */
export function priceFor(s: AreaState, trader: Entity | undefined, id: string, side: Side, instance?: Entity, me?: Entity, charged?: number): number {
  return priceAt(s, pricing(s, trader, id, side, instance, me, charged));
}

/** A price as the trade window gets it: [unit, stock, normal, each, odd]. */
export type Worth = number[];
export const worthOf = (p: Pricing): Worth => [p.unit, p.stock, p.normal, p.each, p.odd ? 1 : 0];

export function onBought(s: AreaState, trader: Entity, id: string): void {
  setStock(s, trader, id, stockOf(s, trader, id) - 1);
}

export function onSold(s: AreaState, trader: Entity, id: string): void {
  const had = stockOf(s, trader, id);
  takeSecondhand(trader, id);
  // One of a thing they don't deal in stays out most of a day before somebody else has it.
  setStock(s, trader, id, had < 1 && !shelfOf(s, trader, id).usual ? 1.9 : had + 1);
}
