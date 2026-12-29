// Ways that cross water, and close while it's in flood (src/engine/ground.ts).
//
// Listed here rather than on the exits, so the whole set can be seen at once. Both directions
// close. Where that would cut somebody off from their area's hub, the way that leads back is marked
// `lastWay` and stays passable, so a flood can keep you out of a place but never shut you in one.

import type { AreaDef, Exit, Zone } from "../engine/types";

type Water = NonNullable<Exit["water"]>;

const CROSSINGS: [string, string, Water["kind"], string][] = [
  // Portland's creeks and sloughs
  ["pdx_witch_castle", "pdx_lower_macleay", "stream", "Balch Creek"],
  ["pdx_witch_castle", "pdx_wildwood", "stream", "Balch Creek"],
  ["pdx_vanport", "pdx_columbia_slough", "stream", "the slough"],
  ["pdx_columbia_slough", "pdx_airport", "stream", "the slough"],
  ["pdx_raceway", "pdx_smith_bybee", "stream", "the wetland"],
  // The big rivers: ferries, canoes and the dike road
  ["pdx_waterfront", "pdx_esplanade", "river", "the Willamette"],
  ["pdx_oaks_bottom", "pdx_ross_island", "river", "Holgate Channel"],
  ["pdx_kelley_point", "pdx_houseboats", "river", "the Columbia"],
  ["pdx_sauvie_farms", "pdx_sauvie_lake", "river", "the lake"],
  // Umatilla and the Umatilla River marsh
  ["river_landing", "marsh_jetty", "river", "the river"],
  ["under_bridge", "reeds", "stream", "the marsh"],
  ["marsh_jetty", "drowned_mall", "stream", "the marsh"],
  // The Columbia Gorge
  ["gorge_oneonta", "gorge_oneonta_slot", "stream", "Oneonta Creek"],
  ["gorge_eagle_creek", "gorge_punch_bowl", "stream", "Eagle Creek"],
  ["gorge_sandy_bridge", "gorge_sandy_beach", "river", "the Sandy River"],
  // Cedar Vale
  ["cv_weir", "cv_reservoir", "stream", "the spillway"],
  ["cv_weir", "cv_millpond", "stream", "the millpond"],
];

/** Mark the crossings on these areas. Pairs that no longer exist are skipped (test/ground.test.ts notices). */
export function withCrossings(areas: Map<string, AreaDef>, zones: Zone[]): void {
  const key = (a: string, b: string) => `${a}>${b}`;
  const water = new Map<string, Water>();
  for (const [a, b, kind, name] of CROSSINGS) for (const k of [key(a, b), key(b, a)]) water.set(k, { kind, name });
  // Steps back to a hub with every crossing under water.
  const back = new Map<string, string[]>();
  for (const a of areas.values()) for (const x of a.exits) if (!water.has(key(a.id, x.to)) && !x.opensWhen && !x.hidden) back.set(x.to, [...(back.get(x.to) ?? []), a.id]);
  const spread = (from: string[]) => {
    const seen = new Map(from.map((id) => [id, 0]));
    for (const id of seen.keys()) for (const p of back.get(id) ?? []) if (!seen.has(p)) seen.set(p, seen.get(id)! + 1);
    return seen;
  };
  const dry = spread(zones.map((z) => z.hub));
  // Anywhere cut off gets a way back, outward from what isn't.
  let grew = true;
  while (grew) {
    grew = false;
    for (const [k, w] of water) {
      const [from, to] = k.split(">") as [string, string];
      if (!areas.has(from) || dry.has(from) || !dry.has(to)) continue;
      water.set(k, { ...w, lastWay: true });
      for (const [id, d] of spread([from])) if (!dry.has(id)) dry.set(id, d);
      grew = true;
    }
  }
  for (const [id, a] of areas) {
    if (!a.exits.some((x) => water.has(key(id, x.to)))) continue;
    areas.set(id, { ...a, exits: a.exits.map((x) => (water.has(key(id, x.to)) ? { ...x, water: water.get(key(id, x.to)) } : x)) });
  }
}

export const crossingPairs = CROSSINGS.map(([a, b]) => [a, b] as const);
