import { TEMPLATES } from "./content";
import type { Entity } from "./types";

/** Older saved food gains the catalog's energy benefit, preserving its nutrition grade. */
export function foodEnergy(item: Entity): number {
  if (!item.food) return 0;
  if (item.food.energy !== undefined) return item.food.energy;
  const base = TEMPLATES[item.template ?? ""]?.food;
  if (!base?.energy) return 0;
  return Math.round(base.energy * (base.nutrition ? item.food.nutrition / base.nutrition : 1));
}

export const OVEREATING_CHANCE = 0.4;
