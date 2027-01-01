/**
 * What a trader has on the stall today, and how many of it.
 *
 * Nothing about it is saved. It's worked out from who they are, where they stand and what day it is, so two
 * traders with the same list of wares (`attrs.sells`) show different goods, and the same one looks different
 * next week. Only what players change is kept, in `attrs.stock`, and that drifts back to these numbers.
 *
 * - How many: cheap, small things by the dozen, dear ones singly (`pileOf`), more of it in their own line.
 * - What: a general dealer carries a small part of everything they might, leaning to a few kinds. A specialist
 *   has most of their line. Some wares are regulars; the rest come and go.
 * - When: every ware comes round again each DELIVERY days, on its own day, and may then be short, plentiful or absent.
 * - Where: LOCAL goods are plentiful, and so cheaper, near where they come from. Markets carry more.
 * - Things players sell them that they don't deal in go on the stall secondhand (`attrs.secondhand`), one at a time.
 */
import { HOUR } from "./config";
import { TEMPLATES } from "./content";
import { wareKind, type WareKind } from "./listing";
import { tastesOf } from "./trader-tastes";
import type { AreaState } from "./state";
import type { Entity } from "./types";

/** Game days between one delivery of a ware and the next: four is one real day. */
const DELIVERY = 4;
/** How much of what a trader could sell is on the stall. */
const BREADTH = { road: 0.12, market: 0.18, starter: 0.5, bigLine: 0.5, line: 0.7, small: 0.88 };
/** Of what they carry, how much they always carry, and how often a delivery comes short or comes heavy. */
const REGULAR = { general: 0.5, line: 0.8 }, SHORT = 0.1, GLUT = 0.09;
/** Lists this short are the whole point of the person, so every ware is always there. */
const TINY = 5;
/** How much a general dealer leans towards each kind of thing, picked by name. */
const LEANING = [0.25, 0.5, 0.8, 1, 1.3, 1.9, 2.5];
/** Most secondhand things kept on a stall. */
const SECONDHAND = 24;

const BULK: Partial<Record<WareKind, number>> = {
  ammo: 5, food: 1.6, drinks: 1.6, alcohol: 1.3, materials: 2, medicine: 1.1, clothing: 0.8, bags: 0.8, tools: 0.8, armor: 0.7, weapons: 0.7, radios: 0.7,
};

/** Out of a pot this morning: there's only so much of it. */
const COOKED = /^(?!canned).*(?:stew|soup|chowder|_hash|_pot$|skillet|pilaf|porridge|custard|fritters|_cakes|crumble|_bowl|potage|braised)/;

/** What new arrivals can count on finding, and what nobody with a cart leaves behind. */
const STARTER_BASICS = new Set(["water_bottle", "canned_food", "canned_soup", "crackers", "bandage", "aspirin", "knife", "rope", "backpack", "lighter", "firewood", "fishing_line", "fish_hook", "radio_battery", "ammo_9mm", "flannel_shirt", "led_flashlight", "canteen"]);
const BASICS = new Set(["water_bottle", "canned_food", "bandage"]);

/** What the country round about turns out more of than it can use. */
const LOCAL: [zones: RegExp, wares: RegExp][] = [
  [/coast|astoria|lower_columbia|grays_harbor|olympic|kitsap|north_sound|victoria|vancouver$|riverside|marsh|reedbank|pdx_columbia|pdx_linnton/, /fish|sardine|tuna|mackerel|chowder|net_mending|^cork_|handline|cane_pole|^worms$|cut_bait|cured_roe|spinner_lure|oilskin|preserving_salt/],
  [/plateau|pendleton|walla|grande_ronde|powder_river|mid_columbia|kittitas|oldtown|interstate/, /^grain$|buckwheat|millet|lentil|chickpea|barley|split_peas|onion|wool_|crackers/],
  [/bramble|cedar|yamhill|mid_valley|south_valley|sauvie|hood|gorge/, /apple|pear|plum|berr|cider|wine|perry|honey|carrot|kale|leek|cabbage|squash|turnip|radish|beet|_seeds$/],
  [/seattle|tacoma|eastside|clark|pdx_(?:north|southeast|northwest)|lower_willamette|tri_cities/, /_set$|wrench|pliers|hammer|metal_plate|fasteners|copper_coil|led_module|battery|rivets|padlock|steel_/],
  [/mount_hood|cascades|blue_mountains|olympic_west|cowlitz/, /firewood|axe|hatchet|saw|parka|insulated|thermal|sleeping|rope|snare/],
];

const hash = (text: string): number => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  // The last few letters alone barely move the high bits; stir them in.
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return h >>> 0;
};
/** 0 up to 1, the same for the same words. */
const luck = (text: string): number => hash(text) / 4294967296;

/** How many of a thing a stall keeps when nothing's unusual: rounds by the handful, rifles one at a time. */
export function pileOf(id: string): number {
  const value = TEMPLATES[id]?.item?.value ?? 1, bulk = BULK[wareKind(id)] ?? 1;
  return 14 / Math.pow(value + 1, 0.62) * (COOKED.test(id) ? 0.7 : value >= 12 ? Math.min(1, bulk) : bulk);
}

export interface Shelf {
  /** How many they have when nobody's bought or sold any: 0 is not carried, or not this time. */
  usual: number;
  /** What they'd call a normal amount, which is what the price goes by. 0 for things they don't deal in. */
  normal: number;
  /** Came in today, and isn't something they always have. */
  fresh?: boolean;
}

const GONE: Shelf = { usual: 0, normal: 0 };
const shelves = new WeakMap<string[], { name: string; area: string; day: number; scale: number; even: boolean; of: Map<string, Shelf> }>();

const dayOf = (now: number): number => Math.floor(now / (24 * HOUR));
const wares = (trader: Entity): string[] => (trader.attrs?.sells as string[] | undefined) ?? [];
const secondhandOf = (trader: Entity): string[] => (trader.attrs?.secondhand as string[] | undefined) ?? [];

/** Everything on their list, worked out for the day. Kept until the day or the list changes. */
function shelvesOf(s: AreaState, trader: Entity, now: number): Map<string, Shelf> {
  const sells = wares(trader), day = dayOf(now), scale = s.config.trade.stockTarget / 4, even = s.config.trade.evenStock;
  const had = shelves.get(sells);
  if (had && had.day === day && had.name === trader.name && had.area === s.area.id && had.scale === scale && had.even === even) return had.of;
  const of = new Map<string, Shelf>();
  const who = `${trader.template}:${trader.name}`, { own } = tastesOf(trader), general = !own.size && sells.length > 40;
  const listed = new Set((TEMPLATES[trader.template ?? ""]?.attrs?.sells as string[] | undefined) ?? []);
  const always = new Set(trader.attrs?.basics as string[] | undefined);
  const old = new Set(secondhandOf(trader)), zone = s.area.zone ?? "";
  const nearby = LOCAL.filter(([zones]) => zones.test(zone)).map(([, goods]) => goods);
  const market = !!s.area.tags?.includes("market");
  const breadth = general ? s.area.starter ? BREADTH.starter : market ? BREADTH.market : BREADTH.road
    : sells.length > 40 ? BREADTH.bigLine : sells.length > 12 ? BREADTH.line : BREADTH.small;
  for (const id of sells) {
    if (old.has(id)) { of.set(id, GONE); continue; }
    if (even) { of.set(id, { usual: 4 * scale, normal: 4 * scale }); continue; }
    const kind = wareKind(id), value = TEMPLATES[id]?.item?.value ?? 1, key = `${who}:${id}`;
    const local = nearby.some((goods) => goods.test(id));
    // Something put on their list by the story or the game master is there for a reason.
    const basic = sells.length <= TINY || always.has(id) || !listed.has(id) && !s.area.starter || general && (s.area.starter ? kind === "ammo" || STARTER_BASICS.has(id) : BASICS.has(id));
    let chance = breadth * (value <= 5 ? 1.25 : value >= 60 ? 0.6 : 1);
    if (general) chance *= LEANING[Math.floor(luck(`${who}:${kind}`) * LEANING.length)]!;
    if (local) chance *= 2.5;
    if (kind === "ammo") chance *= 1.6; // a gun's no use otherwise
    chance = Math.min(0.95, chance);
    const at = day + Math.floor(luck(`${key}:day`) * DELIVERY), delivery = Math.floor(at / DELIVERY);
    const regular = basic || luck(`${key}:regular`) < (general ? REGULAR.general : REGULAR.line);
    if (!basic && luck(regular ? `${key}:carried` : `${key}:carried:${delivery}`) >= chance) { of.set(id, GONE); continue; }
    const normal = Math.max(1, pileOf(id) * scale * (0.6 + luck(`${key}:size`) * 0.9) * (own.has(kind) ? 1.4 : 1) * (market ? 1.25 : 1));
    const turn = luck(`${key}:turn:${delivery}`), spread = 0.5 + luck(`${key}:amount:${delivery}`) * 1.1;
    const usual = turn < SHORT ? basic ? 1 : 0 : Math.max(1, Math.round(normal * spread * (turn > 1 - GLUT ? 2.4 : 1) * (local ? 1.4 : 1)));
    of.set(id, { usual, normal, ...(!regular && at % DELIVERY === 0 && usual ? { fresh: true } : {}) });
  }
  shelves.set(sells, { name: trader.name, area: s.area.id, day, scale, even, of });
  return of;
}

export const shelfOf = (s: AreaState, trader: Entity, id: string, now = s.now): Shelf => shelvesOf(s, trader, now).get(id) ?? GONE;

/** What's worth showing: whatever they have, and what they've run out of but would normally have. */
export function onDisplay(s: AreaState, trader: Entity, left: (id: string) => number, now = s.now): string[] {
  const of = shelvesOf(s, trader, now);
  return wares(trader).filter((id) => TEMPLATES[id] && (left(id) >= 1 || (of.get(id)?.normal ?? 0) > 0));
}

/** What came in today, dearest first, and what they're out of and would pay up for. */
export function stockNews(s: AreaState, trader: Entity, left: (id: string) => number, now = s.now): { fresh: string[]; short: string[] } {
  const of = shelvesOf(s, trader, now), worth = (id: string) => TEMPLATES[id]?.item?.value ?? 0;
  const top = (ids: string[]) => ids.sort((a, b) => worth(b) - worth(a)).slice(0, 3);
  return {
    fresh: top(wares(trader).filter((id) => of.get(id)?.fresh && left(id) >= 1)),
    short: top(wares(trader).filter((id) => (of.get(id)?.normal ?? 0) > 0 && left(id) < 1)),
  };
}

/** Somebody sold them a thing they don't deal in: it goes out on the stall for whoever wants it. */
export function takeSecondhand(trader: Entity, id: string): void {
  const sells = wares(trader), item = TEMPLATES[id]?.item;
  if (!Array.isArray(trader.attrs?.sells) || sells.includes(id) || !item || (item.value ?? 0) <= 0) return;
  const old = secondhandOf(trader);
  if (old.length >= SECONDHAND) return;
  trader.attrs!.secondhand = [...old, id];
  trader.attrs!.sells = [...sells, id];
}

/** Clear away secondhand things that have gone. */
export function clearSecondhand(trader: Entity): void {
  const old = secondhandOf(trader), stock = (trader.attrs?.stock as Record<string, number> | undefined) ?? {};
  const gone = new Set(old.filter((id) => (stock[id] ?? 0) < 1));
  if (!gone.size) return;
  trader.attrs!.sells = wares(trader).filter((id) => !gone.has(id));
  trader.attrs!.secondhand = old.filter((id) => !gone.has(id));
  for (const id of gone) delete stock[id];
}
