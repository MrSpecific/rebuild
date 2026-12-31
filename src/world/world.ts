import { registerPackShops } from "../engine/pack-catalog";
import { withElevation } from "./elevations";
import { ACTIVITY_AREAS, withCampActivities } from "./camp-activities";
import { SCHOOL_ANNEX_AREAS } from "./school-annex";
import { INTERREGIONAL_AREAS, withInterregionalRoad } from "./interregional";
import { withPlateauCoords } from "./plateau";
import { REEDBANK_AREAS, REEDBANK_ZONE, REEDBANK_PLACES, withReedbankEntrance } from "./reedbank";
import { BRAMBLE_HOLLOW_AREAS, BRAMBLE_HOLLOW_ZONE, BRAMBLE_HOLLOW_PLACES, withBrambleHollowEntrance } from "./bramble-hollow";
// The world: regions (zones) and their areas. Hand-built Heartland districts
// live here and in the adjacent world modules. Regions generated from real map
// data (npm run world:import) can be added with addGeneratedZone() — see docs/DESIGN.md "Real-world data".

import { withForks } from "../engine/forks";
import { withCrossings } from "./crossings";
import { FORK_PLACES, joinForks } from "./forks";
import { CEDAR_VALE_AREAS, CEDAR_VALE_ZONE, CEDAR_VALE_PLACES, withCedarValeEntrance } from "./cedar-vale";
import { ENCOUNTER_AREAS, withEnvironmentalEncounters } from "./environmental-encounters";
import { additionalNpcSpawns } from "../engine/npc-expansion";
import type { AreaDef, Zone } from "../engine/types";
import { registerHeartland, withHeartlandPeople } from "./heartland";
import { initializePortland, PORTLAND_AREAS, PORTLAND_ZONES } from "./portland";
import { LOWER_WILLAMETTE_AREAS, LOWER_WILLAMETTE_ZONE, LOWER_WILLAMETTE_PLACES, LOWER_WILLAMETTE_ENTRANCES } from "./lower-willamette";
import { ROADSIDE_AREAS, ROADSIDE_PLACES, withRoadsideWays, withRouteBoards } from "./roadside-places";
import { REGIONAL_AREAS, REGIONAL_PLACES, withRegionalWays } from "./regional-places";
import { SOUTH_BEACH_AREAS, SOUTH_BEACH_PLACES, withSouthBeachWays } from "./south-beach";
import { withMoreWays } from "./ways";
import { FACTION_AREAS, FACTION_PLACES, registerFactions, withFactions } from "./factions";
import { GORGE_AREAS, GORGE_CHARACTERS, GORGE_LINKS, GORGE_PLACES, GORGE_QUESTS, GORGE_TEMPLATES, GORGE_ZONES } from "./gorge";
import { TEMPLATES } from "../engine/content";
import { rebalanceCatalogWeights } from "../engine/item-weights";
import { GORGE_PLOTS } from "./gorge/storyline";
import { COAST_AREAS, COAST_CHARACTERS, COAST_PLACES, COAST_QUESTS, COAST_RIDES, COAST_TEMPLATES, COAST_WATERS, COAST_ZONES, SAUVIE_MORE, withCoastPlace, withCoastWays } from "./coast";
import { OUTWARD_AREAS, OUTWARD_CHARACTERS, OUTWARD_PLACES, OUTWARD_QUESTS, OUTWARD_TEMPLATES, OUTWARD_ZONES, withOutwardWays } from "./outward";
import { NORTH_AREAS, NORTH_CHARACTERS, NORTH_PLACES, NORTH_QUESTS, NORTH_TEMPLATES, NORTH_ZONES, withNorthWays, withPlaces as withNorthPlace } from "./north";
import { PLOTS, QUESTS } from "../engine/quests";
import { CHARACTERS } from "../engine/characters";
import { environmentOf } from "../engine/environment";
import { withEnclosures } from "./enclosures";
import { withTransport } from "./transport";
import { registerRuns } from "./runs";
import { registerTradeMissions } from "./trade-missions";
import { registerLessons } from "./people/lessons";
import { registerPeople, withKinfolk, withPeople } from "./people";
import { weaveBonds } from "./people/bonds";
import { registerNames } from "./people/called";
import { withMarkets } from "./markets";
import { registerMissions, withMissions } from "./missions";
import { registerFirearmShops } from "../engine/firearms";
import { AREA_ENVIRONMENTS, REGION_ENVIRONMENTS } from "./environments";
import { buildAtlas, seedPlaces } from "./atlas";
import { check as checkBuild, expand as expandBuild, type BuildOp, type BuildRecord } from "./builder";

const OLD_TOWN: AreaDef[] = [
  {
    id: "camp_square", zone: "oldtown", region: "oldtown", outdoor: true, safe: true, musicSetting: "social",
    name: "Camp Square",
    desc: "A ring of shipping containers and burnt-out buses walls off what used to be a town square. " +
      "Cookfires smoke under tarps, and a hand-painted sign reads REBUILD TOGETHER. A trader's cart is " +
      "parked by the old fountain. A chapel steeple rises to the west.",
    exits: [
      { dir: "north", to: "pump_yard" },
      { dir: "west", to: "church" },
      { dir: "east", to: "main_street", desc: "the camp gate" },
      { dir: "down", to: "camp_bunker", desc: "a hatch into the bunker" },
    ],
    spawns: [
      { template: "scavenger", max: 1, respawnMinutes: 60 },
      { template: "old_tom", max: 1, respawnMinutes: 30 },
      { template: "survivor", max: 1, respawnMinutes: 60 },
    ],
    tags: ["shelter", "hub", "fire"],
    scenery: [
      { name: "the cookfires", keywords: ["cookfires", "cookfire", "fires", "tarps"], desc: "Pots of something brown bubble over low fires. Anyone can cook here." },
      { name: "the sign", keywords: ["sign", "rebuild"], desc: "REBUILD TOGETHER, in red house paint, with a dozen handprints around it.",
        read: "REBUILD TOGETHER. Below the handprints: 'Water north at the pump. Beds down in the bunker. Trade here in the square. Nobody makes it alone.'" },
      { name: "the old fountain", keywords: ["fountain", "cart"], desc: "Dry for years. The trader's cart is parked against it." },
    ],
  },
  {
    id: "camp_bunker", zone: "oldtown", region: "oldtown", outdoor: false, safe: true,
    name: "The Bunker",
    desc: "A concrete civil-defence shelter, cool and dry. Cots line the walls under flickering battery lamps. " +
      "A good place to sleep. Steel lockers stand by the ladder.",
    exits: [{ dir: "up", to: "camp_square" }],
    fixtures: ["locker", "locker", "locker"],
    tags: ["shelter"],
  },
  {
    id: "pump_yard", zone: "oldtown", region: "oldtown", outdoor: true,
    name: "Pump House Yard",
    bathing: { name: "the communal wash tubs", keywords: ["tubs", "wash tubs", "barrels", "rain barrels"], clean: true },
    desc: "Hoses snake across cracked concrete toward a squat brick pump house. Rain barrels line the fence. " +
      "Communal wash tubs stand behind a canvas screen ('bathe'). A steel door in the pump house floor leads down. North, past the fence, an old school stands empty.",
    exits: [
      { dir: "south", to: "camp_square" },
      { dir: "north", to: "school_yard" },
      { dir: "down", to: "pump_house", desc: "the pump house cellar" },
    ],
    spawns: [{ template: "mara", max: 1, respawnMinutes: 30 }],
    tags: ["water"],
    scenery: [
      { name: "the communal wash tubs", keywords: ["tubs", "wash tubs", "screen"], desc: "Deep tubs behind a canvas privacy screen, filled from the rain barrels. 'bathe' for a full wash; soap gets stubborn grime off. The tubs aren't for swimming." },
      {
        name: "the rain barrels", keywords: ["barrels", "barrel", "rain barrels", "rain barrel"],
        desc: "Blue plastic drums under the gutters, lids weighted with bricks. Rainwater, more or less clean.",
        actions: [{
          verbs: ["drink", "sip", "fill", "scoop"], label: "Drink from a rain barrel", thirst: 30,
          text: "You lift a lid and drink from cupped hands. Cold, and it tastes of the roof.", room: "{name} drinks from a rain barrel.",
        }],
      },
      {
        name: "the hoses", keywords: ["hoses", "hose", "pipes"],
        desc: "Patched garden hoses running from the pump house to the barrels and the camp beyond.",
      },
    ],
  },
  {
    id: "pump_house", zone: "oldtown", region: "oldtown", outdoor: false,
    name: "Pump House Cellar",
    desc: "The pump thuds somewhere under the pipes, slow as a sleeping heart. Water drips from every joint and runs off along a channel cut in the floor. Something squeaks and scurries in the dark corners.",
    exits: [{ dir: "up", to: "pump_yard" }],
    spawns: [{ template: "rat_swarm", max: 2, respawnMinutes: 20 }],
    tags: ["loot:scrap", "water"],
    scenery: [{
      name: "the old pump", keywords: ["pump", "old pump", "motor", "pipes", "valve"],
      desc: "A cast-iron pump on a concrete plinth, humming and weeping water from every joint. Someone keeps it running with tape and hope.",
      states: [{ when: "pump=oiled", desc: "The old pump, freshly greased, runs smoother and quieter than it has in years." }],
      actions: [
        {
          verbs: ["oil", "grease", "lubricate"], label: "Grease the pump bearings", when: "!pump=oiled", needs: { item: "lubricant" },
          text: "You work {tool} into the bearings. The pump's rattle settles into a steady hum.", room: "{name} greases the old pump.",
          set: { pump: "oiled" }, worldFlag: "camp_pump_oiled", xp: 5,
        },
        {
          verbs: ["drink", "fill", "sip"], label: "Drink from the dripping pipe", thirst: 20,
          text: "You catch the drips from a leaking joint. It takes a while, but it's water.",
        },
      ],
    }],
  },
  {
    id: "main_street", zone: "oldtown", region: "oldtown", outdoor: true,
    name: "Main Street",
    desc: "Rusted cars sit nose-to-tail where they ran out of fuel, pointing out of town. Weeds split the asphalt between them. Shopfronts gape on both sides, and somebody has worn a footpath straight down the middle.",
    exits: [
      { dir: "west", to: "camp_square" },
      { dir: "north", to: "pharmacy" },
      { dir: "south", to: "feed_store" },
      { dir: "east", to: "overpass" },
    ],
    tags: ["loot:scrap"],
    scenery: [
      {
        name: "the abandoned cars", keywords: ["cars", "car", "wrecks", "glovebox", "gloveboxes", "glove compartment", "dashboard", "dashboards"],
        desc: "Rusted cars with broken windows. Their gloveboxes hang open, but a few small metal fittings are still attached to the dashboards.",
        states: [{ when: "cars=searched", desc: "The gloveboxes are empty and the loose dashboard fittings have been stripped out." }],
        actions: [{
          verbs: ["search", "open", "rummage", "salvage"], label: "Search the cars and gloveboxes", once: "area",
          give: { template: "scrap", qty: 3 }, set: { cars: "searched" },
          text: "You reach through the broken windows, check the gloveboxes and pull free a few loose dashboard fittings. The rest is rust and old receipts.",
          room: "{name} searches the abandoned cars.",
        }],
      },
      {
        name: "the stuck trunk", keywords: ["trunk", "trunks", "boot", "car trunk"],
        desc: "One car's trunk is still shut, its latch seized with rust. A prying tool could force it open.",
        states: [{ when: "trunk=searched", desc: "The trunk has been forced open and emptied. A rotten spare tyre is all that remains." }],
        actions: [{
          verbs: ["open", "pry", "search", "force"], label: "Pry open the stuck trunk", needs: { item: "pry" }, once: "area",
          give: { template: "rope" }, set: { trunk: "searched" },
          text: "You force the latch with {tool}. Under a rotten spare tyre you find a coil of rope, still dry enough to use. You set it beside the trunk.",
          room: "{name} forces open a car trunk.",
        }],
      },
    ],
  },
  {
    id: "pharmacy", zone: "oldtown", region: "oldtown", outdoor: false,
    name: "Looted Pharmacy",
    desc: "Every shelf has been pushed over, and empty pill bottles roll underfoot. The cold medicine went first, by the look of it, and the greeting cards never went at all. Something has been sleeping behind the counter.",
    exits: [{ dir: "south", to: "main_street" }],
    spawns: [{ template: "feral_dog", max: 1, respawnMinutes: 45 }],
    tags: ["loot:medical", "shelter"],
    scenery: [
      {
        name: "the pharmacy counter", keywords: ["counter", "pharmacy counter", "drawer", "drawers", "cabinet", "cabinets"],
        desc: "The counter has been clawed and chewed. A shallow drawer underneath is hidden by a fallen shelf.",
        states: [{ when: "counter=searched", desc: "The shallow drawer stands open and empty. You've only left damp packaging behind." }],
        actions: [{
          verbs: ["search", "open", "rummage", "pull"], label: "Search the drawer under the counter", once: "area",
          give: { template: "bandage", qty: 2 }, set: { counter: "searched" },
          text: "You shift the fallen shelf and pull out the drawer. Two sealed bandages have stayed dry at the back. You set them aside from the damp packaging.",
          room: "{name} searches beneath the pharmacy counter.",
        }],
      },
      {
        name: "the fallen shelves", keywords: ["shelves", "shelf", "bottles", "bottle", "pill bottles", "labels"],
        desc: "Bent shelves and empty pill bottles. Even the lids are gone. The useful stock was cleared out long ago.",
        read: "Faded stock labels and torn price stickers. Someone has scrawled EMPTY on the end of every shelf.",
        actions: [{ verbs: ["search", "rummage"], label: "Check the shelves", text: "The bottles are all empty. A shallow drawer under the counter looks less disturbed; try 'search counter'." }],
      },
    ],
  },
  {
    id: "feed_store", zone: "oldtown", region: "oldtown", outdoor: false,
    name: "Farm & Feed Store",
    desc: "Half-wild chickens have the run of the place, nesting in torn sacks of feed. The scales by the till still read true to the pound. Through the open loading dock, overgrown fields stretch away.",
    exits: [
      { dir: "north", to: "main_street" },
      { dir: "east", to: "fields" },
    ],
    spawns: [{ template: "feral_chicken", max: 2, respawnMinutes: 60, wildlife: { capacity: 4 } }],
    fixtures: ["rope", "grain", "grain"],
    tags: ["loot:food", "loot:supplies"],
    scenery: [{
      name: "the torn feed sacks", keywords: ["sacks", "sack", "feed", "feed sacks"],
      desc: "Split burlap sacks, picked over by chickens. There may still be dry grain under the folded corners.",
      states: [{ when: "feed=searched", desc: "The sacks have been shaken out. Only husks, grit and chicken feathers remain." }],
      actions: [{
        verbs: ["search", "open", "rummage", "take", "get", "scoop"], label: "Gather grain from the sacks", once: "area",
        give: { template: "grain", qty: 2 }, set: { feed: "searched" },
        text: "You shake the last dry grain out of the folded sack corners and gather two handfuls. The rest is husks and grit.",
        room: "{name} gathers grain from the torn sacks.",
      }],
    }],
  },
  {
    id: "fields", zone: "oldtown", region: "oldtown", outdoor: true,
    name: "Overgrown Fields",
    desc: "What was a park and a ball field is now waist-high grass and young trees, with deer trails wound through it. The backstop still stands, holding up a vine. Hunt here too often and the animals will move on.",
    exits: [
      { dir: "west", to: "feed_store" },
      { dir: "north", to: "water_tower" },
    ],
    spawns: [
      { template: "rabbit", max: 3, respawnMinutes: 30, wildlife: { capacity: 8 } },
      { template: "deer", max: 1, respawnMinutes: 90, wildlife: { capacity: 3 } },
    ],
    tags: ["wild"],
  },
  {
    id: "overpass", zone: "oldtown", region: "oldtown", outdoor: true,
    name: "The Overpass",
    desc: "Half the overpass has come down, and the other half carries Rust Gang graffiti on every pillar. Bent rebar hangs over the drop. A warehouse squats below behind a jammed roller shutter.",
    exits: [
      { dir: "west", to: "main_street" },
      { dir: "north", to: "i_onramp", kind: "road" },
      { dir: "east", to: "warehouse", desc: "a jammed roller shutter", needsPeople: 2 },
    ],
    spawns: [{ template: "raider", max: 2, respawnMinutes: 45 }],
    tags: ["loot:scrap"],
    scenery: [{
      name: "the Rust Gang graffiti", keywords: ["graffiti", "tags", "pillars", "pillar", "rust gang", "writing"],
      desc: "Spray-painted tags in rust-red: a gear with teeth, the words RUST GANG, and a lot of crossed-out names.",
      read: "Most of it is tags. Among them: 'RUST GANG TOLL - PAY OR SWIM'. 'Mags owes us'. And older, in white, nearly scrubbed away: 'Church on 4th takes anyone. Ask for Father Ames.'",
    }],
  },
  {
    id: "warehouse", zone: "oldtown", region: "oldtown", outdoor: false,
    name: "Sealed Warehouse",
    desc: "Pallets stand in rows under dust sheets, and in the corner is a red generator on wheels. The dust on the floor is thick enough to show who has been here and which way they went.",
    // The shutter lifts easily from inside, so nobody gets shut in.
    exits: [{ dir: "west", to: "overpass", desc: "the roller shutter (it lifts easily from inside)" }],
    fixtures: ["generator", "pistol", "ammo_9mm"],
    spawns: [{ template: "rust_enforcer", max: 1, respawnMinutes: 90 }],
    tags: ["loot:weapons", "loot:tools"],
    scenery: [{
      name: "the covered pallets", keywords: ["pallets", "pallet", "supplies", "sheets", "sheet", "dust sheets", "cover", "covers"],
      desc: "Sagging pallets hidden under dusty covers. Most of the cloth crumbles when touched, but one heavy waterproof sheet looks intact.",
      states: [{ when: "pallets=searched", desc: "The covers have been pulled back. The intact waterproof sheet has been taken; the rest is rotten cloth and water-damaged packing." }],
      actions: [{
        verbs: ["search", "open", "lift", "pull", "uncover", "take", "get"], label: "Uncover the pallets and salvage a sheet", once: "area",
        give: { template: "tarp" }, set: { pallets: "searched" },
        text: "You pull back the dust sheets. The packing beneath is water-damaged, but one waterproof cover is sound. You fold it into a usable tarp.",
        room: "{name} pulls back the pallet covers and salvages a tarp.",
      }],
    }],
  },
];

const RIVERSIDE: AreaDef[] = [
  {
    id: "river_landing", zone: "riverside", region: "riverside", outdoor: true, safe: true,
    name: "River Landing",
    bathing: { name: "the sheltered bathing steps", keywords: ["steps", "bathing steps", "river", "water", "swimming area"], swim: true, cold: true },
    desc: "A floating village of lashed-together barges moored along the Columbia at Umatilla, under a dead bridge. Fishing nets dry on the rails, " +
      "and a ferryman calls out the day's catch. Steps lead into a sheltered inlet, with a rope marking a short swimming circuit ('swim'). His ferry runs round the point and up the flooded Umatilla River to the marshes; the fish market is east along the moorings.",
    exits: [
      { dir: "north", to: "old_bridge" },
      { dir: "in", to: "barge_hall" },
      { dir: "east", to: "fish_market" },
      { dir: "south", to: "marsh_jetty", kind: "boat", desc: "the ferry to the marshes", fare: { template: "scrap", qty: 2, waivedBy: "ferry_pass" } },
    ],
    spawns: [
      { template: "scavenger", max: 1, respawnMinutes: 60 },
      { template: "survivor", max: 2, respawnMinutes: 60 },
    ],
    tags: ["water", "hub"],
    scenery: [
      { name: "the bathing steps", keywords: ["steps", "bathing steps", "swimming area", "inlet"], desc: "Broad timber steps reach a sheltered inlet. A rope marks a short circuit away from the ferry traffic and main current. 'swim' takes you around the circuit and back; 'bathe' keeps you by the steps. The water is cold." },
      {
        name: "the ferryman", keywords: ["ferryman", "boatman", "fisherman", "ferry", "man", "boat"],
        desc: "A broad, sun-cured man in a rubber apron, standing on the deck of a flat ferry barge. He takes 2 scrap a head for the run south to the marshes ('south').",
        talk: [
          "\"Pike, carp, and something with too many fins. Day's catch is at the market, east.\"",
          "\"Ferry runs up the Umatilla to the marsh villages. Two scrap a head, and you bail if it leaks.\"",
          "\"Dogs on the bridge again. If you cross, cross in a group.\"",
          "\"Under the bridge there's a ladder down to the levee path. Long walk to the marsh, but it's free.\"",
        ],
      },
      { name: "the fishing nets", keywords: ["nets", "net", "rails", "rail"], desc: "Patched nylon nets, stiff with river mud, hung over the barge rails to dry." },
      { name: "the dead bridge", keywords: ["bridge"], desc: "The Old Bridge arcs overhead to the north. You can reach it from here." },
    ],
  },
  {
    id: "barge_hall", zone: "riverside", region: "riverside", outdoor: false, safe: true,
    name: "Barge Hall",
    desc: "The biggest barge, roofed over and strung with lanterns. Hammocks sway with the river. Lockers line the hull.",
    exits: [{ dir: "out", to: "river_landing" }],
    fixtures: ["locker", "locker"],
    tags: ["shelter", "fire"],
  },
  {
    id: "old_bridge", zone: "riverside", region: "riverside", outdoor: true,
    name: "The Old Bridge",
    desc: "The old Umatilla Bridge: a mile of cracked concrete over the Columbia, Oregon at the south end and Washington at the north. Packs of dogs den in the abandoned cars, and deer " +
      "cross at dawn. A maintenance ladder leads down under the deck.",
    exits: [
      { dir: "south", to: "river_landing" },
      { dir: "north", to: "rail_yard" },
      { dir: "down", to: "under_bridge", kind: "climb", desc: "the maintenance ladder" },
    ],
    spawns: [
      { template: "feral_dog", max: 2, respawnMinutes: 40 },
      { template: "deer", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } },
    ],
    tags: ["loot:scrap", "water"],
  },
  {
    id: "rail_yard", zone: "riverside", region: "riverside", outdoor: true,
    name: "Rail Yard",
    desc: "Rows of rusted boxcars, some pried open, some still sealed. Raider sign is chalked on the nearest one. " +
      "This is Plymouth, on the Washington bank. A signal box perches above the tracks, a rolling gate spans the east spur, and the access road runs west to I-82.",
    exits: [
      { dir: "south", to: "old_bridge" },
      { dir: "up", to: "signal_box", kind: "climb", desc: "the signal box ladder" },
      {
        dir: "in", to: "boxcar", kind: "door", desc: "the relief boxcar", opensWhen: "boxcar=open",
        closedMsg: "The boxcar door is rusted shut. You'd need to pry it open.",
      },
      {
        dir: "east", to: "siding", desc: "the gate to the east siding", opensWhen: "flag:railyard_points",
        closedMsg: "The rolling gate across the east spur is chained to the point rods. It won't slide while the points are set against it. Someone would have to throw them, probably from the signal box.",
      },
      { dir: "west", to: "i_offramp", kind: "road" },
    ],
    spawns: [{ template: "raider", max: 1, respawnMinutes: 60 }],
    tags: ["loot:tools", "loot:supplies"],
    scenery: [
      {
        name: "the raider sign", keywords: ["sign", "raider sign", "chalk", "chalk mark", "mark", "symbol"],
        desc: "A chalked circle with a slash through it and three tally marks, on the nearest boxcar.",
        read: "Raider sign. A slashed circle: 'taken, keep out'. Three marks: three of them, or three days. Under it, smaller and newer, someone has chalked a question mark.",
      },
      {
        name: "the relief boxcar", entrance: "in", keywords: ["boxcar", "sealed boxcar", "car", "door", "boxcar door", "sealed"],
        desc: "A boxcar with its sliding door rusted shut and the seal still on. RELIEF SUPPLIES is stencilled down the side.",
        states: [{ when: "boxcar=open", desc: "The boxcar's door is already open a body's width. Through the gap you can see relief crates. Go in, then 'search crates' to check them.", note: "One boxcar's door has been pried open." }],
        actions: [{
          verbs: ["pry", "force", "lever", "open", "jimmy"], label: "Pry the boxcar door open", when: "!boxcar=open",
          needs: { item: "pry" },
          text: "You jam {tool} into the gap and heave. Rust shrieks, the seal snaps, and the door grinds open a body's width.",
          room: "{name} pries the boxcar door open with {tool}.", set: { boxcar: "open" }, xp: 5,
        }],
      },
      {
        name: "the east gate", entrance: "east", keywords: ["gate", "east gate", "rolling gate", "chain", "spur", "east spur"],
        desc: "A chain-link rolling gate across the east spur, its chain bolted to the point rods. Past it, the rails curve away toward a dead-end siding.",
        states: [
          { when: "flag:railyard_points", desc: "The rolling gate stands open, its chain slack now that the points are thrown. The rails curve east to the siding.", note: "The gate to the east siding stands open." },
          { when: "!flag:railyard_points", desc: "A chain-link rolling gate across the east spur, its chain bolted to the point rods. Past it, the rails curve away toward a dead-end siding.", note: "The chained gate closes off the east spur." },
        ],
      },
      {
        name: "the tracks", keywords: ["tracks", "rails", "track", "points", "switch", "point rods", "rods"],
        desc: "Rusted rails, weeds between the sleepers. Rods run from the points back toward the signal box.",
        states: [{ when: "flag:railyard_points", desc: "The points have been thrown: the rails now curve east, through the open gate, to the siding." }],
      },
    ],
    views: {
      up: "The signal box, glass long gone, looks down over the whole yard.",
      east: "Past the rolling gate, a short spur ends at a siding. Something long and dark sits on it: train cars, maybe.",
    },
  },
  {
    id: "siding", zone: "riverside", region: "riverside", outdoor: true,
    name: "East Siding",
    desc: "Relief train 4471 never got any further than this: a locomotive and two cars, weeds to the axles, their sides stencilled with red crosses and streaked with rust.",
    exits: [{ dir: "west", to: "rail_yard" }],
    spawns: [{ template: "feral_dog", max: 1, respawnMinutes: 90 }],
    tags: ["loot:supplies", "loot:food", "wood"],
    scenery: [
      {
        name: "the relief cars", keywords: ["cars", "car", "relief cars", "train", "doors", "wire", "red cross", "crosses"],
        desc: "Two boxcars stencilled with red crosses, their door handles twisted shut with heavy wire.",
        states: [
          { when: "relief=open", desc: "Two relief cars, doors hanging open, the wire cut and coiled on the gravel.", note: "The relief cars' doors hang open, their cut wire coiled on the gravel." },
          { when: "!relief=open", desc: "Two boxcars stencilled with red crosses, their door handles twisted shut with heavy wire.", note: "The relief cars' doors are wired shut." },
        ],
        actions: [
          {
            verbs: ["cut", "snip", "open", "untwist"], label: "Cut the wire on the relief cars", when: "!relief=open",
            needs: { item: "blade" },
            text: "You saw through the wire with {tool}. It parts with a twang and the doors swing open on cartons of supplies.",
            room: "{name} cuts the wire on the relief cars.", set: { relief: "open" }, xp: 10,
          },
          {
            verbs: ["search", "loot", "rummage", "open"], label: "Take supplies from the relief cars", when: "relief=open",
            notYet: "The doors are wired shut. You'd need something to cut the wire.",
            give: [{ template: "canned_peaches" }, { template: "crackers" }], once: "player",
            text: "You sort through the cartons and find a tin of peaches and a sealed packet of oat crackers, stamped with a date years gone.",
            room: "{name} takes supplies from the relief cars.",
          },
        ],
      },
      {
        name: "the locomotive", keywords: ["locomotive", "engine", "cab", "loco", "clipboard", "manifest"],
        desc: "A diesel locomotive, paint blistered, the cab door ajar. A clipboard hangs inside.",
        read: "The driver's clipboard. Manifest for relief train 4471: water, tinned food, field dressings, for the Umatilla shelter. Scrawled at the bottom: 'Shelter gone. Bridge crowded. Told to wait here. Waiting.'",
        actions: [{
          verbs: ["search", "check", "rummage"], label: "Search the cab", once: "area", every: 72,
          give: { template: "bandage" },
          text: "Under the driver's seat, a first-aid tin. One dressing left inside.",
        }],
      },
    ],
  },
];


// ---------- More of Echo (zone oldtown) ----------
const OLD_TOWN_MORE: AreaDef[] = [
  {
    id: "church", zone: "oldtown", region: "oldtown", outdoor: false, safe: true,
    name: "St. Brigid's Chapel",
    desc: "Pews pushed into a barricade, candles in jars, and a hand-lettered list of the missing pinned by the door. " +
      "A narrow stair climbs to the bell tower. A gate north opens into the school kitchen garden.",
    exits: [
      { dir: "east", to: "camp_square" },
      { dir: "north", to: "school_courtyard", kind: "door", desc: "the garden gate" },
      { dir: "up", to: "bell_tower", kind: "climb", desc: "the bell tower stair" },
      { dir: "down", to: "crypt", hidden: { dc: 11 }, desc: "a flagstone that lifts" },
    ],
    tags: ["shelter"],
    scenery: [
      { name: "the list of the missing", keywords: ["list", "missing", "names", "door", "notices"], desc: "Hundreds of names. Some crossed out with FOUND beside them. Most not.",
        read: "JONAH — last seen with the river convoy. Ask Mara at the pump. Below it, in a different hand: 'Leave word at Camp Square if you find anyone.' A repair note is pinned beneath the names: 'BELL CLAPPER MISSING. A length of pipe should fit the old hanger. Please try.'" },
      { name: "the candles", keywords: ["candles", "candle", "jars"], desc: "Stubs of wax in jam jars. Someone keeps them lit." },
    ],
  },
  {
    id: "bell_tower", zone: "oldtown", region: "oldtown", outdoor: true,
    name: "Bell Tower",
    desc: "Wind whistles through the louvres and sets the bell humming, too low to be called ringing. From up here you can see the whole of Echo, the Umatilla River bending past its west side, and I-84's grey ribbon to the north.",
    exits: [{ dir: "down", to: "church", kind: "climb" }],
    tags: ["loot:general"],
    scenery: [{
      name: "the chapel bell", keywords: ["bell", "clapper", "hanger", "rope", "bell rope"],
      desc: "A cracked bronze bell with an empty clapper hanger. Its pull-rope is still sound. A length of steel pipe could hang in place of the missing clapper.",
      states: [{ when: "bell=repaired", desc: "A length of pipe hangs inside the cracked bell as a makeshift clapper. The pull-rope is ready.", note: "The chapel bell has a makeshift clapper again." }],
      actions: [
        {
          verbs: ["repair", "fix", "mend"], label: "Fit a pipe as the bell's clapper", when: "!bell=repaired",
          repeatText: "The bell already has a clapper. Try 'ring bell'.",
          needs: { item: "pipe", consume: true }, set: { bell: "repaired" }, worldFlag: "chapel_bell_repaired",
          text: "You fit the pipe into the old clapper hanger and secure it. A tentative tug brings a rough bronze note out of the cracked bell.",
          room: "{name} fits a makeshift clapper to the chapel bell.",
        },
        {
          verbs: ["ring", "pull", "use"], label: "Ring the chapel bell", when: "bell=repaired",
          notYet: "You pull the rope, but the bell swings silently. It needs a clapper; try 'repair bell' with a length of pipe.",
          once: "area", every: 0.25,
          repeatText: "The bell is still echoing. Let it settle before ringing again.",
          text: "You haul on the rope. The bell's rough, uneven peal rolls over the chapel roof.",
          room: "{name} rings the chapel bell.", shout: "The chapel bell is ringing!",
        },
      ],
    }],
  },
  {
    id: "crypt", zone: "oldtown", region: "oldtown", outdoor: false,
    name: "Chapel Crypt",
    desc: "Old coffins line the walls, and somebody has been storing supplies behind them. The stone sweats. A clean strip across the floor shows where something heavy gets dragged in and out.",
    exits: [{ dir: "up", to: "church" }],
    fixtures: ["canned_soup", "bandage"],
    tags: ["loot:supplies", "loot:medical"],
  },
  {
    id: "school_yard", zone: "oldtown", region: "oldtown", outdoor: true,
    name: "School Yard",
    desc: "A playground gone to rust and nettles, with a hopscotch grid still showing through the moss. The school's front doors hang open. The door of the west wing has been painted green, and its step is swept.",
    exits: [
      { dir: "south", to: "pump_yard" },
      { dir: "in", to: "school_gym", kind: "door" },
      { dir: "west", to: "school_annex", kind: "door", desc: "the green-painted annex door" },
    ],
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 90 }],
    tags: ["loot:general"],
  },
  {
    id: "school_gym", zone: "oldtown", region: "oldtown", outdoor: false,
    name: "School Gym",
    desc: "A sea of old camp beds covers the basketball court, the blankets left as people got out of them. One hoop has come down across the bleachers. A lidded basket is pushed beneath the lowest seats.",
    exits: [
      { dir: "out", to: "school_yard" },
      { dir: "up", to: "school_roof", kind: "climb", desc: "the fire ladder" },
    ],
    spawns: [{ template: "rat_swarm", max: 1, respawnMinutes: 60 }, { template: "field_medic", max: 1, respawnMinutes: 120 }],
    tags: ["loot:supplies", "shelter"],
    scenery: [{ name: "the music basket", keywords: ["basket", "music basket", "lidded basket", "lid"],
      desc: "A lidded basket marked MUSIC SUPPLIES. A whistle, tambourine, and small drum have stayed dry inside.",
      states: [{ when: "school_music=taken", desc: "The music basket stands open, with only its cloth lining left inside." }],
      actions: [{ verbs: ["search", "open"], label: "Open the music basket", once: "area", when: "!school_music=taken", set: { school_music: "taken" },
        give: [{ template: "tin_whistle" }, { template: "tambourine" }, { template: "hand_drum" }],
        text: "You lift out a tin whistle, a wooden tambourine, and a small hand drum. The basket's cloth lining has kept them dry.", room: "{name} opens the old music basket." }] }],
  },
  {
    id: "school_roof", zone: "oldtown", region: "oldtown", outdoor: true,
    name: "School Roof",
    desc: "Tar paper and rain puddles. Someone has set out buckets and a solar still.",
    exits: [{ dir: "down", to: "school_gym", kind: "climb" }],
    tags: ["water", "loot:electronics"],
    scenery: [
      {
        name: "the solar still", keywords: ["still", "solar still", "plastic", "sheet", "bucket", "buckets"],
        desc: "A plastic sheet over a hole in a tub, a stone in the middle, a cup underneath. Clever, and slow.",
        actions: [{
          verbs: ["drink", "collect", "take", "empty", "check"], label: "Drink what the still has made", once: "area", every: 6, thirst: 25,
          text: "You lift the sheet and drink the cupful of clean water the sun has made. Someone will be annoyed.",
          room: "{name} drinks the water from the solar still.",
        }],
      },
    ],
  },
  {
    id: "water_tower", zone: "oldtown", region: "oldtown", outdoor: true,
    name: "Foot of the Water Tower",
    desc: "Four rusted legs stand in the long grass, bolted to concrete feet the size of cars. A ladder goes all the way up. Flakes of white paint lie all around, like the shell of something that hatched.",
    exits: [
      { dir: "south", to: "fields" },
      { dir: "up", to: "tower_top", kind: "climb", desc: "the long ladder" },
    ],
    spawns: [{ template: "rabbit", max: 2, respawnMinutes: 40, wildlife: { capacity: 4 } }],
    tags: ["wild"],
  },
  {
    id: "tower_top", zone: "oldtown", region: "oldtown", outdoor: true,
    name: "Top of the Water Tower",
    desc: "The catwalk sways, and the rail is only there in places. This was a raider's lookout nest: a tarp, a chair, a pile of bottle caps, and tally marks scratched into the tank as high as an arm can reach.",
    exits: [{ dir: "down", to: "water_tower", kind: "climb" }],
    tags: ["loot:weapons"],
    spawns: [{ template: "rogue_sentry", max: 1, respawnMinutes: 90 }],
  },
];

// ---------- More of Umatilla ----------
const RIVERSIDE_MORE: AreaDef[] = [
  {
    id: "fish_market", zone: "riverside", region: "riverside", outdoor: true, safe: true,
    name: "Fish Market",
    desc: "Planks laid across three barges, slick with scales. Ice is a memory; fish are smoked over drums instead, and the smoke gets into everything you're wearing.",
    exits: [{ dir: "west", to: "river_landing" }],
    spawns: [{ template: "scavenger", max: 1, respawnMinutes: 90 }],
    tags: ["water", "fire", "jobs"],
    scenery: [{ name: "the smoking drums", keywords: ["drums", "drum", "smoke", "fish"], desc: "Oil drums with racks of fish over smouldering wood. You could cook here." }],
  },
  {
    id: "signal_box", zone: "riverside", region: "riverside", outdoor: false,
    name: "Signal Box",
    desc: "A row of tall levers faces the windows, their brass labels rubbed blank by other people's hands. Yellowed logbooks cover the desk, and a tin of axle grease sits on the sill. The whole rail yard is laid out below.",
    exits: [{ dir: "down", to: "rail_yard", kind: "climb" }],
    tags: ["loot:electronics", "shelter"],
    scenery: [
      {
        name: "the logbooks", keywords: ["logbooks", "logbook", "log", "logs", "books", "book", "entries"],
        desc: "Ledgers of train movements in neat columns, the last few pages in a shakier hand.",
        read: "The last entries: 'Relief 4471 shunted to east siding, to wait for the bridge to clear.' Then: 'Point frames seized again. OIL THEM before you pull or you will snap the rod.' " +
          "And last: 'Gate is chained to the points. Throw No. 3 and it opens. Gone to find my family. God help whoever reads this.'",
      },
      {
        name: "the desk", keywords: ["desk", "drawer", "drawers"],
        desc: "A steel desk under the logbooks. One drawer is stuck half open.",
        actions: [{
          verbs: ["search", "open", "rummage", "check"], label: "Search the desk drawer", once: "area", every: 48,
          give: { template: "paper", qty: 2 },
          text: "The drawer is mostly mouse droppings, but there are some clean log sheets at the back.",
        }],
      },
      {
        name: "the grease tin", keywords: ["grease", "tin", "grease tin", "axle grease", "sill"],
        desc: "A squat tin of black axle grease, the lid rusted on but not sealed.",
        actions: [{
          verbs: ["take", "scoop", "get", "grab"], label: "Scoop out some grease", once: "area", every: 24,
          give: { template: "cooking_fat" },
          text: "You scoop out a lump of stiff black grease and twist it into a scrap of log sheet. It'll do to oil something.",
        }],
      },
      {
        name: "the levers", keywords: ["levers", "lever", "frame", "lever frame", "no. 3", "no 3", "number 3", "points lever", "point lever"],
        desc: "A row of tall levers, numbered on brass plates, frozen in rust. No. 3 is marked POINTS: E. SIDING.",
        states: [
          { when: "flag:railyard_points", desc: "The levers, oiled and gleaming. No. 3, POINTS: E. SIDING, has been thrown.", note: "The greased points lever has been thrown toward the east siding." },
          { when: "levers=oiled", desc: "The levers glisten with fresh grease. No. 3 is marked POINTS: E. SIDING.", note: "The levers glisten with fresh grease." },
          { when: "!levers=oiled", desc: "A row of tall levers, numbered on brass plates, frozen in rust. No. 3 is marked POINTS: E. SIDING.", note: "The levers are frozen in rust." },
        ],
        actions: [
          {
            verbs: ["oil", "grease", "lubricate", "free"], label: "Oil the lever frames", when: "!levers=oiled,!flag:railyard_points",
            needs: { item: "lubricant" },
            text: "You work {tool} into the frames and joints until the rust bleeds orange. The levers shift a hair when you test them.",
            room: "{name} oils the lever frames.", set: { levers: "oiled" },
          },
          {
            verbs: ["pull", "yank", "heave", "work"], label: "Pull lever No. 3 (the points)", when: "levers=oiled,!flag:railyard_points",
            notYet: "You lean on No. 3. It won't budge, and somewhere below a rod groans like it might snap. (The logbooks might say why.)",
            check: { stat: "str", dc: 10, fail: "You haul on No. 3, but it's still stiff. Try again, or get someone to pull with you." },
            text: "With a groan and a bang, No. 3 comes over. Down in the yard, the points clank across and a chain rattles loose.",
            room: "{name} hauls lever No. 3 over with a bang.", worldFlag: "railyard_points", xp: 15,
          },
        ],
      },
    ],
    views: {
      down: "The whole rail yard: boxcars in rows, the rolling gate on the east spur, and past it a dark train on the siding.",
      view: "The whole rail yard: boxcars in rows, the rolling gate on the east spur, and past it a dark train on the siding.",
    },
  },
  {
    id: "boxcar", zone: "riverside", region: "riverside", outdoor: false,
    name: "Sealed Boxcar",
    desc: "Wooden crates stencilled RELIEF SUPPLIES fill the boxcar to the door, packed so tight that they've never shifted. The air smells of pine and old straw. A delivery docket is still stapled to the nearest one.",
    exits: [{ dir: "out", to: "rail_yard", kind: "door" }],
    fixtures: ["canned_peaches", "water_bottle", "backpack"],
    tags: ["loot:supplies", "loot:food"],
    scenery: [{
      name: "the relief crates", keywords: ["crates", "crate", "relief crates", "supplies", "relief supplies", "lids", "lid", "nails", "stencils"],
      desc: "Wooden relief crates with their lids nailed shut. A prying tool could lift the lids; even a sturdy knife or pipe might do.",
      read: "RELIEF SUPPLIES — TINNED FOOD. KEEP DRY. RIVERSIDE SHELTER.",
      states: [
        { when: "supplies=taken", desc: "The crates stand open and empty, with packing straw and bent nails inside. The usable tins have been taken.", note: "The relief crates have been pried open and emptied." },
        { when: "crates=open", desc: "The lids have been pried off. Among the damp packing straw are a few intact tins. You could 'search crates' for usable food.", note: "The relief crates stand open, their lids stacked against the wall." },
        { when: "!crates=open", desc: "Wooden relief crates with their lids nailed shut. A prying tool could lift the lids; even a sturdy knife or pipe might do.", note: "The relief crates are still nailed shut." },
      ],
      actions: [
        {
          verbs: ["open", "pry", "force", "lever", "jimmy"], label: "Pry open the relief crates", when: "!crates=open",
          repeatText: "The crate lids have already been pried off. 'Look in crates' to see what's left.",
          needs: { item: "pry" }, set: { crates: "open" },
          text: "You work {tool} under the lids and lever them up. Nails squeal out of the wood, revealing tins packed in straw. Try 'search crates' to sort out the usable food.",
          room: "{name} pries the relief crates open with {tool}.",
        },
        {
          verbs: ["search", "loot", "rummage", "take", "get"], label: "Take usable food from the crates", when: "crates=open",
          notYet: "The crates are nailed shut. Try 'open crates' with a prying tool first.",
          give: [{ template: "canned_soup" }, { template: "canned_sardines" }], once: "area", set: { supplies: "taken" },
          text: "You sort through the packing straw and spoiled tins, salvaging vegetable soup and sardines. Nothing usable remains in the crates.",
          room: "{name} searches the relief crates and takes the last usable tins.",
        },
      ],
    }],
  },
  {
    id: "under_bridge", zone: "riverside", region: "riverside", outdoor: true,
    name: "Under the Bridge",
    desc: "Pigeons shuffle along the girders, and everything below them is white with it. The deck comes down here onto the Oregon bank, low enough at the back to make you stoop. A levee path runs off south along the Umatilla River into the flooded bottoms.",
    exits: [
      { dir: "up", to: "old_bridge", kind: "climb", desc: "the maintenance ladder" },
      { dir: "south", to: "reeds", kind: "overland", overland: { hours: 0.75 }, desc: "the levee path" },
    ],
    tags: ["water", "loot:scrap"],
  },
];

// ---------- I-84 and I-82 ----------
const INTERSTATE: AreaDef[] = [
  {
    id: "i_onramp", zone: "interstate", region: "oldtown", outdoor: true,
    name: "Interstate On-Ramp",
    desc: "The ramp climbs out of Echo onto I-84 and four lanes of dead traffic. Doors hang open all the way up the line. Northwest, the highway runs on over the sage toward the Stanfield truck stop.",
    exits: [
      { dir: "south", to: "overpass", kind: "road" },
      { dir: "north", to: "i_rest_stop", kind: "overland", overland: { hours: 1.25 }, desc: "I-84 to Stanfield" },
    ],
    spawns: [{ template: "feral_dog", max: 1, respawnMinutes: 60 }],
    tags: ["loot:scrap"],
  },
  {
    id: "i_rest_stop", zone: "interstate", region: "oldtown", outdoor: true, safe: true,
    name: "Stanfield Truck Stop",
    desc: "A ring of semis, parked nose to tail, makes the wall of this trading post. Inside it there's a diesel generator, a smell of frying onions, and a cook who never stops talking.",
    exits: [
      { dir: "south", to: "i_onramp", kind: "overland", overland: { hours: 1.25 }, desc: "I-84 back toward Echo" },
      { dir: "north", to: "i_offramp", kind: "overland", overland: { hours: 5 }, desc: "I-82 north through Hermiston, over the Columbia to Plymouth" },
      { dir: "west", to: "i_motel" },
      { dir: "east", to: "i_truck_wreck" },
    ],
    spawns: [
      { template: "scavenger", max: 1, respawnMinutes: 60 },
      { template: "survivor", max: 1, respawnMinutes: 60 },
    ],
    tags: ["hub", "fire", "shelter", "loot:food", "loot:drinks", "loot:coffee"],
    scenery: [
      {
        name: "the diesel generator", keywords: ["generator", "diesel generator", "diesel", "engine"],
        desc: "A yellow site generator, chugging away inside a cage of pallets. It runs the lights and the grill fan.",
      },
      {
        name: "the cook", keywords: ["cook", "chef", "woman", "man", "talker"],
        desc: "An apron over a flak vest, a spatula in each hand. The grill never goes out.",
        talk: [
          "\"Five hours up I-82 and you're over the river at Plymouth. An hour and a bit back down I-84, Echo. Eat first.\"",
          "\"Motel's picked over, but nobody checks the ice machine.\"",
          "\"That truck east? Raiders tried to tow it. Bring a crowbar if it's still locked; if not, go straight in.\"",
        ],
      },
      { name: "the semis", keywords: ["semis", "trucks", "ring"], desc: "Eight trailers parked nose to tail, a wall against the road." },
    ],
  },
  {
    id: "i_motel", zone: "interstate", region: "oldtown", outdoor: false,
    name: "Starlite Motel",
    desc: "Two floors of open doors and stripped beds, and a rack of keys with only room 9 missing. The ice machine hums, impossibly. The carpet squelches in places and crunches in others.",
    exits: [
      { dir: "east", to: "i_rest_stop" },
      { dir: "up", to: "i_motel_roof", kind: "climb", desc: "the outside stair" },
    ],
    tags: ["loot:supplies", "shelter"],
    spawns: [{ template: "drifter", max: 1, respawnMinutes: 90 }],
  },
  {
    id: "i_motel_roof", zone: "interstate", region: "oldtown", outdoor: true,
    name: "Motel Roof",
    desc: "The motel sign has lost half its letters (S AR I E), and the ones that are left lean on their brackets. The gravel up here is dotted with cigarette ends. You can see down the highway both ways until it bends.",
    exits: [{ dir: "down", to: "i_motel", kind: "climb" }],
    tags: ["loot:electronics"],
    spawns: [{ template: "freelance_mercenary", max: 1, respawnMinutes: 120 }],
    scenery: [{
      name: "the motel sign", keywords: ["sign", "motel sign", "letters"],
      desc: "A tall roadside sign, most of its letters gone: S AR I E. The rest are in the weeds below.",
      read: "S AR I E. STARLITE, once. Someone has added in marker: 'NO VACANCY (EVER)'.",
    }],
    views: {
      north: "I-82 runs north toward Hermiston and the river, empty but for a burnt-out bus.",
      south: "Southeast, I-84 bends back toward Echo. Smoke rises from the truck stop's grill.",
      view: "The highway both ways, grey and empty, the Blue Mountains blue along the southeast, and the truck stop's smoke curling up.",
    },
  },
  {
    id: "i_truck_wreck", zone: "interstate", region: "oldtown", outdoor: true,
    name: "Jack-knifed Truck",
    desc: "A tanker cab lies on its side beside its box trailer, with a long black skid behind it. Deep gouges scar the trailer doors around the hasp.",
    exits: [
      { dir: "west", to: "i_rest_stop" },
      {
        dir: "in", to: "i_trailer", kind: "door", desc: "the box trailer", opensWhen: "trailer=open",
        closedMsg: "The trailer doors are padlocked. You could pry the hasp off, or pick the lock.",
      },
    ],
    scenery: [
      {
        name: "the box trailer", entrance: "in", keywords: ["trailer", "padlock", "lock", "hasp", "doors", "box trailer"],
        desc: "A box trailer with a fat padlock through the hasp. Gouges around it show where someone tried a crowbar and gave up.",
        states: [
          { when: "trailer=open", desc: "The trailer's doors are already open. Through the doorway you can see shipping pallets and cartons marked BOTTLED WATER and TINNED FOOD. Go in, then 'search trailer' or 'search pallets' to check the cartons.", note: "The trailer's doors hang open; the padlock no longer holds them shut." },
          { when: "!trailer=open", desc: "A box trailer with a fat padlock through the hasp. Gouges around it show where someone tried a crowbar and gave up.", note: "The box trailer is still padlocked shut." },
        ],
        actions: [
          {
            verbs: ["pry", "force", "lever", "open", "jimmy"], label: "Pry the hasp off", when: "!trailer=open",
            needs: { item: "pry" }, check: { stat: "str", dc: 11, fail: "The hasp bends but holds." },
            text: "You get {tool} behind the hasp and throw your weight on it. The screws tear out of the door with a screech.",
            room: "{name} tears the hasp off the trailer with {tool}.", set: { trailer: "open" }, xp: 5,
          },
          {
            verbs: ["unlock", "pick"], label: "Pick the padlock", when: "!trailer=open",
            needs: { item: "unlock" }, check: { stat: "agi", dc: 12, fail: "The pins won't set. Your fingers are cold." },
            text: "A little patience with {tool} and the padlock clicks open.",
            room: "{name} picks the trailer's padlock.", set: { trailer: "open" }, xp: 8,
          },
        ],
      },
    ],
    spawns: [{ template: "highway_bandit", max: 1, respawnMinutes: 60 }],
    tags: ["loot:scrap"],
  },
  {
    id: "i_trailer", zone: "interstate", region: "oldtown", outdoor: false,
    name: "Inside the Trailer",
    desc: "Shipping pallets fill the trailer, their faded wrapping marked BOTTLED WATER and TINNED FOOD. When the truck went over the load leaned with it, and it has leaned ever since. There's just room to edge along one side.",
    exits: [{ dir: "out", to: "i_truck_wreck", kind: "door" }],
    fixtures: ["water_bottle", "water_bottle", "canned_soup", "peanut_butter"],
    tags: ["loot:food"],
    scenery: [{
      name: "the shipping pallets", keywords: ["pallets", "pallet", "wrapping", "wrap", "cartons", "carton", "supplies", "trailer", "box trailer"],
      desc: "Split wrapping hangs from the pallets. Most cartons have collapsed, but a sealed food carton is wedged underneath.",
      read: "BOTTLED WATER. TINNED FOOD. RELIEF DISTRIBUTION — KEEP DRY.",
      states: [{ when: "pallets=searched", desc: "The wrapping has been stripped back and the last intact carton emptied. Only crushed cardboard and spoiled tins remain on the pallets." }],
      actions: [{
        verbs: ["search", "open", "unwrap", "rummage", "loot"], label: "Search the pallet cartons", once: "area",
        give: [{ template: "canned_soup" }, { template: "canned_peaches" }], set: { pallets: "searched" },
        text: "You peel back the wrapping and pull out the last intact carton. A can of vegetable soup and a tin of peaches are still sound. You set them beside the spoiled tins.",
        room: "{name} searches the trailer's pallet cartons.",
      }],
    }],
  },
  {
    id: "i_offramp", zone: "interstate", region: "riverside", outdoor: true,
    name: "Plymouth Off-Ramp",
    desc: "I-82 comes down off the Umatilla Bridge here and meets the Washington bank at Plymouth. The barrier is torn open halfway round the curve, and tyre tracks go through the gap and don't come back. Freight cars show above the weeds to the east.",
    exits: [
      { dir: "south", to: "i_rest_stop", kind: "overland", overland: { hours: 5 }, desc: "I-82 back over the river and south to Stanfield" },
      { dir: "east", to: "rail_yard", kind: "road" },
    ],
    tags: ["loot:scrap"],
  },
];

// ---------- The Umatilla Bottoms ----------
const MARSH: AreaDef[] = [
  {
    id: "marsh_jetty", zone: "marsh", region: "riverside", outdoor: true,
    name: "Marsh Jetty",
    desc: "A rickety jetty where the ferry ties up, every third plank newer than its neighbours. The Umatilla River backed up over these bottoms and never went down. Stilt houses stand over the water on one side, and on the other a drowned shopping centre rises out of the swamp.",
    exits: [
      { dir: "north", to: "river_landing", kind: "boat", desc: "the ferry back upriver", fare: { template: "scrap", qty: 2, waivedBy: "ferry_pass" } },
      { dir: "east", to: "stilt_village" },
      { dir: "south", to: "reeds", kind: "trail" },
      { dir: "west", to: "drowned_mall", kind: "trail" },
    ],
    tags: ["water"],
  },
  {
    id: "stilt_village", zone: "marsh", region: "riverside", outdoor: true, safe: true,
    name: "Stilt Village",
    desc: "Houses on stilts lean together over the water, joined by rope bridges that dip when anyone crosses. Gardens grow in floating tyres. Smoke comes from a dozen stovepipes.",
    exits: [{ dir: "west", to: "marsh_jetty" }],
    spawns: [
      { template: "survivor", max: 2, respawnMinutes: 60 },
      { template: "scavenger", max: 1, respawnMinutes: 90 },
    ],
    tags: ["hub", "fire", "shelter", "water"],
    scenery: [{ name: "the floating gardens", keywords: ["gardens", "garden", "tyres", "tires"], desc: "Beans and squash in old tyres, roped together and bobbing on the water." }],
  },
  {
    id: "reeds", zone: "marsh", region: "riverside", outdoor: true,
    name: "The Reeds",
    desc: "Reeds taller than you, and channels of black water. Ducks and rabbits everywhere, if you're quiet. " +
      "The levee path runs north, a long walk back to the bridge.",
    exits: [
      { dir: "north", to: "under_bridge", kind: "overland", overland: { hours: 0.75 }, desc: "the levee path" },
      { dir: "northeast", to: "marsh_jetty", kind: "trail" },
    ],
    spawns: [
      { template: "wild_boar", max: 1, respawnMinutes: 90 },
      { template: "rabbit", max: 3, respawnMinutes: 30, wildlife: { capacity: 8 } },
      { template: "deer", max: 1, respawnMinutes: 90, wildlife: { capacity: 2 } },
    ],
    tags: ["wild", "water"],
  },
  {
    id: "drowned_mall", zone: "marsh", region: "riverside", outdoor: true,
    name: "Drowned Mall",
    desc: "Half a parking lot, half a lake. The painted bays run straight down into the water, and the tops of lamp posts show how far they go. The mall's glass doors stand open, water lapping at the escalators inside.",
    exits: [
      { dir: "east", to: "marsh_jetty", kind: "trail" },
      { dir: "in", to: "mall_atrium", kind: "door" },
    ],
    spawns: [{ template: "feral_dog", max: 1, respawnMinutes: 60 }],
    tags: ["loot:scrap", "water"],
  },
  {
    id: "mall_atrium", zone: "marsh", region: "riverside", outdoor: false,
    name: "Mall Atrium",
    desc: "Shop signs hang above knee-deep water, and their reflections hang below it. A dead escalator climbs out toward the upper level and a skylight. Coins still lie on the bottom of the fountain, if you can work out which part is the fountain.",
    exits: [
      { dir: "out", to: "drowned_mall", kind: "door" },
      { dir: "up", to: "mall_roof", kind: "climb", desc: "the dead escalator" },
    ],
    spawns: [{ template: "ash_zealot", max: 1, respawnMinutes: 90 }],
    tags: ["loot:supplies", "loot:general"],
    scenery: [{
      name: "the shop signs", keywords: ["signs", "sign", "shop signs", "shops", "shopfronts"],
      desc: "Plastic signs over drowned shopfronts: a shoe store, a pharmacy, a phone shop, a food court.",
      read: "SOLE MATES. UMATILLA PHARMACY (someone has painted EMPTY over it). CELL CITY. And the food court, under a hand-painted arrow: 'DRY UPSTAIRS'.",
    }],
  },
  {
    id: "mall_roof", zone: "marsh", region: "riverside", outdoor: true,
    name: "Mall Roof",
    desc: "The marsh spreads out silver to every horizon. Air vents stand about in the gravel, and somebody has built a raider's signal fire here, cold for now, with a view of everyone who comes by water.",
    exits: [{ dir: "down", to: "mall_atrium", kind: "climb" }],
    tags: ["loot:weapons"],
  },
];

/**
 * Where new players are offered a start when nobody else is around to join, best first.
 * Regions with other players in them always come before these.
 */
export const FIRST_STARTS = ["pdx_downtown", "oldtown", "pdx_hills", "riverside"];

export const ZONES: Zone[] = [
  {
    id: "oldtown", name: "Echo", hub: "camp_square",
    desc: "A walled survivor camp in Echo, a small farm town on the Umatilla River just off I-84. Good for new arrivals: work, trade and friends.",
  },
  {
    id: "riverside", name: "Umatilla", hub: "river_landing",
    desc: "A floating barge village on the Columbia at Umatilla, by the dead bridge to Plymouth on the Washington side. Fishing, dogs and boxcars full of secrets.",
  },
  {
    id: "interstate", name: "I-84 and I-82", hub: "i_rest_stop",
    desc: "The interstates across the sage: a truck-stop trading post at Stanfield, between Echo and Umatilla, where I-82 leaves I-84 for the river. Long walks, locked trailers, good trade.",
  },
  {
    id: "marsh", name: "The Umatilla Bottoms", hub: "stilt_village",
    desc: "Where the Umatilla River backed up and never went down: stilt houses, reeds full of game and a drowned shopping centre. Reach it by ferry from Umatilla, or the levee path.",
  },
];
const AREAS = new Map<string, AreaDef>();
let BASE_AREAS = new Map<string, AreaDef>();
let BASE_ZONE_COUNT = 0;
let builtVersion = 0;
let worldPhase: "cold" | "building" | "ready" | "failed" = "cold";
let worldFailure: unknown;

// Live bindings populated by initializeWorld(), also checked by the world validation tests.
export let MISSING_MISSION_PEOPLE: string[] = [];
export let MISSING_BONDS: string[] = [];
export let MISSING_TEACHERS: string[] = [];
export let MISSING_NAMES: string[] = [];
export let MISSING_NORTH_WAYS: string[] = [];
export let MISSING_FACTION_WAYS: string[] = [];
export let MISSING_WAYS: ReturnType<typeof withMoreWays> = [];
export let MISSING_COAST_WAYS: string[] = [];
export let MISSING_OUTWARD_WAYS: string[] = [];
export let MISSING_FORKS: string[] = [];
export let MISSING_LOWER_WILLAMETTE_WAYS: string[] = [];
export let MISSING_INTERREGIONAL_ROAD: string[] = [];
export let MISSING_TRANSPORT: string[] = [];
export let MISSING_REGIONAL_WAYS: string[] = [];
export let MISSING_SOUTH_BEACH_WAYS: string[] = [];
export let MISSING_ROADSIDE_WAYS: string[] = [];
export let MISSING_MARKETS: string[] = [];
export let MISSING_PEOPLE: string[] = [];
export let MISSING_MISSION_PLACES: string[] = [];

/** Construct the static world once, during a request/DO initialization or an authoring tool run.
 * Importing this module must not generate streets, weave NPCs, or build the atlas.
 * A failed initialization stays failed rather than replaying mutations on a partial world.
 */
export function initializeWorld(): void {
  if (worldPhase === "ready") return;
  if (worldPhase === "failed") throw worldFailure;
  if (worldPhase === "building") throw new Error("Recursive world initialization");
  worldPhase = "building";
  try {
    initializePortland();
    buildWorld();
    worldPhase = "ready";
  } catch (error) {
    worldFailure = error;
    worldPhase = "failed";
    throw error;
  }
}

function buildWorld(): void {
  // Portland, Oregon: real places (src/world/portland).
  ZONES.push(...PORTLAND_ZONES, LOWER_WILLAMETTE_ZONE, CEDAR_VALE_ZONE, BRAMBLE_HOLLOW_ZONE, REEDBANK_ZONE);
  // The Columbia River Gorge, east of Portland (src/world/gorge), with its people and quests.
  ZONES.push(...GORGE_ZONES);
  for (const [id, t] of Object.entries(GORGE_TEMPLATES)) TEMPLATES[id] ??= t;
  for (const [id, q] of Object.entries(GORGE_QUESTS)) QUESTS[id] ??= q;
  for (const [id, p] of Object.entries(GORGE_PLOTS)) PLOTS[id] ??= p;
  for (const [id, c] of Object.entries(GORGE_CHARACTERS)) CHARACTERS[id] ??= c;
  // Washington, north to Puget Sound and the Canadian line (src/world/north).
  ZONES.push(...NORTH_ZONES);
  for (const [id, t] of Object.entries(NORTH_TEMPLATES)) TEMPLATES[id] ??= t;
  for (const [id, q] of Object.entries(NORTH_QUESTS)) QUESTS[id] ??= q;
  for (const [id, c] of Object.entries(NORTH_CHARACTERS)) CHARACTERS[id] ??= c;
  // West: more of Sauvie Island, Astoria and the Oregon coast (src/world/coast).
  ZONES.push(...COAST_ZONES);
  for (const [id, t] of Object.entries(COAST_TEMPLATES)) TEMPLATES[id] ??= t;
  for (const [id, q] of Object.entries(COAST_QUESTS)) QUESTS[id] ??= q;
  for (const [id, c] of Object.entries(COAST_CHARACTERS)) CHARACTERS[id] ??= c;
  // Further out: the Willamette Valley and beyond (src/world/outward).
  ZONES.push(...OUTWARD_ZONES);
  for (const [id, t] of Object.entries(OUTWARD_TEMPLATES)) TEMPLATES[id] ??= t;
  for (const [id, q] of Object.entries(OUTWARD_QUESTS)) QUESTS[id] ??= q;
  for (const [id, c] of Object.entries(OUTWARD_CHARACTERS)) CHARACTERS[id] ??= c;
  // The factions: who they are is in src/engine/factions.ts, their people and places in src/world/factions.
  registerFactions();
  // People with their own names and days, and the trades you pass in the street: src/world/people.
  registerPeople();
  registerFirearmShops(TEMPLATES);
  registerPackShops(TEMPLATES);
  for (const zone of ZONES) zone.environment = { ...REGION_ENVIRONMENTS[zone.id], ...zone.environment };
  // Regions: every area (zone) sits in one (see atlas.ts).
  for (const zone of ZONES) zone.region ??= zone.id.startsWith("pdx_") ? "pacific_northwest" : "heartland";

  registerHeartland();
  // Longer jobs in steps, for people who are here by now, and the few people they add: src/world/missions.
  MISSING_MISSION_PEOPLE = registerMissions();
  /** Relationships with somebody who isn't in the world. */
  MISSING_BONDS = weaveBonds();
  /** Teachers who aren't in the world. */
  MISSING_TEACHERS = registerLessons();
  /** Names for people who aren't in the world. */
  MISSING_NAMES = registerNames();
  rebalanceCatalogWeights(TEMPLATES);
  // Things to carry for people. After the weights are settled: these are whole loads, and weigh what they say.
  registerRuns();
  registerTradeMissions();

  for (const a of [...OLD_TOWN, ...OLD_TOWN_MORE, ...SCHOOL_ANNEX_AREAS, ...INTERREGIONAL_AREAS, ...RIVERSIDE, ...RIVERSIDE_MORE, ...INTERSTATE, ...MARSH, ...PORTLAND_AREAS, ...LOWER_WILLAMETTE_AREAS, ...REGIONAL_AREAS, ...ROADSIDE_AREAS, ...SOUTH_BEACH_AREAS, ...ENCOUNTER_AREAS, ...ACTIVITY_AREAS, ...CEDAR_VALE_AREAS, ...BRAMBLE_HOLLOW_AREAS, ...REEDBANK_AREAS, ...GORGE_AREAS, ...NORTH_AREAS.map(withNorthPlace), ...SAUVIE_MORE.map(withCoastPlace), ...COAST_AREAS.map(withCoastPlace), ...OUTWARD_AREAS, ...FACTION_AREAS]) {
    const additions = additionalNpcSpawns(a.id);
    const local = { ...withHeartlandPeople({ ...withReedbankEntrance(withBrambleHollowEntrance(withCedarValeEntrance(withCampActivities(withEnvironmentalEncounters(a))))), ...(additions.length ? { spawns: [...a.spawns ?? [], ...additions] } : {}) }), environment: { ...AREA_ENVIRONMENTS[a.id], ...a.environment } };
    AREAS.set(a.id, { ...local, environment: environmentOf(local, ZONES.find(z => z.id === a.zone)) });
  }

  // The old heartland, on the real Columbia Plateau (src/world/plateau.ts), before any way is joined by bearing.
  withPlateauCoords(AREAS);

  // Roads out of Portland into the Gorge: the Portland end of each.
  for (const [from, exit] of GORGE_LINKS) {
    const a = AREAS.get(from);
    if (a && !a.exits.some((x) => x.dir === exit.dir)) AREAS.set(from, { ...a, exits: [...a.exits, exit] });
  }
  // The roads, rails and ferries north, and the ways in from Portland and the Gorge.
  MISSING_NORTH_WAYS = withNorthWays((id) => AREAS.get(id), (a) => AREAS.set(a.id, a));
  MISSING_FACTION_WAYS = withFactions(AREAS);
  // Second ways in and out of places that only had one (src/world/ways.ts).
  MISSING_WAYS = withMoreWays((id) => AREAS.get(id), (id, exits) => AREAS.set(id, { ...AREAS.get(id)!, exits }));
  // The roads, trails and boats west to the coast, after the second ways so those keep their directions.
  MISSING_COAST_WAYS = withCoastWays((id) => AREAS.get(id), (a) => AREAS.set(a.id, a));
  MISSING_OUTWARD_WAYS = withOutwardWays((id) => AREAS.get(id), (a) => AREAS.set(a.id, a));
  // South from Sellwood and Eastmoreland; never replace an existing route.
  MISSING_LOWER_WILLAMETTE_WAYS = [];
  for (const [from, exit] of LOWER_WILLAMETTE_ENTRANCES) {
    const a = AREAS.get(from);
    if (!a || a.exits.some(x => x.dir === exit.dir)) MISSING_LOWER_WILLAMETTE_WAYS.push(`${from} -> ${exit.to}`);
    else AREAS.set(from, { ...a, exits: [...a.exits, exit] });
  }
  withEnclosures(AREAS);
  MISSING_INTERREGIONAL_ROAD = withInterregionalRoad(AREAS);
  withCrossings(AREAS, ZONES);
  /** Landings and rides whose room has gone. */
  MISSING_TRANSPORT = withTransport(AREAS, { waters: COAST_WATERS, rides: COAST_RIDES });
  MISSING_REGIONAL_WAYS = withRegionalWays((id) => AREAS.get(id), (a) => AREAS.set(a.id, a));
  MISSING_SOUTH_BEACH_WAYS = withSouthBeachWays((id) => AREAS.get(id), (a) => AREAS.set(a.id, a));
  MISSING_ROADSIDE_WAYS = withRoadsideWays((id) => AREAS.get(id), (a) => AREAS.set(a.id, a));
  // Junctions on the long roads, once every road is down.
  MISSING_FORKS = joinForks((id) => AREAS.get(id), (a) => AREAS.set(a.id, a));
  MISSING_ROADSIDE_WAYS.push(...withRouteBoards((id) => AREAS.get(id), (a) => AREAS.set(a.id, a)));
  seedPlaces(FORK_PLACES);
  seedPlaces(CEDAR_VALE_PLACES);
  seedPlaces(BRAMBLE_HOLLOW_PLACES);
  seedPlaces(REEDBANK_PLACES);
  seedPlaces(LOWER_WILLAMETTE_PLACES);
  seedPlaces(REGIONAL_PLACES);
  seedPlaces(ROADSIDE_PLACES);
  seedPlaces(SOUTH_BEACH_PLACES);
  seedPlaces(GORGE_PLACES);
  seedPlaces(NORTH_PLACES);
  seedPlaces(COAST_PLACES);
  seedPlaces(OUTWARD_PLACES);
  seedPlaces(FACTION_PLACES);
  buildAtlas([...AREAS.values()], ZONES);
  // The hub of each region is where new players land.
  for (const z of ZONES) {
    const hub = AREAS.get(z.hub);
    if (hub) AREAS.set(z.hub, { ...hub, starter: true });
  }
  // People come last, once the ground they stand on is settled.
  const LOST_PEOPLE = withPeople(AREAS);
  /** Marketplaces whose room has gone. */
  MISSING_MARKETS = withMarkets(AREAS);
  /** Hand-written people whose room has gone. */
  MISSING_PEOPLE = [...LOST_PEOPLE, ...withKinfolk(AREAS)];
  // What the longer jobs need lying about, and the people in them.
  MISSING_MISSION_PLACES = withMissions(AREAS);
  // Include generated crossings, buildings and transport rooms as well as hand-authored places.
  for (const [id, a] of AREAS) AREAS.set(id, withElevation(a, ZONES.find(z => z.id === a.zone)));

  // ---------- Building while the game runs (builder.ts) ----------

  BASE_AREAS = new Map(AREAS);
  BASE_ZONE_COUNT = ZONES.length;
}

/** Rebuild the atlas after the rooms changed. */
export function rebuildAtlas(): void {
  initializeWorld();
  buildAtlas([...AREAS.values()], ZONES);
}

/** Check a build against the world as it is now: ids, caps, free directions. */
export function checkBuildOp(op: BuildOp): ReturnType<typeof checkBuild> {
  initializeWorld();
  return checkBuild(op, { getRoom: getArea, zones: ZONES });
}

function applyBuildOp(op: BuildOp): boolean {
  const refs = op.op === "link" ? [op.from, op.to] : [op.from];
  if (refs.some((r) => !AREAS.has(r))) return false;
  const res = expandBuild(op, { getRoom: getArea, zones: ZONES });
  if (res.zone) ZONES.push(res.zone);
  seedPlaces(res.places);
  for (const r of res.rooms) {
    const zone = ZONES.find((z) => z.id === r.zone);
    AREAS.set(r.id, withElevation(r, zone));
  }
  for (const { room, exit } of res.exits) {
    const a = AREAS.get(room);
    if (a && !a.exits.some((x) => x.dir === exit.dir)) AREAS.set(room, { ...a, exits: [...a.exits, exit] });
  }
  return true;
}

/** Replay the stored build log (from the World object), once per version. */
export function loadBuilds(records: BuildRecord[], version: number): boolean {
  initializeWorld();
  if (version === builtVersion) return false;
  AREAS.clear();
  for (const [id, a] of BASE_AREAS) AREAS.set(id, a);
  ZONES.length = BASE_ZONE_COUNT;
  for (const r of records) applyBuildOp(r.op);
  builtVersion = version;
  rebuildAtlas();
  return true;
}

export function buildsVersion(): number {
  initializeWorld();
  return builtVersion;
}

export function getArea(id: string): AreaDef | undefined {
  initializeWorld();
  return AREAS.get(id);
}

export function allAreas(): AreaDef[] {
  initializeWorld();
  return [...AREAS.values()];
}

/**
 * Register a region generated from OpenStreetMap (see scripts/import-osm.ts).
 * The first area becomes the hub unless one is given.
 */
export function addGeneratedZone(zone: Omit<Zone, "hub"> & { hub?: string }, areas: AreaDef[]): void {
  initializeWorld();
  if (!areas.length) return;
  for (const a of areas) AREAS.set(a.id, withElevation({ ...a, zone: zone.id }, { ...zone, hub: zone.hub ?? areas[0]!.id }));
  const hub = zone.hub ?? areas[0]!.id;
  const hubArea = AREAS.get(hub)!;
  AREAS.set(hub, { ...hubArea, safe: true });
  ZONES.push({ ...zone, hub, coords: zone.coords ?? hubArea.coords });
  rebuildAtlas();
}

/** Apply real-world coordinates to a hand-built zone so it gets real weather. */
export function setZoneCoords(zoneId: string, lat: number, lon: number): void {
  initializeWorld();
  for (const [id, a] of AREAS) {
    if (a.zone === zoneId) {
      AREAS.set(id, withElevation({ ...a, coords: { lat, lon } }, ZONES.find(z => z.id === zoneId)));
      if (BASE_AREAS.has(id)) BASE_AREAS.set(id, AREAS.get(id)!);
    }
  }
  const z = ZONES.find((x) => x.id === zoneId);
  if (z) z.coords = { lat, lon };
}

export function neighbourNames(a: AreaDef): Record<string, string> {
  initializeWorld();
  const out: Record<string, string> = {};
  for (const x of [...withForks(a.exits), ...(a.water ?? [])]) {
    const n = AREAS.get(x.to);
    if (n) out[x.to] = n.name;
  }
  return out;
}

/** The region (atlas.ts) a room is in. */
export function regionOf(areaId: string): string | undefined {
  const zone = getArea(areaId)?.zone;
  return ZONES.find((z) => z.id === zone)?.region;
}
