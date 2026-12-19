// Worker entry: a tiny JSON API for login and region choice, and the
// WebSocket endpoint that routes each player to the Durable Object of the area
// they're standing in. Static files (the web terminal) come from /public.

import { areaStub, setup, worldStub, type Env } from "./shared";

export { AreaDO } from "./area-do";
export { WorldDO } from "./world-do";

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
}

async function body(req: Request): Promise<Record<string, string>> {
  try {
    return (await req.json()) as Record<string, string>;
  } catch {
    return {};
  }
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    setup(env);
    const url = new URL(req.url);
    const world = worldStub(env);

    if (url.pathname === "/api/login" && req.method === "POST") {
      const b = await body(req);
      const res = await world.login(String(b.name ?? ""), String(b.password ?? ""));
      return json(res, res.ok ? 200 : 400);
    }
    if (url.pathname === "/api/regions") {
      return json(await world.regions());
    }
    if (url.pathname === "/api/region" && req.method === "POST") {
      const b = await body(req);
      const res = await world.chooseRegion(String(b.token ?? ""), String(b.region ?? ""));
      return json(res, res.ok ? 200 : 400);
    }
    if (url.pathname === "/ws") {
      if (req.headers.get("Upgrade") !== "websocket") return new Response("Expected WebSocket", { status: 426 });
      const token = url.searchParams.get("token") ?? "";
      const session = await world.session(token);
      if (!session) return new Response("Not logged in, or no region chosen", { status: 401 });
      const headers = new Headers(req.headers);
      headers.set("X-Area", session.area);
      headers.set("X-Player", session.name);
      headers.set("X-Display", session.display);
      return areaStub(env, session.area).fetch(new Request(req.url, { headers }));
    }
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
