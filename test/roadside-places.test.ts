import { beforeAll, describe, expect, it } from "vitest";
import { bearing, distanceM, opposite } from "../src/data/places";
import { affordanceTools } from "../src/engine/affordances";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import { endOfTrip, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { fishingWater } from "../src/engine/fishing";
import { heardOf, overhear, placesNamed, setGazetteer } from "../src/engine/hearsay";
import { cookingFireHere } from "../src/engine/interact";
import { plain } from "../src/engine/markup";
import { serviceProviders } from "../src/engine/npc-services";
import { scripted } from "../src/engine/rng";
import { AreaState, Out } from "../src/engine/state";
import { ownTrip } from "../src/engine/trips";
import { checkAtlas, placeOf } from "../src/world/atlas";
import { gazetteer } from "../src/world/known-as";
import { mapView } from "../src/world/map";
import { ROADSIDE_AREAS, ROADSIDE_WAYS } from "../src/world/roadside-places";
import { allAreas, getArea, MISSING_ROADSIDE_WAYS, ZONES } from "../src/world/world";

const NOW = 1008 * HOUR + 12 * HOUR;
beforeAll(() => { setWorldLookup(getArea); setGazetteer(() => gazetteer(getArea, ZONES)); });
function game(id: string) {
  const s = new AreaState(structuredClone(getArea(id)!), withConfig({ minds: { enabled: false } }), scripted([20]));
  s.zones = ZONES; initArea(s, NOW);
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  for (const item of s.contents(p.id)) s.remove(item.id);
  const run = (line: string, player = p) => {
    const out = handle(s, player.id, line, { now: NOW, realNow: NOW });
    expect(out.host.some(h => h.type === "gm"), line).toBe(false);
    return plain(out.messages.map(m => m.text).join("\n"));
  };
  return { s, p, run };
}

describe("stops along sparse travel corridors", () => {
  it("adds 20 distinct atlas places to three existing sparse regions", () => {
    expect(ROADSIDE_AREAS).toHaveLength(20);
    expect(MISSING_ROADSIDE_WAYS).toEqual([]);
    for (const [zone, count] of [["wa_kittitas", 7], ["wa_olympic_west", 6], ["or_south_valley", 7]] as const) {
      expect(ROADSIDE_AREAS.filter(a => a.zone === zone)).toHaveLength(count);
      expect(checkAtlas(ZONES, getArea, { zonePrefix: zone }).issues).toEqual([]);
    }
    const grids = ROADSIDE_AREAS.map(a => {
      expect(placeOf(a.id)?.id).toBe(a.id);
      const grid = placeOf(a.id)!.grid!;
      expect(getArea(a.id)!.environment!.elevationSource!.kind).toBe("terrain");
      return `${grid.x},${grid.y}`;
    });
    expect(new Set(grids).size).toBe(20);
  });

  it("keeps every new road reciprocal, geographically oriented and equally timed", () => {
    const compass: Record<string, number> = { north: 0, northeast: 45, east: 90, southeast: 135, south: 180, southwest: 225, west: 270, northwest: 315 };
    for (const way of ROADSIDE_WAYS) {
      const a = getArea(way.a)!, b = getArea(way.b)!;
      const out = a.exits.find(x => x.to === b.id)!, back = b.exits.find(x => x.to === a.id)!;
      expect(out, `${a.id} -> ${b.id}`).toBeDefined();
      expect(back?.dir).toBe(opposite(out.dir));
      expect(out.overland?.hours).toBe(way.hours);
      expect(back.overland).toEqual(out.overland);
      expect(out.requires || out.fare || out.needsPeople || out.hidden).toBeFalsy();
      const offset = Math.abs(((bearing(a.coords!, b.coords!) - compass[out.dir]! + 540) % 360) - 180);
      expect(offset, `${a.id} ${out.dir} ${b.id}`).toBeLessThan(70);
      expect(way.hours! * 5, `${a.id} unrealistically short walk`).toBeGreaterThan(distanceM(a.coords!, b.coords!) / 1000);
    }
    for (const area of ROADSIDE_AREAS.map(a => getArea(a.id)!)) {
      expect(new Set(area.exits.map(x => x.dir)).size).toBe(area.exits.length);
      expect(area.exits.length).toBeGreaterThanOrEqual(2);
    }
  });

  it.each([
    ["wa_ellensburg", "wa_umtanum", "wa_roza", "wa_selah", "wa_yakima_sportsman", "wa_toppenish", "wa_satus_pass", "wa_brooks_memorial", "wa_goldendale"],
    ["wa_lake_crescent", "wa_sappho", "wa_beaver", "wa_forks"],
    ["wa_kalaloch", "wa_queets_bridge", "wa_amanda_park", "wa_moclips", "wa_ocean_shores"],
    ["or_corvallis", "or_finley_refuge", "or_monroe", "or_junction_city", "or_alton_baker", "or_eugene"],
    ["or_albany", "or_peoria_park", "or_harrisburg_riverfront", "or_junction_city", "or_alton_baker", "or_eugene"],
  ])("offers a staged itinerary beginning at %s while preserving the direct route", (...route) => {
    const edges = route.slice(1).map((to, i) => getArea(route[i]!)!.exits.find(x => x.to === to)!);
    expect(edges.every(Boolean)).toBe(true);
    const direct = getArea(route[0]!)!.exits.find(x => x.to === route.at(-1))!;
    expect(direct).toBeDefined();
    expect(Math.max(...edges.map(e => e.overland?.hours ?? 0))).toBeLessThan(direct.overland!.hours);
    const stops = route.slice(1, -1).map(id => getArea(id)!);
    expect(stops.some(a => a.tags?.includes("shelter"))).toBe(true);
  });

  it("reaches every new stop from the established region hubs", () => {
    for (const area of ROADSIDE_AREAS) {
      const seen = new Set([ZONES.find(z => z.id === area.zone)!.hub]);
      for (const id of seen) for (const exit of getArea(id)!.exits) if (!exit.hidden && !exit.opensWhen && !exit.requires && !exit.needsPeople && !exit.fare) seen.add(exit.to);
      expect(seen.has(area.id), area.id).toBe(true);
    }
  });

  it("discovers stops from actual NPC place mentions and exploration", () => {
    const { s, p } = game("wa_selah");
    const world = { get: getArea, zones: ZONES, all: allAreas };
    const npc = s.here().find(e => e.template === "itinerant_tailor")!;
    expect(mapView(world, p, s.area.id).nodes.some(n => n.id === "wa_brooks_memorial")).toBe(false);
    overhear(s, new Out().to(p.id, `${npc.name}: "Brooks Memorial has a picnic shelter and a cooking hearth on the road south."`));
    expect(heardOf(p).wa_brooks_memorial).toBe(npc.name);
    expect(mapView(world, p, s.area.id).nodes.some(n => n.id === "wa_brooks_memorial" && n.how === "heard")).toBe(true);
    p.attrs!.visited = ROADSIDE_AREAS.map(a => a.id);
    const visible = new Set(mapView(world, p, s.area.id).nodes.filter(n => !n.how).map(n => n.id));
    for (const a of ROADSIDE_AREAS) {
      expect(visible.has(a.id)).toBe(true);
      expect(placesNamed(a.name, "pacific_northwest").some(p => p.id === a.id), a.name).toBe(true);
    }
    expect(placesNamed("Finley Refuge and Orchard Point", "pacific_northwest").map(p => p.id)).toEqual(expect.arrayContaining(["or_finley_refuge", "or_orchard_point"]));
  });

  it("lets an exhausted player complete a new long leg", () => {
    const { s, p } = game("wa_toppenish");
    for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
    Object.assign(p.needs!, { energy: 2, thirst: 0, hunger: 0 });
    const exit = s.area.exits.find(x => x.to === "wa_satus_pass")!;
    expect(handle(s, p.id, exit.dir, { now: NOW, realNow: NOW, trips: "start" }).transfers).toEqual([]);
    const trip = ownTrip(s, p)!;
    expect(trip.longTravel).toBeDefined();
    expect(endOfTrip(s, p.id, { now: NOW, realNow: trip.until }).transfers).toContainEqual(expect.objectContaining({ entity: p.id, to: "wa_satus_pass" }));
  });
});

describe("working roadside scenery", () => {
  it.each(ROADSIDE_AREAS.map(a => [a.id]))("reads connected routes at %s", id => {
    const { s, run } = game(id!);
    const text = run("read route board");
    for (const exit of s.area.exits) expect(text).toContain(`${exit.dir.toUpperCase()}: ${getArea(exit.to)!.name}`);
  });

  it.each(["wa_roza", "wa_yakima_sportsman", "wa_bogachiel_park", "or_peoria_park", "or_harrisburg_riverfront", "or_orchard_point", "or_alton_baker"])("fills containers with actual raw water at %s", id => {
    const { s, p, run } = game(id);
    const bottle = s.give(p, "empty_plastic_bottle", NOW);
    expect(affordanceTools.waterHere(s)).toBe("raw");
    run("fill bottle");
    expect(bottle.portions?.remaining).toBe(1);
    expect(fishingWater(s.area)).toBeDefined();
  });

  it.each(["wa_moclips", "wa_queets_bridge"])("doesn't treat tidal water at %s as a drinking supply", id => {
    const { s, p, run } = game(id);
    const bottle = s.give(p, "empty_plastic_bottle", NOW);
    expect(affordanceTools.waterHere(s)).toBeUndefined();
    run("fill bottle");
    expect(bottle.portions?.remaining ?? 0).toBe(0);
    expect(fishingWater(s.area)).toBeDefined();
  });

  it.each(["wa_yakima_sportsman", "wa_brooks_memorial", "wa_bogachiel_park", "or_monroe", "or_alton_baker"])("provides usable cooking heat at %s", id => expect(cookingFireHere(game(id).s)).toBeTruthy());

  it.each([["wa_selah", "itinerant_tailor"], ["wa_naches", "salvage_mechanic"], ["wa_yakima_sportsman", "camp_cook"], ["wa_beaver", "itinerant_tailor"], ["wa_amanda_park", "salvage_mechanic"], ["or_finley_refuge", "herbalist"], ["or_monroe", "camp_cook"], ["or_junction_city", "salvage_mechanic"]])("offers real services at %s", (id, template) => {
    const { s, p } = game(id!);
    expect(serviceProviders(s, p, NOW).some(npc => npc.template === template)).toBe(true);
  });

  it("shares the repaired Toppenish tank across players and reloads", () => {
    const { s, p, run } = game("wa_toppenish");
    run("repair tank");
    expect(s.scene.toppenish_tank).toBeUndefined();
    expect(affordanceTools.waterHere(s)).toBeUndefined();
    const wrench = s.give(p, "adjustable_wrench", NOW);
    expect(run("repair tank")).toContain("tighten the collar");
    expect(s.get(wrench.id)?.loc.in).toBe(p.id);
    s.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    const bottle = s.give(other, "empty_plastic_bottle", NOW);
    expect(affordanceTools.waterHere(s)).toBe("clean");
    run(`fill #${bottle.id} from tank`, other);
    expect(bottle.portions?.remaining).toBe(1);
    expect(bottle.attrs?.effects).toBeUndefined();
  });

  it.each([["wa_beaver", "search cupboard", "bandage", 1], ["wa_naches", "search drawers", "wire", 1], ["wa_brooks_memorial", "search rack", "firewood", 2]] as const)("keeps the cache at %s finite and shared", (id, command, template, count) => {
    const { s, p, run } = game(id);
    run(command); run("collect all");
    expect(s.countOf(p.id, template)).toBe(count);
    run(command);
    expect(s.countOf(p.id, template)).toBe(count);
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    const before = s.countOf(other.id, template);
    run(command, other);
    expect(s.countOf(other.id, template)).toBe(before);
  });
});
