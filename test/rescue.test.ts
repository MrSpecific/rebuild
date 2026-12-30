import { describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { knockOut } from "../src/engine/combat";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { arrive, handle, initArea, login, newPlayer, tick, welcome } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { nearestSafe } from "../src/engine/rescue";
import { mulberry32 } from "../src/engine/rng";
import { AreaState, isAwake } from "../src/engine/state";
import type { AreaDef, Entity, Outcome } from "../src/engine/types";
import { allAreas, getArea } from "../src/world/world";

setWorldLookup(getArea);

const NOW = 1000 * HOUR;
const text = (o: Outcome) => o.messages.map((m) => plain(m.text)).join("\n");

/** Areas that really hand people on to each other, as the host does. */
function world(seed = 5) {
  const states = new Map<string, AreaState>();
  let at = NOW, real = 1_000_000;
  const area = (id: string) => {
    let s = states.get(id);
    if (!s) { s = new AreaState(structuredClone(getArea(id)!), withConfig(), mulberry32(seed)); initArea(s, at); states.set(id, s); }
    return s;
  };
  const said: { to: string; text: string }[] = [];
  const settle = (s: AreaState, o: Outcome): Outcome => {
    for (const m of o.messages) for (const id of Array.isArray(m.to) ? m.to : s.onlinePlayers().map((p) => p.id).filter((x) => !m.except?.includes(x))) said.push({ to: id, text: plain(m.text) });
    for (const t of o.transfers) {
      if (!s.get(t.entity)) continue;
      const to = area(t.to), e = to.receive(s.extract(t.entity))!;
      settle(to, arrive(to, e.id, at, t.dir, t.how, t.by));
      if (e.player) settle(to, welcome(to, e.id, at, real));
    }
    return o;
  };
  const find = (id: string) => { for (const s of states.values()) { const e = s.get(id); if (e) return { s, e }; } throw new Error(id); };
  const join = (name: string, id: string, group?: string) => {
    const s = area(id), p = newPlayer(s, name, at);
    if (group) p.player!.group = group;
    settle(s, login(s, p.id, at));
    return p.id;
  };
  const pass = (ms = 6000) => { real += ms; at += ms * 4; };
  const turn = (n = 1) => { for (let i = 0; i < n; i++) { pass(); for (const s of [...states.values()]) if (s.onlinePlayers().length) settle(s, tick(s, at, real)); } };
  const run = (id: string, line: string, trips?: "start") => { pass(); const { s } = find(id); return settle(s, handle(s, id, line, { now: at, realNow: real, trips })); };
  const down = (id: string) => { const { s, e } = find(id); e.stats!.hp = 0; return settle(s, knockOut(s, e, at)); };
  const heard = (id: string) => said.filter((x) => x.to === id).map((x) => x.text).join("\n");
  const clear = (id: string) => { for (const e of area(id).here()) if (e.kind === "npc") area(id).remove(e.id); };
  return { area, join, turn, run, down, find, heard, clear, now: () => at, said };
}
const rough = allAreas().find((a) => !a.safe && a.outdoor && a.exits.some((x) => getArea(x.to)?.safe && !x.requires && !x.hidden && !x.fare && !x.overland && !x.guarded && !x.kind))!;
const way = rough.exits.find((x) => getArea(x.to)?.safe && !x.requires && !x.hidden && !x.fare && !x.overland && !x.guarded && !x.kind)!;

describe("knocked out with nobody about", () => {
  it("somebody finds them, and they come round in the nearest safe place", () => {
    const w = world(), a = w.join("Ash", rough.id);
    w.clear(rough.id);
    const pack = w.area(rough.id).contents(a).length;
    w.down(a);
    w.turn(1);
    expect(w.find(a).s.area.id).toBe(rough.id);
    w.turn(4);
    const { s, e } = w.find(a);
    expect(s.area.safe).toBe(true);
    expect(isAwake(e, w.now())).toBe(true);
    expect(e.stats!.hp).toBe(Math.ceil(e.stats!.maxHp * 0.3));
    expect(s.contents(a).length).toBe(pack);
    expect(e.attrs).not.toHaveProperty("rescue");
    expect(e.attrs).not.toHaveProperty("woke");
    expect(e.player!.journal!.some((n) => /had brought me in from/.test(n.text))).toBe(true);
  });

  it("whoever dragged them in is really there, and remembers it", () => {
    for (let seed = 1; seed < 12; seed++) {
      const w = world(seed), a = w.join("Ash", "overpass");
      w.clear("overpass");
      w.down(a);
      w.turn(5);
      const { s, e } = w.find(a), id = (e.attrs!.carriedBy as string[] | undefined)?.[0];
      expect(w.heard(a)).not.toMatch(/[{}]|undefined/);
      if (!id) continue;
      expect(s.get(id)!.npc!.mind!.relationships![a]!.memories.at(-1)!.text).toMatch(/dragged them in from/);
      return;
    }
    throw new Error("nobody was ever there");
  });

  it("a friendly face who was there does the carrying, and goes back", () => {
    const w = world(), a = w.join("Ash", rough.id);
    w.clear(rough.id);
    const s = w.area(rough.id), medic = s.spawn("field_medic", { area: s.area.id }, w.now());
    w.down(a);
    w.turn(5);
    expect(w.find(a).s.area.safe).toBe(true);
    expect(w.heard(a)).toContain(plain(medic.name));
    expect(s.get(medic.id)).toBeDefined();
  });

  it("happens at login too, if they left while they were down", () => {
    const w = world(), a = w.join("Ash", rough.id);
    w.clear(rough.id);
    w.down(a);
    const { s, e } = w.find(a);
    e.player!.online = false;
    const later = w.now() + 3 * HOUR;
    const o = login(s, a, later);
    expect(o.transfers).toContainEqual(expect.objectContaining({ entity: a, how: "rescued" }));
    expect(isAwake(e, w.now())).toBe(false);
  });

  it("with nowhere safe in the world they come round where they lie", () => {
    const lone: AreaDef = { id: "nowhere_at_all", name: "Nowhere", desc: "Nothing.", outdoor: true, region: "r", tags: ["lit"], exits: [] };
    const s = new AreaState(lone, withConfig(), mulberry32(1));
    initArea(s, NOW);
    const p = newPlayer(s, "Ash", NOW);
    login(s, p.id, NOW);
    p.stats!.hp = 0;
    knockOut(s, p, NOW);
    expect(tick(s, NOW + 5 * MINUTE).transfers).toEqual([]);
    tick(s, NOW + 11 * MINUTE);
    expect(isAwake(p, NOW + 11 * MINUTE)).toBe(true);
  });

  it("every place in the world has somewhere safe to be taken", () => {
    const s = new AreaState(structuredClone(rough), withConfig(), mulberry32(1)), p = newPlayer(s, "Ash", NOW);
    const stuck = allAreas().filter((a) => !a.safe).filter((a) => { s.area = a; return !nearestSafe(s, p, NOW); });
    expect(stuck.map((a) => a.id)).toEqual([]);
  }, 60_000);
});

describe("with other players about", () => {
  it("nobody moves them while someone's there, and they do once that person has gone", () => {
    const w = world(), a = w.join("Ash", rough.id), b = w.join("Bo", rough.id);
    w.clear(rough.id);
    w.down(a);
    expect(w.heard(b)).toMatch(/revive Ash drag Ash/);
    w.turn(12);
    expect(w.find(a).s.area.id).toBe(rough.id);
    expect(isAwake(w.find(a).e, w.now())).toBe(false);
    w.run(b, way.dir);
    w.turn(5);
    expect(w.find(a).s.area.safe).toBe(true);
  });

  it("they still get up on their own if nobody does anything", () => {
    const w = world(), a = w.join("Ash", rough.id);
    w.join("Bo", rough.id);
    w.clear(rough.id);
    w.down(a);
    w.turn(28);
    expect(w.find(a).s.area.id).toBe(rough.id);
    expect(isAwake(w.find(a).e, w.now())).toBe(true);
  });

  it("everyone down is everyone carried off", () => {
    const w = world(), a = w.join("Ash", rough.id, "g"), b = w.join("Bo", rough.id, "g");
    w.clear(rough.id);
    w.down(a); w.down(b);
    w.turn(5);
    expect(w.find(a).s.area.safe && w.find(b).s.area.safe).toBe(true);
  });

  it("a party member elsewhere is told, and gets longer to come", () => {
    const w = world(), a = w.join("Ash", rough.id, "g");
    w.clear(rough.id);
    expect(w.down(a).host).toContainEqual({ type: "down", player: a });
    (w.find(a).e.attrs ??= {}).mateNear = true;
    w.turn(10);
    expect(w.find(a).s.area.id).toBe(rough.id);
    w.turn(10);
    expect(w.find(a).s.area.safe).toBe(true);
  });
});

describe("dragging a player to safety", () => {
  const pair = () => {
    const w = world(), a = w.join("Ash", rough.id), b = w.join("Bo", rough.id);
    w.clear(rough.id);
    return { w, a, b };
  };
  it("takes them along, and somewhere safe they come round", () => {
    const { w, a, b } = pair();
    expect(text(w.run(b, `drag Ash ${way.dir}`))).toMatch(/can walk/);
    w.down(a);
    w.run(b, `drag Ash ${way.dir}`);
    for (const id of [a, b]) expect(w.find(id).s.area.id).toBe(way.to);
    const e: Entity = w.find(a).e;
    expect(isAwake(e, w.now())).toBe(true);
    expect(e.stats!.hp).toBe(Math.ceil(e.stats!.maxHp * 0.5));
    expect(w.heard(a)).toMatch(/Bo/);
    expect(w.find(b).e.player!.xp).toBeGreaterThanOrEqual(10);
    expect(w.find(b).e.player!.deeds!.some((d) => /dragged Ash to safety/.test(d.text))).toBe(true);
  });

  it("'to safety' picks the way, and it takes longer than walking", () => {
    const { w, a, b } = pair();
    w.down(a);
    w.run(b, "drag Ash to safety", "start");
    const trip = w.find(b).e.attrs!.trip as { total: number; goal: { verb: string } } | undefined;
    if (trip) { expect(trip.goal.verb).toBe("haul"); expect(trip.total).toBeGreaterThan(800); }
    expect(w.find(a).e.attrs).not.toHaveProperty("rescue");
  });

  it("asks which way, and won't be done by whoever put them there", () => {
    const { w, a, b } = pair();
    w.down(a);
    expect(text(w.run(b, "drag Ash"))).toMatch(/Drag Ash which way\?\ndrag Ash to safety drag Ash/);
    w.find(b).e.player!.hostileUntil = w.now() + HOUR;
    expect(text(w.run(b, `drag Ash ${way.dir}`))).toMatch(/nobody's going to let you/);
    expect(w.find(a).s.area.id).toBe(rough.id);
  });
});
