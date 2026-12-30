import { describe, expect, it } from "vitest";
import { elevationKey, parseElevations } from "../src/data/elevation";
import { environmentOf, environmentText, environmentIssues } from "../src/engine/environment";
import { ELEVATIONS, structureHeight, withElevation } from "../src/world/elevations";
import { allAreas, getArea, addGeneratedZone, setZoneCoords } from "../src/world/world";
import type { AreaDef } from "../src/engine/types";

const area = (extra: Partial<AreaDef> = {}): AreaDef => ({ id: "test", name: "Test", desc: "", region: "r", outdoor: true, exits: [], ...extra });
describe("cached real-world elevations", () => {
  it("covers every real-coordinate catalog location and labels fictional estimates", () => {
    const areas = allAreas();
    expect(areas.filter(a => a.coords).length).toBeGreaterThan(2200);
    for (const a of areas) {
      const e = environmentOf(a);
      expect(Number.isFinite(e.elevationM), a.id).toBe(true);
      expect(environmentIssues(e), a.id).toEqual([]);
      if (a.coords) {
        const sample = ELEVATIONS.points[elevationKey(a.coords)];
        expect(sample, `${a.id}: run npm run world:elevations`).toBeDefined();
        expect(e.elevationM, a.id).toBe(sample!.elevationM);
        expect(e.elevationSource, a.id).toMatchObject({ kind: "terrain", dataset: sample!.dataset, sample: a.coords });
      } else expect(e.elevationSource, a.id).toEqual({ kind: "regional" });
    }
  });

  it("uses site-specific terrain and keeps observation decks separate from it", () => {
    expect(getArea("gorge_vista_gallery")!.environment!.elevationM).toBe(225);
    expect(getArea("wa_artist_point")!.environment!.elevationM).toBe(1551);
    const needle = getArea("wa_space_needle")!;
    expect(needle.environment).toMatchObject({ elevationM: 42, heightAboveGroundM: 158.5 });
    expect(getArea("pdx_tabor_summit")!.environment).toMatchObject({ elevationM: 177, heightAboveGroundM: 0 });
    expect(environmentText(needle)).toContain("42 m above sea level");
    // Says so when the height is only an estimate, and only then.
    const camp = getArea("camp_square")!, from = (dataset: string) => environmentText({ ...camp, environment: { ...camp.environment, elevationSource: { kind: "terrain", dataset, sample: camp.coords! } } } as AreaDef);
    expect(from("estimate")).toContain("(estimated)");
    expect(from("ned10m")).not.toContain("estimated");
  });

  it("estimates occupied floors without confusing lookout sight bonuses or building size with height", () => {
    expect(structureHeight(area({ name: "Hotel, 2nd floor" }))).toBe(3);
    expect(structureHeight(area({ name: "Hotel roof, above the 24th floor" }))).toBe(72);
    expect(structureHeight(area({ name: "Hotel, third floor" }))).toBe(6);
    expect(structureHeight(area({ name: "Mountain summit", height: 40 }))).toBe(0);
    expect(structureHeight(area({ name: "Tower lobby", environment: { building: { kind: "public", material: "concrete", condition: "intact", floors: 40 } } }))).toBe(0);
    expect(environmentIssues({ heightAboveGroundM: -1 })).toHaveLength(1);
  });

  it("uses nearby samples honestly for new rooms and drops stale provenance after relocation", () => {
    const original = getArea("wa_space_needle")!, coords = original.coords!;
    const near = withElevation(area({ coords: { lat: coords.lat + 0.000001, lon: coords.lon } }));
    expect(near.environment!.elevationSource).toMatchObject({ kind: "nearby", sample: coords });
    const moved = withElevation({ ...original, coords: { lat: 0, lon: 0 } }, { id: "z", name: "Z", desc: "", hub: "test", environment: { elevationM: 12 } });
    expect(moved.environment).toMatchObject({ elevationM: 12, elevationSource: { kind: "regional" } });
  });

  it("applies samples to runtime regions and refreshes them when coordinates change", () => {
    const first = getArea("wa_space_needle")!, second = getArea("wa_artist_point")!;
    addGeneratedZone({ id: "elevation_test_zone", name: "Test", desc: "" }, [area({ id: "elevation_test_room", coords: first.coords })]);
    expect(getArea("elevation_test_room")!.environment!.elevationM).toBe(first.environment!.elevationM);
    setZoneCoords("elevation_test_zone", second.coords!.lat, second.coords!.lon);
    expect(getArea("elevation_test_room")!.environment).toMatchObject({ elevationM: second.environment!.elevationM, elevationSource: { sample: second.coords } });
  });
});

describe("elevation import validation", () => {
  const coords = [{ lat: 45.5, lon: -122.6 }];
  const result = { elevation: -2.4, dataset: "ned10m", location: { lat: 45.5, lng: -122.6 } };
  it("preserves valid below-sea-level samples and their source", () => {
    expect(parseElevations({ status: "OK", results: [result] }, coords)).toEqual({ "45.500000,-122.600000": { elevationM: -2, dataset: "ned10m" } });
    expect(parseElevations({ status: "OK", results: [{ ...result, elevation: 0, dataset: "srtm90m" }] }, coords)[elevationKey(coords[0]!)])
      .toEqual({ elevationM: 0, dataset: "srtm90m" });
  });
  it("rejects failures, missing samples, unknown datasets and misplaced coordinates", () => {
    for (const bad of [null, { status: "SERVER_ERROR" }, { status: "OK", results: [] },
      ...[{ elevation: null }, { elevation: NaN }, { dataset: "unknown" }, { location: { lat: 46, lng: -122.6 } }]
        .map(patch => ({ status: "OK", results: [{ ...result, ...patch }] }))]) expect(() => parseElevations(bad, coords)).toThrow();
  });
});
