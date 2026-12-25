import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { advance, handle, login, logout, newPlayer } from "../src/engine/engine";
import { moveNpc } from "../src/engine/minds";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { statusMod } from "../src/engine/statuses";
import type { Outcome } from "../src/engine/types";
import { panelView } from "../src/engine/ui";
import { needsUrination, URINATION_REMINDER } from "../src/engine/urination";
import { getArea, ZONES } from "../src/world/world";

const NOW = 1_000 * HOUR;
const text = (out: Outcome) => out.messages.map(m => plain(m.text)).join("\n");
function setup() {
  const s = new AreaState(structuredClone(getArea("camp_bunker")!), withConfig({ needs: { hungerPerHour: 0, thirstPerHour: 0 } }), scripted([20]));
  s.initialized = true;
  s.zones = ZONES;
  s.now = NOW;
  const p = newPlayer(s, "Ana", NOW);
  login(s, p.id, NOW);
  p.needs = { hunger: 50, thirst: 0, energy: 100 };
  const run = (line: string, now = NOW) => handle(s, p.id, line, { now, realNow: now });
  const drink = (id = "water_bottle", now = NOW) => {
    const item = s.give(p, id, now);
    return run(`drink #${item.id}`, now);
  };
  return { s, p, run, drink };
}

describe("bathroom breaks after extra drinks", () => {
  it.each(["water_bottle", "bottled_sweet_tea", "bottled_green_tea", "chocolate_protein_drink", "bourbon"])("schedules a hidden reminder after drinking %s while hydrated", id => {
    const { s, p, drink } = setup();
    const out = drink(id);
    expect(p.player!.urination).toEqual({ dueAt: NOW + 20 * MINUTE });
    expect(text(out)).not.toMatch(/urinate|bathroom|timer/);
    expect(panelView(s, p, NOW).statuses.some(chip => chip.id === "urination")).toBe(false);
  });

  it("starts only on another drink after thirst is satisfied, not the drink that satisfied it", () => {
    const { p, drink } = setup();
    p.needs!.thirst = 40;
    drink();
    expect(p.needs!.thirst).toBe(0);
    expect(p.player!.urination).toBeUndefined();
    drink();
    expect(p.player!.urination).toBeDefined();
  });

  it("ignores food, failed drinks, empty bottles and medicine", () => {
    const { s, p, run } = setup();
    const soup = s.give(p, "canned_soup", NOW);
    run(`drink #${soup.id}`); // The verb doesn't turn food into a liquid.
    run("drink missing bottle");
    const bottle = s.give(p, "bourbon", NOW);
    bottle.portions!.remaining = 0;
    run(`drink #${bottle.id}`);
    s.give(p, "caffeine_pills", NOW);
    run("use caffeine pills");
    expect(p.player!.urination).toBeUndefined();
  });

  it("neither postpones nor stacks reminders when more drinks are consumed", () => {
    const { s, p, drink, run } = setup();
    drink();
    const dueAt = p.player!.urination!.dueAt;
    drink("water_bottle", NOW + 10 * MINUTE);
    expect(p.player!.urination!.dueAt).toBe(dueAt);
    drink("water_bottle", dueAt);
    expect(p.player!.urination!.dueAt).toBe(dueAt);
    run("pee", dueAt);
    expect(p.player!.urination).toBeUndefined();
    expect(text(advance(s, dueAt + HOUR))).not.toContain(URINATION_REMINDER);
  });

  it("privately prompts once at the deadline and shows a neutral status without a countdown", () => {
    const { s, p, drink } = setup();
    drink();
    const dueAt = p.player!.urination!.dueAt;
    expect(text(advance(s, dueAt - 1))).not.toContain(URINATION_REMINDER);
    const out = advance(s, dueAt);
    expect(out.messages.filter(m => m.text.includes(URINATION_REMINDER))).toEqual([{ to: [p.id], text: URINATION_REMINDER }]);
    expect(panelView(s, p, dueAt).statuses.find(chip => chip.id === "urination")).toMatchObject({ kind: "status", name: "bathroom break" });
    expect(panelView(s, p, dueAt).statuses.find(chip => chip.id === "urination")!.secondsLeft).toBeUndefined();
    expect(text(advance(s, dueAt + MINUTE))).not.toContain(URINATION_REMINDER);
  });

  it.each(["up", "go up", "sneak up", "rush up", "travel oldtown"])("pauses %s until a quiet bathroom action, without charging travel costs", command => {
    const { p, drink, run } = setup();
    drink();
    const dueAt = p.player!.urination!.dueAt;
    const before = structuredClone(p.needs);
    const blocked = run(command, dueAt);
    expect(text(blocked)).toContain(URINATION_REMINDER);
    expect(blocked.transfers).toHaveLength(0);
    expect(p.needs).toEqual(before);
    expect(text(run("urinate", dueAt))).toContain("ready to move on");
    expect(run("up", dueAt).transfers.some(t => t.entity === p.id)).toBe(true);
  });

  it("allows movement before the deadline and fleeing afterwards", () => {
    const { p, drink, run } = setup();
    drink();
    const dueAt = p.player!.urination!.dueAt;
    expect(run("up", dueAt - 1).transfers.some(t => t.entity === p.id)).toBe(true);
    expect(run("flee", dueAt).transfers.some(t => t.entity === p.id)).toBe(true);
    expect(needsUrination(p, dueAt)).toBe(true);
  });

  it("pauses automatic followers too", () => {
    const { s, p, drink } = setup();
    const leader = newPlayer(s, "Ben", NOW);
    login(s, leader.id, NOW);
    p.player!.following = leader.name;
    drink();
    const dueAt = p.player!.urination!.dueAt;
    const out = handle(s, leader.id, "up", { now: dueAt, realNow: dueAt });
    expect(out.transfers.map(t => t.entity)).toEqual([leader.id]);
  });

  it("pauses following NPCs without spending energy", () => {
    const { s, p, drink } = setup();
    const npc = s.spawn("scavenger", { area: s.area.id }, NOW);
    p.player!.followingNpc = npc.id;
    drink();
    const dueAt = p.player!.urination!.dueAt;
    const energy = p.needs!.energy;
    const out = moveNpc(s, npc, s.area.exits[0]!, dueAt, "heads");
    expect(out.transfers.map(t => t.entity)).toContain(npc.id);
    expect(out.transfers.map(t => t.entity)).not.toContain(p.id);
    expect(p.needs!.energy).toBe(energy);
  });

  it("adds no stat penalties and leaves inventory management and conversation available", () => {
    const { s, p, drink, run } = setup();
    drink();
    const later = p.player!.urination!.dueAt + 4 * HOUR;
    const before = { stats: structuredClone(p.stats), needs: structuredClone(p.needs) };
    advance(s, later);
    expect(p.stats).toMatchObject(before.stats!);
    expect(p.needs).toEqual(before.needs);
    expect(statusMod(p, "attack", later)).toBe(0);
    expect(statusMod(p, "agi", later)).toBe(0);
    expect(text(run("say Hello there", later))).toContain("Hello there");
    expect(text(run("inventory", later))).not.toContain(URINATION_REMINDER);
    const out = run("pee", later);
    expect(out.messages.every(m => Array.isArray(m.to) && m.to.includes(p.id))).toBe(true);
    expect(p.stats).toMatchObject(before.stats!);
    expect(p.needs).toEqual(before.needs);
    expect(p.player!.quietAt).toBe(later);
    expect(needsUrination(p, later)).toBe(false);
  });

  it("survives a saved area transfer and logging out, without offline notification spam", () => {
    const { s, p, drink } = setup();
    drink();
    const dueAt = p.player!.urination!.dueAt;
    const dest = new AreaState(structuredClone(getArea("camp_square")!), s.config, scripted([20]));
    dest.initialized = true;
    const moved = dest.receive(JSON.parse(JSON.stringify(s.extract(p.id))))!;
    expect(moved.player!.urination).toEqual({ dueAt });
    logout(dest, moved.id, NOW + MINUTE);
    expect(text(advance(dest, dueAt + HOUR))).not.toContain(URINATION_REMINDER);
    expect(text(login(dest, moved.id, dueAt + HOUR))).toContain(URINATION_REMINDER);
    const out = handle(dest, moved.id, "pee", { now: dueAt + HOUR, realNow: dueAt + HOUR });
    expect(text(out)).toContain("ready to move on");
    expect(moved.player!.urination).toBeUndefined();
  });

  it("keeps a pending timer hidden if asked too early and honors configurable timing", () => {
    const { s, p, drink, run } = setup();
    expect(text(run("pee"))).toContain("don't need to urinate");
    s.config.needs.urinationThirstBelow = 5;
    s.config.needs.urinationDelayMinutes = 7;
    p.needs!.thirst = 6;
    drink();
    expect(p.player!.urination).toBeUndefined();
    drink();
    expect(p.player!.urination!.dueAt).toBe(NOW + 7 * MINUTE);
    expect(text(run("urinate"))).toContain("don't need to urinate");
    expect(p.player!.urination).toEqual({ dueAt: NOW + 7 * MINUTE });
  });
});
