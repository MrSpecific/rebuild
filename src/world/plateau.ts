// The Columbia Plateau: where the old heartland rooms really are.
//
// The heartland was drawn without a map. It now sits on the real ground east of The Dalles, along I-84
// and the Columbia: Echo (zone oldtown), I-84 from Echo to the Stanfield truck stop
// (interstate), Umatilla and Plymouth across the river (riverside), the flooded Umatilla River bottoms
// (marsh), Reedbank Reach below McNary Dam, the Bramble Hollow orchard co-op at Hermiston, Pilot Rock
// in the Blue Mountain foothills (cedar_vale), and the caravan road through Biggs, Arlington and
// Boardman. Room and zone ids never changed, so nobody standing anywhere was moved.
//
// Rooms set out on a grid (`pos`, or laid out from their exits) keep that shape around one real
// point per zone; the rest are placed one by one. Rooms through a door or up a ladder share the
// point of the room outside. Coordinates are approximate, to a hundred metres or so.

import type { AreaDef, Coordinates } from "../engine/types";
import { layoutZone } from "./map";

/** A zone laid out from its grid around one real point: its hub, and metres per grid step. */
const GRID: Record<string, { hub: string; at: [number, number]; stepM: number }> = {
  oldtown: { hub: "camp_square", at: [45.7426, -119.1955], stepM: 110 },
  cedar_vale: { hub: "cv_square", at: [45.4835, -118.8375], stepM: 110 },
  bramble_hollow: { hub: "bh_market", at: [45.8405, -119.285], stepM: 110 },
  reedbank: { hub: "rb_causeway", at: [45.9248, -119.318], stepM: 110 },
};

/** Rooms placed one by one. */
export const PLATEAU_COORDS: Record<string, [number, number]> = {
  // I-84 and the depot
  i_onramp: [45.749, -119.19],
  i_rest_stop: [45.786, -119.226],
  i_motel: [45.786, -119.2285],
  i_truck_wreck: [45.7865, -119.2215],
  i_offramp: [45.94, -119.36],
  i_column: [45.948, -119.345],
  i_depot_gate: [45.7515, -119.1985],
  // The caravan road
  long_road_west: [45.662, -120.836],
  long_road_pass: [45.719, -120.201],
  long_road_east: [45.84, -119.7],
  long_road_ridge: [45.955, -120.5],
  long_road_lepage: [45.721, -120.653],
  long_road_roosevelt: [45.737, -120.212],
  // Umatilla, and Plymouth over the river
  river_landing: [45.926, -119.338],
  old_bridge: [45.9285, -119.3365],
  under_bridge: [45.9265, -119.3355],
  fish_market: [45.926, -119.33],
  rail_yard: [45.9425, -119.334],
  siding: [45.943, -119.322],
  // The Umatilla River bottoms
  marsh_jetty: [45.912, -119.34],
  stilt_village: [45.912, -119.334],
  reeds: [45.905, -119.343],
  drowned_mall: [45.9125, -119.347],
  // Pilot Rock: the ridge east of town really is higher than the square (579 m to 524 m).
  cv_lookout: [45.4722, -118.8072],
  cv_switchbacks: [45.4765, -118.818],
};

/** The zones of the plateau. */
export const PLATEAU_ZONES = ["oldtown", "interstate", "riverside", "marsh", "reedbank", "bramble_hollow", "cedar_vale"];

const INNER = new Set(["in", "out", "up", "down"]);

/** Give every plateau room its real place. Rooms that already have coordinates keep them. */
export function withPlateauCoords(areas: Map<string, AreaDef>): void {
  const set = (id: string, c: Coordinates) => {
    const a = areas.get(id);
    if (a && !a.coords) areas.set(id, { ...a, coords: c });
  };
  for (const [id, [lat, lon]] of Object.entries(PLATEAU_COORDS)) set(id, { lat, lon });
  for (const [zone, g] of Object.entries(GRID)) {
    const rooms = [...areas.values()].filter((a) => a.zone === zone);
    const pos = layoutZone(rooms, g.hub);
    const hub = pos[g.hub] ?? { x: 0, y: 0 };
    const mPerLon = 111_320 * Math.cos((g.at[0] * Math.PI) / 180);
    for (const a of rooms) {
      const p = pos[a.id];
      if (!p) continue;
      set(a.id, { lat: g.at[0] - ((p.y - hub.y) * g.stepM) / 110_540, lon: g.at[1] + ((p.x - hub.x) * g.stepM) / mPerLon });
    }
  }
  // Inside, upstairs and underneath: the point of the room you came in from.
  for (let grew = true; grew; ) {
    grew = false;
    for (const a of areas.values()) {
      if (a.coords || !PLATEAU_ZONES.includes(a.zone ?? "")) continue;
      const from = a.exits.map((x) => (INNER.has(x.dir) || x.kind === "door" ? areas.get(x.to) : undefined)).find((b) => b?.coords);
      if (from) {
        set(a.id, from.coords!);
        grew = true;
      }
    }
  }
}
