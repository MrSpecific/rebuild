import { describe, expect, it } from "vitest";
import { CAMP_KITCHEN_RECIPES } from "../src/engine/camp-kitchen";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { protectedPickup } from "../src/engine/loot";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { AreaState, Out } from "../src/engine/state";
import { advanceStatuses, hasStatus, statusMod } from "../src/engine/statuses";

const NOW = 1000 * HOUR;
function setup(fire = true) {
  const s = new AreaState({ id: "kitchen", name: "Kitchen", desc: "A camp kitchen.", region: "r", outdoor: true, safe: true, exits: [], tags: fire ? ["fire"] : [] }, withConfig(), scripted([20]));
  initArea(s, NOW);
  const me = newPlayer(s, "Ash", NOW);
  login(s, me.id, NOW);
  for (const e of s.contents(me.id)) s.remove(e.id);
  const run = (line: string, now = NOW) => {
    me.updatedAt = now;
    return handle(s, me.id, line, { now, realNow: now }).messages
      .filter(m => Array.isArray(m.to) && m.to.includes(me.id)).map(m => plain(m.text)).join("\n");
  };
  const eat = (id: string, now = NOW) => {
    me.needs!.hunger = 95;
    const food = s.give(me, id, now);
    expect(run(`eat #${food.id}`, now)).toContain("You eat");
  };
  return { s, me, run, eat };
}

describe("expanded camp cooking", () => {
  it("does not substitute poisonous pale mushrooms for cultivated cooking mushrooms", () => {
    const { s, me, run } = setup();
    for (const id of ["pale_mushrooms", "barley_grits", "leek", "water_bottle"]) s.give(me, id, NOW);
    const before = structuredClone(s.contents(me.id));
    expect(run("cook mushroom barley pot")).toContain("No ingredients used");
    expect(s.contents(me.id)).toEqual(before);
    s.give(me, "cultivated_mushrooms", NOW);
    expect(run("cook mushroom barley pot")).toContain("2 servings");
    expect(s.countOf(me.id, "pale_mushrooms")).toBe(1);
    expect(s.countOf(me.id, "cultivated_mushrooms")).toBe(0);
    const bowl = s.contents(me.id).find(e => e.template === "mushroom_barley_pot")!;
    me.needs = { ...me.needs!, hunger: 80, thirst: 70, energy: 40 };
    expect(run(`eat #${bowl.id}`)).toContain("You eat");
    expect(me.needs.hunger).toBe(44);
    expect(me.needs.thirst).toBe(46);
    expect(me.needs.energy).toBe(56);
    expect(hasStatus(me, "comfort_food", NOW)).toBe(true);
    expect(hasStatus(me, "poisoned", NOW)).toBe(false);
  });

  it.each(["leftover_meat_pilaf", "meat_leek_broth"])("uses cooked leftovers rather than raw meat for %s", id => {
    const { s, me, run } = setup(), recipe = CAMP_KITCHEN_RECIPES.find(r => r.id === id)!;
    for (const ingredient of recipe.uses.filter(i => i !== "cooked_meat")) s.give(me, ingredient, NOW);
    s.give(me, "raw_meat", NOW);
    const before = structuredClone(s.contents(me.id));
    expect(run(`cook ${recipe.keywords[0]}`)).toContain("No ingredients used");
    expect(s.contents(me.id)).toEqual(before);
    s.give(me, "cooked_meat", NOW);
    expect(run(`cook ${recipe.keywords[0]}`)).toContain("2 servings");
    expect(s.countOf(me.id, "cooked_meat")).toBe(0);
    expect(s.countOf(me.id, "raw_meat")).toBe(1);
  });

  it("filters the recipe book by ingredients and benefits and shows per-serving effects", () => {
    const { run } = setup(false);
    const meat = run("cook recipes raw meat");
    expect(meat).toContain("cook meat barley stew");
    expect(meat).toContain("cook shepherds skillet");
    expect(meat).not.toContain("cook blackberry milk pudding");
    expect(meat).toContain("Per serving: 52 food, +24 water, +20 energy");
    expect(meat).toContain("hearty meal (120 minutes)");
    expect(run("recipes cooking raw meat")).toBe(meat);
    const trail = run("cook recipes trail fuel");
    expect(trail).toContain("cook cranberry trail cakes");
    expect(trail).toContain("+3 energy and +2 thirst");
    expect(trail).not.toContain("cook meat barley stew");
    expect(run("cook recipes unicorn")).toContain("No meals match");
  });

  it("dries raw meat without a fire, consumes salt by serving, and protects collected food until departure", () => {
    const { s, me, run } = setup(false);
    s.give(me, "raw_meat", NOW, 2);
    const salt = s.give(me, "preserving_salt", NOW);
    expect(run("cook jerky")).toContain("empty drying rack");
    expect(s.countOf(me.id, "raw_meat")).toBe(2);
    const rack = s.spawn("drying_rack", { area: s.area.id }, NOW);
    expect(run("cook dried game jerky")).toContain("Ready in 12 hours");
    for (const line of ["look", "preserve status", `inspect #${rack.id}`]) {
      const description = run(line);
      expect(description).toContain("12 hours remaining");
      expect(description).toContain(`Collect dried jerky from ${rack.name}`);
      expect(description).not.toContain(rack.id);
      expect(description).not.toContain("cmd#");
    }
    expect(s.countOf(me.id, "raw_meat")).toBe(0);
    expect(salt.portions!.remaining).toBe(3);
    expect(rack.preservation!.readyAt).toBe(NOW + 12 * HOUR);
    expect(run("preserve collect", NOW + 11 * HOUR)).toContain("remaining");
    expect(run("preserve collect", NOW + 12 * HOUR)).toContain("3 finished packages");
    const jerky = s.here().filter(e => e.template === "dried_game_jerky");
    expect(jerky).toHaveLength(3);
    for (const item of jerky) expect(protectedPickup(s, item, NOW + 13 * HOUR)).toBe(true);
    expect(run("preserve collect", NOW + 12 * HOUR)).toContain("No matching batch");
    me.loc = { area: "elsewhere" };
    for (const item of jerky) expect(protectedPickup(s, item, NOW + 13 * HOUR)).toBe(false);
  });

  it.each(CAMP_KITCHEN_RECIPES.filter(r => r.uses.includes("raw_meat")))("makes safe cooked meat in $id and leaves unused seasoning servings", recipe => {
    const { s, me, run, eat } = setup();
    for (const id of recipe.uses) s.give(me, id, NOW);
    expect(run(`cook ${recipe.keywords[0]}`)).toContain("You cook");
    expect(s.countOf(me.id, "raw_meat")).toBe(0);
    for (const id of recipe.uses.filter(id => TEMPLATES[id]!.portions)) {
      expect(s.contents(me.id).find(e => e.template === id)!.portions!.remaining).toBe(TEMPLATES[id]!.portions!.total - 1);
    }
    eat(recipe.makes);
    expect(hasStatus(me, "sick", NOW)).toBe(false);
  });

  it("checks the entire recipe before consuming meat or partial spice packets", () => {
    const { s, me, run } = setup();
    const recipe = CAMP_KITCHEN_RECIPES.find(r => r.id === "camp_meat_chili")!;
    for (const id of recipe.uses.filter(id => id !== "water_bottle")) s.give(me, id, NOW);
    const before = structuredClone(s.contents(me.id));
    expect(run("cook meat chili")).toContain("No ingredients used");
    expect(s.contents(me.id)).toEqual(before);
  });

  it("refreshes and replaces meal benefits instead of accumulating them", () => {
    const { s, me, eat } = setup();
    eat("meat_barley_stew");
    expect(statusMod(me, "end", NOW)).toBe(1);
    eat("meat_barley_stew", NOW + HOUR / 2);
    expect(me.statuses!.hearty_meal!.stacks).toBe(1);
    expect(me.statuses!.hearty_meal!.until).toBe(NOW + 2.5 * HOUR);
    eat("camp_bone_broth", NOW + HOUR / 2);
    expect(hasStatus(me, "hearty_meal", NOW + HOUR / 2)).toBe(false);
    expect(hasStatus(me, "comfort_food", NOW + HOUR / 2)).toBe(true);
    eat("cranberry_trail_cakes", NOW + HOUR / 2);
    expect(hasStatus(me, "comfort_food", NOW + HOUR / 2)).toBe(false);
    expect(hasStatus(me, "trail_fuel", NOW + HOUR / 2)).toBe(true);
    advanceStatuses(s, me, NOW + HOUR / 2, NOW + 4 * HOUR, new Out());
    expect(hasStatus(me, "trail_fuel", NOW + 4 * HOUR)).toBe(false);
  });

  it.each([
    ["meat_barley_stew", -2, 0, 0, 0],
    ["camp_bone_broth", 0, 0, 2, 1],
    ["cranberry_trail_cakes", 0, 2, 3, 0],
  ] as const)("applies the hourly benefit and tradeoff of %s", (id, hunger, thirst, energy, hp) => {
    const { s, me, eat } = setup();
    eat(id);
    me.needs = { ...me.needs!, hunger: 50, thirst: 50, energy: 50 };
    me.stats!.hp = me.stats!.maxHp - 10;
    const beforeHp = me.stats!.hp;
    advanceStatuses(s, me, NOW, NOW + HOUR, new Out());
    expect(me.needs.hunger).toBe(50 + hunger);
    expect(me.needs.thirst).toBe(50 + thirst);
    expect(me.needs.energy).toBe(50 + energy);
    expect(me.stats!.hp).toBe(beforeHp + hp);
  });
});
