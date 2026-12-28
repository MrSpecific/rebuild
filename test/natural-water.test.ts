import { describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { gossipAnswer } from "../src/engine/gossip";
import { protectedPickup } from "../src/engine/loot";
import { plain } from "../src/engine/markup";
import { canForageWater } from "../src/engine/natural-water";
import { scripted } from "../src/engine/rng";
import { doSearch, findsOf, left, resourcesOf, searchMenu, takeFromPool } from "../src/engine/scavenge";
import { AreaState } from "../src/engine/state";
import { pickerTargets } from "../src/engine/suggest";
import type { AreaDef, Outcome } from "../src/engine/types";
import { getArea } from "../src/world/world";

const NOW = (1008 + 12) * HOUR;
const woods: AreaDef = { id: "woods", name: "Woodland", desc: "A quiet stand of trees.", outdoor: true, tags: ["wild"], region: "r", exits: [] };
const words = (out: Outcome) => plain(out.messages.map(m => m.text).join("\n"));
function setup(def = woods) {
  const s = new AreaState(structuredClone(def), withConfig({ minds: { enabled: false } }), scripted([20]));
  initArea(s, NOW);
  for (const e of s.here()) if (e.npc) s.remove(e.id);
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  p.stats!.wits = 10; p.skills = {}; p.equipment = {};
  const run = (line: string) => handle(s, p.id, line, { now: NOW, realNow: NOW });
  return { s, p, run };
}
const water = { target: { kind: "resource", id: "water" } } as const;

describe("water in natural areas", () => {
  it("makes woods, wetland and wooded nature areas searchable, while respecting dry terrain and author overrides", () => {
    for (const def of [woods, { ...woods, tags: ["forest"] }, { ...woods, tags: [], environment: { terrain: "wetlands" as const } },
      { ...woods, tags: [], environment: { treeCover: 0.7, buildingDensity: 0.05 } }]) {
      expect(resourcesOf(def)).toContain("water"); expect(findsOf(def).easy).toContain("murky_water");
    }
    for (const def of [{ ...woods, outdoor: false }, { ...woods, environment: { biome: "arid" as const } },
      { ...woods, environment: { biome: "alpine" as const } }, { ...woods, tags: ["wild", "dry"] },
      { ...woods, environment: { terrain: "coast" as const } }, { ...woods, finds: { resources: { wood: ["firewood"] } } }]) {
      expect(canForageWater(def)).toBe(false); expect(resourcesOf(def)).not.toContain("water");
      expect(findsOf(def).easy).not.toContain("murky_water");
    }
    expect(findsOf({ ...woods, finds: { easy: ["firewood"] } }).easy).toEqual(["firewood"]);
    expect(resourcesOf({ ...woods, environment: { biome: "arid" }, tags: ["wild", "water"] })).toContain("water");
  });

  it("offers water in search menus, autocomplete and inspection on the actual Wildwood Trail", () => {
    const { s, p, run } = setup(getArea("pdx_wildwood")!);
    expect(s.area.tags).not.toContain("water");
    expect(searchMenu(s)).toContainEqual({ label: "Look for water", cmd: "search for water" });
    expect(pickerTargets(s, p, NOW).resources).toContainEqual({ label: "Water", fill: "water" });
    expect(words(run("inspect here"))).toContain("water");
    expect(words(run("find water"))).toContain("untreated");
    expect(p.player!.lootOffer?.choices).toHaveLength(1);
    const found = s.here().find(e => e.template === "murky_water")!;
    expect(found).toBeDefined();
    expect(protectedPickup(s, found, NOW)).toBe(true);
    run("collect all"); expect(s.contents(p.id).some(e => e.template === "murky_water")).toBe(true);
  });

  it("helps low-skill searches, but even an excellent woodland roll produces untreated water", () => {
    for (const roll of [2, 20]) {
      const { s, p } = setup(); s.rng = scripted([roll]);
      expect(words(doSearch(s, p, water, NOW))).toContain("untreated");
      const found = s.here().filter(e => e.kind === "item");
      expect(found.map(e => e.template)).toEqual(["murky_water"]);
      const effects = found[0]!.attrs?.effects as { status: string; chance: number }[];
      expect(effects.find(effect => effect.status === "sick")?.chance).toBeGreaterThan(0);
    }
  });

  it("keeps water finite and shared, replenishing one opportunity per game hour up to eight", () => {
    const { s, p } = setup();
    expect(left(s, "res:water", NOW)).toBe(8);
    for (let i = 0; i < 8; i++) takeFromPool(s, "res:water", NOW);
    expect(words(doSearch(s, p, water, NOW))).toContain("picked this place clean");
    expect(left(s, "res:water", NOW + HOUR / 2)).toBe(0.5);
    expect(left(s, "res:water", NOW + HOUR)).toBe(1);
    expect(words(doSearch(s, p, water, NOW + HOUR))).toContain("untreated");
    expect(left(s, "res:water", NOW + 20 * HOUR)).toBe(8);
    expect(left(s, "res:wood", NOW + 20 * HOUR)).toBe(5);
  });

  it("lets NPC directions mention water that can actually be gathered in the woods", () => {
    setWorldLookup(getArea);
    const { s, p } = setup(getArea("pdx_wildwood")!);
    const n = s.spawn("survivor", { area: s.area.id }, NOW);
    const answer = gossipAnswer(s, n, p, "water", NOW)!;
    expect(words(answer)).toContain("searching for water here");
    expect(words(answer)).toContain("Boil or purify");
  });
});
