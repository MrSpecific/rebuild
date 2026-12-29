import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error: plain browser module
import { banks, findPlaces, intelText, routeTo, scaleBar, streetBetween, travelPosition, travelProgress, travelLabel } from "../public/map.js";

const node = (id: string, x: number, more = {}) => ({ id, room: id, name: id, x, y: 0, kind: "park", zone: 0, ...more });
const view = {
  zones: ["North Portland"], current: "home",
  nodes: [node("home", 0), node("far", 900, { bookmark: "Camp" }), node("near", 100, { how: "seen" }), node("tale", 300, { how: "heard" }), node("NW 10th & Johnson", 50, { minor: true, kind: "corner" })],
  edges: [{ a: 0, b: 2 }, { a: 2, b: 1 }],
};
const ids = (list: { id: string }[]) => list.map((n) => n.id);

describe("the map in the browser", () => {
  const travel = { origin: { id: "home", name: "Camp", region: "r" }, destination: { id: "far", name: "The yard", region: "r" },
    from: 0, to: 1, fraction: 0.25, totalMs: 100_000, remainingMs: 75_000, paused: false, returning: false };
  it("moves along the route between updates, clamps arrival, and freezes when paused", () => {
    const sheet = { ...view, region: "r" };
    expect(travelPosition(sheet, travel)).toMatchObject({ x: 225, y: 0, completion: 0.25 });
    expect(travelPosition(sheet, travel, 25_000)).toMatchObject({ x: 450, remaining: 50_000 });
    expect(travelPosition(sheet, travel, 900_000)).toMatchObject({ x: 900, remaining: 0 });
    expect(travelPosition(sheet, { ...travel, paused: true }, 900_000)).toMatchObject({ x: 225, remaining: 75_000 });
    expect(travelLabel(travel, 25_000)).toBe("Travelling · The yard · 50% · 50s left");
  });
  it("moves backward and preserves overall progress after stops and resume", () => {
    const back = { ...travel, from: 0.4, to: 0, returnFrom: 0.4, returning: true, fraction: 0, totalMs: 40_000, remainingMs: 40_000 };
    expect(travelPosition({ ...view, region: "r" }, back, 20_000)).toMatchObject({ x: 180, completion: 0.5 });
    expect(travelProgress({ ...back, from: 0.2, totalMs: 20_000, remainingMs: 20_000 })).toMatchObject({ completion: 0.5 });
    expect(travelProgress({ ...travel, from: 0.4, fraction: 0, totalMs: 60_000, remainingMs: 60_000 })).toMatchObject({ completion: 0.4 });
    expect(travelLabel(back, 20_000)).toContain("Returning · Camp · 50%");
    expect(travelPosition({ ...view, region: "r" }, undefined)).toBeUndefined();
  });
  it("projects cross-region routes on one geographic sheet and does not mix schematic coordinates", () => {
    const distant = { ...travel, destination: { ...travel.destination, id: "unknown", region: "other", coords: { lat: 45, lon: -121 } } };
    const sheet = { ...view, region: "r", surveyed: true, projection: { lat: 45, lon: -122, xPerLon: 80_000, yPerLat: -110_540 } };
    expect(travelPosition(sheet, distant, 25_000)).toMatchObject({ x: 40_000, y: 0 });
    expect(travelPosition({ ...sheet, surveyed: false }, distant)).toBeUndefined();
    expect(travelPosition({ ...sheet, region: "unrelated" }, distant)).toBeUndefined();
  });
  it("labels old intelligence with disposition, source and age", () => {
    const text = intelText({ label: "Rust Gang position", disposition: "hostile", state: "held", stale: true, report: "Two fighters at the bridge", source: "Heard via Mara; witnessed by Jules", ageHours: 13 });
    expect(text).toContain("hostile"); expect(text).toContain("needs checking");
    expect(text).toContain("witnessed by Jules"); expect(text).toContain("13 game hours old");
    expect(intelText(undefined)).toBe("");
  });
  it("names a street from the corners at each end", () => {
    expect(streetBetween("SW 3rd & Washington", "SW 3rd & Alder")).toBe("3rd");
    expect(streetBetween("NW 10th & Johnson", "NW 11th & Johnson")).toBe("Johnson");
    expect(streetBetween("SW 10th & Burnside", "NW 10th & Couch")).toBe("10th");
    expect(streetBetween("SW 3rd & Washington", "Powell's City of Books")).toBeUndefined();
  });

  it("lists places, bookmarks first and then the nearest, and corners only when asked for", () => {
    expect(ids(findPlaces(view))).toEqual(["far", "home", "near", "tale"]);
    expect(ids(findPlaces(view, "", "heard"))).toEqual(["tale"]);
    expect(ids(findPlaces(view, "", "marked"))).toEqual(["far"]);
    expect(ids(findPlaces(view, "johnson"))).toEqual(["NW 10th & Johnson"]);
    expect(ids(findPlaces(view, "camp"))).toEqual(["far"]);
  });

  it("finds the way over what's known, or says there isn't one", () => {
    expect(routeTo(view, "far")).toEqual([0, 2, 1]);
    expect(routeTo(view, "tale")).toBeUndefined();
  });

  it("draws a scale that fits, and rivers with two banks", () => {
    expect(scaleBar(0.4, 90)).toMatchObject({ label: "500 ft" });
    expect(scaleBar(0.01, 90).px).toBeLessThanOrEqual(90);
    const { outline } = banks([[0, 0, 100], [1000, 0, 100]]);
    expect(Math.max(...outline.map((p: number[]) => p[1]!))).toBeCloseTo(50);
    expect(Math.min(...outline.map((p: number[]) => p[1]!))).toBeCloseTo(-50);
  });

  it("only uses icons the page has", () => {
    const js = readFileSync("public/map.js", "utf8"), html = readFileSync("public/index.html", "utf8");
    for (const m of js.matchAll(/icon\("([\w-]+)"/g)) expect(html).toContain(`id="i-${m[1]}"`);
  });
});
