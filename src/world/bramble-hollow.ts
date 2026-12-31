/** Bramble Hollow, an orchard and melon co-op on the edge of Hermiston, between Stanfield and the river (see plateau.ts). */
import type { AreaDef, Exit, Scenery, Zone } from "../engine/types";
import type { PlaceSeed } from "./atlas";

export const BRAMBLE_HOLLOW_ZONE: Zone = {
  id: "bramble_hollow", name: "Hermiston", region: "heartland", hub: "bh_market",
  desc: "Bramble Hollow, an orchard and melon cooperative on the south edge of Hermiston, between Stanfield and the river railway, with a preserving kitchen, a working cooperage, and a brewhouse above a willow creek.",
  environment: { terrain: "plains", biome: "grassland", treeCover: 0.35, buildingDensity: 0.06, waterCover: 0.04, elevationM: 140 },
};
export const BRAMBLE_HOLLOW_PLACES: PlaceSeed[] = [
  { id: "bh_commons", name: "Bramble Hollow Cooperative", kind: "plaza" },
  { id: "bh_growing", name: "Bramble Hollow Orchards", kind: "farm" },
  { id: "bh_works", name: "Orchard Workshops", kind: "industrial" },
  { id: "bh_water", name: "Willow Creek Walk", kind: "wetland" },
];
const room = (id: string, name: string, desc: string, outdoor: boolean, rest: Omit<AreaDef, "id" | "name" | "desc" | "outdoor" | "zone" | "region">): AreaDef => ({
  id, name, desc, outdoor, zone: "bramble_hollow", region: "oldtown", ...rest,
});
const indoors = { treeCover: 0, waterCover: 0, building: { kind: "industrial" as const, material: "wood" as const, condition: "damaged" as const, floors: 1 } };
const donation = (key: string, desc: string, give: { template: string; qty?: number }[], text: string): Scenery => ({
  name: `the ${key}`, keywords: [key], desc,
  states: [{ when: `${key}=empty`, desc: "The usable contents have already been recovered." }],
  actions: [{ verbs: ["search", "open"], label: `Search the ${key}`, when: `!${key}=empty`, once: "area", light: true, set: { [key]: "empty" }, give, text }],
});

export const BRAMBLE_HOLLOW_AREAS: AreaDef[] = [
  room("bh_lane", "Bramble Lane", "Wind-bent apple trees lean over a cart lane on the south side of Hermiston, close enough to knock your hat off. A route sign is nailed to a fence post. The Stanfield road runs southeast past melon fields.", true, {
    pos: { x: -2, y: 0 }, tags: ["wild"],
    exits: [{ dir: "southeast", to: "i_truck_wreck", kind: "overland", overland: { hours: 2 }, distanceKm: 8, desc: "the Stanfield road" }, { dir: "east", to: "bh_market", kind: "road" }, { dir: "north", to: "bh_orchard", kind: "trail" }, { dir: "south", to: "bh_creek", kind: "trail" }],
    scenery: [{ name: "the route sign", keywords: ["sign", "route sign", "post", "fence"], desc: "A weathered board carries three clear arrows.", read: "STANFIELD TRUCK STOP southeast: two hours. BRAMBLE MARKET east: kitchen, beds, fruit and tools. UMATILLA AND THE RIVER: follow the creek loop east, then take the towpath north. Bring drinking water." }],
    finds: { easy: ["firewood", "rag"], medium: ["orchard_apple", "blackberries"], hard: ["pruning_knife"] },
  }),
  room("bh_market", "Bramble Hollow Market", "You can smell apples and woodsmoke before you see the market. It fills a covered courtyard, with the fruit stacked by variety and the bruised ones set out in front. A noticeboard carries the day's work.", true, {
    place: "bh_commons", pos: { x: 0, y: 0 }, safe: true, tags: ["hub", "lit", "shelter"],
    environment: { terrain: "urban", treeCover: 0.2, buildingDensity: 0.45 },
    exits: [{ dir: "west", to: "bh_lane", kind: "road" }, { dir: "east", to: "bh_cooperage", kind: "door" }, { dir: "north", to: "bh_apiary", kind: "trail" }, { dir: "in", to: "bh_kitchen", kind: "door" }],
    scenery: [{ name: "the work noticeboard", keywords: ["noticeboard", "notice", "work", "courtyard"], desc: "Practical notes pinned beneath an old roof tile.", read: "KITCHEN: cook recipes includes preserves; finished jars contain four servings. COOPERAGE: tools and repairs. BREWHOUSE: brew recipes and distill recipes. PACKING SHED south of the cooperage: repair the sorting frame with two fasteners and a plank, then recover its supply bundle. The cellar hatch can be freed with a prying tool." }],
  }),
  room("bh_kitchen", "Preserving Kitchen", "The range throws copper-colored light over scrubbed tables, and the whole room smells of sugar. Clean jars wait on a shelf beside a recipe card. Every spoon in the place is stained purple.", false, {
    place: "bh_commons", pos: { x: 0, y: 1 }, safe: true, tags: ["fire", "lit", "shelter"], environment: indoors,
    exits: [{ dir: "out", to: "bh_market", kind: "door" }, { dir: "up", to: "bh_loft", kind: "climb" }],
    scenery: [{ name: "the recipe card", keywords: ["recipe card", "card", "range", "tables", "jars", "shelf"], desc: "A handwritten card lists the kitchen's favorite preserves.", read: "Apple butter, pear compote, plum jam, blackberry jam: cook recipes gives the ingredients. Bring two fruit portions, honey, filtered water and empty glass jars. Use the range yourself, or services cook for paid help." }],
  }),
  room("bh_loft", "Orchard Sleeping Loft", "Dry quilts cover narrow bunks beneath the roof, no two made from the same clothes. The smell of cooking rises through the floorboards. A visitor hamper sits beside the lowest beam, which has been wrapped in rags at head height.", false, {
    place: "bh_commons", pos: { x: 0, y: 2 }, safe: true, tags: ["lit", "shelter"], environment: { ...indoors, building: { kind: "residential", material: "wood", condition: "intact", floors: 2 } },
    exits: [{ dir: "down", to: "bh_kitchen", kind: "climb" }],
    scenery: [donation("visitor hamper", "Donated food and a dry work layer for travelers who need them.", [{ template: "orchard_apron" }, { template: "apple_butter" }], "You recover a work apron and a jar of apple butter from the visitor hamper."),
      { name: "the bunks", keywords: ["bunks", "quilts", "beds", "beam"], desc: "A dry, sheltered place to rest. Leave enough space for the next arrival." }],
  }),
  room("bh_cooperage", "Orchard Cooperage", "Curved wooden staves lie in neat ranks beside the cooper's bench, and shaped hoops hang from the rafters. Shavings cover the floor and get into your boots. A half-built cask stands open at the top like a wooden flower.", false, {
    place: "bh_works", pos: { x: 2, y: 0 }, safe: true, tags: ["lit", "shelter", "loot:tools"], environment: indoors,
    exits: [{ dir: "west", to: "bh_market", kind: "door" }, { dir: "east", to: "bh_brewhouse", kind: "door" }, { dir: "north", to: "bh_glasshouse", kind: "door" }, { dir: "south", to: "bh_packing", kind: "door" }],
    scenery: [{ name: "the cooper's bench", keywords: ["bench", "staves", "hoops", "rafters"], desc: "The cooper's working stock is for sale. List cooper shows supplies; services cooper offers repairs." }],
    finds: { easy: ["scrap", "firewood"], medium: ["fasteners", "willow_rods", "glass_jar"], hard: ["claw_hammer"] },
  }),
  room("bh_brewhouse", "Orchard Brewhouse", "A warm stove keeps the row of dated batches working, and if you're quiet you can hear them. A batch slate explains how visitors can brew here. The hatch to the old cellar lets up a breath of cold air.", false, {
    place: "bh_works", pos: { x: 4, y: 0 }, safe: true, tags: ["lit", "fire", "shelter"], environment: indoors,
    exits: [{ dir: "west", to: "bh_cooperage", kind: "door" }, { dir: "north", to: "bh_drying_shed", kind: "door" }, { dir: "south", to: "bh_towpath", kind: "door" }, { dir: "down", to: "bh_cellar", kind: "door", opensWhen: "bh_hatch=open", closedMsg: "The swollen hatch is stuck. Inspect hatch; a prying tool can free it. Bring a light." }],
    scenery: [{ name: "the batch slate", keywords: ["batch slate", "slate", "stove", "batches"], desc: "Batch dates written in an unusually neat hand.", read: "Use your own fermentation crock: brew pear perry or brew plum wine. Brew status checks the clock; brew collect bottles finished batches. A camp still works beside this stove. Distill recipes lists the inputs, including pear spirit." },
      { name: "the cellar hatch", keywords: ["hatch", "cellar hatch"], entrance: "down", desc: "The wooden hatch has swollen in its frame. A prying tool can ease it up.",
        states: [{ when: "bh_hatch=open", desc: "The hatch is open above a clear ladder.", note: "The cellar hatch stands open." }],
        actions: [{ verbs: ["pry", "open"], label: "Ease open the hatch", when: "!bh_hatch=open", needs: { item: "pry" }, energy: 4, light: true, set: { bh_hatch: "open" }, text: "You ease the swollen hatch open. The ladder below is sound, but the cellar is dark." }] }],
  }),
  room("bh_cellar", "Cool Orchard Cellar", "The cold comes up through your boots down here. Stone shelves line the walls, with rings on them where jars have stood for years. A sealed supply trunk has stayed above the damp floor.", false, {
    place: "bh_works", pos: { x: 4, y: 1 }, dark: true, tags: ["shelter", "loot:food"],
    environment: { ...indoors, terrain: "underground", elevationM: 72, building: { kind: "industrial", material: "masonry", condition: "damaged", floors: 1 } },
    exits: [{ dir: "up", to: "bh_brewhouse", kind: "climb" }],
    scenery: [donation("supply trunk", "A dry trunk with a broken lock, full of forgotten brewing supplies.", [{ template: "brewer_culture" }, { template: "fermentation_crock" }, { template: "glass_jar", qty: 2 }], "The trunk yields brewing culture, an intact crock, and empty glass jars.")],
    finds: { easy: ["glass_jar", "rag"], medium: ["malt", "honey"], hard: ["plum_wine"] },
  }),
  room("bh_orchard", "Old Fruit Rows", "Low apple and pear trees follow the curve of a grassy slope. Wooden props hold up the heavier branches, and rags are tied where a graft has taken. A windfall basket stands at the end of the rows.", true, {
    place: "bh_growing", pos: { x: -2, y: -2 }, tags: ["wild", "loot:food"],
    exits: [{ dir: "south", to: "bh_lane", kind: "trail" }, { dir: "east", to: "bh_apiary", kind: "trail" }],
    spawns: [{ template: "deer", max: 1, respawnMinutes: 120, wildlife: { capacity: 3 } }],
    scenery: [donation("windfall basket", "Sound windfalls set aside for passing travelers.", [{ template: "orchard_apple", qty: 2 }, { template: "orchard_pear", qty: 2 }], "You sort two apples and two pears from the windfall basket.")],
    finds: { easy: ["firewood", "orchard_apple"], medium: ["orchard_pear", "orchard_plums"], hard: ["blackberries"], resources: { plants: ["orchard_apple", "orchard_pear", "orchard_plums"], wood: ["firewood"] } },
  }),
  room("bh_apiary", "Clover Hive Walk", "Weathered hive boxes stand in a line along a strip of clover, each painted a different color so the bees can find their own. A donation tin rests well away from the entrances. The path keeps to the far side, and it's a good idea to do the same.", true, {
    place: "bh_growing", pos: { x: 0, y: -2 }, safe: true, tags: ["wild"],
    exits: [{ dir: "west", to: "bh_orchard", kind: "trail" }, { dir: "east", to: "bh_glasshouse", kind: "trail" }, { dir: "south", to: "bh_market", kind: "trail" }],
    scenery: [donation("donation tin", "Spare sealed honey packets, left for visitors. The working hives are best left alone.", [{ template: "honey" }], "You take a sealed packet of honey from the donation tin."),
      { name: "the hive boxes", keywords: ["hives", "hive boxes", "bees", "clover"], desc: "The hive entrances are busy. The cooperative puts surplus honey in the donation tin rather than inviting visitors to disturb the colonies." }],
    finds: { easy: ["firewood"], medium: ["blackberries", "dawnleaf"], hard: ["honey"] },
  }),
  room("bh_glasshouse", "Patched Glasshouse", "Car windows, shower doors and one pane of church glass have gone into this roof. Fragrant herb trays cover the benches, and the air is thick and green. A propagation cabinet stands at the cooler end.", false, {
    place: "bh_growing", pos: { x: 2, y: -2 }, safe: true, tags: ["lit", "shelter", "loot:medical"], environment: { ...indoors, building: { kind: "industrial", material: "metal", condition: "damaged", floors: 1 } },
    exits: [{ dir: "west", to: "bh_apiary", kind: "door" }, { dir: "east", to: "bh_drying_shed", kind: "door" }, { dir: "south", to: "bh_cooperage", kind: "door" }],
    scenery: [donation("propagation cabinet", "Labeled surplus herbs and a compact mixing kit.", [{ template: "dawnleaf" }, { template: "silvermoss" }, { template: "apothecary_kit" }], "The cabinet holds lemon balm, dried peppermint, and an apothecary kit. Recipes medicine lists their uses.")],
    finds: { easy: ["rag", "paper"], medium: ["dawnleaf", "duskroot", "silvermoss"], hard: ["medicinal_herbs"] },
  }),
  room("bh_drying_shed", "Orchard Drying Shed", "Slatted walls let the air straight through, and it hums a little when the wind is right. The drying racks are empty but still sticky to touch. A weatherproof hamper contains the last packed fruit.", false, {
    place: "bh_growing", pos: { x: 4, y: -2 }, tags: ["shelter", "loot:food"], environment: indoors,
    exits: [{ dir: "west", to: "bh_glasshouse", kind: "door" }, { dir: "south", to: "bh_brewhouse", kind: "door" }],
    spawns: [{ template: "raccoon", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } }],
    scenery: [donation("weatherproof hamper", "A covered hamper containing packed fruit, protected from damp.", [{ template: "dried_apples", qty: 2 }, { template: "dried_apricots" }, { template: "plum_jam" }], "You recover dried apples, apricots, and a jar of plum jam.")],
    finds: { easy: ["rag", "glass_jar"], medium: ["dried_apples", "orchard_plums"], hard: ["waxed_cape"] },
  }),
  room("bh_creek", "Willow Creek Bend", "Clear-looking water runs over dark mud beneath the willows. Fallen branches collect against a gravel bar, along with a bucket, a boot and half a fence. Prints of boots and paws go down to the edge together.", true, {
    place: "bh_water", pos: { x: -2, y: 3 }, tags: ["wild", "water"], environment: { terrain: "wetlands", biome: "wetland", waterCover: 0.55, treeCover: 0.75, elevationM: 62 },
    exits: [{ dir: "north", to: "bh_lane", kind: "trail" }, { dir: "east", to: "bh_willows", kind: "trail" }],
    spawns: [{ template: "red_fox", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } }],
    scenery: [{ name: "the creek water", keywords: ["water", "creek", "bar", "branches"], desc: "The water still needs treatment. Find water here, then boil it with cookware at the kitchen or brewhouse." }],
    finds: { easy: ["murky_water", "firewood"], medium: ["fish", "willow_rods"], hard: ["fishing_line"], resources: { water: ["murky_water"], wood: ["firewood"], plants: ["blackberries", "willow_rods"] } },
  }),
  room("bh_willows", "Basket Willow Stand", "New green rods rise beside the creek from old cut stools, straight as arrows and taller than a door. A marked cutting bed offers the season's spare basket material. The stand rustles when anything moves in it, which is useful both ways.", true, {
    place: "bh_water", pos: { x: 0, y: 3 }, tags: ["wild", "water"], environment: { terrain: "wetlands", biome: "wetland", waterCover: 0.25, treeCover: 0.8, elevationM: 65 },
    exits: [{ dir: "west", to: "bh_creek", kind: "trail" }, { dir: "east", to: "bh_packing", kind: "trail" }],
    scenery: [{ name: "the marked cutting bed", keywords: ["cutting bed", "willow bed", "rods", "stools"], desc: "Three bundles of suitable rods remain. A blade can trim them cleanly.",
      states: [{ when: "bh_rods=cut", desc: "This marked bed has been cut for the season." }],
      actions: [{ verbs: ["cut", "harvest"], label: "Cut spare basket rods", when: "!bh_rods=cut", once: "area", needs: { item: "blade" }, energy: 3, light: true, set: { bh_rods: "cut" }, give: [{ template: "willow_rods", qty: 3 }], text: "You trim three bundles of flexible willow rods. Craft gathering basket shows the other materials." }] }],
    finds: { easy: ["firewood", "willow_rods"], medium: ["blackberries"], hard: ["silvermoss"], resources: { plants: ["willow_rods", "blackberries"], wood: ["firewood"], water: ["murky_water"] } },
  }),
  room("bh_packing", "Abandoned Packing Shed", "Light falls between missing roof boards onto a broken sorting frame. A supply bundle hangs beyond its jammed rollers. Paper labels with a smiling pear on them have drifted into every corner.", false, {
    place: "bh_works", pos: { x: 2, y: 3 }, tags: ["loot:tools"], environment: indoors,
    exits: [{ dir: "north", to: "bh_cooperage", kind: "door" }, { dir: "west", to: "bh_willows", kind: "door" }, { dir: "east", to: "bh_towpath", kind: "door" }],
    scenery: [{ name: "the sorting frame", keywords: ["sorting frame", "frame", "rollers", "bundle", "boards"], desc: "Two packets of fasteners and a plank would brace the frame. Then its rollers could bring the supply bundle within reach.",
      states: [{ when: "bh_bundle=taken", desc: "The sorting frame is repaired and its supply bundle has been recovered." }, { when: "bh_frame=fixed", desc: "The repaired frame supports its rollers. The bundle can be lowered." }],
      actions: [
        { verbs: ["repair", "fix"], label: "Brace the sorting frame", when: "!bh_frame=fixed", materials: [{ template: "fasteners", qty: 2 }, { template: "plank", qty: 1 }], energy: 4, light: true, set: { bh_frame: "fixed" }, text: "You brace the sorting frame. The rollers turn freely now." },
        { verbs: ["lower", "turn", "pull"], label: "Recover the supply bundle", when: "bh_frame=fixed,!bh_bundle=taken", notYet: "Repair the sorting frame first.", once: "area", light: true, set: { bh_bundle: "taken" }, give: [{ template: "gathering_basket" }, { template: "waxed_cape" }, { template: "sewing_thread", qty: 2 }], text: "The rollers lower the bundle. Inside are a gathering basket, a waxed cape, and spare thread." },
      ] }],
    finds: { easy: ["rag", "scrap"], medium: ["fasteners", "plank", "glass_jar"], hard: ["pruning_knife"] },
  }),
  room("bh_towpath", "Orchard Towpath", "An old freight path follows the creek toward the railway, its cinders still black where nothing will grow. A distance marker leans beside the track. Northwest, the old freight line runs to the river and over the bridge to the Plymouth siding.", true, {
    place: "bh_water", pos: { x: 4, y: 3 }, tags: ["wild"], environment: { terrain: "plains", treeCover: 0.3, elevationM: 65 },
    exits: [{ dir: "north", to: "bh_brewhouse", kind: "door" }, { dir: "west", to: "bh_packing", kind: "door" }, { dir: "up", to: "bh_lookout", kind: "trail" }, { dir: "northwest", to: "siding", kind: "overland", overland: { hours: 3 }, distanceKm: 12, desc: "the freight line to the river" }],
    scenery: [{ name: "the distance marker", keywords: ["marker", "distance marker", "track"], desc: "A stone marked with a rail-wheel symbol.", read: "PLYMOUTH EAST SIDING northwest, over the river: three hours. BRAMBLE HOLLOW market: through the cooperage northwest. STANFIELD: west through the hollow, then southeast along Bramble Lane." }],
    finds: { easy: ["firewood", "rag"], medium: ["blackberries", "paracord"], hard: ["pruning_knife"] },
  }),
  room("bh_lookout", "Sunlit Orchard Ridge", "The orchard rows, patched roofs, and silver bend of the creek lie below, small enough to cover with a hand. Railway embankments show through the trees to the south. A weathered bench faces the afternoon light.", true, {
    place: "bh_water", pos: { x: 6, y: 3 }, tags: ["wild"], environment: { terrain: "hills", treeCover: 0.1, elevationM: 135 },
    exits: [{ dir: "down", to: "bh_towpath", kind: "trail" }],
    spawns: [{ template: "great_horned_owl", max: 1, respawnMinutes: 180, wildlife: { capacity: 2 } }],
    scenery: [{ name: "the ridge bench", keywords: ["bench", "ridge", "view"], desc: "A sheltered side of the bench holds a carved route reminder.", read: "Two ways home: the lane to Stanfield, the freight line north to the river. Neither needs a toll or a key." }],
    views: { west: "The creek loop and cooperative roofs sit below the fruit rows.", north: "Rails catch the light between the trees, running north toward Umatilla and the river." },
  }),
];

const ENTRANCES: Record<string, { exit: Exit; text: string }> = {
  i_truck_wreck: { exit: { dir: "northwest", to: "bh_lane", kind: "overland", overland: { hours: 2 }, distanceKm: 8, desc: "the Hermiston road to the orchard co-op" }, text: "The Hermiston road runs northwest to Bramble Hollow, an orchard co-op two hours away." },
  siding: { exit: { dir: "south", to: "bh_towpath", kind: "overland", overland: { hours: 3 }, distanceKm: 12, desc: "the freight line over the river to Hermiston" }, text: "The freight line runs south over the river to Bramble Hollow's orchards at Hermiston, three hours away." },
};
export function withBrambleHollowEntrance(area: AreaDef): AreaDef {
  const link = ENTRANCES[area.id];
  return link ? { ...area, exits: [...area.exits, link.exit], desc: `${area.desc} ${link.text}` } : area;
}
