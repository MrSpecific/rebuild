import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { RECIPES, TEMPLATES } from "../src/engine/content";
import { restock, stockOf } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { PACK_ITEMS, PACK_RECIPES, PACK_SPECIALIST_STOCK, PACK_STARTER_STOCK, PACK_STOCK, registerPackShops } from "../src/engine/pack-catalog";
import { applyQuality, QUALITY } from "../src/engine/quality";
import { scripted } from "../src/engine/rng";
import { FIND_TABLES } from "../src/engine/scavenge";
import { AreaState } from "../src/engine/state";
import { allAreas } from "../src/world/world";

const NOW = 1020 * HOUR;
function setup(starter = false) {
  const s = new AreaState({ id: "shop", name: "Shop", desc: "A shop.", region: "r", outdoor: false, safe: true, tags: ["lit"], exits: [], starter }, withConfig({ minds: { enabled: false } }), scripted([20]));
  initArea(s, NOW);
  const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const item of s.contents(me.id)) s.remove(item.id);
  me.equipment = {};
  const run = (cmd: string) => handle(s, me.id, cmd, { now: NOW, realNow: NOW }).messages.map(m => plain(m.text)).join("\n");
  const give = (id: string, qty = 1) => s.give(me, id, NOW, qty);
  return { s, me, run, give };
}

describe("carrying equipment choices", () => {
  it.each(PACK_STOCK)("%s adds capacity only while worn, and grades without changing its template", id => {
    const { s, me, run, give } = setup();
    const template = structuredClone(TEMPLATES[id]!);
    const base = s.capacity(me), bag = give(id);
    expect(s.capacity(me)).toBe(base);
    expect(run(`wear #${bag.id}`)).toContain("You put on");
    expect(s.capacity(me)).toBe(base + template.wearable!.carry);
    run(`remove #${bag.id}`);
    expect(s.capacity(me)).toBe(base);
    applyQuality(bag, "superior", 8, "search");
    run(`wear #${bag.id}`);
    expect(s.capacity(me)).toBe(base + Math.ceil(template.wearable!.carry * QUALITY.superior.scale));
    expect(bag.container!.capacity).toBe(Math.ceil(template.container!.capacity * QUALITY.superior.scale));
    expect(run(`inspect #${bag.id}`)).toContain(`+${bag.wearable!.carry} carrying capacity while worn`);
    expect(TEMPLATES[id]).toEqual(template);
    const dest = new AreaState(s.area, s.config);
    const saved = dest.receive(JSON.parse(JSON.stringify(s.extract(me.id))))!;
    expect(dest.capacity(saved)).toBe(base + bag.wearable!.carry);
    expect(dest.get(bag.id)!.quality?.tier).toBe("superior");
  });

  it("offers meaningful weight and price tradeoffs and stacks only different equipment slots", () => {
    const light = TEMPLATES.ultralight_pack!, big = TEMPLATES.portage_pack!;
    expect(light.item!.weight).toBeLessThan(big.item!.weight);
    expect(light.item!.value).toBeGreaterThan(big.item!.value);
    expect(light.wearable!.carry).toBeLessThan(big.wearable!.carry);
    const { s, me, give, run } = setup(), base = s.capacity(me);
    const worn = ["commuter_pack", "courier_bag", "lumbar_pack", "salvagers_vest"].map(id => give(id));
    for (const bag of worn) run(`wear #${bag.id}`);
    expect(s.capacity(me)).toBe(base + worn.reduce((sum, bag) => sum + bag.wearable!.carry, 0));
    const spare = give("expedition_framepack");
    expect(run(`wear #${spare.id}`)).toContain("already wearing");
    expect(me.equipment!.gear!.back).toBe(worn[0]!.id);
    expect(run(`put #${spare.id} in #${worn[1]!.id}`)).toContain("wear it instead");
  });

  it("enforces specialist contents and keeps medical supplies usable from the worn haversack", () => {
    const { s, me, give, run } = setup();
    const bag = give("medical_haversack"), bandage = give("bandage"), food = give("canned_food");
    run(`wear #${bag.id}`);
    run(`put #${bandage.id} in #${bag.id}`);
    expect(bandage.loc.in).toBe(bag.id);
    expect(run(`put #${food.id} in #${bag.id}`)).toContain("only takes medical");
    expect(food.loc.in).toBe(me.id);
    me.stats!.hp = 5;
    expect(run("bandage me")).toContain("You bandage");
    expect(me.stats!.hp).toBeGreaterThan(5);
    const pouch = give("zip_hip_pouch"), heavy = give("crowbar");
    expect(run(`put #${heavy.id} in #${pouch.id}`)).toContain("only takes small");
  });

  it("checks actual storage capacity and preserves loaded contents across saves", () => {
    const { s, me, give, run } = setup();
    const bag = give("patched_daypack"), first = give("knife"), excess = give("crowbar");
    // Two distinct nonstacked test loads exercise the container boundary exactly.
    first.item!.weight = bag.container!.capacity; excess.item!.weight = 1;
    run(`wear #${bag.id}`);
    run(`put #${first.id} in #${bag.id}`);
    expect(first.loc.in).toBe(bag.id);
    run(`put #${excess.id} in #${bag.id}`);
    expect(excess.loc.in).toBe(me.id);
    const dest = new AreaState(s.area, s.config);
    dest.receive(JSON.parse(JSON.stringify(s.extract(me.id))));
    expect(dest.get(first.id)!.loc.in).toBe(bag.id);
    expect(dest.carried(bag.id)).toBe(bag.container!.capacity);
  });

  it.each(PACK_RECIPES)("crafts $id with its ingredients and keeps its tools", recipe => {
    const { s, me, give, run } = setup();
    for (const id of recipe.uses) give(id);
    const tool = give(recipe.tools![0] === "blade" ? "knife" : recipe.tools![0]!);
    expect(run(`craft ${recipe.keywords[0]}`)).toContain("You make");
    expect(s.countOf(me.id, recipe.makes)).toBe(1);
    for (const id of new Set(recipe.uses)) expect(s.countOf(me.id, id)).toBe(0);
    expect(s.get(tool.id)).toBeDefined();
    expect(RECIPES.filter(r => r.id === recipe.id)).toHaveLength(1);
  });
});

describe("pack availability", () => {
  it("makes every addition findable and purchasable from a specialist", () => {
    const finds = Object.values(FIND_TABLES).flatMap(t => [...t.easy, ...t.medium, ...t.hard]);
    const stock = Object.values(PACK_SPECIALIST_STOCK);
    expect(new Set(stock.map(ids => [...ids].sort().join(","))).size).toBe(stock.length);
    for (const id of Object.keys(PACK_ITEMS)) {
      expect(finds).toContain(id);
      expect(stock.some(ids => ids.includes(id)), id).toBe(true);
    }
  });

  it.each(Object.entries(PACK_SPECIALIST_STOCK))("stocks %s and upgrades saved stock without replenishing it", (id, wares) => {
    const { s, give, run, me } = setup();
    expect(allAreas().some(a => a.spawns?.some(spawn => spawn.template === id)), id).toBe(true);
    const trader = s.spawn(id, { area: s.area.id }, NOW);
    expect(trader.attrs!.sells).toEqual(expect.arrayContaining(wares));
    restock(s, trader, NOW); // Finish older independent catalog migrations.
    trader.attrs!.sells = ["rope", wares[0]!];
    trader.attrs!.stock = { rope: 0, [wares[0]!]: 0 };
    delete trader.attrs!.packStockV1;
    restock(s, trader, NOW);
    expect(trader.attrs!.sells).toEqual(["rope", ...wares]);
    expect(stockOf(s, trader, wares[0]!)).toBe(0);
    const before = JSON.stringify(trader.attrs);
    restock(s, trader, NOW);
    expect(JSON.stringify(trader.attrs)).toBe(before);
    give("dollars", 1000);
    expect(run(`buy ${TEMPLATES[wares[1]!]!.keywords[0]} with cash`)).toContain("You buy");
    expect(s.countOf(me.id, wares[1]!)).toBe(1);
    expect(stockOf(s, trader, wares[1]!)).toBe(s.config.trade.stockTarget - 1);
  });

  it.each([false, true])("updates saved wandering shops, starter=%s, with a bounded selection", starter => {
    const { s } = setup(starter), trader = s.spawn("scavenger", { area: s.area.id }, NOW);
    restock(s, trader, NOW);
    trader.attrs!.sells = ["rope"];
    trader.attrs!.stock = { rope: 0, commuter_pack: 0 };
    delete trader.attrs!.packStockV1;
    restock(s, trader, NOW);
    expect(trader.attrs!.sells).toEqual(["rope", ...(starter ? PACK_STARTER_STOCK : PACK_STOCK)]);
    expect(stockOf(s, trader, "commuter_pack")).toBe(0);
    const dest = new AreaState(s.area, s.config), saved = dest.add(JSON.parse(JSON.stringify(trader)));
    restock(dest, saved, NOW);
    expect(saved.attrs).toEqual(trader.attrs);
  });

  it("keeps fresh starter shops affordable and shows useful catalog details", () => {
    const { s, run } = setup(true), trader = s.spawn("scavenger", { area: s.area.id }, NOW);
    restock(s, trader, NOW);
    expect(trader.attrs!.sells).toEqual(expect.arrayContaining(PACK_STARTER_STOCK));
    expect(trader.attrs!.sells).not.toContain("expedition_framepack");
    const detail = run("inspect commuter backpack");
    expect(detail).toContain("+16 carrying capacity while worn");
    expect(detail).toContain("22 weight units of storage");
    expect(detail).toContain("Empty weight:");
  });

  it("registers merchants idempotently without changing unrelated vendors", () => {
    const before = JSON.stringify(TEMPLATES.camp_cook);
    const wares = structuredClone(TEMPLATES.river_outfitter!.attrs!.sells);
    registerPackShops(TEMPLATES); registerPackShops(TEMPLATES);
    expect(TEMPLATES.river_outfitter!.attrs!.sells).toEqual(wares);
    expect(JSON.stringify(TEMPLATES.camp_cook)).toBe(before);
  });
});
