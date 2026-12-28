import { beforeAll, describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { advance, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { startAreaFire } from "../src/engine/fire";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { asItIs, bringDown, guttedKey, isGone, ruinKey, ruinOf, setBuildings, standsBecause } from "../src/engine/ruins";
import { AreaState, Out } from "../src/engine/state";
import type { Outcome } from "../src/engine/types";
import { allBuildings, buildingOf, buildingsBeside } from "../src/world/burnable";
import { ZONES, allAreas, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 12 * HOUR;
beforeAll(() => setBuildings(buildingOf, buildingsBeside, allBuildings));

function room(id: string, seed = 7) {
  const s = new AreaState(getArea(id)!, withConfig(), mulberry32(seed));
  s.zones = ZONES;
  initArea(s, T0);
  s.weather = { condition: "clear", tempC: 15, windKph: 5, source: "test" };
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  return s;
}
const join = (s: AreaState, name = "Ana") => { const a = newPlayer(s, name, T0); login(s, a.id, T0); return a; };
const falls = () => allBuildings().filter((b) => !b.keeps);
const tall = () => falls().find((b) => b.material === "wood" && b.gone.length)!;
const flags = (o: Outcome) => o.host.flatMap((h) => (h.type === "flag" ? [h.key] : []));

describe("which buildings can fall", () => {
  it("leaves people's homes, jobs and routes alone", () => {
    expect(falls().length).toBeGreaterThan(100);
    for (const b of falls()) for (const id of [...b.ground, ...b.gone]) {
      const a = getArea(id)!;
      expect(a.safe, id).toBeFalsy();
      expect(a.scenery?.some((x) => x.talk?.length), id).toBeFalsy();
      expect(ZONES.some((z) => z.hub === id)).toBe(false);
    }
  });

  it("with every one of them down, anywhere that's left can still be reached", () => {
    const f: AreaState["worldFlags"] = {};
    for (const b of falls()) f[ruinKey(b.id)] = JSON.stringify({ at: T0 });
    const defs = new Map(allAreas().filter((a) => !isGone(f, a.id)).map((a) => [a.id, asItIs(a, f, T0)]));
    const reach = (get: (id: string) => { exits: { to: string }[] } | undefined) => {
      const seen = new Set(ZONES.map((z) => z.hub));
      for (const id of seen) for (const x of get(id)?.exits ?? []) seen.add(x.to);
      return seen;
    };
    const before = reach(getArea), after = reach((id) => defs.get(id));
    for (const id of before) if (defs.has(id)) expect(after.has(id), id).toBe(true);
    for (const id of after) expect(defs.has(id), id).toBe(true);
  });

  it("a base keeps its building standing, and an area only loses so many", () => {
    const b = tall(), s = room(b.ground[0]!);
    expect(standsBecause(s, b)).toBeUndefined();
    s.worldFlags[`base:room:${b.gone[0]}`] = "x";
    expect(standsBecause(s, b)).toMatch(/base/);
    delete s.worldFlags[`base:room:${b.gone[0]}`];
    for (const o of falls().filter((x) => x.zone === b.zone && x !== b).slice(0, Math.floor(b.zoneBuildings / 4))) s.worldFlags[ruinKey(o.id)] = JSON.stringify({ at: T0 });
    expect(standsBecause(s, b)).toMatch(/enough/);
  });
});

describe("fire in a building", () => {
  it("grows, reaches the next floor, guts the room, and can bring the place down", () => {
    const b = tall();
    let gutted = 0, up = 0, fell = 0;
    for (let i = 0; i < 60; i++) {
      const s = room(b.ground[0]!, i);
      for (const r of b.burns) if (r !== s.area.id) s.worldFlags[guttedKey(r)] = T0 + 100 * 24 * HOUR;
      startAreaFire(s, T0, 1);
      const out = advance(s, T0 + 12 * HOUR);
      if (flags(out).some((k) => k.startsWith("gutted:"))) gutted++;
      if (out.host.some((h) => h.type === "fire" && b.burns.includes(h.areas[0]!) && h.level > 0)) up++;
      if (ruinOf(s.worldFlags, b)) fell++;
      expect(s.fire).toBeUndefined();
    }
    expect(gutted).toBeGreaterThan(30);
    expect(gutted).toBeLessThan(60);
    expect(up).toBeGreaterThan(30);
    expect(fell).toBeGreaterThan(gutted * 0.6);
  });

  it("starts from a campfire left on the floor, more often than one that's watched, and never from a hearth", () => {
    const b = tall();
    const tries = (watched: boolean, name?: string) => {
      let n = 0;
      for (let i = 0; i < 150; i++) {
        const s = room(b.ground[0]!, i);
        if (watched) join(s);
        const f = s.spawn("campfire", { area: s.area.id }, T0);
        if (name) f.name = name;
        for (let m = 0; m <= 300 && !s.fire; m += 30) advance(s, T0 + m * MINUTE);
        if (s.fire) n++;
      }
      return n / 150;
    };
    const left = tries(false), kept = tries(true);
    expect(left).toBeGreaterThan(0.2);
    expect(left).toBeLessThan(0.6);
    expect(kept).toBeLessThan(left);
    expect(tries(false, "a fire in the hearth")).toBe(0);
  });

  it("a small one can be beaten out with nothing but a coat", () => {
    const s = room(tall().ground[0]!), a = join(s);
    startAreaFire(s, T0, 1);
    for (let i = 0; i < 20 && s.fire; i++) handle(s, a.id, "douse fire", { now: T0, realNow: T0 + i * 5000 });
    expect(s.fire).toBeUndefined();
    expect(flags(advance(s, T0 + HOUR))).toEqual([]);
  });

  it.each([false, true])("arson affects reputation only with a witness (witnessed=%s)", witnessed => {
    const s = room(tall().ground[0]!), a = join(s);
    if (witnessed) s.spawn("survivor", { area: s.area.id }, T0);
    s.give(a, "lighter", T0);
    for (let i = 0; i < 2; i++) handle(s, a.id, "burn building", { now: T0, realNow: T0 + i * 1000 });
    expect(s.fire).toBeDefined();
    expect(a.player!.deeds?.find((d) => /set fire to/.test(d.text))?.unseen).toBe(witnessed ? undefined : true);
  });
});

describe("when it falls", () => {
  it("nobody playing dies, people upstairs come down, and what doesn't burn is in the ruin", () => {
    const b = tall(), s = room(b.gone[0]!);
    const a = join(s), sleeper = join(s, "Bo");
    sleeper.player!.online = false;
    const hp = sleeper.stats!.hp;
    a.stats!.hp = 3;
    const pipe = s.spawn("pipe", { area: s.area.id }, T0), rag = s.spawn("rag", { area: s.area.id }, T0);
    const mine = s.spawn("crate", { area: s.area.id }, T0), loose = s.spawn("crate", { area: s.area.id }, T0);
    mine.container!.owner = "bo";
    const kept = s.spawn("rag", { in: mine.id }, T0), spilled = s.spawn("nails", { in: loose.id }, T0);
    const out = new Out();
    bringDown(s, b, T0, "Zed", out);
    expect(a.stats!.hp).toBeGreaterThanOrEqual(1);
    expect(sleeper.stats!.hp).toBe(hp);
    const moved = (id: string) => out.transfers.find((x) => x.entity === id);
    for (const e of [a, sleeper, pipe, mine, spilled]) expect(moved(e.id)?.to, e.name).toBe(b.ground[0]);
    expect(moved(sleeper.id)?.asleep).toBe(true);
    expect(moved(a.id)?.asleep).toBeFalsy();
    expect(s.get(rag.id)).toBeUndefined();
    expect(s.get(loose.id)).toBeUndefined();
    expect(s.get(kept.id)).toBeDefined();
    out.merge(advance(s, T0));
    expect(out.messages.filter((m) => /The floor goes/.test(m.text)).length).toBe(1);
    expect(new Set(out.transfers.map((x) => x.entity)).size).toBe(out.transfers.length);
  });

  it("is a ruin for good: open to the sky, no stairs, and the street says so", () => {
    const b = tall(), f = { [ruinKey(b.id)]: JSON.stringify({ at: T0 }) }, later = T0 + 900 * 24 * HOUR;
    const inside = asItIs(getArea(b.ground[0]!)!, f, later), street = asItIs(getArea(b.id)!, f, later);
    expect(inside.outdoor).toBe(true);
    expect(inside.name).toMatch(/^What's left of/);
    expect(inside.exits.some((x) => b.gone.includes(x.to))).toBe(false);
    expect(street.name).toMatch(/^Outside what's left of/);
    const corner = asItIs(getArea(street.exits.find((x) => !b.ground.includes(x.to))!.to)!, f, later);
    expect(corner.desc).toMatch(/has burned down/);
    expect(asItIs(getArea(b.ground[0]!)!, {}, later)).toBe(getArea(b.ground[0]!));
  });

  it("can't burn twice, and an admin can put it back", () => {
    const b = tall(), s = room(b.ground[0]!), a = join(s);
    bringDown(s, b, T0, undefined, new Out());
    s.area = asItIs(getArea(s.area.id)!, s.worldFlags, T0);
    expect(startAreaFire(s, T0 + 100 * 24 * HOUR, 3).messages).toEqual([]);
    expect(plain(handle(s, a.id, "look", { now: T0, realNow: T0 }).messages.map((m) => m.text).join("\n"))).toMatch(/What's left of/);
    const out = handle(s, a.id, "@restore", { now: T0, realNow: T0, admin: { areaIds: [], check: () => [] } as never });
    expect(flags(out)).toContain(ruinKey(b.id));
  });
});

describe("a whole building, from one fire left on the floor", () => {
  it("is lost now and then, wood much more than concrete", () => {
    const lost = (material: string) => {
      let n = 0;
      const b = falls().find((x) => x.material === material && x.burns.length === 2 && x.gone.length)
        ?? falls().find((x) => x.material === material)!;
      for (let i = 0; i < 80; i++) {
        const rooms = new Map(b.burns.map((id, k) => [id, room(id, i * 10 + k)]));
        rooms.get(b.ground[0]!)!.spawn("campfire", { area: b.ground[0]! }, T0);
        for (let m = 0; m <= 24 * 60; m += 20) for (const s of rooms.values()) {
          for (const h of advance(s, T0 + m * MINUTE).host) {
            if (h.type === "flag") for (const o of rooms.values()) o.worldFlags[h.key] = h.value;
            if (h.type === "fire" && h.level > 0) for (const a of h.areas) if (rooms.has(a)) startAreaFire(rooms.get(a)!, T0 + m * MINUTE, h.level, h.by, h.hops);
          }
        }
        if (ruinOf(rooms.get(b.ground[0]!)!.worldFlags, b)) n++;
      }
      return n / 80;
    };
    const wood = lost("wood"), concrete = lost("concrete");
    expect(wood).toBeGreaterThan(0.05);
    expect(wood).toBeLessThan(0.45);
    expect(concrete).toBeLessThan(0.05);
  });
});
