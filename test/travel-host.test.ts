import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("cloudflare:workers", () => ({ DurableObject: class { constructor(protected ctx: DurableObjectState, protected env: unknown) {} } }));
import { WorldDO } from "../src/worker/world-do";
import { AreaDO } from "../src/worker/area-do";
import { gameNow, type Env } from "../src/worker/shared";
import { handle, login, newPlayer } from "../src/engine/engine";
import { visitFriend } from "../src/engine/commands";
import { ownTrip } from "../src/engine/trips";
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
    await h.server.webSocketClose(h.socket);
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
