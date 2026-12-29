import { describe, expect, it } from "vitest";
import { withConfig, HOUR, MINUTE } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { initArea, login, newPlayer } from "../src/engine/engine";
import { chooseEncounter, encounterCount, encounterLevel, encounterWeight, enemyTier, roadsideEnemies } from "../src/engine/encounter-scaling";
import { mulberry32, scripted } from "../src/engine/rng";
import { respawn } from "../src/engine/sim";
import { AreaState, Out } from "../src/engine/state";
import { startTrip } from "../src/engine/trips";
import { FACTION_POSTS } from "../src/engine/territory";
import "../src/world/world";
import type { AreaDef } from "../src/engine/types";

const NOW = 1000 * HOUR;
function setup(level = 1, extra: Partial<AreaDef> = {}) {
  const s = new AreaState({ id: "test_road", name: "Road", desc: "", region: "r", outdoor: true,
    tags: ["road", "lit"], exits: [{ dir: "east", to: "elsewhere", kind: "road" }], ...extra }, withConfig({ minds: { enabled: false } }), mulberry32(9));
  initArea(s, NOW);
  const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW);
  p.player!.xp = (level - 1) * s.config.xp.perLevel;
  return { s, p };
}
const enemies = (s: AreaState) => s.here().filter(e => e.npc);
const spawn = { template: "raider", max: 1, respawnMinutes: 60 };

describe("level-aware enemy composition", () => {
  it("increasingly favors stronger authored opponents without excluding weak ones", () => {
    expect(enemyTier("rust_enforcer")).toBeGreaterThan(enemyTier("roadside_cutpurse"));
    expect(encounterWeight("rust_enforcer", 1)).toBe(1);
    expect(encounterWeight("rust_enforcer", 20)).toBeGreaterThan(encounterWeight("rust_enforcer", 10));
    expect(encounterWeight("rust_enforcer", 20)).toBeGreaterThan(encounterWeight("roadside_cutpurse", 20));
    expect(encounterWeight("survivor", 100)).toBe(1);
    const draws = (level: number) => {
      const rng = mulberry32(42), counts = { strong: 0, weak: 0 };
      for (let i = 0; i < 2000; i++) counts[chooseEncounter(["roadside_cutpurse", "rust_enforcer"], level, rng) === "rust_enforcer" ? "strong" : "weak"]++;
      return counts;
    };
    expect(draws(20).strong).toBeGreaterThan(draws(1).strong + 200);
    expect(draws(20).weak).toBeGreaterThan(100);
    expect(encounterWeight("rust_enforcer", 10_000)).toBe(encounterWeight("rust_enforcer", 20));
  });

  it("makes weaker enemies more likely to arrive in larger groups, with finite limits", () => {
    const sample = (id: string, level: number) => {
      const rng = mulberry32(43);
      return Array.from({ length: 1000 }, () => encounterCount(id, level, rng));
    };
    const mean = (xs: number[]) => xs.reduce((sum, x) => sum + x, 0) / xs.length;
    expect(new Set(sample("raider", 1))).toEqual(new Set([1]));
    expect(mean(sample("raider", 20))).toBeGreaterThan(mean(sample("raider", 10)));
    expect(mean(sample("roadside_cutpurse", 20))).toBeGreaterThan(mean(sample("rust_enforcer", 20)));
    expect(Math.max(...sample("raider", 10_000))).toBeLessThanOrEqual(4);
    expect(encounterCount("raider", 20, scripted([1]), 2)).toBe(2);
    expect(encounterCount("raider", 20, scripted([1]), 0)).toBe(0);
    for (const id of ["survivor", "deer", "feral_dog"]) expect(encounterCount(id, 20, scripted([1]))).toBe(1);
  });

  it("protects mixed-level audiences and excludes offline, idle and travelling players", () => {
    const { s, p } = setup(20);
    expect(encounterLevel(s)).toBe(20);
    const novice = newPlayer(s, "Bo", NOW); login(s, novice.id, NOW);
    expect(encounterLevel(s)).toBe(1);
    novice.player!.online = false;
    expect(encounterLevel(s)).toBe(20);
    p.player!.activeAt = NOW - (s.config.idle.afterMinutes + 1) * MINUTE;
    expect(encounterLevel(s)).toBe(1);
    p.player!.activeAt = NOW;
    startTrip(s, p, { kind: "way", dir: "east", verb: "go" }, 100_000, NOW, { destination: "elsewhere" });
    expect(encounterLevel(s)).toBe(1);
    expect(encounterLevel(s, [p])).toBe(20);
  });

  it("keeps roadside rosters stable for a scene and persists their actual fixtures", () => {
    const { s, p } = setup(20);
    const roster = roadsideEnemies(s, [p], "shared-roadside-scene");
    expect(roster.length).toBeGreaterThan(0); expect(roster.length).toBeLessThanOrEqual(4);
    s.rng = mulberry32(999);
    expect(roadsideEnemies(s, [p], "shared-roadside-scene")).toEqual(roster);
    const stop = new AreaState({ ...s.area, id: "journey:test", fixtures: roster }, s.config);
    initArea(stop, NOW);
    const ids = enemies(stop).map(e => e.id);
    initArea(stop, NOW + HOUR);
    expect(enemies(stop).map(e => e.id)).toEqual(ids);
    expect(enemies(stop).map(e => e.template)).toEqual(roster);
    p.player!.xp = 0;
    expect(roadsideEnemies(s, [p], "another-scene")).toEqual(["raider"]);
    s.worldFlags["spawn:raider"] = 0;
    expect(roadsideEnemies(s, [p], "another-scene")).toEqual([]);
  });
});

describe("bounded shared enemy respawns", () => {
  it("refills extra weak slots at the normal rate without changing existing enemies", () => {
    const { s, p } = setup(); s.area.spawns = [spawn]; s.rng = scripted([1]);
    respawn(s, NOW, new Out());
    const original = enemies(s)[0]!, stats = structuredClone(original.stats);
    p.player!.xp = 19 * s.config.xp.perLevel;
    respawn(s, NOW + MINUTE, new Out());
    expect(enemies(s)).toHaveLength(1);
    respawn(s, NOW + HOUR, new Out());
    expect(enemies(s)).toHaveLength(2);
    respawn(s, NOW + 4 * HOUR, new Out());
    expect(enemies(s)).toHaveLength(4);
    expect(original.stats).toEqual(stats);
    expect(new Set(enemies(s).map(e => e.npc!.spawnedBy))).toEqual(new Set([`${s.area.id}:0`]));
    respawn(s, NOW + 5 * HOUR, new Out()); expect(enemies(s)).toHaveLength(4);
  });

  it("uses tougher same-faction replacements but reserves extra slots for weak enemies", () => {
    const { s } = setup(20); s.area.spawns = [spawn]; s.rng = { ...scripted([20]), next: () => 0.999 };
    respawn(s, NOW, new Out());
    const group = enemies(s);
    expect(group).toHaveLength(4);
    expect(enemyTier(group[0]!.template!)).toBeGreaterThan(enemyTier("raider"));
    expect(group.slice(1).every(e => enemyTier(e.template!) <= 2)).toBe(true);
    expect(group.every(e => e.attrs!.faction === "rust_gang")).toBe(true);
    for (const e of group) expect(e.stats!.maxHp).toBe(TEMPLATES[e.template!]!.stats!.maxHp);
  });

  it("counts away members and respects disabled spawners and territory clearances", () => {
    const { s } = setup(20); s.area.spawns = [spawn]; s.rng = scripted([1]);
    for (let i = 0; i < 4; i++) s.away[`away${i}`] = { key: `${s.area.id}:0`, at: NOW };
    respawn(s, NOW, new Out()); expect(enemies(s)).toHaveLength(0);
    s.away = {}; s.worldFlags["spawn:raider"] = 0;
    respawn(s, NOW + HOUR, new Out()); expect(enemies(s)).toHaveLength(0);
    s.worldFlags["spawn:raider"] = 1;
    s.territory = { vacantUntil: NOW + 10 * HOUR } as NonNullable<AreaState["territory"]>;
    respawn(s, NOW + 2 * HOUR, new Out()); expect(enemies(s)).toHaveLength(0);
  });

  it("leaves safe areas, story encounters, faction bases and wildlife at their authored caps", () => {
    for (const extra of [{ safe: true }, { id: Object.keys(FACTION_POSTS)[0]! }, {}]) {
      const { s } = setup(20, extra); s.area.spawns = [{ ...spawn, ...(!Object.keys(extra).length ? { story: "test/stage" } : {}) }];
      const existing = new Set(enemies(s).map(e => e.id));
      respawn(s, NOW, new Out());
      expect(enemies(s).filter(e => !existing.has(e.id)).map(e => e.template)).toEqual(["raider"]);
      expect([...existing].every(id => s.get(id))).toBe(true);
    }
    const { s } = setup(20); s.area.spawns = [{ template: "deer", max: 5, respawnMinutes: 60, wildlife: { capacity: 1 } }];
    respawn(s, NOW, new Out()); expect(enemies(s).map(e => e.template)).toEqual(["deer"]);
  });

  it("caps bonus crowds without reducing an authored larger population", () => {
    const { s } = setup(20); s.rng = scripted([1]); s.area.spawns = [spawn];
    for (let i = 0; i < 11; i++) s.spawn("raider", { area: s.area.id }, NOW);
    respawn(s, NOW, new Out()); expect(enemies(s)).toHaveLength(12);
    const other = setup(20).s; other.rng = scripted([1]); other.area.spawns = [{ ...spawn, max: 15 }];
    respawn(other, NOW, new Out()); expect(enemies(other)).toHaveLength(15);
  });
});
