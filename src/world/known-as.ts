/**
 * What people call places, beyond the name on the sign, and the gazetteer the engine listens with
 * (src/engine/hearsay.ts): when someone says one of these, the place goes on the listener's map.
 * Capitals count, so leave out anything that also means something ordinary ("the bridge").
 */
import type { NamedPlace } from "../engine/hearsay";
import type { AreaDef, Zone } from "../engine/types";
import { allPlaces } from "./atlas";

/** By the id of any room in the place. */
export const KNOWN_AS: Record<string, string[]> = {
  wa_westport_light: ["Westport Light", "Westport Light Trail"],
  wa_twin_harbors: ["Twin Harbors"],
  wa_grayland_beach: ["Grayland Beach", "Grayland"],
  wa_tokeland_marina: ["Tokeland", "Tokeland Marina"],
  wa_bruceport_park: ["Bruceport", "Bruceport Park"],
  wa_bay_center: ["Bay Center", "Bay Center Marina"],
  wa_robert_bush_park: ["Robert Bush Park", "Ray Spurrell Boardwalk"],
  pdx_pioneer_square: ["Pioneer Square"],
  pdx_powells: ["Powell's"],
  pdx_skidmore: ["Skidmore Fountain", "Skidmore Market", "Skidmore", "Shanghai Tunnels"],
  pdx_lan_su: ["Lan Su Garden", "Lan Su"],
  pdx_waterfront: ["Waterfront Park"],
  pdx_park_blocks: ["Park Blocks"],
  pdx_steel_bridge: ["Steel Bridge"],
  pdx_tanner_springs: ["Tanner Springs"],
  pdx_hawthorne_bridge: ["Hawthorne Bridge"],
  pdx_omsi: ["OMSI"],
  pdx_blueback: ["Blueback"],
  pdx_esplanade: ["Esplanade"],
  pdx_tilikum: ["Tilikum"],
  pdx_ohsu: ["Marquam Hill"],
  pdx_mt_tabor: ["Mount Tabor", "Mt Tabor"],
  pdx_rose_garden: ["Rose Garden", "Test Garden"],
  pdx_zoo: ["Oregon Zoo"],
  pdx_max_tunnel: ["Robertson Tunnel"],
  pdx_pittock: ["Pittock"],
  pdx_wildwood: ["Wildwood Trail", "Wildwood", "Forest Park"],
  pdx_witch_castle: ["Witch's Castle"],
  pdx_springwater: ["Springwater Corridor", "Springwater"],
  pdx_oaks_bottom: ["Oaks Bottom"],
  pdx_oaks_park: ["Oaks Park"],
  pdx_antique_row: ["Antique Row"],
  pdx_overlook: ["Overlook"],
  pdx_fremont_bridge: ["Fremont Bridge"],
  pdx_swan_island: ["Swan Island"],
  pdx_st_johns_bridge: ["St. Johns Bridge"],
  pdx_st_johns_town: ["St. Johns"],
  pdx_ladds: ["Ladd's"],
  pdx_laurelhurst: ["Laurelhurst"],
  pdx_crystal_springs: ["Crystal Springs"],
  pdx_reed_canyon: ["Reed College", "Reed Canyon"],
  pdx_lower_macleay: ["Macleay Park", "Macleay"],
  pdx_houseboats: ["Floating Homes"],
  pdx_vanport: ["Vanport"],
  pdx_airport: ["PDX"],
  pdx_multnomah_village: ["Multnomah Village"],
  pdx_hollywood: ["Hollywood District", "Hollywood"],
  pdx_sauvie_farms: ["Sauvie Farms", "Sauvie Island", "Sauvie"],
  pdx_raceway: ["International Raceway"],
  pdx_smith_bybee: ["Smith and Bybee", "Bybee"],
  pdx_library_steps: ["Central Library"],
  pdx_keller_fountain: ["Keller Fountain"],
  pdx_koin_tower: ["KOIN Tower", "KOIN"],
  pdx_colonel_summers: ["Colonel Summers"],
  pdx_chapman_school: ["Chapman School", "Wallace Park", "Chapman"],
  gorge_sandy_bridge: ["Sandy River bridge"],
  gorge_crown_point: ["Crown Point", "Vista House"],
  gorge_multnomah: ["Multnomah Falls"],
  gorge_multnomah_lodge: ["Benson Bridge"],
  gorge_oneonta: ["Oneonta"],
  gorge_horsetail: ["Horsetail"],
  gorge_wahkeena: ["Wahkeena"],
  gorge_latourell: ["Latourell"],
  gorge_dodson: ["Dodson"],
  gorge_bonneville: ["Bonneville"],
  gorge_bridge_of_gods: ["Bridge of the Gods"],
  gorge_stevenson: ["Stevenson"],
  gorge_fruit_loop: ["Hood River orchards"],
  i_rest_stop: ["Mile 40"],
  drowned_mall: ["Drowned Mall"],
  cv_square: ["Cedar Vale"],
  wa_hyak: ["Hyak"],
  wa_lake_easton: ["Lake Easton"],
  wa_keechelus_shore: ["Keechelus Lake"],
  wa_wellington: ["Wellington", "Iron Goat Trail"],
  wa_skykomish_depot: ["Skykomish Depot"],
  wa_thorp_mill: ["Thorp Mill"],
  wa_umtanum: ["Umtanum"],
  wa_leavenworth_waterfront: ["Leavenworth's Waterfront Park"],
  or_dayton_square: ["Dayton's Courthouse Square"],
  or_lafayette_locks: ["Lafayette Locks"],
  or_erratic_rock: ["Erratic Rock"],
  or_maud_williamson: ["Maud Williamson"],
  bc_craigdarroch: ["Craigdarroch Castle"],
  bc_fisgard: ["Fisgard"],
  bc_goldstream: ["Goldstream Park"],
};

/** Every place there is, with everything it's called. */
export function gazetteer(getArea: (id: string) => AreaDef | undefined, zones: Zone[]): NamedPlace[] {
  const region = new Map(zones.map((z) => [z.id, z.region ?? z.id]));
  return allPlaces().map((p) => {
    const rooms = p.rooms.flatMap((id) => getArea(id) ?? []);
    return {
      id: p.rooms[0]!,
      rooms: p.rooms,
      name: p.name,
      region: region.get(p.zone) ?? p.zone,
      names: [p.name, ...rooms.map((r) => r.name), ...p.rooms.flatMap((id) => KNOWN_AS[id] ?? [])],
      minor: p.id.includes("_x_") || undefined,
    };
  });
}
