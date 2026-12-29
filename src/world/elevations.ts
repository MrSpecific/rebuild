/** Offline terrain samples; no elevation service is called while playing. */
import data from "./elevations.json";
import { elevationKey, type ElevationCache } from "../data/elevation";
import { environmentOf } from "../engine/environment";
import type { AreaDef, Coordinates, EnvironmentProfile, Zone } from "../engine/types";

export const ELEVATIONS: ElevationCache = data as ElevationCache;
const points = Object.entries(ELEVATIONS.points).map(([key, value]) => {
  const [lat, lon] = key.split(",").map(Number);
  return { coords: { lat: lat!, lon: lon! }, ...value };
});

/** Approximate occupied floor heights for authored buildings, not the heightOf() sight bonus.
 * Space Needle observation deck: 520 ft, https://www.spaceneedle.com/about/ .
 * Other floors use a 3 m/storey gameplay estimate; unknown structures remain at ground level.
 */
export function structureHeight(a: AreaDef): number {
  if (a.environment?.heightAboveGroundM !== undefined) return a.environment.heightAboveGroundM;
  if (a.id === "wa_space_needle") return 158.5;
  const floor = /\b(\d+)(?:st|nd|rd|th) floor\b/i.exec(a.name);
  if (floor) return Math.max(0, Number(floor[1]) - (/\babove the\b/i.test(a.name) ? 0 : 1)) * 3;
  const ordinal = /\b(ground|first|second|third|fourth|fifth|sixth) floor\b/i.exec(a.name);
  if (ordinal) return Math.max(0, ["ground", "first", "second", "third", "fourth", "fifth", "sixth"].indexOf(ordinal[1]!.toLowerCase()) - 1) * 3;
  if (/\b(roof|rooftop|roof garden)\b/i.test(a.name) && a.exits.some(x => x.dir === "down")) return 3;
  return 0;
}

/** Runtime additions can use a nearby cached point, explicitly marked as an estimate.
 * New static coordinates must have an exact sample (enforced by the catalog coverage test).
 */
export function terrainElevation(coords: Coordinates): Pick<EnvironmentProfile, "elevationM" | "elevationSource"> | undefined {
  const exact = ELEVATIONS.points[elevationKey(coords)];
  if (exact) return { elevationM: exact.elevationM, elevationSource: { kind: "terrain", dataset: exact.dataset, sample: { ...coords } } };
  let nearest: typeof points[number] | undefined, distance2 = 5 ** 2;
  const longitudeKm = 111.32 * Math.cos(coords.lat * Math.PI / 180);
  for (const point of points) {
    const d2 = ((point.coords.lat - coords.lat) * 111.32) ** 2 + ((point.coords.lon - coords.lon) * longitudeKm) ** 2;
    if (d2 < distance2) { nearest = point; distance2 = d2; }
  }
  return nearest && { elevationM: nearest.elevationM, elevationSource: { kind: "nearby", dataset: nearest.dataset, sample: { ...nearest.coords } } };
}

export function withElevation(a: AreaDef, zone?: Zone): AreaDef {
  const e = environmentOf(a, zone), sampled = a.coords && terrainElevation(a.coords);
  // A coordinate override must not keep a former site's surveyed elevation/provenance.
  const fallback = e.elevationSource && e.elevationSource.kind !== "regional" ? zone?.environment?.elevationM ?? 0 : e.elevationM;
  return { ...a, environment: { ...e,
    ...(sampled || { elevationM: Number.isFinite(fallback) ? fallback : 0, elevationSource: { kind: "regional" as const } }),
    heightAboveGroundM: structureHeight(a),
  } };
}
