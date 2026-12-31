import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("cloudflare:workers", () => ({ DurableObject: class { constructor(protected ctx: DurableObjectState, protected env: unknown) {} } }));
import { WorldDO } from "../src/worker/world-do";
import { AreaDO } from "../src/worker/area-do";
import { gameNow, type Env } from "../src/worker/shared";
import { handle, login, newPlayer } from "../src/engine/engine";
import { visitFriend } from "../src/engine/commands";
import { ownTrip, startTrip, advanceTrips } from "../src/engine/trips";
import { restOf, stopJourney, journeyTurns, JOURNEY_MEMORY_MS } from "../src/engine/journeys";
import { prosePick } from "../src/engine/surfaces";
import type { AreaState } from "../src/engine/state";
import type { Outcome } from "../src/engine/types";
import { getArea, ZONES } from "../src/world/world";

const databases: DatabaseSync[] = [];
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); for (const db of databases.splice(0)) db.close(); });
function storage() {
  const db = new DatabaseSync(":memory:"); databases.push(db);
  let alarm: number | null = null;
  const waiting: Promise<unknown>[] = [];
  const sockets: WebSocket[] = [];
  const sql = { exec(query: string, ...bindings: (string | number | null)[]) {
    let rows: Record<string, unknown>[] = [];
    if (query.includes(";")) db.exec(query);
    else { const st = db.prepare(query); if (st.columns().length) rows = st.all(...bindings); else st.run(...bindings); }
    return { toArray: () => rows, one: () => rows[0], [Symbol.iterator]: () => rows[Symbol.iterator]() };
  } };
  const ctx = { waitUntil: (p: Promise<unknown>) => waiting.push(p), getWebSockets: () => sockets, storage: { sql,
    getAlarm: async () => alarm, setAlarm: async (at: number) => { alarm = at; }, deleteAlarm: async () => { alarm = null; }, transactionSync: <T>(fn: () => T) => fn(),
  } } as unknown as DurableObjectState;
  return { db, ctx, waiting, sockets };
}
type Internals = { state: AreaState; process(out: Outcome, actor?: string): Promise<void> };
const inside = (area: AreaDO) => area as unknown as Internals;
async function setup() {
  vi.useFakeTimers(); vi.setSystemTime(1_800_000_000_000);
  const env = { CONFIG_JSON: JSON.stringify({ minds: { enabled: false } }) } as Env;
  const saved = storage(), stores = new Map<string, ReturnType<typeof storage>>(), areas = new Map<string, AreaDO>();
  const area = (id: string) => {
    if (!areas.has(id)) { const data = stores.get(id) ?? storage(); stores.set(id, data); areas.set(id, new AreaDO(data.ctx, env)); }
    return areas.get(id)!;
  };
  Object.assign(env, { AREA: { idFromName: (id: string) => id, get: area }, WORLD: { idFromName: () => "world", get: () => world } });
  const world = new WorldDO(saved.ctx, env), origin = "camp_square";
  const server = area(origin);
  await server.stepPresence(origin);
  const s = inside(server).state;
  await world.login("Ana", "secret"); world.setLocation("Ana", origin, true);
  const p = newPlayer(s, "Ana", gameNow(s.config)); login(s, p.id, gameNow(s.config), Date.now());
  const socket = { deserializeAttachment: () => ({ name: "ana" }), send: vi.fn(), close: vi.fn(), readyState: 3 } as unknown as WebSocket;
  stores.get(origin)!.sockets.push(socket);
  const flush = async () => { for (const data of [saved, ...stores.values()]) while (data.waiting.length) await data.waiting.shift(); };
  return { area, areas, stores, server, saved, world, origin, s, p, socket, flush };
}

describe("offline travel host", () => {
  it("knows the names of the turnings on the roads out", async () => {
    const h = await setup(), server = h.area("or_corvallis");
    await server.stepPresence("or_corvallis");
    expect(inside(server).state.neighbourNames).toMatchObject({ or_eugene: "Eugene", fork_harrisburg: "Harrisburg Turning" });
  });

  it("publishes progress and completes a return after disconnect and restart at the original location", async () => {
    const h = await setup(), now = gameNow(h.s.config), realNow = Date.now();
    startTrip(h.s, h.p, { kind: "way", dir: "north", verb: "go" }, 100_000, realNow, { destination: "pump_yard", progress: { long: true, fraction: 0, people: { [h.p.id]: { energy: 40, hunger: 10, thirst: 12 } } } });
    await inside(h.server).process(handle(h.s, h.p.id, "look", { now, realNow, trips: "start" }), h.p.id);
    const status = (h.socket.send as ReturnType<typeof vi.fn>).mock.calls.map(args => JSON.parse(args[0])).filter(m => m.type === "status").at(-1);
    expect(status.travel).toMatchObject({ fraction: 0, totalMs: 100_000, remainingMs: 100_000, canTurnBack: true });
    vi.setSystemTime(realNow + 30_000);
    await inside(h.server).process(handle(h.s, h.p.id, "turn back", { now, realNow: Date.now(), trips: "start" }), h.p.id);
    const back = ownTrip(h.s, h.p)!;
    expect(back.until).toBe(realNow + 60_000);
    await h.server.webSocketClose(h.socket, 1000); h.stores.get(h.origin)!.sockets.length = 0;
    await h.flush(); h.areas.delete(h.origin);
    vi.setSystemTime(back.until); await h.area(h.origin).alarm(); await h.flush();
    const source = inside(h.area(h.origin)).state, restored = source.get(h.p.id)!;
    expect(restored.player!.online).toBe(false); expect(ownTrip(source, restored)).toBeUndefined();
    expect(h.saved.db.prepare("SELECT area, online FROM locations WHERE name = 'ana'").get()).toMatchObject({ area: h.origin, online: 0 });
    expect(h.areas.has("pump_yard")).toBe(false);
  });
  it("persists a temporary stop across disconnect and restart, resumes the paid route and retires the empty scene", async () => {
    const h = await setup(), now = gameNow(h.s.config), zone = ZONES.find(z => z.id !== h.s.area.zone)!;
    h.s.give(h.p, "frs_radio", now).radio!.on = true;
    const started = handle(h.s, h.p.id, `travel ${zone.id}`, { now, realNow: Date.now(), trips: "start" });
    const original = structuredClone(ownTrip(h.s, h.p)!);
    await inside(h.server).process(started, h.p.id);
    vi.setSystemTime(original.until - original.total / 2);
    const stop = handle(h.s, h.p.id, "stop", { now, realNow: Date.now(), trips: "start" });
    const stopId = stop.transfers[0]!.to;
    await inside(h.server).process(stop, h.p.id); await h.flush();
    expect(h.s.get(h.p.id)).toBeUndefined();
    const stoppedServer = h.area(stopId), stopped = inside(stoppedServer).state, p = stopped.get(h.p.id)!;
    expect(p.attrs!.visited).not.toContain(stopId);
    expect(getArea(stopId)).toBeUndefined(); expect(restOf(p)?.remaining).toBe(original.total / 2);
    expect(h.world.journeyArea(stopId)?.id).toBe(stopId);
    await h.world.relayRadio({ from: "Bo", sender: "p:bo", origin: h.origin, band: "personal", channel: 1, rangeKm: 10_000, text: "Checking the road." });
    expect(JSON.stringify(p.attrs?.radioInbox)).toContain("Checking the road.");
    expect(h.world.scanRadio(stopId, "personal", 22, undefined, p.id).some(signal => signal.from === "Bo")).toBe(true);
    const account = await h.world.login("Ana", "secret");
    expect(account.ok && h.world.session(account.token!)?.area).toBe(stopId);
    const sock = { deserializeAttachment: () => ({ name: "ana" }), send: vi.fn(), close: vi.fn(), readyState: 3 } as unknown as WebSocket;
    h.stores.get(stopId)!.sockets.push(sock);
    await stoppedServer.webSocketClose(sock, 1000); h.stores.get(stopId)!.sockets.length = 0; await h.flush();
    h.areas.delete(stopId); vi.setSystemTime(original.until + 10_000);
    const reopened = h.area(stopId); await reopened.stepPresence(stopId);
    const state = inside(reopened).state, saved = state.get(p.id)!;
    expect(saved.player!.online).toBe(false); expect(state.area.journeyStop?.closed).not.toBe(true);
    expect(restOf(saved)?.remaining).toBe(original.total / 2);
    login(state, saved.id, gameNow(state.config), Date.now());
    const resume = handle(state, saved.id, "journey resume", { now: gameNow(state.config), realNow: Date.now(), trips: "start" });
    await inside(reopened).process(resume, saved.id); await h.flush();
    const returning = h.s.get(saved.id)!;
    expect(ownTrip(h.s, returning)?.total).toBe(original.total / 2);
    expect(restOf(returning)).toBeUndefined();
    expect(state.area.journeyStop?.closed).not.toBe(true);
    expect(h.world.journeyArea(stopId)).toBeDefined();
    expect(await h.stores.get(stopId)!.ctx.storage.getAlarm()).not.toBeNull();
    const deadline = ownTrip(h.s, returning)!.until;
    h.stores.get(h.origin)!.sockets.length = 0;
    vi.setSystemTime(deadline); await h.server.alarm(); await h.flush();
    expect(h.saved.db.prepare("SELECT area FROM locations WHERE name = 'ana'").get()).toMatchObject({ area: zone.hub });
    vi.setSystemTime(Date.now() + JOURNEY_MEMORY_MS + 1000);
    await reopened.alarm(); await h.flush();
    expect(state.area.journeyStop?.closed).toBe(true); expect(state.entities.size).toBe(0);
    expect(h.world.journeyArea(stopId)).toBeUndefined();
    expect(await h.stores.get(stopId)!.ctx.storage.getAlarm()).toBeNull();
  });

  it("restores the journey if a temporary destination rejects a transfer", async () => {
    const h = await setup(), now = gameNow(h.s.config), zone = ZONES.find(z => z.id !== h.s.area.zone)!;
    handle(h.s, h.p.id, `travel ${zone.id}`, { now, realNow: Date.now(), trips: "start" });
    const trip = ownTrip(h.s, h.p)!;
    vi.setSystemTime(trip.until - trip.total / 2);
    const stop = handle(h.s, h.p.id, "stop", { now, realNow: Date.now(), trips: "start" });
    vi.spyOn(h.area(stop.transfers[0]!.to), "receive").mockRejectedValueOnce(new Error("temporary outage"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await inside(h.server).process(stop, h.p.id); await h.flush();
    const restored = h.s.get(h.p.id)!;
    expect(ownTrip(h.s, restored)?.progress?.fraction).toBeCloseTo(0.5);
    expect(ownTrip(h.s, restored)?.until).toBe(trip.until);
    expect(restOf(restored)).toBeUndefined();
  });

  it.each(["step", "region", "visit"])("finishes %s travel after disconnect and object restart, without making the player online", async mode => {
    const h = await setup(), now = gameNow(h.s.config), realNow = Date.now();
    let destination: string, out: Outcome;
    if (mode === "step") {
      const exit = getArea(h.origin)!.exits.find(x => !x.overland && !x.kind && getArea(x.to)?.outdoor)!;
      destination = exit.to;
      out = handle(h.s, h.p.id, exit.dir, { now, realNow, trips: "start" });
    } else {
      const zone = ZONES.find(z => z.id !== h.s.area.zone)!;
      destination = zone.hub;
      if (mode === "visit") {
        await h.area(destination).stepPresence(destination);
        await h.world.login("Bo", "secret"); h.world.setLocation("Bo", destination, true);
        h.world.friend("ana", "Bo"); h.world.friend("bo", "accept Ana");
        out = visitFriend(h.s, h.p, { name: "Bo", area: destination, place: zone.name }, { now, realNow, trips: "start" });
      } else out = handle(h.s, h.p.id, `travel ${zone.id}`, { now, realNow, trips: "start" });
    }
    const trip = structuredClone(ownTrip(h.s, h.p)!);
    expect(trip).toBeDefined();
    await inside(h.server).process(out, h.p.id);
    expect(await h.stores.get(h.origin)!.ctx.storage.getAlarm()).toBeLessThanOrEqual(trip.until);
    await h.server.webSocketClose(h.socket, 1000);
    h.stores.get(h.origin)!.sockets.length = 0;
    expect(h.p.player!.online).toBe(false);
    expect(ownTrip(h.s, h.p)!.until).toBe(trip.until);
    expect(await h.stores.get(h.origin)!.ctx.storage.getAlarm()).not.toBeNull();
    await h.flush();
    h.areas.delete(h.origin); // In-memory timers are gone; use only the stored deadline.
    vi.setSystemTime(trip.until);
    await h.area(h.origin).alarm();
    await h.flush();
    const location = h.saved.db.prepare("SELECT area, online FROM locations WHERE name = 'ana'").get();
    expect(location).toMatchObject({ area: destination, online: 0 });
    const target = inside(h.area(destination)).state;
    const arrived = target.get(h.p.id)!;
    expect(arrived.player!.online).toBe(false);
    expect(ownTrip(target, arrived)).toBeUndefined();
    const source = inside(h.area(h.origin)).state;
    expect(source.get(h.p.id)).toBeUndefined();
    const needs = { ...arrived.needs! };
    await h.area(h.origin).alarm(); await h.flush();
    expect(arrived.needs).toEqual(needs);
    expect(h.stores.get(destination)!.db.prepare("SELECT data FROM entities WHERE id = ?").all(h.p.id)).toHaveLength(1);
  });
});

const sharedSeed = (wanted = true, who = "sharing") => {
  for (let i = 0; i < 100; i++) if (prosePick(`${who}-${i}:shared`, [true, true, true, false]) === wanted) return `${who}-${i}`;
  throw new Error("No discovery seed");
};

describe("shared roadside encounters", () => {
  it("lets unrelated travellers meet, preserves cleared NPCs and taken loot across restart, and supports reverse travel", async () => {
    const h = await setup(), destination = ZONES.find(z => z.id !== h.s.area.zone)!.hub;
    const begin = async (name: string, origin: string, to: string) => {
      const host = h.area(origin); await host.stepPresence(origin);
      const s = inside(host).state, now = gameNow(s.config);
      await h.world.login(name, "secret"); h.world.setLocation(name, origin, true);
      const p = s.playerByName(name) ?? newPlayer(s, name, now); login(s, p.id, now, Date.now());
      startTrip(s, p, { kind: "travel", to: getArea(to)!.zone! }, 100_000, Date.now(), { destination: to, progress: { long: true, fraction: 0, people: { [p.id]: { energy: 10, hunger: 5, thirst: 5 } } } });
      const trip = ownTrip(s, p)!;
      trip.journey = { seed: sharedSeed(true, name), stops: 0, nextDetail: Date.now() + 80_000, encounterAt: Date.now() + 50_000, checked: false };
      return { s, p, host, trip };
    };
    const a = await begin("Ana", h.origin, destination);
    vi.setSystemTime(Date.now() + 50_000);
    const stopped = stopJourney(a.s, a.p, Date.now(), "hostile");
    const id = stopped.transfers[0]!.to;
    await inside(a.host).process(stopped, a.p.id);
    const stopHost = h.area(id), scene = inside(stopHost).state, ana = scene.get(a.p.id)!;
    const raider = scene.here().find(e => e.npc)!;
    scene.remove(raider.id); // The cleared encounter must never run its fixtures again.
    const loot = scene.spawn("bandage", { area: id }, gameNow(scene.config));
    const left = scene.spawn("rag", { area: id }, gameNow(scene.config));
    await inside(stopHost).process(handle(scene, ana.id, `take #${loot.id}`, { now: gameNow(scene.config), realNow: Date.now() }), ana.id);
    scene.pools.easy = 0; scene.scene["hut:searched"] = "yes";
    await inside(stopHost).process({ messages: [], events: [], host: [], transfers: [] });

    const b = await begin("Bo", h.origin, destination);
    vi.setSystemTime(Date.now() + 50_000);
    advanceTrips(b.s, Date.now());
    // Actual host lookup, not a manufactured local copy of the same scene.
    const lookup = journeyTurns(b.s, Date.now());
    expect(lookup.host.some(r => r.type === "journey-discover")).toBe(true);
    await inside(b.host).process(lookup, b.p.id);
    expect(b.trip.journey!.offer?.area?.id).toBe(id);
    const enter = handle(b.s, b.p.id, "journey stop", { now: gameNow(b.s.config), realNow: Date.now() });
    await inside(b.host).process(enter, b.p.id);
    expect(scene.here().filter(e => e.player).map(e => e.id).sort()).toEqual(["p:ana", "p:bo"]);
    expect(scene.get(loot.id)?.loc.in).toBe(ana.id);
    expect(scene.get(left.id)?.loc.area).toBe(id);
    const bob = scene.get(b.p.id)!;
    expect(restOf(bob)?.remaining).toBe(50_000);
    expect(restOf(bob)?.trip.progress?.people).toHaveProperty(bob.id);
    const leaveA = handle(scene, ana.id, "journey resume", { now: gameNow(scene.config), realNow: Date.now() });
    expect(leaveA.transfers.map(t => t.entity)).toEqual([ana.id]);
    await inside(stopHost).process(leaveA, ana.id);
    expect(scene.get(bob.id)).toBeDefined();
    await inside(stopHost).process(handle(scene, bob.id, "journey resume", { now: gameNow(scene.config), realNow: Date.now() }), bob.id);
    await h.flush();
    expect(scene.area.journeyStop?.closed).not.toBe(true);
    h.areas.delete(id);

    const c = await begin("Cara", destination, h.origin);
    vi.setSystemTime(Date.now() + 50_000);
    const rest = handle(c.s, c.p.id, "stop", { now: gameNow(c.s.config), realNow: Date.now() });
    await inside(c.host).process(rest, c.p.id); await h.flush();
    const revisited = inside(h.area(id)).state, cara = revisited.get(c.p.id)!;
    expect(cara).toBeDefined(); expect(revisited.get(raider.id)).toBeUndefined();
    expect(revisited.here().filter(e => e.npc)).toHaveLength(0);
    expect(revisited.get(loot.id)).toBeUndefined(); expect(revisited.get(left.id)).toBeDefined();
    expect(revisited.pools.easy).toBe(0); expect(revisited.scene["hut:searched"]).toBe("yes");
    expect(cara.attrs?.visited).not.toContain(id); expect(getArea(id)).toBeUndefined();
    expect(restOf(cara)?.trip.area).toBe(destination);
    expect(handle(revisited, cara.id, "journey resume", { now: gameNow(revisited.config), realNow: Date.now() }).transfers[0]?.to).toBe(destination);
  });

  it("matches route and position, keeps discovery stable, and protects occupied scenes and in-flight arrivals", async () => {
    const h = await setup(), now = Date.now();
    const area = { ...h.s.area, id: "journey:shared-test", exits: [], journeyStop: { origin: "camp_square", destination: "pump_yard", fraction: 0.3, kind: "rest" as const } };
    h.world.registerJourneyStop(area, false);
    expect(h.world.findJourneyStop("pump_yard", "camp_square", 0.7, sharedSeed())?.id).toBe(area.id);
    expect(h.world.findJourneyStop("camp_square", "pump_yard", 0.9, sharedSeed())).toBeUndefined();
    expect(h.world.findJourneyStop("camp_square", "elsewhere", 0.3, sharedSeed())).toBeUndefined();
    expect(h.world.findJourneyStop("camp_square", "pump_yard", 0.3, sharedSeed(), [area.id])).toBeUndefined();
    expect(h.world.findJourneyStop("camp_square", "pump_yard", 0.3, sharedSeed(false))).toBeUndefined();
    vi.setSystemTime(now + JOURNEY_MEMORY_MS - 1000);
    expect(h.world.claimJourneyStop(area.id)).toBeDefined();
    vi.setSystemTime(now + JOURNEY_MEMORY_MS + 1000);
    expect(h.world.retireJourneyStop(area.id).retired).toBe(false);
    h.world.registerJourneyStop(area, true);
    vi.setSystemTime(now + 2 * 86_400_000);
    expect(h.world.retireJourneyStop(area.id).retired).toBe(false);
    h.world.registerJourneyStop(area, false);
    vi.setSystemTime(Date.now() + JOURNEY_MEMORY_MS + 1);
    expect(h.world.claimJourneyStop(area.id)).toBeUndefined();
    expect(h.world.retireJourneyStop(area.id).retired).toBe(true);
    expect(h.world.journeyArea(area.id)).toBeUndefined();
  });
});
