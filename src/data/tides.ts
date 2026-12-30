import type { FetchLike } from "./weather";

/** Regional reference stations, not surveys of the fictional crossings. Heights are metres MLLW. */
export const TIDE_STATIONS: Record<string, { name: string; phase: number }> = {
  "9439040": { name: "Astoria", phase: 1.1 },
  "9437540": { name: "Garibaldi", phase: 0.7 },
  "9435380": { name: "South Beach, Newport", phase: 0.4 },
  "9432780": { name: "Charleston", phase: 0.2 },
  "9431647": { name: "Port Orford", phase: 0 },
};
export interface TidePoint { at: number; metres: number }
export interface TideTable { station: string; fetchedAt: number; points: TidePoint[] }
const HOUR = 3_600_000;
export const TIDE_REFRESH_MS = 10 * 60_000;

/** Never extrapolate a forecast, bridge a gap, or confuse metres MLLW with land elevation. */
export function predictedHeight(table: TideTable | undefined, station: string, at: number): number | undefined {
  if (!table || table.station !== station) return undefined;
  const i = table.points.findIndex(p => p.at >= at);
  if (i < 0) return undefined;
  const b = table.points[i]!;
  if (b.at === at) return b.metres;
  const a = table.points[i - 1];
  if (!a || b.at - a.at > 7 * 60_000) return undefined;
  return a.metres + (b.metres - a.metres) * (at - a.at) / (b.at - a.at);
}

/** Offline game simulation only; stable across players, process restarts and game time scales. */
export function simulatedHeight(station: string, at: number): number {
  const hours = at / HOUR, phase = TIDE_STATIONS[station]?.phase ?? 0;
  return 1.35 + (1.15 + 0.25 * Math.cos(hours * Math.PI * 2 / (24 * 14.77))) * Math.cos(hours * Math.PI * 2 / 12.42 + phase)
    + 0.15 * Math.cos(hours * Math.PI * 2 / 24.84 + phase);
}

/** Five bounded station caches, resolved values only. No work during Worker startup. */
export class NoaaTides {
  private tables = new Map<string, TideTable>();
  private retryAt = new Map<string, number>();
  constructor(private fetcher: FetchLike) {}

  async table(station: string, now: number): Promise<TideTable | undefined> {
    if (!TIDE_STATIONS[station]) return undefined;
    const cached = this.tables.get(station);
    const covers = (t: TideTable | undefined) => predictedHeight(t, station, now) !== undefined && predictedHeight(t, station, now + 24 * HOUR) !== undefined;
    if ((covers(cached) && now - cached!.fetchedAt < 6 * HOUR) || now < (this.retryAt.get(station) ?? 0)) return cached;
    this.retryAt.set(station, now + TIDE_REFRESH_MS);
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 3_000);
    try {
      const date = (ms: number) => new Date(ms).toISOString().slice(0, 10).replaceAll("-", "");
      const params = new URLSearchParams({ product: "predictions", application: "rebuild", station, datum: "MLLW", units: "metric", time_zone: "gmt", interval: "6", format: "json", begin_date: date(now), end_date: date(now + 2 * 24 * HOUR) });
      const res = await this.fetcher(`https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?${params}`, { signal: controller.signal });
      if (!res.ok) return cached;
      const body = await res.json() as { predictions?: unknown };
      if (!Array.isArray(body?.predictions) || body.predictions.length > 800) return cached;
      const points: TidePoint[] = [];
      for (const raw of body.predictions) {
        if (!raw || typeof raw.t !== "string" || !/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(raw.t) || typeof raw.v !== "string" || !/^-?\d+(?:\.\d+)?$/.test(raw.v)) return cached;
        const at = Date.parse(raw.t.replace(" ", "T") + ":00Z"), metres = Number(raw.v);
        if (!Number.isFinite(at) || !Number.isFinite(metres) || Math.abs(metres) > 15 || points.length && at - points[points.length - 1]!.at !== 360_000) return cached;
        points.push({ at, metres });
      }
      const table = { station, fetchedAt: now, points };
      if (!covers(table)) return cached;
      this.tables.set(station, table);
      return table;
    } catch { return cached; }
    finally { clearTimeout(timeout); }
  }
}
