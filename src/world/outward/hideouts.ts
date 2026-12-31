// Islands, rocks and bare summits all over the map: real places nobody lives on, with one way in,
// open ground, stone and wood to hand, and a long view. Good places for a hideout or a base: none
// is shared ground and nobody works there, so players can build (docs/CONSTRUCTION.md) or claim
// one once there is a roof or lean-to up (docs/BASES.md).
//
// Each joins the room beside it by boat, trail or climb. Rooms stay in the zone and weather of
// that neighbour, so they sit on its map.

import type { AreaDef } from "../../engine/types";
import type { PlaceSeed } from "../atlas";
import type { NorthWay } from "../north/ways";
import { boat, roomsFor, sc, trail, w, water } from "./kit";

const ISLAND_FINDS = { easy: ["firewood", "building_stone", "feather"], medium: ["fish", "wild_greens"], hard: ["fishing_line"] };
const ROCK_FINDS = { easy: ["firewood", "building_stone"], medium: ["medicinal_herbs", "feather"], hard: ["hide"] };
const ISLAND_ENV = { buildingDensity: 0, treeCover: 0.5, waterCover: 0.5 };
const SUMMIT_ENV = { buildingDensity: 0, treeCover: 0.1 };

const at = (zone: string, region: string) => roomsFor(region, "hand:hideouts").bind(null, zone);

export const HIDEOUT_AREAS: AreaDef[] = [
  at("wa_clark", "puget")(45.5845, -122.5437, {
    id: "wa_government_island", name: "Government Island", outdoor: true,
    desc: "A long, low island in the Columbia under the I-205 bridge, all cottonwood, blackberry and sandy beach. The bridge piers stand on it, and a maintenance ladder comes down one of them. Nobody lives here; the only sound is the river and the wind in the bridge cables overhead.",
    scenery: [sc("the bridge piers", ["piers", "pier", "ladder", "bridge"], "Concrete piers rising to the bridge deck far overhead, one with a steel ladder bolted up its side."), water("the Columbia", ["river", "columbia", "water"], "Wide grey river on every side.", "You drink from the river. Silty and cold.")],
    environment: ISLAND_ENV, tags: ["wild", "water", "deserted"], finds: ISLAND_FINDS,
  }),
  at("or_mid_columbia", "dalles")(45.7022, -121.3413, {
    id: "or_memaloose_island", name: "Memaloose Island", outdoor: true, surface: "stone",
    desc: "A rocky island in the Columbia below the Rowena bluffs, where the river people laid their dead for centuries. A single stone obelisk marks a settler's grave. It is a quiet, uneasy place. No one comes here without a reason, which is the reason some people do.",
    scenery: [sc("the obelisk", ["obelisk", "grave", "monument"], "A stone obelisk on the highest point of the island.", { read: "VIC TREVITT. 1827-1883." }), sc("the burial ground", ["burial ground", "graves", "bones"], "Low stone shelters on the rock, long emptied. You feel watched."), water("the Columbia", ["river", "columbia", "water"], "The river swirling round the rock.", "You drink from the river. Cold, and tasting of stone.")],
    environment: { buildingDensity: 0, treeCover: 0.15, waterCover: 0.6 }, tags: ["wild", "water", "deserted"], finds: ISLAND_FINDS,
  }),
  at("or_mid_columbia", "dalles")(45.6483, -120.9578, {
    id: "or_miller_island", name: "Miller Island", outdoor: true,
    desc: "A big, dry island of basalt and sagebrush in the Columbia, just below the mouth of the Deschutes. There are old rock carvings on its cliffs and a few rattlesnakes in its rocks, and nobody else at all. From its highest point you can watch the whole river from Biggs to Celilo.",
    scenery: [sc("the carvings", ["carvings", "petroglyphs", "cliffs"], "Faint figures pecked into the dark basalt: spirals, sheep, a face with rays."), water("the Columbia", ["river", "columbia", "water"], "Wide slow water all around.", "You drink from the river. Warm on top, cold underneath.")],
    environment: { buildingDensity: 0, treeCover: 0.03, waterCover: 0.5 }, tags: ["wild", "water", "deserted"], finds: { easy: ["firewood", "building_stone"], medium: ["fish", "medicinal_herbs"], hard: ["hide"] },
  }),
  at("wa_tri_cities", "oldtown")(46.034, -118.913, {
    id: "wa_twin_sisters", name: "The Twin Sisters", outdoor: true, surface: "stone",
    desc: "Two great basalt pillars on the slope above the river at Wallula Gap, standing side by side like people waiting. The Cayuse told of two sisters turned to stone here by Coyote. Between them and the cliff behind is a sheltered ledge, out of the wind, where nobody would ever see a fire from the road.",
    scenery: [sc("the pillars", ["pillars", "sisters", "basalt", "columns"], "Two columns of dark basalt, each as tall as a house."), sc("the ledge", ["ledge", "shelter", "hollow"], "A flat hollow behind the pillars, floored with sand and old ashes.")],
    environment: SUMMIT_ENV, tags: ["wild", "deserted"], finds: ROCK_FINDS,
  }),
  at("or_north_coast", "coast")(45.9374, -124.0186, {
    id: "or_tillamook_rock", name: "Tillamook Rock", outdoor: true, surface: "stone",
    desc: "Terrible Tilly: a sea stack a mile off Tillamook Head, with a dead lighthouse built into its top. Waves break over the rock in winter storms. It was a columbarium once, full of urns, and nobody has lived here for a long time. Getting a boat in is hard, which is the point.",
    scenery: [sc("the lighthouse", ["lighthouse", "tower", "keepers' house"], "A squat stone lighthouse with its lantern room smashed, built into the summit of the rock."), sc("the urns", ["urns", "niches", "columbarium"], "Rows of niches in the old keepers' quarters, some still holding urns.")],
    environment: { buildingDensity: 0, treeCover: 0, waterCover: 0.8 }, tags: ["wild", "water", "deserted"], finds: { easy: ["feather", "building_stone"], medium: ["fish", "scrap"], hard: ["fishing_line"] },
  }),
  at("wa_seattle", "puget")(47.5357, -122.4938, {
    id: "wa_blake_island", name: "Blake Island", outdoor: true,
    desc: "A wooded island in the middle of the Sound between West Seattle and Bainbridge, with a ring of gravel beach and a state park gone back to the forest. The old longhouse is empty. Deer wander the trails. On a clear day you can see Seattle's dead towers across the water.",
    scenery: [sc("the longhouse", ["longhouse", "cedar", "posts"], "A big cedar longhouse with carved posts, its doors hanging open."), water("the Sound", ["sound", "water", "sea"], "Grey salt water all around.", "You taste the water. Salt. Better not.")],
    spawns: [{ template: "deer", max: 2, respawnMinutes: 90 }],
    environment: ISLAND_ENV, tags: ["wild", "water", "deserted"], finds: ISLAND_FINDS,
  }),
  at("wa_grays_harbor", "olympic")(47.1871, -122.9275, {
    id: "wa_hope_island", name: "Hope Island", outdoor: true,
    desc: "A small forested island at the bottom of the Sound, between Totten and Squaxin, with a gravel spit and an old farmhouse orchard gone wild. It was a marine park. Now it's nobody's. The tide runs hard round it, and you'd hear any boat coming long before you saw it.",
    scenery: [sc("the orchard", ["orchard", "apple trees", "farmhouse"], "Gnarled old apple trees around the stone footings of a farmhouse."), sc("the spit", ["spit", "gravel", "beach"], "A gravel spit where a boat can be pulled up out of sight.")],
    environment: ISLAND_ENV, tags: ["wild", "water", "deserted"], finds: { easy: ["firewood", "building_stone"], medium: ["apple", "fish"], hard: ["fishing_line"] },
  }),
  at("wa_olympic_north", "olympic")(48.1264, -122.9285, {
    id: "wa_protection_island", name: "Protection Island", outdoor: true,
    desc: "A flat-topped island of bluffs off Discovery Bay, where half the seabirds of the Sound nest in burrows along the cliffs. It was a refuge, closed to people. A few half-built holiday houses stand abandoned on top. The birds are deafening, and nobody else is here.",
    scenery: [sc("the burrows", ["burrows", "puffins", "seabirds", "birds"], "Thousands of burrows in the sandy bluff, and the air full of wings."), sc("the half-built houses", ["houses", "frames", "foundations"], "Concrete foundations and a couple of roofless frames from a subdivision that never was.")],
    environment: { buildingDensity: 0.01, treeCover: 0.1, waterCover: 0.5 }, tags: ["wild", "water", "deserted"], finds: { easy: ["feather", "egg"], medium: ["fish", "building_stone"], hard: ["plank"] },
  }),
  at("wa_north_sound", "puget")(48.7545, -122.9096, {
    id: "wa_sucia_island", name: "Sucia Island", outdoor: true, surface: "stone",
    desc: "A horseshoe of sandstone at the top of the San Juans, carved by the sea into honeycomb caves and overhangs, with sheltered coves on every side. Smugglers used it in Prohibition. There are fossils in the rocks and fresh water in one spring, and no one to ask questions.",
    scenery: [sc("the honeycomb rocks", ["honeycomb", "caves", "overhangs", "sandstone"], "Sandstone hollowed into pockets and shallow caves above the tide line."), water("the spring", ["spring", "water"], "A trickle of fresh water from a mossy cleft.", "You drink. Fresh, a little peaty.")],
    environment: ISLAND_ENV, tags: ["wild", "water", "shelter", "deserted"], finds: ISLAND_FINDS,
  }),
  at("bc_victoria", "puget")(48.4246, -123.2277, {
    id: "bc_discovery_island", name: "Discovery Island", outdoor: true,
    desc: "A low island of meadow and rock off Oak Bay, with an empty lighthouse at its eastern point and the Songhees reserve on its neighbour. It is a marine park, uninhabited. Camas grows in the meadows, and from its rocks you watch the whole strait and the shipping that no longer passes.",
    scenery: [sc("the lighthouse", ["lighthouse", "light", "tower"], "A small white light tower on the rocks, its lamp long out."), sc("the meadow", ["meadow", "camas", "grass"], "A meadow of blue camas and wild onion among outcrops of rock.")],
    environment: ISLAND_ENV, tags: ["wild", "water", "deserted"], finds: { easy: ["firewood", "wild_greens"], medium: ["fish", "building_stone"], hard: ["fishing_line"] },
  }),
  at("or_blue_mountains", "oldtown")(45.4745, -118.8795, {
    id: "or_pilot_rock_bluff", name: "The Pilot Rock bluff", outdoor: true, surface: "stone",
    desc: "The basalt bluff west of Cedar Vale that gave Pilot Rock its name, a dark rimrock face standing over Birch Creek. On top it's flat bunchgrass and broken stone, with a long view north to Pendleton and the whole plateau. Nobody farms it and nobody lives on it.",
    scenery: [sc("the rimrock", ["rimrock", "bluff", "basalt", "cliff"], "Columns of dark basalt breaking off in blocks at the edge of the bluff."), sc("the view", ["view", "plateau", "pendleton"], "Wheat and grass rolling north for miles, and the mill roofs of Cedar Vale below.")],
    environment: SUMMIT_ENV, tags: ["wild", "deserted"], finds: ROCK_FINDS,
  }),
  at("or_south_valley", "valley")(43.9833, -123.0958, {
    id: "or_spencer_butte", name: "Spencer Butte", outdoor: true, surface: "stone",
    desc: "The forested butte south of Eugene, with a bare rocky summit above the firs where you can see the whole southern valley, the Coast Range and the Three Sisters. The trails up are overgrown now. There's a sheltered hollow in the rocks just below the top.",
    scenery: [sc("the summit rocks", ["summit", "rocks", "boulders"], "Big blocks of grey rock heaped on the summit."), sc("the hollow", ["hollow", "shelter", "overhang"], "A hollow under an overhang, dry even in rain.")],
    environment: SUMMIT_ENV, tags: ["wild", "deserted"], finds: ROCK_FINDS,
  }),
  at("or_north_coast", "coast")(45.9649, -123.6744, {
    id: "or_saddle_mountain", name: "Saddle Mountain", outdoor: true, surface: "stone",
    desc: "The highest peak in the northern Coast Range, a twin-humped ridge of old lava with a cabled trail up to a bare summit. From the top you see the ocean, the Columbia's mouth, and five volcanoes. The wildflowers here grow nowhere else. So do the people who come up to get away.",
    scenery: [sc("the summit", ["summit", "top", "cables"], "A small rocky summit with rusted safety cables and a stone wall someone has started building."), sc("the wildflowers", ["wildflowers", "flowers", "meadow"], "Rare flowers in the rock gardens below the summit.")],
    environment: SUMMIT_ENV, tags: ["wild", "deserted"], finds: ROCK_FINDS,
  }),
];

export const HIDEOUT_WAYS: NorthWay[] = [
  w("wa_glenn_jackson", "wa_government_island", "down a pier ladder to Government Island", "up the pier ladder to the bridge", { kind: "climb", dir: "down" }),
  boat("or_rowena", "or_memaloose_island", "out by boat to Memaloose Island", "back by boat to the Rowena shore"),
  boat("long_road_west", "or_miller_island", "out by boat to Miller Island", "back by boat to Biggs"),
  trail("wa_wallula_gap", "wa_twin_sisters", "up the slope to the Twin Sisters", "down the slope to the river road"),
  boat("or_tillamook_head", "or_tillamook_rock", "out by boat to Tillamook Rock", "back by boat to the headland", { hours: 1.5 }),
  boat("wa_fauntleroy", "wa_blake_island", "across the Sound by boat to Blake Island", "back across the Sound to Fauntleroy"),
  boat("wa_shelton", "wa_hope_island", "down the inlet by boat to Hope Island", "back up the inlet to Shelton"),
  boat("wa_port_townsend", "wa_protection_island", "west by boat to Protection Island", "east by boat to Port Townsend"),
  boat("wa_friday_harbor", "wa_sucia_island", "north through the islands by boat to Sucia", "back through the islands to Friday Harbor"),
  boat("bc_ross_bay", "bc_discovery_island", "out by boat to Discovery Island", "back by boat to Ross Bay"),
  trail("cv_lane", "or_pilot_rock_bluff", "west up onto the Pilot Rock bluff", "down off the bluff to Cedar Vale", { hours: 1 }),
  trail("or_eugene", "or_spencer_butte", "south up the trail to Spencer Butte", "down the butte to Eugene", { hours: 2.5 }),
  trail("or_elsie", "or_saddle_mountain", "north up the trail to Saddle Mountain", "down the trail to the highway at Elsie", { hours: 4.5 }),
];

export const HIDEOUT_PLACES: PlaceSeed[] = [
  { id: "wa_government_island", name: "Government Island", kind: "shore", deadEnd: true },
  { id: "or_memaloose_island", name: "Memaloose Island", kind: "shore", deadEnd: true },
  { id: "or_miller_island", name: "Miller Island", kind: "shore", deadEnd: true },
  { id: "wa_twin_sisters", name: "The Twin Sisters", kind: "landmark", deadEnd: true },
  { id: "or_tillamook_rock", name: "Tillamook Rock", kind: "shore", deadEnd: true },
  { id: "wa_blake_island", name: "Blake Island", kind: "shore", deadEnd: true },
  { id: "wa_hope_island", name: "Hope Island", kind: "shore", deadEnd: true },
  { id: "wa_protection_island", name: "Protection Island", kind: "shore", deadEnd: true },
  { id: "wa_sucia_island", name: "Sucia Island", kind: "shore", deadEnd: true },
  { id: "bc_discovery_island", name: "Discovery Island", kind: "shore", deadEnd: true },
  { id: "or_pilot_rock_bluff", name: "The Pilot Rock bluff", kind: "landmark", deadEnd: true },
  { id: "or_spencer_butte", name: "Spencer Butte", kind: "landmark", deadEnd: true },
  { id: "or_saddle_mountain", name: "Saddle Mountain", kind: "landmark", deadEnd: true },
];

/** All of them: one way in on purpose. */
export const HIDEOUT_IDS = HIDEOUT_AREAS.map((a) => a.id);
