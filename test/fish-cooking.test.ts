import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { COOKING_RECIPES } from "../src/engine/content";
import { FISH_RECIPES } from "../src/engine/fish-meals";
import { fishOrigins, nameFishMeal } from "../src/engine/fish-cooking";
import { giveCaughtFish } from "../src/engine/fishing";
import { FISH_SPECIES } from "../src/engine/fishing-habitat";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { applyQuality } from "../src/engine/quality";
import { stackKey, stackName } from "../src/engine/stacks";
import { PRESERVATION_RECIPES } from "../src/engine/preservation-catalog";

const NOW = 1000 * HOUR;
function setup() {
  const s = new AreaState({ id: "camp", name: "Camp", desc: "A cooking fire.", region: "r", outdoor: true, safe: true, tags: ["fire"], exits: [] }, withConfig(), scripted([20]));
  initArea(s, NOW); const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  for (const i of s.held(p.id)) s.remove(i.id);
  const give = (id: string, qty = 1) => s.give(p, id, NOW, qty);
  const caught = (id: string) => giveCaughtFish(s, p, { species: id, name: `a ${FISH_SPECIES[id]!.name}`, description: FISH_SPECIES[id]!.marks, lengthCm: 30, waters: "river", place: "The river" }, NOW);
  const run = (line: string, now = NOW) => plain(handle(s, p.id, line, { now, realNow: now }).messages.map(m => m.text).join("\n"));
  return { s, p, give, caught, run };
}
describe("species-aware fish cooking", () => {
  it("grills the named fish and keeps species separate in inventory stacks, including quality food", () => {
    const x = setup(); const trout = x.caught("rainbow_trout"), perch = x.caught("yellow_perch");
    expect(x.run("cook grilled trout")).toContain("grilled rainbow trout");
    expect(x.s.get(trout.id)).toBeUndefined(); expect(x.s.get(perch.id)).toBeDefined();
    x.run("cook perch");
    const cooked = x.s.held(x.p.id).filter(i => i.template === "cooked_fish");
    expect(cooked.map(i => i.name)).toEqual(["a grilled rainbow trout", "a grilled yellow perch"]);
    for (const meal of cooked) applyQuality(meal, "fine", 2, "cooking");
    expect(stackName(cooked[0]!)).toContain("rainbow trout"); expect(stackKey(cooked[0]!)).not.toBe(stackKey(cooked[1]!));
    expect(x.run("eat grilled rainbow trout")).toContain("rainbow trout");
  });
  it.each(FISH_RECIPES)("cooks $id from real ingredients and names every serving for the fish", recipe => {
    const x = setup();
    for (const id of recipe.uses) {
      if (id === "fish") x.caught("cutthroat_trout");
      else if (id === "cooked_fish") { x.caught("cutthroat_trout"); x.run("cook trout"); }
      else x.give(id);
    }
    const reply = x.run(`cook ${recipe.keywords[0]}`);
    expect(reply).toContain("cutthroat trout");
    const meals = x.s.held(x.p.id).filter(i => i.template === recipe.makes);
    expect(meals).toHaveLength(recipe.servings);
    for (const meal of meals) { expect(meal.name).toContain("cutthroat trout"); expect(meal.food!.nutrition).toBeGreaterThan(0); }
  });
  it("uses the actual requested species rather than whichever fish comes first", () => {
    const x = setup(), perch = x.caught("yellow_perch"), trout = x.caught("rainbow_trout");
    x.give("potato"); x.give("water_bottle");
    expect(x.run("cook trout chowder")).toContain("rainbow trout chowder");
    expect(x.s.get(trout.id)).toBeUndefined(); expect(x.s.get(perch.id)).toBeDefined();
    x.give("potato"); x.give("water_bottle"); const before = [...x.s.held(x.p.id)].map(i => i.id);
    expect(x.run("cook trout chowder")).toContain("No ingredients used");
    expect(x.s.held(x.p.id).map(i => i.id)).toEqual(before);
  });
  it("keeps generic catches compatible and carries smoked species into later meals", () => {
    const x = setup(); x.give("fish"); expect(x.run("cook fish")).toContain("a grilled fish");
    x.caught("black_rockfish"); x.give("reed_bundle"); x.run("cook reed smoked fish");
    const smoked = x.s.held(x.p.id).find(i => i.template === "reed_smoked_fish")!;
    expect(smoked.name).toContain("black rockfish");
    for (const id of ["split_peas", "onion", "water_bottle"]) x.give(id);
    expect(x.run("cook smoked fish pot")).toContain("black rockfish");
    expect(x.s.held(x.p.id).filter(i => i.template === "smoked_fish_pot").every(i => i.name.includes("black rockfish"))).toBe(true);
  });
  it("doesn't rename a mixed catch as if it contained only one species", () => {
    const x = setup(), trout = x.caught("rainbow_trout"), perch = x.caught("yellow_perch");
    const meal = x.give("fish_chowder"); nameFishMeal(x.s, meal, fishOrigins([trout, perch]));
    expect(meal.name).toContain("mixed fish chowder"); expect(meal.desc).toContain("rainbow trout and yellow perch");
    const partlyKnown = x.give("fish_chowder"); nameFishMeal(x.s, partlyKnown, fishOrigins([trout, x.give("fish")]));
    expect(partlyKnown.name).toContain("mixed fish"); expect(partlyKnown.desc).toContain("other fish");
  });
  it("preserves species through a saved smoker batch", () => {
    const x = setup(), recipe = PRESERVATION_RECIPES.find(r => r.makes === "trail_smoked_fish")!;
    const station = x.s.spawn(recipe.station, { area: x.s.area.id }, NOW);
    for (const need of recipe.uses) {
      if (need.id === "fish") for (let n = 0; n < need.qty; n++) x.caught("rainbow_trout");
      else x.give(need.id, need.qty);
    }
    x.run(`preserve ${recipe.id}`); expect(station.preservation?.fish?.species).toEqual(["rainbow_trout"]);
    station.preservation = JSON.parse(JSON.stringify(station.preservation));
    x.run(`preserve collect #${station.id}`, station.preservation!.readyAt);
    const meals = x.s.here().filter(i => i.template === recipe.makes);
    expect(meals).toHaveLength(recipe.yield); expect(meals.every(i => i.name.includes("rainbow trout"))).toBe(true);
  });
  it("lists fish recipes for a species search, with missing ingredients left untouched", () => {
    const x = setup(); expect(x.run("cook recipes trout")).toContain("herbed fish");
    const fish = x.caught("rainbow_trout");
    expect(x.run("cook crispy trout")).toContain("No ingredients used"); expect(x.s.get(fish.id)).toBeDefined();
    expect(new Set(COOKING_RECIPES.map(r => r.id)).size).toBe(COOKING_RECIPES.length);
  });
});
