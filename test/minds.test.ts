import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { attack } from "../src/engine/combat";
import { arrive, handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { applyNpcEffect } from "../src/engine/gm";
import { plain } from "../src/engine/markup";
import { describeMind, ensureMind, feel, setGoal, think } from "../src/engine/minds";
import { mulberry32, scripted, type Rng } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity, Outcome } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR;
function area(id: string, rng: Rng = mulberry32(7), cfg = withConfig()) {
  const s = new AreaState(getArea(id)!, cfg, rng);
  s.zones = ZONES;
  initArea(s, T0);
  return s;
}
function player(s: AreaState, name: string): Entity {
  const p = newPlayer(s, name, T0);
  login(s, p.id, T0);
  return p;
}
const text = (o: Outcome) => o.messages.map((m) => plain(m.text)).join("\n");

describe("NPC minds", () => {
  it("a bored survivor wanders off on their own, announced and logged, and remembers the way home", () => {
    const s = area("river_landing");
    player(s, "Ana");
    const sv = s.here().find((e) => e.template === "survivor")!;
    setGoal(s, sv, "wander", T0, { hours: 1, by: "admin" });
    sv.npc!.mind!.movedAt = T0 - HOUR;
    const o = think(s, sv, T0, T0);
    expect(o.transfers[0]?.entity).toBe(sv.id);
    expect(text(o)).toMatch(/wanders (north|in|east|southwest)/);
    expect(o.events.some((e) => e.type === "leave")).toBe(true);
    expect(sv.npc!.mind!.trail).toEqual(["river_landing"]);
    expect(s.away[sv.id]?.key).toMatch(/^river_landing:/);
  });

  it("arriving home clears the away record", () => {
    const s = area("river_landing");
    const sv = s.here().find((e) => e.template === "survivor")!;
    ensureMind(s, sv, T0).trail = ["old_bridge"];
    s.away[sv.id] = { key: sv.npc!.spawnedBy!, at: T0 };
    arrive(s, sv.id, T0, "south");
    expect(s.away[sv.id]).toBeUndefined();
    expect(sv.npc!.mind!.trail).toEqual([]);
  });

  it("NPCs think only every few seconds, and only on ticks while players are around", () => {
    const s = area("river_landing");
    const sv = s.here().find((e) => e.template === "survivor")!;
    think(s, sv, T0, T0);
    const at = sv.npc!.mind!.thoughtAt!;
    think(s, sv, T0 + 1000, T0 + 1000);
    expect(sv.npc!.mind!.thoughtAt).toBe(at);
    const quiet = area("river_landing");
    expect(tick(quiet, T0 + HOUR, T0 + HOUR).transfers).toHaveLength(0);
  });

  it("getting hurt sours the mood and scares the timid; a badly hurt survivor flees", () => {
    const s = area("main_street", mulberry32(3));
    const a = player(s, "Ana");
    const sv = s.spawn("survivor", { area: s.area.id }, T0);
    // Exercise a hit regardless of the supplies rolled while populating the room.
    s.rng = scripted([20, 1, 21]);
    attack(s, a, sv, T0);
    const m = sv.npc!.mind!;
    expect(m.mood).toBeLessThan(0);
    expect(m.fear).toBeGreaterThan(0);
    sv.stats!.hp = 1;
    m.fear = 90;
    const o = think(s, sv, T0, T0 + 60_000);
    expect(text(o)).toMatch(/flees|cowers/);
  });

  it("hungry NPCs eat what they carry; greedy raiders pick up what's lying around", () => {
    const s = area("main_street");
    player(s, "Ana");
    for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
    const dog = s.spawn("feral_dog", { area: s.area.id }, T0);
    ensureMind(s, dog, T0).hunger = 90;
    const o = think(s, dog, T0, T0);
    expect(text(o)).toContain("eats");
    expect(dog.npc!.mind!.hunger).toBe(0);

    const r = s.spawn("raider", { area: s.area.id }, T0);
    s.spawn("rope", { area: s.area.id }, T0);
    ensureMind(s, r, T0).movedAt = T0; // just arrived, not moving on yet
    const o2 = think(s, r, T0, T0);
    expect(text(o2)).toContain("picks up a coil of nylon rope");
    expect(s.countOf(r.id, "rope")).toBe(1);
  });

  it("gifts and talk lift the mood, and talk shows how they seem", () => {
    const s = area("river_landing");
    const a = player(s, "Ana");
    const sv = s.here().find((e) => e.template === "survivor")!;
    const before = ensureMind(s, sv, T0).mood;
    s.give(a, "jerky", T0);
    const o = handle(s, a.id, `give jerky to ${sv.keywords[0]}`, { now: T0, realNow: T0 });
    expect(sv.npc!.mind!.mood).toBeGreaterThan(before);
    expect(text(o)).toMatch(/seems (content|cheerful|calm)/);
    expect(text(handle(s, a.id, `talk to ${sv.keywords[0]}`, { now: T0, realNow: T0 }))).toMatch(/\((content|cheerful|calm)\): "/);
  });

  it("raiders don't wander into safe areas", () => {
    const s = area("main_street");
    s.neighbourSafe = { camp_square: true };
    const r = s.spawn("raider", { area: s.area.id }, T0);
    for (let i = 0; i < 20; i++) {
      setGoal(s, r, "patrol", T0, { hours: 1, by: "admin" });
      r.npc!.mind!.movedAt = T0 - HOUR;
      r.npc!.mind!.thoughtAt = undefined;
      r.npc!.mind!.trail = [];
      const o = think(s, r, T0, T0);
      for (const t of o.transfers) expect(t.to).not.toBe("camp_square");
    }
  });

  it("followers move with their leader", () => {
    const s = area("main_street");
    for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
    const [r1, r2] = [s.spawn("raider", { area: s.area.id }, T0), s.spawn("raider", { area: s.area.id }, T0)];
    const [lead, fol] = r1!.id < r2!.id ? [r1!, r2!] : [r2!, r1!];
    setGoal(s, fol, "follow", T0, { target: lead.id, hours: 1, by: "admin" });
    setGoal(s, lead, "patrol", T0, { hours: 1, by: "admin" });
    lead.npc!.mind!.movedAt = T0 - HOUR;
    const o = think(s, lead, T0, T0);
    expect(o.transfers.map((t) => t.entity).sort()).toEqual([lead.id, fol.id].sort());
    expect(text(o)).toContain("follows");
  });

  it("the game master and admins can read and nudge minds, within limits", () => {
    const s = area("river_landing");
    const a = player(s, "Ana");
    const sv = s.here().find((e) => e.template === "survivor")!;
    expect(applyNpcEffect(s, { type: "npc_goal", npc: sv.id, goal: "rest", hours: 99 }, T0)).toBeUndefined();
    expect(sv.npc!.mind!.goal).toMatchObject({ kind: "rest", by: "gm", until: T0 + 24 * HOUR });
    expect(applyNpcEffect(s, { type: "npc_goal", npc: sv.id, goal: "dance" as never }, T0)).toMatch(/unknown goal/);
    applyNpcEffect(s, { type: "npc_mood", npc: sv.id, delta: 500, why: "won the lottery" }, T0);
    expect(sv.npc!.mind!.mood).toBeLessThanOrEqual(30 + 20);
    expect(describeMind(s, sv, T0).memories).toContain("won the lottery (+30)");
    const adminCtx = { now: T0, realNow: T0, admin: { areaIds: [] } };
    expect(text(handle(s, a.id, `@mind ${sv.keywords[0]}`, adminCtx))).toContain("feels");
    expect(text(handle(s, a.id, `@goal ${sv.keywords[0]} wander 1`, adminCtx))).toContain("wander");
    feel(s, sv, -200, "test", T0);
    expect(sv.npc!.mind!.mood).toBe(-100);
  });
});
