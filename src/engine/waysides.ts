/**
 * What there is to stop at along the way. A stop is put together from four parts, all picked by
 * the journey's own seed so everybody who finds it finds the same one:
 *
 * - a place that suits the country it's in (PLACES: a barn on the plains, a snowshed in the passes),
 * - one of its descriptions and what's lying about in it,
 * - up to two things somebody left (LEAVINGS), chosen to suit the place,
 * - whoever is there already, if anyone.
 *
 * Writing a place: `look` finishes "Just off the road you see ..." ("the trail" where it's a footpath; write {way} for either), so it's a noun phrase, and it
 * must be true at night too. `desc` is what it looks like; keep loot, people and weather out of it,
 * because it's still read after they've gone. `where` may only ask for what the road's own country says.
 */
import { environmentOf } from "./environment";
import { NEW_NPCS, NPC_HOMES } from "./npc-expansion";
import { STREET_NAMES, STREET_PEOPLE } from "./street-people";
import { baseSurface, prosePick, type GroundSurface } from "./surfaces";
import { TEMPLATES } from "./content";
import type { AreaState } from "./state";
import type { AreaDef, EnvironmentProfile, Finds, Scenery, SceneryAction } from "./types";

export type WaysideKind = "rest" | "shelter" | "natural";
/** Who's there. "hurt" and "pair" are travellers; an animal is named by its template. */
export type WaysideCompany = { kind: "none" } | { kind: "people"; templates: string[]; hurt?: boolean } | { kind: "animal"; template: string };
/** Settled when it's sighted, so what they find is what they were told of. */
export interface WaysidePlan { place: string; look: string; company: WaysideCompany; /** What a plain pause turned out to be good for; without it there's only somewhere to sit. */ luck?: "supplies" | "forage" | "fish"; visitor?: WaysideVisitor }
/** Somebody, or something, on their way here. `after` is game minutes from when a player first stopped. */
export interface WaysideVisitor { kind: "traveller" | "animal" | "robbers"; templates: string[]; after: number }

type Ground = "town" | "farm" | "dry" | "woods" | "high" | "wet" | "coast";
type Trait = "road" | "built" | "wild" | "damp" | "farm" | "camp";
export interface RouteCountry { ground: Set<Ground>; /** A road cars used, and not a footpath. */ road: boolean; zone: string; env: EnvironmentProfile; /** Snow lies on the ground. */ snow?: boolean; /** Water has iced over at the edge, so there is no fishing. */ ice?: boolean }

/** The country partway along: that of whichever end is nearer. */
export function countryAlong(s: AreaState, dest: AreaDef | undefined, fraction: number, path = false): RouteCountry {
  const near = dest && fraction >= 0.5 ? dest : s.area;
  const env = environmentOf(near, s.zones.find(z => z.id === near.zone));
  const ground = new Set<Ground>();
  if (env.terrain === "urban" || env.terrain === "industrial" || env.buildingDensity >= 0.4) {
    ground.add("town");
    // A path through a city's woods is still in the woods.
    if (path && env.treeCover >= 0.5) ground.add("woods");
  } else {
    const trees = env.treeCover >= 0.5;
    if (trees) ground.add("woods");
    if (env.terrain === "mountains" || env.elevationM >= 900) ground.add("high");
    if (env.terrain === "wetlands" || env.biome === "wetland") ground.add("wet");
    if (env.terrain === "coast" || env.biome === "coastal") ground.add("coast");
    if (env.biome === "arid" || env.biome === "grassland" && !trees) ground.add("dry");
    if (!trees && !ground.has("high") && !ground.has("coast")) ground.add("farm");
  }
  return { ground, road: !path, zone: near.zone ?? "", env, snow: (s.ground?.snowCm ?? 0) >= 1, ice: !!s.ground?.ice && (s.weather?.tempC ?? 0) <= 0 };
}

// ---------- Scenery with one thing to do to it ----------

type Doing = Omit<SceneryAction, "when" | "set" | "once">;
const once = (key: string, name: string, keywords: string[], desc: string, after: string, act: Doing, note?: string): Scenery => ({
  name, keywords, desc,
  actions: [{ ...act, when: `!${key}=done`, set: { [key]: "done" }, once: "area", repeatText: after }],
  states: [{ when: `${key}=done`, desc: after }, ...(note ? [{ when: `!${key}=done`, desc, note }] : [])],
});
const plain = (name: string, keywords: string[], desc: string): Scenery => ({ name, keywords, desc });

interface Place {
  kind: WaysideKind;
  where: Ground[];
  /** Only beside a road cars used, or only on a path. */
  on?: "road" | "path";
  traits: Trait[];
  look: string[];
  names: string[];
  /** Openings go with the looks, in the same order, so nobody is promised one barn and shown another. The rest go with either. */
  desc: [open: string[], rest: string[]];
  surface?: GroundSurface;
  /** There's a roof overhead: finishes "You're ...". */
  within?: string;
  tags?: string[];
  scenery: Scenery[];
  finds?: Finds;
  /** Somewhere to put a line in. Needs the "water" tag as well. */
  fish?: boolean;
  flammable?: boolean;
}

const SCRAP: Finds = { easy: ["scrap", "rag"], medium: ["wire", "duct_tape"], hard: [] };
const HOUSE: Finds = { easy: ["rag", "paper", "glass_shard"], medium: ["matches", "canned_soup", "flannel_shirt"], hard: ["sewing_kit"] };
const SHED: Finds = { easy: ["nails", "scrap", "wire"], medium: ["rope", "work_gloves", "whetstone"], hard: ["claw_hammer"] };
const WILD: Finds = { easy: ["firewood", "wild_greens"], medium: ["feather", "medicinal_herbs"], hard: ["flint"], resources: { wood: ["firewood"], plants: ["wild_greens"] } };
const STONES: Finds = { easy: ["flint"], medium: [], hard: [], resources: { stone: ["building_stone"], flint: ["flint"] } };

export const PLACES: Record<string, Place> = {
  // ---------- Anywhere ----------
  verge: {
    kind: "rest", where: ["farm", "dry", "woods", "high", "wet", "coast"], traits: ["wild"],
    look: ["room to step clear of the {way}", "a level patch of ground, wide enough to sit down on"], names: ["A stop beside the {way}", "A level patch beside the {way}"],
    desc: [["A narrow patch of level ground lies just clear of the {way}.", "The ground widens here and flattens out, just off the {way}."],
      ["There's room to put your things down without being in anyone's way.", "Other people have sat here before you. The ground is worn smooth in one place."]],
    scenery: [plain("the verge", ["verge", "level ground", "ground"], "Trodden ground, and room for a few people to sit.")],
  },
  outcrop: {
    kind: "natural", where: ["farm", "dry", "woods", "high", "coast"], traits: ["wild"], surface: "dirt",
    look: ["a low outcrop with a sheltered hollow in it", "a hump of rock with a dip behind it, out of the wind"], names: ["A hollow beside the rocks"],
    desc: [["Low rocks fold around a shallow hollow just clear of the {way}.", "A shelf of rock leans out over a hollow big enough for three."],
      ["The stone is polished along one edge, at about the height of a shoulder.", "Sheep, or something their size, have slept here and left it flat."]],
    scenery: [plain("the rocky hollow", ["rocky hollow", "hollow", "rocks", "outcrop"], "Stone on three sides. It takes the edge off the wind.")], finds: STONES,
  },
  // ---------- Buildings ----------
  hut: {
    kind: "shelter", where: ["farm", "dry", "woods", "high", "wet", "coast", "town"], on: "road", traits: ["built", "road"], surface: "stone",
    look: ["a small, roofless maintenance hut", "a block-built road crew's hut without a roof"], names: ["A roofless maintenance hut"],
    desc: [["The roof has fallen in, leaving a strip of sky above cracked walls.", "Four block walls stand around the roof they used to hold up."],
      ["Debris covers the floor, but there is room to sit beside the doorway.", "Hooks run along one wall, each with a number painted under it."]],
    scenery: [once("hut", "the fallen roof", ["fallen roof", "roof", "debris"], "Rafters and sheeting, collapsed in one piece. There's a gap underneath at one side.", "You've already dragged out what was under the fallen roof.",
      { verbs: ["pull", "drag"], label: "Pull the sheeting aside", energy: 4, check: { stat: "str", dc: 9, fail: "The sheeting lifts a hand's width and drops back." }, text: "The sheeting scrapes clear. Somebody's lunch tin and gloves are still under it.", give: [{ template: "work_gloves" }, { template: "wire" }] })],
    finds: SCRAP,
  },
  farmhouse: {
    kind: "shelter", where: ["farm", "dry"], on: "road", traits: ["built", "farm"], surface: "boards", flammable: true,
    look: ["a white farmhouse, its front wall open to the weather", "a farmhouse with half its upper floor gone"], names: ["An abandoned farmhouse"],
    desc: [["The front of the house has come away and lies in the yard, so the kitchen looks straight out at the road.", "The upstairs has slid down into the parlor and taken the staircase with it."],
      ["Pencil marks climb the kitchen doorframe, each with a name and a date. The last is at waist height.", "The table is laid for four. Dust has filled the plates."]],
    scenery: [
      plain("the kitchen doorframe", ["doorframe", "door frame", "pencil marks"], "Heights and dates, a few children's worth. Nobody measured themselves in the last year."),
      once("pantry", "the pantry", ["pantry", "pantry door", "shelves"], "A narrow door, swollen tight in its frame.", "The pantry stands open. The shelves hold rings where jars used to be.",
        { verbs: ["pry", "force"], label: "Force the swollen pantry door", energy: 4, check: { stat: "str", dc: 11, fail: "The door creaks and stays where it is." }, text: "The door gives all at once. Most of the jars have burst. A few things on the top shelf haven't.", give: [{ template: "canned_tomatoes" }, { template: "glass_jar" }] })],
    finds: HOUSE,
  },
  barn: {
    kind: "shelter", where: ["farm", "dry"], traits: ["built", "farm"], surface: "dirt", within: "under what's left of the barn roof", flammable: true,
    look: ["a barn leaning hard to one side", "a grey barn with daylight between its boards"], names: ["A leaning barn"],
    desc: [["The barn leans so far that somebody has propped it with a telegraph pole.", "The barn's planks have shrunk away from each other, and the walls are half gaps."],
      ["Six stalls run down one side, the names of the cows still chalked above them.", "Swallows have built along every beam that would take a nest."]],
    scenery: [
      once("loft", "the hayloft", ["hayloft", "loft", "ladder"], "The ladder is missing its bottom four rungs.", "You've been up to the loft. There's only old hay left in it.",
        { verbs: ["climb"], label: "Climb up to the hayloft", energy: 4, check: { stat: "agi", skill: "athletics", dc: 11, damage: 3, fail: "A rung turns under your foot and you come down faster than you went up." }, text: "You haul yourself over the edge. Somebody slept up here for a while, and left in a hurry.", give: [{ template: "wool_blanket" }, { template: "jerky" }] }),
      plain("the stalls", ["stalls", "stall", "chalk"], "Buttercup, Dolly, Number Nine. The chalk has outlasted the cows.")],
    finds: SHED,
  },
  silo: {
    kind: "shelter", where: ["farm", "dry"], on: "road", traits: ["built", "farm"], surface: "gravel",
    look: ["a grain silo with a hole torn low in its side", "a pair of grain bins, one of them on its side"], names: ["A torn grain silo"],
    desc: [["Something heavy hit the silo and left a hole you could walk a horse through.", "One bin has rolled off its footing and split along the seam."],
      ["A voice in here comes back a moment later, lower.", "Pigeons shift about somewhere high in the dark of it."]],
    scenery: [once("grain", "the spilled grain", ["spilled grain", "grain heap", "grain"], "A grey crust over a heap of old wheat. It might be better further in.", "You've dug down to the concrete. What's left is mold.",
      { verbs: ["dig", "gather"], label: "Dig down to the dry grain", energy: 5, text: "Under the crust the grain is dry and still smells of summer. You scoop out what's clean.", give: { template: "grain", qty: 3 } })],
    finds: SCRAP,
  },
  fuel_station: {
    kind: "shelter", where: ["farm", "dry", "woods", "town", "coast"], on: "road", traits: ["built", "road"], surface: "pavement", within: "under the station canopy",
    look: ["a small filling station with its canopy still up", "a little filling station, its windows gone"], names: ["An empty filling station"],
    desc: [["The canopy still stands over two pumps with their hoses cut off.", "Weeds have split the concrete between the two pumps, but the canopy is sound."],
      ["Behind the counter, every cigarette slot is empty and every postcard is still there.", "The price sign stopped at a number that must have started arguments."]],
    scenery: [
      plain("the price sign", ["price sign", "sign"], "Regular, plus and diesel, all at the last price anybody paid."),
      once("pump", "the pumps", ["pumps", "pump"], "Two pumps, their hoses cut off short. One front panel hangs by a screw.", "The pump's insides have been stripped.",
        { verbs: ["pry", "open"], label: "Pry the front off a pump", needs: { item: "pry" }, energy: 3, text: "The panel drops. You strip out the wiring and a good length of hose clamp.", give: [{ template: "wire", qty: 2 }, { template: "fasteners" }] })],
    finds: { easy: ["scrap", "paper", "rag"], medium: ["cola", "chocolate_bar", "oil_can"], hard: ["road_flare"] },
  },
  motel: {
    kind: "shelter", where: ["farm", "dry", "coast", "woods"], on: "road", traits: ["built", "road"], surface: "pavement",
    look: ["a one-story motel, most of its doors standing open", "a motel with a drained pool out front"], names: ["A roadside motel"],
    desc: [["Twelve doors face the parking lot, and eleven of them have been kicked in.", "The motel is a single row of rooms bent around an empty swimming pool."],
      ["A housekeeping cart has stopped outside number seven.", "Somebody has dragged all the mattresses into one room and lived there for a time."]],
    scenery: [
      once("cart", "the housekeeping cart", ["housekeeping cart", "cart"], "Towels gone grey, and rows of tiny soaps.", "The cart has been picked clean of anything useful.",
        { verbs: ["open", "take"], label: "Go through the housekeeping cart", energy: 1, text: "Behind the towels there's soap still in its paper.", give: [{ template: "washing_soap" }, { template: "bath_towel" }] }),
      once("twelve", "the locked room", ["locked room", "number twelve", "room twelve"], "Number twelve, the only door on the row that's still shut.", "Number twelve stands open now, like all the others.",
        { verbs: ["force", "pry"], label: "Force the door of number twelve", energy: 4, check: { stat: "str", dc: 13, fail: "The door shakes in its frame. They fitted a better lock to this one." }, text: "The lock tears out. The bed is made. A suitcase sits on it, packed and never collected.", give: [{ template: "wool_sweater" }, { template: "aspirin" }, { template: "dollars", qty: 6 }] })],
    finds: HOUSE,
  },
  chapel: {
    kind: "shelter", where: ["farm", "dry", "woods", "wet"], on: "road", traits: ["built"], surface: "boards", within: "under the chapel roof", flammable: true,
    look: ["a small wooden chapel with no door", "a white chapel, its steeple bent over like a finger"], names: ["A wayside chapel"],
    desc: [["The chapel holds eight pews and has room for nothing else.", "The steeple has folded, but the roof under it has kept the rain off the pews."],
      ["Names are written up one wall in different hands, some with a cross beside them.", "Hymn numbers are still up on the wall: 212, 40, 9."]],
    scenery: [
      { name: "the wall of names", keywords: ["wall of names", "names", "wall"], desc: "Dozens of names in pencil, charcoal and nail polish.", read: "\"Bao and family, gone on to the river.\" \"Odell, waited four days.\" \"Hettie, if you read this I took the dog.\" The rest are only names." },
      { ...plain("the pews", ["pews", "pew"], "Eight short pews, worn pale at the ends."), heavy: true }],
    finds: { easy: ["paper", "rag"], medium: ["matches", "lamp_oil"], hard: [] },
  },
  schoolbus: {
    kind: "shelter", where: ["farm", "dry", "woods", "town", "high"], on: "road", traits: ["road"], surface: "floor", within: "inside the school bus",
    look: ["a yellow school bus nose-down in the ditch", "a school bus on flat tires, with curtains in its windows"], names: ["A school bus in the ditch"],
    desc: [["The bus went into the ditch slowly enough that all the glass is whole.", "Somebody took out half the seats and hung curtains, and for a while this was a house."],
      ["Initials are cut into the back of every seat.", "A paper sun is still taped over the driver's mirror."]],
    scenery: [once("kit", "the driver's locker", ["driver's locker", "locker"], "A steel door by the driver's seat, bent shut.", "The driver's locker is empty.",
      { verbs: ["pry", "force"], label: "Pry open the driver's locker", needs: { item: "pry" }, energy: 3, text: "The door pops. The bus's emergency kit is still sealed inside.", give: [{ template: "gauze_roll" }, { template: "road_flare" }] }),
      plain("the seats", ["seats", "seat", "initials"], "Green vinyl, thirty years of initials.")],
    finds: { easy: ["paper", "rag"], medium: ["school_bag", "crackers"], hard: ["marker"] },
  },
  shore_shelter: {
    kind: "shelter", where: ["coast"], traits: ["built", "wild"], surface: "boards", within: "inside the shore shelter", flammable: true,
    look: ["a low timber shelter behind the beach", "a weathered hut above the spray line"], names: ["A shelter above the shore"],
    desc: [["Driftwood braces hold the walls against the wind.", "Salt has whitened the boards, but the roof still keeps a dry patch beneath it."],
      ["A bench faces away from the sea, toward a little hollow of still air.", "Someone has hung wet gloves over a rail inside the door."]],
    scenery: [plain("the bench", ["bench", "seat"], "A rough bench made from a salvaged plank, under the shelter's roof.")],
    finds: { easy: ["firewood", "rag"], medium: ["rope", "fish_hook"], hard: ["fishing_line"] },
  },
  cabin: {
    kind: "shelter", where: ["woods", "high"], traits: ["built", "wild"], surface: "boards", within: "inside the cabin", flammable: true,
    look: ["a one-room cabin back among the trees", "a log cabin with moss to its eaves"], names: ["A cabin in the trees"],
    desc: [["The cabin is one room, one bunk and one window.", "Moss has closed over the roof, and the logs have sunk a hand's width into the ground."],
      ["Notches along the lintel count something, in sevens.", "A row of tin cups hangs by the door, in order of size."]],
    scenery: [once("bunk", "the bunk", ["bunk", "loose board"], "A plank bunk against the wall. One of the boards beneath it isn't nailed down.", "The space under the bunk is empty.",
      { verbs: ["pry", "pull"], label: "Lift the loose board under the bunk", energy: 1, text: "The board comes up. Whoever lived here had put a little by.", give: [{ template: "matches" }, { template: "trail_mix" }, { template: "ammo_22lr", qty: 6 }] }),
      plain("the tin cups", ["tin cups", "cups"], "Six of them. The smallest has been used the most.")],
    finds: { easy: ["firewood", "rag"], medium: ["tin_whistle", "wool_blanket", "fishing_line"], hard: ["hatchet"], resources: { wood: ["firewood"] } },
  },
  lookout_tower: {
    kind: "shelter", where: ["high"], traits: ["built", "wild"], surface: "boards", flammable: true,
    look: ["the legs of an old fire tower, its cabin come down between them", "a fire tower that has lost its stairs"], names: ["The foot of a fire tower"],
    desc: [["The tower's cabin has come down in one piece and sits between the legs like a dropped hat.", "Four long legs hold up nothing, and the cabin they held lies underneath."],
      ["The brass pointer for sighting smoke has been wrenched off its table.", "Thirty summers of names are burned into the railing."]],
    scenery: [once("cabinet", "the fallen cabin", ["fallen cabin", "cabin", "cabinet"], "Glass on every side once. A wall cabinet hangs open inside, over a floor you'd have to trust.", "The fallen cabin has nothing more to give.",
      { verbs: ["climb"], label: "Climb in through a window frame", energy: 3, check: { stat: "agi", skill: "athletics", dc: 10, damage: 3, fail: "The floor sags with a long groan, and you back out with a cut palm." }, text: "You reach the cabinet by keeping to the joists.", give: [{ template: "paper" }, { template: "wool_scarf" }, { template: "canned_chickpeas" }] })],
    finds: SCRAP,
  },
  snowshed: {
    kind: "shelter", where: ["high"], on: "road", traits: ["road", "built"], surface: "pavement", within: "under the snowshed",
    look: ["a concrete snowshed roofing over the road", "a long shed built to carry avalanches over the road"], names: ["A snowshed on the pass"],
    desc: [["Concrete ribs hold a roof over the road, built so the mountain could fall past it.", "The shed runs a hundred paces along the slope, open on the downhill side."],
      ["Old smoke has blackened one bay from floor to roof.", "Chain-up instructions are stenciled on every third pillar."]],
    scenery: [plain("the pillars", ["pillars", "pillar", "instructions"], "CHAINS REQUIRED BEYOND THIS POINT. Somebody has added: \"and a priest\".")], finds: SCRAP,
  },
  shake_mill: {
    kind: "shelter", where: ["woods"], traits: ["built", "wild"], surface: "dirt", within: "under the mill roof", flammable: true,
    look: ["a small shingle mill under a rusted roof", "an open-sided mill, up to its knees in sawdust"], names: ["A shingle mill"],
    desc: [["The mill is a roof on posts, with a saw bench under it and sawdust in drifts.", "Cedar bolts are still stacked beside the bench, waiting for a blade."],
      ["It smells of cedar, even now.", "A glove is nailed to a post, one finger short, as a lesson."]],
    scenery: [once("offcuts", "the cedar bolts", ["cedar bolts", "bolts", "cedar"], "Short lengths of cedar, seasoned past any saving and perfect for burning.", "Only bark is left of the cedar stack.",
      { verbs: ["gather", "take"], label: "Gather the dry cedar", energy: 3, text: "It weighs almost nothing and splits if you look at it.", give: { template: "firewood", qty: 3 } })],
    finds: SHED,
  },
  corner_shop: {
    kind: "shelter", where: ["town"], traits: ["built"], surface: "floor", within: "inside the shop",
    look: ["a corner shop with its shutter half up", "a corner shop, the front of it burned black"], names: ["A gutted corner shop"],
    desc: [["The shutter stuck halfway, and people have been ducking under it ever since.", "Fire took the front of the shop and lost interest at the third aisle."],
      ["The shelves have been emptied down to the greeting cards.", "A strip of lottery tickets hangs over the till, every one of them scratched."]],
    scenery: [plain("the greeting cards", ["greeting cards", "cards", "shelves"], "Get Well Soon has sold out. There are plenty of Congratulations."),
      once("ceiling", "the ceiling tiles", ["ceiling tiles", "ceiling", "tiles"], "One tile over the back aisle has been put back crooked.", "The hole in the ceiling is just a hole.",
        { verbs: ["climb"], label: "Climb the shelves and look above the crooked tile", energy: 3, check: { stat: "agi", skill: "athletics", dc: 11, damage: 2, fail: "The shelving tips, and you ride it to the floor." }, text: "Somebody kept their own stock up here.", give: [{ template: "canned_sardines" }, { template: "chocolate_bar" }, { template: "battery_cells" }] })],
    finds: { easy: ["paper", "scrap", "glass_shard"], medium: ["crackers", "root_beer", "lighter"], hard: ["ibuprofen"] },
  },
  underpass: {
    kind: "shelter", where: ["town"], traits: ["road", "camp"], surface: "pavement", within: "under the overpass",
    look: ["a dry stretch under an overpass", "an underpass with the remains of a camp in it"], names: ["Under an overpass"],
    desc: [["The overpass keeps the weather off a strip of concrete where a dozen people used to sleep.", "Every sound comes back twice under here."],
      ["Paint covers the pillars as high as anyone could reach, and then as high as somebody on somebody's shoulders could.", "A sofa faces the traffic that isn't there."]],
    scenery: [plain("the painted pillars", ["painted pillars", "pillars", "paint"], "Birds, mostly, and one careful portrait of a bus."), plain("the sofa", ["sofa", "couch"], "Three seats, two cushions, a view of the ramp.")],
    finds: { easy: ["rag", "scrap", "paper"], medium: ["tarp", "canned_food"], hard: [] },
  },
  bus_shelter: {
    kind: "shelter", where: ["town"], on: "road", traits: ["road"], surface: "pavement", within: "in the bus shelter",
    look: ["a bus shelter, its bench burned through", "a bus shelter with one good pane left"], names: ["A bus shelter"],
    desc: [["The shelter has three sides, a roof, and a timetable nobody has kept to in years.", "One pane has survived everything, and somebody keeps it clean."],
      ["The last advertisement in the frame is for a cruise.", "Tally marks run along the bench. Somebody waited a long time and kept count."]],
    scenery: [{ name: "the timetable", keywords: ["timetable", "schedule"], desc: "Weekday, weekend and holiday service.", read: "The next bus is due in six minutes. Under it, in pen: \"still\"." }],
    finds: { easy: ["paper", "glass_shard"], medium: ["cola"], hard: [] },
  },
  loading_yard: {
    kind: "shelter", where: ["town"], on: "road", traits: ["road", "built"], surface: "pavement",
    look: ["a truck backed up to a warehouse, doors open", "a loading yard behind a warehouse, its fence down"], names: ["A loading yard"],
    desc: [["A truck is still backed up to the dock, unloaded or never loaded.", "The yard fence has been flattened by something that came through without slowing."],
      ["Shrink-wrap blows around the yard like weed.", "Someone has chalked a hopscotch across two parking bays."]],
    scenery: [once("trailer", "the truck", ["truck", "trailer"], "A box truck. The cargo has been stripped, but nobody has troubled with the cab's toolbox.", "The truck's toolbox is empty and hanging open.",
      { verbs: ["pry", "force"], label: "Break into the cab's toolbox", needs: { item: "pry" }, energy: 3, text: "The hasp shears. Straps, tape and a decent wrench.", give: [{ template: "adjustable_wrench" }, { template: "duct_tape" }] })],
    finds: SCRAP,
  },
  playground: {
    kind: "rest", where: ["town"], traits: ["camp"], surface: "ground",
    look: ["a small playground between two buildings", "a playground gone to weeds"], names: ["A pocket playground"],
    desc: [["Two swings, a slide and a climbing frame shaped like a rocket.", "Weeds have come up through the soft surface, and the rocket has begun to lean."],
      ["One swing moves a little, back and forth.", "Someone has lined up seven dolls along the foot of the slide."]],
    scenery: [plain("the swings", ["swings", "swing"], "The chains have been oiled. Somebody still comes here."), plain("the rocket", ["rocket", "climbing frame"], "It points a little to one side of the moon.")],
  },
  allotment: {
    kind: "natural", where: ["town"], traits: ["farm", "camp"], surface: "dirt",
    look: ["a fenced patch of garden plots, gone to seed", "a few garden plots behind a chain fence"], names: ["Overgrown garden plots"],
    desc: [["Sixteen garden plots lie behind a chain fence, each gone to seed in its own way.", "Bean poles stand up out of the weeds in rows."],
      ["Every plot has a painted stone with a family's name on it.", "A scarecrow in a bicycle helmet is doing what it can."]],
    scenery: [once("plots", "the garden plots", ["garden plots", "plots", "bean poles"], "Mostly thistle. Here and there something edible has sown itself.", "You've turned over what was worth turning over.",
      { verbs: ["dig", "gather"], label: "Dig for what's still growing", energy: 3, text: "Under the thistles, potatoes have been getting on with it by themselves.", give: [{ template: "potato", qty: 2 }, { template: "onion" }] }),
      plain("the scarecrow", ["scarecrow"], "The helmet was a good idea. Crows go for the straw.")],
    finds: { easy: ["wild_greens", "scrap"], medium: ["hand_trowel", "carrot_seeds"], hard: [], resources: { plants: ["wild_greens"] } },
  },
  // ---------- On the road ----------
  jackknife: {
    kind: "shelter", where: ["farm", "dry", "woods", "high", "town", "coast"], on: "road", traits: ["road"], surface: "pavement",
    look: ["a jackknifed freight truck across half the road", "an overturned freight truck with its load long gone"], names: ["A wrecked freight truck"],
    desc: [["The truck folded in the middle and stopped, and nobody ever came to move it.", "The trailer lies on its side with its roof peeled back."],
      ["Black tire marks lead up to it from a long way back.", "Drag marks lead away from it in every direction, the way ants leave a picnic."]],
    scenery: [once("sleeper", "the truck cab", ["truck cab", "cab", "sleeper"], "The door is jammed. Through the glass there's a bunk behind the seats, with the blanket still on it.", "The cab's been turned over, down to the sun visor.",
      { verbs: ["force", "pull"], label: "Wrench the cab door open", energy: 5, check: { stat: "str", dc: 12, fail: "The door gives a finger's width and springs back." }, text: "The hinge lets go. The bunk has been waiting for its driver.", give: [{ template: "wool_blanket" }, { template: "instant_coffee" }, { template: "led_flashlight" }] })],
    finds: SCRAP,
  },
  pileup: {
    kind: "shelter", where: ["farm", "dry", "woods", "town"], on: "road", traits: ["road"], surface: "pavement",
    look: ["a knot of cars that all stopped at once", "five or six cars run together on the shoulder"], names: ["A pileup on the shoulder"],
    desc: [["The cars met here all at the same moment and have been here since, nose to tail.", "Grass has grown up through the engine bays."],
      ["Every door is open on the side away from the road.", "The trunks have all been forced but one."]],
    scenery: [plain("the cars", ["cars", "car", "wrecks"], "Two sedans, a hatchback, something that burned."),
      once("trunk", "the shut trunk", ["shut trunk", "trunk"], "The last closed trunk of the lot, crushed just enough to stick.", "The trunk's lid stands up. It's empty.",
        { verbs: ["pry"], label: "Pry up the crushed trunk", needs: { item: "pry" }, energy: 4, text: "The lid shrieks and lifts. They had packed for a weekend.", give: [{ template: "sleeping_bag" }, { template: "canned_peaches" }] })],
    finds: { easy: ["scrap", "glass_shard", "rag"], medium: ["fan_belt", "sun_hat"], hard: ["car_battery"] },
  },
  rest_area: {
    kind: "rest", where: ["farm", "dry", "woods", "high"], on: "road", traits: ["road", "camp"], surface: "grass",
    look: ["a rest area with picnic tables", "a picnic ground beside a boarded washroom"], names: ["An old rest area"],
    desc: [["Four picnic tables stand in grass that nobody has cut in years.", "The washroom has been boarded over, but the picnic tables still stand."],
      ["A painted map shows where you are, or did until somebody dug the red dot out with a knife.", "Pets are asked to keep to the marked area."]],
    scenery: [plain("the picnic tables", ["picnic tables", "tables", "table"], "Bolted to the ground, and carved all over."),
      { name: "the painted map", keywords: ["painted map", "map"], desc: "A tourist map under scratched plastic, all scenic drives and wineries.", read: "YOU ARE HERE, with a hole where \"here\" was." }],
  },
  billboard: {
    kind: "rest", where: ["farm", "dry"], on: "road", traits: ["road"], surface: "dirt",
    look: ["a billboard with somebody's washing line under it", "a tall billboard, its last advertisement in ribbons"], names: ["Under a billboard"],
    desc: [["The billboard throws the only shade for a long way.", "Five layers of advertisements are peeling off the billboard at once, a lawyer coming through a hamburger."],
      ["A bench seat out of a van has been set against the posts.", "The ladder up the back has been cut off well above reach."]],
    scenery: [plain("the billboard", ["billboard", "advertisements"], "INJURED? it asks, over most of a hamburger."), plain("the bench seat", ["bench seat", "seat", "bench"], "Out of a van, springs and all.")],
  },
  bridge_foot: {
    kind: "natural", where: ["farm", "woods", "wet", "high"], traits: ["damp", "road"], surface: "gravel", within: "under the bridge", tags: ["water"], fish: true, on: "road",
    look: ["a way down to a creek under the road", "a small bridge with dry ground beneath it"], names: ["Under a creek bridge"],
    desc: [["The road crosses a creek here, and there's a dry shelf of gravel underneath.", "Under the bridge the creek runs along one side and leaves the other side dry."],
      ["Someone has stacked stones into a low wall against the draft.", "Swallows' nests line the beams, wall to wall."]],
    scenery: [{ ...plain("the creek", ["creek", "stream", "water"], "Knee deep and quick, the bottom all round stones."), waterSource: { quality: "raw" } }, plain("the stone wall", ["stone wall", "low wall", "stones"], "Knee high, and more care taken over it than it needed.")],
    finds: { easy: ["murky_water", "scrap"], medium: ["fish_hook", "fishing_line"], hard: [], resources: { water: ["murky_water"] } },
  },
  roadblock: {
    kind: "shelter", where: ["farm", "dry", "woods", "high", "coast", "town"], on: "road", traits: ["road", "camp"], surface: "pavement",
    look: ["an old roadblock, pushed aside", "a line of concrete barriers with nobody behind them"], names: ["An abandoned roadblock"],
    desc: [["Concrete barriers make a zigzag of the road, for vehicles that no longer come.", "The roadblock was held for some time, going by the ruts, and then all at once it wasn't."],
      ["A stenciled board gives orders to drivers in three languages.", "Sandbags have burst along the top and sprouted grass."]],
    scenery: [{ name: "the stenciled board", keywords: ["stenciled board", "board", "orders"], desc: "Sheet steel, shot through in two places.", read: "STOP. ENGINE OFF. HANDS VISIBLE. HAVE PAPERS READY. The word PAPERS has been crossed out, and FOOD written over it." },
      once("sandbags", "the sandbags", ["sandbags", "firing step"], "A waist-high wall with a step behind it to stand on. There's a hollow under the step.", "The hollow under the firing step is empty.",
        { verbs: ["dig", "pull"], label: "Dig out the hollow behind the sandbags", energy: 3, text: "Wet sand, wet sand, then a plastic box, taped shut.", give: [{ template: "ration_pack" }, { template: "ammo_9mm", qty: 4 }] })],
    finds: { easy: ["scrap", "wire"], medium: ["bandage", "canteen"], hard: ["holster"] },
  },
  camper: {
    kind: "shelter", where: ["farm", "dry", "woods", "coast", "high"], on: "road", traits: ["road", "camp"], surface: "gravel",
    look: ["a camper van up on blocks", "a small camper trailer with a stovepipe through its roof"], names: ["A camper off the road"],
    desc: [["The camper hasn't moved since somebody took its wheels, and somebody else built it a front step.", "A stovepipe comes out of the camper's roof at an angle that must have worried somebody."],
      ["Wind chimes made of spoons hang by the door.", "Flowerpots stand along the step. What was in them has seeded itself all round."]],
    scenery: [once("camper", "the camper", ["camper", "camper van", "trailer"], "The door's tied shut with wire, from outside.", "The camper's door swings loose. You've had what was in it.",
      { verbs: ["open", "cut"], label: "Untwist the wire and go in", energy: 1, text: "A neat bed, a neat shelf, and a note that says HELP YOURSELF, WE CAN'T CARRY IT.", give: [{ template: "canned_lentils" }, { template: "mess_tin" }, { template: "herbal_tea" }] }),
      plain("the wind chimes", ["wind chimes", "chimes", "spoons"], "Nine spoons and a fork.")],
    finds: { easy: ["rag", "scrap"], medium: ["cooking_pot", "book"], hard: [] },
  },
  rail_crossing: {
    kind: "rest", where: ["farm", "dry", "wet"], on: "road", traits: ["road"], surface: "gravel",
    look: ["a railroad crossing with one arm down", "a crossing where the rails cut over the road"], names: ["A railroad crossing"],
    desc: [["One crossing arm is still down, and the wheel tracks all go round it.", "The rails cross the road here and run dead straight both ways until they meet."],
      ["A signal box stands open, its relays pulled.", "Somebody has laid coins along one rail, waiting for a train to flatten them."]],
    scenery: [once("coins", "the coins on the rail", ["coins", "rail"], "A row of coins, heads up, gone green.", "The rail is bare.",
      { verbs: ["take", "gather"], label: "Take the coins", text: "Nobody's going to flatten them now.", give: { template: "dollars", qty: 2 } }),
      plain("the crossing arm", ["crossing arm", "arm"], "Red and white, and still insisting.")],
  },
  // ---------- Farms and dry country ----------
  orchard: {
    kind: "natural", where: ["farm"], traits: ["farm", "wild"], surface: "grass",
    look: ["a few rows of old fruit trees", "an orchard nobody has pruned in years"], names: ["An unpruned orchard"],
    desc: [["The fruit trees stand in rows, and their branches have grown together overhead.", "Nobody has pruned the trees in years, and they've gone up instead of out."],
      ["Picking ladders lean where they were left.", "A line of white hive boxes has fallen over, one onto the next."]],
    scenery: [once("ladder", "the picking ladders", ["picking ladders", "ladders", "ladder"], "Three-legged ladders. One has a canvas bag still hooked to the top step.", "The ladders are only ladders now.",
      { verbs: ["climb"], label: "Climb for the canvas bag", energy: 2, text: "The canvas has kept its shape. There's a pruning knife in the bottom.", give: [{ template: "pruning_knife" }, { template: "dried_apples" }] })],
    finds: { easy: ["firewood", "wild_greens"], medium: ["orchard_apple", "willow_rods"], hard: [], resources: { wood: ["firewood"] } },
  },
  windmill: {
    kind: "natural", where: ["dry"], traits: ["farm", "damp"], surface: "dirt",
    look: ["a steel windmill over a stock tank", "a windmill turning, with a trough at its foot"], names: ["A windmill and a stock tank"],
    desc: [["The windmill still turns, and with every turn a cupful of water drops into the tank.", "Cattle wore a bowl in the ground around the tank, and it has outlasted them."],
      ["The tail vane has a brand on it, a rocking chair.", "Hoofprints of every size are baked into the rim of the mud."]],
    scenery: [{ ...plain("the stock tank", ["stock tank", "tank", "trough", "water"], "Green at the edges and clear in the middle."), waterSource: { quality: "raw" } }, plain("the windmill", ["windmill", "vane"], "It wants grease. You can hear it wanting grease from the road.")],
    finds: { easy: ["murky_water", "bone"], medium: ["feather"], hard: [], resources: { water: ["murky_water"] } },
  },
  corral: {
    kind: "rest", where: ["dry", "farm"], traits: ["farm"], surface: "dirt",
    look: ["a set of cattle pens beside a loading chute", "a corral of railroad ties and cable"], names: ["Empty cattle pens"],
    desc: [["The pens would hold two hundred head, and hold a few tumbleweeds.", "The corral is built of railroad ties, by somebody who meant it to stay."],
      ["A saddle blanket has been left over the top rail so long that it would stand up without it.", "Tallies are scratched in the chute's paint: 40, 40, 38."]],
    scenery: [plain("the loading chute", ["loading chute", "chute", "tallies"], "Forty, forty, thirty-eight. Two got away."), plain("the rails", ["rails", "top rail", "pens"], "Good for sitting on.")],
  },
  dry_wash: {
    kind: "natural", where: ["dry"], traits: ["wild"], surface: "sand",
    look: ["a dry wash cut deep enough to stand in", "a gully with a floor of clean sand"], names: ["A dry wash"],
    desc: [["The wash is cut head deep, with a floor of sand combed flat by the last flood.", "Water made this place in an afternoon and hasn't been back."],
      ["Roots hang out of the banks like wiring.", "A refrigerator has come down it from somewhere and settled upright."]],
    scenery: [once("cutbank", "the cut bank", ["cut bank", "bank", "roots"], "Layers of silt and gravel. Something squared-off shows in one of them.", "There's a square hole in the bank where the tin was.",
      { verbs: ["dig"], label: "Dig out the squared-off shape", energy: 4, text: "It's a tobacco tin, buried by somebody and dug up by the flood.", give: [{ template: "dollars", qty: 5 }, { template: "fish_hook" }] })],
    finds: STONES,
  },
  basalt: {
    kind: "natural", where: ["dry"], traits: ["wild"], surface: "stone",
    look: ["a wall of basalt columns with a slot in it", "a cliff of black columns, broken off in steps"], names: ["A slot in the basalt"],
    desc: [["The columns have split away from the cliff and left a slot wide enough to walk into.", "Black rock stands in columns, like a pipe organ somebody dropped."],
      ["The rock keeps the day's warmth well into the night.", "White streaks run down from a ledge, under an old nest of sticks."]],
    scenery: [plain("the columns", ["columns", "basalt", "rock"], "Six-sided, most of them. They ring a little when you knock on them."), plain("the nest", ["nest", "ledge"], "A hawk's, or an eagle's. The bones below it are small.")], finds: STONES,
  },
  shelterbelt: {
    kind: "natural", where: ["dry", "farm"], traits: ["wild", "farm"], surface: "leaves",
    look: ["a windbreak of poplars, planted in a line", "a single row of trees across the fields"], names: ["In a windbreak"],
    desc: [["Somebody's grandparents planted these trees to stop the wind, and they still do.", "The trees stand in a line so straight that you can only see the first one from the end."],
      ["Fence wire has been swallowed by the trunks and comes out the other side.", "The house they were planted for is gone, down to its front path."]],
    scenery: [plain("the poplars", ["poplars", "trees", "windbreak"], "They hiss when there's any wind at all.")], finds: WILD,
  },
  // ---------- Woods, passes, water ----------
  big_stump: {
    kind: "natural", where: ["woods"], traits: ["wild"], surface: "leaves",
    look: ["a cedar stump as wide as a room", "a burned-out cedar, hollow and still standing"], names: ["A hollow cedar"],
    desc: [["The cedar was cut a century ago, and the stump is still wider than you are tall.", "Fire hollowed the tree out and left it alive, with a doorway on the dry side."],
      ["Someone has swept it out, and left the broom.", "Three young trees have rooted in the bark and are using it as ground."]],
    scenery: [{ ...plain("the hollow", ["cedar hollow", "hollow", "stump", "cedar"], "Dry inside, and it smells of pencils. Two could sleep in it, if they were friends.") }], finds: WILD,
  },
  grove: {
    kind: "natural", where: ["woods"], traits: ["wild", "camp"], surface: "leaves",
    look: ["a clearing under big firs", "a level clearing with logs drawn up in a square"], names: ["A clearing under the firs"],
    desc: [["The firs stand back from a clearing just big enough for a camp.", "Nothing grows under these firs, and the ground is soft with a hundred years of needles."],
      ["Logs have been dragged into a square, for sitting.", "A rope swing hangs from a branch nobody could have reached."]],
    scenery: [plain("the logs", ["logs", "log"], "Worn smooth on top."), plain("the firs", ["firs", "trees", "fir"], "Three people could just join hands around the nearest.")], finds: WILD,
  },
  logging_landing: {
    kind: "natural", where: ["woods", "high"], on: "road", traits: ["wild", "road"], surface: "dirt",
    look: ["a log landing with a machine rusting on it", "a clearing where they used to load logs"], names: ["An old log landing"],
    desc: [["The landing is a flat acre of bark and mud, with one machine left behind on it.", "They stacked logs here once. Now it's bark, stumps and young alder."],
      ["Fireweed has taken the slash piles.", "A hard hat sits on a stump, with a bird's nest in it."]],
    scenery: [once("yarder", "the loader", ["loader", "machine"], "Its claw is still closed on a log. The engine cover has a latch.", "The loader's engine bay has been picked over.",
      { verbs: ["open", "pry"], label: "Open up the loader's engine", energy: 3, check: { stat: "wits", skill: "crafting", dc: 10, fail: "You bark your knuckles on something that won't undo." }, text: "Most of it has seized. The belt hasn't, and neither has the grease.", give: [{ template: "fan_belt" }, { template: "oil_can" }] }),
      plain("the hard hat", ["hard hat", "hat", "nest"], "Three eggshells, a long time empty.")], finds: WILD,
  },
  creek: {
    kind: "natural", where: ["woods", "farm", "high", "wet"], traits: ["wild", "damp"], surface: "gravel", tags: ["water"], fish: true,
    look: ["a creek with a gravel bank", "a bend in a creek, with room to sit"], names: ["A bend in a creek"],
    desc: [["The creek bends here and has left a bank of clean gravel on the inside.", "A log has fallen across the creek, and the water has dug a pool under it."],
      ["Willows lean over the far side.", "Someone has set flat stones across for stepping."]],
    scenery: [{ ...plain("the creek", ["creek", "stream", "pool", "water"], "Clear enough to count the stones."), waterSource: { quality: "raw" } }, plain("the willows", ["willows", "willow"], "Cut back at some time, and grown twice as thick.")],
    finds: { easy: ["murky_water", "firewood"], medium: ["willow_rods", "watercress"], hard: ["fishing_line"], resources: { water: ["murky_water"], wood: ["firewood"] } },
  },
  scree: {
    kind: "natural", where: ["high"], traits: ["wild"], surface: "stone",
    look: ["a boulder the size of a house, fallen beside the {way}", "a slope of broken rock with one great boulder in it"], names: ["In the lee of a boulder"],
    desc: [["The boulder came down from somewhere above and stopped here, and there's a dry space under its leaning side.", "Broken rock runs down the slope and piles up behind one boulder as big as a house."],
      ["The scar it left is still pale, far up the mountain.", "Somebody has chinked the gaps with smaller stones to make a wall."]],
    scenery: [plain("the boulder", ["boulder", "rock"], "Its shady side is furred with lichen.")], finds: STONES,
  },
  tarn: {
    kind: "natural", where: ["high"], traits: ["wild", "damp"], surface: "grass", tags: ["water"], fish: true,
    look: ["a small, dark pond in a dip of the pass", "a pond no bigger than a barn, with grass to its edge"], names: ["A pond on the pass"],
    desc: [["The pond fills a dip in the ground and reflects whatever the sky is doing.", "Short grass runs down to black water with no stream in or out."],
      ["Deer paths come down to it from three sides.", "Small stunted firs stand around it like people waiting to be asked."]],
    scenery: [{ ...plain("the pond", ["pond", "tarn", "water"], "Snowmelt. It hurts your teeth to look at it."), waterSource: { quality: "raw" } }],
    finds: { easy: ["murky_water"], medium: ["medicinal_herbs", "feather"], hard: [], resources: { water: ["murky_water"] } },
  },
  duck_blind: {
    kind: "shelter", where: ["wet"], traits: ["damp", "built"], surface: "boards", within: "inside the blind",
    look: ["a duck blind on stilts at the edge of the reeds", "a plank hide, half lost in the reeds"], names: ["A duck blind"],
    desc: [["The blind is a plank box on stilts with a slot to look out of.", "Reeds have grown up through the floor of the blind and out of the slot."],
      ["A shelf at elbow height is ringed with the marks of thermos cups.", "Someone kept a tally of ducks on the wall, and gave up at 300."]],
    scenery: [once("shelf", "the shelf", ["shelf", "tally"], "Wide enough for two elbows and a flask. Something's been pushed to the back.", "There's nothing on the shelf but cup rings.",
      { verbs: ["take", "open"], label: "Reach to the back of the shelf", text: "A game call, a box of shells with two left in it, and a sandwich you leave alone.", give: [{ template: "game_call" }, { template: "ammo_12g", qty: 2 }] })],
    finds: { easy: ["feather", "reed_bundle"], medium: ["cork_float"], hard: [] },
  },
  causeway: {
    kind: "rest", where: ["wet"], traits: ["damp"], surface: "gravel", tags: ["water"], fish: true,
    look: ["a wide spot on a causeway, with water both sides", "a pull-off between two sloughs"], names: ["A wide spot on the causeway"],
    desc: [["The causeway widens for a few paces, and there's still water on either hand.", "Two sloughs come up to the road here and almost touch."],
      ["The tops of fence posts march out into one of them and go under.", "Frogs go quiet when you stop, and start again when you've been forgotten."]],
    scenery: [{ ...plain("the slough", ["slough", "water"], "Brown, still, and full of small business."), waterSource: { quality: "raw" } }, plain("the fence posts", ["fence posts", "posts"], "There was a field here.")],
  },
  boardwalk: {
    kind: "rest", where: ["wet"], traits: ["damp"], surface: "boards",
    look: ["a boardwalk leading out to a platform over the marsh", "a railed platform at the edge of the reeds"], names: ["A platform over the marsh"],
    desc: [["The boardwalk runs out twenty paces and ends in a railed platform over the marsh.", "The platform stands on posts, with reeds pressing up against the rail on three sides."],
      ["A row of painted birds helps you tell one from another.", "Half the planks have been taken up for something. The other half hold."]],
    scenery: [plain("the painted birds", ["painted birds", "birds"], "Twelve ducks, nearly all of them brown."), plain("the reeds", ["reeds", "marsh"], "Higher than your head, and never quite still.")],
  },
  beaver_pond: {
    kind: "natural", where: ["wet", "woods"], traits: ["wild", "damp"], surface: "dirt", tags: ["water"], fish: true,
    look: ["a pond backed up behind a beaver dam", "a flooded hollow full of dead standing trunks"], names: ["Beside a beaver dam"],
    desc: [["Beavers have dammed the stream, and the pond behind it has drowned a stand of trees.", "The dam is as long as a bus and better built than most houses."],
      ["Stumps along the bank are gnawed to points.", "A culvert pokes out of the dam, where a road crew tried to argue with it."]],
    scenery: [once("dam", "the beaver dam", ["beaver dam", "dam", "sticks"], "Sticks, mud and one road sign, all woven together. Plenty has been left over on the bank.", "You've had the loose wood. The rest is spoken for.",
      { verbs: ["gather", "take"], label: "Gather the loose cuttings on the bank", energy: 2, text: "Already cut to length. You leave the dam itself alone.", give: { template: "firewood", qty: 2 } }),
      { ...plain("the pond", ["pond", "water"], "Brown and still, with a chevron of ripples crossing it now and then."), waterSource: { quality: "raw" } }],
    finds: { easy: ["murky_water", "firewood"], medium: ["reed_bundle", "willow_rods"], hard: [], resources: { water: ["murky_water"], wood: ["firewood"] } },
  },
  fishing_hole: {
    kind: "natural", where: ["woods", "farm", "wet", "high"], traits: ["wild", "damp", "camp"], surface: "dirt", tags: ["water"], fish: true,
    look: ["a deep pool under a cut bank", "a slow, dark stretch of creek with a worn place on the bank"], names: ["A fishing hole"],
    desc: [["The creek slows here and goes deep and green under a cut bank.", "The bank has been worn bare in one spot, just above the deepest part of the creek."],
      ["A forked stick is still pushed into the mud, at the right angle to hold a rod.", "A bucket with no bottom has been turned over for a seat."]],
    scenery: [{ ...plain("the pool", ["pool", "creek", "water"], "You can't see the bottom. Something down there turns over, and is gone."), waterSource: { quality: "raw" } }, plain("the bank", ["bank", "cut bank"], "Undercut, with roots hanging into the water.")],
    finds: { easy: ["murky_water", "firewood"], medium: ["watercress", "cork_float"], hard: ["fishing_line"], resources: { water: ["murky_water"], wood: ["firewood"] } },
  },
  stock_pond: {
    kind: "natural", where: ["farm", "dry"], traits: ["farm", "damp"], surface: "dirt", tags: ["water"], fish: true,
    look: ["a stock pond with trampled edges", "a round pond scraped out for cattle"], names: ["A stock pond"],
    desc: [["The pond was dug for cattle, and the ground all round it is pocked with old hoofprints.", "A bulldozer made this pond in an afternoon, and left the spoil in a ring around it."],
      ["A plank runs out over the water and stops.", "Whoever farmed here put bluegill in it, and they have done better than the cattle."]],
    scenery: [{ ...plain("the pond", ["pond", "stock pond", "water"], "Brown, with rings spreading on it where something has come up."), waterSource: { quality: "raw" } }, plain("the plank", ["plank", "jetty"], "It bounces, but it holds.")],
    finds: { easy: ["murky_water"], medium: ["reed_bundle", "wire"], hard: ["fishing_line"], resources: { water: ["murky_water"] } },
  },
  park_pond: {
    kind: "natural", where: ["town"], traits: ["damp", "camp"], surface: "grass", tags: ["water"], fish: true,
    look: ["a pond in what used to be a small park", "a park pond, its railing down on one side"], names: ["A park pond"],
    desc: [["The park has gone to long grass, but the pond in the middle of it is as full as ever.", "The railing has fallen into the pond along one side, so you can walk right down to it."],
      ["A sign says NO FISHING. Someone has propped their rod against it often enough to wear a groove.", "One pedal boat, shaped like a swan, has run aground on the far side."]],
    scenery: [{ ...plain("the pond", ["pond", "water"], "Green at the edges. The carp in it have had nobody to bother them."), waterSource: { quality: "raw" } }, plain("the sign", ["sign"], "NO FISHING. NO SWIMMING. NO MODEL BOATS BEFORE TEN.")],
    finds: { easy: ["murky_water", "scrap"], medium: ["wild_greens", "root_beer"], hard: ["fish_hook"], resources: { water: ["murky_water"], plants: ["wild_greens"] } },
  },
  hunting_camp: {
    kind: "shelter", where: ["woods", "high", "wet"], traits: ["camp", "wild"], surface: "dirt", within: "under the camp's canvas", flammable: true,
    look: ["a wall tent sagging on its poles", "a canvas shelter strung between trees"], names: ["A hunting camp"],
    desc: [["Canvas is stretched over a pole frame, patched so often it's hard to say which part came first.", "The tent has sagged in the middle but still sheds water at the sides."],
      ["A crossbar is lashed between two trees, for hanging deer.", "Camp rules are carved into a plank by the way in. There are only two."]],
    scenery: [{ name: "the camp rules", keywords: ["camp rules", "rules", "plank"], desc: "Deep, even letters.", read: "1. LEAVE WOOD. 2. NO SINGING." },
      once("woodbox", "the wood box", ["wood box", "firebox"], "A lidded box by the way in, just as rule one requires.", "The wood box is empty. Rule one weighs on you a little.",
        { verbs: ["open", "take"], label: "Take the wood somebody left", text: "Split small and kept dry, by someone who had done it before.", give: { template: "firewood", qty: 2 } })],
    finds: { easy: ["bone", "rag"], medium: ["paracord", "jerky"], hard: ["hunting_knife"] },
  },
  drift_beach: {
    kind: "natural", where: ["coast"], traits: ["wild", "damp"], surface: "sand", tags: ["water"], fish: true,
    look: ["a pocket of beach heaped with driftwood", "a cove, its top end jammed with logs"], names: ["A driftwood cove"],
    desc: [["The storms have thrown whole trees up here and bleached them white.", "The cove is small and steep, and the driftwood at the top of it is stacked like a wall."],
      ["Somebody has built a hut of the smaller pieces, too low to stand up in.", "A ship's hatch cover has washed in among the logs."]],
    scenery: [once("drift", "the driftwood", ["driftwood", "logs", "wood"], "Silver on top, and dry underneath.", "You've had the dry pieces. The rest would take a team of horses.",
      { verbs: ["gather", "take"], label: "Pull out the dry pieces", energy: 3, text: "You tug out what isn't pinned.", give: [{ template: "firewood", qty: 2 }, { template: "rope" }] }),
      plain("the driftwood hut", ["driftwood hut", "hut"], "Three feet high, with a shell over the door.")],
    finds: { easy: ["firewood", "rope"], medium: ["glass_jar", "cork_float"], hard: [], resources: { wood: ["firewood"] } },
  },
  headland: {
    kind: "rest", where: ["coast"], traits: ["wild", "road"], surface: "grass",
    look: ["a viewpoint with a low stone wall", "a turnout on a headland, over the sea"], names: ["A turnout above the sea"],
    desc: [["A low stone wall keeps the turnout from going over the edge, and has nearly managed it.", "The headland drops away on three sides, and the sea is a long way down."],
      ["A coin telescope points at the horizon, its slot jammed with gum.", "Part of the parking lot has gone over since anybody painted the lines."]],
    scenery: [plain("the telescope", ["telescope"], "It wants a quarter, and then some repairs."), plain("the stone wall", ["stone wall", "wall"], "Built for elbows.")],
  },
  sign_shrine: {
    kind: "rest", where: ["farm", "dry", "woods", "high", "wet", "coast", "town"], traits: ["camp"],
    look: ["a heap of small stones with a ribbon tied to it", "a post hung with odd shoes"], names: ["A travellers' marker"],
    desc: [["People have been leaving things here, one each, as they went past.", "It started with one shoe nailed to a post, going by the age of it, and has grown."],
      ["Keys, buttons, a dog's collar, a watch stopped at ten to four.", "Everything has been set facing the way its owner was headed."]],
    scenery: [once("marker", "the offerings", ["offerings", "marker", "keys", "shoes"], "One thing from everyone. You could add something, or be the kind of person who takes.", "There's a gap among the offerings, about the size of what you took.",
      { verbs: ["take"], label: "Take something from the marker", text: "You take a lighter. It isn't stealing, exactly. Nobody's here to say so.", give: { template: "lighter" } })],
  },
};

// ---------- What people leave ----------

interface Leaving { fits: Trait[]; not?: Ground[]; /** Nobody would see it under snow. */ grows?: boolean; make: (pick: Choose) => Scenery }
type Choose = <T>(what: string, xs: readonly T[]) => T;

const MESSAGES: ((p: Choose) => string)[] = [
  p => `"${p("n1", STREET_NAMES)}: gone on without you. Follow when you can. ${p("n2", STREET_NAMES)}."`,
  p => `"${p("n", [2, 3, 5, 9])} of us, ${p("d", ["one sick", "all well", "no water", "two on foot, the rest carried"])}. Don't wait."`,
  p => `"To whoever took the ${p("w", ["mule", "blue tarp", "good pan", "boots"])}: I hope it was worth it. ${p("n1", STREET_NAMES)}."`,
  p => `"${p("n1", STREET_NAMES)} was here. ${p("m", ["Tired.", "Still here, a bit.", "Heading home.", "It rained."])}"`,
  p => `"Buried ${p("n1", STREET_NAMES)}'s ${p("w", ["fiddle", "dog", "books", "medals"])} round the back. Leave it be, please."`,
  p => `"Day ${p("d", [4, 11, 26, 60])}. ${p("m", ["Feet better.", "Nobody since Tuesday.", "Ate the last of the peaches.", "Saw smoke, went round it."])}"`,
];

export const LEAVINGS: Record<string, Leaving> = {
  fire_ring: { fits: ["camp", "wild", "farm"], make: p => once("ring", "the fire ring", ["fire ring", "old ash", "ash"], "Blackened stones around cold ash.", "You've sifted the ash already.",
    { verbs: ["dig", "take"], label: "Sift the ash", energy: 1, text: "There's good charcoal at the bottom.", give: { template: "charcoal", qty: p("coal", [1, 2]) } }, "A ring of blackened stones holds cold ash.") },
  pack: { fits: ["camp", "wild", "road", "farm"], make: p => once("pack", "the torn pack", ["torn pack", "lost pack"], "A cheap pack with one strap torn away. The zip still works.", "The torn pack is empty.",
    { verbs: ["open", "take"], label: "Open the torn pack", text: "Whoever dropped it was in a hurry.", give: p("in", [[{ template: "trail_mix" }, { template: "wool_scarf" }], [{ template: "bandage" }, { template: "paper", qty: 2 }], [{ template: "canned_corn" }, { template: "matches" }], [{ template: "wool_gloves" }, { template: "book" }]]) }, "A pack lies on its side, one strap torn away.") },
  grave: { fits: ["wild", "farm", "damp", "camp"], make: p => { const who = p("who", STREET_NAMES); return { name: "the grave", keywords: ["grave", "mound", "marker"], desc: "A low mound edged with stones, and a marker cut from a shelf.",
    read: `${who.toUpperCase()}. ${p("line", ["Carried this far.", "Walked most of the way.", "Good with animals.", "Never once complained, which was annoying.", "Thirst.", "We'll come back with a proper stone."])}`,
    states: [{ when: "!grave=gone", desc: "A low mound edged with stones, and a marker cut from a shelf.", note: "There's a grave here, edged with stones." }] }; } },
  message: { fits: ["built", "road", "camp"], make: p => ({ name: "the message", keywords: ["message", "scrawl", "writing"], desc: p("hand", ["Capitals, in charcoal.", "Small, careful handwriting in pencil.", "Scratched with a nail, by somebody pressing hard."]),
    read: p("msg", MESSAGES)(p), states: [{ when: "!message=gone", desc: "Somebody has left a message, where people stopping would see it.", note: "Somebody has left a message." }] }) },
  cooler: { fits: ["road", "camp"], make: p => once("cooler", "the picnic cooler", ["picnic cooler", "cooler"], "A blue picnic cooler, lid taped down.", "The cooler's empty, and smells like it.",
    { verbs: ["open", "cut"], label: "Open the cooler", text: "It's better than you feared.", give: p("in", [[{ template: "root_beer" }, { template: "canned_tuna" }], [{ template: "water_bottle" }], [{ template: "lager" }, { template: "jerky" }]]) }, "A picnic cooler has been left, its lid taped down.") },
  toolbox: { fits: ["road", "built", "farm"], make: p => once("toolbox", "the rusted toolbox", ["rusted toolbox", "toolbox"], "A steel toolbox, its lid rusted to its bottom.", "The toolbox has been broken open and emptied.",
    { verbs: ["pry", "force"], label: "Pry the toolbox open", needs: { item: "pry" }, energy: 2, text: "The lid tears rather than opens.", give: p("in", [[{ template: "nails" }, { template: "screwdriver_set" }], [{ template: "combination_pliers" }], [{ template: "steel_file" }, { template: "fasteners" }]]) }, "A rusted toolbox sits against the side, lid shut.") },
  bike: { fits: ["road", "built"], make: () => once("bike", "the bent bicycle", ["bent bicycle", "bike frame"], "The front wheel is folded in half. The chain looks sound.", "What's left of the bicycle isn't worth carrying.",
    { verbs: ["take", "pull"], label: "Strip the bicycle", energy: 2, text: "You work the chain off and bend loose what will bend.", give: [{ template: "drive_chain" }, { template: "scrap" }] }, "A bent bicycle has been dumped here.") },
  tarp: { fits: ["wild", "farm", "damp"], make: () => once("snag", "the snagged tarp", ["snagged tarp", "tarp"], "Blown in from somewhere and wrapped tight round something sharp. It's only torn at one corner.", "A corner of blue plastic is all that's left of the tarp.",
    { verbs: ["pull", "take"], label: "Work the tarp loose", energy: 3, check: { stat: "agi", dc: 9, fail: "It slips through your fingers and wraps itself round again." }, text: "It comes away in one piece, more or less.", give: { template: "tarp" } }, "A tarp has blown in and snagged.") },
  fence: { fits: ["farm"], make: p => once("fence", "the downed fence", ["downed fence", "fence", "fence wire"], "Three strands, down for a good length.", "You've coiled up all the wire that wasn't rust.",
    { verbs: ["take", "pull"], label: "Coil up the loose wire", energy: 3, text: "It fights you, and then it's a coil.", give: { template: "wire", qty: p("len", [1, 2]) } }, "A length of fence is down, its wire loose.") },
  mushrooms: { fits: ["wild", "damp"], grows: true, not: ["dry", "coast"], make: () => once("shrooms", "the mushrooms", ["mushrooms", "rotted log"], "Pale caps in a row along a rotted log. You'd want to be sure of them.", "Only stalks are left along the log.",
    { verbs: ["gather", "take"], label: "Pick the pale mushrooms", energy: 1, text: "You twist them off at the base. You're fairly sure.", give: { template: "pale_mushrooms" } }, "Pale mushrooms stand in a row along a rotted log.") },
  herbs: { fits: ["wild", "farm"], grows: true, not: ["town"], make: () => once("herbs", "the yarrow", ["yarrow", "herb patch"], "Flat heads and feathery leaves, more than one plant's worth.", "You've left the roots. It'll come back.",
    { verbs: ["gather", "take"], label: "Cut some of the yarrow", energy: 1, text: "You take the leaves and leave the roots.", give: { template: "medicinal_herbs" } }, "A patch of yarrow has come up here.") },
  nettles: { fits: ["wild", "farm", "damp"], grows: true, not: ["dry", "coast"], make: p => once("nettles", "the nettles", ["nettles", "nettle bed"], "Waist high and in good health. They're food, if you're quick with your fingers.", "You've had all the young tops off the nettles.",
    { verbs: ["gather", "take"], label: "Pinch off the young tops", energy: 1, text: "You get stung twice, which is about the going rate.", give: { template: "wild_greens", qty: p("greens", [2, 3]) } }, "Nettles have come up thick here.") },
  wild_onions: { fits: ["wild", "farm"], grows: true, not: ["town", "woods", "wet"], make: () => once("shoots", "the wild onions", ["wild onions", "green shoots"], "A scatter of thin green shoots. Crush one and it smells of supper.", "There's nothing left of the wild onions but the smell.",
    { verbs: ["dig", "gather"], label: "Dig up the wild onions", energy: 1, text: "Small, and a lot of digging for each one.", give: { template: "wild_greens", qty: 2 } }, "Thin green shoots of wild onion have come up here.") },
  tackle: { fits: ["damp"], make: p => once("tackle", "the tobacco tin", ["tobacco tin", "tin"], "A flat tin, pushed under a root where the damp wouldn't get to it.", "The tobacco tin is empty. It still smells of worms.",
    { verbs: ["open", "take"], label: "Open the tobacco tin", text: "Somebody's fishing things, wound up tidily for next time.", give: p("in", [[{ template: "fishing_line" }], [{ template: "fishing_line" }, { template: "fish_hook" }]]) }, "A tobacco tin has been tucked under a root.") },
  cairn: { fits: ["wild"], not: ["town", "wet"], make: () => once("cairn", "the cairn", ["cairn", "stacked stones"], "Knee high and built with care. One of the lower stones doesn't carry any weight.", "The cairn's hiding place is empty. You put the stone back.",
    { verbs: ["open", "pull"], label: "Slide out the loose stone", text: "There's a tin behind it, left for whoever needed it.", give: [{ template: "matches" }, { template: "oat_bar" }] }, "Someone has built a cairn here.") },
  mailbox: { fits: ["farm", "road"], not: ["town"], make: p => { const n1 = p("n1", STREET_NAMES), n2 = p("n2", STREET_NAMES); return { name: "the mailbox", keywords: ["mailbox", "letter"], desc: `A mailbox on a post, its flag still up. ${n2.toUpperCase()}, it says, in stick-on letters. There's one letter in it.`,
    read: `"Dear ${n1}, ${p("body", ["the hens are laying again and I have nobody to tell.", "I know you said not to write.", "they say the post stops Friday, so this is quick.", "I found your good scissors. They were in the piano."])} ${p("end", ["Come when you can.", "Your room is as you left it.", "Don't come. It isn't safe.", "Love to the boys."])} ${n2}."`,
    states: [{ when: "!mailbox=gone", desc: `A mailbox on a post, its flag still up. ${n2.toUpperCase()}, it says, in stick-on letters. There's one letter in it.`, note: "A mailbox stands on its post, flag up." }] }; } },
  crate: { fits: ["road"], make: p => once("crate", "the shipping crate", ["shipping crate", "crate"], "It came off the back of something at speed. One side is stove in, not quite far enough.", "The crate is matchwood and straw.",
    { verbs: ["pry", "force"], label: "Lever the crate open", energy: 4, check: { stat: "str", dc: 11, fail: "The boards flex and hold." }, text: "The side gives, and straw spills out.", give: p("in", [[{ template: "canned_food" }, { template: "canned_soup" }], [{ template: "lamp_oil" }, { template: "lamp_wick" }], [{ template: "glass_jar" }, { template: "cider_vinegar" }]]) }, "A shipping crate lies where it fell.") },
  first_aid: { fits: ["built"], make: () => once("firstaid", "the first aid box", ["first aid box", "aid box"], "A white tin box screwed to the wall, its cross faded to pink.", "The first aid box is empty, down to the pins.",
    { verbs: ["open"], label: "Open the first aid box", text: "The good things went first. Not all of them.", give: [{ template: "gauze_roll" }, { template: "aspirin" }] }, "A first aid box is screwed to the wall.") },
  barrel: { fits: ["built", "farm"], not: ["dry"], make: () => ({ name: "the rain barrel", keywords: ["rain barrel", "barrel"], desc: "A blue plastic barrel under the drip, better than half full.", waterSource: { quality: "raw" }, states: [{ when: "!barrel=gone", desc: "A blue plastic barrel under the drip, better than half full.", note: "A rain barrel stands under the drip, better than half full." }] }) },
};

// ---------- Putting one together ----------

const ANIMALS: Record<Ground, string[]> = {
  town: ["feral_dog", "raccoon", "rat_swarm", "crow"], farm: ["rabbit", "red_fox", "feral_chicken", "crow", "feral_dog"], dry: ["coyote", "crow", "rabbit", "rattlesnake"],
  woods: ["deer", "raccoon", "gray_squirrel", "black_bear", "elk"], high: ["elk", "black_bear", "crow"], wet: ["heron", "canada_goose", "muskrat", "raccoon"], coast: ["crow", "raccoon", "canada_goose"],
};
const allowed = (s: AreaState, id: string) => !!TEMPLATES[id]?.npc && Number(s.worldFlags[`spawn:${id}`] ?? 1) > 0;
/** How many of the last places a traveller stopped at or passed won't come round again yet. */
export const WAYSIDE_MEMORY = 8;

/** Everywhere that would be believable here. A plain pause only ever finds somewhere to sit. */
export function placesFor(c: RouteCountry, kind: WaysideKind | "any"): string[] {
  return Object.keys(PLACES).filter(id => {
    const place = PLACES[id]!;
    if (place.on === "road" && !c.road || place.on === "path" && c.road) return false;
    if (!place.where.some(g => c.ground.has(g))) return false;
    return kind === "any" || (kind === "shelter" ? place.kind === "shelter" : place.kind !== "shelter");
  });
}

/** People who'd be out on this road and mean no harm: the same trades met elsewhere in these parts. */
function wayfarers(s: AreaState, c: RouteCountry): string[] {
  const habitats = new Set<string>(["road", ...(c.ground.has("woods") || c.ground.has("high") ? ["wild"] : [])]);
  const street = Object.entries(STREET_PEOPLE).filter(([, p]) => p.where.some(h => habitats.has(h)) && (!p.zones || p.zones.test(c.zone))).map(([id]) => id);
  const others = Object.keys(NEW_NPCS).filter(id => !NPC_HOMES[id]?.wildlife && NPC_HOMES[id]?.habitats.some(h => habitats.has(h)));
  return [...new Set([...street, ...others])].filter(id => {
    const npc = TEMPLATES[id]?.npc;
    return allowed(s, id) && ["survivor", "trader", "guard"].includes(npc?.role ?? "") && npc?.temper !== "aggressive";
  });
}

/** Settle what's there. `avoid` is where they've been lately. */
export function planWayside(s: AreaState, c: RouteCountry, kind: "rest" | "shelter" | "natural" | "friendly" | "hostile" | "ambush", seed: string, avoid: readonly string[] = []): WaysidePlan {
  const pick = <T>(what: string, xs: readonly T[]) => prosePick(`${seed}:${what}`, xs);
  const suited = placesFor(c, kind === "shelter" ? "shelter" : kind === "natural" || kind === "rest" ? "natural" : "any");
  const fresh = suited.filter(id => !avoid.includes(id));
  // Every kind of country has a marker by the way, so there is always something to fall back on.
  const place = pick("place", fresh.length ? fresh : suited.length ? suited : ["sign_shrine"]);
  let company: WaysideCompany = { kind: "none" };
  if (kind === "friendly") {
    const met = wayfarers(s, c), roll = pick("met", ["one", "one", "one", "one", "hurt", "pair"] as const);
    const plain = ["survivor", "drifter"].filter(id => allowed(s, id));
    const pool = met.length ? met : plain;
    const one = pool.length ? pick("who", pool) : undefined, survivor = plain[0] ?? one;
    if (one && survivor) company = roll === "hurt" ? { kind: "people", templates: [survivor], hurt: true }
      : { kind: "people", templates: roll === "pair" ? [one, survivor] : [one] };
  } else if ((kind === "shelter" || kind === "natural") && pick("beast", [true, false, false, false])) {
    const beasts = [...new Set([...c.ground].flatMap(g => ANIMALS[g]))].filter(id => allowed(s, id));
    if (beasts.length) company = { kind: "animal", template: pick("animal", beasts) };
  }
  return { place, look: pick("look", PLACES[place]!.look), company };
}

/** What a plain pause might turn up, and who might come by. Repeats make a thing likelier. */
export const PAUSES = [undefined, undefined, undefined, undefined, "supplies", "supplies", "supplies", "forage", "forage", "fish", "fish"] as const;
export const VISITORS = [undefined, undefined, undefined, undefined, undefined, "traveller", "traveller", "traveller", "animal", "danger"] as const;

/** Pulling over with nothing in sight: often just a place to sit, sometimes better or worse than that. */
export function planPause(s: AreaState, c: RouteCountry, seed: string, avoid: readonly string[] = [], near: { water: boolean; robbers: string[] } = { water: false, robbers: [] }): WaysidePlan {
  const pick = <T>(what: string, xs: readonly T[]) => prosePick(`${seed}:${what}`, xs);
  const plan = planWayside(s, c, "rest", seed, avoid);
  const suits = (test: (p: Place) => unknown) => {
    const all = placesFor(c, "any").filter(id => test(PLACES[id]!)), fresh = all.filter(id => !avoid.includes(id));
    return fresh.length ? fresh : all;
  };
  // In dry country and in town there has to be water marked nearby before there's a pond to fish.
  const fishing = c.ice ? [] : near.water || !c.ground.has("dry") && !c.ground.has("town") ? suits(p => p.fish) : [];
  let luck = pick("luck", PAUSES);
  if (luck === "fish" && !fishing.length || luck === "forage" && c.snow) luck = "supplies";
  if (luck) {
    const could = luck === "fish" ? fishing : luck === "forage" ? suits(p => p.kind === "natural" && (p.traits.includes("wild") || p.traits.includes("farm"))) : suits(p => p.finds);
    if (could.length) { plan.luck = luck; plan.place = pick("lucky", could); plan.look = pick("look", PLACES[plan.place]!.look); }
  }
  const roll = pick("visitor", VISITORS), after = pick("after", [1, 2, 3, 4, 6]);
  const beasts = [...new Set([...c.ground].flatMap(g => ANIMALS[g]))].filter(id => allowed(s, id));
  const savage = (id: string) => TEMPLATES[id]!.npc!.temper === "aggressive";
  if (roll === "traveller") {
    const met = planWayside(s, c, "friendly", seed).company;
    if (met.kind === "people" && !met.hurt) plan.visitor = { kind: "traveller", templates: met.templates, after };
  } else if (roll === "animal") {
    const tame = beasts.filter(id => !savage(id));
    if (tame.length) plan.visitor = { kind: "animal", templates: [pick("animal", tame)], after };
  } else if (roll === "danger") {
    const wild = beasts.filter(savage), robbed = near.robbers.length && (!wild.length || pick("danger", [true, false]));
    if (robbed) plan.visitor = { kind: "robbers", templates: near.robbers, after };
    else if (wild.length) plan.visitor = { kind: "animal", templates: [pick("savage", wild)], after };
  }
  return plan;
}

/** What they'd call what they're walking along. Nobody says "the route". */
export const wayWord = (road: boolean) => road ? "road" : "trail";
export const fillWay = (text: string, road: boolean) => text.replaceAll("{way}", wayWord(road));

/** How it looks from the road, before anybody decides to stop. */
export function sightWayside(plan: WaysidePlan, kind: string, seed: string, seeing: "clear" | "dark" | "fog", road = true): string {
  const way = wayWord(road), look = fillWay(plan.look, road);
  const first = seeing === "dark" ? `It's dark, but beside the ${way} you can just make out ${look}.`
    : seeing === "fog" ? `The fog thins for a moment, and beside the ${way} there's ${look}.`
      : `${prosePick(`${seed}:lead`, [`Just off the ${way} you see`, `A little way off the ${way} there's`, `Up ahead, beside the ${way}, there's`, "You come up on"])} ${look}.`;
  const who = plan.company;
  if (kind === "hostile") return `${first} Somebody's there with a weapon, watching the ${way}. They're far enough off to leave alone.`;
  if (who.kind === "animal") {
    if (who.template === "rattlesnake") return `${first} Something is rattling there.`;
    const name = TEMPLATES[who.template]!.name;
    return `${first} ${seeing === "clear" ? `${name[0]!.toUpperCase()}${name.slice(1)} got there first.` : "Something is moving about there."}`;
  }
  if (who.kind === "people") return `${first} ${who.hurt ? "Someone is sitting there, holding their side, and calls out to you." : who.templates.length > 1 ? "Two people are resting there. One raises an open hand." : "Someone is resting there, and raises an open hand."}`;
  return first;
}

/** The parts of the room that come from the place. The journey supplies the rest (journeys.ts). */
export function buildWayside(plan: WaysidePlan, c: RouteCountry, seed: string, origin: AreaDef, bare = false): WaysideRoom {
  const place = PLACES[plan.place] ?? PLACES.sign_shrine!;
  const pick: Choose = (what, xs) => prosePick(`${seed}:${what}`, xs);
  const [open, rest] = place.desc;
  // An unlucky pause finds a place to sit and nothing else.
  const own: Scenery[] = bare ? place.scenery.map(({ actions: _a, states: _s, ...sc }) => sc) : [...place.scenery];
  let growing = false;
  if (!bare) {
    const taken = new Set(own.flatMap(sc => [...sc.keywords, ...sc.name.split(" ")]));
    for (let i = 0, want = pick("left", plan.luck === "supplies" || plan.luck === "forage" ? [1, 1, 2] : [0, 1, 1, 1, 2, 2]); i < want; i++) {
      const could = Object.keys(LEAVINGS).filter(id => {
        const l = LEAVINGS[id]!;
        return !(l.grows && c.snow) && !(plan.luck === "forage" && i === 0 && !l.grows) && l.fits.some(f => place.traits.includes(f)) && !l.not?.some(g => c.ground.has(g)) && !l.make(pick).keywords.some(k => k.split(" ").some(w => taken.has(w)));
      });
      if (!could.length) continue;
      const leaving = LEAVINGS[pick(`left${i}`, could)]!, sc = leaving.make(pick);
      growing ||= !!leaving.grows;
      own.push(sc);
      for (const k of sc.keywords) for (const w of k.split(" ")) taken.add(w);
    }
  }
  const surface = place.surface ?? (baseSurface(origin) === "floor" ? "ground" : baseSurface(origin));
  const finds: Finds = structuredClone(bare || !place.finds ? { easy: [], medium: [], hard: [], resources: {} } : { easy: [], medium: [], hard: [], resources: {}, ...place.finds });
  // Where something edible has come up, 'forage' ought to find it.
  if (growing) finds.resources!.plants ??= ["wild_greens"];
  return {
    name: fillWay(pick("name", place.names), c.road), desc: fillWay(`${open[Math.max(0, place.look.indexOf(plan.look))] ?? open[0]!} ${pick("rest", rest)}`, c.road), surface,
    ...(place.within ? { within: place.within } : {}), ...(place.flammable ? { flammable: true } : {}),
    tags: [...new Set(["road", ...(place.traits.includes("wild") || !place.traits.includes("road") && !c.ground.has("town") ? ["wild"] : []), ...(place.tags ?? [])])],
    scenery: own.map(sc => structuredClone(sc)),
    finds,
    // Between towns there are no streets to light, and nothing to fell under a roof.
    environment: { ...c.env, ...(c.ground.has("town") ? {} : { buildingDensity: Math.min(c.env.buildingDensity, 0.05) }), ...(place.within ? { treeCover: Math.min(c.env.treeCover, 0.4) } : {}) },
    ...(plan.company.kind === "people" ? { fixtures: plan.company.templates } : {}),
    // One animal, from a population of one: hunting it leaves nothing to come back.
    ...(plan.company.kind === "animal" ? { spawns: [{ template: plan.company.template, max: 1, respawnMinutes: 100_000, wildlife: { capacity: 1 } }] } : {}),
  };
}
type WaysideRoom = Partial<AreaDef> & { name: string; desc: string; scenery: Scenery[] };
