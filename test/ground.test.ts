import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { floodShut, groundFrom, takeSky, type Ground, type SkyHour } from "../src/engine/ground";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { crossingPairs } from "../src/world/crossings";
import { ZONES, allAreas, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 12 * HOUR;
const hours = (n: number, h: Partial<SkyHour>): SkyHour[] => Array.from({ length: n }, () => ({ tempC: 8, mm: 0, snow: false, ...h }));
const after = (...parts: SkyHour[][]) => groundFrom(parts.flat(), DEFAULT_CONFIG.ground);
const snow = hours(12, { tempC: -3, mm: 2, snow: true });
const DRY: Ground = after(hours(48, {}));

function setup(id: string, ground = DRY) {
  const s = new AreaState(getArea(id)!, withConfig(), mulberry32(3));
  s.zones = ZONES;
  initArea(s, T0);
  s.weather = { condition: "cloudy", tempC: 5, windKph: 5, source: "test" };
  s.ground = ground;
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const a = newPlayer(s, "Ana", T0);
  login(s, a.id, T0);
  const run = (line: string) => { const o = handle(s, a.id, line, { now: T0, realNow: T0 }); return { o, text: o.messages.map((m) => plain(m.text)).join("\n") }; };
  return { s, a, run };
}

describe("what the weather leaves", () => {
  it("snow builds up hour by hour, then melts", () => {
    const six = after(snow.slice(0, 6)).snowCm, twelve = after(snow).snowCm;
    expect(six).toBeGreaterThan(5);
    expect(twelve).toBeGreaterThan(six * 1.5);
    expect(after(snow, hours(24, { tempC: -2 })).snowCm).toBeGreaterThan(twelve * 0.6);
    const thaw = after(snow, hours(12, { tempC: 5 })).snowCm;
    expect(thaw).toBeGreaterThan(0);
    expect(thaw).toBeLessThan(twelve);
    expect(after(snow, hours(72, { tempC: 7 })).snowCm).toBe(0);
  });

  it("a shower does nothing to a creek; a storm floods it, and it goes down again", () => {
    expect(after(hours(3, { mm: 1 })).stream).toBeLessThan(0.5);
    const storm = hours(8, { mm: 7 });
    expect(after(storm).stream).toBeGreaterThan(1);
    expect(after(storm).river).toBeLessThan(1);
    expect(after(storm, hours(36, {})).stream).toBeLessThan(1);
    expect(after(hours(48, { mm: 4 })).river).toBeGreaterThan(1);
  });
});

describe("crossings", () => {
  it("every one exists, both ways", () => {
    for (const [a, b] of crossingPairs) for (const [x, y] of [[a, b], [b, a]] as const) expect(getArea(x)?.exits.find((e) => e.to === y)?.water, `${x} > ${y}`).toBeDefined();
  });

  it("with every river and creek in flood, everyone can still get back to somewhere", () => {
    const s = setup("pdx_witch_castle", { ...DRY, stream: 2, river: 2 }).s;
    const home = new Set(ZONES.map((z) => z.hub));
    for (let grew = true; grew;) {
      grew = false;
      for (const a of allAreas()) if (!home.has(a.id) && a.exits.some((x) => home.has(x.to) && !floodShut(s, x))) { home.add(a.id); grew = true; }
    }
    expect(allAreas().filter((a) => !home.has(a.id)).map((a) => a.id)).toEqual([]);
  });

  it("closes in a flood, says why, and opens after", () => {
    const { s, run } = setup("pdx_lower_macleay", { ...DRY, stream: 1.3 });
    const way = s.area.exits.find((x) => x.water)!;
    const shut = run(way.dir);
    expect(shut.o.transfers).toEqual([]);
    expect(shut.text).toMatch(/Balch Creek is in flood/);
    expect(run("look").text).toMatch(/flood/);
    s.ground = DRY;
    expect(run(way.dir).o.transfers.length).toBe(1);
  });
});

describe("snow on the ground", () => {
  it("shows, tires you, and lasts for snowballs after it stops falling", () => {
    const deep = after(hours(30, { tempC: -4, mm: 2, snow: true }));
    const energy = (g: Ground) => { const { s, a, run } = setup("fields", g); const e = a.needs!.energy!; run(s.area.exits.find((x) => !x.overland && !x.water)!.dir); return e - a.needs!.energy!; };
    expect(energy(deep)).toBeGreaterThan(energy(DRY));
    const { run } = setup("fields", deep);
    expect(run("look").text).toMatch(/[Ss]now lies/);
    expect(run("make a snowman").text).toMatch(/snowman|bottle-cap/i);
  });

  it("people out in it notice the change", () => {
    const { s } = setup("fields");
    expect(takeSky(s, s.weather!, after(snow)).messages[0]?.text).toMatch(/started to lie/);
    expect(takeSky(s, s.weather!, DRY).messages[0]?.text).toMatch(/last of the snow/);
  });
});
