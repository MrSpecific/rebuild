import { describe, expect, it } from "vitest";
import { BATTLE, BATTLES, CEASEFIRE, battleFoe, battleHere, battleProblems, callTruce, fighting, inBattle, startBattle, stumble } from "../src/engine/battles";
import { stanceOf } from "../src/engine/targets";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { standingOf } from "../src/engine/factions";
import { plain } from "../src/engine/markup";
import { deedsOf } from "../src/engine/reputation";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity, Outcome } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 12 * HOUR;

function setup(id: string, seed = 4, at = getArea(BATTLES[id]!.at[0]!)!, spawns = false) {
  const def = BATTLES[id]!;
  const s = new AreaState(spawns ? structuredClone(at) : { ...structuredClone(at), spawns: [] }, withConfig(), mulberry32(seed));
  s.zones = ZONES;
  initArea(s, T0);
  const join = (name: string) => { const p = newPlayer(s, name, T0); login(s, p.id, T0); p.player!.xp = 1_000; p.stats!.hp = p.stats!.maxHp = 40; return p; };
  const p = join("Ash");
  const clock = { now: T0, real: 1e6 };
  const said = (o: Pick<Outcome, "messages">, who: Entity = p) => o.messages.filter((m) => (m.to === "room" ? !m.except?.includes(who.id) : m.to.includes(who.id))).map((m) => plain(m.text)).join("\n");
  const run = (line: string, who = p) => { clock.now += 12_000; clock.real += 3_000; return said(handle(s, who.id, line, { now: clock.now, realNow: clock.real }), who); };
  const pass = (n = 1) => { let t = ""; for (let i = 0; i < n; i++) { clock.now += 24_000; clock.real += 6_000; t += `${said(tick(s, clock.now, clock.real))}\n`; } return t; };
  const until = (max = 120) => { let t = ""; for (let i = 0; i < max && battleHere(s); i++) t += pass(); return t; };
  const fighters = (k?: "a" | "b") => s.here().filter((e) => fighting(e) && (!k || fighting(e)!.side === k));
  return { s, p, def, join, clock, said, run, pass, until, fighters };
}

describe("walking into a battle", () => {
  it("happens now and then, outdoors, to somebody who's been about a bit, and not twice running", () => {
    let hits = 0;
    for (let seed = 0; seed < 300; seed++) {
      const { s, p, clock, said, fighters } = setup("bt_freight", seed);
      const out = stumble(s, p, clock.now);
      if (!fighters().length) continue;
      hits++;
      const d = Object.values(BATTLES).find((x) => x.id === fighting(fighters()[0])!.id)!;
      expect([d.opens, d.underway, d.found.a, d.found.b].some((x) => said(out).includes(plain(x)))).toBe(true);
      for (const e of fighters()) s.remove(e.id);
      for (let i = 0; i < 20; i++) stumble(s, p, clock.now + HOUR);
      expect(fighters()).toHaveLength(0);
    }
    expect(hits / 300).toBeGreaterThan(BATTLE.chance * 0.6);
    expect(hits / 300).toBeLessThan(BATTLE.chance * BATTLE.contested * 1.4);
  });

  it("never finds somebody brand new, or somewhere safe", () => {
    for (let seed = 0; seed < 100; seed++) {
      const { s, p, fighters } = setup("bt_freight", seed);
      p.player!.xp = 0;
      stumble(s, p, T0);
      expect(fighters()).toHaveLength(0);
      p.player!.xp = 1_000;
      s.area.safe = true;
      stumble(s, p, T0);
      expect(fighters()).toHaveLength(0);
    }
  });

  it("is only ever between people with a quarrel, in rooms that exist", () => {
    expect(battleProblems(getArea, () => true)).toEqual([]);
    expect(battleProblems(() => undefined, () => true).length).toBeGreaterThan(0);
  });
});

describe("a battle", () => {
  it("ends by itself, never touches somebody who stays out of it, and clears up after itself", () => {
    for (const id of Object.keys(BATTLES)) for (const seed of [1, 2, 3]) {
      const { s, p, def, until, pass, clock, fighters } = setup(id, seed);
      startBattle(s, p, def, clock.now, seed % 2 ? "opens" : "underway");
      expect(fighters("a").length && fighters("b").length, id).toBeTruthy();
      until();
      expect(battleHere(s), id).toBeUndefined();
      expect(p.stats!.hp, id).toBe(40);
      expect(p.player!.standing?.[def.a.faction]?.n ?? 0, id).toBe(0);
      pass(3);
      clock.now += BATTLE.wounded + HOUR;
      pass(3);
      expect(fighters(), id).toHaveLength(0);
    }
  });

  it("nobody dies where nobody's shooting", () => {
    for (const def of Object.values(BATTLES).filter((d) => d.fists)) for (let seed = 1; seed < 5; seed++) {
      const { s, p, until, clock } = setup(def.id, seed);
      startBattle(s, p, def, clock.now, "opens");
      const text = until();
      expect(text, def.id).not.toMatch(/ dies\.|shoots/);
    }
  });

  it("leaves the people who live there out of it", () => {
    for (const id of Object.keys(BATTLES)) {
      const { s, p, def, clock, until } = setup(id, 2, undefined, true);
      const locals = s.here().filter((e) => e.kind === "npc");
      const hp = new Map(locals.map((e) => [e.id, e.stats?.hp]));
      startBattle(s, p, def, clock.now, "opens");
      until();
      for (const e of locals) if (s.get(e.id)) expect(s.get(e.id)!.stats?.hp ?? 0, `${id}: ${e.name}`).toBeGreaterThanOrEqual(hp.get(e.id) ?? 0);
    }
  });

  it("both sides will tell you what it's about", () => {
    for (const id of Object.keys(BATTLES)) for (const k of ["a", "b"] as const) {
      const { s, p, def, clock, run, fighters } = setup(id);
      startBattle(s, p, def, clock.now, "opens");
      for (const e of fighters(k === "a" ? "b" : "a")) s.remove(e.id);
      const text = run(`talk ${fighters(k)[0]!.keywords![0]}`);
      expect(def[k].why.some((x) => text.includes(plain(x))), `${id}/${k}: ${text}`).toBe(true);
      expect(text).toContain("I'm with you.");
      expect(text).toContain("Leave me out of it.");
    }
  });
});

describe("taking a side", () => {
  const win = (id: string, k: "a" | "b", seed = 4, contested = true) => {
    const x = setup(id, seed);
    if (contested && x.def.over) x.s.worldFlags[`plot:${x.def.over.plot}`] = "open";
    startBattle(x.s, x.p, x.def, x.clock.now, "opens");
    const foes = x.fighters(k === "a" ? "b" : "a");
    for (const e of foes) { e.stats!.hp = 1; e.stats!.agi = 1; }
    x.p.stats!.str = x.p.stats!.agi = 20;
    const events: Outcome["events"] = [];
    let text = "";
    for (let i = 0; i < 80 && battleHere(x.s); i++) {
      const foe = x.fighters(k === "a" ? "b" : "a").find((e) => inBattle(e) && e.stats!.hp > 0);
      x.clock.now += 12_000; x.clock.real += 3_000;
      if (foe) { const o = handle(x.s, x.p.id, `attack ${foe.keywords![0]}`, { now: x.clock.now, realNow: x.clock.real }); events.push(...o.events); text += `${x.said(o)}\n`; }
      x.clock.now += 24_000; x.clock.real += 6_000;
      const o = tick(x.s, x.clock.now, x.clock.real); events.push(...o.events); text += `${x.said(o)}\n`;
    }
    return { ...x, events, text };
  };

  it("they notice, they thank you, and it counts for them and against the others", () => {
    const { p, def, events, text, clock } = win("bt_freight", "a");
    expect(text).toContain(plain(def.a.thanks));
    expect(text).toContain(plain(def.a.wonWith));
    expect(standingOf(p, def.a.faction, clock.now)).toBeGreaterThan(0);
    expect(standingOf(p, def.b.faction, clock.now)).toBeLessThan(0);
    const power = events.filter((e) => e.type === "power").map((e) => e.data!.by as Record<string, number>);
    expect(power.some((x) => x[def.a.faction]! > 0 && x[def.b.faction]! < 0)).toBe(true);
    expect(events.find((e) => e.type === "aid" && e.data?.track === def.over!.a)?.data?.points).toBe(BATTLE.aid);
  });

  it("is a fight, not a crime: nobody goes round saying you're a murderer", () => {
    for (const seed of [4, 5, 6, 7]) for (const [id, k] of [["bt_ridge", "a"], ["bt_levy", "b"]] as const) {
      const { p } = win(id, k, seed);
      expect(deedsOf(p).filter((d) => d.kind === "violence"), id).toEqual([]);
    }
  });

  it("a bare attack keeps going for the other side, never for somebody who's down, and the marks say who's who", () => {
    const { s, p, def, clock, run, fighters } = setup("bt_ridge");
    startBattle(s, p, def, clock.now, "opens");
    const [first, second] = fighters("b"), word = first!.keywords![0]!;
    expect(stanceOf(s, p, second!, clock.now)).toBe("neutral");
    first!.stats!.hp = 0;
    first!.conditions = { ...first!.conditions, unconsciousUntil: clock.now + HOUR };
    expect(battleFoe(s, p, first, clock.now)).toBe(second);
    run(`attack ${word}`);
    expect((p.attrs!.battle as { side: string }).side).toBe("a");
    expect(stanceOf(s, p, second!, clock.now)).toBe("hostile");
    expect(stanceOf(s, p, fighters("a")[0]!, clock.now)).toBe("friendly");
    p.player!.combatTarget = undefined;
    expect(fighting(battleFoe(s, p, undefined, clock.now))!.side).toBe("b");
  });

  it("two players can be on opposite sides of the same one", () => {
    const { s, p, def, clock, join, run, fighters } = setup("bt_levy");
    const q = join("Bo");
    startBattle(s, p, def, clock.now, "opens");
    run(`attack ${fighters("b")[0]!.keywords![0]}`, p);
    run(`attack ${fighters("a")[0]!.keywords![0]}`, q);
    expect((p.attrs!.battle as { side: string }).side).toBe("a");
    expect((q.attrs!.battle as { side: string }).side).toBe("b");
  });
});

describe("asking them to stop", () => {
  it("sometimes works, and both sides think better of you for it", () => {
    let stopped = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const { s, p, def, clock, said, fighters, pass } = setup("bt_levy", seed);
      startBattle(s, p, def, clock.now, "opens");
      const out = callTruce(s, p, clock.now);
      if (battleHere(s)) { expect(said(callTruce(s, p, clock.now + MINUTE))).toMatch(/They've heard you/); continue; }
      stopped++;
      expect(said(out)).toContain(plain(def.truce));
      expect(standingOf(p, def.a.faction, clock.now)).toBeGreaterThan(0);
      expect(standingOf(p, def.b.faction, clock.now)).toBeGreaterThan(0);
      const hp = fighters().map((e) => e.stats!.hp);
      expect(pass(3)).not.toMatch(/shoots|misses/);
      expect(fighters().every((e, i) => e.stats!.hp >= hp[i]!)).toBe(true);
    }
    expect(stopped).toBeGreaterThan(1);
    expect(stopped).toBeLessThan(28);
  });

  it("can be shouted, or said to one of them", () => {
    for (const x of ["cease fire!", "stop shooting", "Stop it, both of you!", "put the guns down"]) expect(x).toMatch(CEASEFIRE);
    expect("where's the bus stop").not.toMatch(CEASEFIRE);
    const { s, p, def, clock, run } = setup("bt_levy");
    startBattle(s, p, def, clock.now, "opens");
    expect(run("say stop shooting!")).toMatch(/both hands up/);
  });
});

describe("coming along afterwards", () => {
  it("there's somebody hurt, who'll talk about it", () => {
    for (const id of Object.keys(BATTLES)) {
      const { s, p, def, clock, said, run, fighters } = setup(id);
      const text = said(startBattle(s, p, def, clock.now, "found"));
      const [hurt] = fighters();
      const k = fighting(hurt)!.side;
      expect(text).toContain(plain(def.found[k]));
      expect(battleHere(s)).toBeUndefined();
      expect(hurt!.stats!.hp).toBeLessThan(hurt!.stats!.maxHp / 2);
      const talk = run(`talk ${hurt!.keywords![0]}`);
      expect(def[k].hurt.lost.some((x) => talk.includes(plain(x))), `${id}: ${talk}`).toBe(true);
    }
  });
});
