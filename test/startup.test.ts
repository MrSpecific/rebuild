import { describe, expect, it, vi } from "vitest";

vi.mock("cloudflare:workers", () => ({ DurableObject: class {} }));

describe("Worker startup", () => {
  it("defers world generation until host setup, then reuses the same world", async () => {
    vi.resetModules();
    // Keep the engine's circular command registration order, as the authoring tools do.
    await import("../src/engine/commands");
    await import("../src/worker/index");
    const world = await import("../src/world/world");
    const atlas = await import("../src/world/atlas");
    const portland = await import("../src/world/portland");
    const { setup } = await import("../src/worker/shared");
    expect(portland.PORTLAND_CORNERS).toHaveLength(0);
    expect(atlas.allPlaces()).toHaveLength(0);
    setup({} as Parameters<typeof setup>[0]);
    const areas = world.allAreas(), places = atlas.allPlaces(), zones = [...world.ZONES];
    expect(areas.length).toBeGreaterThan(2400);
    expect(places.length).toBeGreaterThan(1400);
    expect(portland.PORTLAND_CORNERS.length).toBeGreaterThan(100);
    const camp = world.getArea("camp_square");
    expect(camp?.starter).toBe(true);
    world.initializeWorld();
    setup({} as Parameters<typeof setup>[0]);
    expect(world.getArea("camp_square")).toBe(camp);
    expect(world.allAreas()).toEqual(areas);
    expect(atlas.allPlaces()).toEqual(places);
    expect(world.ZONES).toEqual(zones);
  });

  it("initializes authoring tools on first world lookup without requiring a Worker host", async () => {
    vi.resetModules();
    await import("../src/engine/commands");
    const world = await import("../src/world/world");
    const atlas = await import("../src/world/atlas");
    expect(atlas.allPlaces()).toHaveLength(0);
    expect(world.getArea("wa_point_defiance")?.name).toBeTruthy();
    expect(atlas.allPlaces().length).toBeGreaterThan(1400);
    expect(world.MISSING_WAYS).toEqual([]);
    expect(world.MISSING_PEOPLE).toEqual([]);
  });
});
