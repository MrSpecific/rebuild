import { describe, expect, it, vi } from "vitest";
import { OpenMeteoWeather, proceduralWeather, wmoToCondition, type FetchLike } from "../src/data/weather";

const T0 = Date.UTC(2026, 6, 15, 12, 0, 0); // mid-July
const HOUR = 3_600_000;

describe("proceduralWeather", () => {
  it("is deterministic", () => {
    expect(proceduralWeather("r:45.5,-122.7", T0)).toEqual(proceduralWeather("r:45.5,-122.7", T0));
    expect(proceduralWeather("downtown", T0 + 1234)).toEqual(proceduralWeather("downtown", T0 + 1234));
  });

  it("differs between regions", () => {
    const samples = Array.from({ length: 24 }, (_, h) => T0 + h * HOUR);
    const a = samples.map((t) => proceduralWeather("r:45.5,-122.7", t).tempC);
    const b = samples.map((t) => proceduralWeather("r:10.0,20.0", t).tempC);
    expect(a).not.toEqual(b);
  });

  it("stays in plausible ranges and changes smoothly", () => {
    let prev = proceduralWeather("r:45.5,-122.7", T0);
    for (let m = 15; m <= 24 * 60 * 14; m += 15) {
      const w = proceduralWeather("r:45.5,-122.7", T0 + m * 60_000);
      expect(w.source).toBe("procedural");
      expect(w.tempC).toBeGreaterThan(-40);
      expect(w.tempC).toBeLessThan(50);
      expect(w.windKph).toBeGreaterThanOrEqual(0);
      expect(w.windKph).toBeLessThan(80);
      expect(Math.abs(w.tempC - prev.tempC)).toBeLessThan(3); // per 15 minutes
      prev = w;
    }
  });

  it("is colder in winter than summer", () => {
    const avg = (start: number) => {
      let s = 0;
      for (let h = 0; h < 24 * 30; h++) s += proceduralWeather("r:45.5,-122.7", start + h * HOUR).tempC;
      return s / (24 * 30);
    };
    const winter = avg(Date.UTC(2026, 0, 1));
    const summer = avg(Date.UTC(2026, 6, 1));
    expect(summer - winter).toBeGreaterThan(10);
    expect(winter).toBeLessThan(8);
    expect(summer).toBeGreaterThan(14);
  });

  it("produces a variety of conditions over time", () => {
    const seen = new Set<string>();
    for (let h = 0; h < 24 * 60; h += 3) seen.add(proceduralWeather("r:45.5,-122.7", T0 + h * HOUR).condition);
    expect(seen.size).toBeGreaterThanOrEqual(3);
  });
});

describe("wmoToCondition", () => {
  it.each([
    [0, 20, "clear"], [1, 20, "clear"], [2, 20, "cloudy"], [3, 20, "cloudy"],
    [45, 5, "fog"], [48, 5, "fog"], [51, 10, "drizzle"], [57, 0, "drizzle"],
    [61, 10, "rain"], [65, 10, "rain"], [81, 10, "rain"], [71, -2, "snow"],
    [77, -2, "snow"], [86, -5, "snow"], [95, 25, "storm"], [99, 25, "storm"],
    [0, 36, "heatwave"], [95, 35, "storm"],
  ] as const)("code %i at %i°C -> %s", (code, temp, expected) => {
    expect(wmoToCondition(code, temp)).toBe(expected);
  });
});

function okFetch(body: unknown) {
  return vi.fn<FetchLike>(async () => ({ ok: true, status: 200, json: async () => body }));
}

const sample = { current: { time: T0 / 1000, interval: 900, temperature_2m: 18.4, weather_code: 63, wind_speed_10m: 12.6 } };

describe("OpenMeteoWeather", () => {
  it("returns procedural weather without coords and does not fetch", async () => {
    const fetch = okFetch(sample);
    const w = new OpenMeteoWeather({ fetch });
    expect(await w.get("r:45.5,-122.7", undefined, T0)).toEqual(proceduralWeather("r:45.5,-122.7", T0));
    expect(fetch).not.toHaveBeenCalled();
  });

  it("maps the response, rounds coords and caches within the TTL", async () => {
    const fetch = okFetch(sample);
    const w = new OpenMeteoWeather({ fetch });
    const a = await w.get("r:45.5,-122.7", { lat: 45.51234, lon: -122.67891 }, T0);
    const b = await w.get("r:45.5,-122.7", { lat: 45.51234, lon: -122.67891 }, T0 + 10 * 60_000);
    expect(a).toEqual({ condition: "rain", tempC: 18.4, windKph: 13, source: "open-meteo", weatherCode: 63, observedAt: T0, fetchedAt: T0 });
    expect(b).toEqual(a);
    expect(fetch).toHaveBeenCalledTimes(1);
    const url = fetch.mock.calls[0]![0];
    expect(url).toContain("latitude=45.51&longitude=-122.68");
    expect(url).toContain("current=temperature_2m,weather_code,wind_speed_10m");
    expect(fetch.mock.calls[0]![1]?.signal).toBeDefined();

    await w.get("r:45.5,-122.7", { lat: 45.51234, lon: -122.67891 }, T0 + 16 * 60_000);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("uses an injected cache", async () => {
    const store = new Map<string, string>();
    const cache = { get: async (k: string) => store.get(k), put: async (k: string, v: string) => void store.set(k, v) };
    const fetch = okFetch(sample);
    await new OpenMeteoWeather({ fetch, cache }).get("x", { lat: 1, lon: 2 }, T0);
    await new OpenMeteoWeather({ fetch, cache }).get("x", { lat: 1, lon: 2 }, T0 + 1000);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect([...store.keys()]).toEqual(["wx:1.00,2.00"]);
  });

  it("falls back to procedural on fetch error and backs off before retrying", async () => {
    const fetch = vi.fn<FetchLike>(async () => {
      throw new Error("offline");
    });
    const w = new OpenMeteoWeather({ fetch });
    const r = await w.get("r:45.5,-122.7", { lat: 45.5, lon: -122.7 }, T0);
    expect(r).toEqual(proceduralWeather("r:45.5,-122.7", T0));
    await w.get("r:45.5,-122.7", { lat: 45.5, lon: -122.7 }, T0 + 60_000);
    expect(fetch).toHaveBeenCalledTimes(1);
    await w.get("r:45.5,-122.7", { lat: 45.5, lon: -122.7 }, T0 + 6 * 60_000);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("falls back on HTTP errors and malformed bodies", async () => {
    const bad = vi.fn<FetchLike>(async () => ({ ok: false, status: 429, json: async () => ({}) }));
    expect((await new OpenMeteoWeather({ fetch: bad }).get("q", { lat: 0, lon: 0 }, T0)).source).toBe("procedural");
    const junk = okFetch({ nope: true });
    expect((await new OpenMeteoWeather({ fetch: junk }).get("q", { lat: 0, lon: 0 }, T0)).source).toBe("procedural");
  });

  it("serves recent real data when a refresh fails", async () => {
    let fail = false;
    const fetch = vi.fn<FetchLike>(async () => {
      if (fail) throw new Error("down");
      return { ok: true, status: 200, json: async () => sample };
    });
    const w = new OpenMeteoWeather({ fetch });
    const first = await w.get("q", { lat: 1, lon: 1 }, T0);
    fail = true;
    expect(await w.get("q", { lat: 1, lon: 1 }, T0 + 40 * 60_000)).toEqual({ ...first, stale: true });
    expect(await w.get("q", { lat: 1, lon: 1 }, T0 + 7 * HOUR)).toEqual(proceduralWeather("q", T0 + 7 * HOUR));
  });

  it("times out slow requests", async () => {
    const fetch = vi.fn<FetchLike>(
      (_url, init) =>
        new Promise((_, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted")))),
    );
    const w = new OpenMeteoWeather({ fetch, timeoutMs: 20 });
    expect((await w.get("q", { lat: 1, lon: 1 }, T0)).source).toBe("procedural");
  });
});
