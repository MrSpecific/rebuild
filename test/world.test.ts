import { describe, expect, it } from "vitest";
import { validateWorld } from "../src/world/validate";
import { ZONES, allAreas } from "../src/world/world";

describe("world data", () => {
  it("is consistent: exits both ways, everything reachable, no traps, described people exist, items and recipes sound", () => {
    expect(validateWorld(allAreas(), ZONES)).toEqual([]);
  });

  it("catches the classic mistakes", () => {
    const issues = validateWorld([
      { id: "hub", name: "Hub", desc: "A ferryman waves.", outdoor: true, region: "r", safe: true, exits: [{ dir: "north", to: "pit" }] },
      { id: "pit", name: "Pit", desc: "A hole.", outdoor: true, region: "r", exits: [{ dir: "up", to: "hub", needsPeople: 2 }] },
      { id: "island", name: "Island", desc: "Lonely.", outdoor: true, region: "r", exits: [] },
    ], [{ id: "z", name: "Z", desc: "", hub: "hub" }]);
    const text = issues.join("\n");
    expect(text).toContain('hub: description mentions "ferryman"');
    expect(text).toContain("pit: a player here could be stuck");
    expect(text).toContain("island: can't be reached");
  });
});
