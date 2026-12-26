/** Workshop finds and pantry staples. Weights use the catalog's original units before normalization. */
import type { CookingRecipe, Recipe, Template } from "./content";
import type { Armor, GearSlot, Weapon } from "./types";
import { COLOR_MATERIALS } from "./appearance-catalog";

const item = (name: string, key: string, desc: string, weight: number, value: number, extra: Partial<Template> = {}): Template =>
  ({ kind: "item", name, keywords: [key], desc, item: { weight, value }, ...extra });
const weapon = (name: string, key: string, desc: string, weight: number, value: number, stats: Weapon, tags: string[] = []): Template =>
  item(name, key, desc, weight, value, { weapon: stats, attrs: { tags }, durability: 60 });
const armor = (name: string, key: string, desc: string, weight: number, value: number, stats: Armor, slot?: GearSlot): Template =>
  item(name, key, desc, weight, value, { armor: stats, durability: 70, ...(slot ? { wearable: { slot, carry: 0 } } : {}) });
const tool = (name: string, key: string, desc: string, weight: number, value: number, tags: string[]): Template =>
  item(name, key, desc, weight, value, { attrs: { tags }, durability: 40 });
const material = (name: string, key: string, desc: string, weight: number, value: number): Template =>
  item(name, key, desc, weight, value, { attrs: { tags: ["material"] } });
const ingredient = (name: string, key: string, desc: string, weight = 0.4, value = 6): Template =>
  item(name, key, desc, weight, value, { attrs: { tags: ["material"], category: "food" }, portions: { total: 4, remaining: 4, emptyWeight: weight / 10 } });
const meal = (name: string, key: string, desc: string, nutrition: number, water: number, energy: number): Template =>
  item(name, key, desc, 0.4, 8, { food: { nutrition, water, energy } });

export const WORKSHOP_WEAPONS: Record<string, Template> = {
  framing_hatchet: weapon("a framing hatchet", "framing hatchet", "A narrow hatchet with a flat hammer face and a nick in its wooden grip. A one-handed chopping tool.", 0.9, 26, { damage: "1d6+1", styles: ["slash", "bash"], twoHanded: false }, ["blade:2", "hammer:2", "chop:2"]),
  brush_billhook: weapon("a brush billhook", "brush billhook", "A curved blade with a heavy tip and a leather wrist loop. Held in one hand, it works as a cutting tool or close weapon.", 1, 28, { damage: "1d8", accuracy: -1, styles: ["slash"], twoHanded: false }, ["blade:3"]),
  camp_cleaver: weapon("a camp cleaver", "camp cleaver", "A square blade with a dark wooden handle. Its broad spine has seen years of kitchen work; it takes one hand to wield.", 0.65, 20, { damage: "1d6", styles: ["slash", "bash"], twoHanded: false }, ["blade:2"]),
  oak_cudgel: weapon("an oak cudgel", "oak cudgel", "A length of seasoned oak, thicker at one end and polished smooth at the grip. A simple one-handed blunt weapon.", 1.2, 12, { damage: "1d6", styles: ["bash"], twoHanded: false }),
  boar_spear: weapon("a boar spear", "boar spear", "A broad spearhead above a short crosspiece. The long shaft needs both hands and is awkward in a crowded room.", 2.2, 38, { damage: "1d8+1", accuracy: -1, styles: ["stab", "bash"], twoHanded: true }),
  long_handled_maul: weapon("a long-handled maul", "long-handled maul", "A scarred wooden head bound with iron hoops. It takes both hands and a deliberate swing.", 3.8, 30, { damage: "1d10", accuracy: -1, styles: ["bash"], twoHanded: true }, ["hammer:3"]),
  target_longbow: weapon("a target longbow", "target longbow", "A tall wooden bow with a faded cloth grip. Uses field arrows and both hands; steady at a distance, awkward up close.", 1.2, 62, { damage: "1d8", accuracy: 1, styles: ["shoot"], ranged: true, ammo: "field_arrow", twoHanded: true, draw: true, recover: 0.6, rangeMods: { close: -4, near: 0, far: 1 } }),
  compact_crossbow: weapon("a compact crossbow", "compact crossbow", "A short crossbow with a broad stock and a repaired sling. Uses field bolts and needs both hands despite its size.", 2, 65, { damage: "1d8+1", styles: ["shoot"], ranged: true, ammo: "field_bolt", twoHanded: true, draw: false, recover: 0.5, rangeMods: { close: -1, near: 0, far: -1 } }),
};

export const WORKSHOP_ARMOR: Record<string, Template> = {
  padded_gambeson: armor("a padded gambeson", "padded gambeson", "A thick padded coat stitched into long channels. Worn as body armor, its layers soften blows but make movement cumbersome.", 2.4, 48, { soak: 1, kind: "soft", bulk: 1, resist: { blunt: 2 } }),
  motorcycle_helmet: armor("a motorcycle helmet", "motorcycle helmet", "A battered full-face helmet with a missing visor. Cushioned lining gives some protection from blows; it occupies the head slot.", 1.5, 42, { soak: 0, kind: "soft", bulk: 1, resist: { blunt: 2 } }, "head"),
  welders_apron: armor("a welder's leather apron", "welders apron", "A heavy leather apron with a doubled front and repaired straps. Light body armor against glancing cuts.", 1.6, 32, { soak: 1, kind: "soft", resist: { slash: 1, ballistic: -1 } }),
  leather_elbow_guards: armor("a pair of leather elbow guards", "leather elbow guards", "Overlapping leather patches held by canvas straps. Elbow protection that can be worn alongside a jacket and body armor.", 0.35, 18, { soak: 0, kind: "soft", resist: { slash: 1 } }, "elbows"),
  padded_mittens: armor("a pair of padded work mittens", "padded work mittens", "Thick felt beneath patched cloth palms. Worn on the hands, they soften knocks against hard edges.", 0.25, 16, { soak: 0, kind: "soft", resist: { blunt: 1 } }, "hands"),
  reinforced_work_trousers: armor("a pair of reinforced work trousers", "reinforced work trousers", "Canvas trousers with broad leather patches over the thighs. They occupy the leg slot and offer modest protection against cuts.", 1, 28, { soak: 0, kind: "soft", resist: { slash: 1 } }, "legs"),
  leather_kneeguards: armor("a pair of leather kneeguards", "leather kneeguards", "Curved leather guards lined with felt and held by buckled straps. They occupy the knee slot.", 0.4, 20, { soak: 0, kind: "soft", resist: { blunt: 1 } }, "knees"),
  round_buckler: armor("a small round buckler", "round buckler", "A compact shield with a dented boss and a padded grip. Occupies the off hand, helping against melee blows without the bulk of a full shield.", 1.2, 36, { soak: 0, kind: "hard", resist: { blunt: 1, slash: 1 } }, "shield"),
};

export const WORKSHOP_GEAR: Record<string, Template> = {
  canvas_tool_roll: item("a canvas tool roll", "canvas tool roll", "A row of stitched pockets that rolls closed under a buckled strap. Worn at the waist; holds repair, cutting, sharpening, hammering, and prying tools.", 0.45, 18, { container: { capacity: 6 }, wearable: { slot: "waist", carry: 3, holds: ["repair", "blade", "sharpen", "hammer", "pry"], holdsLabel: "repair, cutting, sharpening, hammering, and prying tools" } }),
  insulated_lunch_bag: item("an insulated lunch bag", "insulated lunch bag", "A canvas bag with a thick felt lining and shoulder strap. Holds food and drinks, with room for a few meals.", 0.5, 18, { container: { capacity: 6 }, wearable: { slot: "shoulder", carry: 3, holds: ["food", "drink"], holdsLabel: "food and drinks" } }),
  felt_bedroll: tool("a felt bedroll", "felt bedroll", "Dense felt folded inside a canvas cover. Wooden toggles keep it rolled for travel; spread out, it provides a comfortable place to sleep.", 1.4, 24, ["bedding:2"]),
  cork_float_rig: tool("a cork float fishing rig", "cork float rig", "A simple handline with a painted cork float and small hook. Fishing gear for quiet water.", 0.12, 10, ["fishing:2"]),
  pin_punch_set: tool("a pin punch set", "pin punch set", "Several blunt steel punches in a cloth sleeve. Useful for hammering and small equipment repairs.", 0.55, 18, ["hammer:2", "repair:1"]),
  cobbler_pliers: tool("a pair of cobbler's pliers", "cobbler pliers", "Broad jaws grip leather without cutting through it. A compact tool for repair work.", 0.35, 16, ["repair:2"]),
  hand_drill: tool("a hand-cranked drill", "hand drill", "A little geared drill with a freely turning wooden handle and a bit tucked into its grip. Useful for repair work.", 0.8, 24, ["repair:2"]),
  steel_file: tool("a flat steel file", "steel file", "Fine teeth cover both faces; the tip is stained with old oil. Used to sharpen worn blades.", 0.3, 12, ["sharpen:2"]),
};

export const WORKSHOP_MATERIALS: Record<string, Template> = {
  ...COLOR_MATERIALS,
  brass_rivets: material("a packet of brass rivets", "brass rivets", "Small brass fasteners with broad heads, useful for joining leather guards.", 0.08, 3),
  canvas_webbing: material("a length of canvas webbing", "canvas webbing", "A flat woven strap with one end neatly folded. Used for bags and protective gear.", 0.15, 3),
  felt_sheet: material("a thick felt sheet", "felt sheet", "Dense gray felt with uneven edges. Padding for clothing, bags, and bedding.", 0.25, 4),
  cork_sheet: material("a sheet of cork", "cork sheet", "A light, springy sheet wrapped in brown paper. Used for fishing floats.", 0.08, 3),
  steel_buckle: material("a steel strap buckle", "steel buckle", "A small rectangular buckle with a freely moving tongue. Fits the straps on bags and guards.", 0.06, 2),
  wooden_toggle: material("a carved wooden toggle", "wooden toggle", "A smooth wooden fastener with two holes and a worn groove across its middle. Used to close rolled bedding.", 0.03, 2),
  heavy_thread: material("a spool of heavy thread", "heavy thread", "Strong waxed thread on a cardboard spool. Suited to canvas seams and thick padding.", 0.06, 3),
  canvas_panel: material("a salvaged canvas panel", "canvas panel", "A clean section cut from an old awning. Enough sturdy cloth for a small bag or part of a padded garment.", 0.3, 4),
};

export const WORKSHOP_INGREDIENTS: Record<string, Template> = {
  buckwheat: ingredient("a packet of buckwheat", "buckwheat", "Small angular groats in a paper packet. Four cooking portions for porridge or a savory skillet."),
  pearl_millet: ingredient("a packet of pearl millet", "pearl millet", "Tiny pale grains that cook into a soft mash. Four cooking portions, useful for seed cakes."),
  red_lentils: ingredient("a packet of red lentils", "red lentils", "Split orange lentils in a tightly folded bag. Four cooking portions for thick soups."),
  couscous: ingredient("a packet of couscous", "couscous", "Fine golden grains in a dry paper packet. Four cooking portions; pairs well with dried fruit."),
  dried_cranberries: { ...ingredient("a pouch of dried cranberries", "dried cranberries", "Dark red fruit with a sharp, sweet smell. Four cooking portions for porridge and couscous.", 0.24, 8), food: { nutrition: 16, water: -2, energy: 8 } },
  pumpkin_kernels: { ...ingredient("a packet of pumpkin kernels", "pumpkin kernels", "Shelled green kernels in a folded packet. Four cooking portions for millet cakes.", 0.2, 8), food: { nutrition: 20, water: -2, energy: 10 } },
  smoked_paprika: ingredient("a tin of smoked paprika", "smoked paprika", "Rust-red powder with a smoky aroma. Four cooking portions for lentil soup.", 0.08, 8),
  ground_cumin: ingredient("a tin of ground cumin", "ground cumin", "A warm, earthy spice in a little tin with a tight lid. Four cooking portions for savory buckwheat.", 0.08, 8),
  dried_leeks: ingredient("a packet of dried leeks", "dried leeks", "Pale rings of dried leek that soften in a pot. Four cooking portions for soups and skillet meals.", 0.16, 5),
  powdered_milk: ingredient("a pouch of powdered milk", "powdered milk", "Fine cream-colored powder in a sealed pouch. Four cooking portions for porridge or custard.", 0.3, 8),
};

export const WORKSHOP_MEALS: Record<string, Template> = {
  creamy_buckwheat: meal("a bowl of creamy buckwheat", "creamy buckwheat", "Soft buckwheat in a milky porridge, with tart cranberries tucked between the grains.", 34, 18, 14),
  leek_lentil_soup: meal("a bowl of leek lentil soup", "leek lentil soup", "A thick orange soup with soft leek rings and a little smoky paprika.", 36, 24, 12),
  cranberry_couscous: meal("a serving of cranberry couscous", "cranberry couscous", "Fluffy couscous dotted with dark red fruit. Lightly sweet, with a pleasantly sharp finish.", 30, 12, 14),
  seeded_millet_cakes: meal("a serving of seeded millet cakes", "seeded millet cakes", "Small golden cakes with crisp edges and pumpkin kernels pressed into the tops.", 38, 2, 18),
  spiced_buckwheat: meal("a serving of spiced buckwheat", "spiced buckwheat", "Toasted buckwheat and soft leeks, fragrant with cumin and browned at the edges.", 34, 6, 15),
  honey_camp_custard: meal("a bowl of honey camp custard", "honey camp custard", "A soft milk-and-egg custard, gently sweetened with honey.", 28, 10, 16),
};

export const WORKSHOP_ITEMS = { ...WORKSHOP_WEAPONS, ...WORKSHOP_ARMOR, ...WORKSHOP_GEAR, ...WORKSHOP_MATERIALS, ...WORKSHOP_INGREDIENTS, ...WORKSHOP_MEALS };
export const WORKSHOP_STOCK = Object.keys(WORKSHOP_ITEMS);
export const WORKSHOP_SPECIALIST_STOCK: Record<string, string[]> = {
  toolsmith: [...Object.keys(WORKSHOP_WEAPONS), "pin_punch_set", "cobbler_pliers", "hand_drill", "steel_file", "brass_rivets", "steel_buckle"],
  salvage_mechanic: ["canvas_tool_roll", "pin_punch_set", "cobbler_pliers", "hand_drill", "steel_file", ...Object.keys(WORKSHOP_MATERIALS)],
  itinerant_tailor: [...Object.keys(WORKSHOP_ARMOR).filter(id => !["motorcycle_helmet", "round_buckler"].includes(id)), "canvas_tool_roll", "insulated_lunch_bag", "felt_bedroll", ...Object.keys(WORKSHOP_MATERIALS)],
  river_outfitter: ["round_buckler", "cork_float_rig", "felt_bedroll", "insulated_lunch_bag", "cork_sheet"],
  camp_cook: [...Object.keys(WORKSHOP_INGREDIENTS), ...Object.keys(WORKSHOP_MEALS)],
};
export const WORKSHOP_RECIPES: Recipe[] = [
  { id: "canvas_tool_roll", keywords: ["canvas tool roll"], makes: "canvas_tool_roll", uses: ["canvas_panel", "canvas_webbing", "steel_buckle", "heavy_thread"], tools: ["sewing_kit"], desc: "Stitch a roll of tool pockets with a buckled fastening." },
  { id: "insulated_lunch_bag", keywords: ["insulated lunch bag"], makes: "insulated_lunch_bag", uses: ["canvas_panel", "felt_sheet", "canvas_webbing", "heavy_thread"], tools: ["sewing_kit"], desc: "Sew a felt-lined shoulder bag for food and drinks." },
  { id: "felt_bedroll", keywords: ["felt bedroll"], makes: "felt_bedroll", uses: ["felt_sheet", "felt_sheet", "canvas_panel", "heavy_thread", "wooden_toggle"], tools: ["sewing_kit"], desc: "Stitch a canvas cover around folded felt and add a toggle fastening." },
  { id: "cork_float_rig", keywords: ["cork float rig"], makes: "cork_float_rig", uses: ["cork_sheet", "heavy_thread", "fish_hook"], tools: ["blade"], desc: "Assemble a small cork-float handline; keep the cutting tool." },
  { id: "padded_gambeson", keywords: ["padded gambeson"], makes: "padded_gambeson", uses: ["canvas_panel", "canvas_panel", "felt_sheet", "felt_sheet", "heavy_thread"], tools: ["sewing_kit"], desc: "Quilt cloth and padding into a protective coat." },
  { id: "leather_elbow_guards", keywords: ["leather elbow guards"], makes: "leather_elbow_guards", uses: ["leather_strip", "leather_strip", "brass_rivets", "canvas_webbing"], tools: ["hammer"], desc: "Join leather patches and straps into elbow guards." },
  { id: "padded_mittens", keywords: ["padded work mittens"], makes: "padded_mittens", uses: ["fabric_patch", "felt_sheet", "heavy_thread"], tools: ["sewing_kit"], desc: "Sew felt padding inside cloth work mittens." },
  { id: "leather_kneeguards", keywords: ["leather kneeguards"], makes: "leather_kneeguards", uses: ["leather_strip", "felt_sheet", "steel_buckle", "heavy_thread"], tools: ["sewing_kit"], desc: "Stitch felt-lined leather guards with adjustable straps." },
];
export const WORKSHOP_COOKING: CookingRecipe[] = [
  { id: "creamy_buckwheat", keywords: ["creamy buckwheat"], makes: "creamy_buckwheat", uses: ["buckwheat", "powdered_milk", "dried_cranberries", "water_bottle"], servings: 2, desc: "Simmer buckwheat with milk and dried cranberries." },
  { id: "leek_lentil_soup", keywords: ["leek lentil soup"], makes: "leek_lentil_soup", uses: ["red_lentils", "dried_leeks", "smoked_paprika", "water_bottle"], servings: 2, desc: "Simmer lentils and leeks with smoked paprika." },
  { id: "cranberry_couscous", keywords: ["cranberry couscous"], makes: "cranberry_couscous", uses: ["couscous", "dried_cranberries", "water_bottle"], servings: 2, desc: "Steam couscous and fold through softened cranberries." },
  { id: "seeded_millet_cakes", keywords: ["seeded millet cakes"], makes: "seeded_millet_cakes", uses: ["pearl_millet", "pumpkin_kernels", "egg", "cooking_fat", "water_bottle"], servings: 3, desc: "Cook millet, bind it with egg and seeds, then brown small cakes." },
  { id: "spiced_buckwheat", keywords: ["spiced buckwheat"], makes: "spiced_buckwheat", uses: ["buckwheat", "ground_cumin", "dried_leeks", "cooking_fat", "water_bottle"], servings: 2, desc: "Soften buckwheat and leeks, then toast with cumin." },
  { id: "honey_camp_custard", keywords: ["honey camp custard"], makes: "honey_camp_custard", uses: ["powdered_milk", "egg", "honey", "water_bottle"], servings: 2, desc: "Warm milk, egg, and honey into a soft camp custard." },
];
