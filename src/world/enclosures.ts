/**
 * Rooms whose own words don't make plain what's over your head, or how the light gets in.
 *
 * `within` completes "You're ...". On an outdoor room it also means there's a roof: rain and snow
 * don't fall there, and it's a fair place to sleep. `light` overrides what glazingOf (light.ts)
 * reads from the description. test/shelter.test.ts flags rooms that sound covered and aren't here.
 */
import type { AreaDef } from "../engine/types";

type Enclosure = Pick<AreaDef, "within" | "light" | "dark" | "outdoor">;

export const ENCLOSURES: Record<string, Partial<Enclosure>> = {
  // A roof and no walls.
  bell_tower: { within: "in the bell tower, with louvres all round" },
  under_bridge: { within: "under the bridge" },
  pdx_cupola: { within: "under the cupola's little roof" },
  pdx_skidmore: { within: "under the Burnside Bridge" },
  pdx_burnside_skatepark: { within: "under the Burnside Bridge" },
  pdx_esplanade: { within: "under the freeway" },
  pdx_hollywood: { within: "under the freeway" },
  pdx_providence_park: { within: "in the concourse, under the stands" },
  pdx_keller_behind: { within: "in the hollow behind the falls" },
  pdx_dry_dock: { outdoor: true, within: "at the bottom of the dry dock, under the ship" },
  cv_lookout: { within: "under the lookout's roof" },
  gorge_wy_east_camp: { within: "under the overhang" },
  // Vehicles and boats.
  boxcar: { within: "inside the boxcar", light: "few" },
  i_trailer: { within: "inside the trailer", light: "few" },
  barge_hall: { within: "aboard the barge" },
  pdx_blueback: { within: "inside the submarine" },
  gorge_sternwheeler: { within: "aboard the sternwheeler" },
  // Below ground.
  camp_bunker: { within: "down in the bunker" },
  pump_house: { within: "down in the pump house cellar" },
  crypt: { within: "down in the crypt" },
  pdx_square_vault: { within: "under the square" },
  pdx_tunnels: { within: "down in the tunnels" },
  pdx_lamp_room: { within: "down in a cellar" },
  pdx_max_station: { within: "deep underground" },
  pdx_max_tunnel: { within: "in the tunnel" },
  pdx_pioneer_food_court: { within: "down in the basement", dark: true },
  pdx_chapman_boiler: { within: "down in the boiler room" },
  cv_cellar: { within: "down in the cellar" },
  // Glass.
  pdx_lloyd_center: { light: "skylit" },
  pdx_control_tower: { light: "skylit" },
  pdx_big_pink_top: { light: "skylit" },
  signal_box: { light: "skylit" },
  mall_service_alcove: { light: "few" },
  pdx_brewery_blocks: { light: "windows" },
  pdx_library_hall: { light: "windows" },
};

export function withEnclosures(areas: Map<string, AreaDef>): void {
  for (const [id, e] of Object.entries(ENCLOSURES)) {
    const a = areas.get(id);
    if (a) areas.set(id, { ...a, ...e });
  }
}
