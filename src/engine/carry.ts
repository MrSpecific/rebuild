/**
 * Carrying gear: backpacks, satchels, belts, pouches, holsters.
 *
 * Gear is a container you wear in a body slot (one per slot). Worn, it adds to how much you can
 * carry. What's inside any bag you have, worn or not, is at hand (no need to take it out first). Some gear only takes
 * certain things (a holster takes a pistol, a tool belt takes tools). Quick gear (belts,
 * holsters, bandoliers) keeps things ready in a fight; getting something out of a pack in a
 * fight costs you a moment.
 */
import { capsOf, isCapability } from "./capabilities";
import type { AreaState } from "./state";
import type { Entity, GearSlot } from "./types";

export const SLOT_NAMES: Record<GearSlot, string> = {
  back: "on your back", shoulder: "over your shoulder", waist: "around your waist", chest: "across your chest", hip: "on your hip",
  head: "on your head", ears: "over your ears", neck: "around your neck", torso: "on your torso", outer: "as your outer layer", legs: "on your legs", feet: "on your feet", hands: "on your hands",
  knees: "over your knees", elbows: "over your elbows", wrist: "on your wrist", shield: "on your off arm",
};

/** Gear someone is wearing. */
export function wornGear(s: AreaState, e: Entity): Entity[] {
  return Object.values(e.equipment?.gear ?? {}).map((id) => s.get(id)).filter((g): g is Entity => !!g && g.loc.in === e.id);
}

export function isWorn(e: Entity, item: Entity): boolean {
  return Object.values(e.equipment?.gear ?? {}).includes(item.id);
}

/** A shield must actually be held, not merely recorded in a stale equipment slot. */
export function shieldOf(s: AreaState, e: Entity): Entity | undefined {
  const shield = s.get(e.equipment?.gear?.shield);
  return shield?.armor && shield.wearable?.slot === "shield" && shield.loc.in === e.id ? shield : undefined;
}

export function carryBonus(s: AreaState, e: Entity): number {
  return wornGear(s, e).reduce((n, g) => n + (g.wearable?.carry ?? 0), 0);
}

/** Capacity is a comfortable load, not a pickup limit. Derived so unloading helps at once. */
export function burdenOf(s: AreaState, e: Entity) {
  const weight = s.carried(e.id), capacity = s.capacity(e);
  const ratio = weight / Math.max(1, capacity);
  const excess = e.kind === "player" ? Math.min(s.config.carry.maxExcess, Math.max(0, ratio - 1)) : 0;
  const tier = excess <= 1e-9 ? 0 : ratio <= 1.5 ? 1 : ratio <= 2 ? 2 : 3;
  return {
    weight, capacity, ratio, tier,
    name: ["unburdened", "overburdened", "heavily burdened", "severely burdened"][tier]!,
    moveMultiplier: 1 + (tier ? excess * s.config.carry.movePenalty : 0),
    attackMultiplier: 1 + (tier ? excess * s.config.carry.attackPenalty : 0),
  };
}

export function burdenNote(s: AreaState, e: Entity): string {
  const b = burdenOf(s, e);
  if (!b.tier) return "";
  const percent = (mult: number) => Math.max(1, Math.round((mult - 1) * 100));
  return `You are ${b.name} (${b.weight.toFixed(1)}/${b.capacity} weight). Movement takes ${percent(b.moveMultiplier)}% longer; attack recovery takes ${percent(b.attackMultiplier)}% longer. Drop or store items, or wear better carrying gear, to lighten the load.`;
}

/** Clothing must be worn to insulate. Layering caps at 90% of the cold penalty. */
export function coldProtection(s: AreaState, e: Entity): number {
  const body = s.get(e.equipment?.armor);
  const worn = [...wornGear(s, e), ...(body?.loc.in === e.id ? [body] : [])];
  return Math.min(0.9, worn.reduce((n, i) => n + Math.max(0, Number(i.attrs?.insulation ?? 0)) * 0.15, 0));
}

/** What worn things add up to: "shade" from a hat, "stealth" from soft shoes, "search" from good gloves. */
export function gearBonus(s: AreaState, e: Entity, what: "shade" | "stealth" | "search"): number {
  return wornGear(s, e).reduce((n, g) => n + (g.attrs?.outdoorsOnly && !s.area.outdoor ? 0 : Number(g.attrs?.[what] ?? 0)), 0);
}

/** Everything at hand: what you hold, plus what's in your bags, worn or not. */
export function atHand(s: AreaState, e: Entity): Entity[] {
  return s.held(e.id);
}

/** Why this item won't go in that gear, or undefined if it fits the gear's rules (not its space). */
export function gearRefuses(bag: Entity, item: Entity): string | undefined {
  const holds = bag.wearable?.holds;
  if (item.attrs?.big) return `${item.name.replace(/^./, (c) => c.toUpperCase())} won't go in there.`;
  if (item.wearable && item.container) return `You can't put ${item.name} in ${bag.name}; wear it instead.`;
  if (!holds?.length) return undefined;
  const caps = capsOf(item);
  const ok = holds.some((h) => (h === "small" ? (item.item?.weight ?? 0) <= 1 : isCapability(h) ? caps.has(h) : item.template === h));
  return ok ? undefined : `${bag.name.replace(/^./, (c) => c.toUpperCase())} only takes ${bag.wearable?.holdsLabel ?? holds.join(" or ")}.`;
}

/** The bag an item is in, if it's one they have on them (worn, carried, or inside another). */
export function gearHolding(s: AreaState, e: Entity, item: Entity): Entity | undefined {
  const bag = item.loc.in && item.loc.in !== e.id ? s.get(item.loc.in) : undefined;
  return bag && s.held(e.id).includes(bag) ? bag : undefined;
}

/** Gear that keeps things ready in a fight does so only while it's worn. */
export const quickToReach = (e: Entity, bag: Entity): boolean => !!bag.wearable?.quick && isWorn(e, bag);

/** Best worn gear to stow an item in (for 'stow'): the most specific that has room. */
export function gearFor(s: AreaState, e: Entity, item: Entity): Entity | undefined {
  const w = (item.item?.weight ?? 0) * (item.item?.qty ?? 1) + s.carried(item.id);
  const fits = wornGear(s, e).filter((g) => !!g.container && !g.container.closed && (!g.container.group || g.container.group === e.player?.group) && g.id !== item.id && !gearRefuses(g, item) && s.carried(g.id) + w <= g.container!.capacity);
  return fits.sort((a, b) => Number(!!b.wearable?.holds) - Number(!!a.wearable?.holds) || (b.container!.capacity - s.carried(b.id)) - (a.container!.capacity - s.carried(a.id)))[0];
}
