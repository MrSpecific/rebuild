import { beforeAll, describe, expect, it } from "vitest";
import { findRoute, setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { AreaDef, Entity, Exit, Zone } from "../src/engine/types";
import { INTERREGIONAL_AREAS, REGIONAL_ROAD } from "../src/world/interregional";
import { mapView, type World } from "../src/world/map";
import { validateWorld } from "../src/world/validate";
import { allAreas, getArea, MISSING_INTERREGIONAL_ROAD, ZONES } from "../src/world/world";

const NOW = 1012 * HOUR;
const world: World = { get: getArea, all: allAreas, zones: ZONES };
beforeAll(() => setWorldLookup(getArea));
const who = (visited: string[], more = {}): Entity => ({ id: "p", kind: "player", name: "Ana", keywords: [], desc: "", loc: { area: visited[0] ?? "camp_square" }, updatedAt: NOW, attrs: { visited, ...more } });

/** Check directionality and affordable stages, not merely undirected lines on a map. */
function walkableHubs(reverse = false) {
  const edges = new Map<string, string[]>();
  const cfg = withConfig();
  const usable = (e: Exit) => !e.requires && !e.fare && !e.needsPeople && !e.hidden && !e.opensWhen && !e.guarded && !e.afloat
    && (e.overland?.hours ?? 0) * cfg.overland.energyPerHour + cfg.energy.minToMove + cfg.energy.perMove + cfg.energy.outdoorExtra <= 100;
  for (const a of allAreas()) for (const e of a.exits.filter(usable)) {
    const from = reverse ? e.to : a.id, to = reverse ? a.id : e.to;
    edges.set(from, [...edges.get(from) ?? [], to]);
  }
  const seen = new Set(["camp_square"]), queue = ["camp_square"];
  for (const id of queue) for (const next of edges.get(id) ?? []) if (!seen.has(next)) { seen.add(next); queue.push(next); }
  return ZONES.filter(z => !seen.has(z.hub)).map(z => z.id);
}

describe("travel between every region", () => {
  it("connects every hub in both directions without equipment, fees, or impossible walking stages", () => {
    expect(MISSING_INTERREGIONAL_ROAD).toEqual([]);
    expect(walkableHubs()).toEqual([]);
    expect(walkableHubs(true)).toEqual([]);
    for (const z of ZONES) {
      expect(findRoute("camp_square", z.hub), z.id).toBeDefined();
      expect(findRoute(z.hub, "camp_square"), z.id).toBeDefined();
    }
  });

  it("makes the connector a full day's walking with rest and water between stages", () => {
    let hours = 0;
    for (let i = 1; i < REGIONAL_ROAD.length; i++) {
      const a = getArea(REGIONAL_ROAD[i - 1]!)!, b = getArea(REGIONAL_ROAD[i]!)!;
      const exit = a.exits.find(e => e.to === b.id)!;
      hours += exit.overland!.hours;
      expect(b.exits.find(e => e.to === a.id)?.overland).toEqual(exit.overland);
    }
    expect(hours).toBe(40.25);
    for (const a of INTERREGIONAL_AREAS) {
      expect(a.safe).toBe(true);
      expect(a.tags).toEqual(expect.arrayContaining(["shelter", "fire", "water"]));
      expect(a.scenery!.some(sc => sc.actions?.some(x => (x.thirst ?? 0) > 0))).toBe(true);
    }
  });

  it("lets an ordinary rested player actually walk each leg in either direction", () => {
    const pairs = REGIONAL_ROAD.slice(1).map((id, i) => [REGIONAL_ROAD[i]!, id]);
    const roads: string[][] = [...pairs, ["long_road_west", "long_road_ridge"], ["long_road_ridge", "long_road_roosevelt"], ["long_road_roosevelt", "long_road_pass"]];
    for (const [a, b] of roads) for (const [from, to] of [[a, b], [b, a]]) {
      const s = new AreaState(getArea(from!)!, withConfig(), mulberry32(3));
      s.zones = ZONES; initArea(s, NOW);
      for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
      const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW);
      p.needs!.energy = 100; p.needs!.hunger = 0; p.needs!.thirst = 0;
      const exit = s.area.exits.find(e => e.to === to)!;
      const result = handle(s, p.id, exit.dir, { now: NOW, realNow: NOW });
      expect(result.transfers, result.messages.map(m => plain(m.text)).join("\n")).toContainEqual(expect.objectContaining({ entity: p.id, to }));
      expect(p.needs!.energy).toBeLessThan(100);
      expect(p.needs!.energy).toBeGreaterThan(0);
    }
  });

  it("rejects isolated regions even when each has its own safe hub", () => {
    const zones: Zone[] = ["one", "two"].map(id => ({ id, name: id, desc: "", hub: id }));
    const areas: AreaDef[] = zones.map(z => ({ id: z.id, name: z.name, desc: "", zone: z.id, region: z.id, outdoor: true, safe: true, exits: [] }));
    expect(validateWorld(areas, zones)).toContain("zone two: hub two can't be reached from hub one");
    areas[0]!.exits.push({ dir: "east", to: "two", oneWay: true });
    expect(validateWorld(areas, zones)).toContain("zone two: hub two has no route back to hub one");
    areas[1]!.exits.push({ dir: "west", to: "one" });
    expect(validateWorld(areas, zones).filter(s => s.includes("from hub") || s.includes("back to hub"))).toEqual([]);
  });

  it("shows the crossing on each map sheet and gives a movement button only at its actual exit", () => {
    const there = mapView(world, who(["or_the_dalles"]), "or_the_dalles");
    expect(there.gateways).toContainEqual(expect.objectContaining({ via: "or_the_dalles", to: "long_road_west", region: "heartland", dir: "northeast", step: "northeast", hours: 7.25 }));
    expect(there.regions.some(r => r.id === "heartland")).toBe(true);
    const away = mapView(world, who(["or_the_dalles", "pdx_pioneer_square"]), "pdx_pioneer_square");
    expect(away.gateways!.find(g => g.to === "long_road_west")!.step).toBeUndefined();
    const back = mapView(world, who(["long_road_west"]), "long_road_west");
    expect(back.gateways).toContainEqual(expect.objectContaining({ to: "or_the_dalles", region: "pacific_northwest", step: "southwest" }));
    expect(mapView(world, who(["or_the_dalles"]), "or_the_dalles", "heartland").region).toBe("heartland");
  });

  it("does not reveal a hidden regional crossing before it is discovered", () => {
    const a = getArea("or_the_dalles")!;
    const changed = { ...a, exits: a.exits.map(e => e.to === "long_road_west" ? { ...e, hidden: { dc: 12 } } : e) };
    const hiddenWorld: World = { ...world, get: id => id === a.id ? changed : getArea(id), all: () => allAreas().map(r => r.id === a.id ? changed : r) };
    expect(mapView(hiddenWorld, who([a.id]), a.id).gateways).toEqual([]);
    expect(mapView(hiddenWorld, who([a.id], { foundExits: [`${a.id}:northeast`] }), a.id).gateways).toHaveLength(1);
  });
});
