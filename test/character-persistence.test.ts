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
import type { Outcome, Entity } from "../src/engine/types";
import { getArea, ZONES } from "../src/world/world";
import { recoveredProgress, type ProgressRecovery } from "../src/engine/character-recovery";
import { CHARACTER_RECOVERIES } from "../src/worker/character-recoveries";

const databases: DatabaseSync[] = [];
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); for (const db of databases.splice(0)) db.close(); });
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
  return { area, areas, stores, server, saved, world, origin, s, p, socket, flush, env };
}

const connectRequest = (area: string) => new Request("https://game.test/ws", { headers: { Upgrade: "websocket", "X-Player": "ana", "X-Display": "Ana", "X-Area": area } });
function veteran(h: Awaited<ReturnType<typeof setup>>) {
  h.p.attrs!.visited = ["camp_square", "river_landing", "wa_vashon"];
  h.p.attrs!.quests = { clean_water: { counts: [0], done: true } };
  h.p.player!.xp = 123380;
  const pack = h.s.give(h.p, "backpack", gameNow(h.s.config));
  h.p.equipment!.gear = { back: pack.id };
  h.s.touch(h.p);
  return structuredClone(h.p);
}

describe("character persistence across login and travel", () => {
  it("merges recovered progress once, retaining current missions, items, equipment, and health condition", async () => {
    const h = await setup(), old = veteran(h), recovery: ProgressRecovery = { id: "test-reset", resetAt: 1, resetHome: "camp_square", before: { ...old, player: old.player! } };
    old.player!.home = "river_landing";
    old.skills = { cooking: { xp: 20 } };
    recovery.before.skills = old.skills;
    old.stats!.maxHp = 100; old.stats!.hp = 100;
    h.p.player!.xp = 17; h.p.skills = { cooking: { xp: 3 } };
    h.p.stats!.hp = h.p.stats!.maxHp / 2;
    h.p.attrs!.quests = { clean_water: { counts: [1], done: true, doneAt: 1000 } };
    h.p.attrs!.visited = ["camp_square", "pump_yard"];
    h.p.attrs!.trip = { deadline: 12345 };
    const currentGear = structuredClone(h.p.equipment), tree = structuredClone(h.s.tree(h.p.id));
    const restored = recoveredProgress(h.s, h.p, recovery)!;
    expect(restored.player!.xp).toBe(123397);
    expect(restored.player!.home).toBe("river_landing");
    expect(restored.skills!.cooking!.xp).toBe(23);
    expect(restored.stats!.hp).toBe(50);
    expect(restored.attrs!.quests).toEqual(h.p.attrs!.quests);
    expect(restored.attrs!.visited).toEqual(expect.arrayContaining(["river_landing", "wa_vashon", "pump_yard"]));
    expect(restored.attrs!.trip).toEqual(h.p.attrs!.trip);
    expect(restored.equipment).toEqual(currentGear);
    expect(h.s.tree(h.p.id)).toEqual(tree); // Preparing a recovery cannot mutate any live item or character.
    expect(recoveredProgress(h.s, restored, recovery)).toBeUndefined();
    expect(recoveredProgress(h.s, { ...h.p, id: "p:somebody-else" }, recovery)).toBeUndefined();
  });

  it("does not re-equip missing items or overwrite a new choice in an occupied slot", async () => {
    const h = await setup(), old = veteran(h);
    const recovery: ProgressRecovery = { id: "test-equipment", resetAt: 1, resetHome: "camp_square", before: { ...old, player: old.player! } };
    h.p.player!.xp = 0;
    old.equipment!.armor = "sold-armor";
    const pack = old.equipment!.gear!.back!;
    delete h.p.equipment!.gear!.back;
    const restored = recoveredProgress(h.s, h.p, recovery)!;
    expect(restored.equipment!.gear!.back).toBe(pack);
    expect(restored.equipment!.armor).toBeUndefined();
    h.s.remove(pack);
    expect(recoveredProgress(h.s, h.p, recovery)!.equipment!.gear!.back).toBeUndefined();
  });

  it("applies the approved incident recovery on wake with a durable preimage and does not apply it again after restart", async () => {
    const h = await setup(), now = gameNow(h.s.config), recovery = CHARACTER_RECOVERIES[0]!;
    const p = newPlayer(h.s, "Mrspecific", now, "ash");
    await h.world.login("Ash", "secret");
    h.world.setLocation("ash", h.origin, true);
    p.player!.home = recovery.resetHome; p.player!.xp = 170;
    p.player!.journal = [{ kind: "place", text: "Point Defiance", area: "wa_point_defiance", at: recovery.resetAt + 1000 }];
    p.attrs!.visited = ["wa_point_defiance"];
    const items = h.s.tree(p.id).slice(1).map(e => e.id).sort();
    await inside(h.server).process({ messages: [], events: [], host: [], transfers: [] });
    h.areas.delete(h.origin);
    // Restarting World dispatches the approved repair even without a player login or area alarm.
    new WorldDO(h.saved.ctx, h.env);
    await h.flush();
    const restored = inside(h.area(h.origin)).state.get(p.id)!;
    expect(restored.player!.xp).toBe(123550);
    expect(Object.keys(restored.attrs!.quests as object)).toHaveLength(33);
    expect(restored.attrs!.progressRecoveries).toContain(recovery.id);
    expect(inside(h.area(h.origin)).state.tree(p.id).slice(1).map(e => e.id).sort()).toEqual(items);
    const checkpoint = h.stores.get(h.origin)!.db.prepare("SELECT bundle FROM character_checkpoints WHERE player = ?").get(p.id)!;
    expect(JSON.parse(checkpoint.bundle as string)[0].player.xp).toBe(170);
    expect(h.saved.db.prepare("SELECT id FROM character_recoveries").all()).toEqual([{ id: recovery.id }]);
    h.areas.delete(h.origin);
    await h.area(h.origin).hasCharacter(h.origin, p.id);
    expect(inside(h.area(h.origin)).state.get(p.id)!.player!.xp).toBe(123550);
    expect(h.stores.get(h.origin)!.db.prepare("SELECT COUNT(*) AS n FROM character_checkpoints WHERE player = ?").get(p.id)?.n).toBe(1);
  });

  it("does not recreate a veteran when login reaches the source during a handoff", async () => {
    const h = await setup(), before = veteran(h), to = "pump_yard";
    const bundle = h.s.extract(h.p.id);
    await h.area(to).receive(to, bundle);
    // Destination committed but World still routes to the source: the incident's failure window.
    const response = await h.server.fetch(connectRequest(h.origin));
    expect(response.status).toBe(409);
    expect(h.s.get(h.p.id)).toBeUndefined();
    const saved = inside(h.area(to)).state.get(h.p.id)!;
    expect(saved.player!.xp).toBe(before.player!.xp);
    expect(saved.attrs!.visited).toEqual(expect.arrayContaining(before.attrs!.visited as string[]));
    expect(saved.attrs!.quests).toMatchObject(before.attrs!.quests!);
    expect(saved.equipment).toEqual(before.equipment);
  });

  it("permits creation only after a new account explicitly chooses its first region", async () => {
    const h = await setup(), account = await h.world.login("Bo", "secret"), zone = ZONES[0]!;
    expect(h.world.characterEntry("Bo", zone.hub)).toEqual({ allowed: false, create: false });
    h.world.chooseRegion(account.token!, zone.id);
    expect(h.world.characterEntry("Bo", zone.hub)).toEqual({ allowed: true, create: true });
    h.world.characterCreated("Bo");
    h.world.chooseRegion(account.token!, zone.id);
    expect(h.world.characterEntry("Bo", zone.hub)).toEqual({ allowed: true, create: false });
    expect(h.world.characterEntry("Ana", h.origin)).toEqual({ allowed: true, create: false });
  });

  it("saves a genuine first login before retiring its creation permission, and never reissues it", async () => {
    const h = await setup(), signed = await h.world.login("Bo", "secret"), zone = ZONES[0]!;
    h.world.chooseRegion(signed.token!, zone.id);
    const server = h.area(zone.hub);
    await server.stepPresence(zone.hub);
    const store = h.stores.get(zone.hub)!;
    Object.assign(store.ctx, { acceptWebSocket: (ws: WebSocket) => store.sockets.push(ws) });
    vi.stubGlobal("WebSocketPair", class {
      0 = {};
      1 = { serializeAttachment: vi.fn(), deserializeAttachment: () => ({ name: "bo" }), send: vi.fn(), close: vi.fn(), readyState: 1 };
    });
    const ResponseBase = Response;
    vi.stubGlobal("Response", class extends ResponseBase {
      constructor(body: BodyInit | null, init: ResponseInit) { super(body, { ...init, status: init.status === 101 ? 200 : init.status }); }
    });
    const request = () => new Request("https://game.test/ws", { headers: { Upgrade: "websocket", "X-Player": "bo", "X-Display": "Bo", "X-Area": zone.hub } });
    expect((await server.fetch(request())).status).toBe(200); // Node's Response cannot represent a 101 handshake.
    await h.flush();
    expect(store.db.prepare("SELECT id FROM entities WHERE id='p:bo'").get()).toBeDefined();
    expect(h.world.characterEntry("Bo", zone.hub).create).toBe(false);
    inside(server).state.remove("p:bo");
    expect((await server.fetch(request())).status).toBe(409);
    expect(inside(server).state.get("p:bo")).toBeUndefined();
  });

  it("ignores stale arrival and disconnect messages after a move, including renamed accounts", async () => {
    const h = await setup(), to = "pump_yard";
    h.world.renameCharacter(h.p.id, "Briar");
    expect(h.world.setLocation("ana", to, true, undefined, h.origin)).toBe(true);
    expect(h.world.setLocation("Briar", h.origin, false, undefined, h.origin)).toBe(false);
    h.world.cameIn("Briar", h.origin, null);
    expect(h.saved.db.prepare("SELECT area, online FROM locations WHERE name = 'ana'").get()).toMatchObject({ area: to, online: 1 });
  });

  it("keeps unavailable locations intact instead of routing a veteran to a fresh starting area", async () => {
    const h = await setup(), signed = await h.world.login("Ana", "secret");
    h.world.setLocation("Ana", "journey:missing-stop", false);
    expect(h.world.session(signed.token!)?.area).toBe("journey:missing-stop");
    expect(h.world.characterEntry("Ana", "camp_square")).toEqual({ allowed: false, create: false });
  });

  it("refuses to overwrite an existing character with a newly created duplicate and retains a checkpoint", async () => {
    const h = await setup(), before = veteran(h);
    await inside(h.server).process({ messages: [], events: [], transfers: [], host: [] });
    const duplicate = structuredClone(h.p); duplicate.attrs = {}; duplicate.player!.xp = 0; duplicate.equipment = {};
    await expect(h.server.receive(h.origin, [duplicate])).rejects.toThrow("refusing to overwrite");
    expect(h.s.get(h.p.id)!.equipment).toEqual(before.equipment);
    const row = h.stores.get(h.origin)!.db.prepare("SELECT bundle FROM character_checkpoints WHERE player = ?").get(h.p.id)!;
    const bundle = JSON.parse(row.bundle as string) as Entity[];
    expect(bundle[0]!.attrs!.quests).toEqual(before.attrs!.quests);
    expect(bundle.some(e => e.id === before.equipment!.gear!.back)).toBe(true);
  });

  it("retains a durable forwarding record when World fails after destination commit, and repairs login after restart", async () => {
    const h = await setup(), before = veteran(h), to = "pump_yard";
    const setLocation = vi.spyOn(h.world, "setLocation").mockImplementationOnce(() => { throw new Error("world unavailable"); });
    // They've gone, so the move goes through; the record here sends them on when they connect.
    await inside(h.server).process({ messages: [], events: [], host: [], transfers: [{ entity: h.p.id, to }] });
    setLocation.mockRestore();
    expect(h.s.get(h.p.id)).toBeUndefined();
    expect(h.stores.get(h.origin)!.db.prepare("SELECT id FROM entities WHERE id = ?").get(h.p.id)).toBeUndefined();
    h.areas.delete(h.origin);
    const response = await h.area(h.origin).fetch(connectRequest(h.origin));
    expect(response.status).toBe(409);
    expect(h.saved.db.prepare("SELECT area FROM locations WHERE name = 'ana'").get()).toMatchObject({ area: to });
    expect(inside(h.area(to)).state.get(h.p.id)!.equipment).toEqual(before.equipment);
    const row = h.stores.get(h.origin)!.db.prepare("SELECT bundle FROM character_checkpoints WHERE player = ? ORDER BY seq DESC LIMIT 1").get(h.p.id)!;
    expect(JSON.parse(row.bundle as string)[0].player.xp).toBe(123380);
  });
});

