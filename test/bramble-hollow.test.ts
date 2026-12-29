import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { serviceProviders } from "../src/engine/npc-services";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { checkAtlas, placeOf } from "../src/world/atlas";
import { BRAMBLE_HOLLOW_AREAS, BRAMBLE_HOLLOW_ZONE } from "../src/world/bramble-hollow";
import { layoutZone, mapView } from "../src/world/map";
import { allAreas, getArea, ZONES } from "../src/world/world";
import { validateWorld } from "../src/world/validate";

const NOW = 1008 * HOUR + 12 * HOUR;
function setup(id: string) {
  const s = new AreaState(structuredClone(getArea(id)!), withConfig(), scripted([20]));
  initArea(s, NOW); const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  const act = (line: string) => handle(s, me.id, line, { now: NOW, realNow: NOW });
  const run = (line: string) => {
    const out = act(line); expect(out.host.some(h => h.type === "gm"), line).toBe(false);
    return out.messages.map(m => plain(m.text)).join("\n");
  };
  return { s, me, act, run, give: (id: string, qty = 1) => s.give(me, id, NOW, qty) };
}

function reached(start: string, avoid?: string) {
  const seen = new Set([start]), queue = [start];
  while (queue.length) for (const x of getArea(queue.shift()!)!.exits) {
    if (seen.has(x.to) || x.to === avoid || x.opensWhen || x.hidden || x.requires || x.fare || x.needsPeople) continue;
    seen.add(x.to); queue.push(x.to);
  }
  return seen;
}

describe("Bramble Hollow", () => {
  it("registers sixteen rooms in a valid, connected world and atlas", () => {
    expect(allAreas().filter(a => a.zone === "bramble_hollow")).toHaveLength(16);
    expect(ZONES).toContainEqual(expect.objectContaining({ id: "bramble_hollow", hub: "bh_market", region: "heartland" }));
    expect(validateWorld(allAreas(), ZONES)).toEqual([]);
    expect(checkAtlas(ZONES, getArea, { zonePrefix: "bramble_hollow" }).issues).toEqual([]);
    for (const a of BRAMBLE_HOLLOW_AREAS) expect(reached(a.id).has("bh_market"), a.id).toBe(true);
    expect(reached("bh_market", "bh_cooperage").has("bh_brewhouse")).toBe(true);
    expect(reached("bh_market", "bh_lane").has("siding")).toBe(true);
    expect(reached("bh_market", "bh_towpath").has("cv_gardens")).toBe(true);
  });

  it.each([
    ["i_truck_wreck", "northwest", "bh_lane", "southeast", 2, 8],
    ["siding", "south", "bh_towpath", "northwest", 3, 12],
  ] as const)("travels from %s with a matching return route and preserves prior exits", (from, dir, to, back, hours, km) => {
    expect(getArea(from)!.exits.find(x => x.dir === dir)).toMatchObject({ to, overland: { hours }, distanceKm: km });
    expect(getArea(to)!.exits.find(x => x.dir === back)).toMatchObject({ to: from, overland: { hours }, distanceKm: km });
    expect(setup(from).act(dir).transfers).toContainEqual(expect.objectContaining({ to }));
    expect(setup(to).act(back).transfers).toContainEqual(expect.objectContaining({ to: from }));
    expect(getArea(from)!.exits.some(x => x.to === (from === "siding" ? "rail_yard" : "i_rest_stop"))).toBe(true);
  });

  it("maps distinct rooms and reveals only visited places plus adjacent stubs", () => {
    const positions = layoutZone(BRAMBLE_HOLLOW_AREAS, BRAMBLE_HOLLOW_ZONE.hub);
    expect(new Set(BRAMBLE_HOLLOW_AREAS.map(a => `${positions[a.id]!.x},${positions[a.id]!.y}`)).size).toBe(16);
    const { me } = setup("bh_market"), world = { get: getArea, zones: ZONES, all: allAreas };
    expect(mapView(world, me, "bh_market").nodes.filter(n => !n.how).map(n => n.id)).toEqual([placeOf("bh_market")!.id]);
    me.attrs!.visited = BRAMBLE_HOLLOW_AREAS.map(a => a.id);
    expect(mapView(world, me, "bh_market").nodes.filter(n => !n.how)).toHaveLength(new Set(BRAMBLE_HOLLOW_AREAS.map(a => placeOf(a.id)!.id)).size);
  });

  it("supports the new cooking and repair specialists", () => {
    for (const [area, template, name] of [["bh_kitchen", "preserves_cook", "preserver"], ["bh_cooperage", "orchard_cooper", "cooper"]]) {
      const { s, me, run } = setup(area!);
      expect(serviceProviders(s, me, NOW).some(n => n.template === template)).toBe(true);
      expect(run(`services ${name}`)).not.toMatch(/no services|nobody|don't see/i);
    }
  });

  it("makes the cellar an optional tool-and-light excursion with an unconditional return", () => {
    const { s, me, act, run, give } = setup("bh_brewhouse");
    for (const e of s.contents(me.id)) s.remove(e.id);
    expect(act("down").transfers).toHaveLength(0);
    expect(run("pry hatch")).toContain("prying");
    give("crowbar"); expect(run("pry hatch")).toContain("swollen hatch open");
    expect(s.scene.bh_hatch).toBe("open");
    const restored = new AreaState(s.area, s.config, scripted([20])); restored.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    expect(restored.scene.bh_hatch).toBe("open");
    expect(act("down").transfers).toContainEqual(expect.objectContaining({ to: "bh_cellar" }));
    const cellar = setup("bh_cellar");
    expect(cellar.run("search supply trunk")).toMatch(/dark|light/);
    cellar.give("flashlight"); cellar.run("light flashlight");
    expect(cellar.run("search supply trunk")).toContain("intact crock");
    cellar.run("collect all");
    expect(cellar.s.countOf(cellar.me.id, "fermentation_crock")).toBe(1);
    expect(cellar.run("search supply trunk")).toContain("already done");
    expect(cellar.act("up").transfers).toContainEqual(expect.objectContaining({ to: "bh_brewhouse" }));
  });

  it("repairs the packing frame atomically and awards its shared bundle only once", () => {
    const { s, me, run, give } = setup("bh_packing");
    expect(run("lower sorting frame")).toContain("Repair the sorting frame first");
    give("fasteners", 2);
    expect(run("repair sorting frame")).toContain("need to carry");
    expect(s.countOf(me.id, "fasteners")).toBe(2);
    give("plank"); expect(run("repair sorting frame")).toContain("rollers turn freely");
    expect(s.countOf(me.id, "fasteners")).toBe(0); expect(s.countOf(me.id, "plank")).toBe(0);
    expect(run("lower sorting frame")).toContain("gathering basket"); run("collect all");
    expect(s.countOf(me.id, "gathering_basket")).toBe(1); expect(s.countOf(me.id, "waxed_cape")).toBe(1);
    expect(run("lower sorting frame")).toContain("already done");
  });

  it("harvests rods with a blade and prevents repeated area rewards", () => {
    const { s, me, run, give } = setup("bh_willows");
    for (const e of s.contents(me.id)) s.remove(e.id);
    expect(run("cut cutting bed")).toContain("blade");
    give("pruning_knife"); expect(run("cut cutting bed")).toContain("three bundles"); run("collect all");
    expect(s.countOf(me.id, "willow_rods")).toBe(3);
    const other = newPlayer(s, "Briar", NOW); login(s, other.id, NOW); s.give(other, "knife", NOW);
    const out = handle(s, other.id, "cut cutting bed", { now: NOW, realNow: NOW });
    expect(out.messages.map(m => plain(m.text)).join("\n")).toContain("already done");
    expect(s.countOf(other.id, "willow_rods")).toBe(0);
  });
});
