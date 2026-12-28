import type { Entity, Food } from "./types";

export const BEVERAGE_HYDRATION_VERSION = 1;

/** Game balance per serving, including previously saved drinks. Foods retain their own water values. */
export function rebalanceBeverage(item: { food?: Food }, qualityScale = 1): boolean {
  const food = item.food;
  if (!food || food.hydrationVersion === BEVERAGE_HYDRATION_VERSION
    || !(food.drink || food.alcohol || food.nutrition === 0 && food.water > 0)) return false;
  const water = food.water / qualityScale;
  food.water = Math.round((food.alcohol && food.alcohol >= 2 ? Math.max(10, water + 15)
    : food.alcohol ? Math.max(25, water + 25) : water + 15) * qualityScale);
  food.hydrationVersion = BEVERAGE_HYDRATION_VERSION;
  return true;
}

/** Repair old generated water labels without overwriting intentionally named bottles. */
export function repairWaterName(item: Entity): boolean {
  if (!["water_bottle", "murky_water"].includes(item.template ?? "")
    || ![item.id, `#${item.id}`, item.template].includes(item.name)) return false;
  const contents = item.template === "murky_water" ? "murky water" : "filtered water";
  const grade = item.quality?.tier;
  item.name = `${grade === "exceptional" ? "an" : "a"} ${grade && grade !== "common" ? `${grade} ` : ""}${item.attrs?.plasticBottle ? "plastic " : ""}bottle of ${contents}`;
  return true;
}
