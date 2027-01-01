import { describe, expect, it } from "vitest";
import { coldProtection } from "../src/engine/carry";
import { HOUR, withConfig } from "../src/engine/config";
import { RECIPES, TEMPLATES } from "../src/engine/content";
import { restock, stockOf } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { CAMP_MEALS, EVERYDAY_CLOTHING, EVERYDAY_ITEMS, EVERYDAY_MEALS, EVERYDAY_RECIPES, EVERYDAY_SPECIALIST_STOCK, EVERYDAY_STARTER_STOCK, EVERYDAY_STOCK, PANTRY_ADDITIONS } from "../src/engine/everyday-catalog";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { FIND_TABLES } from "../src/engine/scavenge";
import { AreaState } from "../src/engine/state";
import { getArea } from "../src/world/world";

const NOW = 1008 * HOUR + 12 * HOUR;
function setup(area?: string) {
  const s = new AreaState(area ? structuredClone(getArea(area)!) : {
    id: "workroom", name: "Workroom", desc: "A quiet room.", region: "r", outdoor: false, exits: [], tags: ["lit", "fire"],
  }, withConfig({ minds: { enabled: false }, money: { dailyDrift: 0 } }), scripted([20]));
  initArea(s, NOW);
  const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const item of s.contents(me.id)) s.remove(item.id);
  me.equipment = {};
  const act = (line: string) => handle(s, me.id, line, { now: NOW, realNow: NOW });
  const run = (line: string) => {
    const out = act(line);
    expect(out.host.some(h => h.type === "gm"), line).toBe(false);
    return out.messages.map(m => plain(m.text)).join("\n");
  };
  const give = (id: string, qty = 1) => s.give(me, id, NOW, qty);
  return { s, me, act, run, give };
}

describe("everyday crafting", () => {
  it.each(EVERYDAY_RECIPES)("crafts $id from real materials while retaining its tools", recipe => {
    const { s, me, give, run } = setup();
    for (const id of recipe.uses) give(id);
    const tools = (recipe.tools ?? []).map(id => give(id === "blade" ? "knife" : id === "hammer" ? "claw_hammer" : id));
    expect(run(`craft ${recipe.keywords[0]}`)).toContain("You make");
    expect(s.countOf(me.id, recipe.makes)).toBe(1);
    for (const id of new Set(recipe.uses)) expect(s.countOf(me.id, id)).toBe(0);
    for (const tool of tools) expect(s.get(tool.id)).toBe(tool);
  });

  it("leaves materials intact when either a tool or a repeated ingredient is missing", () => {
    const { s, me, give, run } = setup();
    give("fabric_patch", 2); give("sewing_thread", 2);
    const before = JSON.stringify(s.contents(me.id));
    expect(run("craft padded liner")).toContain("you need");
    expect(JSON.stringify(s.contents(me.id))).toBe(before);
    give("fabric_patch");
    const enoughMaterials = JSON.stringify(s.contents(me.id));
    expect(run("craft padded liner")).toMatch(/sewing|need/);
    expect(JSON.stringify(s.contents(me.id))).toBe(enoughMaterials);
  });

  it("uses the crafted mallet to build a planter without consuming the tool", () => {
    const { s, me, give, run } = setup();
    give("knife"); give("firewood"); give("plank"); give("fasteners");
    run("craft mallet");
    const mallet = s.contents(me.id).find(i => i.template === "carpenters_mallet")!;
    give("plank", 2); give("nails");
    expect(run("craft planter")).toContain("You make");
    expect(s.here().some(i => i.template === "planter")).toBe(true);
    expect(s.get(mallet.id)).toBe(mallet);
  });

  it.each([
    ["boxcar", "pocket_prybar", "open crates", "crates", "open"],
    ["i_motel", "hand_trowel", "dig camp", "enc_camp_stash", "done"],
  ])("uses the new tool on real scenery in %s", (area, tool, command, key, value) => {
    const { s, give, run } = setup(area);
    s.scene.enc_camp_clue = "done";
    give(tool!);
    run(command!);
    expect(s.scene[key!]).toBe(value);
  });
});

describe("everyday clothes and carrying gear", () => {
  it("layers the new clothes in their proper slots with the existing cold-protection cap", () => {
    const { s, me, give, run } = setup();
    const clothes = Object.keys(EVERYDAY_CLOTHING).map(id => give(id));
    expect(coldProtection(s, me)).toBe(0);
    for (const item of clothes) {
      expect(run(`wear #${item.id}`)).toContain("You put on");
      expect(me.equipment!.gear![item.wearable!.slot]).toBe(item.id);
    }
    expect(coldProtection(s, me)).toBe(0.9);
    give("winter_parka");
    expect(run("wear winter parka")).toContain("already wearing");
    for (const item of clothes) run(`remove #${item.id}`);
    expect(coldProtection(s, me)).toBe(0);
  });

  it.each([
    ["forager_satchel", "canned_lentils", "pipe"],
    ["medical_roll", "bandage", "canned_lentils"],
    ["makers_roll", "hand_trowel", "canned_lentils"],
  ])("%s enforces its storage rules and grants capacity only while worn", (bagId, fits, refused) => {
    const { s, me, give, run } = setup();
    const base = s.capacity(me), bag = give(bagId!), accepted = give(fits!), rejected = give(refused!);
    expect(s.capacity(me)).toBe(base);
    run(`wear #${bag.id}`);
    expect(s.capacity(me)).toBe(base + bag.wearable!.carry);
    run(`put #${accepted.id} in #${bag.id}`);
    expect(accepted.loc.in).toBe(bag.id);
    expect(run(`put #${rejected.id} in #${bag.id}`)).toContain("only takes");
    expect(rejected.loc.in).toBe(me.id);
    const loaded = new AreaState(s.area, s.config);
    const player = loaded.receive(JSON.parse(JSON.stringify(s.extract(me.id))))!;
    expect(loaded.get(accepted.id)!.loc.in).toBe(bag.id);
    expect(loaded.capacity(player)).toBe(base + bag.wearable!.carry);
  });

  it("keeps food and dressings usable from worn specialized bags", () => {
    const { s, me, give, run } = setup();
    give("forager_satchel"); give("medical_roll"); give("canned_lentils"); give("bandage");
    run("wear forager satchel"); run("wear medical roll");
    run("put lentils in forager satchel"); run("put bandage in medical roll");
    me.needs!.hunger = 80; me.stats!.hp = 5;
    expect(run("eat lentils")).toContain("You eat");
    expect(me.needs!.hunger).toBe(48);
    expect(run("bandage me")).toContain("You bandage");
    expect(me.stats!.hp).toBeGreaterThan(5);
    expect(s.countOf(me.id, "canned_lentils")).toBe(0);
    expect(s.countOf(me.id, "bandage")).toBe(0);
  });
});

describe("everyday catalog availability", () => {
  it("makes every addition obtainable, with valid recipe references and distinct recipe IDs", () => {
    const finds = Object.values(FIND_TABLES).flatMap(t => [...t.easy, ...t.medium, ...t.hard]);
    for (const id of Object.keys(EVERYDAY_ITEMS)) {
      expect(TEMPLATES[id], id).toBeDefined();
      if (CAMP_MEALS[id]) expect(EVERYDAY_MEALS.some(r => r.makes === id), id).toBe(true);
      else expect(finds, id).toContain(id);
    }
    for (const r of [...EVERYDAY_RECIPES, ...EVERYDAY_MEALS]) {
      for (const id of [...r.uses, r.makes]) expect(TEMPLATES[id]?.item, `${r.id}: ${id}`).toBeDefined();
    }
    expect(new Set(RECIPES.map(r => r.id)).size).toBe(RECIPES.length);
  });

  it.each([false, true])("upgrades saved wandering traders once, with starter=%s, preserving sold-out stock", starter => {
    const { s } = setup(); s.area.starter = starter;
    const trader = s.spawn("scavenger", { area: s.area.id }, NOW);
    trader.attrs = { sells: ["rope", "canned_lentils", "book"], stock: { rope: 0, canned_lentils: 0 }, stockAt: NOW,
      starterStockV1: starter, pantryStockV1: true, refreshmentStockV1: true, beerSelectionV1: true, fieldStockV1: true, fieldStockV2: true, hygieneStockV1: true,
      firearmsStockV1: true, firearmsStockV2: true, tackleStockV1: true, packStockV1: true, expeditionStockV1: true, usefulStockV1: true, preservationStockV1: true, quietStockV1: true, opticStockV1: true, opticStockV2: true, timepieceStockV1: true, instrumentStockV1: true, homesteadStockV1: true, homesteadStockV2: true, apothecaryStockV1: true, orchardStockV1: true, reedbankStockV1: true, outfittingStockV1: true, workshopStockV1: true, workshopStockV2: true, energyRefreshmentStockV1: true, energySnackStockV1: true, constructionStockV1: true };
    restock(s, trader, NOW);
    expect(trader.attrs.sells).toEqual([...new Set(["rope", "canned_lentils", "book", ...(starter ? EVERYDAY_STARTER_STOCK : EVERYDAY_STOCK)])]);
    expect(trader.attrs.stock).toEqual({ rope: 0, canned_lentils: 0 });
    const before = JSON.stringify(trader.attrs);
    restock(s, trader, NOW);
    expect(JSON.stringify(trader.attrs)).toBe(before);
  });

  it.each(Object.keys(EVERYDAY_SPECIALIST_STOCK))("adds wares to saved %s and sells them without resetting other stock", id => {
    const { s, me, give, run } = setup();
    const trader = s.spawn(id, { area: s.area.id }, NOW), ware = EVERYDAY_SPECIALIST_STOCK[id]![0]!;
    trader.attrs = { ...trader.attrs, beerSelectionV1: true, firearmsStockV2: true, tackleStockV1: true, packStockV1: true, homesteadStockV1: true, opticStockV1: true, opticStockV2: true, timepieceStockV1: true, homesteadStockV2: true, apothecaryStockV1: true, orchardStockV1: true, reedbankStockV1: true, outfittingStockV1: true, workshopStockV1: true, workshopStockV2: true, energyRefreshmentStockV1: true, energySnackStockV1: true, constructionStockV1: true, sells: ["rope", "book"], stock: { rope: 0 }, stockAt: NOW };
    restock(s, trader, NOW); restock(s, trader, NOW);
    expect(trader.attrs.sells).toEqual([...new Set(["rope", "book", ...EVERYDAY_SPECIALIST_STOCK[id]!])]);
    expect(trader.attrs.stock).toEqual({ rope: 0 });
    give("dollars", 1000);
    const before = stockOf(s, trader, ware);
    expect(run(`buy ${TEMPLATES[ware]!.name} with cash`)).toContain("You buy");
    expect(s.countOf(me.id, ware)).toBe(1);
    expect(stockOf(s, trader, ware)).toBe(before - 1);
  });

  it("keeps fresh starting shops modest while exposing all added pantry foods", () => {
    const { s } = setup("camp_square");
    const trader = s.here().find(e => e.template === "scavenger")!;
    restock(s, trader, NOW);
    expect(trader.attrs!.sells).toEqual(expect.arrayContaining(Object.keys(PANTRY_ADDITIONS)));
    expect(trader.attrs!.sells).not.toContain("padded_liner");
    expect(trader.attrs!.sells).not.toContain("makers_roll");
  });

  it("cooks new meals by ingredient names and offers them through the cook's paid service", () => {
    const { s, me, give, run } = setup();
    give("canned_chickpeas"); give("canned_tomatoes"); give("cooking_fat");
    expect(run("cook chickpeas and canned tomatoes")).toContain("2 servings");
    expect(s.countOf(me.id, "chickpea_skillet")).toBe(2);
    s.spawn("camp_cook", { area: s.area.id }, NOW);
    give("canned_lentils"); give("potato"); give("water_bottle"); give("dollars", 1000);
    expect(run("service cook lentil potage with cash")).toContain("completes the work");
    expect(s.countOf(me.id, "lentil_potage")).toBe(2);
    expect(s.countOf(me.id, "canned_lentils")).toBe(0);
  });
});
