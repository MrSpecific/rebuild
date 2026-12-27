import { DatabaseSync } from "node:sqlite";
import { describe, expect, it, vi } from "vitest";

vi.mock("cloudflare:workers", () => ({
  DurableObject: class {
    constructor(protected ctx: DurableObjectState, protected env: unknown) {}
  },
}));

import { WorldDO } from "../src/worker/world-do";
import type { Env } from "../src/worker/shared";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { visitFriend } from "../src/engine/commands";
import { AreaState } from "../src/engine/state";
import { ZONES, getArea } from "../src/world/world";
// @ts-expect-error browser module
import { ago, summary } from "../public/friends.js";

const NOW = 1000 * HOUR;

async function world(...names: string[]) {
  const db = new DatabaseSync(":memory:");
  const sql = {
    exec(query: string, ...bindings: (string | number | null)[]) {
      let rows: Record<string, unknown>[] = [];
      if (query.includes(";")) db.exec(query);
      else {
        const stmt = db.prepare(query);
        if (stmt.columns().length) rows = stmt.all(...bindings);
        else stmt.run(...bindings);
      }
      return { toArray: () => rows, one: () => rows[0], [Symbol.iterator]: () => rows[Symbol.iterator]() };
    },
  };
  const area = { deliver: vi.fn(async (_names: string[], _text: string) => {}), setGroup: vi.fn(async () => {}), friendsChanged: vi.fn(async (_views: Record<string, unknown>) => {}) };
  const ctx = { waitUntil: vi.fn(), storage: { sql, transactionSync: <T>(fn: () => T): T => fn() } } as unknown as DurableObjectState;
  const w = new WorldDO(ctx, { ADMINS: "", AREA: { idFromName: (n: string) => n, get: () => area } } as unknown as Env);
  for (const n of names) { await w.login(n, "secret"); w.setLocation(n, "camp_square", true); }
  area.deliver.mockClear();
  const said = () => area.deliver.mock.calls.map(([to, text]) => `${to.join()}: ${text}`).join("\n");
  return { w, area, said };
}
async function friends(...names: string[]) {
  const x = await world(...names);
  x.w.friend("ana", "bo"); x.w.friend("bo", "accept ana");
  x.area.deliver.mockClear(); x.area.friendsChanged.mockClear();
  return x;
}

describe("friends", () => {
  it.each([["Bo", "decline"], ["Ana", "kick Bo"], ["Ana", "disband"], ["Ana", "leave"], ["Bo", "accept"]])("updates pending party invitations after %s runs %s", async (actor, command) => {
    const { w, area } = await friends("Ana", "Bo");
    await w.party("Ana", "create Campers");
    area.friendsChanged.mockClear();
    await w.party("Ana", "invite Bo");
    expect(w.friendsOf("ana").people[0]!.partyInvite).toMatchObject({ by: "Ana", expiresAt: expect.any(Number) });
    expect(area.friendsChanged).toHaveBeenLastCalledWith(expect.objectContaining({ ana: expect.objectContaining({ people: expect.arrayContaining([expect.objectContaining({ partyInvite: expect.objectContaining({ by: "Ana" }) })]) }) }));
    area.friendsChanged.mockClear();
    await w.party(actor!, command!);
    expect(w.friendsOf("ana").people[0]!.partyInvite).toBeUndefined();
    const news = area.friendsChanged.mock.calls.at(-1)![0] as Record<string, { people: { partyInvite?: unknown; party?: boolean }[] }>;
    expect(news.ana!.people[0]!.partyInvite).toBeUndefined();
    if (command === "accept") expect(news.ana!.people[0]!.party).toBe(true);
  });

  it("shares invitations sent by other party members and clears them for everyone on decline", async () => {
    const { w, area } = await friends("Ana", "Bo", "Cy");
    await w.party("Ana", "invite Cy"); await w.party("Cy", "accept");
    await w.party("Cy", "invite Bo");
    expect(w.friendsOf("ana").people.find(p => p.name === "Bo")!.partyInvite?.by).toBe("Cy");
    area.friendsChanged.mockClear();
    await w.party("Bo", "decline");
    expect(area.friendsChanged).toHaveBeenLastCalledWith(expect.objectContaining({ ana: expect.anything(), cy: expect.anything() }));
    expect(w.friendsOf("ana").people.find(p => p.name === "Bo")!.partyInvite).toBeUndefined();
  });

  it("omits expired invitations even before a party command cleans up the saved book", async () => {
    const { w } = await friends("Ana", "Bo");
    const clock = vi.spyOn(Date, "now");
    try {
      clock.mockReturnValue(NOW);
      await w.party("Ana", "invite Bo");
      const until = w.friendsOf("ana").people[0]!.partyInvite!.expiresAt;
      clock.mockReturnValue(until + 1);
      expect(w.friendsOf("ana").people[0]!.partyInvite).toBeUndefined();
      await w.party("Ana", "invite Bo");
      expect(w.friendsOf("ana").people[0]!.partyInvite!.expiresAt).toBeGreaterThan(until);
    } finally { clock.mockRestore(); }
  });

  it("takes both to agree, and shows nothing until then", async () => {
    const { w, said } = await world("Ana", "Bo");
    expect(w.friend("ana", "bo")).toContain("You ask Bo");
    expect(said()).toContain("Bo: Ana wants to be friends");
    expect(w.friendsOf("bo")).toMatchObject({ people: [], asking: ["Ana"] });
    expect(w.findFriend("ana", "bo")).toMatchObject({ ok: false, stranger: true });
    expect(w.friend("bo", "accept")).toContain("friends now");
    expect(w.friendsOf("ana").people).toMatchObject([{ name: "Bo", online: true, here: true }]);
    expect(w.findFriend("ana", "Bo")).toMatchObject({ ok: true, area: "camp_square" });
  });

  it("asking someone who's asked you is a yes", async () => {
    const { w } = await world("Ana", "Bo");
    w.friend("ana", "add bo");
    expect(w.friend("bo", "ana")).toContain("friends now");
  });

  it("keeps a refusal quiet, and it can't be got round by asking again", async () => {
    const { w, area } = await world("Ana", "Bo");
    w.friend("ana", "bo"); w.friend("bo", "decline ana");
    area.deliver.mockClear();
    expect(w.friendsOf("ana").asked).toEqual(["Bo"]);
    expect(w.friend("ana", "bo")).toContain("up to them");
    expect(w.friend("ana", "cancel bo")).toContain("take back");
    expect(w.friendsOf("ana").asked).toEqual([]);
    expect(w.friend("ana", "bo")).toContain("You ask Bo");
    expect(area.deliver).not.toHaveBeenCalled();
    expect(w.friendsOf("bo").asking).toEqual([]);
    // But Bo may change their mind.
    expect(w.friend("bo", "ana")).toContain("You ask Ana");
  });

  it("stops showing where someone is once either ends it", async () => {
    const { w } = await friends("Ana", "Bo");
    w.friend("bo", "remove ana");
    expect(w.friendsOf("ana").people).toEqual([]);
    expect(w.findFriend("ana", "bo").ok).toBe(false);
  });

  it("'who' says where only friends and party are", async () => {
    const { w } = await friends("Ana", "Bo", "Cy");
    const place = getArea("camp_square")!.name;
    const line = (n: string) => w.who("Ana").split("\n").find((l) => l.includes(n))!;
    expect(line("Bo")).toContain(place);
    expect(line("Cy")).not.toContain(place);
  });

  it("tells friends when someone comes, moves and goes, and nobody else", async () => {
    vi.useFakeTimers({ now: Date.now() });
    try {
      const { w, area, said } = await friends("Ana", "Bo", "Cy");
      w.setLocation("bo", "river_landing", true);
      expect(area.friendsChanged.mock.calls.flatMap(([v]) => Object.keys(v))).toEqual(["ana"]);
      area.friendsChanged.mockClear();
      w.setLocation("bo", "river_landing", true); // nothing changed
      expect(area.friendsChanged).not.toHaveBeenCalled();
      // A dropped connection isn't news.
      w.setLocation("bo", "river_landing", false);
      vi.advanceTimersByTime(MINUTE);
      w.setLocation("bo", "river_landing", true);
      expect(said()).toBe("");
      w.setLocation("bo", "river_landing", false);
      expect(w.friendsOf("ana").people[0]).toEqual({ name: "Bo", online: false, since: Date.now() });
      vi.advanceTimersByTime(HOUR);
      w.setLocation("bo", "camp_square", false); // moved in their sleep: still away since then
      w.setLocation("bo", "camp_square", true);
      expect(said()).toMatch(/^Ana: .*Bo is online/);
    } finally { vi.useRealTimers(); }
  });

  it("lists your party too, and survives a rename", async () => {
    const { w } = await friends("Ana", "Bo", "Cy");
    await w.party("Ana", "invite cy"); await w.party("Cy", "accept");
    w.renameCharacter("p:bo", "Briar");
    expect(w.friendsOf("ana").people).toMatchObject([{ name: "Briar" }, { name: "Cy", party: true, partyOnly: true }]);
    expect(w.findFriend("ana", "cy").ok).toBe(true);
    expect(w.findFriend("ana", "bo")).toMatchObject({ ok: true, name: "Briar" });
  });
});

describe("travelling to a friend", () => {
  function area(id = "camp_square") {
    const s = new AreaState(getArea(id)!, withConfig({ minds: { enabled: false } }));
    s.zones = ZONES;
    initArea(s, NOW);
    const me = newPlayer(s, "Ana", NOW);
    login(s, me.id, NOW);
    return { s, me };
  }
  const bo = { name: "Bo", area: "river_landing", place: "River Landing" };
  const text = (o: { messages: { text: string }[] }) => o.messages.map((m) => m.text).join("\n");

  it("asks the world who that is, by 'visit' or 'travel'", () => {
    const { s, me } = area();
    expect(handle(s, me.id, "visit bo", { now: NOW, realNow: 0 }).host).toContainEqual({ type: "visit", player: me.id, to: "bo" });
    expect(handle(s, me.id, "travel to bo", { now: NOW, realNow: 0 }).host).toContainEqual(expect.objectContaining({ type: "visit", to: "bo", miss: expect.stringContaining("No region") }));
    expect(handle(s, me.id, "unfriend bo", { now: NOW, realNow: 0 }).host).toContainEqual({ type: "friend", player: me.id, args: "remove bo" });
  });

  it("goes right to them, sharing one allowance with travel between regions", () => {
    const { s, me } = area();
    const o = visitFriend(s, me, bo, { now: NOW, realNow: 0 });
    expect(o.transfers).toEqual([{ entity: me.id, to: "river_landing" }]);
    expect(me.needs!.energy).toBeLessThan(80);
    // The room isn't told where they went.
    expect(text({ messages: o.messages.filter((m) => m.to === "room") })).not.toMatch(/Bo|River/);
    expect(text(handle(s, me.id, "travel riverside", { now: NOW, realNow: 10 * MINUTE }))).toMatch(/again in 20 minute/);
    expect(visitFriend(s, me, bo, { now: NOW, realNow: 10 * MINUTE }).transfers).toEqual([]);
  });

  it("costs nothing when they're here, and doesn't get you into a stranger's base", () => {
    const { s, me } = area();
    expect(text(visitFriend(s, me, { ...bo, area: "camp_square" }, { now: NOW, realNow: 0 }))).toContain("right here");
    const base = { id: "river_landing", name: "Fort", owner: "Cy", since: 0, rooms: ["river_landing"], allow: [] as string[] };
    s.worldFlags = { "base:room:river_landing": "river_landing", "base:river_landing": JSON.stringify(base) };
    expect(text(visitFriend(s, me, bo, { now: NOW, realNow: 0 }))).toContain("Cy's base");
    expect(me.player!.lastTravelAt).toBeUndefined();
    s.worldFlags["base:river_landing"] = JSON.stringify({ ...base, allow: ["ana"] });
    expect(visitFriend(s, me, bo, { now: NOW, realNow: 0 }).transfers).toHaveLength(1);
  });
});

describe("the Friends panel", () => {
  it("counts who's online and says how long others have been away", () => {
    expect(summary({ people: [{ name: "Bo", online: true }, { name: "Cy", online: false }], asking: ["Di"] })).toEqual({ online: 1, asking: 1, title: "Online: Bo. Di wants to be friends" });
    expect([ago(0, 30_000), ago(0, 5 * MINUTE), ago(0, 3 * HOUR), ago(0, 72 * HOUR)]).toEqual(["just now", "5m ago", "3h ago", "3d ago"]);
  });
});
