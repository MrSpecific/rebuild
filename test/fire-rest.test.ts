import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { login, newPlayer } from "../src/engine/engine";
import { createCampfire, douse, feedCampfire } from "../src/engine/fire";
import { scripted } from "../src/engine/rng";
import { advance, advanceEntity } from "../src/engine/sim";
import { AreaState, Out } from "../src/engine/state";
import "../src/world/world";

const NOW = 1008 * HOUR + 12 * HOUR;
function setup(cover: "open" | "inside" | "safe" = "open", mode: "rest" | "sleep" = "rest") {
  const s = new AreaState({ id: "camp", name: "Camp", desc: "A quiet campsite.", region: "test", outdoor: cover !== "inside", safe: cover === "safe", exits: [] },
    withConfig({ needs: { hungerPerHour: 0, thirstPerHour: 0 }, idle: { afterMinutes: 10000 }, energy: { drainPerHour: 0 }, minds: { enabled: false } }), scripted([20]));
  s.now = NOW;
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  for (const item of s.held(p.id)) s.remove(item.id); p.equipment = {};
  p.conditions = { resting: mode }; p.needs!.energy = 0; delete p.player!.quietAt;
  const step = (hours: number) => advanceEntity(s, p, NOW + hours * HOUR, new Out());
  return { s, p, step };
}

describe("resting beside a fire", () => {
  it.each(["open", "inside", "safe"] as const)("improves sitting and sleeping recovery in an %s place", cover => {
    for (const mode of ["rest", "sleep"] as const) {
      const cold = setup(cover, mode), warm = setup(cover, mode);
      createCampfire(warm.s, NOW); cold.step(0.5); warm.step(0.5);
      const c = warm.s.config.energy, base = mode === "rest" ? c.restPerHour : c.sleepPerHour;
      expect(warm.p.needs!.energy).toBeCloseTo((base * c.shelterMult + c.fireRestPerHour) * 0.5);
      expect(warm.p.needs!.energy).toBeGreaterThan(cold.p.needs!.energy!);
    }
  });

  it.each([false, true])("counts only the time before burnout, with fire first in storage: %s", fireFirst => {
    const g = setup(), fire = createCampfire(g.s, NOW); fire.decay!.stages[0]!.hours = 0.25;
    if (fireFirst) { g.s.entities.delete(g.p.id); g.s.entities.set(g.p.id, g.p); }
    advance(g.s, NOW + HOUR);
    // 15 minutes at 92.5/hour, then 45 minutes at 55/hour.
    expect(g.p.needs!.energy).toBeCloseTo(64.375); expect(fire.attrs!.fire).toBeUndefined();
  });

  it("does not grant warmth before the fire was lit, or stack overlapping fires", () => {
    const g = setup(); createCampfire(g.s, NOW + 0.25 * HOUR); createCampfire(g.s, NOW + 0.25 * HOUR);
    g.step(0.5);
    expect(g.p.needs!.energy).toBeCloseTo(55 * 0.25 + 92.5 * 0.25);
  });

  it("keeps the bonus while sitting idle, but only until the fire burns out", () => {
    const g = setup(), fire = createCampfire(g.s, NOW);
    fire.decay!.stages[0]!.hours = 0.25;
    g.p.player!.quietAt = NOW + 0.125 * HOUR;
    g.step(1);
    expect(g.p.needs!.energy).toBeCloseTo(92.5 * 0.25 + 55 * 0.75);
  });

  it("stoking extends the heat without pretending the fire was lit later", () => {
    const g = setup(), fire = createCampfire(g.s, NOW); g.step(0.25);
    expect(feedCampfire(g.s, fire, 2, NOW + 0.25 * HOUR)).toBe(true);
    expect(fire.decay!.startedAt).toBeGreaterThan(NOW + 0.5 * HOUR);
    g.step(0.5); expect(g.p.needs!.energy).toBeCloseTo(46.25);
  });

  it("stops the fireside bonus when the fire is doused", () => {
    const g = setup(), fire = createCampfire(g.s, NOW); g.s.give(g.p, "water_bottle", NOW);
    g.step(0.25); douse(g.s, g.p, "fire", NOW + 0.25 * HOUR);
    expect(fire.attrs!.fire).toBeUndefined(); g.step(0.5);
    expect(g.p.needs!.energy).toBeCloseTo(92.5 * 0.25 + 55 * 0.25);
  });

  it("leaves standing recovery unchanged and does not count a distant fire or a carried torch", () => {
    const standing = setup(); delete standing.p.conditions!.resting; createCampfire(standing.s, NOW);
    standing.step(0.5); expect(standing.p.needs!.energy).toBe(0);
    const distant = setup(); createCampfire(distant.s, NOW).loc.area = "elsewhere";
    distant.s.give(distant.p, "torch", NOW).attrs!.lit = true;
    distant.step(0.5); expect(distant.p.needs!.energy).toBe(27.5);
  });

  it("works for everyone resting by a shared fire and caps energy at 100", () => {
    const g = setup(), other = newPlayer(g.s, "Bo", NOW); login(g.s, other.id, NOW);
    other.conditions = { resting: "rest" }; other.needs!.energy = 90;
    createCampfire(g.s, NOW); advance(g.s, NOW + 0.5 * HOUR);
    expect(g.p.needs!.energy).toBeCloseTo(46.25); expect(other.needs!.energy).toBe(100);
  });

  it("also recognizes a permanent cooking hearth", () => {
    const g = setup("inside"); g.s.area.tags = ["fire"];
    g.step(0.5); expect(g.p.needs!.energy).toBeCloseTo(46.25);
  });
});
