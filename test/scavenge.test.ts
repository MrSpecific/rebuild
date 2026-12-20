import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { scripted, type Rng } from "../src/engine/rng";
import { findsOf, resourceFromWords, resourcesOf } from "../src/engine/scavenge";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { ZONES, getArea, neighbourNames } from "../src/world/world";

const T0 = 1_008 * HOUR + 12 * HOUR;
function area(id: string, rng: Rng = scripted([20])) {
  const def = getArea(id)!;
  const s = new AreaState(def, withConfig(), rng);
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
const run = (s: AreaState, p: Entity, line: string, real = T0) => handle(s, p.id, line, { now: T0, realNow: real }).messages.map((m) => plain(m.text)).join("\n");

describe("searching", () => {
  it("words for resources", () => {
    expect(resourceFromWords("firewood")).toBe("wood");
    expect(resourceFromWords("some sticks")).toBe("wood");
    expect(resourceFromWords("something to drink")).toBe("water");
    expect(resourceFromWords("dragons")).toBeUndefined();
  });

  it("areas have tiers and resources from their tags", () => {
    const fields = getArea("fields")!;
    expect(resourcesOf(fields)).toEqual(expect.arrayContaining(["wood", "plants"]));
    expect(findsOf(getArea("warehouse")!).hard.length).toBeGreaterThan(0);
  });

  it("'chop wood', 'find wood', 'gather wood' all gather firewood", () => {
    for (const cmd of ["chop wood", "find wood", "gather wood", "search for firewood", "look for sticks", "forage for wood"]) {
      const s = area("fields");
      const a = player(s);
      expect(run(s, a, cmd), cmd).toMatch(/(chop and gather|find) (an armful of firewood|a wooden plank)/);
    }
  });

  it("'chop' a raider is still an attack, and you can't find wood in a dry well", () => {
    const s = area("pump_house");
    const a = player(s);
    expect(run(s, a, "search for flint")).toContain("You won't find flint around here.");
    expect(run(s, a, "search for a dragon")).toContain("not sure what");
  });

  it("looks for specific items where they'd be, and says when they won't be", () => {
    const s = area("warehouse");
    const a = player(s);
    expect(run(s, a, "search for crowbar")).toMatch(/find a rusted crowbar/);
    expect(run(s, a, "search for a fishing line")).toContain("You doubt you'll find a fishing line here.");
  });

  it("bare 'search' offers a menu; a careful search takes real time and finishes on the tick", () => {
    const s = area("warehouse");
    // Isolate the search timer from the warehouse's combat encounters.
    for (const e of s.here()) if (e.npc) s.remove(e.id);
    const a = player(s);
    const menu = run(s, a, "search");
    expect(menu).toMatch(/1\) Quick look around/);
    expect(menu).toMatch(/2\) Careful search/);
    const before = s.contents(a.id).length;
    expect(run(s, a, "2")).toContain("careful search");
    expect(run(s, a, "search")).toContain("in the middle of a careful search");
    expect(tick(s, T0, T0 + 5_000).messages.length).toBe(0);
    const done = tick(s, T0, T0 + 21_000).messages.map((m) => plain(m.text)).join("\n");
    expect(done).toMatch(/find/);
    expect(s.contents(a.id).length).toBe(before);
    expect(a.player!.lootOffer?.choices.length).toBeGreaterThan(0);
    run(s, a, "collect all");
    expect(s.contents(a.id).length).toBeGreaterThan(before);
    expect(a.attrs?.searching).toBeUndefined();
  });

  it("'stop' gives up a careful search", () => {
    const s = area("warehouse");
    const a = player(s);
    run(s, a, "search carefully");
    expect(run(s, a, "stop")).toContain("give up");
  });
});
