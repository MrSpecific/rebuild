// Northwest Portland: NW 23rd Avenue, a street clinic, Montgomery Park and Lower Macleay.
// Real places, years after the Collapse. See util.ts for how this data was made.

import type { AreaDef } from "../../engine/types";
import { pdx } from "./util";

const Z = "pdx_northwest";

export const NORTHWEST: AreaDef[] = [
  pdx(Z, 45.5285, -122.6985, {
    id: "pdx_nw_23rd", name: "NW 23rd Avenue", outdoor: true, safe: true,
    desc: "Old Victorian houses turned boutiques, turned barracks, turned homes again. Strings of bottle-lanterns hang over the " +
      "street, and a farm stand sells what the backyard plots grew this week. A red cross is painted on the door of the old " +
      "veterinary clinic. The forest rises close behind the houses to the west.",
    exits: [
      { dir: "east", to: "pdx_tanner_springs", desc: "east along Northrup into the Pearl" },
      { dir: "north", to: "pdx_montgomery_park", desc: "north toward the Montgomery Park tower" },
      { dir: "northwest", to: "pdx_lower_macleay", desc: "up Upshur to Lower Macleay Park" },
      { dir: "southeast", to: "pdx_providence_park", desc: "down 18th to Providence Park" },
      { dir: "in", to: "pdx_nw_clinic", kind: "door", desc: "the clinic with the red cross" },
    ],
    spawns: [
      { template: "survivor", max: 2, respawnMinutes: 60 },
      { template: "scavenger", max: 1, respawnMinutes: 60 },
      { template: "raccoon", max: 1, respawnMinutes: 90, wildlife: { capacity: 3 } },
    ],
    tags: ["hub", "fire", "jobs", "loot:general"],
    scenery: [
      { name: "the bottle-lanterns", keywords: ["lanterns", "lantern", "bottles", "strings"], desc: "Glass bottles with candle stubs inside, hung on wires across the street. Lit at dusk, every night, by whoever's turn it is." },
      { name: "the farm stand", keywords: ["stand", "farm", "produce", "vegetables"], desc: "A table of kale, potatoes, apples and eggs from the backyards. An honesty box takes scrap." },
      { name: "the red cross", keywords: ["cross", "door", "clinic"], desc: "A red cross, painted by hand on the old vet clinic's door. Open dawn to dusk, a card says." },
    ],
    views: { west: "Houses climbing the hill into the dark firs of Forest Park.", north: "The tower of Montgomery Park, its big red letters still on top." },
    finds: { easy: ["rag", "paper", "wild_greens"], medium: ["canned_food", "egg", "matches"], hard: ["backpack"] },
  }),
  pdx(Z, 45.5287, -122.6983, {
    id: "pdx_nw_clinic", name: "The Street Clinic", outdoor: false, safe: true, musicSetting: "quiet",
    desc: "An old veterinary clinic, scrubbed clean: two exam tables, a wall of labelled jars, and cots behind a curtain. " +
      "It smells of soap and yarrow. The medic who runs it never seems to sleep.",
    exits: [{ dir: "out", to: "pdx_nw_23rd", kind: "door", desc: "back onto 23rd" }],
    spawns: [{ template: "pdx_medic", max: 1, respawnMinutes: 30 }],
    tags: ["shelter", "loot:medical"],
    scenery: [
      { name: "the jars", keywords: ["jars", "jar", "shelves", "labels", "herbs"], desc: "Jars of dried herbs, each labelled in neat capitals.", read: "YARROW (BLEEDING). PLANTAIN (STINGS, CUTS). WILLOW BARK (PAIN). OREGON GRAPE ROOT (INFECTION). ELDERBERRY (FEVER). EMPTY: ANTIBIOTICS." },
      { name: "the cots", keywords: ["cots", "curtain", "beds", "patients"], desc: "Cots behind a curtain, two of them occupied by people sleeping off fevers." },
    ],
    finds: { easy: ["rag", "paper"], medium: ["bandage", "medicinal_herbs"], hard: ["bandage"] },
  }),
  pdx(Z, 45.5390, -122.7060, {
    id: "pdx_montgomery_park", name: "Montgomery Park", outdoor: true,
    desc: "A huge old warehouse, nine storeys of concrete, with a tower on top carrying the words MONTGOMERY PARK in red " +
      "letters the size of cars. The loading yard is full of trucks that never left. Someone has rigged a pulley up the " +
      "side of the building to lift loads to the roof.",
    exits: [
      { dir: "south", to: "pdx_nw_23rd", desc: "back down to 23rd" },
      { dir: "up", to: "pdx_montgomery_roof", kind: "climb", desc: "the pulley and the fire stairs up to the roof" },
    ],
    spawns: [
      { template: "raider", max: 1, respawnMinutes: 90 },
      { template: "rat_swarm", max: 1, respawnMinutes: 90 },
    ],
    tags: ["shelter", "loot:supplies", "loot:scrap"],
    scenery: [
      { name: "the trucks", keywords: ["trucks", "truck", "yard", "trailers"], desc: "Delivery trucks in rows, trailers open. Mostly empty, a few still locked." },
      { name: "the pulley", keywords: ["pulley", "rope", "rig", "basket"], desc: "A rope and pulley rig running up the side of the building, with a basket at the bottom." },
    ],
    views: { up: "The tower and its red letters, MONTGOMERY PARK, against the cloud." },
    finds: { easy: ["scrap", "rag", "paper"], medium: ["tarp", "rope", "canned_food"], hard: ["backpack", "fuel_can"] },
  }),
  pdx(Z, 45.5392, -122.7058, {
    id: "pdx_montgomery_roof", name: "Montgomery Park Roof", outdoor: true,
    desc: "A wide flat roof turned into a garden: raised beds, rain barrels, and a beehive. The red letters of the sign tower " +
      "loom overhead. Somebody grows tomatoes up here in summer and guards them fiercely.",
    exits: [{ dir: "down", to: "pdx_montgomery_park", kind: "climb", desc: "the fire stairs back down" }],
    tags: ["water", "wild"],
    scenery: [
      { name: "the swarm", keywords: ["swarm", "bees", "hive box", "box"], desc: "A buzzing clump of bees the size of a football, hanging from a tomato cage. An empty hive box sits nearby, its lid off.", actions: [{ verbs: ["use", "take", "open"], label: "Coax the swarm into the hive box", check: { stat: "agi", dc: 10, fail: "You move too fast. The bees boil up angrily and you retreat, stung twice." }, text: "Slowly, gently, you shake the cluster into the box and close the lid. The buzzing settles to a contented hum.", room: "{name} coaxes a swarm of bees into a hive box.", worldFlag: "pdx_swarm_boxed", xp: 10, once: "area", every: 48 }] },
      { name: "the rain barrels", keywords: ["barrels", "barrel", "rain", "water"], desc: "Blue barrels under the gutters, full of rainwater.",
        actions: [{ verbs: ["drink"], label: "Drink from a rain barrel", text: "Rainwater, cold and tasting of the sky. You drink.", thirst: 30 }] },
      { name: "the raised beds", keywords: ["beds", "garden", "tomatoes", "hive"], desc: "Raised beds of tomatoes, beans and herbs, with a beehive humming at one end." },
      { name: "the sign tower", keywords: ["tower", "letters", "sign"], desc: "Red letters, each taller than a person: MONTGOMERY PARK." },
    ],
    views: { view: "The river and the rail yards, the Fremont Bridge, Forest Park rolling away north-west, and the whole of downtown." },
    finds: { easy: ["wild_greens", "murky_water"], medium: ["medicinal_herbs", "grain"], hard: ["shovel"] },
  }),
  pdx(Z, 45.5355, -122.7120, {
    id: "pdx_lower_macleay", name: "Lower Macleay Park", outdoor: true,
    desc: "Where Balch Creek comes out of the forest, under a high old trestle, into a little park at the end of the city " +
      "streets. A trail follows the creek up into Forest Park. Raccoons own the picnic tables.",
    exits: [
      { dir: "southeast", to: "pdx_nw_23rd", desc: "down Upshur to NW 23rd" },
      { dir: "southwest", to: "pdx_witch_castle", kind: "trail", desc: "the creek trail up to the Witch's Castle" },
      { dir: "east", to: "pdx_peculiarium", desc: "east along Thurman to the Peculiarium" },
    ],
    spawns: [
      { template: "raccoon", max: 2, respawnMinutes: 60, wildlife: { capacity: 4 } },
      { template: "deer", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } },
    ],
    tags: ["wild", "water"],
    scenery: [
      { name: "the trestle", keywords: ["trestle", "bridge", "thurman"], desc: "A tall old bridge carrying Thurman Street over the canyon, its timbers mossy." },
      { name: "Balch Creek", keywords: ["creek", "stream", "water", "balch"], desc: "Clear water over rocks, coming down out of the forest.",
        actions: [{ verbs: ["drink"], label: "Drink from the creek", text: "Cold, clear and good.", thirst: 35 }] },
      { name: "the picnic tables", keywords: ["tables", "table", "picnic"], desc: "Old picnic tables, thoroughly raided. A raccoon looks up from one, unimpressed." },
    ],
    finds: { easy: ["firewood", "wild_greens"], medium: ["medicinal_herbs", "pale_mushrooms"], hard: ["flint"] },
  }),
];
