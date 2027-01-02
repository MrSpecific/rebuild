// Worker entry: a tiny JSON API for login and region choice, and the
// WebSocket endpoint that routes each player to the Durable Object of the area
// they're standing in. Static files (the web terminal) come from /public.

import { areaStub, worldStub, type Env } from "./shared";
import { steady } from "./steady";
import { SESSION_DAYS } from "./world-do";
import { emailReady } from "./email";
import { adminHttp } from "./admin-http";

export { AreaDO } from "./area-do";
export { WorldDO } from "./world-do";

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", ...headers } });
}

const COOKIE = "rb_session";

/** The login cookie: this host only, not readable by scripts, Secure on https, 30 days. */
function sessionCookie(url: URL, token: string, maxAge = SESSION_DAYS * 86_400): string {
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${url.protocol === "https:" ? "; Secure" : ""}`;
}

function cookieToken(req: Request): string {
  const m = /(?:^|;\s*)rb_session=([A-Za-z0-9]+)/.exec(req.headers.get("Cookie") ?? "");
  return m?.[1] ?? "";
}

async function body(req: Request): Promise<Record<string, string>> {
  try {
    const value: unknown = await req.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([, v]) => typeof v === "string"));
  } catch {
    return {};
  }
}

// This only passes things on. The world is built in the Durable Objects, not here: the Free plan allows 10 ms of work a request.
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const world = worldStub(env);
    if (url.pathname.startsWith("/api/admin/")) return adminHttp(req, env, cookieToken(req));

    const accountAction = ({ "/api/login": "login", "/api/password-reset/request": "recovery", "/api/password-reset/confirm": "reset", "/api/email/verify": "verify", "/api/email/resend": "recovery" } as Record<string, string>)[url.pathname];
    if (accountAction && req.method === "POST") {
      const origin = req.headers.get("Origin");
      if (origin && origin !== url.origin) return json({ ok: false, error: "Please use the sign-in page on this site." }, 403);
      if (req.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") return json({ ok: false, error: "Expected JSON." }, 415);
      // Bound bytes as they arrive, including requests without Content-Length.
      const reader = req.body?.getReader(), chunks: Uint8Array[] = [];
      let size = 0;
      if (reader) while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 32_768) { await reader.cancel(); return json({ ok: false, error: "That request is too large." }, 413); }
        chunks.push(value);
      }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      req = new Request(req.url, { method: req.method, headers: req.headers, body: bytes });
      if (!await world.authLimit(req.headers.get("CF-Connecting-IP") || "local", accountAction)) return json({ ok: false, error: "Too many attempts. Please try again in an hour." }, 429);
    }

    if (url.pathname === "/api/email-status" && req.method === "GET") return json({ enabled: emailReady(env) });
    if (accountAction && accountAction !== "login" && req.method === "POST") {
      const b = await body(req);
      const res = url.pathname === "/api/password-reset/request" ? await world.requestPasswordReset(b.name ?? "", b.email ?? "")
        : url.pathname === "/api/password-reset/confirm" ? await world.resetPassword(b.token ?? "", b.password ?? "")
        : url.pathname === "/api/email/verify" ? await world.verifyEmail(b.token ?? "")
        : await world.resendEmailConfirmation(b.name ?? "", b.email ?? "");
      return json(res, res.ok ? 200 : 400, res.ok && accountAction === "reset" ? { "Set-Cookie": sessionCookie(url, "", 0) } : {});
    }

    if (url.pathname === "/api/login" && req.method === "POST") {
      const b = await body(req);
      const res = await world.login(String(b.name ?? ""), String(b.password ?? ""), b.mode === "new" || b.mode === "existing" ? b.mode : undefined, b.email ?? "");
      return json(res, res.ok ? 200 : 400, res.ok && res.token ? { "Set-Cookie": sessionCookie(url, res.token) } : {});
    }
    if (url.pathname === "/api/resume") {
      const token = cookieToken(req);
      const res = token ? await world.resume(token) : { ok: false, error: "Not logged in." };
      // Renew the cookie on every visit; clear a dead one.
      return json(res, 200, { "Set-Cookie": res.ok ? sessionCookie(url, token) : sessionCookie(url, "", 0) });
    }
    if (url.pathname === "/api/logout" && req.method === "POST") {
      const token = cookieToken(req);
      if (token) await world.logout(token);
      return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(url, "", 0) });
    }
    if (url.pathname === "/api/join" && req.method === "POST") {
      // Start next to a party member (offered on the login screen).
      const b = await body(req);
      const token = String(b.token || cookieToken(req) || "");
      const res = token ? await world.joinMember(token, String(b.member ?? "")) : { ok: false, error: "Not logged in." };
      return json(res, res.ok ? 200 : 400);
    }
    if (url.pathname === "/api/regions") {
      return json(await world.regions());
    }
    if (url.pathname === "/api/region" && req.method === "POST") {
      const b = await body(req);
      const res = await world.chooseRegion(String(b.token || cookieToken(req)), String(b.region ?? ""));
      return json(res, res.ok ? 200 : 400);
    }
    if (url.pathname === "/ws") {
      if (req.headers.get("Upgrade") !== "websocket") return new Response("Expected WebSocket", { status: 426 });
      // Only this site's pages may open a game socket with the login cookie.
      const origin = req.headers.get("Origin");
      if (origin && new URL(origin).host !== url.host) return new Response("Wrong origin", { status: 403 });
      const token = url.searchParams.get("token") || cookieToken(req);
      const session = await steady(() => worldStub(env).session(token));
      if (!session) return new Response("Not logged in, or no region chosen", { status: 401 });
      const headers = new Headers(req.headers);
      headers.set("X-Area", session.area);
      headers.set("X-Player", session.name);
      headers.set("X-Session", token);
      headers.set("X-Display", encodeURIComponent(session.display)); // headers are ASCII, names needn't be
      return areaStub(env, session.area).fetch(new Request(req.url, { headers }));
    }
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
