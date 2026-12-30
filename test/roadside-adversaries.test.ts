import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import type { Backstory } from "../src/engine/dialog";
import { enemyTier, encounterParty, encounterWeight, roadsideEnemies } from "../src/engine/encounter-scaling";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { encounterPool } from "../src/engine/npc-encounters";
import { ROADSIDE_ADVERSARIES, ROADSIDE_ADVERSARY_HOMES } from "../src/engine/roadside-adversaries";
import { relationship } from "../src/engine/relationships";
import { mulberry32, scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { getArea, ZONES } from "../src/world/world";
import { xpForLevel } from "../src/engine/progression";

const NOW = 1012 * HOUR;
const ids = Object.keys(ROADSIDE_ADVERSARIES);
function setup(id: string) {
  const home = ROADSIDE_ADVERSARY_HOMES[id]!;
  const s = new AreaState(structuredClone(getArea(home.area)!), withConfig({ minds: { enabled: false }, npcs: { variety: false } }), scripted([20]));
  s.zones = ZONES; initArea(s, NOW);
  const n = s.here().find(e => e.template === id)!;
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  const run = (line: string) => {
    const out = handle(s, p.id, line, { now: NOW, realNow: NOW });
    expect(out.host.some(h => h.type === "gm")).toBe(false);
    return out.messages.map(m => plain(m.text)).join("\n");
  };
  return { s, n, p, run };
}

describe("new hostile corridor inhabitants", () => {
  it.each(ids)("%s exists in an unsafe home, with usable gear and authored personal history", id => {
    const { s, n } = setup(id), t = ROADSIDE_ADVERSARIES[id]!;
    expect(n).toBeDefined(); expect(s.area.safe).not.toBe(true);
    expect(n.npc?.temper).toBe("aggressive");
    expect(s.get(n.equipment!.weapon!)?.weapon).toBeDefined();
    expect(n.attrs!.backstory).toEqual(t.attrs!.backstory);
    expect(n.npc!.talk).toHaveLength(3);
    const spawner = s.area.spawns!.find(sp => sp.template === id)!;
    expect(spawner.max).toBe(1); expect(spawner.respawnMinutes).toBeGreaterThanOrEqual(300);
    for (const item of [...t.inventory ?? [], ...t.npc!.loot ?? []]) expect(TEMPLATES[item]?.item, item).toBeDefined();
  });

  it.each(ids)("%s can be encountered in its habitat but never in safe areas or when disabled", id => {
    const home = ROADSIDE_ADVERSARY_HOMES[id]!;
    const s = new AreaState(structuredClone(getArea(home.area)!), withConfig(), scripted([1])); s.zones = ZONES;
    expect(encounterPool(s, true)).toContain(id);
    s.worldFlags[`spawn:${id}`] = 0;
    expect(encounterPool(s, true)).not.toContain(id);
    s.worldFlags[`spawn:${id}`] = 1; s.area.safe = true;
    expect(encounterPool(s, false)).not.toContain(id); expect(encounterPool(s, true)).toEqual([]);
  });

  it.each(ids)("%s keeps a hostile opening, but a successful parley opens its own history", id => {
    const { n, p, run } = setup(id), story = n.attrs!.backstory as Backstory;
    const opening = run(`talk #${n.id}`);
    expect(n.npc!.talk!.some(line => opening.includes(line.replace(/^"|"$/g, "")))).toBe(true);
    expect(run(`ask #${n.id} about history`)).toContain("nothing to say");
    p.stats!.wits = 18;
    run("I'm only passing through");
    expect(relationship(n, p)?.truceUntil).toBeGreaterThan(NOW);
    expect(run(`ask #${n.id} about history`)).toContain(story.past[0]);
    expect(run("What do you do for a living?")).toContain("not telling you about my life");
    relationship(n, p)!.opinion = 30;
    expect(run("What do you do for a living?")).toContain(story.occupation);
  });

  it("gives the shotgun ambusher limited matching ammunition, while weak thieves scale in number", () => {
    const { s, n } = setup("pass_ambusher"), gun = s.get(n.equipment!.weapon!)!;
    expect(gun.weapon!.ammo).toBe("ammo_12g");
    expect(s.countOf(n.id, gun.weapon!.ammo!)).toBe(3);
    expect(enemyTier("pass_ambusher")).toBeGreaterThan(enemyTier("verge_cutpurse"));
    expect(encounterParty("pass_ambusher", 9, mulberry32(1))).toHaveLength(1);
    expect(encounterParty("verge_cutpurse", 20, mulberry32(1))).toHaveLength(4);
    expect(encounterWeight("pass_ambusher", 20)).toBeGreaterThan(encounterWeight("pass_ambusher", 1));
  });

  it("includes road-appropriate newcomers in shared higher-level travel encounters", () => {
    const { s, p } = setup("verge_cutpurse");
    p.player!.xp = xpForLevel(s.config, 20);
    const found = new Set<string>();
    for (let i = 0; i < 200; i++) for (const id of roadsideEnemies(s, [p], `new-roster:${i}`)) found.add(id);
    expect(found.has("verge_cutpurse")).toBe(true);
    expect(found.has("pass_ambusher")).toBe(true);
    expect(found.has("camp_plunderer")).toBe(true);
    expect(found.has("bank_forcer")).toBe(false); // River specialist isn't put on a dry road.
  });
});
