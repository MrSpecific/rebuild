/** Bramble Hollow's produce, preserves, working clothes, and brewing recipes. */
import type { CookingRecipe, Recipe, Template } from "./content";
import type { ProductionRecipe } from "./apothecary-catalog";

const food = (name: string, key: string, desc: string, nutrition: number, water: number, energy: number, weight: number, value: number): Template => ({
  kind: "item", name, keywords: [key, "food"], desc, item: { weight, value }, food: { nutrition, water, energy },
});
export const ORCHARD_FRUIT: Record<string, Template> = {
  orchard_apple: food("an orchard apple", "orchard apple", "A small red apple with a rough patch near the stem. Good fresh or cooked into apple butter.", 14, 8, 5, 0.18, 2),
  orchard_pear: food("an orchard pear", "orchard pear", "A firm green pear wrapped in a scrap of paper. Used in compote, grain bowls, and perry.", 15, 9, 5, 0.2, 2),
  orchard_plums: food("a handful of orchard plums", "orchard plums", "Dusky purple fruit with a pale bloom on the skins. Good for jam, crumble, or a batch of plum wine.", 16, 8, 6, 0.2, 3),
  blackberries: food("a punnet of blackberries", "blackberries", "Soft dark berries gathered from the hedges. The punnet's paper bottom is stained purple.", 12, 7, 4, 0.15, 3),
};
const preserve = (key: string, desc: string): Template => ({
  ...food(`a jar of ${key}`, key, desc, 20, 3, 8, 0.6, 10),
  portions: { remaining: 4, total: 4, emptyWeight: 0.15 },
});
export const ORCHARD_PRESERVES: Record<string, Template> = {
  apple_butter: preserve("apple butter", "A thick, dark apple spread. Four game servings in a jar; eat a spoonful or save it for the road."),
  pear_compote: preserve("pear compote", "Soft pieces of pear in a honey-sweet sauce. Four game servings, made at a cooking fire."),
  plum_jam: preserve("plum jam", "Deep purple jam with a sharp edge. Four game servings in a small jar."),
  blackberry_jam: preserve("blackberry jam", "A seed-speckled preserve the color of midnight. Four game servings in a jar."),
};
export const ORCHARD_MEALS: Record<string, Template> = {
  fresh_apple_porridge: food("a bowl of fresh apple porridge", "fresh apple porridge", "Soft grain and diced apple, warmed with a little honey.", 32, 20, 14, 0.5, 6),
  pear_grain_bowl: food("a pear grain bowl", "pear grain bowl", "Tender grain folded through warm pear and roasted peanuts.", 36, 12, 16, 0.5, 7),
  plum_crumble: food("a serving of plum crumble", "plum crumble", "Tart plums beneath toasted oat-biscuit crumbs, rich with a little cooking fat.", 32, 6, 15, 0.35, 7),
  berry_oatcakes: food("a serving of berry oatcakes", "berry oatcakes", "Small oat cakes dotted with blackberries and toasted at the edge of the fire.", 30, 4, 14, 0.3, 6),
};
export const ORCHARD_GEAR: Record<string, Template> = {
  willow_rods: {
    kind: "item", name: "a bundle of willow rods", keywords: ["willow rods", "willow", "rods"],
    desc: "Flexible cut rods used to weave gathering baskets.", item: { weight: 0.3, value: 2, qty: 1 }, attrs: { tags: ["material"] },
  },
  gathering_basket: {
    kind: "item", name: "a gathering basket", keywords: ["gathering basket", "harvest basket", "basket"],
    desc: "A woven shoulder basket with a cloth liner. Holds produce, seeds, and crafting ingredients.",
    item: { weight: 0.6, value: 12 }, container: { capacity: 10 },
    wearable: { slot: "shoulder", carry: 6, holds: ["food", "seed", "material"], holdsLabel: "food, seeds, and crafting ingredients" },
  },
  pruning_knife: {
    kind: "item", name: "a pruning knife", keywords: ["pruning knife", "pruner"],
    desc: "A short curved blade with a wooden grip, useful for trimming rods, skinning, and blade work.",
    item: { weight: 0.25, value: 10 }, weapon: { damage: "1d4", styles: ["slash", "stab"] }, attrs: { tags: ["blade:2"] },
  },
  orchard_apron: {
    kind: "item", name: "an orchard apron", keywords: ["orchard apron", "apron"],
    desc: "A tough cloth apron with a doubled front. A light torso layer for work around the orchard.",
    item: { weight: 0.4, value: 8 }, wearable: { slot: "torso", carry: 0 }, attrs: { insulation: 0.5 },
  },
  waxed_cape: {
    kind: "item", name: "a waxed orchard cape", keywords: ["waxed cape", "orchard cape"],
    desc: "A broad, patched outer layer with a waxed finish. Provides modest warmth while leaving the shoulder free for a basket.",
    item: { weight: 0.9, value: 16 }, wearable: { slot: "outer", carry: 0 }, attrs: { insulation: 1.5 },
  },
};
const brew = (key: string, alcohol: number, portions: number): Template => ({
  kind: "item", name: `a bottle of ${key}`, keywords: [key],
  desc: `${alcohol === 2 ? "A fragrant orchard spirit" : "A tart orchard brew"}. Each serving adds ${alcohol} intoxication ${alcohol === 1 ? "stack" : "stacks"}${alcohol === 2 ? " and increases thirst" : ""}.`,
  item: { weight: 0.8, value: alcohol === 2 ? 14 : 10 },
  food: { drink: true, nutrition: 3, water: alcohol === 2 ? -8 : 8, alcohol },
  portions: { remaining: portions, total: portions, emptyWeight: 0.2, keepEmpty: true },
});
export const ORCHARD_DRINKS: Record<string, Template> = {
  pear_perry: brew("pear perry", 1, 4),
  plum_wine: brew("plum wine", 1, 4),
  pear_spirit: brew("pear spirit", 2, 2),
};
export const ORCHARD_ITEMS = { ...ORCHARD_FRUIT, ...ORCHARD_PRESERVES, ...ORCHARD_MEALS, ...ORCHARD_GEAR, ...ORCHARD_DRINKS };
export const ORCHARD_STOCK = Object.keys(ORCHARD_ITEMS);
export const ORCHARD_SPECIALIST_STOCK: Record<string, string[]> = {
  camp_cook: [...Object.keys(ORCHARD_FRUIT), ...Object.keys(ORCHARD_PRESERVES), ...Object.keys(ORCHARD_MEALS), ...Object.keys(ORCHARD_DRINKS)],
  river_outfitter: ["gathering_basket", "pruning_knife", "waxed_cape"],
  itinerant_tailor: ["orchard_apron", "waxed_cape"],
};
export const ORCHARD_RECIPES: Recipe[] = [
  { id: "gathering_basket", keywords: ["gathering basket", "harvest basket"], makes: "gathering_basket", uses: ["willow_rods", "willow_rods", "willow_rods", "rag", "sewing_thread"], tools: ["blade"], desc: "Weave three bundles of willow around a cloth liner and bind the rim with thread; blade kept." },
  { id: "pruning_knife", keywords: ["pruning knife", "pruner"], makes: "pruning_knife", uses: ["metal_plate", "firewood", "leather_strip"], tools: ["hammer"], desc: "Shape a short blade and secure a wooden grip; hammer kept." },
  { id: "orchard_apron", keywords: ["orchard apron"], makes: "orchard_apron", uses: ["fabric_patch", "fabric_patch", "sewing_thread"], tools: ["sewing_kit"], desc: "Stitch a doubled work apron; sewing kit kept." },
  { id: "waxed_cape", keywords: ["waxed cape", "orchard cape"], makes: "waxed_cape", uses: ["tarp", "fabric_patch", "sewing_thread", "bowstring_wax"], tools: ["sewing_kit"], desc: "Cut and stitch a broad cape and finish its outer face with wax; sewing kit kept." },
];
export const ORCHARD_COOKING: CookingRecipe[] = [
  ...[["apple_butter", "orchard_apple"], ["pear_compote", "orchard_pear"], ["plum_jam", "orchard_plums"], ["blackberry_jam", "blackberries"]].map(([makes, fruit]) => ({
    id: makes!, keywords: [makes!.replace(/_/g, " ")], makes: makes!, uses: [fruit!, fruit!, "honey", "water_bottle", "glass_jar"], servings: 1,
    desc: "Cook two portions of fruit with honey and filtered water; uses empty glass jars and yields one jar containing four servings.",
  })),
  { id: "fresh_apple_porridge", keywords: ["fresh apple porridge"], makes: "fresh_apple_porridge", uses: ["orchard_apple", "grain", "honey", "water_bottle"], servings: 2, desc: "Simmer grain with apple and honey." },
  { id: "pear_grain_bowl", keywords: ["pear grain bowl"], makes: "pear_grain_bowl", uses: ["orchard_pear", "grain", "roasted_peanuts", "water_bottle"], servings: 2, desc: "Fold pear and peanuts through tender grain." },
  { id: "plum_crumble", keywords: ["plum crumble"], makes: "plum_crumble", uses: ["orchard_plums", "oat_biscuits", "cooking_fat"], servings: 2, desc: "Warm plums beneath a toasted biscuit topping." },
  { id: "berry_oatcakes", keywords: ["berry oatcakes"], makes: "berry_oatcakes", uses: ["blackberries", "oat_biscuits", "egg", "cooking_fat"], servings: 2, desc: "Bind oat crumbs with egg and berries and toast small cakes." },
];
export const ORCHARD_FERMENTATIONS: ProductionRecipe[] = [
  { id: "pear perry", makes: "pear_perry", uses: ["orchard_pear", "orchard_pear", "brewer_culture", "water_bottle"], hours: 8 },
  { id: "plum wine", makes: "plum_wine", uses: ["orchard_plums", "orchard_plums", "honey", "brewer_culture", "water_bottle"], hours: 10 },
];
export const ORCHARD_DISTILLATIONS: ProductionRecipe[] = [
  { id: "pear spirit", makes: "pear_spirit", uses: ["pear_perry", "pear_perry", "pear_perry", "pear_perry"] },
];
