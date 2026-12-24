import { describe, expect, it } from "vitest";
import "../src/world/world"; // the regions bring items of their own
import { tradeView } from "../src/engine/commands";
import { compareTwo, comparer } from "../src/engine/compare";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { offerLoot, lootView } from "../src/engine/loot";
import { plain } from "../src/engine/markup";
import { AreaState, Out } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { panelView } from "../src/engine/ui";

const NOW = 1020 * HOUR;
function setup() {
  const s = new AreaState({ id: "test", name: "Test", desc: "A shop.", outdoor: false, region: "r", exits: [], safe: true }, withConfig({ money: { dailyDrift: 0 } }));
  initArea(s, NOW);
  const me = newPlayer(s, "Ash", NOW);
  login(s, me.id, NOW);
  for (const i of s.held(me.id)) s.remove(i.id);
  me.equipment = {};
  const run = (line: string) => plain(handle(s, me.id, line, { now: NOW, realNow: NOW }).messages.filter((m) => Array.isArray(m.to) && m.to.includes(me.id)).map((m) => m.text).join("\n"));
  const give = (id: string, change: Partial<Entity> = {}) => Object.assign(s.give(me, id, NOW), structuredClone(change));
  const ground = (id: string, change: Partial<Entity> = {}) => Object.assign(s.spawn(id, { area: s.area.id }, NOW), structuredClone(change));
  const vs = (e: Entity) => comparer(s, me)(e);
  return { s, me, run, give, ground, vs };
}
const melee = (damage: string, accuracy = 0) => ({ weapon: { damage, accuracy, styles: ["bash" as const] } });

describe("comparing things", () => {
  it("weighs a find against the best you own, even when you're holding something worse", () => {
    const { run, give, ground, vs } = setup();
    const poor = give("knife", { name: "a butter knife", ...melee("1d2") });
    give("knife", { name: "a good club", ...melee("1d10") });
    run(`wield #${poor.id}`);
    const v = vs(ground("knife", melee("1d6")))!;
    expect(v).toMatchObject({ verdict: "worse", with: "good club" });
    expect(v.diffs[0]).toEqual({ text: "−2 damage", good: false });
  });
  it("weighs what you carry against what you're using, and says nothing of what's in use", () => {
    const { run, give, vs } = setup();
    const poor = give("knife", { name: "a butter knife", ...melee("1d2") }), good = give("knife", { name: "a good club", ...melee("1d10") });
    run(`wield #${poor.id}`);
    expect(vs(good)).toMatchObject({ verdict: "better", with: "butter knife" });
    expect(vs(poor)).toBeUndefined();
  });
  it("goes by what it comes to when a thing is better in one way and worse in another", () => {
    const { give, ground, vs } = setup();
    give("knife", melee("2d4"));
    expect(vs(ground("knife", melee("2d4+4", -1)))!.verdict).toBe("better");
    expect(vs(ground("knife", melee("2d4+1", -8)))!.verdict).toBe("worse");
    expect(vs(ground("knife", melee("2d4+1", -2)))!.verdict).toBe("mixed");
  });
  it("counts the state it's in: a dull blade loses to the same blade kept sharp", () => {
    const { give, ground, vs } = setup();
    give("knife");
    expect(vs(ground("knife"))!.verdict).toBe("same");
    expect(vs(ground("knife", { attrs: { grime: 60 } }))).toMatchObject({ verdict: "worse", diffs: [{ text: "−2 damage" }] });
    expect(vs(ground("knife", { attrs: { worn: 1 } }))!.verdict).toBe("same");
    expect(vs(ground("knife", { attrs: { worn: 300 } }))!.verdict).toBe("worse");
  });
  it("keeps guns, clubs and clothes apart, and compares clothes by where they go", () => {
    const { run, give, ground, vs } = setup();
    give("knife");
    expect(vs(ground("glock_19"))).toBeUndefined(); // nothing else that shoots
    const boots = ground("hiking_boots");
    expect(vs(boots)).toMatchObject({ verdict: "better", line: expect.stringContaining("You have nothing on your feet") });
    const mine = give("hiking_boots"); run(`wear #${mine.id}`);
    expect(vs(boots)).toMatchObject({ verdict: "same", with: "pair of hiking boots" });
  });
  it("won't call a bag better for being bigger if it only takes one sort of thing", () => {
    const { give, ground, vs } = setup();
    give("belt_pouch");
    expect(vs(ground("tool_belt"))).toMatchObject({ verdict: "mixed", line: expect.stringContaining("Only takes tools") });
  });
  it("measures a first weapon against bare hands, and leaves food alone unless asked", () => {
    const { s, me, give, ground, vs } = setup();
    expect(plain(vs(ground("knife"))!.line)).toMatch(/^Better than your bare hands: /);
    const beans = give("canned_food"), other = ground("canned_food", { food: { nutrition: 90, water: 0 } });
    expect(vs(other)).toBeUndefined();
    expect(compareTwo(s, me, other, beans)!.verdict).toBe("better");
    expect(compareTwo(s, me, other, ground("knife"))).toBeUndefined();
  });
  it("marks rows in the pack, the shop and what you find", () => {
    const { s, me, run, give, ground } = setup();
    const held = give("knife"), spare = give("knife", melee("3d6"));
    run(`wield #${held.id}`);
    const rows = panelView(s, me, NOW).items;
    expect(rows.find((i) => i.id === spare.id)!.vs!.verdict).toBe("better");
    expect(rows.find((i) => i.id === held.id)!.vs).toBeUndefined();
    offerLoot(s, me, [ground("knife")], new Out());
    expect(lootView(s, me)!.items[0]!.vs).toMatchObject({ verdict: "worse", line: expect.not.stringContaining("⟦") });
    const trader = s.spawn("scavenger", { area: s.area.id }, NOW);
    trader.attrs!.sells = ["knife", "bandage"];
    run(`trade #${trader.id}`);
    const shop = tradeView(s, me, NOW, NOW)!;
    if (shop.kind !== "npc") throw new Error("not a shop");
    const mark = (id: string) => shop.stock.find((i) => i.id === id)!.vs?.verdict;
    expect([mark("knife"), mark("bandage")]).toEqual(["worse", undefined]);
    expect(run("inspect #catalog:knife")).toMatch(/Worse than your /);
    expect(run("inspect #catalog:knife")).toContain("Catalog description");
  });
  it("answers 'compare', with one thing or two", () => {
    const { run, give, ground } = setup();
    give("knife", { name: "a good club", keywords: ["club"], ...melee("1d10") });
    ground("knife", { name: "a hatchet", keywords: ["hatchet"], ...melee("1d6") });
    give("canned_food");
    expect(run("compare hatchet")).toBe("A hatchet: worse than your good club: −2 damage.");
    expect(run("compare club with hatchet")).toMatch(/^A good club: better than the hatchet: \+2 damage/);
    expect(run("compare club and beans")).toMatch(/aren't for the same thing/);
    expect(run("compare zeppelin")).toMatch(/You don't see "zeppelin"/);
    expect(run("compare")).toMatch(/Compare what\?/);
  });
});
