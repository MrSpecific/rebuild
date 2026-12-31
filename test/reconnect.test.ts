import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("cloudflare:workers", () => ({ DurableObject: class { constructor(protected ctx: DurableObjectState, protected env: unknown) {} } }));
import { WorldDO } from "../src/worker/world-do";
import { AreaDO } from "../src/worker/area-do";
import { gameNow, type Env } from "../src/worker/shared";
import { login, newPlayer } from "../src/engine/engine";
import { Out, type AreaState } from "../src/engine/state";
import type { Outcome } from "../src/engine/types";

// Losing the connection and coming back (area-do.ts): nobody hears of a short drop, and nothing said meanwhile is lost.
const databases: DatabaseSync[] = [], T0 = Date.UTC(2026, 11, 31, 12);
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(T0); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); for (const db of databases.splice(0)) db.close(); });

type Sent = { type: string; text?: string; n?: number; reply?: boolean; did?: number };
type Fake = WebSocket & { sent: Sent[] };
function fake(name: string, token?: string): Fake {
  let a: unknown = { name, token };
  const sent: Sent[] = [];
  return { sent, serializeAttachment: (x: unknown) => { a = x; }, deserializeAttachment: () => a, send: (t: string) => sent.push(JSON.parse(t)), close: vi.fn(), readyState: 1 } as unknown as Fake;
}
function storage() {
  const db = new DatabaseSync(":memory:"); databases.push(db);
  let alarm: number | null = null;
  const waiting: Promise<unknown>[] = [], sockets: WebSocket[] = [];
  const sql = { exec(query: string, ...bindings: (string | number | null)[]) {
    let rows: Record<string, unknown>[] = [];
    if (query.includes(";")) db.exec(query);
    else { const st = db.prepare(query); if (st.columns().length) rows = st.all(...bindings); else st.run(...bindings); }
    return { toArray: () => rows, one: () => rows[0], [Symbol.iterator]: () => rows[Symbol.iterator]() };
  } };
  const ctx = { waitUntil: (p: Promise<unknown>) => waiting.push(p), getWebSockets: () => sockets, acceptWebSocket: (ws: WebSocket) => sockets.push(ws), storage: { sql,
    getAlarm: async () => alarm, setAlarm: async (at: number) => { alarm = at; }, deleteAlarm: async () => { alarm = null; }, transactionSync: <T>(fn: () => T) => fn(),
  } } as unknown as DurableObjectState;
  return { ctx, waiting, sockets };
}
type Internals = { state: AreaState; process(out: Outcome, actor?: string): Promise<void> };

async function setup() {
  const env = { CONFIG_JSON: JSON.stringify({ minds: { enabled: false } }) } as Env;
  const saved = storage(), data = storage(), origin = "camp_square";
  Object.assign(env, { AREA: { idFromName: (id: string) => id, get: () => server }, WORLD: { idFromName: () => "world", get: () => world } });
  const world = new WorldDO(saved.ctx, env);
  let server = new AreaDO(data.ctx, env);
  await server.stepPresence(origin);
  const inside = () => server as unknown as Internals;
  const join = async (name: string) => {
    const { token } = await world.login(name, "secret"); world.setLocation(name, origin, true);
    const s = inside().state, p = newPlayer(s, name, gameNow(s.config)); login(s, p.id, gameNow(s.config), Date.now());
    const ws = fake(name.toLowerCase(), token); data.sockets.push(ws);
    return { id: p.id, ws, token: token! };
  };
  const ana = await join("Ana"), bo = await join("Bo");
  let next: Fake;
  vi.stubGlobal("WebSocketPair", class { 0 = {}; 1 = next; });
  const Base = Response;
  vi.stubGlobal("Response", class extends Base { constructor(b: BodyInit | null, i: ResponseInit) { super(b, { ...i, status: i.status === 101 ? 200 : i.status }); } });
  const flush = async () => { while (data.waiting.length) await data.waiting.shift(); };
  return {
    ana, bo, flush, me: () => inside().state.get(ana.id)!,
    say: (text: string) => inside().process(new Out().to(ana.id, text)),
    alarm: async () => { await server.alarm(); await flush(); },
    /** Ana's connection goes. A clean goodbye is 1000; anything else is a drop. */
    drop: async (code: number) => { data.sockets.splice(data.sockets.indexOf(ana.ws), 1); await server.webSocketClose(ana.ws, code); await flush(); },
    /** The object starts again: connections gone, memory gone, nobody told. */
    restart: async () => { data.sockets.length = 0; server = new AreaDO(data.ctx, env); await server.stepPresence(origin); await flush(); },
    connect: async (query: string) => {
      next = fake("ana", ana.token);
      const r = await server.fetch(new Request(`https://game.test/ws?ahead${query}`, { headers: { Upgrade: "websocket", "X-Player": "ana", "X-Display": "Ana", "X-Area": origin, "X-Session": ana.token } }));
      expect(r.status).toBe(200); await flush();
      return next.sent;
    },
  };
}
const text = (sent: Sent[]) => sent.map((m) => m.text ?? "").join("\n");
const COMINGS = /beds down|appears, shaking/;

it("gives the page only what it missed, and tells nobody", async () => {
  const h = await setup();
  await h.say("Before.");
  const last = h.ana.ws.sent.filter((m) => m.type === "out").at(-1)!.n!;
  await h.drop(1006);
  await h.say("A dog barks.");
  vi.setSystemTime(T0 + 8000); await h.alarm();
  const sent = await h.connect(`&back=${last}`);
  expect(text(sent)).toContain("A dog barks.");
  expect(text(sent)).not.toContain("Before.");
  expect(text(sent)).not.toContain("Camp Square");
  expect(sent.some((m) => m.type === "status")).toBe(true);
  expect(text(h.bo.ws.sent)).not.toMatch(COMINGS);
  expect(h.me().attrs?.droppedAt).toBeUndefined();
});

it("shows the room to a page that was reloaded, still without telling anyone", async () => {
  const h = await setup();
  await h.drop(1001);
  expect(text(await h.connect(""))).toContain("Camp Square");
  expect(text(h.bo.ws.sent)).not.toMatch(COMINGS);
});

it("says they've gone once they've been away too long", async () => {
  const h = await setup();
  await h.drop(1006);
  vi.setSystemTime(T0 + 25_000); await h.alarm();
  expect(h.me().player!.online).toBe(true);
  vi.setSystemTime(T0 + 31_000); await h.alarm();
  expect(h.me().player!.online).toBe(false);
  expect(text(h.bo.ws.sent)).toContain("Ana beds down");
  expect(text(await h.connect("&back=1"))).toContain("Camp Square");
});

it("lets someone who logs out go at once", async () => {
  const h = await setup();
  await h.drop(1000);
  expect(h.me().player!.online).toBe(false);
  expect(text(h.bo.ws.sent)).toContain("Ana beds down");
});

it("gives everyone time to come back after a restart", async () => {
  const h = await setup();
  await h.say("Before."); // and so saved
  await h.restart();
  await h.alarm();
  expect(h.me().player!.online).toBe(true);
  expect(text(await h.connect("&back=1"))).not.toMatch(/Camp Square|appears, shaking/);
  vi.setSystemTime(T0 + 40_000); await h.alarm();
  expect(h.me().player!.online).toBe(true);
});
