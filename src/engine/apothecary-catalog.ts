import { ORCHARD_FERMENTATIONS, ORCHARD_DISTILLATIONS } from "./orchard-catalog";
/** Fictional remedies and abstract production recipes; quantities and times are game balance. */
import type { Recipe, Template } from "./content";

const supply = (name: string, desc: string): Template => ({
  kind: "item", name: `a packet of ${name}`, keywords: [name], desc,
  item: { weight: 0.3, value: 9 }, portions: { remaining: 6, total: 6, emptyWeight: 0.02 },
  attrs: { tags: ["material"] },
});
export const APOTHECARY_SUPPLIES: Record<string, Template> = {
  dawnleaf: supply("dawnleaf", "A fictional golden herb used in camp tonics. Find it among wild plants or buy it from an herbalist."),
  duskroot: supply("duskroot", "A fictional purple root with a sharply earthy scent. Used in calming preparations."),
  silvermoss: supply("silvermoss", "A fictional pale moss kept dry in a paper packet. Used in salves and clearing draughts."),
  brewer_culture: supply("brewer culture", "A sealed packet of camp brewing starter. One game serving starts one batch."),
  malt: supply("malt", "Crushed malt in a paper sack, ready for a camp brewing recipe."),
  honey: supply("honey", "Thick amber honey in a waxed packet. A brewing ingredient and a sweetener for remedies."),
};
const remedy = (name: string, desc: string, effect: string, sideEffect?: string, cures?: string[]): Template => ({
  kind: "item", name: `a jar of ${name}`, keywords: [name], desc: `${desc} Use one game serving with 'use ${name}'.`,
  item: { weight: 0.25, value: 12 }, portions: { remaining: 2, total: 2, emptyWeight: 0.05 },
  medicine: { effect, ...(sideEffect ? { sideEffect } : {}), ...(cures ? { cures } : {}) },
});
export const CRAFTED_MEDICINES: Record<string, Template> = {
  mending_salve: remedy("mending salve", "Mending: recover 2 HP per game hour for two hours; does not stop bleeding.", "mending"),
  cooling_salve: remedy("cooling salve", "Clears the burned status and soothes you for one game hour.", "soothed", undefined, ["burned"]),
  clearing_draught: remedy("clearing draught", "Clears the poisoned status and grants settled stomach for 90 game minutes.", "settled_stomach", undefined, ["poisoned"]),
  recovery_tonic: remedy("recovery tonic", "Clears the sick status and grants mending for two game hours.", "mending", undefined, ["sick"]),
  focus_draught: remedy("focus draught", "For one game hour: +2 search and +1 wits, with tunnel vision (-1 defense).", "focused", "tunnel_vision"),
  trail_tonic: remedy("trail tonic", "For two game hours: +2 endurance and +4 energy per hour, with dry mouth (+6 thirst per hour).", "enduring", "dry_mouth"),
  guard_balm: remedy("guard balm", "For one game hour: +2 defense, with stiffness (-1 agility).", "guarded", "stiff"),
  calming_draught: remedy("calming draught", "Clears caffeine jitters and soothes you for one hour, but causes 90 minutes of drowsiness (-1 attack and search).", "soothed", "drowsy", ["jitters"]),
};
const bottle = (name: string, desc: string, servings: number, alcohol = 0): Template => ({
  kind: "item", name: `a bottle of ${name}`, keywords: [name], desc,
  item: { weight: 0.8, value: alcohol === 2 ? 14 : 10 },
  food: { drink: true, nutrition: alcohol ? 3 : 0, water: alcohol === 2 ? -8 : 8, ...(alcohol ? { alcohol } : {}) },
  portions: { remaining: servings, total: servings, emptyWeight: 0.2, keepEmpty: true },
});
export const CAMP_BREWS: Record<string, Template> = {
  camp_ale: bottle("camp ale", "A cloudy amber camp brew. Each serving adds one intoxication stack.", 4, 1),
  orchard_cider: bottle("orchard cider", "A tart cider made from the camp's dried fruit stores. Each serving adds one intoxication stack.", 4, 1),
  honey_mead: bottle("honey mead", "A mellow honey brew. Each serving adds one intoxication stack.", 4, 1),
  camp_root_beer: bottle("camp root beer", "A nonalcoholic camp brew with a dark, earthy sweetness. Soothes for one game hour.", 4),
  camp_spirit: bottle("camp spirit", "A clear camp spirit. Each serving adds two intoxication stacks and increases thirst.", 2, 2),
  orchard_spirit: bottle("orchard spirit", "A fruit-scented camp spirit. Each serving adds two intoxication stacks and increases thirst.", 2, 2),
  herbal_essence: {
    ...supply("herbal essence", "A fictional concentrated crafting ingredient for focus draughts and trail tonics. Not a drink."),
    name: "a vial of herbal essence", portions: { remaining: 2, total: 2, emptyWeight: 0.02 }, item: { weight: 0.15, value: 8 },
  },
};
CAMP_BREWS.camp_root_beer!.attrs = { effects: [{ status: "soothed" }] };

export const APOTHECARY_EQUIPMENT: Record<string, Template> = {
  apothecary_kit: {
    kind: "item", name: "an apothecary kit", keywords: ["apothecary kit", "medicine kit"],
    desc: "Small mixing tools and clean containers. Keep it carried to craft remedies; 'recipes medicine' lists them.",
    item: { weight: 1, value: 24 }, attrs: { category: "tools", tags: ["apothecary"] },
  },
  fermentation_crock: {
    kind: "item", name: "a fermentation crock", keywords: ["fermentation crock", "crock"],
    desc: "A lidded brewing vessel. Holds one batch; 'brew recipes', 'brew status', and 'brew collect' manage it. Batches travel with the crock.",
    item: { weight: 2, value: 18 }, attrs: { category: "tools", tags: ["fermentation"] },
  },
  camp_still: {
    kind: "item", name: "a camp still", keywords: ["camp still", "still"],
    desc: "A compact camp production station. Requires a nearby fire and ingredients; 'distill recipes' lists its abstract game recipes.",
    item: { weight: 5, value: 40 }, attrs: { category: "tools", tags: ["distillation"] },
  },
};
const medRecipe = (makes: string, uses: string[], fire = false): Recipe => ({
  id: makes, keywords: [makes.replace(/_/g, " ")], makes, uses, tools: ["apothecary_kit"],
  portions: true, skill: "medicine", fire,
  desc: `${uses.map(id => id.replace(/_/g, " ")).join(" + ")} → two servings; apothecary kit kept${fire ? "; fire required" : ""}.`,
});
export const APOTHECARY_RECIPES: Recipe[] = [
  { id: "apothecary_kit", keywords: ["apothecary kit", "medicine kit"], makes: "apothecary_kit", uses: ["glass_jar", "rag", "scrap"], desc: "Glass jars + rag + scrap → a reusable apothecary kit." },
  { id: "fermentation_crock", keywords: ["fermentation crock", "crock"], makes: "fermentation_crock", uses: ["glass_jar", "glass_jar", "rag", "rope"], desc: "Two glass jars + rag + rope → a reusable fermentation crock." },
  { id: "camp_still", keywords: ["camp still", "still"], makes: "camp_still", uses: ["cooking_pot", "pipe", "wire", "glass_jar"], desc: "Cooking pot + pipe + wire + glass jars → a reusable camp still." },
  medRecipe("mending_salve", ["dawnleaf", "cooking_fat"]),
  medRecipe("cooling_salve", ["silvermoss", "cooking_fat"]),
  medRecipe("clearing_draught", ["silvermoss", "duskroot", "water_bottle"], true),
  medRecipe("recovery_tonic", ["dawnleaf", "honey", "water_bottle"], true),
  medRecipe("focus_draught", ["herbal_essence", "dawnleaf", "water_bottle"], true),
  medRecipe("trail_tonic", ["herbal_essence", "honey", "water_bottle"], true),
  medRecipe("guard_balm", ["silvermoss", "duskroot", "cooking_fat"]),
  medRecipe("calming_draught", ["duskroot", "herbal_tea", "water_bottle"], true),
];
export interface ProductionRecipe { id: string; makes: string; uses: string[]; hours?: number }
export const FERMENTATIONS: ProductionRecipe[] = [
  ...ORCHARD_FERMENTATIONS,
  { id: "camp ale", makes: "camp_ale", uses: ["malt", "brewer_culture", "water_bottle"], hours: 6 },
  { id: "orchard cider", makes: "orchard_cider", uses: ["dried_apples", "brewer_culture", "water_bottle"], hours: 8 },
  { id: "honey mead", makes: "honey_mead", uses: ["honey", "brewer_culture", "water_bottle"], hours: 10 },
  { id: "root beer", makes: "camp_root_beer", uses: ["duskroot", "honey", "brewer_culture", "water_bottle"], hours: 4 },
];
export const DISTILLATIONS: ProductionRecipe[] = [
  ...ORCHARD_DISTILLATIONS,
  { id: "camp spirit", makes: "camp_spirit", uses: ["camp_ale", "camp_ale", "camp_ale", "camp_ale"] },
  { id: "orchard spirit", makes: "orchard_spirit", uses: ["orchard_cider", "orchard_cider", "orchard_cider", "orchard_cider"] },
  { id: "herbal essence", makes: "herbal_essence", uses: ["dawnleaf", "silvermoss", "water_bottle"] },
];
export const APOTHECARY_ITEMS = { ...APOTHECARY_SUPPLIES, ...CRAFTED_MEDICINES, ...CAMP_BREWS, ...APOTHECARY_EQUIPMENT };
export const APOTHECARY_STOCK = Object.keys(APOTHECARY_ITEMS);
export const APOTHECARY_SPECIALIST_STOCK: Record<string, string[]> = {
  herbalist: ["dawnleaf", "duskroot", "silvermoss", "honey", "apothecary_kit", "herbal_essence", ...Object.keys(CRAFTED_MEDICINES)],
  camp_cook: ["malt", "honey", "brewer_culture", "fermentation_crock", ...FERMENTATIONS.map(r => r.makes)],
  toolsmith: Object.keys(APOTHECARY_EQUIPMENT),
};
