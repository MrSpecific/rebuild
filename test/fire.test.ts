import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { advance, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { areaBurning, flammability, startAreaFire } from "../src/engine/fire";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { hasStatus } from "../src/engine/statuses";
import type { Entity } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 12 * HOUR;
function setup(id = "fields") {
  const s = new AreaState(getArea(id)!, withConfig(), mulberry32(11));
  s.zones = ZONES;
  initArea(s, T0);
  s.weather = { condition: "clear", tempC: 15, windKph: 5, source: "test" };
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const a = newPlayer(s, "Ana", T0);
  login(s, a.id, T0);
  let now = T0;
  const run = (line: string, who: Entity = a) =>
    handle(s, who.id, line, { now, realNow: now }).messages.filter((m) => m.to !== "room" && m.to.includes(who.id)).map((m) => plain(m.text)).join("\n");
  const pass = (mins: number) => {
    now += mins * MINUTE;
    return advance(s, now);
  };
  return { s, a, run, pass, now: () => now };
}

describe("fire", () => {
  it("a torch needs something to light it, lights the dark, and burns out to charcoal", () => {
    const { s, a, run, pass } = setup();
    s.give(a, "torch", T0);
    expect(run("light torch")).toMatch(/something to start a fire/);
    s.give(a, "lighter", T0);
    expect(run("light torch")).toContain("You light the torch with");
    const torch = s.contents(a.id).find((e) => e.template === "torch")!;
    expect(torch.attrs?.lit).toBe(true);
    pass(s.config.fire.torchHours * 60 + 1);
    expect(s.contents(a.id).some((e) => e.template === "torch")).toBe(false);
    expect(s.countOf(a.id, "charcoal")).toBe(1);
  });

  it("burning fuel feeds a campfire; douse puts it out", () => {
    const { s, a, run } = setup();
    s.give(a, "firewood", T0, 2);
    run("build fire");
    const fire = s.here().find((e) => e.template === "campfire")!;
    const before = fire.decay!.startedAt;
    s.give(a, "plank", T0);
    expect(run("burn plank")).toMatch(/feed .* to the fire/);
    expect(fire.decay!.startedAt).toBeGreaterThan(before);
    expect(run("warm up")).toMatch(/Warmth soaks/);
    expect(hasStatus(a, "warm", T0)).toBe(true);
    expect(run("put out fire")).toMatch(/fire's out|until it's out/);
    expect(fire.attrs?.fire).toBeFalsy();
  });

  it("burning an area asks first, then hurts but never kills, spreads, and burns out scorched", () => {
    const { s, a, run, pass } = setup();
    s.give(a, "lighter", T0);
    s.spawn("rag", { area: s.area.id }, T0);
    expect(flammability(s, T0)).toBe(3);
    s.config.fire.spreadChancePerHour = 1;
    expect(run("set fire to the place")).toMatch(/again to do it/);
    expect(areaBurning(s, T0)).toBe(false);
    const lit = handle(s, a.id, "burn area", { now: T0, realNow: T0 });
    expect(areaBurning(s, T0)).toBe(true);
    expect(lit.host.some((h) => h.type === "fire" && h.level === 0)).toBe(true);
    expect(run("look")).toMatch(/ablaze|Fire is burning/);
    let spread = false;
    for (let i = 0; i < 12; i++) {
      const o = pass(10);
      if (o.host.some((h) => h.type === "fire" && h.level > 0)) spread = true;
    }
    expect(a.stats!.hp).toBeGreaterThanOrEqual(1);
    expect(hasStatus(a, "smoke", T0 + 2 * HOUR)).toBe(true);
    expect(s.here().some((e) => e.template === "rag")).toBe(false);
    expect(spread).toBe(true);
    pass(5 * 60);
    expect(areaBurning(s, T0 + 7 * HOUR)).toBe(false);
    expect(run("look")).toContain("scorched black");
    expect(flammability(s, T0 + 7 * HOUR)).toBe(0);
  });

  it("rain stops a fire catching; safe places can't be burned", () => {
    const { s, a, run } = setup();
    s.give(a, "lighter", T0);
    s.weather = { condition: "rain", tempC: 10, windKph: 10, source: "test" };
    run("burn area");
    expect(run("burn area")).toMatch(/soaked/);
    const camp = setup("camp_bunker");
    camp.s.give(camp.a, "lighter", T0);
    expect(camp.run("burn area")).toMatch(/Not here/);
  });

  it("water knocks a burning area back", () => {
    const { s, a, run } = setup();
    startAreaFire(s, T0, 2, "someone");
    expect(s.fire!.level).toBe(2);
    for (const e of s.contents(a.id)) if (/water/.test(e.template ?? "")) s.remove(e.id);
    expect(run("douse fire")).toMatch(/need water/);
    s.give(a, "water_bottle", T0, 2);
    run("douse fire");
    expect(s.fire!.level).toBe(1);
    expect(run("douse fire")).toContain("The fire's out");
    expect(areaBurning(s, T0)).toBe(false);
  });
});
