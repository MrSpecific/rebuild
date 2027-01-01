// The Columbia River Gorge: east of Portland along the river, years after the Collapse.
//
//   West Gorge   Troutdale and the Sandy River, the Historic Highway, Crown Point's Vista House,
//                Latourell, Bridal Veil, Multnomah Falls and its lodge, Oneonta Gorge, Horsetail
//   East Gorge   Bonneville Dam (fish ladder, powerhouse, locks), Eagle Creek and Punch Bowl Falls,
//                Cascade Locks and its sternwheeler, the Bridge of the Gods, Stevenson across the
//                river, Hood River and its orchards
//
// Real places, hand-written from public knowledge with approximate coordinates (as in
// src/world/portland/util.ts). Reached from Portland by the long walk out the Banfield freeway.

import { GORGE_STORY_QUESTS } from "./storyline";
import type { Template } from "../../engine/content";
import type { CharacterDef } from "../../engine/dialog";
import type { QuestDef } from "../../engine/quests";
import type { AreaDef, Exit, Zone } from "../../engine/types";
import type { PlaceSeed } from "../atlas";
import { person } from "../portland/characters";

const REGION = "gorge";
const W = "gorge_west", E = "gorge_east";

function g(zone: string, lat: number, lon: number, a: Omit<AreaDef, "zone" | "region" | "coords" | "source">): AreaDef {
  return { ...a, zone, region: REGION, coords: { lat, lon }, source: "hand:gorge" };
}
const stats = (hp: number, str = 10, agi = 10, end = 10, wits = 10) => ({ hp, maxHp: hp, str, agi, end, wits });
const sc = (name: string, keywords: string[], desc: string) => ({ name, keywords, desc });

/** The Gorge's towns: built up, unlike the falls and forest round them. */
const TOWN_ENV = { buildingDensity: 0.35, treeCover: 0.3 };
const WILD = { easy: ["firewood", "wild_greens"], medium: ["medicinal_herbs", "feather"], hard: ["pale_mushrooms"] };
const TOWN = { easy: ["rag", "paper", "scrap"], medium: ["canned_food", "matches", "rope"], hard: ["bandage"] };

export const GORGE_ZONES: Zone[] = [
  {
    id: W, name: "The Columbia Gorge: West", hub: "gorge_multnomah_lodge", region: "pacific_northwest", coords: { lat: 45.5762, lon: -122.1158 },
    desc: "Cliffs, waterfalls and old-growth forest along the river east of Portland. A stone lodge at the foot of Multnomah Falls takes in travellers; the Historic Highway winds between the falls.",
    environment: { terrain: "hills", biome: "temperate_forest", treeCover: 0.75, buildingDensity: 0.03, waterCover: 0.2, elevationM: 120 },
  },
  {
    id: E, name: "The Columbia Gorge: East", hub: "gorge_cascade_locks", region: "pacific_northwest", coords: { lat: 45.6697, lon: -121.8907 },
    desc: "The great dam at Bonneville, the river town of Cascade Locks and its sternwheeler, the toll on the Bridge of the Gods, and far up the river, Hood River's orchards.",
    environment: { terrain: "hills", biome: "temperate_forest", treeCover: 0.6, buildingDensity: 0.05, waterCover: 0.3, elevationM: 60 },
  },
];

const road = (dir: Exit["dir"], to: string, desc: string, hours?: number): Exit =>
  hours ? { dir, to, desc, kind: "overland", overland: { hours } } : { dir, to, desc, kind: "road" };
const trail = (dir: Exit["dir"], to: string, desc: string): Exit => ({ dir, to, desc, kind: "trail" });

export const GORGE_AREAS: AreaDef[] = [
  // ---------------- West ----------------
  g(W, 45.5393, -122.3871, {
    id: "gorge_troutdale", name: "Troutdale", outdoor: true, environment: TOWN_ENV,
    desc: "The Sandy River runs fast and green under Troutdale's bridge, and the short brick main street stops where the Gorge begins. Tents fill the car park of the old outlet mall. People here trade with travellers going east and warn them about it.",
    exits: [
      road("west", "pdx_x_ne_47th_halsey", "back west along the Banfield freeway to Portland, a long walk", 5),
      road("east", "gorge_sandy_bridge", "down to the Sandy River bridge"),
      road("northeast", "gorge_rooster_rock", "out along the freeway by the river to Rooster Rock", 2),
      { dir: "in", to: "gorge_troutdale_store", desc: "into the general store", kind: "door" },
    ],
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the main street", ["main street", "street", "brick", "storefronts"], "A few blocks of old brick storefronts, an antique shop, a bakery with its oven going again."),
      sc("the outlet mall tents", ["tents", "outlet mall", "car park", "mall"], "Tents and tarps among dead cars in a mall car park, a camp of people who walked out of Portland and stopped here."),
    ],
    views: { view: "East, the Gorge opens like a door: dark cliffs on both sides of the river, and cloud caught in the firs." },
    finds: TOWN,
  }),
  g(W, 45.5393, -122.3871, {
    id: "gorge_troutdale_store", name: "Troutdale general store", outdoor: false,
    desc: "The wood floor creaks all the way to the shelves, which hold whatever comes down the river and in from the farms: honey, salt, rope, boots, dried fish. A woodstove in the middle, chairs round it, a big hand-drawn map of the Gorge on the wall.",
    exits: [{ dir: "out", to: "gorge_troutdale", desc: "back out to the street", kind: "door" }],
    environment: { treeCover: 0, building: { kind: "commercial", material: "wood", condition: "intact", floors: 1 } },
    scenery: [
      sc("the shelves", ["shelves", "honey", "salt", "boots", "dried fish"], "Shelves of trade goods with prices in three currencies: dollars, scrap, and 'ask'."),
      { name: "the Gorge map", keywords: ["map", "gorge map", "wall"], desc: "A big map drawn on butcher paper: the river, the falls, the dam, the bridge, Hood River. Notes in many hands.", read: "Notes on the map: VISTA HOUSE - GOOD WATCH. MULTNOMAH LODGE - BEDS, FAIR. DAM - ASK THE KEEPER. BRIDGE OF THE GODS - TOLL, PAY IT. HOOD RIVER - APPLES!! Someone has added in pencil near Multnomah Falls: old Perdition trail, still there if you look." },
      { ...sc("the woodstove", ["woodstove", "stove", "chairs", "fire"], "A pot-bellied stove, a ring of chairs, a kettle. The fire stays lit, with room on top for a cooking pot. The best place to hear news from up the river."), cooking: true },
    ],
    finds: TOWN,
  }),
  g(W, 45.5410, -122.3780, {
    id: "gorge_sandy_bridge", name: "The Sandy River bridge", outdoor: true,
    desc: "An old steel truss bridge over the Sandy River where it meets the Columbia, the water green and cold and loud over the stones. On the far side, the Historic Highway climbs away into the trees. Mergansers fish the riffles.",
    exits: [
      road("west", "gorge_troutdale", "back into Troutdale"),
      road("east", "gorge_corbett", "up the Historic Highway to Corbett"),
      trail("down", "gorge_sandy_beach", "down to the river beach"),
    ],
    spawns: [{ template: "heron", max: 1, respawnMinutes: 180 }],
    scenery: [
      sc("the truss bridge", ["bridge", "truss", "steel", "railing"], "A green-painted steel truss, rust coming through. The deck is sound. The railing is good to lean on, and to hide behind."),
      sc("the Sandy River", ["river", "sandy", "water", "riffles"], "Fast, clear, glacier-cold water off Mount Hood. Smelt used to run here so thick people scooped them with nets."),
    ],
    finds: WILD,
  }),
  g(W, 45.5410, -122.3780, {
    id: "gorge_sandy_beach", name: "Sandy River beach", outdoor: true,
    desc: "A beach of round stones and driftwood where the Sandy meets the Columbia, the big river wide and grey beyond. Fishing lines are tied to sticks along the edge, and a fire ring smokes. It's a good place to catch something, and a bad place to be when the river rises.",
    exits: [trail("up", "gorge_sandy_bridge", "back up to the bridge")],
    scenery: [
      {
        name: "the river", keywords: ["river", "water", "columbia", "lines"], desc: "The Columbia, a mile wide here, and the Sandy pouring into it. The water is cold and clear enough.",
        actions: [{ verbs: ["drink"], label: "Drink from the river", text: "Cold enough to hurt. Clean, more or less.", thirst: 30 }],
      },
      sc("the driftwood", ["driftwood", "logs"], "Bleached logs piled by floods, a fire ring among them. Good shelter from the wind."),
      { ...sc("the fire ring", ["fire ring", "fire", "campfire", "coals"], "A tended driftwood fire burns inside a ring of stones. People fishing from the beach keep a bed of coals ready for their catch."), cooking: true },
    ],
    finds: { easy: ["firewood", "feather"], medium: ["fish", "fish_hook"], hard: ["fishing_line"] },
  }),
  g(W, 45.5466, -122.2386, {
    id: "gorge_rooster_rock", name: "Rooster Rock", outdoor: true,
    desc: "Down on the freeway by the river, under the cliffs of Crown Point: a pillar of basalt standing alone by the water, a sandy beach and a picnic ground, and the lanes of I-84 running on east and west, empty but for the odd burned-out car. It's the quick, flat way along the Gorge, and the exposed one.",
    exits: [
      road("southwest", "gorge_troutdale", "back along the freeway to Troutdale", 2),
      road("east", "gorge_multnomah", "east along the freeway to Multnomah Falls", 2),
    ],
    spawns: [{ template: "heron", max: 1, respawnMinutes: 180 }, { template: "scavenger", max: 1, respawnMinutes: 120 }],
    scenery: [
      sc("Rooster Rock", ["rock", "rooster rock", "pillar", "basalt"], "A lone column of basalt by the river, two hundred feet high, the cliffs of Crown Point towering behind it."),
      sc("the freeway", ["freeway", "i-84", "lanes", "cars", "road"], "Four lanes of cracked concrete along the river, a burned-out car here and there, the median grown up in blackberry."),
      {
        name: "the river", keywords: ["river", "beach", "water", "sand"], desc: "A sandy beach on the Columbia, the water wide and cold.",
        actions: [{ verbs: ["drink"], label: "Drink from the river", text: "Cold, and good enough.", thirst: 30 }],
      },
    ],
    views: { up: "Crown Point's cliffs straight overhead, and the Vista House a tiny dome on top." },
    finds: { easy: ["scrap", "firewood"], medium: ["fish", "fuel_can"], hard: ["oil_can"] },
  }),
  g(W, 45.5306, -122.2920, {
    id: "gorge_corbett", name: "Corbett", outdoor: true, environment: TOWN_ENV,
    desc: "Hay and berries still grow in rows on the bluff at Corbett, right up to where the ground drops into the Gorge. There's a grange hall, a school, and a market under a pole barn. Corbett's people kept their heads down and their fields planted, and it shows.",
    exits: [
      road("west", "gorge_sandy_bridge", "down the Historic Highway to the Sandy River"),
      road("east", "gorge_crown_point", "along the Highway to Crown Point"),
      { dir: "in", to: "gorge_grange_hall", desc: "into the grange hall", kind: "door" },
    ],
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "feral_chicken", max: 2, respawnMinutes: 240 }],
    scenery: [
      sc("the fields", ["fields", "hay", "berries", "farms"], "Hay fields, raspberry canes, rows of potatoes, all worked. A few people bend in the rows."),
      sc("the pole barn market", ["market", "pole barn", "stalls"], "A big open barn with tables of produce, eggs, wool and honey. Barter only."),
    ],
    finds: { easy: ["wild_greens", "egg"], medium: ["potato", "apple"], hard: ["pdx_honey"] },
  }),
  g(W, 45.5306, -122.2920, {
    id: "gorge_grange_hall", name: "Corbett grange hall", outdoor: false, safe: true,
    desc: "Old prize ribbons for pies and pumpkins line the walls of the grange hall. It's long and wooden, with a stage at one end and a kitchen at the other. The grange meets here to settle things, and travellers can sleep on the floor if they help with the dishes.",
    exits: [{ dir: "out", to: "gorge_corbett", desc: "back outside", kind: "door" }],
    environment: { treeCover: 0, building: { kind: "public", material: "wood", condition: "intact", floors: 1 } },
    scenery: [
      sc("the prize ribbons", ["ribbons", "prizes", "walls"], "Blue, red and white ribbons going back eighty years: BEST PIE, LARGEST PUMPKIN, FINEST EWE. The fair still happens, smaller."),
      { ...sc("the kitchen", ["kitchen", "stove", "dishes"], "A big farm kitchen, a wood range, a mountain of dishes. Help, and you eat. The hot range is available for cooking your own ingredients."), cooking: true },
    ],
    finds: TOWN,
  }),
  g(W, 45.5394, -122.2443, {
    id: "gorge_crown_point", name: "Crown Point and the Vista House", outdoor: true,
    desc: "The Vista House stands on a point of rock seven hundred feet above the river, an octagon of stone with a green copper dome and nothing round it but air. The Gorge spreads out east, cliffs and falls and the river shining. The wind here can knock you down.",
    exits: [
      road("west", "gorge_corbett", "back along the Highway to Corbett"),
      road("east", "gorge_latourell", "down the Highway's loops toward Latourell Falls"),
      { dir: "in", to: "gorge_vista_house", desc: "into the Vista House", kind: "door" },
    ],
    scenery: [
      sc("the view", ["view", "gorge", "river", "cliffs", "east"], "The whole Gorge laid out east: the river a mile wide, basalt cliffs, waterfalls like threads, Beacon Rock standing alone far off."),
      sc("the stone wall", ["wall", "parapet", "edge"], "A stone parapet around the point, a long drop on the far side. Something to put your back to in the wind."),
    ],
    views: { view: "East up the Gorge, thirty miles of cliff and river. West, the flat land and Portland's towers, very small." },
    finds: { easy: ["rag", "feather"], medium: ["water_bottle"], hard: ["zippo_lighter"] },
  }),
  g(W, 45.5394, -122.2443, {
    id: "gorge_vista_house", name: "Vista House rotunda", outdoor: false, safe: true,
    desc: "Inside the Vista House: a round room of marble and stained glass under the dome, cold and echoing. A stair climbs to the upper gallery. Someone keeps a fire in the basement and a watch at the windows, and travellers are welcome if they keep the peace.",
    exits: [
      { dir: "out", to: "gorge_crown_point", desc: "back out into the wind", kind: "door" },
      { dir: "up", to: "gorge_vista_gallery", desc: "up the stair to the gallery" },
    ],
    environment: { treeCover: 0, building: { kind: "public", material: "masonry", condition: "damaged", floors: 2 } },
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 60 }],
    scenery: [
      sc("the stained glass", ["glass", "stained glass", "windows", "dome"], "Amber and green glass in the dome, throwing coloured light across the marble when the sun comes out."),
      sc("the marble floor", ["marble", "floor", "rotunda"], "Grey and pink marble, a compass rose set into it. Your footsteps echo up into the dome."),
    ],
    finds: TOWN,
  }),
  g(W, 45.5394, -122.2443, {
    id: "gorge_vista_gallery", name: "Vista House upper gallery", outdoor: true, tags: ["roof"], height: 60,
    desc: "The open gallery round the top of the Vista House, seven hundred feet above the river. From here a watcher can see the whole western Gorge: every road, every fire, every boat. The watch keeps a log in a tin box.",
    exits: [{ dir: "down", to: "gorge_vista_house", desc: "back down the stair" }],
    scenery: [
      sc("the gallery rail", ["rail", "gallery", "view", "windows"], "A stone balcony round the dome. The river below, the cliffs opposite, the Highway winding east between the falls."),
      { name: "the watch log", keywords: ["log", "tin box", "watch log", "box"], desc: "A tin box with a notebook in it, kept dry.", read: "Smoke at Dodson again, three days. Toll crew on the bridge doubled. Boats on the river at night, no lights, going up to the dam. Elk on the Sandy flats. Somebody walking the old Perdition trail above Multnomah, which nobody uses." },
    ],
    finds: { easy: ["feather"], medium: ["paper"], hard: ["headlamp"] },
  }),
  g(W, 45.5390, -122.2180, {
    id: "gorge_latourell", name: "Latourell Falls", outdoor: true,
    desc: "A single white ribbon of water drops two hundred feet off a cliff of yellow-green lichen and columnar basalt into a pool. Spray drifts across the path. Bigleaf maples drip with moss. It's the first of the great falls, and it stops people in their tracks.",
    exits: [
      road("west", "gorge_crown_point", "up the Highway's loops to Crown Point"),
      road("east", "gorge_bridal_veil", "on along the Highway to Bridal Veil"),
    ],
    spawns: [{ template: "deer", max: 1, respawnMinutes: 240 }],
    scenery: [
      {
        name: "the falls", keywords: ["falls", "pool", "water", "spray", "basalt"], desc: "Water falling free off a cliff of six-sided basalt columns, lichen yellow on the rock behind. The pool is ice-cold.",
        actions: [{ verbs: ["drink"], label: "Drink from the pool", text: "Snowmelt and rain off the hills, cold and perfect.", thirst: 35 }],
      },
      sc("the mossy maples", ["maples", "moss", "trees", "ferns"], "Bigleaf maples so thick with moss they look furred, licorice ferns growing in it."),
    ],
    finds: WILD,
  }),
  g(W, 45.5541, -122.1806, {
    id: "gorge_bridal_veil", name: "Bridal Veil", outdoor: true, environment: TOWN_ENV,
    desc: "The mill town here died long before anything else did, and left a white post office, a cemetery on the hill, and the concrete ruins of the lumber mill by the river. A falls drops in two steps behind the trees. Somebody has started the mill race running again.",
    exits: [
      road("west", "gorge_latourell", "back along the Highway to Latourell"),
      road("east", "gorge_wahkeena", "east along the Highway to Wahkeena Falls"),
    ],
    scenery: [
      sc("the post office", ["post office", "office", "letters"], "A tiny white post office, famous once for postmarking wedding invitations. Letters still come and go through it, by hand."),
      sc("the mill ruins", ["mill", "ruins", "mill race", "concrete"], "Concrete foundations of a lumber mill, a channel of water running through them again, turning a little wheel somebody built."),
    ],
    finds: { easy: ["paper", "firewood"], medium: ["note", "nails"], hard: ["dollars"] },
  }),
  g(W, 45.5755, -122.1270, {
    id: "gorge_wahkeena", name: "Wahkeena Falls", outdoor: true,
    desc: "Wahkeena, 'most beautiful', tumbles down a staircase of rock in a dozen leaps, white water against black stone. A little stone bridge crosses it low down. A trail climbs beside it into the forest toward Multnomah.",
    exits: [
      road("west", "gorge_bridal_veil", "back along the Highway to Bridal Veil"),
      road("east", "gorge_multnomah", "a half mile east to Multnomah Falls"),
      { dir: "up", to: "gorge_multnomah_top", desc: "the old Perdition trail, climbing the cliff toward the top of Multnomah Falls", kind: "trail", hidden: { dc: 13 } },
    ],
    scenery: [
      sc("the stone bridge", ["bridge", "stone bridge", "stones"], "A little arched bridge of mossy stone over the creek, the falls tumbling down above it."),
      sc("the cascades", ["falls", "cascades", "water", "creek"], "Water bouncing down a staircase of basalt, more like a hundred small falls than one."),
    ],
    finds: WILD,
  }),
  g(W, 45.5762, -122.1158, {
    id: "gorge_multnomah", name: "Multnomah Falls", outdoor: true,
    desc: "The tallest falls in Oregon: six hundred feet of white water off a cliff in two great drops, with a slim concrete bridge arching across between them. Thunder and spray, even from here. A grand stone lodge stands at its foot, smoke from its chimneys.",
    exits: [
      road("west", "gorge_wahkeena", "west along the Highway to Wahkeena"),
      road("east", "gorge_oneonta", "east along the Highway to Oneonta Gorge"),
      { dir: "in", to: "gorge_multnomah_lodge", desc: "into the stone lodge", kind: "door" },
      road("northwest", "gorge_rooster_rock", "down to the freeway and west along the river to Rooster Rock", 2),
      road("northeast", "gorge_dodson", "down to the freeway and east along the river to the Dodson jam", 2),
      trail("up", "gorge_benson_bridge", "up the switchback path to the bridge"),
    ],
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the falls", ["falls", "water", "spray", "cliff"], "Six hundred and twenty feet of falling water in two drops, with a concrete footbridge spanning the gap between them."),
      sc("the pool", ["pool", "lower falls", "rocks"], "The lower pool, a churn of white water, moss-green boulders round it. Too cold and wild to swim."),
    ],
    views: { up: "The upper falls drop out of the sky, and the thin arch of the Benson Bridge spans the gap halfway up." },
    finds: { easy: ["rag", "paper"], medium: ["water_bottle", "feather"], hard: ["zippo_lighter"] },
  }),
  g(W, 45.5762, -122.1158, {
    id: "gorge_multnomah_lodge", name: "Multnomah Falls Lodge", outdoor: false, safe: true,
    desc: "A stone and timber lodge from the 1920s with steep roofs and big fireplaces, the falls roaring just outside its windows. It's an inn again: beds upstairs, a dining room full of travellers, stew always on. The lodge keeper runs it like a ship.",
    exits: [{ dir: "out", to: "gorge_multnomah", desc: "back out to the falls", kind: "door" }],
    environment: { treeCover: 0, building: { kind: "commercial", material: "masonry", condition: "intact", floors: 3 } },
    spawns: [{ template: "gorge_lodge_keeper", max: 1, respawnMinutes: 30 }, { template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      { ...sc("the great fireplace", ["fireplace", "fire", "hearth", "stone"], "A fireplace you could stand in, fieldstone to the ceiling, a fire going day and night. A cooking grate at one side is kept clear for travelers' food."), cooking: true },
      sc("the dining room", ["dining room", "tables", "stew", "travellers"], "Long tables, travellers from every direction, bowls of stew and talk of the road."),
      { name: "the guest book", keywords: ["guest book", "book", "register"], desc: "A fat guest book on a stand by the door.", read: "Names, dates, where from and where to. 'Portland to Hood River, for apples.' 'Stevenson to Portland, for my sister.' 'The dam, for work.' Someone has written: 'Perdition trail is passable. Don't tell the keeper I went.'" },
    ],
    finds: TOWN,
  }),
  g(W, 45.5766, -122.1153, {
    id: "gorge_benson_bridge", name: "The Benson Bridge", outdoor: true,
    desc: "You're halfway up the cliff on a slender concrete footbridge, with the upper falls crashing down right in front of you and the lower ones starting under your feet. Spray soaks everything. The path switchbacks on up the cliff toward the top. You have to shout to be heard.",
    exits: [
      trail("down", "gorge_multnomah", "back down the path to the lodge"),
      trail("up", "gorge_multnomah_top", "up eleven switchbacks to the top of the falls"),
    ],
    scenery: [
      { ...sc("the upper falls", ["upper falls", "falls", "water", "spray"], "Five hundred feet of water dropping right before your face. The bridge trembles with it. The rushing water is out of reach beyond the rail."), waterSource: { quality: "raw", accessible: false } },
      sc("the bridge rail", ["rail", "bridge", "railing"], "A low concrete rail, slick with spray. Don't lean on it."),
    ],
    finds: { easy: ["feather"], medium: ["water_bottle"], hard: ["dollars"] },
  }),
  g(W, 45.5751, -122.1164, {
    id: "gorge_multnomah_top", name: "Top of Multnomah Falls", outdoor: true, height: 50,
    desc: "The creek runs calm through the forest up here, then slides over the edge. A wooden platform juts out over the drop, the lodge's roofs tiny far below and the river beyond. Trails go off into the woods, and one, overgrown and unmarked, heads west along the cliff.",
    exits: [
      trail("down", "gorge_benson_bridge", "down the switchbacks"),
      { dir: "west", to: "gorge_wahkeena", desc: "the old Perdition trail, along the cliff edge to Wahkeena", kind: "trail", hidden: { dc: 13 } },
    ],
    spawns: [{ template: "deer", max: 1, respawnMinutes: 240 }],
    scenery: [
      sc("the platform", ["platform", "edge", "drop", "view"], "A wooden platform over the lip of the falls. The water vanishes under your feet, and six hundred feet below, the lodge and the river."),
      {
        name: "Multnomah Creek", keywords: ["creek", "water", "stream"], desc: "The creek, calm and clear, running toward the edge.",
        actions: [{ verbs: ["drink"], label: "Drink from the creek", text: "The cleanest water in the Gorge. You can taste the forest in it.", thirst: 35 }],
      },
    ],
    finds: WILD,
  }),
  g(W, 45.5896, -122.0753, {
    id: "gorge_oneonta", name: "Oneonta Gorge", outdoor: true,
    desc: "A slot canyon opens off the Highway, its walls of mossy basalt a hundred feet high and only a few yards apart, Oneonta Creek running out of it over the stones. A logjam blocks the mouth. Beyond it you have to wade.",
    exits: [
      road("west", "gorge_multnomah", "west along the Highway to Multnomah Falls"),
      road("east", "gorge_horsetail", "a quarter mile east to Horsetail Falls"),
      { dir: "in", to: "gorge_oneonta_slot", desc: "over the logjam and into the canyon, wading", kind: "trail" },
    ],
    scenery: [
      sc("the logjam", ["logjam", "logs", "jam"], "A tangle of huge logs jammed in the canyon mouth by floods. Climbable, slick, and good to hide behind."),
      sc("the canyon walls", ["walls", "canyon", "basalt", "moss"], "Sheer walls dripping with moss and ferns, so close you could almost touch both."),
    ],
    finds: WILD,
  }),
  g(W, 45.5875, -122.0747, {
    id: "gorge_oneonta_slot", name: "Inside Oneonta Gorge", outdoor: true,
    desc: "Waist-deep in cold green water between walls that nearly meet overhead, the light coming down soft and green. At the end, a waterfall pours into a round pool. It's very quiet but for the water. Above the falls, someone has bolted a ladder into the rock.",
    exits: [
      { dir: "out", to: "gorge_oneonta", desc: "wade back out over the logjam", kind: "trail" },
      { dir: "up", to: "gorge_triple_falls", desc: "up the bolted ladder beside the falls", kind: "climb", hidden: { dc: 12 } },
    ],
    scenery: [
      sc("the pool", ["pool", "water", "falls", "waterfall"], "A round pool at the end of the slot, a falls pouring into it. The water is very cold and very green."),
      sc("the bolted ladder", ["ladder", "bolts", "rungs"], "Rebar rungs hammered into the rock beside the falls, rust-red and slick. Someone made a way up."),
    ],
    finds: { easy: ["feather"], medium: ["fish"], hard: ["zippo_lighter"] },
  }),
  g(W, 45.5844, -122.0731, {
    id: "gorge_triple_falls", name: "Triple Falls camp", outdoor: true,
    desc: "Oneonta Creek splits in three here and drops into a basin, above the slot where most people turn back. Beside it is a hidden camp: a tarp shelter, a smokehouse for fish, and a view down the canyon. Somebody lives up here who doesn't want visitors, and keeps the ladder for themselves.",
    exits: [
      { dir: "down", to: "gorge_oneonta_slot", desc: "down the ladder into the canyon", kind: "climb" },
      { dir: "east", to: "gorge_horsetail", desc: "a faint trail along the ridge, down to Horsetail Falls", kind: "trail", hidden: { dc: 11 } },
    ],
    spawns: [{ template: "scavenger", max: 1, respawnMinutes: 120 }],
    scenery: [
      sc("Triple Falls", ["triple falls", "falls", "basin", "water"], "The creek splitting into three white falls side by side, dropping into a deep basin."),
      { name: "the smokehouse", keywords: ["smokehouse", "fish", "smoke", "rack"], desc: "A little smokehouse of cedar boards, fish on racks inside.", actions: [{ verbs: ["search", "take"], label: "Search the smokehouse", once: "player", give: { template: "pdx_smoked_salmon" }, text: "You take one smoked fish from the rack. Only one. Whoever lives here will count.", room: "{name} helps themselves from the smokehouse." }] },
    ],
    finds: { easy: ["firewood", "feather"], medium: ["fish", "fishing_line"], hard: ["pdx_smoked_salmon"] },
  }),
  g(W, 45.5903, -122.0687, {
    id: "gorge_horsetail", name: "Horsetail Falls", outdoor: true,
    desc: "The falls swings out from the cliff like a horse's tail, right beside the Highway, and lands in a pool with a rock wall round it. Beyond it the old road runs on east into the jammed freeway at Dodson, and a footpath, the Gorge Trail, climbs off into the woods to go the long way round.",
    exits: [
      road("west", "gorge_oneonta", "back west to Oneonta Gorge"),
      road("east", "gorge_dodson", "east to Dodson, where the freeway is jammed", 1),
      { dir: "up", to: "gorge_triple_falls", desc: "a faint trail up the ridge behind the falls", kind: "trail", hidden: { dc: 11 } },
      { dir: "northeast", to: "gorge_bonneville", desc: "the Gorge Trail through the woods above the freeway, the long way round Dodson to the dam", kind: "trail", overland: { hours: 4 } },
    ],
    scenery: [
      sc("the horsetail", ["falls", "horsetail", "pool", "water"], "A falls that flares out wide at the bottom, splashing into a walled pool by the road."),
    ],
    finds: WILD,
  }),
  g(W, 45.6044, -122.0371, {
    id: "gorge_dodson", name: "The Dodson jam", outdoor: true,
    desc: "Where the old Highway rejoins the freeway, both roads are choked for a mile with trucks, campers and cars, jammed nose to tail and rusted together. Raiders use the jam as a fort: smoke from inside trailers, a lookout on a cab roof. The way east goes through it or around it.",
    exits: [
      road("west", "gorge_horsetail", "back west to Horsetail Falls", 1),
      road("east", "gorge_bonneville", "on east to Bonneville Dam", 2),
      road("northwest", "gorge_multnomah", "west along the freeway by the river to Multnomah Falls", 2),
    ],
    spawns: [{ template: "raider", max: 2, respawnMinutes: 120 }, { template: "pdx_rust_gunner", max: 1, respawnMinutes: 240 }],
    scenery: [
      sc("the jammed trucks", ["trucks", "jam", "trailers", "campers", "cars"], "A mile of dead vehicles, rusted into one long wall. Plenty of steel to hide behind, and plenty for others to hide behind too."),
      sc("the cab-roof lookout", ["lookout", "cab", "roof"], "A sheet of plywood on a truck cab roof, a chair on it, an empty chair now."),
    ],
    finds: { easy: ["scrap", "rag"], medium: ["fuel_can", "oil_can", "wire"], hard: ["ammo_22lr"] },
  }),

  // ---------------- East ----------------
  g(E, 45.6440, -121.9406, {
    id: "gorge_bonneville", name: "Bonneville Dam", outdoor: true,
    desc: "The great dam spans the Columbia here, concrete and steel from shore to island to shore, the river backed up into a lake above it and roaring out below. Powerhouses, spillway gates, fish ladders, a navigation lock. Lights burn in some of its windows. Nobody agrees on what it's doing now.",
    exits: [
      road("west", "gorge_dodson", "west toward the Dodson jam", 2),
      { dir: "southwest", to: "gorge_horsetail", desc: "the Gorge Trail through the woods, the long way round Dodson to Horsetail Falls", kind: "trail", overland: { hours: 4 } },
      road("east", "gorge_eagle_creek", "east to Eagle Creek"),
      { dir: "north", to: "gorge_fish_ladder", desc: "across to Bradford Island and the fish ladder", kind: "road" },
      { dir: "in", to: "gorge_powerhouse", desc: "into the powerhouse", kind: "door" },
      { dir: "northeast", to: "gorge_navigation_lock", desc: "along the shore to the navigation lock", kind: "road" },
    ],
    spawns: [{ template: "gorge_dam_keeper", max: 1, respawnMinutes: 30 }],
    scenery: [
      sc("the dam", ["dam", "spillway", "gates", "gate", "ninth gate", "concrete"], "A wall of concrete across the river, spillway gates along its top. Water thunders out of some; others are shut."),
      sc("the lit windows", ["windows", "lights", "powerhouse"], "Lights in the powerhouse windows, steady. Electricity, here. People walk a long way to see it."),
    ],
    finds: { easy: ["scrap", "wire"], medium: ["copper_coil", "battery_cells"], hard: ["led_module"] },
  }),
  g(E, 45.6440, -121.9406, {
    id: "gorge_powerhouse", name: "Bonneville powerhouse", outdoor: false,
    desc: "A row of giant generators is set in the floor, each as round as a pond, and the hall they're in is longer than you can see in the dimness. The air hums. A few of the turbines below are turning. A control room with banks of dials overlooks the floor through a long window.",
    exits: [{ dir: "out", to: "gorge_bonneville", desc: "back out", kind: "door" }],
    environment: { treeCover: 0, building: { kind: "industrial", material: "concrete", condition: "damaged", floors: 3 } },
    scenery: [
      sc("the generators", ["generators", "turbines", "floor", "hum"], "A row of huge round generator housings, each the size of a house, set into the floor. You can feel which ones are turning through your boots."),
      sc("the control room", ["control room", "dials", "window", "gauges"], "A long room of dials and switches behind glass, some needles moving. A chair, a thermos, a logbook."),
    ],
    finds: { easy: ["wire", "scrap"], medium: ["copper_coil", "battery_cells", "radio_battery"], hard: ["led_flashlight"] },
  }),
  g(E, 45.6447, -121.9417, {
    id: "gorge_fish_ladder", name: "The Bonneville fish ladder", outdoor: true,
    desc: "On Bradford Island, a staircase of concrete pools climbs beside the dam, water spilling from step to step. In season the salmon come up it in their thousands, leaping from pool to pool. A viewing room below has windows into the water.",
    exits: [
      { dir: "south", to: "gorge_bonneville", desc: "back across to the dam", kind: "road" },
      { dir: "east", to: "gorge_navigation_lock", desc: "along the island walkway to the navigation lock", kind: "road" },
    ],
    spawns: [{ template: "heron", max: 1, respawnMinutes: 180 }],
    scenery: [
      sc("the ladder pools", ["ladder", "pools", "steps", "salmon", "fish"], "Concrete pools stepping up beside the dam, water spilling down. Salmon flicker in them, resting before the next leap."),
      sc("the counting window", ["window", "counting window", "viewing room"], "Thick windows into the ladder, where people counted fish for eighty years. Someone still does: a tally sheet is taped to the glass."),
    ],
    finds: { easy: ["feather"], medium: ["fish"], hard: ["fish"] },
  }),
  g(E, 45.6452, -121.9364, {
    id: "gorge_navigation_lock", name: "Bonneville navigation lock", outdoor: true,
    desc: "Sixty feet of wet concrete wall goes up on either side of the water in the lock, with great steel gates at both ends. Boats still come up the river and wait here to be lifted. A control house stands over the upper gates.",
    exits: [
      { dir: "southwest", to: "gorge_bonneville", desc: "back along the shore to the dam", kind: "road" },
      { dir: "west", to: "gorge_fish_ladder", desc: "along the island walkway to the fish ladder", kind: "road" },
      road("east", "gorge_cascade_locks", "along the river shore on the old portage road to Cascade Locks", 1),
    ],
    scenery: [
      sc("the lock gates", ["gates", "lock", "steel"], "Gates of riveted steel as tall as a building. When they move, the ground shakes."),
      sc("the waiting boats", ["boats", "barge", "tug"], "A tug and a barge, a fishing boat, a raft of logs, all waiting below the lower gate."),
    ],
    finds: { easy: ["rope", "scrap"], medium: ["wire", "oil_can"], hard: ["paracord"] },
  }),
  g(E, 45.6416, -121.9195, {
    id: "gorge_eagle_creek", name: "Eagle Creek", outdoor: true,
    desc: "The trail up Eagle Creek starts behind the ponds of a fish hatchery and goes straight into a canyon of moss and cliffs. The trail was blasted out of the rock a century ago, with cables bolted to the wall where it's narrowest.",
    exits: [
      road("west", "gorge_bonneville", "west to the dam"),
      road("east", "gorge_cascade_locks", "east to Cascade Locks"),
      trail("south", "gorge_punch_bowl", "up the Eagle Creek trail to Punch Bowl Falls"),
    ],
    spawns: [{ template: "black_bear", max: 1, respawnMinutes: 360 }],
    scenery: [
      sc("the hatchery ponds", ["hatchery", "ponds", "raceways"], "Long concrete ponds where salmon were raised. A few people raise them again."),
      sc("the cable", ["cable", "cliff", "wall"], "A steel cable bolted to the cliff along the trail. Hold on."),
    ],
    finds: WILD,
  }),
  g(E, 45.6197, -121.8961, {
    id: "gorge_punch_bowl", name: "Punch Bowl Falls", outdoor: true,
    desc: "Eagle Creek pours through a notch into a perfect round bowl of rock, deep green and ringed with moss. It's one of the most beautiful places anyone has ever seen. A faint path climbs on into the trees where nobody seems to go.",
    exits: [
      trail("north", "gorge_eagle_creek", "back down the trail to the river"),
      { dir: "south", to: "gorge_wy_east_camp", desc: "a faint path into the trees", kind: "trail", hidden: { dc: 12 } },
    ],
    scenery: [
      {
        name: "the punch bowl", keywords: ["bowl", "punch bowl", "pool", "falls", "water"], desc: "A round green pool under a falls, like a bowl carved for it.",
        actions: [{ verbs: ["drink"], label: "Drink from the pool", text: "Clear and cold, straight off the mountain.", thirst: 35 }],
      },
    ],
    finds: WILD,
  }),
  g(E, 45.6050, -121.8890, {
    id: "gorge_wy_east_camp", name: "Hidden camp above Eagle Creek", outdoor: true,
    desc: "You could pass right below this camp on the trail and never know it. It's tucked under a rock overhang high above the creek: a fire pit, a cache of tins, a bow hanging from a peg, and a view of the creek canyon. Whoever uses it is careful, and away.",
    exits: [{ dir: "north", to: "gorge_punch_bowl", desc: "back down the faint path", kind: "trail" }],
    scenery: [
      sc("the overhang", ["overhang", "rock", "shelter"], "A deep overhang of basalt, dry underneath, the back of it black with old smoke."),
      { name: "the cache", keywords: ["cache", "tins", "bow", "peg"], desc: "Tins stacked against the rock, a bow on a peg.", actions: [{ verbs: ["search", "take"], label: "Search the cache", once: "area", when: "!cache=taken", set: { cache: "taken" }, give: { template: "pdx_compound_bow" }, text: "You lift the bow off its peg. Good bow. Someone will miss it.", room: "{name} takes the bow from the cache." }], states: [{ when: "cache=taken", desc: "Tins stacked against the rock, and an empty peg where a bow hung." }] },
    ],
    finds: { easy: ["firewood"], medium: ["canned_food", "pdx_arrow"], hard: ["pdx_arrow"] },
  }),
  g(E, 45.6697, -121.8907, {
    id: "gorge_cascade_locks", name: "Cascade Locks", outdoor: true, safe: true, environment: TOWN_ENV,
    desc: "Cascade Locks has one long main street, on a strip of flat land with cliffs on one side and river on the other. Its cafés and motels are alive again with people who make their living off the water. The Bridge of the Gods arches over the river to the west. Everyone here knows the river, and everyone here knows the toll.",
    exits: [
      road("west", "gorge_eagle_creek", "west to Eagle Creek"),
      road("southwest", "gorge_bridge_of_gods", "to the Bridge of the Gods"),
      road("northwest", "gorge_navigation_lock", "down the old portage road along the river to the dam's navigation lock", 1),
      road("north", "gorge_marine_park", "down to the marine park and the sternwheeler"),
      road("east", "gorge_hood_river", "the long road east to Hood River", 5),
      { dir: "in", to: "gorge_cascade_cafe", desc: "into the café", kind: "door" },
    ],
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the main street", ["main street", "street", "motels", "cafes"], "A long street of motels, a couple of cafés, a fish market, all busy."),
      sc("the cliffs", ["cliffs", "mountains", "ridge"], "Cliffs and forest rising straight up behind the town, clouds caught on the ridge."),
    ],
    finds: TOWN,
  }),
  g(E, 45.6697, -121.8907, {
    id: "gorge_cascade_cafe", name: "Cascade Locks café", outdoor: false, safe: true,
    desc: "A diner with red booths and a long counter, a woodstove where the grill was, smelling of fish and coffee substitute. River people sit here between boats and swap news. A board of who's going where, and who needs a hand, hangs by the door.",
    exits: [{ dir: "out", to: "gorge_cascade_locks", desc: "back out to the street", kind: "door" }],
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    environment: { treeCover: 0, building: { kind: "commercial", material: "wood", condition: "intact", floors: 1 } },
    scenery: [
      sc("the booths", ["booths", "counter", "river people"], "Red vinyl booths, a long counter of stools. Everyone's talking about water levels."),
      { name: "the board", keywords: ["board", "notes", "who's going where"], desc: "A corkboard by the door, thick with notes.", read: "NEED: HANDS FOR THE PADDLEWHEEL, WOOD PAID IN PASSAGE. GOING: HOOD RIVER THURSDAY, ROOM FOR TWO. WARNING: TOLL UP AGAIN. FOUND: ONE BOOT. LOST: THE OTHER BOOT." },
      { name: "the cooking stove", keywords: ["cooking stove", "stove", "grill", "hob"], cooking: true, desc: "A maintained woodstove stands where the old grill used to be. There is room on the hot iron to cook your own ingredients between the café's pans." },
    ],
    finds: TOWN,
  }),
  g(E, 45.6676, -121.8850, {
    id: "gorge_marine_park", name: "Cascade Locks marine park", outdoor: true,
    desc: "A grassy park on a little island by the old canal locks, the river wide and wind-whipped beyond. A white sternwheeler, the Columbia Gorge, is tied up at the dock, smoke rising from her stack. Kids fish off the breakwater.",
    exits: [
      road("south", "gorge_cascade_locks", "back up to the main street"),
      { dir: "in", to: "gorge_sternwheeler", desc: "up the gangway onto the sternwheeler", kind: "door" },
      { dir: "northwest", to: "gorge_stevenson", desc: "a Stevenson boat, slipping across the river at dusk, no toll", kind: "boat", hidden: { dc: 12 } },
      { dir: "east", to: "gorge_hood_waterfront", desc: "a kite-sail barge upriver to Hood River, riding the wind", kind: "boat", overland: { hours: 3 } },
    ],
    scenery: [
      sc("the old canal locks", ["locks", "canal", "stones"], "The old stone canal locks from the 1890s that gave the town its name, half full of water and reeds."),
      sc("the breakwater", ["breakwater", "dock", "river"], "A rock breakwater, fishing lines, the river grey and choppy with wind."),
    ],
    finds: { easy: ["feather", "rag"], medium: ["fish", "fish_hook"], hard: ["fishing_line"] },
  }),
  g(E, 45.6676, -121.8850, {
    id: "gorge_sternwheeler", name: "The sternwheeler Columbia Gorge", outdoor: false, safe: true,
    desc: "Three white decks go up like a wedding cake, with a big red paddlewheel at the back. The Columbia Gorge burns wood these days. She carries people and goods up the river to Hood River when there's wood to burn and water to float her, three dollars a head. The captain runs her from the wheelhouse.",
    exits: [
      { dir: "out", to: "gorge_marine_park", desc: "down the gangway to the dock", kind: "door" },
      { dir: "east", to: "gorge_hood_waterfront", desc: "up the river to Hood River on the sternwheeler, when she sails", kind: "boat", overland: { hours: 2 }, fare: { template: "dollars", qty: 3, waivedBy: "gorge_free_passage" }, oneWay: true },
    ],
    environment: { treeCover: 0, building: { kind: "vehicle", material: "metal", condition: "intact", floors: 3 } },
    spawns: [{ template: "gorge_captain", max: 1, respawnMinutes: 30 }],
    scenery: [
      sc("the paddlewheel", ["paddlewheel", "wheel", "paddles"], "A great red wheel of wooden paddles at the stern, dripping."),
      sc("the boiler", ["boiler", "firebox", "wood"], "A wood-fired boiler, a stack of split wood beside it that never seems big enough."),
      sc("the wheelhouse", ["wheelhouse", "wheel", "helm"], "A little glassed room on the top deck, a wooden wheel taller than a person, a brass speaking tube."),
    ],
    finds: TOWN,
  }),
  g(E, 45.6626, -121.9024, {
    id: "gorge_bridge_of_gods", name: "The Bridge of the Gods", outdoor: true,
    desc: "They named this bridge for one made of stone that fell into the river long ago, in the days when gods walked on it. This one is steel cantilever, high over the Columbia. A toll crew holds the Oregon end with a barrier of cars and a booth. Hikers on the long trail from Mexico to Canada used to cross here. Some still do.",
    exits: [
      road("northeast", "gorge_cascade_locks", "back into Cascade Locks"),
      { dir: "north", to: "gorge_stevenson", desc: "across the bridge to Washington, paying the toll", kind: "road", fare: { template: "dollars", qty: 2 } },
    ],
    spawns: [{ template: "gorge_toll_boss", max: 1, respawnMinutes: 30 }, { template: "gorge_toll_hand", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the toll booth", ["booth", "toll booth", "barrier", "cars"], "An old toll booth, still in use, behind a barrier of cars pushed end to end. Good steel to stand behind."),
      sc("the steel span", ["span", "bridge", "steel", "deck"], "A green steel truss high over the river, its deck a grid you can see the water through."),
    ],
    views: { down: "Through the steel grid of the deck, the river, a long way down, moving fast." },
    finds: { easy: ["scrap", "rag"], medium: ["dollars", "wire"], hard: ["ammo_22lr"] },
  }),
  g(E, 45.6957, -121.8845, {
    id: "gorge_stevenson", name: "Stevenson, Washington", outdoor: true, environment: TOWN_ENV,
    desc: "Boats lie upside down all along the waterfront park at Stevenson, on the Washington shore. Behind them there's a main street, and a lodge up the hill. Stevenson's people run boats across to the Oregon side to avoid the toll, quietly, and grow apples and hay on the slopes.",
    exits: [
      { dir: "south", to: "gorge_bridge_of_gods", desc: "back across the Bridge of the Gods, paying the toll", kind: "road", fare: { template: "dollars", qty: 2 } },
      { dir: "southeast", to: "gorge_marine_park", desc: "a quiet boat across the river with the Stevenson boatmen, no toll", kind: "boat" },
    ],
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "elk", max: 1, respawnMinutes: 360 }],
    scenery: [
      sc("the waterfront", ["waterfront", "boats", "dock"], "A park on the river, boats pulled up on the grass, nets drying."),
      sc("the slopes", ["slopes", "orchards", "hay"], "Orchards and hay fields climbing toward the Washington mountains."),
    ],
    finds: TOWN,
  }),
  g(E, 45.7054, -121.5215, {
    id: "gorge_hood_river", name: "Hood River", outdoor: true, environment: TOWN_ENV,
    desc: "The wind comes straight up Hood River's steep streets and takes anything that isn't tied down. This is where the Gorge blows hardest. The old windsurfers' and kiteboarders' beach is a boatyard now, and the valley behind the town is all orchards: apples, pears, cherries. Mount Hood stands right over it, huge and white.",
    exits: [
      road("west", "gorge_cascade_locks", "the long road back west to Cascade Locks", 5),
      road("south", "gorge_fruit_loop", "up into the orchard valley"),
      road("north", "gorge_hood_waterfront", "down to the waterfront"),
    ],
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      sc("the steep streets", ["streets", "town", "hill"], "Streets climbing the hill in steps, brick shops, a hotel, a brewery with its doors open."),
      sc("Mount Hood", ["mountain", "mount hood", "hood"], "The mountain, close and enormous, glaciers shining. On a clear day it fills half the sky."),
    ],
    views: { south: "Mount Hood, so close you can see the glaciers." },
    finds: { easy: ["apple", "rag"], medium: ["pdx_hard_cider", "canned_food"], hard: ["pdx_honey"] },
  }),
  g(E, 45.7120, -121.5150, {
    id: "gorge_hood_waterfront", name: "Hood River waterfront", outdoor: true,
    desc: "The wind tears across the river in whitecaps, and people used to come from all over the world to be dragged about by it. The kiteboarders' beach is a boatyard now: sailing barges built from salvage, their sails made from a hundred kites stitched together. The wind here can carry a boat upstream against the current.",
    exits: [
      road("south", "gorge_hood_river", "back up into town"),
      { dir: "west", to: "gorge_marine_park", desc: "a kite-sail barge downriver to Cascade Locks", kind: "boat", overland: { hours: 3 } },
    ],
    scenery: [
      sc("the kite sails", ["sails", "kites", "barges", "boats"], "Sails stitched from old kites in every colour, on barges of salvaged steel. They look ridiculous and go like the wind."),
      sc("the whitecaps", ["river", "whitecaps", "wind", "water"], "The river torn white by the wind, which never stops here."),
    ],
    finds: { easy: ["rag", "rope"], medium: ["paracord", "fish"], hard: ["sewing_kit"] },
  }),
  g(E, 45.6600, -121.5500, {
    id: "gorge_fruit_loop", name: "The Hood River orchards", outdoor: true,
    desc: "Orchards fill the valley under the mountain: apples, pears, cherries, in rows that go on for miles, kept by families who never left. Ladders lean in the trees. A big red barn by the road is the packing house, and the orchard keeper's.",
    exits: [
      road("north", "gorge_hood_river", "back down into Hood River"),
      { dir: "in", to: "gorge_packing_barn", desc: "into the packing barn", kind: "door" },
    ],
    spawns: [{ template: "deer", max: 2, respawnMinutes: 240 }],
    scenery: [
      { name: "the orchards", keywords: ["orchards", "trees", "apples", "pears", "cherries", "ladders"], desc: "Row after row of fruit trees, ladders in them, the windfalls thick on the ground.", actions: [{ verbs: ["pick", "gather"], label: "Pick up windfalls", once: "player", give: { template: "apple", qty: 3 }, text: "You fill your hands with windfall apples. Bruised, sweet.", room: "{name} gathers windfalls." }] },
    ],
    finds: { easy: ["apple", "firewood"], medium: ["apple", "egg"], hard: ["pdx_honey"] },
  }),
  g(E, 45.6600, -121.5500, {
    id: "gorge_packing_barn", name: "The packing barn", outdoor: false, safe: true,
    desc: "You can smell the apples from the road. Inside the big red barn there are sorting tables, bins stacked to the rafters, a cider press turning by hand, and crates going out by cart and boat. The orchard keeper runs it from a table by the door.",
    exits: [{ dir: "out", to: "gorge_fruit_loop", desc: "back out to the orchards", kind: "door" }],
    environment: { treeCover: 0, building: { kind: "commercial", material: "wood", condition: "intact", floors: 2 } },
    spawns: [{ template: "gorge_orchardist", max: 1, respawnMinutes: 30 }],
    scenery: [
      sc("the cider press", ["press", "cider press", "cider"], "A big wooden screw press, two people turning it, golden juice running into a barrel."),
      sc("the sorting tables", ["tables", "bins", "crates"], "Long tables where apples are sorted: perfect, good, cider. Nothing is wasted."),
    ],
    finds: { easy: ["apple"], medium: ["pdx_hard_cider", "sweet_cider"], hard: ["dry_cider"] },
  }),
];

export const GORGE_PLACES: PlaceSeed[] = [
  { id: "gorge_troutdale", name: "Troutdale", kind: "plaza" },
  { id: "gorge_corbett", name: "Corbett", kind: "farm" },
  { id: "gorge_crown_point", name: "Crown Point and the Vista House", kind: "landmark" },
  { id: "gorge_multnomah", name: "Multnomah Falls", kind: "landmark" },
  { id: "gorge_oneonta", name: "Oneonta Gorge", kind: "trail" },
  { id: "gorge_bonneville", name: "Bonneville Dam", kind: "industrial" },
  { id: "gorge_cascade_locks", name: "Cascade Locks", kind: "plaza" },
  { id: "gorge_marine_park", name: "Cascade Locks marine park", kind: "dock" },
  { id: "gorge_fruit_loop", name: "The Hood River orchards", kind: "farm" },
];

/** Ways in from Portland: added to Portland's rooms (their back half lives on the Gorge rooms). */
export const GORGE_LINKS: [string, Exit][] = [
  ["pdx_x_ne_47th_halsey", { dir: "east", to: "gorge_troutdale", desc: "east along the Banfield freeway, out of the city to Troutdale, a long walk", kind: "overland", overland: { hours: 5 } }],
];

// Streams that flood are listed in src/world/crossings.ts with the rest.

export const GORGE_TEMPLATES: Record<string, Template> = {
  gorge_lodge_keeper: {
    kind: "npc", name: "the lodge keeper", keywords: ["keeper", "lodge keeper", "innkeeper", "host"],
    desc: "Apron over a wool sweater, a ring of keys on the belt, a voice that carries over the falls. They run Multnomah Falls Lodge like a ship, and everyone in the Gorge passes through. Try 'talk keeper'.",
    stats: stats(14, 11, 10, 12, 13),
    npc: {
      temper: "defensive", role: "survivor", attack: { damage: "1d4", verb: "swings a ladle at", styles: ["bash"] },
      talk: ["\"Beds upstairs, stew on the fire, boots off at the door.\"", "\"The Perdition trail? Closed. It's closed for a reason.\"", "\"Want news? Sit by the fire long enough and it'll find you.\""],
    },
    attrs: { quests: ["gorge_word_up_the_river"] },
  },
  gorge_dam_keeper: {
    kind: "npc", name: "the dam keeper", keywords: ["keeper", "dam keeper", "engineer", "operator"],
    desc: "Hard hat, ear defenders round the neck, oil to the elbows, and the tired eyes of someone who has kept a dam going on their own for too long. Try 'talk dam keeper'.",
    stats: stats(15, 12, 9, 13, 15),
    npc: {
      temper: "defensive", role: "guard", attack: { damage: "1d6", verb: "swings a big wrench at", styles: ["bash"] },
      talk: ["\"Don't touch anything in the powerhouse. I mean anything.\"", "\"She's eighty-odd years old and she still turns. Mostly.\"", "\"The fish come up the ladder whether we want them to or not. Good for them.\""],
    },
    attrs: { quests: ["gorge_parts_for_the_dam"] },
  },
  gorge_captain: {
    kind: "npc", name: "the captain", keywords: ["captain", "skipper", "pilot"],
    desc: "A captain's cap gone soft with age, a beard full of woodsmoke, hands like rope. They know every rock and current between the dam and Hood River. Try 'talk captain'.",
    stats: stats(14, 12, 10, 12, 13),
    npc: {
      temper: "passive", role: "survivor",
      talk: ["\"No wood, no steam. No steam, no paddle. Simple as that.\"", "\"The wind goes upriver all summer. We use it.\"", "\"Toll on the bridge? Not on my boat.\""],
    },
    attrs: { quests: ["gorge_wood_for_the_wheel"] },
  },
  gorge_toll_boss: {
    kind: "npc", name: "the toll boss", keywords: ["toll boss", "boss", "collector", "toll"],
    desc: "A heavy coat with a hi-vis vest over it, a cash box on a strap, a shotgun on a sling, and the air of someone who has decided they own a bridge. Try 'talk toll boss'.",
    stats: stats(18, 13, 11, 13, 12),
    npc: {
      temper: "defensive", role: "guard", attack: { damage: "1d8", verb: "clubs with the shotgun stock at", styles: ["bash"] },
      talk: ["\"Two dollars to cross. Same for everybody. Fair's fair.\"", "\"We keep the bridge up, we keep the raiders off it. That costs.\"", "\"Boats across at night? Don't know anything about that.\""],
    },
    attrs: { quests: ["gorge_second_opinion"] },
  },
  gorge_toll_hand: {
    kind: "npc", name: "a toll hand", keywords: ["toll hand", "hand", "crew", "toll crew", "guard"],
    desc: "One of the toll crew: hi-vis vest over layers of wool, a club or a rifle, cold hands round a tin mug. They watch the road and the river and leave the talking to the boss.",
    stats: stats(14, 12, 11, 12, 10),
    npc: {
      temper: "defensive", role: "guard", attack: { damage: "1d6", verb: "swings a club at", styles: ["bash"] },
      talk: ["\"Talk to the boss.\"", "\"Two dollars. Boss's rules.\"", "\"Quiet on the river tonight. Too quiet.\""],
    },
  },
  gorge_orchardist: {
    kind: "npc", name: "the orchard keeper", keywords: ["orchard keeper", "keeper", "orchardist", "farmer"],
    desc: "Sun-dark, wiry, a pruning saw in a belt holster, a smell of apples. Four generations of their family have kept this valley's trees. Try 'talk orchard keeper'.",
    stats: stats(13, 11, 11, 13, 13),
    npc: {
      temper: "passive", role: "survivor",
      talk: ["\"Take a windfall. Take two. Don't take from the trees.\"", "\"Pears ripen off the tree. Apples on it. Nobody remembers that any more.\"", "\"The mountain gives us water, the wind gives us boats. We do all right.\""],
    },
    attrs: { quests: ["gorge_ladders_for_the_harvest"] },
  },
};

export const GORGE_QUESTS: Record<string, QuestDef> = {
  ...GORGE_STORY_QUESTS,
  gorge_word_up_the_river: {
    id: "gorge_word_up_the_river", title: "Word Up the River", giver: "gorge_lodge_keeper",
    returnTo: "Talk to the lodge keeper at Multnomah Falls Lodge ('talk keeper').",
    offer: "The lodge keeper wipes their hands on the apron. \"I keep a bed for anyone from up the river, and lately nobody's come down. Go up to Cascade Locks and on to Hood River, see if they're all right, and come back and tell me. The road's long. Say hello to the dam keeper on the way, they could use the company.\"",
    reminder: "\"Cascade Locks, then Hood River. Then back down to me.\"",
    complete: "The lodge keeper listens to it all by the fire, and lets out a breath. \"Good. Good. Your bed here's free, any night. And take this for the road.\"",
    objectives: [
      { type: "visit", area: "gorge_cascade_locks", label: "Go up the river to Cascade Locks" },
      { type: "visit", area: "gorge_hood_river", label: "Go on to Hood River" },
    ],
    rewards: { xp: 110, scrap: 15, items: ["pdx_rain_shell"] },
  },
  gorge_parts_for_the_dam: {
    id: "gorge_parts_for_the_dam", title: "Parts for the Dam", giver: "gorge_dam_keeper",
    returnTo: "Talk to the dam keeper at Bonneville Dam ('talk dam keeper').",
    offer: "The dam keeper holds up a scorched coil of copper. \"Burned out a field winding. I can rewind it, but I need copper. Two good coils of it, from motors, transformers, anything. Bring those and I'll keep the lights on another season.\"",
    reminder: "\"Two copper coils. Motors, old transformers. Portland's full of dead machines.\"",
    complete: "The dam keeper turns the coils in their hands like jewellery. \"These'll do. Here, you've earned a light that doesn't need fire.\"",
    objectives: [{ type: "collect", template: "copper_coil", count: 2, label: "Bring the dam keeper two copper coils" }],
    rewards: { xp: 80, items: ["electric_lantern"] },
  },
  gorge_wood_for_the_wheel: {
    id: "gorge_wood_for_the_wheel", title: "Wood for the Wheel", giver: "gorge_captain",
    returnTo: "Talk to the captain aboard the sternwheeler ('talk captain').",
    offer: "The captain kicks the woodpile. \"Six armloads of dry wood and she'll make Hood River and back. The cliffs are full of deadfall. Bring it aboard and you'll ride free, any time.\"",
    reminder: "\"Six bundles of firewood. Dry, if you can find it.\"",
    complete: "The captain stacks it by the boiler with a grin. \"That's a trip. You ride free on the Columbia Gorge from now on.\"",
    objectives: [{ type: "collect", template: "firewood", count: 6, label: "Bring the captain six bundles of firewood" }],
    rewards: { xp: 60, scrap: 10, items: ["pdx_smoked_salmon"], flags: ["gorge_free_passage"] },
  },
  gorge_ladders_for_the_harvest: {
    id: "gorge_ladders_for_the_harvest", title: "Ladders for the Harvest", giver: "gorge_orchardist",
    returnTo: "Talk to the orchard keeper in the packing barn ('talk orchard keeper').",
    offer: "The orchard keeper shows you a ladder with a broken rung, tied with string. \"Harvest's coming and half my ladders are like this. Bring me two coils of rope and I'll lash them right.\"",
    reminder: "\"Two coils of rope, for the ladders.\"",
    complete: "The orchard keeper lashes a rung while you watch, quick and neat. \"There. Take some cider, and come back at harvest. We feed the pickers.\"",
    objectives: [{ type: "collect", template: "rope", count: 2, label: "Bring the orchard keeper two coils of rope" }],
    rewards: { xp: 50, scrap: 12, items: ["pdx_hard_cider", "apple", "apple"] },
  },
};

const quest = (id: string, ask: string, pitch: string, status: string, ready: string, handIn: string): [string, { ask: string; pitch: string; status: string; ready: string; handIn: string }] => [id, { ask, pitch, status, ready, handIn }];

export const GORGE_CHARACTERS: Record<string, CharacterDef> = Object.fromEntries([
  person({
    id: "gorge_lodge_keeper", name: "the lodge keeper", templates: ["gorge_lodge_keeper"],
    voice: "Bustling, warm, bossy, talks while doing three other things. Calls people 'love'.",
    backstory: {
      summary: "Runs Multnomah Falls Lodge as an inn for everyone travelling the Gorge.",
      past: ["Was the lodge's restaurant manager.", "Kept the doors open the first winter for anyone stuck on the freeway.", "Has buried more travellers than they like to say, up behind the lodge."],
      wants: ["news from up the river", "the Perdition trail left alone", "enough flour for winter"],
      fears: ["a rockfall off the cliff", "the dam failing upstream"],
      secrets: [{ text: "\"I closed the Perdition trail. Put up the signs myself. My partner went up it one winter and didn't come down. I won't have anyone else go the same way.\"", trust: 4 }],
      ties: [{ who: "the dam keeper", how: "old friends, trade flour for light" }],
    },
    hello: ["\"Come in, love, you're letting the spray in. Bed or stew?\"", "The lodge keeper doesn't stop moving. \"What can I get you?\""],
    warm: "\"There they are! Sit, sit, I'll bring a bowl.\"",
    cold: "\"Boots off, and mind yourself.\"",
    pastAsk: "How did the lodge become an inn?",
    past: "\"The freeway jammed the first week, and people came walking up from it wet through. What else was I going to do, lock the doors?\"",
    secretAsk: "Why is the Perdition trail closed?",
    secretTrust: 4,
    chat: [["What's up the river?", "\"The dam, the Locks, the bridge with its toll, and Hood River's apples. All a long walk. All worth it.\""], ["Is the Gorge safe?", "\"Safer than the city. Except Dodson. Raiders hold the jam. Take the Gorge Trail from Horsetail Falls and go round, it's longer but you'll get there.\""]],
    quests: [quest("gorge_word_up_the_river", "Anything I can do for you?", "\"You could be my eyes up the river.\"", "\"The Locks, then Hood River. Then back here and tell me.\"", "The lodge keeper sets down the ladle.", "I've been up the river.")],
    topics: [{ keywords: ["perdition", "trail"], says: ["\"Closed. Don't ask me again, love.\""] }],
  }),
  person({
    id: "gorge_dam_keeper", name: "the dam keeper", templates: ["gorge_dam_keeper"],
    voice: "Laconic, technical, exhausted, proud. Speaks of the dam as 'she'.",
    backstory: {
      summary: "Keeps Bonneville Dam's last turbines turning, more or less alone.",
      past: ["Was a mechanic in the powerhouse for twenty years.", "Stayed when the crew went home, because if nobody watched the gates the river would decide for itself.", "Taught themselves the control room from manuals, one dial at a time."],
      wants: ["copper", "help they can trust", "the fish ladder kept clear"],
      fears: ["a flood they can't spill", "someone who thinks they can run the dam better"],
      secrets: [{ text: "\"I don't know how long she's got. One of the big gates is cracked. I've told nobody. If it goes, so does everything between here and Portland.\"", trust: 5 }],
      ties: [{ who: "the lodge keeper", how: "old friends" }, { who: "the toll boss", how: "doesn't trust them" }],
    },
    hello: ["The dam keeper doesn't look up from the gauge. \"Yeah?\"", "\"Mind your feet. What do you want?\""],
    warm: "\"Oh, it's you. Good. Come and see this.\"",
    cold: "\"Out of the powerhouse.\"",
    pastAsk: "How do you keep the dam running?",
    past: "\"Badly, and every day. Manuals, a wrench, and the fear of what happens if I stop.\"",
    secretAsk: "How long can she keep going?",
    secretTrust: 5,
    chat: [["Is the power on?", "\"Some of it. Enough for the lights here and a line to the Locks. Not enough for what people want from me.\""], ["What about the fish?", "\"Salmon come up the ladder every year. Fewer than before. More than you'd think.\""]],
    quests: [quest("gorge_parts_for_the_dam", "Does the dam need anything?", "\"She always needs something. Right now, copper.\"", "\"Two copper coils. From motors, mostly.\"", "The dam keeper holds out an oily hand.", "Two coils of copper.")],
    topics: [{ keywords: ["dam", "power", "turbines", "gates"], says: ["\"She's eighty years old and she still turns. Don't touch anything.\""] }],
  }),
  person({
    id: "gorge_captain", name: "the captain", templates: ["gorge_captain"],
    voice: "Slow, salty, full of river sayings, laughs at their own jokes.",
    backstory: {
      summary: "Runs the sternwheeler Columbia Gorge between the dam and Hood River on wood and wind.",
      past: ["Piloted the sternwheeler for tourists every summer for twelve years.", "Got her boiler converted to wood in the second year.", "Has never paid the toll on the bridge, and never will."],
      wants: ["dry firewood", "a crew", "the toll gone"],
      fears: ["low water", "fire aboard"],
      secrets: [{ text: "\"Stevenson boats run folk across at night, no toll. I lend them my tide tables. The toll boss would hang me from the span if they knew.\"", trust: 3 }],
      ties: [{ who: "the toll boss", how: "can't stand them" }],
    },
    hello: ["\"Ahoy! Come aboard, mind the gangway.\"", "The captain taps their pipe out. \"Going up the river?\""],
    warm: "\"My best deckhand! Welcome aboard.\"",
    cold: "\"No passengers today.\"",
    pastAsk: "How did you keep her running?",
    past: "\"Swapped her oil burner for a firebox the second spring. She doesn't care what she burns as long as it's hot.\"",
    secretAsk: "How do people cross without paying the toll?",
    secretTrust: 3,
    chat: [["Where does she go?", "\"Up to Hood River, when there's wood and water. Three dollars, or free if you've fed her boiler. Coming back, the kite barges are quicker.\""]],
    quests: [quest("gorge_wood_for_the_wheel", "Need a hand aboard?", "\"Always. Mostly I need wood.\"", "\"Six bundles of dry wood.\"", "The captain is already opening the firebox.", "Six bundles of firewood.")],
    topics: [{ keywords: ["toll", "bridge"], says: ["\"Bridge of the Gods. Named for a stone bridge the gods built and then knocked down. The toll boss is no god.\""] }],
  }),
  person({
    id: "gorge_toll_boss", name: "the toll boss", templates: ["gorge_toll_boss"],
    voice: "Flat, businesslike, faintly menacing, insists on being fair.",
    backstory: {
      summary: "Holds the Oregon end of the Bridge of the Gods and charges everyone to cross.",
      past: ["Was a state highway worker who kept the bridge's lights on.", "Started charging when raiders started crossing.", "Has kept the bridge from being burned twice."],
      wants: ["the toll paid", "the night boats stopped", "respect"],
      fears: ["the bridge burning", "being seen as just another raider"],
      secrets: [{ text: "\"Half the toll goes to the dam keeper, for the lights. They don't know it's from me. Don't tell them.\"", trust: 4 }],
      ties: [{ who: "the captain", how: "the captain hates them" }, { who: "the dam keeper", how: "pays them in secret" }],
    },
    hello: ["\"Two dollars to cross. You want to talk, that's free.\"", "The toll boss looks you over. \"Crossing, or loitering?\""],
    warm: "\"You again. All right. What do you need?\"",
    cold: "\"Pay or move along.\"",
    pastAsk: "Why the toll?",
    past: "\"Raiders crossed here the first year and burned half of Stevenson. Since I've held the bridge, nobody's burned anything. That costs.\"",
    secretAsk: "Where does the toll money go?",
    secretTrust: 4,
    chat: [["What's across the bridge?", "\"Stevenson. Washington. Apples and hay and folk who think boats are cheaper than me.\""]],
    quests: [quest("gorge_second_opinion", "What do you make of the dam?", "\"I don't. I hold a bridge. But I can hear it from here, and I don't like the note.\"", "\"Powerhouse, lock, ladder. In that order or any other.\"", "The toll boss puts the cash box down, which you've never seen happen.", "I've had a look at the dam.")],
    topics: [{ keywords: ["toll", "money", "bridge"], says: ["\"Two dollars. Same for everybody. Fair's fair.\""] }],
  }),
  person({
    id: "gorge_orchardist", name: "the orchard keeper", templates: ["gorge_orchardist"],
    voice: "Quiet, dry, plain-spoken, measures things in seasons.",
    backstory: {
      summary: "Keeps the family orchards and the packing barn under Mount Hood.",
      past: ["Fourth generation in the valley.", "Kept the orchards irrigated from the mountain's ditches when the pumps died.", "Feeds the pickers every harvest, whoever turns up."],
      wants: ["ladders", "pickers at harvest", "the mountain's water kept running"],
      fears: ["a late frost", "a dry year"],
      secrets: [{ text: "\"There's a tree up the valley my great-grandfather planted from a seed he carried from Missouri. It's the best apple in the world. I'll show you, one day.\"", trust: 3 }],
      ties: [{ who: "the captain", how: "sends the apples downriver on the sternwheeler" }],
    },
    hello: ["\"Afternoon. Take a windfall.\"", "The orchard keeper nods, still sorting apples."],
    warm: "\"Good to see you. Cider?\"",
    cold: "\"Busy.\"",
    pastAsk: "How long has your family been here?",
    past: "\"Since 1890-something. We've seen floods, freezes, the war, and the end of the world. The trees didn't notice any of them.\"",
    secretAsk: "Which is the best apple?",
    secretTrust: 3,
    chat: [["What grows here?", "\"Apples, pears, cherries. Pears ripen off the tree, apples on it.\""]],
    quests: [quest("gorge_ladders_for_the_harvest", "Need any help for the harvest?", "\"I need ladders that don't kill people.\"", "\"Two coils of rope.\"", "The orchard keeper reaches for the broken ladder.", "Two coils of rope.")],
    topics: [{ keywords: ["apples", "orchards", "cider", "harvest"], says: ["\"Harvest is September into October. Come pick, we feed you.\""] }],
  }),
].map((c) => [c.id, c]));
