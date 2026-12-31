import { describe, expect, it } from "vitest";
import { fishingHabitat, fishingWater, speciesFor, FISH_SPECIES } from "../src/engine/fishing-habitat";
import { catchFor, giveCaughtFish } from "../src/engine/fishing";
import { fishingProse } from "../src/engine/fishing-prose";
import { newPlayer } from "../src/engine/engine";
import { AreaState } from "../src/engine/state";
import { mulberry32 } from "../src/engine/rng";
import { withConfig } from "../src/engine/config";
import type { AreaDef } from "../src/engine/types";
import { allAreas, getArea } from "../src/world/world";
const area = (name: string, extra: Partial<AreaDef> = {}): AreaDef => ({ id: "test", name, desc: name, tags: ["water"], region: "r", outdoor: true, exits: [], ...extra });
const ids = (a: AreaDef) => speciesFor(a).map(f => f.id);

describe("regional fish habitat", () => {
  it("separates freshwater, sandy surf, rocky shores and estuaries", () => {
    expect(ids(area("Quiet pond"))).toContain("bluegill");
    expect(ids(area("Cold creek"))).toContain("cutthroat_trout");
    expect(ids(area("Sandy ocean beach"))).toEqual(["redtail_surfperch", "sand_sole"]);
    expect(ids(area("Rocky ocean jetty"))).toContain("lingcod");
    expect(ids(area("Brackish estuary"))).toContain("starry_flounder");
    for (const a of [area("Cold creek"), area("Quiet pond")]) expect(ids(a)).not.toContain("lingcod");
    expect(ids(area("Rocky ocean jetty"))).not.toContain("rainbow_trout");
  });
  it("uses elevation and regional waters rather than treating all lakes and rivers alike", () => {
    expect(ids(area("Mountain lake", { environment: { elevationM: 1100 } }))).toContain("brook_trout");
    expect(ids(area("Mountain lake", { environment: { elevationM: 1100 } }))).not.toContain("bluegill");
    expect(ids(area("Deschutes River", { coords: { lat: 45.1, lon: -121.05 } }))).toContain("redband_trout");
    expect(ids(area("Columbia River"))).toContain("walleye");
    expect(ids(area("Coastal creek"))).not.toContain("walleye");
  });
  it("does not mistake freshwater near the ocean or harbour seals for an estuary", () => {
    expect(fishingWater(area("Coastal Lake", { desc: "An inland lake behind the ocean dunes.", environment: { terrain: "coast" } }))).toBe("still");
    expect(fishingHabitat(area("Rocky shore", { desc: "Harbour seals rest on the ocean rocks." }))).toBe("rocky");
    expect(fishingWater(area("Pump house cistern"))).toBeUndefined();
    expect(fishingWater(area("River", { fishing: { habitat: "none" } }))).toBeUndefined();
  });
  it("supports authored populations at real mapped waters", () => {
    expect(ids(getArea("or_trillium_lake")!)).toEqual(["rainbow_trout", "brook_trout"]);
    expect(ids(getArea("or_maupin")!)).toEqual(["redband_trout", "mountain_whitefish"]);
    expect(ids(getArea("or_yaquina_head")!)).toContain("black_rockfish");
    expect(fishingHabitat(new AreaState(getArea("gorge_latourell")!).area)).toBe("stream");
    for (const a of allAreas()) for (const id of a.fishing?.species ?? []) expect(FISH_SPECIES[id], `${a.id}: ${id}`).toBeDefined();
  });
  it("makes varied species with bounded sizes and preserves exact names and ingredient compatibility", () => {
    const s = new AreaState(area("Rocky ocean jetty"), withConfig(), mulberry32(91)), p = newPlayer(s, "Ash", 1);
    const seen = new Set();
    for (let n = 0; n < 100; n++) {
      const caught = catchFor(s, n % 2 ? "near" : "deep"), species = FISH_SPECIES[caught.species!]!;
      seen.add(caught.species); expect(ids(s.area)).toContain(caught.species);
      expect(caught.lengthCm).toBeGreaterThanOrEqual(species.min); expect(caught.lengthCm).toBeLessThanOrEqual(species.max);
      const item = giveCaughtFish(s, p, caught, 1);
      expect(item.template).toBe("fish"); expect(item.name).toContain(species.name);
      expect(item.keywords).toContain(species.name.toLowerCase()); expect(item.keywords).not.toContain("carp");
    }
    expect(seen.size).toBeGreaterThan(4);
  });
  it("varies descriptions using actual weather without consuming mechanical dice", () => {
    const s = new AreaState(area("Creek"), withConfig(), mulberry32(3)), p = newPlayer(s, "Ash", 1);
    s.weather = { condition: "rain", tempC: 12, windKph: 5 } as NonNullable<AreaState["weather"]>;
    const before = mulberry32(3), lines = new Set<string>();
    for (let n = 0; n < 5; n++) lines.add(fishingProse(s, p, "wait"));
    expect(lines.size).toBeGreaterThan(2); expect([...lines].every(line => /rain|drops/i.test(line))).toBe(true);
    expect(s.rng.next()).toBe(before.next());
    s.weather = undefined;
    expect(fishingProse(s, p, "cast")).not.toMatch(/rain|snow|mist/i);
  });
});
