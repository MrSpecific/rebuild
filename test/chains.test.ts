// Scripted runs of the common "find it, then use it" chains: whatever a search hands you
// must be usable by the command that asks for it, and shortfalls must say what's missing.
import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

function setup(id: string, seed = 7) {
  const s = new AreaState(getArea(id)!, withConfig(), mulberry32(seed));
  s.zones = ZONES;
  let now = 1_000 * HOUR + 12 * HOUR;
  initArea(s, now);
  const a = newPlayer(s, "Ana", now);
  login(s, a.id, now);
  const run = (line: string) => {
    const o = handle(s, a.id, line, { now, realNow: now });
    return o.messages.filter((m) => m.to !== "room" && m.to.includes(a.id)).map((m) => plain(m.text)).join("\n");
  };
  /** Let time pass (searches finish, cooldowns clear) and keep Ana fed and rested. */
  const pass = (mins: number) => {
    now += mins * MINUTE;
    tick(s, now, now);
    a.needs = { hunger: 0, thirst: 0, energy: 100 } as Entity["needs"];
  };
  const count = (t: string) => s.countOf(a.id, t);
  return { s, a, run, pass, count };
}

describe("find it, then use it", () => {
  it("regression: one armful of firewood found, 'build fire' says you need two and how many you have", () => {
    const { s, a, run } = setup("fields");
    s.give(a, "firewood", 0);
    const msg = run("build fire");
    expect(msg).toMatch(/2× armful of firewood \(you have 1\)/);
    expect(msg).toContain("'find wood'");
  });

  it("find wood, build fire, cook: chosen wood goes in your pack and counts", () => {
    const { s, a, run, pass, count } = setup("fields");
    for (let i = 0; i < 60 && count("firewood") + count("plank") < 2; i++) {
      run("find wood"); run("collect all");
      pass(30);
    }
    expect(count("firewood") + count("plank")).toBeGreaterThanOrEqual(2);
    expect(run("build fire")).toContain("You make a crackling campfire");
    s.give(a, "raw_meat", 0);
    expect(run("cook")).toMatch(/You cook over the fire/);
  });

  it("materials on the ground right here count too", () => {
    const { s, a, run } = setup("fields");
    s.give(a, "firewood", 0);
    s.spawn("firewood", { area: s.area.id }, 0);
    expect(run("build fire")).toContain("You make a crackling campfire");
    expect(s.here().some((e) => e.template === "firewood")).toBe(false);
  });

  it("hunt, butcher, craft from the hide, cook the meat", () => {
    const { s, a, run, pass, count } = setup("fields");
    for (let i = 0; i < 40 && !s.here().some((e) => e.kind === "item" && e.attrs?.yields); i++) {
      run("hunt");
      pass(20);
    }
    expect(s.here().some((e) => e.kind === "item" && e.attrs?.yields)).toBe(true);
    expect(run("butcher")).toMatch(/you butcher/i);
    expect(count("hide") + count("raw_meat")).toBeGreaterThan(0);
    if (count("hide")) {
      s.give(a, "rag", 0);
      expect(run("craft hide pouch")).toContain("You make");
    }
    s.give(a, "firewood", 0, 2);
    run("build fire");
    if (count("raw_meat")) expect(run("cook")).toMatch(/You cook/);
  });

  it("search for a pry tool, then pry the boxcar with it", () => {
    const { s, a, run, pass } = setup("rail_yard");
    for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
    // Start empty-handed apart from what a search turns up.
    for (const e of s.contents(a.id)) if (/pry/.test(JSON.stringify(e.attrs?.tags ?? []))) s.remove(e.id);
    expect(run("pry boxcar")).toMatch(/You need .*pry/i);
    let found = false;
    for (let i = 0; i < 80 && !found; i++) {
      run("find metal"); run("collect all");
      pass(30);
      found = s.contents(a.id).some((e) => /pry/.test(JSON.stringify(e.attrs?.tags ?? [])));
    }
    expect(found).toBe(true);
    let opened = "";
    for (let i = 0; i < 10 && !/open|gives|slides/i.test(opened); i++) {
      opened = run("pry boxcar");
      pass(5);
    }
    expect(s.scene["boxcar"]).toBe("open");
  });

  it("a missing tool that's lying right here is pointed out", () => {
    const { s, a, run } = setup("fields");
    for (const e of s.contents(a.id)) if (e.attrs?.blade || /blade/.test(JSON.stringify(e.attrs?.tags ?? []))) s.remove(e.id);
    s.give(a, "hide", 0);
    s.give(a, "rag", 0);
    s.spawn("knife", { area: s.area.id }, 0);
    expect(run("craft hide pouch")).toMatch(/right here, 'get knife'/);
  });

  it("using something that's on the ground picks it up first", () => {
    const { s, a, run } = setup("fields");
    for (const e of s.contents(a.id)) s.remove(e.id);
    s.spawn("canned_food", { area: s.area.id }, 0);
    s.spawn("pipe", { area: s.area.id }, 0);
    s.spawn("bandage", { area: s.area.id }, 0);
    a.needs!.hunger = 60;
    a.stats!.hp = 3;
    expect(run("eat beans")).toMatch(/You take .*beans[\s\S]*You eat/);
    expect(run("wield pipe")).toMatch(/You take .*pipe[\s\S]*You wield/);
    expect(run("bandage me")).toContain("You bandage yourself");
  });
});
