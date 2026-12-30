import { describe, expect, it } from "vitest";
import { attack, npcTurn } from "../src/engine/combat";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { freeCraft } from "../src/engine/freecraft";
import { plain } from "../src/engine/markup";
import { protectedPickup } from "../src/engine/loot";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { coverHere, coverOf, rangeBetween, setRange, weaponTraits } from "../src/engine/tactics";
import type { Entity } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 16 * HOUR; // broad daylight: the dark has its own say in shooting
let clock = 1_000_000;
function setup(areaId = "main_street", seed = 7) {
  const s = new AreaState(getArea(areaId)!, withConfig({ minds: { enabled: false } } as never), mulberry32(seed));
  s.zones = ZONES;
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const ana = newPlayer(s, "Ana", T0);
  login(s, ana.id, T0);
  for (const e of s.contents(ana.id)) s.remove(e.id);
  ana.stats!.hp = ana.stats!.maxHp = 500;
  const run = (line: string) => {
    clock += 10_000;
    const o = handle(s, ana.id, line, { now: T0, realNow: clock });
    return plain(o.messages.filter((m) => m.to === "room" || m.to.includes(ana.id)).map((m) => m.text).join("\n"));
  };
  const foe = (tpl = "raider") => {
    const e = s.spawn(tpl, { area: s.area.id }, T0);
    e.stats!.hp = e.stats!.maxHp = 500;
    // Some raiders carry a gun; these tests want the club.
    const gun = s.get(e.equipment?.weapon);
    if (gun?.weapon?.ranged) {
      for (const x of s.contents(e.id)) if (x.id === gun.id || x.template?.startsWith("ammo_")) s.remove(x.id);
      const club = s.contents(e.id).find((x) => x.weapon && !x.weapon.ranged);
      e.equipment = { ...e.equipment, weapon: club?.id };
    }
    return e;
  };
  return { s, ana, run, foe };
}
const wield = (s: AreaState, p: Entity, tpl: string) => {
  const i = s.give(p, tpl, T0);
  p.equipment = { ...p.equipment, weapon: i.id };
  return i;
};
const hits = (o: { events: { type: string; actor?: string }[] }, by: string) => o.events.filter((e) => e.type === "attack" && e.actor === by).length;

describe("range", () => {
  it("an opening shot starts near, and a melee raider spends its turn charging", () => {
    const { s, ana, foe } = setup();
    const raider = foe();
    wield(s, ana, "pistol");
    s.give(ana, "ammo_9mm", T0, 10);
    attack(s, ana, raider, T0, { style: "shoot" });
    expect(rangeBetween(s, ana, raider, T0)).toBe("near");
    raider.attrs!.target = ana.id;
    const turn = npcTurn(s, raider, T0, 50_000_000);
    expect(plain(turn.messages.map((m) => m.text).join("\n"))).toMatch(/(?:charges|in on|at|rushes) you/);
    expect(hits(turn, raider.id)).toBe(0);
    expect(rangeBetween(s, ana, raider, T0)).toBe("close");
  });

  it("swinging at someone further off closes in instead", () => {
    const { s, ana, foe, run } = setup();
    const raider = foe();
    wield(s, ana, "knife");
    setRange(s, ana, raider, "near", T0);
    expect(run("attack raider")).toMatch(/^You (?:close in on|cross|run at|cover the last)/m);
    expect(rangeBetween(s, ana, raider, T0)).toBe("close");
  });

  it("backing off opens distance, if you can get away", () => {
    const { s, ana, foe, run } = setup("main_street", 3);
    const raider = foe();
    raider.attrs = { ...raider.attrs, target: ana.id };
    let tries = 0;
    while (rangeBetween(s, ana, raider, T0) === "close" && tries++ < 20) run("back off");
    expect(rangeBetween(s, ana, raider, T0)).toBe("near");
    run("retreat");
    expect(rangeBetween(s, ana, raider, T0)).toBe("far");
  });
});

describe("cover", () => {
  it("finds cover in what the room describes, and none in open ground", () => {
    const { s } = setup();
    expect(coverHere(s)?.name).toBe("the abandoned cars");
    const open = setup("fields");
    expect(coverHere(open.s)).toBeUndefined();
    expect(open.run("take cover")).toMatch(/nothing here solid enough/);
  });

  it("makes ranged attacks miss more, and charging leaves it", () => {
    const shots = (covered: boolean) => {
      const { s, ana, foe, run } = setup("main_street", 11);
      // Keep the accuracy-test subject conscious through all 200 shots.
      ana.stats!.hp = ana.stats!.maxHp = 10_000;
      const raider = foe();
      wield(s, ana, "knife");
      if (covered) expect(run("take cover")).toMatch(/You duck behind the abandoned cars/);
      const shooter = foe("raider");
      const gun = wield(s, shooter, "pistol");
      // Use the same hit rolls with and without cover, independent of wound/jam rolls.
      let hitRoll = 0;
      s.rng.die = sides => sides === 20 ? (hitRoll++ % 20) + 1 : Math.ceil(sides / 2);
      s.rng.next = () => 0.99;
      let landed = 0;
      for (let i = 0; i < 200; i++) {
        gun.attrs = { ...gun.attrs, spent: 0 };
        s.give(shooter, "ammo_9mm", T0, 1);
        setRange(s, shooter, ana, "near", T0);
        landed += hits(attack(s, shooter, ana, T0, { style: "shoot" }), shooter.id);
      }
      if (covered) {
        setRange(s, ana, raider, "near", T0);
        run("attack raider");
        expect(coverOf(s, ana)).toBeUndefined();
      }
      return landed;
    };
    expect(shots(true)).toBeLessThan(shots(false) - 30);
  });
});

describe("guns and bows", () => {
  it("counts the magazine down, then reloads instead of firing; rounds stay in the pack until fired", () => {
    const { s, ana, foe, run } = setup();
    foe().conditions = { bound: true };
    const gun = wield(s, ana, "pistol");
    s.give(ana, "ammo_9mm", T0, 10);
    expect(weaponTraits(gun.weapon!, gun).magazine).toBe(8);
    for (let i = 0; i < 8; i++) run("shoot raider");
    expect(s.countOf(ana.id, "ammo_9mm")).toBe(2);
    expect(run("shoot raider")).toMatch(/Empty\. You reload a battered 9mm pistol \(2\/8\)/);
    expect(s.countOf(ana.id, "ammo_9mm")).toBe(2);
    expect(run("reload")).toMatch(/already loaded/);
    run("shoot raider");
    s.give(ana, "ammo_9mm", T0, 20);
    expect(run("reload")).toMatch(/\(8\/8\)/);
    s.consume(ana.id, "ammo_9mm", s.countOf(ana.id, "ammo_9mm"));
    expect(run("reload")).toMatch(/nothing to load/);
  });

  it("a gunshot sends animals running", () => {
    const { s, ana, foe } = setup("fields");
    const rabbit = foe("rabbit");
    const raider = foe();
    wield(s, ana, "pistol");
    s.give(ana, "ammo_9mm", T0, 8);
    const o = attack(s, ana, raider, T0, { style: "shoot" });
    expect(plain(o.messages.map((m) => m.text).join("\n"))).toMatch(/crack of the shot/);
    expect(o.transfers.some((t) => t.entity === rabbit.id)).toBe(true);
  });

  it("bows shoot arrows you can often pick up again, and can be made by hand", () => {
    const { s, ana, foe } = setup();
    const raider = foe();
    wield(s, ana, "pdx_compound_bow");
    s.give(ana, "pdx_arrow", T0, 30);
    for (let i = 0; i < 30; i++) attack(s, ana, raider, T0, { style: "shoot" });
    const ground = s.here().filter((e) => e.template === "pdx_arrow").reduce((n, e) => n + (e.item?.qty ?? 1), 0);
    expect(ground).toBeGreaterThan(8);
    expect(ground).toBeLessThan(30);
    const arrows = s.here().filter(e => e.template === "pdx_arrow");
    expect(arrows.every(e => protectedPickup(s, e, T0 + 24 * HOUR))).toBe(true);
    s.give(ana, "plank", T0);
    s.give(ana, "rope", T0);
    s.give(ana, "knife", T0);
    expect(plain(freeCraft(s, ana, "longbow", T0, false)!.out.messages.map((m) => m.text).join(" "))).toMatch(/plank longbow/);
    const bow = s.contents(ana.id).find((e) => e.template === "crafted_thing")!;
    expect(bow.weapon).toMatchObject({ ranged: true, ammo: "pdx_arrow", draw: true });
    s.give(ana, "firewood", T0);
    s.give(ana, "bone", T0);
    const before = s.countOf(ana.id, "pdx_arrow");
    freeCraft(s, ana, "arrows", T0, false);
    expect(s.countOf(ana.id, "pdx_arrow")).toBe(before + 4);
  });
});

describe("switching and two weapons", () => {
  it("'switch' goes back to the last weapon", () => {
    const { s, ana, run } = setup();
    s.give(ana, "knife", T0);
    s.give(ana, "pipe", T0);
    run("wield knife");
    run("wield pipe");
    expect(s.get(ana.equipment!.weapon)!.template).toBe("pipe");
    run("switch");
    expect(s.get(ana.equipment!.weapon)!.template).toBe("knife");
  });

  it("changing weapons mid-fight takes a moment", () => {
    const { s, ana, foe } = setup();
    const raider = foe();
    raider.attrs = { ...raider.attrs, target: ana.id };
    s.give(ana, "knife", T0);
    s.give(ana, "pipe", T0);
    handle(s, ana.id, "wield knife", { now: T0, realNow: 10_000_000 });
    const swapped = handle(s, ana.id, "wield pipe", { now: T0, realNow: 20_000_000 });
    expect(plain(swapped.messages.map((m) => m.text).join(" "))).toMatch(/wield/);
    const tooSoon = handle(s, ana.id, "attack raider", { now: T0, realNow: 20_000_000 + 100 });
    expect(plain(tooSoon.messages.map((m) => m.text).join(" "))).toMatch(/still getting a length of steel pipe ready/);
  });

  it("dual-wields two light weapons for an extra strike, but not a two-hander", () => {
    const { s, ana, foe, run } = setup();
    const raider = foe();
    s.give(ana, "knife", T0, 2);
    run("wield knife");
    expect(run("wield knife in off hand")).toMatch(/off hand/);
    expect(ana.equipment?.offhand).toBeDefined();
    let both = 0;
    for (let i = 0; i < 10; i++) {
      const o = attack(s, ana, raider, T0);
      both += o.events.filter((e) => (e.type === "attack" || e.type === "miss") && e.actor === ana.id).length >= 2 ? 1 : 0;
    }
    expect(both).toBe(10);
    s.give(ana, "spear", T0);
    run("wield spear");
    expect(ana.equipment?.offhand).toBeUndefined();
    expect(run("wield knife in off hand")).toMatch(/needs both hands/);
    s.give(ana, "pipe", T0);
    run("wield knife");
    expect(run("dual wield pipe")).toMatch(/too heavy|both hands/);
    run("wield knife in left hand");
    expect(run("unwield off hand")).toMatch(/stop holding/);
  });
});
