import { weaponTraits } from "./tactics";
import type { Entity } from "./types";

export interface ItemHandling {
  hands: 1 | 2;
  label: "1-handed" | "2-handed" | "Off hand";
  icon: "hand-one" | "hands-two";
  description: string;
}

/** Presentation follows the same explicit overrides and defaults as combat. */
export function itemHandling(item: Pick<Entity, "name" | "keywords" | "template" | "item" | "weapon" | "wearable">): ItemHandling | undefined {
  if (item.wearable?.slot === "shield") return { hands: 1, label: "Off hand", icon: "hand-one",
    description: "Off-hand shield. Requires your off hand free; cannot be used with a two-handed weapon." };
  if (!item.weapon) return undefined;
  return weaponTraits(item.weapon, item).twoHanded
    ? { hands: 2, label: "2-handed", icon: "hands-two", description: "Two-handed weapon. Requires both hands; cannot be paired with a shield or an off-hand weapon." }
    : { hands: 1, label: "1-handed", icon: "hand-one", description: "One-handed weapon. Leaves your off hand free." };
}
