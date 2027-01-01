import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { conditions } from "../src/engine/conditions";
import { corpseAgeHours, freshCorpse } from "../src/engine/corpse-weather";
import { footing, groundFrom, takeSky } from "../src/engine/ground";
import { lightNow } from "../src/engine/light";
import { plain } from "../src/engine/markup";
import { portionCount } from "../src/engine/portions";
import { mulberry32 } from "../src/engine/rng";
import { markNotes, recordMarks, weatherMarks } from "../src/engine/scenes";
import { advanceEntity, makeCorpse } from "../src/engine/sim";
import { AreaState, Out } from "../src/engine/state";
import { advanceTrips, startTrip } from "../src/engine/trips";
import { advanceLightning } from "../src/engine/weather-events";
import { weatherExposure } from "../src/engine/weather-exposure";
import type { WeatherReport } from "../src/engine/types";

const NOON = 1000 * 24 * HOUR + 12 * HOUR;
const NIGHT = NOON + 12 * HOUR;
const clear: WeatherReport = { condition: "clear", tempC: 18, windKph: 0, source: "test" };
function setup(weather: WeatherReport = clear, at = NOON) {
  const s = new AreaState({ id: "weather-field", name: "Meadow", desc: "Grass covers a low meadow.", region: "test", outdoor: true, exits: [], tags: ["wild"] }, withConfig(), mulberry32(1));
  initArea(s, at);
  s.weather = { ...weather }; s.now = at;
  s.ground = groundFrom([{ tempC: weather.tempC, mm: 0, snow: false }], s.config.ground);
  const p = newPlayer(s, "Ash", at); login(s, p.id, at);
  const run = (line: string, now = at) => handle(s, p.id, line, { now, realNow: now });
  const text = (line: string, now = at) => run(line, now).messages.map(m => plain(m.text)).join("\n");
  return { s, p, run, text };
}

describe("weather that changes play", () => {
  it("dense fog limits sight and ranged attacks more than ordinary fog, but not indoors", () => {
    const { s } = setup({ ...clear, condition: "fog", visibilityM: 1000 });
    const fog = conditions(s, NOON);
    s.weather!.visibilityM = 100;
    expect(conditions(s, NOON).shot).toBeLessThan(fog.shot);
    expect(conditions(s, NOON).sight).toBeLessThan(fog.sight);
    s.area.outdoor = false;
    expect(conditions(s, NOON).shot).toBe(0);
  });
  it("gusts matter even with low sustained wind, and ice makes exposed footing harder", () => {
    const { s } = setup({ ...clear, gustKph: 50 });
    expect(conditions(s, NOON).shot).toBe(-1);
    s.ground!.ice = true;
    expect(footing(s)).toBeGreaterThan(1);
    s.area.within = "under a roof";
    expect(footing(s)).toBe(1);
  });
  it("live rain descriptions belong to the meadow and respect shelter", () => {
    const { s, text } = setup({ ...clear, condition: "rain", weatherCode: 65, mm: 9 });
    expect(text("weather")).toMatch(/pouring|raining hard|in sheets/);
    expect(text("look")).not.toMatch(/pavement/);
    s.area.within = "under a roof";
    expect(text("weather")).toMatch(/past the edge of the roof/);
  });
  it("forecasts use the real clock and disappear during an outage", () => {
    const { s, p } = setup();
    const real = Date.UTC(2026, 11, 30, 12);
    s.weather = { ...clear, source: "open-meteo", fetchedAt: real,
      forecast: [{ at: real + HOUR, condition: "snow", tempC: -1, precipitationChance: 80 }] };
    const report = () => handle(s, p.id, "weather", { now: NOON, realNow: real }).messages.map(m => m.text).join(" ");
    expect(report()).toMatch(/Forecast: snow in about an hour; 80%/);
    s.weather.stale = true;
    expect(report()).not.toContain("Forecast:");
    expect(report()).not.toMatch(/refresh unavailable|source:/);
  });
  it("weather change notices go only to exposed people and repeated reports stay quiet", () => {
    const { s, p } = setup();
    expect(takeSky(s, { ...clear, condition: "rain" }, s.ground).messages[0]?.to).toEqual([p.id]);
    expect(takeSky(s, { ...clear, condition: "rain" }, s.ground).messages).toEqual([]);
    p.conditions = { resting: "rest" }; p.attrs = { ...p.attrs, nook: { cover: "inside", where: "inside a trailer", at: NOON } };
    expect(takeSky(s, { ...clear, condition: "storm" }, s.ground).messages).toEqual([]);
  });
  it("lightning reveals a dark place briefly, with no light leaking into a sealed cellar", () => {
    const { s, text } = setup({ ...clear, condition: "storm" }, NIGHT);
    expect(lightNow(s, NIGHT).level).toBe("dark");
    s.interactionClock["weather:nextFlash"] = NIGHT;
    const out = new Out(); advanceLightning(s, NIGHT, out);
    expect(out.messages[0]?.text).toMatch(/Lightning.*Grass covers/);
    expect(lightNow(s, NIGHT).from).toBe("lightning");
    expect(text("look", NIGHT)).toContain("Grass covers");
    expect(lightNow(s, NIGHT + 3001 * s.config.time.scale).level).toBe("dark");
    s.area.dark = true;
    expect(lightNow(s, NIGHT).level).toBe("dark");
  });
  it("cold rain drains extra energy, damages gradually, and cannot take the last HP", () => {
    const warm = setup(), cold = setup({ ...clear, condition: "rain", tempC: -8 });
    for (const { s, p } of [warm, cold]) {
      p.player!.activeAt = NOON + HOUR;
      advanceEntity(s, p, NOON + HOUR, new Out());
    }
    expect(cold.p.needs!.energy).toBeLessThan(warm.p.needs!.energy!);
    expect(cold.p.stats!.hp).toBeLessThan(cold.p.stats!.maxHp);
    cold.p.stats!.hp = 2; cold.p.stats!.hpCarry = 0;
    advanceEntity(cold.s, cold.p, NOON + 12 * HOUR, new Out());
    expect(cold.p.stats!.hp).toBe(1);
  });
  it("worn insulation, shelter, and warming up protect against cold; packed clothing does not", () => {
    const { s, p, text } = setup({ ...clear, tempC: -8 });
    const coat = s.give(p, "winter_parka", NOON); coat.attrs!.insulation = 6;
    expect(weatherExposure(s, p, NOON).coldDamage).toBeGreaterThan(0);
    text(`wear #${coat.id}`);
    expect(weatherExposure(s, p, NOON).coldDamage).toBe(0);
    text(`remove #${coat.id}`);
    s.area.outdoor = false;
    expect(weatherExposure(s, p, NOON).energyDrain).toBe(0);
    s.area.outdoor = true;
    p.statuses = { warm: { since: NOON, at: NOON, until: NOON + HOUR, stacks: 1 } };
    expect(weatherExposure(s, p, NOON).coldDamage).toBe(0);
  });
  it("a rain poncho reduces wet-weather fatigue and heat increases thirst during travel", () => {
    const { s, p, text } = setup({ ...clear, condition: "rain", tempC: 10 });
    const before = weatherExposure(s, p, NOON).energyDrain;
    const poncho = s.give(p, "rain_poncho", NOON); text(`wear #${poncho.id}`);
    expect(weatherExposure(s, p, NOON).energyDrain).toBeLessThan(before);
    s.weather = { ...clear, tempC: 40 };
    p.needs!.thirst = 0;
    startTrip(s, p, { kind: "travel", to: "away" }, HOUR / s.config.time.scale, NOON, { progress: { long: true, fraction: 0, people: { [p.id]: { energy: 10, hunger: 4, thirst: 5 } } } });
    advanceTrips(s, NOON + HOUR / s.config.time.scale / 2);
    expect(p.needs!.thirst).toBeGreaterThan(2.5);
    const thirst = p.needs!.thirst;
    advanceTrips(s, NOON + HOUR / s.config.time.scale / 2);
    expect(p.needs!.thirst).toBe(thirst);
  });
  it("offline stationary players stay safe from exposure", () => {
    const { s, p } = setup({ ...clear, tempC: -20 });
    p.player!.online = false;
    advanceEntity(s, p, NOON + 20 * HOUR, new Out());
    expect(p.stats!.hp).toBe(p.stats!.maxHp);
    expect(p.conditions?.coldExposure).toBeUndefined();
  });
});

describe("weather leaves lasting consequences", () => {
  it("rain washes exposed blood away permanently, while a roof protects it", () => {
    for (const roof of [false, true]) {
      const { s } = setup({ ...clear, condition: "rain" });
      if (roof) s.area.within = "under a roof";
      recordMarks(s, [{ type: "knockout", at: NOON, text: "A fight" }], new Out());
      weatherMarks(s, NOON + HOUR);
      expect(markNotes(s, NOON + HOUR).join(" ")).toMatch(roof ? /blood/i : /Rain is thinning/);
      weatherMarks(s, NOON + 7 * HOUR);
      s.weather = { ...clear };
      expect(markNotes(s, NOON + 7 * HOUR).join(" ")).toMatch(roof ? /blood/i : /^$/);
    }
  });
  it("frozen corpses stay fresh longer, thaw forwards, and keep freshness checks consistent", () => {
    const { s } = setup({ ...clear, tempC: -5 });
    const body = makeCorpse(s, s.spawn("deer", { area: s.area.id }, NOON), NOON);
    advanceEntity(s, body, NOON + 30 * HOUR, new Out());
    expect(freshCorpse(s, body, NOON + 30 * HOUR)).toBe(true);
    expect(corpseAgeHours(s, body, NOON + 30 * HOUR)).toBeCloseTo(4.5);
    s.weather = { ...clear };
    advanceEntity(s, body, NOON + 60 * HOUR, new Out());
    expect(freshCorpse(s, body, NOON + 60 * HOUR)).toBe(false);
    expect(body.name).toContain("rotting");
    s.weather.tempC = -10;
    advanceEntity(s, body, NOON + 61 * HOUR, new Out());
    expect(body.name).toContain("rotting");
    expect(freshCorpse(s, body, NOON + 61 * HOUR)).toBe(false);
  });
});

describe("water from the weather", () => {
  it("collects rain in a real container, respects capacity and cooldown, and needs purification", () => {
    const { s, p, text } = setup({ ...clear, condition: "rain" });
    const bottle = s.give(p, "empty_plastic_bottle", NOON);
    expect(text(`collect rainwater in #${bottle.id}`)).toMatch(/untreated/);
    expect(portionCount(bottle)).toBe(1);
    expect(bottle.attrs?.effects).toBeDefined();
    expect(text(`collect rainwater in #${bottle.id}`)).toMatch(/full/);
    const other = s.give(p, "empty_plastic_bottle", NOON);
    expect(text(`fill #${other.id} from rain`)).toMatch(/takes a while/);
    expect(portionCount(other)).toBe(0);
    s.weather = { ...clear };
    expect(text("collect rainwater")).toMatch(/no liquid rain/);
  });
  it("melts actual settled snow with a pot and fire, but never puts snow in a plastic bottle over a flame", () => {
    const { s, p, text } = setup({ ...clear, condition: "snow", tempC: -2 });
    const bottle = s.give(p, "empty_plastic_bottle", NOON);
    expect(text("melt snow")).toMatch(/not enough settled snow/);
    s.ground!.snowCm = 5;
    expect(text("melt snow")).toMatch(/cooking pot/);
    s.give(p, "cooking_pot", NOON);
    expect(text("melt snow")).toMatch(/fire or a working stove/);
    s.area.tags!.push("fire");
    expect(text(`melt snow into #${bottle.id}`)).toMatch(/melt it over the heat.*untreated/);
    expect(portionCount(bottle)).toBe(1);
    expect(text("boil water")).not.toMatch(/no dirty water/);
    expect(bottle.attrs?.effects).toBeUndefined();
  });
  it("boiling snow produces safe water without an extra purification step", () => {
    const { s, p, text } = setup();
    s.ground!.snowCm = 5; s.area.tags!.push("fire");
    s.give(p, "cooking_pot", NOON);
    const bottle = s.give(p, "empty_plastic_bottle", NOON);
    expect(text(`boil snow into #${bottle.id}`)).toContain("safe to drink");
    expect(portionCount(bottle)).toBe(1);
    expect(bottle.attrs?.effects).toBeUndefined();
  });
});
