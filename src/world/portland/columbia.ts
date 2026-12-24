// The Columbia: the Vanport floodplain, the slough, the airport, the floating homes and the Interstate Bridge.
// Real places, years after the Collapse. See util.ts for how this data was made.

import type { AreaDef } from "../../engine/types";
import { pdx } from "./util";

const Z = "pdx_columbia";

export const COLUMBIA: AreaDef[] = [
  pdx(Z, 45.6140, -122.6850, {
    id: "pdx_houseboats", name: "The Floating Homes", outdoor: true, safe: true,
    desc: "A moorage of floating homes on the Columbia: houses on log rafts, joined by wobbling walkways, rising and falling " +
      "with the river. Nets dry on the rails and smokehouses puff on the dock. The skipper runs the moorage from a " +
      "tug moored at the end. The Interstate Bridge looms upriver.",
    exits: [
      { dir: "east", to: "pdx_interstate_bridge", desc: "along the island road to the Interstate Bridge" },
      { dir: "northwest", to: "pdx_kelley_point", kind: "boat", desc: "a skiff down the Columbia to Kelley Point", fare: { template: "scrap", qty: 2 } },
    ],
    spawns: [
      { template: "pdx_skipper", max: 1, respawnMinutes: 30 },
      { template: "survivor", max: 2, respawnMinutes: 60 },
    ],
    tags: ["hub", "water", "fire", "shelter", "jobs"],
    scenery: [
      { name: "the smokehouses", keywords: ["smokehouses", "smokehouse", "fish", "racks"], desc: "Little sheds of salmon and sturgeon curing in alder smoke." },
      { name: "the tug", keywords: ["tug", "tugboat", "boat"], desc: "A red tugboat at the end of the dock, no fuel, all pride. It's the moorage's office." },
      { name: "the walkways", keywords: ["walkways", "walkway", "rafts", "logs", "houses"], desc: "Narrow plank walkways between houses on log rafts. Every step moves under you." },
    ],
    views: { view: "The Columbia, a mile wide, with Washington on the far bank and Mount Hood upriver.", north: "Washington, and the Vancouver waterfront behind a wall of shipping containers." },
    finds: { easy: ["murky_water", "rope", "fish"], medium: ["fishing_line", "tarp", "fish"], hard: ["fishing_line"] },
  }),
  pdx(Z, 45.6180, -122.6740, {
    id: "pdx_interstate_bridge", name: "The Interstate Bridge", outdoor: true,
    desc: "Twin steel truss bridges over the Columbia, with lift towers in the middle, the old way north into Washington. " +
      "Halfway across, a wall of shipping containers and razor wire flies the Washington flag. Militia sentries watch " +
      "from the lift towers.",
    exits: [
      { dir: "west", to: "pdx_houseboats", desc: "down onto Hayden Island and the floating homes" },
      { dir: "south", to: "pdx_vanport", desc: "south over the slough onto the old Vanport floodplain" },
    ],
    spawns: [{ template: "pdx_militia", max: 2, respawnMinutes: 45 }],
    tags: ["loot:scrap", "water"],
    scenery: [
      { name: "the container wall", keywords: ["wall", "containers", "wire", "flag", "barricade"], desc: "Shipping containers stacked two high across both decks, topped with razor wire. A small door is cut into one, chained.", read: "Stencilled on the door: WASHINGTON STATE MILITIA. NO ENTRY. TRADE DAY 1ST OF THE MONTH. NO WEAPONS.",
        states: [{ when: "flag:pdx_bridge_open", desc: "Shipping containers stacked two high across both decks. The small door in the middle is propped open with a crate of apples, and there's a queue on both sides of it." }] },
      { name: "the lift towers", keywords: ["towers", "tower", "lift", "counterweights"], desc: "Steel lift towers in the middle of the river, with militia lookouts in their cabs." },
    ],
    views: { north: "Vancouver, Washington: smoke from many chimneys behind the container wall.", down: "The Columbia, fast and deep." },
    finds: { easy: ["scrap", "glass_shard"], medium: ["pipe", "wire"], hard: ["ammo_9mm"] },
  }),
  pdx(Z, 45.5980, -122.6830, {
    id: "pdx_vanport", name: "The Vanport Floodplain", outdoor: true,
    desc: "A flat green plain behind the levees, where Vanport stood: a wartime city of forty thousand, built in a year and " +
      "washed away in a day by the 1948 flood. Later it was golf courses and racetracks and ball fields; now it's meadow " +
      "and marsh again. A memorial wall stands by the old wetland.",
    exits: [
      { dir: "south", to: "pdx_mississippi", kind: "overland", overland: { hours: 1 }, desc: "Interstate Avenue, south into North Portland" },
      { dir: "north", to: "pdx_interstate_bridge", desc: "north to the Interstate Bridge" },
      { dir: "east", to: "pdx_columbia_slough", kind: "trail", desc: "along the levee to the Columbia Slough" },
      { dir: "west", to: "pdx_raceway", desc: "west across the floodplain to the old raceway" },
      { dir: "southwest", to: "pdx_kenton", desc: "south down Denver Avenue to Kenton and its giant" },
    ],
    spawns: [
      { template: "deer", max: 1, respawnMinutes: 90, wildlife: { capacity: 3 } },
      { template: "coyote", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } },
      { template: "rabbit", max: 2, respawnMinutes: 40, wildlife: { capacity: 6 } },
    ],
    tags: ["wild", "water"],
    scenery: [
      { name: "the memorial wall", keywords: ["memorial", "wall", "plaque", "stones"], desc: "A low stone wall with a bronze plaque and photographs etched in steel.", read: "VANPORT. MAY 30, 1948. A city built for shipyard workers, many of them Black families who were allowed to live nowhere else in Portland. The levee broke on Memorial Day. Below, scratched new: THE RIVER ALWAYS COMES BACK." },
      { name: "the levees", keywords: ["levees", "levee", "dikes", "embankment"], desc: "Grass-covered earth walls holding back the Columbia. Nobody maintains them now. One day they'll go again." },
    ],
    views: { view: "Flat meadow and marsh to the levees, and the Interstate Bridge's towers to the north." },
    finds: { easy: ["wild_greens", "firewood", "murky_water"], medium: ["medicinal_herbs", "feather", "bone"], hard: ["flint"] },
  }),
  pdx(Z, 45.5900, -122.6400, {
    id: "pdx_columbia_slough", name: "The Columbia Slough", outdoor: true,
    desc: "A slow green channel winding east through cottonwoods and old industrial yards, choked with lilies. Beavers have " +
      "dammed it in three places. A canoe trail runs along it toward the airport. " +
      "Out past the reeds a green truck has gone in nose first.",
    exits: [
      { dir: "west", to: "pdx_vanport", kind: "trail", desc: "the levee back to the Vanport floodplain" },
      { dir: "east", to: "pdx_airport", kind: "trail", desc: "the slough trail east to the airport" },
    ],
    spawns: [
      { template: "beaver", max: 2, respawnMinutes: 90, wildlife: { capacity: 4 } },
      { template: "heron", max: 1, respawnMinutes: 60, wildlife: { capacity: 3 } },
    ],
    tags: ["wild", "water"],
    scenery: [
      { name: "the beaver dams", keywords: ["dams", "dam", "lodge", "lodges", "beavers"], desc: "Woven dams of branches and mud, with lodges like haystacks in the ponds behind them." },
      { name: "the lilies", keywords: ["lilies", "channel", "water", "slough"], desc: "Water lilies from bank to bank. Fish rise between them." },
    ],
    views: { east: "Far off, the airport's control tower over the trees." },
    finds: { easy: ["murky_water", "firewood", "wild_greens"], medium: ["fish", "fishing_line", "feather"], hard: ["egg"] },
  }),
  pdx(Z, 45.5887, -122.5975, {
    id: "pdx_airport", name: "Portland International Airport", outdoor: true,
    desc: "Runways cracked by grass, jets parked at the gates where they landed and never left. Geese graze the infield. " +
      "The terminal's glass front is mostly intact, and the control tower stands over it all, a light blinking at its top " +
      "that someone keeps running.",
    exits: [
      { dir: "west", to: "pdx_columbia_slough", kind: "trail", desc: "the slough trail west" },
      { dir: "in", to: "pdx_airport_terminal", kind: "door", desc: "the terminal doors" },
    ],
    spawns: [
      { template: "feral_dog", max: 2, respawnMinutes: 60 },
      { template: "raider", max: 1, respawnMinutes: 120 },
    ],
    tags: ["loot:fuel", "loot:scrap"],
    scenery: [
      { name: "the jets", keywords: ["jets", "jet", "planes", "plane", "airliners"], desc: "Airliners at the gates, doors open, slides deployed and rotting. Scavengers strip them for wire and seat foam." },
      { name: "the geese", keywords: ["geese", "goose", "infield", "runways"], desc: "Canada geese by the hundred, grazing between the runways. They hiss at anything that comes close." },
    ],
    views: { up: "The control tower, and the light blinking at its top." },
    finds: { easy: ["scrap", "wire", "rag"], medium: ["fuel_can", "duct_tape", "filter_cartridge"], hard: ["fuel_can", "flashlight"] },
  }),
  pdx(Z, 45.5890, -122.5970, {
    id: "pdx_airport_terminal", name: "The Airport Terminal", outdoor: false,
    desc: "A long glass hall, quiet as a church. The famous carpet is still here, teal with its pattern of runway lines, " +
      "worn through to the floor in a path to the gates. Shops and food courts are gutted. A stair behind a security door " +
      "climbs to the control tower.",
    exits: [
      { dir: "out", to: "pdx_airport", kind: "door", desc: "out to the runways" },
      { dir: "up", to: "pdx_control_tower", kind: "climb", desc: "the control tower stair" },
    ],
    spawns: [{ template: "rat_swarm", max: 1, respawnMinutes: 90 }],
    tags: ["shelter", "loot:supplies", "loot:general"],
    scenery: [
      { name: "the carpet", keywords: ["carpet", "floor", "pattern"], desc: "Teal carpet patterned like the runways seen from the tower at night. People used to photograph their feet on it. Some still do." },
      { name: "the departures board", keywords: ["board", "departures", "screens", "flights"], desc: "A dead departures board, its last flights frozen.", read: "SEATTLE: CANCELLED. DENVER: CANCELLED. HONOLULU: CANCELLED. Below, in chalk: ARRIVALS: NONE. DEPARTURES: ON FOOT." },
      { name: "the shops", keywords: ["shops", "food", "court", "kiosks"], desc: "Shuttered shops and an empty food court. A coffee chain's sign still promises a fresh pot." },
    ],
    finds: { easy: ["rag", "paper", "scrap"], medium: ["backpack", "water_bottle", "canned_food"], hard: ["lighter", "flashlight"] },
  }),
  pdx(Z, 45.5892, -122.5968, {
    id: "pdx_control_tower", name: "The Control Tower", outdoor: false,
    desc: "The glass cab at the top of the tower, ringed with consoles and windows. A bank of car batteries feeds a nest of " +
      "radios, and a hand-cranked beacon keeps the light on the roof blinking. The radio operator lives here, listening.",
    exits: [{ dir: "down", to: "pdx_airport_terminal", kind: "climb", desc: "the stair back down" }],
    spawns: [{ template: "pdx_radio_operator", max: 1, respawnMinutes: 30 }],
    tags: ["shelter", "loot:electronics"],
    scenery: [
      { name: "the radios", keywords: ["radios", "consoles", "batteries", "headphones"], desc: "Scanners, ham sets, a military radio, all wired to car batteries. The speakers hiss with static and, now and then, a voice." },
      { name: "the beacon crank", keywords: ["crank", "beacon", "light"], desc: "A crank that charges the beacon's battery.",
        actions: [{ verbs: ["wind", "turn"], label: "Crank the beacon", check: { stat: "end", dc: 8, fail: "Your arms give out before it's charged." }, text: "You crank until your shoulders burn. Above, the beacon blinks brighter: a light anyone in the valley can see.", room: "{name} cranks the tower's beacon.", xp: 5, once: "player", every: 24 }] },
    ],
    views: { view: "The whole Columbia valley: the river, Washington, the airport's grey runways, and Mount Hood standing over the east." },
    finds: { easy: ["wire", "paper"], medium: ["filter_cartridge", "duct_tape"], hard: ["flashlight"] },
  }),
];
