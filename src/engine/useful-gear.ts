import { PRESERVATION_BUILDS, PRESERVATION_STATIONS, PRESERVATION_SUPPLIES } from "./preservation-catalog";
/**
 * Gear that does something: clean water, growing food, camping, getting out of trouble, and
 * tools that beat improvising. This file is the data; what each thing does is in gear-uses.ts.
 */
import type { Recipe, Template } from "./content";
import { GARDEN_CROPS } from "./homestead-catalog";
import { INSTRUMENT_ITEMS } from "./instruments";

type Attrs = Record<string, unknown>;

function thing(name: string, keywords: string[], desc: string, weight: number, value: number, more: Partial<Template> = {}): Template {
  return { kind: "item", name, keywords, desc, item: { weight, value }, ...more };
}
const tool = (tags: string[], more: Attrs = {}): Partial<Template> => ({ attrs: { tags, ...more } });
/** One package holding several uses. */
const uses = (n: number, emptyWeight: number, tags: string[] = [], more: Attrs = {}): Partial<Template> =>
  ({ portions: { remaining: n, total: n, emptyWeight }, attrs: { tags, ...more } });
/** Seeds come in stacks, and know what they grow into. */
const seeds = (crop: string, words: string[], desc: string): Template =>
  ({ kind: "item", name: `${crop} seeds`, keywords: [`${crop} seeds`, "seeds", "seed", ...words], desc, item: { weight: 0.02, value: 3, qty: 1 }, attrs: { tags: ["seed"] } });
/** Something built or set down that stays put. */
const structure = (name: string, keywords: string[], desc: string, weight: number, more: Partial<Template> = {}): Template =>
  ({ kind: "item", name, keywords, desc, fixed: true, item: { weight, value: 0 }, ...more, attrs: { structure: true, ...more.attrs } });

/** What each packet of seeds grows into. */
export const CROPS: Record<string, { template: string; plant: string; words: string[] }> = {
  ...GARDEN_CROPS,
  tomato_seeds: { template: "tomato", plant: "tomatoes", words: ["tomato", "tomatoes"] },
  corn_seeds: { template: "corn", plant: "corn", words: ["corn"] },
  potato_seeds: { template: "potato", plant: "potatoes", words: ["potato", "potatoes"] },
  yarrow_seeds: { template: "medicinal_herbs", plant: "yarrow", words: ["yarrow", "herbs"] },
};

/** Visible growth details; readiness and watering are described separately. */
export const CROP_DETAILS: Record<string, { sprouting: string; growing: string; ripe: string }> = {
  carrot_seeds: {
    sprouting: "Fine green leaves rise on slender stems.",
    growing: "Feathery tops spread above the soil, hiding the roots beneath.",
    ripe: "Full leaf tops mark the rows, with orange shoulders showing at the soil line.",
  },
  beet_seeds: {
    sprouting: "Small leaves stand on stems tinged with red.",
    growing: "Broad leaves overlap above the darkening root crowns.",
    ripe: "Rounded beet shoulders press up through the soil beneath the leaves.",
  },
  onion_seeds: {
    sprouting: "Slender green shoots curve above the earth.",
    growing: "Upright leaves crowd together as the bulbs swell beneath them.",
    ripe: "The bulb tops are broad and firm, with dry tips on the outer leaves.",
  },
  cabbage_seeds: {
    sprouting: "Small rounded leaves spread close to the soil.",
    growing: "The larger outer leaves curl around compact centers.",
    ripe: "Firm heads sit inside wide collars of outer leaves.",
  },
  pea_seeds: {
    sprouting: "Pairs of small leaves open on delicate stems.",
    growing: "Thin tendrils curl between the stems and leaves.",
    ripe: "Filled green pods hang beneath the leaves.",
  },
  squash_seeds: {
    sprouting: "Thick stems lift broad seed leaves above the soil.",
    growing: "Large leaves spread outward, shading much of the bed.",
    ripe: "Small, hard-skinned squashes rest beneath the sprawling leaves.",
  },
  radish_seeds: {
    sprouting: "Pairs of rounded leaves stand just above the earth.",
    growing: "Rough-edged leaves gather over brightening root crowns.",
    ripe: "Red shoulders show beneath the leaf stalks at the soil line.",
  },
  turnip_seeds: {
    sprouting: "Small green leaves open on short stems.",
    growing: "Broad leaves spread outward while the roots thicken below.",
    ripe: "Purple-topped roots push above the earth under their leafy crowns.",
  },
  leek_seeds: {
    sprouting: "Narrow green blades stand in small upright groups.",
    growing: "Long leaves fold around thickening pale stems.",
    ripe: "Sturdy pale stems support fans of blue-green leaves.",
  },
  kale_seeds: {
    sprouting: "Small leaves lift above the soil on wiry stems.",
    growing: "The leaves broaden and develop crinkled edges.",
    ripe: "Dark, deeply crinkled leaves spread from firm central stems.",
  },
  tomato_seeds: {
    sprouting: "Small pointed leaves open above slender stems.",
    growing: "Leafy stems branch around clusters of small green fruit.",
    ripe: "Ripe tomatoes show through the leaves in bright clusters.",
  },
  corn_seeds: {
    sprouting: "Folded green blades push upward through the soil.",
    growing: "Long leaves spread from upright stalks.",
    ripe: "Full ears sit against the stalks inside close green husks.",
  },
  potato_seeds: {
    sprouting: "Stout shoots carry clusters of small leaves.",
    growing: "Leafy stems spread over the bed, concealing the soil below.",
    ripe: "The lower leaves are yellowing above the hidden crop of tubers.",
  },
  yarrow_seeds: {
    sprouting: "Tiny divided leaves form low green tufts.",
    growing: "Fine leaves spread around taller central stems.",
    ripe: "Flat clusters of pale flowers rise above the fine foliage.",
  },
};

export const USEFUL_GEAR: Record<string, Template> = {
  ...PRESERVATION_SUPPLIES,
  ...INSTRUMENT_ITEMS,
  // ---------- Water ----------
  canteen: thing("a steel canteen", ["canteen", "flask"], "Dented steel in a canvas cover, with somebody's initials scratched out and somebody else's scratched in.", 1.8, 14, {
    food: { nutrition: 0, water: 40, drink: true }, portions: { remaining: 3, total: 3, emptyWeight: 0.3, keepEmpty: true }, attrs: { vessel: true },
  }),
  purification_tablets: thing("a strip of purification tablets", ["purification tablets", "water tablets", "purifiers", "tablets"], "Foil blisters, a tablet in each. The water tastes like a swimming pool afterward, and doesn't make you ill.", 0.05, 10, uses(6, 0.01, ["purify"])),
  cooking_pot: thing("a cooking pot", ["cooking pot", "pot", "saucepan"], "Blackened outside, scrubbed bright inside. The handle has been rewrapped more than once.", 1.2, 12, tool(["cookware"])),

  // ---------- Growing ----------
  tomato_seeds: seeds("tomato", [], "A folded paper envelope. On it, in pencil: GRANDMA'S. DON'T EAT THE LAST ONE."),
  corn_seeds: seeds("corn", [], "Dry yellow kernels in a pill bottle."),
  potato_seeds: { ...seeds("potato", ["seed potatoes"], "Little wrinkled potatoes, already sprouting in the dark of the bag."), name: "seed potatoes" },
  yarrow_seeds: seeds("yarrow", ["herb seeds"], "Fine as dust, in a twist of newspaper."),

  // ---------- Camping ----------
  sleeping_bag: thing("a down sleeping bag", ["sleeping bag", "bedroll"], "It leaks a feather now and then. Warm enough to make the ground seem reasonable.", 1.6, 28, { attrs: { warmth: 3, tags: ["bedding"] } }),
  wool_blanket: thing("a grey wool blanket", ["wool blanket", "blanket"], "Army surplus, itchy, and nearly indestructible.", 1.4, 14, { attrs: { warmth: 2, tags: ["bedding"] } }),
  tent: thing("a two-person tent", ["tent"], "Rolled tight in its sack. One pole has been splinted with a spoon.", 2.5, 45, tool(["shelter"])),
  camp_stove: thing("a folding camp stove", ["camp stove", "stove", "burner"], "A brass burner on three legs that folds flat. It isn't fussy about what it drinks.", 0.9, 32, tool(["cookware"])),

  // ---------- Medicine ----------
  charcoal_tablets: thing("a tin of activated charcoal", ["activated charcoal", "charcoal tablets", "antidote"], "Black tablets that turn your teeth black too. For when something you ate is winning.", 0.1, 14, uses(4, 0.04, ["antidote"])),
  first_aid_kit: thing("a first aid kit", ["first aid kit", "aid kit", "medkit"], "A red zip pouch: gauze, tape, proper scissors, and a folded card of instructions gone soft with reading.", 0.8, 32, uses(5, 0.2, ["medical:3"], { heals: "2d6+3" })),

  // ---------- Electronics ----------
  laptop: thing("a scuffed laptop", ["laptop", "notebook computer"], "Stickers from places that aren't there any more, one hinge held with tape. It wants a password.", 1.6, 34, tool(["interface"])),
  data_stick: thing("a data stick", ["data stick", "memory stick", "stick"], "A thumb-sized slab of plastic with somebody's whole working life on it. Collectors pay for these.", 0.02, 16, tool(["data"])),

  // ---------- Things to wear ----------
  sun_hat: thing("a wide-brimmed hat", ["wide-brimmed hat", "sun hat", "hat"], "Straw, with a brim you could shelter a cat under.", 0.2, 9, { wearable: { slot: "head", carry: 0 }, attrs: { shade: 0.6 } }),
  respirator: thing("a rubber respirator", ["respirator", "gas mask"], "Twin filters and a perished strap. Everyone sounds like bad news through it.", 0.6, 26, { wearable: { slot: "neck", carry: 0 }, attrs: { filtersAir: true } }),
  ghillie_cloak: thing("a ragged camouflage cloak", ["camouflage cloak", "ghillie", "cloak"], "Netting knotted with strips of burlap and dead grass. Lie down in it and you're a bush.", 1.2, 30, { wearable: { slot: "outer", carry: 0 }, attrs: { insulation: 0.5, stealth: 3, outdoorsOnly: true } }),
  soft_shoes: thing("a pair of soft-soled shoes", ["soft shoes", "soft-soled shoes", "shoes", "moccasins"], "Thin leather and no heel. You can feel every pebble, and nobody can hear you feel it.", 0.5, 16, { wearable: { slot: "feet", carry: 0 }, attrs: { stealth: 1 } }),
  work_gloves: thing("a pair of leather work gloves", ["work gloves", "leather gloves", "gloves"], "Stiff cowhide with scorched palms. You can put your hands into a pile of anything.", 0.2, 10, { wearable: { slot: "hands", carry: 0 }, attrs: { search: 1 } }),

  // ---------- Tools ----------
  claw_hammer: thing("a claw hammer", ["claw hammer", "hammer"], "Hickory handle, worn to the shape of a hand slightly bigger than yours.", 1.2, 14, { weapon: { damage: "1d6", styles: ["bash"] }, attrs: { tags: ["hammer:3", "pry:2"] } }),
  padlock: thing("a brass padlock", ["padlock", "lock"], "A sturdy padlock with its key tied to the shackle. Used when building a lockbox.", 0.2, 12, tool(["material"])),
  bow_saw: thing("a bow saw", ["bow saw", "wood saw"], "A coarse-toothed blade stretched across a steel frame. Use both hands to saw logs into rough planks.", 0.8, 24, tool(["saw:3", "blade:2"])),
  hatchet: thing("a camp hatchet", ["hatchet", "axe"], "A short-handled, one-handed axe for cutting small trees and splitting logs.", 1.3, 18, { weapon: { damage: "1d6+1", styles: ["slash", "bash"] }, attrs: { blade: true, tags: ["blade:2", "hammer:1", "chop:2"] } }),
  bolt_cutters: thing("a pair of bolt cutters", ["bolt cutters", "cutters"], "As long as your arm. Padlocks hate to see them coming.", 3, 30, tool(["unlock:3", "pry:1"])),
  multitool: thing("a folding multitool", ["multitool", "multi-tool", "pliers"], "Pliers, a blade, a file, and one attachment nobody has ever identified.", 0.25, 30, tool(["blade:1", "repair:1", "pry:1", "write:1"])),
  grappling_hook: thing("a grappling hook and line", ["grappling hook", "grapple"], "Three bent prongs on thirty feet of knotted rope.", 2.5, 24, tool(["climb:3"])),
  binoculars: thing("a pair of binoculars", ["binoculars", "field glasses"], "One eyepiece is cracked. The other is excellent.", 0.6, 28, tool(["scope"])),
  solar_charger: thing("a folding solar charger", ["solar charger", "solar panel", "charger"], "Four dark panels sewn into a canvas wallet, and a tangle of leads that fit nearly everything.", 0.7, 55, tool(["charger"])),
  game_call: thing("a wooden game call", ["game call", "deer call"], "Blow it right and it sounds like a lonely deer. Blow it wrong and it sounds like you.", 0.1, 10, tool(["lure"], { huntBonus: 4 })),
  fishing_rod: thing("a telescoping fishing rod", ["fishing rod", "rod"], "The reel clicks like a cricket. There's an old lure still hooked in the cork.", 0.6, 24, tool(["fishing:3"])),
  fish_trap: thing("a folding fish trap", ["fish trap", "fish basket"], "A wire basket with a funnel for a door. Easy to swim into.", 1, 16, tool(["trap"])),

  // ---------- Getting out of trouble ----------
  smoke_canister: thing("a smoke canister", ["smoke canister", "smoke bomb", "smoke grenade", "canister"], "Olive drab, with a ring pull and a stencilled warning about lawns.", 0.4, 18, tool(["deterrent"])),
  firecrackers: thing("a string of firecrackers", ["firecrackers", "bangers"], "Red paper, still dry. Every dog's least favourite day of the year.", 0.1, 8, tool(["deterrent", "flammable"])),
  pepper_spray: thing("a can of pepper spray", ["pepper spray", "mace"], "It fits in a fist. The nozzle has a little arrow, for people in a hurry.", 0.1, 20, uses(3, 0.05, ["deterrent"])),
  road_flare: thing("a road flare", ["road flare", "flare"], "A waxed red stick with a striker cap.", 0.3, 9, tool(["signal"])),

  // ---------- Keeping quiet ----------
  silencer: thing("a threaded silencer", ["silencer", "suppressor", "gun silencer"], "A blackened steel tube, heavier than it looks, with a thread cut inside one end. It fits a pistol or a rifle.", 0.4, 60, { attrs: { tags: ["quiet"] } }),
  string_silencers: thing("a pair of string silencers", ["string silencers", "bow silencers", "bow silencer"], "Two tufts of beaver fur on a loop of waxed thread. Tied into a bowstring, they soak up the twang.", 0.02, 14, { attrs: { tags: ["quiet"] } }),

  // ---------- Company ----------
  harmonica: thing("a dented harmonica", ["harmonica", "mouth organ"], "A pocket harmonica in C, its metal cover worn smooth at the edges. One reed catches unless you ease your breath.", 0.1, 14, tool(["music"])),
};

/** Placed in the world, never carried or sold. */
export const PLACED_GEAR: Record<string, Template> = {
  ...PRESERVATION_STATIONS,
  tarp_catchment: structure("a tarp rain catchment", ["tarp catchment", "rain catchment", "catchment", "rain collector"], "A clean tarp slung between stakes, with a deep fold to hold rainwater. Holds six drinks; fill a bottle or canteen to take water with you.", 3, tool(["flammable"])),
  lockbox: structure("a bolted lockbox", ["lockbox", "lock box", "strongbox"], "A steel-lined wooden box bolted down beside a stout stake. Its lock keeps stored supplies for its owner and their party.", 8, { container: { capacity: 40 } }),
  rain_barrel: structure("a rain barrel", ["rain barrel", "barrel"], "A planked barrel under a funnel of tarp.", 20, tool(["flammable"])),
  planter: structure("a planter box", ["planter box", "planter", "crops"], "A long box of dark earth.", 25, tool(["flammable"])),
  pitched_tent: structure("a pitched tent", ["tent", "pitched tent"], "Low, taut and faded. It hums a little in the wind.", 2.5, tool(["shelter", "flammable"])),
  fish_basket: structure("a sunken fish trap", ["fish trap", "fish basket"], "A wire basket on a line, down in the green water.", 1, { container: { capacity: 10 } }),
};

export const USEFUL_STOCK = Object.keys(USEFUL_GEAR);
/** Newer than most traders out there: added to their stock once (economy.ts). */
export const QUIET_STOCK = ["silencer", "string_silencers"];

export const USEFUL_RECIPES: Recipe[] = [
  ...PRESERVATION_BUILDS,
  { id: "tarp_catchment", keywords: ["tarp catchment", "rain catchment", "catchment", "rain collector"], makes: "tarp_catchment", uses: ["tarp", "paracord", "plank"], tools: ["blade"], place: true, desc: "Lash a tarp to stakes and fold it into a rainwater basin. Holds six drinks outdoors." },
  { id: "lockbox", keywords: ["lockbox", "lock box", "strongbox"], makes: "lockbox", uses: ["plank", "metal_plate", "fasteners", "padlock"], tools: ["hammer"], place: true, desc: "Line a wooden box with metal, fit a padlock, and bolt it down. Access is reserved for you and your party." },
  { id: "planter", keywords: ["planter box", "planter"], makes: "planter", uses: ["plank", "plank", "nails"], tools: ["hammer"], place: true,
    desc: "Nail two planks into a box and fill it with earth. Things grow in it." },
  { id: "rain_barrel", keywords: ["rain barrel", "barrel"], makes: "rain_barrel", uses: ["plank", "plank", "tarp", "nails"], tools: ["hammer"], place: true,
    desc: "A barrel of planks under a tarp funnel. It fills when it rains." },
  { id: "fish_trap", keywords: ["fish trap", "fish basket"], makes: "fish_trap", uses: ["wire", "wire", "paracord"],
    desc: "Weave wire into a basket fish can get into and not out of." },
  { id: "fishing_rod", keywords: ["fishing rod"], makes: "fishing_rod", uses: ["fishing_line", "firewood", "wire"], tools: ["blade"],
    desc: "Whittle a proper rod, with wire guides, for a fishing line." },
  { id: "grappling_hook", keywords: ["grappling hook", "grapple"], makes: "grappling_hook", uses: ["rope", "pipe", "wire"], tools: ["hammer"],
    desc: "Beat a pipe into prongs and tie it to a rope." },
  { id: "ghillie_cloak", keywords: ["camouflage cloak", "ghillie"], makes: "ghillie_cloak", uses: ["fabric_patch", "fabric_patch", "paracord", "wild_greens"], tools: ["sewing_kit"],
    desc: "Knot rags and greenery into a net you can wear." },
  { id: "silencer", keywords: ["silencer", "suppressor"], makes: "silencer", uses: ["pipe", "metal_plate", "fasteners", "rag", "rag"], tools: ["hammer", "repair"], skill: "mechanics",
    desc: "Stack plate baffles in a length of pipe and thread one end." },
  { id: "string_silencers", keywords: ["string silencers", "bow silencers", "bow silencer"], makes: "string_silencers", uses: ["hide", "sewing_thread"], tools: ["blade"],
    desc: "Bind strips of fur into tufts for a bowstring." },
  { id: "respirator", keywords: ["respirator"], makes: "respirator", uses: ["filter_cartridge", "rubber_sheet", "leather_strip"], tools: ["blade"],
    desc: "Cut a rubber mask around a filter cartridge." },
];
