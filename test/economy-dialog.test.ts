import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer, arrive } from "../src/engine/engine";
import { priceFor } from "../src/engine/economy";
import { plain } from "../src/engine/markup";
import { mulberry32, type Rng } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity, Outcome } from "../src/engine/types";
import { ZONES, getArea, neighbourNames } from "../src/world/world";

const T0 = 1_000 * HOUR;
function area(id: string, rng: Rng = mulberry32(7)) {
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
const text = (o: Outcome) => o.messages.map((m) => plain(m.text)).join("\n");
const run = (s: AreaState, p: Entity, line: string, now = T0) => text(handle(s, p.id, line, { now, realNow: now }));
/** Pick a dialogue answer by (part of) its text. */
function answer(s: AreaState, p: Entity, shown: string, option: string, now = T0): string {
  const n = new RegExp(`(\\d+)\\) [^\\n]*${option}`).exec(shown)?.[1];
  if (!n) throw new Error(`no option "${option}" in:\n${shown}`);
  return run(s, p, n, now);
}

describe("money", () => {
  it("prices rise as a trader's stock runs down, and recover over time", () => {
    const s = area("camp_square");
    const a = player(s);
    const t = s.here().find((e) => e.npc?.role === "trader")!;
    s.give(a, "scrap", T0, 200);
    const first = priceFor(s, t, "bandage", "buy");
    run(s, a, "buy 3 bandage with scrap");
    const after = priceFor(s, t, "bandage", "buy");
    expect(after).toBeGreaterThan(first);
    run(s, a, "list", T0 + 24 * HOUR);
    expect(priceFor(s, t, "bandage", "buy")).toBe(first);
  });

  it("world flags and the trader's mood move prices", () => {
    const s = area("camp_square");
    const t = s.here().find((e) => e.npc?.role === "trader")!;
    const base = priceFor(s, t, "rope", "buy");
    s.worldFlags["price:rope"] = 2;
    expect(priceFor(s, t, "rope", "buy")).toBeGreaterThanOrEqual(base * 2 - 1);
    s.worldFlags["price:rope"] = 1;
    t.npc!.mind = { mood: 100, fear: 0, hunger: 0, boredom: 0 };
    expect(priceFor(s, t, "rope", "buy")).toBeLessThan(base);
  });

  it("sell, value, barter and the wallet", () => {
    const s = area("camp_square");
    const a = player(s);
    s.give(a, "hide", T0);
    expect(run(s, a, "value hide")).toMatch(/would give you \$\d+ or \d+ scrap/);
    const before = s.countOf(a.id, "dollars");
    expect(run(s, a, "sell hide for cash")).toMatch(/You sell an animal hide for \$\d+/);
    expect(s.countOf(a.id, "dollars")).toBeGreaterThan(before);
    s.give(a, "pipe", T0);
    s.give(a, "scrap", T0, 50);
    expect(run(s, a, "barter pipe for rope with scrap")).toMatch(/You trade a length of steel pipe for a coil of nylon rope/);
    expect(run(s, a, "wallet")).toMatch(/Your money:\n\s+\$\d+/);
  });

  it("odd jobs pay at hubs, with a cooldown, and not elsewhere", () => {
    const s = area("camp_square");
    const a = player(s);
    const before = s.countOf(a.id, "dollars");
    run(s, a, "work odd jobs");
    let paid = "";
    for (let i = 0; i < s.config.work.tasks; i++) paid = run(s, a, "1");
    expect(paid).toMatch(/get paid \$\d+/);
    expect(s.countOf(a.id, "dollars")).toBeGreaterThan(before);
    expect(run(s, a, "work")).toContain("done a shift recently");
    const street = area("main_street");
    expect(run(street, player(street, "Ben"), "work")).toContain("no work going here");
  });
});

describe("dialogue and missions", () => {
  it("the ferryman offers a mission in dialogue; finishing it earns a free ferry pass", () => {
    const s = area("river_landing");
    const a = player(s);
    let o = run(s, a, "talk to ferryman");
    expect(o).toMatch(/1\) /);
    o = answer(s, a, o, "Need a hand");
    o = answer(s, a, o, "Deal");
    expect(o).toMatch(/two coils of rope/i);
    expect(o).toContain("Quest accepted: Rope for the Nets");
    s.give(a, "rope", T0, 2);
    o = answer(s, a, run(s, a, "talk to ferryman"), "I brought rope");
    o = answer(s, a, o, "All yours");
    expect(o).toContain("Free ferry for you");
    expect(s.countOf(a.id, "rope")).toBe(0);
    for (const i of s.contents(a.id)) if (i.template === "scrap") s.remove(i.id);
    const go = handle(s, a.id, "south", { now: T0, realNow: T0 });
    expect(go.transfers[0]?.to).toBe("marsh_jetty");
    expect(text(go)).toContain("waves you aboard for free");
  });

  it("options appear only when their conditions hold, and 0 says goodbye", () => {
    const s = area("pump_yard");
    const a = player(s);
    const o = run(s, a, "talk mara");
    expect(o).not.toContain("Who's Jonah");
    expect(o).not.toContain("I've got the filter cartridge");
    expect(run(s, a, "0")).toContain("You say goodbye");
    expect(() => run(s, a, "7")).not.toThrow();
  });

  it("trust unlocks secrets", () => {
    const s = area("pump_yard");
    const a = player(s);
    let o = answer(s, a, run(s, a, "talk mara"), "How long have you kept");
    o = answer(s, a, o, "Your brother");
    expect(o).not.toContain("Do you think he's alive");
    (a.attrs!.trust as Record<string, number>).mara = 5;
    o = answer(s, a, run(s, a, "talk mara"), "Who's Jonah");
    expect(answer(s, a, o, "Do you think he's alive")).toContain("Jonah's not dead");
  });

  it("Old Tom sends you to the marsh; visiting it completes the mission", () => {
    const s = area("camp_square");
    let a = player(s);
    let o = answer(s, a, run(s, a, "talk tom"), "Any news");
    answer(s, a, o, "I'll go and look");
    const v = area("stilt_village");
    a = v.receive(s.extract(a.id))!;
    arrive(v, a.id, T0, "east");
    a = s.receive(v.extract(a.id))!;
    o = answer(s, a, run(s, a, "talk tom"), "still standing");
    expect(answer(s, a, o, "Smoke in every chimney")).toContain("That's worth something");
  });

  it("generic people get a generated backstory the game master can read", () => {
    const s = area("river_landing");
    const sv = s.here().find((e) => e.template === "survivor")!;
    const story = sv.attrs?.backstory as { summary: string; past: string[] };
    expect(story.summary).toMatch(/once .*, now a survivor/);
    const a = player(s);
    expect(run(s, a, `@story ${sv.keywords[0]}`, T0)).toBeTruthy();
  });
});
