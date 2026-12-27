import { describe, expect, it } from "vitest";
import { readyIn } from "../src/engine/combat";
import { visitFriend } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { endOfTrip, handle, initArea, login, logout, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { keepsWalking, ownTrip, roadMs, stepMs } from "../src/engine/trips";
import { setWorldLookup } from "../src/engine/bookmarks";
import type { Exit, Outcome } from "../src/engine/types";
import { ZONES, allAreas, getArea, neighbourNames } from "../src/world/world";

setWorldLookup(getArea);
const T0 = 1_000 * HOUR;
const CFG = withConfig().trips;

function setup(id: string) {
  const def = getArea(id)!;
  const s = new AreaState(def, withConfig(), mulberry32(3));
  s.zones = ZONES;
  s.neighbourNames = neighbourNames(def);
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const join = (name: string) => { const p = newPlayer(s, name, T0); login(s, p.id, T0); return p; };
  const a = join("Ana");
  const type = (line: string, ms = 0) => handle(s, a.id, line, { now: T0 + ms, realNow: T0 + ms, trips: "start" });
  const end = (ms: number) => endOfTrip(s, a.id, { now: T0 + ms, realNow: T0 + ms });
  return { s, a, join, type, end };
}
const text = (o: Outcome) => plain(o.messages.map((m) => m.text).join("\n"));
/** A plain way that anyone can take, of the sort asked for. */
const plainWay = (x: Exit) => !x.hidden && !x.opensWhen && !x.requires && !x.needsPeople && !x.fare && !x.guarded && !x.water && !x.oneWay;
function find(outdoor: boolean, want: (x: Exit) => boolean) {
  for (const a of allAreas()) {
    if (!!a.outdoor !== outdoor) continue;
    const x = a.exits.find((e) => plainWay(e) && want(e) && !!getArea(e.to)?.outdoor === outdoor);
    if (x) return { area: a.id, x };
  }
  throw new Error("no such way");
}
const step = find(true, (x) => !x.overland && !x.kind);
const road = find(true, (x) => !!x.overland && x.kind === "road" && x.overland.hours <= 4);

describe("getting somewhere takes a moment", () => {
  it("a step sets off, shows the bar, and pays and moves only at the end", () => {
    const { s, a, type, end } = setup(step.area);
    const off = type(step.x.dir);
    expect(off.transfers).toEqual([]);
    expect(text(off)).toBe("");
    expect(a.needs!.energy).toBe(100);
    expect(readyIn(s, a, T0 + 200, T0)).toEqual({ ms: CFG.stepMs - 200, total: CFG.stepMs, why: "travelling" });
    const there = end(CFG.stepMs);
    expect(there.transfers).toEqual([{ entity: a.id, to: step.x.to, dir: step.x.dir }]);
    expect(a.needs!.energy).toBeLessThan(100);
    expect(ownTrip(s, a)).toBeUndefined();
  });

  it("a road takes longer, says it sets out once, and is told again of nothing", () => {
    const { s, a, type, end } = setup(road.area);
    const off = text(type(road.x.dir));
    expect(off).not.toBe("");
    const total = ownTrip(s, a)!.total;
    expect(total).toBe(roadMs(CFG, road.x.overland!.hours, "go"));
    expect(total).toBeGreaterThan(CFG.stepMs);
    const there = end(total);
    expect(there.transfers).toHaveLength(1);
    expect(text(there)).toContain("You walk for about");
    expect(text(there)).not.toContain(off);
  });

  it("without trips asked for, going is at once", () => {
    const { s, a } = setup(step.area);
    expect(handle(s, a.id, step.x.dir, { now: T0, realNow: T0 }).transfers).toHaveLength(1);
  });

  it("indoors, and leaving a fight, are at once", () => {
    const inside = find(false, (x) => !x.overland);
    expect(setup(inside.area).type(inside.x.dir).transfers).toHaveLength(1);
    const { s, a, type } = setup(step.area);
    s.spawn("feral_dog", { area: s.area.id }, T0).attrs!.target = a.id;
    expect(type(step.x.dir).transfers.some((t) => t.entity === a.id)).toBe(true);
  });

  it("'stop' and most commands end it after paying for progress; looking and talking don't", () => {
    const { s, a, type, end } = setup(step.area);
    type(step.x.dir);
    type("look", 100);
    type("say nearly there", 200);
    type("inventory", 250);
    expect(ownTrip(s, a)?.until).toBe(T0 + CFG.stepMs);
    type(step.x.dir, 300); // pressed twice
    expect(ownTrip(s, a)?.until).toBe(T0 + CFG.stepMs);
    expect(text(type("stop", 400))).toBe("You stop.");
    expect(end(CFG.stepMs).transfers).toEqual([]);
    type(step.x.dir, 1000);
    type("rest", 1100);
    expect(ownTrip(s, a)).toBeUndefined();
    expect(a.needs!.energy).toBeCloseTo(100 - 3 * (400 + 100) / CFG.stepMs);
  });

  it("another way changes course, and a way that isn't there stops you", () => {
    const from = allAreas().find((x) => x.outdoor && x.exits.filter((e) => plainWay(e) && !e.overland && !e.kind && getArea(e.to)?.outdoor).length > 1)!;
    const [one, two] = from.exits.filter((e) => plainWay(e) && !e.overland && !e.kind && getArea(e.to)?.outdoor);
    const { s, a, type, end } = setup(from.id);
    type(one!.dir);
    type(two!.dir, 300);
    expect(ownTrip(s, a)).toMatchObject({ goal: { dir: two!.dir }, until: T0 + 300 + CFG.stepMs });
    expect(end(300 + CFG.stepMs).transfers[0]?.to).toBe(two!.to);
  });

  it("a knockout stops arrival, but logging out does not", () => {
    const { s, a, type, end } = setup(step.area);
    type(step.x.dir);
    a.conditions!.unconsciousUntil = T0 + HOUR;
    expect(end(CFG.stepMs).transfers).toEqual([]);
    delete a.conditions!.unconsciousUntil;
    type(step.x.dir, 2000);
    logout(s, a.id, T0 + 2100);
    expect(ownTrip(s, a)).toBeDefined();
    expect(end(2000 + CFG.stepMs).transfers).toEqual([{ entity: a.id, to: step.x.to, dir: step.x.dir }]);
    expect(a.player!.online).toBe(false);
  });

  it("whoever follows sees the same bar and comes along", () => {
    const { s, a, join, type, end } = setup(step.area);
    const b = join("Bo");
    b.player!.following = "Ana";
    type(step.x.dir);
    expect(readyIn(s, b, T0, T0).why).toBe("travelling");
    expect(end(CFG.stepMs).transfers.map((t) => t.entity)).toEqual([a.id, b.id]);
  });

  it("'travel' and 'visit' are long, set off once, and start their cooldown on arrival", () => {
    const zone = ZONES.find((z) => z.id !== getArea(step.area)!.zone)!;
    const { s, a, type, end } = setup(step.area);
    expect(text(type(`travel ${zone.name}`))).toContain("You shoulder your pack");
    expect(a.player!.lastTravelAt).toBeUndefined();
    const there = end(CFG.journeyMs);
    expect(there.transfers).toEqual([{ entity: a.id, to: zone.hub }]);
    expect(text(there)).not.toContain("You shoulder your pack");
    expect(a.player!.lastTravelAt).toBe(T0 + CFG.journeyMs);

    delete a.player!.lastTravelAt;
    a.needs!.energy = 100;
    const bo = { name: "Bo", area: zone.hub, place: "the hub" };
    expect(type("visit Bo").host).toContainEqual({ type: "visit", player: a.id, to: "Bo", trips: "start" });
    visitFriend(s, a, bo, { now: T0, realNow: T0, trips: "start" });
    const ask = end(CFG.journeyMs).host.find((h) => h.type === "visit")!;
    expect(ask).toMatchObject({ to: "Bo", trips: undefined });
    expect(visitFriend(s, a, bo, { now: T0, realNow: T0, trips: "end" }).transfers).toHaveLength(1);
  });

  it("every region can be named by its id at the end of a journey", () => {
    for (const z of ZONES) expect(z.id).toBe(z.id.toLowerCase());
  });

  it("faster rides and shorter roads take less, within limits", () => {
    expect(stepMs(CFG, 0.5, "go")).toBeLessThan(stepMs(CFG, 1, "go"));
    expect(stepMs(CFG, 0.01, "go")).toBe(CFG.leastMs);
    expect(stepMs(CFG, 1, "sneak")).toBeGreaterThan(stepMs(CFG, 1, "go"));
    expect(roadMs(CFG, 1, "go")).toBeLessThan(roadMs(CFG, 6, "go"));
    expect(roadMs(CFG, 240, "go")).toBe(CFG.mostMs);
  });

  it("knows what can be done on the move", () => {
    for (const l of ["look", "l", "look at the sign", "say hi", "'hi", "inv", "map", "help", ""]) expect(keepsWalking(l), l).toBe(true);
    for (const l of ["look for wood", "search", "attack dog", "rest", "north", "3", "lead dog"]) expect(keepsWalking(l), l).toBe(false);
  });
});
