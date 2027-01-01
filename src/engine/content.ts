import { CONSTRUCTION_ITEMS, CONSTRUCTION_STOCK } from "./construction-catalog";
import { PACK_ITEMS, PACK_RECIPES, registerPackShops } from "./pack-catalog";
import { rebalanceBeverage } from "./beverage-balance";
import { PRESERVED_FOODS } from "./preservation-catalog";
import { CAMP_KITCHEN_MEALS, CAMP_KITCHEN_RECIPES } from "./camp-kitchen";
import { FISH_MEALS, FISH_RECIPES } from "./fish-meals";
import { ENERGY_SNACKS, ENERGY_SNACK_STOCK } from "./energy-snacks";
import { WORKSHOP_ITEMS, WORKSHOP_STOCK, WORKSHOP_SPECIALIST_STOCK, WORKSHOP_RECIPES, WORKSHOP_COOKING } from "./workshop-catalog";
import { OUTFITTING_ITEMS, OUTFITTING_STOCK, OUTFITTING_SPECIALIST_STOCK, OUTFITTING_RECIPES } from "./outfitting-catalog";
import { REEDBANK_ITEMS, REEDBANK_RECIPES, REEDBANK_COOKING, REEDBANK_STOCK, REEDBANK_SPECIALIST_STOCK } from "./reedbank-catalog";
import { ORCHARD_ITEMS, ORCHARD_RECIPES, ORCHARD_COOKING, ORCHARD_STOCK, ORCHARD_SPECIALIST_STOCK } from "./orchard-catalog";
// The content catalog: item and NPC templates, crafting recipes. Pure data, so
// it can later move to JSON files or a world-builder tool without code changes.

import { EXPEDITION_GEAR, EXPEDITION_STOCK, EXPEDITION_RECIPES } from "./expedition-gear";
import { CANNED_ADDITIONS, EVERYDAY_ITEMS, EVERYDAY_MEALS, EVERYDAY_RECIPES, EVERYDAY_SPECIALIST_STOCK, EVERYDAY_STOCK, PANTRY_ADDITIONS } from "./everyday-catalog";
import { GARDEN_MEALS, HOMESTEAD_ITEMS, HOMESTEAD_RECIPES, HOMESTEAD_SPECIALIST_STOCK, HOMESTEAD_STOCK } from "./homestead-catalog";
import { APOTHECARY_ITEMS, APOTHECARY_RECIPES, APOTHECARY_STOCK, APOTHECARY_SPECIALIST_STOCK } from "./apothecary-catalog";
import type { Entity, Skill } from "./types";
import { NPC_CALLERS, NPC_CATALOG } from "./npc-catalog";
import { REFRESHMENTS, REFRESHMENT_STOCK } from "./refreshments";
import { FIELD_GEAR, FIELD_STOCK } from "./field-gear";
import { PLACED_GEAR, USEFUL_GEAR, USEFUL_RECIPES, USEFUL_STOCK } from "./useful-gear";
import { TACKLE_ITEMS, TACKLE_RECIPES, TACKLE_SPECIALIST_STOCK, TACKLE_STOCK } from "./tackle-catalog";
import { TIMEPIECES, TIMEPIECE_STOCK } from "./timepieces";
import { OPTICS, RAIL_ACCESSORIES, OPTIC_RECIPES, OPTIC_SPECIALIST_STOCK, OPTIC_STOCK } from "./optics";
import { AMMUNITION, AMMO_IDS, FIREARMS, FIREARM_IDS, FIREARM_STOCK, registerFirearmShops } from "./firearms";
import { rebalanceCatalogWeights } from "./item-weights";
import { EMPTY_PLASTIC_BOTTLE } from "./plastic-bottles";
import { ENEMY_PACKS, type InventoryRoll } from "./npc-inventory";

export interface Template extends Omit<Entity, "id" | "loc" | "updatedAt" | "template"> {
  /** Templates created inside this one (NPC gear, container contents). */
  inventory?: string[];
  /** Extra carried items chosen at spawn; saved and looted like ordinary inventory. */
  randomInventory?: readonly InventoryRoll[];
  /** Templates to create and equip. */
  wield?: string;
  wear?: string;
  /** Worn or held besides the armor: a shield, a helmet. */
  gear?: string[];
  /** Some of these carry a gun: the chance, the guns to pick from, and how many rounds they have on them. */
  sidearm?: { chance: number; guns: string[]; rounds?: [number, number] };
}

export interface Recipe {
  id: string;
  /** What you type: "craft bandage". */
  keywords: string[];
  makes: string;
  /** Template ids consumed (repeat an id to need more than one). */
  uses: string[];
  /** Needed but not consumed: a template id, or a capability ("binding", "blade"). */
  tools?: string[];
  /** Group members (including you) who must be present to help. Rewards teamwork. */
  people?: number;
  /** Put the result on the ground here instead of in your pack (campfires). */
  place?: boolean;
  /** Something that has to be here to make it (a workbench). */
  station?: string;
  /** Consume ingredient servings instead of whole packages. */
  portions?: boolean;
  fire?: boolean;
  skill?: Skill;
  desc: string;
}

export interface CookingRecipe {
  id: string;
  keywords: string[];
  makes: string;
  /** One entry per ingredient unit; repeat a template to require more than one. */
  uses: string[];
  servings: number;
  desc: string;
}

const npcStats = (hp: number, str = 10, agi = 10, end = 10, wits = 10) => ({ hp, maxHp: hp, str, agi, end, wits });

/** Shelf-stable foods stocked by wandering traders and found in old stores. */
export const PANTRY_FOODS = ["canned_food", "canned_soup", "canned_peaches", "canned_sardines", "crackers", "peanut_butter", "trail_mix", "dried_apples", "ration_pack", ...Object.keys(PANTRY_ADDITIONS)];

/** What people around the pump house and the rail yard know. */
const OLD_TOWN_TALK = [
  "\"The rats under the pump house are getting worse. Mara could use help.\"",
  "\"Rust Gang hangs around the overpass. Never go there alone.\"",
  "\"I saw deer out past the rail yard. Don't hunt them all, or there'll be none next month.\"",
  "\"Some lockers here still lock. Claim one with your crew and keep your stuff safe.\"",
];

export const TEMPLATES: Record<string, Template> = {
  ...FISH_MEALS,
  // ---------- Items ----------
  scrap: {
    kind: "item", name: "scrap", keywords: ["scrap", "coins"],
    desc: "Salvaged bolts, wire and circuit boards. Everyone still takes scrap.",
    item: { weight: 0, value: 1, qty: 1 },
    attrs: { tags: ["material", "currency"] },
  },
  dollars: {
    kind: "item", name: "dollars", keywords: ["dollars", "dollar", "cash", "money", "bills", "bucks"],
    desc: "Creased US banknotes. Still the money most people quote prices in, though nobody is sure what it's worth.",
    item: { weight: 0, value: 0.2, qty: 1 },
    attrs: { tags: ["currency"] },
  },
  canned_food: {
    kind: "item", name: "a dented can of beans", keywords: ["beans", "can", "tin", "food"],
    desc: "The label is gone, but it sloshes like beans.",
    item: { weight: 1, value: 4 }, food: { nutrition: 40, water: 5, energy: 12 },
  },
  canned_soup: {
    kind: "item", name: "a can of vegetable soup", keywords: ["soup", "vegetable", "can", "tin", "food"],
    desc: "Carrots, potatoes and tiny alphabet pasta. A light meal with plenty of broth; fine cold if there's no fire.",
    item: { weight: 0.8, value: 4 }, food: { nutrition: 25, water: 25, energy: 8 },
  },
  canned_peaches: {
    kind: "item", name: "a tin of peaches", keywords: ["peaches", "peach", "fruit", "tin", "can", "food"],
    desc: "Peach halves in syrup, under a faded orchard label. Sweet, juicy and a welcome change.",
    item: { weight: 0.6, value: 4 }, food: { nutrition: 25, water: 15, energy: 8 },
  },
  canned_sardines: {
    kind: "item", name: "a tin of sardines", keywords: ["sardines", "sardine", "tin", "can", "food"],
    desc: "Little silver fish packed in oil in a pull-ring tin. Filling for their size, but salty.",
    item: { weight: 0.3, value: 4 }, food: { nutrition: 30, water: -5, energy: 10 },
  },
  crackers: {
    kind: "item", name: "a packet of oat crackers", keywords: ["crackers", "cracker", "oat", "packet", "snack", "food"],
    desc: "Dry, sturdy crackers in a waxed sleeve. Easy to carry, better with a drink.",
    item: { weight: 0.2, value: 2 }, food: { nutrition: 18, water: -5, energy: 6 },
  },
  peanut_butter: {
    kind: "item", name: "a small jar of peanut butter", keywords: ["peanut", "peanut butter", "butter", "jar", "food"],
    desc: "The oil has separated, but a stir brings it together. A dense meal in a small jar; you'll want water afterward.",
    item: { weight: 0.5, value: 6 }, food: { nutrition: 45, water: -10, energy: 16 },
  },
  trail_mix: {
    kind: "item", name: "a pouch of trail mix", keywords: ["trail mix", "mix", "nuts", "raisins", "snack", "food"],
    desc: "Peanuts, raisins and a few stubborn chocolate chips in a resealable pouch. Good walking food.",
    item: { weight: 0.25, value: 5 }, food: { nutrition: 30, water: -5, energy: 14 },
  },
  apple: {
    kind: "item", name: "an apple", keywords: ["apple", "fruit", "food"],
    desc: "Small, freckled and hard. A wormhole on one side: the worm thought it was good.",
    item: { weight: 0.2, value: 1 }, food: { nutrition: 10, water: 6, energy: 3 },
  },
  fig: {
    kind: "item", name: "a ripe fig", keywords: ["fig", "fruit", "food"],
    desc: "Purple, soft, splitting at the bottom. It won't last the day.",
    item: { weight: 0.1, value: 1 }, food: { nutrition: 9, water: 5, energy: 4 },
  },
  cherries: {
    kind: "item", name: "a handful of cherries", keywords: ["cherries", "cherry", "fruit", "food"],
    desc: "Dark and sour-sweet, stalks still on.",
    item: { weight: 0.2, value: 1 }, food: { nutrition: 9, water: 6, energy: 3 },
  },
  tomato: {
    kind: "item", name: "a lumpy tomato", keywords: ["tomato", "vegetable", "food"],
    desc: "Ugly as sin, warm from the sun, and it smells like summer.",
    item: { weight: 0.2, value: 1 }, food: { nutrition: 7, water: 8, energy: 2 },
  },
  corn: {
    kind: "item", name: "an ear of corn", keywords: ["corn", "ear", "vegetable", "food"],
    desc: "Small street-grown corn, silk still on it. Good roasted, all right raw.",
    item: { weight: 0.3, value: 1 }, food: { nutrition: 12, water: 2, energy: 4 },
  },
  bicycle: {
    kind: "item", name: "a bicycle", keywords: ["bicycle", "bike"],
    desc: "Steel frame, one gear, a bell, and a sticker that says KEEP PORTLAND something. The rest has peeled off.",
    item: { weight: 9, value: 30 }, attrs: { big: true, tags: ["wheels"] },
  },
  street_sign: {
    kind: "item", name: "a green street sign", keywords: ["sign", "street sign"],
    desc: "White letters on green, a little bent where it came off its bracket. It would look good on a wall.",
    item: { weight: 1.5, value: 2 }, attrs: { tags: ["material"] },
  },
  book: {
    kind: "item", name: "a paperback book", keywords: ["book", "paperback"],
    desc: "Soft with damp and handling. There's room in the margins.",
    item: { weight: 0.4, value: 1 }, attrs: { tags: ["flammable"] },
  },
  dried_apples: {
    kind: "item", name: "a bag of dried apple rings", keywords: ["apples", "apple", "rings", "fruit", "snack", "food"],
    desc: "Leathery apple rings, dried over someone's stove and wrapped in paper. Tart and chewy.",
    item: { weight: 0.2, value: 3 }, food: { nutrition: 20, water: 0, energy: 7 },
  },
  ration_pack: {
    kind: "item", name: "a sealed field ration", keywords: ["ration", "rations", "field ration", "meal", "food"],
    desc: "A tough foil pouch marked LENTIL STEW. A whole meal, ready to eat; the little spoon is still taped to the side.",
    item: { weight: 0.7, value: 9 }, food: { nutrition: 55, water: 5, energy: 20 },
  },
  potato: {
    kind: "item", name: "a garden potato", keywords: ["potato", "potatoes", "tuber", "food"],
    desc: "A small, firm potato, soil still in its eyes. Much better baked over a fire: 'cook potato'.",
    item: { weight: 0.3, value: 1 }, food: { nutrition: 8, water: 0, energy: 2 },
  },
  baked_potato: {
    kind: "item", name: "a baked potato", keywords: ["baked potato", "baked", "potato", "potatoes", "food"],
    desc: "A blackened skin around a soft, steaming middle. Simple campfire food.",
    item: { weight: 0.3, value: 3 }, food: { nutrition: 30, water: 5, energy: 10 },
  },
  improvised_stew: {
    kind: "item", name: "a bowl of stew", keywords: ["stew", "bowl of stew", "food"],
    desc: "Whatever there was, cooked until it agreed with itself.",
    item: { weight: 0.6, value: 6 }, food: { nutrition: 30, water: 10, energy: 12 },
  },
  bean_stew: {
    kind: "item", name: "a bowl of bean stew", keywords: ["bean stew", "stew", "food"],
    desc: "Beans and tender potato in a thick broth. A small tin stretched into a proper shared meal.",
    item: { weight: 0.7, value: 7 }, food: { nutrition: 40, water: 25, energy: 18 },
  },
  fish_chowder: {
    kind: "item", name: "a bowl of fish chowder", keywords: ["chowder", "fish chowder", "food"],
    desc: "Flakes of river fish and soft potato in a smoky broth. Nothing fancy, but it warms you through.",
    item: { weight: 0.7, value: 7 }, food: { nutrition: 40, water: 25, energy: 18 },
  },
  camp_hash: {
    kind: "item", name: "a serving of camp hash", keywords: ["hash", "camp hash", "food"],
    desc: "Crisp-edged potatoes fried in rendered fat, with egg folded through them. A camp breakfast worth sitting down for.",
    item: { weight: 0.4, value: 5 }, food: { nutrition: 40, water: 5, energy: 18 },
  },
  apple_porridge: {
    kind: "item", name: "a bowl of apple porridge", keywords: ["porridge", "apple porridge", "food"],
    desc: "Grain simmered until soft with dried apple rings. The fruit has plumped up and sweetened the whole pot.",
    item: { weight: 0.5, value: 4 }, food: { nutrition: 30, water: 20, energy: 14 },
  },
  peanut_oat_cakes: {
    kind: "item", name: "a peanut oat cake", keywords: ["cake", "cakes", "peanut oat cake", "food"],
    desc: "Crumbled oat crackers bound with peanut butter and toasted at the fire. Dense, nutty walking food; bring water.",
    item: { weight: 0.3, value: 5 }, food: { nutrition: 40, water: -5, energy: 18 },
  },
  /** Named and described when it's placed (scores.ts). */
  keepsake: {
    kind: "item", name: "a keepsake", keywords: ["keepsake"],
    desc: "Small, worn, and worth nothing to anybody but whoever it belonged to.",
    item: { weight: 0.1, value: 2 },
    attrs: { tags: ["keepsake"] },
  },
  jerky: {
    kind: "item", name: "a strip of dog jerky", keywords: ["jerky", "meat", "food"],
    desc: "Better not to ask.",
    item: { weight: 0.5, value: 3 }, food: { nutrition: 25, water: -5, energy: 10 },
  },
  water_bottle: {
    kind: "item", name: "a bottle of filtered water", keywords: ["bottle", "water"],
    desc: "Clear water in a scratched plastic bottle. After drinking, there's a good chance the bottle and cap are sound enough to reuse.",
    item: { weight: 1, value: 5 }, food: { nutrition: 0, water: 50 },
  },
  empty_plastic_bottle: EMPTY_PLASTIC_BOTTLE,
  bandage: {
    kind: "item", name: "a clean bandage", keywords: ["bandage", "gauze"],
    desc: "A roll of boiled cloth. Heals more when someone else applies it.",
    item: { weight: 0.2, value: 6 }, attrs: { heals: "2d4+2" },
  },
  rag: {
    kind: "item", name: "a torn rag", keywords: ["rag", "cloth"],
    desc: "A strip of old shirt.", item: { weight: 0.2, value: 1 },
    attrs: { tags: ["material", "flammable", "binding:1", "medical:1"] },
  },
  rope: {
    kind: "item", name: "a coil of nylon rope", keywords: ["rope", "cord"],
    desc: "Twenty feet of faded climbing rope. Good for tying things, or people, up.",
    item: { weight: 2, value: 8 }, attrs: { binds: true, tags: ["climb:2"] },
  },
  pipe: {
    kind: "item", name: "a length of steel pipe", keywords: ["pipe", "steel"],
    desc: "Heavy and reassuring.", item: { weight: 3, value: 4 },
    weapon: { damage: "1d6", styles: ["bash"] },
    attrs: { tags: ["material", "pry:1", "hammer:2", "dig:1"] },
  },
  crowbar: {
    kind: "item", name: "a rusted crowbar", keywords: ["crowbar", "bar"],
    desc: "Opens doors. Opens heads.", item: { weight: 3, value: 10 },
    weapon: { damage: "1d8", accuracy: 1, styles: ["bash", "stab"] }, attrs: { pries: true, tags: ["pry:3", "hammer:2", "dig:1"] },
  },
  knife: {
    kind: "item", name: "a kitchen knife", keywords: ["knife", "blade"],
    desc: "Sharpened on concrete until it gleams.", item: { weight: 0.5, value: 6 },
    weapon: { damage: "1d4+1", accuracy: 2, styles: ["stab", "slash"] }, attrs: { blade: true, tags: ["pry:1", "write:1"] },
  },
  spear: {
    kind: "item", name: "a pipe spear", keywords: ["spear"],
    desc: "A kitchen knife lashed to steel pipe. Crude but long.",
    item: { weight: 3.5, value: 16 }, weapon: { damage: "1d10", accuracy: 1, styles: ["stab", "bash"] }, attrs: { blade: true, tags: ["pry:1", "dig:1"] },
  },
  pistol: {
    kind: "item", name: "a battered 9mm pistol", keywords: ["pistol", "gun", "9mm"],
    desc: "It still works, mostly.", item: { weight: 1.5, value: 60 },
    weapon: { damage: "2d6", accuracy: 1, ranged: true, ammo: "ammo_9mm", styles: ["shoot", "bash"] },
  },
  ammo_9mm: {
    kind: "item", name: "9mm rounds", keywords: ["ammo", "rounds", "bullets", "9mm"],
    desc: "Precious brass.", item: { weight: 0, value: 3, qty: 1 },
    attrs: { tags: ["ammo", "currency"] },
  },
  leather_jacket: {
    kind: "item", name: "a scuffed leather jacket", keywords: ["jacket", "leather"],
    desc: "Road-worn and thick.", item: { weight: 3, value: 15 }, armor: { soak: 1, kind: "soft", resist: { slash: 1 } },
  },
  riot_vest: {
    kind: "item", name: "a cracked riot vest", keywords: ["vest", "riot", "armor"],
    desc: "Stamped POLICE. Heavy, but it stops a knife.",
    item: { weight: 6, value: 40 }, armor: { soak: 2, bulk: 1, kind: "hard", resist: { pierce: 1, ballistic: 2, blunt: -1 } },
  },
  filter_cartridge: {
    kind: "item", name: "a water filter cartridge", keywords: ["cartridge", "filter"],
    desc: "Charcoal and mesh in a plastic shell. The pump house needs one.",
    item: { weight: 1, value: 25 },
    attrs: { tags: ["material"] },
  },
  generator: {
    kind: "item", name: "a portable generator", keywords: ["generator", "genny"],
    desc: "A red, wheeled generator. Far too heavy to drag alone.",
    item: { weight: 40, value: 150, liftPeople: 2 },
    attrs: { tags: ["power"] },
  },
  // Carrying gear: 'wear' it to carry more (see carry.ts). One per body slot.
  backpack: {
    kind: "item", name: "a canvas backpack", keywords: ["backpack", "pack", "bag", "canvas"],
    desc: "Many pockets. Worn, it lets you carry a good deal more.", item: { weight: 1, value: 12 }, container: { capacity: 20 },
    wearable: { slot: "back", carry: 14 },
  },
  school_bag: {
    kind: "item", name: "a kid's school backpack", keywords: ["backpack", "school", "bag", "schoolbag", "pack"],
    desc: "Bright plastic cartoon print, one strap mended with wire. Better than nothing.", item: { weight: 0.5, value: 6 }, container: { capacity: 10 },
    wearable: { slot: "back", carry: 8 },
  },
  hiking_pack: {
    kind: "item", name: "a hiking pack", keywords: ["pack", "hiking", "backpack", "rucksack"],
    desc: "A framed pack with a hip belt that takes the weight off your shoulders.", item: { weight: 2, value: 35 }, container: { capacity: 30 },
    wearable: { slot: "back", carry: 22 },
  },
  military_rucksack: {
    kind: "item", name: "a military rucksack", keywords: ["rucksack", "military", "ruck", "pack", "backpack"],
    desc: "Olive drab, MOLLE webbing, built to haul a soldier's whole life.", item: { weight: 3, value: 60 }, container: { capacity: 40 },
    wearable: { slot: "back", carry: 30 },
  },
  satchel: {
    kind: "item", name: "a leather satchel", keywords: ["satchel", "bag", "shoulder bag", "leather"],
    desc: "A scuffed leather bag on a long strap.", item: { weight: 0.8, value: 10 }, container: { capacity: 10 },
    wearable: { slot: "shoulder", carry: 6 },
  },
  rag_satchel: {
    kind: "item", name: "a rag sling bag", keywords: ["sling", "bag", "satchel", "rag"],
    desc: "Rags knotted into a bag on a rope strap. It holds.", item: { weight: 0.5, value: 3 }, container: { capacity: 6 },
    wearable: { slot: "shoulder", carry: 4 },
  },
  belt_pouch: {
    kind: "item", name: "a belt pouch", keywords: ["pouch", "belt pouch", "belt"],
    desc: "A canvas pouch on a web belt, for small things you want at hand.", item: { weight: 0.3, value: 6 }, container: { capacity: 3 },
    wearable: { slot: "waist", carry: 2, quick: true, holds: ["small"], holdsLabel: "small things (weight 1 or less)" },
  },
  hide_pouch: {
    kind: "item", name: "a hide pouch", keywords: ["pouch", "hide", "belt"],
    desc: "A rawhide pouch laced to a cord belt.", item: { weight: 0.3, value: 4 }, container: { capacity: 3 },
    wearable: { slot: "waist", carry: 2, quick: true, holds: ["small"], holdsLabel: "small things (weight 1 or less)" },
  },
  tool_belt: {
    kind: "item", name: "a tool belt", keywords: ["tool belt", "belt", "toolbelt"],
    desc: "A carpenter's belt with loops and pockets for tools.", item: { weight: 0.8, value: 18 }, container: { capacity: 8 },
    wearable: { slot: "waist", carry: 5, quick: true, holds: ["pry", "hammer", "blade", "dig", "light", "ignite", "write", "repair", "unlock", "lubricant", "binding"], holdsLabel: "tools" },
  },
  bandolier: {
    kind: "item", name: "an ammo bandolier", keywords: ["bandolier", "ammo belt", "belt"],
    desc: "Loops for rounds, worn across the chest.", item: { weight: 0.5, value: 15 }, container: { capacity: 4 },
    wearable: { slot: "chest", carry: 3, quick: true, holds: ["ammo"], holdsLabel: "ammunition" },
  },
  chest_rig: {
    kind: "item", name: "a chest rig", keywords: ["rig", "chest rig", "vest"],
    desc: "A webbing rig of pouches: magazines, a first-aid kit, a radio, whatever fits.", item: { weight: 1, value: 45 }, container: { capacity: 8 },
    wearable: { slot: "chest", carry: 6, quick: true, holds: ["small", "ammo", "medical"], holdsLabel: "small things, ammunition and medical supplies" },
  },
  holster: {
    kind: "item", name: "a pistol holster", keywords: ["holster"],
    desc: "A worn leather holster on a belt clip.", item: { weight: 0.3, value: 10 }, container: { capacity: 2 },
    wearable: { slot: "hip", carry: 0, quick: true, holds: ["ranged"], holdsLabel: "a pistol" },
  },
  knife_sheath: {
    kind: "item", name: "a knife sheath", keywords: ["sheath", "scabbard"],
    desc: "A hide sheath that keeps a blade at your hip.", item: { weight: 0.2, value: 5 }, container: { capacity: 1.5 },
    wearable: { slot: "hip", carry: 0, quick: true, holds: ["blade"], holdsLabel: "a blade" },
  },
  locker: {
    kind: "item", name: "a steel supply locker", keywords: ["locker", "stash"],
    desc: "A dented locker bolted to the wall. Claim it for your group to share supplies.",
    item: { weight: 100, value: 0 }, container: { capacity: 200 }, fixed: true,
  },

  egg: {
    kind: "item", name: "a brown egg", keywords: ["egg"],
    desc: "Still warm.", item: { weight: 0.1, value: 2 }, food: { nutrition: 15, water: 2, energy: 4 },
  },
  raw_meat: {
    kind: "item", name: "a cut of raw meat", keywords: ["meat", "raw", "venison"],
    desc: "Fresh game. Edible raw if you're desperate; better than nothing.",
    item: { weight: 1, value: 5 }, food: { nutrition: 30, water: 0, energy: 4 },
    attrs: { effects: [{ status: "sick", chance: 0.3 }] },
  },
  cooked_meat: {
    kind: "item", name: "a hunk of roast meat", keywords: ["roast", "meat", "cooked", "steak"],
    desc: "Charred outside, juicy inside. Real food.",
    item: { weight: 1, value: 8 }, food: { nutrition: 60, water: 5, energy: 22 },
  },
  fish: {
    kind: "item", name: "a muddy river fish", keywords: ["fish", "carp", "catfish"],
    desc: "Whiskered and slippery. Better cooked.",
    item: { weight: 1, value: 4 }, food: { nutrition: 20, water: 5, energy: 3 },
  },
  cooked_fish: {
    kind: "item", name: "a grilled fish", keywords: ["fish", "grilled", "cooked"],
    desc: "Flaky and smoky.", item: { weight: 0.8, value: 7 }, food: { nutrition: 45, water: 10, energy: 16 },
  },
  bone: {
    kind: "item", name: "a long bone", keywords: ["bone"],
    desc: "Cleaned and sturdy. Good for tools.", item: { weight: 0.5, value: 2 },
    attrs: { tags: ["material", "dig:1", "write:1"] },
  },
  feather: {
    kind: "item", name: "a feather", keywords: ["feather", "feathers"],
    desc: "Fletching, or a hat decoration.", item: { weight: 0, value: 1 },
    attrs: { tags: ["material"] },
  },
  timber_log: {
    kind: "item", name: "a cut log", keywords: ["log", "logs", "cut log", "timber log"],
    desc: "A short length of dry standing timber. Split it with an axe for firewood, or saw it into rough planks. The work leaves the wood on the ground.",
    item: { weight: 6, value: 3 }, attrs: { tags: ["material", "flammable"] },
  },
  firewood: {
    kind: "item", name: "an armful of firewood", keywords: ["firewood", "wood", "sticks", "kindling"],
    desc: "Dry sticks and broken pallet slats. 'build fire' starts a campfire; 'stoke fire' keeps one burning.", item: { weight: 2, value: 1 },
    attrs: { tags: ["fuel", "material", "flammable"] },
  },
  // ---------- Tools and odds and ends for the environment ----------
  oil_can: {
    kind: "item", name: "an oil can", keywords: ["oil", "can", "oiler", "grease"],
    desc: "A dented oil can with a long spout. A few good squirts left.",
    item: { weight: 0.5, value: 5 }, attrs: { tags: ["lubricant:3", "fuel:1", "flammable"] }, durability: 6,
  },
  cooking_fat: {
    kind: "item", name: "a lump of cooking fat", keywords: ["fat", "lard", "grease", "tallow"],
    desc: "Rendered fat in a twist of paper. Good for frying camp hash; greases things in a pinch, and burns.",
    item: { weight: 0.3, value: 2 }, attrs: { tags: ["lubricant:1", "fuel:1", "flammable"] }, durability: 2,
  },
  lighter: {
    kind: "item", name: "a plastic disposable lighter", keywords: ["lighter", "disposable", "plastic lighter"],
    desc: "A disposable lighter. It still sparks.",
    item: { weight: 0.1, value: 8 }, attrs: { tags: ["ignite:3"] }, durability: 40,
  },
  matches: {
    kind: "item", name: "a box of matches", keywords: ["matches", "matchbox", "match"],
    desc: "Damp-proof matches, a few left.",
    item: { weight: 0.1, value: 4 }, attrs: { tags: ["ignite:2"] }, durability: 8,
  },
  flint: {
    kind: "item", name: "a flint and steel", keywords: ["flint", "steel", "striker"],
    desc: "A chip of flint and a striker. Slow, but it never runs out.",
    item: { weight: 0.2, value: 5 }, attrs: { tags: ["ignite:1"] },
  },
  torch: {
    kind: "item", name: "a makeshift torch", keywords: ["torch", "brand"],
    desc: "A stick wrapped in rag. 'light torch' to set it burning; it lights dark places.",
    item: { weight: 1, value: 2 }, attrs: { tags: ["flammable", "fuel:1"], torch: true },
  },
  flashlight: {
    kind: "item", name: "a wind-up flashlight", keywords: ["flashlight", "torchlight", "lamp"],
    desc: "Crank it and it shines. Better than fire, and it doesn't burn out.",
    item: { weight: 0.5, value: 20 }, attrs: { tags: ["light:3"] },
  },
  charcoal: {
    kind: "item", name: "a stick of charcoal", keywords: ["charcoal", "chalk"],
    desc: "Burnt wood from an old fire. Writes on almost anything.",
    item: { weight: 0.1, value: 1 }, attrs: { tags: ["write:2", "fuel:1"] },
  },
  marker: {
    kind: "item", name: "a marker pen", keywords: ["marker", "pen", "sharpie"],
    desc: "A permanent marker with a bit of ink left.",
    item: { weight: 0.1, value: 4 }, attrs: { tags: ["write:3"] }, durability: 20,
  },
  spray_paint: {
    kind: "item", name: "a can of spray paint", keywords: ["spray", "paint", "aerosol"],
    desc: "Day-glo orange. Big letters on walls.",
    item: { weight: 0.5, value: 6 }, attrs: { tags: ["write:3", "flammable"] }, durability: 10,
  },
  paper: {
    kind: "item", name: "a sheet of paper", keywords: ["paper", "page", "sheet"],
    desc: "Clean on one side. 'write note <text>' to leave a message on it.",
    item: { weight: 0, value: 1, qty: 1 }, attrs: { tags: ["flammable", "material"] },
  },
  note: {
    kind: "item", name: "a scribbled note", keywords: ["note", "letter", "message", "paper"],
    desc: "A sheet of paper with writing on it. 'read note'.",
    item: { weight: 0, value: 0 }, attrs: { tags: ["flammable"] },
  },
  wire: {
    kind: "item", name: "a coil of copper wire", keywords: ["wire", "copper", "cable"],
    desc: "Stripped from a wall. Ties things, fixes things, makes snares.",
    item: { weight: 0.5, value: 3 }, attrs: { tags: ["material", "binding:1", "repair:1"] },
  },
  duct_tape: {
    kind: "item", name: "a roll of duct tape", keywords: ["tape", "duct", "ducttape"],
    desc: "Holds the world together.",
    item: { weight: 0.3, value: 5 }, attrs: { tags: ["binding:2", "repair:3", "material", "medical:1"] }, durability: 8,
  },
  // Weapon upkeep (see upkeep.ts): 'sharpen knife', 'clean pistol', 'wax bow'.
  whetstone: {
    kind: "item", name: "a whetstone", keywords: ["whetstone", "sharpening stone", "hone"],
    desc: "A worn grey stone, dished in the middle from years of blades. A little water or spit and it puts an edge back on anything.",
    item: { weight: 0.3, value: 6 }, attrs: { tags: ["sharpen:3"] }, durability: 40,
  },
  knife_sharpener: {
    kind: "item", name: "a pocket knife sharpener", keywords: ["sharpener", "knife sharpener", "pocket sharpener"],
    desc: "A little carbide V on a keyring. Quick and rough, but it'll keep a blade biting.",
    item: { weight: 0.05, value: 4 }, attrs: { tags: ["sharpen:2"] }, durability: 25,
  },
  gun_cleaning_kit: {
    kind: "item", name: "a gun cleaning kit", keywords: ["cleaning kit", "gun cleaning kit", "gun kit", "cleaning rod"],
    desc: "A zip case with a jointed rod, brushes, patches and a little bottle of solvent. Everything a gun needs to keep working.",
    item: { weight: 0.4, value: 18 }, attrs: { tags: ["gun_care:3", "lubricant:2"] }, durability: 20,
  },
  gun_oil: {
    kind: "item", name: "a bottle of gun oil", keywords: ["gun oil", "oil bottle", "bottle of gun oil"],
    desc: "A squeeze bottle of light oil, half full. With a rag it'll keep a gun from fouling.",
    item: { weight: 0.15, value: 6 }, attrs: { tags: ["gun_care:2", "lubricant:2"] }, durability: 8,
  },
  bowstring_wax: {
    kind: "item", name: "a tube of bowstring wax", keywords: ["bowstring wax", "string wax", "wax"],
    desc: "A stub of waxy stick in a cardboard tube. Rubbed into a bowstring, it keeps the strands from fraying.",
    item: { weight: 0.05, value: 4 }, attrs: { tags: ["bow_care:3"] }, durability: 20,
  },
  nails: {
    kind: "item", name: "a handful of nails", keywords: ["nails", "nail", "screws"],
    desc: "Bent, rusty, and still useful.",
    item: { weight: 0.3, value: 2 }, attrs: { tags: ["material", "repair:2"] },
  },
  barricade: {
    kind: "item", name: "a plank barricade", keywords: ["barricade", "barrier", "blockade"],
    desc: "Planks nailed across the way. Anyone not with the builder has to break through it.",
    fixed: true, item: { weight: 20, value: 0 }, attrs: { structure: true, tags: ["flammable"] },
  },
  door: {
    kind: "item", name: "a heavy plank door", keywords: ["door", "plank door"],
    desc: "Planks nailed edge to edge on a frame, hung on scavenged hinges and barred from inside. Only the base's people get through; anyone else has to break it down.",
    fixed: true, item: { weight: 25, value: 0 }, attrs: { structure: true, tags: ["flammable"] },
  },
  cache: {
    kind: "item", name: "a hidden cache", keywords: ["cache", "stash", "hole", "hidey-hole"],
    desc: "A hole lined with a plank and covered over so it looks like nothing at all. Only its owner knows it's there, unless someone searches carefully.",
    fixed: true, item: { weight: 5, value: 0 }, container: { capacity: 25 }, attrs: { structure: true },
  },
  lean_to: {
    kind: "item", name: "a tarp lean-to", keywords: ["lean-to", "leanto", "lean", "shelter", "tarp"],
    desc: "A tarp stretched over a frame of sticks. Somewhere dry to sleep, and it keeps the rain off a fire.",
    fixed: true, item: { weight: 10, value: 0 }, attrs: { structure: true, tags: ["flammable"] },
  },
  snare: {
    kind: "item", name: "a wire snare", keywords: ["snare", "trap", "noose"],
    desc: "A loop of wire pegged by a run. Small game that blunders in stays put. 'look in snare', 'get <catch> from snare'.",
    fixed: true, item: { weight: 0.5, value: 0 }, container: { capacity: 30 }, attrs: { structure: true },
  },
  workbench: {
    kind: "item", name: "a rough workbench", keywords: ["workbench", "bench", "table"],
    desc: "Planks nailed into a sturdy bench. Some things can only be made at one ('recipes').",
    fixed: true, item: { weight: 30, value: 0 }, attrs: { structure: true, tags: ["flammable"] },
  },
  crate: {
    kind: "item", name: "a nailed-up crate", keywords: ["crate", "box", "chest"],
    desc: "A sturdy box for keeping things in. 'claim crate' to keep it for your group.",
    fixed: true, item: { weight: 15, value: 0 }, container: { capacity: 40 }, attrs: { structure: true, tags: ["flammable"] },
  },
  nail_bat: {
    kind: "item", name: "a nail-studded club", keywords: ["club", "bat", "nailbat", "nail"],
    desc: "A plank end bristling with nails. Ugly, and it works.",
    item: { weight: 2, value: 8 }, weapon: { damage: "1d8", accuracy: 0, styles: ["bash"] }, durability: 25,
  },
  sign: {
    kind: "item", name: "a hand-lettered sign", keywords: ["sign", "signpost", "placard", "board"],
    desc: "A plank on a post with words on it.",
    fixed: true, item: { weight: 5, value: 0 }, attrs: { tags: ["flammable"] },
  },
  plank: {
    kind: "item", name: "a wooden plank", keywords: ["plank", "board", "boards", "timber"],
    desc: "A long board pulled off a fence or a floor. Useful for repairs, or 'bundle planks' to break it down into firewood.",
    item: { weight: 4, value: 2 }, attrs: { tags: ["material", "fuel:2", "flammable"] },
  },
  tarp: {
    kind: "item", name: "a plastic tarp", keywords: ["tarp", "tarpaulin", "sheet", "plastic"],
    desc: "Blue, torn at one corner. Keeps the rain off.",
    item: { weight: 1.5, value: 6 }, attrs: { tags: ["material"] },
  },
  glass_shard: {
    kind: "item", name: "a shard of glass", keywords: ["glass", "shard"],
    desc: "Wicked sharp. Wrap the end before you hold it.",
    item: { weight: 0.2, value: 1 }, attrs: { tags: ["blade:1", "material", "write:1"] }, durability: 4,
  },
  shovel: {
    kind: "item", name: "a folding shovel", keywords: ["shovel", "spade", "entrenching"],
    desc: "An army surplus entrenching tool.",
    item: { weight: 2.5, value: 14 }, weapon: { damage: "1d6", styles: ["bash", "slash"] }, attrs: { tags: ["dig:3", "pry:2", "hammer:1"] },
  },
  pickaxe: {
    kind: "item", name: "a steel pickaxe", keywords: ["pickaxe", "pick axe", "miner's pick"],
    desc: "A steel pick and chisel head on a stout wooden handle. Breaks packed gravel, rubble, and damaged paving for excavation.",
    item: { weight: 4, value: 24 }, weapon: { damage: "1d8", styles: ["stab", "bash"] }, attrs: { tags: ["dig:4", "hammer:3", "pry:2"] },
  },
  lockpick: {
    kind: "item", name: "a set of lockpicks", keywords: ["lockpick", "lockpicks", "picks"],
    desc: "Bent hairpins and a tension wrench in a leather roll.",
    item: { weight: 0.1, value: 15 }, attrs: { tags: ["unlock:3"] },
  },
  fuel_can: {
    kind: "item", name: "a jerry can of diesel", keywords: ["diesel", "jerry", "fuel", "gas", "petrol"],
    desc: "Sloshes. Burns hot, and fast.",
    item: { weight: 4, value: 12 }, attrs: { tags: ["fuel:3", "flammable", "lubricant:1"] },
  },
  murky_water: {
    kind: "item", name: "a bottle of murky water", keywords: ["murky water", "water", "murky", "bottle"],
    desc: "Cloudy water with floating grit. Drinking it untreated risks sickness or poisoning. Boil it if you can.",
    item: { weight: 1, value: 1 }, food: { nutrition: 0, water: 25 },
    attrs: { effects: [{ status: "sick", chance: 0.35 }, { status: "poisoned", chance: 0.15 }] },
  },
  wild_greens: {
    kind: "item", name: "a handful of wild greens", keywords: ["greens", "plants", "herbs", "leaves", "dandelion"],
    desc: "Dandelion, nettle tops and wild garlic. Bitter, filling enough.",
    item: { weight: 0.2, value: 1 }, food: { nutrition: 12, water: 3, energy: 3 },
  },
  medicinal_herbs: {
    kind: "item", name: "a bunch of yarrow", keywords: ["yarrow", "herbs", "medicine", "poultice"],
    desc: "Crushed into a wound, it slows the bleeding.",
    item: { weight: 0.1, value: 4 }, attrs: { heals: "1d4+1", tags: ["medical:1"] },
  },
  spoiled_rations: {
    kind: "item", name: "a spoiled ration packet", keywords: ["spoiled rations", "spoiled ration", "spoiled food"],
    desc: "A split packet of damp crackers and discoloured dried food. The sour smell is a warning: eating it risks sickness and poisoning.",
    item: { weight: 0.3, value: 0.5 }, food: { nutrition: 12, water: -3, energy: 2 },
    attrs: { effects: [{ status: "sick", chance: 0.75 }, { status: "poisoned", chance: 0.5 }] },
  },
  pale_mushrooms: {
    kind: "item", name: "a handful of pale mushrooms", keywords: ["mushrooms", "mushroom", "pale", "fungus"],
    desc: "Smooth, pale caps from somewhere damp. Some kinds are fine to eat. Some kinds aren't.",
    item: { weight: 0.2, value: 1 }, food: { nutrition: 12, water: 2, energy: 2 },
    attrs: { effects: [{ status: "poisoned", chance: 0.5 }] },
  },
  // Makeshift gear: quick to make from what's lying around, and it wears out.
  makeshift_club: {
    kind: "item", name: "a makeshift club", keywords: ["club", "cudgel", "makeshift"],
    desc: "Something heavy with rag wrapped round the grip.",
    item: { weight: 2, value: 2 }, weapon: { damage: "1d6", styles: ["bash"] }, attrs: { tags: ["hammer:1"] }, durability: 12,
  },
  shiv: {
    kind: "item", name: "a glass shiv", keywords: ["shiv", "makeshift", "glass"],
    desc: "A shard of glass with a rag grip. Nasty, and fragile.",
    item: { weight: 0.2, value: 2 }, weapon: { damage: "1d4", accuracy: 1, styles: ["stab", "slash"] }, attrs: { blade: true, tags: ["blade:1", "pry:1"] }, durability: 8,
  },
  bent_bar: {
    kind: "item", name: "a hammered-flat pipe end", keywords: ["bar", "lever", "flat", "makeshift"],
    desc: "A pipe beaten flat at one end. Pries, badly.",
    item: { weight: 2.5, value: 3 }, weapon: { damage: "1d6", styles: ["bash"] }, attrs: { tags: ["pry:2", "hammer:2"] }, durability: 10,
  },
  snare_kit: {
    kind: "item", name: "a wire snare", keywords: ["snare", "trap"],
    desc: "A loop of wire on a peg. 'set snare' outdoors and come back later.",
    item: { weight: 0.3, value: 3 }, attrs: { tags: ["material"] },
  },
  campfire: {
    kind: "item", name: "a crackling campfire", keywords: ["campfire", "fire"],
    desc: "A ring of stones around a crackling fire. You could 'cook' here.",
    item: { weight: 0, value: 0 }, fixed: true, attrs: { fire: true },
  },
  bone_knife: {
    kind: "item", name: "a bone knife", keywords: ["knife", "bone", "blade"],
    desc: "A sharpened bone with a rag-wrapped grip. Good enough for skinning.",
    item: { weight: 0.4, value: 5 }, weapon: { damage: "1d4", accuracy: 1, styles: ["stab", "slash"] }, attrs: { blade: true, tags: ["write:1"] }, durability: 30,
  },
  hide_vest: {
    kind: "item", name: "a stitched hide vest", keywords: ["vest", "hide"],
    desc: "Rough hides laced together with rope. Warm and tough.",
    item: { weight: 3, value: 18 }, armor: { soak: 1, kind: "soft", resist: { slash: 1, blunt: 1 } },
  },
  fishing_line: {
    kind: "item", name: "a fishing line", keywords: ["line", "fishing", "hook"],
    desc: "Fishing line and a bent-wire hook wound on a stick. Doubles your luck fishing.",
    item: { weight: 0.2, value: 6 },
    attrs: { tags: ["fishing"] },
  },
  // Base for freeform crafting (freecraft.ts): every made thing gets its own name, stats and description.
  crafted_thing: {
    kind: "item", name: "a handmade thing", keywords: ["thing"], desc: "Handmade.", item: { weight: 1, value: 2 }, attrs: { tags: ["material"] },
  },
  hide: {
    kind: "item", name: "an animal hide", keywords: ["hide", "pelt", "skin"],
    desc: "Rough, but traders pay for it.", item: { weight: 2, value: 8 },
    attrs: { tags: ["hide", "material"] },
  },
  grain: {
    kind: "item", name: "a handful of feed grain", keywords: ["grain", "feed", "seed"],
    desc: "Cracked corn from an old feed store. Animals love it; simmer it with dried apples and filtered water for apple porridge.",
    item: { weight: 0.2, value: 1 }, food: { nutrition: 5, water: 0, energy: 1 },
    attrs: { tags: ["food"] },
  },

  // ---------- NPCs: animals ----------
  rabbit: {
    kind: "npc", name: "a wild rabbit", keywords: ["rabbit", "bunny", "hare"],
    desc: "A brown rabbit nibbling at weeds pushing through the asphalt.",
    stats: npcStats(3, 3, 16, 6, 3),
    npc: { temper: "passive", role: "prey", skittish: true },
    attrs: { yields: { raw_meat: 1, hide: 1 } },
  },
  deer: {
    kind: "npc", name: "a white-tailed deer", keywords: ["deer", "doe", "buck"],
    desc: "Lean and alert, ears swivelling at every sound.",
    stats: npcStats(10, 10, 15, 11, 5),
    npc: { temper: "passive", role: "prey", skittish: true, attack: { damage: "1d4", verb: "kicks", styles: ["bash"] } },
    attrs: { yields: { raw_meat: 3, hide: 2, bone: 2 }, weight: 55 },
  },
  feral_chicken: {
    kind: "npc", name: "a scrawny chicken", keywords: ["chicken", "hen"],
    desc: "A half-wild hen scratching in the dirt. With some grain, you could probably 'tame' it.",
    stats: npcStats(2, 2, 12, 5, 2),
    npc: {
      temper: "passive", role: "livestock", skittish: true, tameWith: "grain",
      produces: { template: "egg", everyHours: 12, max: 4 },
    },
    attrs: { yields: { raw_meat: 1, feather: 2 } },
  },

  // ---------- NPCs: people ----------
  survivor: {
    kind: "npc", name: "a ragged survivor", keywords: ["survivor", "stranger", "refugee"],
    desc: "Someone thin and watchful, wrapped in a tarp. {Subject} {verb:looks|look} willing to talk.",
    stats: npcStats(10, 9, 11, 10, 11),
    npc: {
      temper: "passive", role: "survivor", moralCode: "pragmatic", threatResponse: "flee",
      talk: [
        "\"I had a dream about a supermarket. That's it. That's the whole dream. It was lovely.\"",
        "\"I count people. When I wake up, and before I sleep. You're nine.\"",
        "\"If you see deer, don't take them all, or there'll be none next month.\"",
        "\"A door that shuts is worth more than anything you'd put behind it.\"",
        "\"Go round the loud places. Loud means somebody's winning, and it won't be you.\"",
        "\"Boil it. Whatever it is. I don't care how clear it looks.\"",
      ],
      talkIn: { oldtown: OLD_TOWN_TALK, riverside: OLD_TOWN_TALK },
    },
  },

  // ---------- NPCs ----------
  feral_dog: {
    kind: "npc", name: "a feral dog", keywords: ["dog", "feral", "hound"],
    desc: "Ribs showing, teeth bared, it watches you with flat yellow eyes.",
    stats: npcStats(9, 11, 13, 10, 4),
    npc: { temper: "aggressive", role: "predator", attack: { damage: "1d4", verb: "bites", styles: ["stab"] } },
    needs: { hunger: 20, thirst: 10 },
    inventory: ["jerky"],
    attrs: { yields: { raw_meat: 1, hide: 1, bone: 1 } },
  },
  rat_swarm: {
    kind: "npc", name: "a swarm of rats", keywords: ["rats", "swarm", "rat"],
    desc: "A seething carpet of grey bodies.",
    stats: npcStats(6, 6, 14, 8, 2),
    npc: { temper: "defensive", role: "predator", attack: { damage: "1d3", verb: "nips", styles: ["stab"] } },
  },
  raider: {
    randomInventory: ENEMY_PACKS.traveler,
    kind: "npc", name: "a Rust Gang raider", keywords: ["raider", "rust", "gang", "bandit"],
    desc: "Scrap-metal armor, a grin full of broken teeth, and a club with nails in it.",
    stats: npcStats(14, 12, 11, 12, 9),
    npc: {
      temper: "aggressive", role: "raider", attack: { damage: "1d4", verb: "swings at", styles: ["bash"] },
      talk: ["\"Your scrap or your teeth, pick one.\"", "\"Keep those hands where I can see them.\"", "\"This is Rust Gang ground. Remember that.\""],
      loot: ["knife", "bandage", "trail_mix", "water_bottle", "leather_jacket", "backpack", "cola", "lager", "ibuprofen", "whetstone"],
    },
    needs: { hunger: 30, thirst: 20 },
    wield: "pipe", wear: "leather_jacket", inventory: ["scrap", "scrap", "scrap", "trail_mix"],
    sidearm: { chance: 0.15, guns: ["pistol", "ruger_mark_iv"], rounds: [3, 8] },
    attrs: { faction: "rust_gang", weight: 70 },
  },
  scavenger: {
    kind: "npc", name: "a wandering scavenger", keywords: ["scavenger", "trader", "merchant"],
    desc: "A hunched figure with a shopping cart heaped with salvage. Type 'list' to see {their} wares.",
    stats: npcStats(12, 10, 10, 10, 13),
    npc: { temper: "passive", role: "trader", moralCode: "pragmatic", threatResponse: "flee", talk: ["\"Hello. Looking to trade? You're welcome to look through what I've brought.\"", "\"I buy hides and scrap as well as selling supplies. We might be able to work something out.\"", "\"The cart's easier than carrying everything. Until I reach a set of steps, anyway.\"", "\"I sort things as I go. Otherwise I forget what's under the last load.\""] },
    needs: { hunger: 10, thirst: 10 },
    attrs: { catalogTalk: true, radioOperator: true, sells: [...PANTRY_FOODS, "water_bottle", "bandage", "rope", "knife", "backpack", "grain", "fishing_line", "firewood", "satchel", "belt_pouch", "tool_belt", "hiking_pack", "whetstone", "knife_sharpener", "gun_cleaning_kit", "gun_oil", "bowstring_wax", ...REFRESHMENT_STOCK, ...USEFUL_STOCK, ...FIELD_STOCK, ...FIREARM_STOCK, ...OPTIC_STOCK, ...TIMEPIECE_STOCK, ...EXPEDITION_STOCK] },
  },
  mara: {
    kind: "npc", name: "Mara the pump-keeper", keywords: ["mara", "keeper", "woman"],
    desc: "A wiry woman in waders, wrench on her belt. She keeps the camp's water running. Try 'talk mara'.",
    stats: npcStats(16, 11, 11, 12, 14),
    npc: { persona: { version: 1, speech: "terse", likes: ["repairing", "coffee"], dislikes: ["borrowing"], values: ["honesty"], history: ["first_repair"] }, temper: "defensive", role: "survivor", moralCode: "honorable", baseOpinion: 25, attack: { damage: "1d6", verb: "swings a wrench at", styles: ["bash"] } },
    needs: { hunger: 10, thirst: 0 },
    attrs: { radioOperator: true, quests: ["rats_in_the_pumphouse", "clean_water"] },
  },
  old_tom: {
    kind: "npc", name: "Old Tom", keywords: ["tom", "old", "man", "guard"],
    desc: "A grey-bearded sentry with a hunting rifle he never seems to load. Try 'talk tom'.",
    stats: npcStats(18, 12, 9, 13, 12),
    npc: { persona: { version: 1, speech: "terse", likes: ["walking", "maps"], dislikes: ["pressure"], values: ["caution"], history: ["wrong_turn"] }, temper: "defensive", role: "guard", moralCode: "honorable", baseOpinion: 25, attack: { damage: "1d8", verb: "clubs", styles: ["bash"] } },
    attrs: { radioOperator: true, quests: ["the_rust_gang"] },
  },
  ...NPC_CATALOG,
  ...NPC_CALLERS,
  ...REFRESHMENTS,
  ...FIELD_GEAR,
  ...FIREARMS,
  ...OPTICS,
  ...RAIL_ACCESSORIES,
  ...AMMUNITION,
  ...EXPEDITION_GEAR,
  ...EVERYDAY_ITEMS,
  ...HOMESTEAD_ITEMS,
  ...ORCHARD_ITEMS,
  ...REEDBANK_ITEMS,
  ...APOTHECARY_ITEMS,
  ...CONSTRUCTION_ITEMS,
  ...USEFUL_GEAR,
  ...TIMEPIECES,
  ...TACKLE_ITEMS,
  ...PLACED_GEAR,
  ...PRESERVED_FOODS,
  ...CAMP_KITCHEN_MEALS,
  ...OUTFITTING_ITEMS,
  ...WORKSHOP_ITEMS,
  ...ENERGY_SNACKS,
  ...PACK_ITEMS,
};

// New spawns get the same additions that economy.ts adds to saved merchants.
for (const stock of [{ scavenger: CONSTRUCTION_STOCK, toolsmith: CONSTRUCTION_STOCK }, { scavenger: TIMEPIECE_STOCK }, { scavenger: TACKLE_STOCK, ...TACKLE_SPECIALIST_STOCK }, OPTIC_SPECIALIST_STOCK, { scavenger: ENERGY_SNACK_STOCK }, { scavenger: WORKSHOP_STOCK, ...WORKSHOP_SPECIALIST_STOCK }, { scavenger: OUTFITTING_STOCK, ...OUTFITTING_SPECIALIST_STOCK }, { scavenger: REEDBANK_STOCK, ...REEDBANK_SPECIALIST_STOCK }, { scavenger: ORCHARD_STOCK, ...ORCHARD_SPECIALIST_STOCK }, { scavenger: APOTHECARY_STOCK, ...APOTHECARY_SPECIALIST_STOCK }, { scavenger: EVERYDAY_STOCK, ...EVERYDAY_SPECIALIST_STOCK }, { scavenger: HOMESTEAD_STOCK, ...HOMESTEAD_SPECIALIST_STOCK }]) {
  for (const [id, wares] of Object.entries(stock)) {
    const trader = TEMPLATES[id]!;
    TEMPLATES[id] = { ...trader, attrs: { ...trader.attrs, sells: [...new Set([...(trader.attrs?.sells as string[] ?? []), ...wares])] } };
  }
}

registerFirearmShops(TEMPLATES);
registerPackShops(TEMPLATES);

export const RECIPES: Recipe[] = [
  ...PACK_RECIPES,
  ...WORKSHOP_RECIPES,
  ...TACKLE_RECIPES,
  ...OUTFITTING_RECIPES,
  ...HOMESTEAD_RECIPES,
  ...ORCHARD_RECIPES,
  ...REEDBANK_RECIPES,
  ...APOTHECARY_RECIPES,
  ...EVERYDAY_RECIPES,
  ...EXPEDITION_RECIPES,
  {
    id: "fish_hook", keywords: ["fish hook", "fish hooks", "hook", "hooks"], makes: "fish_hook", uses: ["wire"], tools: ["blade"],
    desc: "Bend wire into a fish hook and sharpen the point with a blade (kept).",
  },
  {
    id: "paracord_fishing_line", keywords: ["fishing tackle", "paracord line", "tackle"], makes: "fishing_line", uses: ["paracord", "fish_hook"],
    desc: "Tie a fish hook to the inner strands of a coil of paracord to make a fishing line.",
  },
  {
    id: "campfire", keywords: ["fire", "campfire", "bonfire"], makes: "campfire", uses: ["firewood", "firewood"], place: true,
    desc: "Two armfuls of firewood (or planks) make a campfire here, for cooking. It burns for a few hours.",
  },
  {
    id: "bone_knife", keywords: ["knife", "bone"], makes: "bone_knife", uses: ["bone", "rag"],
    desc: "A bone and a rag make a bone knife (good for skinning and butchering).",
  },
  {
    id: "rag_satchel", keywords: ["sling", "bag", "satchel", "sling bag"], makes: "rag_satchel", uses: ["rag", "rag", "rag"], tools: ["binding"],
    desc: "Knot three rags into a sling bag with a rope strap (the rope is kept). Wear it to carry more.",
  },
  {
    id: "hide_pouch", keywords: ["pouch", "belt pouch"], makes: "hide_pouch", uses: ["hide", "rag"], tools: ["blade"],
    desc: "Cut a hide into a belt pouch, lined with a rag. Keeps small things at hand.",
  },
  {
    id: "knife_sheath", keywords: ["sheath", "scabbard"], makes: "knife_sheath", uses: ["hide"], tools: ["blade"],
    desc: "Cut and fold a hide into a sheath, so your knife is always at your hip.",
  },
  {
    id: "hide_vest", keywords: ["vest", "armor", "armour"], makes: "hide_vest", uses: ["hide", "hide"], tools: ["binding"],
    desc: "Lace two hides into a vest with rope (the rope is kept).",
  },
  {
    id: "fishing_line", keywords: ["line", "fishing", "rod"], makes: "fishing_line", uses: ["rag", "scrap"],
    desc: "Unravel a rag and bend some scrap into a hook.",
  },
  {
    id: "barricade", keywords: ["barricade", "barrier"], makes: "barricade", uses: ["plank", "plank", "nails"], tools: ["hammer"], place: true,
    desc: "Nail two planks across a way in or out ('build barricade north'). Only your party gets through; others must break it.",
  },
  {
    id: "door", keywords: ["door", "plank door", "base door"], makes: "door", uses: ["plank", "plank", "nails"], tools: ["hammer"], place: true,
    desc: "In your base: hang a door on a way in ('build door north'). Your people pass; others must break it down.",
  },
  {
    id: "cache", keywords: ["cache", "hidden cache", "stash hole", "hidey-hole"], makes: "cache", uses: ["plank"], tools: ["dig"], place: true,
    desc: "Dig a hidden stash, lidded with a plank. Locked to you (and your party); others only find it by searching.",
  },
  {
    id: "lean_to", keywords: ["lean-to", "leanto", "shelter", "lean to"], makes: "lean_to", uses: ["tarp", "firewood", "firewood"], tools: ["binding"], place: true,
    desc: "Stretch a tarp over a frame of sticks (rope kept): sleep dry anywhere, and keep the rain off a fire.",
  },
  {
    id: "snare", keywords: ["snare", "trap"], makes: "snare", uses: ["wire"], place: true,
    desc: "Set a wire snare. Small game gets caught in it over a few hours, if there's any about.",
  },
  {
    id: "workbench", keywords: ["workbench", "bench"], makes: "workbench", uses: ["plank", "plank", "plank", "nails"], tools: ["hammer"], place: true,
    desc: "Nail together a workbench here. Some things can only be made at one.",
  },
  {
    id: "crate", keywords: ["crate", "box"], makes: "crate", uses: ["plank", "plank", "plank", "nails"], tools: ["hammer"], place: true, station: "workbench",
    desc: "At a workbench: a crate to store things in (claim it for your group).",
  },
  {
    id: "nail_bat", keywords: ["club", "nail bat", "bat"], makes: "nail_bat", uses: ["plank", "nails"], tools: ["hammer"], station: "workbench",
    desc: "At a workbench: drive nails through a plank end. A nasty club.",
  },
  {
    id: "bandage", keywords: ["bandage"], makes: "bandage", uses: ["rag", "rag"],
    desc: "Two rags make a clean bandage.",
  },
  {
    id: "spear", keywords: ["spear"], makes: "spear", uses: ["pipe", "knife"], tools: ["binding"],
    desc: "Lash a knife to a pipe with rope (the rope is kept).",
  },
  {
    id: "water_filter", keywords: ["filter", "cartridge"], makes: "filter_cartridge",
    uses: ["water_bottle", "rag", "scrap"], people: 2,
    desc: "Two people can pack a filter cartridge from a bottle, a rag and scrap.",
  },
  // Last, so a word they share with an older recipe still means that one.
  ...USEFUL_RECIPES,
  ...OPTIC_RECIPES,
];

/** What 'search' can turn up, by area tag ("loot:food" → LOOT.food). Areas with no loot tag use `general`. */
export const LOOT: Record<string, string[]> = {
  general: ["scrap", "dollars", "rag", "crackers", "trail_mix", "water_bottle", "pipe", "firewood"],
  food: [...PANTRY_FOODS, "jerky", "water_bottle", "grain"],
  medical: ["bandage", "bandage", "rag", "water_bottle"],
  tools: ["rope", "crowbar", "pipe", "knife", "scrap", "paracord", "zippo_lighter"],
  scrap: ["scrap", "scrap", "pipe", "rag"],
  electronics: ["scrap", "scrap", "filter_cartridge", "radio_battery", "radio_headset", "frs_radio", "gmrs_radio", "ham_handheld", "cb_radio"],
  weapons: ["knife", "pipe", "ammo_9mm", "crowbar", ...AMMO_IDS, ...FIREARM_IDS, "red_dot_sight", "rifle_scope"],
  supplies: ["rope", "rag", "backpack", "canned_soup", "ration_pack", "fishing_line", "lighter", "paracord", "fish_hook"],
  knowledge: ["rag", "scrap"],
  fuel: ["scrap", "water_bottle"],
  curios: ["scrap", "dollars", "dollars", "rag"],
  water: ["water_bottle", "water_bottle"],
  wild: ["firewood", "firewood", "grain", "rag"],
};

/** Raw food → cooked version, for 'cook'. */
export const COOKS: Record<string, string> = { raw_meat: "cooked_meat", fish: "cooked_fish", potato: "baked_potato" };

/** Meals are chosen by name or ingredients; 'cook all' only cooks individual raw foods. */
export const COOKING_RECIPES: CookingRecipe[] = [
  ...FISH_RECIPES,
  ...CAMP_KITCHEN_RECIPES,
  ...WORKSHOP_COOKING,
  ...GARDEN_MEALS,
  ...ORCHARD_COOKING,
  ...REEDBANK_COOKING,
  ...EVERYDAY_MEALS,
  { id: "bean_stew", keywords: ["bean stew", "stew"], makes: "bean_stew", uses: ["canned_food", "potato", "water_bottle"], servings: 2,
    desc: "Simmer beans and diced potato into a thick stew." },
  { id: "fish_chowder", keywords: ["fish chowder", "chowder"], makes: "fish_chowder", uses: ["fish", "potato", "water_bottle"], servings: 2,
    desc: "Poach river fish and potato in a simple broth." },
  { id: "camp_hash", keywords: ["camp hash", "hash", "potato hash"], makes: "camp_hash", uses: ["potato", "potato", "egg", "cooking_fat"], servings: 2,
    desc: "Fry diced potatoes until crisp, then fold in an egg." },
  { id: "apple_porridge", keywords: ["apple porridge", "porridge"], makes: "apple_porridge", uses: ["grain", "dried_apples", "water_bottle"], servings: 2,
    desc: "Simmer grain with dried apples until soft and sweet." },
  { id: "peanut_oat_cakes", keywords: ["peanut oat cakes", "peanut oat cake", "oat cakes", "cakes"], makes: "peanut_oat_cakes", uses: ["peanut_butter", "crackers"], servings: 2,
    desc: "Bind crushed crackers with peanut butter and toast into cakes." },
];

/** Directional substitutes for supply requests, not universal recipe or device compatibility. */
const AS_GOOD: Record<string, string[]> = {
  canned_food: ["canned_soup", "canned_peaches", "canned_sardines", ...CANNED_ADDITIONS],
  firewood: ["plank", "wood_shaft"],
  rag: ["fabric_patch"],
  rope: ["paracord"],
  sewing_thread: ["cord_length"],
  nails: ["fasteners"],
  wire: ["copper_coil"],
  bandage: ["gauze_roll", "field_dressing"],
  matches: ["lighter", "zippo_lighter", "flint"],
};

/** The item asked for, then anything that would do as well. */
export function wouldDo(template: string): string[] {
  return [template, ...(AS_GOOD[template] ?? [])];
}

rebalanceCatalogWeights(TEMPLATES);
for (const item of Object.values(TEMPLATES)) rebalanceBeverage(item);
