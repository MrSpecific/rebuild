import { describe, expect, it } from "vitest";
import { layoutZone, mapView } from "../src/world/map";
import { allAreas, ZONES } from "../src/world/world";
import type { AreaDef } from "../src/engine/types";

const oldtown = () => allAreas().filter((a) => a.zone === "oldtown");
const zone = ZONES.find((z) => z.id === "oldtown")!;

describe("map layout", () => {
  it("places the hub at the origin and neighbours by exit direction", () => {
    const pos = layoutZone(oldtown(), "camp_square");
    expect(pos.camp_square).toEqual({ x: 0, y: 0 });
    expect(pos.pump_yard).toEqual({ x: 0, y: -1 }); // north
    expect(pos.main_street).toEqual({ x: 1, y: 0 }); // east
    expect(pos.pharmacy!.y).toBeLessThan(pos.main_street!.y); // north of main street
    expect(pos.overpass!.x).toBeGreaterThan(pos.main_street!.x);
  });

  it("never puts two areas on the same spot", () => {
    const pos = Object.values(layoutZone(allAreas().filter((a) => a.zone === "oldtown"), "camp_square"));
    const keys = new Set(pos.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`));
    expect(keys.size).toBe(pos.length);
  });

  it("honours pinned positions", () => {
    const areas: AreaDef[] = [
      { id: "a", name: "A", desc: "", outdoor: true, region: "r", exits: [{ dir: "east", to: "b" }] },
      { id: "b", name: "B", desc: "", outdoor: true, region: "r", exits: [{ dir: "west", to: "a" }], pos: { x: 5, y: 5 } },
    ];
    expect(layoutZone(areas, "a").b).toEqual({ x: 5, y: 5 });
  });
});

describe("map view", () => {
  it("shows only visited areas, with unexplored exits as '?'", () => {
    const v = mapView(oldtown(), zone, "main_street", ["camp_square"]);
    const names = v.nodes.filter((n) => !n.unknown).map((n) => n.id).sort();
    expect(names).toEqual(["camp_square", "main_street"]);
    expect(v.nodes.find((n) => n.id === "main_street")!.current).toBe(true);
    const unknown = v.nodes.filter((n) => n.unknown).map((n) => n.id).sort();
    expect(unknown).toEqual(["camp_bunker", "church", "feed_store", "overpass", "pharmacy", "pump_yard"]);
    expect(v.nodes.find((n) => n.id === "pharmacy")!.name).toBe("?");
    expect(v.edges.find((e) => [e.from, e.to].includes("overpass"))!.dir).toBe("east");
    expect(v.layout).toBe("grid");
  });

  it("marks exits that need a group as locked", () => {
    const v = mapView(oldtown(), zone, "overpass", []);
    expect(v.edges.find((e) => e.to === "warehouse")!.locked).toBe(true);
  });
});

describe("map routes and direction badges", () => {
  it("marks places next door with their direction and routes to farther ones", async () => {
    const { mapView } = await import("../src/world/map");
    const { allAreas, ZONES } = await import("../src/world/world");
    const z = ZONES.find((x) => x.id === "oldtown")!;
    const areas = allAreas().filter((a) => a.zone === "oldtown");
    const v = mapView(areas, z, "camp_square", ["camp_square", "main_street", "pharmacy", "church"]);
    const node = (id: string) => v.nodes.find((n) => n.id === id)!;
    expect(node("church").dir).toBe("west");
    expect(node("main_street").dir).toBe("east");
    expect(node("pharmacy").dir).toBeUndefined();
    expect(node("pharmacy").step).toBe("east");
    expect(node("pharmacy").steps).toBe(2);
    expect(node("camp_square").step).toBeUndefined();
  });
});
