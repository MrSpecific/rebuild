import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import { arrive, handle, initArea, login, newPlayer, shotAt, shotBack, tick } from "../src/engine/engine";
import { chasing, marks, nextChase, parseAim, reachOf, routeTo, sighted, sightedText, type Landed } from "../src/engine/longshot";
import { plain } from "../src/engine/markup";
import { perchOf } from "../src/engine/perch";
import { relationship } from "../src/engine/relationships";
import { mulberry32, type Rng } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { AreaDef, Entity, Outcome } from "../src/engine/types";
import { getArea } from "../src/world/world";

const DAY = 1_020 * HOUR, NIGHT = DAY + 14 * HOUR;
const room = (id: string, n: number, more: Partial<AreaDef> = {}): AreaDef => ({
  id, name: `Place ${id}`, desc: "A place.", outdoor: true, region: "pdx", zone: "z", coords: { lat: 45 + n * 0.0009, lon: -122 }, exits: [], ...more });
// A roof over a street that runs north a hundred metres at a time.
const world: AreaDef[] = [
  room("roof", 0, { height: 6, exits: [{ dir: "down", to: "s0" }] }),
  room("s0", 0, { exits: [{ dir: "north", to: "s1" }, { dir: "up", to: "roof" }, { dir: "in", to: "hall" }],
    scenery: [{ name: "the big oak", keywords: ["oak", "tree"], desc: "An oak." }] }),
  room("hall", 0, { outdoor: false, exits: [{ dir: "out", to: "s0" }] }),
  room("s1", 1, { exits: [{ dir: "south", to: "s0" }, { dir: "north", to: "s2" }], scenery: [{ name: "a burnt car", keywords: ["car"], desc: "A car." }] }),
  room("s2", 2, { exits: [{ dir: "south", to: "s1" }, { dir: "north", to: "s3" }] }),
  room("s3", 3, { exits: [{ dir: "south", to: "s2" }, { dir: "north", to: "s6" }] }),
  room("s6", 6, { exits: [{ dir: "south", to: "s3" }] }),
];

beforeEach(() => setWorldLookup((id) => world.find((a) => a.id === id)));
afterEach(() => setWorldLookup(getArea));

/** The host's part, in one place: every area's state, and shots, moves and noise carried between them. */
class World {
  areas = new Map<string, AreaState>();
  now: number; real = 1_000_000;
  log: { area: string; text: string; to: "room" | string[] }[] = [];
  asked: string[] = [];
  constructor(now = DAY, private seed = 5) { this.now = now; }
  at(id: string): AreaState {
    let s = this.areas.get(id);
    if (!s) {
      s = new AreaState(structuredClone(world.find((a) => a.id === id)!), withConfig(), mulberry32(this.seed + 31 * world.findIndex((a) => a.id === id)));
      initArea(s, this.now);
      s.weather = { condition: "clear", tempC: 15, windKph: 5, source: "test" };
      this.areas.set(id, s);
    }
    return s;
  }
  ctx = () => ({ now: this.now, realNow: this.real });
  process(s: AreaState, out: Outcome): void {
    for (const m of out.messages) this.log.push({ area: s.area.id, text: plain(m.text), to: m.to });
    for (const t of out.transfers) {
      if (!s.get(t.entity)) continue;
      const there = this.at(t.to), root = there.receive(s.extract(t.entity))!;
      this.process(there, arrive(there, root.id, this.now, t.dir));
    }
    for (const r of out.host) if (r.type === "longshot") {
      const tried: Landed[] = [];
      for (const { id, shot } of r.areas) {
        this.asked.push(id);
        const { out: theirs, landed } = shotAt(this.at(id), JSON.parse(JSON.stringify(shot)), this.ctx());
        this.process(this.at(id), theirs);
        tried.push(JSON.parse(JSON.stringify(landed)));
        if (!landed.miss || landed.miss === "no") break;
      }
      this.process(s, shotBack(s, r, tried, this.ctx()));
    } else if (r.type === "sights") {
      const text = sightedText(r.areas.map((a) => ({ dir: a.dir, m: a.m, who: sighted(this.at(a.id), r.shooter, this.now) })));
      if (text) this.log.push({ area: s.area.id, text, to: [r.player] });
    }
  }
  pass(ms = 6000) { this.real += ms; this.now += ms * 4; }
  run(me: Entity, line: string): string {
    this.pass();
    const s = this.at(me.loc.area!), from = this.log.length;
    this.process(s, handle(s, me.id, line, this.ctx()));
    return this.log.slice(from).filter((l) => l.area === s.area.id && (l.to === "room" || l.to.includes(me.id))).map((l) => l.text).join("\n");
  }
  tick(ms = 4000) { this.pass(ms); for (const s of [...this.areas.values()]) this.process(s, tick(s, this.now, this.real)); }
  said(area: string) { return this.log.filter((l) => l.area === area).map((l) => l.text).join("\n"); }
  where(id: string) { return [...this.areas.values()].find((s) => s.get(id))?.area.id; }
}

function setup(from = "roof", opts: { now?: number; gun?: string; ammo?: string; seed?: number } = {}) {
  const w = new World(opts.now, opts.seed), s = w.at(from);
  const me = newPlayer(s, "Ash", w.now);
  login(s, me.id, w.now);
  me.stats!.hp = me.stats!.maxHp = 500;
  me.stats!.agi = 24;
  const gun = s.give(me, opts.gun ?? "winchester_94", w.now);
  me.equipment = { ...me.equipment, weapon: gun.id };
  s.give(me, opts.ammo ?? gun.weapon!.ammo!, w.now).item!.qty = 60;
  const foe = (area: string, template = "raider", hp = 400) => {
    const e = w.at(area).spawn(template, { area }, w.now, { name: `a ${template}`, keywords: [template] });
    e.stats!.hp = e.stats!.maxHp = hp;
    return e;
  };
  return { w, s, me, gun, foe };
}

/** Everybody notices, or nobody does, or every d20 is the same. */
const fixed = (d20: number): Rng => ({ next: () => 0.5, die: (n) => (n === 20 ? d20 : Math.ceil(n / 2)), pick: <T,>(a: readonly T[]) => a[0] } as Rng);
const rig = (s: AreaState, rng: Rng) => { (s as unknown as { rng: Rng }).rng = rng; };

describe("what a weapon reaches", () => {
  it("goes by what it fires, and a scope adds to it", () => {
    const { s, me, gun, w } = setup();
    const pistol = s.give(me, "pistol", w.now), before = reachOf(gun.weapon!, gun);
    expect(reachOf(pistol.weapon!, pistol)).toBeLessThan(before);
    s.give(me, "rifle_scope", w.now);
    expect(w.run(me, "fit rifle scope to winchester")).toMatch(/scope/i);
    for (let i = 0; i < 12 && reachOf(gun.weapon!, gun) === before; i++) { s.give(me, "rifle_scope", w.now); w.run(me, "fit rifle scope to winchester"); }
    expect(reachOf(gun.weapon!, gun)).toBe(Math.round(before * 1.5));
  });

  it("from up high, anywhere in the open within reach; along the ground, only the next place", () => {
    const { s, me, w } = setup();
    expect(marks(s, me, 250).map((x) => x.id)).toEqual(["s0", "s1", "s2"]);
    expect(marks(s, me, 700).map((x) => x.id)).toEqual(["s0", "s1", "s2", "s3"]);
    s.weather = { condition: "fog", tempC: 5, windKph: 0, source: "test" };
    expect(marks(s, me, 700)).toEqual([]);
    expect(marks(w.at("s0"), me, 700).map((x) => x.id)).toEqual(["s1"]);
    expect(marks(w.at("hall"), me, 700)).toEqual([]);
  });

  it("reads aim whichever way round it's said", () => {
    expect(parseAim("raider north")).toMatchObject({ who: "raider", dir: "north" });
    expect(parseAim("at the raider to the ne")).toMatchObject({ who: "raider", dir: "northeast" });
    expect(parseAim("north at raider")).toMatchObject({ who: "raider", dir: "north", last: false });
    expect(parseAim("down")).toMatchObject({ who: "", dir: "down" });
    expect(parseAim("raider")).toEqual({ who: "raider", dir: undefined, last: false });
  });
});

describe("shooting into another place", () => {
  it.each(["origin", "destination", "both"])("allows hunting across safe %s ground but protects people", safe => {
    const { w, s, me, gun, foe } = setup("s0");
    s.area.safe = safe !== "destination";
    const there = w.at("s1"); there.area.safe = safe !== "origin";
    const animal = foe("s1", "deer"), human = foe("s1");
    rig(there, fixed(19));
    const ammo = () => s.countOf(me.id, gun.weapon!.ammo!);
    const before = ammo();
    expect(w.run(me, "shoot raider north")).toContain("safe place");
    expect(human.stats!.hp).toBe(400); expect(ammo()).toBe(before);
    const player = newPlayer(there, "Other", w.now); login(there, player.id, w.now);
    me.player!.pvp = player.player!.pvp = true;
    const hp = player.stats!.hp;
    expect(w.run(me, "shoot Other north")).toContain("safe place");
    expect(player.stats!.hp).toBe(hp); expect(ammo()).toBe(before);
    w.run(me, "shoot deer north");
    expect(animal.stats!.hp).toBeLessThan(400); expect(ammo()).toBe(before - 1);
  });
  it("hits somebody down the street, uses a round, and pays what a kill pays", () => {
    const { w, s, me, gun, foe } = setup();
    const raider = foe("s1", "raider", 1);
    rig(w.at("s1"), fixed(19));
    const xp = me.player!.xp, rounds = s.countOf(me.id, gun.weapon!.ammo!);
    const said = w.run(me, "shoot raider north");
    expect(said).toMatch(/raider.*: \d+ damage/);
    expect(w.at("s1").get(raider.id)).toBeUndefined();
    expect(w.at("s1").here().some((e) => /corpse|body/.test(e.name))).toBe(true);
    expect(me.player!.xp).toBeGreaterThan(xp);
    expect(s.countOf(me.id, gun.weapon!.ammo!)).toBe(rounds - 1);
    expect(gun.attrs?.spent).toBe(1);
    // They were never there.
    expect(w.at("s1").get(me.id)).toBeUndefined();
    expect(w.at("s1").get(gun.id)).toBeUndefined();
    expect([...w.at("s1").removed]).not.toContain(gun.id);
    expect(me.loc.area).toBe("roof");
    expect(me.name).toBe("Ash");
    expect(me.attrs?.afar).toBeUndefined();
    expect(me.equipment!.weapon).toBe(gun.id);
  });

  it("finds the nearest one that way when nearer places are empty, or the only one there is", () => {
    const { w, me, foe } = setup();
    const raider = foe("s2");
    w.run(me, "shoot raider north");
    expect(w.asked).toEqual(["s1", "s2"]);
    expect(raider.attrs?.shotAt).toBeDefined();
    w.asked = [];
    w.run(me, "shoot raider");
    expect(w.asked.at(-1)).toBe("s2");
  });

  it("doesn't cost a turn or a round when there's nobody there", () => {
    const { w, s, me, gun } = setup();
    const rounds = s.countOf(me.id, gun.weapon!.ammo!);
    expect(w.run(me, "shoot raider north")).toMatch(/can't make out any raider to the north/);
    expect(s.countOf(me.id, gun.weapon!.ammo!)).toBe(rounds);
    expect(me.attrs?.lastAttackAt).toBeUndefined();
  });

  it("won't shoot somebody harmless without being told who", () => {
    const { w, me, foe } = setup();
    const them = foe("s1", "survivor");
    expect(w.run(me, "shoot north")).toMatch(/Shoot whom\?/);
    expect(them.stats!.hp).toBe(400);
  });

  it("says why not: too far, no line, indoors, safe ground, wrong weapon", () => {
    const { w, s, me, foe } = setup("roof", { gun: "pistol" });
    foe("s2");
    expect(w.run(me, "shoot raider north")).toMatch(/anything that far off/);
    expect(w.run(me, "shoot raider west")).toMatch(/no clear shot/);
    s.area.safe = true;
    expect(w.run(me, "shoot raider north")).toMatch(/safe place/);
    s.area.safe = false;
    delete me.equipment!.weapon;
    expect(w.run(me, "shoot raider north")).toMatch(/nothing in your hands that reaches/);
    const inside = setup("hall");
    expect(inside.w.run(inside.me, "shoot raider out")).not.toMatch(/damage/);
    expect(inside.w.run(inside.me, "shoot raider north")).toMatch(/no shooting out of here/i);
  });

  it("reloads when the magazine's empty, and a local target still comes first", () => {
    const { w, s, me, gun, foe } = setup();
    foe("s1");
    (gun.attrs ??= {}).spent = 99;
    expect(w.run(me, "shoot raider north")).toMatch(/reload/i);
    const near = s.spawn("raider", { area: "roof" }, w.now);
    near.stats!.hp = near.stats!.maxHp = 400;
    w.asked = [];
    w.run(me, "shoot raider");
    expect(w.asked).toEqual([]);
  });

  it("at night, only somebody with a light can be picked out", () => {
    const { w, me, foe } = setup("roof", { now: NIGHT });
    foe("s1");
    expect(w.run(me, "shoot raider north")).toMatch(/can't make out/);
    w.at("s1").area.tags = ["lit"];
    expect(w.run(me, "shoot raider north")).not.toMatch(/can't make out/);
  });

  it("leaves a player alone unless both have PvP on", () => {
    const { w, me } = setup();
    const s1 = w.at("s1"), bo = newPlayer(s1, "Bo", w.now);
    login(s1, bo.id, w.now);
    expect(w.run(me, "shoot bo north")).toMatch(/PvP/);
    me.player!.pvp = bo.player!.pvp = true;
    const from = w.log.length;
    w.run(me, "shoot bo north");
    expect(w.log.slice(from).filter((l) => l.area === "s1").map((l) => l.text).join("\n")).toMatch(/from the south, from high up|A gun goes off somewhere/);
  });
});

describe("being seen", () => {
  /** Shoot until somebody over there reacts the way we want to look at. */
  const spotted = (from = "roof", template = "raider") => {
    const x = setup(from);
    const raider = x.foe("s2", template);
    raider.npc!.personality = { ...raider.npc!.personality, bravery: 1 };
    rig(w2(x), fixed(20));
    return { ...x, raider };
  };
  const w2 = (x: { w: World }) => x.w.at("s2");

  it("brings them to the shooter, place by place, and then they fight", () => {
    const { w, me, raider } = spotted();
    expect(w.run(me, "shoot raider north")).toMatch(/has seen you, and is coming for you/);
    expect(chasing(raider)).toMatchObject({ who: me.id, area: "roof" });
    expect(nextChase(w.at("s2"), w.real)).toBeGreaterThan(0);
    expect(w.where(raider.id)).toBe("s2");
    const seen: string[] = [];
    for (let i = 0; i < 12 && w.where(raider.id) !== "roof"; i++) { w.tick(); seen.push(w.where(raider.id)!); }
    expect([...new Set(seen)]).toEqual(["s1", "s0", "roof"].filter((x) => seen.includes(x)));
    expect(w.where(raider.id)).toBe("roof");
    const there = w.at("roof").get(raider.id)!;
    expect(there.attrs!.target).toBe(me.id);
    expect(chasing(there)).toBeUndefined();
    expect(w.said("roof")).toMatch(/has come for you!/);
    const hp = me.stats!.hp;
    for (let i = 0; i < 30 && me.stats!.hp === hp; i++) w.tick();
    expect(me.stats!.hp).toBeLessThan(hp);
  });

  it("sends the frightened the other way", () => {
    const x = setup();
    const them = x.foe("s1", "raider");
    them.npc!.threatResponse = "flee";
    rig(x.w.at("s1"), fixed(20));
    x.w.run(x.me, "shoot raider north");
    expect(x.w.where(them.id)).toBe("s2"); // not back under the gun at s0
    expect(chasing(x.w.at("s2").get(them.id)!)).toBeUndefined();
  });

  it("keeps guards and traders where they are, behind something", () => {
    const x = setup();
    const them = x.foe("s1", "raider");
    them.npc!.roams = false;
    rig(x.w.at("s1"), fixed(20));
    x.w.run(x.me, "shoot raider north");
    expect(chasing(them)).toBeUndefined();
    expect(them.attrs?.cover).toMatchObject({ name: "a burnt car" });
  });

  it("goes unanswered, and unblamed, when nobody sees where it came from", () => {
    const { w, me, foe } = setup();
    const them = foe("s1", "survivor");
    them.npc!.threatResponse = "retaliate";
    them.npc!.personality = { ...them.npc!.personality, bravery: 1 };
    const rng = fixed(12);
    let first = true;
    rig(w.at("s1"), { ...rng, die: (n) => (n === 20 ? first ? (first = false, 1) : 12 : 1) } as Rng);
    const said = w.run(me, "shoot survivor north");
    expect(said).toMatch(/survivor/);
    expect(said).not.toMatch(/has seen you/);
    expect(chasing(them)).toBeUndefined();
    expect(relationship(them, me)?.lastAttackedAt).toBeUndefined();
    expect(w.said("s1")).toMatch(/Somebody/);
    expect(w.said("s1")).not.toMatch(/Ash/);
    expect(them.attrs?.target).toBeUndefined();
  });

  it("costs a name when they do see who shot somebody harmless", () => {
    const { w, me, foe } = setup();
    const them = foe("s1", "survivor");
    rig(w.at("s1"), fixed(20));
    w.run(me, "shoot survivor north");
    expect(me.player!.deeds?.some((d) => d.kind === "violence")).toBe(true);
    expect(me.attrs?.afar).toBeUndefined();
  });

  it("is less likely from high up and far off than along the street", () => {
    const count = (from: string, target: string) => {
      let n = 0;
      for (let seed = 1; seed <= 200; seed++) {
        const x = setup(from, { seed: seed * 7919 });
        const r = x.foe(target);
        r.npc!.roams = false;
        x.w.run(x.me, "shoot raider north");
        if (/watching where Ash is/.test(x.w.said(target))) n++;
      }
      return n;
    };
    const street = count("s0", "s1"), roof = count("roof", "s2");
    expect(street).toBeGreaterThan(roof + 10);
  });

  it("gives up the chase if somebody nearer picks a fight, or the way's gone", () => {
    const { w, me, raider } = spotted();
    w.run(me, "shoot raider north");
    raider.npc!.mind!.chase!.area = "nowhere";
    w.tick(20_000);
    expect(chasing(raider)).toBeUndefined();
  });

  it("knows the way there, and not through what it can't pass", () => {
    const { w } = setup();
    expect(routeTo(w.at("s2"), "roof")).toEqual(["s1", "s0", "roof"]);
    expect(routeTo(w.at("s2"), "nowhere")).toBeUndefined();
  });
});

describe("up a tree", () => {
  const up = () => {
    const x = setup("s0");
    rig(x.s, fixed(20));
    const said = x.w.run(x.me, "climb tree");
    return { ...x, said };
  };

  it("gives a vantage point until you climb down", () => {
    const { w, s, me } = up();
    expect(perchOf(s, me)).toMatchObject({ height: 3 });
    expect(marks(s, me, 320).map((x) => x.id)).toEqual(["s1", "s2", "s3"].slice(0, marks(s, me, 320).length));
    expect(marks(s, me, 320).length).toBeGreaterThan(1);
    expect(w.run(me, "climb down")).toMatch(/You climb down from the big oak/);
    expect(perchOf(s, me)).toBeUndefined();
    expect(marks(s, me, 320).map((x) => x.id)).toEqual(["s1"]);
  });

  it("shows who you could shoot at, as something to press", () => {
    const x = setup("s0");
    x.foe("s1");
    rig(x.s, fixed(20));
    expect(x.w.run(x.me, "climb tree")).toMatch(/You could hit:\nA block north: ⟦cmd\|shoot .*raider north⟧/i);
  });

  it("is left behind when you move on", () => {
    const { w, s, me } = up();
    w.process(s, { messages: [], events: [], host: [], transfers: [{ entity: me.id, to: "s1", dir: "north" }] });
    expect(w.at("s1").get(me.id)!.attrs?.perch).toBeUndefined();
  });
});
