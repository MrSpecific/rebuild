import { DatabaseSync } from "node:sqlite";
import { afterEach, expect, it, vi } from "vitest";
vi.mock("cloudflare:workers", () => ({ DurableObject: class { constructor(protected ctx: DurableObjectState, protected env: unknown) {} } }));
import { WorldDO } from "../src/worker/world-do";
import { AreaDO } from "../src/worker/area-do";
import { gameNow, type Env } from "../src/worker/shared";
import { login, newPlayer } from "../src/engine/engine";
import { Out, type AreaState } from "../src/engine/state";
import type { Outcome } from "../src/engine/types";

// What a player waits for, and what they don't (area-do.ts).
const databases: DatabaseSync[] = [];
afterEach(() => { vi.restoreAllMocks(); for (const db of databases.splice(0)) db.close(); });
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
  const ctx = { waitUntil: (p: Promise<unknown>) => waiting.push(p), getWebSockets: () => sockets, storage: { sql,
    getAlarm: async () => alarm, setAlarm: async (at: number) => { alarm = at; }, deleteAlarm: async () => { alarm = null; }, transactionSync: <T>(fn: () => T) => fn(),
  } } as unknown as DurableObjectState;
  return { ctx, waiting, sockets };
}
type Internals = { state: AreaState; process(out: Outcome, actor?: string): Promise<void> };
async function setup(ahead = true) {
  const env = { CONFIG_JSON: JSON.stringify({ minds: { enabled: false } }) } as Env;
  const saved = storage(), stores = new Map<string, ReturnType<typeof storage>>(), areas = new Map<string, AreaDO>();
  const area = (id: string) => {
    if (!areas.has(id)) { const data = storage(); stores.set(id, data); areas.set(id, new AreaDO(data.ctx, env)); }
    return areas.get(id)!;
  };
  Object.assign(env, { AREA: { idFromName: (id: string) => id, get: area }, WORLD: { idFromName: () => "world", get: () => world } });
  const world = new WorldDO(saved.ctx, env), origin = "camp_square", server = area(origin);
  await server.stepPresence(origin);
  const inner = server as unknown as Internals, s = inner.state;
  const signed = await world.login("Ana", "secret"); world.setLocation("Ana", origin, true);
  const p = newPlayer(s, "Ana", gameNow(s.config)); login(s, p.id, gameNow(s.config), Date.now());
  const sent: { type: string; [k: string]: unknown }[] = [];
  const socket = { deserializeAttachment: () => ({ name: "ana", token: signed.token, ahead }), send: (t: string) => sent.push(JSON.parse(t)), close: vi.fn(), readyState: 1 } as unknown as WebSocket;
  stores.get(origin)!.sockets.push(socket);
  return { area, world, server, inner, s, p, sent, socket, signed };
}

it("shows the next room down the old connection, before asking the page to reconnect", async () => {
  const h = await setup(), to = h.s.area.exits[0]!;
  await h.inner.process(Object.assign(new Out(), { transfers: [{ entity: h.p.id, to: to.to, dir: to.dir }] }), h.p.id);
  const kinds = h.sent.map((m) => m.type);
  expect(kinds.slice(-2)).toEqual(["room", "moved"]);
  const room = h.sent.at(-2) as unknown as { lines: string[]; status: { area: string; words?: string[] } };
  expect(room.status.area).toBe((h.area(to.to) as unknown as Internals).state.area.name);
  expect(room.lines.join("\n")).toContain(room.status.area);
  expect(room.status.words?.length).toBeGreaterThan(0);
  expect((h.area(to.to) as unknown as Internals).state.get(h.p.id)?.attrs?.transitAt).toBeDefined(); // not there until they connect
});

it("only tells an older page that it has moved", async () => {
  const h = await setup(false), to = h.s.area.exits[0]!;
  await h.inner.process(Object.assign(new Out(), { transfers: [{ entity: h.p.id, to: to.to, dir: to.dir }] }), h.p.id);
  expect(h.sent.map((m) => m.type)).not.toContain("room");
  expect(h.sent.at(-1)!.type).toBe("moved");
});

it("gives the shooter their buttons back before the neighbours have heard the shot", async () => {
  const h = await setup(), next = h.s.area.exits[0]!.to;
  let heard!: () => void;
  const slow = vi.spyOn(h.area(next), "noise").mockImplementation(() => new Promise<void>((done) => { heard = done; }));
  const out = new Out().to(h.p.id, "Bang.");
  out.host.push({ type: "noise", kind: "gunshot", from: h.s.area.id, areas: [next] });
  const done = h.inner.process(out, h.p.id);
  await vi.waitFor(() => expect(slow).toHaveBeenCalled());
  expect(h.sent.map((m) => m.type)).toEqual(expect.arrayContaining(["out", "status"]));
  heard(); await done;
});

it("numbers the answer, sends the words to complete once, and still turns away a sign-in that has ended", async () => {
  const h = await setup(), say = (line: string, n: number) => h.server.webSocketMessage(h.socket, JSON.stringify({ type: "cmd", line, n }));
  await say("score", 1);
  const first = h.sent.filter((m) => m.type === "status").at(-1)!;
  expect(first.did).toBe(1); expect(first.words).toBeDefined();
  await say("score", 2);
  const second = h.sent.filter((m) => m.type === "status").at(-1)!;
  expect(second.did).toBe(2); expect(second.words).toBeUndefined();
  h.world.logout(h.signed.token!);
  const clock = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 11_000);
  await say("score", 3);
  await vi.waitFor(() => expect(h.socket.close).toHaveBeenCalledWith(4003, expect.any(String)));
  clock.mockRestore();
});

it("a trip that takes its own steps sets off by itself, and waits when told to", async () => {
  const h = await setup(), to = h.s.area.exits.find((x) => x.dir === "east")!.to, say = (line: string) => h.server.webSocketMessage(h.socket, JSON.stringify({ line }));
  h.s.now = gameNow(h.s.config);
  await say(`auto ${to}`); await say("pause");
  await new Promise((r) => setTimeout(r, 600));
  expect(h.s.get(h.p.id)?.attrs?.trip).toBeUndefined();
  await say("resume");
  await vi.waitFor(() => expect((h.area(to) as unknown as Internals).state?.get(h.p.id)).toBeDefined(), 4000);
});
