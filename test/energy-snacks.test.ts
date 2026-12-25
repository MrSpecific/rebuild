import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { restock, STARTER_STOCK } from "../src/engine/economy";
import { ENERGY_SNACKS, ENERGY_SNACK_STOCK, ENERGY_SNACK_STARTER_STOCK } from "../src/engine/energy-snacks";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { wareIcon, wareKind } from "../src/engine/listing";
import { plain } from "../src/engine/markup";
import { applyQuality } from "../src/engine/quality";
import { scripted } from "../src/engine/rng";
import { findsOf } from "../src/engine/scavenge";
import { AreaState } from "../src/engine/state";
import { hasStatus } from "../src/engine/statuses";
import { panelView } from "../src/engine/ui";
import { allAreas } from "../src/world/world";

const NOW = 1_000 * HOUR;
function setup(starter = false) {
  const s = new AreaState({ id: "test", name: "Camp", desc: "A camp.", region: "r", outdoor: false, safe: true, starter, exits: [], tags: ["lit", "loot:food"] }, withConfig(), scripted([1]));
  initArea(s, NOW);
  const me = newPlayer(s, "Ana", NOW);
  login(s, me.id, NOW);
  for (const item of s.contents(me.id)) s.remove(item.id);
  me.needs = { hunger: 80, thirst: 50, energy: 20 };
  const run = (line: string) => handle(s, me.id, line, { now: NOW, realNow: NOW }).messages
    .filter(m => Array.isArray(m.to) && m.to.includes(me.id)).map(m => plain(m.text)).join("\n");
  return { s, me, run };
}

describe("energy snacks", () => {
  const searchable = new Set(allAreas().flatMap(area => Object.values(findsOf(area)).flat()));
  const page = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

  it.each(ENERGY_SNACK_STOCK)("makes %s findable, purchasable, inspectable and edible by its specific name", id => {
    const { s, me, run } = setup();
    for (const other of ENERGY_SNACK_STOCK.filter(other => other !== id)) s.give(me, other, NOW);
    const item = s.give(me, id, NOW);
    expect(searchable.has(id), id).toBe(true);
    expect(TEMPLATES.scavenger!.attrs!.sells).toContain(id);
    expect(wareKind(id)).toBe("food");
    expect(page).toContain(`id="i-${wareIcon(id)}"`);
    expect(item.item!.weight).toBeGreaterThan(0);
    expect(item.item!.weight).toBeLessThanOrEqual(0.07);
    expect(run(`inspect #${item.id}`)).toContain(`Energy: restores ${item.food!.energy} per serving`);
    const row = panelView(s, me, NOW).items.find(row => row.id === item.id)!;
    expect(row.tags).toContain(`+${item.food!.energy} energy`);
    expect(row.actions.some(action => action.label === "Eat")).toBe(true);
    expect(run(`eat ${item.keywords[0]}`)).toContain(`Energy +${item.food!.energy}`);
    expect(me.needs).toEqual({ hunger: 80 - item.food!.nutrition, thirst: 50 - item.food!.water, energy: 20 + item.food!.energy! });
    expect(s.get(item.id)).toBeUndefined();
    expect(s.held(me.id)).toHaveLength(ENERGY_SNACK_STOCK.length - 1);
    expect(hasStatus(me, "caffeinated", NOW)).toBe(false);
    expect(hasStatus(me, "jitters", NOW)).toBe(false);
  });

  it("caps restored energy and scales a graded snack's benefits", () => {
    const { s, me, run } = setup();
    const bar = s.give(me, "energy_bar", NOW);
    applyQuality(bar, "legendary", 20, "search");
    expect(bar.food!.energy).toBe(64);
    me.needs!.energy = 95;
    expect(run(`eat #${bar.id}`)).toContain("Energy +5 (fully restored)");
    expect(me.needs!.energy).toBe(100);
    expect(me.needs!.hunger).toBe(32);
    expect(ENERGY_SNACKS.energy_bar!.food!.energy).toBe(32);
  });

  it("keeps the existing overeating penalty for candy eaten when full", () => {
    const { s, me, run } = setup();
    me.needs!.hunger = 0;
    s.give(me, "fruit_gummies", NOW);
    expect(run("eat fruit gummies")).toContain("overeating leaves you sluggish");
    expect(me.needs!.energy).toBe(12);
  });

  it.each([false, true])("adds snacks once to saved traders without replenishing sold-out stock, starter=%s", starter => {
    const { s, me, run } = setup(starter);
    const trader = s.spawn("scavenger", { area: s.area.id }, NOW);
    restock(s, trader, NOW);
    trader.attrs!.sells = ["rope"];
    trader.attrs!.stock = { granola_bar: 0 };
    delete trader.attrs!.energySnackStockV1;
    const expected = ["rope", ...(starter ? ENERGY_SNACK_STARTER_STOCK : ENERGY_SNACK_STOCK)];
    restock(s, trader, NOW);
    expect(trader.attrs!.sells).toEqual(expected);
    expect(trader.attrs!.stock).toEqual({ granola_bar: 0 });
    restock(s, trader, NOW);
    expect(trader.attrs!.sells).toEqual(expected);
    s.give(me, "dollars", NOW, 100);
    expect(run("buy granola bar with cash")).toMatch(/out of|none|sold out/);
    expect(run("buy energy bar with cash")).toContain("You buy");
    expect(s.held(me.id).some(item => item.template === "energy_bar")).toBe(true);
    for (const id of ENERGY_SNACK_STARTER_STOCK) expect(STARTER_STOCK).toContain(id);
  });
});
