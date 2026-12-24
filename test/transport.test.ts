import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { setWorldLookup } from "../src/engine/bookmarks";
import { exitsView } from "../src/engine/commands";
import { arrive, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { RIDES, rideTemplate } from "../src/engine/ride-catalog";
import { mulberry32 } from "../src/engine/rng";
import { advance } from "../src/engine/sim";
import { AreaState } from "../src/engine/state";
import { statusView } from "../src/engine/statuses";
import { TRANSPORT, advanceRides, passable, rideOf, ridesHere, spawnRide } from "../src/engine/transport";
import type { Entity, Outcome, Rideable, RideSpot } from "../src/engine/types";
import { Out } from "../src/engine/state";
import { MISSING_TRANSPORT, ZONES, allAreas, getArea, neighbourNames } from "../src/world/world";

setWorldLookup(getArea);
const T0 = 1_008 * HOUR + 12 * HOUR, DAY = 24 * HOUR;
/** A room with nobody in it and nothing to ride but what the test brings. */
function area(id: string, seed = 3) {
  const s = new AreaState(getArea(id)!, withConfig({ combat: { npcAggroRoll: 99 } }), mulberry32(seed));
  s.zones = ZONES;
  s.neighbourNames = neighbourNames(s.area);
  s.now = T0;
  s.interactionClock.rides = Math.floor(T0 / DAY);
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc" || e.attrs?.ride) s.remove(e.id);
  return s;
}
function player(s: AreaState, name: string): Entity {
  const p = newPlayer(s, name, T0);
  login(s, p.id, T0);
  return p;
}
const go = (s: AreaState, p: Entity, line: string, now = T0) => handle(s, p.id, line, { now, realNow: now });
const seen = (o: Outcome, id: string) => o.messages.filter((m) => (m.to === "room" ? !m.except?.includes(id) : m.to.includes(id))).map((m) => plain(m.text)).join("\n");
const run = (s: AreaState, p: Entity, line: string, now = T0) => seen(go(s, p, line, now), p.id);
const put = (s: AreaState, ride: Rideable, spot: Partial<RideSpot> = {}, tank = 80) => spawnRide(s, { ride, ...spot }, T0, tank);
const tame = (r: Entity, by = "Nobody") => { r.npc!.owner = by; return r; };
/** Carry out the transfers, the way the host does. */
function deliver(from: AreaState, o: Outcome, to: AreaState): string {
  const text: string[] = [];
  for (const t of o.transfers) {
    expect(t.to).toBe(to.area.id);
    to.receive(from.extract(t.entity));
    const a = arrive(to, t.entity, T0, t.dir, t.how, t.by);
    text.push(...a.messages.filter((m) => m.to === "room").map((m) => plain(m.text)));
  }
  return text.join("\n");
}

const STREET = "pdx_x_e_water_stark";
const eastOf = (s: AreaState) => s.area.exits.find((x) => passable("car", s.area, x, getArea(x.to)))!;

describe("the world's rides", () => {
  it("every landing and spot exists, and each has somewhere to go", () => {
    expect(MISSING_TRANSPORT).toEqual([]);
    for (const a of allAreas()) for (const w of a.water ?? []) {
      const back = getArea(w.to)?.water?.find((x) => x.to === a.id);
      expect(back, `${w.to} > ${a.id}`).toBeDefined();
      expect(new Set(a.water!.map((x) => x.dir)).size).toBe(a.water!.length);
    }
  });

  it("boats can't get past Bonneville Dam, and roads run from Portland to Canada", () => {
    const from = (id: string, ride: Rideable) => {
      const all = new Set([id]);
      for (const at of all) for (const x of [...getArea(at)!.exits, ...(getArea(at)!.water ?? [])]) if (!x.opensWhen && !x.guarded && getArea(x.to) && passable(ride, getArea(at)!, x, getArea(x.to))) all.add(x.to);
      return all;
    };
    expect(from("pdx_kelley_point", "canoe")).toContain("wa_longview_port");
    expect(from("pdx_kelley_point", "canoe")).not.toContain("gorge_marine_park");
    expect(from(STREET, "car")).toContain("wa_blaine");
    expect(from(STREET, "car")).toContain("gorge_hood_river");
    expect(from(STREET, "car")).toContain("pdx_sauvie_farms");
  });
});

describe("driving", () => {
  it("get in, drive off, and it's there when you arrive; get out, and it stays", () => {
    const s = area(STREET), ana = player(s, "Ana"), ben = player(s, "Ben"), truck = put(s, "pickup");
    expect(run(s, ben, "look")).toContain("is parked here");
    expect(run(s, ana, "get in truck")).toContain("Most of a tank.");
    expect(run(s, ben, "look")).toContain("Ana at the wheel");
    const x = eastOf(s);
    const o = go(s, ana, `drive ${x.dir}`);
    expect(o.transfers.map((t) => t.entity)).toEqual([truck.id, ana.id]);
    expect(seen(o, ben.id)).toContain(`Ana drives off ${x.dir} in the pickup.`);
    const there = area(x.to);
    expect(deliver(s, o, there)).toMatch(/^Ana drives in from the \w+ in a [\w -]*pickup\.$/);
    expect(rideOf(there, there.get(ana.id))?.id).toBe(truck.id);
    expect(there.get(truck.id)!.attrs!.tank).toBeLessThan(80);
    expect(run(there, ana, "get out")).toContain("climb out");
    expect(rideOf(there, there.get(ana.id))).toBeUndefined();
    expect(there.get(truck.id)).toBeDefined();
  });

  it("somebody else finds it and moves it, but not from under your nose", () => {
    const s = area(STREET), ana = player(s, "Ana"), ben = player(s, "Ben"), car = put(s, "car");
    run(s, ana, "drive car");
    run(s, ana, "get out");
    expect(run(s, ben, "get in the car")).toContain("Ana is standing right there");
    ana.player!.online = false;
    run(s, ben, "get in the car");
    expect(rideOf(s, ben)).toBe(car);
    const o = go(s, ben, `drive ${eastOf(s).dir}`);
    expect(o.transfers.map((t) => t.entity)).toContain(car.id);
    s.extract(car.id);
    ana.player!.online = true;
    expect(run(s, ana, "where's my car")).toContain("It isn't here now.");
  });

  it("passengers go along, followers take a seat, and only the driver drives", () => {
    const s = area(STREET), ana = player(s, "Ana"), ben = player(s, "Ben"), cat = player(s, "Cat"), dee = player(s, "Dee");
    put(s, "pickup");
    run(s, ana, "drive pickup");
    expect(run(s, ben, "get in with ana") + run(s, ben, "ride with ana")).toContain("beside Ana");
    const x = eastOf(s);
    expect(run(s, ben, x.dir)).toContain("Ana is at the wheel");
    run(s, cat, "follow ana");
    run(s, dee, "follow ana");
    const o = go(s, ana, x.dir);
    expect(o.transfers.map((t) => t.entity).slice(1).sort()).toEqual([ana.id, ben.id, cat.id].sort());
    expect(seen(o, dee.id)).toContain("no room for you");
    expect(seen(o, ben.id)).toContain("Ana drives");
    const there = area(x.to);
    expect(deliver(s, o, there)).toMatch(/with (Ben and Cat|Cat and Ben)\.$/);
    // The driver walks off; whoever's left can take over.
    run(there, ana, "get out");
    const y = eastOf(there);
    expect(go(there, ben, y.dir).transfers.map((t) => t.entity)).toEqual(expect.arrayContaining([ben.id, cat.id]));
  });

  it("two people can each drive their own", () => {
    const s = area(STREET), ana = player(s, "Ana"), ben = player(s, "Ben"), car = put(s, "car"), van = put(s, "van");
    run(s, ana, "drive car");
    run(s, ben, "drive van");
    run(s, ben, "follow ana");
    const o = go(s, ana, eastOf(s).dir);
    expect(o.transfers.map((t) => t.entity)).toEqual([car.id, van.id, ana.id, ben.id]);
  });

  it("won't go through a door, so it's left outside", () => {
    const s = area("pdx_raceway"), ana = player(s, "Ana"), car = put(s, "car");
    run(s, ana, "get in car");
    const o = go(s, ana, "in");
    expect(seen(o, ana.id)).toContain("You leave the car where it is");
    expect(o.transfers.map((t) => t.entity)).toEqual([ana.id]);
    expect(car.loc.area).toBe("pdx_raceway");
  });

  it("runs dry, takes a can, and gives one up through a tube", () => {
    const s = area(STREET), ana = player(s, "Ana"), car = put(s, "car", {}, 0);
    run(s, ana, "get in car");
    expect(run(s, ana, eastOf(s).dir)).toContain("tank's dry");
    expect(run(s, ana, "refuel car")).toContain("nothing to put in it");
    s.give(ana, "fuel_can", T0);
    expect(run(s, ana, "refuel")).toContain("About half a tank.");
    expect(car.attrs!.tank).toBe(45);
    expect(s.countOf(ana.id, "fuel_can")).toBe(0);
    s.give(ana, "pdx_bike_tube", T0);
    run(s, ana, "siphon fuel from the car");
    expect(s.countOf(ana.id, "fuel_can")).toBe(1);
    expect(car.attrs!.tank).toBe(0);
  });

  it("wants its parts, and goes once it has them", () => {
    const s = area(STREET), ana = player(s, "Ana"), van = put(s, "van", { needs: ["fan_belt", "car_battery"] });
    expect(run(s, ana, "look van")).toContain("It won't run without a fan belt and a battery.");
    run(s, ana, "get in van");
    expect(run(s, ana, eastOf(s).dir)).toContain("isn't going anywhere without");
    s.give(ana, "fan_belt", T0);
    s.give(ana, "car_battery", T0);
    for (let i = 0; i < 12 && (van.attrs!.missing as string[]).length; i++) run(s, ana, "fix van");
    expect(van.attrs!.missing).toEqual([]);
    expect(go(s, ana, eastOf(s).dir).transfers).toHaveLength(2);
  });

  it("has headlights", () => {
    const s = area(STREET), ana = player(s, "Ana"), night = T0 + 12 * HOUR;
    put(s, "car");
    expect(run(s, ana, "look", night)).toContain("It's dark.");
    run(s, ana, "get in car", night);
    expect(run(s, ana, "look", night)).not.toContain("It's dark.");
    run(s, ana, "get out", night);
    expect(run(s, ana, "look", night)).toContain("It's dark.");
  });

  it("deep snow stops a car and not a horse", () => {
    const s = area(STREET), ana = player(s, "Ana");
    put(s, "car");
    tame(put(s, "horse"));
    s.ground = { snowCm: 40, wetMm: 0, stream: 0, river: 0 } as AreaState["ground"];
    run(s, ana, "get in car");
    expect(run(s, ana, eastOf(s).dir)).toContain("snow");
    run(s, ana, "get on horse");
    expect(go(s, ana, eastOf(s).dir).transfers).toHaveLength(2);
  });

  it("carries things, and they go with it", () => {
    const s = area(STREET), ana = player(s, "Ana"), truck = put(s, "pickup");
    s.give(ana, "firewood", T0);
    expect(run(s, ana, "put firewood in truck")).toContain("You put");
    run(s, ana, "get in truck");
    const o = go(s, ana, eastOf(s).dir), there = area(eastOf(s).to);
    deliver(s, o, there);
    expect(run(there, ana, "look truck")).toContain("In it:");
    expect(run(there, ana, "get firewood from truck")).toContain("firewood");
    expect(there.contents(truck.id)).toHaveLength(0);
  });

  it("takes someone who can't walk", () => {
    const s = area(STREET), ana = player(s, "Ana"), ben = player(s, "Ben");
    put(s, "car");
    expect(run(s, ana, "put ben in car")).toContain("can get in without your help");
    ben.stats!.hp = 0;
    ben.conditions = { unconsciousUntil: T0 + 10 * HOUR };
    expect(run(s, ana, "load ben into car")).toContain("heave");
    run(s, ana, "get in car");
    expect(go(s, ana, eastOf(s).dir).transfers.map((t) => t.entity)).toContain(ben.id);
  });
});

describe("horses", () => {
  it("a stray is won over with food, and then carries you down a trail", () => {
    const s = area("pdx_smith_bybee"), ana = player(s, "Ana"), horse = put(s, "horse");
    expect(run(s, ana, "ride horse")).toContain("It doesn't know you.");
    for (let i = 0; i < 8 && !horse.npc!.owner; i++) { s.give(ana, "grain", T0); run(s, ana, i % 2 ? "give grain to horse" : "feed horse"); }
    expect(horse.npc!.owner).toBe("Ana");
    run(s, ana, "ride horse");
    expect(rideOf(s, ana)).toBe(horse);
    const trail = s.area.exits.find((x) => x.kind === "trail")!;
    const o = go(s, ana, trail.dir);
    expect(o.transfers.map((t) => t.entity)).toEqual([horse.id, ana.id]);
    expect(seen(o, ana.id)).toContain(`You ride ${trail.dir}`);
  });

  it("gets tired, and gets over it", () => {
    const s = area(STREET), ana = player(s, "Ana"), horse = tame(put(s, "horse", {}, 0));
    run(s, ana, "ride horse");
    expect(run(s, ana, eastOf(s).dir)).toContain("plants all four feet");
    expect(go(s, ana, eastOf(s).dir, T0 + 5 * HOUR).transfers.map((t) => t.entity)).toContain(horse.id);
  });

  it("at heel, waits outside", () => {
    const s = area("pdx_raceway"), ana = player(s, "Ana");
    tame(put(s, "horse"), "Ana");
    run(s, ana, "heel horse");
    const o = go(s, ana, "in");
    expect(o.transfers.map((t) => t.entity)).toEqual([ana.id]);
    expect(seen(o, ana.id)).toContain("waits where it is");
  });
});

describe("boats", () => {
  it("open the water, and only the water, to whoever's in one", () => {
    const s = area("pdx_kelley_point"), ana = player(s, "Ana"), canoe = put(s, "canoe");
    const before = exitsView(s, ana).map((x) => x.to);
    expect(before).not.toContain("Ridgefield refuge");
    run(s, ana, "get in canoe");
    const ways = exitsView(s, ana);
    expect(ways.find((x) => x.to?.startsWith("Ridgefield"))?.note).toMatch(/h by canoe/);
    const { dir } = s.area.water!.find((x) => x.to === "wa_ridgefield")!;
    const o = go(s, ana, `paddle ${dir}`);
    expect(o.transfers).toEqual([expect.objectContaining({ entity: canoe.id, to: "wa_ridgefield" }), expect.objectContaining({ entity: ana.id, to: "wa_ridgefield" })]);
    expect(seen(o, ana.id)).toContain(`You paddle ${dir}`);
  });

  it("two at the oars is half the work", () => {
    const cost = (friends: string[]) => {
      const s = area("pdx_kelley_point"), ana = player(s, "Ana");
      put(s, "rowboat");
      run(s, ana, "get in boat");
      for (const f of friends) run(s, player(s, f), "get in boat");
      const was = ana.needs!.energy!;
      go(s, ana, "north");
      return was - ana.needs!.energy!;
    };
    expect(cost(["Ben"])).toBeLessThan(cost([]) * 0.65);
  });

  it("stay on the bank when you walk away", () => {
    const s = area("pdx_ross_island"), ana = player(s, "Ana"), canoe = put(s, "canoe");
    run(s, ana, "get in canoe");
    run(s, ana, "get out");
    expect(canoe.loc.area).toBe("pdx_ross_island");
    expect(run(s, ana, "look")).toContain("is pulled up here");
  });

  it("a skiff out of fuel can still be rowed", () => {
    const s = area("pdx_kelley_point"), ana = player(s, "Ana");
    put(s, "skiff", {}, 0);
    run(s, ana, "get in skiff");
    expect(seen(go(s, ana, "north"), ana.id)).toContain("You row north");
  });
});

describe("buying, taking, naming, breaking up", () => {
  it("a priced one is bought, or lifted where nobody keeps the peace", () => {
    const s = area("pdx_houseboats"), ana = player(s, "Ana"), boat = put(s, "rowboat", { price: 35 });
    expect(run(s, ana, "look")).toContain("$35");
    expect(run(s, ana, "get in rowboat")).toContain("too many people here know whose it is");
    s.consume(ana.id, "dollars", s.countOf(ana.id, "dollars"));
    expect(run(s, ana, "buy rowboat")).toContain("You haven't got it.");
    s.give(ana, "dollars", T0, 95);
    expect(run(s, ana, "buy rowboat")).toContain("count out $35");
    expect(boat.attrs!.price).toBeUndefined();
    const g = area("gorge_corbett"), ben = player(g, "Ben"), horse = put(g, "horse", { price: 80 });
    run(g, ben, "ride horse");
    expect(rideOf(g, ben)).toBe(horse);
    expect(horse.attrs!.price).toBeUndefined();
  });

  it("answers to a name", () => {
    const s = area(STREET), ana = player(s, "Ana"), truck = put(s, "pickup");
    expect(run(s, ana, "name truck Bessie")).toContain("isn't yours");
    run(s, ana, "get in truck");
    expect(run(s, ana, "name my truck Bessie")).toContain("Bessie it is.");
    expect(truck.name).toBe("Bessie");
    run(s, ana, "get out");
    expect(run(s, ana, "get in bessie")).not.toContain("don't");
    expect(rideOf(s, ana)).toBe(truck);
  });

  it("breaks up for parts, and what was in it is on the ground", () => {
    const s = area(STREET), ana = player(s, "Ana"), car = put(s, "car");
    s.give(ana, "crowbar", T0);
    s.give(ana, "firewood", T0);
    run(s, ana, "put firewood in car");
    expect(run(s, ana, "strip car")).toContain("pile of things");
    expect(s.get(car.id)).toBeUndefined();
    expect(s.here().map((e) => e.template)).toEqual(expect.arrayContaining(["scrap", "firewood"]));
  });
});

describe("the world keeps moving", () => {
  const spots = (s: AreaState) => ridesHere(s).filter((r) => r.attrs!.seed);
  it("a spot has one, waits a good while after it's gone, then has another", () => {
    const s = area("pdx_ross_island");
    delete s.interactionClock.rides;
    advanceRides(s, T0, new Out());
    expect(spots(s).map((r) => r.attrs!.ride)).toEqual(["canoe"]);
    s.extract(spots(s)[0]!.id);
    advanceRides(s, T0 + 3 * DAY, new Out());
    expect(spots(s)).toHaveLength(0);
    advanceRides(s, T0 + (TRANSPORT.refillDays + 1) * DAY, new Out());
    expect(spots(s)).toHaveLength(1);
  });

  it("nothing appears in front of anybody", () => {
    const s = area("pdx_ross_island");
    player(s, "Ana");
    advanceRides(s, T0 + 40 * DAY, new Out());
    expect(ridesHere(s)).toHaveLength(0);
  });

  it("ones nobody has touched for a long time are gone, unless there's something in them", () => {
    const s = area(STREET), a = put(s, "car"), b = put(s, "pickup");
    s.give(b, "firewood", T0);
    advanceRides(s, T0 + (TRANSPORT.forgottenDays + 1) * DAY, new Out());
    expect(s.get(a.id)).toBeUndefined();
    expect(s.get(b.id)).toBeDefined();
  });

  it("others turn up here and there, broken down as often as not", () => {
    let found = 0, rooms = 0;
    for (const a of allAreas()) {
      if (!a.outdoor || a.safe || a.rides) continue;
      rooms++;
      const s = new AreaState(a, withConfig(), mulberry32(1));
      advanceRides(s, T0, new Out());
      for (const r of ridesHere(s)) {
        found++;
        if (RIDES[r.attrs!.ride as Rideable].on === "land" && r.attrs!.ride !== "horse") expect((r.attrs!.missing as string[]).length).toBeGreaterThan(0);
      }
    }
    expect(found).toBeGreaterThan(rooms * 0.005);
    expect(found).toBeLessThan(rooms * 0.05);
  });

  it("burn with the street they're on", () => {
    const s = area(STREET), car = put(s, "car");
    s.fire = { until: T0 + 9 * HOUR, level: 3, at: T0 - HOUR };
    advanceRides(s, T0, new Out());
    expect(s.get(car.id)).toBeUndefined();
  });

  it("survive a saved and reloaded room", () => {
    const s = area(STREET), ana = player(s, "Ana"), horse = tame(put(s, "horse"));
    run(s, ana, "ride horse");
    advance(s, T0 + HOUR);
    expect(rideOf(s, ana)).toBe(horse);
    expect(statusView(s, ana, T0).find((c) => c.id === "riding")?.name).toMatch(/^horse \d+%$/);
  });
});

describe("long journeys", () => {
  it("the ride comes too, and you're ready to go again sooner", () => {
    const s = area(STREET), ana = player(s, "Ana"), car = put(s, "car");
    run(s, ana, "get in car");
    const to = ZONES.find((z) => z.id === "wa_seattle")!;
    const o = go(s, ana, `travel ${to.name}`);
    expect(o.transfers).toEqual([expect.objectContaining({ entity: car.id, to: to.hub }), expect.objectContaining({ entity: ana.id, to: to.hub })]);
    expect(T0 - ana.player!.lastTravelAt!).toBeGreaterThan(0);
  });

  it("where the road stops short, it's left at the end of the road", () => {
    const s = area(STREET), ana = player(s, "Ana"), car = put(s, "car");
    run(s, ana, "get in car");
    const o = go(s, ana, `travel ${ZONES.find((z) => z.hub === "gorge_multnomah_lodge")!.name}`);
    expect(seen(o, ana.id)).toContain("walk the rest");
    const left = o.transfers.find((t) => t.entity === car.id)!;
    expect(left.to).not.toBe("gorge_multnomah_lodge");
    expect(run(s, ana, "where is my car")).toContain(getArea(left.to)!.name);
  });

  it("with no way there at all, it stays", () => {
    const s = area("pdx_kelley_point"), ana = player(s, "Ana"), canoe = put(s, "canoe");
    run(s, ana, "get in canoe");
    const o = go(s, ana, `travel ${ZONES.find((z) => z.hub === "camp_square")!.name}`);
    expect(o.transfers.map((t) => t.entity)).toEqual([ana.id]);
    expect(canoe.loc.area).toBe("pdx_kelley_point");
  });
});

it("every kind has a template with a look", () => {
  const s = area(STREET);
  for (const id of Object.keys(RIDES) as Rideable[]) expect(put(s, id).template).toBe(rideTemplate(id));
});
