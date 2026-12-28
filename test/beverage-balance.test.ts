import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { handle, login, newPlayer } from "../src/engine/engine";
import { rebalanceBeverage, repairWaterName } from "../src/engine/beverage-balance";
import { restock } from "../src/engine/economy";
import { plain } from "../src/engine/markup";
import { applyQuality, itemRatings } from "../src/engine/quality";
import { BEERS } from "../src/engine/refreshments";
import { scripted } from "../src/engine/rng";
import { findsOf } from "../src/engine/scavenge";
import { AreaState } from "../src/engine/state";
import { hasStatus } from "../src/engine/statuses";
import { panelView } from "../src/engine/ui";
import "../src/world/world";

const NOW = 1020 * HOUR;
function setup(starter = false) {
  const s = new AreaState({ id: "camp", name: "Camp", desc: "", region: "r", outdoor: false, tags: ["lit", "fire", "loot:drinks"], exits: [], starter }, withConfig({ minds: { enabled: false } }), scripted([20]));
  s.initialized = true; s.now = NOW;
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  const run = (line: string) => handle(s, p.id, line, { now: NOW, realNow: NOW }).messages.map(m => plain(m.text)).join("\n");
  return { s, p, run };
}
describe("beverage hydration balance", () => {
  it.each([["water_bottle", 65], ["lager", 30], ["red_wine", 25], ["bourbon", 10], ["camp_ale", 33], ["pear_spirit", 10]])("%s quenches %i thirst per serving and retains other effects", (id, hydration) => {
    const { s, p, run } = setup(); p.needs!.thirst = 90;
    const item = s.give(p, id as string, NOW), servings = item.portions?.remaining;
    expect(itemRatings(item).hydration).toBe(hydration);
    expect(run(`drink #${item.id}`)).toContain(`Thirst -${hydration}`);
    expect(p.needs!.thirst).toBe(90 - Number(hydration));
    if (servings) expect(item.portions!.remaining).toBe(servings - 1);
    if (item.food?.alcohol) expect(hasStatus(p, "tipsy", NOW)).toBe(true);
  });

  it("upgrades saved drinks once, preserving grade, portions and empty-container behavior", () => {
    const { s, p, run } = setup(); const tea = s.give(p, "bottled_sweet_tea", NOW);
    applyQuality(tea, "legendary", 20, "search");
    tea.food!.water = 64; delete tea.food!.hydrationVersion;
    const loaded = structuredClone(tea); s.add(loaded);
    expect(loaded.food!.water).toBe(94); s.add(loaded); expect(loaded.food!.water).toBe(94);
    const wine = s.give(p, "red_wine", NOW); wine.food!.water = -2; delete wine.food!.hydrationVersion; wine.portions!.remaining = 2;
    s.add(wine); expect(wine.food!.water).toBe(25); expect(wine.portions!.remaining).toBe(2);
    run(`drink #${wine.id}`); run(`drink #${wine.id}`);
    expect(wine.portions!.remaining).toBe(0); expect(run(`drink #${wine.id}`)).toContain("empty");
    const meal = { food: { nutrition: 20, water: -5 } }; expect(rebalanceBeverage(meal)).toBe(false); expect(meal.food.water).toBe(-5);
  });

  it("caps hydration at zero thirst and reports only the amount actually restored", () => {
    const { s, p, run } = setup(); p.needs!.thirst = 3;
    const bottle = s.give(p, "water_bottle", NOW);
    expect(run(`drink #${bottle.id}`)).toContain("Thirst -3 (quenched)"); expect(p.needs!.thirst).toBe(0);
  });

  it("uses water descriptors in repeat labels, inspection and inventory, retaining exact command IDs", () => {
    const { s, p, run } = setup();
    const water = s.give(p, "water_bottle", NOW); water.name = water.id;
    s.add(water);
    expect(panelView(s, p, NOW).items.find(i => i.id === water.id)!.name).toBe("a bottle of filtered water");
    expect(run(`inspect #${water.id}`)).toContain("bottle of filtered water");
    run(`drink #${water.id}`);
    expect(p.player!.repeatAction).toMatchObject({ line: `drink #${water.id}`, label: "drink a bottle of filtered water" });
    const named = s.give(p, "water_bottle", NOW); named.name = "Ash's emergency water";
    expect(repairWaterName(named)).toBe(false); expect(named.name).toBe("Ash's emergency water");
    run("drink water_bottle");
    expect(p.player!.repeatAction!.label).not.toContain("water_bottle");
  });

  it("makes all beer styles discoverable at drink locations and expands starter traders once", () => {
    const { s } = setup(true);
    const finds = Object.values(findsOf(s.area)).flat();
    expect(finds).toEqual(expect.arrayContaining(BEERS));
    for (const id of ["brown_ale", "red_ale", "dark_lager"]) expect(TEMPLATES[id]!.food).toMatchObject({ water: 30, alcohol: 1 });
    const trader = s.spawn("scavenger", { area: s.area.id }, NOW);
    trader.attrs = { ...trader.attrs, starterStockV1: true, refreshmentStockV1: true, sells: ["lager"], stock: { lager: 0, pilsner: 0 }, stockAt: NOW };
    restock(s, trader, NOW);
    expect(trader.attrs.sells).toEqual(expect.arrayContaining(["pilsner", "stout", "wheat_beer", "amber_ale"]));
    const saved = structuredClone(trader.attrs.sells); restock(s, trader, NOW);
    expect(trader.attrs.sells).toEqual(saved); expect(trader.attrs.stock).toEqual({ lager: 0, pilsner: 0 });
  });

  it("adds varied beer to food stalls while leaving medical shops specialized", () => {
    const { s } = setup();
    const cook = s.spawn("camp_cook", { area: s.area.id }, NOW), doctor = s.spawn("herbalist", { area: s.area.id }, NOW);
    restock(s, cook, NOW); restock(s, doctor, NOW);
    expect((cook.attrs!.sells as string[]).filter(id => BEERS.includes(id)).length).toBeGreaterThanOrEqual(4);
    expect((doctor.attrs!.sells as string[]).filter(id => BEERS.includes(id))).toEqual([]);
  });
});
