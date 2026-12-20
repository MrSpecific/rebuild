import { describe, expect, it } from "vitest";
import { attack, npcTurn } from "../src/engine/combat";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { maxDurability } from "../src/engine/interact";
import { plain } from "../src/engine/markup";
import { hearGunshot } from "../src/engine/noise";
import { mulberry32, scripted, type Rng } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { setRange } from "../src/engine/tactics";
import type { Entity } from "../src/engine/types";
import { fightView, panelView } from "../src/engine/ui";
import { UPKEEP, careKind, jamChance, soil, upkeepDamage, upkeepLine } from "../src/engine/upkeep";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 12 * HOUR;
let clock = 1_000_000;

function setup(areaId = "main_street", rng: Rng = mulberry32(7)) {
  const s = new AreaState(getArea(areaId)!, withConfig({ minds: { enabled: false } } as never), rng);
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
  return { s, ana, run };
}
const hold = (s: AreaState, p: Entity, tpl: string) => {
  const i = s.give(p, tpl, T0);
  p.equipment = { ...p.equipment, weapon: i.id };
  return i;
};
const target = (s: AreaState) => {
  const e = s.spawn("rat_swarm", { area: s.area.id }, T0);
  e.stats!.hp = e.stats!.maxHp = 500;
  e.conditions = { ...e.conditions, bound: { by: "test", at: T0 } } as never;
  return e;
};

describe("weapon upkeep", () => {
  it("knows which weapons need sharpening, cleaning or waxing, and clubs need none", () => {
    const { s, ana } = setup();
    expect(careKind(s.give(ana, "knife", T0))).toBe("blade");
    expect(careKind(s.give(ana, "glock_19", T0))).toBe("gun");
    expect(careKind(s.give(ana, "pipe", T0))).toBeUndefined();
  });

  it("weapons last three times as long as their set durability", () => {
    const { s, ana } = setup();
    const shiv = s.give(ana, "shiv", T0);
    expect(maxDurability(shiv)).toBe(3 * 8);
    expect(maxDurability(s.give(ana, "knife", T0))).toBe(360);
  });

  it("a blade dulls with use and hits for less, and a whetstone puts the edge back", () => {
    const { s, ana, run } = setup();
    const knife = hold(s, ana, "knife");
    soil(s, knife, UPKEEP.dullAt);
    expect(upkeepDamage(knife)).toBe(-1);
    expect(plain(upkeepLine(knife))).toMatch(/Condition: dull, so it hits for less/);
    expect(panelView(s, ana, T0).items.find((i) => i.name.includes("knife"))?.tags).toContain("dull");
    expect(run("sharpen knife")).toMatch(/You need a whetstone/);
    s.give(ana, "whetstone", T0);
    expect(run("sharpen")).toMatch(/until the edge bites again\. Razor sharp/);
    expect(knife.attrs?.grime).toBe(0);
    expect(upkeepDamage(knife)).toBe(1);
    // The fresh edge wears off first, then the grime starts again.
    soil(s, knife, UPKEEP.keenPerQuality * 3);
    expect(upkeepDamage(knife)).toBe(0);
  });

  it("looking after a weapon mends a little of its damage", () => {
    const { s, ana, run } = setup();
    const knife = hold(s, ana, "knife");
    knife.attrs = { ...knife.attrs, worn: 200, grime: 30 };
    s.give(ana, "whetstone", T0);
    run("sharpen knife");
    expect(knife.attrs.worn).toBeLessThan(200);
  });

  it("a fouled gun can jam (no round spent), and cleaning it stops that", () => {
    const { s, ana, run } = setup("main_street", scripted([1]));
    const gun = hold(s, ana, "glock_19");
    s.give(ana, "ammo_9mm", T0, 10);
    gun.attrs = { ...gun.attrs, grime: 200 };
    expect(jamChance(gun)).toBe(UPKEEP.maxJam);
    const rat = target(s);
    const o = attack(s, ana, rat, T0, { style: "shoot" });
    expect(plain(o.messages.map((m) => m.text).join("\n"))).toMatch(/jams!/);
    expect(s.countOf(ana.id, "ammo_9mm")).toBe(10);
    // Plain oil will do, poorly; a kit does it properly.
    s.give(ana, "oil_can", T0);
    expect(run("clean glock")).toMatch(/strip, clean and oil/);
    expect(gun.attrs.keen).toBe(UPKEEP.keenPerQuality);
    gun.attrs.grime = 200; gun.attrs.keen = 0;
    s.give(ana, "gun_cleaning_kit", T0);
    run("clean glock");
    expect(gun.attrs.keen).toBe(UPKEEP.keenPerQuality * 3);
    expect(jamChance(gun)).toBe(0);
  });

  it("says which verb fits, and waits until the fight is over", () => {
    const { s, ana, run } = setup();
    hold(s, ana, "knife");
    s.give(ana, "whetstone", T0);
    expect(run("clean knife")).toMatch(/Try 'sharpen knife'/);
    expect(run("sharpen pipe")).toMatch(/aren't carrying/);
    const raider = s.spawn("rat_swarm", { area: s.area.id }, T0);
    raider.attrs = { ...raider.attrs, target: ana.id };
    expect(run("sharpen knife")).toMatch(/Not with a fight on/);
  });
});

describe("armed NPCs", () => {
  it("some carry a gun with a few rounds, keeping their club in the pack", () => {
    const { s } = setup("main_street", scripted([1]));
    const sentry = s.spawn("rogue_sentry", { area: s.area.id }, T0);
    const gun = s.get(sentry.equipment?.weapon)!;
    expect(gun.weapon?.ranged).toBe(true);
    expect(s.countOf(sentry.id, gun.weapon!.ammo!)).toBeGreaterThan(0);
    expect(s.contents(sentry.id).some((x) => x.template === "pipe")).toBe(true);
  });

  it("out of rounds, they put the gun away and come on with the club", () => {
    const { s, ana } = setup("main_street", scripted([1]));
    const sentry = s.spawn("rogue_sentry", { area: s.area.id }, T0);
    const gun = s.get(sentry.equipment?.weapon)!;
    s.consume(sentry.id, gun.weapon!.ammo!, s.countOf(sentry.id, gun.weapon!.ammo!));
    sentry.attrs = { ...sentry.attrs, target: ana.id };
    const o = npcTurn(s, sentry, T0, 50_000_000);
    expect(plain(o.messages.map((m) => m.text).join("\n"))).toMatch(/gives up on the empty gun/);
    expect(s.get(sentry.equipment?.weapon)?.template).toBe("pipe");
  });
});

describe("gunshots next door", () => {
  it("a shot tells the neighbouring areas, at most once a minute", () => {
    const { s, ana } = setup();
    hold(s, ana, "glock_19");
    s.give(ana, "ammo_9mm", T0, 10);
    const rat = target(s);
    const first = attack(s, ana, rat, T0, { style: "shoot" });
    expect(first.host).toContainEqual(expect.objectContaining({ type: "noise", kind: "gunshot", from: "main_street" }));
    const second = attack(s, ana, rat, T0 + 1000, { style: "shoot" });
    expect(second.host.some((h) => h.type === "noise")).toBe(false);
  });

  it("players next door hear which way it came from, and a raider goes to look", () => {
    const { s, ana } = setup("main_street", scripted([1]));
    const raider = s.spawn("raider", { area: s.area.id }, T0);
    const o = hearGunshot(s, "overpass", T0);
    const text = plain(o.messages.map((m) => m.text).join("\n"));
    expect(text).toMatch(/A gunshot cracks somewhere to the east/);
    expect(o.transfers).toContainEqual(expect.objectContaining({ entity: raider.id, to: "overpass" }));
    expect(ana.loc.area).toBe("main_street");
  });
});

describe("fight panel", () => {
  it("shows foes with their range and cover, your weapon's rounds, and cover you could take", () => {
    const { s, ana } = setup();
    const gun = hold(s, ana, "glock_19");
    s.give(ana, "ammo_9mm", T0, 10);
    gun.attrs = { ...gun.attrs, spent: 3 };
    const foe = s.spawn("rat_swarm", { area: s.area.id }, T0);
    foe.attrs = { ...foe.attrs, target: ana.id };
    setRange(s, ana, foe, "near", T0);
    const v = fightView(s, ana, T0)!;
    expect(v.foes[0]).toMatchObject({ range: "near", health: "unhurt" });
    expect(v.loaded).toBe("5/8");
    expect(v.canReload).toBe(true);
    expect(v.cover).toBeUndefined();
    expect(panelView(s, ana, T0).fight).toBeDefined();
    s.remove(foe.id);
    expect(fightView(s, ana, T0)).toBeUndefined();
  });
});
