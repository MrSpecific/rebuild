import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { knockOut } from "../src/engine/combat";
import { accepted, amountFor, choosePayment, worthHere } from "../src/engine/currencies";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { ZONES, getArea, neighbourNames } from "../src/world/world";

const T0 = 1_000 * HOUR;
function area(id: string) {
  const def = getArea(id)!;
  const s = new AreaState(def, withConfig({ money: { dailyDrift: 0 } }), mulberry32(7));
  s.zones = ZONES;
  s.neighbourNames = neighbourNames(def);
  initArea(s, T0);
  return s;
}
function player(s: AreaState, name = "Ana"): Entity {
  const p = newPlayer(s, name, T0);
  login(s, p.id, T0);
  return p;
}
const run = (s: AreaState, p: Entity, line: string) => handle(s, p.id, line, { now: T0, realNow: T0 }).messages.map((m) => plain(m.text)).join("\n");
const trader = (s: AreaState) => s.here().find((e) => e.npc?.role === "trader")!;

describe("currencies", () => {
  it("new characters start with dollars and a little scrap; old scrap still spends", () => {
    const s = area("camp_square");
    const a = player(s);
    expect(s.countOf(a.id, "dollars")).toBe(60);
    expect(s.countOf(a.id, "scrap")).toBe(5);
    for (const i of s.contents(a.id)) if (i.template === "dollars") s.remove(i.id);
    s.give(a, "scrap", T0, 30);
    expect(run(s, a, "buy bandage with scrap")).toMatch(/You buy a clean bandage for \d+ scrap/);
  });

  it("each region takes its own money, trusted to different degrees", () => {
    const camp = area("camp_square");
    const marsh = area("stilt_village");
    expect(accepted(camp).map(([id]) => id)).toEqual(["usd", "scrap"]);
    expect(accepted(marsh)[0]![0]).toBe("scrap");
    expect(worthHere(marsh, "usd", T0)).toBeLessThan(worthHere(camp, "usd", T0));
    expect(worthHere(camp, "ammo", T0)).toBe(0);
  });

  it("dollars lose worth when the economy is shaken; scrap barely moves", () => {
    const s = area("camp_square");
    const usd = worthHere(s, "usd", T0), scrap = worthHere(s, "scrap", T0);
    s.worldFlags["economy:stability"] = 0.5;
    expect(worthHere(s, "usd", T0) / usd).toBeCloseTo(0.5);
    expect(worthHere(s, "scrap", T0) / scrap).toBeCloseTo(0.9);
    s.worldFlags["currency:scrap"] = 2;
    expect(amountFor(s, 10, "scrap", T0, "pay")).toBe(6);
  });

  it("pays with what you ask for, or what covers it, or a mix", () => {
    const s = area("camp_square");
    const a = player(s);
    const t = trader(s);
    expect(choosePayment(s, a, 5, T0, t, "scrap")).toEqual({ parts: [{ id: "scrap", amount: 5 }] });
    expect(choosePayment(s, a, 5, T0, t)).toEqual({ parts: [{ id: "usd", amount: 25 }] });
    expect(choosePayment(s, a, 14, T0, t)).toEqual({ parts: [{ id: "usd", amount: 60 }, { id: "scrap", amount: 2 }] });
    expect("error" in choosePayment(s, a, 100, T0, t)).toBe(true);
    expect("error" in choosePayment(s, a, 1, T0, t, "ammo")).toBe(true);
  });

  it("buy with, sell for, exchange, and the wallet", () => {
    const s = area("camp_square");
    const a = player(s);
    s.give(a, "scrap", T0, 10);
    expect(run(s, a, "buy beans with scrap")).toMatch(/for \d+ scrap/);
    s.give(a, "hide", T0);
    expect(run(s, a, "sell hide for scrap")).toMatch(/You sell an animal hide for \d+ scrap/);
    expect(run(s, a, "exchange 20 dollars for scrap")).toMatch(/takes \$20 and counts out 3 scrap/);
    expect(run(s, a, "exchange 5 bullets for scrap")).toContain("You have 0 9mm rounds");
    const w = run(s, a, "wallet");
    expect(w).toMatch(/\$\d+/);
    expect(w).toContain("Around here they take dollars, scrap");
    expect(run(s, a, "sell dollars")).toContain("That's money");
  });

  it("the ferry fare can be paid in dollars or scrap", () => {
    const s = area("river_landing");
    const a = player(s);
    for (const i of s.contents(a.id)) if (i.template === "scrap") s.remove(i.id);
    const o = handle(s, a.id, "south", { now: T0, realNow: T0 });
    expect(o.transfers[0]?.to).toBe("marsh_jetty");
    expect(o.messages.map((m) => plain(m.text)).join("\n")).toMatch(/You pay the fare: \$12/);
  });

  it("money can spill when you're knocked out, if configured (off by default)", () => {
    const def = getArea("overpass")!;
    const s = new AreaState(def, withConfig({ money: { loseWhenDowned: 0.5 } }), mulberry32(7));
    s.zones = ZONES;
    initArea(s, T0);
    const a = player(s);
    knockOut(s, a, T0);
    expect(s.countOf(a.id, "dollars")).toBe(30);
    expect(s.here().some((e) => e.template === "dollars")).toBe(true);
  });
});
