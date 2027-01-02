import { describe, expect, it } from "vitest";
import { actionView, combatTargets } from "../src/engine/actions";
import { aimOf } from "../src/engine/aiming";
import { npcTurn } from "../src/engine/combat";
import { pickerTargets } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { onAssault } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Outcome } from "../src/engine/types";

const NOW = 1020 * HOUR;
const text = (out: Outcome) => out.messages.map(m => plain(m.text)).join("\n");
function setup() {
  const s = new AreaState({ id: "safe-yard", name: "Safe yard", desc: "A sheltered yard.", region: "r", outdoor: false, safe: true, tags: ["lit", "shelter"], exits: [] }, withConfig({ minds: { enabled: false } }), scripted([20]));
  initArea(s, NOW);
  const me = newPlayer(s, "Hunter", NOW); login(s, me.id, NOW);
  me.stats!.hp = me.stats!.maxHp = 1000;
  let at = NOW;
  return { s, me, now: () => at, run: (line: string) => { at += 10000; return handle(s, me.id, line, { now: at, realNow: at }); },
    spawn: (template: string) => { const e = s.spawn(template, { area: s.area.id }, NOW); e.stats!.hp = e.stats!.maxHp = 500; return e; } };
}

describe("hunting on safe ground", () => {
  it.each(["deer", "black_bear", "feral_chicken"])("allows attacks against %s", template => {
    const g = setup(), animal = g.spawn(template);
    const out = g.run(`attack #${animal.id}`);
    expect(animal.stats!.hp).toBeLessThan(500);
    expect(out.events.some(e => e.actor === g.me.id && e.target === animal.id)).toBe(true);
  });
  it("keeps hunting a wounded animal after it enters safe ground", () => {
    const g = setup();
    const outside = new AreaState({ ...g.s.area, id: "woods", safe: false }, g.s.config, scripted([20]));
    const deer = outside.spawn("deer", { area: outside.area.id }, NOW);
    deer.stats!.hp = deer.stats!.maxHp = 500;
    deer.attrs = { ...deer.attrs, hitBy: { [g.me.id]: NOW } };
    const arrived = g.s.receive(outside.extract(deer.id))!;
    g.run("hunt deer");
    expect(arrived.stats!.hp).toBeLessThan(500);
    expect(g.me.player!.combatTarget?.id).toBe(arrived.id);
    expect(actionView(g.s, g.me, g.now()).repeat?.available).toBe(true);
  });
  it("allows aiming, shooting, and repeat attacks on an animal", () => {
    const g = setup(), deer = g.spawn("deer"), bow = g.s.give(g.me, "recurve_bow", NOW);
    g.s.give(g.me, "field_arrow", NOW, 10); g.me.equipment!.weapon = bow.id;
    g.run(`aim #${deer.id}`);
    expect(aimOf(g.s, g.me, g.now())?.target).toBe(deer.id);
    expect(g.run(`shoot #${deer.id}`).events.some(e => e.actor === g.me.id && e.target === deer.id)).toBe(true);
    const hp = deer.stats!.hp;
    g.run("again");
    expect(deer.stats!.hp).toBeLessThan(hp);
  });
  it("allows throwing a carried weapon at an animal", () => {
    const g = setup(), deer = g.spawn("deer"), knife = g.s.give(g.me, "knife", NOW);
    g.run(`throw #${knife.id} at #${deer.id}`);
    expect(deer.stats!.hp).toBeLessThan(500);
  });
  it("offers animal targets and hunting completions without offering people", () => {
    const g = setup(), deer = g.spawn("deer"); g.spawn("raider");
    const other = newPlayer(g.s, "Other", NOW); login(g.s, other.id, NOW);
    g.me.player!.pvp = other.player!.pvp = true;
    expect(combatTargets(g.s, g.me, NOW).map(e => e.id)).toEqual([deer.id]);
    expect(actionView(g.s, g.me, NOW).targets.map(e => e.id)).toEqual([deer.id]);
    expect(pickerTargets(g.s, g.me, NOW).idle.map(e => e.fill)).not.toContain("hunt");
  });
  it.each(["attack", "shoot", "aim", "throw knife at"])("still blocks %s against people", verb => {
    const g = setup(), person = g.spawn("raider"), bow = g.s.give(g.me, "recurve_bow", NOW);
    g.s.give(g.me, "field_arrow", NOW, 10); g.me.equipment!.weapon = bow.id;
    expect(text(g.run(`${verb} raider`))).toContain("safe place");
    expect(person.stats!.hp).toBe(500);
    expect(g.s.countOf(g.me.id, "field_arrow")).toBe(10);
  });
  it("keeps PvP and owned-animal protections", () => {
    const g = setup(), other = newPlayer(g.s, "Other", NOW); login(g.s, other.id, NOW);
    g.me.player!.pvp = other.player!.pvp = true;
    const hp = other.stats!.hp;
    expect(text(g.run("attack Other"))).toContain("safe place");
    expect(other.stats!.hp).toBe(hp);
    const pet = g.spawn("deer"); pet.npc!.owner = g.me.name;
    expect(text(g.run("attack deer"))).toContain("own animal");
    expect(pet.stats!.hp).toBe(500);
  });
  it("lets an attacked animal retaliate without targeting innocent bystanders", () => {
    const g = setup(), bear = g.spawn("black_bear");
    const bystander = newPlayer(g.s, "Bystander", NOW); login(g.s, bystander.id, NOW);
    bear.attrs = { ...bear.attrs, target: bystander.id };
    expect(npcTurn(g.s, bear, NOW, NOW).events).toEqual([]);
    onAssault(g.s, bear, g.me, NOW);
    const out = npcTurn(g.s, bear, NOW + 10000, NOW + 10000);
    expect(out.events.some(e => e.actor === bear.id && e.target === g.me.id)).toBe(true);
    expect(out.events.some(e => e.target === bystander.id)).toBe(false);
    const human = g.spawn("raider"); onAssault(g.s, human, g.me, NOW);
    expect(npcTurn(g.s, human, NOW + 20000, NOW + 20000).events).toEqual([]);
  });
});
