import { describe, expect, it } from "vitest";
import { withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { setWorldLookup, findRoute, routeNow } from "../src/engine/bookmarks";
import { TEMPLATES } from "../src/engine/content";
import { exitOpen } from "../src/engine/interact";
import { AreaState } from "../src/engine/state";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { getArea, ZONES } from "../src/world/world";
import { COAST_WRECKS } from "../src/world/coast/wrecks";

setWorldLookup(getArea);
const NOW = Date.UTC(2026, 11, 30, 12);
const text = (out: { messages: { text: string }[] }) => out.messages.map(m => plain(m.text)).join("\n");
function setup(id: string, height = 2) {
  const s = new AreaState(getArea(id)!, withConfig({ time: { scale: 1 } }), mulberry32(8));
  s.zones = ZONES; s.now = NOW; initArea(s, NOW);
  for (const npc of s.here().filter(e => e.npc)) s.remove(npc.id);
  const p = newPlayer(s, "Salvager", NOW); login(s, p.id, NOW);
  s.tides = { station: s.area.tide!.station, fetchedAt: NOW, points: Array.from({ length: 481 }, (_, i) => ({ at: NOW + i * 360_000, metres: height })) };
  const run = (command: string) => handle(s, p.id, command, { now: NOW, realNow: NOW });
  return { s, p, run };
}

describe("coastal shipwrecks", () => {
  it.each(COAST_WRECKS)("keeps $name reachable by boat when its foot approach is flooded", wreck => {
    const { s, p } = setup(wreck.id);
    expect(findRoute("or_astoria_waterfront", wreck.id)).toBeDefined();
    const foot = s.area.exits.find(x => x.tide)!, boat = s.area.exits.find(x => x.kind === "boat")!;
    expect(exitOpen(s, foot)).toBe(false);
    expect(exitOpen(s, boat)).toBe(true);
    expect(s.area.water?.some(x => x.afloat)).toBe(true);
    expect(routeNow(s, p, wreck.shore)?.[0]?.exit.kind).toBe("boat");
    s.tides!.points.forEach(point => point.metres = 0);
    expect(exitOpen(s, foot)).toBe(true);
    for (const item of wreck.goods) expect(TEMPLATES[item.template], item.template).toBeDefined();
  });

  it("shares a picked-over historic wreck with the next player and after reload", () => {
    const { s, p, run } = setup("or_iredale_ribs", 0);
    const take = run("collect tangle");
    expect(text(take)).toContain("work the usable pieces free");
    expect(s.scene.wreck_salvage).toBe("taken");
    run("collect all");
    expect(s.held(p.id).some(e => e.template === "fishing_line")).toBe(true);
    const second = newPlayer(s, "Later visitor", NOW); login(s, second.id, NOW);
    initArea(s, NOW + 1);
    s.tides!.points.forEach(point => point.metres = 2);
    const again = handle(s, second.id, "collect tangle", { now: NOW + 1, realNow: NOW + 1 });
    expect(text(again)).toContain("already been collected");
    expect(s.held(second.id).some(e => e.template === "fishing_line")).toBe(false);
    expect(text(run("look at tangle"))).toContain("already been collected");
  });

  it("requires a real tool to recover the wartime supplies", () => {
    const { s, p, run } = setup("or_breakwater_cutter", 0);
    expect(text(run("pry locker"))).not.toContain("work the usable pieces free");
    expect(s.scene.wreck_salvage).toBeUndefined();
    s.give(p, "crowbar", NOW);
    expect(text(run("pry locker"))).toContain("work the usable pieces free");
    run("collect all");
    expect(s.held(p.id).find(e => e.template === "ammo_556")?.item?.qty).toBe(12);
    expect(text(run("pry locker"))).toContain("dry contents are gone");
  });

  it("lets a boat reach the upper wreck but keeps submerged loose salvage out of reach", () => {
    const { s, run } = setup("or_sujameco_frames", 2);
    expect(text(run("collect pocket"))).toContain("under water");
    expect(s.scene.wreck_salvage).toBeUndefined();
    s.tides!.points.forEach(point => point.metres = 0);
    expect(text(run("collect pocket"))).toContain("work the usable pieces free");
  });

  it("keeps historic wrecks as exposed fragments and records their dates", () => {
    const a = setup("or_iredale_ribs", 0), b = setup("or_sujameco_frames", 0);
    expect(text(a.run("read marker"))).toContain("1906");
    expect(text(b.run("read notice"))).toContain("1929");
    expect(a.s.area.desc).toContain("no intact ship");
    expect(b.s.area.desc).toContain("still buried");
  });
});
