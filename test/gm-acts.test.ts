import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { COMMANDS } from "../src/engine/commands";
import { TEMPLATES } from "../src/engine/content";
import { gmTurn, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { applyGmEffects, gmContext, type GmEffect, type GmSimpleEffect } from "../src/engine/gm";
import { gmSystemPrompt } from "../src/engine/gm-prompt";
import { plain } from "../src/engine/markup";
import { opinionOf, regard, relationship } from "../src/engine/relationships";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { STATUSES } from "../src/engine/statuses";
import { standingOf } from "../src/engine/factions";
import type { AreaDef, Entity } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_008 * HOUR + 12 * HOUR; // noon
function area(change: Partial<AreaDef> = {}, id = "fields") {
  const s = new AreaState({ ...structuredClone(getArea(id)!), ...change }, withConfig(), mulberry32(7));
  s.zones = ZONES;
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  return s;
}
function player(s: AreaState, name = "Ana"): Entity {
  const p = newPlayer(s, name, T0);
  login(s, p.id, T0);
  return p;
}
const npc = (s: AreaState, template: string) => s.spawn(template, { area: s.area.id }, T0);
const turn = (s: AreaState, me: Entity, effects: GmEffect[], now = T0) => gmTurn(s, me, "x", effects, { now, realNow: now });
const why = (r: { refused: { why: string }[] }) => r.refused.map((x) => x.why);
const said = (r: { out: { messages: { text: string }[] } }) => r.out.messages.map((m) => plain(m.text)).join("\n");
/** A roll that can't go wrong at this difficulty. */
const sure = (s: AreaState, me: Entity, dc: number, success: GmSimpleEffect[]): GmEffect => {
  me.stats!.wits = 60;
  s.rng.die = () => 19;
  return { type: "roll", ability: "wits", dc, success, failure: [] };
};

describe("do: ordinary commands for the actor", () => {
  it("runs them under the game's own rules, in order", () => {
    const s = area(), ana = player(s);
    s.spawn("rope", { area: s.area.id }, T0);
    const r = turn(s, ana, [{ type: "narrate", to: "actor", text: "You move fast." }, { type: "do", command: "take rope" }, { type: "do", command: "hide" }]);
    expect(why(r)).toEqual([]);
    expect(r.applied).toEqual(["narrate", "do", "do"]);
    expect(s.held(ana.id).some((e) => e.template === "rope")).toBe(true);
    expect(ana.concealment).toBeTruthy();
  });

  it("stops at the first one that doesn't come off, and drops what was to follow", () => {
    const s = area(), ana = player(s);
    const r = turn(s, ana, [{ type: "do", command: "take anvil" }, { type: "narrate", to: "actor", text: "You heft the anvil." }]);
    expect(why(r)).toEqual(["it didn't come off", "an earlier step ended it"]);
    expect(said(r)).not.toMatch(/heft/);
    expect(said(r)).toMatch(/anvil/);
  });

  it("goes somewhere last", () => {
    const s = area(), ana = player(s);
    const dir = s.area.exits.find((x) => !x.hidden && !x.requires && !x.overland && !x.opensWhen && !x.fare && !x.guarded)!.dir;
    const r = turn(s, ana, [{ type: "do", command: `go ${dir}` }, { type: "do", command: "hide" }]);
    expect(r.out.transfers).toHaveLength(1);
    expect(why(r)).toEqual(["an earlier step ended it"]);
  });

  it("won't speak, pay, travel or run admin commands for them, or touch another player", () => {
    const s = area(), ana = player(s), bo = player(s, "Bo");
    ana.player!.pvp = bo.player!.pvp = true;
    for (const command of ["say hello", "@goto fields", "'hi", "tell bo hi", "give beans to bo", "group bo", "pvp on", "go to portland", "buy rope", "attack bo", "attack", "tie bo", "steal knife from bo", "take beans from bo", "rename Zed", "1", "shoot bo with knife", "subdue Bo", "threaten bo"]) {
      const before = JSON.stringify([ana, bo, ...s.held(ana.id), ...s.held(bo.id)]);
      const r = turn(s, ana, [{ type: "do", command }]);
      expect(r.applied, command).toEqual([]);
      expect(JSON.stringify([ana, bo, ...s.held(ana.id), ...s.held(bo.id)]), command).toBe(before);
    }
  });

  it("never comes back to the game master, and says something when nothing happened", () => {
    const s = area(), ana = player(s);
    for (const command of ["turn the sky inside out", "say hi"]) {
      const r = turn(s, ana, [{ type: "do", command }]);
      expect(r.out.host.filter((h) => h.type === "gm" && !h.beat)).toEqual([]);
      expect(said(r).length, command).toBeGreaterThan(5);
    }
  });

  it("does three at most, and only while they're there acting", () => {
    const s = area(), ana = player(s);
    for (let i = 0; i < 4; i++) s.spawn("plank", { area: s.area.id }, T0);
    const r = turn(s, ana, [1, 2, 3, 4].map(() => ({ type: "do" as const, command: "take plank" })));
    expect(why(r)).toEqual(["enough done for one answer"]);
    expect(why(applyGmEffects(s, ana, "x", [{ type: "do", command: "hide" }], T0))).toEqual(["only while the actor is acting"]);
  });

  it("leaves a conversation they were in open", () => {
    const s = area(), ana = player(s);
    npc(s, "survivor");
    handle(s, ana.id, "talk survivor", { now: T0, realNow: T0 });
    const dialog = ana.attrs!.dialog;
    s.spawn("rope", { area: s.area.id }, T0);
    turn(s, ana, [{ type: "do", command: "take rope" }]);
    expect(dialog).toBeTruthy();
    expect(ana.attrs!.dialog).toEqual(dialog);
  });

  it("only offers commands the game has", () => {
    const known = (v: string) => !!COMMANDS[v] || ["read", "turn", "pry", "unlock", "shoot", "subdue", "modify", "attach", "wrap", "combine", "improve", "name"].includes(v);
    expect(withConfig().gm.commands.filter((v) => !known(v))).toEqual([]);
  });

  it("lets people nearby react to a fight it starts", () => {
    const s = area(), ana = player(s);
    npc(s, "raider");
    const r = turn(s, ana, [{ type: "do", command: "attack raider" }]);
    expect(why(r)).toEqual([]);
    expect(r.out.events.some((e) => ["attack", "miss"].includes(e.type))).toBe(true);
  });
});

describe("parts of a stack", () => {
  it("uses up or hands over only as much as was said", () => {
    const s = area(), ana = player(s), kit = npc(s, "survivor");
    const cash = s.held(ana.id).find((e) => e.template === "dollars")!;
    const had = cash.item!.qty!;
    expect(why(turn(s, ana, [{ type: "destroy_item", item: cash.id }]))).toEqual(["say how much money"]);
    expect(why(turn(s, ana, [{ type: "destroy_item", item: cash.id, qty: 2 }, { type: "move_item", item: cash.id, to: kit.id, qty: 3 }, { type: "move_item", item: cash.id, to: kit.id, qty: 1 }]))).toEqual([]);
    expect(s.countOf(ana.id, "dollars")).toBe(had - 6);
    expect(s.countOf(kit.id, "dollars")).toBeGreaterThanOrEqual(4);
    expect(why(turn(s, ana, [{ type: "move_item", item: cash.id, to: "area", qty: 9999 }]))).toEqual(["there isn't that much of it"]);
  });
});

describe("ways that are shut", () => {
  const blocked = () => {
    const s = area(), ana = player(s), bo = player(s, "Bo");
    const dir = s.area.exits.find((x) => !x.hidden && !x.overland && !x.requires && !x.opensWhen)!.dir;
    expect(applyGmEffects(s, bo, "x", [{ type: "block_way", dir, what: "a heap of pallets" }], T0).refused).toEqual([]);
    return { s, ana, dir };
  };
  it("says what is in the way, and leaves out ways they haven't found", () => {
    const { s, ana, dir } = blocked();
    s.area.exits.push({ dir: "down", to: "cellar", hidden: { dc: 15 } });
    const ways = gmContext(s, ana, "x", [], T0).context.area.ways!;
    expect(ways).toContain(`${dir} (barricaded)`);
    expect(ways.some((w) => w.startsWith("down"))).toBe(false);
  });
  it("lets them past once, for a hard enough roll", () => {
    const { s, ana, dir } = blocked();
    expect(why(turn(s, ana, [{ type: "pass_way", dir }]))[0]).toMatch(/a roll of at least 13/);
    expect(why(turn(s, ana, [sure(s, ana, 8, [{ type: "pass_way", dir }])]))[0]).toMatch(/at least 13/);
    const r = turn(s, ana, [sure(s, ana, 14, [{ type: "pass_way", dir }])]);
    expect(r.out.transfers.map((x) => x.entity)).toEqual([ana.id]);
    // Still there for everybody else.
    expect(gmContext(s, ana, "x", [], T0).context.area.ways).toContain(`${dir} (barricaded)`);
  });
  it("gets past a tool they lack and people they'd need, without changing the way itself", () => {
    const s = area(), ana = player(s);
    const x = s.area.exits.find((e) => !e.hidden && !e.overland && !e.opensWhen)!;
    Object.assign(x, { requires: "climb", needsPeople: 3 });
    const r = turn(s, ana, [sure(s, ana, 15, [{ type: "pass_way", dir: x.dir }])]);
    expect(r.out.transfers).toHaveLength(1);
    expect(s.area.exits.find((e) => e.dir === x.dir)).toMatchObject({ requires: "climb", needsPeople: 3 });
    expect(turn(s, ana, [{ type: "do", command: `go ${x.dir}` }]).out.transfers).toHaveLength(0);
  });
  it("leaves the story's own gates alone, and ways that are open to ordinary walking", () => {
    const s = area(), ana = player(s);
    const x = s.area.exits.find((e) => !e.hidden && !e.overland && !e.requires)!;
    expect(why(turn(s, ana, [sure(s, ana, 25, [{ type: "pass_way", dir: x.dir }])]))[0]).toMatch(/nothing in the way/);
    x.opensWhen = "flag:some_plot";
    expect(why(turn(s, ana, [sure(s, ana, 25, [{ type: "pass_way", dir: x.dir }])]))[0]).toMatch(/its own time/);
  });
});

describe("what people hand over and who they fight", () => {
  it("gives small things to strangers, better ones to friends, and not twice running", () => {
    const s = area(), ana = player(s), kit = npc(s, "survivor");
    for (const e of s.held(kit.id)) s.remove(e.id);
    kit.equipment = {};
    const rag = s.give(kit, "rag", T0), good = s.give(kit, "electric_lantern", T0);
    const give = (item: Entity) => ({ type: "npc_give" as const, npc: kit.id, item: item.id });
    expect(why(turn(s, ana, [give(good)]))).toEqual(["worth more to them than that"]);
    expect(why(turn(s, ana, [give(rag)]))).toEqual([]);
    expect(rag.loc.in).toBe(ana.id);
    regard(s, kit, ana, "helped", 90, T0);
    expect(why(turn(s, ana, [give(good)]))[0]).toMatch(/given enough/);
    const later = T0 + 13 * HOUR;
    good.item!.value = 18;
    expect(opinionOf(kit, ana, later)).toBeGreaterThanOrEqual(30);
    expect(why(turn(s, ana, [give(good)], later))).toEqual([]);
  });
  it("counts what they were given in the same breath as a trade", () => {
    const s = area(), ana = player(s), kit = npc(s, "survivor");
    const lamp = s.give(kit, "electric_lantern", T0), knife = s.held(ana.id).find((e) => e.template === "knife")!;
    knife.item!.value = 60;
    expect(why(turn(s, ana, [{ type: "move_item", item: knife.id, to: kit.id }, { type: "npc_give", npc: kit.id, item: lamp.id }]))).toEqual([]);
    expect(lamp.loc.in).toBe(ana.id);
  });
  it("never gives away what's being worn or sold", () => {
    const s = area(), ana = player(s), kit = npc(s, "raider");
    const blade = s.give(kit, "knife", T0), rag = s.give(kit, "rag", T0);
    kit.equipment = { weapon: blade.id };
    kit.attrs = { ...kit.attrs, sells: ["rag"] };
    const r = turn(s, ana, [sure(s, ana, 20, [{ type: "npc_give", npc: kit.id, item: blade.id }, { type: "npc_give", npc: kit.id, item: rag.id }])]);
    expect(why(r)).toEqual(["they're using that", "that's for sale, not for giving"]);
  });
  it("turns people on each other only for a real success, and never on another player", () => {
    const s = area(), ana = player(s), bo = player(s, "Bo"), a = npc(s, "raider"), b = npc(s, "raider");
    const set = (target: string): GmSimpleEffect => ({ type: "npc_stance", npc: a.id, stance: "attack", target });
    expect(why(turn(s, ana, [set(b.id)]))[0]).toMatch(/at least 13/);
    expect(why(turn(s, ana, [sure(s, ana, 20, [set(bo.id)])]))[0]).toMatch(/another player/);
    expect(why(turn(s, ana, [sure(s, ana, 15, [set(b.id)])]))).toEqual([]);
    expect(a.attrs!.target).toBe(b.id);
  });
  it("calls someone off for a roll or a bribe, and they mean it for a while", () => {
    const s = area(), ana = player(s), a = npc(s, "raider");
    a.attrs = { ...a.attrs, target: ana.id };
    const off: GmSimpleEffect = { type: "npc_stance", npc: a.id, stance: "stand_down" };
    expect(why(turn(s, ana, [off]))[0]).toMatch(/something for their trouble/);
    const cash = s.held(ana.id).find((e) => e.template === "dollars")!;
    expect(why(turn(s, ana, [{ type: "move_item", item: cash.id, to: a.id, qty: 30 }, off]))).toEqual([]);
    expect(a.attrs!.target).toBeUndefined();
    expect(relationship(a, ana)!.truceUntil).toBeGreaterThan(T0 + HOUR);
  });
});

describe("things put up and turned up", () => {
  const cabin = { type: "put_up" as const, template: "lean_to", name: "a pine-bough shelter", desc: "Boughs laced over a bent sapling." };
  it("takes materials, or work", () => {
    const s = area(), ana = player(s);
    const [x, y] = [s.give(ana, "plank", T0), s.give(ana, "rope", T0)];
    expect(why(turn(s, ana, [cabin]))[0]).toMatch(/use up 2 things/);
    expect(why(turn(s, ana, [{ type: "destroy_item", item: x.id }, { type: "destroy_item", item: y.id }, cabin]))).toEqual([]);
    const made = s.here().find((e) => e.template === "lean_to")!;
    expect(made).toMatchObject({ name: "a pine-bough shelter", fixed: true, attrs: { by: "Ana", improvised: true } });
    expect(gmContext(s, ana, "x", [], T0).context.actor_is).toMatch(/under cover/);
    const by = said({ out: handle(s, ana.id, "dismantle shelter", { now: T0, realNow: T0 }) });
    expect(by).toMatch(/take down a pine-bough shelter\./);
  });
  it("lets a finished effort put one up", () => {
    const s = area(), ana = player(s);
    const go = (now: number) => turn(s, ana, [{ type: "effort", name: "shelter", total: 2, progress: 1, effects: [cabin] }], now);
    go(T0);
    expect(s.here().some((e) => e.template === "lean_to")).toBe(false);
    expect(why(go(T0 + HOUR))).toEqual([]);
    expect(s.here().some((e) => e.template === "lean_to")).toBe(true);
  });
  it("arms a tripwire that works like any other trap, one each and not where people live", () => {
    const s = area(), ana = player(s);
    const wire = () => s.give(ana, "wire", T0);
    const trap = { type: "put_up" as const, template: "noise_trap", name: "a tripwire of cans", desc: "Cans on a wire." };
    const set = () => turn(s, ana, [{ type: "destroy_item", item: wire().id }, trap]);
    expect(why(set())).toEqual([]);
    expect(s.here().find((e) => e.template === "noise_trap")!.trap).toMatchObject({ armed: true, owner: ana.id });
    expect(why(set())[0]).toMatch(/already have a trap/);
    s.area.safe = true;
    expect(why(set())[0]).toMatch(/where people live/);
  });
  it("finds only what the place has left, for a roll", () => {
    const s = area(), ana = player(s);
    expect(why(turn(s, ana, [{ type: "find" }]))).toEqual(["finding something takes a roll"]);
    const before = s.here().length + s.tree(ana.id).length;
    let got = 0;
    for (let i = 0; i < 40; i++) {
      ana.needs!.energy = 100;
      if (turn(s, ana, [sure(s, ana, 10, [{ type: "find" }])]).applied.includes("find")) got++;
    }
    expect(got).toBeGreaterThan(2);
    expect(got).toBeLessThan(15);
    expect(s.here().length + s.tree(ana.id).length).toBeGreaterThan(before);
  });
});

describe("bodies, noise, standing and the journal", () => {
  it("eases someone a little, not again and again, and never starves them", () => {
    const s = area(), ana = player(s);
    Object.assign(ana.needs!, { hunger: 50, thirst: 85, energy: 40 });
    turn(s, ana, [{ type: "vitals", target: "actor", hunger: -80, thirst: 80, energy: 500, why: "x" }]);
    expect(ana.needs).toMatchObject({ hunger: 35, thirst: 90, energy: 55 });
    expect(why(turn(s, ana, [{ type: "vitals", target: "actor", energy: 10, why: "x" }]))).toEqual(["too soon after the last time"]);
    expect(why(turn(s, ana, [{ type: "vitals", target: "actor", hp: -5, why: "x" }]))).toEqual(["use damage to hurt someone"]);
    const bo = player(s, "Bo");
    expect(why(turn(s, ana, [{ type: "vitals", target: bo.id, energy: -10, why: "x" }]))).toEqual(["can't affect another player"]);
  });
  it("ends a passing state for something used up", () => {
    const s = area(), ana = player(s);
    turn(s, ana, [{ type: "status", target: ana.id, status: "smoke" }]);
    expect(why(turn(s, ana, [{ type: "relieve", target: "actor", status: "smoke" }]))[0]).toMatch(/used up/);
    const rag = s.give(ana, "rag", T0);
    expect(why(turn(s, ana, [{ type: "destroy_item", item: rag.id }, { type: "relieve", target: "actor", status: "smoke" }]))).toEqual([]);
    expect(ana.statuses?.smoke).toBeUndefined();
    expect(withConfig().gm.relieves.filter((x) => !STATUSES[x])).toEqual([]);
  });
  it("carries a noise next door, not too often", () => {
    const s = area(), ana = player(s);
    const r = turn(s, ana, [{ type: "noise", kind: "crash" }]);
    expect(r.out.host).toMatchObject([{ type: "noise", kind: "crash", from: s.area.id }]);
    expect(why(turn(s, ana, [{ type: "noise", kind: "horn" }], T0 + MINUTE))[0]).toMatch(/hardly been quiet/);
  });
  it("moves a faction's view only when its people are here, and only so far", () => {
    const s = area(), ana = player(s);
    const nice = { type: "standing" as const, faction: "the Commons", delta: 50, why: "x" };
    expect(why(turn(s, ana, [nice]))[0]).toMatch(/none of them are here/);
    const one = npc(s, "survivor");
    one.attrs = { ...one.attrs, faction: "commons" };
    expect(why(turn(s, ana, [nice]))).toEqual([]);
    expect(standingOf(ana, "commons")).toBe(4);
    expect(why(turn(s, ana, [nice], T0 + HOUR))[0]).toMatch(/still going round/);
  });
  it("keeps a line in the journal", () => {
    const s = area(), ana = player(s);
    turn(s, ana, [{ type: "journal", text: "The marks on the fence point to the river." }, { type: "journal", text: "Again." }]);
    expect(ana.player!.journal!.filter((n) => n.kind === "self").map((n) => n.text)).toEqual(["The marks on the fence point to the river."]);
  });
});

it("tells the model exactly what the config allows", () => {
  const cfg = withConfig().gm;
  const p = gmSystemPrompt(cfg.createTemplates, cfg.spawnTemplates, cfg.statuses, cfg);
  expect(p).toContain(cfg.commands.join(", "));
  for (const k of [...Object.keys(cfg.structures), ...cfg.relieves]) expect(p).toContain(k);
  expect(Object.keys(cfg.structures).filter((k) => !TEMPLATES[k])).toEqual([]);
});
