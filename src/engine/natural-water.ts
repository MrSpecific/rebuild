import type { AreaDef } from "./types";

/** Small amounts of untreated water can be gathered in suitable natural terrain.
 * This does not create a permanent stream, a clean tap, or a fishing/swimming spot. */
export function canForageWater(a: AreaDef): boolean {
  if (!a.outdoor || a.finds?.resources && !a.finds.resources.water?.length) return false;
  const tags = new Set(a.tags ?? []), env = a.environment;
  if (tags.has("water")) return true;
  if (["dry", "arid", "desert"].some(tag => tags.has(tag)) || env?.biome === "arid" || env?.biome === "alpine"
    || env?.terrain === "coast" || env?.terrain === "underground") return false;
  return tags.has("wild") || tags.has("forest") || tags.has("wetland") || env?.terrain === "wetlands"
    || (env?.treeCover ?? 0) >= 0.5 && (env?.buildingDensity ?? 0) < 0.3;
}

/** Shared by search availability and NPC directions; authored resource lists take precedence. */
export function searchableWater(a: AreaDef): boolean {
  return a.finds?.resources ? !!a.finds.resources.water?.length : !!a.tags?.includes("water") || canForageWater(a);
}
