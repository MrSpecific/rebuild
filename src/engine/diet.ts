/**
 * Eating well. Good food, and different kinds of it, builds up to three stacks of 'eating well'
 * (statuses.ts), which speed up recovery and make exercise count for more (fitness.ts). Fresh food
 * and plain cooking count once; a proper meal, or anything of a better grade, twice.
 *
 * It only ever helps. Chocolate and canned chili do everything they always did, and take nothing away.
 */
import { COOKING_RECIPES, COOKS } from "./content";
import { t } from "./markup";
import type { AreaState, Out } from "./state";
import { addStatus, stacksOf } from "./statuses";
import { qualityRank } from "./quality";
import type { Entity } from "./types";

/** Good for you as it comes. Anything else can say so itself, with `attrs.wholesome` (0, 1 or 2). */
const GOOD = new Set(("apple fig cherries tomato corn dried_apples egg wild_greens cultivated_mushrooms trail_mix roasted_peanuts "
  + "canned_lentils canned_chickpeas canned_tomatoes canned_corn canned_tuna canned_mackerel canned_sardines oat_biscuits oat_bar "
  + "carrot beet onion cabbage garden_peas winter_squash radish turnip leek kale watercress "
  + "orchard_apple orchard_pear orchard_plums blackberries dried_apricots dried_mango dried_cranberries dried_blackberries dried_plums pumpkin_kernels "
  + "pickled_beets pickled_carrots jerky dried_game_jerky trail_jerky reed_smoked_fish trail_smoked_fish salt_cured_fish camp_bone_broth "
  + "pdx_smoked_salmon pdx_marionberries pdx_hazelnuts razor_clams dungeness_crab tillamook_cheese orange_juice").split(" "));
/** Somebody took trouble over it, though nobody here could tell you the recipe. */
const MEALS = new Set(["improvised_stew", "pdx_cart_noodles"]);

let meals: Set<string> | undefined;

/** 0 for just food, 1 for good food, 2 for a proper meal. */
export function wholesome(i: Entity): 0 | 1 | 2 {
  if (!i.food || i.food.alcohol) return 0;
  const id = i.template ?? "", said = i.attrs?.wholesome;
  if (typeof said === "number") return Math.max(0, Math.min(2, Math.round(said))) as 0 | 1 | 2;
  meals ??= new Set([...MEALS, ...COOKING_RECIPES.map((r) => r.makes)]);
  if (meals.has(id)) return 2;
  if (!GOOD.has(id) && !Object.values(COOKS).includes(id)) return 0;
  return qualityRank(i) > 0 ? 2 : 1;
}

/** For a closer look at it. */
export const wholesomeNote = (i: Entity): string | undefined => [undefined, "Good for you.", "Proper food, and very good for you."][wholesome(i)];

const LINES = ["", "You can feel that doing you good.", "Two decent meals close together. You could get used to it.", "You haven't eaten this well in a long time."];

/** They've eaten it. The same thing again keeps you going, but doesn't add anything. */
export function eatenWell(s: AreaState, p: Entity, i: Entity, now: number, out: Out): void {
  const good = wholesome(i), id = i.template ?? i.name;
  if (!good || !p.player) return;
  const had = stacksOf(p, "nourished", now), ate = had ? p.player.ate ?? [] : [];
  const adds = ate.includes(id) ? 0 : good, stacks = Math.min(3, Math.max(1, had + adds));
  addStatus(s, p, "nourished", now, undefined, { quiet: true });
  p.statuses!.nourished!.stacks = stacks;
  p.player.ate = [id, ...ate.filter((x) => x !== id)].slice(0, 3);
  if (stacks > had) out.to(p.id, t("good", stacks === 2 && !had ? "That was a proper meal. You can feel it doing you good." : LINES[stacks]!));
  s.touch(p);
}
