import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("cloudflare:workers", () => ({ DurableObject: class { constructor(protected ctx: DurableObjectState, protected env: unknown) {} } }));
import worker from "../src/worker/index";
import { WorldDO } from "../src/worker/world-do";
import { AreaDO } from "../src/worker/area-do";
import type { Env } from "../src/worker/shared";

const databases: DatabaseSync[] = [];
afterEach(() => { vi.restoreAllMocks(); for (const db of databases.splice(0)) db.close(); });
function storage() {
  const db = new DatabaseSync(":memory:"); databases.push(db);
  const sql = { exec(query: string, ...bindings: (string | number | null)[]) {
    let rows: Record<string, unknown>[] = [], rowsWritten = 0;
    if (query.includes(";")) db.exec(query);
    else { const stmt = db.prepare(query); if (stmt.columns().length) rows = stmt.all(...bindings); else rowsWritten = Number(stmt.run(...bindings).changes); }
    return { toArray: () => rows, one: () => { if (rows.length !== 1) throw new Error("Expected one row"); return rows[0]; }, rowsWritten, [Symbol.iterator]: () => rows[Symbol.iterator]() };
  } };
  const ctx = { waitUntil: vi.fn(), getWebSockets: () => [], storage: { sql, getAlarm: async () => null, setAlarm: vi.fn(),
    transactionSync: <T>(fn: () => T): T => { db.exec("SAVEPOINT test_transaction"); try { const result = fn(); db.exec("RELEASE test_transaction"); return result; } catch (e) { db.exec("ROLLBACK TO test_transaction; RELEASE test_transaction"); throw e; } },
  } } as unknown as DurableObjectState;
  return { db, ctx };
}
async function setup() {
  const { db, ctx } = storage(), room = storage();
  const env = { ADMINS: "Steward", ASSETS: { fetch: vi.fn(async () => new Response("asset")) } } as unknown as Env;
  const world = new WorldDO(ctx, env), area = new AreaDO(room.ctx, env);
  Object.assign(env, { WORLD: { idFromName: () => "world", get: () => world }, AREA: { idFromName: (s: string) => s, get: () => area } });
  const admin = await world.login("Steward", "secret", "new"), user = await world.login("Ana", "secret", "new");
  world.setLocation("Ana", "camp_square", false);
  const call = (path: string, token = admin.token!, data?: unknown, extra: Record<string, string> = {}) => worker.fetch(new Request(`https://game.example.com${path}`, {
    method: data === undefined ? "GET" : "POST", headers: { Cookie: `rb_session=${token}`, ...(data === undefined ? {} : { "content-type": "application/json", Origin: "https://game.example.com" }), ...extra },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  }), env);
  return { db, ctx, env, world, room, area, admin: admin.token!, user: user.token!, call };
}

describe("admin HTTP authorization and account projections", () => {
  it("keeps admin access on the original account when signing in with a renamed character", async () => {
    const g = await setup();
    expect(g.world.renameCharacter("p:steward", "New Steward").ok).toBe(true);
    const renamed = await g.world.login("New Steward", "secret", "existing");
    const allowed = await g.call("/api/admin/session", renamed.token!);
    expect(allowed.status).toBe(200);
    expect(await allowed.json()).toMatchObject({ viewer: { account: "steward", display: "New Steward", admin: true } });
    // A display name in the allowlist cannot grant access to another underlying account.
    g.env.ADMINS = "New Steward";
    const denied = await g.call("/api/admin/session", renamed.token!);
    expect(denied.status).toBe(403);
    const error = await denied.json() as { error: string };
    expect(error.error).toContain("New Steward (account: steward)");
    expect(error.error).not.toContain(renamed.token!);
  });
  it("rejects missing sessions, regular users, cross-origin reads, and forged admin headers", async () => {
    const g = await setup();
    expect((await g.call("/api/admin/players", "")).status).toBe(401);
    expect((await g.call("/api/admin/players", g.user, undefined, { "X-Admin": "true", "X-Player": "Steward" })).status).toBe(403);
    expect((await g.call("/api/admin/players", g.admin, undefined, { Origin: "https://elsewhere.example" })).status).toBe(403);
    expect(() => g.world.adminPlayers(g.user)).toThrow("Admin access required");
    await expect(g.world.adminBan(g.user, "Ana", "reason", 24)).rejects.toThrow("Admin access required");
  });
  it("lists accounts without credentials, session tokens, or recovery addresses, even before choosing a region", async () => {
    const g = await setup();
    g.db.prepare("INSERT INTO account_emails (account, email) VALUES (?, ?)").run("ana", "private@example.com");
    const res = await g.call("/api/admin/players"), data = await res.json() as { players: { account: string }[]; counts: { total: number } };
    expect(res.status).toBe(200); expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(data.players.map(p => p.account)).toEqual(["ana", "steward"]); expect(data.counts.total).toBe(2);
    const text = JSON.stringify(data);
    for (const secret of ["salt", '"hash"', g.user, "private@example.com"]) expect(text).not.toContain(secret);
    expect((await g.call("/api/admin/session")).status).toBe(200);
  });
  it("searches literal strings, paginates all accounts, and finds exact records among similar names", async () => {
    const g = await setup();
    for (let i = 0; i < 110; i++) g.db.prepare("INSERT INTO accounts VALUES (?, ?, ?, ?, ?)").run(`a${i}ana`, "Ana admirer", "salt", "hash", i);
    const first = g.world.adminPlayers(g.admin);
    expect(first.players).toHaveLength(100); expect(first.total).toBe(112); expect(first.next).toBeTruthy();
    const second = g.world.adminPlayers(g.admin, "", "all", first.next!);
    expect(second.players).toHaveLength(12); expect(new Set([...first.players, ...second.players].map(p => p.account)).size).toBe(112);
    expect((await g.world.adminPlayer(g.admin, "Ana"))?.player.account).toBe("ana");
    expect(g.world.adminPlayers(g.admin, "%").players).toEqual([]);
    expect(g.world.adminPlayers(g.admin, "' OR 1=1 --").players).toEqual([]);
  });
  it("requires same-origin JSON and bounds mutation bodies without Content-Length", async () => {
    const g = await setup(), data = { account: "ana", action: "ban", hours: 24, reason: "Spam" };
    expect((await g.call("/api/admin/ban", g.admin, data, { Origin: "https://evil.example" })).status).toBe(403);
    expect((await g.call("/api/admin/ban", g.admin, data, { "content-type": "text/plain" })).status).toBe(415);
    expect((await g.call("/api/admin/ban", g.admin, { ...data, reason: "x".repeat(5000) })).status).toBe(413);
    expect(g.world.socketAuthorized("ana", g.user)).toBe(true);
    expect((await g.call("/api/admin/feed?cursor=null")).status).toBe(400);
  });
});

describe("bans and session revocation", () => {
  it("persists a temporary ban, closes sockets, prevents alias bypass, and leaves old sessions revoked after expiry", async () => {
    const g = await setup(), clock = vi.spyOn(Date, "now").mockReturnValue(Date.now());
    const close = vi.spyOn(g.area, "disconnectAccount");
    expect(g.world.renameCharacter("p:ana", "Briar").ok).toBe(true);
    const res = await g.call("/api/admin/ban", g.admin, { account: "Briar", action: "ban", hours: 1, reason: "Repeated harassment" });
    expect(res.status).toBe(200); expect(close).toHaveBeenCalledWith("ana", expect.stringContaining("suspended"));
    expect(g.world.resume(g.user).ok).toBe(false); expect(g.world.session(g.user)).toBeUndefined();
    expect(g.world.socketAuthorized("ana")).toBe(false);
    expect((await g.world.login("Ana", "secret", "existing")).error).toContain("suspended");
    expect((await g.world.login("Briar", "secret", "existing")).ok).toBe(false);
    const reloaded = new WorldDO(g.ctx, g.env);
    expect(reloaded.adminPlayers(g.admin, "", "banned").players[0]?.account).toBe("ana");
    clock.mockReturnValue(Date.now() + 3_600_001);
    expect((await reloaded.login("Briar", "secret", "existing")).ok).toBe(true);
    expect(reloaded.resume(g.user).ok).toBe(false); expect(reloaded.socketAuthorized("ana")).toBe(false);
    expect(reloaded.adminPlayers(g.admin, "", "banned").players).toEqual([]);
  });
  it("keeps permanent bans until explicitly lifted and records both moderator decisions", async () => {
    const g = await setup();
    await g.world.adminBan(g.admin, "Ana", "Spam", null);
    expect((await g.world.adminPlayer(g.admin, "Ana"))?.player.ban?.until).toBeNull();
    await g.world.adminBan(g.admin, "Ana", "Appeal accepted", null, true);
    expect((await g.world.login("Ana", "secret", "existing")).ok).toBe(true);
    expect(g.world.resume(g.user).ok).toBe(false);
    const audit = g.db.prepare("SELECT type, actor, target, text FROM admin_activity WHERE type IN ('ban', 'unban') ORDER BY id").all();
    expect(audit).toHaveLength(2); expect(audit[0]).toMatchObject({ type: "ban", actor: "steward", target: "ana" });
    expect(audit[1]?.text).toContain("Appeal accepted");
  });
  it("protects administrators and validates moderation input", async () => {
    const g = await setup();
    for (const [account, reason, duration] of [["Steward", "Reason", 24], ["Ana", " ", 24], ["Ana", "x".repeat(501), 24], ["Ana", "Reason", -1], ["Ana", "Reason", NaN], ["Ana", "Reason", 8761]] as const) {
      expect((await g.world.adminBan(g.admin, account, reason, duration)).ok).toBe(false);
    }
    expect(g.world.socketAuthorized("ana", g.user)).toBe(true);
    expect((await g.world.adminBan(g.admin, "No Such Player", "Reason", 24)).ok).toBe(false);
  });
  it("keeps bans enforced when an area disconnect fails and when a login is already hashing", async () => {
    const g = await setup();
    vi.spyOn(g.area, "disconnectAccount").mockImplementation(() => { throw new Error("area unavailable"); });
    const login = g.world.login("Ana", "secret", "existing");
    expect(await g.world.adminBan(g.admin, "Ana", "Spam", 24)).toMatchObject({ ok: true, disconnectPending: true });
    expect((await login).ok).toBe(false); expect(g.world.socketAuthorized("ana", g.user)).toBe(false);
  });
  it("invalidates authorization immediately when an admin is removed from the allowlist", async () => {
    const g = await setup(); g.env.ADMINS = "";
    expect((await g.call("/api/admin/players")).status).toBe(403);
    expect((await g.call("/api/admin/ban", g.admin, { account: "ana", action: "ban", reason: "Spam", hours: 24 })).status).toBe(403);
  });
  it("does not execute commands queued on a socket after it is revoked", async () => {
    const g = await setup(), close = vi.fn(), send = vi.fn();
    const socket = { deserializeAttachment: () => ({ name: "ana", token: g.user }), readyState: 1, close, send } as unknown as WebSocket;
    Object.assign(g.room.ctx, { getWebSockets: () => [socket] });
    g.area.disconnectAccount("ana", "Suspended");
    await g.area.webSocketMessage(socket, JSON.stringify({ line: "look" }));
    expect(close).toHaveBeenCalledWith(4003, "Suspended"); expect(send).not.toHaveBeenCalled();
    expect(g.room.db.prepare("SELECT COUNT(*) AS n FROM entities").get()?.n).toBe(0);
  });
});

describe("player history and the activity feed", () => {
  it("tracks actual connections separately from location updates and ignores stale area disconnects", async () => {
    const g = await setup(), clock = vi.spyOn(Date, "now").mockReturnValue(Date.now()), start = Date.now();
    g.world.connectionChanged("Ana", "camp_square", true);
    clock.mockReturnValue(start + 1000); g.world.setLocation("Ana", "camp_square", true);
    expect((await g.world.adminPlayer(g.admin, "Ana"))?.player.lastConnected).toBe(start);
    g.world.setLocation("Ana", "fields", true); g.world.connectionChanged("Ana", "fields", true);
    clock.mockReturnValue(start + 2000); g.world.connectionChanged("Ana", "camp_square", false);
    expect(g.world.adminPlayers(g.admin, "", "online").players.map(p => p.account)).toContain("ana");
    g.world.connectionChanged("Ana", "fields", false);
    const player = (await g.world.adminPlayer(g.admin, "Ana"))!.player;
    expect(player.lastDisconnected).toBe(start + 2000); expect(player.online).toBe(false);
  });
  it("reads offline character and nested inventory projections without starting the simulation or exposing attrs", async () => {
    const g = await setup(), rows = [
      { id: "p:ana", kind: "player", name: "Ana", keywords: ["ana"], desc: "A weary traveller.", loc: { area: "camp_square" }, player: { xp: 500, activeAt: 1000 }, stats: { hp: 20, maxHp: 30, str: 12, agi: 10, end: 11, wits: 14 }, needs: { hunger: 20, thirst: 30, energy: 40 }, equipment: { weapon: "knife" }, attrs: { secret: "private state" } },
      { id: "pack", kind: "item", name: "a pack", loc: { in: "p:ana" }, item: { weight: 1 } },
      { id: "knife", kind: "item", name: "a hunting knife", loc: { in: "p:ana" }, item: { weight: .3 } },
      { id: "water", kind: "item", name: "a bottle of water", loc: { in: "pack" }, item: { weight: .5 } },
    ];
    for (const row of rows) g.room.db.prepare("INSERT INTO entities VALUES (?, ?)").run(row.id, JSON.stringify(row));
    const before = g.room.db.prepare("SELECT data FROM entities ORDER BY id").all();
    const result = await g.world.adminPlayer(g.admin, "Ana");
    expect(result?.character).toMatchObject({ name: "Ana", connected: false, stats: { hp: 20 }, needs: { energy: 40 } });
    expect(result?.character?.inventory).toContainEqual(expect.objectContaining({ name: "a bottle of water", container: "a pack" }));
    expect(result?.character?.inventory).toContainEqual(expect.objectContaining({ name: "a hunting knife", equipped: true }));
    expect(JSON.stringify(result)).not.toContain("private state"); expect(g.room.db.prepare("SELECT data FROM entities ORDER BY id").all()).toEqual(before);
  });
  it("preserves old event logs during schema migration and reads incremental feed pages without duplicates", async () => {
    const g = await setup();
    g.room.db.exec("DROP TABLE events; CREATE TABLE events (seq INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, type TEXT, actor TEXT, target TEXT, text TEXT, data TEXT)");
    g.room.db.prepare("INSERT INTO events (at, type, actor, text) VALUES (?, ?, ?, ?)").run(100, "craft", "p:ana", "Ana made a bow.");
    const updated = new AreaDO(g.room.ctx, g.env);
    expect(updated.adminEvents().events[0]).toMatchObject({ at: null, text: "Ana made a bow." });
    for (let i = 0; i < 30; i++) g.room.db.prepare("INSERT INTO events (at, recorded_at, type, actor, text, data) VALUES (?, ?, ?, ?, ?, ?)").run(100, Date.now(), "craft", "p:ana", `Made item ${i}`, '{"private":"hidden"}');
    const first = updated.adminEvents(1, "ana"); expect(first.events).toHaveLength(25); expect(first.more).toBe(true);
    const second = updated.adminEvents(first.cursor, "ana"); expect(second.events).toHaveLength(5);
    expect(new Set([...first.events, ...second.events].map(e => e.id)).size).toBe(30);
    expect(JSON.stringify(second)).not.toContain("hidden");
    expect(updated.adminEvents(second.cursor, "ana").events).toEqual([]);
  });
  it("merges real gameplay and moderation events, retains cursors on area failure, and rejects a revoked viewer", async () => {
    const g = await setup(); g.world.setLocation("Ana", "camp_square", true);
    g.room.db.prepare("INSERT INTO events (at, recorded_at, type, actor, text) VALUES (?, ?, ?, ?, ?)").run(100, Date.now(), "craft", "p:ana", "Ana made a snare.");
    const first = await g.world.adminFeed(g.admin);
    expect(first.events.some(e => e.text === "Ana made a snare.")).toBe(true);
    expect((await g.world.adminFeed(g.admin, first.cursor)).events).toEqual([]);
    vi.spyOn(g.area, "adminEvents").mockImplementation(() => { throw new Error("unavailable"); });
    const outage = await g.world.adminFeed(g.admin, first.cursor);
    expect(outage.unavailable).toContain("camp_square"); expect(outage.cursor["area:camp_square"]).toBe(first.cursor["area:camp_square"]);
    g.world.logout(g.admin); await expect(g.world.adminFeed(g.admin)).rejects.toThrow("Admin access required");
  });
});
