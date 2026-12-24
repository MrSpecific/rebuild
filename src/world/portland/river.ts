// South along the Willamette: the Springwater Corridor, Oaks Bottom, Oaks Park, Sellwood and Ross Island, Portland.
// Real places, years after the Collapse. See util.ts for how this data was made.

import type { AreaDef } from "../../engine/types";
import { pdx } from "./util";

const Z = "pdx_oaks";

export const OAKS: AreaDef[] = [
  pdx(Z, 45.4950, -122.6620, {
    id: "pdx_springwater", name: "The Springwater Corridor", outdoor: true,
    desc: "An old railway bed turned bike trail, running south from OMSI between the river and the bluffs. Blackberry " +
      "brambles wall it in on both sides, heavy with fruit in late summer. Rusted bikes lie where their riders left them.",
    exits: [
      { dir: "north", to: "pdx_omsi", kind: "trail", desc: "back to OMSI" },
      { dir: "south", to: "pdx_oaks_bottom", kind: "overland", overland: { hours: 1 }, desc: "three miles of trail south to Oaks Bottom" },
    ],
    spawns: [
      { template: "rabbit", max: 2, respawnMinutes: 40, wildlife: { capacity: 6 } },
      { template: "feral_dog", max: 1, respawnMinutes: 90 },
    ],
    tags: ["wild"],
    scenery: [
      { name: "the blackberries", keywords: ["blackberries", "blackberry", "brambles", "berries", "thorns"], desc: "Himalayan blackberry, the plant that ate Portland. Thorny walls ten feet high, and in season, more berries than anyone could eat.",
        actions: [{ verbs: ["take", "search"], label: "Pick blackberries", text: "You pick until your hands are scratched and purple. Sweet, warm, and free.", give: { template: "wild_greens" }, once: "player", every: 8 }] },
      { name: "the bikes", keywords: ["bikes", "bike", "bicycles", "bicycle"], desc: "Rusted frames in the brambles. The tyres went to make sandals years ago." },
    ],
    views: { west: "Through gaps in the brambles: the river, and Ross Island's trees.", east: "The bluffs, and houses along the top of them." },
    finds: { easy: ["wild_greens", "firewood", "scrap"], medium: ["rope", "medicinal_herbs"], hard: ["snare_kit"] },
  }),
  pdx(Z, 45.4790, -122.6560, {
    id: "pdx_oaks_bottom", name: "Oaks Bottom Wildlife Refuge", outdoor: true,
    desc: "A wetland between the bluff and the river: ponds, cattails and cottonwoods, alive with ducks, beavers and great " +
      "blue herons. On the bluff above, the wall of an old mausoleum is painted with a mural of herons, faded but huge. " +
      "Someone keeps a canoe pulled up by the channel, for crossing to Ross Island.",
    exits: [
      { dir: "north", to: "pdx_springwater", kind: "overland", overland: { hours: 1 }, desc: "the Springwater Corridor north" },
      { dir: "south", to: "pdx_oaks_park", kind: "trail", desc: "the trail to Oaks Park" },
      { dir: "east", to: "pdx_mausoleum", kind: "climb", desc: "the path up the bluff to the mausoleum" },
      { dir: "west", to: "pdx_ross_island", kind: "boat", desc: "the canoe across Holgate Channel" },
    ],
    spawns: [
      { template: "rabbit", max: 3, respawnMinutes: 30, wildlife: { capacity: 8 } },
      { template: "heron", max: 2, respawnMinutes: 45, wildlife: { capacity: 6 } },
      { template: "deer", max: 1, respawnMinutes: 90, wildlife: { capacity: 2 } },
    ],
    tags: ["wild", "water"],
    scenery: [
      { name: "the heron mural", keywords: ["mural", "herons", "heron", "painting", "wall"], desc: "A whole wall of the mausoleum painted with great blue herons wading and taking flight, life-sized and larger. The paint is peeling. The real herons stand in the ponds below it." },
      { name: "the canoe", keywords: ["canoe", "boat", "paddle"], desc: "An aluminium canoe, dented, with a paddle chained to it and a note: RETURN IT." },
      { name: "the ponds", keywords: ["ponds", "pond", "marsh", "cattails", "wetland"], desc: "Shallow, reedy water. Beaver lodges, duck nests, and a heron standing on one leg in every pond." },
    ],
    views: { view: "Cattails, cottonwoods and water, and over it all the painted herons on the bluff." },
    finds: { easy: ["wild_greens", "murky_water", "firewood"], medium: ["feather", "fishing_line", "medicinal_herbs"], hard: ["flint", "egg"] },
  }),
  pdx(Z, 45.4775, -122.6520, {
    id: "pdx_mausoleum", name: "Portland Memorial Mausoleum", outdoor: false, dark: true,
    desc: "A sprawling mausoleum on the bluff, built and added to for a century: a maze of marble corridors, stained-glass " +
      "skylights and stairs going up and down at odd angles. The dead are here by the thousand, in neat stacked crypts. " +
      "The living mostly stay out.",
    exits: [{ dir: "west", to: "pdx_oaks_bottom", kind: "climb", desc: "down the bluff path to the refuge" }],
    spawns: [{ template: "rat_swarm", max: 2, respawnMinutes: 60 }],
    tags: ["shelter", "loot:curios", "loot:supplies"],
    scenery: [
      { name: "the crypts", keywords: ["crypts", "crypt", "plaques", "names", "marble"], desc: "Marble faces with bronze names and dates, floor to ceiling, corridor after corridor.", read: "So many names. Here and there someone has added a new name in chalk, and a date from after the Collapse." },
      { name: "the stained glass", keywords: ["glass", "skylight", "skylights", "windows"], desc: "Coloured skylights throwing dim patches of red and blue on the marble." },
    ],
    finds: { easy: ["rag", "paper"], medium: ["matches", "spray_paint", "canned_peaches"], hard: ["lighter", "flashlight"] },
  }),
  pdx(Z, 45.4722, -122.6614, {
    id: "pdx_oaks_park", name: "Oaks Amusement Park", outdoor: true, safe: true,
    desc: "An old riverside amusement park, open since 1905: a carousel of carved horses, a Ferris wheel, a little looping " +
      "coaster, all rusting gently under the oaks. The people who live here keep the carousel turning by hand on " +
      "holidays. The big roller rink is their hall. The Sellwood Bridge arcs over the river to the south.",
    exits: [
      { dir: "north", to: "pdx_oaks_bottom", kind: "trail", desc: "the trail north into the refuge" },
      { dir: "south", to: "pdx_sellwood_bridge", desc: "toward the Sellwood Bridge" },
      { dir: "in", to: "pdx_roller_rink", kind: "door", desc: "the roller rink" },
      { dir: "up", to: "pdx_ferris_wheel", kind: "climb", desc: "the Ferris wheel" },
    ],
    spawns: [
      { template: "survivor", max: 2, respawnMinutes: 60 },
      { template: "scavenger", max: 1, respawnMinutes: 90 },
    ],
    tags: ["hub", "fire", "water"],
    scenery: [
      { name: "the carousel", keywords: ["carousel", "horses", "merry-go-round", "horse"], desc: "Hand-carved wooden horses, paint flaking, on a platform someone has re-greased so it turns by hand.",
        actions: [{ verbs: ["push", "turn"], label: "Push the carousel round", text: "You lean into a brass pole and the carousel creaks into motion. The horses rise and fall. Somebody laughs.", room: "{name} pushes the carousel round, and the wooden horses rise and fall.", check: { stat: "str", dc: 8, fail: "It's heavier than it looks. It rocks, and stops." } }] },
      { name: "the coaster", keywords: ["coaster", "rollercoaster", "loop", "track"], desc: "A small steel coaster with a single loop, its cars rusted to the track. Kids dare each other to climb it." },
    ],
    views: { view: "The river through the oaks, the Sellwood Bridge's white arch, and Ross Island's trees upstream.", west: "The river, wide and slow here." },
    finds: { easy: ["scrap", "firewood", "dollars"], medium: ["oil_can", "rope", "crackers", "trail_mix"], hard: ["lighter"] },
  }),
  pdx(Z, 45.4724, -122.6610, {
    id: "pdx_roller_rink", name: "Oaks Park Roller Rink", outdoor: false, safe: true,
    desc: "A huge wooden hall with a maple floor built on floats, so that when the river flooded the whole floor rose and " +
      "floated instead of drowning. The camp lives here now: bunks around the edge, a kitchen in the snack bar. Above the " +
      "floor, the pipes of a Wurlitzer organ, and an organist who still plays on Sundays.",
    exits: [{ dir: "out", to: "pdx_oaks_park", kind: "door", desc: "out into the park" }],
    fixtures: ["locker", "locker"],
    tags: ["shelter", "fire"],
    scenery: [
      {
        name: "the organist", keywords: ["organist", "musician", "player"],
        desc: "Small, white-haired and fierce, in fingerless gloves, polishing the organ keys with a rag.",
        talk: [
          "\"The floor floats, you know. 1996, the river came right in, and the floor just rose up and waited. So did we.\"",
          "\"The Wurlitzer's older than I am. Pump the bellows for me and I'll play you a waltz.\"",
          "\"Downtown? Follow the Springwater north to OMSI, then the bridges. Or borrow the canoe at Oaks Bottom and visit the herons on Ross Island.\"",
        ],
      },
      { name: "the Wurlitzer", keywords: ["wurlitzer", "organ", "pipes", "keys", "bellows"], desc: "A theatre pipe organ: ranks of pipes, drums, a glockenspiel, a big carved console. A hand pump for the bellows has been rigged beside it.",
        actions: [{ verbs: ["use", "push"], label: "Pump the bellows so the organ can play", text: "You heave the bellows pump, the organist's hands come down, and a waltz booms out across the floating floor. People get up and skate.", room: "{name} pumps the bellows, and the Wurlitzer fills the rink with a waltz.", shout: "Somewhere nearby, a pipe organ is playing a waltz.", check: { stat: "end", dc: 9, fail: "You pump until your arms burn, but there's not enough wind for more than a wheeze." }, xp: 5 }] },
      { name: "the floor", keywords: ["floor", "maple", "floats", "rink"], desc: "Polished maple, worn by a century of skates. It flexes under your feet, just slightly." },
    ],
    finds: { easy: ["rag", "paper"], medium: ["canned_soup", "dried_apples", "matches", "cooking_fat"], hard: ["backpack", "concertina", "banjo"] },
  }),
  pdx(Z, 45.4720, -122.6618, {
    id: "pdx_ferris_wheel", name: "Top of the Ferris Wheel", outdoor: true,
    desc: "You've climbed the spokes to the top car, which rocks in the wind. The whole river valley opens out.",
    exits: [{ dir: "down", to: "pdx_oaks_park", kind: "climb" }],
    tags: ["loot:general"],
    scenery: [{ name: "the car", keywords: ["car", "seat", "gondola", "bar"], desc: "A rusted two-seat car with a safety bar. Someone has carved initials all over it." }],
    views: {
      view: "North, downtown's towers beyond Ross Island; south, the Sellwood Bridge and the river curving toward Lake Oswego; east, Mount Hood.",
      north: "Ross Island, the Tilikum's white cables, and downtown far off.",
      down: "The carousel, the oaks, and the roller rink's long roof.",
    },
    finds: { easy: ["scrap", "feather"], medium: ["wire"], hard: ["flashlight"] },
  }),
  pdx(Z, 45.4645, -122.6640, {
    id: "pdx_sellwood_bridge", name: "The Sellwood Bridge", outdoor: true,
    desc: "A white steel arch, the newest of the city's bridges when the end came, its deck still smooth. A barricade of " +
      "cars blocks the far end, and nobody's crossed it in a while. East, the old antique shops of Sellwood line SE 13th.",
    exits: [
      { dir: "north", to: "pdx_oaks_park", desc: "back to Oaks Park" },
      { dir: "east", to: "pdx_antique_row", desc: "up the hill to SE 13th" },
    ],
    spawns: [{ template: "raider", max: 1, respawnMinutes: 90 }],
    tags: ["water", "loot:scrap"],
    scenery: [{ name: "the barricade", keywords: ["barricade", "cars", "wall", "blockade"], desc: "Cars, shopping carts and razor wire across the far end of the bridge. A spray-painted sign: WEST SIDE CLOSED. TURN BACK." }],
    views: { view: "Downriver, Oaks Park's Ferris wheel; upriver, the river bending south into the trees.", down: "Green water and a long fall." },
    finds: { easy: ["scrap", "glass_shard"], medium: ["pipe", "wire"], hard: ["fuel_can"] },
  }),
  pdx(Z, 45.4655, -122.6525, {
    id: "pdx_antique_row", name: "Sellwood Antique Row", outdoor: false,
    desc: "A row of old storefronts on SE 13th, crammed with antiques: brass lamps, oak furniture, cast-iron pans, hand " +
      "tools, butter churns. Before the end it was all decoration. Now half of it is useful again, and the scavengers know it.",
    exits: [
      { dir: "west", to: "pdx_sellwood_bridge", desc: "down to the Sellwood Bridge" },
      { dir: "northeast", to: "pdx_crystal_springs", kind: "road", desc: "up SE 28th toward Reed College" },
    ],
    spawns: [{ template: "scavenger", max: 1, respawnMinutes: 90 }],
    tags: ["shelter", "loot:tools", "loot:curios"],
    scenery: [
      { name: "the antiques", keywords: ["antiques", "lamps", "furniture", "pans", "tools", "churns"], desc: "Oil lamps, a treadle sewing machine, hand drills and saws with wooden handles, a wall of cast-iron pans. Grandparent technology. It works without power." },
    ],
    finds: { easy: ["scrap", "nails", "rag"], medium: ["oil_can", "knife", "rope", "tin_whistle"], hard: ["lighter", "shovel", "crowbar", "fiddle", "mandolin", "concertina"] },
  }),
  pdx(Z, 45.4880, -122.6650, {
    id: "pdx_ross_island", name: "Ross Island", outdoor: true,
    desc: "A wooded island in the middle of the river, its heart dug out by a century of gravel mining into a still green " +
      "lagoon. The dredges and conveyors rust on the shore. Herons nest in a rookery of tall cottonwoods, and bald eagles " +
      "perch over the water. Nobody lives here. Fish do, and lots of them.",
    exits: [{ dir: "east", to: "pdx_oaks_bottom", kind: "boat", desc: "the canoe back across Holgate Channel" }],
    spawns: [
      { template: "deer", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } },
      { template: "heron", max: 2, respawnMinutes: 45, wildlife: { capacity: 6 } },
      { template: "rabbit", max: 2, respawnMinutes: 40, wildlife: { capacity: 5 } },
    ],
    tags: ["wild", "water", "loot:scrap"],
    scenery: [
      { name: "the rookery", keywords: ["rookery", "nests", "herons", "cottonwoods", "eagles"], desc: "Dozens of big stick nests high in the cottonwoods, and herons coming and going like planes. An eagle watches from a dead snag." },
      { name: "the dredge", keywords: ["dredge", "conveyor", "conveyors", "machinery", "barge"], desc: "A rusted gravel dredge beached on the lagoon shore, all buckets and chain. There's a toolbox welded to the deck.",
        actions: [{ verbs: ["pry", "open"], label: "Pry open the dredge's toolbox", needs: { item: "pry" }, text: "The lid tears free. Inside, under rust and grease: a coil of good rope and a working wrench you could use as a hammer.", give: { template: "rope" }, once: "area", every: 96 }] },
      { name: "the lagoon", keywords: ["lagoon", "water", "pit"], desc: "Deep, still, green water where the gravel was dug out. Fish rise at dusk." },
    ],
    views: { view: "River on every side. North, the Tilikum's white spires and downtown beyond. East, the herons' mural on the bluff." },
    finds: { easy: ["firewood", "murky_water", "feather"], medium: ["fishing_line", "fish", "scrap"], hard: ["egg", "flint"] },
  }),
];
