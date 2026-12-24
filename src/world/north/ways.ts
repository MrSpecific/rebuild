// Washington: the ways between the rooms in rooms.ts, and the ways in from Portland and the Gorge.
//
// Every way is two-way. Compass ways take the direction nearest the real bearing that's free at
// both ends; long ones become overland walks of hours by distance, and boats take hours too. Most
// towns have two ways on (I-5 and an old highway, a road and a ferry, a trail and the rails), so
// walking north is a web, not a corridor.

import { bearing, distanceM } from "../../data/places";
import type { AreaDef, Direction, Exit } from "../../engine/types";

const COMPASS: Direction[] = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
const OPP: Record<Direction, Direction> = {
  north: "south", south: "north", east: "west", west: "east", northeast: "southwest", southwest: "northeast", northwest: "southeast", southeast: "northwest",
  up: "down", down: "up", in: "out", out: "in",
};
const off = (deg: number, d: Direction) => Math.abs(((deg - COMPASS.indexOf(d) * 45 + 540) % 360) - 180);

/** Walking pace on a long road, and a boat's, in km an hour. */
const WALK_KMH = 4.5, BOAT_KMH = 10;
/** Shorter than this is a plain step, not an overland walk. */
const LONG_M = 3000;

export interface NorthWay {
  a: string;
  b: string;
  /** a to b, and b to a. */
  there: string;
  back: string;
  kind?: Exit["kind"];
  /** Fixed directions (needed for in/out/up/down); otherwise chosen by bearing. */
  dir?: Direction;
  /** Hours, when the distance would give the wrong answer (a winding road, a mountain). */
  hours?: number;
  extra?: Partial<Exit>;
}

const w = (a: string, b: string, there: string, back: string, more: Partial<NorthWay> = {}): NorthWay => ({ a, b, there, back, ...more });
const boat = { kind: "boat" as const };
const trail = { kind: "trail" as const };
const door = (a: string, b: string, there: string, back: string): NorthWay => w(a, b, there, back, { dir: "in", kind: "door" });
const stair = (a: string, b: string, there: string, back: string): NorthWay => w(a, b, there, back, { dir: "up" });

export const NORTH_WAYS: NorthWay[] = [
  // ---- Vancouver and Clark County ----
  w("wa_vancouver_waterfront", "wa_vancouver_downtown", "up Columbia Street into downtown", "down to the waterfront"),
  w("wa_vancouver_waterfront", "wa_fort_vancouver", "east along the river to the fort", "west along the river to the waterfront"),
  door("wa_fort_vancouver", "wa_chief_factors_house", "into the Chief Factor's house", "out onto the veranda"),
  w("wa_fort_vancouver", "wa_officers_row", "up the slope to Officers Row", "down the slope to the stockade"),
  w("wa_vancouver_downtown", "wa_officers_row", "along Evergreen Boulevard to Officers Row", "along Evergreen Boulevard to the park"),
  w("wa_vancouver_downtown", "wa_salmon_creek", "north up I-5 to Salmon Creek", "south down I-5 into Vancouver"),
  w("wa_officers_row", "wa_glenn_jackson", "east on Highway 14 to the I-205 bridge", "west on Highway 14 to Officers Row"),
  w("wa_glenn_jackson", "wa_salmon_creek", "north up I-205 to Salmon Creek", "south down I-205 to the bridge"),
  w("wa_glenn_jackson", "wa_camas", "east on Highway 14 to Camas", "west on Highway 14 to the I-205 bridge"),
  w("wa_camas", "wa_cape_horn", "east up Highway 14 to the cliffs at Cape Horn", "west down Highway 14 to Camas"),
  w("wa_salmon_creek", "wa_ridgefield", "north through the farms to Ridgefield", "south through the farms to Salmon Creek"),
  w("wa_salmon_creek", "wa_woodland", "north up I-5 to Woodland", "south down I-5 to Salmon Creek"),
  w("wa_ridgefield", "wa_woodland", "north along the river road to Woodland", "south along the river road to Ridgefield"),
  // ---- Longview and Mount St. Helens ----
  w("wa_woodland", "wa_kalama", "north up I-5 along the river to Kalama", "south down I-5 to Woodland"),
  w("wa_woodland", "wa_cougar", "east up the Lewis River road toward the mountain, to Cougar", "west down the Lewis River road to Woodland", { hours: 8 }),
  w("wa_kalama", "wa_kelso", "north up I-5 to Kelso", "south down I-5 to Kalama"),
  w("wa_kelso", "wa_longview", "across the Cowlitz into Longview", "across the Cowlitz to Kelso"),
  w("wa_longview", "wa_longview_port", "down to the mills along the river", "up into the town"),
  w("wa_longview_port", "wa_lewis_clark_bridge", "up onto the Lewis and Clark Bridge", "down off the bridge to the mills"),
  w("wa_lewis_clark_bridge", "or_rainier", "across into Oregon and down into Rainier", "up onto the bridge to Washington"),
  w("or_rainier", "or_st_helens", "south down Highway 30 along the river to St. Helens", "north up Highway 30 to Rainier"),
  w("wa_kelso", "wa_castle_rock", "north up I-5 to Castle Rock", "south down I-5 to Kelso"),
  w("wa_castle_rock", "wa_silver_lake", "east on the Spirit Lake Highway to Silver Lake", "west to Castle Rock and I-5"),
  w("wa_silver_lake", "wa_coldwater_lake", "up the Spirit Lake Highway, into the blast zone, to Coldwater Lake", "down the long highway to Silver Lake", { hours: 8 }),
  w("wa_coldwater_lake", "wa_johnston_ridge", "up the trail to Johnston Ridge", "down the trail to Coldwater Lake", trail),
  w("wa_johnston_ridge", "wa_cougar", "south round the mountain on the Loowit trail, across the ash and the lava, to Cougar", "north round the mountain on the Loowit trail to Johnston Ridge", { kind: "trail", hours: 9 }),
  w("wa_cougar", "wa_ape_cave", "up the forest road and down into the lava tube", "up out of the cave and down the road to Cougar", { kind: "trail", dir: "down" }),
  w("wa_castle_rock", "wa_toledo", "north up I-5 to Toledo", "south down I-5 to Castle Rock"),
  // ---- Olympia and the South Sound ----
  w("wa_toledo", "wa_centralia", "north up I-5 to Centralia", "south down I-5 to Toledo"),
  w("wa_centralia", "wa_olympia_capitol", "north up I-5 to Olympia", "south down I-5 to Centralia"),
  door("wa_olympia_capitol", "wa_capitol_rotunda", "up the steps and into the rotunda", "out onto the Capitol steps"),
  stair("wa_capitol_rotunda", "wa_capitol_dome", "up the long stair to the dome", "down the stair to the rotunda"),
  w("wa_olympia_capitol", "wa_olympia_market", "down the hill to the waterfront", "up the hill to the Capitol"),
  w("wa_olympia_market", "wa_nisqually", "east along I-5 to the Nisqually delta", "west along I-5 to Olympia"),
  w("wa_nisqually", "wa_jblm_gate", "north up I-5 to Lewis-McChord", "south down I-5 to the delta"),
  w("wa_olympia_capitol", "wa_nisqually", "east along Martin Way, the old road, to the Nisqually delta", "west along Martin Way to the Capitol"),
  w("wa_centralia", "wa_jblm_gate", "northeast up old Highway 507, through Tenino and Yelm, to the base's back gate", "south down Highway 507 through Yelm and Tenino to Centralia"),
  door("wa_jblm_gate", "wa_jblm_garrison", "through the gate to the garrison headquarters", "back out to the main gate"),
  w("wa_jblm_gate", "wa_mcchord_field", "across the base to McChord Field", "across the base to the main gate"),
  // ---- Tacoma ----
  w("wa_jblm_gate", "wa_tacoma_station", "north up I-5 into Tacoma", "south down I-5 to Lewis-McChord"),
  w("wa_mcchord_field", "wa_tacoma_dome", "north through the suburbs to the Tacoma Dome", "south through the suburbs to McChord Field"),
  w("wa_tacoma_station", "wa_tacoma_dome", "along the tracks to the Dome", "along the tracks to Union Station"),
  door("wa_tacoma_dome", "wa_tacoma_dome_floor", "in under the timber roof", "out of the Dome"),
  w("wa_tacoma_station", "wa_tacoma_port", "down across the waterway to the port", "back across the waterway to Union Station"),
  w("wa_tacoma_dome", "wa_tacoma_port", "out along the tideflats to the port", "along the tideflats to the Dome"),
  w("wa_tacoma_station", "wa_point_defiance", "out along Ruston Way to Point Defiance", "back along Ruston Way into Tacoma"),
  w("wa_point_defiance", "wa_narrows_bridge", "south along the shore to the Narrows Bridge", "north along the shore to Point Defiance"),
  w("wa_point_defiance", "wa_vashon", "by boat across to Vashon Island", "by boat across to Point Defiance", boat),
  w("wa_tacoma_dome", "wa_seatac", "north up I-5 to Sea-Tac", "south down I-5 to Tacoma"),
  // ---- Seattle ----
  w("wa_vashon", "wa_fauntleroy", "by boat north across to Fauntleroy", "by boat across to Vashon Island", boat),
  w("wa_seatac", "wa_boeing_field", "north along the Duwamish to Boeing Field", "south to Sea-Tac"),
  w("wa_seatac", "wa_fauntleroy", "west down the ravines to the Fauntleroy ferry", "east up through the ravines to the airport"),
  w("wa_boeing_field", "wa_sodo", "north up the valley to SoDo", "south down the valley to Boeing Field"),
  w("wa_sodo", "wa_pioneer_square", "north into Pioneer Square", "south to the stadiums"),
  w("wa_sodo", "wa_west_seattle_bridge", "west onto the West Seattle Bridge", "east off the bridge to SoDo"),
  w("wa_west_seattle_bridge", "wa_fauntleroy", "south through West Seattle to the ferry", "north through West Seattle to the bridge"),
  w("wa_pioneer_square", "wa_colman_dock", "down to the ferry dock", "up into Pioneer Square"),
  w("wa_pioneer_square", "wa_seattle_underground", "down a stair into the buried streets", "up into the daylight", { dir: "down" }),
  stair("wa_pioneer_square", "wa_smith_tower", "up thirty-five floors of Smith Tower to the observatory", "down the long stair to the street"),
  w("wa_colman_dock", "wa_pike_place", "north along the waterfront and up the Hillclimb to the market", "down the Hillclimb to the ferry dock"),
  w("wa_pioneer_square", "wa_pike_place", "north up First Avenue to the market", "south down First Avenue to Pioneer Square"),
  w("wa_pike_place", "wa_seattle_center", "north through Belltown to Seattle Center", "south through Belltown to the market"),
  w("wa_pike_place", "wa_capitol_hill", "up Pine Street to Capitol Hill", "down Pine Street to the market"),
  stair("wa_seattle_center", "wa_space_needle", "up the stair inside the Needle's leg, a long way", "down and down the stair"),
  w("wa_seattle_center", "wa_fremont", "north over Queen Anne to Fremont", "south over Queen Anne to Seattle Center"),
  w("wa_seattle_center", "wa_discovery_park", "west through Magnolia to Discovery Park", "east through Magnolia to Seattle Center"),
  w("wa_discovery_park", "wa_ballard_locks", "north across the canal to the Ballard Locks", "south across the canal to the park"),
  w("wa_ballard_locks", "wa_fremont", "east along the ship canal to Fremont", "west along the canal to the locks"),
  w("wa_fremont", "wa_gas_works", "east along the canal to Gas Works Park", "west along the canal to Fremont"),
  w("wa_gas_works", "wa_university", "east along the Burke-Gilman trail to the university", "west along the trail to Gas Works Park"),
  w("wa_capitol_hill", "wa_volunteer_park", "north up the hill to Volunteer Park", "south down the hill to Broadway"),
  stair("wa_volunteer_park", "wa_volunteer_water_tower", "up the spiral stair of the water tower", "down the spiral stair"),
  w("wa_volunteer_park", "wa_university", "north across the Montlake cut to the university", "south across the cut to Volunteer Park"),
  w("wa_university", "wa_northgate", "north up the old roads to Northgate", "south to the university"),
  w("wa_fremont", "wa_northgate", "north up Aurora Avenue to Northgate", "south down Aurora Avenue to Fremont"),
  w("wa_colman_dock", "wa_bainbridge", "by sailing ferry across to Bainbridge Island", "by sailing ferry across to Seattle", { ...boat, extra: { fare: { template: "dollars", qty: 1 } } }),
  w("wa_colman_dock", "wa_bremerton", "by sailing ferry across the Sound to Bremerton", "by sailing ferry across the Sound to Seattle", { ...boat, extra: { fare: { template: "dollars", qty: 1 } } }),
  // ---- The Kitsap shore ----
  w("wa_bainbridge", "wa_kingston", "north over Agate Pass and through Poulsbo to Kingston", "south through Poulsbo to Bainbridge"),
  w("wa_bainbridge", "wa_bremerton", "west by the back roads to Bremerton", "east by the back roads to Bainbridge"),
  w("wa_bremerton", "wa_mothball_fleet", "along the shipyard to the mothball fleet", "back along the shipyard into town"),
  w("wa_mothball_fleet", "wa_port_orchard", "across Sinclair Inlet in a shipyard skiff to Port Orchard", "across Sinclair Inlet to the mothball fleet", boat),
  w("wa_bremerton", "wa_port_orchard", "by rowing boat across the inlet to Port Orchard", "by rowing boat across the inlet to Bremerton", boat),
  w("wa_port_orchard", "wa_gig_harbor", "south through the woods to Gig Harbor", "north through the woods to Port Orchard"),
  w("wa_gig_harbor", "wa_narrows_bridge", "east across the Narrows Bridge", "west across the Narrows Bridge to Gig Harbor"),
  w("wa_kingston", "wa_edmonds", "by boat across the Sound to Edmonds", "by boat across the Sound to Kingston", boat),
  // ---- The North Sound ----
  w("wa_northgate", "wa_edmonds", "north up Highway 99 to Edmonds", "south down Highway 99 to Northgate"),
  w("wa_northgate", "wa_everett", "north up I-5 to Everett", "south down I-5 to Seattle"),
  w("wa_edmonds", "wa_mukilteo", "north along the railway on the beach to Mukilteo", "south along the railway on the beach to Edmonds", trail),
  w("wa_mukilteo", "wa_everett", "north along the shore to Everett", "south along the shore to Mukilteo"),
  w("wa_mukilteo", "wa_paine_field", "up the hill to Paine Field", "down the hill to Mukilteo"),
  door("wa_paine_field", "wa_boeing_factory", "in through a hangar door the size of a field", "out onto the flightline"),
  w("wa_paine_field", "wa_everett", "north up the highway to Everett", "south down the highway to Paine Field"),
  w("wa_mukilteo", "wa_coupeville", "by boat to Whidbey Island and up the island to Coupeville", "down the island and by boat to Mukilteo", { kind: "boat", hours: 6 }),
  w("wa_coupeville", "wa_deception_pass", "north up Whidbey to Deception Pass", "south down Whidbey to Coupeville"),
  w("wa_deception_pass", "wa_anacortes", "north over the bridge and up Fidalgo Island to Anacortes", "south down Fidalgo to the bridge"),
  w("wa_anacortes", "wa_la_conner", "east along the Swinomish Channel to La Conner", "west along the channel to Anacortes"),
  w("wa_anacortes", "wa_friday_harbor", "by boat out among the islands to Friday Harbor", "by boat back through the islands to Anacortes", boat),
  w("wa_la_conner", "wa_skagit_flats", "east into the tulip fields", "west to La Conner"),
  w("wa_skagit_flats", "wa_mount_vernon", "east across the flats to Mount Vernon", "west across the flats to the fields"),
  w("wa_mount_vernon", "wa_everett", "south down I-5 to Everett", "north up I-5 to Mount Vernon"),
  // ---- Bellingham and the Line ----
  w("wa_skagit_flats", "wa_chuckanut", "north onto Chuckanut Drive along the cliffs", "south off the cliffs to the Skagit flats"),
  w("wa_mount_vernon", "wa_bellingham", "north up I-5 to Bellingham", "south down I-5 to Mount Vernon"),
  w("wa_chuckanut", "wa_fairhaven", "north round the last cliffs to Fairhaven", "south onto Chuckanut Drive"),
  w("wa_fairhaven", "wa_bellingham", "north along the bay into Bellingham", "south along the bay to Fairhaven"),
  w("wa_friday_harbor", "wa_fairhaven", "by boat east across the strait to Fairhaven", "by boat west across the strait to Friday Harbor", boat),
  w("wa_bellingham", "wa_ferndale", "north up I-5 to Ferndale", "south down I-5 to Bellingham"),
  w("wa_ferndale", "wa_blaine", "north up I-5 to Blaine", "south down I-5 to Ferndale"),
  w("wa_ferndale", "wa_semiahmoo", "west along Birch Bay to the Semiahmoo spit", "south along Birch Bay to Ferndale"),
  w("wa_bellingham", "wa_glacier", "east up the Mount Baker Highway to Glacier", "west down the highway to Bellingham", { hours: 9 }),
  w("wa_glacier", "wa_artist_point", "up the switchbacks of the highway to Artist Point", "down the switchbacks to Glacier", { kind: "trail", dir: "up", hours: 6 }),
  w("wa_glacier", "wa_sumas", "north on the forest roads to Sumas", "south on the forest roads to Glacier"),
  w("wa_sumas", "wa_blaine", "west along the border road to Blaine", "east along the border road to Sumas", { hours: 7 }),
  w("wa_blaine", "wa_peace_arch", "north to the Peace Arch", "south into Blaine"),
  door("wa_peace_arch", "wa_line_hospital", "into the hospital tent", "out to the checkpoint"),
  w("wa_blaine", "wa_semiahmoo", "across the harbour mouth to the spit", "across the harbour to Blaine", boat),
];

/** The Washington end of the ways from Portland and the Gorge: [Portland or Gorge room, way]. */
export const NORTH_ENTRANCES: NorthWay[] = [
  w("pdx_interstate_bridge", "wa_vancouver_waterfront", "north through the container wall into Vancouver", "south through the container wall onto the Interstate Bridge",
    { dir: "north", extra: { opensWhen: "flag:pdx_bridge_open", closedMsg: "The door in the container wall stays shut. A voice from the lift tower: \"Vancouver's full. Try again when the council says.\"" } }),
  w("pdx_airport", "wa_glenn_jackson", "east to the I-205 bridge over the Columbia", "south off the bridge to the airport", { dir: "northeast" }),
  w("pdx_sauvie_lake", "wa_ridgefield", "by canoe across the Columbia to the Ridgefield refuge", "by canoe across the Columbia to Sauvie Island", { kind: "boat", dir: "northeast" }),
  w("pdx_linnton", "or_st_helens", "north up Highway 30 along the river to St. Helens", "south down Highway 30 to Linnton", { dir: "north" }),
  w("gorge_stevenson", "wa_cape_horn", "west along Highway 14 on the Washington side, to Cape Horn", "east along Highway 14 to Stevenson", { dir: "west" }),
];

/**
 * Join two rooms both ways. Returns false (and joins nothing) if the ends are missing, already
 * joined, or have no free direction near the real bearing.
 */
export function joinWay(get: (id: string) => AreaDef | undefined, set: (a: AreaDef) => void, way: NorthWay): boolean {
  const a = get(way.a), b = get(way.b);
  if (!a || !b || a.exits.some((x) => x.to === b.id) || b.exits.some((x) => x.to === a.id)) return false;
  const free = (d: Direction) => !a.exits.some((x) => x.dir === d) && !b.exits.some((x) => x.dir === OPP[d]);
  let dir = way.dir;
  if (!dir) {
    const deg = a.coords && b.coords ? bearing(a.coords, b.coords) : 0;
    dir = [...COMPASS].sort((p, q) => off(deg, p) - off(deg, q)).find((d) => off(deg, d) < 70 && free(d));
  }
  if (!dir || !free(dir)) return false;
  const m = a.coords && b.coords ? distanceM(a.coords, b.coords) : 0;
  const kind = way.kind ?? (["in", "out"].includes(dir) ? "door" : undefined);
  const afloat = kind === "boat";
  const hours = way.hours ?? (m >= LONG_M ? Math.max(1, Math.round(m / 1000 / (afloat ? BOAT_KMH : WALK_KMH))) : undefined);
  const shape: Partial<Exit> = {
    ...(hours ? { kind: afloat ? "boat" : kind === "trail" ? "trail" : "overland", overland: { hours } } : kind ? { kind } : {}),
    ...way.extra,
  };
  set({ ...a, exits: [...a.exits, { dir, to: b.id, desc: way.there, ...shape }] });
  set({ ...b, exits: [...b.exits, { dir: OPP[dir], to: a.id, desc: way.back, ...shape }] });
  return true;
}
