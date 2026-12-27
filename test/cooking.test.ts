import { ingredientCount } from "../src/engine/portions";
import { describe, expect, it } from "vitest";
import { completionWords, pickerTargets, verbTargets } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { COOKING_RECIPES, TEMPLATES } from "../src/engine/content";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";

const NOW = 1_000 * HOUR;
function setup(fire = true) {
  const s = new AreaState({ id: "kitchen", name: "Camp kitchen", desc: "A camp kitchen.", region: "r", outdoor: true, safe: true, exits: [], tags: fire ? ["fire"] : [] }, withConfig(), scripted([20]));
  initArea(s, NOW);
  const player = (name: string) => {
    const p = newPlayer(s, name, NOW);
    login(s, p.id, NOW);
    for (const e of s.contents(p.id)) s.remove(e.id);
    return p;
  };
  const a = player("Ana");
  const run = (line: string, who: Entity = a) => handle(s, who.id, line, { now: NOW, realNow: NOW }).messages
    .filter((m) => Array.isArray(m.to) && m.to.includes(who.id)).map((m) => plain(m.text)).join("\n");
  return { s, a, run, player };
}

describe("cooking meals", () => {
  it.each([
    "Cook beans and potatoes", "cook potatoes with beans", "cook beans + potato",
    "cook a can of beans, a potato, and filtered water", "cook beans & potatoes",
  ])("understands '%s' as bean stew", (command) => {
    const { s, a, run } = setup();
    for (const id of ["canned_food", "potato", "water_bottle"]) s.give(a, id, NOW);
    expect(run(command)).toContain("You cook bean stew");
    expect(s.countOf(a.id, "bean_stew")).toBe(2);
    for (const id of ["canned_food", "potato", "water_bottle"]) expect(s.countOf(a.id, id)).toBe(0);
  });

  it("explains the missing water when given just beans and potatoes", () => {
    const { s, a, run } = setup();
    s.give(a, "canned_food", NOW);
    s.give(a, "potato", NOW);
    const result = run("cook beans and potatoes");
    expect(result).toContain("To cook bean stew");
    expect(result).toContain("bottle of filtered water");
    expect(result).toContain("No ingredients used");
    expect(s.countOf(a.id, "canned_food")).toBe(1);
    expect(s.countOf(a.id, "potato")).toBe(1);
    s.give(a, "water_bottle", NOW);
    expect(run("cook beans and potatoes")).toContain("Ingredients used: 1 × dented can of beans, 1 × garden potato, 1 × bottle of filtered water");
  });

  it.each([
    ["cook fish with potatoes", "fish_chowder"],
    ["cook grain and dried apples", "apple_porridge"],
    ["cook peanut butter and oat crackers", "peanut_oat_cakes"],
    ["fry two potatoes, egg and fat", "camp_hash"],
  ])("matches '%s' to its meal", (command, id) => {
    const { s, a, run } = setup();
    const recipe = COOKING_RECIPES.find((r) => r.id === id)!;
    for (const ingredient of recipe.uses) s.give(a, ingredient, NOW);
    expect(run(command)).toContain(`You cook ${recipe.keywords[0]}`);
    expect(s.countOf(a.id, recipe.makes)).toBe(2);
  });

  it("asks which meal when ingredients are ambiguous, even if one is ready", () => {
    const { s, a, run } = setup();
    for (const id of ["potato", "water_bottle", "canned_food"]) s.give(a, id, NOW);
    const result = run("cook potato and water");
    expect(result).toContain("'cook bean stew'");
    expect(result).toContain("'cook fish chowder'");
    expect(result).toContain("No ingredients used");
    expect(s.contents(a.id)).toHaveLength(3);
    expect(run("cook bean stew")).toContain("You cook bean stew");
  });

  it.each([
    "cook beans and sand", "cook beans and peaches", "cook beans, potato and peaches",
    "cook beans and two potatoes", "cook beans and beans", "cook beans and",
    "cook grilled fish and potato", "cook beans, potato and murky water",
  ])("leaves ingredients alone for unsupported combination '%s'", (command) => {
    const { s, a, run } = setup();
    for (const id of ["canned_food", "potato", "water_bottle", "canned_peaches", "cooked_fish", "murky_water"]) s.give(a, id, NOW);
    const before = s.contents(a.id).map((e) => e.id);
    expect(run(command)).toContain("No ingredients used");
    expect(s.contents(a.id).map((e) => e.id)).toEqual(before);
  });

  it.each(COOKING_RECIPES)("cooks one batch of $id and leaves unrelated food alone", (recipe) => {
    const { s, a, run } = setup();
    for (const id of recipe.uses) s.give(a, id, NOW);
    const before = new Map([...new Set(recipe.uses)].map(id => [id, ingredientCount(s, a, id)]));
    const peaches = s.give(a, "canned_peaches", NOW);
    expect(run(`cook ${recipe.keywords[0]}`)).toContain(`${recipe.servings * (TEMPLATES[recipe.makes]!.portions?.total ?? 1)} servings`);
    expect(s.countOf(a.id, recipe.makes)).toBe(recipe.servings);
    for (const [id, count] of before) expect(ingredientCount(s, a, id)).toBe(count - recipe.uses.filter(x => x === id).length);
    expect(s.get(peaches.id)).toBe(peaches);
    expect(run(`cook ${recipe.keywords[0]}`)).toContain("No ingredients used");
    expect(s.countOf(a.id, recipe.makes)).toBe(recipe.servings);
  });

  it("shows requirements and readiness without a fire, using either discovery command", () => {
    const { s, a, run } = setup(false);
    s.give(a, "canned_food", NOW);
    s.give(a, "potato", NOW);
    const water = s.spawn("water_bottle", { area: s.area.id }, NOW);
    const inventory = s.contents(a.id).map((e) => e.id);
    const menu = run("cook recipes");
    expect(menu).toContain("cook bean stew (2 servings)");
    expect(menu).toContain("✓ dented can of beans, ✓ garden potato, ✓ bottle of filtered water");
    expect(menu).toContain("You can cook now");
    expect(menu).toContain("You also know");
    expect(menu).toContain("need a fire");
    expect(run("recipes cooking")).toBe(menu);
    expect(run("recipes")).toContain("cook recipes");
    expect(run("help cook")).toContain("cook");
    expect(run("cook bean stew")).toContain("You need a fire");
    expect(s.contents(a.id).map((e) => e.id)).toEqual(inventory);
    expect(s.get(water.id)).toBe(water);
  });

  it("reports shortages for repeated ingredients without partially consuming the batch", () => {
    const { s, a, run } = setup();
    const potato = s.give(a, "potato", NOW);
    const egg = s.give(a, "egg", NOW);
    const fat = s.spawn("cooking_fat", { area: s.area.id }, NOW);
    expect(run("cook hash")).toContain("1 × garden potato (have 1/2)");
    expect(s.get(potato.id)).toBe(potato);
    expect(s.get(egg.id)).toBe(egg);
    expect(s.get(fat.id)).toBe(fat);
    expect(s.countOf(a.id, "camp_hash")).toBe(0);
    s.spawn("potato", { area: s.area.id }, NOW);
    expect(run("fry camp hash")).toContain("2 servings");
    expect(s.get(potato.id)).toBeUndefined();
    expect(s.get(egg.id)).toBeUndefined();
    expect(s.get(fat.id)).toBeUndefined();
    expect(s.countOf(a.id, "camp_hash")).toBe(2);
  });

  it("uses worn bags and ground supplies, preferring held stock and consuming only one batch", () => {
    const { s, a, run } = setup();
    const bag = s.give(a, "backpack", NOW);
    run("wear backpack");
    const potatoes = s.spawn("potato", { in: bag.id }, NOW);
    potatoes.item!.qty = 3;
    const sharedPotato = s.spawn("potato", { area: s.area.id }, NOW);
    const eggs = s.spawn("egg", { area: s.area.id }, NOW);
    eggs.item!.qty = 2;
    s.give(a, "cooking_fat", NOW);
    expect(run("cook potato hash")).toContain("2 servings");
    expect(potatoes.item!.qty).toBe(1);
    expect(eggs.item!.qty).toBe(1);
    expect(s.get(sharedPotato.id)).toBe(sharedPotato);
    expect(a.equipment!.gear!.back).toBe(bag.id);
    expect(s.countOf(a.id, "camp_hash")).toBe(2);
  });

  it("doesn't use another player's food or fixed scenery, but knows about food in a bag that isn't worn", () => {
    const { s, a, run, player } = setup();
    const b = player("Ben");
    const beans = s.give(b, "canned_food", NOW);
    const bag = s.give(a, "backpack", NOW);
    const potato = s.spawn("potato", { in: bag.id }, NOW);
    const water = s.spawn("water_bottle", { area: s.area.id }, NOW);
    water.fixed = true;
    const result = run("cook stew");
    expect(result).toContain("dented can of beans");
    expect(result).not.toContain("garden potato");
    expect(result).toContain("bottle of filtered water");
    for (const e of [beans, potato, water]) expect(s.get(e.id)).toBe(e);
    expect(s.countOf(a.id, "bean_stew")).toBe(0);
  });

  it("requires filtered water instead of silently using murky water", () => {
    const { s, a, run } = setup();
    for (const id of ["grain", "dried_apples", "murky_water"]) s.give(a, id, NOW);
    expect(run("cook porridge")).toContain("bottle of filtered water");
    expect(s.contents(a.id)).toHaveLength(3);
    s.give(a, "water_bottle", NOW);
    expect(run("Cook the apple porridge!")).toContain("2 servings");
    expect(s.countOf(a.id, "murky_water")).toBe(1);
  });

  it("makes separate servings that can be shared and eaten", () => {
    const { s, a, run, player } = setup();
    const b = player("Ben");
    for (const id of ["canned_food", "potato", "water_bottle"]) s.give(a, id, NOW);
    run("cook bean stew");
    expect(run("give stew to Ben")).toContain("You hold out");
    expect(run("accept", b)).toContain("You take");
    expect(s.countOf(b.id, "bean_stew")).toBe(1);
    expect(s.countOf(a.id, "bean_stew")).toBe(1);
    b.needs!.hunger = 75;
    b.needs!.thirst = 60;
    expect(run("eat bean stew", b)).toContain("You eat a bowl of bean stew");
    expect(b.needs!.hunger).toBe(35);
    expect(b.needs!.thirst).toBe(35);
    expect(s.countOf(b.id, "bean_stew")).toBe(0);
    expect(s.countOf(a.id, "bean_stew")).toBe(1);
  });

  it("keeps basic cooking and 'cook all' from combining ingredients unexpectedly", () => {
    const { s, a, run } = setup();
    for (const id of ["fish", "potato", "raw_meat", "canned_food", "water_bottle", "peanut_butter", "crackers"]) s.give(a, id, NOW);
    expect(run("cook fish")).toContain("a grilled fish");
    expect(s.countOf(a.id, "fish_chowder")).toBe(0);
    expect(run("cook all")).toContain("You cook over the fire");
    expect(s.countOf(a.id, "baked_potato")).toBe(1);
    expect(s.countOf(a.id, "cooked_meat")).toBe(1);
    for (const id of ["canned_food", "water_bottle", "peanut_butter", "crackers"]) expect(s.countOf(a.id, id)).toBe(1);
    expect(s.countOf(a.id, "bean_stew")).toBe(0);
    expect(s.countOf(a.id, "peanut_oat_cakes")).toBe(0);
    expect(run("cook")).toContain("cook recipes");
  });

  it("offers usable meal names in completion and the cooking picker", () => {
    const { s, a, run } = setup();
    const fish = s.give(a, "fish", NOW), cooking = () => pickerTargets(s, a, NOW).cooking;
    expect(verbTargets().cook).toBe("cooking");
    expect(verbTargets().fry).toBe("cooking");
    expect(cooking()).toContainEqual({ label: "Cooking recipes and ingredients", fill: "recipes" });
    expect(cooking().some((t) => t.fill === fish.name.replace(/^a /, ""))).toBe(true);
    for (const recipe of COOKING_RECIPES) {
      const name = recipe.keywords[0]!;
      expect(completionWords(s, a)).toContain(name);
      // Only what the pack has the makings of.
      expect(cooking().some((t) => t.fill === name)).toBe(false);
      const added = recipe.uses.map((id) => s.give(a, id, NOW));
      expect(cooking().find((t) => t.fill === name)!.label).toContain(`${recipe.servings * (TEMPLATES[recipe.makes]!.portions?.total ?? 1)} servings`);
      for (const e of added) if (s.get(e.id)) s.remove(e.id);
      expect(run(`cook ${name}`)).toContain("No ingredients used");
    }
    expect(s.countOf(a.id, "fish")).toBe(1);
  });

  it("offers nothing to cook without a fire", () => {
    const { s, a } = setup(false);
    s.give(a, "fish", NOW);
    expect(pickerTargets(s, a, NOW).cooking.map((t) => t.fill)).toEqual(["recipes"]);
  });

  it("rejects an unknown meal without consuming raw ingredients", () => {
    const { s, a, run } = setup();
    s.give(a, "potato", NOW);
    expect(run("cook mystery feast")).toContain("cook recipes");
    expect(s.countOf(a.id, "potato")).toBe(1);
    expect(s.countOf(a.id, "baked_potato")).toBe(0);
  });
});
