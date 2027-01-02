import { beforeAll, describe, expect, it } from "vitest";
import { conditions, exposure } from "../src/engine/conditions";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import type { Ground } from "../src/engine/ground";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { beginConcealment, detect } from "../src/engine/stealth";
import { Out } from "../src/engine/state";
import type { WeatherReport } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const NOON = 1_000 * 24 * HOUR + 12 * HOUR, NIGHT = NOON + (15 * 24 + 12) * HOUR; // no moon
const ground = (g: Partial<Ground> = {}): Ground => ({ snowCm: 0, wetMm: 0, ice: false, stream: 0, river: 0, snowChange: 0, dryDays: 0, ...g });

function field(sky: WeatherReport["condition"], now = NOON, g = ground(), seed = 1) {
  const s = new AreaState(getArea("fields")!, withConfig(), mulberry32(seed));
  s.zones = ZONES;
  initArea(s, now);
  s.now = now;
  s.weather = { condition: sky, tempC: 5, windKph: 5, source: "test" };
  s.ground = g;
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  return s;
}
/** Share of tries on which somebody sneaking is noticed. */
function noticed(sky: WeatherReport["condition"], now = NOON, g = ground(), light = false) {
  const s = field(sky, now, g);
  const a = newPlayer(s, "Ana", now), b = newPlayer(s, "Bo", now);
  login(s, a.id, now); login(s, b.id, now);
  if (light) { const t = s.give(a, "torch", now); t.attrs = { ...t.attrs, lit: true, litAt: now }; }
  let n = 0;
  for (let i = 0; i < 600; i++) { beginConcealment(s, a, "sneaking", now); if (detect(s, b, a, now, new Out())) n++; }
  return n / 600;
}
/** Share of searches that turn something up. */
function finds(sky: WeatherReport["condition"], now = NOON, g = ground()) {
  let n = 0;
  for (let i = 0; i < 300; i++) {
    const s = field(sky, now, g, i), a = newPlayer(s, "Ana", now);
    login(s, a.id, now);
    const text = handle(s, a.id, "search around", { now, realNow: now }).messages.map((m) => plain(m.text)).join("\n");
    if (/find/i.test(text) && !/nothing useful/.test(text)) n++;
  }
  return n / 300;
}

describe("weather and the hour", () => {
  describe("searching", () => {
    let fair: number;
    // Keep all 1,200 seeded searches, but budget each weather case separately.
    // One combined test could exceed its timeout during parallel whole-world scans.
    beforeAll(() => { fair = finds("clear"); });
    it("deep snow makes searching harder", () => {
      expect(finds("snow", NOON, ground({ snowCm: 40 }))).toBeLessThan(fair - 0.1);
    });
    it("darkness makes searching harder", () => {
      expect(finds("cloudy", NIGHT)).toBeLessThan(fair - 0.1);
    });
    it("a storm, darkness, and deep snow still leave a chance to find supplies", () => {
      expect(finds("storm", NIGHT, ground({ snowCm: 40 }))).toBeGreaterThan(0.25);
    });
  });

  it("rain, fog and night hide you; snow underfoot and your own light give you away", () => {
    const fair = noticed("cloudy");
    expect(noticed("storm")).toBeLessThan(fair);
    expect(noticed("fog")).toBeLessThan(fair);
    expect(noticed("cloudy", NOON, ground({ snowCm: 8 }))).toBeGreaterThan(fair);
    expect(noticed("cloudy", NIGHT, ground(), true)).toBeGreaterThan(noticed("cloudy", NIGHT));
  });

  it("says why, in the words of the place", () => {
    expect(conditions(field("cloudy", NOON, ground({ snowCm: 20 })), NOON).why).toMatch(/snow/);
    expect(conditions(field("clear"), NOON).why).toBeUndefined();
    expect(conditions(field("storm"), NOON).cover).toMatch(/storm/);
  });

  it("tracks show in snow and wash out in rain; indoors only the noise on the roof counts", () => {
    expect(conditions(field("clear", NOON, ground({ snowCm: 6 })), NOON).track).toBeGreaterThan(0);
    expect(conditions(field("rain"), NOON).track).toBeLessThan(0);
    const s = field("storm");
    s.area = { ...s.area, outdoor: false };
    expect(conditions(s, NOON)).toMatchObject({ search: 0, sight: 0, sound: -2 });
    expect(exposure(s, newPlayer(s, "Cy", NOON), "sneaking", NOON)).toEqual({ sight: 0, sound: -2 });
  });
});
