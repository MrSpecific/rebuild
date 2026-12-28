import { describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { exitsView, pickerTargets, visitFriend, wayEnergy } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { endOfTrip, handle, initArea, login, logout, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { ownTrip, planLongTravel, roadMs, tripOf } from "../src/engine/trips";
import type { Exit, Outcome } from "../src/engine/types";
import { getArea, ZONES } from "../src/world/world";

setWorldLookup(getArea);
const T0 = 1000 * HOUR;
const text = (out: Outcome) => plain(out.messages.map(m => m.text).join("\n"));

function setup(hours = 24, energy = 100) {
  const road: Exit = { dir: "east", to: "camp_square", kind: "road", overland: { hours } };
  const def = { ...getArea("pdx_x_e_water_stark")!, exits: [road, { dir: "north", to: "camp_square" } as Exit] };
  const s = new AreaState(def, withConfig(), mulberry32(3));
  s.zones = ZONES;
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc" || e.attrs?.ride) s.remove(e.id);
  const join = (name: string, energy: number) => {
    const p = newPlayer(s, name, T0);
    login(s, p.id, T0);
    Object.assign(p.needs!, { energy, hunger: 0, thirst: 0 });
    return p;
  };
  const a = join("Ana", energy);
  // Keep simulation time fixed to test the real-world deadline independently.
  const type = (line: string, elapsed = 0) => handle(s, a.id, line, { now: T0, realNow: T0 + elapsed, trips: "start" });
  const end = (elapsed = ownTrip(s, a)!.total) => endOfTrip(s, a.id, { now: T0, realNow: T0 + elapsed });
  return { s, a, road, join, type, end };
}

describe("long travel with recovery stops", () => {
  it("crosses a road costing more than maximum energy, after a real wait", () => {
    const { s, a, road, type, end } = setup();
    expect(wayEnergy(s, a, road)).toBeGreaterThan(100);
    const before = { ...a.needs! };
    const off = type("east");
    expect(text(off)).toContain("recovery stops");
    expect(text(off)).toContain("real time");
    expect(off.transfers).toEqual([]);
    expect(a.needs).toEqual(before);
    const trip = ownTrip(s, a)!;
    expect(trip.total).toBeGreaterThan(roadMs(s.config.trips, 24, "go"));
    expect(end(trip.total - 1).transfers).toEqual([]);
    expect(ownTrip(s, a)?.until).toBe(trip.until);
    expect(a.needs!.energy).toBeLessThan(before.energy!);
    expect(a.needs!.hunger).toBeGreaterThan(before.hunger);
    const arrived = end(trip.total);
    expect(arrived.transfers).toContainEqual({ entity: a.id, to: road.to, dir: road.dir });
    expect(a.needs!.energy).toBeCloseTo(s.config.trips.longTravel.arrivalEnergy);
    expect(a.needs!.hunger).toBeGreaterThan(before.hunger);
    expect(a.needs!.thirst).toBeGreaterThan(before.thirst);
    expect(text(arrived)).toContain("arrive exhausted");
    const paid = { ...a.needs! };
    expect(end(trip.total + 1).transfers).toEqual([]);
    expect(a.needs).toEqual(paid);
  });

  it("also waits without the optional timer context, even starting with zero energy", () => {
    const { s, a, end } = setup(4, 0);
    expect(handle(s, a.id, "east", { now: T0, realNow: T0 }).transfers).toEqual([]);
    expect(ownTrip(s, a)?.longTravel).toBeDefined();
    expect(end().transfers).toHaveLength(1);
    const local = setup(4, 0);
    expect(text(local.type("north"))).toContain("exhausted");
    expect(ownTrip(local.s, local.a)).toBeUndefined();
  });

  it("keeps the normal duration and energy bill when recovery isn't needed", () => {
    const { s, a, road, type, end } = setup(2);
    const cost = wayEnergy(s, a, road);
    type("east");
    expect(ownTrip(s, a)?.longTravel).toBeUndefined();
    expect(ownTrip(s, a)?.total).toBe(roadMs(s.config.trips, 2, "go"));
    expect(end().transfers).toHaveLength(1);
    expect(a.needs!.energy).toBeCloseTo(100 - cost);
  });

  it("scales extra time with the deficit and burden, with a finite maximum", () => {
    const cfg = withConfig();
    const plan = (energy: number, cost = 80, load = 1) => planLongTravel(cfg, [{ id: "a", energy, cost }], load)!;
    expect(planLongTravel(cfg, [{ id: "a", energy: 85, cost: 80 }])).toBeUndefined();
    expect(plan(80).extraMs).toBe(cfg.trips.longTravel.leastMs);
    expect(plan(0).extraMs).toBeGreaterThan(plan(50).extraMs);
    expect(plan(50, 80, 2).extraMs).toBe(plan(50).extraMs * 2);
    expect(plan(0, 100_000).extraMs).toBe(cfg.trips.longTravel.mostMs);
  });

  it("shows recovery time on exits and preserves the deadline across repeat clicks", () => {
    const { s, a, type } = setup();
    expect(JSON.stringify(exitsView(s, a))).toContain("recovery stops");
    type("east");
    const trip = structuredClone(ownTrip(s, a));
    type("look", 1000);
    type("east", 2000);
    expect(ownTrip(s, a)).toMatchObject({ until: trip!.until, total: trip!.total, longTravel: trip!.longTravel });
    expect(ownTrip(s, a)!.progress!.fraction).toBeGreaterThan(0);
  });

  it("offers long routes in the command picker even when exhausted", () => {
    const { s, a } = setup(24, 0);
    const targets = pickerTargets(s, a, T0);
    const options = (targets.exits ?? []).map(o => o.fill);
    expect(options).toContain("east");
    expect(options).not.toContain("north");
    expect((targets.rushable ?? []).map(o => o.fill)).not.toContain("east");
    expect((targets.sneakable ?? []).map(o => o.fill)).not.toContain("east");
  });

  it("stop cancels recovery while retaining the costs already paid", () => {
    const { s, a, type, end } = setup(12, 10);
    const before = { ...a.needs! };
    type("east");
    const total = ownTrip(s, a)!.total;
    type("stop", total / 2);
    expect(ownTrip(s, a)).toBeUndefined();
    expect(end(total).transfers).toEqual([]);
    expect(a.needs!.energy).toBeCloseTo((before.energy! + s.config.trips.longTravel.arrivalEnergy) / 2);
    expect(a.needs!.hunger).toBeGreaterThan(before.hunger);
  });

  it("keeps progressing and arrives while logged out", () => {
    const { s, a, type, end } = setup(12, 10);
    type("east");
    const trip = ownTrip(s, a)!;
    logout(s, a.id, T0, T0 + trip.total / 2);
    expect(ownTrip(s, a)?.until).toBe(trip.until);
    expect(a.needs!.hunger).toBeCloseTo(24);
    expect(end(trip.total).transfers).toHaveLength(1);
    expect(a.player!.online).toBe(false);
    expect(a.needs!.energy).toBeCloseTo(s.config.trips.longTravel.arrivalEnergy);
  });

  it("persists the deadline and recovery plan in the player record", () => {
    const { s, a, type } = setup();
    type("east");
    const trip = structuredClone(ownTrip(s, a)!);
    const saved = JSON.parse(JSON.stringify(s.extract(a.id)));
    const restored = setup();
    restored.s.extract(restored.a.id);
    const p = restored.s.receive(saved)!;
    expect(ownTrip(restored.s, p)).toEqual(trip);
    const arrived = endOfTrip(restored.s, p.id, { now: T0, realNow: trip.until });
    expect(arrived.transfers).toHaveLength(1);
    expect(p.needs!.energy).toBe(s.config.trips.longTravel.arrivalEnergy);
  });

  it.each(["hunger", "thirst"] as const)("keeps a route to supplies available at maximum %s", need => {
    const { s, a, type, end } = setup();
    a.needs![need] = 100;
    type("east");
    expect(ownTrip(s, a)).toBeDefined();
    expect(end().transfers[0]?.to).toBe("camp_square");
  });

  it.each(["fare", "tool", "combat"])("doesn't bypass the %s requirement", blocker => {
    const { s, a, road, type } = setup();
    if (blocker === "fare") road.fare = { template: "coin", qty: 100_000 };
    if (blocker === "tool") road.requires = "saw";
    if (blocker === "combat") s.spawn("feral_dog", { area: s.area.id }, T0).attrs!.target = a.id;
    const off = type("east");
    expect(off.transfers).toEqual([]);
    expect(ownTrip(s, a)).toBeUndefined();
    expect(text(off)).not.toBe("");
  });

  it("gives tired companions recovery time without exhausting a rested leader", () => {
    const { s, a, road, join, type, end } = setup(2);
    const b = join("Bo", 0);
    b.player!.following = a.name;
    const cost = wayEnergy(s, a, road);
    type("east");
    expect(tripOf(s, b)).toBe(ownTrip(s, a));
    const late = join("Cat", 0);
    late.player!.following = a.name;
    const arrived = end();
    expect(arrived.transfers.map(t => t.entity)).toEqual([a.id, b.id]);
    expect(a.needs!.energy).toBeCloseTo(100 - cost);
    expect(b.needs!.energy).toBe(s.config.trips.longTravel.arrivalEnergy);
    expect(late.needs!.energy).toBe(0);
    expect(ownTrip(s, a)).toBeUndefined();
  });

  it("rejects a changed route instead of spending recovery on another destination", () => {
    const { s, a, road, type, end } = setup();
    type("east");
    road.to = "fish_market";
    const arrived = end();
    expect(arrived.transfers).toEqual([]);
    expect(text(arrived)).toContain("way changed");
    expect(a.needs!.energy).toBeCloseTo(s.config.trips.longTravel.arrivalEnergy);
    expect(ownTrip(s, a)).toBeUndefined();
  });

  it("uses recovery for region travel and starts the cooldown only on arrival", () => {
    const { s, a, type, end } = setup(1, 0);
    const zone = ZONES.find(z => z.id !== s.area.zone)!;
    expect(text(type(`travel ${zone.id}`))).toContain("recovery stops");
    const trip = ownTrip(s, a)!;
    expect(trip.total).toBeGreaterThan(s.config.trips.journeyMs);
    expect(a.player!.lastTravelAt).toBeUndefined();
    expect(end().transfers).toEqual([{ entity: a.id, to: zone.hub }]);
    expect(a.needs!.energy).toBe(s.config.trips.longTravel.arrivalEnergy);
    expect(a.player!.lastTravelAt).toBe(trip.until);
  });

  it("carries completed recovery through the friend lookup, but rejects a moved friend", () => {
    for (const moved of [false, true]) {
      const { s, a, end } = setup(1, 0);
      const friend = { name: "Bo", area: "camp_square", place: "the camp" };
      visitFriend(s, a, friend, { now: T0, realNow: T0, trips: "start" });
      const trip = ownTrip(s, a)!;
      const request = end().host.find(r => r.type === "visit");
      expect(request?.type).toBe("visit");
      if (request?.type !== "visit") throw new Error("missing friend lookup");
      expect(request.completedTrip).toEqual(trip);
      const arrived = visitFriend(s, a, { ...friend, ...(moved ? { area: "fish_market" } : {}) }, {
        now: T0, realNow: trip.until, trips: "end", completedTrip: request.completedTrip,
      });
      expect(arrived.transfers).toEqual(moved ? [] : [{ entity: a.id, to: friend.area }]);
      expect(a.needs!.energy).toBeCloseTo(s.config.trips.longTravel.arrivalEnergy);
      expect(ownTrip(s, a)).toBeUndefined();
    }
  });
});
