import { describe, expect, it } from "vitest";
import { knownPlaces, layoutZone, mapView, placeCard, zoneLabel, type MapView, type World } from "../src/world/map";
import { allPlaces, placeOf } from "../src/world/atlas";
import { fromWater } from "../src/world/waters";
import { allAreas, getArea, ZONES } from "../src/world/world";
import type { AreaDef, Entity } from "../src/engine/types";

const oldtown = () => allAreas().filter((a) => a.zone === "oldtown");
const world: World = { get: getArea, zones: ZONES, all: allAreas };
const who = (attrs: Record<string, unknown> = {}) => ({ id: "p:ana", kind: "player", name: "Ana", keywords: ["ana"], desc: "", loc: {}, updatedAt: 0, attrs }) as unknown as Entity;
const ids = (v: MapView) => v.nodes.map((n) => n.id).sort();
const joined = (v: MapView, a: string, b: string) => v.edges.find((e) => [v.nodes[e.a]!.id, v.nodes[e.b]!.id].sort().join() === [a, b].sort().join());

describe("map layout", () => {
  it("places the hub at the origin and neighbours by exit direction", () => {
    const pos = layoutZone(oldtown(), "camp_square");
    expect(pos.camp_square).toEqual({ x: 0, y: 0 });
    expect(pos.pump_yard).toEqual({ x: 0, y: -1 }); // north
    expect(pos.main_street).toEqual({ x: 1, y: 0 }); // east
    expect(pos.pharmacy!.y).toBeLessThan(pos.main_street!.y); // north of main street
    expect(pos.overpass!.x).toBeGreaterThan(pos.main_street!.x);
  });

  it("never puts two areas on the same spot", () => {
    const pos = Object.values(layoutZone(allAreas().filter((a) => a.zone === "oldtown"), "camp_square"));
    const keys = new Set(pos.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`));
    expect(keys.size).toBe(pos.length);
  });

  it("honours pinned positions", () => {
    const areas: AreaDef[] = [
      { id: "a", name: "A", desc: "", outdoor: true, region: "r", exits: [{ dir: "east", to: "b" }] },
      { id: "b", name: "B", desc: "", outdoor: true, region: "r", exits: [{ dir: "west", to: "a" }], pos: { x: 5, y: 5 } },
    ];
    expect(layoutZone(areas, "a").b).toEqual({ x: 5, y: 5 });
  });
});

describe("a player's map", () => {
  it("shows places they've been and the ones just off them, and only the start of other ways", () => {
    const v = mapView(world, who({ visited: ["camp_square", "main_street"] }), "main_street");
    expect(ids(v).filter((id) => !v.nodes.find((n) => n.id === id)!.how)).toEqual(["camp_square", "main_street"]);
    expect(v.current).toBe("main_street");
    expect(v.surveyed).toBe(true);
    // Every exit has a name on it, so what it leads to is on the map, without a word about it.
    const next = v.nodes.find((n) => n.id === "pharmacy")!;
    expect(next).toMatchObject({ how: "passed", step: "north", steps: 1 });
    expect(joined(v, "main_street", "pharmacy")).toBeDefined();
    expect(placeCard(world, who({ visited: ["camp_square", "main_street"] }), "main_street", "pharmacy")!.desc).toBeUndefined();
    // A street corner is only the start of the street.
    const pdx = mapView(world, who({ visited: ["pdx_pioneer_square"] }), "pdx_pioneer_square");
    expect(pdx.nodes.some((n) => n.minor)).toBe(false);
    expect(pdx.stubs.map((s) => s.step)).toContain("southeast");
    expect(pdx.nodes.map((n) => n.id)).toContain("pdx_powells");
  });

  it("is one mark for a building, whichever floor they're on", () => {
    const v = mapView(world, who({ visited: ["pdx_library_steps"] }), placeOf("pdx_library_steps")!.rooms[1]!);
    expect(ids(v).filter((id) => /library/.test(id))).toEqual(["pdx_library_steps"]);
    expect(v.current).toBe("pdx_library_steps");
  });

  it("covers the whole region, each place where it really is", () => {
    const v = mapView(world, who({ visited: ["pdx_powells", "pdx_portlandia", "pdx_mt_tabor", "gorge_hood_river"], bookmarks: [{ name: "books", area: "pdx_powells", label: "Powell's" }] }), "pdx_pioneer_square");
    const at = Object.fromEntries(v.nodes.map((n) => [n.id, n]));
    expect(v.surveyed).toBe(true);
    expect(at.pdx_powells!.x).toBeLessThan(at.pdx_pioneer_square!.x);
    expect(at.pdx_powells!.y).toBeLessThan(at.pdx_pioneer_square!.y);
    expect(at.pdx_portlandia!.y).toBeGreaterThan(at.pdx_pioneer_square!.y);
    expect((at.pdx_mt_tabor!.x - at.pdx_pioneer_square!.x) / 1000).toBeCloseTo(6.6, 0);
    expect((at.gorge_hood_river!.x - at.pdx_pioneer_square!.x) / 1000).toBeGreaterThan(80);
    expect(at.pdx_powells!.bookmark).toBe("books");
    expect(v.water.map((w) => w.name)).toContain("Willamette River");
  });

  it("prints the sea, the lakes, the highways and the peaks, and the bridges and lights near what you know", () => {
    const v = mapView(world, who({ visited: ["pdx_powells", "gorge_hood_river"] }), "pdx_pioneer_square");
    expect(v.bodies.map((b) => b.name)).toEqual(expect.arrayContaining(["Pacific Ocean", "Lake Washington", "Willapa Bay"]));
    expect(v.water.map((w) => w.name)).toEqual(expect.arrayContaining(["Puget Sound", "Strait of Juan de Fuca", "Columbia River"]));
    const works = v.works.map((w) => w.name);
    expect(works).toEqual(expect.arrayContaining(["Interstate 5", "Mount Hood", "Mount Rainier", "Hood River Bridge"]));
    expect(works).not.toContain("Cape Flattery light"); // nobody here knows that far out
    const coast = mapView(world, who({ visited: ["wa_forks", "wa_kalaloch", "wa_ruby_beach"] }), "wa_ruby_beach");
    expect(coast.works.map((w) => w.name)).toContain("Destruction Island light");
    const sea = coast.bodies.find((b) => b.name === "Pacific Ocean")!, here = coast.nodes.find((n) => n.id === coast.current)!;
    expect(Math.min(...sea.outline.map((q) => q[0]))).toBeLessThan(here.x); // the sea's to the west
  });

  it("marks what's locked, and the first move to anywhere known", () => {
    const v = mapView(world, who({ visited: ["camp_square", "main_street", "pharmacy", "warehouse"] }), "overpass");
    expect(joined(v, "overpass", "warehouse")!.locked).toBe(true);
    const node = (id: string) => v.nodes.find((n) => n.id === id)!;
    expect(node("main_street")).toMatchObject({ step: "west", steps: 1 });
    expect(node("pharmacy")).toMatchObject({ step: "west", steps: 2 });
    expect(node("overpass").step).toBeUndefined();
  });

  it("tells apart places seen from a height and places heard about, and gives away no more of them", () => {
    const p = who({ visited: ["pdx_pioneer_square"], spotted: ["pdx_powells"], seenFrom: { pdx_powells: "pdx_big_pink" }, heard: { pdx_pittock: "Iris" } });
    const v = mapView(world, p, "pdx_pioneer_square");
    expect(v.nodes.find((n) => n.id === "pdx_powells")!.how).toBe("seen");
    expect(v.nodes.find((n) => n.id === "pdx_pittock")!.how).toBe("heard");
    expect(v.stubs.every((s) => v.nodes[s.a]!.id === "pdx_pioneer_square")).toBe(true);
    expect(placeCard(world, p, "pdx_pioneer_square", "pdx_pittock")).toMatchObject({ how: "heard", by: "Iris", name: "Pittock Mansion" });
    expect(placeCard(world, p, "pdx_pioneer_square", "pdx_pittock")!.desc).toBeUndefined();
    expect(placeCard(world, p, "pdx_pioneer_square", "pdx_powells")!.by).toMatch(/Big Pink|floor|roof/i);
    expect(placeCard(world, p, "pdx_pioneer_square", "pdx_pioneer_square")!.desc!.length).toBeGreaterThan(20);
    expect(placeCard(world, p, "pdx_pioneer_square", "pdx_zoo")).toBeUndefined();
  });

  it("can be turned to another part of the world they know, but not one they don't", () => {
    const p = who({ visited: ["pdx_pioneer_square", "camp_square"] });
    const away = mapView(world, p, "pdx_pioneer_square", "heartland");
    expect(away.nodes.filter((n) => !n.how).map((n) => n.id)).toEqual(["camp_square"]);
    expect(away.current).toBeUndefined();
    expect(away.regions.map((r) => r.id)).toEqual(["pacific_northwest", "heartland"]);
    expect(mapView(world, who(), "pdx_pioneer_square", "heartland").region).toBe("pacific_northwest");
  });

  it("keeps secret ways secret until they're found", () => {
    const from = allAreas().find((a) => a.zone?.startsWith("pdx") && a.exits.some((x) => x.hidden && !["in", "up", "down"].includes(x.dir) && placeOf(x.to)!.id !== placeOf(a.id)!.id))!;
    const x = from.exits.find((e) => e.hidden)!;
    const stubs = (attrs: Record<string, unknown>) => mapView(world, who(attrs), from.id).stubs.length;
    expect(stubs({ foundExits: [`${from.id}:${x.dir}`] })).toBe(stubs({}) + 1);
  });

  it("lays every place without coordinates on a spot of its own, neighbours the right way round", () => {
    const heart = allAreas().filter((a) => ZONES.find((z) => z.id === a.zone)?.region === "heartland");
    const v = mapView(world, who({ visited: heart.map((a) => a.id) }), "camp_square");
    expect(new Set(v.nodes.map((n) => `${n.x},${n.y}`)).size).toBe(v.nodes.length);
    const known = [...knownPlaces(world, who({ visited: heart.map((a) => a.id) }), "camp_square").values()];
    expect(v.nodes).toHaveLength(known.filter(k => ZONES.find(z => z.id === k.place.zone)?.region === "heartland").length);
    expect(v.gateways).toContainEqual(expect.objectContaining({ to: "or_the_dalles", region: "pacific_northwest" }));
  });

  it("stays quick and small for someone who has been everywhere", () => {
    const p = who({ visited: allAreas().map((a) => a.id) });
    mapView(world, p, "pdx_pioneer_square");
    const t = performance.now();
    const v = mapView(world, p, "pdx_pioneer_square");
    expect(performance.now() - t).toBeLessThan(150);
    expect(JSON.stringify(v).length).toBeLessThan(400_000);
  });

  it("names areas the way people would", () => {
    expect(zoneLabel("Portland: North")).toBe("North Portland");
    expect(zoneLabel("Portland: The Pearl")).toBe("The Pearl");
    expect(zoneLabel("The Columbia Gorge: East")).toBe("East Columbia Gorge");
    expect(zoneLabel("Old Town")).toBe("Old Town");
  });
});

describe("the rivers", () => {
  // Metres from the edge of the nearest water: negative is under it.
  const dry = (c: { lat: number; lon: number }) => Math.min(fromWater("pacific_northwest", c), fromWater("heartland", c));
  const placed = allPlaces().filter((p) => p.coords);

  it("run under the bridges", () => {
    for (const id of ["pdx_steel_bridge", "pdx_hawthorne_bridge", "pdx_tilikum", "pdx_sellwood_bridge", "pdx_fremont_bridge", "pdx_st_johns_bridge", "pdx_sauvie_bridge", "pdx_interstate_bridge", "gorge_bridge_of_gods", "gorge_sandy_bridge", "or_megler_bridge", "wa_narrows_bridge", "wa_hood_canal_bridge"]) {
      expect(dry(placed.find((p) => p.rooms.includes(id))!.coords!), id).toBeLessThan(0);
    }
  });

  it("leave everywhere else on dry land", () => {
    const wet = placed.filter((p) => !["bridge", "dock", "shore", "wetland"].includes(p.kind) && !p.rooms.some((r) => ["pdx_esplanade", "pdx_blueback", "gorge_bonneville"].includes(r)) && dry(p.coords!) < 0);
    expect(wet.map((p) => `${p.id} ${Math.round(dry(p.coords!))}`)).toEqual([]);
  });
});
