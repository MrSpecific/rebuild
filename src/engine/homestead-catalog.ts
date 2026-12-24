/** More things to grow, cook, sleep under, and write with. All use existing item rules. */
import type { CookingRecipe, Recipe, Template } from "./content";

const food = (name: string, keywords: string[], desc: string, nutrition: number, water: number, energy: number, weight: number, value: number): Template =>
  ({ kind: "item", name, keywords: [...keywords, "food"], desc, item: { weight, value }, food: { nutrition, water, energy } });
const seeds = (crop: string, desc: string): Template => ({
  kind: "item", name: `${crop} seeds`, keywords: [`${crop} seeds`, "seeds", "seed"], desc,
  item: { weight: 0.02, value: 3, qty: 1 }, attrs: { tags: ["seed"] },
});

export const GARDEN_SEEDS: Record<string, Template> = {
  carrot_seeds: seeds("carrot", "Tiny ridged seeds in a folded seed-swap envelope. Somebody has drawn an orange root on the front."),
  beet_seeds: seeds("beet", "Rough little seed clusters in a paper packet stained purple along one edge."),
  onion_seeds: seeds("onion", "Black seeds rattling in a film canister. A strip of tape says KEEP DRY."),
  cabbage_seeds: seeds("cabbage", "Round brown seeds wrapped in a page from an old planting calendar."),
  pea_seeds: seeds("pea", "Wrinkled dried peas saved from the last good harvest. These are for planting."),
  squash_seeds: seeds("squash", "Broad pale seeds in a cloth pouch, sorted and dried by hand."),
  radish_seeds: seeds("radish", "Small brown seeds in a creased envelope with a red root sketched beside the name."),
  turnip_seeds: seeds("turnip", "Round seeds in a paper twist, labeled in the seed keeper's compact handwriting."),
  leek_seeds: seeds("leek", "Angular black seeds tucked into a reused tea tin. A drawing of long leaves identifies the crop."),
  kale_seeds: seeds("kale", "A seed-swap packet folded twice at the top, with a pressed leaf marking the variety."),
};

export const GARDEN_CROPS: Record<string, { template: string; plant: string; words: string[] }> = {
  carrot_seeds: { template: "carrot", plant: "carrots", words: ["carrot", "carrots"] },
  beet_seeds: { template: "beet", plant: "beets", words: ["beet", "beets", "beetroot"] },
  onion_seeds: { template: "onion", plant: "onions", words: ["onion", "onions"] },
  cabbage_seeds: { template: "cabbage", plant: "cabbages", words: ["cabbage", "cabbages"] },
  pea_seeds: { template: "garden_peas", plant: "peas", words: ["pea", "peas", "garden peas"] },
  squash_seeds: { template: "winter_squash", plant: "squashes", words: ["squash", "squashes", "winter squash"] },
  radish_seeds: { template: "radish", plant: "radishes", words: ["radish", "radishes"] },
  turnip_seeds: { template: "turnip", plant: "turnips", words: ["turnip", "turnips"] },
  leek_seeds: { template: "leek", plant: "leeks", words: ["leek", "leeks"] },
  kale_seeds: { template: "kale", plant: "kale leaves", words: ["kale", "kale leaves"] },
};

export const GARDEN_PRODUCE: Record<string, Template> = {
  carrot: food("a garden carrot", ["carrot", "carrots"], "An uneven orange carrot, still dusty at the crown. Crisp enough to eat on the walk home.", 16, 7, 5, 0.15, 2),
  beet: food("a garden beet", ["beet", "beets", "beetroot"], "A dark red root with a curl of stem. Earthy and sweet, and liable to stain everything.", 18, 6, 6, 0.2, 2),
  onion: food("a yellow onion", ["onion", "onions"], "Papery skin over a firm yellow onion. Sharp raw, mellow after a little time over the fire.", 12, 4, 4, 0.2, 2),
  cabbage: food("a small cabbage", ["cabbage", "cabbages"], "A tightly folded head of green leaves. The outermost leaf has a few honest holes.", 22, 12, 6, 0.65, 3),
  garden_peas: food("a handful of garden peas", ["garden peas", "peas", "fresh peas"], "Sweet green peas shelled into a folded leaf. A small reward for a patient gardener.", 20, 5, 7, 0.2, 3),
  winter_squash: food("a small winter squash", ["winter squash", "squash", "squashes"], "A small hard-skinned squash with dense orange flesh. Best stretched into a pot of something warm.", 24, 6, 8, 0.8, 4),
  radish: food("a garden radish", ["radish", "radishes"], "A bright red root with a pale tip and a sharp, peppery bite. A few grains of soil cling beneath the leaves.", 10, 7, 3, 0.1, 2),
  turnip: food("a small turnip", ["turnip", "turnips"], "A firm white root with a purple shoulder. The cut stem smells faintly of cabbage.", 18, 8, 6, 0.3, 3),
  leek: food("a garden leek", ["leek", "leeks"], "Long blue-green leaves rise from a pale, tightly wrapped stem. Mild enough to soften into a pot of soup.", 14, 6, 4, 0.25, 3),
  kale: food("a bunch of kale", ["kale", "kale leaves"], "Dark, crinkled leaves tied with a scrap of thread. Their sturdy stems hold up well in a stew.", 16, 8, 5, 0.2, 3),
};

export const GARDEN_DISHES: Record<string, Template> = {
  root_vegetable_stew: food("a bowl of root vegetable stew", ["root vegetable stew", "root stew"], "Carrot, beet, and potato simmered until the broth turns sunset red.", 34, 22, 14, 0.6, 6),
  onion_potato_soup: food("a bowl of onion potato soup", ["onion potato soup", "onion soup"], "Soft onion and potato in a plain, sweet broth. The sort of supper that uses the last of the basket.", 30, 24, 13, 0.6, 5),
  braised_cabbage: food("a serving of braised cabbage", ["braised cabbage", "cabbage skillet"], "Cabbage and onion slowly softened in a little cooking fat, browned at the edges.", 30, 10, 13, 0.4, 5),
  pea_grain_pilaf: food("a bowl of pea grain pilaf", ["pea grain pilaf", "pea pilaf"], "Tender grain dotted with green peas and small pieces of sweet onion.", 34, 16, 15, 0.5, 6),
  squash_lentil_stew: food("a bowl of squash lentil stew", ["squash lentil stew", "squash stew"], "Lentils and orange squash cooked down into a thick, filling stew.", 40, 20, 17, 0.65, 7),
  beet_carrot_hash: food("a serving of beet carrot hash", ["beet carrot hash", "root hash"], "Diced roots fried until their edges catch, with egg folded through at the end.", 34, 4, 16, 0.4, 6),
  leek_barley_soup: food("a bowl of leek barley soup", ["leek barley soup"], "Soft leek and barley in a savory broth. The grains have taken up enough liquid to make a spoon stand briefly upright.", 34, 24, 14, 0.6, 6),
  turnip_pea_stew: food("a bowl of turnip pea stew", ["turnip pea stew"], "Turnip pieces and yellow peas simmered into a thick stew, with sweet onion through the broth.", 38, 20, 16, 0.6, 6),
  kale_bean_pot: food("a bowl of kale bean pot", ["kale bean pot"], "Beans and chopped kale in a tomato broth. The leaves still have a little bite to them.", 38, 20, 16, 0.6, 7),
  skillet_radishes: food("a serving of skillet radishes", ["skillet radishes", "cooked radishes"], "Halved radishes browned with onion. Their sharpness has mellowed, leaving a little sweetness at the edges.", 26, 8, 11, 0.35, 5),
};

const cookware = (name: string, keywords: string[], desc: string, weight: number, value: number): Template => ({
  kind: "item", name, keywords, desc, item: { weight, value }, attrs: { tags: ["cookware"], boilsWater: true },
});
export const CAMP_COOKWARE: Record<string, Template> = {
  mess_tin: cookware("a folding mess tin", ["mess tin", "folding mess tin"], "A shallow metal cooking tin with a folding wire handle. Light enough for one person's pack; holds water for boiling.", 0.35, 8),
  camp_kettle: cookware("a camp kettle", ["camp kettle", "kettle"], "A squat kettle with a broad base and a dented spout. Set it beside a fire to boil dirty water.", 0.7, 14),
  iron_skillet: cookware("a deep iron skillet", ["iron skillet", "deep skillet", "skillet"], "Heavy iron with a seasoned cooking surface and sides deep enough to boil water. It will outlast its next owner.", 1.8, 18),
};

const bedding = (name: string, keywords: string[], desc: string, weight: number, value: number, warmth: number): Template => ({
  kind: "item", name, keywords, desc, item: { weight, value }, attrs: { tags: ["bedding"], warmth },
});
export const CAMP_BEDDING: Record<string, Template> = {
  woven_coverlet: bedding("a woven coverlet", ["woven coverlet", "coverlet"], "Strips of salvaged fabric woven into a light cover. A little comfort without much weight.", 0.7, 9, 1),
  canvas_sleep_roll: bedding("a canvas sleep roll", ["canvas sleep roll", "sleep roll"], "A padded cloth roll inside a canvas wrap, tied with cord. Bulky, serviceable bedding for nights away from home.", 1.8, 19, 2),
  fleece_sleeping_liner: bedding("a fleece sleeping liner", ["fleece sleeping liner", "sleeping liner"], "A soft stitched sleeping sleeve. Warm for its weight, though less snug than a down bag.", 0.6, 22, 2),
};

const writer = (name: string, keywords: string[], desc: string, value: number, durability: number): Template => ({
  kind: "item", name, keywords, desc, item: { weight: 0.05, value }, attrs: { tags: ["write:3"] }, durability,
});
export const WRITING_TOOLS: Record<string, Template> = {
  carpenters_pencil: writer("a carpenter's pencil", ["carpenters pencil", "carpenter's pencil", "pencil"], "A broad, flat pencil sharpened with a knife. Writes on paper and rough surfaces without rolling off the bench.", 4, 30),
  charcoal_pencil: writer("a charcoal pencil", ["charcoal pencil"], "A sliver of charcoal bound into a wooden holder. Leaves a dark line on notes, signs, and walls.", 2, 12),
  tailors_chalk: writer("a wedge of tailor's chalk", ["tailors chalk", "tailor's chalk", "chalk"], "A blunt triangle of white chalk. Useful for cloth marks, short notes, and messages on walls.", 2, 16),
};

export const HOMESTEAD_ITEMS = { ...GARDEN_SEEDS, ...GARDEN_PRODUCE, ...GARDEN_DISHES, ...CAMP_COOKWARE, ...CAMP_BEDDING, ...WRITING_TOOLS };
export const HOMESTEAD_STOCK = [...Object.keys(GARDEN_SEEDS), ...Object.keys(GARDEN_PRODUCE), ...Object.keys(CAMP_COOKWARE), ...Object.keys(CAMP_BEDDING), ...Object.keys(WRITING_TOOLS)];
export const HOMESTEAD_SPECIALIST_STOCK: Record<string, string[]> = {
  seed_keeper: [...Object.keys(GARDEN_SEEDS), ...Object.keys(GARDEN_PRODUCE)],
  camp_cook: [...Object.keys(GARDEN_PRODUCE), ...Object.keys(GARDEN_DISHES), ...Object.keys(CAMP_COOKWARE)],
  itinerant_tailor: [...Object.keys(CAMP_BEDDING), "tailors_chalk"],
  river_outfitter: ["mess_tin", "camp_kettle", "canvas_sleep_roll"],
  toolsmith: [...Object.keys(CAMP_COOKWARE), "carpenters_pencil"],
  stationer: Object.keys(WRITING_TOOLS),
};

export const GARDEN_MEALS: CookingRecipe[] = [
  { id: "root_vegetable_stew", keywords: ["root vegetable stew", "root stew"], makes: "root_vegetable_stew", uses: ["carrot", "beet", "potato", "water_bottle"], servings: 2, desc: "Simmer chopped roots in water until tender." },
  { id: "onion_potato_soup", keywords: ["onion potato soup", "onion soup"], makes: "onion_potato_soup", uses: ["onion", "potato", "water_bottle"], servings: 2, desc: "Cook onion and potato slowly into a sweet broth." },
  { id: "braised_cabbage", keywords: ["braised cabbage", "cabbage skillet"], makes: "braised_cabbage", uses: ["cabbage", "onion", "cooking_fat"], servings: 2, desc: "Soften cabbage and onion in a little fat." },
  { id: "pea_grain_pilaf", keywords: ["pea grain pilaf", "pea pilaf"], makes: "pea_grain_pilaf", uses: ["garden_peas", "grain", "onion", "water_bottle"], servings: 2, desc: "Simmer grain, peas, and chopped onion together." },
  { id: "squash_lentil_stew", keywords: ["squash lentil stew", "squash stew"], makes: "squash_lentil_stew", uses: ["winter_squash", "canned_lentils", "water_bottle"], servings: 2, desc: "Cook squash and lentils into a thick stew." },
  { id: "beet_carrot_hash", keywords: ["beet carrot hash", "root hash"], makes: "beet_carrot_hash", uses: ["beet", "carrot", "egg", "cooking_fat"], servings: 2, desc: "Fry diced roots and fold through an egg." },
  { id: "leek_barley_soup", keywords: ["leek barley soup"], makes: "leek_barley_soup", uses: ["leek", "barley_grits", "onion", "water_bottle"], servings: 2, desc: "Soften leek and onion, then simmer with a portion of barley." },
  { id: "turnip_pea_stew", keywords: ["turnip pea stew"], makes: "turnip_pea_stew", uses: ["turnip", "split_peas", "onion", "water_bottle"], servings: 2, desc: "Simmer turnip and a portion of dried peas with onion." },
  { id: "kale_bean_pot", keywords: ["kale bean pot"], makes: "kale_bean_pot", uses: ["kale", "canned_food", "canned_tomatoes", "water_bottle"], servings: 2, desc: "Cook chopped kale with beans and tomatoes into a thick pot meal." },
  { id: "skillet_radishes", keywords: ["skillet radishes", "cooked radishes"], makes: "skillet_radishes", uses: ["radish", "onion", "cooking_fat"], servings: 2, desc: "Brown halved radishes and onion in a little fat." },
];

export const HOMESTEAD_RECIPES: Recipe[] = [
  { id: "woven_coverlet", keywords: ["woven coverlet", "coverlet"], makes: "woven_coverlet", uses: ["rag", "rag", "sewing_thread"], tools: ["sewing_kit"], desc: "Weave cloth strips together and stitch the edges." },
  { id: "canvas_sleep_roll", keywords: ["canvas sleep roll", "sleep roll"], makes: "canvas_sleep_roll", uses: ["tarp", "fabric_patch", "fabric_patch", "paracord", "sewing_thread"], tools: ["sewing_kit"], desc: "Pad a canvas wrap and stitch it into a sleeping roll." },
  { id: "fleece_sleeping_liner", keywords: ["fleece sleeping liner", "sleeping liner"], makes: "fleece_sleeping_liner", uses: ["fabric_patch", "fabric_patch", "sewing_thread", "sewing_thread"], tools: ["sewing_kit"], desc: "Stitch soft salvaged cloth into a close sleeping sleeve." },
  { id: "mess_tin", keywords: ["mess tin", "folding mess tin"], makes: "mess_tin", uses: ["metal_plate", "wire"], tools: ["hammer"], desc: "Shape a metal tin and add a folding wire handle." },
  { id: "camp_kettle", keywords: ["camp kettle", "kettle"], makes: "camp_kettle", uses: ["metal_plate", "metal_plate", "wire", "fasteners"], tools: ["hammer"], desc: "Shape and fasten a squat kettle with a lifting handle." },
  { id: "iron_skillet", keywords: ["iron skillet", "deep skillet", "skillet"], makes: "iron_skillet", uses: ["metal_plate", "metal_plate", "scrap", "fasteners"], tools: ["hammer"], desc: "Rework heavy iron into a deep cooking pan." },
  { id: "charcoal_pencil", keywords: ["charcoal pencil"], makes: "charcoal_pencil", uses: ["charcoal", "firewood", "sewing_thread"], tools: ["blade"], desc: "Carve a wooden holder around a charcoal core and bind it shut." },
];
