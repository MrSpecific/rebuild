import type { CookingRecipe, Template } from "./content";

const meal = (name: string, desc: string, nutrition: number, water: number, energy: number, effect?: string): Template => ({
  kind: "item", name: `a serving of ${name}`, keywords: [name, "food"], desc,
  item: { weight: 0.4, value: 7 }, food: { nutrition, water, energy },
  ...(effect ? { attrs: { effects: [{ status: effect }] } } : {}),
});
export const FISH_MEALS: Record<string, Template> = {
  herbed_fish: meal("herbed fish", "Fish cooked gently in a little fat with fresh wild greens. The edges are browned and the flesh flakes under a fork.", 52, 6, 20),
  crispy_fish: meal("crispy fish", "Fish coated in crushed cracker crumbs and fried until crisp. A light crust holds the tender flakes together.", 34, 0, 18),
  fish_leek_soup: meal("fish leek soup", "Soft leek and flakes of fish in a clear, fragrant broth. A warming bowl with plenty of liquid.", 28, 28, 12, "comfort_food"),
  fish_grain_pilaf: meal("fish grain pilaf", "Fish and sweet onion folded into fluffy grain. A substantial meal for a long afternoon.", 42, 16, 20, "hearty_meal"),
  fish_cabbage_parcels: meal("fish cabbage parcels", "Fish and chopped onion folded into cabbage leaves and cooked beside the coals. The leaves keep the filling moist.", 32, 10, 14),
  fish_potato_cakes: meal("fish potato cakes", "Leftover cooked fish and mashed potato bound with egg and browned in fat. Firm little cakes that travel well.", 38, 2, 18, "trail_fuel"),
};
const recipe = (id: string, uses: string[], servings = 2): CookingRecipe => ({
  id, keywords: [id.replace(/_/g, " ")], makes: id, uses, servings, desc: FISH_MEALS[id]!.desc,
});
export const FISH_RECIPES: CookingRecipe[] = [
  recipe("herbed_fish", ["fish", "wild_greens", "cooking_fat"], 1),
  recipe("crispy_fish", ["fish", "crackers", "cooking_fat"]),
  recipe("fish_leek_soup", ["fish", "leek", "water_bottle"]),
  recipe("fish_grain_pilaf", ["fish", "grain", "onion", "water_bottle"]),
  recipe("fish_cabbage_parcels", ["fish", "cabbage", "onion"]),
  recipe("fish_potato_cakes", ["cooked_fish", "potato", "egg", "cooking_fat"]),
];
