import { describe, expect, it, vi } from "vitest";
import { pickerTargets } from "../src/engine/commands";
import { withConfig, HOUR } from "../src/engine/config";
import { handle, initArea, login, newPlayer, tick, arrive, endOfTrip } from "../src/engine/engine";
import { AreaState } from "../src/engine/state";
import { ownTrip, tripOf, startTrip, advanceTrips } from "../src/engine/trips";
import { discoveredJourney, journeySceneDescription, journeyDetail, journeyTurns, makeJourneyStop, restOf, stopJourney, SIGHTS } from "../src/engine/journeys";
import { ambientLines } from "../src/engine/narration";
import { scalableEnemy } from "../src/engine/encounter-scaling";
import { TEMPLATES } from "../src/engine/content";
import { setWorldLookup } from "../src/engine/bookmarks";
import { getArea } from "../src/world/world";
import { prosePick } from "../src/engine/surfaces";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import type { Outcome, Transfer } from "../src/engine/types";
import { makeCorpse, npcTurn } from "../src/engine/combat";
import { areaDistanceKm } from "../src/engine/environment";
setWorldLookup(getArea);
const NOW = 1000 * HOUR;
const words = (o: Outcome) => plain(o.messages.map(m => m.text).join("\n"));
function setup() {
  const s = new AreaState({ id: "camp_square", name: "A grassy road", desc: "Grass borders the route.", surface: "grass", outdoor: true, region: "r", exits: [{ dir: "north", to: "pump_yard", kind: "road", overland: { hours: 1 } }] }, withConfig({ minds: { enabled: false } }), scripted([20]));
  initArea(s, NOW); const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW, NOW);
  startTrip(s, p, { kind: "way", dir: "north", verb: "go" }, 100_000, NOW, { destination: "pump_yard", progress: { long: true, fraction: 0, people: { [p.id]: { energy: 40, hunger: 10, thirst: 12 } } } });
  const run = (line: string, ms = 0) => handle(s, p.id, line, { now: NOW, realNow: NOW + ms, trips: "start" });
  return { s, p, run };
}
function enter(s: AreaState, t: Transfer) {
  const target = new AreaState(t.journey!.area!, s.config, scripted([20])); initArea(target, NOW);
  const p = target.receive(s.extract(t.entity))!; arrive(target, p.id, NOW);
  return { target, p };
}
const encounterKinds = SIGHTS;
function forceScene(h: ReturnType<typeof setup>, kind: typeof encounterKinds[number]) {
  const trip = ownTrip(h.s, h.p)!;
  let seed = "";
  for (let i = 0; i < 1000; i++) if (prosePick(`test${i}:encounter`, encounterKinds) === kind) { seed = `test${i}`; break; }
  trip.journey = { seed, stops: 0, nextDetail: NOW + 90_000, encounterAt: NOW + 30_000, checked: false };
  return trip;
}

describe("journey scenes", () => {
  it.each(["build fire", "build a campfire", "build bonfire"])("allows %s at a temporary stop, with real fuel and a shared cooking fire", command => {
    const h = setup(), stop = h.run("journey stop", 30_000);
    const { target, p } = enter(h.s, stop.transfers[0]!);
    for (const npc of target.here()) if (npc.npc) target.remove(npc.id);
    const run = (line: string) => handle(target, p.id, line, { now: NOW, realNow: NOW + 30_000 });
    const rest = structuredClone(restOf(p));
    expect(words(run(command))).toContain("you need");
    expect(target.here().some(e => e.template === "campfire")).toBe(false);
    target.give(p, "firewood", NOW, 2); target.give(p, "raw_meat", NOW);
    expect(words(run(command))).toContain("You make");
    expect(target.countOf(p.id, "firewood")).toBe(0);
    const fire = target.here().find(e => e.template === "campfire")!;
    expect(fire.attrs!.fire).toBe(true); expect(fire.decay).toBeDefined();
    expect(words(run("sit by the fire"))).toContain("recover energy faster");
    expect(p.conditions!.resting).toBe("rest");
    expect(words(run("cook meat"))).toContain("cook");
    expect(target.countOf(p.id, "cooked_meat")).toBeGreaterThan(0);
    expect(words(run("build barricade"))).toContain("temporary stop");
    expect(restOf(p)).toEqual(rest);
    expect(run("journey resume").transfers.some(t => t.entity === p.id)).toBe(true);
    expect(target.get(fire.id)).toBeDefined(); // A shared world object, left for later visitors.
  });

  it("does not narrate or force an ambush when its enemy spawns are disabled", () => {
    const h = setup();
    for (const id of Object.keys(TEMPLATES)) h.s.worldFlags[`spawn:${id}`] = 0;
    forceScene(h, "ambush");
    const out = journeyTurns(h.s, NOW + 30_000);
    expect(out.transfers).toEqual([]);
    expect(words(out)).not.toContain("armed figure");
    expect(ownTrip(h.s, h.p)).toBeDefined();
    expect(stopJourney(h.s, h.p, NOW + 31_000, "ambush").transfers).toEqual([]);
  });
  it("suggests journey actions for the current leader, sighting, crossing and stop", () => {
    const clock = vi.spyOn(Date, "now").mockReturnValue(NOW + 30_000);
    try {
      const h = setup(), trip = forceScene(h, "natural");
      const choices = () => pickerTargets(h.s, h.p, NOW).journeys.map(o => o.fill);
      expect(choices()).toEqual(["status", "back", "stop"]);
      journeyTurns(h.s, NOW + 30_000);
      expect(choices()).toEqual(["status", "back", "stop", "pass"]);
      const follower = newPlayer(h.s, "Bo", NOW); login(h.s, follower.id, NOW, NOW); follower.player!.following = h.p.name;
      expect(pickerTargets(h.s, follower, NOW).journeys.map(o => o.fill)).toEqual(["status"]);
      h.s.area.exits[0]!.kind = "boat";
      expect(choices()).not.toContain("stop");
      delete h.s.area.exits[0]!.kind;
      const out = h.run("journey stop", 31_000), { target, p } = enter(h.s, out.transfers[0]!);
      expect(pickerTargets(target, p, NOW).journeys.map(o => o.fill)).toEqual(["status", "resume", "back"]);
      const raider = target.spawn("raider", { area: target.area.id }, NOW); raider.attrs!.target = p.id;
      expect(pickerTargets(target, p, NOW).journeys.map(o => o.fill)).toEqual(["status"]);
      expect(trip.journey?.offer).toBeUndefined();
    } finally { clock.mockRestore(); }
  });

  it("keeps departure carcasses and scenery out of the travelling picker while retaining carried containers", () => {
    const h = setup(); h.s.give(h.p, "knife", NOW);
    const pack = h.s.give(h.p, "backpack", NOW);
    makeCorpse(h.s, h.s.spawn("elk", { area: h.s.area.id }, NOW), NOW);
    const choices = pickerTargets(h.s, h.p, NOW);
    expect(choices.carcasses).toEqual([]);
    expect(choices.things.some(o => o.fill.includes("elk"))).toBe(false);
    expect(choices.containers.some(o => h.s.find(o.fill, h.s.held(h.p.id)) === pack)).toBe(true);
  });

  it("requests shared discoveries once and describes cleared scenes from their current state", () => {
    const h = setup(), trip = forceScene(h, "ambush"); h.s.sharedJourneyStops = true;
    advanceTrips(h.s, NOW + 30_000);
    const request = journeyTurns(h.s, NOW + 30_000);
    expect(request.host.filter(r => r.type === "journey-discover")).toHaveLength(1);
    expect(request.transfers).toHaveLength(0);
    expect(journeyTurns(h.s, NOW + 31_000).host).toHaveLength(0);
    const area = makeJourneyStop(h.s, h.p, trip, "ambush");
    const scene = new AreaState({ ...area, outdoor: false }, h.s.config, scripted([20])); initArea(scene, NOW);
    const npc = scene.here().find(e => e.npc)!;
    expect(journeySceneDescription(scene)).toContain("Someone is already there");
    scene.remove(npc.id);
    scene.spawn("rag", { area: area.id }, NOW);
    const description = journeySceneDescription(scene);
    expect(description).toContain("No one is in plain sight");
    expect(description).toContain("left on the ground");
    const offered = discoveredJourney(h.s, h.p, trip.journey!.seed, "ambush", NOW + 31_000, area, description);
    expect(words(offered)).toContain(description); expect(offered.transfers).toHaveLength(0);
    expect(words(h.run("look", 31_000))).not.toContain("weapon raised");
    const entered = h.run("journey stop", 32_000);
    expect(entered.transfers[0]?.journey?.existing).toBe(true);
    expect(words(entered)).not.toContain("weapon raised");
    scene.weather = { condition: "fog", tempC: 10, windKph: 2, source: "test" };
    expect(journeySceneDescription(scene)).not.toMatch(/Someone|No one|ground/);
  });

  it.each(["late", "offline", "completed", "replaced", "cancelled"] as const)("ignores %s discovery replies", reason => {
    const h = setup(), trip = forceScene(h, "ambush"); h.s.sharedJourneyStops = true;
    journeyTurns(h.s, NOW + 30_000);
    const seed = trip.journey!.seed;
    let replyAt = NOW + 31_000;
    if (reason === "late") replyAt = NOW + 46_000;
    if (reason === "offline") h.p.player!.online = false;
    if (reason === "completed") replyAt = trip.until;
    if (reason === "replaced") trip.journey!.seed = "new-journey";
    if (reason === "cancelled") delete h.p.attrs!.trip;
    const reply = discoveredJourney(h.s, h.p, seed, "ambush", replyAt);
    expect(reply.messages).toHaveLength(0); expect(reply.transfers).toHaveLength(0);
    expect(trip.journey!.offer).toBeUndefined();
  });

  it("keeps departure enemies out of the journey but allows combat at a stop", () => {
    const h = setup(), hp = h.p.stats!.hp, enemy = h.s.spawn("raider", { area: h.s.area.id }, NOW);
    enemy.attrs!.target = h.p.id;
    npcTurn(h.s, enemy, NOW, NOW); expect(h.p.stats!.hp).toBe(hp);
    const out = stopJourney(h.s, h.p, NOW + 30_000, "ambush");
    const { target, p } = enter(h.s, out.transfers[0]!);
    const raider = target.here().find(e => e.npc)!; raider.attrs!.target = p.id;
    npcTurn(target, raider, NOW, NOW + 31_000);
    expect(p.stats!.hp).toBeLessThan(hp);
  });

  it("locates uncharted stops for radio without giving them traversable map exits", () => {
    const h = setup(), trip = ownTrip(h.s, h.p)!;
    trip.progress!.fraction = 0.25;
    const stop = makeJourneyStop(h.s, h.p, trip, "rest");
    const destination = { ...h.s.area, id: trip.destination!, exits: [] };
    expect(stop.exits).toEqual([]);
    expect(areaDistanceKm(h.s.area, stop, [h.s.area, destination, stop])).toBeCloseTo(1);
    expect(areaDistanceKm(stop, destination, [h.s.area, destination, stop])).toBeCloseTo(3);
  });

  it("interpolates roadside elevation without carrying a departure rooftop or surveyed claim along", () => {
    const h = setup(), trip = ownTrip(h.s, h.p)!;
    h.s.area.environment = { elevationM: 100, heightAboveGroundM: 60, elevationSource: { kind: "terrain", dataset: "ned10m" } };
    trip.destination = "wa_artist_point"; trip.progress!.fraction = 0.5;
    const stop = makeJourneyStop(h.s, h.p, trip, "rest");
    expect(stop.environment).toMatchObject({ elevationM: Math.round((100 + getArea("wa_artist_point")!.environment!.elevationM!) / 2),
      heightAboveGroundM: 0, elevationSource: { kind: "route" } });
    expect(stop.environment!.building).toBeUndefined();
  });

  it("keeps departure chatter from travellers without silencing people who stayed", () => {
    const h = setup(), other = newPlayer(h.s, "Bo", NOW); login(h.s, other.id, NOW, NOW);
    const npc = h.s.spawn("survivor", { area: h.s.area.id }, NOW);
    npc.npc!.mind ??= {} as NonNullable<typeof npc.npc>["mind"];
    expect(ambientLines(h.s, [npc], [{ key: "hello", text: "An unwanted greeting" }], NOW, h.p)).toBeUndefined();
    const out = handle(h.s, other.id, "say hello", { now: NOW, realNow: NOW });
    expect(out.messages.filter(m => m.to === "room").every(m => m.except?.includes(h.p.id))).toBe(true);
    expect(words(h.run("look"))).toContain("On the way");
    expect(words(h.run("look"))).not.toContain(npc.name);
    expect(words(h.run("search"))).toContain("Use 'stop'"); expect(ownTrip(h.s, h.p)).toBeDefined();
    h.run("continue journey"); expect(ownTrip(h.s, h.p)).toBeDefined();
  });

  it("paces route details, uses real weather, and does not burst after missed ticks", () => {
    const h = setup(); forceScene(h, "none");
    const trip = ownTrip(h.s, h.p)!; trip.journey!.nextDetail = NOW + 25_000;
    h.s.weather = { condition: "snow", tempC: -3, windKph: 10, source: "test" }; h.s.ground = { snowCm: 4 } as typeof h.s.ground;
    expect(journeyTurns(h.s, NOW + 24_000).messages).toHaveLength(0);
    expect(journeyTurns(h.s, NOW + 25_000).messages).toHaveLength(1);
    expect(journeyTurns(h.s, NOW + 26_000).messages).toHaveLength(0);
    const lines = Array.from({ length: 12 }, () => journeyDetail(h.s, h.p));
    expect(lines.some(line => /snow/i.test(line))).toBe(true); expect(lines.join(" ")).not.toMatch(/pavement|rain|buildings/);
    expect(journeyTurns(h.s, NOW + 95_000).messages.length).toBeLessThanOrEqual(1);
    expect(journeyTurns(h.s, NOW + 100_000).messages).toHaveLength(0);
  });

  it("saves remaining time and only unpaid needs through a stop and resume", () => {
    const h = setup(), before = { ...h.p.needs! };
    const out = h.run("stop", 40_000); expect(out.transfers).toHaveLength(1);
    expect(h.p.needs!.energy).toBeCloseTo(before.energy! - 16);
    const { target, p } = enter(h.s, out.transfers[0]!);
    expect(p.attrs!.visited).not.toContain(target.area.id); expect(ownTrip(target, p)).toBeUndefined();
    const meal = target.give(p, "trail_mix", NOW);
    handle(target, p.id, `eat #${meal.id}`, { now: NOW, realNow: NOW + 60_000 });
    const afterFood = { ...p.needs! };
    const resumed = handle(target, p.id, "journey resume", { now: NOW, realNow: NOW + 90_000 });
    const t = resumed.transfers[0]!; expect(t.to).toBe(h.s.area.id);
    expect(t.journey!.resume).toMatchObject({ total: 60_000, until: NOW + 150_000, progress: { fraction: 0 } });
    const back = h.s.receive(target.extract(p.id))!; back.attrs!.trip = t.journey!.resume; delete back.attrs!.journeyRest;
    advanceTrips(h.s, NOW + 120_000);
    expect(back.needs!.energy).toBeCloseTo(afterFood.energy! - 12);
    expect(makeJourneyStop(h.s, back, ownTrip(h.s, back)!, "rest").journeyStop!.fraction).toBeCloseTo(0.7);
    const end = endOfTrip(h.s, back.id, { now: NOW, realNow: NOW + 150_000 });
    expect(end.transfers[0]?.to).toBe("pump_yard");
    expect(back.needs!.energy).toBeCloseTo(afterFood.energy! - 24);
    expect(back.needs!.hunger).toBeCloseTo(afterFood.hunger + 6);
  });

  it.each(["shelter", "natural", "friendly", "hostile"] as const)("offers a real %s scene once and lets the player pass", kind => {
    const h = setup(); forceScene(h, kind);
    const offered = journeyTurns(h.s, NOW + 30_000);
    expect(words(offered)).toContain("journey stop"); expect(offered.transfers).toHaveLength(0);
    const stop = h.run("journey stop", 31_000);
    const def = stop.transfers[0]!.journey!.area!;
    expect(def.journeyStop!.kind).toBe(kind); expect(getArea(def.id)).toBeUndefined();
    for (const id of [...def.fixtures!, ...def.finds!.easy!, ...def.finds!.medium!]) expect(TEMPLATES[id], id).toBeDefined();
    const { target, p } = enter(h.s, stop.transfers[0]!);
    const met = target.here().filter(e => e.npc);
    if (kind === "friendly" || kind === "hostile") expect(met.length).toBeGreaterThan(0);
    else expect(met.every(e => e.attrs?.spawnedBy || ["prey", "predator", "livestock"].includes(e.npc!.role ?? ""))).toBe(true);
    expect(restOf(p)?.trip.journey?.checked).toBe(true);
    const second = setup(); forceScene(second, kind); journeyTurns(second.s, NOW + 30_000);
    expect(words(second.run("journey pass", 31_000))).toContain("continue");
    expect(ownTrip(second.s, second.p)!.journey!.offer).toBeUndefined();
    expect(journeyTurns(second.s, NOW + 32_000).transfers).toHaveLength(0);
  });

  it("expires ignored sightings, prevents offline ambushes and makes online ambushes actual scenes", () => {
    const h = setup(); forceScene(h, "ambush"); h.p.player!.online = false;
    expect(journeyTurns(h.s, NOW + 30_000).transfers).toHaveLength(0);
    h.p.player!.online = true;
    const ambush = journeyTurns(h.s, NOW + 31_000);
    expect(ambush.transfers[0]?.journey?.area?.fixtures?.some(id => scalableEnemy(id))).toBe(true);
    const { target, p } = enter(h.s, ambush.transfers[0]!);
    const raider = target.here().find(e => e.npc)!; raider.attrs!.target = p.id;
    expect(words(handle(target, p.id, "journey resume", { now: NOW, realNow: NOW + 32_000 }))).toContain("Get clear");
    expect(handle(target, p.id, "flee", { now: NOW, realNow: NOW + 33_000 }).transfers[0]?.to).toBe(h.s.area.id);
    const quiet = setup(); forceScene(quiet, "friendly"); journeyTurns(quiet.s, NOW + 30_000); journeyTurns(quiet.s, NOW + 51_000);
    expect(ownTrip(quiet.s, quiet.p)!.journey!.offer).toBeUndefined();
  });

  it("stops a following party together and leaves no trip ticking in the stop", () => {
    const h = setup(), b = newPlayer(h.s, "Bo", NOW); login(h.s, b.id, NOW, NOW); b.player!.following = h.p.name;
    const trip = ownTrip(h.s, h.p)!; trip.progress!.people[b.id] = { energy: 20, hunger: 8, thirst: 10 };
    const out = stopJourney(h.s, h.p, NOW + 30_000);
    expect(out.transfers.map(t => t.entity)).toEqual([h.p.id, b.id]);
    expect(restOf(b)!.remaining).toBe(70_000); expect(tripOf(h.s, b)).toBeUndefined();
  });
});
