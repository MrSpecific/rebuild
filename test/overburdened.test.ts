import { describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { burdenNote, burdenOf } from "../src/engine/carry";
import { queueNext, readyIn } from "../src/engine/combat";
import { repeatApplicable, pickerTargets } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, endOfTrip, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { QUESTS } from "../src/engine/quests";
import { cargoOf, takeRun } from "../src/engine/runs";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { attackRecoveryMs, beginSwitch, recoveryLeft } from "../src/engine/switching";
import { ownTrip, roadMs } from "../src/engine/trips";
import { panelView } from "../src/engine/ui";
import type { AreaDef, Entity, Outcome } from "../src/engine/types";
import { getArea, ZONES } from "../src/world/world";

const NOW = 1000 * HOUR;
const yard: AreaDef = { id: "burden_yard", name: "Yard", desc: "A yard.", region: "r", zone: "z", outdoor: true, tags: ["lit"], exits: [{ dir: "north", to: "burden_road" }] };
setWorldLookup(id => id === "burden_road" ? { ...yard, id, name: "Road" } : id === yard.id ? yard : getArea(id));
const text = (out: Outcome) => out.messages.map(m => plain(m.text)).join("\n");
function setup() {
  const s = new AreaState(structuredClone(yard), withConfig({ minds: { enabled: false }, npcs: { variety: false } }), scripted([20]));
  s.zones = ZONES;
  initArea(s, NOW);
  const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const item of s.contents(me.id)) s.remove(item.id);
  me.equipment = {};
  const run = (line: string, ms = 0, trips?: "start") => handle(s, me.id, line, { now: NOW + ms, realNow: NOW + ms, trips });
  const load = (weight: number, holder: Entity = me) => s.spawn("plank", { in: holder.id }, NOW, { item: { weight, value: 1 } });
  return { s, me, run, load };
}

describe("comfortable load and overburden penalties", () => {
  it.each([
    [0, 1, 1], [1, 1, 1], [1.5, 1.5, 1.25], [2, 2, 1.5], [3, 3, 2], [100, 3, 2],
  ])("at %sx capacity uses %sx movement and %sx recovery", (ratio, move, attack) => {
    const { s, me, load } = setup();
    load(s.capacity(me) * ratio!);
    expect(burdenOf(s, me).moveMultiplier).toBeCloseTo(move!);
    expect(burdenOf(s, me).attackMultiplier).toBeCloseTo(attack!);
    expect(attackRecoveryMs(s, me)).toBe(Math.round(s.config.combat.attackCooldownMs * attack!));
    expect(!!burdenOf(s, me).tier).toBe(ratio! > 1);
  });

  it("allows a heavy pickup through commands, suggestions and repeat actions, with one warning", () => {
    const { s, me, load, run } = setup();
    const item = load(s.capacity(me) * 1.5); item.loc = { area: s.area.id };
    expect(pickerTargets(s, me, NOW).takeable.some(o => o.fill.includes("plank"))).toBe(true);
    expect(repeatApplicable(s, me, { line: `take #${item.id}`, label: "Take", area: s.area.id }, NOW)).toBe(true);
    const out = run(`take #${item.id}`);
    expect(item.loc.in).toBe(me.id);
    expect(text(out)).toContain("Movement takes 50% longer; attack recovery takes 25% longer");
    expect(text(out).match(/You are overburdened/g)).toHaveLength(1);
    expect(text(run("look"))).not.toContain("You are overburdened");
    expect(text(run("inventory"))).toContain("Movement takes 50% longer");
    expect(panelView(s, me, NOW).statuses.find(x => x.id === "overloaded")?.note).toContain("25% longer");
    expect(panelView(s, me, NOW).burden).toBe(burdenNote(s, me));
    expect(text(run(`drop #${item.id}`))).toContain("comfortable again");
    expect(panelView(s, me, NOW).burden).toBeUndefined();
  });

  it("allows ordinary shop purchases and gifts when already over capacity", () => {
    const { s, me, load, run } = setup();
    load(s.capacity(me) * 2);
    s.spawn("scavenger", { area: s.area.id }, NOW);
    s.give(me, "dollars", NOW, 1000);
    expect(text(run("buy beans with cash"))).toContain("You buy");
    expect(s.countOf(me.id, "canned_food")).toBe(1);
    const bo = newPlayer(s, "Bo", NOW); login(s, bo.id, NOW);
    load(s.capacity(bo) * 2, bo);
    const gift = s.give(me, "knife", NOW);
    run(`give #${gift.id} to Bo`);
    expect(text(handle(s, bo.id, "accept", { now: NOW, realNow: NOW }))).toContain("You take");
    expect(gift.loc.in).toBe(bo.id);
    expect(burdenOf(s, bo).tier).toBeGreaterThan(0);
  });

  it("keeps container capacity, fixed objects and group-lift requirements intact", () => {
    const { s, me, run, load } = setup();
    load(s.capacity(me) * 2);
    const bag = s.give(me, "backpack", NOW), tooLarge = load(bag.container!.capacity + 1);
    run(`put #${tooLarge.id} in #${bag.id}`);
    expect(tooLarge.loc.in).toBe(me.id);
    const generator = s.spawn("generator", { area: s.area.id }, NOW);
    expect(text(run(`take #${generator.id}`))).toContain("need 2 people");
    expect(generator.loc.area).toBe(s.area.id);
    const locker = s.spawn("locker", { area: s.area.id }, NOW);
    run(`take #${locker.id}`);
    expect(locker.loc.area).toBe(s.area.id);
  });

  it("counts nested supplies, and wearing or removing a pack immediately changes the penalty", () => {
    const { s, me, run, load } = setup();
    const base = s.capacity(me), bag = s.give(me, "backpack", NOW);
    load(10, bag); load(base - 5);
    expect(burdenOf(s, me).weight).toBeCloseTo(base + 5 + bag.item!.weight);
    expect(text(run(`wear #${bag.id}`))).toContain("comfortable again");
    expect(burdenOf(s, me).tier).toBe(0);
    expect(text(run(`remove #${bag.id}`))).toContain("overburdened");
    expect(burdenOf(s, me).tier).toBe(1);
    const before = burdenOf(s, me);
    const dest = new AreaState(s.area, s.config);
    const saved = dest.receive(JSON.parse(JSON.stringify(s.extract(me.id))))!;
    expect(burdenOf(dest, saved)).toEqual(before);
  });

  it("accepts courier cargo while overloaded even without a cart", () => {
    const { s, me, load } = setup(); load(s.capacity(me) * 2);
    expect(text(takeRun(s, me, QUESTS.run_flour!))).toContain("You've got");
    expect(cargoOf(s, me, "run_flour")!.loc.in).toBe(me.id);
  });

  it("does not apply player encumbrance rules to NPC attacks", () => {
    const { s, load } = setup(), npc = s.spawn("survivor", { area: s.area.id }, NOW);
    load(10000, npc);
    expect(burdenOf(s, npc).tier).toBe(0);
    expect(attackRecoveryMs(s, npc)).toBe(s.config.combat.attackCooldownMs);
  });
});

describe("slower movement and combat", () => {
  it.each(["north", "rush north", "sneak north"])("scales %s and completes only after the extended trip", command => {
    const clean = setup(); clean.run(command, 0, "start");
    const normal = ownTrip(clean.s, clean.me)!.total;
    const { s, me, load, run } = setup(); load(s.capacity(me) * 1.5);
    expect(run(command, 0, "start").transfers).toHaveLength(0);
    const trip = ownTrip(s, me)!;
    expect(trip.total).toBe(Math.round(normal * 1.5));
    expect(readyIn(s, me, NOW + normal, NOW).ms).toBe(trip.total - normal);
    run(command, 100, "start");
    expect(ownTrip(s, me)!.until).toBe(trip.until);
    expect(endOfTrip(s, me.id, { now: NOW + trip.total, realNow: NOW + trip.total }).transfers.some(t => t.entity === me.id)).toBe(true);
  });

  it("also slows indoor moves, long roads and journeys", () => {
    const { s, me, load, run } = setup(); load(s.capacity(me) * 2);
    s.area.outdoor = false;
    run("north", 0, "start");
    expect(ownTrip(s, me)!.total).toBe(s.config.trips.stepMs * 2);
    run("stop");
    s.area.outdoor = true;
    s.area.exits[0]!.overland = { hours: 1 };
    s.area.exits[0]!.kind = "road";
    run("north", 0, "start");
    expect(ownTrip(s, me)!.total).toBe(roadMs(s.config.trips, 1, "go") * 2);
    run("stop");
    const destination = ZONES.find(z => z.hub !== s.area.id)!;
    run(`travel ${destination.id}`, 0, "start");
    expect(ownTrip(s, me)!.total).toBe(s.config.trips.journeyMs * 2);
  });

  it("keeps overloaded followers from bypassing the movement penalty", () => {
    const { s, me, run, load } = setup();
    const bo = newPlayer(s, "Bo", NOW); login(s, bo.id, NOW);
    for (const item of s.contents(bo.id)) s.remove(item.id);
    bo.equipment = {}; bo.player!.following = me.name;
    load(s.capacity(bo) * 2, bo);
    run("north", 0, "start");
    expect(ownTrip(s, me)!.total).toBe(s.config.trips.stepMs * 2);
    expect(readyIn(s, bo, NOW, NOW).total).toBe(s.config.trips.stepMs * 2);
  });

  it("delays overloaded combat exits and fleeing, while still allowing escape", () => {
    const { s, me, load, run } = setup(); load(s.capacity(me) * 2);
    const dog = s.spawn("feral_dog", { area: s.area.id }, NOW); dog.attrs!.target = me.id;
    expect(run("north", 0, "start").transfers).toHaveLength(0);
    expect(ownTrip(s, me)!.total).toBe(s.config.trips.stepMs * 2);
    run("stop");
    expect(run("flee", 0, "start").transfers).toHaveLength(0);
    const trip = ownTrip(s, me)!;
    expect(trip.goal.kind).toBe("flee");
    expect(trip.total).toBe(s.config.trips.stepMs * 2);
    expect(endOfTrip(s, me.id, { now: NOW + trip.total, realNow: NOW + trip.total }).transfers.some(t => t.entity === me.id)).toBe(true);
  });

  it("uses one recovery duration for attacks, queued commands and the UI, and unloading helps immediately", () => {
    const { s, me, load, run } = setup(); const cargo = load(s.capacity(me) * 2);
    const dog = s.spawn("feral_dog", { area: s.area.id }, NOW); dog.stats!.hp = dog.stats!.maxHp = 1000;
    run(`attack #${dog.id}`);
    const normal = s.config.combat.attackCooldownMs, total = normal * 1.5;
    expect(me.attrs!.lastAttackAt).toBe(NOW);
    expect(readyIn(s, me, NOW, NOW)).toEqual({ ms: total, total, why: "recovering" });
    expect(recoveryLeft(s, me, NOW + normal)).toBe(total - normal);
    expect(run(`attack #${dog.id}`, normal).host).toEqual(expect.arrayContaining([expect.objectContaining({ type: "next", ms: total - normal })]));
    run(`drop #${cargo.id}`, normal);
    expect(readyIn(s, me, NOW + normal, NOW + normal).ms).toBe(0);
    expect(queueNext(s, me, NOW + normal, "attack", "attack")).toBeUndefined();
  });

  it("weapon switching still waits for the longer swing before its own delay", () => {
    const { s, me, load } = setup(); load(s.capacity(me) * 2);
    me.attrs!.lastAttackAt = NOW;
    beginSwitch(s, me, 1000, "knife", NOW);
    expect(recoveryLeft(s, me, NOW)).toBe(s.config.combat.attackCooldownMs * 1.5 + 1000);
    expect(readyIn(s, me, NOW, NOW).why).toBe("switching");
  });
});
