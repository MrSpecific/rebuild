/** River-work equipment and meals. All quantities are game units. */
import type { CookingRecipe, Recipe, Template } from "./content";

const food = (key: string, desc: string, nutrition: number, water: number, energy: number, weight = 0.5, value = 6): Template => ({
  kind: "item", name: `a serving of ${key}`, keywords: [key, "food"], desc,
  item: { weight, value }, food: { nutrition, water, energy },
});
const dry = (key: string, desc: string): Template => ({
  kind: "item", name: `a packet of ${key}`, keywords: [key], desc,
  item: { weight: 0.5, value: 6 }, portions: { remaining: 4, total: 4, emptyWeight: 0.02 }, attrs: { tags: ["material"] },
});
export const REEDBANK_INGREDIENTS: Record<string, Template> = {
  barley_grits: dry("barley grits", "Coarse barley for soups and fish cakes. Four cooking portions; prepare them with 'cook recipes'."),
  split_peas: dry("split peas", "Dried yellow peas in a folded paper packet. Four cooking portions for the riverside kitchen."),
  watercress: food("watercress", "A small bunch of peppery greens from the cooperative's tended beds. Eat them fresh or cook them into soup.", 12, 8, 4, 0.15, 2),
};
export const REEDBANK_MEALS: Record<string, Template> = {
  reed_smoked_fish: food("reed-smoked fish", "Cooked fish with a deep smoky flavor, wrapped for carrying. A ready meal or an ingredient for a larger pot.", 34, -3, 13, 0.3, 6),
  river_chowder: food("river chowder", "Fish, sweetcorn, and onion in a thick broth. The quay kitchen's dependable supper.", 40, 24, 17),
  smoked_fish_pot: food("smoked fish pot", "Smoked fish and peas cooked into a substantial pot meal.", 42, 18, 18),
  barley_fish_stew: food("barley fish stew", "Fish and barley in a clear broth, with fresh greens stirred through at the end.", 38, 22, 16),
  watercress_soup: food("watercress soup", "Peppery greens mellowed with onion and potato. Warm, light, and easy to share.", 28, 28, 12),
  quay_pea_soup: food("quay pea soup", "Yellow peas and onion cooked down until the spoon leaves a trail.", 36, 22, 15),
  fish_barley_cakes: food("fish barley cakes", "Small browned fish cakes bound with barley and egg. Compact food for the towpath.", 34, 2, 15, 0.3),
};
export const REEDBANK_GEAR: Record<string, Template> = {
  reed_bundle: {
    kind: "item", name: "a bundle of cut reeds", keywords: ["cut reeds", "reed bundle", "reeds"],
    desc: "Sorted, dried reeds for baskets, sleeping mats, and the local smoked-fish recipe.", item: { weight: 0.3, value: 2, qty: 1 }, attrs: { tags: ["material", "flammable"] },
  },
  cork_float: {
    kind: "item", name: "a cork fishing float", keywords: ["cork float", "fishing float", "float"],
    desc: "A salvaged cork float, used with line and a hook to make a bank handline.", item: { weight: 0.03, value: 2, qty: 1 }, attrs: { tags: ["material"] },
  },
  bank_handline: {
    kind: "item", name: "a bank handline", keywords: ["bank handline", "handline"],
    desc: "A wooden spool, a cork float, and a line ending in a hook. Keep it carried and use 'fish' beside water.",
    item: { weight: 0.2, value: 11 }, attrs: { tags: ["fishing:2"] },
  },
  fishing_creel: {
    kind: "item", name: "a reed fishing creel", keywords: ["fishing creel", "reed creel", "creel"],
    desc: "A lidded shoulder basket for fish, meals, and other food. Holds eight weight units and adds five carrying capacity while worn.",
    item: { weight: 0.45, value: 10 }, container: { capacity: 8 },
    wearable: { slot: "shoulder", carry: 5, holds: ["food"], holdsLabel: "fish and other food" },
  },
  reed_sleeping_mat: {
    kind: "item", name: "a woven reed sleeping mat", keywords: ["reed sleeping mat", "reed mat", "sleeping mat"],
    desc: "A tightly woven mat with bound edges. Offers a little warmth and comfort when resting or sleeping.",
    item: { weight: 0.65, value: 9 }, attrs: { tags: ["bedding"], warmth: 1.5 },
  },
  net_mending_roll: {
    kind: "item", name: "a net-mending roll", keywords: ["net mending roll", "net-mending roll", "mending roll"],
    desc: "Patches, cord, and small fittings rolled into cloth. Used by 'repair <item>'; twelve repairs before the supplies run out.",
    item: { weight: 0.35, value: 14 }, durability: 12, attrs: { tags: ["repair:2"] },
  },
  oilskin_smock: {
    kind: "item", name: "an oilskin work smock", keywords: ["oilskin smock", "work smock", "smock"],
    desc: "A heavy patched outer layer from the net loft. Gives modest warmth and leaves the shoulder free for a creel.",
    item: { weight: 0.85, value: 17 }, wearable: { slot: "outer", carry: 0 }, attrs: { insulation: 1.5 },
  },
  wool_watchcap: {
    kind: "item", name: "a wool watchcap", keywords: ["wool watchcap", "watchcap"],
    desc: "A close wool cap with a doubled brim. A compact, warm head layer for long mornings on the bank.",
    item: { weight: 0.15, value: 9 }, wearable: { slot: "head", carry: 0 }, attrs: { insulation: 1 },
  },
  marlinspike: {
    kind: "item", name: "a blunt marlinspike", keywords: ["marlinspike", "rigging spike"],
    desc: "A stout tapered hand tool. It can serve as a light prying tool for stuck lids and hatches.",
    item: { weight: 0.25, value: 8 }, attrs: { tags: ["pry:1"] },
  },
  river_lantern: {
    kind: "item", name: "a caged river lantern", keywords: ["river lantern", "caged lantern"],
    desc: "An oil light inside a wire cage. Needs ignition to light and lamp oil to refill; a full reservoir lasts ten game hours.",
    item: { weight: 0.65, value: 18 }, lamp: { on: false, charge: 100, hours: 10, refill: "lamp_oil", flame: true },
  },
};
export const REEDBANK_ITEMS = { ...REEDBANK_INGREDIENTS, ...REEDBANK_MEALS, ...REEDBANK_GEAR };
export const REEDBANK_STOCK = Object.keys(REEDBANK_ITEMS);
export const REEDBANK_SPECIALIST_STOCK: Record<string, string[]> = {
  river_outfitter: Object.keys(REEDBANK_GEAR),
  camp_cook: [...Object.keys(REEDBANK_INGREDIENTS), ...Object.keys(REEDBANK_MEALS)],
  itinerant_tailor: ["oilskin_smock", "wool_watchcap", "net_mending_roll"],
  toolsmith: ["marlinspike", "bank_handline", "river_lantern"],
};
export const REEDBANK_RECIPES: Recipe[] = [
  { id: "bank_handline", keywords: ["bank handline", "handline"], makes: "bank_handline", uses: ["firewood", "paracord", "fish_hook", "cork_float"], tools: ["blade"], desc: "Carve a spool and attach cord, a hook, and a cork float; blade kept." },
  { id: "fishing_creel", keywords: ["fishing creel", "creel"], makes: "fishing_creel", uses: ["reed_bundle", "reed_bundle", "reed_bundle", "paracord"], tools: ["blade"], desc: "Weave three reed bundles into a lidded shoulder basket; blade kept." },
  { id: "reed_sleeping_mat", keywords: ["reed sleeping mat", "reed mat"], makes: "reed_sleeping_mat", uses: ["reed_bundle", "reed_bundle", "reed_bundle", "reed_bundle", "sewing_thread"], desc: "Weave four bundles of reeds and bind their edges." },
  { id: "net_mending_roll", keywords: ["net mending roll", "mending roll"], makes: "net_mending_roll", uses: ["rag", "sewing_thread", "paracord", "fasteners"], desc: "Roll together small fittings, patches, and cord for equipment repairs." },
  { id: "oilskin_smock", keywords: ["oilskin smock", "work smock"], makes: "oilskin_smock", uses: ["tarp", "fabric_patch", "sewing_thread", "bowstring_wax"], tools: ["sewing_kit"], desc: "Stitch a broad work smock and finish its surface with wax; sewing kit kept." },
  { id: "wool_watchcap", keywords: ["wool watchcap", "watchcap"], makes: "wool_watchcap", uses: ["fabric_patch", "fabric_patch", "sewing_thread"], tools: ["sewing_kit"], desc: "Sew a close cap with a doubled brim; sewing kit kept." },
  { id: "marlinspike", keywords: ["marlinspike", "rigging spike"], makes: "marlinspike", uses: ["metal_plate", "leather_strip"], tools: ["hammer"], desc: "Shape a blunt tapered prying tool and wrap its grip; hammer kept." },
  { id: "river_lantern", keywords: ["river lantern", "caged lantern"], makes: "river_lantern", uses: ["glass_jar", "wire", "wire", "lamp_wick", "lamp_oil"], tools: ["blade"], desc: "Fit a wick and oil reservoir inside a wire-protected glass jar; blade kept." },
];
export const REEDBANK_COOKING: CookingRecipe[] = [
  { id: "reed_smoked_fish", keywords: ["reed-smoked fish", "reed smoked fish"], makes: "reed_smoked_fish", uses: ["fish", "reed_bundle"], servings: 1, desc: "Cook a river fish over a reed-fed fire." },
  { id: "river_chowder", keywords: ["river chowder"], makes: "river_chowder", uses: ["fish", "canned_corn", "onion", "water_bottle"], servings: 2, desc: "Simmer fish and vegetables into a thick chowder." },
  { id: "smoked_fish_pot", keywords: ["smoked fish pot"], makes: "smoked_fish_pot", uses: ["reed_smoked_fish", "split_peas", "onion", "water_bottle"], servings: 2, desc: "Fold smoked fish through peas and onion." },
  { id: "barley_fish_stew", keywords: ["barley fish stew"], makes: "barley_fish_stew", uses: ["fish", "barley_grits", "watercress", "water_bottle"], servings: 2, desc: "Cook barley and fish in broth and finish with greens." },
  { id: "watercress_soup", keywords: ["watercress soup"], makes: "watercress_soup", uses: ["watercress", "potato", "onion", "water_bottle"], servings: 2, desc: "Soften fresh greens with potato and onion." },
  { id: "quay_pea_soup", keywords: ["quay pea soup"], makes: "quay_pea_soup", uses: ["split_peas", "carrot", "onion", "water_bottle"], servings: 2, desc: "Simmer peas and vegetables into a filling soup." },
  { id: "fish_barley_cakes", keywords: ["fish barley cakes"], makes: "fish_barley_cakes", uses: ["fish", "barley_grits", "egg", "cooking_fat"], servings: 2, desc: "Bind fish and barley with egg and brown in a little fat." },
];
