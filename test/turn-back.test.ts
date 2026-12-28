import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer, endOfTrip } from "../src/engine/engine";
import { startTrip, ownTrip, tripOf, routePosition } from "../src/engine/trips";
import { restOf } from "../src/engine/journeys";
import { setWorldLookup } from "../src/engine/bookmarks";
import { AreaState } from "../src/engine/state";
import { scripted } from "../src/engine/rng";
import { allAreas, getArea, ZONES } from "../src/world/world";
import { mapView, travelView } from "../src/world/map";
import type { Transfer } from "../src/engine/types";

const NOW = 1000 * HOUR, world = { get: getArea, all: allAreas, zones: ZONES };
setWorldLookup(getArea);
function setup(total = 100_000) {
  const s = new AreaState(structuredClone(getArea("camp_square")!), withConfig({ minds: { enabled: false } }), scripted([20]));
  initArea(s, NOW);
  for (const n of s.here()) if (n.npc) s.remove(n.id);
  const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW, NOW);
  Object.assign(p.needs!, { energy: 100, hunger: 20, thirst: 20 });
  startTrip(s, p, { kind: "way", dir: "north", verb: "go" }, total, NOW, { destination: "pump_yard", progress: { long: total > 10_000, fraction: 0, people: { [p.id]: { energy: 40, hunger: 10, thirst: 12 } } } });
  const run = (line: string, ms: number, actor = p) => handle(s, actor.id, line, { now: NOW, realNow: NOW + ms, trips: "start" });
  return { s, p, run };
}
function enter(s: AreaState, transfer: Transfer) {
  const scene = new AreaState(transfer.journey!.area!, s.config, scripted([20])); initArea(scene, NOW);
  const p = scene.receive(s.extract(transfer.entity))!;
  return { scene, p };
}

describe("turning back along a journey", () => {
  it.each([4000, 100_000])("retraces a %sms trip without a teleport, refund, or outward arrival", total => {
    const { s, p, run } = setup(total), cost = structuredClone(ownTrip(s, p)!.progress!.people[p.id]!);
    run("turn back", total * 0.4);
    const back = ownTrip(s, p)!;
    expect(back.total).toBe(total * 0.4);
    expect(back.until).toBe(NOW + total * 0.8);
    expect(p.needs!.energy).toBeCloseTo(84);
    expect(routePosition(back, NOW + total * 0.6)).toBeCloseTo(0.2);
    expect(endOfTrip(s, p.id, { now: NOW, realNow: back.until - 1 }).transfers).toEqual([]);
    expect(ownTrip(s, p)).toBeDefined();
    const out = endOfTrip(s, p.id, { now: NOW, realNow: back.until });
    expect(out.transfers).toEqual([]);
    expect(out.messages.some(m => m.text.includes("arrive back"))).toBe(true);
    expect(ownTrip(s, p)).toBeUndefined(); expect(p.loc.area).toBe(s.area.id);
    expect(p.needs!.energy).toBeCloseTo(68);
    expect(p.needs!.hunger).toBeCloseTo(20 + cost.hunger * 0.8);
    expect(p.needs!.thirst).toBeCloseTo(20 + cost.thirst * 0.8);
    const paid = { ...p.needs };
    endOfTrip(s, p.id, { now: NOW, realNow: back.until });
    expect(p.needs).toEqual(paid);
  });

  it("does not restart the return clock on repeated commands or let a follower redirect the group", () => {
    const { s, p, run } = setup(), bo = newPlayer(s, "Bo", NOW);
    login(s, bo.id, NOW, NOW); bo.player!.following = p.name;
    ownTrip(s, p)!.progress!.people[bo.id] = { energy: 20, hunger: 4, thirst: 6 };
    const outward = ownTrip(s, p);
    expect(run("turn back", 10_000, bo).messages.some(m => m.text.includes("leading"))).toBe(true);
    expect(ownTrip(s, p)).toBe(outward);
    run("turn back", 30_000); const back = ownTrip(s, p)!;
    run("turn back", 40_000);
    expect(ownTrip(s, p)).toBe(back); expect(back.until).toBe(NOW + 60_000);
    expect(tripOf(s, bo)).toBe(back);
    expect(travelView(world, s, bo, NOW + 40_000)?.canTurnBack).toBe(false);
    const out = endOfTrip(s, p.id, { now: NOW, realNow: back.until });
    expect(out.messages.some(m => m.to.includes(bo.id) && m.text.includes("arrive back"))).toBe(true);
    expect(bo.needs!.energy).toBeCloseTo(88);
  });

  it("turns back from a stop and can pause and resume the return without losing distance or paying twice", () => {
    const { s, p, run } = setup();
    const first = run("stop", 40_000), { scene, p: stopped } = enter(s, first.transfers[0]!);
    const paused = travelView(world, scene, stopped, NOW + HOUR)!;
    expect(paused).toMatchObject({ paused: true, fraction: 0.4, remainingMs: 60_000 });
    const turn = handle(scene, stopped.id, "turn back", { now: NOW, realNow: NOW + HOUR, trips: "start" });
    const transfer = turn.transfers[0]!;
    expect(transfer.to).toBe(s.area.id); expect(transfer.journey!.resume!.total).toBe(40_000);
    const back = s.receive(scene.extract(stopped.id))!;
    delete back.attrs!.journeyRest; back.attrs!.trip = transfer.journey!.resume;
    const second = handle(s, back.id, "stop", { now: NOW, realNow: NOW + HOUR + 20_000, trips: "start" });
    const again = enter(s, second.transfers[0]!);
    expect(routePosition(restOf(again.p)!.trip)).toBeCloseTo(0.2);
    const resumed = handle(again.scene, again.p.id, "journey resume", { now: NOW, realNow: NOW + 2 * HOUR, trips: "start" }).transfers[0]!;
    expect(resumed.journey!.resume!.total).toBe(20_000);
    const home = s.receive(again.scene.extract(again.p.id))!;
    delete home.attrs!.journeyRest; home.attrs!.trip = resumed.journey!.resume;
    endOfTrip(s, home.id, { now: NOW, realNow: NOW + 2 * HOUR + 20_000 });
    expect(home.needs!.energy).toBeCloseTo(68); expect(ownTrip(s, home)).toBeUndefined();
  });

  it("returns after resuming an outward stop using all previously covered distance", () => {
    const { s, run } = setup();
    const first = run("stop", 30_000), { scene, p } = enter(s, first.transfers[0]!);
    const resumed = handle(scene, p.id, "journey resume", { now: NOW, realNow: NOW + HOUR, trips: "start" }).transfers[0]!;
    const back = s.receive(scene.extract(p.id))!; delete back.attrs!.journeyRest; back.attrs!.trip = resumed.journey!.resume;
    handle(s, back.id, "turn back", { now: NOW, realNow: NOW + HOUR + 20_000, trips: "start" });
    expect(ownTrip(s, back)!.total).toBe(50_000);
    expect(routePosition(ownTrip(s, back)!)).toBeCloseTo(0.5);
  });

  it("refuses reversing completed journeys and scheduled crossings without cancelling them", () => {
    const { s, p, run } = setup(); const trip = ownTrip(s, p)!;
    s.area.exits.find(x => x.dir === "north")!.kind = "boat";
    expect(run("turn back", 20_000).messages.some(m => m.text.includes("landing"))).toBe(true);
    expect(ownTrip(s, p)).toBe(trip);
    delete s.area.exits.find(x => x.dir === "north")!.kind;
    expect(run("turn back", trip.total).messages.some(m => m.text.includes("arriving"))).toBe(true);
    expect(ownTrip(s, p)).toBe(trip);
  });

  it("sends route progress without marking the destination visited or revealing temporary stops", () => {
    const { s, p, run } = setup(); const visited = structuredClone(p.attrs!.visited);
    const view = travelView(world, s, p, NOW + 25_000)!;
    expect(view).toMatchObject({ fraction: 0.25, totalMs: 100_000, remainingMs: 75_000, canTurnBack: true, paused: false });
    expect(view.origin.name).toBe(s.area.name);
    run("turn back", 25_000);
    expect(travelView(world, s, p, NOW + 35_000)).toMatchObject({ returning: true, from: 0.25, to: 0, fraction: 0.4 });
    expect(p.attrs!.visited).toEqual(visited);
    expect(mapView(world, p, s.area.id).nodes.some(n => n.id.startsWith("journey:"))).toBe(false);
  });
});
