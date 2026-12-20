import { describe, expect, it } from "vitest";
import { bearing, distanceM } from "../src/data/places";
import { PORTLAND_AREAS, PORTLAND_ZONES } from "../src/world/portland";
import { TEMPLATES } from "../src/engine/content";
import { QUESTS } from "../src/engine/quests";
import { validateWorld } from "../src/world/validate";
import { ZONES, allAreas, getArea } from "../src/world/world";

const COMPASS: Record<string, number> = { north: 0, northeast: 45, east: 90, southeast: 135, south: 180, southwest: 225, west: 270, northwest: 315 };

describe("Portland regions", () => {
  it("are registered in the world, and the whole world still checks out", () => {
    for (const z of PORTLAND_ZONES) expect(ZONES.some((x) => x.id === z.id)).toBe(true);
    for (const a of PORTLAND_AREAS) expect(getArea(a.id)).toBeDefined();
    expect(validateWorld(allAreas(), ZONES)).toEqual([]);
  });

  it("every area is a real place in Portland, richly described", () => {
    const problems: string[] = [];
    for (const a of PORTLAND_AREAS) {
      const c = a.coords;
      if (!c || c.lat < 45.4 || c.lat > 45.71 || c.lon < -122.82 || c.lon > -122.5) problems.push(`${a.id}: coordinates missing or outside Portland`);
      if (a.desc.length < 100) problems.push(`${a.id}: description is thin`);
      if (!a.scenery?.length) problems.push(`${a.id}: no scenery to look at`);
      if (!a.finds) problems.push(`${a.id}: no search table`);
      if (!a.id.startsWith("pdx_")) problems.push(`${a.id}: Portland ids start with pdx_`);
    }
    expect(problems).toEqual([]);
  });

  it("compass exits roughly follow the real bearing between places", () => {
    const problems: string[] = [];
    for (const a of PORTLAND_AREAS) {
      for (const x of a.exits) {
        const want = COMPASS[x.dir];
        const to = getArea(x.to);
        if (want === undefined || !a.coords || !to?.coords) continue;
        if (distanceM(a.coords, to.coords) < 150) continue; // same block: direction is a matter of doors
        const real = bearing(a.coords, to.coords);
        const off = Math.abs(((real - want + 540) % 360) - 180);
        if (off > 70) problems.push(`${a.id} ${x.dir} → ${x.to}: real bearing is ${Math.round(real)}°`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("has things to do: talkable locals, water to drink and puzzles", () => {
    const scen = PORTLAND_AREAS.flatMap((a) => a.scenery ?? []);
    const talkers = PORTLAND_AREAS.flatMap((a) => (a.spawns ?? []).map((sp) => sp.template)).filter((t) => TEMPLATES[t]?.npc?.talk?.length);
    expect(scen.filter((s) => s.talk?.length).length + new Set(talkers).size).toBeGreaterThanOrEqual(6);
    expect(scen.filter((s) => s.actions?.some((x) => x.thirst)).length).toBeGreaterThanOrEqual(4);
    expect(scen.filter((s) => s.actions?.some((x) => x.needs)).length).toBeGreaterThanOrEqual(3);
    for (const z of PORTLAND_ZONES) expect(getArea(z.hub)?.safe).toBe(true);
  });

  it("has its own animals and quests, given by people who live there", () => {
    for (const t of ["coyote", "elk", "heron", "pdx_steward", "pdx_curator", "pdx_rosarian"]) expect(TEMPLATES[t]).toBeDefined();
    const spawned = new Set(PORTLAND_AREAS.flatMap((a) => (a.spawns ?? []).map((sp) => sp.template)));
    for (const t of ["coyote", "elk", "heron", "pdx_steward", "pdx_curator", "pdx_rosarian"]) expect(spawned.has(t)).toBe(true);
    const pdxQuests = Object.values(QUESTS).filter((q) => q.id.startsWith("pdx_"));
    expect(pdxQuests.length).toBeGreaterThanOrEqual(6);
    for (const q of pdxQuests) expect(spawned.has(q.giver)).toBe(true);
  });
});
