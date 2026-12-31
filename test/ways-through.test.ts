import { ROCK_SETTLEMENTS } from "../src/world/coast/settlements";
import { COAST_WRECKS } from "../src/world/coast/wrecks";
import { describe, expect, it } from "vitest";
import { isPerch, MORE_WAYS, wayReport } from "../src/world/ways";
import { MISSING_WAYS, ZONES, allAreas, getArea } from "../src/world/world";
import { OUTWARD_POCKETS } from "../src/world/outward";

const areas = allAreas();
const report = wayReport(areas, getArea);
/** Out-of-the-way pockets on purpose: hidden camps, a sub-room of a park, gated yards, a beach below a bridge. */
const POCKETS = new Set([
  // Tidal sites intentionally have only the boat approach at high water; Crissey is the map boundary.
  ...ROCK_SETTLEMENTS.map(r => r.id), ...COAST_WRECKS.map(w => w.id), "or_crissey_field", "or_haystack_pools",
  "siding", "ditch_orchard", "pdx_dry_dock", "pdx_the_pitch", "pdx_keller_behind", "pdx_alberta_grove",
  "gorge_sandy_beach", "gorge_multnomah_top", "gorge_oneonta_slot", "gorge_triple_falls", "gorge_punch_bowl", "gorge_wy_east_camp", "gorge_stevenson",
  // Real destinations with one public approach: hillside path and lighthouse causeway.
  "or_erratic_rock", "bc_fisgard",
  // Islands, rocks and summits nobody lives on, and the ends of canyon roads.
  ...OUTWARD_POCKETS,
]);

describe("ways through the world", () => {
  it("adds every second way it lists", () => {
    expect(MISSING_WAYS).toEqual([]);
    expect(MORE_WAYS.length).toBeGreaterThan(15);
  });

  it("leaves no outdoor dead ends but lookouts and a few pockets kept on purpose", () => {
    const dead = report.deadEnds.map((id) => getArea(id)!).filter((a) => a.outdoor && !isPerch(a) && !POCKETS.has(a.id));
    expect(dead.map((a) => a.id)).toEqual([]);
  });

  it("puts most of every area's open ground on a loop, in every region", () => {
    for (const z of ZONES) {
      const ground = areas.filter((a) => a.zone === z.id && a.outdoor && !isPerch(a) && !POCKETS.has(a.id));
      if (ground.length < 4) continue;
      const off = ground.filter((a) => report.offLoop.has(a.id));
      expect(off.length / ground.length, `${z.id}: ${off.map((a) => a.id).join(", ")}`).toBeLessThanOrEqual(0.2);
    }
  });

  it("gives every back yard a way on, not only back inside", () => {
    const stuck = areas.filter((a) => a.id.endsWith("_back") && !a.exits.some((x) => !x.hidden && x.to.startsWith("pdx_x_") && !x.to.startsWith(a.place ?? "-")));
    expect(stuck.map((a) => a.id)).toEqual([]);
  });
});
