// The West Hills: Goose Hollow, Washington Park, the zoo, Pittock Mansion and Forest Park, Portland.
// Real places, years after the Collapse. See util.ts for how this data was made.

import type { AreaDef } from "../../engine/types";
import { pdx } from "./util";

const Z = "pdx_hills";

export const HILLS: AreaDef[] = [
  pdx(Z, 45.5182, -122.6966, {
    id: "pdx_vista_bridge", name: "The Vista Bridge", outdoor: true,
    desc: "A slender concrete arch high over Goose Hollow, with lamp posts along its rail. The road below runs down to the " +
      "city; the road over it winds up into Washington Park. Beside the road below, the mouth of the old MAX tunnel " +
      "gapes west into the hill.",
    exits: [
      { dir: "east", to: "pdx_park_blocks", kind: "road", desc: "down Jefferson Street to the Park Blocks" },
      { dir: "northwest", to: "pdx_rose_garden", kind: "road", desc: "the road up into Washington Park" },
      { dir: "west", to: "pdx_max_tunnel", kind: "trail", desc: "the MAX tunnel mouth" },
    ],
    spawns: [{ template: "scavenger", max: 1, respawnMinutes: 120 }],
    tags: ["loot:scrap"],
    scenery: [
      { name: "the rail", keywords: ["rail", "railing", "lamps", "lamp", "posts", "fence"], desc: "Ornate lamp posts and a tall safety fence somebody added long ago. Ribbons and notes are tied to the fence." },
      { name: "the tunnel mouth", keywords: ["tunnel", "mouth", "portal", "max"], desc: "A concrete portal swallowing two sets of rails. Cold air breathes out of it." },
    ],
    views: { view: "Downtown spread below, the river, and on a good day Mount Hood floating over the east side.", down: "Goose Hollow: old houses, a dry creek bed, and a long way down." },
    finds: { easy: ["scrap", "rag"], medium: ["rope", "wire"], hard: ["crowbar"] },
  }),
  pdx(Z, 45.5190, -122.7056, {
    id: "pdx_rose_garden", name: "International Rose Test Garden", outdoor: true, safe: true,
    desc: "Terraces of roses stepping down the hillside, thousands of bushes gone wild and thorny. Half the beds are vegetables " +
      "now, tended by a commune that calls itself the Rosarians. A stone amphitheatre is their meeting place. The Japanese " +
      "Garden is west up the hill; the zoo is south-west; a trail climbs north through the forest toward Pittock Mansion.",
    exits: [
      { dir: "southeast", to: "pdx_vista_bridge", kind: "road", desc: "the road down to the Vista Bridge" },
      { dir: "west", to: "pdx_japanese_garden", kind: "trail", desc: "the steps up to the Japanese Garden" },
      { dir: "southwest", to: "pdx_zoo", kind: "road", desc: "Kingston Drive, toward the zoo" },
      { dir: "north", to: "pdx_pittock", kind: "trail", desc: "the Wildwood Trail north to Pittock Mansion" },
    ],
    spawns: [
      { template: "pdx_rosarian", max: 1, respawnMinutes: 30 },
      { template: "survivor", max: 2, respawnMinutes: 60 },
    ],
    tags: ["hub", "fire", "shelter", "wild"],
    scenery: [
      { name: "the roses", keywords: ["roses", "rose", "bushes", "thorns", "hips"], desc: "Every colour of rose, thousands of them, gone leggy and wild. In winter the hips glow red.",
        actions: [{ verbs: ["take", "search"], label: "Pick rose hips", text: "You pick a handful of rose hips. Tart, and full of whatever keeps scurvy away.", give: { template: "wild_greens" }, once: "player", every: 12 }] },
      { name: "the amphitheatre", keywords: ["amphitheatre", "amphitheater", "stage", "terraces"], desc: "Grassy stone terraces facing a little stage. The Rosarians meet here at dusk." },
    ],
    views: { view: "Down over the roses, the whole city: towers, river, bridges, and Mount Hood standing over the east side like a white tent." },
    finds: { easy: ["wild_greens", "firewood"], medium: ["medicinal_herbs", "grain"], hard: ["shovel"] },
  }),
  pdx(Z, 45.5191, -122.7083, {
    id: "pdx_japanese_garden", name: "The Japanese Garden", outdoor: true,
    desc: "Moss, maples, raked gravel and a waterfall into a koi pond, all of it so carefully made that even years of neglect " +
      "haven't spoiled it. A wooden pavilion overlooks the city. It's hard to raise your voice here.",
    exits: [{ dir: "east", to: "pdx_rose_garden", kind: "trail", desc: "the steps down to the Rose Garden" }],
    tags: ["water", "wild", "shelter"],
    scenery: [
      { name: "the koi pond", keywords: ["pond", "koi", "waterfall", "fish"], desc: "A waterfall drops into a pond where a few enormous koi still turn. Ducks have moved in.",
        actions: [{ verbs: ["drink"], label: "Drink from the waterfall", text: "You cup your hands under the falls. Cold and clean.", thirst: 30 }] },
      { name: "the sand garden", keywords: ["sand", "gravel", "stones", "raked"], desc: "Raked gravel around a few stones. Somebody still rakes it, every morning, and nobody has ever seen who." },
      { name: "the pavilion", keywords: ["pavilion", "deck"], desc: "A long wooden hall with sliding screens, open to the view." },
    ],
    views: { view: "From the pavilion: the city below, and Mount Hood perfectly framed between two maples." },
    finds: { easy: ["wild_greens", "firewood"], medium: ["pale_mushrooms", "medicinal_herbs", "fishing_line"], hard: ["medicinal_herbs"] },
  }),
  pdx(Z, 45.5100, -122.7160, {
    id: "pdx_zoo", name: "The Oregon Zoo", outdoor: true,
    desc: "Empty enclosures, rusted gates and faded signs about animals that may or may not be inside. The cages were " +
      "opened in the last days, and what couldn't leave, didn't. The little zoo railway's tracks wind off into the woods. " +
      "By the entrance, a station kiosk with elevators that go very, very far down.",
    exits: [
      { dir: "northeast", to: "pdx_rose_garden", kind: "road", desc: "Kingston Drive back to the Rose Garden" },
      { dir: "north", to: "pdx_hoyt", kind: "trail", desc: "a trail into the arboretum" },
      { dir: "down", to: "pdx_max_station", kind: "climb", desc: "the emergency stairs down to the station" },
      { dir: "south", to: "pdx_council_crest", kind: "trail", desc: "the Marquam Trail south to Council Crest" },
    ],
    spawns: [
      { template: "feral_dog", max: 2, respawnMinutes: 60 },
      { template: "deer", max: 1, respawnMinutes: 90, wildlife: { capacity: 3 } },
      { template: "feral_chicken", max: 2, respawnMinutes: 60, wildlife: { capacity: 5 } },
    ],
    tags: ["wild", "loot:food"],
    scenery: [
      { name: "the enclosures", keywords: ["enclosures", "enclosure", "cages", "cage", "habitats", "exhibits"], desc: "Elephant lands, a bear grotto, a big-cat ridge. The fences are down in places, and there are large tracks in the mud that you'd rather not identify." },
      { name: "the zoo railway", keywords: ["railway", "tracks", "train", "locomotive"], desc: "Narrow-gauge track looping through the trees, and a little steam engine rusting at the platform." },
      { name: "the signs", keywords: ["signs", "sign", "map"], desc: "Faded animal signs and a park map.", read: "STELLER COVE. ELEPHANT LANDS. PREDATORS OF THE SERENGETI. Someone has scratched beside the last one: STILL HERE?" },
    ],
    views: { ground: "Mud, and tracks: deer, dog, and something with very big paws." },
    finds: { easy: ["firewood", "feather", "bone"], medium: ["grain", "rope", "egg"], hard: ["snare_kit"] },
  }),
  pdx(Z, 45.5098, -122.7154, {
    id: "pdx_max_station", name: "Washington Park Station", outdoor: false, dark: true,
    desc: "Two hundred and sixty feet under the zoo, the deepest transit station in North America. The elevators died with the " +
      "grid; the emergency stairs wind up forever. Platforms face each other across the rails, lined with art about the rock " +
      "the tunnel was bored through. Tunnels run east toward the city, and the dark is total.",
    exits: [
      { dir: "up", to: "pdx_zoo", kind: "climb", desc: "the emergency stairs, a long, long way up" },
      { dir: "east", to: "pdx_max_tunnel", kind: "trail", desc: "the eastbound tunnel" },
    ],
    spawns: [{ template: "rat_swarm", max: 2, respawnMinutes: 45 }],
    tags: ["shelter", "loot:electronics", "loot:supplies"],
    scenery: [
      { name: "the core sample", keywords: ["core", "sample", "rock", "display", "timeline"], desc: "A long cylinder of rock drilled out of the hill, laid along the platform wall with a timeline of millions of years.", read: "BASALT LAVA FLOWS, 16 MILLION YEARS. Somebody has added a line at the very top, in marker: US. 0.000001 MILLION YEARS. SHORT." },
      { name: "the elevators", keywords: ["elevators", "elevator", "lift", "lifts"], desc: "Steel doors, jammed half open on an empty shaft. You can hear water dripping a long way up." },
    ],
    finds: { easy: ["wire", "scrap"], medium: ["filter_cartridge", "flashlight", "water_bottle"], hard: ["generator"] },
  }),
  pdx(Z, 45.5140, -122.7040, {
    id: "pdx_max_tunnel", name: "The Robertson Tunnel", outdoor: false, dark: true,
    desc: "Three miles of bored tunnel under the West Hills, twin tubes of rail in the pitch dark. Water trickles down the " +
      "walls. Somebody's camp is along here somewhere; you can smell old smoke. East, a grey smudge of daylight; west, the " +
      "station.",
    exits: [
      { dir: "east", to: "pdx_vista_bridge", kind: "trail", desc: "the tunnel mouth at Goose Hollow" },
      { dir: "west", to: "pdx_max_station", kind: "trail", desc: "deeper, to the station" },
    ],
    spawns: [
      { template: "raider", max: 1, respawnMinutes: 90 },
      { template: "rat_swarm", max: 1, respawnMinutes: 60 },
    ],
    tags: ["loot:scrap", "loot:weapons"],
    scenery: [
      { name: "the cross-passage", keywords: ["passage", "door", "cross-passage", "camp"], desc: "A steel door between the two tubes, propped open. Behind it: a bedroll, an empty bottle, a cold fire." },
      { name: "the rails", keywords: ["rails", "rail", "tracks"], desc: "Rust-brown steel running off into black. The third rail hasn't hummed in years. Probably." },
    ],
    views: { ground: "Ballast, puddles, and a scatter of spent shell casings." },
    finds: { easy: ["scrap", "bone"], medium: ["knife", "pipe", "ammo_9mm"], hard: ["pistol"] },
  }),
  pdx(Z, 45.5153, -122.7155, {
    id: "pdx_hoyt", name: "Hoyt Arboretum", outdoor: true,
    desc: "A ridge-top forest of trees from all over the world, each with a little name tag: redwoods, Himalayan pines, " +
      "Spanish firs, a whole grove of magnolias. Trails cross it in every direction. It's the best woodlot in the city, " +
      "and the Rosarians would prefer you didn't treat it like one.",
    exits: [
      { dir: "south", to: "pdx_zoo", kind: "trail", desc: "down to the zoo" },
      { dir: "northeast", to: "pdx_pittock", kind: "trail", desc: "the trail toward Pittock Mansion" },
    ],
    spawns: [
      { template: "deer", max: 1, respawnMinutes: 90, wildlife: { capacity: 3 } },
      { template: "rabbit", max: 2, respawnMinutes: 40, wildlife: { capacity: 6 } },
    ],
    tags: ["wild"],
    flammable: true,
    scenery: [
      { name: "the redwoods", keywords: ["redwoods", "redwood", "sequoia", "grove"], desc: "A grove of coast redwoods, still young by redwood standards and already enormous. The ground under them is soft and silent." },
      { name: "the tree tags", keywords: ["tags", "tag", "labels", "plaques"], desc: "Little metal tags on every tree.", read: "PINUS WALLICHIANA. HIMALAYAN WHITE PINE. Another: SEQUOIA SEMPERVIRENS. COAST REDWOOD. On a third, in pencil: THIS ONE'S GOOD FOR CHEST COLDS (NEEDLE TEA)." },
    ],
    views: { view: "Trees in every direction, and through a gap, the Cascade volcanoes floating on the haze." },
    finds: { easy: ["firewood", "wild_greens", "pale_mushrooms"], medium: ["medicinal_herbs", "feather", "plank"], hard: ["flint"] },
  }),
  pdx(Z, 45.5253, -122.7163, {
    id: "pdx_pittock", name: "Pittock Mansion", outdoor: true,
    desc: "A sandstone chateau on the ridge, built by a newspaper baron a century before the end. The lawn looks out over the " +
      "whole city. Somebody holds the mansion now: the windows are sandbagged and a sentry watches the drive. The " +
      "Wildwood Trail runs north into Forest Park; Balch Creek's canyon drops away to the north-east.",
    exits: [
      { dir: "south", to: "pdx_rose_garden", kind: "trail", desc: "the trail back to the Rose Garden" },
      { dir: "southwest", to: "pdx_hoyt", kind: "trail", desc: "the trail to the arboretum" },
      { dir: "northwest", to: "pdx_wildwood", kind: "trail", desc: "the Wildwood Trail into Forest Park" },
      { dir: "north", to: "pdx_witch_castle", kind: "trail", desc: "down into Balch Creek canyon" },
    ],
    spawns: [{ template: "raider", max: 2, respawnMinutes: 60 }],
    tags: ["loot:weapons", "loot:supplies", "dangerous"],
    scenery: [
      {
        name: "the sentry", keywords: ["sentry", "lookout", "watch", "guard"],
        desc: "A figure behind sandbags on the mansion's porch, rifle across their knees, binoculars round their neck.",
        talk: [
          "\"That's close enough. Lawn's public. House isn't.\"",
          "\"Best view in Portland, and we hold it. We see everything: fires, convoys, who's crossing which bridge.\"",
          "\"On a clear day you can count five volcanoes from here. Hood, St. Helens, Adams, Rainier, Jefferson. Count 'em, then move along.\"",
        ],
      },
      { name: "the mansion", keywords: ["mansion", "house", "chateau", "windows"], desc: "Turrets, tall chimneys and a slate roof, sandbags in the lower windows." },
    ],
    views: {
      view: "The whole city laid out below: the river's curve, every bridge, the east side running off to the foothills, and Mount Hood, St. Helens, Adams and on a clear day Rainier and Jefferson too.",
      east: "Mount Hood, dead ahead over the city.",
      north: "The Willamette meeting the Columbia, and St. Helens beyond.",
    },
    finds: { easy: ["scrap", "firewood"], medium: ["ammo_9mm", "rope", "canned_sardines"], hard: ["riot_vest", "ration_pack"] },
  }),
  pdx(Z, 45.5310, -122.7250, {
    id: "pdx_wildwood", name: "Forest Park: The Wildwood Trail", outdoor: true,
    desc: "One of the largest city forests in the country: firs, cedars and bigleaf maples dripping with moss, ferns to your " +
      "waist, and the Wildwood Trail winding through it all for thirty miles. Elk have been seen here again. It's very " +
      "quiet, and very easy to get lost.",
    exits: [
      { dir: "southeast", to: "pdx_pittock", kind: "trail", desc: "the trail back up to Pittock Mansion" },
      { dir: "east", to: "pdx_witch_castle", kind: "trail", desc: "down to Balch Creek" },
    ],
    spawns: [
      { template: "deer", max: 2, respawnMinutes: 90, wildlife: { capacity: 4 } },
      { template: "elk", max: 1, respawnMinutes: 240, wildlife: { capacity: 2 } },
      { template: "rabbit", max: 2, respawnMinutes: 40, wildlife: { capacity: 6 } },
      { template: "coyote", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } },
      { template: "black_bear", max: 1, respawnMinutes: 360, wildlife: { capacity: 1 } },
    ],
    tags: ["wild"],
    flammable: true,
    scenery: [
      { name: "the ferns", keywords: ["ferns", "fern", "moss", "undergrowth", "sword"], desc: "Sword ferns waist-high, and moss on every trunk and branch, so green it almost glows." },
      { name: "the trail marker", keywords: ["marker", "post", "trail", "blaze"], desc: "A wooden post with a white diamond and a mileage.", read: "WILDWOOD TRAIL. MILE 2.5. Someone has carved under it: ELK, NOV." },
      { name: "the huge footprints", keywords: ["footprints", "prints", "footprint", "mud", "tracks"], desc: "In the mud by a creek crossing, a line of bare footprints, each one a foot and a half long. A bucket of old plaster sits beside them, as if someone meant to come back.",
        actions: [{ verbs: ["take", "search", "dig", "use"], label: "Lift a plaster cast of a footprint", text: "Someone poured plaster into one print and never came back for it. You work the cast loose: eighteen inches of enormous, bare foot.", room: "{name} lifts a plaster cast out of the mud by the trail.", give: { template: "pdx_bigfoot_cast" }, once: "player", every: 72 }] },
    ],
    views: { up: "Fir crowns, a hundred feet up, and a sliver of grey sky." },
    finds: { easy: ["firewood", "wild_greens", "pale_mushrooms"], medium: ["medicinal_herbs", "feather", "bone"], hard: ["flint"] },
  }),
  pdx(Z, 45.5300, -122.7170, {
    id: "pdx_witch_castle", name: "The Witch's Castle", outdoor: true,
    desc: "In the canyon of Balch Creek, a roofless stone house is sinking into the moss: an old park ranger station that " +
      "everybody calls the Witch's Castle. The creek runs clear beside it. A long trail follows the creek down out of the " +
      "forest toward the city and the rail yards.",
    exits: [
      { dir: "south", to: "pdx_pittock", kind: "trail", desc: "up the canyon to Pittock Mansion" },
      { dir: "west", to: "pdx_wildwood", kind: "trail", desc: "the Wildwood Trail" },
      { dir: "east", to: "pdx_union_station", kind: "overland", overland: { hours: 1 }, desc: "Balch Creek and NW Thurman, down to Union Station" },
      { dir: "northeast", to: "pdx_lower_macleay", kind: "trail", desc: "down Balch Creek to Lower Macleay Park" },
    ],
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 90 }],
    tags: ["wild", "water", "shelter"],
    scenery: [
      { name: "the stone house", keywords: ["house", "castle", "walls", "ruin", "stone", "fireplace"], desc: "Thick stone walls, a gaping fireplace, windows full of ferns. Candle stubs on the sills.",
        actions: [{ verbs: ["search"], label: "Search the old fireplace", text: "In the ashes at the back of the hearth: a lump of good charcoal, and a clay jar of matches someone hid from the rain.", give: { template: "matches" }, once: "player", every: 48 }] },
      { name: "Balch Creek", keywords: ["creek", "stream", "water", "balch"], desc: "A clear, cold creek over mossy stones. Trout once lived in it; perhaps they still do.",
        actions: [{ verbs: ["drink"], label: "Drink from the creek", text: "Cold enough to ache your teeth. Clean.", thirst: 35 }] },
    ],
    views: { ground: "Moss, wet leaves, and a carpet of fern spores." },
    finds: { easy: ["firewood", "wild_greens", "murky_water"], medium: ["charcoal", "pale_mushrooms", "medicinal_herbs"], hard: ["flint"] },
  }),
];
