import { describe, expect, it } from "vitest";
import { bookmarksOf, describeRoute, findRoute, setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity, Outcome } from "../src/engine/types";
import { geoLayout, mapView } from "../src/world/map";
import { ZONES, allAreas, getArea } from "../src/world/world";

setWorldLookup(getArea);
const T0 = 1_000 * HOUR;

function area(id: string) {
  const s = new AreaState(getArea(id)!, withConfig({ combat: { npcAggroRoll: 99 } }), mulberry32(5));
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
const go = (s: AreaState, p: Entity, line: string): Outcome => handle(s, p.id, line, { now: T0, realNow: T0 });
const text = (o: Outcome, id: string) => o.messages.filter((m) => m.to !== "room" && m.to.includes(id)).map((m) => plain(m.text)).join("\n");

/** Walk a player into another area, as the host would after a transfer. */
function carry(p: Entity, to: string): AreaState {
  const s = area(to);
  p.loc = { area: to };
  s.entities.set(p.id, p);
  login(s, p.id, T0);
  return s;
}

describe("bookmarks", () => {
  it("saves where you are, by the place's name or your own, and lists them", () => {
    const s = area("pdx_pioneer_square");
    const p = player(s, "Ana");
    expect(text(go(s, p, "bookmark"), p.id)).toContain("Bookmarked Pioneer Courthouse Square");
    expect(text(go(s, p, "bookmark here as home"), p.id)).toContain('as "home"');
    expect(bookmarksOf(p).map((b) => b.name)).toEqual(["Pioneer Courthouse Square", "home"]);
    const list = text(go(s, p, "bookmarks"), p.id);
    expect(list).toContain("1. Pioneer Courthouse Square");
    expect(list).toContain("2. home: Pioneer Courthouse Square (you're here)");
  });

  it("renaming replaces, and unbookmark forgets", () => {
    const s = area("pdx_pioneer_square");
    const p = player(s, "Ben");
    go(s, p, "bookmark home");
    go(s, p, "bookmark home");
    expect(bookmarksOf(p)).toHaveLength(1);
    expect(text(go(s, p, "unbookmark home"), p.id)).toContain('Forgot the bookmark "home"');
    expect(bookmarksOf(p)).toHaveLength(0);
    expect(text(go(s, p, "unbookmark nowhere"), p.id)).toContain('no bookmark "nowhere"');
  });

  it("finds routes across regions, skipping hidden and crowd-only ways", () => {
    const r = findRoute("pdx_pioneer_square", "pdx_omsi")!;
    expect(r.length).toBeGreaterThan(2);
    expect(r.at(-1)!.to).toBe("pdx_omsi");
    expect(r.every((x) => !x.exit.hidden && !x.exit.needsPeople)).toBe(true);
    // Overland roads count as long: Old Town to the tunnels needs the hidden trapdoor or the market hatch, both hidden.
    expect(findRoute("pdx_old_town", "pdx_tunnels")).toBeUndefined();
    expect(findRoute("pdx_old_town", "pdx_tunnels", new Set(["pdx_old_town:down"]))!.map((x) => x.dir)).toEqual(["down"]);
    expect(describeRoute(findRoute("pdx_sauvie_lake", "pdx_sauvie_bridge")!)).toMatch(/hour/);
  });

  it("goto walks one normal step at a time toward the bookmark, never teleports", () => {
    let s = area("pdx_rose_garden");
    const p = player(s, "Cy");
    go(s, p, "bookmark here as home");
    s = carry(p, "pdx_pittock");
    s = carry(p, "pdx_witch_castle");
    const route = text(go(s, p, "route home"), p.id);
    expect(route).toContain("To International Rose Test Garden: 2 steps: south, south");
    const o = go(s, p, "goto home");
    expect(text(o, p.id)).toContain("Heading for International Rose Test Garden: south (1 more after this)");
    expect(o.transfers).toEqual([expect.objectContaining({ entity: p.id, to: "pdx_pittock" })]);
    s = carry(p, "pdx_pittock");
    const o2 = go(s, p, "go to home");
    expect(o2.transfers[0]!.to).toBe("pdx_rose_garden");
    expect(text(o2, p.id)).toContain("last step");
  });

  it("plain movement still works through the wrapped 'go'", () => {
    const s = area("pdx_pioneer_square");
    const p = player(s, "Di");
    go(s, p, "bookmark here as home");
    expect(go(s, p, "go east").transfers[0]!.to).toBe("pdx_courthouse");
    expect(go(area("pdx_pioneer_square"), player(area("pdx_pioneer_square"), "Ed"), "go to the courthouse").transfers).toBeDefined();
  });
});

describe("map with bookmarks and real geography", () => {
  it("Portland zones use the geographic layout, and it keeps real directions", () => {
    const zone = ZONES.find((z) => z.id === "pdx_downtown")!;
    const areas = allAreas().filter((a) => a.zone === zone.id);
    const pos = geoLayout(areas, zone.hub)!;
    expect(pos).toBeDefined();
    // Powell's is north-west of the Square, Portlandia south of it.
    expect(pos.pdx_powells!.x).toBeLessThan(pos.pdx_pioneer_square!.x);
    expect(pos.pdx_powells!.y).toBeLessThan(pos.pdx_pioneer_square!.y);
    expect(pos.pdx_portlandia!.y).toBeGreaterThan(pos.pdx_pioneer_square!.y);
    // No two places on the same spot.
    const keys = Object.values(pos).map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`);
    expect(new Set(keys).size).toBe(keys.length);
    const v = mapView(areas, zone, "pdx_pioneer_square", ["pdx_pioneer_square", "pdx_powells"], { pdx_powells: "books" });
    expect(v.layout).toBe("geo");
    expect(v.nodes.find((n) => n.id === "pdx_powells")!.bookmark).toBe("books");
  });

  it("hand-built regions keep the grid layout", () => {
    const zone = ZONES.find((z) => z.id === "oldtown")!;
    expect(mapView(allAreas().filter((a) => a.zone === "oldtown"), zone, zone.hub, []).layout).toBe("grid");
  });
});
