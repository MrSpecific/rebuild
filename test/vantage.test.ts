import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { seenFromAfar } from "../src/engine/affordances";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer, welcome } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { AreaDef, HostRequest } from "../src/engine/types";
import { heightOf, lookoutReport, spottedAreas } from "../src/engine/vantage";
import { mapView } from "../src/world/map";
import { allAreas, getArea } from "../src/world/world";

const DAY = 1_020 * HOUR, NIGHT = DAY + 14 * HOUR;
type Lookout = Extract<HostRequest, { type: "lookout" }>;

// A tower on a street that runs north for six blocks, with a lane nobody can see from the ground.
const room = (id: string, name: string, n: number, more: Partial<AreaDef> = {}): AreaDef => ({
  id, name, desc: "A place.", outdoor: true, region: "pdx", zone: "z", coords: { lat: 45 + n * 0.0009, lon: -122 }, exits: [], ...more });
const world: AreaDef[] = [
  room("street0", "The Foot of It", 0, { exits: [{ dir: "north", to: "street1" }, { dir: "up", to: "roof" }], spawns: [{ template: "raider", max: 1, respawnMinutes: 60 }] }),
  room("roof", "Office tower, roof", 0, { height: 6, exits: [{ dir: "down", to: "street0" }] }),
  ...[1, 2, 3, 4, 5, 6].map((n) => room(`street${n}`, `Block ${n}`, n, {
    exits: [{ dir: "south", to: `street${n - 1}` }, ...(n < 6 ? [{ dir: "north" as const, to: `street${n + 1}` }] : []), ...(n === 2 ? [{ dir: "east" as const, to: "lane", hidden: { dc: 12 }, desc: "a gap behind the laundry" }] : [])] })),
  room("lane", "Secret Lane", 2, { exits: [{ dir: "west", to: "street2" }] }),
];

function at(id: string, now = DAY) {
  const s = new AreaState(world.find((a) => a.id === id)!, withConfig(), mulberry32(3));
  initArea(s, now);
  for (const e of s.here()) s.remove(e.id);
  const p = newPlayer(s, "Ana", now);
  p.attrs = { ...p.attrs, highPlaces: ["roof"] }; // Logging in isn't climbing up.
  login(s, p.id, now);
  delete p.attrs!.highPlaces;
  let host: HostRequest[] = [];
  const show = (o: ReturnType<typeof handle>) => { host = o.host; return o.messages.map((m) => plain(m.text)).join("\n"); };
  return {
    s, p, enter: (t = now) => show(welcome(s, p.id, t)), run: (line: string, t = now) => show(handle(s, p.id, line, { now: t, realNow: t })),
    asked: () => (host.find((h) => h.type === "lookout") as Lookout | undefined),
  };
}

beforeEach(() => setWorldLookup((id) => world.find((a) => a.id === id)));
afterEach(() => setWorldLookup(getArea));

describe("high places", () => {
  it("knows how high a room is from what it's called", () => {
    const h = (name: string, more: Partial<AreaDef> = {}) => heightOf(room("x", name, 0, { exits: [{ dir: "down", to: "y" }], ...more }));
    expect(h("Bank tower, fourteenth floor, SW 5th & Alder")).toBe(13);
    expect(h("Office, 21st floor")).toBe(20);
    expect(h("Hotel, twenty-third floor")).toBe(22);
    expect(h("Loft building, ground floor")).toBe(0);
    expect(h("Bank tower lobby")).toBe(0);
    expect(h("Foot of the Water Tower")).toBe(0);
    expect(h("Motel Roof")).toBe(4);
    expect(h("Motel Roof", { height: 9 })).toBe(9);
  });

  it("the first time up, places appear on the map, and it doesn't nag after that", () => {
    const g = at("roof");
    const text = g.enter();
    expect(text).toContain("north: Block 1.");
    expect(spottedAreas(g.p)).toEqual(["street1", "street2", "street3"]);
    expect(g.asked()).toMatchObject({ mapped: true });
    expect(g.asked()!.areas[0]).toMatchObject({ id: "street0", dir: "down" });
    expect(g.enter()).not.toContain("Block");
    g.run("look out");
    expect(spottedAreas(g.p)).toHaveLength(3);
    expect(g.run("look out over the city", DAY + 5 * HOUR)).not.toContain("Block 4");
  });

  it("shows a way nobody on the street would see, but never where it goes", () => {
    const g = at("roof");
    expect(g.enter()).toContain("a gap behind the laundry");
    expect(g.p.attrs!.foundExits).toContain("street2:east");
    expect(spottedAreas(g.p)).not.toContain("lane");
    expect(g.asked()!.areas.map((a) => a.id)).not.toContain("lane");
  });

  it("one floor of a building is enough, until you reach the roof", () => {
    const g = at("roof");
    g.p.attrs!.highPlaces = ["tower"];
    g.s.area = { ...g.s.area, place: "tower", outdoor: false, scenery: [{ name: "the windows", keywords: ["windows"], desc: "Glass." }] };
    expect(g.enter()).not.toContain("Block");
    g.s.area = { ...g.s.area, outdoor: true };
    expect(g.enter()).toContain("Block 1");
  });

  it("weather and night take it away", () => {
    const fog = at("roof");
    fog.s.weather = { condition: "fog", tempC: 5, windKph: 0, source: "procedural" };
    expect(fog.enter()).not.toContain("Block");
    expect(fog.run("look out")).toContain("Fog");
    const night = at("roof", NIGHT);
    night.enter();
    expect(spottedAreas(night.p)).toHaveLength(0);
    expect(night.asked()!.areas.length).toBeGreaterThan(0);
  });

  it("a place you've only seen can be headed for, and is drawn as such", () => {
    const g = at("roof");
    g.enter();
    expect(g.run("route block 3")).toContain("4 steps");
    const v = mapView({ get: (id) => world.find((a) => a.id === id), zones: [{ id: "z", name: "Z", desc: "", hub: "street0" }], all: () => world }, g.p, "roof");
    expect(v.nodes.find((n) => n.id === "street2")).toMatchObject({ name: "Block 2", how: "seen" });
    expect(v.nodes.find((n) => n.id === "lane")).toBeUndefined();
    expect(v.nodes.filter((n) => n.id === "street1")).toHaveLength(1);
    expect(v.nodes.find((n) => n.id === "street4")).toBeUndefined();
  });

  it("down on the street there's only next door", () => {
    const g = at("street3");
    g.enter();
    expect(g.asked()).toBeUndefined();
    expect(spottedAreas(g.p)).toHaveLength(0);
  });

  it("binoculars see down the street, and tell people apart", () => {
    const g = at("street3");
    g.s.give(g.p, "binoculars", DAY);
    g.run("look through binoculars");
    expect(g.asked()).toMatchObject({ glass: true });
    expect(g.asked()!.areas.length).toBeGreaterThan(2);
    const far = at("street0");
    for (const e of far.s.here()) far.s.remove(e.id);
    far.s.spawn("raider", { area: "street0" }, DAY);
    expect(seenFromAfar(far.s, DAY)).toBe("someone moving about");
    expect(seenFromAfar(far.s, DAY, { far: true })).toContain("weapons out");
    expect(seenFromAfar(far.s, DAY, { glass: true })).toContain("raiders");
    expect(seenFromAfar(far.s, DAY, { faint: true })).toBeUndefined();
    expect(seenFromAfar(far.s, NIGHT, { far: true })).toBeUndefined();
    far.s.spawn("campfire", { area: "street0" }, NIGHT);
    expect(seenFromAfar(far.s, NIGHT, { far: true })).toContain("firelight");
  });

  it("reports trouble first", () => {
    const text = plain(lookoutReport([
      { dir: "north", what: "an animal" }, { dir: "east", far: "a mile", near: "the bridge", what: "a few people, with weapons out" }, { dir: "down", what: "someone moving about" }, { dir: "west" }]));
    expect(text.split("\n")[0]).toBe("A mile east, by the bridge: a few people, with weapons out.");
    expect(text).toContain("Straight down: someone moving about.");
    expect(text).not.toContain("west");
  });
});

describe("every high place in the world", () => {
  it("can be looked out from without trouble, asking only a few places", () => {
    setWorldLookup(getArea);
    let n = 0;
    for (const a of allAreas()) {
      if (heightOf(a) < 3) continue;
      const s = new AreaState(a, withConfig(), mulberry32(3));
      initArea(s, DAY);
      const p = newPlayer(s, "Ana", DAY);
      const out = login(s, p.id, DAY);
      const asked = out.host.filter((h): h is Lookout => h.type === "lookout");
      expect(asked.length, a.id).toBeLessThanOrEqual(1);
      expect((asked[0]?.areas.length ?? 0), a.id).toBeLessThanOrEqual(16);
      expect(out.messages.map((m) => m.text).join()).not.toMatch(/undefined|NaN/);
      n++;
    }
    expect(n).toBeGreaterThan(20);
  }, 60_000);
});
