/**
 * Landings, the water between them, and where horses, boats and vehicles are to be found. How they
 * work is in src/engine/transport.ts and docs/TRANSPORT.md.
 *
 * - `WATERS`: rooms on a bank, in order along the water. Neighbours on a line are joined for
 *   anyone with a boat, by how far apart they are; so is every ferry crossing in the world. A room
 *   on two lines is where they meet.
 * - `RIDES`: rooms that keep something to ride. When it has gone, another turns up in time.
 *
 * Sauvie Island and the coast keep their own lists in coast/transport.ts.
 *
 * Bonneville Dam cuts the Columbia in two, and there's no portage: the Gorge above it is its own water.
 */
import { passable } from "../engine/transport";
import type { AreaDef, Direction, Exit, RideSpot, Rideable } from "../engine/types";

export interface Water { water: string; stops: string[] }
export interface RidePlace { area: string; ride: Rideable; price?: number; needs?: string[] }

/** Rowing, in kilometres an hour, all the bends included. */
const ROWING = 5;

const WATERS: Water[] = [
  { water: "the Willamette", stops: ["lw_clackamette", "lw_bay_park", "pdx_oaks_park", "pdx_ross_island", "pdx_south_waterfront", "pdx_waterfront", "pdx_swan_island", "pdx_cathedral_park", "pdx_linnton", "pdx_kelley_point"] },
  { water: "the Willamette", stops: ["pdx_waterfront", "pdx_esplanade"] },
  { water: "the Multnomah Channel", stops: ["pdx_linnton", "pdx_sauvie_bridge"] },
  { water: "the Multnomah Channel", stops: ["pdx_sauvie_gilbert", "or_st_helens"] },
  { water: "the Columbia", stops: ["pdx_kelley_point", "pdx_sauvie_reeder"] },
  { water: "the Columbia", stops: ["gorge_rooster_rock", "wa_camas", "pdx_houseboats", "wa_vancouver_waterfront", "pdx_kelley_point", "wa_ridgefield", "or_st_helens", "wa_kalama", "or_rainier", "wa_longview_port"] },
  { water: "the Sandy", stops: ["gorge_sandy_beach", "wa_camas"] },
  { water: "the Columbia", stops: ["gorge_marine_park", "gorge_stevenson", "gorge_hood_waterfront"] },
  { water: "Puget Sound", stops: ["wa_olympia_market", "wa_gig_harbor", "wa_point_defiance", "wa_vashon", "wa_fauntleroy", "wa_colman_dock", "wa_edmonds", "wa_mukilteo", "wa_everett", "wa_coupeville", "wa_la_conner", "wa_anacortes", "wa_fairhaven", "wa_bellingham", "wa_semiahmoo", "wa_blaine"] },
  { water: "Puget Sound", stops: ["wa_point_defiance", "wa_tacoma_port", "wa_vashon"] },
  { water: "the marsh", stops: ["marsh_jetty", "stilt_village"] },
  { water: "the marsh", stops: ["reeds", "marsh_jetty", "drowned_mall"] },
];

const RIDES: RidePlace[] = [
  // Portland
  { area: "pdx_houseboats", ride: "rowboat", price: 35 },
  { area: "pdx_houseboats", ride: "skiff", price: 120 },
  { area: "pdx_ross_island", ride: "canoe" },
  { area: "pdx_cathedral_park", ride: "canoe", needs: ["duct_tape"] },
  { area: "pdx_esplanade", ride: "rowboat" },
  { area: "pdx_raceway", ride: "motorbike", needs: ["pdx_spark_plugs"] },
  { area: "pdx_raceway", ride: "car", needs: ["car_tire", "fan_belt"] },
  { area: "pdx_tank_farm", ride: "pickup", needs: ["car_battery"] },
  { area: "pdx_airport", ride: "van", needs: ["fan_belt", "car_battery"] },
  { area: "pdx_linnton", ride: "pickup", price: 240 },
  { area: "lw_clackamette", ride: "canoe" },
  // The Gorge
  { area: "gorge_corbett", ride: "horse", price: 80 },
  { area: "gorge_fruit_loop", ride: "horse" },
  { area: "gorge_troutdale", ride: "motorbike", needs: ["drive_chain"] },
  { area: "gorge_marine_park", ride: "rowboat" },
  { area: "gorge_rooster_rock", ride: "canoe", needs: ["duct_tape"] },
  // Washington
  { area: "wa_ridgefield", ride: "canoe" },
  { area: "wa_salmon_creek", ride: "car", needs: ["car_battery"] },
  { area: "wa_woodland", ride: "horse" },
  { area: "wa_centralia", ride: "pickup", needs: ["pdx_spark_plugs", "car_tire"] },
  { area: "wa_olympia_market", ride: "rowboat", price: 35 },
  { area: "wa_port_orchard", ride: "skiff", needs: ["pdx_spark_plugs"] },
  { area: "wa_vashon", ride: "canoe" },
  { area: "wa_friday_harbor", ride: "skiff" },
  { area: "wa_seatac", ride: "van", needs: ["fan_belt"] },
  { area: "wa_everett", ride: "car", price: 180 },
  { area: "wa_skagit_flats", ride: "horse" },
  { area: "wa_sumas", ride: "horse", price: 80 },
  // The heartland
  { area: "marsh_jetty", ride: "canoe" },
  { area: "river_landing", ride: "rowboat", price: 35 },
  { area: "fields", ride: "horse" },
  { area: "i_rest_stop", ride: "motorbike", price: 150 },
  { area: "i_offramp", ride: "car", needs: ["car_battery", "pdx_spark_plugs"] },
];

const COMPASS: Direction[] = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];

function between(a: AreaDef, b: AreaDef): { km: number; bearing: number } | undefined {
  if (!a.coords || !b.coords) return undefined;
  const north = (b.coords.lat - a.coords.lat) * 111.2, east = (b.coords.lon - a.coords.lon) * 111.2 * Math.cos((a.coords.lat * Math.PI) / 180);
  return { km: Math.hypot(north, east), bearing: (Math.atan2(east, north) * 180) / Math.PI };
}

/** Rooms and water that aren't there. Must stay empty (test/transport.test.ts). */
export function withTransport(areas: Map<string, AreaDef>, more: { waters?: Water[]; rides?: RidePlace[] } = {}): string[] {
  const lost: string[] = [], joined = new Map<string, Map<string, string>>();
  const join = (a: string, b: string, name: string) => {
    for (const [x, y] of [[a, b], [b, a]] as const) {
      if (!joined.has(x)) joined.set(x, new Map());
      if (!joined.get(x)!.has(y)) joined.get(x)!.set(y, name);
    }
  };
  for (const { water, stops } of [...WATERS, ...(more.waters ?? [])]) {
    const known = stops.filter((id) => areas.get(id)?.outdoor || (lost.push(id), false));
    known.slice(1).forEach((id, i) => join(known[i]!, id, water));
  }
  // Wherever a ferry goes, a boat can.
  for (const a of areas.values()) for (const x of a.exits) if (x.kind === "boat" && a.outdoor && areas.get(x.to)?.outdoor) join(a.id, x.to, x.water?.name ?? "the water");

  for (const [id, to] of joined) {
    const a = areas.get(id)!, taken = new Set<Direction>();
    const ways = [...to].map(([other, name]) => ({ other, name, far: between(a, areas.get(other)!), ferry: a.exits.find((x) => x.to === other && x.kind === "boat") }));
    // Ferries keep the direction people know them by; the rest take the nearest one free.
    ways.sort((p, q) => Number(!!q.ferry) - Number(!!p.ferry));
    const water: Exit[] = [];
    for (const w of ways) {
      const land = a.exits.find((x) => x.to === w.other);
      const heading = w.far?.bearing ?? COMPASS.indexOf(land?.dir ?? "south") * 45;
      const off = (d: Direction) => Math.abs(((COMPASS.indexOf(d) * 45 - heading + 540) % 360) - 180);
      const dir = w.ferry && COMPASS.includes(w.ferry.dir) && !taken.has(w.ferry.dir) ? w.ferry.dir : COMPASS.filter((d) => !taken.has(d)).sort((p, q) => off(p) - off(q))[0];
      if (!dir) { lost.push(`${id} ~ ${w.other}`); continue; }
      taken.add(dir);
      const hours = Math.round(((w.far?.km ?? 1) / ROWING) * 4) / 4;
      water.push({ dir, to: w.other, kind: "boat", afloat: true, desc: `along ${w.name}`, ...(hours >= 0.25 ? { overland: { hours } } : {}) });
    }
    areas.set(id, { ...a, water });
  }

  for (const { area, ...spot } of [...RIDES, ...(more.rides ?? [])]) {
    const a = areas.get(area);
    // Nothing starts out somewhere it could never leave.
    if (!a || ![...a.exits, ...(a.water ?? [])].some((x) => passable(spot.ride, a, x, areas.get(x.to)))) { lost.push(`${area}: ${spot.ride}`); continue; }
    areas.set(area, { ...a, rides: [...(a.rides ?? []), spot satisfies RideSpot] });
  }
  return lost;
}
