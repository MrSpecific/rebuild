import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { AreaDef } from "../src/engine/types";
import {
  buildWorld, fetchPlaces, opposite, overpassQuery, parseOverpass, placeToArea, type Place,
} from "../src/data/places";
import type { FetchLike } from "../src/data/weather";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/overpass-sample.json", import.meta.url), "utf8"));

function checkGraph(areas: AreaDef[]) {
  const byId = new Map(areas.map((a) => [a.id, a]));
  expect(byId.size).toBe(areas.length);
  for (const a of areas) {
    const dirs = a.exits.map((e) => e.dir);
    expect(new Set(dirs).size).toBe(dirs.length);
    for (const e of a.exits) {
      expect(e.to).not.toBe(a.id);
      const b = byId.get(e.to)!;
      expect(b).toBeDefined();
      const back = b.exits.filter((x) => x.to === a.id);
      expect(back).toHaveLength(1);
      expect(back[0]!.dir).toBe(opposite(e.dir));
    }
  }
  // Connected?
  const seen = new Set([areas[0]!.id]);
  const queue = [areas[0]!];
  while (queue.length) for (const e of queue.shift()!.exits) if (!seen.has(e.to)) {
    seen.add(e.to);
    queue.push(byId.get(e.to)!);
  }
  expect(seen.size).toBe(areas.length);
}

/** Deterministic pseudo-random places around a point. */
function randomPlaces(n: number, seed: number): Place[] {
  let s = seed;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  return Array.from({ length: n }, (_, i) => ({
    osmId: `node/${9000 + i}`,
    name: `Place ${i}`,
    category: ["hospital", "park", "bar", "station", "industrial"][i % 5]!,
    lat: 40 + (r() - 0.5) * 0.02,
    lon: -100 + (r() - 0.5) * 0.02,
    tags: {},
  }));
}

describe("overpassQuery", () => {
  it("asks for the right tags with centers and a cap", () => {
    const q = overpassQuery({ lat: 40, lon: -100 }, 800);
    expect(q).toContain("[out:json]");
    expect(q).toContain("around:800,40.00000,-100.00000");
    for (const t of ["hospital", "fire_station", "doityourself", "water_tower", "substation", "museum", "industrial"]) {
      expect(q).toContain(t);
    }
    expect(q).toMatch(/out center tags \d+;/);
  });
});

describe("parseOverpass", () => {
  const places = parseOverpass(fixture);

  it("skips unnamed, unlocated and irrelevant elements and dedupes", () => {
    const names = places.map((p) => p.name);
    expect(names).not.toContain("Memorial Bench");
    expect(names).not.toContain("Nowhere Elementary");
    expect(names.filter((n) => n === "Elm Street Bridge")).toHaveLength(1);
    expect(names.filter((n) => n === "Builder's Depot")).toHaveLength(1);
    expect(places).toHaveLength(11);
  });

  it("uses way centers and categorizes", () => {
    const grocery = places.find((p) => p.name === "Valley Grocery")!;
    expect(grocery).toMatchObject({ osmId: "way/2001", category: "supermarket", lat: 40.003, lon: -100.001 });
    expect(places.find((p) => p.name === "Builder's Depot")!.category).toBe("hardware");
    expect(places.find((p) => p.name === "Elm Street Bridge")!.category).toBe("bridge");
  });

  it("tolerates garbage", () => {
    expect(parseOverpass(null)).toEqual([]);
    expect(parseOverpass({ elements: [null, 5, {}] })).toEqual([]);
  });
});

describe("placeToArea", () => {
  const places = parseOverpass(fixture);

  it("builds a sourced, regioned area with spawns from the known catalog", () => {
    const allowed = new Set(["feral_dog", "raider", "rat_swarm", "scavenger"]);
    for (const p of places) {
      const a = placeToArea(p);
      expect(a.id).toMatch(/^[a-z0-9-]+$/);
      expect(a.source).toBe(`osm:${p.osmId}`);
      expect(a.coords).toEqual({ lat: p.lat, lon: p.lon });
      expect(a.region).toBe(`r:${p.lat.toFixed(1)},${p.lon.toFixed(1)}`);
      expect(a.desc.length).toBeGreaterThan(40);
      expect(a.name).toContain(p.name.replace(/^The /, ""));
      expect(a.exits).toEqual([]);
      for (const s of a.spawns ?? []) expect(allowed.has(s.template)).toBe(true);
      expect(placeToArea(p)).toEqual(a);
    }
  });

  it("sets outdoor and tags by category", () => {
    const hospital = placeToArea(places.find((p) => p.category === "hospital")!);
    expect(hospital.outdoor).toBe(false);
    expect(hospital.tags).toContain("loot:medical");
    const park = placeToArea(places.find((p) => p.category === "park")!);
    expect(park.outdoor).toBe(true);
    expect(park.tags).toContain("water");
    const chapel = placeToArea(places.find((p) => p.category === "place_of_worship")!);
    expect(chapel.safe).toBe(true);
    expect(chapel.name).not.toMatch(/The The/);
  });
});

describe("buildWorld", () => {
  const places = parseOverpass(fixture);

  it("links the fixture into a valid connected graph", () => {
    const areas = buildWorld(places);
    expect(areas).toHaveLength(places.length);
    checkGraph(areas);
    expect(areas.every((a) => a.exits.length >= 1)).toBe(true);
  });

  it("is deterministic and independent of input order", () => {
    const a = buildWorld(places);
    expect(buildWorld(places)).toEqual(a);
    expect(buildWorld([...places].reverse())).toEqual(a);
  });

  it("exit directions follow real bearings", () => {
    const areas = buildWorld(places);
    const hospital = areas.find((a) => a.source === "osm:node/1001")!;
    const station = areas.find((a) => a.source === "osm:node/1004")!;
    const e = hospital.exits.find((x) => x.to === station.id);
    if (e) expect(["east", "southeast", "northeast"]).toContain(e.dir);
  });

  it("stays valid and connected for many places, clusters and different k", () => {
    for (const [n, seed, k] of [[60, 1, 3], [120, 7, 5], [40, 3, 1], [30, 11, 8]] as const) {
      checkGraph(buildWorld(randomPlaces(n, seed), { maxNeighbors: k }));
    }
    // Two far-apart clusters must still be joined.
    const far = randomPlaces(10, 5).map((p, i) => ({ ...p, osmId: `way/${i}`, lat: p.lat + 0.5 }));
    checkGraph(buildWorld([...randomPlaces(10, 4), ...far]));
    // A dense star: many places around one point exhausts compass directions.
    const star = Array.from({ length: 20 }, (_, i): Place => ({
      osmId: `node/${i}`, name: `Spot ${i}`, category: "park",
      lat: i === 0 ? 40 : 40 + 0.001 * Math.cos(i), lon: i === 0 ? -100 : -100 + 0.001 * Math.sin(i), tags: {},
    }));
    checkGraph(buildWorld(star, { maxNeighbors: 19 }));
  });

  it("handles 0 and 1 places", () => {
    expect(buildWorld([])).toEqual([]);
    expect(buildWorld(places.slice(0, 1))[0]!.exits).toEqual([]);
  });
});

describe("fetchPlaces", () => {
  it("POSTs the query with a neutral User-Agent and parses the result", async () => {
    let seen: Parameters<FetchLike> | undefined;
    const fetch: FetchLike = async (...args) => {
      seen = args;
      return { ok: true, status: 200, json: async () => fixture };
    };
    const places = await fetchPlaces(fetch, { lat: 40, lon: -100 }, 500);
    expect(places).toHaveLength(11);
    expect(seen![0]).toBe("https://overpass-api.de/api/interpreter");
    expect(seen![1]!.method).toBe("POST");
    expect(seen![1]!.headers!["User-Agent"]).toBe("rebuild-game-importer");
    expect(seen![1]!.body!.startsWith("data=")).toBe(true);
  });

  it("throws on HTTP errors", async () => {
    const fetch: FetchLike = async () => ({ ok: false, status: 504, json: async () => ({}) });
    await expect(fetchPlaces(fetch, { lat: 40, lon: -100 }, 500)).rejects.toThrow("504");
  });
});

describe("category profiles", () => {
  it("every description of every category passes the world check (people and things it mentions exist)", async () => {
    const { CATEGORIES, profileFor } = await import("../src/data/places");
    const { validateWorld } = await import("../src/world/validate");
    const problems: string[] = [];
    for (const cat of CATEGORIES) {
      const prof = profileFor(cat);
      prof.descs.forEach((desc, i) => {
        const base = placeToArea({ osmId: `node/${i}`, name: "Test Place", category: cat, lat: 40, lon: -100, tags: {} });
        const area = { ...base, id: `t-${cat}-${i}`, desc, safe: true };
        for (const issue of validateWorld([area], [{ id: "z", name: "Z", desc: "", hub: area.id }]).filter((x) => x.startsWith(`${area.id}:`))) problems.push(`${cat}[${i}]: ${issue}`);
      });
      if (!prof.scenery?.length) problems.push(`${cat}: no scenery`);
    }
    expect(problems).toEqual([]);
  });

  it("knows the newer categories", async () => {
    const { categorize } = await import("../src/data/places");
    expect(categorize({ tourism: "zoo" })).toBe("zoo");
    expect(categorize({ tourism: "viewpoint" })).toBe("viewpoint");
    expect(categorize({ leisure: "marina" })).toBe("marina");
    expect(categorize({ landuse: "cemetery" })).toBe("cemetery");
    expect(categorize({ shop: "mall" })).toBe("mall");
    expect(categorize({ craft: "brewery" })).toBe("brewery");
    expect(categorize({ amenity: "ferry_terminal" })).toBe("ferry_terminal");
  });
});
