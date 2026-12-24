import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { ensureMind } from "../src/engine/minds";
import { serviceProviders } from "../src/engine/npc-services";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { recordWildlifeSign, wildlifeDetails, wildlifeTurn } from "../src/engine/wildlife";
import { checkAtlas, placeOf } from "../src/world/atlas";
import { layoutZone, mapView } from "../src/world/map";
import { REEDBANK_AREAS, REEDBANK_ZONE } from "../src/world/reedbank";
import { allAreas, getArea, ZONES } from "../src/world/world";
import { validateWorld } from "../src/world/validate";

const NOW = 1008 * HOUR + 12 * HOUR;
function setup(id: string) {
  const s = new AreaState(structuredClone(getArea(id)!), withConfig(), scripted([20]));
  initArea(s, NOW); const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const e of s.contents(me.id)) s.remove(e.id);
  const act = (line: string) => handle(s, me.id, line, { now: NOW, realNow: NOW });
  const run = (line: string) => {
    const out = act(line); expect(out.host.some(h => h.type === "gm"), line).toBe(false);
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

describe("Reedbank Reach", () => {
  it("registers fourteen valid rooms, two connected entrances, and free routes home", () => {
    expect(allAreas().filter(a => a.zone === "reedbank")).toHaveLength(14);
    expect(getArea("rb_quay")!.safe).toBe(true);
    expect(ZONES).toContainEqual(expect.objectContaining({ id: "reedbank", region: "heartland", hub: "rb_quay" }));
    expect(validateWorld(allAreas(), ZONES)).toEqual([]);
    expect(checkAtlas(ZONES, getArea, { zonePrefix: "reedbank" }).issues).toEqual([]);
    for (const a of REEDBANK_AREAS) expect(reachable(a.id).has("rb_quay"), a.id).toBe(true);
    expect(reachable("rb_quay", "rb_causeway").has("stilt_village")).toBe(true);
    expect(reachable("rb_quay", "rb_netshop").has("rb_pump_house")).toBe(true);
    expect(reachable("rb_quay", "rb_levee").has("fish_market")).toBe(true);
  });

  it.each([
    ["fish_market", "east", "rb_causeway", "west", 0.5, 2],
    ["stilt_village", "southeast", "rb_levee", "northwest", 0.75, 3],
  ] as const)("travels between %s and the new district without replacing older exits", (from, dir, to, back, hours, km) => {
    expect(getArea(from)!.exits.find(x => x.dir === dir)).toMatchObject({ to, overland: { hours }, distanceKm: km });
    expect(getArea(to)!.exits.find(x => x.dir === back)).toMatchObject({ to: from, overland: { hours }, distanceKm: km });
    expect(setup(from).act(dir).transfers).toContainEqual(expect.objectContaining({ to }));
    expect(setup(to).act(back).transfers).toContainEqual(expect.objectContaining({ to: from }));
    expect(getArea(from)!.exits.some(x => x.to === (from === "fish_market" ? "river_landing" : "marsh_jetty"))).toBe(true);
  });

  it("lays out distinct rooms and reveals places as the player explores", () => {
    const pos = layoutZone(REEDBANK_AREAS, REEDBANK_ZONE.hub);
    expect(new Set(REEDBANK_AREAS.map(a => `${pos[a.id]!.x},${pos[a.id]!.y}`)).size).toBe(14);
    const { me } = setup("rb_quay"), world = { get: getArea, zones: ZONES, all: allAreas };
    expect(mapView(world, me, "rb_quay").nodes.filter(n => !n.how).map(n => n.id)).toEqual([placeOf("rb_quay")!.id]);
    me.attrs!.visited = REEDBANK_AREAS.map(a => a.id);
    expect(mapView(world, me, "rb_quay").nodes.filter(n => !n.how)).toHaveLength(new Set(REEDBANK_AREAS.map(a => placeOf(a.id)!.id)).size);
  });

  it.each([["rb_cookhouse", "river_cook", "cook"], ["rb_netshop", "net_mender", "mender"], ["rb_pump_house", "pump_keeper", "keeper"]])("offers resident services in %s", (area, template, word) => {
    const { s, me, run } = setup(area!);
    expect(serviceProviders(s, me, NOW).some(n => n.template === template)).toBe(true);
    expect(run(`services ${word}`)).not.toMatch(/no services|nobody|don't see/i);
  });

  it("repairs the public pump once, spends complete materials only, and persists the working tap", () => {
    const { s, me, run, give } = setup("rb_pump_house");
    me.needs!.thirst = 80;
    expect(run("drink pump")).toContain("Repair the pump seal"); expect(me.needs!.thirst).toBe(80);
    give("rubber_sheet"); expect(run("repair pump")).toContain("need to carry");
    expect(s.countOf(me.id, "rubber_sheet")).toBe(1);
    give("wire"); expect(run("repair pump")).toContain("Treated water flows");
    expect(s.countOf(me.id, "rubber_sheet")).toBe(0); expect(s.countOf(me.id, "wire")).toBe(0);
    expect(run("drink pump")).toContain("treated water"); expect(me.needs!.thirst).toBe(50);
    const loaded = new AreaState(s.area, s.config, scripted([20])); loaded.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    expect(loaded.scene.rb_pump).toBe("fixed");
  });

  it("uses a marlinspike and a light to recover cellar supplies, with an unconditional exit", () => {
    const top = setup("rb_pump_house");
    expect(top.act("down").transfers).toHaveLength(0);
    expect(top.run("pry hatch")).toContain("prying");
    top.give("marlinspike"); expect(top.run("pry hatch")).toContain("hatch open");
    expect(top.act("down").transfers).toContainEqual(expect.objectContaining({ to: "rb_pump_cellar" }));
    const cellar = setup("rb_pump_cellar");
    expect(cellar.run("search maintenance chest")).toMatch(/dark|light/);
    cellar.give("flashlight"); cellar.run("light flashlight");
    expect(cellar.run("search maintenance chest")).toContain("river lantern"); cellar.run("collect all");
    expect(cellar.s.countOf(cellar.me.id, "river_lantern")).toBe(1);
    expect(cellar.run("search maintenance chest")).toContain("already done");
    expect(cellar.act("up").transfers).toContainEqual(expect.objectContaining({ to: "rb_pump_house" }));
  });

  it("gates hoist salvage behind a complete repair and shares the reward across visitors", () => {
    const { s, me, run, give } = setup("rb_boatyard");
    expect(run("lower hoist")).toContain("Repair the hoist linkage first");
    give("fasteners", 2); expect(run("repair hoist")).toContain("need to carry");
    expect(s.countOf(me.id, "fasteners")).toBe(2);
    give("wire"); expect(run("repair hoist")).toContain("without slipping");
    expect(run("lower hoist")).toContain("handline"); run("collect all");
    expect(s.countOf(me.id, "bank_handline")).toBe(1);
    const other = newPlayer(s, "Briar", NOW); login(s, other.id, NOW);
    expect(handle(s, other.id, "lower hoist", { now: NOW, realNow: NOW }).messages.map(m => plain(m.text)).join("\n")).toContain("already done");
    expect(s.countOf(other.id, "bank_handline")).toBe(0);
  });

  it("cuts the shared reed harvest with a blade and leaves ordinary foraging available", () => {
    const { s, me, run, give } = setup("rb_reedbeds");
    expect(run("cut cutting bed")).toContain("blade");
    give("knife"); expect(run("cut cutting bed")).toContain("four bundles"); run("collect all");
    expect(s.countOf(me.id, "reed_bundle")).toBe(4);
    expect(run("cut cutting bed")).toContain("already done");
    expect(getArea("rb_reedbeds")!.finds!.resources!.plants).toContain("reed_bundle");
  });
});

describe("Reedbank wildlife", () => {
  it.each([
    ["rb_reedbeds", "muskrat", "watercress", "fish"],
    ["rb_fishbank", "belted_kingfisher", "fish", "watercress"],
  ])("%s has diet-aware wildlife, persistent tracks, and no access to carried food", (area, species, edible, ignored) => {
    const { s, me, give, run } = setup(area!);
    const animal = s.here().find(e => e.template === species)!;
    const food = give(edible!), wrong = s.spawn(ignored!, { area: s.area.id }, NOW);
    ensureMind(s, animal, NOW).hunger = 80;
    wildlifeTurn(s, animal, NOW, 1000); wildlifeTurn(s, animal, NOW, 9000);
    expect(s.get(food.id)).toBe(food); expect(s.get(wrong.id)).toBe(wrong);
    food.loc = { area: s.area.id }; s.touch(food);
    wildlifeTurn(s, animal, NOW, 17_000);
    const fed = wildlifeTurn(s, animal, NOW, 25_000)!;
    expect(fed.messages.map(m => plain(m.text)).join("\n")).toContain("eats a portion");
    expect(s.get(food.id)).toBeUndefined(); expect(s.get(wrong.id)).toBe(wrong);
    expect(wildlifeDetails(animal, NOW)).toContain(species === "muskrat" ? "plant food" : "loose fish");
    recordWildlifeSign(s, animal, NOW, "leaving", "north");
    me.skills = { survival: { xp: 10_000 } };
    expect(run(`track ${species === "muskrat" ? "muskrat" : "kingfisher"}`)).toMatch(/tracks|prints|north/i);
    const loaded = new AreaState(s.area, s.config, scripted([20])); loaded.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    expect(loaded.wildlifeSigns).toContainEqual(expect.objectContaining({ species, direction: "north" }));
  });
});
