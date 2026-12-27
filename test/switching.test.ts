import { describe, expect, it } from "vitest";
import { readyIn } from "../src/engine/combat";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer, runNext } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { skillThreshold } from "../src/engine/progression";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { handlingOf, switchMs, weaponChoices } from "../src/engine/switching";
import { setRange } from "../src/engine/tactics";
import type { Skill } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 16 * HOUR, R0 = 50_000_000;
function setup() {
  const s = new AreaState(getArea("main_street")!, withConfig({ minds: { enabled: false } } as never), mulberry32(7));
  s.zones = ZONES;
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const ana = newPlayer(s, "Ana", T0);
  login(s, ana.id, T0);
  for (const e of s.contents(ana.id)) s.remove(e.id);
  ana.stats!.hp = ana.stats!.maxHp = 500;
  const at = (line: string, ms: number) => handle(s, ana.id, line, { now: T0, realNow: R0 + ms });
  const wait = (ms: number) => readyIn(s, ana, R0 + ms, T0);
  const foe = () => {
    const e = s.spawn("raider", { area: s.area.id }, T0);
    e.stats!.hp = e.stats!.maxHp = 500;
    e.attrs = { ...e.attrs, target: ana.id };
    return e;
  };
  const train = (skill: Skill, level: number) => { (ana.skills ??= {})[skill] = { xp: skillThreshold(s, level), practicedAt: 0 }; };
  return { s, ana, at, wait, foe, train };
}
const text = (o: { messages: { text: string }[] }) => plain(o.messages.map((m) => m.text).join("\n"));

describe("how long a change of weapon takes", () => {
  it("depends on both weapons", () => {
    const { s, ana } = setup();
    const [knife, pipe, pistol, bow] = ["knife", "pipe", "pistol", "pdx_compound_bow"].map((t) => s.give(ana, t, T0)) as [never, never, never, never];
    expect([knife, pistol, bow].map((w) => handlingOf(s, w))).toEqual(["light", "sidearm", "bow"]);
    const ms = (a: never, b: never) => switchMs(s, ana, a, b);
    expect(ms(knife, pistol)).toBeLessThan(ms(knife, bow));
    expect(ms(knife, pistol)).toBeLessThan(ms(bow, pistol));
    expect(ms(pipe, knife)).toBeLessThan(ms(knife, bow));
  });

  it("shrinks with that weapon's skill, down to a floor", () => {
    const { s, ana, train } = setup();
    const knife = s.give(ana, "knife", T0), bow = s.give(ana, "pdx_compound_bow", T0);
    const none = switchMs(s, ana, undefined, bow);
    train("melee", 50);
    expect(switchMs(s, ana, undefined, bow)).toBe(none);
    train("archery", 5);
    const some = switchMs(s, ana, undefined, bow);
    train("archery", 30);
    const lots = switchMs(s, ana, undefined, bow);
    train("archery", 100);
    expect(switchMs(s, ana, undefined, bow)).toBeLessThan(lots);
    expect(some).toBeLessThan(none);
    expect(lots).toBeLessThan(some);
    s.config.combat.switching.cutPerSkill = 1;
    expect(Math.abs(switchMs(s, ana, undefined, bow) - none * s.config.combat.switching.bestShare)).toBeLessThanOrEqual(25);
    expect(switchMs(s, ana, knife, bow)).toBeLessThan(none);
  });

  it("is quicker from a holster and slower from a backpack", () => {
    const { s, ana } = setup();
    const gun = s.give(ana, "pistol", T0);
    const bag = (quick: boolean) => ({ id: "holster", wearable: { slot: "hip", carry: 0, quick } }) as never;
    ana.equipment = { ...ana.equipment, gear: { hip: "holster" } };
    const loose = switchMs(s, ana, undefined, gun);
    expect(switchMs(s, ana, undefined, gun, bag(true))).toBeLessThan(loose);
    expect(switchMs(s, ana, undefined, gun, bag(false))).toBe(loose + s.config.combat.switching.digMs);
  });
});

describe("the wait", () => {
  it("holds up a typed attack, which then lands by itself", () => {
    const { s, ana, at, wait, foe } = setup();
    s.give(ana, "knife", T0); s.give(ana, "pistol", T0);
    at("wield knife", -60_000);
    const raider = foe();
    const ms = switchMs(s, ana, s.get(ana.equipment!.weapon), s.contents(ana.id).find((e) => e.template === "pistol"));
    at("wield pistol", 0);
    expect(wait(100)).toEqual({ ms: ms - 100, total: ms, why: "switching" });
    const early = at("attack raider", 100);
    expect(text(early)).toMatch(/still getting .*pistol ready \(\d\.\ds\), then you'll attack/);
    const next = early.host.find((h) => h.type === "next") as never as { player: string; line: string; target?: string; ms: number };
    expect(next.ms).toBe(ms - 100);
    const done = runNext(s, next, { now: T0, realNow: R0 + ms });
    expect(done.events.some((e) => e.actor === ana.id && e.target === raider.id)).toBe(true);
    expect(wait(ms).why).toBe("recovering");
  });

  it("follows what's left of a swing, and can't be cut short by changing your mind", () => {
    const { s, ana, at, wait, foe } = setup();
    s.give(ana, "knife", T0); s.give(ana, "pdx_compound_bow", T0); s.give(ana, "pipe", T0);
    at("wield knife", -60_000);
    foe();
    at("attack raider", 0);
    at("wield bow", 500);
    const { ms } = wait(500);
    expect(ms).toBe(1000 + switchMs(s, ana, s.contents(ana.id).find((e) => e.template === "knife"), s.get(ana.equipment!.weapon)));
    at("wield knife", 600);
    expect(wait(600).ms).toBeGreaterThanOrEqual(ms - 100);
    // Putting it away first is no way round it.
    at("unwield knife", 20_000);
    const stowed = wait(20_000).ms;
    expect(stowed).toBeGreaterThan(0);
    at("wield pipe", 20_000);
    expect(wait(20_000).ms).toBeGreaterThan(stowed);
  });

  it("can't start while you're dazed", () => {
    const { s, ana, at, foe } = setup();
    const knife = s.give(ana, "knife", T0);
    foe();
    ana.conditions = { ...ana.conditions, stunnedUntil: T0 + 1000 };
    expect(text(at("wield knife", 0))).toMatch(/still reeling/);
    delete ana.conditions.stunnedUntil;
    at("wield knife", 0);
    expect(ana.equipment?.weapon).toBe(knife.id);
  });

  it("costs nothing outside a fight", () => {
    const { s, ana, at, wait } = setup();
    s.give(ana, "knife", T0); s.give(ana, "pipe", T0);
    at("wield knife", 0); at("wield pipe", 0);
    expect(wait(0).ms).toBe(0);
    expect(weaponChoices(s, ana, T0).map((w) => w.ms)).toEqual([0, 0]);
  });
});

describe("the weapon menu", () => {
  it("lists each weapon at hand once, with rounds and the wait it will really cost", () => {
    const { s, ana, at, wait, foe } = setup();
    s.give(ana, "knife", T0); s.give(ana, "knife", T0); s.give(ana, "pistol", T0); s.give(ana, "ammo_9mm", T0, 5); s.give(ana, "rope", T0);
    at("wield knife", -60_000);
    const raider = foe();
    const list = weaponChoices(s, ana, T0);
    expect(list.map((w) => [w.name, !!w.held, w.ammo])).toEqual([["battered 9mm pistol", false, "5/8"], [expect.stringContaining("knife"), true, undefined]]);
    expect(list[1]!.ms).toBe(0);
    at(list[0]!.cmd, 0);
    expect(wait(0).ms).toBe(list[0]!.ms);
    expect(s.get(ana.equipment!.weapon)!.id).toBe(list[0]!.id);
    setRange(s, ana, raider, "near", T0);
    expect(weaponChoices(s, ana, T0).map((w) => !!w.outOfReach)).toEqual([false, true]);
  });
});
