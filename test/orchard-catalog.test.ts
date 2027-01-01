import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { restock } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { ORCHARD_COOKING, ORCHARD_ITEMS, ORCHARD_RECIPES, ORCHARD_SPECIALIST_STOCK, ORCHARD_STOCK } from "../src/engine/orchard-catalog";
import { ingredientCount } from "../src/engine/portions";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { getArea } from "../src/world/world";

const NOW = 1020 * HOUR + 12 * HOUR;
function setup() {
  const s = new AreaState(structuredClone(getArea("bh_kitchen")!), withConfig(), scripted([20]));
  initArea(s, NOW);
  const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const e of s.contents(me.id)) s.remove(e.id);
  me.needs = { hunger: 80, thirst: 50, energy: 20 };
  const run = (line: string) => {
    const out = handle(s, me.id, line, { now: NOW, realNow: NOW });
    expect(out.host.some(h => h.type === "gm"), line).toBe(false);
    return out.messages.map(m => plain(m.text)).join("\n");
  };
  return { s, me, run, give: (id: string, qty = 1) => s.give(me, id, NOW, qty) };
}

describe("orchard supplies and recipes", () => {
  it.each(ORCHARD_COOKING)("cooks $id from the listed portions, then eats one serving", r => {
    const { s, me, give, run } = setup();
    for (const id of r.uses) give(id);
    const before = new Map([...new Set(r.uses)].map(id => [id, ingredientCount(s, me, id)]));
    const result = run(`cook ${r.keywords[0]}`);
    expect(result).toContain("You cook");
    const meals = s.held(me.id).filter(e => e.template === r.makes);
    expect(meals).toHaveLength(r.servings);
    for (const [id, count] of before) expect(ingredientCount(s, me, id)).toBe(count - r.uses.filter(x => x === id).length);
    const jar = meals[0]!;
    if (jar.portions) {
      expect(result).toContain("1 jar (4 servings)");
      expect(run("cook recipes")).toContain("1 jar (4 servings)");
    }
    expect(run(`eat #${jar.id}`)).toContain("You eat");
    if (jar.portions) expect(jar.portions.remaining).toBe(3);
    else expect(s.get(jar.id)).toBeUndefined();
    expect(me.needs!.hunger).toBeLessThan(80);
  });

  it.each(ORCHARD_RECIPES)("crafts $id and keeps the required tools", r => {
    const { s, me, give, run } = setup();
    const toolIds = (r.tools ?? []).map(id => ({ blade: "knife", hammer: "claw_hammer" } as Record<string, string>)[id] ?? id);
    for (const id of r.uses) give(id);
    for (const id of toolIds) give(id);
    expect(run(`craft ${r.keywords[0]}`)).toContain("You make");
    expect(s.countOf(me.id, r.makes)).toBe(1);
    for (const id of toolIds) expect(s.countOf(me.id, id)).toBe(1);
    const made = s.held(me.id).find(e => e.template === r.makes)!;
    if (made.wearable) {
      expect(run(`wear #${made.id}`)).toContain("You put on");
      expect(me.equipment!.gear![made.wearable.slot]).toBe(made.id);
    }
  });

  it("preserves ingredients when a preserve lacks jars or a fire", () => {
    const { s, me, give, run } = setup();
    give("orchard_apple", 2); const honey = give("honey"); give("water_bottle");
    expect(run("cook apple butter")).toContain("No ingredients used");
    expect(ingredientCount(s, me, "orchard_apple")).toBe(2); expect(honey.portions!.remaining).toBe(6);
    give("glass_jar"); s.area.tags = ["lit"];
    expect(run("cook apple butter")).toContain("fire");
    expect(ingredientCount(s, me, "orchard_apple")).toBe(2); expect(honey.portions!.remaining).toBe(6);
  });

  it("uses a worn gathering basket's contents for cooking and retains partial jars through travel", () => {
    const { s, me, give, run } = setup();
    const basket = give("gathering_basket"); run("wear gathering basket");
    for (const id of ORCHARD_COOKING[0]!.uses) s.spawn(id, { in: basket.id }, NOW);
    run("cook apple butter"); run("eat apple butter"); run("stow apple butter");
    const jar = s.contents(basket.id).find(e => e.template === "apple_butter")!;
    expect(jar.portions!.remaining).toBe(3);
    const dest = setup().s, moved = dest.receive(JSON.parse(JSON.stringify(s.extract(me.id))))!;
    expect(dest.get(jar.id)!.portions!.remaining).toBe(3);
    expect(dest.held(moved.id).some(e => e.id === jar.id)).toBe(true);
  });

  it("describes and delivers a four-serving jar through a paid cooking service", () => {
    const { s, me, give, run } = setup();
    for (const id of ORCHARD_COOKING[0]!.uses) give(id);
    give("dollars", 1000);
    expect(run("service cook apple butter with cash")).toContain("1 jar (4 servings)");
    expect(s.held(me.id).find(e => e.template === "apple_butter")!.portions!.remaining).toBe(4);
  });

  it("keeps unique catalog identities and exposes every addition through a shop", () => {
    expect(TEMPLATES.apple_porridge!.desc).toContain("dried apple rings");
    expect(TEMPLATES.fresh_apple_porridge).not.toBe(TEMPLATES.apple_porridge);
    for (const [id, template] of Object.entries(ORCHARD_ITEMS)) {
      expect(TEMPLATES[id]).toBe(template);
      expect(Object.values(TEMPLATES).some(t => (t.attrs?.sells as string[] | undefined)?.includes(id)), id).toBe(true);
    }
  });

  it.each(["scavenger", ...Object.keys(ORCHARD_SPECIALIST_STOCK)])("migrates saved %s wares once without replenishing sold-out stock", id => {
    const { s } = setup();
    s.area.starter = false;
    const trader = s.spawn(id, { area: s.area.id }, NOW);
    const additions = id === "scavenger" ? ORCHARD_STOCK : ORCHARD_SPECIALIST_STOCK[id]!;
    trader.attrs = { sells: ["rope", "book"], stock: { rope: 0 }, stockAt: NOW,
      pantryStockV1: true, refreshmentStockV1: true, beerSelectionV1: true, fieldStockV1: true, fieldStockV2: true, hygieneStockV1: true, firearmsStockV1: true, firearmsStockV2: true, tackleStockV1: true, packStockV1: true,
      expeditionStockV1: true, usefulStockV1: true, preservationStockV1: true, quietStockV1: true, opticStockV1: true, opticStockV2: true, timepieceStockV1: true, instrumentStockV1: true, everydayStockV1: true, homesteadStockV1: true, homesteadStockV2: true, apothecaryStockV1: true, reedbankStockV1: true, outfittingStockV1: true, workshopStockV1: true, workshopStockV2: true, energyRefreshmentStockV1: true, energySnackStockV1: true, constructionStockV1: true };
    restock(s, trader, NOW);
    expect(trader.attrs.sells).toEqual(["rope", "book", ...additions]);
    expect(trader.attrs.stock).toEqual({ rope: 0 });
    const once = JSON.stringify(trader.attrs); restock(s, trader, NOW);
    expect(JSON.stringify(trader.attrs)).toBe(once);
  });
});
