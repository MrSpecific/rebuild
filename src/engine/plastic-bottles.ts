/** A reusable bottle holds one serving; its contents keep their original food effects. */
import type { Template } from "./content";
import { ITEM_WEIGHT_VERSION } from "./item-weights";
import type { Entity } from "./types";

export const BOTTLE_RECOVERY_CHANCE = 0.75;
export const EMPTY_PLASTIC_BOTTLE: Template = {
  kind: "item", name: "an empty plastic bottle", keywords: ["empty plastic bottle", "plastic bottle", "empty bottle", "bottle"],
  desc: "A light plastic bottle with a sound screw cap. Holds one serving. 'fill bottle' draws local water; 'fill bottle with brewed coffee' or 'bottle brewed tea' saves a drink for later. Keep it, or 'drop empty bottle'.",
  item: { weight: 0.02, value: 1, weightVersion: ITEM_WEIGHT_VERSION },
  portions: { remaining: 0, total: 1, emptyWeight: 0.02, keepEmpty: true },
  attrs: { plasticBottle: true, vessel: true, tags: ["bottle"] },
};

export function emptyPlasticBottle(bottle: Entity): void {
  const empty = structuredClone(EMPTY_PLASTIC_BOTTLE);
  bottle.template = "empty_plastic_bottle";
  bottle.name = empty.name; bottle.keywords = empty.keywords; bottle.desc = empty.desc;
  bottle.item = empty.item; bottle.portions = empty.portions; bottle.attrs = empty.attrs;
  delete bottle.food; delete bottle.quality;
}

/** Copy a single serving, never the source container or its tool capabilities. */
export function fillPlasticBottle(bottle: Entity, source: Pick<Entity, "template" | "name" | "keywords" | "food" | "attrs" | "quality" | "item" | "portions">): void {
  const liquid = structuredClone(source);
  const emptyWeight = EMPTY_PLASTIC_BOTTLE.item!.weight;
  const servings = liquid.portions?.remaining ?? 1;
  const contentsWeight = Math.max(0, ((liquid.item?.weight ?? 0.4) - (liquid.portions?.emptyWeight ?? 0)) / Math.max(1, servings));
  let label = liquid.name.replace(/^(?:a|an|the)\s+/, "");
  if (liquid.quality && label.startsWith(`${liquid.quality.tier} `)) label = label.slice(liquid.quality.tier.length + 1);
  const contents = liquid.template === "canteen" ? (liquid.attrs?.effects ? "cloudy water" : "water")
    : label.replace(/^(?:plastic bottle|cup|bottle|can|flask|jug|jar|mug|pot) of /, "");
  const contentsValue = liquid.attrs?.vessel ? (liquid.attrs.plasticBottle ? Math.max(0, (liquid.item?.value ?? 1) - 1) : 0)
    : (liquid.item?.value ?? 0) / Math.max(1, servings);
  bottle.template = liquid.template === "canteen" ? (liquid.attrs?.effects ? "murky_water" : "water_bottle") : liquid.template;
  bottle.name = `a plastic bottle of ${contents}`;
  bottle.keywords = [...new Set(["plastic bottle", "bottle", ...(liquid.template === "canteen" ? ["water"] : liquid.keywords)])];
  bottle.desc = `One serving of ${contents}, capped and saved for later. Drink it to leave an empty, refillable bottle.`;
  bottle.food = liquid.food;
  bottle.quality = liquid.quality;
  bottle.item = { weight: Math.round((emptyWeight + contentsWeight) * 10000) / 10000, value: 1 + contentsValue, weightVersion: ITEM_WEIGHT_VERSION };
  bottle.portions = { remaining: 1, total: 1, emptyWeight, keepEmpty: true };
  bottle.attrs = { plasticBottle: true, vessel: true, tags: ["bottle"],
    ...(liquid.attrs?.effects ? { effects: liquid.attrs.effects } : {}),
    ...(liquid.attrs?.cures ? { cures: liquid.attrs.cures } : {}) };
}
