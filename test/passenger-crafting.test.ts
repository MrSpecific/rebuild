import { describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { pickerTargets } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { endOfTrip, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { resumeJourney, stopJourney } from "../src/engine/journeys";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { spawnRide } from "../src/engine/transport";
import { ownTrip, travelWork, tripOf } from "../src/engine/trips";
import type { Entity, Rideable } from "../src/engine/types";
import { getArea } from "../src/world/world";

setWorldLookup(getArea);
const NOW = 1000 * HOUR;
function setup(mode: "ferry" | "walk" | Rideable, long = false) {
  const s = new AreaState({ id: "camp_square", name: "Landing", desc: "A quiet landing.", region: "r", outdoor: true, safe: true,
    exits: [{ dir: "north", to: "pump_yard", kind: mode === "ferry" ? "boat" : "road", ...(long ? { overland: { hours: 12 } } : {}) }] },
    withConfig({ minds: { enabled: false } }), scripted([20]));
  initArea(s, NOW);
  const driver = newPlayer(s, "Ada", NOW), passenger = newPlayer(s, "Ben", NOW);
  for (const p of [driver, passenger]) { login(s, p.id, NOW); Object.assign(p.needs!, { energy: 100, hunger: 0, thirst: 0 }); }
  const run = (p: Entity, command: string) => plain(handle(s, p.id, command, { now: NOW, realNow: NOW, trips: "start" }).messages.map(m => m.text).join("\n"));
  let ride: Entity | undefined;
  if (mode !== "ferry" && mode !== "walk") {
    ride = spawnRide(s, { ride: mode }, NOW, 80);
    if (ride.npc) ride.npc.owner = driver.name;
    if (["canoe", "rowboat", "skiff"].includes(mode)) s.area.exits[0]!.afloat = true;
    run(driver, mode === "horse" ? "ride horse" : `get in ${mode}`);
    run(passenger, "ride with Ada");
    expect(driver.attrs?.riding).toBe(ride.id); expect(passenger.attrs?.riding).toBe(ride.id);
  } else passenger.player!.following = driver.name;
  const equip = (p: Entity) => {
    const knife = s.held(p.id).find(i => i.template === "knife") ?? s.give(p, "knife", NOW); (knife.attrs ??= {}).grime = 40;
    s.give(p, "whetstone", NOW); s.give(p, "willow_rods", NOW); s.give(p, "nails", NOW);
    return knife;
  };
  const start = () => { run(driver, "north"); const trip = ownTrip(s, driver); expect(trip).toBeDefined(); return trip!; };
  return { s, driver, passenger, ride, run, equip, start };
}

describe("handwork while riding", () => {
  it.each([false, true])("makes arrows and tends blades on a ferry (long: %s) without changing arrival", long => {
    const x = setup("ferry", long), knife = x.equip(x.driver), trip = x.start();
    expect(travelWork(x.s, x.driver)).toBe("riding");
    expect(x.run(x.driver, "craft 6 arrows from willow rods")).toContain("You make 6");
    expect(x.s.countOf(x.driver.id, "pdx_arrow")).toBe(6);
    expect(x.run(x.driver, "sharpen knife")).toContain("Razor sharp");
    expect(knife.attrs!.grime).toBe(0);
    expect(ownTrip(x.s, x.driver)?.until).toBe(trip.until);
    expect(endOfTrip(x.s, x.driver.id, { now: NOW, realNow: trip.until }).transfers.some(t => t.entity === x.driver.id)).toBe(true);
  });

  it.each([false, true])("lets vehicle passengers work while the driver keeps driving (long: %s)", long => {
    const x = setup("pickup", long); x.equip(x.driver); x.equip(x.passenger); const trip = x.start();
    expect(travelWork(x.s, x.driver)).toBe("steering"); expect(travelWork(x.s, x.passenger)).toBe("riding");
    expect(x.run(x.passenger, "craft 4 bolts")).toContain("You make 4");
    expect(x.run(x.passenger, "hone knife")).toContain("Razor sharp");
    expect(x.run(x.driver, "craft arrows")).toContain("driving or rowing");
    expect(x.run(x.driver, "sharpen knife")).toContain("need your hands");
    expect(x.s.countOf(x.driver.id, "willow_rods")).toBe(1);
    expect(tripOf(x.s, x.passenger)?.until).toBe(trip.until);
    expect(ownTrip(x.s, x.driver)?.until).toBe(trip.until);
    expect(x.run(x.driver, "recipes")).toContain("driving or rowing");
  });

  it("allows horseback handwork and shows usable recipes and upkeep in autocomplete", () => {
    const x = setup("horse"); x.equip(x.driver); x.start();
    const choices = pickerTargets(x.s, x.driver, NOW);
    expect(choices.crafts.some(p => /arrow/.test(p.fill))).toBe(true);
    expect(choices.dull.some(p => /knife/.test(p.label))).toBe(true);
    expect(x.run(x.driver, "craft recipes")).toContain("work from your seat");
    expect(x.run(x.driver, "craft arrows")).toContain("You make");
    expect(x.run(x.driver, "maintain knife")).toContain("Razor sharp");
  });

  it("keeps departure supplies, workstations and large projects out of reach", () => {
    const x = setup("ferry"); x.s.give(x.driver, "knife", NOW);
    const wood = x.s.spawn("willow_rods", { area: x.s.area.id }, NOW), nails = x.s.spawn("nails", { area: x.s.area.id }, NOW);
    x.s.spawn("workbench", { area: x.s.area.id }, NOW); const trip = x.start();
    expect(x.run(x.driver, "craft arrows")).toContain("you need");
    expect(pickerTargets(x.s, x.driver, NOW).crafts.some(p => /arrow/.test(p.fill))).toBe(false);
    expect(x.s.get(wood.id)).toBe(wood); expect(x.s.get(nails.id)).toBe(nails);
    expect(x.run(x.driver, "craft workbench")).toContain("proper stop");
    expect(x.run(x.driver, "craft campfire")).toContain("proper stop");
    expect(x.run(x.driver, "sharpen knife")).toContain("whetstone");
    expect(ownTrip(x.s, x.driver)?.until).toBe(trip.until);
  });

  it.each(["canoe", "skiff"] as const)("keeps everyone rowing a %s from doing handwork", mode => {
    const x = setup(mode, true); if (mode === "skiff") x.ride!.attrs!.tank = 0;
    x.equip(x.passenger); const trip = x.start();
    expect(travelWork(x.s, x.passenger)).toBe("steering");
    expect(x.run(x.passenger, "craft arrows")).toContain("driving or rowing");
    expect(x.run(x.passenger, "wax bow")).toContain("need your hands");
    expect(tripOf(x.s, x.passenger)?.until).toBe(trip.until);
  });

  it("allows a powered boat passenger to make cordage and wax a bow", () => {
    const x = setup("skiff", true); x.equip(x.passenger);
    x.s.give(x.passenger, "rope", NOW);
    const bow = x.s.give(x.passenger, "recurve_bow", NOW); (bow.attrs ??= {}).grime = 50;
    x.s.give(x.passenger, "bowstring_wax", NOW);
    const trip = x.start();
    expect(x.run(x.passenger, "craft 3 cord lengths")).toContain("You make 3");
    expect(x.run(x.passenger, "wax bow")).toContain("Freshly waxed");
    expect(bow.attrs!.grime).toBe(0);
    expect(tripOf(x.s, x.passenger)?.until).toBe(trip.until);
  });

  it("does not treat a walking follower as a passenger or cancel travel on denied upkeep", () => {
    const x = setup("walk"); x.equip(x.driver); x.equip(x.passenger); const trip = x.start();
    expect(x.run(x.passenger, "craft arrows")).toContain("short trip");
    expect(x.run(x.driver, "sharpen knife")).toContain("need your hands");
    expect(pickerTargets(x.s, x.driver, NOW).dull).toEqual([]);
    expect(ownTrip(x.s, x.driver)?.until).toBe(trip.until);
  });

  it("refreshes work roles after passengers change seats at a journey stop", () => {
    const x = setup("pickup", true), trip = x.start();
    const stopped = stopJourney(x.s, x.driver, NOW + trip.total / 3, "rest");
    expect(stopped.transfers.length).toBeGreaterThan(0);
    const area = stopped.transfers.find(t => t.journey?.area)!.journey!.area!;
    const rest = new AreaState(area, x.s.config, scripted([20])); initArea(rest, NOW);
    for (const t of stopped.transfers) rest.receive(x.s.extract(t.entity));
    const driver = rest.get(x.driver.id)!, passenger = rest.get(x.passenger.id)!;
    delete passenger.attrs!.riding; passenger.player!.following = driver.name;
    const resumed = resumeJourney(rest, driver, NOW + trip.total / 2);
    const saved = resumed.transfers.find(t => t.entity === driver.id)!.journey!.resume!;
    expect(saved.work?.[driver.id]).toBe("steering");
    expect(saved.work?.[passenger.id]).toBeUndefined();
  });
});
