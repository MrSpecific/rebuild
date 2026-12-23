// Rough edges found by playing from the start as someone new.
import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { arrive, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { AreaState } from "../src/engine/state";

const NOW = 1000 * HOUR;
function setup(id = "yard") {
  const s = new AreaState({ id, name: "Yard", desc: "A bare yard.", region: "r", outdoor: true, tags: ["lit"], exits: [{ dir: "north", to: "next" }] },
    withConfig({ minds: { enabled: false } }));
  s.weather = { condition: "clear", tempC: 1, windKph: 5 } as any;
  initArea(s, NOW); const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const i of s.held(me.id)) s.remove(i.id); me.equipment = {};
  const run = (line: string) => handle(s, me.id, line, { now: NOW, realNow: NOW }).messages.filter((m) => Array.isArray(m.to) && m.to.includes(me.id)).map((m) => plain(m.text)).join("\n");
  return { s, me, run };
}

describe("a new player's first hour", () => {
  it("eats and drinks with a bare command: the one thing you have, or a numbered choice", () => {
    const { s, me, run } = setup();
    expect(run("eat")).toBe("You have nothing to eat.");
    s.give(me, "canned_food", NOW); s.give(me, "canned_food", NOW); s.give(me, "water_bottle", NOW);
    expect(run("eat")).toMatch(/^You eat a dented can of beans/);
    expect(run("drink")).toMatch(/^You drink a bottle of filtered water/);
    s.give(me, "jerky", NOW);
    expect(run("eat")).toMatch(/Eat what\?\n {2}1\) .*\n {2}2\) /);
    expect(run("1")).toMatch(/^You eat /);
  });

  it("numbers the people it asks about, and lets you change your mind with a gesture", () => {
    const { s, run } = setup();
    s.spawn("feral_dog", { area: s.area.id }, NOW); s.spawn("feral_chicken", { area: s.area.id }, NOW);
    expect(run("pet")).toMatch(/Pet which animal\?\n {2}1\) /);
    expect(run("2")).not.toContain("You don't see");
    run("pet");
    expect(run("dance")).toBe("You dance a few steps.");
  });

  it("doesn't repeat the sky on every step, but always tells you when you look", () => {
    const a = setup(), b = setup("next");
    expect(a.run("look")).toContain("The sky is clear");
    const walk = () => {
      b.s.add(structuredClone({ ...a.me, id: "p:bo", name: "Bo", loc: { area: "next" } }));
      return plain(arrive(b.s, "p:bo", NOW, "south").messages.filter((m) => m.to.includes("p:bo")).map((m) => m.text).join("\n"));
    };
    expect(walk()).not.toContain("The sky is clear");
    b.s.weather = { ...b.s.weather!, condition: "rain" };
    expect(walk()).toContain("Rain hammers");
  });

  it("takes what's lying about with take all, but leaves the dead where they are", () => {
    const { s, me, run } = setup();
    const raider = s.spawn("raider", { area: s.area.id }, NOW);
    s.add({ id: `c${raider.id}`, kind: "item", name: "the corpse of a raider", keywords: ["corpse", "body"], desc: "Dead.", loc: { area: s.area.id }, updatedAt: NOW,
      item: { weight: 1, value: 0 }, container: { capacity: 100 }, decay: { startedAt: NOW, stages: [] } } as any);
    s.remove(raider.id); s.spawn("knife", { area: s.area.id }, NOW); s.spawn("rag", { area: s.area.id }, NOW);
    run("take all");
    expect(s.contents(me.id).map((i) => i.template)).toEqual(["knife", "rag"]);
    run("take corpse"); // asked for by name, it's yours
    expect(s.contents(me.id).some((i) => i.name.includes("corpse"))).toBe(true);
  });

  it("knows the other words for jobs, and what can't be climbed", () => {
    const { run } = setup();
    expect(run("missions")).toContain("no jobs on");
    expect(run("climb tree")).toBe("There's no tree here to climb.");
  });
});
