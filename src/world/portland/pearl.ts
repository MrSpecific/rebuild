// The Pearl District and the Hawthorne Bridge: more of central Portland.
// Real places, years after the Collapse. See util.ts for how this data was made.

import type { AreaDef } from "../../engine/types";
import { pdx } from "./util";

export const PEARL: AreaDef[] = [
  pdx("pdx_downtown", 45.5270, -122.6820, {
    id: "pdx_tanner_springs", name: "Tanner Springs Park", outdoor: true,
    desc: "A city block of the Pearl District given back to the wetland that was here before the warehouses: a pond fed " +
      "by a spring, cattails and native grasses, and a wall of old rail tracks set on end along one side. Lofts and condo " +
      "towers stand around it, mostly empty. North, the Fremont Bridge's great green arch; south, Powell's.",
    exits: [
      { dir: "south", to: "pdx_powells", desc: "south to Powell's" },
      { dir: "northeast", to: "pdx_union_station", desc: "toward Union Station" },
      { dir: "north", to: "pdx_fremont_bridge", desc: "up the ramp onto the Fremont Bridge" },
      { dir: "west", to: "pdx_nw_23rd", desc: "west along Northrup to NW 23rd" },
    ],
    spawns: [
      { template: "heron", max: 1, respawnMinutes: 60, wildlife: { capacity: 2 } },
      { template: "survivor", max: 1, respawnMinutes: 90 },
    ],
    tags: ["water", "wild", "loot:general"],
    scenery: [
      { name: "the spring pond", keywords: ["pond", "spring", "water", "cattails"], desc: "Clear water bubbling up through gravel into a reedy pond. Frogs, and a heron who considers it theirs.",
        actions: [{ verbs: ["drink"], label: "Drink from the spring", text: "You kneel where the spring wells up through the gravel and drink. Cold and clean.", thirst: 35 }] },
      { name: "the rail wall", keywords: ["wall", "rails", "tracks", "art"], desc: "Hundreds of old rails set upright like a fence, with bits of blue glass set between them. It was art. It still is." },
      { name: "the lofts", keywords: ["lofts", "towers", "condos", "warehouses"], desc: "Brick warehouses turned into lofts, then into nothing. A few windows have plants in them: someone still lives up there." },
    ],
    views: { north: "The Fremont Bridge's arch, green against the cloud, high over the river." },
    finds: { easy: ["wild_greens", "murky_water", "paper"], medium: ["water_bottle", "medicinal_herbs", "tarp"], hard: ["backpack"] },
  }),
  pdx("pdx_downtown", 45.5228, -122.6840, {
    id: "pdx_brewery_blocks", name: "The Brewery Blocks", outdoor: false,
    desc: "The old Blitz-Weinhard brewery, five blocks of brick and steel, later shops and offices, now dark. The brewhouse's " +
      "copper kettles are still there behind tall windows, too big to steal. Water is the real treasure: the brewery " +
      "had its own deep well.",
    exits: [{ dir: "east", to: "pdx_powells", desc: "back across Burnside to Powell's" }],
    spawns: [
      { template: "rat_swarm", max: 1, respawnMinutes: 90 },
      { template: "pdx_brewer", max: 1, respawnMinutes: 30 },
    ],
    tags: ["shelter", "loot:scrap", "loot:tools"],
    scenery: [
      { name: "the copper kettles", keywords: ["kettles", "kettle", "copper", "brewhouse"], desc: "Great domed copper kettles, green with age. Scrappers have tried; they're bolted through the floor." },
      { name: "the well pump", keywords: ["well", "pump", "handle", "water"], desc: "The brewery's old deep well, with a hand pump somebody fitted to it.",
        actions: [{ verbs: ["drink", "use", "pump", "pull"], label: "Pump water from the old well", text: "You work the handle and cold well water gushes out. You drink deep.", room: "{name} pumps water from the brewery's old well.", thirst: 45, check: { stat: "str", dc: 7, fail: "The handle's stiff. A few drops, nothing more." } }] },
    ],
    finds: { easy: ["scrap", "wire", "nails", "lager", "pale_ale", "pilsner"], medium: ["pipe", "oil_can", "water_bottle", "ipa", "porter"], hard: ["crowbar", "bourbon", "red_wine"] },
  }),
  pdx("pdx_eastside", 45.5131, -122.6700, {
    id: "pdx_hawthorne_bridge", name: "The Hawthorne Bridge", outdoor: true,
    desc: "The oldest vertical-lift bridge in America still standing: two green steel towers with the lift span between " +
      "them, counterweights hanging huge overhead. The bike lanes that used to carry thousands a day now carry a handful " +
      "of walkers and a lot of pigeons. West, Waterfront Park; east, the warehouses.",
    exits: [
      { dir: "northwest", to: "pdx_waterfront", desc: "down into Waterfront Park" },
      { dir: "east", to: "pdx_eastside_industrial", desc: "down into the warehouses" },
    ],
    spawns: [{ template: "raider", max: 1, respawnMinutes: 120 }],
    tags: ["water", "loot:scrap"],
    scenery: [
      { name: "the lift towers", keywords: ["towers", "tower", "counterweights", "span", "lift", "booth", "ladder", "operator's booth"], desc: "Two lattice towers painted green, and between them the span that used to rise for ships. The operator's booth hangs on the west tower.",
        actions: [{ verbs: ["search", "climb"], label: "Climb to the operator's booth", check: { stat: "agi", dc: 10, fail: "The ladder rungs are slick with rain. You come back down." }, text: "You climb the tower ladder to the operator's booth. Inside: a logbook, a dead radio, and a coil of wire in a drawer.", give: { template: "wire", qty: 2 }, once: "area", every: 48 }] },
      { name: "the counter", keywords: ["counter", "bikes", "display"], desc: "A digital bike counter by the path, dark. Its last number is frozen: 4,108 today." },
    ],
    views: { view: "Downtown's towers to the west, OMSI's smokestack to the south-east, Mount Hood behind it all.", down: "The river, fast and grey, swirling round the piers." },
    finds: { easy: ["scrap", "feather"], medium: ["wire", "pipe"], hard: ["fuel_can"] },
  }),
];
