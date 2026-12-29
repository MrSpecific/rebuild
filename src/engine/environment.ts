import type { AreaDef, EnvironmentProfile, Zone } from "./types";

export const DEFAULT_ENVIRONMENT: EnvironmentProfile = {
  terrain: "plains", biome: "temperate_forest", treeCover: 0.15,
  buildingDensity: 0.1, waterCover: 0, elevationM: 0,
};

/** Old areas continue to work; tags supply coarse local hints and authored properties take precedence. */
export function environmentOf(area: AreaDef, zone?: Zone): EnvironmentProfile {
  const tags = new Set(area.tags ?? []);
  const local: Partial<EnvironmentProfile> = {};
  if (tags.has("wild") || tags.has("forest")) Object.assign(local, { treeCover: 0.75, buildingDensity: 0.02 });
  if (tags.has("water")) local.waterCover = 0.3;
  if (!area.outdoor) local.building = { kind: "public", material: "masonry", condition: "damaged", floors: 1 };
  return { ...DEFAULT_ENVIRONMENT, ...zone?.environment, ...local, ...area.environment };
}

export function environmentText(area: AreaDef, zone?: Zone): string {
  const e = environmentOf(area, zone), words = (s: string) => s.replace(/_/g, " ");
  const cover = (n: number) => `${Math.round(n * 100)}%`;
  return `${area.name}: ${words(e.terrain)} terrain, ${words(e.biome)} biome.\n`
    + `Tree cover ${cover(e.treeCover)}; building density ${cover(e.buildingDensity)}; water cover ${cover(e.waterCover)}. Ground elevation about ${Math.round(e.elevationM)} m above sea level${e.elevationSource && (e.elevationSource.kind !== "terrain" || e.elevationSource.dataset === "estimate") ? " (estimated)" : ""}.`
    + (e.heightAboveGroundM ? ` You are about ${Math.round(e.heightAboveGroundM)} m above the ground.` : "")
    + (e.building ? `\nBuilding: ${e.building.condition} ${e.building.material} ${e.building.kind}, ${e.building.floors} floor${e.building.floors === 1 ? "" : "s"}.` : "");
}

export function environmentIssues(e: Partial<EnvironmentProfile> | undefined): string[] {
  if (!e) return [];
  const issues: string[] = [];
  for (const key of ["treeCover", "buildingDensity", "waterCover"] as const) {
    if (e[key] !== undefined && (!Number.isFinite(e[key]) || e[key]! < 0 || e[key]! > 1)) issues.push(`${key} must be between 0 and 1`);
  }
  if (e.elevationM !== undefined && !Number.isFinite(e.elevationM)) issues.push("elevationM must be finite");
  if (e.heightAboveGroundM !== undefined && (!Number.isFinite(e.heightAboveGroundM) || e.heightAboveGroundM < 0)) issues.push("heightAboveGroundM must be finite and nonnegative");
  if (e.building && (!Number.isInteger(e.building.floors) || e.building.floors < 1)) issues.push("building floors must be a positive integer");
  return issues;
}

/** Straight-line coordinates when available; otherwise an undirected route-distance estimate.
 * Locked doors still transmit radio. One-way exits describe travel, not one-way radio propagation.
 */
export function areaDistanceKm(from: AreaDef, to: AreaDef, areas: AreaDef[]): number | undefined {
  if (from.id === to.id) return 0;
  if (from.coords && to.coords && (from.coords.lat !== to.coords.lat || from.coords.lon !== to.coords.lon)) {
    const rad = Math.PI / 180, a = from.coords, b = to.coords;
    const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2
      + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
    return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
  }
  const edges = new Map<string, { to: string; km: number }[]>();
  const add = (id: string, target: string, km: number) => edges.set(id, [...edges.get(id) ?? [], { to: target, km }]);
  for (const a of areas) for (const x of a.exits) {
    const km = x.distanceKm ?? (x.overland ? x.overland.hours * 4 : ["in", "out", "up", "down"].includes(x.dir) ? 0.03 : x.kind === "trail" ? 0.35 : 0.25);
    if (!Number.isFinite(km) || km <= 0) continue;
    add(a.id, x.to, km); add(x.to, a.id, km);
  }
  // Stops have no traversable exits or map nodes. Radio still has a physical route position.
  for (const a of [from, to].filter(a => a.journeyStop)) {
    const stop = a.journeyStop!, origin = areas.find(x => x.id === stop.origin), destination = areas.find(x => x.id === stop.destination);
    if (!origin || !destination || origin.journeyStop || destination.journeyStop) continue;
    const route = areaDistanceKm(origin, destination, areas);
    if (route === undefined) continue;
    const fraction = Math.max(0, Math.min(1, stop.fraction ?? 0.5));
    for (const [id, km] of [[origin.id, route * fraction], [destination.id, route * (1 - fraction)]] as const) { add(a.id, id, km); add(id, a.id, km); }
  }
  const distances = new Map([[from.id, 0]]), visited = new Set<string>();
  while (true) {
    const next = [...distances].filter(([id]) => !visited.has(id)).sort((a, b) => a[1] - b[1])[0];
    if (!next) return undefined;
    const [id, km] = next;
    if (id === to.id) return km;
    visited.add(id);
    for (const edge of edges.get(id) ?? []) if (km + edge.km < (distances.get(edge.to) ?? Infinity)) distances.set(edge.to, km + edge.km);
  }
}
