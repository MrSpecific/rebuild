import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { restock } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { ingredientCount } from "../src/engine/portions";
import { advanceLamp } from "../src/engine/portable-gear";
import { REEDBANK_COOKING, REEDBANK_ITEMS, REEDBANK_RECIPES, REEDBANK_SPECIALIST_STOCK, REEDBANK_STOCK } from "../src/engine/reedbank-catalog";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { getArea } from "../src/world/world";

const NOW = 1008 * HOUR + 12 * HOUR;
function setup(area = "rb_cookhouse") {
  const s = new AreaState(structuredClone(getArea(area)!), withConfig(), scripted([20]));
  initArea(s, NOW); const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const e of s.contents(me.id)) s.remove(e.id);
  me.needs = { hunger: 80, thirst: 50, energy: 50 };
  const run = (line: string) => {
    const out = handle(s, me.id, line, { now: NOW, realNow: NOW });
    expect(out.host.some(h => h.type === "gm"), line).toBe(false);
    return out.messages.map(m => plain(m.text)).join("\n");
  };
  return { s, me, run, give: (id: string, qty = 1) => s.give(me, id, NOW, qty) };
}

describe("Reedbank catalog", () => {
  it.each(REEDBANK_COOKING)("cooks and eats $id while retaining unused ingredient portions", r => {
    const { s, me, give, run } = setup();
    for (const id of r.uses) give(id);
    const before = new Map([...new Set(r.uses)].map(id => [id, ingredientCount(s, me, id)]));
    expect(run(`cook ${r.keywords[0]}`)).toContain(`${r.servings} servings`);
    expect(s.countOf(me.id, r.makes)).toBe(r.servings);
    for (const [id, count] of before) expect(ingredientCount(s, me, id)).toBe(count - r.uses.filter(x => x === id).length);
    const meal = s.held(me.id).find(e => e.template === r.makes)!;
    expect(run(`eat #${meal.id}`)).toContain("You eat");
    expect(s.get(meal.id)).toBeUndefined(); expect(me.needs!.hunger).toBeLessThan(80);
  });

  it.each(REEDBANK_RECIPES)("crafts $id with retained tools and usable equipment", r => {
    const { s, me, give, run } = setup();
    const tools = (r.tools ?? []).map(id => ({ blade: "knife", hammer: "claw_hammer" } as Record<string, string>)[id] ?? id);
    for (const id of r.uses) give(id); for (const id of tools) give(id);
    expect(run(`craft ${r.keywords[0]}`)).toContain("You make");
    const made = s.held(me.id).find(e => e.template === r.makes)!;
    expect(made).toBeDefined(); for (const id of tools) expect(s.countOf(me.id, id)).toBe(1);
    if (made.wearable) {
      expect(run(`wear #${made.id}`)).toContain("You put on");
      expect(me.equipment!.gear![made.wearable.slot]).toBe(made.id);
    }
  });

  it("leaves materials untouched when a required tool or cooking ingredient is missing", () => {
    const { s, me, give, run } = setup();
    give("metal_plate"); give("leather_strip");
    expect(run("craft marlinspike")).toContain("hammer");
    expect(s.countOf(me.id, "metal_plate")).toBe(1);
    give("fish"); const barley = give("barley_grits"); give("water_bottle");
    expect(run("cook barley fish stew")).toContain("No ingredients used");
    expect(barley.portions!.remaining).toBe(4); expect(s.countOf(me.id, "fish")).toBe(1);
  });

  it("catches fish with a handline and cooks fish stored in a worn creel", () => {
    const { s, me, give, run } = setup("rb_quay");
    const base = s.capacity(me), creel = give("fishing_creel"); run("wear fishing creel");
    expect(s.capacity(me)).toBe(base + 5);
    give("bank_handline"); expect(run("fish")).toContain("haul in");
    run("stow fish"); expect(s.contents(creel.id).some(e => e.template === "fish")).toBe(true);
    s.area.tags!.push("fire"); give("reed_bundle");
    expect(run("cook reed-smoked fish")).toContain("You cook");
    expect(s.contents(creel.id).some(e => e.template === "fish")).toBe(false);
    expect(s.countOf(me.id, "reed_smoked_fish")).toBe(1);
  });

  it("uses the mending roll for repair and consumes its finite durability", () => {
    const { s, give, run } = setup();
    const kit = give("net_mending_roll"), pipe = give("pipe"); pipe.attrs = { ...pipe.attrs, worn: 20 };
    expect(run("repair pipe")).toContain("patch up");
    expect(Number(pipe.attrs.worn)).toBeLessThan(20);
    expect(kit.attrs!.worn).toBe(1); expect(s.get(kit.id)).toBe(kit);
    kit.attrs!.worn = 11; pipe.attrs.worn = 20;
    run("repair pipe"); expect(s.get(kit.id)).toBeUndefined();
  });

  it("lights, drains, refills, and transfers the river lantern without inventing fuel", () => {
    const { s, me, give, run } = setup("rb_pump_cellar");
    const lantern = give("river_lantern");
    expect(run("light river lantern")).toContain("ignition source");
    give("matches"); expect(run("light river lantern")).toContain("turn on");
    advanceLamp(s, lantern, NOW + 5 * HOUR);
    expect(lantern.lamp!.charge).toBe(50);
    expect(run("refill river lantern")).toContain("Put it out first");
    run("douse river lantern"); expect(run("refill river lantern")).toContain("lamp oil");
    give("lamp_oil"); expect(run("refill river lantern")).toContain("refill");
    expect(lantern.lamp!.charge).toBe(100); expect(s.countOf(me.id, "lamp_oil")).toBe(0);
    const dest = setup().s, moved = dest.receive(JSON.parse(JSON.stringify(s.extract(me.id))))!;
    expect(dest.get(lantern.id)!.lamp).toEqual(lantern.lamp);
    expect(dest.held(moved.id).some(e => e.id === lantern.id)).toBe(true);
  });

  it("keeps every item available through shops without replacing older equipment", () => {
    for (const [id, item] of Object.entries(REEDBANK_ITEMS)) {
      expect(TEMPLATES[id]).toBe(item);
      expect(Object.values(TEMPLATES).some(t => (t.attrs?.sells as string[] | undefined)?.includes(id)), id).toBe(true);
    }
    expect(TEMPLATES.fishing_rod!.attrs!.tags).toContain("fishing:3");
    expect(TEMPLATES.oil_lantern!.lamp!.hours).toBe(16);
  });

  it.each(["scavenger", ...Object.keys(REEDBANK_SPECIALIST_STOCK)])("adds saved %s stock once without resetting depleted stock", id => {
    const { s } = setup(); s.area.starter = false;
    const trader = s.spawn(id, { area: s.area.id }, NOW);
    const additions = id === "scavenger" ? REEDBANK_STOCK : REEDBANK_SPECIALIST_STOCK[id]!;
    trader.attrs = { sells: ["rope", "book"], stock: { rope: 0 }, stockAt: NOW,
      pantryStockV1: true, refreshmentStockV1: true, beerSelectionV1: true, fieldStockV1: true, fieldStockV2: true, hygieneStockV1: true, firearmsStockV1: true, firearmsStockV2: true, tackleStockV1: true, packStockV1: true,
      expeditionStockV1: true, usefulStockV1: true, preservationStockV1: true, quietStockV1: true, opticStockV1: true, opticStockV2: true, timepieceStockV1: true, instrumentStockV1: true, everydayStockV1: true, homesteadStockV1: true, homesteadStockV2: true, apothecaryStockV1: true, orchardStockV1: true, outfittingStockV1: true, workshopStockV1: true, workshopStockV2: true, energyRefreshmentStockV1: true, energySnackStockV1: true, constructionStockV1: true };
    restock(s, trader, NOW);
    expect(trader.attrs.sells).toEqual(["rope", "book", ...additions]);
    expect(trader.attrs.stock).toEqual({ rope: 0 });
    const first = JSON.stringify(trader.attrs); restock(s, trader, NOW); expect(JSON.stringify(trader.attrs)).toBe(first);
  });
});
