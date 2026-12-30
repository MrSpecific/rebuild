import { describe, expect, it } from "vitest";
import { validateWorld } from "../src/world/validate";
import { ZONES, allAreas } from "../src/world/world";
import { CHARACTERS } from "../src/engine/characters";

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

  it("catches promised interactables, unopenable doors and impossible tools", () => {
    const issues = validateWorld([
      {
        id: "hub", name: "Hub", desc: "Rusted levers, a desk of logbooks and crates nailed shut. Sacks lie on pallets.", outdoor: false, region: "r", safe: true,
        exits: [
          { dir: "north", to: "vault", opensWhen: "vault=open", closedMsg: "Shut." },
          { dir: "east", to: "vault2", opensWhen: "flag:nobody_sets_this", closedMsg: "Shut." },
        ],
        scenery: [{ name: "the levers", keywords: ["levers"], desc: "Levers.", entrance: "up", actions: [{ verbs: ["pull"], label: "Pull", needs: { item: "telepathy" }, text: "x" }] }],
      },
      { id: "vault", name: "Vault", desc: "Dark.", outdoor: false, region: "r", exits: [{ dir: "south", to: "hub" }] },
      { id: "vault2", name: "Vault 2", desc: "Dark.", outdoor: false, region: "r", exits: [{ dir: "west", to: "hub" }] },
    ], [{ id: "z", name: "Z", desc: "", hub: "hub" }]);
    const text = issues.join("\n");
    expect(text).toContain('hub: description mentions "desk"');
    expect(text).toContain('hub: description mentions "logbooks"');
    expect(text).toContain('hub: description mentions "crates"');
    expect(text).toContain('hub: description mentions "sacks"');
    expect(text).toContain('hub: description mentions "pallets"');
    expect(text).not.toContain('mentions "levers"');
    expect(text).toContain('exit north opens when "vault=open", but no scenery action here sets it');
    expect(text).toContain("waits on flag nobody_sets_this");
    expect(text).toContain('needs unknown "telepathy"');
    expect(text).toContain('"the levers" links to missing exit up');
  });

  it("rechecks changed dialogue flags instead of retaining a previous catalog snapshot", () => {
    const choice = Object.values(CHARACTERS).flatMap(c => Object.values(c.nodes)).find(n => n.options.length)!.options[0]!;
    const original = choice.do, flag = "validator_test_gate";
    const areas = [{ id: "hub", name: "Hub", desc: "Quiet.", outdoor: true, region: "r", safe: true,
      exits: [{ dir: "north" as const, to: "hub", opensWhen: `flag:${flag}`, closedMsg: "Shut." }] }];
    const zones = [{ id: "z", name: "Z", desc: "", hub: "hub" }];
    const missing = () => validateWorld(areas, zones).some(issue => issue.includes(`waits on flag ${flag}`));
    try {
      expect(missing()).toBe(true);
      choice.do = [...(original ?? []), { flag }];
      expect(missing()).toBe(false);
      choice.do = original;
      expect(missing()).toBe(true);
    } finally { choice.do = original; }
  });
});
