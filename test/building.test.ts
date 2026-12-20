import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { advance, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 12 * HOUR;
function area(id = "fields") {
  const s = new AreaState(getArea(id)!, withConfig(), mulberry32(4));
  s.zones = ZONES;
  initArea(s, T0);
  s.weather = { condition: "clear", tempC: 15, windKph: 5, source: "test" };
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  return s;
}
function player(s: AreaState, name: string): Entity {
  const p = newPlayer(s, name, T0);
  login(s, p.id, T0);
  return p;
}
const run = (s: AreaState, p: Entity, line: string, now = T0) => {
  const o = handle(s, p.id, line, { now, realNow: now });
  return { text: o.messages.filter((m) => m.to !== "room" && m.to.includes(p.id)).map((m) => plain(m.text)).join("\n"), o };
};
const materials = (s: AreaState, p: Entity, ...t: string[]) => { for (const x of t) s.give(p, x, T0); };

describe("building", () => {
  it("a barricade needs a direction, materials and a hammer, and blocks outsiders", () => {
    const s = area();
    const ana = player(s, "Ana");
    const bo = player(s, "Bo");
    const dir = s.area.exits![0]!.dir;
    expect(run(s, ana, "build barricade").text).toMatch(/which way/);
    expect(run(s, ana, `build barricade ${dir}`).text).toMatch(/you need: .*plank/i);
    materials(s, ana, "plank", "plank", "nails", "pipe");
    const built = run(s, ana, `build barricade ${dir}`);
    expect(built.text).toContain("You make a plank barricade");
    expect(built.o.host.some((h) => h.type === "flag" && h.key.startsWith(`barricade:${s.area.id}>`))).toBe(true);
    expect(s.countOf(ana.id, "plank")).toBe(0);
    expect(run(s, bo, "look").text).toMatch(/barricaded/);
    // Ana walks through her own barricade.
    expect(run(s, ana, dir).o.transfers.length).toBeGreaterThan(0);
    // Bo has to break it down.
    let broke = false;
    for (let i = 0; i < 40 && !broke; i++) {
      const r = run(s, bo, dir, T0 + i * MINUTE);
      expect(r.o.transfers.length).toBe(0);
      broke = /gives way/.test(r.text);
    }
    expect(broke).toBe(true);
    expect(s.here().some((e) => e.template === "barricade")).toBe(false);
    expect(run(s, bo, dir).o.transfers.length).toBeGreaterThan(0);
  });

  it("party members pass; a barricade built next door blocks this side too", () => {
    const s = area();
    const ana = player(s, "Ana");
    const bo = player(s, "Bo");
    ana.player!.group = "g1";
    bo.player!.group = "g1";
    const x = s.area.exits![0]!;
    s.worldFlags[`barricade:${x.to}>${s.area.id}`] = JSON.stringify({ by: "Cy", hp: 30, max: 30 });
    expect(run(s, ana, x.dir).text).toMatch(/barricade blocks the way .*other side/);
    s.worldFlags[`barricade:${x.to}>${s.area.id}`] = JSON.stringify({ by: "Cy", group: "g1", hp: 30, max: 30 });
    expect(run(s, bo, x.dir).o.transfers.length).toBeGreaterThan(0);
  });

  it("dismantle gives some materials back; only the builder's side may", () => {
    const s = area();
    const ana = player(s, "Ana");
    const bo = player(s, "Bo");
    materials(s, ana, "wire");
    run(s, ana, "build snare");
    expect(run(s, bo, "dismantle snare").text).toMatch(/Ana's/);
    expect(run(s, ana, "dismantle snare").text).toMatch(/keep a coil of copper wire/);
  });

  it("a snare catches small game over time, and the catch can be taken out", () => {
    const s = area();
    const ana = player(s, "Ana");
    materials(s, ana, "wire");
    run(s, ana, "set snare".replace("set", "build"));
    let caught = false;
    for (let h = 1; h <= 48 && !caught; h++) {
      advance(s, T0 + h * HOUR);
      caught = s.contents(s.here().find((e) => e.template === "snare")!.id).length > 0;
    }
    expect(caught).toBe(true);
    expect(run(s, ana, "look", T0 + 49 * HOUR).text).toMatch(/caught in it/);
  });

  it("a lean-to counts as shelter and keeps the rain off; workbench recipes need a workbench", () => {
    const s = area();
    const ana = player(s, "Ana");
    materials(s, ana, "plank", "nails", "pipe");
    expect(run(s, ana, "craft club").text).toMatch(/need a rough workbench/);
    materials(s, ana, "plank", "plank", "plank", "nails");
    expect(run(s, ana, "build workbench").text).toContain("You make a rough workbench");
    expect(run(s, ana, "craft club").text).toContain("You make a nail-studded club");
    materials(s, ana, "tarp", "firewood", "firewood", "rope");
    expect(run(s, ana, "build lean-to").text).toContain("You make a tarp lean-to");
    s.weather = { condition: "rain", tempC: 10, windKph: 5, source: "test" };
    s.give(ana, "lighter", T0);
    expect(run(s, ana, "burn area").text).not.toMatch(/soaked/);
  });
});
