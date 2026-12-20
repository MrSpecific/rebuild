import { describe, expect, it } from "vitest";
import { areaDistanceKm, environmentIssues, environmentOf } from "../src/engine/environment";
import { allAreas, getArea, ZONES, addGeneratedZone } from "../src/world/world";
import { AREA_ENVIRONMENTS } from "../src/world/environments";
import type { AreaDef, Zone } from "../src/engine/types";

const area = (id: string, extra: Partial<AreaDef> = {}): AreaDef => ({ id, name: id, desc: "", outdoor: true, region: "r", exits: [], ...extra });

describe("world environment profiles", () => {
  it("supplies backwards-compatible defaults and lets local properties override regional defaults", () => {
    const region: Zone = { id: "z", name: "Z", desc: "", hub: "a", environment: { biome: "wetland", treeCover: 0.3, terrain: "wetlands", elevationM: 5 } };
    const a = area("a", { tags: ["wild"], environment: { treeCover: 0.9, elevationM: 12 } });
    expect(environmentOf(a, region)).toMatchObject({ biome: "wetland", terrain: "wetlands", treeCover: 0.9, buildingDensity: 0.02, elevationM: 12 });
    expect(region.environment!.treeCover).toBe(0.3);
    expect(environmentIssues(environmentOf(area("legacy")))).toEqual([]);
    expect(environmentOf(area("indoors", { outdoor: false })).building?.material).toBe("masonry");
  });

  it("gives every authored area and region a valid profile, including forests and bunkers", () => {
    for (const a of allAreas()) { expect(a.environment).toBeDefined(); expect(environmentIssues(a.environment)).toEqual([]); }
    for (const z of ZONES) expect(z.environment).toBeDefined();
    for (const id of Object.keys(AREA_ENVIRONMENTS)) expect(getArea(id), id).toBeDefined();
    expect(getArea("camp_bunker")!.environment).toMatchObject({ terrain: "underground", building: { material: "concrete" } });
    expect(getArea("pdx_wildwood")!.environment!.treeCover).toBe(0.95);
  });

  it("validates coverage fractions, elevation and building dimensions", () => {
    expect(environmentIssues({ treeCover: 2, buildingDensity: -1, waterCover: NaN, elevationM: Infinity,
      building: { kind: "public", material: "wood", condition: "damaged", floors: 0 } })).toHaveLength(5);
  });

  it("preserves local properties in generated regions", () => {
    addGeneratedZone({ id: "test_environment_zone", name: "Test", desc: "", environment: { terrain: "coast", biome: "coastal", waterCover: 0.8 } },
      [area("test_environment_hub", { environment: { treeCover: 0.1 } })]);
    expect(getArea("test_environment_hub")!.environment).toMatchObject({ terrain: "coast", biome: "coastal", treeCover: 0.1, waterCover: 0.8 });
  });
});

describe("radio distance estimates", () => {
  it("uses geographic separation when coordinates differ", () => {
    const a = area("a", { coords: { lat: 0, lon: 0 } }), b = area("b", { coords: { lat: 0, lon: 0.01 } });
    expect(areaDistanceKm(a, b, [a, b])).toBeCloseTo(1.112, 2);
    expect(areaDistanceKm(a, a, [a, b])).toBe(0);
  });

  it("uses route distances when a region shares coordinates, with undirected signals and long overland edges", () => {
    const coords = { lat: 45, lon: -122 };
    const a = area("a", { coords, exits: [{ dir: "east", to: "b", distanceKm: 2, opensWhen: "locked=open", oneWay: true }] });
    const b = area("b", { coords, exits: [{ dir: "east", to: "c", overland: { hours: 2 } }] });
    const c = area("c", { coords });
    expect(areaDistanceKm(a, c, [a, b, c])).toBe(10);
    expect(areaDistanceKm(c, a, [a, b, c])).toBe(10);
    expect(areaDistanceKm(a, area("disconnected"), [a, b, c])).toBeUndefined();
  });
});
