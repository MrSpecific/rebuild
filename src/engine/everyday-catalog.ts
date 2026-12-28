/** Pantry variety and practical equipment, using the existing food, crafting, and gear rules. */
import type { CookingRecipe, Recipe, Template } from "./content";
import type { GearSlot } from "./types";

const food = (name: string, keywords: string[], desc: string, nutrition: number, water: number, energy: number, weight: number, value: number): Template =>
  ({ kind: "item", name, keywords: [...keywords, "food"], desc, item: { weight, value }, food: { nutrition, water, energy } });
const clothing = (name: string, keywords: string[], desc: string, slot: GearSlot, insulation: number, weight: number, value: number): Template =>
  ({ kind: "item", name, keywords, desc, item: { weight, value }, wearable: { slot, carry: 0 }, attrs: { insulation } });

export const PANTRY_ADDITIONS: Record<string, Template> = {
  cultivated_mushrooms: food("a punnet of cultivated mushrooms", ["cultivated mushrooms", "oyster mushrooms"], "Firm oyster mushrooms from a tended growing bed, packed in folded paper. These are edible cooking mushrooms, distinct from unidentified pale caps found in the wild.", 14, 6, 4, 0.25, 4),
  canned_lentils: food("a can of lentils", ["lentils", "canned lentils", "can", "tin"], "Brown lentils in a little broth. Ready to eat cold, or stretch into a pot of soup.", 32, 8, 11, 0.7, 4),
  canned_chickpeas: food("a can of chickpeas", ["chickpeas", "canned chickpeas", "garbanzos", "can", "tin"], "Round chickpeas under a faded blue label. Firm enough to fry, soft enough to eat straight from the tin.", 34, 5, 12, 0.7, 4),
  canned_tomatoes: food("a can of chopped tomatoes", ["canned tomatoes", "chopped tomatoes", "tomatoes", "can", "tin"], "Chopped tomatoes in bright red juice. A little acidity makes a plain meal feel less plain.", 16, 14, 5, 0.6, 3),
  canned_corn: food("a can of sweetcorn", ["sweetcorn", "canned corn", "sweet corn", "can", "tin"], "Yellow kernels in lightly salted water. The label still promises a summer harvest.", 26, 8, 9, 0.6, 3),
  canned_tuna: food("a tin of tuna", ["tuna", "canned tuna", "tin", "can"], "Flaked tuna packed in oil. A small tin with a stubborn pull ring.", 30, -4, 11, 0.3, 5),
  dried_apricots: food("a packet of dried apricots", ["dried apricots", "apricots", "fruit", "snack"], "Wrinkled orange fruit in a waxed paper packet. Sweet and chewy walking food.", 22, 0, 9, 0.2, 4),
  roasted_peanuts: food("a pouch of roasted peanuts", ["roasted peanuts", "peanuts", "nuts", "snack"], "A handful of roasted nuts in a folded foil pouch. Filling, dry, and faintly salty.", 28, -6, 12, 0.2, 4),
  oat_biscuits: food("a packet of oat biscuits", ["oat biscuits", "biscuits", "oat cookies", "snack"], "Thick oat biscuits with crumbled edges. A little sweet, mostly sturdy.", 24, -4, 9, 0.25, 3),
};
export const CANNED_ADDITIONS = ["canned_lentils", "canned_chickpeas", "canned_tomatoes", "canned_corn", "canned_tuna"];

export const CAMP_MEALS: Record<string, Template> = {
  lentil_potage: food("a bowl of lentil potage", ["lentil potage", "lentil soup", "potage"], "Lentils and potato simmered until the broth turns thick. A steady meal for a cold evening.", 36, 22, 16, 0.65, 6),
  chickpea_skillet: food("a serving of tomato chickpea skillet", ["chickpea skillet", "tomato chickpea skillet"], "Chickpeas fried in a little fat, then turned through reduced tomatoes.", 38, 12, 17, 0.6, 7),
  tuna_cakes: food("a serving of tuna cakes", ["tuna cakes", "tuna cake", "fish cakes"], "Small toasted cakes of flaked tuna and cracker crumbs, held together with egg.", 35, 0, 16, 0.35, 6),
  corn_fritters: food("a serving of corn fritters", ["corn fritters", "corn fritter", "fritters"], "Sweetcorn and crushed grain fried into little uneven cakes. Crisp at the edges.", 30, 0, 14, 0.35, 5),
  trail_crumble: food("a serving of apricot trail crumble", ["trail crumble", "apricot crumble"], "Toasted biscuit crumbs, chopped apricots, and peanut butter. Packed into a parcel for the road.", 32, -3, 17, 0.3, 5),
  tomato_grain_pot: food("a bowl of tomato grain pot", ["tomato grain pot", "tomato grain", "grain pot"], "Grain simmered in tomato broth until it swells and softens.", 30, 20, 13, 0.6, 5),
};

export const EVERYDAY_CLOTHING: Record<string, Template> = {
  patchwork_hood: clothing("a patchwork hood", ["patchwork hood", "hood"], "A cloth hood with patchwork padding and ties under the chin. A warm head layer that leaves the neck slot free.", "head", 1.5, 0.35, 14),
  neck_wrap: clothing("a soft neck wrap", ["neck wrap", "neck gaiter", "gaiter"], "A short tube of folded cloth. Less warmth than a wool scarf, but barely any weight.", "neck", 0.5, 0.1, 5),
  wool_undershirt: clothing("a wool undershirt", ["wool undershirt", "undershirt", "base layer"], "Thin wool with carefully darned seams. Occupies the torso slot beneath an outer coat.", "torso", 1, 0.35, 12),
  padded_liner: clothing("a padded coat liner", ["padded liner", "coat liner", "liner"], "A padded liner with its own buttons. Worn as an outer layer, it trades some parka warmth for less weight.", "outer", 2, 0.9, 26),
  patched_overalls: clothing("a pair of patched overalls", ["patched overalls", "overalls", "work trousers"], "Heavy work trousers with a stitched bib and broad knee patches. Occupies the legs slot.", "legs", 1, 1.1, 18),
  felt_boots: clothing("a pair of felt-lined boots", ["felt boots", "felt-lined boots", "lined boots"], "Leather boots with removable felt lining and replacement laces. A middle ground between hiking and winter boots.", "feet", 1, 1.3, 24),
};

export const EVERYDAY_BAGS: Record<string, Template> = {
  forager_satchel: {
    kind: "item", name: "a forager's satchel", keywords: ["forager satchel", "foraging bag", "forager's satchel"],
    desc: "A light shoulder bag divided into broad compartments for food, seeds, hides, and gathered herbs.",
    item: { weight: 0.5, value: 9 }, container: { capacity: 8 },
    wearable: { slot: "shoulder", carry: 5, holds: ["food", "seed", "hide", "medicinal_herbs"], holdsLabel: "food, seeds, hides, and medicinal herbs" },
  },
  medical_roll: {
    kind: "item", name: "a medical belt roll", keywords: ["medical roll", "medical belt roll", "dressing roll"],
    desc: "Small labeled pockets on a folding belt roll. Keeps medical supplies and medicines ready at your waist.",
    item: { weight: 0.25, value: 10 }, container: { capacity: 3 },
    wearable: { slot: "waist", carry: 2, quick: true, holds: ["medical", "medicine"], holdsLabel: "medical supplies and medicines" },
  },
  makers_roll: {
    kind: "item", name: "a maker's tool roll", keywords: ["makers roll", "maker's roll", "tool roll"],
    desc: "A compact belt roll with fitted loops for small hand tools and sewing supplies. Less room than a full tool belt.",
    item: { weight: 0.45, value: 12 }, container: { capacity: 5 },
    wearable: { slot: "waist", carry: 3, quick: true, holds: ["blade", "pry", "hammer", "dig", "repair", "write", "sewing_thread"], holdsLabel: "hand tools, repair supplies, and sewing thread" },
  },
};

export const EVERYDAY_TOOLS: Record<string, Template> = {
  hand_trowel: {
    kind: "item", name: "a hand trowel", keywords: ["hand trowel", "trowel", "garden trowel"],
    desc: "A short digging blade with a wrapped handle. Fits in a tool roll; less capable than a full shovel.",
    item: { weight: 0.4, value: 8 }, attrs: { tags: ["dig:2"] }, durability: 30,
  },
  pocket_prybar: {
    kind: "item", name: "a pocket pry bar", keywords: ["pocket prybar", "pocket pry bar", "small prybar"],
    desc: "A short bent bar with a flattened end. Easier to carry than a crowbar, with less leverage.",
    item: { weight: 0.45, value: 12 }, attrs: { tags: ["pry:2"] }, durability: 35,
  },
  carpenters_mallet: {
    kind: "item", name: "a carpenter's mallet", keywords: ["carpenters mallet", "carpenter's mallet", "mallet"],
    desc: "A wooden head wedged onto a stout handle. A proper hammering tool, with enough heft for a desperate swing.",
    item: { weight: 0.8, value: 12 }, weapon: { damage: "1d4", styles: ["bash"] }, attrs: { tags: ["hammer:3", "flammable"] }, durability: 40,
  },
};

export const EVERYDAY_ITEMS = { ...PANTRY_ADDITIONS, ...CAMP_MEALS, ...EVERYDAY_CLOTHING, ...EVERYDAY_BAGS, ...EVERYDAY_TOOLS };
export const EVERYDAY_STOCK = [...Object.keys(PANTRY_ADDITIONS), ...Object.keys(EVERYDAY_CLOTHING), ...Object.keys(EVERYDAY_BAGS), ...Object.keys(EVERYDAY_TOOLS)];
/** Keep starting shops modest; specialists and outlying traders carry the rest. */
export const EVERYDAY_STARTER_STOCK = [...Object.keys(PANTRY_ADDITIONS), "neck_wrap", "wool_undershirt", "hand_trowel", "medical_roll"];
export const EVERYDAY_SPECIALIST_STOCK: Record<string, string[]> = {
  camp_cook: [...Object.keys(PANTRY_ADDITIONS), ...Object.keys(CAMP_MEALS)],
  itinerant_tailor: [...Object.keys(EVERYDAY_CLOTHING), "forager_satchel", "medical_roll", "makers_roll"],
  herbalist: ["medical_roll"],
  salvage_mechanic: [...Object.keys(EVERYDAY_TOOLS), "makers_roll"],
  river_outfitter: ["forager_satchel", "roasted_peanuts", "dried_apricots"],
  seed_keeper: ["hand_trowel", "forager_satchel"],
  toolsmith: [...Object.keys(EVERYDAY_TOOLS), "makers_roll"],
};

export const EVERYDAY_MEALS: CookingRecipe[] = [
  { id: "lentil_potage", keywords: ["lentil potage", "lentil soup"], makes: "lentil_potage", uses: ["canned_lentils", "potato", "water_bottle"], servings: 2, desc: "Simmer lentils and diced potato into a thick soup." },
  { id: "chickpea_skillet", keywords: ["chickpea skillet", "tomato chickpea skillet"], makes: "chickpea_skillet", uses: ["canned_chickpeas", "canned_tomatoes", "cooking_fat"], servings: 2, desc: "Fry chickpeas, then cook them down with chopped tomatoes." },
  { id: "tuna_cakes", keywords: ["tuna cakes", "tuna cake", "fish cakes"], makes: "tuna_cakes", uses: ["canned_tuna", "crackers", "egg"], servings: 2, desc: "Bind tuna and cracker crumbs with egg and toast into cakes." },
  { id: "corn_fritters", keywords: ["corn fritters", "corn fritter", "fritters"], makes: "corn_fritters", uses: ["canned_corn", "grain", "egg", "cooking_fat"], servings: 3, desc: "Crush grain, mix with corn and egg, and fry small fritters." },
  { id: "trail_crumble", keywords: ["trail crumble", "apricot crumble"], makes: "trail_crumble", uses: ["dried_apricots", "oat_biscuits", "peanut_butter"], servings: 3, desc: "Toast biscuits and apricots with peanut butter into a portable crumble." },
  { id: "tomato_grain_pot", keywords: ["tomato grain pot", "tomato grain", "grain pot"], makes: "tomato_grain_pot", uses: ["canned_tomatoes", "grain", "water_bottle"], servings: 2, desc: "Simmer grain in tomato broth until tender." },
];

export const EVERYDAY_RECIPES: Recipe[] = [
  { id: "patchwork_hood", keywords: ["patchwork hood"], makes: "patchwork_hood", uses: ["fabric_patch", "fabric_patch", "sewing_thread"], tools: ["sewing_kit"], desc: "Sew a padded hood with a cloth lining." },
  { id: "neck_wrap", keywords: ["neck wrap", "neck gaiter"], makes: "neck_wrap", uses: ["rag", "sewing_thread"], tools: ["sewing_kit"], desc: "Fold and stitch cloth into a light neck wrap." },
  { id: "wool_undershirt", keywords: ["wool undershirt", "base layer"], makes: "wool_undershirt", uses: ["fabric_patch", "fabric_patch", "sewing_thread"], tools: ["sewing_kit"], desc: "Piece together a light insulating undershirt." },
  { id: "padded_liner", keywords: ["padded liner", "coat liner"], makes: "padded_liner", uses: ["fabric_patch", "fabric_patch", "fabric_patch", "sewing_thread", "sewing_thread"], tools: ["sewing_kit"], desc: "Quilt salvaged cloth into a padded outer layer." },
  { id: "patched_overalls", keywords: ["patched overalls", "overalls"], makes: "patched_overalls", uses: ["fabric_patch", "fabric_patch", "leather_strip", "sewing_thread"], tools: ["sewing_kit"], desc: "Stitch sturdy work trousers with reinforced knees." },
  { id: "felt_boots", keywords: ["felt boots", "felt-lined boots"], makes: "felt_boots", uses: ["hide", "fabric_patch", "leather_strip", "sewing_thread"], tools: ["sewing_kit", "blade"], desc: "Line hide boots with salvaged insulating cloth." },
  { id: "forager_satchel", keywords: ["forager satchel", "foraging bag"], makes: "forager_satchel", uses: ["fabric_patch", "fabric_patch", "paracord", "sewing_thread"], tools: ["sewing_kit"], desc: "Sew a shoulder bag with compartments for gathered supplies." },
  { id: "medical_roll", keywords: ["medical roll", "medical belt roll"], makes: "medical_roll", uses: ["fabric_patch", "leather_strip", "sewing_thread"], tools: ["sewing_kit"], desc: "Make a belt roll for dressings and medicines." },
  { id: "makers_roll", keywords: ["makers roll", "tool roll"], makes: "makers_roll", uses: ["hide", "leather_strip", "sewing_thread"], tools: ["sewing_kit", "blade"], desc: "Cut and stitch a compact roll for hand tools." },
  { id: "hand_trowel", keywords: ["hand trowel", "trowel"], makes: "hand_trowel", uses: ["metal_plate", "leather_strip"], tools: ["hammer"], desc: "Shape a small digging tool from a plate and a wrapped grip." },
  { id: "pocket_prybar", keywords: ["pocket prybar", "pocket pry bar"], makes: "pocket_prybar", uses: ["scrap", "scrap", "leather_strip"], tools: ["hammer"], desc: "Shape a compact pry bar and wrap the grip." },
  { id: "carpenters_mallet", keywords: ["carpenters mallet", "carpenter's mallet", "mallet"], makes: "carpenters_mallet", uses: ["firewood", "plank", "fasteners"], tools: ["blade"], desc: "Fit a wooden head onto a shaped handle." },
];
