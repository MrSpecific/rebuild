import type { Recipe, Template } from "./content";

export const PRESERVATION_SUPPLIES: Record<string, Template> = {
  preserving_salt: { kind: "item", name: "a packet of preserving salt", keywords: ["preserving salt", "salt"], desc: "Coarse salt in a folded paper packet. Four portions for preserving food.", item: { weight: 0.2, value: 5 }, portions: { remaining: 4, total: 4, emptyWeight: 0 }, attrs: { tags: ["material"] } },
  cider_vinegar: { kind: "item", name: "a bottle of cider vinegar", keywords: ["cider vinegar", "vinegar"], desc: "Sharp-smelling vinegar with a little sediment at the bottom. Four portions for pickling.", item: { weight: 0.4, value: 7 }, portions: { remaining: 4, total: 4, emptyWeight: 0 }, attrs: { tags: ["material"] } },
};
const meal = (name: string, word: string, desc: string, nutrition: number, water: number, energy: number, weight: number): Template => ({
  kind: "item", name, keywords: [word, "food"], desc, item: { weight, value: 6 }, food: { nutrition, water, energy },
});
export const PRESERVED_FOODS: Record<string, Template> = {
  dried_game_jerky: { ...meal("a packet of dried game jerky", "dried game jerky", "Thin strips of salted game dried on a covered rack. Light, chewy food for a journey; save water to go with it.", 32, -6, 12, 0.15),
    keywords: ["dried game jerky", "dried jerky", "jerky", "food"], item: { weight: 0.15, value: 4 } },
  dried_blackberries: meal("a packet of dried blackberries", "dried blackberries", "Dark, chewy berries with a concentrated sharp sweetness. A light snack for the road.", 22, -3, 11, 0.12),
  dried_plums: meal("a packet of dried plums", "dried plums", "Soft, wrinkled pieces of plum, packed after a long spell on the drying rack.", 22, -2, 10, 0.15),
  pickled_beets: meal("a jar of pickled beets", "pickled beets", "Firm beet slices in a sharp, dark-red brine. A moist change from dried rations.", 24, 10, 8, 0.3),
  trail_jerky: meal("a packet of smoked game jerky", "game jerky", "Thin strips of smoked game, chewy at the edges and packed for the trail.", 30, -5, 12, 0.15),
  trail_smoked_fish: meal("a wrapped smoked fish", "smoked fish", "Firm flakes of smoked fish wrapped in clean paper. Ready to eat.", 32, -3, 12, 0.22),
  salt_cured_fish: meal("a packet of salt-cured fish", "salted fish", "Dry, salty pieces of cured fish. Useful travelling food, though you'll want water with it.", 28, -8, 10, 0.18),
  pickled_carrots: meal("a jar of pickled carrots", "pickled carrots", "Crunchy carrot slices in a sharp brine, sealed beneath a sound lid.", 26, 8, 8, 0.3),
};
const station = (name: string, keywords: string[], desc: string): Template => ({
  kind: "item", name, keywords, desc, fixed: true, item: { weight: 8, value: 0 }, attrs: { structure: true, tags: ["flammable"] },
});
export const PRESERVATION_STATIONS: Record<string, Template> = {
  camp_smoker: station("a camp smoker", ["camp smoker", "smoker"], "A small smoking cabinet with wire racks and a covered fuel tray. Each batch includes its own fuel. Inspect preservation recipes to load it."),
  drying_rack: station("a covered drying rack", ["drying rack", "covered drying rack"], "Mesh shelves under a sloping tarp, with open sides for air. Prepared game and sliced fruit dry here while you're away."),
  pickling_vat: station("a pickling vat", ["pickling vat", "vat"], "A glazed vessel on a wooden stand. A weighted lid keeps a single batch covered while it cures."),
};
export const PRESERVATION_BUILDS: Recipe[] = [
  { id: "camp_smoker", keywords: ["camp smoker", "smoker"], makes: "camp_smoker", uses: ["plank", "plank", "metal_plate", "wire"], tools: ["hammer"], place: true, desc: "Build a covered smoking cabinet with wire racks and a metal fuel tray." },
  { id: "drying_rack", keywords: ["drying rack", "covered drying rack"], makes: "drying_rack", uses: ["plank", "wire", "tarp", "paracord"], tools: ["blade"], place: true, desc: "Stretch wire shelves beneath a tarp roof for drying prepared game and sliced fruit." },
  { id: "pickling_vat", keywords: ["pickling vat", "vat"], makes: "pickling_vat", uses: ["glass_jar", "glass_jar", "plank", "rag"], place: true, desc: "Set a covered pickling vessel on a stable wooden stand." },
];
export interface PreservationRecipe { id: string; station: string; uses: { id: string; qty: number }[]; makes: string; yield: number; hours: number; smoke?: boolean }
/** Durations and portions are game balance values. */
export const PRESERVATION_RECIPES: PreservationRecipe[] = [
  { id: "dried jerky", station: "drying_rack", uses: [{ id: "raw_meat", qty: 2 }, { id: "preserving_salt", qty: 1 }], makes: "dried_game_jerky", yield: 3, hours: 12 },
  { id: "dried blackberries", station: "drying_rack", uses: [{ id: "blackberries", qty: 4 }], makes: "dried_blackberries", yield: 2, hours: 12 },
  { id: "dried plums", station: "drying_rack", uses: [{ id: "orchard_plums", qty: 3 }], makes: "dried_plums", yield: 2, hours: 14 },
  { id: "pickled beets", station: "pickling_vat", uses: [{ id: "beet", qty: 3 }, { id: "cider_vinegar", qty: 1 }, { id: "preserving_salt", qty: 1 }, { id: "glass_jar", qty: 2 }], makes: "pickled_beets", yield: 2, hours: 16 },
  { id: "game jerky", station: "camp_smoker", uses: [{ id: "raw_meat", qty: 2 }, { id: "preserving_salt", qty: 1 }, { id: "firewood", qty: 2 }], makes: "trail_jerky", yield: 2, hours: 8, smoke: true },
  { id: "smoked fish", station: "camp_smoker", uses: [{ id: "fish", qty: 2 }, { id: "preserving_salt", qty: 1 }, { id: "firewood", qty: 1 }], makes: "trail_smoked_fish", yield: 2, hours: 6, smoke: true },
  { id: "dried apples", station: "drying_rack", uses: [{ id: "apple", qty: 3 }], makes: "dried_apples", yield: 2, hours: 12 },
  { id: "dried orchard apples", station: "drying_rack", uses: [{ id: "orchard_apple", qty: 3 }], makes: "dried_apples", yield: 2, hours: 12 },
  { id: "salted fish", station: "pickling_vat", uses: [{ id: "fish", qty: 2 }, { id: "preserving_salt", qty: 2 }], makes: "salt_cured_fish", yield: 2, hours: 12 },
  { id: "pickled carrots", station: "pickling_vat", uses: [{ id: "carrot", qty: 3 }, { id: "cider_vinegar", qty: 1 }, { id: "preserving_salt", qty: 1 }, { id: "glass_jar", qty: 1 }], makes: "pickled_carrots", yield: 1, hours: 16 },
];
