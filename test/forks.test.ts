import { beforeEach, describe, expect, it } from "vitest";
import { autoOn } from "../src/engine/auto-travel";
import { findPlace, findRoute, headingOf, setWorldLookup } from "../src/engine/bookmarks";
import { exitsView } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { arrive, autoTurn, endOfTrip, handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { withForks } from "../src/engine/forks";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { ownTrip, routePosition } from "../src/engine/trips";
import type { Entity, Outcome } from "../src/engine/types";
import { FORKS, joinForks } from "../src/world/forks";
import { mapView, travelView } from "../src/world/map";
import { validateWorld } from "../src/world/validate";
import { MISSING_FORKS, ZONES, allAreas, getArea, neighbourNames } from "../src/world/world";

setWorldLookup(getArea);
const T0 = 1_000 * HOUR, FROM = "or_corvallis", TO = "or_eugene", FORK = "fork_harrisburg", NAME = "Harrisburg Turning";
const world = { get: getArea, all: allAreas, zones: ZONES };
const ctx = (ms: number) => ({ now: T0 + ms * 4, realNow: T0 + ms });
const text = (out: Outcome) => plain(out.messages.map((m) => m.text).join("\n"));

function room(id: string) {
  const s = new AreaState(getArea(id)!, withConfig({ minds: { enabled: false } }), mulberry32(3));
  s.zones = ZONES; s.neighbourNames = neighbourNames(s.area); s.now = T0;
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  return s;
}

describe("the forks on the long roads", () => {
  it("all fit, and leave the world sound", () => {
    expect(MISSING_FORKS).toEqual([]);
    expect(validateWorld(allAreas(), ZONES)).toEqual([]);
  });

  it("stand on a road that still runs straight through, both ways", () => {
    for (const f of FORKS) {
      const [a, b] = f.road.map((id) => getArea(id)!), here = getArea(f.id)!;
      const there = a!.exits.find((x) => x.to === b!.id)!, back = b!.exits.find((x) => x.to === a!.id)!;
      const at = there.forks!.find((x) => x.to === f.id)!.at, from = back.forks!.find((x) => x.to === f.id)!.at;
      expect(at + from, f.id).toBeCloseTo(1);
      expect(findRoute(a!.id, b!.id)!.map((x) => x.to), f.id).toEqual([b!.id]);
      const on = here.exits.find((x) => x.to === b!.id)!, home = here.exits.find((x) => x.to === a!.id)!;
      expect(Math.abs(on.overland!.hours + home.overland!.hours - there.overland!.hours), f.id).toBeLessThanOrEqual(0.5);
      expect(here.exits.length, f.id).toBeGreaterThan(2);
      expect(here.desc.length, f.id).toBeGreaterThanOrEqual(100);
    }
  });

  it("make a shorter way to at least one of the places they turn off to", () => {
    for (const f of FORKS) {
      const hours = (from: string, to: string) => findRoute(from, to)!.reduce((h, x) => h + (x.exit.overland?.hours ?? 0), 0);
      const used = f.road.some((end) => f.ways.some((w) => findRoute(end, w.to)!.some((x) => x.to === f.id)));
      expect(used, `${f.id}: ${f.ways.map((w) => hours(f.road[0], w.to)).join()}`).toBe(true);
    }
  });

  it("say why one doesn't fit", () => {
    const areas = new Map([FROM, TO, "or_monroe"].map((id) => [id, getArea(id)!]));
    const one = { ...FORKS[0]!, id: "x", road: ["or_monroe", TO] as [string, string] };
    expect(joinForks((id) => areas.get(id), (a) => areas.set(a.id, a), [one])).toEqual(["x: no long road there"]);
  });
});

describe("travelling a road with a fork", () => {
  let s: AreaState, ana: Entity, dir: string;
  const say = (line: string, ms: number, who = ana) => handle(s, who.id, line, { ...ctx(ms), trips: "start" });
  const end = () => endOfTrip(s, ana.id, ctx(ownTrip(s, ana)!.until - T0));
  beforeEach(() => {
    s = room(FROM); ana = newPlayer(s, "Ana", T0); login(s, ana.id, T0, T0);
    Object.assign(ana.needs!, { energy: 100, hunger: 5, thirst: 5 });
    s.config.trips.sights.leastMs = Infinity;
    // Short enough to walk without a recovery stop.
    s.config.overland.energyPerHour = 4;
    dir = s.area.exits.find((x) => x.to === TO)!.dir;
  });

  it("says so once on the way, and carries on if nothing is done", () => {
    say(dir, 0);
    const trip = ownTrip(s, ana)!, at = s.area.exits.find((x) => x.to === TO)!.forks![0]!.at * trip.total;
    expect(text(tick(s, ctx(at - 30_000).now, T0 + at - 30_000))).not.toContain("turning ahead");
    expect(text(tick(s, ctx(at - 10_000).now, T0 + at - 10_000))).toContain("There's a turning ahead for Harrisburg and Junction City. turn off");
    expect(text(tick(s, ctx(at - 4_000).now, T0 + at - 4_000))).not.toContain("turning ahead");
    expect(end().transfers.find((x) => x.entity === ana.id)?.to).toBe(TO);
  });

  it("turns off at the fork, in the time and for the cost of the road that far", () => {
    say(dir, 0);
    const whole = structuredClone(ownTrip(s, ana)!), at = s.area.exits.find((x) => x.to === TO)!.forks![0]!.at;
    expect(text(say("turn off", whole.total * 0.25))).toContain(`You'll turn off at ${NAME}`);
    const trip = ownTrip(s, ana)!;
    expect(trip.destination).toBe(FORK);
    expect(trip.until).toBeCloseTo(T0 + whole.total * at, -1);
    expect(routePosition(trip, trip.until)).toBeCloseTo(1);
    expect(travelView(world, s, ana, T0 + whole.total * 0.25)).toMatchObject({ turning: NAME, destination: { name: NAME } });
    const out = end();
    expect(out.transfers.find((x) => x.entity === ana.id)?.to).toBe(FORK);
    expect(100 - ana.needs!.energy!).toBeCloseTo(whole.progress!.people[ana.id]!.energy * at, 0);
  });

  it("can think better of it, and pays for the whole road once", () => {
    say(dir, 0);
    const whole = structuredClone(ownTrip(s, ana)!);
    say("turn off", whole.total * 0.2);
    expect(text(say("carry on", whole.total * 0.4))).toContain(`You'll carry on past ${NAME}`);
    expect(ownTrip(s, ana)!.until).toBeCloseTo(whole.until, -1);
    expect(end().transfers.find((x) => x.entity === ana.id)?.to).toBe(TO);
    expect(100 - ana.needs!.energy!).toBeCloseTo(whole.progress!.people[ana.id]!.energy, 0);
  });

  it("won't be talked past a fork on tired legs, and keeps going to it", () => {
    ana.needs!.energy = 45;
    say(`${dir} to harrisburg`, 0);
    expect(ownTrip(s, ana)!.longTravel).toBeUndefined();
    expect(text(say(dir, 5_000))).toContain("further than you can go");
    expect(ownTrip(s, ana)!.destination).toBe(FORK);
  });

  it("has nothing to turn off to once it's behind them, until they turn back", () => {
    say(dir, 0);
    const { total } = ownTrip(s, ana)!;
    expect(text(say("turn off", total * 0.8))).toContain("no turning ahead");
    say("turn back", total * 0.8);
    expect(text(say("turn off", total * 0.85))).toContain(`You'll turn off at ${NAME}`);
    expect(end().transfers.find((x) => x.entity === ana.id)?.to).toBe(FORK);
  });

  it("keeps whoever follows together, and leaves the choice to who leads", () => {
    const bo = newPlayer(s, "Bo", T0); login(s, bo.id, T0, T0); bo.player!.following = "Ana";
    Object.assign(bo.needs!, { energy: 100 });
    say(dir, 0);
    expect(text(say("turn off", 5_000, bo))).toContain("Ask whoever is leading");
    say("turn off", 6_000);
    const out = end();
    expect(out.transfers.map((x) => [x.entity, x.to])).toEqual(expect.arrayContaining([[ana.id, FORK], [bo.id, FORK]]));
  });

  it("can be set out for by name, and is offered beside the road", () => {
    expect(exitsView(s, ana).find((x) => x.dir === dir)?.forks).toMatchObject([{ name: NAME, cmd: `${dir} to ${NAME}` }]);
    expect(text(say("look", 0))).toContain(`${dir} to ${NAME}`);
    say(`${dir} to ${NAME}`, 0);
    const trip = ownTrip(s, ana)!;
    expect(trip.destination).toBe(FORK);
    expect(end().transfers.find((x) => x.entity === ana.id)).toMatchObject({ to: FORK, dir });
  });

  it("leads back the way they came from a road joined half way", () => {
    s = room(TO); ana = newPlayer(s, "Ana", T0); login(s, ana.id, T0, T0);
    ana.attrs!.cameFrom = FORK;
    const back = s.area.exits.find((x) => x.to === FROM)!.dir;
    expect(exitsView(s, ana).find((x) => x.back)?.dir).toBe(back);
    say("back", 0);
    expect(ownTrip(s, ana)!.destination).toBe(FORK);
  });

  it("is how routes and auto travel get to places off the road", () => {
    const off = "or_monroe", from = "or_alsea";
    expect(findRoute(from, off)!.map((x) => x.to)).toEqual(["fork_alpine", off]);
    s = room(from); ana = newPlayer(s, "Ana", T0); login(s, ana.id, T0, T0);
    ana.attrs!.visited = [from, off];
    s.config.trips.sights.leastMs = Infinity;
    say(`auto ${off}`, 0);
    expect(headingOf(ana)?.area).toBe(off);
    const marked = exitsView(s, ana).find((x) => x.forks?.some((f) => f.next));
    expect(marked?.next).toBeUndefined();
    autoTurn(s, ana.id, ctx(1_000));
    expect(ownTrip(s, ana)!.destination).toBe("fork_alpine");
    const move = end().transfers.find((x) => x.entity === ana.id)!, bundle = s.extract(ana.id);
    s = room(move.to); ana = s.receive(bundle)!; arrive(s, ana.id, T0, move.dir);
    expect(autoOn(ana)).toBe(true);
    autoTurn(s, ana.id, ctx(200_000));
    expect(ownTrip(s, ana)!.destination).toBe(off);
  });

  it("is on the map as somewhere passed, with the road drawn through it", () => {
    ana.attrs!.visited = [FROM, TO];
    expect(findPlace(ana, "Harrisburg Turning")?.area).toBe(FORK);
    const view = mapView(world, ana, FROM), at = (id: string) => view.nodes.findIndex((n) => n.id === id);
    const joined = (a: string, b: string) => view.edges.some((e) => [e.a, e.b].includes(at(a)) && [e.a, e.b].includes(at(b)));
    expect(view.nodes[at(FORK)]).toMatchObject({ how: "passed", step: `${dir} to ${NAME}`, steps: 1 });
    expect(joined(FROM, FORK)).toBe(true);
    expect(joined(FORK, TO)).toBe(true);
    expect(joined(FROM, TO)).toBe(false);
  });

  it("only cuts a way short where there's a fork", () => {
    const plainWays = getArea("camp_square")!.exits;
    expect(withForks(plainWays)).toBe(plainWays);
  });
});
