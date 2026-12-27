import { DatabaseSync } from "node:sqlite";
import { describe, expect, it, vi } from "vitest";

vi.mock("cloudflare:workers", () => ({
  DurableObject: class {
    constructor(protected ctx: DurableObjectState, protected env: unknown) {}
  },
}));

import { WorldDO } from "../src/worker/world-do";
import { AreaDO } from "../src/worker/area-do";
import { gameNow } from "../src/worker/shared";
import { withConfig } from "../src/engine/config";
import { initArea, login, newPlayer } from "../src/engine/engine";
import { AreaState } from "../src/engine/state";
import { getArea } from "../src/world/world";
import type { Env } from "../src/worker/shared";

function setup() {
  const db = new DatabaseSync(":memory:");
  const sql = {
    exec(query: string, ...bindings: (string | number | null)[]) {
      let rows: Record<string, unknown>[] = [], rowsWritten = 0;
      if (query.includes(";")) db.exec(query);
      else {
        const stmt = db.prepare(query);
        if (stmt.columns().length) rows = stmt.all(...bindings);
        else rowsWritten = Number(stmt.run(...bindings).changes);
      }
      return { toArray: () => rows, one: () => { if (rows.length !== 1) throw new Error("Expected one row"); return rows[0]; }, rowsWritten, [Symbol.iterator]: () => rows[Symbol.iterator]() };
    },
  };
  const ctx = { waitUntil: vi.fn(), storage: { sql, transactionSync: <T>(fn: () => T): T => {
    db.exec("SAVEPOINT test_transaction");
    try { const result = fn(); db.exec("RELEASE test_transaction"); return result; }
    catch (e) { db.exec("ROLLBACK TO test_transaction; RELEASE test_transaction"); throw e; }
  } } } as unknown as DurableObjectState;
  const area = { deliver: vi.fn(), setGroup: vi.fn(), friendsChanged: vi.fn(), relocate: vi.fn(async () => true) };
  const env = { ADMINS: "Admin", AREA: { idFromName: (n: string) => n, get: () => area } } as unknown as Env;
  const world = new WorldDO(ctx, env);
  return { world, db, ctx, env, area };
}

describe("character account names", () => {
  it("upgrades existing accounts without replacing their sessions or credentials", async () => {
    const { world, ctx, env, db } = setup();
    const session = await world.login("Ana", "secret");
    world.setLocation("Ana", "camp_square", false);
    db.exec("DROP TABLE character_names");
    const upgraded = new WorldDO(ctx, env);
    expect(upgraded.resume(session.token!)).toMatchObject({ ok: true, name: "Ana" });
    expect(upgraded.renameCharacter("p:ana", "Briar").ok).toBe(true);
    expect(await upgraded.login("Briar", "secret")).toMatchObject({ ok: true, name: "Briar" });
  });

  it("retains per-account limits across ordinary and quiet requests after a rename", async () => {
    const { world } = setup();
    await world.login("Ana", "secret");
    expect(world.gmAllow("Ana").ok).toBe(true);
    expect(world.gmAllow("Ana (quiet)").ok).toBe(true);
    world.renameCharacter("p:ana", "Briar");
    expect(world.gmAllow("Briar")).toMatchObject({ ok: false, why: "cooldown" });
    expect(world.gmAllow("Briar (quiet)")).toMatchObject({ ok: false, why: "cooldown" });
  });

  it("renames through an authenticated socket and keeps replies, delivery, saves and transfers on that socket", async () => {
    const { world, ctx, env, db } = setup();
    await world.login("Ana", "secret");
    world.setLocation("Ana", "camp_square", true);
    const messages: { type: string; text?: string; name?: string }[] = [];
    const socket = { deserializeAttachment: () => ({ name: "ana" }), send: (text: string) => messages.push(JSON.parse(text)), close: vi.fn() } as unknown as WebSocket;
    Object.assign(ctx, { getWebSockets: () => [socket], waitUntil: vi.fn() });
    Object.assign(ctx.storage, { getAlarm: async () => null, setAlarm: vi.fn(), deleteAlarm: vi.fn() });
    Object.assign(env, { WORLD: { idFromName: () => "world", get: () => world } });
    const server = new AreaDO(ctx, env);
    Object.assign(env, { AREA: { idFromName: (name: string) => name, get: () => server } });
    const s = new AreaState(structuredClone(getArea("camp_square")!), withConfig({ minds: { enabled: false } }));
    s.partyBook = undefined;
    const now = gameNow(s.config);
    initArea(s, now);
    const me = newPlayer(s, "Ana", now); login(s, me.id, now);
    me.player!.xp = 570;
    const gearIds = s.contents(me.id).map(e => e.id);
    Object.assign(server, { state: s, buildsAt: Date.now(), weatherAt: Date.now(), flagsAt: Date.now() });
    await server.webSocketMessage(socket, JSON.stringify({ line: "rename Briar" }));
    expect(me.name).toBe("Briar"); expect(me.id).toBe("p:ana");
    expect(me.player!.xp).toBe(570); expect(s.contents(me.id).map(e => e.id)).toEqual(gearIds);
    expect(messages.some(m => m.type === "status" && m.name === "Briar")).toBe(true);
    expect(messages.some(m => m.text?.includes("You are now known as Briar"))).toBe(true);
    expect(socket.close).not.toHaveBeenCalled();
    await server.webSocketMessage(socket, JSON.stringify({ line: "who" }));
    expect(messages.some(m => m.text?.includes("Survivors online") && m.text.includes("Briar"))).toBe(true);
    await server.webSocketMessage(socket, JSON.stringify({ line: "party create Gardeners" }));
    expect(me.player!.group).toBe("gardeners");
    await world.tell("Bo", "Briar", "Hello after the rename");
    expect(messages.some(m => m.text?.includes("Hello after the rename"))).toBe(true);
    await world.sendMail("Bo", "Briar", "Seeds", "Bring seeds.");
    await server.webSocketMessage(socket, JSON.stringify({ line: "mail" }));
    expect(messages.some(m => m.text?.includes("Seeds"))).toBe(true);
    expect(JSON.parse(String(db.prepare("SELECT data FROM entities WHERE id = ?").get("p:ana")!.data))).toMatchObject({ id: "p:ana", name: "Briar" });
    expect(db.prepare("SELECT id FROM entities WHERE id = ?").get("p:briar")).toBeUndefined();
    // Receiving stale possessions from an area that was asleep updates their ownership.
    const dog = structuredClone(s.spawn("feral_dog", { area: s.area.id }, now));
    s.remove(dog.id); dog.npc!.owner = "Ana"; dog.name = "Ana's dog";
    await server.receive(s.area.id, [dog]);
    expect(s.get(dog.id)!.npc!.owner).toBe("Briar");
    // Hibernation reload resolves the new display name to the old persisted entity ID.
    const reloaded = new AreaDO(ctx, env);
    await reloaded.setGroup(s.area.id, "Briar", "travellers");
    expect(JSON.parse(String(db.prepare("SELECT data FROM entities WHERE id = ?").get("p:ana")!.data)).player.group).toBe("travellers");
    // A delayed directory response must not undo a later successful rename.
    const older = world.characterNames();
    world.renameCharacter("p:ana", "Fern");
    let release!: (value: ReturnType<WorldDO["characterNames"]>) => void;
    const delayed = new Promise<ReturnType<WorldDO["characterNames"]>>(resolve => { release = resolve; });
    const spy = vi.spyOn(world, "characterNames").mockImplementationOnce(() => delayed as unknown as ReturnType<WorldDO["characterNames"]>);
    const names = server as unknown as { syncCharacterNames(): Promise<void> };
    const pending = names.syncCharacterNames();
    await names.syncCharacterNames();
    release(older); await pending;
    expect(me.name).toBe("Fern");
    spy.mockRestore();
  });

  it("keeps sessions and the account ID stable while both old and new names authenticate", async () => {
    const { world, db } = setup();
    const first = await world.login("Ana", "secret");
    expect(first.ok).toBe(true);
    world.setLocation("Ana", "camp_square", true);
    expect(world.renameCharacter("p:ana", "Briar")).toEqual({ ok: true, name: "Briar" });
    expect(world.session(first.token!)).toMatchObject({ name: "ana", display: "Briar", area: "camp_square" });
    expect(world.resume(first.token!).name).toBe("Briar");
    for (const name of ["Ana", "BRIAR"]) {
      expect(await world.login(name, "secret")).toMatchObject({ ok: true, name: "Briar", needsRegion: false });
      expect(await world.login(name, "wrong")).toMatchObject({ ok: false });
    }
    expect(db.prepare("SELECT name, display FROM accounts").all()).toEqual([{ name: "ana", display: "Briar" }]);
    expect(world.characterNames().identities).toEqual([{ account: "ana", display: "Briar", aliases: ["ana", "briar"] }]);
  });

  it("rejects collisions, malformed names, unknown players, and reserved admin names atomically", async () => {
    const { world } = setup();
    await world.login("Ana", "secret"); await world.login("Bo", "secret");
    for (const name of ["BO", "Bó", "Admin", "A", "Old Tom", "<script>", "abcdefghijklmnopqrstuvwxy"]) {
      expect(world.renameCharacter("p:ana", name).ok, name).toBe(false);
    }
    expect(world.renameCharacter("p:missing", "Briar").ok).toBe(false);
    expect(world.characterNames().identities).toEqual([]);
    expect(world.renameCharacter("p:ana", "Briar").ok).toBe(true);
    expect(world.renameCharacter("p:bo", "Ana")).toMatchObject({ ok: false });
    expect(world.renameCharacter("p:ana", "Fern").ok).toBe(true);
    expect(world.renameCharacter("p:bo", "Briar")).toMatchObject({ ok: false });
    expect(world.renameCharacter("p:ana", "Ana").ok).toBe(true);
    expect(world.characterNames().identities[0]!.aliases).toEqual(["ana", "briar", "fern"]);
  });

  it("routes mail, tells, locations, and party membership through the stable account", async () => {
    const { world, area } = setup();
    const ana = await world.login("Ana", "secret"); await world.login("Bo", "secret");
    world.setLocation("Ana", "camp_square", true); world.setLocation("Bo", "camp_bunker", true);
    await world.party("Ana", "create Gardeners");
    await world.party("Ana", "invite Bo");
    await world.party("Bo", "accept");
    await world.sendMail("Bo", "Ana", "Seeds", "Meet me at the garden.");
    world.renameCharacter("p:ana", "Briar");
    expect(world.partyIdOf("Briar")).toBe(world.partyIdOf("Ana"));
    expect(world.resume(ana.token!).party).toMatchObject({ name: "Gardeners", mates: [{ name: "Bo" }] });
    expect(world.listMail("Briar")).toContain("Seeds");
    expect(world.readMail("Briar", 1)).toContain("Meet me at the garden.");
    await world.sendMail("Bo", "Briar", "Tools", "Bring a trowel.");
    expect(world.unreadCount("Ana")).toBe(1);
    expect(await world.tell("Bo", "Briar", "Hello")).toContain("You tell Briar");
    expect(area.deliver).toHaveBeenCalledWith(["ana"], 'Bo tells you, "Hello"', { by: "Bo", rooms: [] });
    world.setLocation("Briar", "camp_bunker", false);
    expect(world.session(ana.token!)!.area).toBe("camp_bunker");
    expect(await world.joinMember(ana.token!, "Bo")).toMatchObject({ ok: true });
    expect(world.deleteMail("Briar", 2)).toBe("Deleted.");
  });

  it("updates pending party invitations and persistent base/PvP ownership", async () => {
    const { world, db } = setup();
    await world.login("Ana", "secret"); await world.login("Bo", "secret");
    await world.party("Bo", "create Travellers"); await world.party("Bo", "invite Ana");
    world.setFlag("base:of:ana", "garden"); world.setFlag("pvp:ana", true);
    world.setFlag("base:garden", JSON.stringify({ id: "garden", owner: "Ana", allow: ["bo"], name: "Ana's garden" }));
    world.renameCharacter("p:ana", "Briar");
    await world.party("Briar", "accept");
    const party = JSON.parse(String(db.prepare("SELECT data FROM parties").get()!.data));
    expect(party.members).toEqual(["Bo", "Briar"]);
    expect(party.invites).toEqual({});
    const flags = world.flags();
    expect(flags["base:of:ana"]).toBeUndefined();
    expect(flags["base:of:briar"]).toBe("garden");
    expect(flags["pvp:briar"]).toBe(true);
    expect(JSON.parse(String(flags["base:garden"]))).toMatchObject({ owner: "Briar", name: "Ana's garden" });
    // An in-flight update from an area using the former name is normalized too.
    world.setFlag("pvp:ana", false);
    expect(world.flags()["pvp:briar"]).toBe(false);
    expect(world.flags()["pvp:ana"]).toBeUndefined();
  });
});
