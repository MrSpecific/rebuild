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
  return { ctx, waiting, sockets, row: (id: string) => String(db.prepare("SELECT data FROM entities WHERE id = ?").get(id)!.data) };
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
    server: () => server, sockets: data.sockets, inside, row: data.row,
    /** What a page sends, and everything that follows from it. */
    tell: async (ws: WebSocket, line: string, n: number) => { await server.webSocketMessage(ws, JSON.stringify({ type: "cmd", line, n })); await flush(); },
    knock: (query: string) => server.fetch(new Request(`https://game.test/ws?ahead${query}`, { headers: { Upgrade: "websocket", "X-Player": "ana", "X-Display": "Ana", "X-Area": origin, "X-Session": ana.token } })),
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

const said = (sent: Sent[], what: string) => sent.filter((m) => m.text?.includes(what)).length;

it("does a command once, however often the page has to send it", async () => {
  const h = await setup();
  await h.connect("&page=one&try=1");
  const first = h.sockets.at(-1)!;
  await h.tell(first, "say hello there", 1);
  await h.tell(first, "say hello there", 1); // the answer got lost
  const again = await h.connect("&page=one&try=2&back=1");
  const second = h.sockets.at(-1)!;
  await h.tell(second, "say hello there", 1);
  await h.tell(second, "say goodbye now", 2);
  expect(said(h.bo.ws.sent, "hello there")).toBe(1);
  expect(said(h.bo.ws.sent, "goodbye now")).toBe(1);
  expect(again.filter((m) => m.type === "status").at(-1)!.did).toBe(2);
  // Even if the place has been restarted in between.
  await h.restart();
  await h.connect("&page=one&try=3&back=1");
  const sent = (h.sockets.at(-1) as Fake).sent;
  await h.tell(h.sockets.at(-1)!, "say goodbye now", 2);
  expect(sent.some((m) => m.text?.includes("You say"))).toBe(false);
  // A page that's been reloaded counts from one again.
  await h.connect("&page=two&try=1");
  await h.tell(h.sockets.at(-1)!, "say fresh start", 1);
  expect(text((h.sockets.at(-1) as Fake).sent)).toContain("fresh start");
});

it("keeps what somebody sends in order while their sign-in is looked at", async () => {
  const h = await setup();
  await Promise.all([h.tell(h.ana.ws, "say one", 1), h.tell(h.ana.ws, "say two", 2), h.tell(h.ana.ws, "say three", 3)]);
  const heard = h.bo.ws.sent.flatMap((m) => /"(one|two|three)"/.exec(m.text ?? "")?.[1] ?? []);
  expect(heard).toEqual(["one", "two", "three"]);
});

it("doesn't take a page's second try for another tab, or let a late first try back in", async () => {
  const h = await setup();
  await h.connect("&page=one&try=2");
  const current = h.sockets.at(-1)!;
  expect((await h.knock("&page=one&try=1")).status).toBe(409);
  expect(current.close).not.toHaveBeenCalled();
  await h.connect("&page=one&try=3");
  expect(current.close).toHaveBeenCalledWith(4006, "Replaced");
  const third = h.sockets.at(-1)!;
  await h.connect("&page=two&try=1");
  expect(third.close).toHaveBeenCalledWith(4001, "Connected elsewhere");
});

it("doesn't cut off somebody who presses a button while they're being handed to the next place", async () => {
  const h = await setup(), s = h.inside().state, me = h.me();
  const doing = h.inside() as unknown as { departing: Map<string, Promise<void>> };
  let gone = () => {};
  doing.departing.set(me.id, new Promise((done) => { gone = done; }));
  s.entities.delete(me.id);
  const pressed = h.tell(h.ana.ws, "say too late", 1);
  gone(); await pressed;
  expect(h.ana.ws.close).not.toHaveBeenCalled();
  expect(said(h.bo.ws.sent, "too late")).toBe(0);
});

it("leaves a move that's waiting its turn alone when they do something else, until they call it off", async () => {
  const h = await setup(), up = (h.inside() as unknown as { upNext: Map<string, unknown> }).upNext;
  const s = h.inside().state, now = gameNow(s.config);
  s.area = { ...s.area, safe: false };
  const foe = s.spawn("raider", { area: s.area.id }, now);
  await h.tell(h.ana.ws, `attack #${foe.id}`, 1);
  await h.tell(h.ana.ws, `attack #${foe.id}`, 2);
  expect(up.has(h.ana.id)).toBe(true);
  await h.tell(h.ana.ws, "say hold on", 3);
  expect(up.has(h.ana.id)).toBe(true);
  await h.tell(h.ana.ws, "stop", 4);
  expect(up.has(h.ana.id)).toBe(false);
});

it("writes down what matters at once, and small changes together later", async () => {
  const h = await setup(), s = h.inside().state, now = gameNow(s.config);
  const foe = s.spawn("raider", { area: s.area.id }, now);
  const row = () => JSON.parse(h.row(foe.id)) as { updatedAt: number; stats: { hp: number } };
  await h.say("x");
  const was = row().updatedAt;
  foe.updatedAt += 1000; s.touch(foe);
  await h.say("x");
  expect(row().updatedAt).toBe(was);
  foe.stats!.hp -= 1; s.touch(foe);
  await h.say("x");
  expect(row()).toMatchObject({ updatedAt: was + 1000, stats: { hp: foe.stats!.hp } });
  foe.updatedAt += 1000; s.touch(foe);
  await h.say("x");
  vi.setSystemTime(Date.now() + 31_000);
  await h.say("x");
  expect(row().updatedAt).toBe(was + 2000);
});

it("keeps an aim through a drop, and notes what the page says went wrong", async () => {
  const h = await setup(), s = h.inside().state, foe = s.spawn("raider", { area: s.area.id }, gameNow(s.config));
  (h.me().attrs ??= {}).aim = { area: s.area.id, target: foe.id, by: "", from: T0, ms: 1000 };
  vi.setSystemTime(T0 + 20_000); await h.drop(1006);
  vi.setSystemTime(T0 + 45_000);
  const sent = await h.connect("&back=1&trouble=25%20s%2C%203%20failed%20tries%3A%20no%20answer%20in%206s");
  const status = sent.filter((m) => m.type === "status").at(-1) as unknown as { strike: { aim?: { target: string } } };
  expect(status.strike.aim?.target).toBe(foe.id);
  expect(h.server().adminEvents(0, "ana").events.map((e) => e.text).join()).toContain("3 failed tries: no answer in 6s");
});

it("doesn't keep a status waiting for what a heavy pack offers", async () => {
  const h = await setup(), s = h.inside().state;
  for (let i = 0; i < 160; i++) s.spawn("rag", { in: h.ana.id }, gameNow(s.config));
  h.ana.ws.sent.length = 0;
  await h.say("One."); await h.say("Two.");
  expect(h.ana.ws.sent.filter((m) => m.type === "status").every((m) => !("targets" in m))).toBe(true);
  await new Promise((r) => setTimeout(r, 600));
  expect(h.ana.ws.sent.filter((m) => m.type === "targets")).toHaveLength(1);
});
