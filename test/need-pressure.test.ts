import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { advance, endOfTrip, handle, initArea, login, logout, newPlayer } from "../src/engine/engine";
import { pickerTargets, travelBlock, journeyProblem } from "../src/engine/commands";
import { needStrain, needMoveMultiplier, updateNeedPressure } from "../src/engine/need-pressure";
import { plain } from "../src/engine/markup";
import { portionCount } from "../src/engine/portions";
import { AreaState, Out } from "../src/engine/state";
import { attackRecoveryMs } from "../src/engine/switching";
import { statusView } from "../src/engine/statuses";
import { ownTrip, startTrip } from "../src/engine/trips";
import { setWorldLookup } from "../src/engine/bookmarks";
import { mulberry32 } from "../src/engine/rng";
import { getArea, ZONES } from "../src/world/world";
import type { Outcome } from "../src/engine/types";

setWorldLookup(getArea);
const NOW = 1020 * HOUR;
const text = (o: Outcome) => plain(o.messages.map(m => m.text).join("\n"));
function setup() {
  const s = new AreaState({ ...getArea("main_street")!, fixtures: [], spawns: [], safe: true, outdoor: true, tags: ["lit"],
    exits: [{ dir: "west", to: "camp_square" }] }, withConfig({ needs: { hungerPerHour: 0, thirstPerHour: 0 }, energy: { drainPerHour: 0 }, minds: { enabled: false } }), mulberry32(4));
  s.zones = ZONES; initArea(s, NOW);
  const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW);
  Object.assign(p.needs!, { hunger: 0, thirst: 0, energy: 100 });
  const check = (minutes = 0) => { s.now = NOW + minutes * MINUTE; const out = new Out(); updateNeedPressure(s, p, s.now, out); return out; };
  check();
  const run = (line: string, minutes = 0) => handle(s, p.id, line, { now: NOW + minutes * MINUTE, realNow: NOW + minutes * MINUTE / 4, trips: "start" });
  const weaken = (minutes = 90) => { p.needs!.hunger = p.needs!.thirst = 100; check(); return check(minutes); };
  return { s, p, check, run, weaken };
}

describe("sustained hunger and thirst", () => {
  it.each([ ["canned_food", "eat", "hunger"], ["water_bottle", "drink", "thirst"] ] as const)("names %s in reminders while targeting the exact copy", (template, verb, need) => {
    const h = setup();
    for (const i of h.s.held(h.p.id)) h.s.remove(i.id);
    const first = h.s.give(h.p, template, NOW), second = h.s.give(h.p, template, NOW);
    h.p.needs![need] = 80;
    const notice = h.check().messages.map(m => m.text).join("\n");
    expect(plain(notice)).toContain(`You can ${verb} ${first.name}.`);
    expect(plain(notice)).not.toMatch(/#[a-z0-9]+/);
    const link = /⟦cmd#([^|]+)\|([^⟦⟧]+)⟧/.exec(notice)!;
    const command = decodeURIComponent(link[1]!);
    expect(command).toBe(`${verb} #${first.id}`);
    const before = portionCount(first), untouched = portionCount(second);
    h.run(command);
    expect(h.s.get(first.id) ? portionCount(first) : 0).toBe(before - 1);
    expect(portionCount(second)).toBe(untouched);
    // Old links must never silently consume another identically named item.
    h.s.remove(first.id);
    h.run(command);
    expect(portionCount(second)).toBe(untouched);
  });

  it("paces and escalates reminders, includes real supplies, and never emits a catch-up backlog", () => {
    const h = setup(); h.p.needs!.hunger = h.p.needs!.thirst = 80;
    const water = h.s.held(h.p.id).find(i => i.template === "water_bottle")!;
    const first = h.check();
    expect(first.messages).toHaveLength(1); expect(text(first)).toContain("stomach growls");
    expect(text(first)).toContain(`drink ${water.name}`);
    expect(text(first)).not.toContain("#");
    expect(first.messages[0]!.text).toContain(`⟦cmd#${encodeURIComponent(`drink #${water.id}`)}|drink ${water.name}⟧`);
    expect(needStrain(h.s, h.p)).toBe(0);
    expect(h.check(1).messages).toHaveLength(0);
    expect(text(h.check(20))).toContain("hollow feeling");
    expect(text(h.check(30))).toContain("25% longer"); expect(needStrain(h.s, h.p)).toBe(1);
    expect(h.check(31).messages).toHaveLength(0);
    expect(text(h.check(90))).toContain("heavy crafting must wait"); expect(needStrain(h.s, h.p)).toBe(2);
    expect(h.check(20_000).messages).toHaveLength(1);
    expect(h.check(20_000).messages).toHaveLength(0);
    expect(needMoveMultiplier(h.s, h.p)).toBe(1.75);
  });

  it("gives critical needs a grace period and counts time only after crossing the warning threshold", () => {
    const h = setup(); h.p.needs!.thirst = 100; h.check();
    expect(needStrain(h.s, h.p)).toBe(0);
    h.check(14); expect(needStrain(h.s, h.p)).toBe(0);
    h.check(15); expect(needStrain(h.s, h.p)).toBe(1);
    h.check(45); expect(needStrain(h.s, h.p)).toBe(2);
    const crossing = setup(); crossing.p.needs!.hunger = 60; crossing.check();
    crossing.p.needs!.hunger = 80; crossing.check(40);
    expect(crossing.p.needPressure!.hungerMinutes).toBeCloseTo(20);
    expect(needStrain(crossing.s, crossing.p)).toBe(0);
  });

  it("does not add strain or send warnings while offline, and preserves it across saves and transfers", () => {
    const h = setup(); h.p.needs!.thirst = 80; h.check(); h.check(25);
    logout(h.s, h.p.id, NOW + 25 * MINUTE);
    const before = h.p.needPressure!.thirstMinutes;
    const away = advance(h.s, NOW + 5 * 24 * HOUR);
    expect(away.messages.filter(m => m.to !== "room" && m.to.includes(h.p.id))).toHaveLength(0);
    expect(h.p.needPressure!.thirstMinutes).toBe(before);
    login(h.s, h.p.id, NOW + 5 * 24 * HOUR);
    expect(h.p.needPressure!.thirstMinutes).toBe(before);
    advance(h.s, NOW + 5 * 24 * HOUR + 5 * MINUTE);
    expect(needStrain(h.s, h.p)).toBe(1);
    const next = new AreaState(h.s.area, h.s.config);
    const restored = next.receive(JSON.parse(JSON.stringify(h.s.extract(h.p.id))))!;
    expect(restored.needPressure).toEqual(h.p.needPressure); expect(needStrain(next, restored)).toBe(1);
  });

  it("allows slow movement and long journeys even with no food or water left", () => {
    const healthy = setup(), weak = setup(); weak.weaken();
    for (const i of weak.s.held(weak.p.id)) weak.s.remove(i.id);
    expect(travelBlock(weak.s, weak.p)).toBeUndefined();
    expect(journeyProblem(weak.s, weak.p, weak.s.now, NOW)).toBeUndefined();
    healthy.run("west"); weak.run("west", 90);
    const base = ownTrip(healthy.s, healthy.p)!, trip = ownTrip(weak.s, weak.p)!;
    expect(trip.total).toBeCloseTo(base.total * 1.75);
    expect(pickerTargets(weak.s, weak.p, weak.s.now).exits.some(o => o.fill === "west")).toBe(true);
    const arrived = endOfTrip(weak.s, weak.p.id, { now: weak.s.now, realNow: trip.until });
    expect(arrived.transfers[0]?.to).toBe("camp_square");
    expect(weak.p.stats!.hp).toBeGreaterThan(0);
  });

  it("restricts strenuous optional work but preserves gathering, basic supplies and defensive attacks", () => {
    const h = setup(); h.weaken();
    const planks = h.s.give(h.p, "plank", h.s.now, 3); h.s.give(h.p, "nails", h.s.now); h.s.give(h.p, "crowbar", h.s.now);
    h.s.give(h.p, "rag", h.s.now, 2); h.s.give(h.p, "firewood", h.s.now, 2); h.s.give(h.p, "matches", h.s.now);
    for (const line of ["rush west", "work", "build workbench", "craft workbench"]) expect(text(h.run(line, 90))).toContain("strenuous effort");
    expect(ownTrip(h.s, h.p)).toBeUndefined(); expect(h.s.get(planks.id)).toBeDefined();
    expect(pickerTargets(h.s, h.p, h.s.now).rushable).toEqual([]);
    expect(pickerTargets(h.s, h.p, h.s.now).crafts.some(o => o.fill === "workbench")).toBe(false);
    expect(text(h.run("craft bandage", 90))).not.toContain("strenuous effort");
    expect(h.s.countOf(h.p.id, "bandage")).toBeGreaterThan(0);
    expect(text(h.run("build fire", 90))).not.toContain("strenuous effort");
    expect(h.s.here().some(e => e.template === "campfire")).toBe(true);
    expect(text(h.run("search", 90))).not.toContain("strenuous effort");
    expect(text(h.run("rest", 90))).not.toContain("strenuous effort");
    expect(text(h.run("attack nothing", 90))).not.toContain("strenuous effort");
    expect(attackRecoveryMs(h.s, h.p)).toBe(Math.round(h.s.config.combat.attackCooldownMs * 1.35));
    expect(statusView(h.s, h.p, h.s.now).find(c => c.id === "need-strain")?.note).toContain("Walking, escaping");
  });

  it("clears only the need addressed, then removes penalties immediately after eating and drinking", () => {
    const h = setup(); h.weaken();
    h.run("eat beans", 90);
    expect(h.p.needs!.hunger).toBeLessThan(h.s.config.needs.warnAt);
    expect(h.p.needPressure!.hungerMinutes).toBe(0); expect(needStrain(h.s, h.p)).toBe(2);
    expect(text(h.run("drink water", 90))).toContain("no longer slowing");
    expect(needStrain(h.s, h.p)).toBe(0);
    expect(attackRecoveryMs(h.s, h.p)).toBe(h.s.config.combat.attackCooldownMs);
    expect(statusView(h.s, h.p, h.s.now).some(c => c.id === "need-strain")).toBe(false);
    expect(text(h.run("look", 90))).not.toContain("no longer slowing");
    h.p.needs!.hunger = 80; h.check(95); expect(needStrain(h.s, h.p)).toBe(0);
  });

  it("warns during a trip without interrupting its saved deadline or offline completion", () => {
    const h = setup(); h.p.needs!.thirst = 80; h.check();
    startTrip(h.s, h.p, { kind: "way", dir: "west", verb: "go" }, 60 * MINUTE, NOW, { destination: "camp_square", progress: { long: true, fraction: 0, people: { [h.p.id]: { energy: 10, hunger: 10, thirst: 20 } } } });
    const deadline = ownTrip(h.s, h.p)!.until;
    expect(text(h.run("look", 30))).toContain("25% longer");
    expect(ownTrip(h.s, h.p)!.until).toBe(deadline);
    logout(h.s, h.p.id, NOW + 30 * MINUTE, NOW + 30 * MINUTE / 4);
    const minutes = h.p.needPressure!.thirstMinutes;
    const out = endOfTrip(h.s, h.p.id, { now: NOW + 4 * 60 * MINUTE, realNow: deadline });
    expect(out.transfers[0]?.to).toBe("camp_square"); expect(h.p.needPressure!.thirstMinutes).toBe(minutes);
  });

  it("repeats fatigue reminders, stays quiet during sleep, and leaves rest able to restore energy", () => {
    const h = setup(); h.p.needs!.energy = 10;
    expect(text(h.check())).toContain("getting tired"); expect(text(h.check(20))).toContain("limbs still feel tired");
    h.p.conditions!.resting = "sleep";
    expect(h.check(90).messages).toHaveLength(0);
    advance(h.s, NOW + 2 * HOUR);
    expect(h.p.needs!.energy).toBeGreaterThan(90);
    expect(h.p.needPressure!.energyMinutes).toBe(0);
  });
});
