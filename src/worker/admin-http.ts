import { worldStub, type Env } from "./shared";

const response = (data: unknown, status = 200) => Response.json(data, { status, headers: {
  "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff",
} });

/** Cookie-authenticated, same-origin administration; every RPC also checks the allowlist. */
export async function adminHttp(req: Request, env: Env, token: string): Promise<Response> {
  const url = new URL(req.url), world = worldStub(env);
  const origin = req.headers.get("Origin");
  if (origin && origin !== url.origin || req.headers.get("Sec-Fetch-Site") === "cross-site") return response({ error: "Use the admin page on this site." }, 403);
  if (req.method !== "GET" && req.method !== "POST") return response({ error: "Method not allowed." }, 405);
  try {
    const viewer = token ? await world.adminSession(token) : null;
    if (!viewer) return response({ error: "Sign in to continue." }, 401);
    if (!viewer.admin) return response({ error: `Signed in as ${viewer.display} (account: ${viewer.account}), but this account is not an administrator. Ask the server owner to check admin access for this account.` }, 403);
    if (url.pathname === "/api/admin/session" && req.method === "GET") return response({ viewer });
    if (url.pathname === "/api/admin/players" && req.method === "GET") return response(await world.adminPlayers(token, url.searchParams.get("q") ?? "", url.searchParams.get("filter") ?? "all", url.searchParams.get("after") ?? ""));
    if (url.pathname === "/api/admin/player" && req.method === "GET") {
      const result = await world.adminPlayer(token, url.searchParams.get("account") ?? "");
      return result ? response(result) : response({ error: "No such player." }, 404);
    }
    if (url.pathname === "/api/admin/feed" && req.method === "GET") {
      const raw = url.searchParams.get("cursor") ?? "{}";
      if (raw.length > 12_000) return response({ error: "Feed cursor too large." }, 400);
      let cursor: Record<string, number>;
      try {
        const input: unknown = JSON.parse(raw);
        if (!input || Array.isArray(input) || typeof input !== "object" || Object.keys(input).length > 64) throw new Error();
        cursor = Object.fromEntries(Object.entries(input).filter(([key, value]) => key.length <= 160 && typeof value === "number" && Number.isSafeInteger(value) && value >= 0));
      } catch { return response({ error: "Invalid feed cursor." }, 400); }
      return response(await world.adminFeed(token, cursor, url.searchParams.get("account") ?? ""));
    }
    if (url.pathname === "/api/admin/ban" && req.method === "POST") {
      if (req.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") return response({ error: "Expected JSON." }, 415);
      const reader = req.body?.getReader();
      let bytes = 0, text = "";
      const decoder = new TextDecoder();
      if (reader) while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > 4096) { await reader.cancel(); return response({ error: "Request too large." }, 413); }
        text += decoder.decode(value, { stream: true });
      }
      text += decoder.decode();
      let b: Record<string, unknown>;
      try { b = JSON.parse(text); if (!b || typeof b !== "object" || Array.isArray(b)) throw new Error(); }
      catch { return response({ error: "Invalid JSON." }, 400); }
      if (typeof b.account !== "string" || typeof b.reason !== "string" || !["ban", "unban"].includes(String(b.action)) ||
        b.action === "ban" && b.hours !== null && typeof b.hours !== "number") return response({ error: "Choose a player, action, reason, and duration." }, 400);
      const result = await world.adminBan(token, b.account, b.reason, b.action === "unban" ? null : b.hours as number | null, b.action === "unban");
      return response(result, result.ok ? 200 : 400);
    }
    return response({ error: "Unknown admin endpoint." }, 404);
  } catch (error) {
    if (error instanceof Error && error.message === "Admin access required.") return response({ error: "Admin access required. Sign in again." }, 403);
    console.error("admin request failed", error);
    return response({ error: "Administration is temporarily unavailable. Try again shortly." }, 503);
  }
}
