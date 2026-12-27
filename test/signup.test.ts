import { DatabaseSync } from "node:sqlite";
import { describe, expect, it, vi } from "vitest";

vi.mock("cloudflare:workers", () => ({
  DurableObject: class {
    constructor(protected ctx: DurableObjectState, protected env: unknown) {}
  },
}));

import { WorldDO } from "../src/worker/world-do";
import { characterNameProblem, joinNames, normalizeCharacterName, plainName } from "../src/engine/character-names";
import { withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { AreaState } from "../src/engine/state";
import { FIRST_STARTS, ZONES, getArea } from "../src/world/world";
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
  return { world, db, area };
}

describe("names", () => {
  it.each(["Jo", "MrSpecific", "will_99", "O'Brien", "José", "Old Bear", "J.R. Smith", "3Jane", "Anne-Marie d'Arc", "xX_Dan_Xx"])("allows %s", (name) => {
    expect(characterNameProblem(name)).toBeUndefined();
  });

  it("tidies what phones type, and keeps the capitals people chose", () => {
    expect(normalizeCharacterName("  O\u2019Brien ")).toBe("O'Brien");
    expect(normalizeCharacterName("old   bear")).toBe("Old bear");
    expect(normalizeCharacterName("MrSpecific")).toBe("MrSpecific");
    expect(plainName("José Old-Bear")).toBe("jose_old-bear");
  });

  it("starts with the problem", () => {
    expect(characterNameProblem("Ann!")).toMatch(/^Names can't use "!"/);
    expect(characterNameProblem("x".repeat(30))).toMatch(/too long by 6/);
    expect(characterNameProblem("42")).toMatch(/at least one letter/);
    expect(characterNameProblem("me")).toMatch(/something else/);
  });

  it("joins a name with spaces only where a command looks for a person", () => {
    expect(joinNames("give knife to old bear", ["Old Bear"])).toBe("give knife to old_bear");
    expect(joinNames("whisper Old Bear meet Old Bear later", ["Old Bear"])).toBe("whisper old_bear meet Old Bear later");
    expect(joinNames("say Old Bear is here", ["Old Bear"])).toBe("say Old Bear is here");
    expect(joinNames("look old bearskin", ["Old Bear"])).toBe("look old bearskin");
  });
});

describe("playing beside somebody with a space in their name", () => {
  it("whispers, gives, follows and looks by the full name", () => {
    const NOW = 1000 * 3_600_000;
    const s = new AreaState({ id: "garden", name: "Garden", desc: "A quiet garden.", region: "r", outdoor: true, safe: true, exits: [], tags: ["lit"] }, withConfig({ minds: { enabled: false } }));
    initArea(s, NOW);
    const me = newPlayer(s, "Ana", NOW), bear = newPlayer(s, "Old Béar", NOW);
    login(s, me.id, NOW); login(s, bear.id, NOW);
    expect(bear.id).toBe("p:old_bear");
    const run = (line: string) => handle(s, me.id, line, { now: NOW, realNow: NOW });
    const heard = (line: string, id: string) => run(line).messages.filter((m) => m.to?.includes(id)).map((m) => m.text).join("\n");
    expect(heard("whisper Old Béar are you there", bear.id)).toContain('"are you there"');
    expect(heard("whisper old_bear hello", bear.id)).toContain('"hello"');
    expect(heard("give bandage to old béar", me.id)).toContain("You hold out a clean bandage to Old Béar");
    run("follow Old Béar");
    expect(me.player!.following).toBe("Old Béar");
    expect(run("tell Old Béar hi").host).toMatchObject([{ type: "tell", to: "old_bear", text: "hi" }]);
  });
});

describe("signing up", () => {
  it("makes a survivor under the name as typed, with a key safe to use in ids", async () => {
    const { world, db } = setup();
    const res = await world.login("José Old Bear", "secret", "new");
    expect(res).toMatchObject({ ok: true, name: "José Old Bear", needsRegion: true });
    expect(db.prepare("SELECT name FROM accounts").all()).toEqual([{ name: "jose_old_bear" }]);
    world.chooseRegion(res.token!, "oldtown");
    expect(world.session(res.token!)).toMatchObject({ name: "jose_old_bear", display: "José Old Bear" });
    for (const name of ["josé old bear", "Jose Old Bear", "JOSE_OLD_BEAR"]) expect(await world.login(name, "secret", "existing"), name).toMatchObject({ ok: true, needsRegion: false });
  });

  it("says which box is wrong, and doesn't make a new survivor out of a typo", async () => {
    const { world, db } = setup();
    await world.login("Ana", "secret", "new");
    expect(await world.login("Anna", "secret", "existing")).toMatchObject({ ok: false, field: "name", why: "unknown" });
    expect(await world.login("Ana", "other", "existing")).toMatchObject({ ok: false, field: "password" });
    expect(await world.login("Aná", "other", "new")).toMatchObject({ ok: false, field: "name", why: "taken" });
    expect(await world.login("Ana", "secret", "new")).toMatchObject({ ok: true });
    expect(await world.login("Bo", "abc", "new")).toMatchObject({ ok: false, field: "password" });
    expect(await world.login("Old Tom", "secret", "new")).toMatchObject({ ok: false, field: "name" });
    expect(db.prepare("SELECT name FROM accounts").all()).toEqual([{ name: "ana" }]);
  });

  it("takes very long passwords, to the last character", async () => {
    const { world } = setup(), long = "correct horse battery staple ".repeat(100);
    expect((await world.login("Ana", `${long}a`, "new")).ok).toBe(true);
    expect((await world.login("Ana", `${long}a`, "existing")).ok).toBe(true);
    expect((await world.login("Ana", `${long}b`, "existing")).ok).toBe(false);
  });

  it("finds a name with spaces at the front of a tell or a letter", async () => {
    const { world, area } = setup();
    for (const n of ["Old Bear", "Old", "Ana"]) { await world.login(n, "secret"); world.setLocation(n, "camp_square", true); }
    expect(await world.tell("Ana", "Old", "Bear are you there")).toBe('You tell Old Bear, "are you there"');
    expect(area.deliver).toHaveBeenLastCalledWith(["old_bear"], 'Ana tells you, "are you there"', { by: "Ana", rooms: [] });
    expect(await world.tell("Ana", "Old", "friend, hello")).toBe('You tell Old, "friend, hello"');
    expect(await world.sendMail("Ana", "Old", "Bear Seeds", "Bring some.")).toContain("Old Bear");
    expect(world.listMail("Old Bear")).toContain(" Seeds");
    await world.sendMail("Ana", "Old", "Bear come home", "Bear come home");
    expect(world.readMail("Old Bear", 2)).not.toContain("Bear come home");
  });
});

describe("where to start", () => {
  it("offers a few good places when nobody's about", () => {
    const { world } = setup();
    expect(world.startingRegions().map((r) => r.id)).toEqual(FIRST_STARTS);
    for (const id of FIRST_STARTS) expect(getArea(ZONES.find((z) => z.id === id)!.hub)!.safe, id).toBe(true);
  });

  it("puts places with people first, then where they were lately", async () => {
    const { world, db } = setup();
    for (const n of ["Ana", "Bo", "Cy", "Di"]) await world.login(n, "secret");
    const hub = (id: string) => ZONES.find((z) => z.id === id)!.hub;
    world.setLocation("Ana", hub("wa_seattle"), true); world.setLocation("Bo", hub("wa_seattle"), true);
    world.setLocation("Cy", hub("or_mount_hood"), false); world.setLocation("Di", hub("bc_victoria"), false);
    db.exec("UPDATE locations SET updated = 0 WHERE name = 'di'");
    const starts = world.startingRegions();
    expect(starts.map((r) => r.id)).toEqual(["wa_seattle", "or_mount_hood", FIRST_STARTS[0], FIRST_STARTS[1]]);
    expect(starts[0]).toMatchObject({ online: 2, recent: 0 });
    expect(starts[1]).toMatchObject({ online: 0, recent: 1 });
  });
});
