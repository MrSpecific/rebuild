import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState, matchTier } from "../src/engine/state";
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

describe("matching what players type", () => {
  it("ranks exact, whole word, prefix, typo", () => {
    const line = { name: "a fishing line", keywords: ["line", "fishing", "hook"] };
    expect(matchTier(line, "fishing line")).toBe(6);
    expect(matchTier(line, "line")).toBe(5);
    expect(matchTier(line, "hook")).toBe(4);
    expect(matchTier(line, "fishing hook")).toBe(3);
    expect(matchTier(line, "fish")).toBe(2);
    expect(matchTier(line, "fishng")).toBe(1);
    expect(matchTier(line, "rope")).toBe(0);
  });

  it("'buy fish' doesn't buy a fishing line: it asks, with a menu", () => {
    const s = area("camp_square");
    const a = player(s);
    const o = run(s, a, "buy fish");
    expect(o).toContain('doesn\'t have "fish" as such. Did you mean:');
    expect(o).toMatch(/1\) a fishing line \(\$\d+/);
    expect(s.countOf(a.id, "fishing_line")).toBe(0);
    expect(run(s, a, "1")).toContain("how will you pay?");
    expect(s.countOf(a.id, "fishing_line")).toBe(0);
    expect(run(s, a, "1")).toMatch(/You buy a fishing line/);
    expect(s.countOf(a.id, "fishing_line")).toBe(1);
  });

  it("an unknown ware lists what is for sale", () => {
    const s = area("camp_square");
    const a = player(s);
    const o = run(s, a, "buy tank");
    expect(o).toContain("doesn't sell \"tank\". For sale:");
    expect(o).toMatch(/1\) a dented can of beans/);
    expect(run(s, a, "look")).toBeTruthy(); // any other command closes the menu
    expect(run(s, a, "1")).toContain("not talking to anyone");
  });

  it("whole words and exact names buy at once with an explicit currency", () => {
    const s = area("camp_square");
    const a = player(s);
    expect(run(s, a, "buy line with cash")).toMatch(/You buy a fishing line/);
    expect(run(s, a, "buy beans with auto")).toMatch(/You buy a dented can of beans/);
  });

  it("selling on a weak match asks first", () => {
    const s = area("camp_square");
    const a = player(s);
    s.give(a, "fishing_line", T0);
    expect(run(s, a, "sell fish for cash")).toMatch(/Did you mean a fishing line\? .* would give/);
    expect(s.countOf(a.id, "fishing_line")).toBe(1);
    expect(run(s, a, "1")).toMatch(/You sell a fishing line/);
  });

  it("find prefers a whole-word match over a prefix", () => {
    const s = area("camp_square");
    const a = player(s);
    s.give(a, "fishing_line", T0);
    s.give(a, "fish", T0);
    expect(run(s, a, "drop fish")).toMatch(/You drop a .*fish/);
    expect(s.countOf(a.id, "fishing_line")).toBe(1);
  });
});
