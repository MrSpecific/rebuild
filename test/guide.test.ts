import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("cloudflare:workers", () => ({ DurableObject: class { constructor(public ctx: unknown, public env: unknown) {} } }));
import { DatabaseSync } from "node:sqlite";
import { findRoute, setWorldLookup } from "../src/engine/bookmarks";
import { exitsView } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { guideHint, seeOff, takeGuide } from "../src/engine/guide";
import { plain } from "../src/engine/markup";
import { moveNpc } from "../src/engine/minds";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { AreaDO } from "../src/worker/area-do";
import { gameNow, type Env } from "../src/worker/shared";
import { WorldDO } from "../src/worker/world-do";
import { ZONES, allAreas, getArea, neighbourNames } from "../src/world/world";
import { mapView } from "../src/world/map";

setWorldLookup(getArea);
const T0 = 1_000 * HOUR;
const HERE = "camp_square";

function room(id = HERE) {
  const s = new AreaState(getArea(id)!, withConfig({ combat: { npcAggroRoll: 99 } }), mulberry32(3));
  s.zones = ZONES;
  s.neighbourNames = neighbourNames(s.area);
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  return s;
}
function player(s: AreaState, name: string): Entity {
  const p = newPlayer(s, name, T0);
  login(s, p.id, T0);
  return p;
}
const go = (s: AreaState, p: Entity, line: string) => handle(s, p.id, line, { now: T0, realNow: T0 });
const marked = (s: AreaState, p: Entity, key: "next" | "lead") => exitsView(s, p).filter((x) => x[key]).map((x) => ({ dir: x.dir, ...x[key] }));
const heading = (area: string) => ({ area, label: getArea(area)!.name });
/** Two places a few steps off that start different ways. */
const [FAR, OTHER] = (() => {
  const ways = new Map<string, string>();
  for (const id of ["river_landing", "chapel", "pump_yard", "main_street", "camp_bunker"]) {
    const r = findRoute(HERE, id);
    if (r?.length && !ways.has(r[0]!.dir)) ways.set(r[0]!.dir, id);
  }
  return [...ways.values()] as [string, string];
})();
const first = (to: string, from = HERE) => findRoute(from, to)![0]!.dir;

describe("the way to go, on the direction buttons", () => {
  let s: AreaState, ana: Entity, bo: Entity;
  beforeEach(() => { s = room(); ana = player(s, "Ana"); bo = player(s, "Bo"); });

  it("marks the next step to your destination until you stop", () => {
    expect(marked(s, ana, "next")).toEqual([]);
    const out = go(s, ana, `navigate ${FAR}`);
    expect(out.host).toContainEqual({ type: "heading", player: ana.id });
    go(s, ana, "look"); go(s, ana, "search");
    expect(marked(s, ana, "next")).toEqual([{ dir: first(FAR), to: getArea(FAR)!.name }]);
    expect(go(s, ana, "navigate stop").host).toContainEqual({ type: "heading", player: ana.id });
    expect(marked(s, ana, "next")).toEqual([]);
  });

  it("shows a followed friend's destination, on the buttons, the map and in words", () => {
    expect(go(s, bo, "follow ana").host).toContainEqual({ type: "guide", player: bo.id });
    const out = takeGuide(s, bo, { area: HERE, heading: heading(FAR) });
    expect(plain(out.messages[0]!.text)).toContain(`Ana is heading for ${getArea(FAR)!.name}: `);
    expect(marked(s, bo, "next")).toEqual([{ dir: first(FAR), to: getArea(FAR)!.name, who: "Ana" }]);
    expect(marked(s, bo, "lead")).toEqual([]);
    expect(plain(guideHint(s, bo)!)).toContain(`${getArea(FAR)!.name}, with Ana: next, ${first(FAR)}`);
    expect(mapView({ get: getArea, zones: ZONES, all: allAreas }, bo, HERE).heading).toBeTruthy();
    expect(takeGuide(s, bo, { area: HERE, heading: heading(FAR) }).messages).toEqual([]);
    go(s, bo, "unfollow");
    expect(marked(s, bo, "next")).toEqual([]);
  });

  it("keeps your own destination first, with theirs beside it", () => {
    go(s, bo, "follow ana");
    takeGuide(s, bo, { area: HERE, heading: heading(OTHER) });
    go(s, bo, `navigate ${FAR}`);
    expect(marked(s, bo, "next")).toEqual([{ dir: first(FAR), to: getArea(FAR)!.name }]);
    expect(marked(s, bo, "lead")).toEqual([{ dir: first(OTHER), who: "Ana", to: getArea(OTHER)!.name }]);
  });

  it("left behind, points after them: where a friend is now, or the way a stranger went", () => {
    go(s, bo, "follow ana");
    bo.needs!.energy = 0;
    const dir = first(OTHER);
    const out = go(s, ana, dir);
    expect(out.transfers.map((t) => t.entity)).toEqual([ana.id]);
    s.extract(ana.id);
    expect(marked(s, bo, "lead")).toEqual([{ dir, who: "Ana" }]);
    takeGuide(s, bo, { area: FAR });
    expect(marked(s, bo, "lead")).toEqual([{ dir: first(FAR), who: "Ana" }]);
  });

  it("points after an NPC you couldn't keep up with, and not one you didn't see go", () => {
    const npc = s.spawn("scavenger", { area: HERE }, T0);
    go(s, bo, `follow ${npc.keywords[0]}`);
    expect(bo.player!.followingNpc).toBe(npc.id);
    bo.needs!.energy = 0;
    const exit = s.area.exits.find((x) => !x.hidden)!;
    const out = moveNpc(s, npc, exit, T0, "heads");
    bo.conditions!.unconsciousUntil = T0 + HOUR;
    seeOff(s, out);
    expect(bo.player!.lastSeen).toBeUndefined();
    delete bo.conditions!.unconsciousUntil;
    seeOff(s, out);
    s.extract(npc.id);
    expect(marked(s, bo, "lead")).toEqual([{ dir: exit.dir, who: npc.name }]);
  });
});

describe("passing it on between friends", () => {
  function storage() {
    const db = new DatabaseSync(":memory:");
    const sql = { exec(query: string, ...bindings: (string | number | null)[]) {
      let rows: Record<string, unknown>[] = [];
      if (query.includes(";")) db.exec(query);
      else { const st = db.prepare(query); if (st.columns().length) rows = st.all(...bindings); else st.run(...bindings); }
      return { toArray: () => rows, one: () => rows[0], [Symbol.iterator]: () => rows[Symbol.iterator]() };
    } };
    return { sql, transactionSync: <T>(fn: () => T): T => fn(), getAlarm: async () => null, setAlarm: async () => {}, deleteAlarm: async () => {} };
  }

  it("a friend following sees it as soon as it's picked; a stranger following doesn't", async () => {
    const waiting: Promise<unknown>[] = [];
    const waitUntil = (p: Promise<unknown>) => { waiting.push(p); };
    const env = { ADMINS: "" } as unknown as Env;
    const world = new WorldDO({ storage: storage(), waitUntil } as unknown as DurableObjectState, env);
    const got: Record<string, { type: string; text?: string; exits?: { dir: string; next?: unknown }[]; view?: object }[]> = { ana: [], bo: [], cy: [] };
    const socks = Object.fromEntries(Object.keys(got).map((name) => [name, { deserializeAttachment: () => ({ name }), send: (t: string) => got[name]!.push(JSON.parse(t)), close: () => {} } as unknown as WebSocket]));
    const server = new AreaDO({ storage: storage(), waitUntil, getWebSockets: () => Object.values(socks) } as unknown as DurableObjectState, env);
    Object.assign(env, { WORLD: { idFromName: () => "w", get: () => world }, AREA: { idFromName: (n: string) => n, get: () => server } });
    const s = new AreaState(structuredClone(getArea(HERE)!), withConfig({ minds: { enabled: false } }));
    s.partyBook = undefined;
    const now = gameNow(s.config);
    initArea(s, now);
    Object.assign(server, { state: s, buildsAt: Date.now(), weatherAt: Date.now(), flagsAt: Date.now() });
    for (const n of ["Ana", "Bo", "Cy"]) {
      await world.login(n, "secret"); world.setLocation(n, HERE, true);
      login(s, newPlayer(s, n, now).id, now);
    }
    world.friend("ana", "bo"); world.friend("bo", "accept ana");
    const settle = async () => { while (waiting.length) await waiting.shift(); };
    const say = async (who: string, line: string) => { await server.webSocketMessage(socks[who]!, JSON.stringify({ line })); await settle(); };
    const next = (who: string) => got[who]!.filter((m) => m.type === "status").at(-1)?.exits?.filter((x) => x.next).map((x) => ({ dir: x.dir, ...(x.next as object) })) ?? [];
    await say("bo", "follow ana"); await say("cy", "follow ana");
    await say("ana", `navigate ${FAR}`);
    expect(next("ana")).toEqual([{ dir: first(FAR), to: getArea(FAR)!.name }]);
    expect(next("bo")).toEqual([{ dir: first(FAR), to: getArea(FAR)!.name, who: "Ana" }]);
    expect(got.bo!.filter((m) => m.text?.includes("is heading for"))).toHaveLength(1);
    await say("cy", "look");
    expect(next("cy")).toEqual([]);
    expect(got.cy!.some((m) => m.text?.includes("is heading for"))).toBe(false);
    // Where people are heading isn't in what the Friends panel is sent.
    expect(got.bo!.filter((m) => m.type === "friends").every((m) => !("whereabouts" in m.view!))).toBe(true);
    // Following someone already under way.
    await say("bo", "unfollow");
    expect(next("bo")).toEqual([]);
    await say("bo", "follow ana");
    expect(next("bo")).toMatchObject([{ who: "Ana" }]);
    await say("ana", "navigate stop");
    expect(next("bo")).toEqual([]);
  });
});
