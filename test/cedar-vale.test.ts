import { describe, expect, it } from "vitest";
import { describeRoom } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { serviceProviders } from "../src/engine/npc-services";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { placeOf, checkAtlas } from "../src/world/atlas";
import { CEDAR_VALE_AREAS, CEDAR_VALE_ZONE } from "../src/world/cedar-vale";
import { layoutZone, mapView } from "../src/world/map";
import { allAreas, getArea, loadBuilds, ZONES } from "../src/world/world";
import { validateWorld } from "../src/world/validate";

const NOW = 1020 * HOUR;
function setup(id: string, keepNpcs = false) {
  const s = new AreaState(getArea(id)!, withConfig(), scripted([20]));
  initArea(s, NOW);
  if (!keepNpcs) for (const e of s.here()) if (e.npc) s.remove(e.id);
  const a = newPlayer(s, "Ash", NOW); login(s, a.id, NOW);
  const act = (line: string, actor = a) => handle(s, actor.id, line, { now: NOW, realNow: NOW });
  const run = (line: string, actor = a) => {
    const out = act(line, actor);
    expect(out.host.some(h => h.type === "gm"), line).toBe(false);
    return out.messages.filter(m => Array.isArray(m.to) && m.to.includes(actor.id)).map(m => plain(m.text)).join("\n");
  };
  return { s, a, act, run, give: (id: string, qty = 1) => s.give(a, id, NOW, qty) };
}
const rooms = () => allAreas().filter(a => a.zone === "cedar_vale");

function reachable(start: string, blocked?: string) {
  const visited = new Set([start]), queue = [start];
  while (queue.length) {
    for (const exit of getArea(queue.shift()!)!.exits) {
      if (exit.to === blocked || visited.has(exit.to)) continue;
      visited.add(exit.to); queue.push(exit.to);
    }
  }
  return visited;
}

describe("Cedar Vale district", () => {
  it("registers 18 rooms, a safe hub, and valid world and atlas data", () => {
    expect(rooms()).toHaveLength(18);
    expect(new Set(CEDAR_VALE_AREAS.map(a => a.id)).size).toBe(18);
    expect(ZONES).toContainEqual(expect.objectContaining({ id: "cedar_vale", hub: "cv_square", region: "heartland" }));
    expect(getArea("cv_square")!.safe).toBe(true);
    expect(validateWorld(allAreas(), ZONES)).toEqual([]);
    expect(checkAtlas(ZONES, getArea, { zonePrefix: "cedar_vale" }).issues).toEqual([]);
    expect(placeOf("cv_loft")!.id).toBe(placeOf("cv_hall")!.id);
    expect(placeOf("cv_gantry")!.id).toBe(placeOf("cv_mill_yard")!.id);
  });

  it("connects to both existing districts with matching return journeys and keeps old exits", () => {
    // Pilot Rock: a long day down Butter Creek to Echo, and US 395 north to McKay Creek and Pendleton.
    for (const [from, dir, to, back] of [["fields", "southeast", "cv_lane", "northwest"]]) {
      const source = getArea(from!)!, destination = getArea(to!)!;
      expect(source.exits.find(x => x.dir === dir)).toMatchObject({ to, overland: { hours: 10.25 }, distanceKm: 40 });
      expect(destination.exits.find(x => x.dir === back)).toMatchObject({ to: from, overland: { hours: 10.25 }, distanceKm: 40 });
      const { a, act } = setup(from!);
      expect(act(dir!).transfers).toContainEqual(expect.objectContaining({ to }));
      expect(a.needs!.energy).toBeLessThan(100);
    }
    expect(getArea("fields")!.exits.map(x => x.to)).toEqual(expect.arrayContaining(["feed_store", "water_tower", "ditch_orchard"]));
    expect(getArea("cv_switchbacks")!.exits.map(x => x.to)).toContain("or_mckay_refuge");
    expect(getArea("or_mckay_refuge")!.exits.map(x => x.to)).toContain("cv_switchbacks");
  });

  it("offers loops between the reservoir, mill and hub, with no resource-gated way home", () => {
    for (const a of rooms()) expect(reachable("camp_square").has(a.id), a.id).toBe(true);
    // The district still reaches both entrances without using either main branch.
    expect(reachable("cv_mill_yard", "cv_mill_road").has("cv_square")).toBe(true);
    expect(reachable("cv_reservoir", "cv_weir").has("cv_square")).toBe(true);
    for (const a of rooms()) {
      const seen = new Set([a.id]), queue = [a.id];
      while (queue.length) for (const x of getArea(queue.shift()!)!.exits) {
        if (x.opensWhen || x.requires || x.fare || x.needsPeople || x.hidden || seen.has(x.to)) continue;
        seen.add(x.to); queue.push(x.to);
      }
      expect(seen.has("cv_square"), a.id).toBe(true);
    }
  });

  it("uses valid local loot and different terrain, water and elevation profiles", () => {
    for (const a of rooms()) {
      for (const id of [...a.finds?.easy ?? [], ...a.finds?.medium ?? [], ...a.finds?.hard ?? [], ...Object.values(a.finds?.resources ?? {}).flat()]) {
        expect(TEMPLATES[id]?.kind, `${a.id}: ${id}`).toBe("item");
      }
    }
    expect(getArea("cv_lookout")!.environment!.elevationM).toBeGreaterThan(getArea("cv_square")!.environment!.elevationM! + 40);
    expect(getArea("cv_switchbacks")!.environment!.treeCover).toBeGreaterThan(getArea("cv_lookout")!.environment!.treeCover!);
    expect(getArea("cv_millpond")!.environment!.biome).toBe("wetland");
    expect(getArea("cv_cellar")!.environment!.terrain).toBe("underground");
    expect(getArea("cv_cellar")!.dark).toBe(true);
  });

  it("lays out every room distinctly and only reveals visited places or adjacent stubs", () => {
    const areas = rooms(), positions = layoutZone(areas, CEDAR_VALE_ZONE.hub);
    expect(new Set(areas.map(a => `${positions[a.id]!.x},${positions[a.id]!.y}`)).size).toBe(18);
    const world = { get: getArea, zones: ZONES, all: allAreas }, { a } = setup("cv_square");
    const initial = mapView(world, a, "cv_square");
    expect(initial.nodes.filter(n => !n.how).map(n => n.id)).toEqual([placeOf("cv_square")!.id]);
    a.attrs!.visited = areas.map(x => x.id);
    expect(mapView(world, a, "cv_square").nodes.filter(n => !n.how)).toHaveLength(new Set(areas.map(x => placeOf(x.id)!.id)).size);
  });

  it.each([
    ["cv_hall", "camp_cook", "cook"], ["cv_loft", "itinerant_tailor", "tailor"],
    ["cv_infirmary", "field_medic", "medic"], ["cv_workshop", "salvage_mechanic", "mechanic"], ["cv_gardens", "herbalist", "herbalist"],
  ])("%s has a usable resident service provider", (id, template, name) => {
    const { s, a, run } = setup(id, true);
    expect(serviceProviders(s, a, NOW).some(n => n.template === template)).toBe(true);
    expect(s.here().filter(n => n.npc?.role === "trader")).toHaveLength(template === "field_medic" ? 0 : 1);
    expect(run(`services ${name}`)).not.toMatch(/don't see|no services|don't know/i);
  });

  it("opens the mill cellar once, persists the hatch, and always permits a return", () => {
    const { s, a, run, give, act } = setup("cv_saw_hall");
    expect(act("down").transfers).toEqual([]);
    give("cooking_fat");
    expect(run("oil hatch")).toContain("lift the hatch");
    expect(act("down").transfers).toContainEqual(expect.objectContaining({ to: "cv_cellar" }));
    const energy = a.needs!.energy;
    expect(run("pry hatch")).toContain("already done");
    expect(a.needs!.energy).toBe(energy);
    const loaded = setup("cv_saw_hall"); loaded.s.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    expect(plain(describeRoom(loaded.s, loaded.a, NOW))).not.toContain("still stuck shut");
    expect(loaded.act("down").transfers).toContainEqual(expect.objectContaining({ to: "cv_cellar" }));
    expect(setup("cv_cellar").act("up").transfers).toContainEqual(expect.objectContaining({ to: "cv_saw_hall" }));
  });

  it("requires light for cellar salvage and offers finite shared loot", () => {
    const { s, a, run, give } = setup("cv_cellar");
    expect(run("open locker")).toContain("too dark");
    give("flashlight");
    expect(run("open locker")).toContain("collect all");
    expect(s.countOf(a.id, "repair_kit")).toBe(0);
    run("collect all");
    expect(s.countOf(a.id, "repair_kit")).toBe(1);
    expect(s.countOf(a.id, "lamp_oil")).toBe(2);
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    expect(run("search locker", other)).toContain("already done");
  });

  it("chains winch repair to recovery without charging twice or duplicating the bundle", () => {
    const { s, a, run, give } = setup("cv_gantry");
    expect(run("lower winch")).toContain("Repair the drive linkage");
    give("fasteners", 2);
    expect(run("repair winch")).toContain("need to carry");
    expect(s.countOf(a.id, "fasteners")).toBe(2);
    give("wire");
    expect(run("repair winch")).toContain("turns freely");
    expect(s.countOf(a.id, "fasteners")).toBe(0);
    expect(s.countOf(a.id, "wire")).toBe(0);
    expect(run("1")).toContain("headlamp");
    run("collect all");
    expect(s.countOf(a.id, "headlamp")).toBe(1);
    expect(s.countOf(a.id, "metal_plate")).toBe(3);
    expect(run("lower winch")).toContain("already done");
    expect(run("repair winch")).toContain("already done");
    expect(plain(describeRoom(s, a, NOW))).toContain("sling is empty");
    expect(plain(describeRoom(s, a, NOW))).not.toContain("missing linkage fittings");
    expect(plain(describeRoom(s, a, NOW))).not.toContain("ready to lower");
    const saved = setup("cv_gantry"); saved.s.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    expect(saved.run("turn winch")).toContain("already done");
  });

  it.each([
    ["cv_loft", "open chest"], ["cv_gardens", "search hamper"], ["cv_weir", "open cabinet"],
    ["cv_reservoir", "search skiff"], ["cv_lookout", "open box"], ["cv_mill_yard", "search timber"],
  ])("%s exposes a finite cache without forcing pickup", (id, command) => {
    const { s, a, run, give } = setup(id); give("crowbar");
    expect(run(command)).toContain("collect all");
    const ids = s.here().filter(e => e.kind === "item").map(e => e.id);
    run("collect none");
    expect(run(command)).toContain("already done");
    expect(s.here().filter(e => e.kind === "item").map(e => e.id)).toEqual(ids);
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    expect(run(command, other)).toContain("already done");
  });

  it("keeps the expansion and place grouping when dynamic world builds reload", () => {
    loadBuilds([], 1);
    expect(rooms()).toHaveLength(18);
    expect(placeOf("cv_cellar")!.id).toBe("cv_mill");
    expect(getArea("fields")!.exits.filter(x => x.to === "cv_lane")).toHaveLength(1);
    expect(getArea("cv_switchbacks")!.exits.filter(x => x.to === "or_mckay_refuge")).toHaveLength(1);
  });
});
