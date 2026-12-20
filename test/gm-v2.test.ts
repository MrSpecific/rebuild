import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { initArea, login, logout, newPlayer, tick, welcome } from "../src/engine/engine";
import { applyGmEffects, runGmPending } from "../src/engine/gm";
import { GM_SCHEMA, gmSystemPrompt } from "../src/engine/gm-prompt";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 12 * HOUR;
function area(gm: Record<string, unknown> = {}) {
  const s = new AreaState(getArea("fields")!, withConfig({ gm } as never), mulberry32(7));
  s.zones = ZONES;
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  return s;
}
function player(s: AreaState, name: string): Entity {
  const p = newPlayer(s, name, T0);
  login(s, p.id, T0);
  return p;
}
const allText = (o: { messages: { text: string }[] }) => o.messages.map((m) => plain(m.text)).join("\n");

describe("game master v2: arrivals", () => {
  it("spawns allowed templates, marks them, and can send them after the actor", () => {
    const s = area();
    const ana = player(s, "Ana");
    const r = applyGmEffects(s, ana, "shout for help", [
      { type: "spawn_npc", template: "feral_dog", hostile: true, note: "drawn by the noise" },
      { type: "spawn_npc", template: "dragon" },
    ], T0);
    expect(r.applied).toEqual(["spawn_npc"]);
    expect(r.refused[0]!.why).toMatch(/not allowed/);
    const dog = s.here().find((e) => e.kind === "npc")!;
    expect(dog.attrs).toMatchObject({ gm_spawned: true, target: ana.id, gm_note: "drawn by the noise" });
  });

  it("limits arrivals per answer and per place", () => {
    const s = area();
    const ana = player(s, "Ana");
    const r = applyGmEffects(s, ana, "x", [1, 2, 3].map(() => ({ type: "spawn_npc" as const, template: "rabbit" })), T0);
    expect(r.applied.length).toBe(s.config.gm.maxSpawns);
    applyGmEffects(s, ana, "x", [{ type: "spawn_npc", template: "rabbit" }, { type: "spawn_npc", template: "rabbit" }], T0);
    const r3 = applyGmEffects(s, ana, "x", [{ type: "spawn_npc", template: "rabbit" }], T0);
    expect(r3.refused[0]!.why).toMatch(/crowded/);
  });
});

describe("game master v2: consequences later", () => {
  it("holds a scheduled effect until it's due, then applies it", () => {
    const s = area();
    const ana = player(s, "Ana");
    const r = applyGmEffects(s, ana, "tie up the guard", [
      { type: "narrate", to: "actor", text: "You cinch the knot." },
      { type: "schedule", hours: 2, note: "the guard is found", effects: [
        { type: "narrate", to: "room", text: "Shouts echo: someone found the guard." },
        { type: "roll", ability: "str", dc: 10, success: [], failure: [] } as never,
      ] },
    ], T0);
    expect(r.applied).toContain("schedule");
    expect(s.gmPending).toHaveLength(1);
    expect(s.gmPending[0]!.effects.map((e) => e.type)).toEqual(["narrate"]);
    expect(allText(runGmPending(s, T0 + HOUR))).toBe("");
    const later = runGmPending(s, T0 + 2 * HOUR);
    expect(allText(later)).toContain("someone found the guard");
    expect(s.gmPending).toHaveLength(0);
  });

  it("clamps the delay, allows one per answer and caps what is pending", () => {
    const s = area();
    const ana = player(s, "Ana");
    const sched = (hours: number) => ({ type: "schedule" as const, hours, note: "n", effects: [{ type: "narrate" as const, to: "room" as const, text: "t" }] });
    const r = applyGmEffects(s, ana, "x", [sched(500), sched(1)], T0);
    expect(r.refused.map((x) => x.why)).toContain("one consequence per answer");
    expect(s.gmPending[0]!.at).toBe(T0 + 48 * HOUR);
    for (let i = 0; i < 5; i++) applyGmEffects(s, ana, "x", [sched(0)], T0);
    expect(s.gmPending.length).toBe(s.config.gm.maxPending);
  });

  it("runs on tick even after the player has left, without an actor", () => {
    const s = area();
    const ana = player(s, "Ana");
    applyGmEffects(s, ana, "x", [{ type: "schedule", hours: 1, note: "dogs follow the scent", effects: [{ type: "spawn_npc", template: "feral_dog", hostile: true }] }], T0);
    logout(s, ana.id, T0);
    tick(s, T0 + 2 * HOUR);
    const dog = s.here().find((e) => e.kind === "npc" && e.attrs?.gm_spawned)!;
    expect(dog).toBeDefined();
    expect(dog.attrs?.target).toBeUndefined();
  });

  it("survives a save and reload", () => {
    const s = area();
    const ana = player(s, "Ana");
    applyGmEffects(s, ana, "x", [{ type: "schedule", hours: 3, note: "n", effects: [{ type: "narrate", to: "room", text: "t" }] }], T0);
    s.lastOccupiedAt = T0;
    const s2 = new AreaState(getArea("fields")!, withConfig(), mulberry32(1));
    s2.loadMeta(s.meta());
    expect(s2.gmPending).toHaveLength(1);
    expect(s2.lastOccupiedAt).toBe(T0);
  });
});

describe("game master v2: world moments", () => {
  it("asks the GM to set a scene when a player arrives somewhere long empty", () => {
    const s = area({ beatChance: 1 });
    const ana = player(s, "Ana");
    logout(s, ana.id, T0);
    const back = login(s, ana.id, T0 + 20 * HOUR);
    const req = back.host.find((h) => h.type === "gm");
    expect(req).toMatchObject({ type: "gm", player: "Ana", beat: true });
    expect((req as { text: string }).text).toMatch(/^\(world moment\)/);
  });

  it("doesn't fire when the place was busy, someone else is here, or the GM is off", () => {
    const s = area({ beatChance: 1 });
    const ana = player(s, "Ana");
    expect(welcome(s, ana.id, T0 + HOUR).host).toHaveLength(0);
    player(s, "Bo");
    expect(welcome(s, ana.id, T0 + 40 * HOUR).host).toHaveLength(0);
    const off = area({ beatChance: 1, enabled: false });
    const cy = player(off, "Cy");
    expect(welcome(off, cy.id, T0 + 40 * HOUR).host).toHaveLength(0);
  });

  it("applies a scene with no actor quietly to the room", () => {
    const s = area();
    player(s, "Ana");
    const r = applyGmEffects(s, undefined, "(world moment)", [{ type: "narrate", to: "actor", text: "Crows lift off the fence." }], T0, { quiet: true });
    expect(r.out.messages.some((m) => m.to === "room")).toBe(true);
    expect(allText(r.out)).toBe("Crows lift off the fence.");
    expect(r.refused).toEqual([]);
  });
});

describe("game master v2: prompt and schema", () => {
  it("tells the model about arrivals, consequences and world moments", () => {
    const p = gmSystemPrompt(["rag"], ["raider", "rabbit"]);
    expect(p).toContain("raider, rabbit");
    expect(p).toContain("(world moment)");
    const schema = JSON.stringify(GM_SCHEMA);
    expect(schema).toContain("\"spawn_npc\"");
    expect(schema).toContain("\"schedule\"");
  });
});
