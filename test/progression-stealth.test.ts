import { describe, expect, it } from "vitest";
import { attack, defenseOf, grantXp, npcTurn } from "../src/engine/combat";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { arrive, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { ensureMind, setGoal, think } from "../src/engine/minds";
import { keepLevel, levelFor, practice, xpForLevel, powerThreshold, skillLevel, skillPower, skillThreshold, skillXp } from "../src/engine/progression";
import { scripted } from "../src/engine/rng";
import { AreaState, Out } from "../src/engine/state";
import { beginConcealment, canSee, checkObservers, concealed, detect } from "../src/engine/stealth";
import { hasStatus } from "../src/engine/statuses";
import { panelView } from "../src/engine/ui";
import type { AreaDef, Entity, Outcome, Skill } from "../src/engine/types";

const NOW = 1000 * HOUR;
const camp: AreaDef = { id: "camp", name: "Camp", desc: "Quiet ruins.", region: "r", outdoor: false, tags: ["shelter", "lit", "fire"], exits: [{ dir: "north", to: "road" }], finds: { easy: ["rag"], medium: ["canned_food"], hard: ["knife"] } };
const text = (out: Outcome) => out.messages.map((m) => plain(m.text)).join("\n");
function setup(area: AreaDef = camp) {
  const s = new AreaState(structuredClone(area), withConfig({ minds: { enabled: false } }), scripted([10]));
  initArea(s, NOW);
  const a = newPlayer(s, "Ana", NOW); login(s, a.id, NOW);
  a.needs = { hunger: 40, thirst: 30, energy: 100 };
  const run = (line: string, now = NOW) => handle(s, a.id, line, { now, realNow: now });
  const level = (who: Entity, skill: Skill, value: number) => { (who.skills ??= {})[skill] = { xp: powerThreshold(s, value) }; };
  return { s, a, run, level };
}

describe("use-based skills and stat growth", () => {
  it("learns from success and failure and limits repeated practice", () => {
    const { s, a } = setup(); const out = new Out();
    practice(s, a, "stealth", NOW, out);
    practice(s, a, "stealth", NOW + 1000, out);
    expect(skillXp(s, a, "stealth")).toBe(3);
    practice(s, a, "stealth", NOW + MINUTE, out, false);
    expect(skillXp(s, a, "stealth")).toBe(4);
    for (let i = 2; i < 6; i++) practice(s, a, "stealth", NOW + i * MINUTE, out);
    expect(skillLevel(s, a, "stealth")).toBe(3);
    expect(a.player!.xp).toBe(9);
    expect(text(out)).toContain("Stealth improves");
    expect(a.statPractice!.agi).toBe(16);
    for (let i = 6; i < 300; i++) practice(s, a, "stealth", NOW + i * MINUTE, out);
    expect(skillLevel(s, a, "stealth")).toBeGreaterThan(25);
    expect(skillLevel(s, a, "stealth")).toBeLessThan(45);
  });

  it("lets formerly mastered skills keep growing without changing existing practice thresholds", () => {
    const { s, a, run } = setup();
    const old = new AreaState(structuredClone(camp), withConfig({ progression: { skillCap: 100, statCap: 30 } }));
    for (let level = 0; level <= 100; level++) expect(skillThreshold(s, level)).toBe(skillThreshold(old, level));
    a.skills = { stealth: { xp: skillThreshold(old, 100) } };
    expect(skillLevel(s, a, "stealth")).toBe(100);
    expect(text(run("skills"))).toContain("Stealth: 100/200 (");
    expect(text(run("skills"))).not.toContain("mastered");
    const xp = a.player!.xp;
    practice(s, a, "stealth", NOW, new Out());
    expect(skillXp(s, a, "stealth")).toBeGreaterThan(skillThreshold(old, 100));
    expect(a.player!.xp).toBe(xp); // Raising the cap itself does not replay level rewards.
    a.skills.stealth!.xp = skillThreshold(s, 101) - 0.1;
    practice(s, a, "stealth", NOW + MINUTE, new Out());
    expect(skillLevel(s, a, "stealth")).toBe(101);
    expect(a.player!.xp).toBeGreaterThan(xp);
  });

  it("caps new skill growth at 200, reports mastery there, and preserves it across saves and travel", () => {
    const { s, a, run } = setup();
    for (let level = 101; level <= 200; level++) expect(skillThreshold(s, level)).toBeGreaterThan(skillThreshold(s, level - 1));
    a.skills = { stealth: { xp: skillThreshold(s, 200) - 0.1 } };
    practice(s, a, "stealth", NOW, new Out());
    expect(skillXp(s, a, "stealth")).toBe(skillThreshold(s, 200));
    expect(skillLevel(s, a, "stealth")).toBe(200);
    expect(skillPower(s, a, "stealth")).toBe(27);
    expect(text(run("skills"))).toContain("Stealth: 200/200 (mastered)");
    const xp = a.player!.xp;
    practice(s, a, "stealth", NOW + MINUTE, new Out());
    expect(skillXp(s, a, "stealth")).toBe(skillThreshold(s, 200));
    expect(a.player!.xp).toBe(xp);
    a.stats!.agi = 60;
    const destination = setup({ ...camp, id: "road" }).s;
    const saved = destination.receive(JSON.parse(JSON.stringify(s.extract(a.id))))!;
    expect(saved.skills).toEqual(a.skills);
    expect(saved.stats!.agi).toBe(60);
    expect(skillLevel(destination, saved, "stealth")).toBe(200);
  });

  it("gives everybody the same power for the practice they already had, and more to come", () => {
    const { s, a } = setup();
    // The old scale: level n took 5n(n+1) practice, up to 10.
    for (let xp = 0; xp <= 550; xp++) {
      let old = 0; while (old < 10 && xp >= 5 * (old + 1) * (old + 2)) old++;
      a.skills = { melee: { xp } };
      expect(skillPower(s, a, "melee"), `${xp}`).toBe(old);
    }
    expect(skillLevel(s, a, "melee")).toBe(30);
    for (let l = 1; l <= 100; l++) expect(skillThreshold(s, l)).toBeGreaterThan(skillThreshold(s, l - 1));
    a.skills = { melee: { xp: skillThreshold(s, 100) } };
    expect(skillPower(s, a, "melee")).toBe(17);
    expect(powerThreshold(s, 17)).toBe(skillThreshold(s, 100));
  });

  it("lets the people of the world learn, but only so far", () => {
    const { s } = setup(); const raider = s.spawn("raider", { area: s.area.id }, NOW);
    for (let i = 0; i < 1000; i++) practice(s, raider, "melee", NOW + i * MINUTE, new Out());
    expect(skillLevel(s, raider, "melee")).toBe(30);
  });

  it("raises practiced stats on level-up, handles multi-level rewards, and preserves capped stats", () => {
    const { s, a } = setup();
    a.statPractice = { agi: 30, wits: 10 };
    const oldHp = a.stats!.maxHp;
    grantXp(s, a, xpForLevel(s.config, 3));
    expect(a.stats!.agi).toBe(13);
    expect(a.stats!.wits).toBe(13);
    expect(a.stats!.maxHp).toBe(oldHp + 8);
    expect(a.statPractice).toEqual({});
    a.stats!.agi = 60; a.statPractice = { agi: 100, str: 20 };
    a.stats!.hp = 5;
    grantXp(s, a, xpForLevel(s.config, 4) - a.player!.xp);
    expect(a.stats!.agi).toBe(60); expect(a.stats!.str).toBe(13);
    // A quarter of it back, not all of it.
    expect(a.stats!.hp).toBe(5 + Math.round(a.stats!.maxHp * 0.25));
    a.stats!.hp = a.stats!.maxHp - 1;
    grantXp(s, a, xpForLevel(s.config, 5) - a.player!.xp);
    expect(a.stats!.hp).toBe(a.stats!.maxHp);
  });

  it("grows stats beyond the old cap and stops at 60 even with several levels earned together", () => {
    const { s, a } = setup();
    Object.assign(a.stats!, { str: 30, agi: 30, end: 30, wits: 30 });
    a.statPractice = { agi: 100 };
    grantXp(s, a, xpForLevel(s.config, 2));
    expect(a.stats!.agi).toBe(31);
    Object.assign(a.stats!, { str: 60, agi: 59, end: 60, wits: 60 });
    a.statPractice = { agi: 100 };
    const hp = a.stats!.maxHp;
    grantXp(s, a, xpForLevel(s.config, 5) - a.player!.xp);
    expect([a.stats!.str, a.stats!.agi, a.stats!.end, a.stats!.wits]).toEqual([60, 60, 60, 60]);
    expect(a.stats!.maxHp).toBe(hp + 12);
    expect(levelFor(s, a.player!.xp)).toBe(5);
  });

  it("asks more of each level than the last", () => {
    const { s } = setup(), at = (level: number) => xpForLevel(s.config, level);
    expect([1, 2, 3, 4, 5].map(at)).toEqual([0, 100, 250, 450, 700]);
    for (let level = 1; level < 200; level++) {
      expect(at(level + 2) - at(level + 1)).toBeGreaterThan(at(level + 1) - at(level));
      expect(levelFor(s, at(level))).toBe(level);
      expect(levelFor(s, at(level + 1) - 1)).toBe(level);
    }
    expect(levelFor(s, -5)).toBe(1);
  });

  it("keeps the level of players saved before the steps grew, once", () => {
    const { s, a } = setup();
    delete a.player!.xpCurve; a.player!.xp = 1250; // Level 13, half way to 14.
    const hp = a.stats!.maxHp;
    expect(keepLevel(s.config, a)).toBe(true);
    expect(levelFor(s, a.player!.xp)).toBe(13);
    expect(a.player!.xp).toBe((xpForLevel(s.config, 13) + xpForLevel(s.config, 14)) / 2);
    const xp = a.player!.xp;
    expect(keepLevel(s.config, a)).toBe(false);
    s.add(a);
    expect(a.player!.xp).toBe(xp); expect(a.stats!.maxHp).toBe(hp);
  });

  it("teaches a practised hand less each time", () => {
    const { s, a } = setup();
    a.skills = { melee: { xp: skillThreshold(s, 25) } };
    practice(s, a, "melee", NOW, new Out());
    expect(skillXp(s, a, "melee")).toBeCloseTo(skillThreshold(s, 25) + 1.5);
  });

  it("gives old players a safe default and old NPCs appropriate senses", () => {
    const { s, a } = setup();
    expect(a.skills).toBeUndefined();
    expect(skillLevel(s, a, "stealth")).toBe(0);
    const hp = a.stats!.maxHp;
    grantXp(s, a, s.config.xp.perLevel);
    expect(a.stats!.end).toBe(13);
    expect(a.stats!.maxHp).toBe(hp + 4 + s.config.health.hpPerEnd);
    const dog = s.spawn("feral_dog", { area: s.area.id }, NOW);
    const raider = s.spawn("raider", { area: s.area.id }, NOW);
    expect(skillLevel(s, dog, "hearing")).toBeGreaterThan(skillLevel(s, raider, "hearing"));
    expect(skillPower(s, raider, "perception")).toBe(3);
  });

  it("trains actual actions and leaves failed commands and empty searches alone", () => {
    const { s, a, run } = setup();
    run("cook unicorn"); run("brew coffee"); run("sneak west"); run("rush"); run("hide behind unicorn");
    expect(a.skills).toBeUndefined();
    s.rng = scripted([20]);
    run("find knife"); expect(skillXp(s, a, "survival")).toBe(3);
    s.pools["tier:hard"] = 0;
    run("find knife", NOW + MINUTE); expect(skillXp(s, a, "survival")).toBe(3);
    run("north", NOW + MINUTE); expect(skillXp(s, a, "athletics")).toBe(3);
    expect(text(run("skills"))).toContain("Survival: 0/200 (3/4");
    expect(a.statPractice?.wits).toBe(3);
    expect(text(run("stats"))).not.toMatch(/STR|WITS/);
  });

  it("applies cooking bonuses to every serving and preserves practice across transfers", () => {
    const { s, a, run, level } = setup();
    level(a, "cooking", 10);
    s.rng = scripted([20]); // No extra serving this time.
    s.give(a, "potato", NOW);
    run("cook bean stew");
    const meals = s.held(a.id).filter((e) => e.template === "bean_stew");
    expect(meals).toHaveLength(2);
    for (const meal of meals) expect(meal.food).toMatchObject({ nutrition: 50, energy: 23 });
    const dest = setup({ ...camp, id: "road" }).s;
    const saved = dest.receive(JSON.parse(JSON.stringify(s.extract(a.id))))!;
    expect(saved.skills).toEqual(a.skills);
    expect(saved.statPractice).toEqual(a.statPractice);
  });

  it("improves melee accuracy and athletics defense without training against a helpless target", () => {
    const weak = setup(), strong = setup();
    const hit = (f: ReturnType<typeof setup>, trained: boolean) => {
      const foe = f.s.spawn("raider", { area: f.s.area.id }, NOW);
      foe.stats!.agi = 20; foe.stats!.hp = foe.stats!.maxHp = 100;
      f.s.rng = scripted([10]);
      if (trained) f.level(f.a, "melee", 10);
      return attack(f.s, f.a, foe, NOW);
    };
    expect(hit(weak, false).events.some((e) => e.type === "miss")).toBe(true);
    expect(hit(strong, true).events.some((e) => e.type === "attack")).toBe(true);
    const before = defenseOf(strong.s, strong.a, NOW);
    strong.level(strong.a, "athletics", 10);
    expect(defenseOf(strong.s, strong.a, NOW)).toBe(before + 5);
    const bound = weak.s.spawn("raider", { area: weak.s.area.id }, NOW); bound.conditions = { bound: true };
    const xp = skillXp(weak.s, weak.a, "melee");
    attack(weak.s, weak.a, bound, NOW + MINUTE);
    expect(skillXp(weak.s, weak.a, "melee")).toBe(xp);
  });
});

describe("concealment and opposing senses", () => {
  it("idle raiders can hide, giving player senses a role in spotting ambushes", () => {
    const { s, a } = setup();
    s.config.minds.enabled = true;
    const raider = s.spawn("raider", { area: s.area.id }, NOW);
    ensureMind(s, raider, NOW);
    setGoal(s, raider, "idle", NOW, { hours: 1, by: "engine" });
    s.rng = scripted([1]);
    think(s, raider, NOW + MINUTE, NOW + MINUTE);
    expect(concealed(s, raider, NOW + MINUTE)).toBe(true);
    expect(canSee(s, a, raider, NOW + MINUTE)).toBe(false);
    s.rng = scripted([20]);
    const warning = npcTurn(s, raider, NOW + MINUTE);
    expect(text(warning)).toContain("Something is preparing to attack");
    expect(text(warning)).not.toContain(raider.name);
  });

  it("sleeping observers cannot detect you, and an ordinary attack consumes its surprise bonus once", () => {
    const { s, a, run } = setup();
    const foe = s.spawn("raider", { area: s.area.id }, NOW); foe.conditions = { resting: "sleep" };
    beginConcealment(s, a, "hiding", NOW); a.concealment!.score = 1;
    s.rng = scripted([20]); expect(detect(s, foe, a, NOW, new Out())).toBe(false);
    foe.conditions = {}; foe.stats!.hp = foe.stats!.maxHp = 100;
    a.concealment!.score = 100;
    expect(text(run("attack raider"))).toContain("strike from concealment");
    expect(a.concealment).toBeUndefined();
    expect(text(run("attack raider", NOW + MINUTE))).not.toContain("strike from concealment");
  });

  it("a rush attack gains accuracy at an energy and defense cost; blocked and repeated attacks cost nothing", () => {
    const { s, a, run, level } = setup();
    const foe = s.spawn("raider", { area: s.area.id }, NOW); foe.stats!.hp = foe.stats!.maxHp = 100;
    level(a, "athletics", 6); s.rng = scripted([10]);
    const before = a.needs!.energy!;
    expect(text(run("rush raider"))).toContain("(+5 attack)");
    expect(a.needs!.energy).toBe(before - s.config.stealth.rushEnergy);
    expect(hasStatus(a, "exposed", NOW)).toBe(true);
    const after = a.needs!.energy;
    expect(text(run("rush raider"))).toContain("recovering");
    expect(a.needs!.energy).toBe(after);
  });

  it.each(["perception", "hearing"] as const)("a trained enemy's %s defeats concealment that fools an untrained enemy", (sense) => {
    const trial = (rank: number) => {
      const { s, a, level } = setup();
      a.stats!.agi = 10;
      const enemy = s.spawn("raider", { area: s.area.id }, NOW); enemy.stats!.wits = 10;
      level(enemy, "perception", 0); level(enemy, "hearing", 0); level(enemy, sense, rank);
      s.rng = scripted([10]); beginConcealment(s, a, "hiding", NOW);
      return detect(s, enemy, a, NOW, new Out(), sense);
    };
    expect(trial(0)).toBe(false); expect(trial(10)).toBe(true);
  });

  it("stealth skill, armor bulk and burden affect the concealment result", () => {
    const { s, a, level } = setup(); s.rng = scripted([10]);
    beginConcealment(s, a, "hiding", NOW); const base = a.concealment!.score;
    level(a, "stealth", 10); beginConcealment(s, a, "hiding", NOW);
    expect(a.concealment!.score).toBe(base + 10);
    const armor = s.give(a, "leather_jacket", NOW); armor.armor!.bulk = 3; a.equipment!.armor = armor.id;
    beginConcealment(s, a, "hiding", NOW); expect(a.concealment!.score).toBe(base + 7);
    s.give(a, "pipe", NOW).item!.weight = 100;
    beginConcealment(s, a, "hiding", NOW); expect(a.concealment!.score).toBe(base + 3);
  });

  it("remembers detection per observer through saves and doesn't reroll before the interval", () => {
    const { s, a } = setup();
    const first = s.spawn("raider", { area: s.area.id }, NOW), second = s.spawn("raider", { area: s.area.id }, NOW);
    beginConcealment(s, a, "hiding", NOW); a.concealment!.score = 18;
    s.rng = scripted([1]); expect(detect(s, first, a, NOW, new Out())).toBe(false);
    s.rng = scripted([20]); expect(detect(s, first, a, NOW + 1000, new Out())).toBe(false);
    expect(detect(s, second, a, NOW, new Out())).toBe(true);
    expect(canSee(s, first, a, NOW)).toBe(false); expect(canSee(s, second, a, NOW)).toBe(true);
    a.concealment = JSON.parse(JSON.stringify(a.concealment));
    expect(detect(s, first, a, NOW + MINUTE, new Out())).toBe(true);
    expect(concealed(s, a, NOW + 6 * MINUTE)).toBe(false);
  });

  it("a successful hide breaks an NPC's target, while detected players remain targetable", () => {
    const { s, a, run, level } = setup();
    const foe = s.spawn("raider", { area: s.area.id }, NOW);
    foe.attrs!.target = a.id;
    a.stats!.agi = 30; level(a, "stealth", 10); s.rng = scripted([1]);
    run("hide");
    expect(foe.attrs!.target).toBeUndefined();
    expect(npcTurn(s, foe, NOW).events.some((e) => e.type === "attack")).toBe(false);
    expect(panelView(s, a, NOW).statuses.some((chip) => chip.id === "concealment")).toBe(true);
    a.concealment!.observers[foe.id] = { at: NOW, detected: true };
    s.rng = scripted([20]);
    expect(npcTurn(s, foe, NOW).messages.some((m) => m.text.includes("⟦beat#warn|"))).toBe(true);
    expect(npcTurn(s, foe, NOW + 10_000).events.some((e) => e.type === "attack")).toBe(true);
  });

  it("hiding has a cooldown and no skill gain in an empty room; ordinary actions reveal you", () => {
    const { s, a, run } = setup();
    run("hide"); const energy = a.needs!.energy!;
    expect(text(run("hide"))).toContain("moment"); expect(a.needs!.energy).toBe(energy);
    expect(skillXp(s, a, "stealth")).toBe(0);
    run("look"); expect(concealed(s, a, NOW)).toBe(true);
    run("say hello"); expect(concealed(s, a, NOW)).toBe(false);
  });

  it("checks sneaking again on arrival and does not give followers the leader's concealment", () => {
    const { s, a, run, level } = setup();
    const friend = newPlayer(s, "Bo", NOW); login(s, friend.id, NOW); friend.player!.following = a.name;
    level(a, "stealth", 10); s.rng = scripted([20]);
    const moved = run("sneak north");
    expect(moved.transfers.map((t) => t.entity)).toEqual(expect.arrayContaining([a.id, friend.id]));
    expect(friend.concealment).toBeUndefined();
    const dest = setup({ ...camp, id: "road" }).s;
    // Remove the fixture player before receiving the actual traveller.
    dest.remove(a.id);
    const enemy = dest.spawn("raider", { area: dest.area.id }, NOW);
    const traveller = dest.receive(JSON.parse(JSON.stringify(s.extract(a.id))))!;
    dest.rng = scripted([1]); arrive(dest, traveller.id, NOW, "north");
    expect(traveller.concealment!.area).toBe("road");
    expect(traveller.concealment!.observers[enemy.id]!.detected).toBe(false);
    expect(canSee(dest, enemy, traveller, NOW)).toBe(false);
  });

  it("says who noticed you in one line, however many they are", () => {
    const { s, a } = setup();
    for (let i = 0; i < 3; i++) s.spawn("raider", { area: s.area.id }, NOW);
    beginConcealment(s, a, "hiding", NOW);
    a.concealment!.observers = {};
    a.concealment!.score = -50;
    const out = new Out();
    checkObservers(s, a, NOW, out);
    expect(text(out).split("\n").filter((l) => /you\./.test(l))).toEqual([expect.stringMatching(/^[A-Z].* have noticed you\.$/)]);
  });

  it("scan and listen reveal concealed NPCs without free repeated training", () => {
    const { s, a, run, level } = setup();
    const npc = s.spawn("raider", { area: s.area.id }, NOW);
    npc.concealment = { mode: "hiding", area: s.area.id, until: NOW + MINUTE, score: 15, observers: {} };
    expect(text(run("look"))).not.toContain(npc.name);
    level(a, "hearing", 10); s.rng = scripted([20]);
    expect(text(run("listen"))).toContain("You locate");
    expect(text(run("look")).toLowerCase()).toContain(npc.name.toLowerCase());
    const xp = skillXp(s, a, "hearing"); run("listen"); expect(skillXp(s, a, "hearing")).toBe(xp);
  });

  it("rushing is costly, exposes you, respects safe areas, and does not charge for invalid exits", () => {
    const { s, a, run } = setup(); run("hide"); const energy = a.needs!.energy!;
    const move = run("rush north"); expect(move.transfers).toHaveLength(1);
    expect(a.concealment).toBeUndefined(); expect(hasStatus(a, "exposed", NOW)).toBe(true);
    expect(a.needs!.energy).toBe(energy - s.config.stealth.rushEnergy - s.config.energy.perMove);
    s.area.safe = true; s.spawn("raider", { area: s.area.id }, NOW);
    const before = a.needs!.energy;
    expect(text(run("rush raider"))).toContain("safe place"); expect(a.needs!.energy).toBe(before);
    expect(run("sneak west", NOW + MINUTE).transfers).toHaveLength(0);
    a.needs!.energy = 0;
    expect(run("rush north", NOW + MINUTE).transfers).toHaveLength(0);
  });
});
