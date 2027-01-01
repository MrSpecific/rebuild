import { ITEM_WEIGHT_VERSION } from "./item-weights";
import { isBody } from "./state";
import type { Entity } from "./types";

export const BONES_NAME = "a pile of bones";

/** Dry remains retain a tenth of the body's mass; belongings are weighed separately.
 * Remember the result so old saves, transfers, and later ticks never shrink it again.
 */
export function repairBonesWeight(e: Entity): boolean {
  const d = e.decay;
  if (!e.item || !d || !isBody(e) || e.name !== BONES_NAME || !d.stages.some(stage => stage.name === BONES_NAME)) return false;
  const weight = d.bonesWeight ?? Math.round(Math.max(0, e.item.weight) * 0.1 * 10_000) / 10_000;
  const version = Math.max(e.item.weightVersion ?? 0, ITEM_WEIGHT_VERSION);
  if (d.bonesWeight === weight && e.item.weight === weight && e.item.weightVersion === version) return false;
  d.bonesWeight = weight;
  e.item.weight = weight;
  // This is already a balanced remains weight, not an unconverted catalog item.
  e.item.weightVersion = version;
  return true;
}
