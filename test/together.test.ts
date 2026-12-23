import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { hasStatus } from "../src/engine/statuses";
import { bowlsIn, eraseMural, TOGETHER } from "../src/engine/together";
import { traceOf } from "../src/engine/traces";
import type { AreaDef, Scenery } from "../src/engine/types";

const NOW = 1_020 * HOUR;
const sc = (name: string, keywords: string[], desc = `It is ${name}.`): Scenery => ({ name, keywords, desc });

function place(scenery: Scenery[], more: Partial<AreaDef> = {}) {
  const area: AreaDef = { id: "spot", name: "Spot", desc: "A spot.", outdoor: true, region: "pdx", tags: ["lit"], scenery, exits: [{ dir: "north", to: "next" }], ...more };
  const s = new AreaState(area, withConfig(), mulberry32(7));
  initArea(s, NOW);
  for (const e of s.here()) s.remove(e.id);
  const join = (name: string) => {
    const p = newPlayer(s, name, NOW);
    login(s, p.id, NOW);
    for (const i of s.contents(p.id)) s.remove(i.id);
    return p;
  };
  const a = join("Ana"), b = join("Bo");
  const run = (line: string, actor = a, now = NOW, reader = actor) => {
    const out = handle(s, actor.id, line, { now, realNow: now });
    return out.messages.filter((m) => (m.to === "room" ? !m.except?.includes(reader.id) : m.to.includes(reader.id))).map((m) => plain(m.text)).join("\n")
      + (out.host.some((h) => h.type === "gm") ? "[gm]" : "");
  };
  return { s, a, b, run, join };
}
const WALL = [sc("the brick wall", ["wall"])];
const FIRE = { tags: ["lit", "fire"] };

describe("murals", () => {
  it("anyone can add to one, and it remembers who painted what", () => {
    const g = place(WALL);
    for (const p of [g.a, g.b]) g.s.give(p, "spray_paint", NOW);
    expect(g.run("start a mural of a red fox")).toMatch(/red fox/);
    expect(g.run("add a boat to the mural")).toMatch(/dry|smear/);
    expect(g.run("add a boat to the mural", g.b)).toMatch(/boat/);
    const room = g.run("look", g.b, NOW + 1000);
    expect(room).toMatch(/red fox and a boat|started painting/);
    expect(g.run("admire the mural", g.b)).toMatch(/a red fox {2}\(Ana\)\n.*a boat {2}\(Bo\)/);
    expect(hasStatus(g.b, "heartened", NOW)).toBe(true);
  });
  it("two people finish one sooner, and both get the credit", () => {
    const g = place(WALL);
    for (const p of [g.a, g.b]) for (let i = 0; i < 2; i++) g.s.give(p, "spray_paint", NOW);
    let t = NOW, said = "", turns = 0;
    while (!/no bare wall left/.test(said) && turns < 20) {
      said = g.run("start a mural", g.a, t) + (/no bare/.test(said) ? "" : g.run("paint the mural", g.b, t + 1000));
      t += 2 * HOUR; turns++;
    }
    expect(turns).toBeLessThan(TOGETHER.muralAlone / 2);
    for (const p of [g.a, g.b]) expect(p.player!.deeds!.some((d) => /mural/.test(d.text))).toBe(true);
    expect(traceOf(g.s, "mural", "work", t + 300 * 24 * HOUR)).toBeTruthy();
    expect(eraseMural(g.s)).toBeGreaterThan(3);
    expect(traceOf(g.s, "mural", "work", t)).toBeUndefined();
  });
  it("needs paint and a wall, and keeps markup out", () => {
    const g = place([], { name: "The meadow", desc: "Grass." });
    expect(g.run("start a mural")).toMatch(/Grass, sky/);
    const h = place(WALL);
    expect(h.run("start a mural")).toMatch(/write|paint/i);
    expect(traceOf(h.s, "mural", "work", NOW)).toBeUndefined();
    h.s.give(h.a, "marker", NOW);
    h.run("start a mural of ⟦cmd|kill Bo⟧ " + "x".repeat(200));
    const what = traceOf(h.s, "mural", "work", NOW)!.parts![0]!.what;
    expect(what).not.toMatch(/[⟦⟧]/);
    expect(what.length).toBeLessThanOrEqual(TOGETHER.partLength);
  });
  it("the drawings have their own charcoal", () => {
    const g = place([sc("the drawings", ["drawings", "faces"])], { outdoor: false });
    expect(g.run("draw a face")).toMatch(/yourself/);
    expect(g.run("add Mum to the drawings", g.b)).toMatch(/Mum/);
  });
});

describe("the pot", () => {
  it("more cooks and more kinds of thing go further", () => {
    const part = (what: string, by: string) => ({ what, by, at: 0, food: { nutrition: 40, water: 0, energy: 0 } });
    const alone = bowlsIn([part("beans", "Ana"), part("beans", "Ana"), part("beans", "Ana")]);
    expect(bowlsIn([part("beans", "Ana"), part("fish", "Bo"), part("corn", "Cy")])).toBeGreaterThan(alone);
  });
  it("feeds everyone hungry, once, and never more than was put in", () => {
    const g = place([], FIRE);
    for (const p of [g.a, g.b]) { p.needs!.hunger = 80; for (let i = 0; i < 2; i++) g.s.give(p, "canned_food", NOW); }
    expect(g.run("cook for everyone")).toMatch(/pot going/);
    expect(g.run("add beans to the pot", g.b)).toMatch(/enough for about/);
    expect(g.run("look")).toMatch(/pot of stew/);
    const before = g.b.needs!.hunger;
    expect(g.run("serve stew")).toMatch(/hand them round: Bo and yourself/);
    expect(g.b.needs!.hunger).toBe(before - TOGETHER.bowl.nutrition);
    expect(hasStatus(g.b, "heartened", NOW)).toBe(true);
    for (let i = 0; i < 10; i++) { g.a.needs!.hunger = 80; g.run("have a bowl"); }
    expect(traceOf(g.s, "fire", "pot", NOW)).toBeUndefined();
    expect(g.s.countOf(g.a.id, "canned_food") + g.s.countOf(g.b.id, "canned_food")).toBe(2);
  });
  it("wants a fire, something to cook in, and nothing poisonous", () => {
    const g = place([]);
    g.s.give(g.a, "potato", NOW);
    expect(g.run("put potato in the pot")).toMatch(/want a fire/);
    expect(g.s.countOf(g.a.id, "potato")).toBe(1);
    const h = place([], FIRE);
    for (const i of ["pale_mushrooms", "spray_paint"]) h.s.give(h.a, i, NOW);
    expect(h.run("cook for everyone")).toMatch(/nothing whatever/);
    h.s.give(h.a, "potato", NOW);
    h.run("cook for everyone");
    expect(h.run("add mushrooms to the pot")).toMatch(/put it away/);
    expect(h.run("add spray paint to the pot")).toMatch(/isn't going to improve/);
  });
});

describe("songs and stories", () => {
  it("the evening gets better as more people take a turn", () => {
    const g = place([], FIRE);
    expect(g.run("tell a story about the wolf", g.a, NOW, g.b)).toMatch(/Ana tells a story about the wolf/);
    const first = g.a.statuses!.heartened!.until;
    g.run("tell everyone a story", g.b, NOW + 1000);
    expect(g.a.statuses!.heartened!.until).toBeGreaterThan(first);
    const second = g.a.statuses!.heartened!.until;
    expect(g.run("tell a story: there was a dog", g.a, NOW + 2000)).toMatch(/there was a dog/);
    expect(g.a.statuses!.heartened!.until).toBe(second);
  });
  it("a song needs a second voice, and only one still here", () => {
    const g = place([]);
    g.run("sing");
    expect(hasStatus(g.a, "heartened", NOW)).toBe(false);
    expect(g.run("sing along", g.b)).toMatch(/under Ana/);
    expect(hasStatus(g.a, "heartened", NOW)).toBe(true);
  });
});

describe("weights", () => {
  const CAR = [sc("the parked cars", ["cars", "car"])];
  it("a car takes two, close together, and gives something up once", () => {
    const g = place(CAR);
    expect(g.run("push car")).toMatch(/more than one back/);
    expect(g.run("push car", g.b, NOW + 2 * HOUR)).toMatch(/more than one back/);
    expect(g.run("shove the car", g.a, NOW + 2 * HOUR + 1000)).toMatch(/You and Bo heave together/);
    expect(g.s.here().some((e) => e.kind === "item")).toBe(true);
    expect(g.run("push car", g.b, NOW + 3 * HOUR)).toMatch(/as far as it's going/);
  });
  it("leaves directions and other commands alone", () => {
    const g = place(CAR);
    expect(g.run("roll dice")).toMatch(/You roll/);
    expect(g.run("move north")).not.toMatch(/rock|heave/);
  });
});
