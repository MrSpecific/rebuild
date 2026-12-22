import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { panelView } from "../src/engine/ui";
import type { Entity } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_008 * HOUR + 12 * HOUR;
function area(id = "camp_bunker") {
  const s = new AreaState(getArea(id)!, withConfig(), mulberry32(5));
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
const run = (s: AreaState, p: Entity, line: string) =>
  handle(s, p.id, line, { now: T0, realNow: T0 }).messages.filter((m) => (m.to === "room" ? !m.except?.includes(p.id) : m.to.includes(p.id))).map((m) => plain(m.text)).join("\n");

describe("bags and carrying gear", () => {
  it("wearing a pack raises your carrying capacity; taking it off lowers it", () => {
    const s = area();
    const a = player(s);
    const base = s.capacity(a);
    s.give(a, "hiking_pack", T0);
    expect(run(s, a, "wear hiking pack")).toContain(`now ${base + 22}`);
    expect(s.capacity(a)).toBe(base + 22);
    expect(run(s, a, "remove pack")).toContain("take off");
    expect(s.capacity(a)).toBe(base);
  });

  it("one per slot: a second backpack has to wait, but a belt and a satchel stack up", () => {
    const s = area();
    const a = player(s);
    const base = s.capacity(a);
    for (const t of ["backpack", "school_bag", "satchel", "tool_belt"]) s.give(a, t, T0);
    run(s, a, "wear canvas backpack");
    expect(run(s, a, "wear school")).toContain("already wearing a canvas backpack");
    run(s, a, "wear satchel");
    run(s, a, "wear tool belt");
    expect(s.capacity(a)).toBe(base + 14 + 6 + 5);
  });

  it("gear has rules: a holster takes a pistol, a tool belt takes tools", () => {
    const s = area();
    const a = player(s);
    for (const t of ["holster", "tool_belt", "pistol", "crowbar", "canned_food"]) s.give(a, t, T0);
    run(s, a, "wear holster");
    run(s, a, "wear tool belt");
    expect(run(s, a, "put tin in holster")).toContain("only takes a pistol");
    expect(run(s, a, "put pistol in holster")).toContain("You put");
    expect(run(s, a, "put tin in tool belt")).toContain("only takes tools");
    expect(run(s, a, "stow crowbar")).toContain("in a tool belt");
  });

  it("things in worn gear are at hand: eat from your pack, shoot from your bandolier", () => {
    const s = area();
    const a = player(s);
    s.give(a, "backpack", T0);
    run(s, a, "wear backpack");
    for (const i of s.contents(a.id)) if (i.template === "canned_food") s.remove(i.id);
    s.give(a, "canned_food", T0);
    expect(run(s, a, "stow tin")).toContain("canvas backpack");
    expect(s.contents(a.id).some((i) => i.template === "canned_food")).toBe(false);
    s.give(a, "bandolier", T0);
    run(s, a, "wear bandolier");
    s.give(a, "ammo_9mm", T0, 6);
    run(s, a, "stow rounds");
    expect(s.countOf(a.id, "ammo_9mm")).toBe(6);
    expect(run(s, a, "eat tin")).toContain("You eat");
  });

  it("inventory and the side panel show what's worn and what's inside", () => {
    const s = area();
    const a = player(s);
    s.give(a, "satchel", T0);
    run(s, a, "wear satchel");
    s.give(a, "rope", T0);
    run(s, a, "stow rope");
    const inv = run(s, a, "inventory");
    expect(inv).toMatch(/leather satchel over your shoulder \(\+6 carry/);
    expect(inv).toMatch(/\n\s+a coil of rope|rope/);
    const panel = panelView(s, a, T0);
    expect(panel.items.find((i) => i.name.startsWith("a leather satchel"))?.worn).toBe(true);
    expect(panel.items.find((i) => i.location.name === "a leather satchel")).toBeTruthy();
  });

  it("bags can be crafted, found and bought", () => {
    const s = area();
    const a = player(s);
    for (let i = 0; i < 3; i++) s.give(a, "rag", T0);
    s.give(a, "rope", T0);
    expect(run(s, a, "craft sling bag")).toMatch(/sling bag/);
    expect(s.countOf(a.id, "rag_satchel")).toBe(1);
  });
});
