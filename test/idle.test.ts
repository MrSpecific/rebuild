import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { advance, handle, login, logout, newPlayer } from "../src/engine/engine";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { panelView } from "../src/engine/ui";

const T0 = 1_000 * HOUR;

function setup() {
  const s = new AreaState({ id: "camp", name: "Camp", desc: "A quiet camp.", exits: [], safe: true, outdoor: false, region: "test" }, withConfig(), mulberry32(1));
  const p = newPlayer(s, "Ana", T0);
  login(s, p.id, T0);
  Object.assign(p.needs!, { energy: 20, hunger: 10, thirst: 10 });
  p.stats!.hp = 4;
  return { s, p };
}

/** Ticks every game half hour, as the host would. */
function pass(s: AreaState, from: number, hours: number): void {
  for (let h = 0.5; h <= hours; h += 0.5) advance(s, from + h * HOUR);
}

describe("idle and away", () => {
  it("restores energy and HP while idle, energy fastest, with a gentle rise in hunger and thirst", () => {
    const { s, p } = setup();
    pass(s, T0, 2);
    const energy = (p.needs!.energy! - 20) / 80, hp = (p.stats!.hp - 4) / 20;
    expect(energy).toBeGreaterThan(hp);
    expect(hp).toBeGreaterThan(0.4);
    expect(p.needs!.hunger).toBeGreaterThan(10);
    expect(p.needs!.hunger).toBeLessThan(12);
  });

  it("keeps draining energy while active", () => {
    const { s, p } = setup();
    for (let m = 5; m <= 120; m += 5) handle(s, p.id, "look", { now: T0 + m * MINUTE, realNow: T0 + m * MINUTE });
    expect(p.needs!.energy).toBeLessThan(20);
  });

  it("gives the same result in one step as in many", () => {
    const a = setup(), b = setup();
    pass(a.s, T0, 6);
    advance(b.s, T0 + 6 * HOUR);
    for (const k of ["energy", "hunger", "thirst"] as const) expect(a.p.needs![k]).toBeCloseTo(b.p.needs![k]!, 5);
  });

  it("rests you while logged out, says so on return, and never lets a long absence make you hungry enough to matter", () => {
    const { s, p } = setup();
    logout(s, p.id, T0 + MINUTE);
    const out = login(s, p.id, T0 + 24 * 30 * HOUR);
    expect(p.needs!.energy).toBe(100);
    expect(p.stats!.hp).toBe(p.stats!.maxHp);
    expect(p.needs!.hunger).toBe(s.config.idle.needsCap);
    expect(p.needs!.thirst).toBe(s.config.idle.needsCap);
    expect(s.config.idle.needsCap).toBeLessThan(s.config.needs.warnAt);
    expect(out.messages.map((m) => m.text).join("\n")).toContain("You rested while you were away: +80 energy, +20 HP.");
  });

  it("doesn't lower needs already past the cap, or rest anyone who is being fought", () => {
    const { s, p } = setup();
    p.needs!.hunger = 80;
    logout(s, p.id, T0 + MINUTE);
    login(s, p.id, T0 + 10 * HOUR);
    expect(p.needs!.hunger).toBeCloseTo(80, 0);
    p.needs!.energy = 50;
    const raider = s.spawn("raider", { area: "camp" }, T0 + 10 * HOUR);
    (raider.attrs ??= {}).target = p.id;
    advance(s, T0 + 12 * HOUR);
    expect(p.needs!.energy).toBeLessThan(50);
  });

  it("shows idle recovery in the panel", () => {
    const { s, p } = setup();
    expect(panelView(s, p, T0 + MINUTE).recovering).not.toContain("energy");
    expect(panelView(s, p, T0 + HOUR).recovering).toEqual(expect.arrayContaining(["energy", "hp"]));
  });
});
