import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("cloudflare:workers", () => ({ DurableObject: class {
  constructor(protected ctx: DurableObjectState, protected env: unknown) {}
} }));
import { WorldDO } from "../src/worker/world-do";
import { AreaDO } from "../src/worker/area-do";
import { gameNow, setup as config, type Env } from "../src/worker/shared";
import { HOUR, MINUTE } from "../src/engine/config";
import { FACTION_POSTS, type IntelReport, type Position } from "../src/engine/territory";
import { intelKey, positionKey, positionsIn, readIntel, roadRoute } from "../src/engine/territory-orders";
import { getArea } from "../src/world/world";
import * as catalog from "../src/world/world";
import { areaDistanceKm } from "../src/engine/environment";
import { radioLink } from "../src/engine/radio";
import type { RadioTransmission } from "../src/engine/types";

const databases: DatabaseSync[] = [];
afterEach(() => { vi.restoreAllMocks(); for (const db of databases.splice(0)) db.close(); });
function storage() {
  const db = new DatabaseSync(":memory:"); databases.push(db);
  const sql = { exec(query: string, ...bindings: (string | number | null)[]) {
    let rows: Record<string, unknown>[] = [];
    if (query.includes(";")) db.exec(query);
    else { const stmt = db.prepare(query); if (stmt.columns().length) rows = stmt.all(...bindings); else stmt.run(...bindings); }
    return { toArray: () => rows, one: () => rows[0], [Symbol.iterator]: () => rows[Symbol.iterator]() };
  } };
  let alarm: number | null = null;
  const waiting: Promise<unknown>[] = [];
  const ctx = { waitUntil: (p: Promise<unknown>) => waiting.push(p), getWebSockets: () => [], storage: { sql,
    getAlarm: async () => alarm, setAlarm: async (at: number) => { alarm = at; }, deleteAlarm: async () => { alarm = null; },
    transactionSync: <T>(fn: () => T): T => {
      db.exec("SAVEPOINT test_transaction");
      try { const result = fn(); db.exec("RELEASE test_transaction"); return result; }
      catch (e) { db.exec("ROLLBACK TO test_transaction; RELEASE test_transaction"); throw e; }
    },
  } } as unknown as DurableObjectState;
  return { db, ctx, waiting };
}
function host() {
  const clock = vi.spyOn(Date, "now").mockReturnValue(1_800_000_000_000);
  const saved = storage(), stores = new Map<string, ReturnType<typeof storage>>(), areas = new Map<string, AreaDO>();
  const env = {} as Env;
  const area = (id: string) => {
    if (!areas.has(id)) { const data = stores.get(id) ?? storage(); stores.set(id, data); areas.set(id, new AreaDO(data.ctx, env)); }
    return areas.get(id)!;
  };
  Object.assign(env, { AREA: { idFromName: (id: string) => id, get: area }, WORLD: { idFromName: () => "world", get: () => world } });
  const world = new WorldDO(saved.ctx, env);
  const now = () => gameNow(config(env));
  const pass = (gameMs: number) => clock.mockReturnValue(Date.now() + gameMs / config(env).time.scale);
  const home = "pdx_guard_gate";
  const target = getArea(home)!.exits.find(x => roadRoute(home, x.to, getArea) && roadRoute(x.to, home, getArea))!.to;
  const drain = async () => { for (const data of [saved, ...stores.values()]) await Promise.all(data.waiting.splice(0)); };
  return { env, saved, stores, areas, area, world, now, pass, home, target, drain };
}

describe("persistent faction simulation", () => {
  it("keeps authoritative positions separate from dated faction knowledge across reload", () => {
    const { world, saved, env, now, home } = host();
    const position: Position = { area: home, name: getArea(home)!.name, at: now(), revision: 2, state: "held", controller: "continuity", forces: [{ faction: "continuity", count: 2, role: "garrison" }] };
    world.recordPresence(position);
    expect(readIntel(world.flags(), "canada")).toEqual({});
    const report: IntelReport = { ...position, observer: "Mara", observerId: "npc:mara", receivedAt: now() + HOUR, source: "rumor", via: "Jules", hops: 2 };
    world.recordFactionIntel("canada", report);
    world.recordPresence({ ...position, at: now() - HOUR, revision: 99, state: "cleared", controller: undefined, forces: [] });
    world.recordFactionIntel("canada", { ...report, at: now() - HOUR, revision: 99 });
    const loaded = new WorldDO(saved.ctx, env);
    expect(JSON.parse(String(loaded.flags()[positionKey(home)]))).toEqual(position);
    expect(readIntel(loaded.flags(), "canada")[home]).toEqual(report);
    expect(loaded.flags()[intelKey("rust_gang")]).toBeUndefined();
  });

  it("deploys once under concurrent orders and keeps an empty area ticking", async () => {
    const h = host(); await h.area(h.home).stepPresence(h.home);
    const replies = await Promise.all([h.world.orderPresence(h.home, h.target, "scout"), h.world.orderPresence(h.home, h.target, "scout")]);
    expect(replies.filter(r => r.includes("preparing to leave"))).toHaveLength(1);
    expect(replies.filter(r => r.includes("reserve"))).toHaveLength(1);
    const data = h.stores.get(h.home)!;
    expect(await data.ctx.storage.getAlarm()).toBeGreaterThan(Date.now());
    const units = () => data.db.prepare("SELECT data FROM entities").all().map(r => JSON.parse(String(r.data))).filter(e => e.attrs?.presenceUnit?.role === "scout");
    expect(units()).toHaveLength(1);
    h.areas.delete(h.home);
    h.pass(3 * MINUTE); await h.area(h.home).stepPresence(h.home);
    expect(units()).toHaveLength(0);
    expect(h.stores.get(h.target)!.db.prepare("SELECT data FROM entities").all().some(r => JSON.parse(String(r.data)).attrs?.presenceUnit?.role === "scout")).toBe(true);
    await h.drain();
  });

  it("retries an unacknowledged deployment using the original operation ID", async () => {
    const h = host(); await h.area(h.home).stepPresence(h.home);
    const area = h.area(h.home), actual = area.deployPresence.bind(area), operations: string[] = [];
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(area, "deployPresence").mockImplementation(async (id, order) => {
      operations.push(order.id); const done = await actual(id, order);
      if (operations.length === 1) throw new Error("Acknowledgement lost");
      return done;
    });
    expect(await h.world.orderPresence(h.home, h.target, "scout")).toContain("retry");
    await h.world.alarm();
    expect(operations[0]).toBe(operations[1]);
    expect(h.world.flags()["presence:pending:continuity"]).toBe("");
    const units = h.stores.get(h.home)!.db.prepare("SELECT data FROM entities").all().map(r => JSON.parse(String(r.data))).filter(e => e.attrs?.presenceUnit?.operation === operations[0]);
    expect(units).toHaveLength(1);
    expect(log).toHaveBeenCalled();
    await h.drain();
  });

  it("wakes real regional posts and sends groups on the world clock", async () => {
    const h = host(); await h.world.alarm();
    expect(positionsIn(h.world.flags()).length).toBeGreaterThanOrEqual(Object.keys(FACTION_POSTS).length);
    const deployments = [...h.stores.values()].flatMap(data => data.db.prepare("SELECT data FROM entities").all().map(r => JSON.parse(String(r.data)))).filter(e => e.attrs?.presenceUnit?.route?.length);
    expect(deployments.length).toBeGreaterThan(0);
    expect(new Set(deployments.map(e => e.attrs.presenceUnit.operation)).size).toBeLessThanOrEqual(new Set(Object.values(FACTION_POSTS).map(p => p.faction)).size);
    expect(await h.saved.ctx.storage.getAlarm()).toBeGreaterThan(Date.now());
    await h.drain();
  });
});

describe("radio transport and channel activity", () => {
  it("routes and scans elevated signals beyond the former 1.5-times range cutoff", async () => {
    const h = host(), realLookup = catalog.getArea, realAreas = catalog.allAreas();
    const origin = { ...getArea("camp_square")!, coords: { lat: 45, lon: -122 }, environment: { elevationM: 900, treeCover: 0, buildingDensity: 0 } };
    const target = { ...getArea("pump_yard")!, coords: { lat: 45, lon: -121.8 }, environment: { elevationM: 0, treeCover: 0, buildingDensity: 0 } };
    vi.spyOn(catalog, "getArea").mockImplementation(id => id === origin.id ? origin : id === target.id ? target : realLookup(id));
    vi.spyOn(catalog, "allAreas").mockImplementation(() => realAreas.map(a => a.id === origin.id ? origin : a.id === target.id ? target : a));
    h.world.registerRadioReceivers(target.id, [{ band: "personal", channel: 1 }]);
    const receive = vi.spyOn(h.area(target.id), "hearRadio").mockResolvedValue();
    const tx: RadioTransmission = { sender: "npc:watch", from: "Watch", origin: origin.id, band: "personal", channel: 1, rangeKm: 10, text: "Checking the valley." };
    const km = areaDistanceKm(origin, target, [])!;
    expect(km).toBeGreaterThan(tx.rangeKm * 1.5);
    expect(radioLink(tx, origin, target, km).quality).not.toBe("lost");
    await h.world.relayRadio(tx);
    expect(receive).toHaveBeenCalledOnce();
    expect(h.world.scanRadio(target.id, "personal", 22)).toHaveLength(1);
  });
  it("lets all stations receive an NPC call but only one station answer", async () => {
    const h = host(), stations = ["pump_yard", "camp_square"];
    const receivers = stations.map(area => {
      h.world.registerRadioReceivers(area, [{ band: "personal", channel: 1 }]);
      return vi.spyOn(h.area(area), "hearRadio").mockResolvedValue();
    });
    await h.world.relayRadio({ sender: "npc:watch", from: "Watch", origin: "main_street", band: "personal", channel: 1, rangeKm: 100, text: "Checking in.", npc: true, intent: "check-in" });
    expect(receivers.every(receive => receive.mock.calls.length === 1)).toBe(true);
    expect(receivers.filter(receive => receive.mock.calls[0]?.[2] === true)).toHaveLength(1);
  });
  it("finds persisted transmissions without disclosing absent or out-of-range signals", async () => {
    const h = host();
    const tx: RadioTransmission = { sender: "npc:watch", from: "Watch", origin: h.home, band: "personal", channel: 4, rangeKm: 10, text: "Checking in at the gate.", npc: true, intent: "check-in" };
    expect(h.world.scanRadio(h.home, "personal", 22)).toEqual([]);
    await h.world.relayRadio(tx);
    expect(h.world.scanRadio(h.home, "personal", 22)).toMatchObject([{ channel: 4, from: "Watch", text: tx.text }]);
    expect(new WorldDO(h.saved.ctx, h.env).scanRadio(h.home, "personal", 22)).toHaveLength(1);
    expect(h.world.scanRadio(h.home, "cb", 40)).toEqual([]);
    expect(h.world.scanRadio(h.home, "personal", 22, undefined, tx.sender)).toEqual([]);
    h.pass(11 * 60_000 * config(h.env).time.scale);
    expect(h.world.scanRadio(h.home, "personal", 22)).toEqual([]);
  });

  it("delivers to an actual unoccupied NPC station and schedules its answer", async () => {
    const h = host(), destination = "pump_yard";
    await h.area(destination).stepPresence(destination);
    const data = h.stores.get(destination)!;
    const npcs = () => data.db.prepare("SELECT data FROM entities").all().map(r => JSON.parse(String(r.data))).filter(e => e.npc);
    expect(npcs().some(e => e.attrs?.radioEquipped)).toBe(true);
    const tx: RadioTransmission = { sender: "npc:field", from: "Field scout", origin: "camp_square", band: "personal", channel: 1, rangeKm: 100, text: "Checking in from camp square.", npc: true, intent: "check-in" };
    await h.world.relayRadio(tx);
    expect(npcs().some(e => e.attrs?.radioReply?.sender === tx.sender)).toBe(true);
    expect(await data.ctx.storage.getAlarm()).toBeGreaterThan(Date.now());
    h.pass(MINUTE); await h.area(destination).stepPresence(destination);
    expect(npcs().some(e => e.attrs?.radioReply)).toBe(false);
    expect(h.world.scanRadio(destination, "personal", 22).some(x => x.text.includes("Field scout, receiving you"))).toBe(true);
    await h.drain();
  });
});
