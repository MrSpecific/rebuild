import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { cleanText } from "../src/engine/writing";
import { toolsFor } from "../src/engine/interact";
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
const run = (s: AreaState, p: Entity, line: string, realNow = T0) =>
  handle(s, p.id, line, { now: T0, realNow }).messages.filter((m) => (m.to === "room" ? !m.except?.includes(p.id) : m.to.includes(p.id))).map((m) => plain(m.text)).join("\n");

describe("writing", () => {
  it("cleans text: no markup, no control characters, capped", () => {
    expect(cleanText("⟦bad|x⟧ hi\u0007 there", 200)).toBe("bad|x hi there");
    expect(cleanText("a".repeat(500), 200)).toHaveLength(200);
  });

  it("a note needs paper and a pen, and can be read and given", () => {
    const s = area();
    const a = player(s);
    const b = player(s, "Bo");
    expect(run(s, a, "write meet me on the bridge")).toMatch(/need something to write with|write a note/i);
    s.give(a, "marker", T0);
    expect(run(s, a, "write meet me on the bridge")).toMatch(/need some paper/);
    s.give(a, "paper", T0);
    expect(run(s, a, "write note meet me on the bridge")).toContain('You write a note: "meet me on the bridge"');
    expect(s.writings).toHaveLength(0);
    expect(run(s, a, "read note")).toContain("meet me on the bridge");
    run(s, a, "give note to Bo");
    run(s, b, "accept");
    expect(run(s, b, "read note")).toMatch(/meet me on the bridge.*Ana/);
  });

  it("graffiti shows in the room, can be read, and is capped per area", () => {
    const s = area();
    const a = player(s);
    const b = player(s, "Bo");
    s.give(a, "charcoal", T0);
    expect(run(s, a, "write STAY OUT on the wall")).toContain('You write on the wall in charcoal: "STAY OUT"');
    expect(run(s, b, "look")).toContain('"STAY OUT"');
    expect(run(s, b, "read graffiti")).toMatch(/1\) On the wall, in charcoal: "STAY OUT"\s+\(Ana\)/);
    for (let i = 0; i < 10; i++) run(s, a, `graffiti tag ${i}`);
    expect(s.writings).toHaveLength(s.config.writing.perArea);
    expect(s.writings.some((w) => w.text === "STAY OUT")).toBe(false);
  });

  it("graffiti fades; carvings last; only blades carve", () => {
    const s = area();
    const a = player(s);
    s.give(a, "charcoal", T0);
    run(s, a, "scrawl hello");
    for (const e of toolsFor(s, a, "blade")) s.remove(e.id);
    expect(run(s, a, "carve AB into the door")).toMatch(/blade/);
    s.give(a, "knife", T0);
    expect(run(s, a, "carve AB into the door")).toContain('You carve "AB" into the door');
    const later = T0 + (s.config.writing.graffitiDays + 1) * 24 * HOUR;
    const seen = run(s, a, "read writing", later);
    expect(seen).not.toContain("hello");
    expect(seen).toContain("Carved into the door");
  });

  it("scrub your own; paint over others' only with spray paint", () => {
    const s = area();
    const a = player(s);
    const b = player(s, "Bo");
    s.give(a, "charcoal", T0);
    run(s, a, "graffiti ANA WAS HERE");
    expect(run(s, b, "scrub 1")).toMatch(/Ana's.*spray paint/);
    s.give(b, "spray_paint", T0);
    expect(run(s, b, "scrub 1")).toContain('You paint over "ANA WAS HERE"');
    run(s, a, "graffiti again");
    expect(run(s, a, "erase 1")).toContain('You scrub out "again"');
    expect(s.writings).toHaveLength(0);
  });

  it("signs: a plank and a pen; only the owner takes it down", () => {
    const s = area();
    const a = player(s);
    const b = player(s, "Bo");
    s.give(a, "marker", T0);
    expect(run(s, a, "make sign water this way")).toMatch(/need a plank/);
    s.give(a, "plank", T0);
    expect(run(s, a, "make sign water this way")).toContain('"water this way"');
    expect(run(s, b, "look")).toContain("hand-lettered sign");
    expect(run(s, b, "read sign")).toContain("water this way");
    expect(run(s, b, "take down sign")).toMatch(/Ana's sign/);
    expect(run(s, a, "take down sign")).toContain("keep the plank");
    expect(s.here().some((e) => e.template === "sign")).toBe(false);
  });

  it("carve still butchers a carcass", () => {
    const s = area();
    const a = player(s);
    s.give(a, "knife", T0);
    const c = s.spawn("rabbit", { area: s.area.id }, T0);
    (c.attrs ??= {}).yields = { meat: 1 };
    c.kind = "item";
    c.name = "a rabbit carcass";
    s.touch(c);
    expect(run(s, a, "carve carcass")).not.toContain("You carve \"carcass\"");
  });

  it("admins can erase writing", () => {
    const s = area();
    const a = player(s);
    s.give(a, "charcoal", T0);
    run(s, a, "graffiti rude words");
    const out = handle(s, a.id, "@erase all", { now: T0, realNow: T0, admin: { areaIds: [] } }).messages.map((m) => plain(m.text)).join("\n");
    expect(out).toContain("Erased 1");
    expect(s.writings).toHaveLength(0);
  });
});
