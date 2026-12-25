import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { panelView } from "../src/engine/ui";
import { addStatus } from "../src/engine/statuses";
import { advanceEntity } from "../src/engine/sim";
import { Out } from "../src/engine/state";
import { ZONES, getArea, neighbourNames } from "../src/world/world";

const T0 = 1_008 * HOUR + 9 * HOUR;

describe("panels", () => {
  it.each(["rest", "sleep"])("shows HP and energy recovery during %s, then slows on waking and stops at full", (mode) => {
    const s = new AreaState(getArea("camp_bunker")!, withConfig());
    initArea(s, T0);
    const p = newPlayer(s, "Ana", T0); login(s, p.id, T0);
    p.stats!.hp = 10; p.needs = { hunger: 10, thirst: 10, energy: 25 };
    handle(s, p.id, mode, { now: T0, realNow: T0 });
    expect(panelView(s, p, T0).recovering).toEqual(expect.arrayContaining(["hp", "energy"]));
    advanceEntity(s, p, T0 + HOUR / 4, new Out());
    expect(p.stats!.hp).toBeGreaterThan(10);
    expect(p.needs.energy).toBeGreaterThan(25);
    handle(s, p.id, "wake", { now: T0 + HOUR / 4, realNow: T0 + HOUR / 4 });
    expect(panelView(s, p, T0 + HOUR / 4).recovering).toEqual(["energy"]);
    p.conditions = { resting: mode as "rest" | "sleep" };
    p.stats!.hp = p.stats!.maxHp; p.needs.energy = 100;
    expect(panelView(s, p, T0 + HOUR / 4).recovering).toEqual([]);
  });

  it("does not show HP recovery when starving, poisoned, bleeding faster than healing, or dead", () => {
    const s = new AreaState(getArea("camp_bunker")!, withConfig());
    initArea(s, T0);
    const p = newPlayer(s, "Ana", T0); login(s, p.id, T0);
    p.stats!.hp = 10; p.needs = { hunger: 100, thirst: 10, energy: 25 };
    p.conditions = { resting: "sleep" };
    expect(panelView(s, p, T0).recovering).toEqual(["energy"]);
    p.needs.hunger = 10;
    addStatus(s, p, "poisoned", T0);
    expect(panelView(s, p, T0).recovering).toEqual(["energy"]);
    p.statuses = {};
    p.conditions.bleeding = { since: T0, until: T0 + HOUR, perMinute: 1 };
    expect(panelView(s, p, T0).recovering).toEqual(["energy"]);
    p.conditions.dead = true;
    expect(panelView(s, p, T0).recovering).toEqual([]);
  });

  it("shows money first in dollars, weight, clock and an inventory with stable item actions", () => {
    const def = getArea("camp_square")!;
    const s = new AreaState(def, withConfig(), mulberry32(1));
    s.zones = ZONES;
    s.neighbourNames = neighbourNames(def);
    initArea(s, T0);
    const p = newPlayer(s, "Ana", T0);
    login(s, p.id, T0);
    s.give(p, "rag", T0);
    s.give(p, "rag", T0);
    handle(s, p.id, "wield knife", { now: T0, realNow: T0 });
    const v = panelView(s, p, T0);
    expect(v.money[0]).toEqual({ id: "usd", amount: 60, text: "$60" });
    expect(v.money.map((m) => m.text)).toContain("5 scrap");
    expect(v.clock).toMatch(/^Day \d+, morning$/);
    expect(v.capacity).toBeGreaterThan(v.weight);
    expect(v.items[0]!.wielded).toBe(true);
    const rags = v.items.find((i) => i.name === "a torn rag")!;
    expect(v.items.filter(i => i.name === "a torn rag")).toHaveLength(2);
    expect(new Set(v.items.filter(i => i.name === "a torn rag").map(i => i.key)).size).toBe(2);
    expect(rags.tags).toContain("flammable");
    const water = v.items.find((i) => /water/.test(i.name))!;
    expect(water.actions[0]).toEqual({ label: "Drink", cmd: `drink #${water.id}` });
    expect(v.items.some((i) => i.name === "dollars" || i.name === "scrap")).toBe(false);
  });
});
