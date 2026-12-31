import { beforeEach, describe, expect, it } from "vitest";
import { autoOf, autoOn, autoView, ration } from "../src/engine/auto-travel";
import { findRoute, headingOf, setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import { arrive, autoTurn, endOfTrip, handle, initArea, login, logout, newPlayer, tick } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { ownTrip } from "../src/engine/trips";
import type { Entity, Outcome } from "../src/engine/types";
import { ZONES, allAreas, getArea, neighbourNames } from "../src/world/world";

setWorldLookup(getArea);
const T0 = 1_000 * HOUR, HERE = "camp_square", SCALE = 4;
/** Real time runs on; game time with it. */
let real = 0;
const ctx = () => ({ now: T0 + real * SCALE, realNow: real });

function room(id: string) {
  const s = new AreaState(getArea(id)!, withConfig({ minds: { enabled: false } }), mulberry32(3));
  s.zones = ZONES; s.neighbourNames = neighbourNames(s.area); s.now = ctx().now;
  initArea(s, ctx().now);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  return s;
}
const text = (out: Outcome) => plain(out.messages.map((m) => m.text).join("\n"));
const say = (s: AreaState, p: Entity, line: string) => handle(s, p.id, line, { ...ctx(), trips: "start" });
const turn = (s: AreaState, p: Entity) => autoTurn(s, p.id, ctx());
const FAR = ["river_landing", "chapel", "pump_yard"].find((id) => (findRoute(HERE, id)?.length ?? 0) >= 2)!;

describe("travelling by itself", () => {
  let s: AreaState, ana: Entity;
  beforeEach(() => { real = 0; s = room(HERE); ana = newPlayer(s, "Ana", T0); login(s, ana.id, T0, 0); });

  /** What the host does: turns, waits and moves between places, until it stops by itself. */
  function run(most = 400) {
    const seen: string[] = [s.area.id], said: string[] = [];
    for (let i = 0; i < most && autoOn(ana); i++) {
      const trip = ownTrip(s, ana);
      let out: Outcome, wait = 1200;
      if (trip) { real = Math.max(real, trip.until); out = endOfTrip(s, ana.id, ctx()); }
      else { const t = turn(s, ana); out = t.out; wait = t.again ?? 1200; }
      said.push(text(out));
      const move = out.transfers.find((x) => x.entity === ana.id);
      if (move) {
        const bundle = s.extract(ana.id);
        s = room(move.to); ana = s.receive(bundle)!;
        const left = autoOf(ana)?.left ?? 0;
        arrive(s, ana.id, ctx().now, move.dir); seen.push(move.to);
        if (left > 1) expect(autoOf(ana)?.left).toBe(left - 1);
        if (headingOf(ana)?.area === s.area.id) break;
      }
      if (!ownTrip(s, ana)) real += wait;
    }
    return { seen, said: said.join("\n") };
  }

  it("takes the marked way, one ordinary step at a time, to where it was told", () => {
    const route = findRoute(HERE, FAR)!, energy = ana.needs!.energy!;
    const out = say(s, ana, `auto ${FAR}`);
    expect(text(out)).toContain("Heading for");
    expect(autoView(s, ana, T0)).toMatchObject({ on: true, note: `${route.length} moves to go` });
    expect(run().seen).toEqual([HERE, ...route.map((r) => r.to)]);
    expect(ana.needs!.energy!).toBeLessThan(energy);
    expect(real).toBeGreaterThan(route.length * 1000);
  });

  it("goes by 'travel <place>' too, and only knows places the player knows", () => {
    expect(text(say(s, ana, "auto the moon"))).toContain("don't know anywhere");
    expect(autoOf(ana)).toBeUndefined();
    ana.attrs!.visited = [HERE, FAR];
    say(s, ana, `travel to ${getArea(FAR)!.name}`);
    expect(autoOn(ana)).toBe(true);
  });

  it("carries on through looking and talking, waits for anything else, and resumes from there", () => {
    say(s, ana, `auto ${FAR}`);
    for (const line of ["look", "inventory", "say hello", "map"]) { say(s, ana, line); expect(autoOn(ana), line).toBe(true); }
    expect(text(say(s, ana, "search"))).toContain("You pause on your way to");
    expect(autoOn(ana)).toBe(false);
    expect(turn(s, ana).out.transfers).toEqual([]);
    expect(ownTrip(s, ana)).toBeUndefined();
    say(s, ana, "stop");
    say(s, ana, "resume");
    expect(autoOn(ana)).toBe(true);
    expect(run().seen.at(-1)).toBe(FAR);
  });

  it("pause and stop cancel the step being taken; a new destination or none ends it", () => {
    for (const line of ["pause", "stop"]) {
      say(s, ana, `auto ${FAR}`); turn(s, ana);
      say(s, ana, line);
      expect(autoOn(ana)).toBe(false); expect(ownTrip(s, ana)).toBeUndefined(); expect(headingOf(ana)?.area).toBe(FAR);
    }
    say(s, ana, "auto"); expect(autoOn(ana)).toBe(true);
    say(s, ana, "navigate stop"); expect(autoOf(ana)).toBeUndefined();
    say(s, ana, `navigate ${FAR}`); expect(autoOn(ana)).toBe(false);
  });

  it("pauses when attacked, and won't set off in a fight", () => {
    say(s, ana, `auto ${FAR}`);
    const foe = s.spawn("raider", { area: HERE }, T0); (foe.attrs ??= {}).target = ana.id;
    const out = tick(s, ctx().now, real);
    expect(autoOn(ana)).toBe(false); expect(text(out)).toContain("You pause on your way");
    expect(text(say(s, ana, "resume"))).toContain("Get clear of the fight");
  });

  it("drinks and eats plain things on the way, and leaves the rest alone", () => {
    const beer = s.give(ana, "water_bottle", T0); beer.food!.alcohol = 1;
    expect(ration(s, ana, "thirst")?.id).not.toBe(beer.id);
    ana.needs!.thirst = 85; ana.needs!.hunger = 85;
    say(s, ana, `auto ${FAR}`);
    const { said } = run();
    expect(said).toMatch(/You drink/); expect(said).toMatch(/You eat/);
    expect(s.get(beer.id)).toBeDefined();
    expect(s.area.id).toBe(FAR);
  });

  it("sits down when worn out, for as long as it takes by hand, and goes on", () => {
    ana.needs!.energy = 6;
    say(s, ana, `auto ${FAR}`);
    turn(s, ana);
    expect(ana.conditions?.resting).toBe("rest");
    expect(autoView(s, ana, ctx().now)!.note).toMatch(/^resting/);
    const { said, seen } = run();
    expect(said).toContain("back on your feet"); expect(seen.at(-1)).toBe(FAR);
  });

  it("stops at a barred way and says so", () => {
    say(s, ana, `auto ${FAR}`);
    const dir = findRoute(HERE, FAR)![0]!.dir;
    s.area = { ...s.area, exits: s.area.exits.map((x) => x.dir === dir ? { ...x, guarded: undefined, requires: "climb" as never } : x) };
    const { out } = turn(s, ana);
    expect(autoOn(ana)).toBe(false); expect(text(out)).toContain("You pause on your way");
  });

  it("doesn't go on alone once they've gone, but is there to take up again", () => {
    say(s, ana, `auto ${FAR}`);
    logout(s, ana.id, ctx().now, real); login(s, ana.id, ctx().now, real);
    expect(autoView(s, ana, T0)).toMatchObject({ on: false, to: getArea(FAR)!.name });
  });

  it("a long road can be left to look around, and taken up again", () => {
    const from = allAreas().find((a) => a.outdoor && a.exits.some((x) => x.overland && x.overland.hours >= 2 && x.kind !== "boat" && !x.requires && !x.fare && !x.guarded && !x.opensWhen && !x.needsPeople && !x.hidden))!;
    const x = from.exits.find((e) => e.overland && e.overland.hours >= 2 && e.kind !== "boat" && !e.requires && !e.fare && !e.guarded && !e.opensWhen && !e.needsPeople && !e.hidden)!;
    const bundle = s.extract(ana.id); s = room(from.id); ana = s.receive(bundle)!; ana.player!.online = true;
    say(s, ana, `auto ${x.to}`); turn(s, ana);
    expect(ownTrip(s, ana)?.destination).toBe(x.to);
    real += 5000;
    expect(text(say(s, ana, "search"))).toContain("still on the route"); // refused, so nothing's stopped
    expect(autoOn(ana)).toBe(true);
    const out = say(s, ana, "pause"), stop = out.transfers.find((m) => m.entity === ana.id)!;
    expect(autoOn(ana)).toBe(false);
    const there = new AreaState(stop.journey!.area!, s.config, mulberry32(4)); there.now = ctx().now;
    const pack = s.extract(ana.id); ana = there.receive(pack)!;
    say(there, ana, "search");
    const back = say(there, ana, "resume").transfers.find((m) => m.entity === ana.id)!;
    expect(back.journey!.resume!.destination).toBe(x.to);
    expect(autoOn(ana)).toBe(true);
  });
});
