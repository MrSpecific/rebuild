import { describe, expect, it } from "vitest";
import "../src/engine/commands";
import { firstSentence } from "../src/engine/arrival";
import { glazingOf, keptLit } from "../src/engine/light";
import { baseSurface } from "../src/engine/surfaces";
import type { AreaDef } from "../src/engine/types";
import { INTERIORS } from "../src/world/portland/interiors";
import { FLOORS, WORDINGS } from "../src/world/portland/more-rooms";
import { BUILDING_LINES, DETAILS_BY_ZONE, STREET_LINES } from "../src/world/portland/wording";
import { getArea, allAreas } from "../src/world/world";

const grid = allAreas().filter((a) => a.id.startsWith("pdx_x_"));
const corners = grid.filter((a) => a.id === a.place && a.tags?.includes("street"));
const share = (texts: string[]) => {
  const n = new Map<string, number>();
  for (const x of texts) n.set(x, (n.get(x) ?? 0) + 1);
  return { distinct: n.size, most: Math.max(...n.values()), top: [...n].sort((a, b) => b[1] - a[1]).slice(0, 5) };
};

describe("Portland's streets don't repeat themselves", () => {
  it("few rooms on the grid are told in the same words", () => {
    const all = share(grid.map((a) => a.desc));
    expect(all.most, JSON.stringify(all.top)).toBeLessThanOrEqual(10);
    expect(all.distinct / grid.length).toBeGreaterThan(0.7);
    const first = share(grid.map((a) => firstSentence(a.desc)));
    expect(first.most, JSON.stringify(first.top)).toBeLessThanOrEqual(18);
  });

  it("walking from a corner to the next never opens with the same sentence twice running", () => {
    const again = corners.flatMap((a) => a.exits.map((x) => getArea(x.to)).filter((b): b is AreaDef => !!b && corners.includes(b) && firstSentence(a.desc) === firstSentence(b.desc)).map((b) => `${a.id} → ${b.id}: ${firstSentence(a.desc)}`));
    expect(again).toEqual([]);
  });

  it("every wording belongs to something that's on the grid", () => {
    const text = grid.map((a) => a.desc).join("\n");
    for (const name of Object.keys(WORDINGS)) expect(INTERIORS[name], name).toBeDefined();
    for (const name of Object.keys(FLOORS)) expect(INTERIORS[name]?.tall, name).toBeDefined();
    for (const [key, lines] of Object.entries(STREET_LINES)) expect(lines.some((x) => text.includes(x)), key).toBe(true);
    for (const [key, lines] of Object.entries(BUILDING_LINES)) expect(lines.some((x) => text.includes(x.split("{corner}")[0]!)), key).toBe(true);
    for (const zone of Object.keys(DETAILS_BY_ZONE)) expect(corners.some((a) => a.zone === zone), zone).toBe(true);
  });

  it("another wording of a room lets in as much light, and has the same ground underfoot", () => {
    const odd: string[] = [];
    for (const [name, w] of Object.entries(WORDINGS)) {
      const inner = INTERIORS[name]!;
      for (const part of ["inside", "up"] as const) {
        const spec = inner[part];
        for (const desc of w[part] ?? []) {
          if (!spec) { odd.push(`${name}: has no ${part}`); continue; }
          const as = (d: string): AreaDef => ({ id: "x", name: spec.name, desc: d, outdoor: !!spec.outdoor, zone: "z", exits: [], environment: { building: inner.building, treeCover: 0 } } as unknown as AreaDef);
          const a = as(spec.desc), b = as(desc);
          const was = [glazingOf(a), keptLit(a), baseSurface(a)].join(), is = [glazingOf(b), keptLit(b), baseSurface(b)].join();
          if (was !== is) odd.push(`${name} ${part}: ${was} became ${is}: ${desc.slice(0, 90)}`);
        }
      }
    }
    expect(odd).toEqual([]);
  });

  it("nothing said about a corner needs a word nobody filled in", () => {
    expect(grid.filter((a) => /[{}]|undefined/.test(a.desc)).map((a) => a.id)).toEqual([]);
  });
});
