import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, logout, newPlayer, endOfTrip, tick } from "../src/engine/engine";
import { ownTrip, tripOf } from "../src/engine/trips";
import { idleSince, passiveEnergySince } from "../src/engine/idle";
import { pickerTargets } from "../src/engine/commands";
import { AreaState } from "../src/engine/state";
import { scripted } from "../src/engine/rng";
import { plain } from "../src/engine/markup";
import type { Outcome } from "../src/engine/types";
import { setWorldLookup } from "../src/engine/bookmarks";
import { getArea } from "../src/world/world";
import { QUESTS, questLog } from "../src/engine/quests";
import { takeQuest } from "../src/engine/missions";

setWorldLookup(getArea);
const NOW = 1000 * HOUR;
const text = (out: Outcome) => plain(out.messages.map(m => m.text).join("\n"));
function setup(long = true, energy = 100) {
  const s = new AreaState({ id: "camp_square", name: "Road camp", desc: "A quiet camp.", region: "r", outdoor: true, safe: true, exits: [{ dir: "north", to: "pump_yard", ...(long ? { kind: "road" as const, overland: { hours: 12 } } : {}) }] }, withConfig({ minds: { enabled: false }, idle: { afterMinutes: 0.01 } }), scripted([20]));
  initArea(s, NOW);
  const me = newPlayer(s, "Ana", NOW); login(s, me.id, NOW);
  Object.assign(me.needs!, { energy, hunger: 20, thirst: 20 });
  const run = (line: string, elapsed = 0) => handle(s, me.id, line, { now: NOW, realNow: NOW + elapsed, trips: "start" });
  const start = () => { run("north"); return ownTrip(s, me)!; };
  const end = (elapsed = ownTrip(s, me)!.total) => endOfTrip(s, me.id, { now: NOW, realNow: NOW + elapsed });
  return { s, me, run, start, end };
}

describe("travel in progress", () => {
  it.each([false, true])("keeps %s long travel running while starring or abandoning missions", long => {
    const { s, me, run, start } = setup(long);
    takeQuest(s, me, QUESTS.the_rust_gang!);
    const trip = start(); expect(trip).toBeDefined();
    run("focus on the rust gang");
    expect(me.attrs!.focusedJobs).toEqual(["the_rust_gang"]); expect(ownTrip(s, me)).toBe(trip);
    run("unstar the rust gang"); expect(me.attrs!.focusedJobs).toEqual([]); expect(ownTrip(s, me)).toBe(trip);
    run("abandon the_rust_gang"); expect(questLog(me).the_rust_gang!.done).toBeUndefined();
    run("1"); expect(questLog(me).the_rust_gang!.abandoned).toBe(true); expect(ownTrip(s, me)).toBe(trip);
    if (long) expect(text(run("abandon base"))).toContain("still on the route");
  });

  it.each([false, true])("updates needs without idle recovery on %s long travel, and pays only once", long => {
    const { s, me, start, run, end } = setup(long);
    const trip = start(), budget = trip.progress!.people[me.id]!;
    tick(s, NOW, NOW + trip.total / 2);
    expect(me.needs!.energy).toBeCloseTo(100 - budget.energy / 2);
    expect(me.needs!.hunger).toBeCloseTo(20 + budget.hunger / 2);
    expect(me.needs!.thirst).toBeCloseTo(20 + budget.thirst / 2);
    expect(idleSince(s, me, NOW + HOUR)).toBeUndefined();
    run("look", trip.total / 2);
    expect(passiveEnergySince(s, me, NOW + HOUR)).toBeUndefined();
    expect(me.needs!.energy).toBeCloseTo(100 - budget.energy / 2);
    expect(end().transfers).toHaveLength(1);
    expect(me.needs!.energy).toBeCloseTo(100 - budget.energy);
    const paid = { ...me.needs! };
    end(trip.total);
    expect(me.needs).toEqual(paid);
  });

  it.each([false, true])("eats, drinks and transmits on %s long travel without changing the deadline", long => {
    const { s, me, run, start, end } = setup(long, long ? 30 : 100);
    const radio = s.give(me, "frs_radio", NOW); radio.radio!.on = true;
    const trip = start(), half = trip.total / 2;
    run("look", half);
    const before = { ...me.needs! };
    expect(text(run("eat beans", half))).toContain("You eat");
    expect(text(run("drink water", half))).toContain("You drink");
    const radioOut = run("radio say Still on the road", half);
    expect(radioOut.host.some(h => h.type === "radio")).toBe(true);
    expect(me.needs!.hunger).toBeLessThan(before.hunger);
    expect(me.needs!.thirst).toBeLessThan(before.thirst);
    expect(ownTrip(s, me)!.until).toBe(trip.until);
    const energy = me.needs!.energy!;
    expect(end().transfers).toHaveLength(1);
    expect(me.needs!.energy).toBeCloseTo(Math.max(0, energy - trip.progress!.people[me.id]!.energy / 2));
    if (long) expect(me.needs!.energy).toBeGreaterThan(s.config.trips.longTravel.arrivalEnergy);
  });

  it("cooks simple carried meals at roadside pauses and does small handcrafts", () => {
    const { s, me, start, run } = setup();
    s.give(me, "firewood", NOW, 2); s.give(me, "lighter", NOW); s.give(me, "potato", NOW); s.give(me, "rag", NOW, 2);
    const trip = start();
    expect(pickerTargets(s, me, NOW).cooking.some(p => p.fill === "bean stew")).toBe(true);
    expect(text(run("cook bean stew"))).toContain("You cook bean stew");
    expect(s.countOf(me.id, "bean_stew")).toBe(2);
    expect(s.countOf(me.id, "firewood")).toBe(1);
    const before = s.countOf(me.id, "bandage");
    expect(text(run("craft bandage"))).not.toContain("need");
    expect(s.countOf(me.id, "bandage")).toBe(before + 1);
    expect(ownTrip(s, me)!.until).toBe(trip.until);
    const groundMeat = s.spawn("raw_meat", { area: s.area.id }, NOW);
    expect(text(run("cook meat"))).toContain("nothing raw");
    expect(s.get(groundMeat.id)).toBe(groundMeat);
    expect(s.countOf(me.id, "firewood")).toBe(1);
    expect(text(run("craft workbench"))).toContain("Only small handcrafts");
    expect(ownTrip(s, me)).toBeDefined();
  });

  it("does not borrow the departure camp's fire or ground materials", () => {
    const { s, me, start, run } = setup();
    s.area.tags = ["fire"];
    s.give(me, "raw_meat", NOW);
    const rags = s.spawn("rag", { area: s.area.id }, NOW); rags.item!.qty = 2;
    start();
    expect(text(run("cook meat"))).toContain("carried firewood");
    expect(text(run("craft bandage"))).toContain("you need");
    expect(s.countOf(me.id, "raw_meat")).toBe(1);
    expect(rags.item!.qty).toBe(2);
    expect(ownTrip(s, me)).toBeDefined();
  });

  it("rejects crafting and cooking on short steps without cancelling travel", () => {
    const { s, me, run, start } = setup(false);
    s.give(me, "rag", NOW, 2); s.give(me, "raw_meat", NOW);
    start();
    expect(text(run("craft bandage"))).toContain("short trip");
    expect(text(run("cook meat"))).toContain("short trip");
    expect(ownTrip(s, me)).toBeDefined();
    expect(s.countOf(me.id, "rag")).toBe(2);
  });

  it("keeps progress through offline save and login without resting or paying twice", () => {
    const { s, me, start } = setup();
    const trip = start();
    logout(s, me.id, NOW, NOW + trip.total / 2);
    const halfway = { ...me.needs! }, saved = JSON.parse(JSON.stringify(s.extract(me.id)));
    const next = setup(); next.s.extract(next.me.id);
    const restored = next.s.receive(saved)!;
    login(next.s, restored.id, NOW, NOW + trip.total / 2);
    expect(restored.needs).toEqual(halfway);
    logout(next.s, restored.id, NOW, NOW + trip.total / 2);
    expect(endOfTrip(next.s, restored.id, { now: NOW, realNow: trip.until }).transfers).toHaveLength(1);
    expect(restored.needs!.energy).toBeCloseTo(100 - trip.progress!.people[me.id]!.energy);
  });

  it("keeps travelling companions moving and paying their own costs after both disconnect", () => {
    const { s, me, start, end } = setup();
    const bo = newPlayer(s, "Bo", NOW); login(s, bo.id, NOW); bo.player!.following = me.name;
    const trip = start();
    logout(s, bo.id, NOW, NOW + trip.total / 2);
    logout(s, me.id, NOW, NOW + trip.total / 2);
    expect(tripOf(s, bo)?.until).toBe(trip.until);
    expect(end().transfers.map(t => t.entity)).toEqual([me.id, bo.id]);
    expect(bo.needs!.energy).toBeCloseTo(me.needs!.energy!);
  });
});
