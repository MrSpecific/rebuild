import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { PANTRY_FOODS, TEMPLATES } from "../src/engine/content";
import { restock } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32, scripted, type Rng } from "../src/engine/rng";
import { doSearch, left } from "../src/engine/scavenge";
import { AreaState } from "../src/engine/state";
import type { AreaDef } from "../src/engine/types";
import { validateWorld } from "../src/world/validate";
import { getArea } from "../src/world/world";

const NOW = 1_000 * HOUR;
const pantry: AreaDef = { id: "pantry", name: "Pantry", desc: "A pantry.", region: "r", outdoor: false, safe: true, exits: [], tags: ["loot:food", "lit"] };
function setup(id: string | AreaDef = pantry, rng: Rng = scripted([20])) {
  const s = new AreaState(typeof id === "string" ? getArea(id)! : id, withConfig(), rng);
  initArea(s, NOW);
  const a = newPlayer(s, "Ana", NOW);
  login(s, a.id, NOW);
  for (const item of s.contents(a.id)) s.remove(item.id);
  const run = (line: string, now = NOW) => handle(s, a.id, line, { now, realNow: now }).messages
    .filter((m) => Array.isArray(m.to) && m.to.includes(a.id)).map((m) => plain(m.text)).join("\n");
  return { s, a, run };
}

describe("a varied pantry", () => {
  it.each([...PANTRY_FOODS, "potato", "baked_potato"])("eats %s by name with other foods in the pack", (id) => {
    const { s, a, run } = setup();
    for (const other of PANTRY_FOODS.filter((x) => x !== id)) s.give(a, other, NOW);
    const food = s.give(a, id, NOW);
    a.needs!.hunger = 80;
    a.needs!.thirst = 50;
    const before = s.contents(a.id).length;
    expect(run(`eat ${food.keywords[0]}`)).toContain(`You eat ${food.name}`);
    expect(s.countOf(a.id, id)).toBe(0);
    expect(s.contents(a.id)).toHaveLength(before - 1);
    expect(a.needs!.hunger).toBe(80 - food.food!.nutrition);
    expect(a.needs!.thirst).toBe(50 - food.food!.water);
  });

  it("recognises beans saved with the old keywords beside other tins", () => {
    const { s, a, run } = setup();
    s.give(a, "canned_soup", NOW);
    const beans = s.give(a, "canned_food", NOW);
    beans.keywords = ["can", "beans", "food"];
    expect(run("eat beans")).toContain("can of beans");
    expect(s.countOf(a.id, "canned_food")).toBe(0);
    expect(s.countOf(a.id, "canned_soup")).toBe(1);
  });

  it("upgrades a saved trader's menu once without refilling depleted stock or losing other wares", () => {
    const { s, a, run } = setup("camp_square");
    const trader = s.here().find((e) => e.template === "scavenger")!;
    trader.attrs!.sells = ["canned_food", "water_bottle", "rope"];
    trader.attrs!.stock = { canned_food: 0, rope: 2 };
    trader.attrs!.stockAt = NOW;
    delete trader.attrs!.pantryStockV1;
    const menu = run("list food");
    for (const id of PANTRY_FOODS) expect(menu).toContain(TEMPLATES[id]!.name);
    expect(trader.attrs!.sells).toEqual(expect.arrayContaining(["rope", "water_bottle", ...PANTRY_FOODS]));
    expect(trader.attrs!.stock).toEqual({ canned_food: 0, rope: 2 });
    const sells = [...trader.attrs!.sells as string[]];
    restock(s, trader, NOW);
    expect(trader.attrs!.sells).toEqual(sells);
    s.give(a, "dollars", NOW, 1_000);
    for (const [name, id] of [["soup", "canned_soup"], ["peaches", "canned_peaches"], ["trail mix", "trail_mix"]]) {
      expect(run(`buy ${name} with cash`)).toContain(`You buy ${TEMPLATES[id!]!.name}`);
      expect(s.countOf(a.id, id!)).toBe(1);
    }
    expect(run("buy beans")).toMatch(/out of|none|sold out/i);
    expect(s.countOf(a.id, "canned_food")).toBe(0);
  });

  it("finds varied edible pantry goods indoors across seeded playthroughs", () => {
    const found = new Set<string>();
    for (let seed = 1; seed <= 100; seed++) {
      const { s, a } = setup(pantry, mulberry32(seed));
      for (let n = 0; n < 10; n++) {
        doSearch(s, a, { target: { kind: "resource", id: "food" } }, NOW);
      }
      for (const item of s.here().filter(e => e.kind === "item")) {
        expect(item.food!.nutrition).toBeGreaterThan(0);
        found.add(item.template!);
      }
    }
    expect([...found]).toEqual(expect.arrayContaining(PANTRY_FOODS));
    expect(found.has("wild_greens")).toBe(false);
  });

  it("shares depletion between 'find food', named foods, and general searches", () => {
    const { s, a, run } = setup({ ...pantry, finds: { easy: ["canned_soup", "crackers"], medium: [], hard: [] } });
    expect(run("search")).toContain("Look for food");
    expect(run("find food")).toContain("You find a can of vegetable soup");
    expect(run("find crackers")).toContain("You find a packet of oat crackers");
    expect(run("search around")).toContain("You find");
    expect(left(s, "tier:easy", NOW)).toBe(3);
    for (let i = 0; i < 3; i++) run("find food");
    run("collect all");
    expect(s.contents(a.id)).toHaveLength(6);
    expect(run("find food")).toContain("picked this place clean");
    expect(run("find soup")).toContain("picked this place clean");
    expect(s.pools["res:food"]).toBeUndefined();
    expect(s.contents(a.id)).toHaveLength(6);
  });

  it("finds named tins only where they belong", () => {
    const { s, a, run } = setup();
    expect(run("find sardines")).toContain("tin of sardines");
    expect(run("find beans")).toContain("can of beans");
    run("collect all");
    expect(s.countOf(a.id, "canned_sardines")).toBe(1);
    expect(s.countOf(a.id, "canned_food")).toBe(1);
    const empty = setup({ ...pantry, finds: { easy: ["scrap"], medium: [], hard: [] } });
    expect(empty.run("find food")).toContain("won't find food");
    expect(empty.run("find sardines")).toContain("doubt you'll find a tin of sardines here");
  });

  it("harvests a potato, leaves the garden time to regrow, and cooks it at a fire", () => {
    const { s, a, run } = setup("pdx_park_blocks");
    for (const e of s.here()) if (e.npc) s.remove(e.id);
    expect(run("harvest potatoes")).toContain("replant a sprouting piece");
    expect(run("dig potatoes")).toContain("Leave the young plants to grow");
    run("collect all");
    expect(s.countOf(a.id, "potato")).toBe(1);
    expect(run("cook potato")).toContain("You need a fire");
    expect(s.countOf(a.id, "potato")).toBe(1);
    s.area = { ...s.area, tags: [...s.area.tags ?? [], "fire"] };
    s.give(a, "canned_soup", NOW);
    expect(run("cook potato")).toContain("a baked potato");
    expect(s.countOf(a.id, "potato")).toBe(0);
    expect(s.countOf(a.id, "baked_potato")).toBe(1);
    expect(s.countOf(a.id, "canned_soup")).toBe(1);
    a.needs!.hunger = 70;
    expect(run("eat baked potato")).toContain("You eat a baked potato");
    expect(a.needs!.hunger).toBe(40);
    expect(run("harvest potatoes", NOW + 48 * HOUR)).toContain("replant a sprouting piece");
  });

  it("checks every item in a mixed scenery reward", () => {
    const issues = validateWorld([{ ...pantry, scenery: [{ name: "a crate", keywords: ["crate"], desc: "An open crate.",
      actions: [{ verbs: ["search"], label: "Search", text: "Supplies.", give: [{ template: "canned_soup" }, { template: "missing_food" }] }] }] }], []);
    expect(issues).toContain('pantry: "a crate" search gives unknown missing_food');
    expect(issues.join("\n")).not.toContain("unknown canned_soup");
  });
});
