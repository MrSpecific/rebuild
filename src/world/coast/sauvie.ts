// More of Sauvie Island: the flat farm roads and dikes round the island, its Columbia beaches, the
// houseboats on the Multnomah Channel, and the long trail to Warrior Rock at the north tip. Good
// country for horses and bikes, and boats on every side. The first three rooms are in
// portland/outer.ts; ways between all of them are in ways.ts.

import type { AreaDef, Scenery } from "../../engine/types";

const sc = (name: string, keywords: string[], desc: string, more: Partial<Scenery> = {}): Scenery => ({ name, keywords, desc, ...more });
type Room = Omit<AreaDef, "zone" | "region" | "coords" | "source" | "exits">;
const room = (lat: number, lon: number, a: Room): AreaDef => ({ ...a, zone: "pdx_sauvie", region: "pdx", coords: { lat, lon }, source: "hand:sauvie", exits: [] });

const FARM = { easy: ["wild_greens", "potato"], medium: ["grain", "egg"], hard: ["pdx_seed_packet"] };
const SHORE = { easy: ["firewood", "feather"], medium: ["fish", "fishing_line"], hard: ["fish_hook"] };
const OPEN = { buildingDensity: 0.02, treeCover: 0.2 };

export const SAUVIE_MORE: AreaDef[] = [
  room(45.658, -122.826, {
    id: "pdx_sauvie_stables", name: "Howell Territorial Park and the stables", outdoor: true,
    desc: "An old white farmhouse from the 1850s in a pioneer orchard, and beside it a horse farm that kept going: paddocks, a long barn, and riders coming and going on the flat island roads. You can hire a horse here, if they like the look of you.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the Bybee-Howell house", ["house", "farmhouse", "bybee-howell"], "A plain white two-storey farmhouse with a porch, older than the state, its rooms full of saddles now."),
      sc("the paddocks", ["paddocks", "horses", "barn", "stables"], "Fenced paddocks and a long barn, a dozen horses switching their tails at the flies."),
      sc("the pioneer orchard", ["orchard", "apples", "pears"], "Old apple and pear trees of kinds nobody grows any more."),
    ],
    environment: OPEN, finds: FARM,
  }),
  room(45.64, -122.832, {
    id: "pdx_sauvie_houseboats", name: "The Multnomah Channel houseboats", outdoor: true,
    desc: "Floating homes tied along the island side of the Multnomah Channel, linked by plank walks and ramps, a few sunk at their moorings, most lived in. People trade fish and boat work, and rent out canoes for the channel.",
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the floating homes", ["houseboats", "homes", "floats", "walks"], "Houses on log floats, rising and falling with the river, flowerpots on their decks."),
      sc("the canoes", ["canoes", "canoe", "rack"], "Aluminium and cedar canoes on a rack by the ramp."),
    ],
    environment: { buildingDensity: 0.15, treeCover: 0.2 }, finds: { easy: ["scrap", "rope"], medium: ["fish", "fuel_can"], hard: ["fishing_line"] },
  }),
  room(45.735, -122.84, {
    id: "pdx_sauvie_oak_island", name: "Oak Island", outdoor: true,
    desc: "A low ridge of white oaks pushing into Sturgeon Lake, with a loop trail round it through grass and poison oak. It's an island inside the island, quiet and full of birds. Hunters come out here in season, and wait.",
    spawns: [{ template: "deer", max: 2, respawnMinutes: 120, wildlife: { capacity: 4 } }],
    scenery: [
      sc("the white oaks", ["oaks", "oak", "trees"], "Gnarled Oregon white oaks, mossy and wide."),
      sc("the lake shore", ["shore", "lake", "mud"], "Mud and reeds and the lake beyond, flat to the horizon."),
    ],
    environment: { buildingDensity: 0, treeCover: 0.5 }, finds: { easy: ["firewood", "feather"], medium: ["medicinal_herbs", "wild_greens"], hard: ["pale_mushrooms"] },
  }),
  room(45.763, -122.83, {
    id: "pdx_sauvie_gilbert", name: "The Gilbert River boat ramp", outdoor: true,
    desc: "Where Sauvie Island Road gives out at the north end of the farms, a concrete ramp slopes into the Gilbert River among cottonwoods. Boats come and go to the Multnomah Channel and Scappoose Bay. Past the ramp there's only the wildlife area and a long trail north.",
    scenery: [
      sc("the ramp", ["ramp", "boat ramp", "dock"], "A concrete ramp and a floating dock, a skiff or two tied up."),
      sc("the cottonwoods", ["cottonwoods", "trees"], "Tall cottonwoods along the slough, their seed drifting like snow in June."),
    ],
    environment: OPEN, finds: SHORE,
  }),
  room(45.735, -122.78, {
    id: "pdx_sauvie_reeder", name: "Reeder Road", outdoor: true,
    desc: "A straight road along the Columbia dike on the island's east side, the river on one hand and pasture on the other, ships' wakes slapping the riprap. It's flat for miles. Riders and cyclists use it, and so do the cows.",
    scenery: [
      sc("the dike", ["dike", "levee", "riprap"], "A grassy dike faced with rock on the river side."),
      sc("the Columbia", ["columbia", "river", "ships"], "The big river, a mile wide, Washington's shore low and green across it."),
    ],
    environment: OPEN, finds: FARM,
  }),
  room(45.772, -122.786, {
    id: "pdx_sauvie_collins", name: "Collins Beach", outdoor: true,
    desc: "A long sandy beach on the Columbia, driftwood piled under the cottonwoods, the river wide and the ships passing close. It used to be a clothing-optional beach and still is, mostly. Nobody bothers anybody here.",
    spawns: [{ template: "heron", max: 1, respawnMinutes: 90, wildlife: { capacity: 2 } }],
    scenery: [
      sc("the sand", ["sand", "beach", "driftwood"], "Pale river sand and silver logs, warm in the afternoons."),
      sc("the shipping channel", ["channel", "ships", "wakes"], "The deep channel runs close to this shore. When a ship passes, its wake comes up the beach."),
    ],
    environment: OPEN, finds: SHORE,
  }),
  room(45.795, -122.793, {
    id: "pdx_sauvie_walton", name: "Walton Beach", outdoor: true,
    desc: "The last beach on Reeder Road, where the road ends in a gravel car park and the trail to Warrior Rock starts into the trees. A couple of old cars sit rusting in the lot, and the sand runs north out of sight.",
    scenery: [
      sc("the car park", ["car park", "gravel", "cars"], "Gravel, puddles and a few cars nobody came back for."),
      sc("the trailhead", ["trailhead", "trail", "post"], "A wooden post with a carved arrow: WARRIOR ROCK 3 MI."),
    ],
    environment: OPEN, finds: { easy: ["firewood", "scrap"], medium: ["fish", "fuel_can"], hard: ["fishing_line"] },
  }),
  room(45.848, -122.787, {
    id: "pdx_sauvie_warrior_rock", name: "Warrior Rock lighthouse", outdoor: true,
    desc: "At the northern tip of the island, a tiny square lighthouse of sandstone stands on a rock at the water's edge, the smallest in Oregon. St. Helens is just across the river, its courthouse and marina close enough to shout to. People here wave down passing boats.",
    spawns: [{ template: "deer", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } }],
    scenery: [
      sc("the lighthouse", ["lighthouse", "light", "tower"], "A little square tower on a sandstone base, its lamp gone."),
      sc("St. Helens", ["st. helens", "st helens", "town", "across"], "The Oregon town across the narrow river, smoke from its chimneys."),
    ],
    environment: { buildingDensity: 0, treeCover: 0.4 }, finds: SHORE,
  }),
];
