import { describe, expect, it } from "vitest";
import { actionView } from "../src/engine/actions";
import { BYSTANDERS, standOf, whoStarted } from "../src/engine/bystanders";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { pronounsOf } from "../src/engine/pronouns";
import { hearNoise } from "../src/engine/noise";
import { opinionOf, relationship } from "../src/engine/relationships";
import { mulberry32, scripted, type Rng } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { coverOf } from "../src/engine/tactics";
import { fightView } from "../src/engine/ui";
import type { AreaDef, Entity, Outcome } from "../src/engine/types";
import { ZONES } from "../src/world/world";

const NOW = 1000 * HOUR;
const yard: AreaDef = { id: "yard", name: "Yard", desc: "A yard.", outdoor: false, region: "r", tags: ["lit"], exits: [{ dir: "north", to: "road" }] };
const text = (o: Outcome) => o.messages.map((m) => plain(m.text)).join("\n");

function setup(rng: Rng = mulberry32(5), def: Partial<AreaDef> = {}) {
  const s = new AreaState({ ...structuredClone(yard), ...def }, withConfig(), rng);
  initArea(s, NOW);
  const join = (name: string) => {
    const p = newPlayer(s, name, NOW);
    login(s, p.id, NOW);
    p.stats!.hp = p.stats!.maxHp = 1000;
    p.player!.xp = 1000;
    return p;
  };
  const a = join("Ash");
  let real = 1_000_000, at = NOW;
  const pass = (ms = 6000) => { real += ms; at += ms * 4; };
  const run = (cmd: string, who: Entity = a) => { pass(); return handle(s, who.id, cmd, { now: at, realNow: real }); };
  const turn = () => { pass(); return tick(s, at, real); };
  const spawn = (template: string, hp = 500) => {
    const e = s.spawn(template, { area: s.area.id }, NOW, { name: TEMPLATES[template]!.name });
    e.stats!.hp = e.stats!.maxHp = hp;
    return e;
  };
  return { s, a, join, run, turn, spawn, now: () => at };
}

describe("bystanders join in", () => {
  it("a guard steps in against whoever attacks somebody harmless, and it isn't the guard who started it", () => {
    const { s, a, run, spawn } = setup();
    const medic = spawn("field_medic"), guard = spawn("caravan_guard");
    const o = run(`attack #${medic.id}`);
    expect(guard.attrs?.target).toBe(a.id);
    expect(standOf(guard)).toMatchObject({ as: "join", with: medic.id, against: a.id, blames: a.id });
    expect(text(o)).toMatch(/against you!/);
    // They come in with a breath to spare: no blow in the same moment.
    expect(o.events.some((e) => e.actor === guard.id && ["attack", "miss"].includes(e.type))).toBe(false);
    const before = opinionOf(guard, a, NOW);
    run(`attack #${guard.id}`);
    expect(relationship(guard, a)?.theyStarted).toBe(false);
    expect(opinionOf(guard, a, NOW)).toBeLessThan(before);
    expect(whoStarted(s, a, guard, NOW)).toBe(a);
  });

  it("the same guard takes your side against a raider, and knocks them down rather than killing them", () => {
    const { s, a, run, turn, spawn } = setup();
    const raider = spawn("raider"), guard = spawn("caravan_guard");
    const o = run(`attack #${raider.id}`);
    expect(guard.attrs?.target).toBe(raider.id);
    expect(o.messages.some((m) => m.to.includes(a.id) && /on your side/.test(plain(m.text)))).toBe(true);
    raider.stats!.hp = 1;
    guard.stats!.str = 30;
    let events: Outcome["events"] = [];
    for (let i = 0; i < 30 && !events.some((e) => e.type === "knockout"); i++) events = [...events, ...turn().events];
    expect(events.some((e) => e.type === "knockout" && e.target === raider.id && e.actor === guard.id)).toBe(true);
    expect(s.get(raider.id)).toBe(raider);
  });

  it("raiders pile in for each other, one at a time, and never the whole room at once", () => {
    const { s, a, run, spawn } = setup();
    const pack = Array.from({ length: 6 }, () => spawn("raider"));
    const first = run(`attack #${pack[0]!.id}`);
    expect(pack.slice(1).filter((r) => standOf(r)?.as === "join")).toHaveLength(1);
    expect(text(first).match(/against you!/g)).toHaveLength(1);
    for (let i = 0; i < 6; i++) run(`attack #${pack[0]!.id}`);
    expect(s.here().filter((e) => e.attrs?.target === a.id).length).toBeLessThanOrEqual(BYSTANDERS.crowd);
  });

  it("nobody takes a side over hunting, and the peaceful never raise a hand", () => {
    const { a, run, spawn } = setup();
    const guard = spawn("caravan_guard"), medic = spawn("field_medic"), rat = spawn("feral_chicken", 50);
    run(`attack #${rat.id}`);
    expect(standOf(guard)).toBeUndefined();
    const raider = spawn("raider");
    for (let i = 0; i < 8; i++) run(`attack #${raider.id}`);
    expect(medic.attrs?.target).toBeUndefined();
    expect(standOf(medic)?.as).not.toBe("join");
    expect(a.stats!.hp).toBeGreaterThan(0);
  });

  it("calling for help brings in somebody who was only watching", () => {
    let came = 0, uncalled = 0;
    for (let seed = 1; seed <= 30; seed++) for (const call of [true, false]) {
      const { a, run, spawn } = setup(mulberry32(seed));
      const raider = spawn("raider"), other = spawn("survivor");
      other.npc!.moralCode = "honorable"; other.npc!.temper = "defensive";
      other.npc!.personality = { ...other.npc!.personality, bravery: 0.45 };
      raider.attrs = { ...raider.attrs, target: a.id };
      a.attrs = { ...a.attrs };
      other.npc!.mind = undefined;
      run(call ? "shout somebody help me" : "shout hello");
      if (standOf(other)?.as === "join") { if (call) came++; else uncalled++; }
    }
    expect(came).toBeGreaterThan(5);
    expect(uncalled).toBe(0);
  });
});

describe("bystanders get out of the way", () => {
  it("gunfire sends the timid out of the door; a stallholder gets down, won't trade, and comes out afterwards", () => {
    const { s, a, run, turn, spawn } = setup();
    const raider = spawn("raider"), trader = spawn("seed_keeper"), drifter = spawn("drifter");
    const gun = s.give(a, "pistol", NOW);
    s.give(a, "ammo_9mm", NOW, 30);
    a.equipment = { weapon: gun.id };
    trader.npc!.personality = { ...trader.npc!.personality, bravery: 0 };
    drifter.npc!.personality = { ...drifter.npc!.personality, bravery: 0 };
    const o = run(`shoot #${raider.id}`);
    expect(o.transfers.map((t) => t.entity)).toContain(drifter.id);
    expect(standOf(trader)?.as).toBe("hide");
    expect(coverOf(s, trader)).toBeDefined();
    expect(o.host).toContainEqual(expect.objectContaining({ type: "noise", kind: "cry", areas: ["road"] }));
    expect(text(run("list"))).toContain(`isn't putting ${pronounsOf(trader).determiner} head up`);
    expect(text(run("look"))).toMatch(/keeping down behind/);
    s.remove(raider.id);
    s.remove(drifter.id);
    for (let i = 0; i < 12; i++) turn();
    expect(standOf(trader)).toBeUndefined();
    expect(coverOf(s, trader)).toBeUndefined();
    expect(text(run("list"))).not.toContain(`putting ${pronounsOf(trader).determiner} head up`);
  });

  it("with no way out, they stay and make themselves small", () => {
    const { s, run, spawn } = setup(mulberry32(5), { exits: [] });
    const raider = spawn("raider"), drifter = spawn("drifter");
    drifter.npc!.personality = { ...drifter.npc!.personality, bravery: 0 };
    drifter.npc!.mind = undefined;
    for (let i = 0; i < 4; i++) run(`attack #${raider.id}`);
    expect(s.get(drifter.id)?.loc.area).toBe("yard");
    expect(standOf(drifter)?.as).toBe("hide");
  });

  it("a cry for help is heard next door, and somebody decent may go and see", () => {
    let went = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const { s, spawn } = setup(mulberry32(seed));
      const ranger = spawn("survivor");
      ranger.npc!.moralCode = "honorable";
      ranger.npc!.personality = { ...ranger.npc!.personality, bravery: 0.8 };
      const o = hearNoise(s, "road", NOW, "cry");
      expect(text(o)).toMatch(/Somebody shouts for help somewhere to the north/);
      went += o.transfers.length;
    }
    expect(went).toBeGreaterThan(5);
    expect(went).toBeLessThan(30);
  });
});

describe("who started it", () => {
  it("hitting somebody who meant no harm is violence, not self-defence", () => {
    const { a, run, spawn } = setup(scripted([20]));
    const medic = spawn("field_medic");
    run(`attack #${medic.id}`);
    expect(relationship(medic, a)?.theyStarted).toBe(false);
    expect(a.player!.deeds?.[0]).toMatchObject({ kind: "violence" });
    const other = setup(scripted([20])), raider = other.spawn("raider");
    other.run(`attack #${raider.id}`);
    expect(other.a.player!.deeds ?? []).toEqual([]);
  });

  it("NPCs who fell out let it drop; a player who attacked them is remembered", () => {
    const { s, a, run, turn, spawn, now } = setup();
    const raider = spawn("raider"), guard = spawn("caravan_guard");
    run(`attack #${raider.id}`);
    for (let i = 0; i < 6; i++) turn();
    expect(relationship(raider, guard)?.lastAttackedAt).toBeDefined();
    for (const e of [raider, guard]) { delete e.attrs!.target; delete e.npc!.mind!.stand; }
    a.player!.online = false;
    const later = now() + 2 * HOUR;
    tick(s, later, later);
    s.onlinePlayers(); // nobody's here: nothing happens
    a.player!.online = true;
    relationship(guard, raider)!.lastAttackedAt = now();
    const o = tick(s, later + MINUTE, later + MINUTE);
    expect(o.events.some((e) => e.actor === guard.id && e.target === raider.id && ["attack", "miss"].includes(e.type))).toBe(false);
  });
});

describe("players fighting players", () => {
  function duel() {
    const g = setup(), b = g.join("Bo");
    g.run("pvp on"); g.run("pvp on", b);
    return { ...g, b };
  }

  it("both need to have opted in", () => {
    const g = setup(), b = g.join("Bo");
    g.run("pvp on");
    expect(text(g.run("attack bo"))).toMatch(/hasn't opted into PvP/);
    expect(actionView(g.s, g.a, g.now()).targets).toEqual([]);
  });

  it("the fight bar shows both of them the other, blow by blow", () => {
    const { s, a, b, run, now } = duel();
    run("attack bo");
    expect(fightView(s, a, now())?.foes.map((f) => f.id)).toEqual([b.id]);
    expect(fightView(s, b, now())?.foes.map((f) => f.id)).toEqual([a.id]);
    expect(actionView(s, b, now()).targets.find((t) => t.id === a.id)?.hostile).toBe(true);
    // A bare 'attack' answers whoever is on you.
    const back = run("attack", b);
    expect(back.events.some((e) => e.actor === b.id && e.target === a.id)).toBe(true);
  });

  it("goes down rather than dies, and the fight ends there", () => {
    const { s, a, b, run, now } = duel();
    b.stats!.hp = 1;
    let o = run("attack bo");
    for (let i = 0; i < 20 && !o.events.some((e) => e.type === "knockout"); i++) o = run("attack bo");
    expect(o.events.some((e) => e.type === "knockout" && e.target === b.id)).toBe(true);
    expect(s.get(b.id)).toBe(b);
    expect(fightView(s, a, now())).toBeUndefined();
  });

  it("nobody rides off to another region in the middle of it", () => {
    const { s, a, run, now } = duel();
    s.zones = ZONES;
    expect(fightView(s, a, now())).toBeUndefined();
    run("attack bo");
    expect(text(run("travel riverside"))).toMatch(/in the middle of a fight/);
  });

  it("a guard goes for the one who started it, however hard the other hits back", () => {
    const { a, b, run, spawn } = duel();
    const guard = spawn("caravan_guard");
    guard.conditions = { bound: true };
    run("attack bo");
    guard.conditions = {};
    run("attack ash", b);
    expect(guard.attrs?.target).toBe(a.id);
  });
});
