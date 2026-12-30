import { describe, expect, it } from "vitest";
import { FIREARM_BALANCE, firearmBalance, weaponDamage } from "../src/engine/ballistics";
import { attack } from "../src/engine/combat";
import { compareTwo } from "../src/engine/compare";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { handle, login, newPlayer } from "../src/engine/engine";
import { FIREARM_IDS } from "../src/engine/firearms";
import { plain } from "../src/engine/markup";
import { applyQuality, averageRoll, itemRatings, qualityDetails } from "../src/engine/quality";
import { mod, scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { rangedKind, setRange, weaponTraits } from "../src/engine/tactics";
import { PORTLAND_ITEMS } from "../src/world/portland/items";
import { panelView } from "../src/engine/ui";

const NOW = 1_000 * HOUR;
function setup(id = "pistol", armor?: string) {
  const s = new AreaState({ id: "test", name: "Depot", desc: "", region: "r", outdoor: false, exits: [], tags: ["lit"] }, withConfig(), scripted([20]));
  s.initialized = true; s.now = NOW;
  const p = newPlayer(s, "Ana", NOW);
  login(s, p.id, NOW);
  for (const item of s.contents(p.id)) s.remove(item.id);
  p.equipment = {};
  const gun = s.give(p, id, NOW);
  p.equipment.weapon = gun.id;
  if (gun.weapon!.ammo) s.give(p, gun.weapon!.ammo, NOW, 20);
  const target = s.spawn("raider", { area: s.area.id }, NOW);
  target.stats!.hp = target.stats!.maxHp = 1000;
  target.equipment = {}; target.conditions = { bound: true };
  if (armor) target.equipment.armor = s.give(target, armor, NOW).id;
  // Separate hit/damage rolls from chance rolls, so damage assertions aren't coupled to roll order.
  s.rng.die = sides => sides === 20 ? 10 : Math.ceil(sides / 2);
  s.rng.next = () => 0.5;
  const shoot = () => attack(s, p, target, NOW, { style: "shoot" });
  return { s, p, gun, target, shoot };
}
const damage = (out: ReturnType<typeof attack>) => out.events.find(e => e.type === "attack")?.data?.dmg as number;

describe("firearm balance", () => {
  it.each(["pistol", ...FIREARM_IDS])("%s gains meaningful shot damage while consuming exactly one matching round", id => {
    const { s, p, gun, shoot } = setup(id);
    const profile = firearmBalance(gun.weapon!)!;
    expect(profile).toBeDefined();
    const before = s.countOf(p.id, gun.weapon!.ammo!);
    const baseline = gun.weapon!.damage;
    const out = shoot();
    expect(damage(out)).toBeGreaterThanOrEqual(profile.damageBonus + 1);
    expect(averageRoll(weaponDamage(gun.weapon!))).toBeGreaterThan(averageRoll(baseline) * 1.5);
    expect(s.countOf(p.id, gun.weapon!.ammo!)).toBe(before - 1);
    expect(gun.weapon!.damage).toBe(baseline);
  });

  it.each([
    ["pistol", 16, 17], ["ruger_mark_iv", 14, 14.5], ["ruger_1022", 15, 15.5],
    ["mossberg_500", 25, 26.5], ["remington_870", 26, 27], ["ruger_american", 31, 32],
    ["ruger_mini14", 24, 25], ["winchester_94", 25, 26], ["colt_1911", 20, 21], ["sw_686", 23, 24],
  ] as const)("%s uses the same effective damage in combat and inspection", (id, hit, average) => {
    const { s, p, gun, shoot } = setup(id);
    expect(damage(shoot())).toBe(hit);
    expect(itemRatings(gun).damage).toBe(average);
    expect(qualityDetails(gun).join(" ")).toContain(`Average base damage: ${average}`);
    const inspect = handle(s, p.id, `inspect #${gun.id}`, { now: NOW, realNow: NOW });
    const shown = inspect.messages.map(m => plain(m.text)).join(" ");
    expect(shown).toContain(`${weaponDamage(gun.weapon!)} damage`);
    expect(shown).toContain("ballistic protection still applies");
  });

  it("applies to saved, graded and modified guns without changing or repeatedly boosting their base dice", () => {
    const { s, p, gun, shoot } = setup();
    applyQuality(gun, "superb", 20, "search");
    gun.weapon!.damage = "2d6+6"; // Grade +4 and an existing +2 modification in a saved item.
    const saved = JSON.parse(JSON.stringify(gun)) as Entity;
    s.remove(gun.id); s.add(saved); p.equipment!.weapon = saved.id;
    for (let n = 0; n < 3; n++) expect(itemRatings(saved).damage).toBe(23);
    expect(saved.weapon!.damage).toBe("2d6+6");
    expect(damage(shoot())).toBe(22);
    expect(saved.quality!.tier).toBe("superb");
    expect(TEMPLATES.pistol!.weapon!.damage).toBe("2d6");
  });

  it.each([
    ["ruger_1022", 16.5, 16], ["ruger_mini14", 26, 25], ["ruger_american", 33, 32],
  ] as const)("a saved Fine %s out-hits Fine spears, and inventory shows the effective shot damage", (id, average, hit) => {
    const { s, p, gun, target } = setup(id);
    applyQuality(gun, "fine", 5, "search");
    const base = gun.weapon!.damage;
    const saved = JSON.parse(JSON.stringify(gun)) as Entity;
    s.remove(gun.id); s.add(saved); p.equipment!.weapon = saved.id;
    p.stats!.str = 18; // Spears also get the strong wielder's damage bonus.
    const ammoBefore = s.countOf(p.id, saved.weapon!.ammo!);
    expect(damage(attack(s, p, target, NOW, { style: "shoot" }))).toBe(hit);
    expect(s.countOf(p.id, saved.weapon!.ammo!)).toBe(ammoBefore - 1);
    expect(itemRatings(saved).damage).toBe(average);
    const row = panelView(s, p, NOW).items.find(i => i.id === saved.id)!;
    expect(row.damage).toEqual({ dice: weaponDamage(saved.weapon!), average, per: "shot" });
    expect(saved.weapon!.damage).toBe(base);

    const spears = [TEMPLATES.spear!, TEMPLATES.boar_spear!, PORTLAND_ITEMS.pdx_rebar_spear!, PORTLAND_ITEMS.pdx_harpoon!];
    for (const [n, def] of spears.entries()) {
      const spear = { ...structuredClone(def), id: `spear-${n}`, loc: { in: p.id }, updatedAt: NOW } as Entity;
      applyQuality(spear, "fine", 5, "search"); s.add(spear);
      p.equipment!.weapon = spear.id;
      expect(average).toBeGreaterThan(itemRatings(spear).damage + mod(p.stats!.str));
      expect(hit).toBeGreaterThan(damage(attack(s, p, target, NOW, { style: "stab" })));
      expect(panelView(s, p, NOW).items.find(i => i.id === spear.id)!.damage).toEqual({
        dice: spear.weapon!.damage, average: itemRatings(spear).damage, per: "hit",
      });
    }
  });

  it("keeps the firearm bonus out of an empty Fine Ruger's melee fallback", () => {
    const { s, p, gun, target } = setup("ruger_1022");
    applyQuality(gun, "fine", 5, "search");
    s.consume(p.id, "ammo_22lr", s.countOf(p.id, "ammo_22lr"));
    const out = attack(s, p, target, NOW, { style: "shoot" });
    expect(out.messages.some(m => m.text.includes("empty"))).toBe(true);
    expect(damage(out)).toBeLessThan(6);
    expect(gun.weapon!.damage).toBe("1d8+2");
  });

  it("treats guns as stronger when comparing them to bows", () => {
    const { s, p, gun } = setup();
    const bow = s.give(p, "recurve_bow", NOW);
    const comparison = compareTwo(s, p, gun, bow)!;
    expect(comparison.diffs.some(d => d.good && d.text.includes("damage"))).toBe(true);
  });

  it("treats bolt-action and rimfire rifles as guns rather than bows or pistols", () => {
    for (const id of ["ruger_american", "ruger_1022"]) {
      const { gun } = setup(id);
      expect(rangedKind(gun.weapon!, gun)).toBe("rifle");
      expect(weaponTraits(gun.weapon!, gun)).toMatchObject({ loud: true, draw: false, recover: 0, magazine: 5 });
    }
  });

  it("bypasses ordinary armor while preserving ballistic protection and its reduction in wound chance", () => {
    const bare = setup(), leather = setup("pistol", "leather_jacket"), vest = setup("pistol", "ballistic_vest"), plate = setup("pistol", "plate_carrier");
    for (const g of [bare, leather, vest, plate]) g.s.rng.next = () => 0.6;
    const bareDamage = damage(bare.shoot());
    expect(damage(leather.shoot())).toBe(bareDamage);
    expect(damage(vest.shoot())).toBe(bareDamage - 3);
    expect(damage(plate.shoot())).toBe(bareDamage - 4);
    expect(bare.target.conditions!.bleeding).toBeDefined();
    expect(vest.target.conditions!.bleeding).toBeUndefined();
    expect(plate.target.conditions!.bleeding).toBeUndefined();
  });

  it("a shot creates a faster bleed and worsens a lesser wound without stacking damage rates", () => {
    const { target, shoot } = setup();
    target.conditions!.bleeding = { since: NOW, until: NOW + 10 * MINUTE, perMinute: 0.2 };
    expect(shoot().messages.some(m => m.text.includes("worsens your bleeding"))).toBe(true);
    expect(target.conditions!.bleeding!.perMinute).toBe(0.75);
    expect(target.conditions!.bleeding!.until).toBe(NOW + 60 * MINUTE);
    shoot();
    expect(target.conditions!.bleeding!.perMinute).toBe(0.75);
  });

  it("retains gunshot bleeding when the player is knocked unconscious", () => {
    const { s, p } = setup();
    const victim = newPlayer(s, "Ben", NOW);
    victim.stats!.hp = 1; victim.equipment = {}; victim.conditions = { bound: true };
    attack(s, p, victim, NOW, { style: "shoot" });
    expect(victim.conditions.unconsciousUntil).toBeGreaterThan(NOW);
    expect(victim.conditions.bleeding!.perMinute).toBe(0.75);
    expect(victim.stats!.hp).toBe(0);
  });

  it("enemy gunfire uses the same damage and wound rules", () => {
    const { s, gun, target, p } = setup();
    gun.loc = { in: target.id }; target.equipment!.weapon = gun.id;
    s.give(target, "ammo_9mm", NOW, 10);
    target.conditions = {}; p.conditions = { bound: true }; p.equipment = {};
    p.stats!.hp = p.stats!.maxHp = 100;
    expect(damage(attack(s, target, p, NOW, { style: "shoot" }))).toBe(16 + 1); // One more for a raider's practice at it (squads.ts).
    expect(p.conditions.bleeding!.perMinute).toBe(0.75);
  });

  it("keeps firearm bonuses out of bows, slings, thrown guns and pistol-whipping", () => {
    for (const id of ["recurve_bow", "hunting_crossbow", "pdx_slingshot"]) {
      const w = (TEMPLATES[id] ?? PORTLAND_ITEMS[id])!.weapon!;
      expect(firearmBalance(w)).toBeUndefined();
      expect(weaponDamage(w)).toBe(w.damage);
    }
    const bash = setup(), empty = setup(), thrown = setup();
    empty.s.consume(empty.p.id, "ammo_9mm", 20);
    const bashDamage = damage(attack(bash.s, bash.p, bash.target, NOW, { style: "bash" }));
    expect(damage(empty.shoot())).toBe(bashDamage);
    expect(bashDamage).toBeLessThan(6);
    expect(damage(attack(thrown.s, thrown.p, thrown.target, NOW, { style: "throw", thrown: thrown.gun }))).toBeLessThan(12);
    expect(empty.target.conditions!.bleeding).toBeUndefined();
  });

  it("misses still spend a round and do not create wounds", () => {
    const { s, p, gun, target, shoot } = setup();
    target.conditions = {};
    s.rng.die = () => 1;
    const before = s.countOf(p.id, "ammo_9mm");
    const out = shoot();
    expect(out.events.some(e => e.type === "miss")).toBe(true);
    expect(target.conditions.bleeding).toBeUndefined();
    expect(s.countOf(p.id, gun.weapon!.ammo!)).toBe(before - 1);
  });

  it("reloads still take an action without free damage", () => {
    const { gun, shoot, target } = setup();
    gun.attrs = { ...gun.attrs, spent: weaponTraits(gun.weapon!, gun).magazine };
    const out = shoot();
    expect(out.messages.some(m => m.text.includes("reload"))).toBe(true);
    expect(out.events.some(e => e.type === "attack")).toBe(false);
    expect(target.stats!.hp).toBe(1000);
  });

  it("retains range accuracy penalties for powerful shotguns", () => {
    for (const band of ["near", "far"] as const) {
      const { s, p, target, gun } = setup("mossberg_500");
      expect(FIREARM_BALANCE[gun.weapon!.ammo!]!.damageBonus).toBe(16);
      target.conditions = {};
      target.stats!.agi = 16;
      s.rng.die = sides => sides === 20 ? 14 : Math.ceil(sides / 2);
      setRange(s, p, target, band, NOW);
      const out = attack(s, p, target, NOW, { style: "shoot" });
      expect(out.events.some(e => e.type === (band === "near" ? "attack" : "miss"))).toBe(true);
    }
  });
});
