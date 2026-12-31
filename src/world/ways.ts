// More ways through: second ways in and out of places that only had one, so a player who walks in
// somewhere can usually walk on rather than back the way they came. Real routes where the place is
// real (a road, a trail, a boat across a channel), and plain sense in the made-up towns.
//
// Each entry adds a way both ways, at assembly, after every region is built, and only adds: a way
// that is already there, or a direction already taken at either end, is a mistake in this table
// (test/ways-through.test.ts checks every entry lands).

import { withForks } from "../engine/forks";
import type { AreaDef, Exit } from "../engine/types";

type Way = Omit<Exit, "to" | "dir" | "desc">;
/** [from, dir, to, back dir, desc there, desc back, what kind of way] */
export type WayLink = [string, Exit["dir"], string, Exit["dir"], string, string, Way?];

const road: Way = { kind: "road" };
const trail: Way = { kind: "trail" };
const boat: Way = { kind: "boat" };
/** A long way, in hours; on foot it's a road unless said otherwise. */
const long = (hours: number, kind: Exit["kind"] = "overland"): Way => ({ kind, overland: { hours } });

export const MORE_WAYS: WayLink[] = [
  // ---- Echo (zone oldtown) ----
  ["pharmacy", "west", "pump_yard", "east", "out the pharmacy's back door into the pump yard", "through the back door of the pharmacy", road],
  ["school_yard", "southeast", "pharmacy", "northwest", "through the hole in the schoolyard fence to the back of the pharmacy", "across the back lot to the school yard", trail],
  ["church", "northeast", "pump_yard", "southwest", "out through the churchyard gate to the pump yard", "through the churchyard gate", road],
  ["warehouse", "northwest", "i_onramp", "southeast", "out the loading dock and up the embankment to the on-ramp", "down the embankment to the warehouse loading dock", trail],
  ["warehouse", "south", "water_tower", "north", "along the drainage ditch to the water tower", "along the drainage ditch to the warehouse yard", trail],
  // ---- Umatilla, I-84 and the Umatilla River marsh ----
  ["fish_market", "northwest", "under_bridge", "southeast", "along the mudbank to the shadows under the bridge", "along the mudbank to the fish market", trail],
  ["i_truck_wreck", "north", "i_offramp", "southeast", "on up the far carriageway of I-82, over the river to the Plymouth off-ramp", "back down the far carriageway of I-82 to the jack-knifed truck", long(5.25)],
  ["stilt_village", "southwest", "reeds", "east", "by punt through the channels to the reeds", "by punt through the channels to the stilt village", boat],
  ["drowned_mall", "northeast", "river_landing", "southwest", "by punt up the flooded channel to the river landing", "by punt down the flooded channel to the drowned mall", boat],
  // ---- Portland ----
  ["pdx_japanese_garden", "southwest", "pdx_hoyt", "east", "out the back gate and through the trees to the arboretum", "through the trees to the Japanese Garden's back gate", trail],
  ["pdx_ross_island", "north", "pdx_south_waterfront", "south", "paddling across the channel to the South Waterfront", "paddling across the channel to Ross Island", boat],
  ["pdx_kelley_point", "east", "pdx_smith_bybee", "north", "along the Columbia's shore trail to the wetlands", "along the shore trail to Kelley Point", long(1, "trail")],
  ["pdx_sauvie_farms", "east", "pdx_kelley_point", "west", "by boat across the mouth of the Willamette to Kelley Point", "by boat across the river mouth to Sauvie Island", boat],
  ["pdx_sauvie_lake", "southwest", "pdx_sauvie_bridge", "northwest", "down Reeder Road along the Multnomah Channel to the bridge", "up Reeder Road along the channel to Sturgeon Lake", long(2)],
  ["pdx_st_johns_town", "east", "pdx_kenton", "west", "along N Lombard to Kenton", "along N Lombard to St. Johns", long(1)],
  ["pdx_tank_farm", "northwest", "pdx_st_johns_bridge", "southeast", "up the ramp onto the St. Johns Bridge", "down the west ramp to the tank farm", road],
  ["pdx_tryon_creek", "northeast", "pdx_sellwood_bridge", "southwest", "down the creek to the river and along it to the Sellwood Bridge", "along the river and up Tryon Creek", long(1, "trail")],
  ["pdx_airport", "southeast", "pdx_grotto", "north", "down 82nd Avenue past the old airport hotels to the Grotto", "up 82nd Avenue to the airport", long(1)],
  ["pdx_mt_tabor", "northwest", "pdx_x_e_50th_salmon", "east", "down the west slope and along Salmon Street to 50th", "east along Salmon Street to Mount Tabor", road],
  ["pdx_reed_canyon", "north", "pdx_x_e_37th_clinton", "south", "up out of the canyon and north through Eastmoreland to Clinton Street", "south through Eastmoreland to the Reed canyon", road],
  ["pdx_kenton", "south", "pdx_x_n_interstate_killingsworth", "north", "down Interstate Avenue to Killingsworth", "up Interstate Avenue to Kenton", road],
];

/** Add MORE_WAYS to the world's rooms; returns the entries that couldn't be added. */
export function withMoreWays(get: (id: string) => { exits: Exit[] } | undefined, set: (id: string, exits: Exit[]) => void, ways: WayLink[] = MORE_WAYS): WayLink[] {
  const failed: WayLink[] = [];
  for (const w of ways) {
    const [from, dir, to, back, desc, descBack, how] = w;
    const a = get(from), b = get(to);
    if (!a || !b || a.exits.some((x) => x.dir === dir || x.to === to) || b.exits.some((x) => x.dir === back || x.to === from)) { failed.push(w); continue; }
    set(from, [...a.exits, { dir, to, desc, ...how }]);
    set(to, [...b.exits, { dir: back, to: from, desc: descBack, ...how }]);
  }
  return failed;
}

/** A way a player can always take: not hidden, not timed, not needing a key or a crowd, and there and back. */
function always(x: Exit): boolean {
  return !x.tide && !x.hidden && !x.requires && !x.opensWhen && !x.needsPeople;
}

/** A lookout or a cellar: a room you only reach by going up or down from another. */
export function isPerch(a: AreaDef): boolean {
  return a.exits.length > 0 && a.exits.every((x) => x.dir === "up" || x.dir === "down");
}

export interface WayReport {
  /** Rooms with at most one other room you can always walk to and back. */
  deadEnds: string[];
  /** Rooms outside any loop: the only way on is the way you came. */
  offLoop: Set<string>;
}

/**
 * Where a player runs out of ways on: dead ends, and rooms that hang off the world by a single
 * thread (bridges in the graph of always-open, two-way ways).
 */
export function wayReport(areas: AreaDef[], get: (id: string) => AreaDef | undefined): WayReport {
  const nb = new Map<string, Set<string>>(areas.map((a) => [a.id, new Set<string>()]));
  for (const a of areas) for (const x of withForks(a.exits)) {
    const b = always(x) ? get(x.to) : undefined;
    if (b && nb.has(b.id) && withForks(b.exits).some((y) => y.to === a.id && always(y))) { nb.get(a.id)!.add(b.id); nb.get(b.id)!.add(a.id); }
  }
  // Bridges (Tarjan, iteratively), then what's left joined without them.
  const index = new Map<string, number>(), low = new Map<string, number>();
  const bridge = new Set<string>();
  let n = 0;
  for (const root of nb.keys()) {
    if (index.has(root)) continue;
    index.set(root, n); low.set(root, n++);
    const stack: [string, string | undefined, string[]][] = [[root, undefined, [...nb.get(root)!]]];
    while (stack.length) {
      const [v, parent, todo] = stack[stack.length - 1]!;
      const w = todo.pop();
      if (w !== undefined) {
        if (w === parent) continue;
        if (!index.has(w)) { index.set(w, n); low.set(w, n++); stack.push([w, v, [...nb.get(w)!]]); }
        else low.set(v, Math.min(low.get(v)!, index.get(w)!));
        continue;
      }
      stack.pop();
      if (parent === undefined) continue;
      low.set(parent, Math.min(low.get(parent)!, low.get(v)!));
      if (low.get(v)! > index.get(parent)!) bridge.add(`${parent}|${v}`).add(`${v}|${parent}`);
    }
  }
  const group = new Map<string, string[]>();
  for (const root of nb.keys()) {
    if (group.has(root)) continue;
    const members = [root], todo = [root];
    group.set(root, members);
    while (todo.length) {
      const v = todo.pop()!;
      for (const w of nb.get(v)!) if (!bridge.has(`${v}|${w}`) && !group.has(w)) { group.set(w, members); members.push(w); todo.push(w); }
    }
  }
  return {
    deadEnds: [...nb].filter(([, s]) => s.size <= 1).map(([id]) => id),
    offLoop: new Set([...group].filter(([, m]) => m.length < 4).map(([id]) => id)),
  };
}
