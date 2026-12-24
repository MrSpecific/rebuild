import { TEMPLATES, type CookingRecipe } from "./content";

/** Cooking creates physical items; a preserve jar contains several edible servings. */
export function cookingYield(recipe: CookingRecipe, count = recipe.servings): string {
  const item = TEMPLATES[recipe.makes];
  if (!item?.portions) return `${count} servings`;
  const unit = item.name.startsWith("a jar of ") ? "jar" : "package";
  return `${count} ${unit}${count === 1 ? "" : "s"} (${count * item.portions.total} servings)`;
}
