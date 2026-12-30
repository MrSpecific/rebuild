import { describe, expect, it } from "vitest";
import { npcTurn } from "../src/engine/combat";
import { pickerTargets, verbTargets } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { fleeThreat } from "../src/engine/minds";
import { powerThreshold, xpForLevel } from "../src/engine/progression";
import { attitudeOf, onAssault, relationship } from "../src/engine/relationships";
import type { Rng } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { beginConcealment, canSee } from "../src/engine/stealth";
import type { AreaDef, Outcome } from "../src/engine/types";
import { WORLD_ACTIONS } from "../src/engine/world-actions";

const NOW = 1008 * HOUR + 12 * HOUR;
const text = (out: Outcome) => out.messages.map(m => plain(m.text)).join("\n");
const rng = (values = [0.99], die = 20): Rng => {
  let index = 0;
  return { next: () => values[Math.min(index++, values.length - 1)]!, die: sides => Math.min(die, sides), pick: items => items[0] };
};
function setup(extra: Partial<AreaDef> = {}) {
  const s = new AreaState({ id: "yard", name: "Yard", desc: "A quiet yard.", outdoor: false, region: "r", tags: ["lit"], exits: [{ dir: "north", to: "road" }], ...extra }, withConfig(), rng());
  initArea(s, NOW); const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  const spawn = (id: string) => {
    const npc = s.spawn(id, { area: s.area.id }, NOW, { name: TEMPLATES[id]!.name });
    npc.npc!.mind = { mood: 0, fear: 0, hunger: 20, boredom: 0 }; return npc;
  };
  const run = (line: string, now = NOW, realNow = now) => handle(s, me.id, line, { now, realNow });
  return { s, me, spawn, run };
}
function reload(s: AreaState) {
  const loaded = new AreaState(structuredClone(s.area), s.config, rng());
  loaded.loadMeta(JSON.parse(JSON.stringify(s.meta())));
  for (const e of s.entities.values()) loaded.entities.set(e.id, structuredClone(e));
  return loaded;
}
const attacks = (out: Outcome) => out.events.filter(e => ["attack", "miss"].includes(e.type));

describe("gentle animal contact", () => {
  it("can befriend a dog personally, remembers the contact, and keeps ownership unchanged", () => {
    const { s, me, spawn, run } = setup(); const dog = spawn("feral_dog"); s.rng = rng([0]);
    expect(text(run("pet dog"))).toContain("It now trusts you");
    expect(attitudeOf(dog, me)).toBe("friendly"); expect(dog.npc!.owner).toBeUndefined();
    expect(relationship(dog, me)?.memories.at(-1)?.kind).toBe("pet");
    expect(attacks(npcTurn(s, dog, NOW, NOW))).toEqual([]); expect(dog.attrs?.target).toBeUndefined();
    const other = newPlayer(s, "Bo", NOW); expect(attitudeOf(dog, other)).toBe("hostile");
    const xp = me.skills!.animals!.xp, memories = relationship(dog, me)!.memories.length;
    run("stroke dog"); expect(me.skills!.animals!.xp).toBe(xp); expect(relationship(dog, me)!.memories).toHaveLength(memories);
    const loaded = reload(s);
    expect(attitudeOf(loaded.get(dog.id)!, loaded.get(me.id)!)).toBe("friendly");
    expect(loaded.get(dog.id)!.attrs!.pettedAt).toBe(NOW);
  });

  it("an aggressive dog may bite, with ordinary combat cooldowns", () => {
    const { s, me, spawn, run } = setup(); const dog = spawn("feral_dog");
    dog.npc!.personality = { bravery: 1, aggression: 1 }; s.rng = rng([0.99, 0]);
    const result = run("pat dog"); expect(text(result)).toContain("lunges at you");
    expect(attacks(result)).toContainEqual(expect.objectContaining({ actor: dog.id, target: me.id }));
    expect(me.stats!.hp).toBeLessThan(me.stats!.maxHp);
    expect(attacks(npcTurn(s, dog, NOW, NOW))).toEqual([]);
    expect(attacks(run("pet dog"))).toEqual([]);
  });

  it("a frightened animal flees through a real exit; a blocked one stays in the room", () => {
    for (const locked of [false, true]) {
      const { s, spawn, run } = setup(); const rabbit = spawn("rabbit");
      rabbit.npc!.personality = { bravery: 0, aggression: 0 }; s.rng = rng([0.99]);
      if (locked) s.area.exits[0]!.opensWhen = "door=open";
      const result = run("pet rabbit");
      expect(text(result)).toContain("tries to run"); expect(attacks(result)).toEqual([]);
      expect(result.transfers.some(t => t.entity === rabbit.id)).toBe(!locked);
      if (locked) expect(text(result)).not.toContain("raised guard");
    }
  });

  it("does not erase a recent assault with a lucky petting roll", () => {
    const { s, me, spawn, run } = setup(); const dog = spawn("feral_dog"); onAssault(s, dog, me, NOW);
    s.rng = rng([0]); run("pet dog");
    expect(attitudeOf(dog, me)).toBe("hostile"); expect(relationship(dog, me)!.lastAttackedAt).toBe(NOW);
    expect(relationship(dog, me)!.opinion).toBeLessThan(0);
  });

  it("a way with animals improves a wary animal's acceptance chance", () => {
    for (const skilled of [false, true]) {
      const { s, me, spawn, run } = setup(); const dog = spawn("feral_dog");
      if (skilled) me.skills = { animals: { xp: powerThreshold(s, 10) } };
      s.rng = rng([0.4, 0.99]); const result = run("pet dog");
      expect(text(result).includes("It now trusts you")).toBe(skilled);
    }
  });

  it("rejects people, corpses, sleeping animals and swarms; suggests only animals", () => {
    const { s, me, spawn, run } = setup(); spawn("survivor"); const dog = spawn("feral_dog"); spawn("rat_swarm");
    const before = me.needs!.energy;
    expect(text(run("pet survivor"))).toContain("isn't an animal");
    expect(text(run("pet rats"))).toContain("isn't an animal");
    dog.conditions = { resting: "sleep" }; expect(text(run("pet dog"))).toContain("Give it space");
    expect(dog.attrs?.pettedAt).toBeUndefined(); expect(me.needs!.energy).toBe(before);
    expect(verbTargets().pet).toBe("animals"); expect(verbTargets().pat).toBe("animals");
    expect(pickerTargets(s, me, NOW).animals).toEqual([]);
    dog.conditions = {}; expect(pickerTargets(s, me, NOW).animals.map(o => o.fill)).toEqual([dog.name.toLowerCase().replace(/^an? |,/g, "")]);
    dog.conditions = { dead: true }; expect(text(run("pet dog"))).toContain("Give it space");
  });
});

describe("noise reactions", () => {
  it("shouting reveals concealment, scares wildlife, and is still broadcast next door", () => {
    const { s, me, spawn, run } = setup(); const deer = spawn("deer");
    s.interactionClock.encounter = NOW; beginConcealment(s, me, "hiding", NOW); s.rng = rng([0]);
    const result = run("yell get away");
    expect(me.concealment).toBeUndefined(); expect(result.transfers.some(t => t.entity === deer.id)).toBe(true);
    expect(result.host).toContainEqual({ type: "shout", from: "Ash", text: "get away", areas: ["road"] });
    expect(text(result)).toContain("startles at your shout");
  });

  it("hearing helps enemies notice the shout, with a warning before they attack", () => {
    for (const skilled of [false, true]) {
      const { s, me, spawn, run } = setup(); const enemy = spawn("raider");
      enemy.npc!.personality = { aggression: 0 }; enemy.skills = { hearing: { xp: powerThreshold(s, skilled ? 10 : 0) } };
      s.interactionClock.encounter = NOW; s.rng = rng([0.6]);
      const result = run("shout"); expect(attacks(result)).toEqual([]);
      expect(enemy.attrs?.target === me.id).toBe(skilled);
      if (skilled) {
        expect(text(result)).toContain("starts closing in"); expect(attacks(npcTurn(s, enemy, NOW, NOW + 1))).toEqual([]);
        expect(attacks(npcTurn(s, enemy, NOW, NOW + s.config.combat.npcAttackCooldownMs))).toHaveLength(1);
      }
    }
  });

  it("can attract a new enemy, but shared clocks prevent repeated or multi-player rerolls", () => {
    const { s, me, run } = setup(); s.rng = rng([0]);
    const first = run("shout hello"); const enemy = s.here().find(e => e.npc)!;
    expect(first.events).toContainEqual(expect.objectContaining({ type: "spawn", target: enemy.id }));
    expect(enemy.attrs!.target).toBe(me.id); expect(attacks(first)).toEqual([]);
    const second = run("yell hello"); expect(second.events).toEqual([]); expect(second.host).toHaveLength(1);
    const loaded = reload(s), other = newPlayer(loaded, "Bo", NOW); login(loaded, other.id, NOW); loaded.rng = rng([0]);
    const repeated = handle(loaded, other.id, "shout hello", { now: NOW, realNow: NOW });
    expect(repeated.events).toEqual([]); expect(loaded.here().filter(e => e.npc)).toHaveLength(1);
  });

  it("doesn't panic trusted or owned animals or start fights in safe areas", () => {
    const { s, me, spawn, run } = setup({ safe: true }); const dog = spawn("feral_dog"); dog.npc!.owner = "Bo";
    spawn("raider"); s.rng = rng([0]);
    const result = run("shout"); expect(result.transfers).toEqual([]); expect(attacks(result)).toEqual([]);
    expect(s.here().filter(e => e.attrs?.target === me.id)).toEqual([]); expect(result.events.some(e => e.type === "spawn")).toBe(false);
    delete dog.npc!.owner; s.rng = rng([0.99]); const pet = run("pet dog"); expect(attacks(pet)).toEqual([]);
  });
});

describe("watching the surroundings", () => {
  it("spots graded loot on the ground, uses shared search stock, and never auto-picks it up", () => {
    const { s, me, run } = setup({ finds: { easy: [], medium: [], hard: ["backpack"] } });
    me.player!.xp = xpForLevel(s.config, 20); s.interactionClock.encounter = NOW;
    const template = JSON.stringify(TEMPLATES.backpack); s.rng = rng([0]);
    const result = run("observe"); const item = s.here().find(e => e.template === "backpack")!;
    expect(text(result)).toContain("haven't picked it up"); expect(text(result)).toContain("collect all");
    expect(item.quality?.level).toBe(20); expect(item.quality?.source).toBe("search");
    expect(s.countOf(me.id, "backpack")).toBe(0); expect(s.pools["tier:hard"]).toBe(0);
    const grade = structuredClone(item.quality); expect(text(run("collect 1"))).toContain("You take");
    expect(s.get(item.id)!.quality).toEqual(grade); expect(s.countOf(me.id, "backpack")).toBe(1);
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    handle(s, other.id, "observe", { now: NOW, realNow: NOW });
    expect(s.here().some(e => e.template === "backpack")).toBe(false); expect(JSON.stringify(TEMPLATES.backpack)).toBe(template);
  });

  it("uses perception to find concealed NPCs without revealing the observer", () => {
    const { s, me, spawn, run } = setup(); const npc = spawn("survivor");
    s.rng = rng([0.99], 1); beginConcealment(s, npc, "hiding", NOW); beginConcealment(s, me, "hiding", NOW);
    expect(canSee(s, me, npc, NOW)).toBe(false); s.rng = rng([0.99], 20);
    expect(text(run("watch around"))).toContain("Watching carefully, you spot");
    expect(canSee(s, me, npc, NOW)).toBe(true); expect(me.concealment).toBeDefined(); expect(me.skills?.perception).toBeDefined();
  });

  it("a veteran can attract a bounded group sharing the same cooldown and spawn identity", () => {
    const { s, me, run } = setup(); me.player!.xp = xpForLevel(s.config, 20); s.rng = rng([0]);
    const first = run("shout hello");
    const group = s.here().filter(e => e.npc);
    expect(group).toHaveLength(4);
    expect(text(first)).toContain("A group of 4 approaches");
    expect(first.events.filter(e => e.type === "spawn")).toHaveLength(4);
    expect(new Set(group.map(e => e.npc!.spawnedBy))).toEqual(new Set(["yard:encounter"]));
    expect(group.every(e => e.attrs?.target === me.id)).toBe(true);
    expect(attacks(first)).toEqual([]);
    const loaded = reload(s); loaded.rng = rng([0]);
    handle(loaded, me.id, "shout hello", { now: NOW + WORLD_ACTIONS.encounterInterval, realNow: NOW });
    expect(loaded.here().filter(e => e.npc)).toHaveLength(4);
  });

  it("an occasional visitor can appear, but one visitor and its travel record cap further encounters", () => {
    const { s, me, run } = setup({ safe: true }); s.rng = rng([0.99, 0]);
    const first = run("observe around"); const npc = s.here().find(e => e.npc)!;
    expect(first.events).toContainEqual(expect.objectContaining({ type: "spawn", target: npc.id }));
    expect(npc.npc!.temper).not.toBe("aggressive");
    s.rng = rng([0.99, 0]); run("observe", NOW + WORLD_ACTIONS.encounterInterval);
    expect(s.here().filter(e => e.npc)).toHaveLength(1);
    const moved = fleeThreat(s, npc, NOW, NOW); expect(moved.transfers).toHaveLength(1); s.extract(npc.id);
    expect(Object.values(s.away).some(a => a.key === "yard:encounter")).toBe(true);
    const loaded = reload(s); loaded.rng = rng([0.99, 0]);
    handle(loaded, me.id, "observe", { now: NOW + WORLD_ACTIONS.encounterInterval * 2, realNow: NOW });
    expect(loaded.here().filter(e => e.npc)).toHaveLength(0);
  });

  it.each(["locked", "hidden", "ferry", "overland", "full"])("does not introduce an encounter through %s routes or capacity", (reason) => {
    const { s, spawn, run } = setup(); const exit = s.area.exits[0]!;
    if (reason === "locked") exit.opensWhen = "door=open";
    if (reason === "hidden") exit.hidden = { dc: 12 };
    if (reason === "ferry") exit.fare = { template: "scrap", qty: 1 };
    if (reason === "overland") exit.overland = { hours: 1 };
    if (reason === "full") for (let n = 0; n < WORLD_ACTIONS.maxNearbyNpcs; n++) spawn("survivor");
    s.rng = rng([0.99, 0]); expect(run("observe").events.some(e => e.type === "spawn")).toBe(false);
  });

  it("respects darkness, effort, combat and a persistent observation cooldown", () => {
    const f = setup({ dark: true, tags: [], exits: [], finds: { easy: ["rag"], medium: [], hard: [] } }); f.s.rng = rng([0]);
    expect(text(f.run("observe"))).toContain("too dark"); expect(f.s.pools).toEqual({});
    const energy = f.me.needs!.energy, xp = f.me.skills!.perception!.xp;
    const loaded = reload(f.s); expect(text(handle(loaded, f.me.id, "watch", { now: NOW, realNow: NOW }))).toContain("haven't noticed anything new");
    expect(loaded.get(f.me.id)!.needs!.energy).toBe(energy); expect(loaded.get(f.me.id)!.skills!.perception!.xp).toBe(xp);
    const g = setup(); g.me.needs!.energy = 0; expect(text(g.run("observe"))).toContain("too tired");
    expect(g.me.attrs!.observedAt).toBeUndefined(); g.me.needs!.energy = 100;
    const enemy = g.spawn("raider"); enemy.attrs!.target = g.me.id;
    expect(text(g.run("observe"))).toContain("while something is attacking"); expect(g.me.attrs!.observedAt).toBeUndefined();
  });

  it("keeps observation of a named thing informational and varies quiet outcomes", () => {
    const { s, me, spawn, run } = setup(); spawn("survivor"); s.rng = rng([0.99]);
    expect(text(run("observe survivor"))).toContain("survivor"); expect(me.attrs!.observedAt).toBeUndefined();
    const first = text(run("observe")); const second = text(run("observe", NOW + WORLD_ACTIONS.observeInterval));
    expect(first).not.toBe(second);
  });
});
