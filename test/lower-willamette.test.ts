import { describe, expect, it } from "vitest";
import { bearing, distanceM } from "../src/data/places";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { serviceProviders } from "../src/engine/npc-services";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { checkAtlas, placeOf } from "../src/world/atlas";
import { LOWER_WILLAMETTE_AREAS, LOWER_WILLAMETTE_ENTRANCES, LOWER_WILLAMETTE_ZONE } from "../src/world/lower-willamette";
import { layoutZone, mapView } from "../src/world/map";
import { validateWorld } from "../src/world/validate";
import { allAreas, getArea, MISSING_LOWER_WILLAMETTE_WAYS, ZONES } from "../src/world/world";

const NOW = 1008 * HOUR + 12 * HOUR;
function setup(id: string) {
  const s = new AreaState(structuredClone(getArea(id)!), withConfig(), scripted([20]));
  initArea(s, NOW);
  const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const e of s.contents(me.id)) s.remove(e.id);
  const act = (line: string) => handle(s, me.id, line, { now: NOW, realNow: NOW });
  const run = (line: string) => {
    const out = act(line);
    expect(out.host.some(h => h.type === "gm"), line).toBe(false);
    return out.messages.map(m => plain(m.text)).join("\n");
  };
  return { s, me, act, run, give: (id: string, qty = 1) => s.give(me, id, NOW, qty) };
}

function reachable(from: string, avoid?: string) {
  const seen = new Set([from]), queue = [from];
  while (queue.length) for (const x of getArea(queue.shift()!)!.exits) {
    if (seen.has(x.to) || x.to === avoid || x.opensWhen || x.hidden || x.requires || x.fare || x.needsPeople) continue;
    seen.add(x.to); queue.push(x.to);
  }
  return seen;
}

describe("Lower Willamette geography", () => {
  it("registers a safe hub and a valid, connected atlas without replacing Portland exits", () => {
    expect(MISSING_LOWER_WILLAMETTE_WAYS).toEqual([]);
    expect(allAreas().filter(a => a.zone === LOWER_WILLAMETTE_ZONE.id)).toHaveLength(16);
    expect(ZONES).toContainEqual(expect.objectContaining({ id: LOWER_WILLAMETTE_ZONE.id, region: "pacific_northwest" }));
    expect(getArea(LOWER_WILLAMETTE_ZONE.hub)).toMatchObject({ safe: true, starter: true });
    expect(validateWorld(allAreas(), ZONES)).toEqual([]);
    expect(checkAtlas(ZONES, getArea, { zonePrefix: LOWER_WILLAMETTE_ZONE.id }).issues).toEqual([]);
    expect(getArea("pdx_sellwood_bridge")!.exits).toEqual(expect.arrayContaining([
      expect.objectContaining({ dir: "north", to: "pdx_oaks_park" }),
      expect.objectContaining({ dir: "east", to: "pdx_antique_row" }),
      expect.objectContaining({ dir: "southwest", to: "pdx_tryon_creek" }),
    ]));
    for (const a of LOWER_WILLAMETTE_AREAS) {
      expect(reachable(a.id).has(LOWER_WILLAMETTE_ZONE.hub), a.id).toBe(true);
      expect(reachable(LOWER_WILLAMETTE_ZONE.hub).has(a.id), a.id).toBe(true);
    }
    expect(reachable("lw_bay_park", "lw_milwaukie_main").has("lw_kellogg_bridge")).toBe(true);
    expect(reachable("lw_bay_park", "lw_milwaukie_main").has("lw_se_17th")).toBe(true);
    expect(reachable("lw_oak_grove", "lw_stringfield").has("lw_jennings")).toBe(true);
    expect(reachable("lw_stringfield", "lw_jennings").has("lw_gladstone")).toBe(true);
    expect(reachable("lw_elevator_deck", "lw_elevator_tunnel").has("lw_oc_main")).toBe(true);
    expect(reachable("lw_oc_main", "lw_falls_view").has("lw_library")).toBe(true);
  });

  it("uses approximate geographic bearings, reciprocal routes, and matching travel costs", () => {
    const compass: Record<string, number> = { north: 0, northeast: 45, east: 90, southeast: 135, south: 180, southwest: 225, west: 270, northwest: 315 };
    const areas = [...LOWER_WILLAMETTE_AREAS, ...LOWER_WILLAMETTE_ENTRANCES.map(([id]) => getArea(id)!)];
    for (const a of areas) {
      expect(new Set(a.exits.map(x => x.dir)).size, a.id).toBe(a.exits.length);
      for (const x of a.exits) {
        const to = getArea(x.to)!;
        const back = to.exits.find(e => e.to === a.id);
        expect(back, `${a.id} -> ${x.to}`).toBeDefined();
        expect(back!.overland).toEqual(x.overland);
        if (compass[x.dir] === undefined || !a.coords || !to.coords || distanceM(a.coords, to.coords) < 150) continue;
        const off = Math.abs(((bearing(a.coords, to.coords) - compass[x.dir]! + 540) % 360) - 180);
        expect(off, `${a.id} ${x.dir} -> ${x.to}`).toBeLessThanOrEqual(70);
      }
    }
  });

  it("places the new rooms geographically and reveals fifteen places through exploration", () => {
    const positions = layoutZone(LOWER_WILLAMETTE_AREAS, LOWER_WILLAMETTE_ZONE.hub);
    expect(new Set(LOWER_WILLAMETTE_AREAS.map(a => `${positions[a.id]!.x},${positions[a.id]!.y}`)).size).toBe(16);
    const { me } = setup("lw_milwaukie_main"), world = { get: getArea, zones: ZONES, all: allAreas };
    expect(mapView(world, me, "lw_milwaukie_main").nodes.filter(n => !n.how).map(n => n.id)).toEqual([placeOf("lw_milwaukie_main")!.id]);
    me.attrs!.visited = LOWER_WILLAMETTE_AREAS.map(a => a.id);
    expect(mapView(world, me, "lw_milwaukie_main").nodes.filter(n => !n.how)).toHaveLength(15);
    expect(placeOf("lw_elevator_tunnel")!.id).toBe(placeOf("lw_elevator_deck")!.id);
  });
});

describe("Lower Willamette activities", () => {
  it.each(LOWER_WILLAMETTE_ENTRANCES)("walks into Milwaukie from %s with normal travel costs", (id, exit) => {
    const { s, me, act } = setup(id);
    for (const e of s.here()) if (e.npc) s.remove(e.id);
    const before = me.needs!.energy!;
    expect(act(exit.dir).transfers).toContainEqual(expect.objectContaining({ entity: me.id, to: "lw_se_17th" }));
    expect(me.needs!.energy).toBeLessThan(before);
  });

  it.each([["lw_milwaukie_main", "camp_cook"], ["lw_milwaukie_main", "herbalist"], ["lw_oak_grove", "salvage_mechanic"], ["lw_gladstone", "itinerant_tailor"]])("offers existing services in %s from %s", (area, template) => {
    const { s, me } = setup(area!);
    expect(serviceProviders(s, me, NOW).some(n => n.template === template)).toBe(true);
  });

  it("restores the shared elevator only with complete materials, with stairs available throughout", () => {
    const g = setup("lw_elevator_tunnel");
    expect(g.act("up").transfers).toHaveLength(0);
    expect(g.run("up")).toContain("public stairs");
    g.give("wire");
    expect(g.run("repair panel")).toContain("need to carry");
    expect(g.s.countOf(g.me.id, "wire")).toBe(1);
    g.give("fasteners");
    const out = g.act("repair panel");
    expect(out.host).toContainEqual(expect.objectContaining({ type: "flag", key: "lw_elevator_repaired" }));
    expect(g.s.worldFlags.lw_elevator_repaired).toBeTruthy();
    expect(g.s.countOf(g.me.id, "wire")).toBe(0);
    expect(g.s.countOf(g.me.id, "fasteners")).toBe(0);
    expect(g.act("up").transfers).toContainEqual(expect.objectContaining({ to: "lw_elevator_deck" }));
    const top = setup("lw_elevator_deck");
    expect(top.act("down").transfers).toHaveLength(0);
    expect(top.act("southwest").transfers).toContainEqual(expect.objectContaining({ to: "lw_promenade" }));
    top.s.worldFlags = JSON.parse(JSON.stringify(g.s.worldFlags));
    expect(top.act("down").transfers).toContainEqual(expect.objectContaining({ to: "lw_elevator_tunnel" }));
    g.give("wire"); g.give("fasteners"); g.run("repair panel");
    expect(g.s.countOf(g.me.id, "wire")).toBe(1);
    expect(g.s.countOf(g.me.id, "fasteners")).toBe(1);
  });

  it("repairs the bench once with a hammer and persists its condition", () => {
    const g = setup("lw_stringfield");
    g.give("fasteners");
    expect(g.run("repair bench")).toMatch(/hammer/);
    expect(g.s.countOf(g.me.id, "fasteners")).toBe(1);
    g.give("claw_hammer");
    expect(g.run("repair bench")).toContain("It holds");
    expect(g.s.countOf(g.me.id, "fasteners")).toBe(0);
    expect(g.s.countOf(g.me.id, "claw_hammer")).toBe(1);
    const loaded = new AreaState(g.s.area, g.s.config, scripted([20]));
    loaded.loadMeta(JSON.parse(JSON.stringify(g.s.meta())));
    expect(loaded.scene.lw_bench).toBe("fixed");
  });

  it.each([["lw_oak_grove", "search patch tin", "pdx_bike_tube", 2], ["lw_clackamette", "gather driftwood", "firewood", 3]] as const)("shares finite gathering rewards in %s", (area, command, item, qty) => {
    const g = setup(area);
    g.run(command); g.run("collect all");
    expect(g.s.countOf(g.me.id, item)).toBe(qty);
    const other = newPlayer(g.s, "Briar", NOW); login(g.s, other.id, NOW);
    handle(g.s, other.id, command, { now: NOW, realNow: NOW });
    expect(g.s.here().filter(e => e.template === item)).toHaveLength(0);
    expect(g.s.countOf(other.id, item)).toBe(0);
  });

  it("provides treated water at the hub and usable fishing banks", () => {
    const g = setup("lw_milwaukie_main");
    g.me.needs!.thirst = 80;
    expect(g.run("drink tank")).toContain("market tank");
    expect(g.me.needs!.thirst).toBe(50);
    const bank = setup("lw_bay_park"); bank.give("bank_handline");
    expect(bank.run("fish")).toContain("haul in");
  });
});
