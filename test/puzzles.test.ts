import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { scripted, type Rng } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { ZONES, getArea, neighbourNames } from "../src/world/world";

const T0 = 1_008 * HOUR + 12 * HOUR;
function area(id: string, rng: Rng = scripted([20])) {
  const def = getArea(id)!;
  const s = new AreaState(def, withConfig(), rng);
  s.zones = ZONES;
  s.neighbourNames = neighbourNames(def);
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  return s;
}
function player(s: AreaState, name = "Ana"): Entity {
  const p = newPlayer(s, name, T0);
  login(s, p.id, T0);
  for (const i of s.contents(p.id)) if (i.template !== "dollars" && i.template !== "scrap") s.remove(i.id);
  return p;
}
const go = (s: AreaState, p: Entity, line: string) => handle(s, p.id, line, { now: T0, realNow: T0 });
const run = (s: AreaState, p: Entity, line: string) => go(s, p, line).messages.filter((m) => m.to === "room" ? !m.except?.includes(p.id) : m.to.includes(p.id)).map((m) => plain(m.text)).join("\n");

describe("the rail yard points puzzle", () => {
  it("read the logbooks, grease the levers, pull No. 3, and the east gate opens", () => {
    const box = area("signal_box");
    const a = player(box);
    expect(run(box, a, "read logbooks")).toContain("OIL THEM");
    expect(run(box, a, "look over the rail yard")).toContain("chained gate");
    expect(run(box, a, "pull lever")).toContain("won't budge");
    expect(run(box, a, "oil levers")).toMatch(/oil or grease/);
    expect(run(box, a, "scoop grease")).toContain("lump of stiff black grease");
    expect(run(box, a, "use grease on levers")).toContain("rust bleeds orange");
    expect(run(box, a, "look")).toContain("glisten with fresh grease");
    const o = go(box, a, "pull lever");
    expect(o.messages.map((m) => plain(m.text)).join("\n")).toContain("No. 3 comes over");
    const flag = o.host.find((h) => h.type === "flag");
    expect(flag).toMatchObject({ key: "railyard_points", value: true });
    expect((flag as { areas: string[] }).areas).toContain("rail_yard");
    expect(run(box, a, "pull lever")).not.toContain("comes over");

    const yard = area("rail_yard");
    const b = player(yard, "Bo");
    expect(run(yard, b, "east")).toContain("chained to the point rods");
    yard.worldFlags.railyard_points = true;
    expect(run(yard, b, "look gate")).toContain("stands open");
    expect(go(yard, b, "east").transfers[0]?.to).toBe("siding");
  });

  it("the relief train: cut the wire with a blade, then take supplies once", () => {
    const s = area("siding");
    const a = player(s);
    expect(run(s, a, "search cars")).toContain("wired shut");
    s.give(a, "knife", T0);
    expect(run(s, a, "cut wire")).toContain("doors swing open");
    expect(run(s, a, "search cars")).toContain("fill your arms");
    expect(s.countOf(a.id, "canned_food")).toBe(2);
    expect(run(s, a, "search cars")).toContain("already");
    expect(run(s, a, "read clipboard")).toContain("Waiting");
  });

  it("the truck trailer: pry the hasp, or pick the lock", () => {
    const s = area("i_truck_wreck");
    const a = player(s);
    expect(run(s, a, "in")).toContain("padlocked");
    s.give(a, "lockpick", T0);
    expect(run(s, a, "pick lock")).toContain("clicks open");
    expect(go(s, a, "in").transfers[0]?.to).toBe("i_trailer");
  });

  it("a rusty pipe works as a poor crowbar, with effort", () => {
    const s = area("rail_yard", scripted([20]));
    const a = player(s);
    s.give(a, "pipe", T0);
    expect(run(s, a, "use pipe on boxcar")).toContain("grinds open");
  });
});
