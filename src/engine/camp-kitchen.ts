/** More uses for the existing pantry and garden, with modest, mutually exclusive meal benefits. */
import type { CookingRecipe, Template } from "./content";

type MealEffect = "hearty_meal" | "comfort_food" | "trail_fuel";
const benefits: Record<MealEffect, string> = {
  hearty_meal: "Hearty meal: +1 endurance and hunger falls by 2 per game hour for two hours.",
  comfort_food: "Comfort food: recover 1 HP and 2 energy per game hour for ninety game minutes; does not stop bleeding.",
  trail_fuel: "Trail fuel: recover 3 energy per game hour for three hours, but thirst rises by 2 per hour.",
};
const meal = (name: string, key: string, desc: string, nutrition: number, water: number, energy: number, weight: number, value: number, effect?: MealEffect): Template => ({
  kind: "item", name, keywords: [key, "food"], desc: `${desc}${effect ? ` ${benefits[effect]} Only one special meal benefit can be active at a time.` : ""}`,
  item: { weight, value }, food: { nutrition, water, energy }, ...(effect ? { attrs: { effects: [{ status: effect }] } } : {}),
});

export const CAMP_KITCHEN_MEALS: Record<string, Template> = {
  meat_barley_stew: meal("a bowl of meat and barley stew", "meat barley stew", "Tender game, barley, carrot and onion in a thick broth. A substantial supper after a long day.", 52, 24, 20, 0.65, 9, "hearty_meal"),
  camp_meat_chili: meal("a bowl of camp meat chili", "camp meat chili", "Game and beans simmered with tomatoes and cumin. The pot stretches a small cut of meat into meals to share.", 42, 12, 19, 0.5, 8, "hearty_meal"),
  hunter_skewers: meal("a serving of hunter's skewers", "hunter skewers", "Small pieces of game and onion browned over the fire, with a smoky paprika crust. Compact but a little drying.", 38, -2, 18, 0.32, 8),
  meat_cabbage_rolls: meal("a serving of meat cabbage rolls", "meat cabbage rolls", "Soft cabbage leaves folded around game and grain, then simmered until the filling is tender.", 42, 12, 18, 0.45, 8, "hearty_meal"),
  shepherds_skillet: meal("a serving of shepherd's skillet", "shepherds skillet", "Game, peas and potatoes browned together in a deep pan. Rich, filling food for physical work.", 58, 2, 24, 0.65, 10, "hearty_meal"),
  apricot_game_pot: meal("a bowl of apricot game pot", "apricot game pot", "Dried apricots soften into a sweet, sharp sauce around game, onion and cumin.", 50, 20, 20, 0.6, 10, "comfort_food"),
  jerky_pea_soup: meal("a bowl of jerky pea soup", "jerky pea soup", "Dried game softens in a thick split-pea broth with carrot. A way to turn trail rations back into a comforting meal.", 38, 28, 16, 0.55, 7, "comfort_food"),
  smoked_jerky_hash: meal("a serving of smoked jerky hash", "smoked jerky hash", "Finely chopped smoked game fried with potato and onion. Salty, filling fuel for another stretch of road.", 44, -2, 22, 0.4, 8, "trail_fuel"),
  smoked_fish_couscous: meal("a bowl of smoked fish couscous", "smoked fish couscous", "Smoked fish flaked through soft couscous with leeks. A light meal that makes good use of preserved fish.", 36, 15, 16, 0.45, 7),
  fish_tomato_braise: meal("a serving of tomato-braised fish", "fish tomato braise", "River fish gently cooked in tomato juice with cabbage and cumin. The vegetables keep it moist.", 40, 18, 17, 0.5, 8),
  tuna_pea_grain: meal("a bowl of tuna pea grain", "tuna pea grain", "Tuna and garden peas folded through cooked grain. An unshowy meal with enough substance for a long afternoon.", 45, 15, 20, 0.5, 8, "hearty_meal"),
  chickpea_squash_tagine: meal("a bowl of chickpea squash tagine", "chickpea squash tagine", "Chickpeas, squash and dried apricots simmered with cumin. Sweet edges, savory broth, and plenty to share.", 36, 20, 16, 0.5, 7, "hearty_meal"),
  lentil_cabbage_pot: meal("a bowl of lentil cabbage pot", "lentil cabbage pot", "Red lentils dissolve around cabbage and tomatoes, with a little smoked paprika stirred through.", 38, 18, 16, 0.5, 7, "hearty_meal"),
  peanut_greens_stew: meal("a bowl of peanut greens stew", "peanut greens stew", "Peanut butter thickens a tomato broth full of soft kale. Rich enough to make a small pantry feel generous.", 42, 24, 23, 0.55, 8, "comfort_food"),
  smoky_roast_roots: meal("a serving of smoky roast roots", "smoky roast roots", "Carrot, turnip and beet browned in a little fat and dusted with paprika. Sweet, earthy pieces with crisp edges.", 30, 5, 14, 0.4, 6),
  squash_seed_mash: meal("a bowl of squash seed mash", "squash seed mash", "Soft squash enriched with milk and crushed pumpkin kernels. A smooth, filling bowl with a nutty finish.", 40, 14, 22, 0.5, 8, "hearty_meal"),
  bean_corn_cakes: meal("a serving of bean corn cakes", "bean corn cakes", "Mashed beans and sweetcorn bound with egg and browned into small cakes. Easy to pack for the next stop.", 28, 0, 12, 0.25, 5),
  watercress_scramble: meal("a serving of watercress scramble", "watercress scramble", "Soft eggs folded around peppery watercress. A quick breakfast with a fresh green bite.", 30, 6, 14, 0.3, 6),
  savory_millet_bowl: meal("a savory millet bowl", "savory millet bowl", "Millet cooked with onion and garden peas until fluffy. A simple, sustaining change from plain grain.", 38, 18, 19, 0.45, 7, "hearty_meal"),
  apple_peanut_flatcakes: meal("a serving of apple peanut flatcakes", "apple peanut flatcakes", "Buckwheat cakes flecked with apple and enriched with peanut butter. Dense enough to carry without crumbling.", 30, 1, 17, 0.25, 6, "trail_fuel"),
  blackberry_milk_pudding: meal("a bowl of blackberry milk pudding", "blackberry milk pudding", "Milk-softened grain, honey and crushed blackberries. The sort of small treat people remember after a hard week.", 28, 17, 15, 0.4, 7, "comfort_food"),
  cranberry_trail_cakes: meal("a serving of cranberry trail cakes", "cranberry trail cakes", "Grain, pumpkin kernels and dried cranberries bound with honey and toasted until firm. Light walking food; keep water handy.", 30, -4, 20, 0.2, 7, "trail_fuel"),
  camp_bone_broth: meal("a cup of camp bone broth", "camp bone broth", "Bones and onion simmered into a savory broth. More hydration and comfort than a filling meal.", 8, 30, 6, 0.4, 3, "comfort_food"),
  jerky_bean_rolls: meal("a serving of jerky bean rolls", "jerky bean rolls", "Dried game and mashed beans tucked into softened cabbage leaves. A compact meal with a salty chew.", 38, -3, 16, 0.3, 6, "trail_fuel"),
};

const recipe = (id: string, uses: string[], servings = 2, aliases: string[] = []): CookingRecipe => ({
  id, keywords: [id.replace(/_/g, " "), ...aliases], makes: id, uses, servings, desc: CAMP_KITCHEN_MEALS[id]!.desc,
});
export const CAMP_KITCHEN_RECIPES: CookingRecipe[] = [
  recipe("meat_barley_stew", ["raw_meat", "barley_grits", "carrot", "onion", "water_bottle"], 2, ["meat and barley stew"]),
  recipe("camp_meat_chili", ["raw_meat", "canned_food", "canned_tomatoes", "ground_cumin", "water_bottle"], 3, ["meat chili"]),
  recipe("hunter_skewers", ["raw_meat", "onion", "cooking_fat", "smoked_paprika"], 2, ["hunter's skewers"]),
  recipe("meat_cabbage_rolls", ["raw_meat", "cabbage", "grain", "water_bottle"], 3),
  recipe("shepherds_skillet", ["raw_meat", "potato", "garden_peas", "cooking_fat"], 2, ["shepherd's skillet"]),
  recipe("apricot_game_pot", ["raw_meat", "dried_apricots", "onion", "ground_cumin", "water_bottle"]),
  recipe("jerky_pea_soup", ["dried_game_jerky", "split_peas", "carrot", "water_bottle"]),
  recipe("smoked_jerky_hash", ["trail_jerky", "potato", "onion", "cooking_fat"]),
  recipe("smoked_fish_couscous", ["trail_smoked_fish", "couscous", "dried_leeks", "water_bottle"]),
  recipe("fish_tomato_braise", ["fish", "canned_tomatoes", "cabbage", "ground_cumin"], 2, ["tomato braised fish"]),
  recipe("tuna_pea_grain", ["canned_tuna", "garden_peas", "grain", "water_bottle"]),
  recipe("chickpea_squash_tagine", ["canned_chickpeas", "winter_squash", "dried_apricots", "ground_cumin", "water_bottle"], 3),
  recipe("lentil_cabbage_pot", ["red_lentils", "cabbage", "canned_tomatoes", "smoked_paprika", "water_bottle"], 3),
  recipe("peanut_greens_stew", ["peanut_butter", "kale", "canned_tomatoes", "water_bottle"]),
  recipe("smoky_roast_roots", ["carrot", "turnip", "beet", "cooking_fat", "smoked_paprika"], 3),
  recipe("squash_seed_mash", ["winter_squash", "pumpkin_kernels", "powdered_milk", "water_bottle"]),
  recipe("bean_corn_cakes", ["canned_food", "canned_corn", "egg", "cooking_fat"], 3),
  recipe("watercress_scramble", ["egg", "egg", "watercress", "cooking_fat"]),
  recipe("savory_millet_bowl", ["pearl_millet", "garden_peas", "onion", "water_bottle"]),
  recipe("apple_peanut_flatcakes", ["orchard_apple", "peanut_butter", "buckwheat", "cooking_fat", "water_bottle"], 3),
  recipe("blackberry_milk_pudding", ["blackberries", "powdered_milk", "grain", "honey", "water_bottle"], 3),
  recipe("cranberry_trail_cakes", ["dried_cranberries", "pumpkin_kernels", "grain", "honey", "cooking_fat"], 3),
  recipe("camp_bone_broth", ["bone", "onion", "water_bottle"], 2, ["bone broth"]),
  recipe("jerky_bean_rolls", ["dried_game_jerky", "canned_food", "cabbage"]),
];
