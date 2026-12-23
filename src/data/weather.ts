// Weather for the game world: real-world weather from Open-Meteo, with a
// deterministic procedural fallback so everything works offline and for free.
//
// Open-Meteo notes (checked 2026-12, https://open-meteo.com/en/terms):
// - The free API is for NON-COMMERCIAL use only (no ads or subscriptions; a tip
//   jar or donations are fine). A commercial game needs a paid plan.
// - Free tier limits: 600 calls/min, 5,000/hour, 10,000/day, 300,000/month,
//   per IP / application. Cloudflare Workers are limited per Cloudflare user.
//   We cache per ~1 km cell (coords rounded to 2 decimals) for 30 minutes, so a
//   handful of regions stays far below these limits.
// - Data is licensed CC BY 4.0: credit "Weather data by Open-Meteo.com"
//   (https://open-meteo.com/) somewhere players can see it (e.g. a `credits` command).
// - Endpoint: GET https://api.open-meteo.com/v1/forecast?latitude=..&longitude=..
//   &current=temperature_2m,weather_code,wind_speed_10m
//   &hourly=temperature_2m,precipitation,snowfall&past_days=13 (what the ground remembers)
//   Response: { current: { time, interval, temperature_2m (°C), weather_code (WMO),
//   wind_speed_10m (km/h by default) } }.

import type { SkyHour } from "../engine/ground";
import type { Coordinates, WeatherReport } from "../engine/types";

export const OPEN_METEO_ATTRIBUTION = "Weather data by Open-Meteo.com (CC BY 4.0)";

type Condition = WeatherReport["condition"];

/** Minimal fetch signature, so tests (or Workers) can inject their own. The global fetch fits. */
export type FetchLike = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

/** Async key/value store, e.g. a Workers KV namespace or a Durable Object storage wrapper. */
export interface WeatherCache {
  get(key: string): Promise<string | null | undefined>;
  put(key: string, value: string): Promise<void>;
}

// ---------- hashing helpers ----------

/** FNV-1a 32-bit hash. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deterministic float in [0, 1) from a string seed. */
function rand01(seed: string): number {
  // Extra avalanche (murmur3 finalizer) so neighbouring seeds look unrelated.
  let h = hashString(seed);
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Value noise: seeded value per bucket, smoothly interpolated between buckets. */
function smoothNoise(seed: string, t: number): number {
  const i = Math.floor(t);
  const f = t - i;
  const a = rand01(`${seed}:${i}`);
  const b = rand01(`${seed}:${i + 1}`);
  const s = f * f * (3 - 2 * f); // smoothstep
  return a + (b - a) * s;
}

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** Latitude parsed from a region key like "r:45.5,-122.7"; undefined otherwise. */
function regionLat(region: string): number | undefined {
  const m = /^r:(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(region);
  return m ? Number(m[1]) : undefined;
}

// ---------- procedural weather ----------

/** Places whose weather isn't what their latitude would suggest. Portland's winters are wet and mild. */
const CLIMATE: Record<string, { mean: number; swing: number }> = { pdx: { mean: 12, swing: 8.5 } };

/**
 * Deterministic weather for a region at a real-world time. Values change smoothly
 * from hour to hour, temperatures follow the season (northern hemisphere unless the
 * region key carries a southern latitude) and a day/night cycle.
 */
export function proceduralWeather(region: string, realMs: number): WeatherReport {
  const date = new Date(realMs);
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
  const dayOfYear = (realMs - yearStart) / DAY_MS;
  const lat = regionLat(region);
  const southern = lat !== undefined && lat < 0;
  // Coldest around mid-January (northern), warmest mid-July.
  let season = -Math.cos((2 * Math.PI * (dayOfYear - 15)) / 365.25); // -1 winter .. 1 summer
  if (southern) season = -season;
  const absLat = lat === undefined ? 45 : Math.abs(lat);
  const meanTemp = CLIMATE[region]?.mean ?? 26 - absLat * 0.35; // ~10 °C at 45°, ~26 °C at the equator
  const swing = CLIMATE[region]?.swing ?? Math.min(18, 2 + absLat * 0.25); // seasonal amplitude

  const hours = realMs / HOUR_MS;
  const hourOfDay = date.getUTCHours() + date.getUTCMinutes() / 60;
  // Rough local solar time from region longitude if available.
  const lonMatch = /^r:-?\d+(?:\.\d+)?,(-?\d+(?:\.\d+)?)$/.exec(region);
  const localHour = (hourOfDay + (lonMatch ? Number(lonMatch[1]) / 15 : 0) + 24) % 24;
  const diurnal = -Math.cos((2 * Math.PI * (localHour - 3)) / 24); // coldest ~3am, warmest ~3pm

  const tempNoise = (smoothNoise(`${region}:t`, hours / 3) - 0.5) * 8; // ±4 °C, 3-hour scale
  // Showers come and go over hours, inside wet and dry spells that last for days.
  const spell = (smoothNoise(`${region}:s`, hours / 72) - 0.6) * 0.6;
  const wet = Math.max(0, Math.min(1, smoothNoise(`${region}:w`, hours / 6) + spell)); // 0..1, 6-hour scale
  const windBase = smoothNoise(`${region}:v`, hours / 2);

  let tempC = meanTemp + swing * season + 4 * diurnal + tempNoise;
  // Wet weather is a little cooler.
  if (wet > 0.7) tempC -= 2;
  tempC = Math.round(tempC * 10) / 10;

  let windKph = 3 + windBase * 22;
  let condition: Condition;
  if (wet < 0.4) condition = "clear";
  else if (wet < 0.58) condition = "cloudy";
  else if (wet < 0.64) condition = diurnal < 0 ? "fog" : "cloudy";
  else if (wet < 0.76) condition = "drizzle";
  else if (wet < 0.9) condition = "rain";
  else condition = "storm";

  if (tempC <= 0.5 && (condition === "drizzle" || condition === "rain" || condition === "storm")) {
    condition = "snow";
  }
  if (condition === "storm") windKph += 25;
  if (condition === "fog") windKph = Math.min(windKph, 6);
  if (tempC >= 35) condition = "heatwave";

  // From a spit of drizzle to a downpour.
  const mm = wet < 0.64 ? 0 : Math.round((0.2 + 8 * ((wet - 0.64) / 0.36) ** 1.5) * 10) / 10;
  return { condition, tempC, windKph: Math.round(windKph), mm, source: "procedural" };
}

/** How far back the ground remembers. */
export const HISTORY_DAYS = 14;

let made = new Map<string, SkyHour[]>();
/** The last two weeks' weather, hour by hour, oldest first: the same for every room under this sky. */
export function proceduralHistory(region: string, realMs: number, days = HISTORY_DAYS): SkyHour[] {
  const end = Math.floor(realMs / HOUR_MS);
  const key = `${region}|${end}|${days}`;
  const have = made.get(key);
  if (have) return have;
  const out: SkyHour[] = [];
  for (let h = end - days * 24 + 1; h <= end; h++) {
    const w = proceduralWeather(region, h * HOUR_MS);
    out.push({ tempC: w.tempC, mm: w.mm ?? 0, snow: w.condition === "snow" });
  }
  if (made.size > 20) made = new Map();
  made.set(key, out);
  return out;
}

// ---------- Open-Meteo ----------

/** Map an Open-Meteo WMO weather code to a game condition. */
export function wmoToCondition(code: number, tempC: number): Condition {
  if (tempC >= 35) return "heatwave";
  if (code <= 1) return "clear";
  if (code <= 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "storm";
  return "cloudy";
}

class MemoryCache implements WeatherCache {
  private map = new Map<string, string>();
  async get(key: string) {
    return this.map.get(key);
  }
  async put(key: string, value: string) {
    this.map.set(key, value);
  }
}

interface CacheEntry {
  /** When this entry was written (real ms). */
  at: number;
  /** Last good real-world report, if any. */
  report?: WeatherReport;
  /** The hours before it, oldest first. */
  hours?: SkyHour[];
  /** When `report` was fetched. */
  reportAt?: number;
  /** Set when the last fetch failed; we wait `failTtlMs` before trying again. */
  failed?: boolean;
}

export interface OpenMeteoOptions {
  fetch: FetchLike;
  /** How long a fetched report is reused. Default 30 minutes. */
  ttlMs?: number;
  cache?: WeatherCache;
  /** After a failure, how long to serve procedural/stale weather before retrying. Default 5 minutes. */
  failTtlMs?: number;
  /** Request timeout. Default 3 seconds. */
  timeoutMs?: number;
  /** Stale real data is preferred over procedural on failure up to this age. Default 6 hours. */
  maxStaleMs?: number;
  endpoint?: string;
}

export class OpenMeteoWeather {
  private fetch: FetchLike;
  private ttlMs: number;
  private failTtlMs: number;
  private timeoutMs: number;
  private maxStaleMs: number;
  private cache: WeatherCache;
  private endpoint: string;

  constructor(opts: OpenMeteoOptions) {
    this.fetch = opts.fetch;
    this.ttlMs = opts.ttlMs ?? 30 * 60_000;
    this.failTtlMs = opts.failTtlMs ?? 5 * 60_000;
    this.timeoutMs = opts.timeoutMs ?? 3_000;
    this.maxStaleMs = opts.maxStaleMs ?? 6 * HOUR_MS;
    this.cache = opts.cache ?? new MemoryCache();
    this.endpoint = opts.endpoint ?? "https://api.open-meteo.com/v1/forecast";
  }

  /** Current weather for a region. Never throws: falls back to procedural weather. */
  async get(region: string, coords: Coordinates | undefined, realMs: number): Promise<WeatherReport> {
    return (await this.sky(region, coords, realMs)).report;
  }

  /** The weather now and the hours that led up to it. Without real history, there is none to go on. */
  async sky(region: string, coords: Coordinates | undefined, realMs: number): Promise<{ report: WeatherReport; hours?: SkyHour[] }> {
    if (!coords || !Number.isFinite(coords.lat) || !Number.isFinite(coords.lon)) {
      return this.madeUp(region, realMs);
    }
    // Rounded to ~1 km: better cache hits, and no precise positions leave the server.
    const lat = coords.lat.toFixed(2);
    const lon = coords.lon.toFixed(2);
    const key = `wx:${lat},${lon}`;

    let entry: CacheEntry | undefined;
    try {
      const raw = await this.cache.get(key);
      if (raw) entry = JSON.parse(raw) as CacheEntry;
    } catch {
      entry = undefined;
    }
    if (entry) {
      const age = realMs - entry.at;
      if (age >= 0) {
        if (!entry.failed && entry.report && age < this.ttlMs) return { report: entry.report, hours: entry.hours };
        if (entry.failed && age < this.failTtlMs) return this.staleOr(entry, region, realMs);
      }
    }

    try {
      const { report, hours } = await this.fetchReport(lat, lon, realMs);
      await this.safePut(key, { at: realMs, report, hours, reportAt: realMs });
      return { report, hours };
    } catch {
      // Remember the failure so we do not hammer the API (or wait on timeouts) every call.
      const failed: CacheEntry = {
        at: realMs,
        failed: true,
        report: entry?.report,
        hours: entry?.hours,
        reportAt: entry?.report ? (entry.reportAt ?? entry.at) : undefined,
      };
      await this.safePut(key, failed);
      return this.staleOr(failed, region, realMs);
    }
  }

  /** Recent real data if we have it, otherwise procedural. */
  private staleOr(entry: CacheEntry, region: string, realMs: number): { report: WeatherReport; hours?: SkyHour[] } {
    if (entry.report && entry.reportAt !== undefined && realMs - entry.reportAt < this.maxStaleMs) {
      return { report: entry.report, hours: entry.hours };
    }
    return this.madeUp(region, realMs);
  }

  private madeUp(region: string, realMs: number): { report: WeatherReport; hours: SkyHour[] } {
    return { report: proceduralWeather(region, realMs), hours: proceduralHistory(region, realMs) };
  }

  private async safePut(key: string, entry: CacheEntry): Promise<void> {
    try {
      await this.cache.put(key, JSON.stringify(entry));
    } catch {
      // Cache is best-effort.
    }
  }

  private async fetchReport(lat: string, lon: string, realMs: number): Promise<{ report: WeatherReport; hours?: SkyHour[] }> {
    const url =
      `${this.endpoint}?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,weather_code,wind_speed_10m` +
      `&hourly=temperature_2m,precipitation,snowfall&past_days=${HISTORY_DAYS - 1}&forecast_days=1&timeformat=unixtime`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await this.fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(`open-meteo HTTP ${res.status}`);
      const body = (await res.json()) as {
        current?: { temperature_2m?: unknown; weather_code?: unknown; wind_speed_10m?: unknown };
        hourly?: { time?: unknown[]; temperature_2m?: unknown[]; precipitation?: unknown[]; snowfall?: unknown[] };
      };
      const cur = body?.current;
      const tempC = Number(cur?.temperature_2m);
      const code = Number(cur?.weather_code);
      const wind = Number(cur?.wind_speed_10m);
      if (!Number.isFinite(tempC) || !Number.isFinite(code)) throw new Error("open-meteo: bad response");
      const report: WeatherReport = {
        condition: wmoToCondition(code, tempC),
        tempC: Math.round(tempC * 10) / 10,
        windKph: Number.isFinite(wind) ? Math.round(wind) : 0,
        source: "open-meteo",
      };
      const past = body.hourly;
      const hours = past?.time?.flatMap((at, i): SkyHour[] => {
        const temp = past.temperature_2m?.[i];
        if (Number(at) * 1000 > realMs || typeof temp !== "number") return [];
        return [{ tempC: temp, mm: Number(past.precipitation?.[i] ?? 0) || 0, snow: Number(past.snowfall?.[i] ?? 0) > 0 }];
      });
      return { report, hours: hours?.length ? hours : undefined };
    } finally {
      clearTimeout(timer);
    }
  }
}
