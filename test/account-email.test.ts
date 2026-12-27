import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("cloudflare:workers", () => ({ DurableObject: class {
  constructor(protected ctx: DurableObjectState, protected env: unknown) {}
} }));
import { WorldDO } from "../src/worker/world-do";
import { AreaDO } from "../src/worker/area-do";
import { AccountEmail, LINK_ERROR, RESET_RESPONSE } from "../src/worker/account-email";
import { accountEmail, emailReady, sendEmail, tokenDigest } from "../src/worker/email";
import worker from "../src/worker/index";
import type { Env } from "../src/worker/shared";

const databases: DatabaseSync[] = [];
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); for (const db of databases.splice(0)) db.close(); });
function setup(enabled = true) {
  const db = new DatabaseSync(":memory:"); databases.push(db);
  const sql = { exec(query: string, ...bindings: (string | number | null)[]) {
    let rows: Record<string, unknown>[] = [], rowsWritten = 0;
    if (query.includes(";")) db.exec(query);
    else { const stmt = db.prepare(query); if (stmt.columns().length) rows = stmt.all(...bindings); else rowsWritten = Number(stmt.run(...bindings).changes); }
    return { toArray: () => rows, one: () => { if (rows.length !== 1) throw new Error("Expected one row"); return rows[0]; }, rowsWritten, [Symbol.iterator]: () => rows[Symbol.iterator]() };
  } };
  let alarm: number | null = null;
  const ctx = { waitUntil: vi.fn(), getWebSockets: () => [], storage: { sql,
    getAlarm: async () => alarm, setAlarm: vi.fn(async (at: number) => { alarm = at; }),
    transactionSync: <T>(fn: () => T): T => {
      db.exec("SAVEPOINT test_transaction");
      try { const result = fn(); db.exec("RELEASE test_transaction"); return result; }
      catch (e) { db.exec("ROLLBACK TO test_transaction; RELEASE test_transaction"); throw e; }
    },
  } } as unknown as DurableObjectState;
  const area = { disconnectAccount: vi.fn(), deliver: vi.fn(), setGroup: vi.fn(), friendsChanged: vi.fn() };
  const env = { ...(enabled ? { RESEND_API_KEY: "test-key", EMAIL_FROM: "Rebuild <hello@example.com>", PUBLIC_APP_URL: "https://game.example.com" } : {}),
    AREA: { idFromName: (n: string) => n, get: () => area }, ASSETS: { fetch: vi.fn(() => new Response("asset")) } } as unknown as Env;
  const world = new WorldDO(ctx, env);
  Object.assign(env, { WORLD: { idFromName: () => "world", get: () => world } });
  const emails = new AccountEmail(ctx.storage, env);
  const queued = () => db.prepare("SELECT * FROM email_outbox ORDER BY rowid DESC").all();
  const token = () => /#(?:verify-email|reset-password)=([a-f0-9]{64})/.exec(JSON.parse(String(queued()[0]!.payload)).text)![1]!;
  const verified = async () => { const login = await world.login("Ana", "secret", "new", " ANA@example.com "); await world.verifyEmail(token()); return login; };
  const call = (path: string, data: unknown, headers = {}) => worker.fetch(new Request(`https://game.example.com${path}`, { method: "POST", headers: { "content-type": "application/json", Origin: "https://game.example.com", ...headers }, body: JSON.stringify(data) }), env);
  return { db, ctx, env, world, area, emails, queued, token, verified, call };
}

describe("account email enrollment and recovery", () => {
  it("preserves existing accounts and queues one welcome after password-authenticated enrollment", async () => {
    const { world, queued, db, ctx, env } = setup();
    const original = await world.login("Ana", "secret");
    expect((await world.login("Ana", "wrong", "existing", "ana@example.com")).ok).toBe(false);
    expect(queued()).toHaveLength(0);
    const joined = await world.login("Ana", "secret", "existing", " ANA@example.com ");
    expect(joined.emailNotice).toContain("inbox");
    expect(queued()).toHaveLength(1);
    expect(db.prepare("SELECT email, verified FROM account_emails").get()).toMatchObject({ email: "ana@example.com", verified: 0 });
    await world.login("Ana", "secret", "existing", "ana@example.com");
    expect(queued()).toHaveLength(1);
    expect((await world.login("Ana", "secret", "existing", "else@example.com")).ok).toBe(false);
    expect(new WorldDO(ctx, env).resume(original.token!).ok).toBe(true);
  });

  it("allows email-free play when Resend is unavailable", async () => {
    const { world, queued } = setup(false);
    expect((await world.login("Ana", "secret", "new")).ok).toBe(true);
    expect((await world.login("Ana", "secret", "existing", "ana@example.com")).ok).toBe(false);
    expect((await world.requestPasswordReset("Ana", "ana@example.com")).ok).toBe(false);
    expect(queued()).toHaveLength(0);
  });

  it("uses single-use confirmation and only a matching verified address receives a reset", async () => {
    const { world, token, queued, db } = setup();
    await world.login("Ana", "secret", "new", "ana@example.com");
    const welcome = token();
    expect(db.prepare("SELECT digest FROM account_links").get()!.digest).toBe(await tokenDigest(welcome));
    expect(await world.requestPasswordReset("Ana", "ana@example.com")).toEqual(RESET_RESPONSE);
    expect(queued()).toHaveLength(1); // still just the welcome
    expect((await world.verifyEmail(welcome)).ok).toBe(true);
    expect(await world.verifyEmail(welcome)).toEqual(LINK_ERROR);
    expect(await world.requestPasswordReset("Nobody", "ana@example.com")).toEqual(RESET_RESPONSE);
    expect(await world.requestPasswordReset("Ana", "wrong@example.com")).toEqual(RESET_RESPONSE);
    expect(queued()).toHaveLength(0);
    expect(await world.requestPasswordReset("Ana", "ana@example.com")).toEqual(RESET_RESPONSE);
    expect(queued()).toHaveLength(1);
    expect(String(queued()[0]!.payload)).toContain("Reset your Rebuild password");
  });

  it("replaces confirmation links without leaking whether an account exists", async () => {
    const { world, token, queued } = setup();
    await world.login("Ana", "secret", "new", "ana@example.com");
    const before = token();
    const wrong = await world.resendEmailConfirmation("Ana", "wrong@example.com");
    expect(await world.resendEmailConfirmation("Nobody", "ana@example.com")).toEqual(wrong);
    expect(await world.resendEmailConfirmation("Ana", "ana@example.com")).toEqual(wrong);
    expect(queued()).toHaveLength(1);
    expect(await world.verifyEmail(before)).toEqual(LINK_ERROR);
    expect((await world.verifyEmail(token())).ok).toBe(true);
  });

  it("expires welcome and reset links at their respective deadlines", async () => {
    const { world, token, verified } = setup();
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now);
    await world.login("Bo", "secret", "new", "bo@example.com");
    const welcome = token();
    vi.spyOn(Date, "now").mockReturnValue(now + 24 * 3600_000);
    expect(await world.verifyEmail(welcome)).toEqual(LINK_ERROR);
    await verified(); await world.requestPasswordReset("Ana", "ana@example.com");
    const reset = token();
    vi.spyOn(Date, "now").mockReturnValue(now + 24 * 3600_000 + 30 * 60_000);
    expect(await world.resetPassword(reset, "replacement")).toEqual(LINK_ERROR);
  });

  it("resets through a renamed character, revokes sessions, and accepts a link only once under concurrency", async () => {
    const { world, area, token, verified, queued, db } = setup();
    const old = await verified();
    world.setLocation("Ana", "camp_square", true);
    expect(world.renameCharacter("p:ana", "Briar").ok).toBe(true);
    await world.requestPasswordReset("Briar", "ana@example.com");
    const reset = token();
    const results = await Promise.all([world.resetPassword(reset, "replacement"), world.resetPassword(reset, "different")]);
    expect(results.filter(r => r.ok)).toHaveLength(1);
    expect(world.resume(old.token!).ok).toBe(false);
    expect(world.socketAuthorized("ana", old.token)).toBe(false);
    expect(world.socketAuthorized("ana")).toBe(false);
    expect(area.disconnectAccount).toHaveBeenCalledWith("ana");
    expect(queued()).toHaveLength(0);
    expect(db.prepare("SELECT * FROM account_links").all()).toHaveLength(0);
    expect((await world.login("Briar", "secret", "existing")).ok).toBe(false);
    const fresh = await world.login("Briar", results[0]!.ok ? "replacement" : "different", "existing");
    expect(fresh.ok).toBe(true);
    expect(world.socketAuthorized("ana", fresh.token)).toBe(true);
  });

  it("keeps rate limits across object restarts and doesn't replace a link when throttled", async () => {
    const { world, verified, token, db, ctx, env } = setup();
    await verified();
    for (let n = 0; n < 3; n++) await world.requestPasswordReset("Ana", "ana@example.com");
    const before = token();
    const reloaded = new WorldDO(ctx, env);
    expect(await reloaded.requestPasswordReset("Ana", "ana@example.com")).toEqual(RESET_RESPONSE);
    expect(token()).toBe(before);
    for (let n = 0; n < 10; n++) expect(await world.authLimit("127.0.0.2", "recovery")).toBe(true);
    expect(await reloaded.authLimit("127.0.0.2", "recovery")).toBe(false);
    expect(JSON.stringify(db.prepare("SELECT * FROM auth_limits").all())).not.toContain("127.0.0.2");
  });

  it("closes only the affected account's game sockets", () => {
    const { ctx, env } = setup();
    const a = { deserializeAttachment: () => ({ name: "ana" }), close: vi.fn() };
    const b = { deserializeAttachment: () => ({ name: "bo" }), close: vi.fn() };
    Object.assign(ctx, { getWebSockets: () => [a, b] });
    new AreaDO(ctx, env).disconnectAccount("ana");
    expect(a.close).toHaveBeenCalledWith(4003, expect.any(String)); expect(b.close).not.toHaveBeenCalled();
  });
});

describe("Resend delivery", () => {
  it("retries durable messages with the same idempotency key and preserves an earlier world alarm", async () => {
    const { world, emails, queued, ctx, db, env } = setup();
    const fetcher = vi.fn().mockResolvedValueOnce(new Response("private provider detail", { status: 503 })).mockResolvedValueOnce(new Response("{}"));
    vi.stubGlobal("fetch", fetcher); vi.spyOn(console, "warn").mockImplementation(() => {});
    await ctx.storage.setAlarm(Date.now() + 1);
    const before = await ctx.storage.getAlarm();
    await world.login("Ana", "secret", "new", "ana@example.com");
    expect(fetcher).not.toHaveBeenCalled();
    expect(await ctx.storage.getAlarm()).toBe(before);
    await emails.flush();
    expect(queued()[0]!.attempts).toBe(1);
    db.prepare("UPDATE email_outbox SET due = ?").run(Date.now() - 1);
    await new AccountEmail(ctx.storage, env).flush();
    expect(queued()).toHaveLength(0);
    expect(fetcher.mock.calls[0]![0]).toBe("https://api.resend.com/emails");
    expect(fetcher.mock.calls[1]![1].headers["Idempotency-Key"]).toBe(fetcher.mock.calls[0]![1].headers["Idempotency-Key"]);
    expect(fetcher.mock.calls[1]![1].body).toBe(fetcher.mock.calls[0]![1].body);
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain("private provider detail");
  });

  it("discards permanent errors and expired queued messages", async () => {
    const { world, emails, queued, db } = setup();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetcher = vi.fn().mockResolvedValue(new Response("denied", { status: 403 })); vi.stubGlobal("fetch", fetcher);
    await world.login("Ana", "secret", "new", "ana@example.com"); await emails.flush();
    expect(queued()).toHaveLength(0);
    await world.resendEmailConfirmation("Ana", "ana@example.com");
    db.prepare("UPDATE email_outbox SET expires = ?").run(Date.now() - 1);
    await emails.flush(); expect(queued()).toHaveLength(0); expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("retries provider throttling and network failures without exposing error content", async () => {
    const { env } = setup(); const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetcher = vi.fn().mockResolvedValueOnce(new Response("secret", { status: 429 })).mockRejectedValueOnce(new Error("secret")); vi.stubGlobal("fetch", fetcher);
    const mail = accountEmail(env, "reset", "Ana", "ana@example.com", "a".repeat(64));
    expect(await sendEmail(env, "same-id", mail)).toBe("retry"); expect(await sendEmail(env, "same-id", mail)).toBe("retry");
    expect(JSON.stringify(warn.mock.calls)).not.toContain("secret");
  });

  it("uses only the configured origin for links, escapes names, and rejects insecure configuration", () => {
    const { env } = setup();
    const mail = accountEmail(env, "welcome", "<Ana & Bo>", "ana@example.com", "a".repeat(64));
    expect(mail.html).toContain("&lt;Ana &amp; Bo&gt;"); expect(mail.text).toContain("https://game.example.com/#verify-email=");
    expect(emailReady({ ...env, PUBLIC_APP_URL: "http://public.example.com" })).toBe(false);
    expect(emailReady({ ...env, PUBLIC_APP_URL: "http://localhost:8787" })).toBe(true);
    expect(emailReady({ ...env, EMAIL_FROM: "bad\nheader" })).toBe(false);
  });
});

describe("account HTTP endpoints", () => {
  it("validates origin, content type, size, and body shape without altering accounts", async () => {
    const { call, db } = setup();
    expect((await call("/api/login", {}, { Origin: "https://evil.example.com" })).status).toBe(403);
    expect((await call("/api/login", {}, { "content-type": "text/plain" })).status).toBe(415);
    expect((await call("/api/login", { name: "a".repeat(33_000) })).status).toBe(413);
    expect((await call("/api/login", null)).status).toBe(400);
    expect((await call("/api/login", { name: {}, password: [] })).status).toBe(400);
    expect(db.prepare("SELECT * FROM accounts").all()).toHaveLength(0);
  });

  it("enrolls, verifies, and resets through the public endpoints without returning recovery tokens", async () => {
    const { call, token, world } = setup();
    const login = await call("/api/login", { name: "Ana", password: "secret", mode: "new", email: "ana@example.com" });
    expect(login.status).toBe(200); expect(login.headers.get("Set-Cookie")).toContain("HttpOnly");
    const session = await login.json() as { token: string };
    expect((await call("/api/email/verify", { token: token() })).status).toBe(200);
    const request = await call("/api/password-reset/request", { name: "Ana", email: "ana@example.com" });
    expect(await request.json()).toEqual(RESET_RESPONSE); expect(request.headers.get("Cache-Control")).toBe("no-store");
    const reset = await call("/api/password-reset/confirm", { token: token(), password: "replacement" });
    expect(reset.status).toBe(200); expect(reset.headers.get("Set-Cookie")).toContain("Max-Age=0");
    expect(world.resume(session.token).ok).toBe(false);
  });
});
