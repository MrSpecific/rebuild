import type { Entity } from "./types";

/** Catalog weights use original units. Apply each balance revision once, including on saves. */
export const ITEM_WEIGHT_VERSION = 2;
type Weighted = Pick<Entity, "kind" | "item" | "fixed" | "food" | "medicine" | "attrs" | "portions" | "weapon">;

/** Also used on saved items, including partly used packages. Never compounds on reload. */
export function rebalanceItemWeight(e: Weighted): boolean {
  if (e.kind !== "item" || !e.item || (e.item.weightVersion ?? 0) >= ITEM_WEIGHT_VERSION) return false;
  const version = e.item.weightVersion ?? 0;
  const tags = (e.attrs?.tags as string[] | undefined) ?? [];
  const fixed = e.fixed || e.attrs?.structure;
  let weight = e.item.weight, emptyWeight = e.portions?.emptyWeight;
  const scale = (factor: number) => {
    weight = Math.round(weight * factor * 10_000) / 10_000;
    if (emptyWeight !== undefined) emptyWeight = Math.round(emptyWeight * factor * 10_000) / 10_000;
  };
  if (version < 1) {
    const medical = !!e.medicine || !!e.attrs?.heals || tags.some(t => /^(medical|antidote|purify)(:|$)/.test(t));
    const small = weight <= 0.3 && tags.some(t => /^(material|seed)(:|$)/.test(t));
    // Preserve heavy weapon handling when applying the original weight reduction.
    if (e.weapon && e.weapon.twoHanded === undefined && weight >= 3) e.weapon.twoHanded = true;
    scale(fixed ? 1 : medical ? 0.25
      : e.food && !e.food.drink && e.food.nutrition > 0 ? 0.5 : small ? 0.5 : 0.8);
  }
  if (version < 2 && !fixed) {
    // Ammo includes regional arrows/bolts and sling shot. Keep relative ammo weights.
    const ammo = tags.some(t => /^ammo(:|$)/.test(t));
    const supplies = tags.some(t => /^power(:|$)/.test(t)) ||
      weight <= 0.15 && tags.some(t => /^(material|seed)(:|$)/.test(t));
    if (ammo) scale(0.25);
    else if (supplies) scale(0.5);
  }
  e.item = { ...e.item, weight, weightVersion: ITEM_WEIGHT_VERSION };
  if (e.portions && emptyWeight !== undefined) e.portions = { ...e.portions, emptyWeight };
  return true;
}

export function rebalanceCatalogWeights(catalog: Record<string, Weighted>): void {
  for (const item of Object.values(catalog)) rebalanceItemWeight(item);
}
