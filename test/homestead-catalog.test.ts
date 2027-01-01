import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { COOKING_RECIPES, RECIPES, TEMPLATES } from "../src/engine/content";
import { restock, stockOf } from "../src/engine/economy";
import { handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { CAMP_BEDDING, CAMP_COOKWARE, GARDEN_CROPS, GARDEN_MEALS, HOMESTEAD_ITEMS, HOMESTEAD_RECIPES, HOMESTEAD_SPECIALIST_STOCK, HOMESTEAD_STOCK, WRITING_TOOLS } from "../src/engine/homestead-catalog";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { FIND_TABLES } from "../src/engine/scavenge";
import { advanceEntity } from "../src/engine/sim";
import { AreaState, Out } from "../src/engine/state";
import { CROPS, CROP_DETAILS } from "../src/engine/useful-gear";
import { getArea } from "../src/world/world";

const NOW = 1008 * HOUR + 12 * HOUR;
function setup() {
  let s = new AreaState({ id: "garden", name: "Garden", desc: "A quiet garden.", region: "r", outdoor: true, safe: true, exits: [], tags: ["lit", "fire"] },
    withConfig({ minds: { enabled: false }, idle: { afterMinutes: 120 }, money: { dailyDrift: 0 } }), scripted([20]));
  s.weather = { condition: "clear", tempC: 18, windKph: 0, source: "test" };
  initArea(s, NOW);
  const player = newPlayer(s, "Ash", NOW); login(s, player.id, NOW);
  for (const item of s.contents(player.id)) s.remove(item.id);
  let now = NOW;
  const me = () => s.get(player.id)!;
  const run = (line: string) => {
    const out = handle(s, player.id, line, { now, realNow: now });
    expect(out.host.some(h => h.type === "gm"), line).toBe(false);
    return out.messages.map(m => plain(m.text)).join("\n");
  };
  return {
    get s() { return s; }, get me() { return me(); }, run,
    give: (id: string, qty = 1) => s.give(me(), id, now, qty),
    has: (id: string) => s.countOf(player.id, id),
    wait: (hours: number) => { now += hours * HOUR; me().updatedAt = now - HOUR; tick(s, now, now); },
    reload: () => {
      const loaded = new AreaState(s.area, s.config, scripted([20]));
      loaded.loadMeta(JSON.parse(JSON.stringify(s.meta())));
      for (const e of s.entities.values()) loaded.entities.set(e.id, JSON.parse(JSON.stringify(e)));
      loaded.weather = s.weather; s = loaded;
    },
  };
}

describe("garden crops", () => {
  it.each(Object.keys(CROPS))("describes %s at each growth stage and retains the description through a save", seed => {
    const g = setup(), box = g.s.spawn("planter", { area: g.s.area.id }, NOW);
    g.give(seed); g.run(`plant ${TEMPLATES[seed]!.keywords[0]}`);
    expect(box.desc).toContain("Nothing shows yet");
    g.wait(14);
    expect(box.desc).toContain(CROP_DETAILS[seed]!.sprouting);
    expect(box.desc).toContain("The soil is dry");
    g.wait(24);
    expect(box.desc).toContain(CROP_DETAILS[seed]!.growing);
    g.reload();
    expect(g.s.get(box.id)!.desc).toContain(CROP_DETAILS[seed]!.growing);
    g.wait(22);
    expect(g.s.get(box.id)!.desc).toContain(CROP_DETAILS[seed]!.ripe);
    expect(g.s.get(box.id)!.desc).toContain("ready to pick");
    g.run(`harvest ${CROPS[seed]!.words[0]}`);
    expect(g.s.get(box.id)!.desc).toContain("Nothing's planted");
  });

  it("puts seeds into the specified planter while keeping storage commands separate", () => {
    const g = setup();
    const first = g.s.spawn("planter", { area: g.s.area.id }, NOW);
    const second = g.s.spawn("planter", { area: g.s.area.id }, NOW);
    g.give("carrot_seeds");
    expect(g.run(`put carrot seeds in #${second.id}`)).toContain("knuckle deep");
    expect(first.attrs!.crop).toBeUndefined();
    expect(second.attrs!.crop).toMatchObject({ seed: "carrot_seeds" });
  });
  it.each(Object.entries(GARDEN_CROPS))("grows %s through watering, saving, harvesting, eating, and replanting", (seed, crop) => {
    const g = setup();
    const box = g.s.spawn("planter", { area: g.s.area.id }, NOW);
    g.give(seed); g.give("murky_water", 2);
    expect(g.run(`plant ${TEMPLATES[seed]!.keywords[0]}`)).toContain("knuckle deep");
    expect(g.has(seed)).toBe(0);
    expect(g.run(`harvest ${crop.words[0]}`)).toContain("isn't ready");
    expect(g.run(`water ${crop.words[0]}`)).toContain("earth drinks");
    g.wait(12);
    g.run(`water ${crop.words[0]}`);
    g.reload();
    expect(g.s.get(box.id)!.attrs!.crop).toMatchObject({ seed, tended: 2 });
    g.wait(26);
    expect(g.s.get(box.id)!.desc).toContain(`The ${crop.plant} are ready to pick`);
    g.s.rng.next = () => 0;
    expect(g.run(`harvest ${crop.words[0]}`)).toContain("5 good ones");
    expect(g.has(crop.template)).toBe(5);
    expect(g.has(seed)).toBe(1);
    expect(g.s.get(box.id)!.attrs!.crop).toBeUndefined();
    g.me.needs!.hunger = 80;
    expect(g.run(`eat ${TEMPLATES[crop.template]!.keywords[0]}`)).toContain("You eat");
    expect(g.me.needs!.hunger).toBe(80 - TEMPLATES[crop.template]!.food!.nutrition);
    expect(g.has(crop.template)).toBe(4);
    expect(g.run(`plant ${TEMPLATES[seed]!.keywords[0]}`)).toContain("knuckle deep");
  });

  it("keeps seeds usable in a forager's satchel and crops private until abandoned", () => {
    const g = setup();
    g.s.spawn("planter", { area: g.s.area.id }, NOW);
    g.give("forager_satchel"); const seeds = g.give("carrot_seeds");
    g.run("wear forager satchel"); g.run("put carrot seeds in forager satchel");
    expect(seeds.loc.in).not.toBe(g.me.id);
    expect(g.run("plant carrots")).toContain("knuckle deep");
    g.wait(61);
    const guest = newPlayer(g.s, "Bo", NOW + 61 * HOUR); login(g.s, guest.id, NOW + 61 * HOUR);
    const out = handle(g.s, guest.id, "harvest carrots", { now: NOW + 61 * HOUR, realNow: NOW + 61 * HOUR });
    expect(out.messages.map(m => plain(m.text)).join("\n")).toContain("their supper");
    expect(g.s.countOf(guest.id, "carrot")).toBe(0);
    expect(g.run("harvest carrots")).toContain("3 good ones");
  });
});

describe("homestead equipment", () => {
  it.each(HOMESTEAD_RECIPES)("crafts $id and keeps its tools", recipe => {
    const g = setup();
    for (const id of recipe.uses) g.give(id);
    const tools = (recipe.tools ?? []).map(id => g.give(id === "hammer" ? "claw_hammer" : id === "blade" ? "knife" : id));
    expect(g.run(`craft ${recipe.keywords[0]}`)).toContain("You make");
    expect(g.has(recipe.makes)).toBe(1);
    for (const id of new Set(recipe.uses)) expect(g.has(id)).toBe(0);
    for (const tool of tools) expect(g.s.get(tool.id)).toBe(tool);
  });

  it.each(Object.keys(CAMP_COOKWARE))("boils with %s, including from the ground and the purify fallback", id => {
    const g = setup(), vessel = g.give(id);
    g.give("murky_water", 2);
    g.s.area.tags = ["lit"];
    expect(g.run("boil water")).toContain("no fire");
    expect(g.has("murky_water")).toBe(2);
    g.s.area.tags.push("fire");
    expect(g.run("boil water")).toContain("rolling boil");
    expect(g.has("water_bottle")).toBe(2);
    expect(g.s.get(vessel.id)).toBe(vessel);
    g.run(`drop #${vessel.id}`); g.give("murky_water");
    expect(g.run("purify water")).toContain("rolling boil");
    expect(g.has("water_bottle")).toBe(3);
    expect(vessel.loc.area).toBe(g.s.area.id);
  });

  it("does not treat a stove alone as a vessel for boiling", () => {
    const g = setup(); g.give("camp_stove"); g.give("murky_water");
    expect(g.run("boil water")).toContain("nothing to boil it in");
    expect(g.has("murky_water")).toBe(1);
  });

  it.each(Object.keys(CAMP_BEDDING))("%s improves resting recovery without stacking bedding", id => {
    const recovery = (items: string[]) => {
      const g = setup(); items.forEach(i => g.give(i));
      g.run("rest"); g.me.needs!.energy = 0;
      advanceEntity(g.s, g.me, NOW + HOUR, new Out());
      return g.me.needs!.energy!;
    };
    expect(recovery([id])).toBeGreaterThan(recovery([]));
    expect(recovery([id, "sleeping_bag"])).toBe(recovery(["sleeping_bag"]));
  });

  it.each(Object.keys(WRITING_TOOLS))("writes readable notes and graffiti with %s, using durability", id => {
    const g = setup(), pen = g.give(id); g.give("paper");
    expect(g.run("write meet at the garden")).toContain("You write a note");
    expect(g.has("paper")).toBe(0);
    expect(g.run("read note")).toContain("meet at the garden");
    expect(g.run("write SAVE THE SEEDS on the wall")).toContain("SAVE THE SEEDS");
    expect(g.s.writings[0]!.text).toBe("SAVE THE SEEDS");
    expect(pen.attrs!.worn).toBe(2);
  });
});

describe("homestead availability", () => {
  it("connects each item to a shop and a harvest, recipe, or search table", () => {
    const wares = [...HOMESTEAD_STOCK, ...Object.values(HOMESTEAD_SPECIALIST_STOCK).flat()];
    const sources = [...Object.values(FIND_TABLES).flatMap(t => [...t.easy, ...t.medium, ...t.hard]),
      ...Object.values(GARDEN_CROPS).map(c => c.template), ...GARDEN_MEALS.map(r => r.makes)];
    for (const id of Object.keys(HOMESTEAD_ITEMS)) {
      expect(TEMPLATES[id], id).toBeDefined();
      expect(wares, id).toContain(id); expect(sources, id).toContain(id);
    }
    for (const r of [...HOMESTEAD_RECIPES, ...GARDEN_MEALS]) {
      for (const id of [...r.uses, r.makes]) expect(TEMPLATES[id]?.item, `${r.id}: ${id}`).toBeDefined();
    }
    expect(new Set(RECIPES.map(r => r.id)).size).toBe(RECIPES.length);
    expect(new Set(COOKING_RECIPES.map(r => r.id)).size).toBe(COOKING_RECIPES.length);
  });

  it.each(Object.entries({ scavenger: HOMESTEAD_STOCK, ...HOMESTEAD_SPECIALIST_STOCK }))(
    "adds %s wares once to saved merchants while preserving exhausted stock and custom goods", (id, additions) => {
      const g = setup(), trader = g.s.spawn(id, { area: g.s.area.id }, NOW);
      expect(trader.attrs!.sells).toEqual(expect.arrayContaining(additions));
      const ware = additions[0]!;
      trader.attrs = { ...trader.attrs, sells: ["rope", "book"], stock: { rope: 0, [ware]: 0 }, stockAt: NOW,
        pantryStockV1: true, refreshmentStockV1: true, beerSelectionV1: true, fieldStockV1: true, fieldStockV2: true, hygieneStockV1: true, firearmsStockV1: true, firearmsStockV2: true, tackleStockV1: true, packStockV1: true,
        expeditionStockV1: true, usefulStockV1: true, preservationStockV1: true, quietStockV1: true, opticStockV1: true, opticStockV2: true, timepieceStockV1: true, instrumentStockV1: true, everydayStockV1: true, homesteadStockV1: true, apothecaryStockV1: true, orchardStockV1: true, reedbankStockV1: true, outfittingStockV1: true, workshopStockV1: true, workshopStockV2: true, energyRefreshmentStockV1: true, energySnackStockV1: true, constructionStockV1: true };
      restock(g.s, trader, NOW);
      expect(trader.attrs.homesteadStockV2).toBe(true);
      expect(trader.attrs.sells).toEqual([...new Set(["rope", "book", ...additions])]);
      expect(trader.attrs.stock).toEqual({ rope: 0, [ware]: 0 });
      const before = JSON.stringify(trader.attrs);
      restock(g.s, trader, NOW);
      expect(JSON.stringify(trader.attrs)).toBe(before);
      g.give("dollars", 1000);
      const buyable = additions[1]!;
      const stock = stockOf(g.s, trader, buyable);
      expect(g.run(`buy ${TEMPLATES[buyable]!.name} with cash`)).toContain("You buy");
      expect(g.has(buyable)).toBe(1);
      expect(stockOf(g.s, trader, buyable)).toBe(stock - 1);
    });

  it("keeps this expansion out of starter wandering shops", () => {
    const g = setup(); Object.assign(g.s.area, structuredClone(getArea("camp_square")!));
    const trader = g.s.spawn("scavenger", { area: g.s.area.id }, NOW);
    restock(g.s, trader, NOW);
    for (const id of HOMESTEAD_STOCK) expect(trader.attrs!.sells).not.toContain(id);
  });

  it("prepares a garden meal through the caravan cook's service", () => {
    const g = setup(); g.s.spawn("camp_cook", { area: g.s.area.id }, NOW);
    for (const id of GARDEN_MEALS[0]!.uses) g.give(id);
    g.give("dollars", 1000);
    expect(g.run("service cook root vegetable stew with cash")).toContain("completes the work");
    expect(g.has("root_vegetable_stew")).toBe(2);
    for (const id of GARDEN_MEALS[0]!.uses) expect(g.has(id)).toBe(0);
  });
});
