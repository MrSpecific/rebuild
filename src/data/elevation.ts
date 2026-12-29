import type { Coordinates } from "../engine/types";

export const ELEVATION_ENDPOINT = "https://api.opentopodata.org/v1/ned10m,srtm90m";
/** "estimate": a hand estimate standing in until the next import replaces it (see docs/ELEVATIONS.md). */
export interface ElevationSample { elevationM: number; dataset: "ned10m" | "srtm90m" | "estimate" }
export interface ElevationCache {
  source: string;
  updatedAt: string;
  points: Record<string, ElevationSample>;
}

/** Six decimals preserve map coordinates to roughly a tenth of a metre. */
export function elevationKey(c: Coordinates): string { return `${c.lat.toFixed(6)},${c.lon.toFixed(6)}`; }

/** Never turn missing data into sea level, or attach a response to the wrong place. */
export function parseElevations(raw: unknown, coords: Coordinates[]): Record<string, ElevationSample> {
  const data = raw as { status?: string; results?: { elevation?: number | null; dataset?: string; location?: { lat: number; lng: number } }[] } | null;
  if (data?.status !== "OK" || !Array.isArray(data.results) || data.results.length !== coords.length) throw new Error("Invalid elevation response or result count");
  const points: Record<string, ElevationSample> = {};
  data.results.forEach((r, i) => {
    const key = elevationKey(coords[i]!);
    if (!r.location || elevationKey({ lat: r.location.lat, lon: r.location.lng }) !== key
      || typeof r.elevation !== "number" || !Number.isFinite(r.elevation)
      || (r.dataset !== "ned10m" && r.dataset !== "srtm90m")) throw new Error(`Missing or mismatched elevation at ${key}`);
    points[key] = { elevationM: Math.round(r.elevation), dataset: r.dataset };
  });
  return points;
}
