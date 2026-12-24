import { describe, expect, it } from "vitest";
import { headingHint, headingOf, setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { BUILD_KINDS } from "../src/engine/gm-prompt";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { PLACE_KINDS, REGIONS, allPlaces, checkAtlas, getPlace, neighbourPlaces, placeOf } from "../src/world/atlas";
import { parseBuild } from "../src/world/build-commands";
import type { BuildRecord } from "../src/world/builder";
import { ZONES, allAreas, checkBuildOp, getArea, loadBuilds } from "../src/world/world";

setWorldLookup(getArea);
const T0 = 1_000 * HOUR;

function standIn(id: string): { s: AreaState; p: Entity } {
  const s = new AreaState(getArea(id)!, withConfig({}), mulberry32(5));
  s.zones = ZONES;
  initArea(s, T0);
  const p = newPlayer(s, "Ana", T0);
  login(s, p.id, T0);
  return { s, p };
}
const say = (s: AreaState, p: Entity, line: string) => plain(handle(s, p.id, line, { now: T0, realNow: T0 }).messages.filter((m) => m.to !== "room" && m.to.includes(p.id)).map((m) => m.text).join("\n"));

describe("the atlas: regions > areas > places > rooms", () => {
  it("puts every area in a region and every room in a place", () => {
    for (const z of ZONES) expect(REGIONS.some((r) => r.id === z.region), z.id).toBe(true);
    for (const a of allAreas()) expect(placeOf(a.id), a.id).toBeDefined();
  });

  it("groups a building's rooms into one place, entered from outside", () => {
    const powells = placeOf("pdx_rare_books")!;
    expect(powells.id).toBe(placeOf("pdx_powells")!.id);
    expect(powells.rooms[0]).toBe("pdx_powells");
  });

  it("gives Portland's places their own cells on the world grid", () => {
    const cells = allPlaces().filter((p) => p.zone.startsWith("pdx_") && p.grid).map((p) => `${p.grid!.x},${p.grid!.y}`);
    expect(cells.length).toBeGreaterThan(50);
    expect(new Set(cells).size).toBe(cells.length);
  });

  it("keeps every place within the room cap for its type", () => {
    const issues = checkAtlas(ZONES, getArea).issues.filter((i) => i.startsWith("place "));
    expect(issues).toEqual([]);
  });

  it("the GM's place types match the atlas", () => {
    expect([...BUILD_KINDS].sort()).toEqual(Object.keys(PLACE_KINDS).sort());
  });
});

describe("building the world while it runs", () => {
  const from = "pdx_lone_fir";

  it("checks a new place: free direction, real type, a description; then everyone gets it", () => {
    expect(checkBuildOp({ op: "place", from, dir: "east", kind: "park", name: "X", desc: "A long enough description of somewhere." }).ok).toBe(false); // east is taken
    expect(checkBuildOp({ op: "place", from, dir: "north", kind: "spaceport" as never, name: "X", desc: "A long enough description of somewhere." }).ok).toBe(false);
    const res = checkBuildOp({ op: "place", from, dir: "north", kind: "shop", name: "Stark Street Hardware", desc: "A hardware store with its shutters half up and a cat asleep on the counter." });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const op = res.op as Extract<typeof res.op, { op: "place" }>;
    expect(op.coords!.lat).toBeGreaterThan(getArea(from)!.coords!.lat);
    const log: BuildRecord[] = [{ seq: 1, by: "admin", at: 0, op }];
    loadBuilds(log, 1);
    const room = getArea(op.room!)!;
    expect(room.exits).toContainEqual(expect.objectContaining({ dir: "south", to: from }));
    expect(getArea(from)!.exits.some((x) => x.dir === "north" && x.to === room.id)).toBe(true);
    expect(getPlace(op.id!)!.kind).toBe("shop");
    expect(neighbourPlaces(op.id!, getArea)).toContain(placeOf(from)!.id);

    // A room inside it, then the shop is full at its cap.
    const back = checkBuildOp({ op: "room", from: room.id, dir: "in", name: "The back room", desc: "Shelves of screws, nails and seed packets, sorted by someone patient." });
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    log.push({ seq: 2, by: "admin", at: 0, op: back.op });
    loadBuilds(log, 2);
    expect(placeOf(getArea(room.id)!.exits.find((x) => x.dir === "in")!.to)!.id).toBe(op.id);

    // Removing it from the log removes it from the world.
    loadBuilds([], 3);
    expect(getArea(room.id)).toBeUndefined();
    expect(getArea(from)!.exits.some((x) => x.dir === "north")).toBe(false);
  });

  it("refuses more rooms than a place type allows", () => {
    // A street corner holds two rooms at most.
    const corner = allPlaces().find((p) => p.kind === "corner" && p.rooms.length === 2) ?? allPlaces().find((p) => PLACE_KINDS[p.kind].maxRooms === p.rooms.length);
    expect(corner).toBeDefined();
    const room = getArea(corner!.rooms[0]!)!;
    const dir = (["up", "down", "in", "north", "south", "east", "west"] as const).find((d) => !room.exits.some((x) => x.dir === d))!;
    const r = checkBuildOp({ op: "room", from: room.id, dir, name: "One room too many", desc: "This should never be allowed to exist at all." });
    expect(r.ok).toBe(false);
  });

  it("parses the admin build commands", () => {
    const here = getArea(from)!;
    const p = parseBuild("@build n shop Stark Street Hardware : A hardware store with a cat.", here, ZONES, getArea);
    expect(p).toMatchObject({ kind: "op", op: { op: "place", dir: "north", kind: "shop", name: "Stark Street Hardware" } });
    expect(parseBuild("@room up The bell tower : Up a ladder.", here, ZONES, getArea)).toMatchObject({ kind: "op", op: { op: "room", dir: "up", name: "The bell tower" } });
    expect(parseBuild("@link w pdx_ladds", here, ZONES, getArea)).toMatchObject({ kind: "op", op: { op: "link", dir: "west", to: "pdx_ladds" } });
    expect(parseBuild("@unbuild #4", here, ZONES, getArea)).toEqual({ kind: "unbuild", seq: 4 });
    const where = parseBuild("@place", here, ZONES, getArea);
    expect(where.kind === "text" && where.text).toMatch(/Region: The Pacific Northwest[\s\S]*Place: +Lone Fir Cemetery/);
  });
});

describe("marks and navigation", () => {
  it("marks a place on your area's map without walking there, with your own label", () => {
    const { s, p } = standIn("pdx_hawthorne_blvd");
    expect(say(s, p, "bookmark movie night at pdx_bagdad")).toMatch(/Bookmarked The Bagdad Theater as "movie night"/);
    expect(say(s, p, "bookmark nope at pdx_kelley_point")).toMatch(/only mark places you've been/);
  });

  it("navigating shows the next step at every arrival, and clears on arrival", () => {
    const { s, p } = standIn("pdx_ladds");
    expect(say(s, p, "navigate to pdx_laurelhurst")).toMatch(/Heading for Laurelhurst Park/);
    expect(headingOf(p)?.area).toBe("pdx_laurelhurst");
    expect(plain(headingHint(s, p)!)).toMatch(/next, .*\b(north|south|east|west|northeast|northwest|southeast|southwest)\b.* to /);
    // Arrive.
    const there = standIn("pdx_laurelhurst");
    there.s.entities.set(p.id, p);
    expect(plain(headingHint(there.s, p)!)).toMatch(/arrived at Laurelhurst Park/);
    expect(headingOf(p)).toBeUndefined();
    expect(say(s, p, "navigate stop")).toMatch(/stop/);
  });
});

describe("Portland's street grids", () => {
  it("makes every crossing a place, with several ways on", () => {
    const corners = allAreas().filter((a) => a.id.startsWith("pdx_x_") && a.tags?.includes("street"));
    expect(corners.length).toBeGreaterThan(500);
    for (const c of corners) {
      expect(c.exits.length, c.id).toBeGreaterThanOrEqual(2);
      expect(getPlace(c.id)?.kind).toBe("corner");
    }
    const { deadEndShare } = checkAtlas(ZONES, getArea);
    expect(deadEndShare).toBeLessThanOrEqual(0.1);
  });

  it("can walk from Pioneer Courthouse Square to every corner, and back", () => {
    const seen = new Set(["pdx_pioneer_square"]);
    const queue = ["pdx_pioneer_square"];
    while (queue.length) {
      for (const x of getArea(queue.shift()!)!.exits) {
        if (!x.to.startsWith("pdx_") || seen.has(x.to) || x.requires || x.hidden) continue;
        seen.add(x.to);
        queue.push(x.to);
      }
    }
    const missed = allAreas().filter((a) => a.id.startsWith("pdx_x_") && !seen.has(a.id)).map((a) => a.id);
    expect(missed).toEqual([]);
  });

  it("has buildings to go into on many corners: front, inside, a way out the back", () => {
    const fronts = allAreas().filter((a) => /^pdx_x_.*_(ne|nw|se|sw)$/.test(a.id));
    expect(fronts.length).toBeGreaterThan(150);
    let throughs = 0;
    for (const f of fronts) {
      const place = getPlace(f.id)!;
      expect(place.rooms.length).toBeLessThanOrEqual(PLACE_KINDS[place.kind].maxRooms);
      const inside = getArea(f.exits.find((x) => x.dir === "in")!.to)!;
      expect(inside.outdoor).toBe(/^Courtyard/.test(inside.name));
      expect(inside.scenery!.some((s) => s.actions?.some((x) => x.once === "area" && x.give))).toBe(true);
      if (neighbourPlaces(f.id, getArea).length >= 2) throughs++;
    }
    expect(throughs / fronts.length).toBeGreaterThan(0.9);
  });

  it("joins the landmarks to the streets around them", () => {
    for (const id of ["pdx_pioneer_square", "pdx_powells", "pdx_union_station", "pdx_omsi", "pdx_nw_23rd", "pdx_hawthorne_blvd", "pdx_mississippi"]) {
      expect(getArea(id)!.exits.some((x) => x.to.startsWith("pdx_x_")), id).toBe(true);
    }
  });
});

describe("Portland's landmarks in the grid", () => {
  it("opens every new landmark onto the streets, and hands out its side quest from someone who lives there", async () => {
    const { LANDMARK_AREAS, LANDMARK_QUESTS } = await import("../src/world/portland/landmarks");
    for (const a of LANDMARK_AREAS.filter((x) => x.tags?.includes("entrance"))) {
      expect(getArea(a.id)!.exits.some((x) => x.to.startsWith("pdx_x_")), a.id).toBe(true);
    }
    const spawned = new Set(allAreas().flatMap((a) => (a.spawns ?? []).map((s) => s.template)));
    for (const q of Object.values(LANDMARK_QUESTS)) expect(spawned.has(q.giver), q.id).toBe(true);
  });

  it("has more kinds of buildings to go into", () => {
    const names = new Set(allAreas().filter((a) => /^pdx_x_.*_(ne|nw|se|sw)$/.test(a.id)).map((a) => a.name.replace(/,.*/, "")));
    for (const n of ["Outside the fire station", "Outside the pharmacy", "Outside the school", "Outside the auto shop"]) expect(names.has(n), n).toBe(true);
  });
});

describe("tall buildings", () => {
  it("have floors to climb, each one a room of the same building with windows, and a roof", () => {
    const roofs = allAreas().filter((a) => a.tags?.includes("roof") && a.id.startsWith("pdx_x_"));
    expect(roofs.length).toBeGreaterThan(30);
    for (const roof of roofs) {
      expect(roof.outdoor).toBe(true);
      expect(roof.name).toMatch(/above the \d+(st|nd|rd|th) floor/);
      // Walk down to the street: every floor on the way is in the same place, numbered, with windows.
      let here = roof, steps = 0;
      while (here.exits.some((x) => x.dir === "down") && steps++ < 10) {
        here = getArea(here.exits.find((x) => x.dir === "down")!.to)!;
        expect(here.place).toBe(roof.place);
        if (here.tags?.includes("floor")) {
          expect(here.name).toMatch(/\d+(st|nd|rd|th) floor/);
          expect(here.scenery!.some((s) => s.keywords.includes("windows"))).toBe(true);
        }
      }
      expect(here.exits.some((x) => x.dir === "out")).toBe(true);
    }
  });
});
