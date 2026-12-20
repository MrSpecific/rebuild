import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { priceFor, restock } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { consumePortions, portionCount } from "../src/engine/portions";
import { applyQuality } from "../src/engine/quality";
import { BREWS, MEDICINES, REFRESHMENTS, REFRESHMENT_STOCK } from "../src/engine/refreshments";
import { scripted } from "../src/engine/rng";
import { doSearch, findsOf, resourcesOf } from "../src/engine/scavenge";
import { AreaState } from "../src/engine/state";
import { addStatus, hasStatus, statusMod } from "../src/engine/statuses";
import { panelView } from "../src/engine/ui";
import type { AreaDef } from "../src/engine/types";

const NOW = 1_000 * HOUR;
const camp: AreaDef = { id: "test", name: "Camp", desc: "A camp.", region: "r", outdoor: false, safe: true, exits: [], tags: ["fire", "lit"] };
function setup(roll = 20, area = camp) {
  const s = new AreaState(structuredClone(area), withConfig(), scripted([roll]));
  initArea(s, NOW);
  const a = newPlayer(s, "Ana", NOW);
  login(s, a.id, NOW);
  for (const item of s.contents(a.id)) s.remove(item.id);
  a.needs = { hunger: 80, thirst: 60, energy: 20 };
  const run = (line: string, now = NOW) => handle(s, a.id, line, { now, realNow: now }).messages
    .filter((m) => Array.isArray(m.to) && m.to.includes(a.id)).map((m) => plain(m.text)).join("\n");
  return { s, a, run };
}

describe("drinks, medicines and brewing", () => {
  it.each(Object.keys(REFRESHMENTS).filter((id) => REFRESHMENTS[id]!.food?.drink))("drinks %s by its specific keyword in a varied inventory", (id) => {
    const { s, a, run } = setup();
    for (const other of Object.keys(REFRESHMENTS).filter((x) => x !== id)) s.give(a, other, NOW);
    const item = s.give(a, id, NOW);
    const before = s.held(a.id).length;
    expect(run(`drink ${item.keywords[0]}`)).toContain(item.name);
    if (item.portions) {
      expect(item.portions.remaining).toBe(item.portions.total - 1);
      expect(s.held(a.id)).toHaveLength(before);
    } else {
      expect(s.get(item.id)).toBeUndefined();
      expect(s.held(a.id)).toHaveLength(before - 1);
    }
    expect(a.needs!.energy).toBe(20 + (item.food!.energy ?? 0));
  });

  it("restores energy with caffeine, caps at 100, and repeated caffeine brings jitters", () => {
    const { s, a, run } = setup();
    s.give(a, "cola", NOW); s.give(a, "canned_coffee", NOW);
    expect(run("drink cola")).toContain("Energy +12");
    expect(hasStatus(a, "caffeinated", NOW)).toBe(true);
    expect(hasStatus(a, "jitters", NOW)).toBe(false);
    a.needs!.energy = 98;
    expect(run("drink canned coffee")).toContain("Energy +2");
    expect(a.needs!.energy).toBe(100);
    expect(hasStatus(a, "jitters", NOW)).toBe(true);
    expect(hasStatus(a, "caffeinated", NOW + 2 * HOUR)).toBe(false);
  });

  it("caps alcohol impairment and does not grade its potency", () => {
    const { s, a, run } = setup();
    const bottle = s.give(a, "bourbon", NOW);
    applyQuality(bottle, "exceptional", 20, "search");
    expect(bottle.quality).toBeUndefined();
    run("drink bourbon"); expect(a.statuses!.tipsy!.stacks).toBe(2);
    run("drink bourbon"); expect(a.statuses!.tipsy!.stacks).toBe(3);
    expect(statusMod(a, "attack", NOW)).toBe(-3);
    expect(a.needs!.thirst).toBe(76);
    expect(hasStatus(a, "tipsy", NOW + 2 * HOUR)).toBe(false);
  });

  it.each(MEDICINES)("uses a serving of %s without healing injuries or consuming the pack", (id) => {
    const { s, a, run } = setup();
    const item = s.give(a, id, NOW);
    a.stats!.hp = 10;
    addStatus(s, a, "poisoned", NOW);
    a.conditions = { bleeding: { since: NOW, until: NOW + HOUR, perMinute: 1 } };
    expect(run(`use ${item.keywords[0]}`)).toContain("one serving");
    expect(item.portions!.remaining).toBe(3);
    expect(a.stats!.hp).toBe(10);
    expect(a.conditions.bleeding).toBeDefined();
    expect(hasStatus(a, "poisoned", NOW)).toBe(true);
    expect(hasStatus(a, item.medicine!.effect, NOW)).toBe(true);
    if (item.medicine!.sideEffect) expect(hasStatus(a, item.medicine!.sideEffect, NOW)).toBe(true);
    expect(panelView(s, a, NOW).items.find((i) => i.name.includes(item.name))!.actions.map((x) => x.label)).not.toContain("Bandage");
  });

  it("saves medicine while its effect is active, including across medicines in the same group", () => {
    const { s, a, run } = setup();
    const aspirin = s.give(a, "aspirin", NOW), ibuprofen = s.give(a, "ibuprofen", NOW);
    run("use aspirin");
    expect(run("use ibuprofen")).toContain("already active");
    expect(ibuprofen.portions!.remaining).toBe(4);
    expect(a.statuses!.pain_relief!.stacks).toBe(1);
    for (let i = 1; i < 4; i++) run("use aspirin", NOW + i * 3 * HOUR);
    expect(s.get(aspirin.id)).toBeUndefined();
  });

  it.each(BREWS)("brews $id in two cups and only consumes one ingredient portion", (recipe) => {
    const { s, a, run } = setup();
    const ingredient = s.give(a, recipe.ingredient, NOW);
    const water = s.give(a, "water_bottle", NOW);
    expect(run(`brew ${recipe.id}`)).toContain("two cups");
    expect(ingredient.portions!.remaining).toBe(5);
    expect(s.get(water.id)).toBeUndefined();
    expect(s.countOf(a.id, recipe.makes)).toBe(2);
  });

  it("requires a fire and every ingredient before consuming anything", () => {
    const { s, a, run } = setup();
    const ingredient = s.give(a, "ground_coffee", NOW);
    expect(run("brew coffee")).toContain("No ingredients used");
    expect(ingredient.portions!.remaining).toBe(6);
    const water = s.give(a, "water_bottle", NOW);
    s.area.tags = ["lit"];
    expect(run("brew coffee")).toContain("need a fire");
    expect(ingredient.portions!.remaining).toBe(6);
    expect(s.get(water.id)).toBe(water);
    expect(run("brew recipes")).toContain("ground coffee");
  });

  it("brews from worn bags and ground supplies and asks which tea when ambiguous", () => {
    const { s, a, run } = setup();
    const bag = s.give(a, "backpack", NOW); run("wear backpack");
    const beans = s.spawn("coffee_beans", { in: bag.id }, NOW);
    s.spawn("water_bottle", { area: s.area.id }, NOW);
    expect(run("brew coffee")).toContain("two cups");
    expect(beans.portions!.remaining).toBe(5);
    const black = s.give(a, "black_tea", NOW), green = s.give(a, "green_tea", NOW);
    expect(run("brew tea")).toContain("Nothing used");
    expect(black.portions!.remaining).toBe(6);
    expect(green.portions!.remaining).toBe(6);
  });
});

describe("partial contents and discovery", () => {
  it("keeps a half-full bottle's weight, value and contents through bags, transfer, and save/load", () => {
    const { s, a, run } = setup();
    const bottle = s.give(a, "bourbon", NOW);
    const fullPrice = priceFor(s, undefined, "bourbon", "sell", bottle);
    for (let i = 0; i < 4; i++) run("drink bourbon");
    expect(bottle.item!.weight).toBeCloseTo(0.775);
    expect(bottle.item!.value).toBe(12);
    expect(priceFor(s, undefined, "bourbon", "sell", bottle)).toBeLessThan(fullPrice);
    expect(run("inventory")).toContain("half full; 4/8 servings");
    s.give(a, "backpack", NOW); run("wear backpack"); run("stow bourbon");
    const dest = setup().s;
    const moved = dest.receive(JSON.parse(JSON.stringify(s.extract(a.id))))!;
    const restored = dest.get(bottle.id)!;
    expect(restored.portions!.remaining).toBe(4);
    expect(restored.item).toEqual(bottle.item);
    handle(dest, moved.id, "drink bourbon", { now: NOW, realNow: NOW });
    expect(restored.portions!.remaining).toBe(3);
  });

  it("inventory actions select the correct full/partial copy and empty bottles cannot be drunk", () => {
    const { s, a, run } = setup();
    const full = s.give(a, "gin", NOW), partial = s.give(a, "gin", NOW);
    consumePortions(s, partial, 4);
    const row = panelView(s, a, NOW).items.find((i) => i.name.includes("half full"))!;
    run(row.actions.find((x) => x.label === "Drink")!.cmd);
    expect(full.portions!.remaining).toBe(8);
    expect(partial.portions!.remaining).toBe(3);
    consumePortions(s, partial, 3);
    expect(partial.item!.weight).toBe(0.35); expect(partial.item!.value).toBe(0);
    const before = JSON.stringify(a.needs);
    expect(run(`drink 2.${partial.name}`)).toContain("empty");
    expect(JSON.stringify(a.needs)).toBe(before);
    expect(panelView(s, a, NOW).items.find((i) => i.name.includes("empty"))!.actions.some((x) => x.label === "Drink")).toBe(false);
    run(`drop 2.${partial.name}`); run("get gin");
    expect(s.get(partial.id)!.portions!.remaining).toBe(0);
  });

  it("finds partially full bottles, keeps alcohol out of food searches, and offers local medicines", () => {
    const { s, a } = setup(1, { ...camp, tags: ["loot:alcohol", "lit"], finds: { easy: [], medium: [], hard: ["bourbon"] } });
    a.stats!.wits = 60;
    const out = doSearch(s, a, { target: { kind: "item", id: "bourbon" } }, NOW);
    expect(s.here().find(e => e.template === "bourbon")!.portions!.remaining).toBe(7);
    expect(out.messages.map((m) => plain(m.text)).join(" ")).toContain("7/8 servings");
    expect(resourcesOf(s.area)).not.toContain("food");
    const pharmacy = setup(20, { ...camp, tags: ["loot:medical", "lit"] });
    pharmacy.s.rng.pick = (xs) => xs.find((x) => (x as { template?: string }).template === "ibuprofen") ?? xs[0];
    doSearch(pharmacy.s, pharmacy.a, { target: { kind: "resource", id: "medicine" } }, NOW);
    expect(pharmacy.s.here().filter(e => e.template === "ibuprofen")).toHaveLength(1);
    expect(pharmacy.s.countOf(pharmacy.a.id, "ibuprofen")).toBe(0);
  });

  it("stocks every new supply and adds it to old traders without refilling sold-out wares", () => {
    const { s, a, run } = setup();
    const trader = s.spawn("scavenger", { area: s.area.id }, NOW);
    trader.attrs!.sells = ["rope", "canned_food"];
    trader.attrs!.stock = { canned_food: 0 }; trader.attrs!.stockAt = NOW;
    restock(s, trader, NOW);
    expect(trader.attrs!.sells).toEqual(expect.arrayContaining(REFRESHMENT_STOCK));
    expect(trader.attrs!.stock).toEqual({ canned_food: 0 });
    s.give(a, "dollars", NOW, 10_000);
    expect(run("buy beans")).toMatch(/out of|none|sold out/);
    expect(run("buy coffee beans with cash")).toContain("You buy a bag");
    expect(run("buy cola with cash")).toContain("You buy a can of cola");
    run("buy bourbon with cash");
    expect(portionCount(s.held(a.id).find((e) => e.template === "bourbon")!)).toBe(8);
    const finds = Object.values(findsOf({ ...camp, tags: ["loot:drinks", "loot:coffee", "loot:alcohol", "loot:medical"] })).flat();
    expect(finds).toEqual(expect.arrayContaining(REFRESHMENT_STOCK));
  });
});

describe("food energy and overeating", () => {
  it.each(["canned_food", "trail_mix", "ration_pack", "baked_potato", "bean_stew", "fish_chowder", "cooked_meat"])("restores energy from %s without caffeine effects", (id) => {
    const { s, a, run } = setup(1);
    const food = s.give(a, id, NOW);
    expect(run(`eat ${food.keywords[0]}`)).toContain(`Energy +${food.food!.energy}`);
    expect(a.needs!.energy).toBe(20 + food.food!.energy!);
    expect(hasStatus(a, "caffeinated", NOW)).toBe(false);
  });

  it("also restores energy from older saved food and caps the benefit", () => {
    const { s, a, run } = setup();
    const beans = s.give(a, "canned_food", NOW); delete beans.food!.energy;
    expect(run("look beans")).toContain("Energy: restores 12");
    a.needs!.energy = 99;
    expect(run("eat beans")).toContain("Energy +1");
    expect(a.needs!.energy).toBe(100);
  });

  it("can lose energy instead of gaining it when already full, with no underflow", () => {
    const { s, a, run } = setup(1);
    a.needs!.hunger = s.config.statusRules.wellFedBelow;
    s.give(a, "canned_food", NOW);
    expect(run("eat beans")).toContain("overeating leaves you sluggish. Energy -6");
    expect(a.needs!.energy).toBe(14);
    expect(s.countOf(a.id, "canned_food")).toBe(0);
    a.needs!.energy = 2;
    s.give(a, "bean_stew", NOW);
    run("eat bean stew"); expect(a.needs!.energy).toBe(0);
  });

  it("does not penalize every extra meal, the meal that fills you, or drinking when full", () => {
    const { s, a, run } = setup(20);
    a.needs!.hunger = 0; s.give(a, "canned_food", NOW);
    expect(run("eat beans")).not.toContain("sluggish");
    expect(a.needs!.energy).toBe(32);
    s.rng = scripted([1]);
    a.needs!.hunger = s.config.statusRules.wellFedBelow + 1;
    s.give(a, "canned_food", NOW); run("eat beans");
    expect(a.needs!.energy).toBe(44);
    s.give(a, "cola", NOW); run("drink cola");
    expect(a.needs!.energy).toBe(56);
    s.give(a, "water_bottle", NOW); run("drink water");
    expect(a.needs!.energy).toBe(56);
  });
});
