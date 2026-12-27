import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error: plain browser module
import { banks, findPlaces, intelText, routeTo, scaleBar, streetBetween } from "../public/map.js";

const node = (id: string, x: number, more = {}) => ({ id, room: id, name: id, x, y: 0, kind: "park", zone: 0, ...more });
const view = {
  zones: ["North Portland"], current: "home",
  nodes: [node("home", 0), node("far", 900, { bookmark: "Camp" }), node("near", 100, { how: "seen" }), node("tale", 300, { how: "heard" }), node("NW 10th & Johnson", 50, { minor: true, kind: "corner" })],
  edges: [{ a: 0, b: 2 }, { a: 2, b: 1 }],
};
const ids = (list: { id: string }[]) => list.map((n) => n.id);

describe("the map in the browser", () => {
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
