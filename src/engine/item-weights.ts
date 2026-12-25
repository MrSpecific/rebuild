import type { Entity } from "./types";

/** Catalog weights are authored in the original units; revision 1 makes packs less punishing. */
export const ITEM_WEIGHT_VERSION = 1;
type Weighted = Pick<Entity, "kind" | "item" | "fixed" | "food" | "medicine" | "attrs" | "portions" | "weapon">;

/** Also used on saved items, including partly used packages. Never compounds on reload. */
export function rebalanceItemWeight(e: Weighted): boolean {
  if (e.kind !== "item" || !e.item || (e.item.weightVersion ?? 0) >= ITEM_WEIGHT_VERSION) return false;
  const tags = (e.attrs?.tags as string[] | undefined) ?? [];
  const medical = !!e.medicine || !!e.attrs?.heals || tags.some(t => /^(medical|antidote|purify)(:|$)/.test(t));
  const small = e.item.weight <= 0.3 && tags.some(t => /^(material|seed)(:|$)/.test(t));
  const factor = e.fixed || e.attrs?.structure ? 1 : medical ? 0.25
    : e.food && !e.food.drink && e.food.nutrition > 0 ? 0.5 : small ? 0.5 : 0.8;
  // Reducing carrying weight must not silently turn a heavy weapon into a one-handed one.
  if (e.weapon && e.weapon.twoHanded === undefined && e.item.weight >= 3) e.weapon.twoHanded = true;
  const scaled = (weight: number) => Math.round(weight * factor * 10_000) / 10_000;
  e.item = { ...e.item, weight: scaled(e.item.weight), weightVersion: ITEM_WEIGHT_VERSION };
  if (e.portions) e.portions = { ...e.portions, emptyWeight: scaled(e.portions.emptyWeight) };
  return true;
}

export function rebalanceCatalogWeights(catalog: Record<string, Weighted>): void {
  for (const item of Object.values(catalog)) rebalanceItemWeight(item);
}
