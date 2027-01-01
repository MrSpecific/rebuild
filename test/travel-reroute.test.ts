import { afterEach, describe, expect, it } from "vitest";
import { autoOf, autoOn, autoView } from "../src/engine/auto-travel";
import { headingHint, headingOf, navigationFrom, routeNow, setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import { arrive, autoTurn, endOfTrip, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { ownTrip, routePosition, tripOf } from "../src/engine/trips";
import type { AreaDef, Entity, Outcome } from "../src/engine/types";
import { travelView } from "../src/world/map";
import { getArea } from "../src/world/world";

const NOW = 1020 * HOUR;
const text = (out: Outcome) => plain(out.messages.map(m => m.text).join("\n"));
afterEach(() => setWorldLookup(getArea));
function setup(long = false) {
  const area = (id: string, name: string, exits: AreaDef["exits"]): AreaDef => ({ id, name, desc: "A quiet road.", region: "test", zone: "test", outdoor: true, safe: true, tags: ["lit"], exits, spawns: [] });
  const areas = [area("route-a", "Orchard", [{ dir: "east", to: "route-b", ...(long ? { kind: "road" as const, overland: { hours: 4 } } : {}) }, { dir: "north", to: "route-d" }]),
    area("route-b", "Bridge", [{ dir: "east", to: "route-c" }]),
    area("route-c", "Crossroads", [{ dir: "north", to: "route-d" }]),
    area("route-d", "Docks", [{ dir: "south", to: "route-a" }]), area("route-x", "Island", [])];
  const lookup = (id: string) => areas.find(a => a.id === id);
  setWorldLookup(lookup);
  const config = withConfig({ minds: { enabled: false }, trips: { stepMs: 8000 } });
  const room = (id: string) => {
    const s = new AreaState(lookup(id)!, config, scripted([20])); initArea(s, NOW); s.now = NOW;
    s.neighbourNames = Object.fromEntries(areas.map(a => [a.id, a.name])); return s;
  };
  let s = room("route-a"); let me = newPlayer(s, "Ana", NOW); login(s, me.id, NOW);
  me.attrs!.visited = areas.map(a => a.id); Object.assign(me.needs!, { energy: 100, thirst: 0, hunger: 0 });
  let elapsed = 0;
  const run = (line: string, at = elapsed, who = me) => { elapsed = at; return handle(s, who.id, line, { now: NOW, realNow: NOW + elapsed, trips: "start" }); };
  const turn = () => autoTurn(s, me.id, { now: NOW, realNow: NOW + elapsed });
  const finish = () => {
    elapsed = ownTrip(s, me)!.until - NOW;
    const out = endOfTrip(s, me.id, { now: NOW, realNow: NOW + elapsed });
    const transfer = out.transfers.find(t => t.entity === me.id);
    if (transfer) { const bundle = s.extract(me.id); s = room(transfer.to); me = s.receive(bundle)!; arrive(s, me.id, NOW, transfer.dir); }
    return out;
  };
  const start = (automatic = false) => { if (automatic) { run("auto Crossroads"); turn(); } else run("east"); return ownTrip(s, me)!; };
  return { get s() { return s; }, get me() { return me; }, areas, lookup, run, turn, finish, start };
}

describe("changing destination during a journey", () => {
  it.each([false, true])("keeps the %s long leg, paid effort, and arrival deadline while updating the manual route", long => {
    const h = setup(long), trip = h.start(), half = trip.total / 2;
    h.run("look", half); const needs = structuredClone(h.me.needs), position = routePosition(trip, NOW + half);
    const out = h.run("navigate Docks", half);
    expect(text(out)).toContain("Continue to Bridge, then follow the route to Docks");
    expect(ownTrip(h.s, h.me)).toBe(trip); expect(routePosition(trip, NOW + half)).toBe(position);
    expect(h.me.needs).toEqual(needs); expect(autoOn(h.me)).toBe(false);
    expect(headingOf(h.me)?.area).toBe("route-d");
    expect(navigationFrom(h.s, h.me)).toBe("route-b");
    expect(out.host).toEqual(expect.arrayContaining([{ type: "map", player: "Ana" }, { type: "heading", player: h.me.id }]));
    h.finish(); expect(h.s.area.id).toBe("route-b");
    expect(headingHint(h.s, h.me)).toContain("east");
    expect(h.turn().out.transfers).toEqual([]); expect(ownTrip(h.s, h.me)).toBeUndefined();
  });

  it("preserves automatic mode and follows the new route after the in-flight leg", () => {
    const h = setup(), trip = h.start(true);
    h.run("navigate Docks", trip.total / 3);
    expect(ownTrip(h.s, h.me)).toBe(trip); expect(autoOf(h.me)).toMatchObject({ area: "route-d", on: true, left: 3 });
    for (const next of ["route-b", "route-c", "route-d"]) {
      h.finish(); expect(h.s.area.id).toBe(next);
      if (next !== "route-d") { h.turn(); expect(ownTrip(h.s, h.me)).toBeDefined(); }
    }
    headingHint(h.s, h.me); expect(headingOf(h.me)).toBeUndefined(); expect(autoOn(h.me)).toBe(false);
  });

  it.each(["nav Docks", "heading Docks", "goto Docks", "headto Docks", "go to Docks", "travel to Docks", "auto Docks", "autotravel Docks"])("accepts %s without replacing the current leg", command => {
    const h = setup(true), trip = h.start(), out = h.run(command, trip.total / 4);
    expect(ownTrip(h.s, h.me)).toBe(trip); expect(headingOf(h.me)?.area).toBe("route-d");
    expect(autoOn(h.me)).toBe(/^auto/.test(command));
    expect(out.host).toEqual(expect.arrayContaining([{ type: "map", player: "Ana" }, { type: "heading", player: h.me.id }]));
  });

  it("does not discard the current plan when a new place is unknown or unreachable", () => {
    const h = setup(true), trip = h.start(true), heading = structuredClone(headingOf(h.me)), auto = structuredClone(autoOf(h.me));
    for (const command of ["navigate Atlantis", "auto Atlantis", "navigate Island", "goto Island", "travel Island"]) {
      expect(text(h.run(command, trip.total / 4))).toContain("don't know");
      expect(ownTrip(h.s, h.me)).toBe(trip); expect(headingOf(h.me)).toEqual(heading); expect(autoOf(h.me)).toEqual(auto);
    }
  });

  it("can select the current leg's endpoint, or return to the original departure after arriving", () => {
    const h = setup(), trip = h.start(true); h.run("navigate Bridge", trip.total / 4);
    expect(autoOf(h.me)?.left).toBe(1); expect(text(h.run("navigate"))).toContain("end of this leg");
    h.run("navigate Orchard"); expect(headingOf(h.me)?.area).toBe("route-a");
    expect(autoView(h.s, h.me, NOW)?.to).toBe("Orchard");
    expect(text(h.run("navigate"))).not.toContain("arrived");
    h.finish(); expect(routeNow(h.s, h.me, "route-a")?.map(r => r.to)).toEqual(["route-c", "route-d", "route-a"]);
  });

  it("plans from the departure point when already retracing a route", () => {
    const h = setup(), original = h.start(); h.run("turn back", original.total / 2);
    const back = ownTrip(h.s, h.me)!; h.run("auto Docks");
    expect(ownTrip(h.s, h.me)).toBe(back); expect(navigationFrom(h.s, h.me)).toBe("route-a");
    h.finish(); h.turn(); expect(ownTrip(h.s, h.me)?.destination).toBe("route-d");
  });

  it("keeps a renamed destination and unfinished progress through a saved-state reload", () => {
    const h = setup(true), trip = h.start(true); h.run("navigate Docks", trip.total / 2);
    const loaded = new AreaState(h.s.area, h.s.config, scripted([20])); loaded.now = NOW;
    for (const e of h.s.entities.values()) loaded.add(JSON.parse(JSON.stringify(e)));
    loaded.loadMeta(JSON.parse(JSON.stringify(h.s.meta())));
    const me = loaded.get(h.me.id)!;
    expect(ownTrip(loaded, me)).toEqual(trip); expect(headingOf(me)?.area).toBe("route-d"); expect(autoOn(me)).toBe(true);
    expect(endOfTrip(loaded, me.id, { now: NOW, realNow: trip.until }).transfers[0]?.to).toBe("route-b");
  });

  it("does not let followers override the leader's trip or detach themselves by selecting auto", () => {
    const h = setup(), follower = newPlayer(h.s, "Bo", NOW); login(h.s, follower.id, NOW);
    follower.attrs!.visited = h.areas.map(a => a.id); follower.player!.following = h.me.name;
    const trip = h.start();
    for (const command of ["navigate Docks", "auto Docks", "auto"]) {
      expect(text(h.run(command, trip.total / 3, follower))).toContain("Ask whoever is leading");
      expect(follower.player!.following).toBe(h.me.name); expect(headingOf(follower)).toBeUndefined(); expect(tripOf(h.s, follower)).toBe(trip);
    }
  });

  it("clears a route without cancelling the leg or restarting its costs", () => {
    const h = setup(true), trip = h.start(true); h.run("navigate stop", trip.total / 3);
    expect(ownTrip(h.s, h.me)).toBe(trip); expect(headingOf(h.me)).toBeUndefined(); expect(autoOf(h.me)).toBeUndefined();
    h.finish(); expect(h.s.area.id).toBe("route-b");
  });

  it("keeps paused auto mode paused when changing its destination between legs", () => {
    const h = setup(); h.run("auto Crossroads"); h.run("pause"); h.run("navigate Docks");
    expect(autoOf(h.me)).toMatchObject({ area: "route-d", on: false }); expect(ownTrip(h.s, h.me)).toBeUndefined();
    h.run("resume"); h.turn(); expect(ownTrip(h.s, h.me)?.destination).toBe("route-d");
  });

  it("changes a region destination while preserving the current long journey", () => {
    const h = setup(true), trip = h.start(); h.s.zones = [{ id: "coast", name: "Coast", desc: "The coast.", hub: "route-d" }];
    h.run("travel coast", trip.total / 2);
    expect(ownTrip(h.s, h.me)).toBe(trip); expect(headingOf(h.me)?.area).toBe("route-d"); expect(autoOn(h.me)).toBe(false);
  });

  it("keeps a ferry crossing intact while choosing a route onward from its landing", () => {
    const h = setup(true); h.s.area.exits[0]!.kind = "boat";
    const trip = h.start(); const before = structuredClone(trip);
    h.run("navigate Docks", trip.total / 2);
    expect(ownTrip(h.s, h.me)).toBe(trip); expect(trip.until).toBe(before.until); expect(trip.destination).toBe("route-b");
    expect(headingOf(h.me)?.area).toBe("route-d"); expect(text(h.run("turn back"))).toContain("reach its landing");
  });

  it("distinguishes the ultimate destination from the active leg in the map status", () => {
    const h = setup(), trip = h.start(); h.run("navigate Docks", trip.total / 2);
    const view = travelView({ get: h.lookup, all: () => h.areas, zones: [] }, h.s, h.me, NOW + trip.total / 2);
    expect(view).toMatchObject({ destination: { name: "Bridge" }, heading: { id: "route-d", name: "Docks" }, canChangeDestination: true, fraction: 0.5 });
  });
});
