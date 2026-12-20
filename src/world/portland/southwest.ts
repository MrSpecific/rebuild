// The Southwest Hills: the Marquam Trail, Council Crest, Multnomah Village and Tryon Creek.
// Real places, years after the Collapse. See util.ts for how this data was made.

import type { AreaDef } from "../../engine/types";
import { pdx } from "./util";

const Z = "pdx_southwest";

export const SOUTHWEST: AreaDef[] = [
  pdx(Z, 45.4975, -122.6950, {
    id: "pdx_marquam_trail", name: "The Marquam Trail", outdoor: true,
    desc: "A steep trail through a ravine of bigleaf maples and sword ferns, climbing from the hospital toward Council Crest. " +
      "Old trail signs point the way. Somebody has set snares along the creek.",
    exits: [
      { dir: "east", to: "pdx_ohsu", kind: "trail", desc: "down to the hospital on Marquam Hill" },
      { dir: "west", to: "pdx_council_crest", kind: "trail", desc: "up to Council Crest" },
    ],
    spawns: [
      { template: "deer", max: 1, respawnMinutes: 90, wildlife: { capacity: 3 } },
      { template: "coyote", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } },
    ],
    tags: ["wild"],
    flammable: true,
    scenery: [
      { name: "the trail signs", keywords: ["signs", "sign", "posts", "markers"], desc: "Wooden trail signs, moss-covered.", read: "MARQUAM TRAIL. COUNCIL CREST 1.5 MI. OHSU 0.8 MI. Carved below: BEARS SEEN, AUG." },
      { name: "the snares", keywords: ["snares", "snare", "wire", "creek"], desc: "Wire snares set along a rabbit run by the creek. Someone's trapline. Taking from it would be theft." },
    ],
    views: { up: "Maple canopy, green and gold, dripping." },
    finds: { easy: ["firewood", "wild_greens", "pale_mushrooms"], medium: ["medicinal_herbs", "feather"], hard: ["snare_kit"] },
  }),
  pdx(Z, 45.4985, -122.7080, {
    id: "pdx_council_crest", name: "Council Crest", outdoor: true,
    desc: "The highest point in the city, a round grassy summit with a ring of benches and a compass in the paving that " +
      "names every mountain. Just below, a broadcast tower forest of red-and-white masts rises out of the trees, with an " +
      "old relay shack at their feet.",
    exits: [
      { dir: "east", to: "pdx_marquam_trail", kind: "trail", desc: "the Marquam Trail down toward the hospital" },
      { dir: "north", to: "pdx_zoo", kind: "trail", desc: "the trail north to the zoo" },
      { dir: "south", to: "pdx_multnomah_village", kind: "overland", overland: { hours: 1 }, desc: "the long road down through the hills to Multnomah Village" },
      { dir: "in", to: "pdx_relay_shack", kind: "door", desc: "the relay shack under the towers" },
    ],
    spawns: [{ template: "scavenger", max: 1, respawnMinutes: 120 }],
    tags: ["wild"],
    scenery: [
      { name: "the compass", keywords: ["compass", "paving", "dial", "mountains"], desc: "A bronze compass set in the paving, with arrows to the peaks.", read: "MT. HOOD 50 MI. MT. ST. HELENS 55 MI. MT. ADAMS 75 MI. MT. RAINIER 105 MI. MT. JEFFERSON 85 MI. On a clear day, all five. Scratched beside it: AND SMOKE FROM GRESHAM." },
      { name: "the masts", keywords: ["masts", "towers", "tower", "antennas"], desc: "Red-and-white broadcast masts, guyed with cables, blinking lights long dead. The tallest structures for miles." },
      { name: "the benches", keywords: ["benches", "bench", "ring"], desc: "A ring of stone benches facing outward, one for every direction." },
    ],
    views: {
      view: "Five volcanoes on a clear day: Hood, St. Helens, Adams, Rainier and Jefferson. The city below, the Willamette valley rolling south, the Tualatin valley west.",
      east: "Mount Hood, enormous and white, over the city.",
      south: "The Willamette valley, farmland and smoke, rolling away south.",
      west: "The Tualatin valley: Beaverton and Hillsboro's flat grid, quiet.",
    },
    finds: { easy: ["firewood", "wild_greens"], medium: ["wire", "medicinal_herbs"], hard: ["flint"] },
  }),
  pdx(Z, 45.4987, -122.7085, {
    id: "pdx_relay_shack", name: "The Relay Shack", outdoor: false, dark: true,
    desc: "A concrete equipment shed under the masts: racks of dead transmitters, cable trays, a desk with a logbook and " +
      "a dusty swivel chair. The door was forced long ago, but nobody wanted what was inside. Until now.",
    exits: [{ dir: "out", to: "pdx_council_crest", kind: "door", desc: "back out onto the summit" }],
    tags: ["shelter", "loot:electronics"],
    scenery: [
      { name: "the logbook", keywords: ["logbook", "log", "desk", "book"], desc: "A maintenance logbook, its last entries in a shaky hand.", read: "LAST ENTRY: Grid down 3rd day. Generator fuel out. Switching off. If anyone reads this, the backup batteries are under the floor panel by the door. Good luck." },
      { name: "the floor panel", keywords: ["panel", "floor", "batteries", "hatch"], desc: "A steel panel in the floor by the door, held by four bolts.",
        actions: [{ verbs: ["pry", "open"], label: "Pry up the floor panel", needs: { item: "pry" }, text: "The panel comes up with a screech. Underneath: a cable bundle and a box of old batteries, most dead. You pull the usable wire free and set it aside.", give: { template: "wire", qty: 3 }, once: "area", every: 72 }] },
      { name: "the transmitters", keywords: ["transmitters", "racks", "equipment", "cables"], desc: "Racks of grey boxes with dead lights. The copper inside is worth something to someone." },
    ],
    finds: { easy: ["wire", "scrap"], medium: ["pdx_vacuum_tube", "filter_cartridge", "duct_tape"], hard: ["flashlight", "generator"] },
  }),
  pdx(Z, 45.4670, -122.7120, {
    id: "pdx_multnomah_village", name: "Multnomah Village", outdoor: true, safe: true,
    desc: "A little main street of old wooden shopfronts in a fold of the hills, which feels like a small town and always did. " +
      "The bookshop, the bakery and the old fire bell are all still in use. A town crier announces the news from the " +
      "bell platform every noon.",
    exits: [
      { dir: "north", to: "pdx_council_crest", kind: "overland", overland: { hours: 1 }, desc: "the long road up through the hills to Council Crest" },
      { dir: "southeast", to: "pdx_tryon_creek", kind: "trail", desc: "the trail down into Tryon Creek" },
    ],
    spawns: [
      { template: "survivor", max: 2, respawnMinutes: 60 },
      { template: "scavenger", max: 1, respawnMinutes: 60 },
    ],
    tags: ["hub", "fire", "jobs", "loot:supplies"],
    scenery: [
      {
        name: "the town crier", keywords: ["crier", "herald", "announcer"],
        desc: "A tall figure in a hand-sewn tabard, a hand bell in one hand and a sheaf of notes in the other.",
        talk: [
          "\"Hear ye! Bread at the bakery, two scrap a loaf! Bear sighted in Tryon Creek! Keep your chickens in!\"",
          "\"News from the city: the Rust Gang still holds the Coliseum, the Rosarians want herbs, and someone at the airport keeps a light on.\"",
          "\"Council Crest is north, up the hill. Best view in the world, and the towers there are worth a look.\"",
        ],
      },
      { name: "the fire bell", keywords: ["bell", "platform", "fire"], desc: "An old fire bell on a wooden platform, rung for news at noon and for trouble any time.",
        actions: [{ verbs: ["ring"], label: "Ring the fire bell", text: "You haul on the rope and the bell clangs out over the village. Heads turn. You'd better have news.", room: "{name} rings the fire bell!", shout: "A bell clangs from Multnomah Village." }] },
      { name: "the bakery", keywords: ["bakery", "bread", "oven", "shopfronts", "bookshop"], desc: "A wood-fired oven built in the old bakery's back room. The whole street smells of bread at dawn. Next door, the bookshop lends books for a scrap a week." },
    ],
    views: { north: "Wooded hills climbing toward Council Crest and its masts." },
    finds: { easy: ["rag", "paper", "grain"], medium: ["canned_food", "matches", "rope"], hard: ["lighter"] },
  }),
  pdx(Z, 45.4420, -122.6750, {
    id: "pdx_tryon_creek", name: "Tryon Creek", outdoor: true,
    desc: "A deep wooded canyon with a creek at the bottom: Douglas firs, cedars, trillium in spring, and footbridges " +
      "gone soft with moss. It was a state park in the city. Now it's wild, and there's a bear here.",
    exits: [{ dir: "northwest", to: "pdx_multnomah_village", kind: "trail", desc: "the trail back up to Multnomah Village" }],
    spawns: [
      { template: "black_bear", max: 1, respawnMinutes: 360, wildlife: { capacity: 1 } },
      { template: "deer", max: 2, respawnMinutes: 90, wildlife: { capacity: 4 } },
      { template: "raccoon", max: 1, respawnMinutes: 90, wildlife: { capacity: 3 } },
    ],
    tags: ["wild", "water"],
    flammable: true,
    scenery: [
      { name: "the footbridges", keywords: ["footbridges", "footbridge", "bridges", "bridge"], desc: "Little wooden bridges over the creek, soft with moss. One has collapsed into the water." },
      { name: "the creek", keywords: ["creek", "stream", "water", "tryon"], desc: "Clear water running fast over gravel. Crayfish under the stones.",
        actions: [{ verbs: ["drink"], label: "Drink from the creek", text: "Cold and clean. You drink.", thirst: 35 }] },
      { name: "the claw marks", keywords: ["marks", "claws", "tree", "scratches"], desc: "Deep claw marks on a cedar trunk, higher than your head. Fresh." },
    ],
    views: { up: "Firs and cedars closing overhead. Very green, very quiet." },
    finds: { easy: ["firewood", "wild_greens", "pale_mushrooms"], medium: ["medicinal_herbs", "feather", "bone"], hard: ["flint"] },
  }),
];
