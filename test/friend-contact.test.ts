import { DatabaseSync } from "node:sqlite";
import { describe, expect, it, vi } from "vitest";
vi.mock("cloudflare:workers", () => ({ DurableObject: class { constructor(protected ctx: DurableObjectState, protected env: unknown) {} } }));
import { WorldDO } from "../src/worker/world-do";
import { AreaDO } from "../src/worker/area-do";
import { gameNow, type Env, type ServerMsg } from "../src/worker/shared";
import { AreaState } from "../src/engine/state";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { withConfig } from "../src/engine/config";
import { friendOverview, friendRadioProbe, friendRadioReception } from "../src/engine/friend-overview";
import { receiveRadio } from "../src/engine/radio";
import { getArea } from "../src/world/world";

function storage() {
  const db = new DatabaseSync(":memory:");
  const sql = { exec(query: string, ...bindings: (string | number | null)[]) {
    let rows: Record<string, unknown>[] = [];
    if (query.includes(";")) db.exec(query);
    else { const st = db.prepare(query); if (st.columns().length) rows = st.all(...bindings); else st.run(...bindings); }
    return { toArray: () => rows, one: () => rows[0], [Symbol.iterator]: () => rows[Symbol.iterator]() };
  } };
  return { sql, transactionSync: <T>(fn: () => T) => fn(), getAlarm: async () => null, setAlarm: async () => {}, deleteAlarm: async () => {} };
}
async function setup() {
  const waiting: Promise<unknown>[] = [], waitUntil = (p: Promise<unknown>) => { waiting.push(p); };
  const env = { ADMINS: "" } as Env;
  const world = new WorldDO({ storage: storage(), waitUntil } as unknown as DurableObjectState, env);
  const got: Record<string, ServerMsg[]> = { ana: [], bo: [], cy: [] };
  const sockets = Object.fromEntries(Object.keys(got).map(name => [name, { deserializeAttachment: () => ({ name }), send: (text: string) => got[name]!.push(JSON.parse(text)), close: vi.fn() } as unknown as WebSocket]));
  const server = new AreaDO({ storage: storage(), waitUntil, getWebSockets: () => Object.values(sockets) } as unknown as DurableObjectState, env);
  Object.assign(env, { WORLD: { idFromName: () => "w", get: () => world }, AREA: { idFromName: (id: string) => id, get: () => server } });
  const s = new AreaState(structuredClone(getArea("camp_square")!), withConfig({ minds: { enabled: false } }));
  s.partyBook = undefined;
  const now = gameNow(s.config); initArea(s, now);
  Object.assign(server, { state: s, buildsAt: Date.now(), weatherAt: Date.now(), flagsAt: Date.now() });
  for (const name of ["Ana", "Bo", "Cy"]) {
    await world.login(name, "secret"); world.setLocation(name, s.area.id, true);
    const p = newPlayer(s, name, now); login(s, p.id, now);
    for (const item of s.contents(p.id)) s.remove(item.id);
    p.equipment = {};
  }
  world.friend("ana", "bo"); world.friend("bo", "accept ana");
  const settle = async () => { while (waiting.length) await waiting.shift(); };
  const say = async (who: string, line: string) => { await server.webSocketMessage(sockets[who]!, JSON.stringify({ line })); await settle(); };
  const last = (type: ServerMsg["type"]) => got.ana!.filter(m => m.type === type).at(-1);
  const ana = s.get("p:ana")!, bo = s.get("p:bo")!, cy = s.get("p:cy")!;
  const radio = (p = ana) => { const r = s.give(p, "frs_radio", now); r.radio!.on = true; return r; };
  return { s, world, server, got, say, last, ana, bo, cy, radio, now };
}

describe("friend overview and contact", () => {
  it("inspects from an authenticated socket, including worn gear and quantities, without exposing packed contents", async () => {
    const { s, ana, bo, now, say, last } = await setup();
    bo.desc = "A tall survivor in a patched coat.";
    const knife = s.give(bo, "knife", now), bag = s.give(bo, "backpack", now), armor = s.give(bo, "leather_jacket", now);
    s.give(bo, "field_arrow", now, 12); s.spawn("radio_battery", { in: bag.id }, now);
    bo.equipment = { weapon: knife.id, armor: armor.id, gear: { back: bag.id } };
    const before = JSON.stringify([...s.entities.values()]);
    const overview = friendOverview(s, bo, now);
    expect(overview).toMatchObject({ appearance: expect.stringContaining("patched coat"), hands: [knife.name], worn: expect.arrayContaining([bag.name, armor.name]), carrying: [expect.stringContaining("12")] });
    expect(JSON.stringify([...s.entities.values()])).toBe(before);
    expect(JSON.stringify(overview)).not.toContain("radio_battery");
    await say("ana", "friend inspect Bo");
    expect(last("friend-overview")).toMatchObject({ name: "Bo", result: { ok: true, view: { name: "Bo", online: true, hands: [knife.name] } } });
    expect(s.get(ana.id)).toBe(ana);
  });

  it("allows accepted friends and current party members, but rejects strangers, pending requests and removed friends", async () => {
    const { world } = await setup();
    expect((await world.inspectFriend("ana", "Cy")).ok).toBe(false);
    world.friend("ana", "Cy"); expect((await world.inspectFriend("ana", "Cy")).ok).toBe(false);
    await world.party("Ana", "invite Cy"); await world.party("Cy", "accept");
    expect((await world.inspectFriend("ana", "Cy")).ok).toBe(true);
    await world.party("Cy", "leave"); expect((await world.inspectFriend("ana", "Cy")).ok).toBe(false);
    world.friend("bo", "remove Ana"); expect((await world.inspectFriend("ana", "Bo")).ok).toBe(false);
    expect((await world.messageFriend("ana", "Bo", "hello")).ok).toBe(false);
  });

  it("rechecks permission and location after a remote inspection, and rejects forged probe origins", async () => {
    const { world, server, radio, s, ana, now } = await setup();
    radio(); const probe = friendRadioProbe(s, ana, now, Date.now());
    if (!("tx" in probe)) throw new Error("missing radio");
    expect(await world.inspectFriend("ana", "Bo", { ...probe.tx, origin: "river_landing" })).toMatchObject({ ok: false });
    const actual = server.inspectFriend.bind(server);
    vi.spyOn(server, "inspectFriend").mockImplementationOnce(async (...args) => { const r = await actual(...args); world.friend("bo", "remove Ana"); return r; });
    expect(await world.inspectFriend("ana", "Bo")).toMatchObject({ ok: false });
    world.friend("ana", "Bo"); world.friend("bo", "accept Ana");
    vi.spyOn(server, "inspectFriend").mockImplementationOnce(async (...args) => { const r = await actual(...args); world.setLocation("Bo", "river_landing", true); return r; });
    expect(await world.inspectFriend("ana", "Bo")).toMatchObject({ ok: false, error: expect.stringContaining("moved") });
  });

  it("shows a saved offline overview and queues a note that only its recipient can read", async () => {
    const { world, bo, say, last } = await setup();
    bo.player!.online = false; world.setLocation("Bo", "camp_square", false);
    await say("ana", "friend inspect Bo");
    expect(last("friend-overview")).toMatchObject({ result: { ok: true, view: { online: false, radio: { available: false, reason: expect.stringContaining("Offline") } } } });
    await say("ana", "friend message Bo: Meet me by the river tomorrow.");
    expect(last("friend-message")).toMatchObject({ ok: true, mode: "message" });
    expect(world.listMail("Bo")).toContain("A note from Ana");
    expect(world.readMail("Bo", 1)).toContain("Meet me by the river tomorrow.");
    expect(world.readMail("Cy", 1)).toBe("No such letter.");
  });

  it("sends direct messages while online and keeps account identity after renames", async () => {
    const { world, got, say, last } = await setup();
    world.renameCharacter("p:bo", "Old Bear");
    await say("ana", "friend message Old Bear: I have spare arrows.");
    expect(last("friend-message")).toMatchObject({ ok: true, name: "Old Bear" });
    expect(got.bo!.some(m => m.type === "out" && m.text.includes("I have spare arrows."))).toBe(true);
    expect(world.listMail("Old Bear")).toBe("Your mailbox is empty.");
    expect(await world.messageFriend("ana", "Old Bear", " ")).toMatchObject({ ok: false });
    expect(await world.messageFriend("ana", "Old Bear", "x".repeat(361))).toMatchObject({ ok: false });
  });

  it("broadcasts through normal radio rules, spending charge once and allowing bystanders to hear", async () => {
    const { s, ana, bo, cy, radio, got, say, last } = await setup();
    const tx = radio(); radio(bo); radio(cy);
    await say("ana", "friend radio Bo: Meet at the landing.");
    expect(last("friend-message")).toMatchObject({ ok: true, mode: "radio" });
    expect(tx.radio!.charge).toBe(99);
    for (const name of ["bo", "cy"]) expect(got[name]!.some(m => m.type === "out" && m.text.includes('Ana: "Bo: Meet at the landing."'))).toBe(true);
    await say("ana", "friend radio Bo: Too soon.");
    expect(last("friend-message")).toMatchObject({ ok: false, text: expect.stringContaining("channel clear") });
    expect(tx.radio!.charge).toBe(99);
    expect(s.get(ana.id)!.attrs?.radioTransmitAt).toBeTypeOf("number");
  });

  it("rechecks contact on send and does not spend a charge on an unavailable or sleeping friend", async () => {
    const { bo, radio, say, last } = await setup(); const tx = radio(), rx = radio(bo);
    await say("ana", "friend inspect Bo");
    expect(last("friend-overview")).toMatchObject({ result: { view: { radio: { available: true } } } });
    rx.radio!.channel = 2;
    await say("ana", "friend radio Bo: Hello.");
    expect(last("friend-message")).toMatchObject({ ok: false }); expect(tx.radio!.charge).toBe(100);
    rx.radio!.channel = 1; bo.conditions!.resting = "sleep";
    await say("ana", "friend radio Bo: Wake up.");
    expect(last("friend-message")).toMatchObject({ ok: false, text: expect.stringContaining("awake") });
    expect(tx.radio!.charge).toBe(100);
  });

  it("never bypasses sender bindings, empty batteries or message length limits through friend commands", async () => {
    const { ana, bo, radio, say, last } = await setup(); const tx = radio(); radio(bo);
    ana.conditions!.bound = true;
    await say("ana", "friend radio Bo: Bound."); expect(last("friend-message")).toMatchObject({ ok: false });
    delete ana.conditions!.bound; tx.radio!.charge = 0;
    await say("ana", "friend radio Bo: Flat."); expect(last("friend-message")).toMatchObject({ ok: false });
    tx.radio!.charge = 100;
    await say("ana", `friend radio Bo: ${"x".repeat(280)}`);
    expect(last("friend-message")).toMatchObject({ ok: false, text: expect.stringContaining("280") }); expect(tx.radio!.charge).toBe(100);
  });

  it("uses the same signal quality as reception, including static, terrain, weather and disconnected maps", async () => {
    const { s, ana, bo, radio, now } = await setup(); radio(); radio(bo);
    const probe = friendRadioProbe(s, ana, now, Date.now()); if (!("tx" in probe)) throw new Error("missing radio");
    for (const km of [0, 0.5, 1, 2, 10, Infinity]) {
      s.weather = { condition: "storm", tempC: 8, windKph: 25, source: "test" };
      const before = JSON.stringify([...s.entities.values()]);
      const checked = friendRadioReception(s, bo, probe.tx, s.area, km, now);
      expect(JSON.stringify([...s.entities.values()])).toBe(before);
      const heard = receiveRadio(s, { ...probe.tx, text: "Some words on the radio" }, s.area, km).messages.some(m => Array.isArray(m.to) && m.to.includes(bo.id));
      expect(checked.available).toBe(heard);
    }
    expect(friendRadioReception(s, bo, probe.tx, s.area, Infinity, now)).toMatchObject({ available: false, reason: expect.stringContaining("range") });
  });

  it("parses multiword friends and leaves malformed commands out of the request queue", async () => {
    const { s, ana, now } = await setup();
    const run = (line: string) => handle(s, ana.id, line, { now, realNow: Date.now() });
    expect(run("friend radio Old Bear: Hello: bring arrows.").host).toContainEqual({ type: "friend-contact", player: ana.id, name: "Old Bear", message: "Hello: bring arrows." });
    expect(run("friend inspect Old Bear").host).toContainEqual({ type: "friend-contact", player: ana.id, name: "Old Bear" });
    for (const line of ["friend inspect", "friend radio Bo:", "friend message Bo:"]) expect(run(line).host).toEqual([]);
  });
});
