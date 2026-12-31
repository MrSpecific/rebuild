import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { handle, initArea, login, logout, newPlayer, tick } from "../src/engine/engine";
import { advanceFishing, fishingCommand, fishingPressure, fishingSession, fishingView, fishingWater, nextStrike, noteFishTaken } from "../src/engine/fishing";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { AreaState, Out } from "../src/engine/state";
import { pickerTargets, verbTargets } from "../src/engine/suggest";
import { panelView } from "../src/engine/ui";
import { getArea } from "../src/world/world";

const NOW = 1020 * HOUR, REAL = 100_000;
function setup(area = "rb_quay") {
  const s = new AreaState(structuredClone(getArea(area)!), withConfig(), scripted([20]));
  initArea(s, NOW);
  for (const e of s.here()) if (e.npc) s.remove(e.id);
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW, REAL);
  p.needs = { hunger: 20, thirst: 20, energy: 80 };
  const gear = s.give(p, "bank_handline", NOW);
  const command = (line: string, real = REAL, now = NOW) => fishingCommand(s, p, line, now, real);
  const text = (line: string, real = REAL, now = NOW) => command(line, real, now).messages.map(m => plain(m.text)).join("\n");
  const start = (depth = "near") => {
    command(`cast ${depth}`);
    const f = fishingSession(p)!;
    command("hook", f.biteAt);
    expect(f.phase).toBe("hooked");
    return f;
  };
  const land = (depth = "near") => {
    const f = start(depth);
    for (let i = 0; i < 5; i++) command("reel", f.biteAt + i * 1000);
    expect(f.phase).toBe("landed");
    return f;
  };
  return { s, p, gear, command, text, start, land };
}

describe("interactive fishing", () => {
  it("keeps a quiet cast out, checks again later, and never rerolls just because wait was clicked", () => {
    const x = setup(); x.s.config.fishing.dc = 100; x.command("cast");
    const f = fishingSession(x.p)!, energy = x.p.needs!.energy, first = f.biteAt;
    for (let n = 0; n < 5; n++) x.command("wait", first - 1);
    expect(f.biteAt).toBe(first); expect(f.revision).toBe(0);
    x.s.config.fishing.dc = 0; x.command("wait", first);
    expect(f.phase).toBe("waiting"); expect(f.willBite).toBe(true); expect(f.biteAt).toBeGreaterThan(first);
    expect(x.p.needs!.energy).toBe(energy); expect(x.s.countOf(x.p.id, "fish")).toBe(0);
    advanceFishing(x.s, NOW, f.biteAt, new Out()); expect(f.phase).toBe("bite");
    x.command("hook", f.biteAt); expect(f.phase).toBe("hooked");
  });

  it("retrieves an empty line and recasts without closing the panel or bypassing stale-action checks", () => {
    const x = setup(); x.s.config.fishing.dc = 100; x.command("cast deep");
    const first = fishingSession(x.p)!;
    const stale = `@${first.id}:${first.revision} recast`;
    x.command("reel", REAL + 1000); expect(first.phase).toBe("done"); expect(first.empty).toBe(true);
    expect(fishingView(x.s, x.p, NOW, REAL + 2000)?.open).toBe(true);
    expect(fishingView(x.s, x.p, NOW, REAL + 2000)?.cooldownMs).toBe(0);
    x.command("recast", REAL + 2000); const second = fishingSession(x.p)!;
    expect(second.id).not.toBe(first.id); expect(second.cast).toBe("deep"); expect(second.phase).toBe("waiting");
    expect(x.p.needs!.energy).toBe(76);
    expect(x.text(stale, REAL + 3000)).toContain("out of date"); expect(fishingSession(x.p)?.id).toBe(second.id);
    x.command("recast near", REAL + 3000); expect(fishingSession(x.p)?.cast).toBe("near");
    expect(x.s.countOf(x.p.id, "fish")).toBe(0);
  });

  it("does not manufacture catch-up strikes after a long absence or keep an empty cast forever", () => {
    const x = setup(); x.s.config.fishing.dc = 100; x.command("cast");
    const f = fishingSession(x.p)!; x.s.config.fishing.dc = 0;
    advanceFishing(x.s, NOW, f.biteAt + 100_000, new Out());
    expect(f.phase).toBe("waiting"); expect(f.biteAt).toBeGreaterThan(REAL + 100_000);
    expect(x.s.countOf(x.p.id, "fish")).toBe(0);
    advanceFishing(x.s, NOW, f.until + 1, new Out()); expect(f.phase).toBe("done");
    const y = setup(); y.s.config.fishing.dc = 100; y.command("cast"); const quiet = fishingSession(y.p)!;
    advanceFishing(y.s, NOW, quiet.waitUntil!, new Out()); expect(quiet.phase).toBe("done"); expect(quiet.empty).toBe(true);
  });

  it("allows sitting before or during a cast, restores energy while waiting, and stops for sleep", () => {
    const x = setup(); x.s.config.fishing.dc = 100;
    handle(x.s, x.p.id, "sit", { now: NOW, realNow: REAL }); x.command("cast");
    const f = fishingSession(x.p)!; expect(x.p.conditions?.resting).toBe("rest");
    tick(x.s, NOW + 10 * MINUTE, REAL + 1000);
    expect(x.p.needs!.energy).toBeGreaterThan(78); expect(f.phase).toBe("waiting");
    x.command("wait", REAL + 1001, NOW + 10 * MINUTE); expect(x.p.conditions?.resting).toBe("rest");
    handle(x.s, x.p.id, "sleep", { now: NOW + 10 * MINUTE, realNow: REAL + 2000 });
    expect(f.phase).toBe("done"); expect(x.text("cast", REAL + 3000)).toContain("Wake up");
    const y = setup(); y.command("cast");
    handle(y.s, y.p.id, "sit", { now: NOW, realNow: REAL + 1000 }); expect(fishingSession(y.p)?.phase).toBe("waiting");
    const z = setup(); handle(z.s, z.p.id, "sit", { now: NOW, realNow: REAL });
    handle(z.s, z.p.id, "fish", { now: NOW, realNow: REAL }); expect(z.p.conditions?.resting).toBe("rest");
  });

  it("offers autocomplete actions for the actual fishing phase and habitat", () => {
    const x = setup();
    expect(verbTargets().fish).toBe("fishing");
    expect(pickerTargets(x.s, x.p, NOW).fishing.map(a => a.fill)).toContain("cast near");
    x.command("cast");
    expect(pickerTargets(x.s, x.p, NOW).fishing.map(a => a.fill)).toEqual(["spot", "wait", "reel", "recast", "stop"]);
    x.command("hook", fishingSession(x.p)!.biteAt);
    expect(pickerTargets(x.s, x.p, NOW).fishing.map(a => a.fill)).toEqual(["spot", "reel", "steady", "ease", "stop"]);
    const dry = setup("pump_yard");
    expect(pickerTargets(dry.s, dry.p, NOW).fishing).toEqual([]);
  });
  it("opens at natural water, requires gear and charges only an accepted cast", () => {
    const x = setup();
    expect(x.text("spot")).toContain(x.s.area.name);
    expect(panelView(x.s, x.p, NOW, REAL).fishing?.open).toBe(true);
    x.s.remove(x.gear.id);
    expect(x.text("cast near")).toContain("Bring fishing gear");
    expect(x.p.needs!.energy).toBe(80);
    x.s.give(x.p, "bank_handline", NOW);
    expect(x.text("cast near @somewhere_else")).toContain("moved away");
    x.command("cast near"); x.command("cast deep");
    expect(x.p.needs!.energy).toBe(78);
    expect(fishingSession(x.p)?.cast).toBe("near");
    expect(x.s.countOf(x.p.id, "fish")).toBe(0);
  });

  it("withholds the catch and bite roll from the UI; projecting a view never advances time", () => {
    const x = setup(); x.command("cast");
    const before = structuredClone(fishingSession(x.p));
    const v = fishingView(x.s, x.p, NOW, REAL + 100_000)!;
    expect(v.catch).toBeUndefined(); expect(v).not.toHaveProperty("willBite");
    expect(fishingSession(x.p)).toEqual(before);
    expect(x.text("hook", REAL + 1000)).toContain("hasn't dipped");
  });

  it("uses real time for the bite, server revisions for replay protection and a short move delay", () => {
    const x = setup(); x.command("cast"); const f = fishingSession(x.p)!;
    tick(x.s, NOW, f.biteAt);
    expect(f.phase).toBe("bite");
    const hook = fishingView(x.s, x.p, NOW, f.biteAt)!.actions[0]!.command;
    handle(x.s, x.p.id, hook, { now: NOW, realNow: f.biteAt });
    expect(f.phase).toBe("hooked");
    const reel = fishingView(x.s, x.p, NOW, f.biteAt)!.actions.find(a => a.id === "reel")!.command;
    handle(x.s, x.p.id, reel, { now: NOW, realNow: f.biteAt });
    expect(f.progress).toBe(24);
    handle(x.s, x.p.id, reel, { now: NOW, realNow: f.biteAt + 2000 });
    expect(f.progress).toBe(24);
    expect(x.text("reel", f.biteAt + 500)).toContain("settle");
    x.command("reel", f.biteAt + 1000); expect(f.progress).toBe(48);
  });

  it("takes the panel's moves when they arrive bunched together, but not faster than the clock allows", () => {
    const x = setup(), f = x.start(); f.pull = "tiring"; f.ahead = Array(8).fill("tiring") as typeof f.ahead; f.tension = 90;
    let taken = 0;
    for (let i = 0; i < 20; i++) { const r = f.revision; x.command(`@${f.id}:${r} steady`, f.biteAt); if (f.revision > r) taken++; }
    expect(taken).toBeLessThanOrEqual(5); expect(taken).toBeGreaterThan(2);
    expect(x.text(`@${f.id}:0 reel`, f.biteAt)).toBe("");
  });

  it("asks to be woken when a strike is due", () => {
    const x = setup(); expect(nextStrike(x.s, REAL)).toBeUndefined();
    x.command("cast"); expect(nextStrike(x.s, REAL)).toBe(fishingSession(x.p)!.biteAt - REAL);
  });

  it("lands a named, measured fish only after deliberate moves and awards it exactly once", () => {
    const x = setup(), f = x.land();
    expect(x.s.countOf(x.p.id, "fish")).toBe(0);
    expect(fishingView(x.s, x.p, NOW, f.readyAt)!.catch).toEqual(f.catch);
    const keep = fishingView(x.s, x.p, NOW, f.readyAt)!.actions.find(a => a.id === "keep")!.command;
    handle(x.s, x.p.id, keep, { now: NOW, realNow: f.readyAt });
    handle(x.s, x.p.id, keep, { now: NOW, realNow: f.readyAt });
    expect(x.s.countOf(x.p.id, "fish")).toBe(1);
    const fish = x.s.held(x.p.id).find(e => e.template === "fish")!;
    expect(fish.name).toBe(f.catch.name); expect(f.catch.species).toBe("northern_pikeminnow");
    expect(fish.desc).toContain(x.s.area.name);
    expect(fish.attrs?.catch).toMatchObject({ lengthCm: f.catch.lengthCm, at: NOW });
    expect(x.p.attrs?.fishingLog).toEqual({ kept: 1, released: 0, bestCm: f.catch.lengthCm });
    expect(fishingPressure(x.s, NOW)).toBe(1);
    x.s.area.tags!.push("fire"); x.s.give(x.p, "reed_bundle", NOW);
    const cooked = handle(x.s, x.p.id, "cook reed-smoked fish", { now: NOW, realNow: f.readyAt });
    expect(cooked.messages.some(m => plain(m.text).includes("You cook"))).toBe(true);
    expect(x.s.countOf(x.p.id, "reed_smoked_fish")).toBe(1);
  });

  it("releases larger deep-water catches without depleting the shared fishery", () => {
    const x = setup(), f = x.land("deep");
    expect(f.catch.lengthCm).toBeGreaterThan(32);
    expect(f.tension).toBeGreaterThan(80);
    x.command("release", f.readyAt); x.command("release", f.readyAt);
    expect(x.s.countOf(x.p.id, "fish")).toBe(0);
    expect(x.p.attrs?.fishingLog).toEqual({ kept: 0, released: 1, bestCm: f.catch.lengthCm });
    expect(fishingPressure(x.s, NOW)).toBe(0);
  });

  it.each(["strain", "slack"])("loses fish through %s without destroying gear", cause => {
    const x = setup(), f = x.start();
    if (cause === "strain") { f.pull = "running"; f.tension = 80; x.command("reel", f.biteAt); }
    else { x.command("ease", f.biteAt); x.command("ease", f.biteAt + 1000); }
    expect(f.phase).toBe("done"); expect(x.s.countOf(x.p.id, "fish")).toBe(0);
    expect(x.s.get(x.gear.id)).toBeDefined();
  });

  it("makes holding steady a slower way to gain line and easing off cost progress", () => {
    const x = setup(), f = x.start(); f.pull = "turning";
    x.command("steady", f.biteAt); expect(f.progress).toBe(11); expect(f.tension).toBe(29);
    x.command("ease", f.biteAt + 1000); expect(f.progress).toBe(5); expect(f.tension).toBe(4);
  });

  it("times out a missed bite, a fight and an undecided landed fish without rewarding idle time", () => {
    for (const phase of ["waiting", "hooked", "landed"]) {
      const x = setup();
      if (phase === "landed") x.land(); else if (phase === "hooked") x.start(); else x.command("cast");
      const f = fishingSession(x.p)!;
      advanceFishing(x.s, NOW, f.until, new Out());
      expect(f.phase).toBe("done"); expect(x.s.countOf(x.p.id, "fish")).toBe(0);
    }
  });

  it("persists a cast across reloads, but reconnecting after its deadline never restores the bite", () => {
    const x = setup(); x.command("cast"); const deadline = fishingSession(x.p)!.until;
    logout(x.s, x.p.id, NOW, REAL + 1000);
    const saved = JSON.parse(JSON.stringify(x.p));
    const y = setup(); y.s.entities.set(saved.id, saved); y.s.entities.set(x.gear.id, structuredClone(x.gear));
    login(y.s, saved.id, NOW, deadline + 1);
    expect(fishingSession(saved)!.phase).toBe("done");
    expect(y.s.countOf(saved.id, "fish")).toBe(0);
  });

  it("also expires offline casts on world ticks", () => {
    const x = setup(); x.command("cast");
    const f = fishingSession(x.p)!; logout(x.s, x.p.id, NOW, REAL);
    tick(x.s, NOW, f.until + 1); expect(f.phase).toBe("done");
  });

  it("shares cooldown and pressure with quick fishing, including other players", () => {
    const x = setup(); const f = x.land(); x.command("keep", f.readyAt);
    expect(handle(x.s, x.p.id, "fish", { now: NOW, realNow: f.readyAt }).messages.some(m => plain(m.text).includes("gone quiet"))).toBe(true);
    const b = newPlayer(x.s, "Bea", NOW); login(x.s, b.id, NOW, REAL);
    handle(x.s, b.id, "fish", { now: NOW, realNow: REAL });
    expect(fishingPressure(x.s, NOW)).toBe(2);
    x.command("cast", f.readyAt + 60_000, NOW + 4 * MINUTE);
    expect(fishingSession(x.p)!.phase).toBe("waiting");
  });

  it("persists shared pressure, bounds it, and lets water recover over game time", () => {
    const x = setup(); for (let i = 0; i < 10; i++) noteFishTaken(x.s, NOW);
    const y = setup(); y.s.loadMeta(JSON.parse(JSON.stringify(x.s.meta())));
    expect(fishingPressure(y.s, NOW)).toBe(6);
    expect(fishingPressure(y.s, NOW + 2 * HOUR)).toBe(4);
    expect(fishingPressure(y.s, NOW + 10 * HOUR)).toBe(0);
    expect(fishingPressure(y.s, NOW - HOUR)).toBe(6);
    expect(y.s.fishery?.pressure).toBe(6);
  });

  it.each(["gear", "fight", "leave", "sleep", "stop"])("ends the cast on %s", cause => {
    const x = setup(); x.command("cast"); const f = fishingSession(x.p)!; const out = new Out();
    if (cause === "gear") x.s.remove(x.gear.id);
    if (cause === "fight") { const b = newPlayer(x.s, "Bea", NOW); b.player!.combatTarget = { id: x.p.id, area: x.s.area.id }; }
    if (cause === "leave") out.transfers.push({ entity: x.p.id, to: "camp_square" });
    if (cause === "sleep") (x.p.conditions ??= {}).resting = "sleep";
    if (cause === "stop") x.command("stop");
    advanceFishing(x.s, NOW, REAL + 1000, out);
    expect(f.phase).toBe("done"); expect(x.s.countOf(x.p.id, "fish")).toBe(0);
    if (cause === "stop") expect(fishingView(x.s, x.p, NOW, REAL)?.open).toBe(false);
  });

  it("rejects dry land, wash tubs, frozen edges, and exhausted casts", () => {
    expect(fishingWater(getArea("pharmacy")!)).toBeUndefined();
    expect(fishingWater(getArea("pump_yard")!)).toBeUndefined();
    const x = setup(); x.p.needs!.energy = 0;
    expect(x.text("cast")).toContain("Rest a little");
    expect(fishingSession(x.p)).toBeUndefined();
    x.s.ground = { ...x.s.ground!, ice: true };
    x.s.weather = { ...x.s.weather!, tempC: -5 };
    expect(x.text("cast")).toContain("iced over");
  });

  it("uses a genuine failed roll instead of inventing a lost fish", () => {
    const x = setup(); x.s.config.fishing.dc = 100;
    x.command("cast"); const f = fishingSession(x.p)!;
    const firstCheck = f.biteAt;
    x.command("status", firstCheck);
    expect(f.phase).toBe("waiting"); expect(f.willBite).toBe(false); expect(f.biteAt).toBeGreaterThan(firstCheck);
    expect(x.s.countOf(x.p.id, "fish")).toBe(0);
    expect(f.note).not.toMatch(/fish (?:escapes|is gone|slips)/i);
  });
});
