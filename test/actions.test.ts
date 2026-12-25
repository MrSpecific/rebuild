import { describe, expect, it, vi } from "vitest";
import { actionView, combatTargets } from "../src/engine/actions";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { beginConcealment } from "../src/engine/stealth";
import { attack } from "../src/engine/combat";
import type { AreaDef, Outcome } from "../src/engine/types";

const NOW = 1000 * HOUR;
const area: AreaDef = { id: "test", name: "Ruins", desc: "Quiet ruins.", region: "r", outdoor: false, tags: ["lit", "shelter", "fire"], exits: [], finds: { easy: ["rag"], medium: ["canned_food"], hard: ["knife"] } };
const text = (out: Outcome) => out.messages.map((m) => plain(m.text)).join("\n");
function setup() {
  const s = new AreaState(structuredClone(area), withConfig({ minds: { enabled: false } }), scripted([20]));
  initArea(s, NOW);
  const a = newPlayer(s, "Ash", NOW); login(s, a.id, NOW);
  a.stats!.hp = a.stats!.maxHp = 1000;
  const run = (line: string, time = NOW) => handle(s, a.id, line, { now: time, realNow: time });
  const foe = () => {
    const e = s.spawn("raider", { area: s.area.id }, NOW);
    e.name = "a raider"; e.keywords = ["raider"];
    e.stats!.hp = e.stats!.maxHp = 1000; e.conditions = { bound: true };
    return e;
  };
  return { s, a, run, foe };
}
const attacked = (out: Outcome, actor: string) => out.events.filter((e) => ["attack", "miss"].includes(e.type) && e.actor === actor).map((e) => e.target);

describe("repeat actions and stable combat targets", () => {
  const recent = (s: AreaState, a: ReturnType<typeof newPlayer>) => actionView(s, a, NOW).recent!.map(a => a.line);

  it("removes pickups as items disappear and drops as inventory runs out, even after other commands", () => {
    const { s, a, run } = setup();
    s.spawn("rag", { area: s.area.id }, NOW);
    const second = s.spawn("rag", { area: s.area.id }, NOW);
    run("take rag");
    expect(recent(s, a)).toContain("take rag");
    run("observe"); s.remove(second.id);
    expect(recent(s, a)).not.toContain("take rag");
    expect(recent(s, a)).toContain("observe");
    run("drop all rag");
    expect(recent(s, a)).not.toContain("drop all rag");
    expect(recent(s, a)).toContain("take rag");
    run("take rag");
    expect(recent(s, a)).not.toContain("take rag");
  });

  it("hides drained containers and containers that become closed or group locked", () => {
    const { s, a, run } = setup();
    const box = s.spawn("backpack", { area: s.area.id }, NOW);
    box.container = { capacity: 100 };
    s.spawn("rag", { in: box.id }, NOW);
    run("search backpack"); run("collect all");
    expect(recent(s, a)).not.toContain("search backpack");
    s.spawn("rag", { in: box.id }, NOW);
    expect(recent(s, a)).toContain("search backpack");
    box.container.closed = true;
    expect(recent(s, a)).not.toContain("search backpack");
    box.container.closed = false; box.container.group = "someone else";
    expect(recent(s, a)).not.toContain("search backpack");
  });

  it("hides empty consumables and restores recipes only when their ingredients and fire are available", () => {
    const { s, a, run } = setup();
    run("eat beans");
    expect(recent(s, a)).not.toContain("eat beans");
    const drink = s.give(a, "water_bottle", NOW);
    drink.portions = { remaining: 1, total: 2, emptyWeight: 0.1, keepEmpty: true };
    drink.keywords.push("testwater"); run("drink testwater");
    expect(s.get(drink.id)?.portions?.remaining).toBe(0);
    expect(recent(s, a)).not.toContain("drink testwater");
    s.give(a, "rag", NOW, 2); run("craft bandage");
    expect(recent(s, a)).not.toContain("craft bandage");
    s.give(a, "rag", NOW, 2);
    expect(recent(s, a)).toContain("craft bandage");
    s.give(a, "potato", NOW); run("cook potatoes");
    expect(recent(s, a)).not.toContain("cook potatoes");
    s.give(a, "potato", NOW);
    expect(recent(s, a)).toContain("cook potatoes");
    s.area.tags = ["lit"];
    expect(recent(s, a)).not.toContain("cook potatoes");
  });

  it("filters completed scenery and rechecks prerequisites without changing state or rolling dice", () => {
    const { s, a, run } = setup();
    s.area.scenery = [{ name: "a crate", keywords: ["crate"], desc: "A crate.", actions: [
      { verbs: ["open"], label: "Open", text: "Opened.", once: "area" },
    ] }];
    run("open crate");
    expect(a.player!.repeatAction?.scenery).toBeDefined();
    expect(recent(s, a)).not.toContain("open crate");
    const before = JSON.stringify([...s.entities.values()]);
    s.dirty.clear(); const dice = vi.spyOn(s.rng, "next");
    for (let i = 0; i < 3; i++) actionView(s, a, NOW);
    expect(JSON.stringify([...s.entities.values()])).toBe(before);
    expect(s.dirty.size).toBe(0); expect(dice).not.toHaveBeenCalled();
  });

  it("keeps applicable history through cooldowns and persistence but removes dead targets", () => {
    const { s, a, run, foe } = setup(); const target = foe();
    run(`attack #${target.id}`); run("observe");
    a.player!.recentActions = JSON.parse(JSON.stringify(a.player!.recentActions));
    expect(recent(s, a)).toContain(`attack #${target.id}`);
    target.conditions = { dead: true };
    expect(recent(s, a)).not.toContain(`attack #${target.id}`);
    expect(recent(s, a)).toContain("observe");
  });

  it("switches after a kill to the most recent surviving attacker, updating repeat without another attack", () => {
    const { s, a, run, foe } = setup(); const defeated = foe(), older = foe(), latest = foe();
    older.conditions = latest.conditions = {};
    s.rng = scripted([1]);
    attack(s, older, a, NOW, { style: "unarmed" });
    attack(s, latest, a, NOW, { style: "unarmed" });
    attack(s, defeated, a, NOW, { style: "unarmed" }); // It attacked last, but is about to die.
    expect(a.player!.recentAttackers?.map(e => e.id)).toEqual([defeated.id, latest.id, older.id]);
    const stored = JSON.parse(JSON.stringify(a.player!.recentAttackers)); a.player!.recentAttackers = stored;
    defeated.stats!.hp = 1; s.rng = scripted([20]);
    const result = run(`stab #${defeated.id}`);
    expect(result.events.some(e => e.type === "death" && e.target === defeated.id)).toBe(true);
    expect(a.player!.combatTarget?.id).toBe(latest.id);
    expect(a.player!.repeatAction?.line).toBe(`stab #${latest.id}`);
    expect(actionView(s, a, NOW).repeat?.available).toBe(true);
    expect(attacked(result, a.id)).toEqual([defeated.id]);
    expect(text(run("again"))).toContain("recovering");
    expect(attacked(run("again", NOW + 5000), a.id)).toEqual([latest.id]);
  });

  it.each(["gone", "downed", "bound", "hidden", "friendly", "other area"])("skips a recent attacker that is %s", (reason) => {
    const { s, a, run, foe } = setup(); const defeated = foe(), older = foe(), latest = foe();
    older.conditions = latest.conditions = {}; s.rng = scripted([1]);
    attack(s, older, a, NOW, { style: "unarmed" }); attack(s, latest, a, NOW, { style: "unarmed" });
    if (reason === "gone") s.remove(latest.id);
    if (reason === "downed") latest.conditions = { unconsciousUntil: NOW + HOUR };
    if (reason === "bound") latest.conditions = { bound: true };
    if (reason === "hidden") { beginConcealment(s, latest, "hiding", NOW); latest.concealment!.score = 100; }
    if (reason === "friendly") { latest.npc!.baseOpinion = 100; latest.npc!.temper = "passive"; delete latest.attrs!.target; }
    if (reason === "other area") latest.loc = { area: "elsewhere" };
    defeated.stats!.hp = 1; s.rng = scripted([20]); run(`attack #${defeated.id}`);
    expect(a.player!.combatTarget?.id).toBe(older.id);
  });

  it("marks friendly targets for the drawer and opens combat when they are attacked", () => {
    const { s, a, run } = setup(); const friend = s.spawn("old_tom", { area: s.area.id }, NOW);
    friend.stats!.hp = friend.stats!.maxHp = 1000;
    expect(actionView(s, a, NOW).targets[0]).toMatchObject({ id: friend.id, friendly: true, hostile: false });
    run(`attack #${friend.id}`);
    // His counterattack knocks the player down; recovery takes precedence over the drawer.
    expect(actionView(s, a, NOW).recovery).toEqual([{ label: "Get up", cmd: "stand" }]);
    run("stand");
    expect(actionView(s, a, NOW)).toMatchObject({ selected: friend.id, targets: [{ id: friend.id, friendly: false, hostile: true }] });
  });

  it("selects without attacking, repeats the same duplicate-name enemy, and respects cooldowns", () => {
    const { s, a, run, foe } = setup(); const first = foe(), second = foe();
    run("target 2.raider");
    expect(a.player!.combatTarget?.id).toBe(second.id);
    expect(a.attrs?.lastAttackAt).toBeUndefined();
    expect(attacked(run("attack"), a.id)).toEqual([second.id]);
    expect(a.player!.repeatAction?.line).toBe(`attack #${second.id}`);
    expect(text(run("again"))).toContain("recovering");
    expect(attacked(run("repeat", NOW + 5000), a.id)).toEqual([second.id]);
    expect(first.stats!.hp).toBe(1000);
    const last = a.attrs!.lastAttackAt;
    run(`target #${first.id}`, NOW + 5001);
    expect(a.attrs!.lastAttackAt).toBe(last);
    expect(attacked(run("attack", NOW + 10000), a.id)).toEqual([first.id]);
    expect(actionView(s, a, NOW + 10000).selected).toBe(first.id);
  });

  it.each(["removed", "dead", "downed", "hidden"])("stops when the exact enemy is %s, without matching its neighbour", (reason) => {
    const { s, a, run, foe } = setup(); const first = foe(), second = foe();
    run(`attack #${first.id}`);
    if (reason === "removed") s.remove(first.id);
    if (reason === "dead") first.conditions = { dead: true };
    if (reason === "downed") first.conditions = { unconsciousUntil: NOW + HOUR };
    if (reason === "hidden") { first.conditions = {}; beginConcealment(s, first, "hiding", NOW); first.concealment!.score = 100; }
    for (const cmd of ["again", "attack", `attack #${first.id}`]) {
      const result = run(cmd, NOW + 5000);
      expect(text(result)).toContain("no longer available");
      expect(attacked(result, a.id)).toEqual([]);
    }
    expect(second.stats!.hp).toBe(1000);
    expect(actionView(s, a, NOW + 5000).repeat?.available).toBe(false);
  });

  it("keeps attack styles and attacks delegated through chop attached to exact identities", () => {
    for (const verb of ["stab", "subdue", "cut", "rush"]) {
      const { a, run, foe } = setup(); const target = foe();
      run(`${verb} raider`);
      expect(a.player!.repeatAction?.line).toBe(`${verb} #${target.id}`);
      expect(attacked(run("again", NOW + 5000), a.id)).toEqual([target.id]);
    }
  });

  it("remembers resolved menus, preserves actions through inspection, and clears explicit targeting", () => {
    const { s, a, run, foe } = setup();
    run("search"); expect(a.player!.repeatAction).toBeUndefined();
    run("1");
    const saved = structuredClone(a.player!.repeatAction);
    expect(saved?.line).toMatch(/^search /);
    run("inspect beans"); run("look"); run("cook recipes");
    expect(a.player!.repeatAction).toEqual(saved);
    run("again", NOW + 5000);
    expect(a.player!.repeatAction).toEqual(saved);
    const target = foe(); run(`target #${target.id}`); run("target clear");
    expect(actionView(s, a, NOW).selected).toBe("");
    expect(attacked(run("attack", NOW + 10000), a.id)).toEqual([]);
  });

  it("repeats consumable use and rechecks remaining inventory", () => {
    const { s, a, run } = setup();
    s.give(a, "canned_food", NOW);
    run("eat beans");
    expect(a.player!.repeatAction?.line).toBe("eat beans");
    run("again");
    expect(s.held(a.id).filter((e) => e.template === "canned_food")).toHaveLength(0);
    expect(text(run("again"))).toMatch(/aren't carrying|don't have|Eat what/);
  });

  it("limits exposed targets to visible, eligible opponents and stops actions when bound", () => {
    const { s, a, foe } = setup(); const enemy = foe();
    const pet = s.spawn("feral_dog", { area: s.area.id }, NOW); pet.npc!.owner = a.name;
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    expect(combatTargets(s, a, NOW).map((e) => e.id)).toEqual([enemy.id]);
    a.player!.pvp = other.player!.pvp = true;
    expect(combatTargets(s, a, NOW).map((e) => e.id)).toContain(other.id);
    a.player!.group = other.player!.group = "party";
    expect(combatTargets(s, a, NOW).map((e) => e.id)).not.toContain(other.id);
    a.conditions = { bound: true };
    expect(actionView(s, a, NOW).canAct).toBe(false);
    s.area.safe = true;
    expect(actionView(s, a, NOW).targets).toEqual([]);
  });

  it("persists target and repeat data but will not replay it in another area", () => {
    const { s, a, run, foe } = setup(); const target = foe(); run(`attack #${target.id}`);
    const saved = JSON.parse(JSON.stringify(s.extract(a.id)));
    const dest = new AreaState({ ...area, id: "elsewhere" }, withConfig(), scripted([20]));
    const player = dest.receive(saved)!;
    expect(player.player!.repeatAction).toEqual(a.player!.repeatAction);
    expect(player.player!.combatTarget).toEqual(a.player!.combatTarget);
    expect(actionView(dest, player, NOW).repeat).toBeUndefined();
    expect(text(handle(dest, player.id, "again", { now: NOW, realNow: NOW }))).toContain("No action to repeat here");
  });
});
