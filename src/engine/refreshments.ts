/** Drink, brewing and medicine catalog. All numerical effects are game balance values. */
import type { Template } from "./content";

function drink(name: string, keywords: string[], desc: string, water: number, energy = 0, nutrition = 0, alcohol = 0, servings = 1, weight = 0.4, value = 3): Template {
  return {
    kind: "item", name, keywords, desc,
    item: { weight, value },
    food: { drink: true, nutrition, water, ...(energy ? { energy, caffeine: true } : {}), ...(alcohol ? { alcohol } : {}) },
    ...(servings > 1 ? { portions: { remaining: servings, total: servings, emptyWeight: 0.35, keepEmpty: true } } : {}),
  };
}
function ingredient(name: string, keywords: string[], desc: string, value = 8): Template {
  return { kind: "item", name, keywords, desc, item: { weight: 0.35, value },
    portions: { remaining: 6, total: 6, emptyWeight: 0.03 }, attrs: { tags: ["material"] } };
}
function medicine(name: string, keywords: string[], desc: string, effect: string, sideEffect?: string): Template {
  return { kind: "item", name, keywords, desc, item: { weight: 0.1, value: 8 },
    portions: { remaining: 4, total: 4, emptyWeight: 0.01 }, medicine: { effect, ...(sideEffect ? { sideEffect } : {}) } };
}

export const REFRESHMENTS: Record<string, Template> = {
  cola: drink("a can of cola", ["cola", "soda"], "A faded red can. Sweet, fizzy and caffeinated.", 25, 12, 3),
  diet_cola: drink("a can of diet cola", ["diet cola", "diet", "cola", "soda"], "Silver lettering promises no sugar. Still caffeinated.", 25, 12),
  cherry_cola: drink("a can of cherry cola", ["cherry cola", "cherry", "cola", "soda"], "A maroon can of caffeinated cola with a sharp cherry sweetness.", 25, 12, 3),
  grape_soda: drink("a can of grape soda", ["grape soda", "grape", "soda"], "Purple fizz with an unmistakable candy-grape smell. Caffeine-free.", 25, 0, 4),
  orange_soda: drink("a can of orange soda", ["orange soda", "orange", "soda"], "Bright orange bubbles under a battered pull-tab. Caffeine-free.", 25, 0, 4),
  lemon_lime_soda: drink("a can of lemon-lime soda", ["lemon lime soda", "lemon-lime", "lemon", "lime", "soda"], "Clear citrus fizz. The can says caffeine-free.", 25, 0, 3),
  root_beer: drink("a bottle of root beer", ["root beer", "root", "soda"], "Sweet vanilla and spice. This root beer is nonalcoholic and caffeine-free.", 25, 0, 4),
  ginger_ale: drink("a can of ginger ale", ["ginger ale", "ginger", "soda"], "Pale gold fizz with a mild ginger bite. Nonalcoholic and caffeine-free.", 25, 0, 3),
  cream_soda: drink("a bottle of cream soda", ["cream soda", "cream", "soda"], "Vanilla-scented soda in a heavy glass bottle. Caffeine-free.", 25, 0, 4),
  canned_coffee: drink("a can of black coffee", ["canned coffee", "black coffee", "coffee"], "Strong black coffee in a little steel can. Ready to drink cold.", 20, 24, 0, 0, 1, 0.3, 5),
  canned_latte: drink("a can of cafe latte", ["canned latte", "latte", "coffee"], "Shelf-stable milk coffee, sweet enough to soften the bitterness.", 20, 18, 8, 0, 1, 0.3, 5),
  cold_brew: drink("a bottle of cold-brew coffee", ["cold brew", "cold-brew", "coffee"], "Dark, smooth coffee with a strong caffeine kick.", 20, 28, 0, 0, 1, 0.45, 6),
  energy_drink: drink("a can of citrus energy drink", ["energy drink", "energy", "citrus"], "A tall neon can. Caffeinated, aggressively citrus-flavoured, and not subtle.", 20, 35, 3, 0, 1, 0.5, 7),
  sparkling_water: drink("a can of sparkling water", ["sparkling water", "sparkling", "seltzer"], "Plain water with a little fizz and no caffeine.", 35),
  orange_juice: drink("a carton of orange juice", ["orange juice", "juice"], "A sealed shelf-stable carton. Sweet and tart.", 30, 0, 8),
  sports_drink: { ...drink("a bottle of sports drink", ["sports drink", "sports", "electrolytes"], "Bright blue and faintly salty. A useful drink for a long walk.", 40, 0, 3), food: { drink: true, nutrition: 3, water: 40, energy: 5 } },

  coffee_beans: ingredient("a bag of roasted coffee beans", ["coffee beans", "roasted beans", "coffee"], "Dark, oily beans. 'brew coffee beans' crushes and steeps one portion at a fire with filtered water."),
  ground_coffee: ingredient("a tin of ground coffee", ["ground coffee", "grounds", "coffee"], "Ground coffee under a tight-fitting lid. Six game portions for 'brew ground coffee'."),
  instant_coffee: ingredient("a jar of instant coffee", ["instant coffee", "instant", "coffee"], "Dry coffee granules. 'brew instant coffee' with filtered water at a fire."),
  black_tea: ingredient("a packet of black tea", ["black tea", "tea"], "Crinkled paper around dark tea leaves. 'brew black tea' makes a caffeinated drink.", 6),
  green_tea: ingredient("a packet of green tea", ["green tea", "tea"], "Dry green leaves with a grassy scent. 'brew green tea' for a gentler caffeine lift.", 6),
  herbal_tea: ingredient("a packet of mint herbal tea", ["herbal tea", "mint tea", "herbal", "tea"], "Dried mint and chamomile. 'brew herbal tea' makes a caffeine-free drink.", 5),
  brewed_coffee: drink("a cup of brewed coffee", ["brewed coffee", "coffee", "cup"], "Freshly brewed coffee, dark and fragrant.", 25, 22, 0, 0, 1, 0.25, 3),
  black_tea_cup: drink("a cup of brewed black tea", ["brewed black tea", "black tea", "tea"], "A cup of strong, amber tea.", 30, 12, 0, 0, 1, 0.25, 2),
  green_tea_cup: drink("a cup of brewed green tea", ["brewed green tea", "green tea", "tea"], "Pale green tea with a light, grassy aroma.", 30, 8, 0, 0, 1, 0.25, 2),
  herbal_tea_cup: { ...drink("a cup of brewed herbal tea", ["brewed herbal tea", "herbal tea", "mint tea", "tea"], "Warm mint tea, with no caffeine. A quiet moment in a cup.", 30, 0, 0, 0, 1, 0.25, 2), attrs: { effects: [{ status: "soothed" }] } },

  ...Object.fromEntries([
    ["lager", "lager", "Clean, crisp lager with a pale gold colour."],
    ["pilsner", "pilsner", "A dry, bright pilsner with a grassy hop bite."],
    ["pale_ale", "pale ale", "Copper-coloured pale ale, citrus hops over a malty backbone."],
    ["ipa", "India pale ale", "A hoppy IPA with a pine-and-grapefruit aroma."],
    ["stout", "stout", "Dark stout with roasted malt and coffee-like bitterness."],
    ["porter", "porter", "A brown-black porter with cocoa and toasted malt notes."],
    ["wheat_beer", "wheat beer", "Cloudy wheat beer, soft and bready with a citrus edge."],
    ["amber_ale", "amber ale", "Amber ale with caramel malt and a dry finish."],
    ["sour_ale", "sour ale", "A tart, fruity sour ale in a brightly labelled can."],
    ["dry_cider", "dry apple cider", "Fermented apple cider, crisp and dry."],
  ].map(([id, label, desc]) => [id!, drink(`a can of ${label}`, [id!.replace(/_/g, " "), label!.toLowerCase(), ...(id === "dry_cider" ? ["cider"] : ["beer"])], desc!, 5, 0, 5, 1, 1, 0.4, 4)])),
  ...Object.fromEntries([
    ["red_wine", "red wine", "A dark red wine with berry fruit and dry tannins."],
    ["white_wine", "white wine", "A pale white wine, bright with apple and citrus notes."],
    ["rose_wine", "rose wine", "A pink rosé with light red-fruit aromas."],
    ["sparkling_wine", "sparkling wine", "A corked bottle of sparkling wine. The bubbles are still lively."],
  ].map(([id, label, desc]) => [id!, drink(`a bottle of ${label}`, [label!, "wine"], desc!, -2, 0, 4, 1, 4, 1.2, 16)])),
  ...Object.fromEntries([
    ["bourbon", "bourbon", "Amber bourbon with vanilla, oak and caramel notes."],
    ["rye_whiskey", "rye whiskey", "A peppery rye whiskey with a dry, spicy finish."],
    ["scotch", "Scotch whisky", "A smoky blended Scotch with malt and oak underneath."],
    ["gin", "gin", "Clear gin with juniper and citrus peel on the nose."],
    ["vodka", "vodka", "Clear vodka in a plain, thick-bottomed bottle."],
    ["light_rum", "light rum", "A clear, light-bodied rum with a faint sugarcane sweetness."],
    ["jamaican_rum", "Jamaican rum", "A full-bodied Jamaican rum with molasses and ripe tropical-fruit aromas."],
    ["tequila", "tequila", "A clear tequila with earthy, peppery agave notes."],
    ["brandy", "brandy", "Amber brandy, warm with dried-fruit and oak aromas."],
  ].map(([id, label, desc]) => [id!, drink(`a bottle of ${label}`, [id!.replace(/_/g, " "), label!.toLowerCase(), "liquor", ...(id!.includes("rum") ? ["rum"] : [])], desc!, -8, 0, 2, 2, 8, 1.2, 24)])),

  acetaminophen: medicine("a blister pack of acetaminophen", ["acetaminophen", "paracetamol"], "Sealed tablets with the medicine's name still legible. In game: temporary pain relief (+1 endurance), without repairing wounds.", "pain_relief"),
  ibuprofen: medicine("a blister pack of ibuprofen", ["ibuprofen"], "A foil-backed pack of ibuprofen. In game: temporary pain relief (+1 endurance).", "pain_relief"),
  aspirin: medicine("a packet of aspirin", ["aspirin"], "Paper and foil around labelled aspirin tablets. In game: temporary pain relief (+1 endurance).", "pain_relief"),
  naproxen: medicine("a blister pack of naproxen", ["naproxen"], "An intact pack of naproxen. In game: temporary pain relief (+1 endurance).", "pain_relief"),
  loratadine: medicine("a blister pack of loratadine", ["loratadine"], "An antihistamine pack. In game: clear-headed allergy relief (+1 wits).", "allergy_relief"),
  cetirizine: medicine("a blister pack of cetirizine", ["cetirizine"], "A sealed antihistamine pack. In game: clear-headed allergy relief (+1 wits).", "allergy_relief"),
  diphenhydramine: medicine("a blister pack of diphenhydramine", ["diphenhydramine"], "A labelled antihistamine pack. Its game effect brings allergy relief with drowsiness (-1 attack and search).", "allergy_relief", "drowsy"),
  calcium_carbonate: medicine("a roll of calcium carbonate antacids", ["calcium carbonate", "antacids", "antacid"], "Chalky tablets in a paper roll. In game: a settled stomach (+1 endurance); not a poison cure.", "settled_stomach"),
  bismuth_subsalicylate: medicine("a packet of bismuth subsalicylate tablets", ["bismuth subsalicylate", "bismuth"], "Pink tablets in labelled foil. In game: a settled stomach (+1 endurance); not a poison cure.", "settled_stomach"),
};

export const SOFT_DRINKS = ["cola", "diet_cola", "cherry_cola", "grape_soda", "orange_soda", "lemon_lime_soda", "root_beer", "ginger_ale", "cream_soda", "sparkling_water", "orange_juice", "sports_drink"];
export const COFFEE_STOCK = ["canned_coffee", "canned_latte", "cold_brew", "energy_drink", "coffee_beans", "ground_coffee", "instant_coffee", "black_tea", "green_tea", "herbal_tea"];
export const BEERS = ["lager", "pilsner", "pale_ale", "ipa", "stout", "porter", "wheat_beer", "amber_ale", "sour_ale", "dry_cider"];
export const WINES = ["red_wine", "white_wine", "rose_wine", "sparkling_wine"];
export const SPIRITS = ["bourbon", "rye_whiskey", "scotch", "gin", "vodka", "light_rum", "jamaican_rum", "tequila", "brandy"];
export const MEDICINES = Object.keys(REFRESHMENTS).filter((id) => !!REFRESHMENTS[id]!.medicine);
export const REFRESHMENT_STOCK = [...SOFT_DRINKS, ...COFFEE_STOCK, ...BEERS, ...WINES, ...SPIRITS, ...MEDICINES];

export const BREWS = [
  { id: "ground coffee", ingredient: "ground_coffee", makes: "brewed_coffee", text: "You steep the grounds, then strain the fragrant coffee." },
  { id: "coffee beans", ingredient: "coffee_beans", makes: "brewed_coffee", text: "You crush a portion of beans and steep them, then strain the coffee." },
  { id: "instant coffee", ingredient: "instant_coffee", makes: "brewed_coffee", text: "You stir the granules into hot filtered water." },
  { id: "black tea", ingredient: "black_tea", makes: "black_tea_cup", text: "You steep the black tea until the water turns amber." },
  { id: "green tea", ingredient: "green_tea", makes: "green_tea_cup", text: "You let the water cool a little, then steep the green tea." },
  { id: "herbal tea", ingredient: "herbal_tea", makes: "herbal_tea_cup", text: "You steep the mint and chamomile until their scent rises from the cups." },
];
