/** A fictional Heartland district. Distances and terrain are authored gameplay values. */
import type { AreaDef, EnvironmentProfile, Exit, Scenery, Zone } from "../engine/types";
import type { PlaceSeed } from "./atlas";

export const CEDAR_VALE_ZONE: Zone = {
  id: "cedar_vale", name: "Cedar Vale", region: "heartland", hub: "cv_square",
  desc: "A mill settlement between Old Town's fields and the interstate: communal kitchens, terraced gardens, a quiet reservoir, and a lumber mill being reclaimed one room at a time.",
  environment: { terrain: "hills", biome: "temperate_forest", treeCover: 0.65, buildingDensity: 0.08, waterCover: 0.05, elevationM: 95 },
};

const building = (kind: NonNullable<EnvironmentProfile["building"]>["kind"], floors = 1): Partial<EnvironmentProfile> => ({
  treeCover: 0, waterCover: 0, building: { kind, material: "wood", condition: "damaged", floors },
});
const room = (id: string, name: string, desc: string, outdoor: boolean, rest: Omit<AreaDef, "id" | "name" | "desc" | "outdoor" | "zone" | "region">): AreaDef => ({
  id, name, desc, outdoor, zone: "cedar_vale", region: "oldtown", ...rest,
});
const stash = (key: string, name: string, desc: string, text: string, give: { template: string; qty?: number }[], keywords: string[] = []): Scenery => ({
  name, keywords: [key, ...keywords], desc,
  states: [{ when: `${key}=empty`, desc: `${name.replace(/^the /, "The ")} has been searched. Nothing usable remains.` }],
  actions: [{ verbs: ["search", "open"], label: `Search ${name}`, when: `!${key}=empty`, once: "area", light: true,
    set: { [key]: "empty" }, give, text }],
});

export const CEDAR_VALE_PLACES: PlaceSeed[] = [
  { id: "cv_commons", name: "Cedar Vale Commons", kind: "plaza" },
  { id: "cv_mill", name: "Cedar Vale Lumber Mill", kind: "industrial" },
  { id: "cv_ridge", name: "Cedar Ridge", kind: "trail" },
];

export const CEDAR_VALE_AREAS: AreaDef[] = [
  room("cv_lane", "Cedar Lane", "Windbreaks of cedar shelter a rutted lane. Old Town lies north across the fields; chimney smoke rises from a settlement to the south. A painted sign stands at the fork.", true, {
    pos: { x: 0, y: -2 },
    exits: [{ dir: "north", to: "fields", kind: "overland", overland: { hours: 1 }, distanceKm: 4, desc: "the lane back to Old Town" }, { dir: "south", to: "cv_square", kind: "road" }, { dir: "east", to: "cv_canal", kind: "trail" }, { dir: "southwest", to: "cv_infirmary", kind: "door" }],
    tags: ["wild"], environment: { terrain: "plains", treeCover: 0.5, elevationM: 70 },
    spawns: [{ template: "traveling_courier", max: 1, respawnMinutes: 90 }],
    scenery: [{ name: "the painted sign", keywords: ["sign", "fork", "directions"], desc: "White arrows on a board salvaged from a fence.", read: "CEDAR VALE south. INFIRMARY southwest. WATERWORKS east along the canal. OLD TOWN north: one hour on foot. The mill road and ridge trail reach the Starlite Motel: bring food, water, and a light." }],
    finds: { easy: ["firewood", "rag"], medium: ["paracord", "dried_apples"], hard: ["hiking_boots"] },
  }),
  room("cv_square", "Cedar Vale Commons", "A brick oven warms a square of patched timber houses. A caravan escort watches the approaches. The hall is open to visitors; a workshop stands east and an infirmary west. The old mill road starts south.", true, {
    place: "cv_commons", pos: { x: 0, y: 0 }, safe: true, tags: ["hub", "fire", "shelter", "lit"],
    environment: { terrain: "urban", treeCover: 0.2, buildingDensity: 0.5 },
    exits: [{ dir: "north", to: "cv_lane", kind: "road" }, { dir: "west", to: "cv_infirmary", kind: "door" }, { dir: "east", to: "cv_workshop", kind: "door" }, { dir: "south", to: "cv_mill_road", kind: "road" }, { dir: "in", to: "cv_hall", kind: "door" }],
    spawns: [{ template: "caravan_guard", max: 1, respawnMinutes: 60 }],
    scenery: [
      { name: "the brick oven", keywords: ["oven", "fire", "houses"], desc: "The communal oven stays warm. Anyone can cook beside it." },
      { name: "the route notice", keywords: ["notice", "routes", "noticeboard"], desc: "A charcoal sketch shows the settlement and its two paths around the mill.", read: "Meals in the hall; beds upstairs. Repairs east, treatment west. Gardens beyond the workshop. The canal and mill road meet at the old millpond. The reservoir trail climbs to the ridge; switchbacks reach the interstate. The mill cellar needs a light and its hatch is stuck." },
    ],
  }),
  room("cv_hall", "Millworkers' Hall", "Long tables have been scrubbed back to pale wood. A camp cook stirs a pot over the range. The sleeping loft is above; the commons are outside.", false, {
    place: "cv_commons", pos: { x: -0.8, y: 0.8 }, safe: true, tags: ["shelter", "fire", "lit"], environment: building("public", 2),
    exits: [{ dir: "out", to: "cv_square", kind: "door" }, { dir: "up", to: "cv_loft", kind: "climb" }],
    spawns: [{ template: "camp_cook", max: 1, respawnMinutes: 60 }],
    scenery: [{ name: "the range", keywords: ["range", "pot", "tables", "table"], desc: "A wood-fired range beside long shared tables. 'services cook' offers prepared meals from your ingredients; you can also cook at the fire yourself." }],
  }),
  room("cv_loft", "Hall Sleeping Loft", "Dry mattresses lie beneath the rafters, separated by curtains made from flour sacks. An itinerant tailor mends travel clothes beside the window. Rain ticks on a repaired roof. A small travel chest sits beside the stairs down to the hall.", false, {
    place: "cv_commons", pos: { x: -0.8, y: -0.3 }, safe: true, tags: ["shelter", "lit"], environment: building("public", 2),
    exits: [{ dir: "down", to: "cv_hall", kind: "climb" }],
    spawns: [{ template: "itinerant_tailor", max: 1, respawnMinutes: 90 }],
    scenery: [stash("travel chest", "the travel chest", "A chalk label says TAKE WHAT YOU NEED. A few donated travel supplies remain.", "You recover a wool beanie and trail mix from the donated supplies.", [{ template: "wool_beanie" }, { template: "trail_mix" }], ["chest", "donations"]),
      { name: "the mattresses", keywords: ["mattress", "mattresses", "beds", "curtains", "sacks"], desc: "Dry bedding under an intact roof. A sheltered place to rest or sleep." }],
  }),
  room("cv_infirmary", "Cedar Vale Infirmary", "A field medic has turned a former schoolroom into a treatment room. Fresh cloth dries beside the stove. Doors lead east to the commons and northeast onto Cedar Lane.", false, {
    pos: { x: -2, y: 0 }, safe: true, tags: ["shelter", "lit", "loot:medical"], environment: building("public"),
    exits: [{ dir: "east", to: "cv_square", kind: "door" }, { dir: "northeast", to: "cv_lane", kind: "door" }],
    spawns: [{ template: "field_medic", max: 1, respawnMinutes: 60 }],
    scenery: [{ name: "the treatment room", keywords: ["treatment room", "cloth", "stove", "schoolroom"], desc: "Clean cloth, warmed water, and a place to sit. 'services medic' lists available treatment." }],
    finds: { easy: ["rag", "paper"], medium: ["bandage", "fabric_patch"], hard: ["acetaminophen"] },
  }),
  room("cv_workshop", "Cooperative Workshop", "A salvage mechanic works beneath a roof patched with sheet metal. Tins of fittings surround a scarred workbench. The gardens are east, the canal north, and the commons west.", false, {
    pos: { x: 2, y: 0 }, safe: true, tags: ["shelter", "lit", "loot:tools"], environment: building("industrial"),
    exits: [{ dir: "west", to: "cv_square", kind: "door" }, { dir: "north", to: "cv_canal", kind: "door" }, { dir: "east", to: "cv_gardens", kind: "door" }],
    spawns: [{ template: "salvage_mechanic", max: 1, respawnMinutes: 90 }],
    scenery: [{ name: "the workbench", keywords: ["workbench", "bench", "tins", "fittings"], desc: "The mechanic's fittings are sorted and priced. Use 'list mechanic' to shop or 'services mechanic' for repairs." }],
    finds: { easy: ["scrap", "fasteners"], medium: ["wire", "rubber_sheet"], hard: ["repair_kit"] },
  }),
  room("cv_gardens", "Terraced Kitchen Gardens", "Raised beds step down toward the canal, edged with old roof tiles. A traveling herbalist tends the upper terrace. The workshop is west; a narrow path reaches the weir to the north.", true, {
    pos: { x: 4, y: 0 }, safe: true, tags: ["water", "loot:food", "loot:medical"], environment: { terrain: "plains", treeCover: 0.2, buildingDensity: 0.1, waterCover: 0.1 },
    exits: [{ dir: "west", to: "cv_workshop", kind: "door" }, { dir: "north", to: "cv_weir", kind: "trail" }],
    spawns: [{ template: "herbalist", max: 1, respawnMinutes: 90 }],
    scenery: [stash("harvest hamper", "the harvest hamper", "A woven hamper holds the day's spare harvest. A tag offers it to passing travelers.", "You take out three potatoes and a bundle of medicinal herbs, leaving the hamper empty.", [{ template: "potato", qty: 3 }, { template: "medicinal_herbs" }], ["hamper", "harvest"]),
      { name: "the raised beds", keywords: ["beds", "terrace", "tiles"], desc: "Young crops grow behind windbreaks. Spare produce goes in the harvest hamper; the herbalist trades prepared supplies." }],
    finds: { easy: ["rag", "firewood"], medium: ["medicinal_herbs", "potato"], hard: ["grain"] },
  }),
  room("cv_canal", "Alder Canal Walk", "A narrow canal threads between alder roots and the backs of the settlement's workshops. A towpath leads west to Cedar Lane and east to the weir. Steps climb south into the workshop.", true, {
    pos: { x: 2, y: -2 }, tags: ["water", "wild"], environment: { terrain: "wetlands", waterCover: 0.4, treeCover: 0.7, elevationM: 78 },
    exits: [{ dir: "west", to: "cv_lane", kind: "trail" }, { dir: "east", to: "cv_weir", kind: "trail" }, { dir: "south", to: "cv_workshop", kind: "door" }],
    spawns: [{ template: "raccoon", max: 1, respawnMinutes: 90, wildlife: { capacity: 3 } }],
    finds: { easy: ["murky_water", "firewood"], medium: ["fish", "rope"], hard: ["fishing_line"], resources: { water: ["murky_water"], wood: ["firewood"] } },
    views: { east: "The towpath reaches a low concrete weir. Higher ground rises behind it.", water: "Tiny fish turn beneath a film of fallen leaves." },
  }),
  room("cv_weir", "Old Concrete Weir", "Water spills over a low concrete lip into the canal. A service cabinet sits above the spray. Trails run north to the reservoir, south to the gardens, and southwest toward the millpond.", true, {
    pos: { x: 4, y: -2 }, tags: ["water", "loot:tools"], environment: { terrain: "industrial", waterCover: 0.5, treeCover: 0.3, elevationM: 90 },
    exits: [{ dir: "west", to: "cv_canal", kind: "trail" }, { dir: "south", to: "cv_gardens", kind: "trail" }, { dir: "north", to: "cv_reservoir", kind: "trail", distanceKm: 0.8 }, { dir: "southwest", to: "cv_millpond", kind: "trail", distanceKm: 0.7 }],
    scenery: [{ name: "the service cabinet", keywords: ["cabinet", "service cabinet"], desc: "A swollen cabinet door protects replacement filter supplies. A prying tool will lift its bent latch.",
      states: [{ when: "cv_cabinet=empty", desc: "The service cabinet hangs open and empty." }],
      actions: [{ verbs: ["pry", "open", "search"], label: "Lift the bent cabinet latch", when: "!cv_cabinet=empty", needs: { item: "pry" }, light: true, energy: 3, once: "area",
        set: { cv_cabinet: "empty" }, give: [{ template: "filter_cartridge" }, { template: "rubber_sheet", qty: 2 }], text: "The latch lifts. You recover a sealed filter cartridge and two rubber sheets." }] }],
  }),
  room("cv_reservoir", "Cedar Reservoir Shore", "Still water fills a long basin between wooded slopes. A derelict skiff rests above the waterline. The weir lies south; an uphill trail follows the east bank toward an observation platform.", true, {
    pos: { x: 4, y: -4 }, tags: ["water", "wild"], environment: { terrain: "coast", treeCover: 0.75, waterCover: 0.65, elevationM: 105 },
    exits: [{ dir: "south", to: "cv_weir", kind: "trail", distanceKm: 0.8 }, { dir: "east", to: "cv_lookout", kind: "trail", distanceKm: 1.2 }],
    spawns: [{ template: "deer", max: 2, respawnMinutes: 90, wildlife: { capacity: 6 } }],
    scenery: [stash("skiff", "the derelict skiff", "The hull is split, but a tackle pouch is wedged beneath a seat.", "You free fishing hooks and a coil of paracord from the ruined skiff.", [{ template: "fish_hook", qty: 4 }, { template: "paracord" }], ["boat", "tackle pouch"])],
    finds: { easy: ["murky_water", "firewood", "feather"], medium: ["fish", "medicinal_herbs"], hard: ["fishing_line"], resources: { water: ["murky_water"], wood: ["firewood"] } },
    views: { water: "Reeds fringe the shallow bank. The water is untreated, even where it looks clear.", east: "A timber lookout stands above the treeline." },
  }),
  room("cv_lookout", "Cedar Ridge Lookout", "A roofed observation platform stands above the treeline. A trail ranger watches the valley. A weatherproof box is bolted beneath a bench; the reservoir trail descends west and the switchbacks fall away below.", true, {
    place: "cv_ridge", pos: { x: 7, y: -4 }, tags: ["shelter"], environment: { terrain: "hills", treeCover: 0.05, buildingDensity: 0.01, elevationM: 260 },
    exits: [{ dir: "west", to: "cv_reservoir", kind: "trail", distanceKm: 1.2 }, { dir: "down", to: "cv_switchbacks", kind: "trail", distanceKm: 0.8 }],
    spawns: [{ template: "trail_ranger", max: 1, respawnMinutes: 90 }],
    scenery: [stash("weatherproof box", "the weatherproof box", "An emergency supply box beneath a broad bench. Its catches have survived the weather.", "Inside are a weather receiver, a battery pack, and a folded tarp.", [{ template: "weather_radio" }, { template: "radio_battery" }, { template: "tarp" }], ["box", "bench"]),
      { name: "the route plaque", keywords: ["plaque", "routes"], desc: "A scratched metal plaque shows the ridge paths.", read: "Reservoir west. Mill road down, then west. Starlite Motel down, then east: one hour. High ground gives radios a clearer path; weather and transmitter power still matter." }],
    views: { view: "Cedar Vale's roofs cluster below. Beyond the mill, the interstate cuts a pale line through the trees.", east: "The motel's skeletal sign breaks the eastern treeline." },
  }),
  room("cv_switchbacks", "Cedar Ridge Switchbacks", "The path zigzags through firs and mossy rock. One branch climbs to the observation platform; another descends west to the mill road. East, a long forestry track reaches the Starlite Motel.", true, {
    place: "cv_ridge", pos: { x: 7, y: -1 }, tags: ["wild"], environment: { terrain: "hills", treeCover: 0.9, elevationM: 170 },
    exits: [{ dir: "up", to: "cv_lookout", kind: "trail", distanceKm: 0.8 }, { dir: "west", to: "cv_mill_road", kind: "trail", distanceKm: 1.2 }, { dir: "east", to: "i_motel", kind: "overland", overland: { hours: 1 }, distanceKm: 4, desc: "the forestry track to the Starlite Motel" }],
    spawns: [{ template: "coyote", max: 1, respawnMinutes: 100, wildlife: { capacity: 3 } }, { template: "rabbit", max: 2, respawnMinutes: 45, wildlife: { capacity: 6 } }],
    finds: { easy: ["firewood", "feather"], medium: ["medicinal_herbs", "dried_apples"], hard: ["paracord"] },
  }),
  room("cv_mill_road", "Old Mill Road", "Wheel ruts hold black water beneath overhanging branches. The settlement is north and the mill yard south. A ridge path turns east; the millpond lies beyond the yard.", true, {
    pos: { x: 0, y: 2 }, tags: ["wild", "loot:scrap"], environment: { terrain: "hills", treeCover: 0.8, elevationM: 85 },
    exits: [{ dir: "north", to: "cv_square", kind: "road" }, { dir: "east", to: "cv_switchbacks", kind: "trail", distanceKm: 1.2 }, { dir: "south", to: "cv_mill_yard", kind: "road" }],
    spawns: [{ template: "red_fox", max: 1, respawnMinutes: 100, wildlife: { capacity: 3 } }],
    finds: { easy: ["firewood", "scrap"], medium: ["nails", "plank"], hard: ["shovel"] },
  }),
  room("cv_mill_yard", "Cedar Vale Mill Yard", "Grass grows between long stacks of sawn timber. A scrap prospector sorts loose hardware beside the loading ramp. The saw hall opens east, the pond lies west, and the road returns north to the settlement.", true, {
    place: "cv_mill", pos: { x: 0, y: 4 }, tags: ["loot:scrap", "loot:tools"], environment: { terrain: "industrial", treeCover: 0.15, buildingDensity: 0.35, elevationM: 75 },
    exits: [{ dir: "north", to: "cv_mill_road", kind: "road" }, { dir: "west", to: "cv_millpond", kind: "trail" }, { dir: "east", to: "cv_saw_hall", kind: "door" }],
    spawns: [{ template: "scrap_prospector", max: 1, respawnMinutes: 90 }],
    scenery: [stash("timber stack", "the timber stack", "Most of the stack is rotten. Two dry boards remain under a small waterproof cover.", "You sort out two sound planks and a handful of nails. The other boards crumble under your fingers.", [{ template: "plank", qty: 2 }, { template: "nails" }], ["timber", "stack", "boards", "ramp", "hardware"])],
    finds: { easy: ["scrap", "firewood", "nails"], medium: ["plank", "fasteners", "metal_plate"], hard: ["crowbar", "repair_kit"] },
  }),
  room("cv_saw_hall", "Silent Saw Hall", "Stopped machinery fills a long timber hall. A ladder reaches the overhead gantry; a service hatch is set into the floor. Shafts of daylight catch dust above the saw beds. The yard is west.", false, {
    place: "cv_mill", pos: { x: 2, y: 4 }, tags: ["loot:tools", "loot:scrap"], environment: building("industrial", 2),
    exits: [{ dir: "west", to: "cv_mill_yard", kind: "door" }, { dir: "up", to: "cv_gantry", kind: "climb" }, { dir: "down", to: "cv_cellar", kind: "door", opensWhen: "cv_hatch=open", closedMsg: "The service hatch is stuck. 'inspect hatch' shows ways to open it; bring a light for the cellar." }],
    spawns: [{ template: "depot_looter", max: 1, respawnMinutes: 120 }],
    scenery: [{ name: "the service hatch", keywords: ["hatch", "service hatch"], entrance: "down", desc: "Rust binds the latch. Lubricant can free it, or a prying tool can force it at some risk to your hands.",
      states: [{ when: "cv_hatch=open", desc: "The hatch is open. The cellar ladder is clear.", note: "The service hatch stands open above the dark cellar." }, { when: "!cv_hatch=open", desc: "A rusted latch holds the hatch shut. Oil it or pry it free.", note: "The service hatch is still stuck shut." }],
      actions: [
        { verbs: ["oil", "grease"], label: "Free the latch with lubricant", when: "!cv_hatch=open", needs: { item: "lubricant", consume: true }, energy: 3, light: true, set: { cv_hatch: "open" }, text: "You work lubricant into the latch and lift the hatch. A ladder descends into darkness." },
        { verbs: ["pry", "open"], label: "Force the rusted latch", when: "!cv_hatch=open", needs: { item: "pry" }, energy: 6, light: true,
          check: { stat: "str", skill: "crafting", dc: 13, damage: 3, retryMinutes: 5, fail: "The tool slips against your knuckles. The hatch stays shut." }, set: { cv_hatch: "open" }, text: "The latch gives with a snap. You lift the hatch clear of the cellar ladder." },
      ] }, { name: "the stopped machinery", keywords: ["machinery", "saw", "saws", "saw beds", "ladder"], desc: "The saws have no power. Loose material is best recovered from the mill yard; the gantry winch may still lower its maintenance bundle." }],
    finds: { easy: ["scrap", "fasteners"], medium: ["wire", "copper_coil"], hard: ["metal_plate", "gun_oil"] },
  }),
  room("cv_gantry", "Overhead Mill Gantry", "A narrow platform overlooks the saw hall. A hand winch projects beyond the railing, faded maintenance markings covering its housing. The ladder back down is intact.", false, {
    place: "cv_mill", pos: { x: 3, y: 3 }, tags: ["loot:tools"], environment: building("industrial", 2),
    exits: [{ dir: "down", to: "cv_saw_hall", kind: "climb" }],
    scenery: [{ name: "the hand winch", keywords: ["winch", "hand winch", "bundle", "linkage", "railing"], desc: "Two packets of fasteners and a coil of wire would replace the missing linkage fittings. Repair it, then lower the bundle onto the platform.",
      states: [{ when: "cv_bundle=taken", desc: "The empty sling rests on the platform. The maintenance supplies have been recovered.", note: "The winch sling is empty." }, { when: "cv_winch=repaired", desc: "The drive linkage is repaired. The bundle can be lowered onto the platform.", note: "The repaired winch is ready to lower its bundle." }, { when: "!cv_winch=repaired", desc: "The hand winch holds a maintenance bundle beyond the railing. Two packets of fasteners and a coil of wire would repair its missing linkage fittings.", note: "A maintenance bundle hangs from a winch with missing linkage fittings." }],
      actions: [
        { verbs: ["repair", "fix"], label: "Repair the drive linkage", when: "!cv_winch=repaired", materials: [{ template: "fasteners", qty: 2 }, { template: "wire", qty: 1 }], energy: 4, light: true, set: { cv_winch: "repaired" }, text: "You secure the linkage with wire and replacement fittings. The winch turns freely now." },
        { verbs: ["lower", "turn", "pull"], label: "Lower and unpack the maintenance bundle", when: "cv_winch=repaired,!cv_bundle=taken", notYet: "Repair the drive linkage before lowering the bundle.", energy: 3, light: true, once: "area", set: { cv_bundle: "taken" }, give: [{ template: "headlamp" }, { template: "battery_cells", qty: 2 }, { template: "metal_plate", qty: 3 }], text: "You lower the sling onto the platform and unpack a headlamp, battery cells, and metal plates." },
      ] }],
    views: { down: "The saw hall lies beneath the platform. The ladder provides a clear way back." },
  }),
  room("cv_cellar", "Mill Maintenance Cellar", "Cold brick walls surround a dry equipment locker. Water drips somewhere behind the foundations. The ladder leads directly back up to the saw hall.", false, {
    place: "cv_mill", pos: { x: 3, y: 5 }, dark: true, tags: ["shelter", "loot:tools"], environment: { ...building("industrial"), terrain: "underground", building: { kind: "industrial", material: "masonry", condition: "damaged", floors: 1 }, elevationM: 70 },
    exits: [{ dir: "up", to: "cv_saw_hall", kind: "climb" }],
    spawns: [{ template: "rat_swarm", max: 1, respawnMinutes: 60 }],
    scenery: [stash("equipment locker", "the equipment locker", "The lock has long since broken. Its rubber seal kept the contents dry.", "The locker yields an equipment repair kit, lamp oil, and a canvas work coat.", [{ template: "repair_kit" }, { template: "lamp_oil", qty: 2 }, { template: "canvas_coat" }], ["locker"])],
    finds: { easy: ["scrap", "rag"], medium: ["rubber_sheet", "lamp_wick"], hard: ["oil_lantern"] },
  }),
  room("cv_millpond", "Reed-fringed Millpond", "A drowned log boom lies in the reeds. The mill yard is east; a boardwalk curves northeast toward the weir, completing a loop through the valley.", true, {
    pos: { x: -2, y: 4 }, tags: ["water", "wild"], environment: { terrain: "wetlands", biome: "wetland", treeCover: 0.6, waterCover: 0.7, elevationM: 72 },
    exits: [{ dir: "east", to: "cv_mill_yard", kind: "trail" }, { dir: "northeast", to: "cv_weir", kind: "trail", distanceKm: 0.7 }],
    spawns: [{ template: "wild_boar", max: 1, respawnMinutes: 100, wildlife: { capacity: 3 } }],
    scenery: [{ name: "the drowned log boom", keywords: ["boom", "log boom", "logs", "reeds", "boardwalk"], desc: "Old floating timbers have settled into the mud. The boardwalk skirts them; splashing through the reeds may disturb the animals." }],
    finds: { easy: ["murky_water", "firewood"], medium: ["fish", "feather", "medicinal_herbs"], hard: ["rope"], resources: { water: ["murky_water"], wood: ["firewood"] } },
  }),
];

const ENTRANCES: Record<string, Exit> = {
  fields: { dir: "south", to: "cv_lane", kind: "overland", overland: { hours: 1 }, distanceKm: 4, desc: "Cedar Lane to Cedar Vale" },
  i_motel: { dir: "west", to: "cv_switchbacks", kind: "overland", overland: { hours: 1 }, distanceKm: 4, desc: "the forestry track to Cedar Vale" },
};

/** Append only: existing exits, spawners, and scenery keep their saved identities. */
export function withCedarValeEntrance(area: AreaDef): AreaDef {
  const exit = ENTRANCES[area.id];
  if (!exit) return area;
  return { ...area, exits: [...area.exits, exit], desc: `${area.desc} ${area.id === "fields" ? "South, Cedar Lane leads to the mill settlement of Cedar Vale." : "A forestry track runs west from the motel toward Cedar Vale's ridge."}` };
}
