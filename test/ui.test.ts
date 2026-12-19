import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { panelView } from "../src/engine/ui";
import { ZONES, getArea, neighbourNames } from "../src/world/world";

const T0 = 1_008 * HOUR + 9 * HOUR;

describe("panels", () => {
  it("shows money first in dollars, weight, clock and a stacked inventory with actions", () => {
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
    expect(rags.count).toBe(2);
    expect(rags.tags).toContain("flammable");
    const water = v.items.find((i) => /water/.test(i.name))!;
    expect(water.actions[0]).toEqual({ label: "Drink", cmd: "drink bottle" });
    expect(v.items.some((i) => i.name === "dollars" || i.name === "scrap")).toBe(false);
  });
});
