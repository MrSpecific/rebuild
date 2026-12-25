/** Equipment statistics and weights are game balance values. */
import type { Recipe, Template } from "./content";
import type { Armor, GearSlot, Weapon } from "./types";

const item = (name: string, keywords: string[], desc: string, weight: number, value: number, extra: Partial<Template> = {}): Template =>
  ({ kind: "item", name, keywords, desc, item: { weight, value }, ...extra });
const protection = (name: string, keywords: string[], desc: string, weight: number, value: number, armor: Armor, slot?: GearSlot): Template =>
  item(name, keywords, desc, weight, value, { armor, ...(slot ? { wearable: { slot, carry: 0 } } : {}), durability: 80 });
const clothing = (name: string, keywords: string[], desc: string, weight: number, value: number, slot: GearSlot, insulation: number): Template =>
  item(name, keywords, desc, weight, value, { wearable: { slot, carry: 0 }, attrs: { insulation } });
const weapon = (name: string, keywords: string[], desc: string, weight: number, value: number, weapon: Weapon, tags: string[] = []): Template =>
  item(name, keywords, desc, weight, value, { weapon, attrs: { tags }, durability: 65 });
const tool = (name: string, keywords: string[], desc: string, weight: number, value: number, tags: string[]): Template =>
  item(name, keywords, desc, weight, value, { attrs: { tags }, durability: 45 });

export const PROTECTIVE_GEAR: Record<string, Template> = {
  knee_pads: protection("a pair of hard-shell knee pads", ["knee pads", "kneepads", "knee protectors"], "Scuffed caps over dense padding, with adjustable straps. Worn over your knees, they help against blunt impacts.", 0.45, 24, { soak: 0, kind: "soft", resist: { blunt: 1 } }, "knees"),
  elbow_pads: protection("a pair of elbow pads", ["elbow pads", "elbow protectors"], "Curved shells on fabric sleeves. They protect your elbows without taking a clothing slot.", 0.3, 18, { soak: 0, kind: "soft", resist: { blunt: 1 } }, "elbows"),
  combat_helmet: protection("a combat helmet", ["combat helmet", "ballistic helmet", "helmet"], "A worn composite helmet with a padded suspension and chin strap. Adds modest protection alongside body armor.", 1.4, 80, { soak: 1, kind: "soft", resist: { ballistic: 1 } }, "head"),
  riot_helmet: protection("a riot helmet", ["riot helmet", "visor helmet"], "A heavy helmet with a scratched clear visor. Better against blows than a cloth cap, but cumbersome to wear.", 1.6, 58, { soak: 1, kind: "soft", bulk: 1, resist: { blunt: 1, slash: 1 } }, "head"),
  kevlar_vest: protection("a Kevlar vest", ["kevlar vest", "kevlar body armor", "kevlar"], "A close-fitting fabric carrier containing flexible protective panels. Light body armor with a ballistic emphasis.", 2.8, 110, { soak: 2, kind: "soft", resist: { ballistic: 2, pierce: -1 } }),
  riot_shield: protection("a riot shield", ["riot shield", "clear shield", "shield"], "A clear impact shield with a padded arm grip. Helps against cuts and blows, but gives no ballistic resistance. Uses your off hand; incompatible with two-handed weapons.", 3, 70, { soak: 0, kind: "hard", bulk: 1, resist: { blunt: 2, slash: 2 } }, "shield"),
  wooden_shield: protection("a reinforced wooden shield", ["wooden shield", "wood shield"], "A battered board shield with a cross-grip. Blocks some melee blows but takes up your off hand and slows your movements.", 3.5, 30, { soak: 0, kind: "hard", bulk: 1, resist: { blunt: 1, slash: 1 } }, "shield"),
  padded_knee_wraps: protection("a pair of padded knee wraps", ["padded knee wraps", "knee wraps"], "Layers of salvaged cloth held by broad ties. Light protection for kneeling and glancing blows.", 0.25, 10, { soak: 0, kind: "soft", resist: { blunt: 1 } }, "knees"),
};

export const OUTFIT_CLOTHING: Record<string, Template> = {
  field_jacket: clothing("an olive field jacket", ["field jacket", "olive jacket"], "A lined field jacket with deep pockets and a repaired drawcord. A practical outer layer for cool weather.", 1.1, 24, "outer", 1.5),
  rain_poncho: clothing("a hooded rain poncho", ["rain poncho", "poncho"], "A broad waterproof sheet with a hood and side fasteners. A light outer layer with little insulation.", 0.55, 18, "outer", 0.5),
  work_coveralls: clothing("a pair of canvas work coveralls", ["work coveralls", "coveralls", "overalls"], "Loose canvas overalls with patched knees and a buttoned bib. Worn in the leg slot.", 1.2, 22, "legs", 1),
  thermal_shirt: clothing("a thermal undershirt", ["thermal shirt", "thermal undershirt", "base layer"], "A close-fitting waffle-knit shirt for layering under a coat.", 0.3, 14, "torso", 1),
  linen_shirt: clothing("a loose linen shirt", ["linen shirt", "summer shirt"], "Pale linen with sleeves that button above the elbows. A light torso layer for mild weather.", 0.2, 10, "torso", 0),
  leather_work_boots: clothing("a pair of leather work boots", ["leather work boots", "work boots"], "Resoled work boots with thick leather uppers and mismatched laces.", 1.3, 24, "feet", 0.5),
  fingerless_gloves: clothing("a pair of fingerless gloves", ["fingerless gloves", "knitted fingerless gloves"], "Knitted gloves with the fingertips left open. A little warmth while keeping small objects easy to handle.", 0.1, 7, "hands", 0.5),
  balaclava: clothing("a wool balaclava", ["balaclava", "wool hood"], "A soft wool hood with a frayed opening around the face. Occupies the head slot.", 0.18, 12, "head", 1.5),
};

export const OUTFIT_WEAPONS: Record<string, Template> = {
  patrol_baton: weapon("a patrol baton", ["patrol baton", "baton", "nightstick"], "A solid baton with a worn grip and lanyard. A compact one-handed blunt weapon.", 0.7, 18, { damage: "1d6", accuracy: 1, styles: ["bash"], twoHanded: false }),
  brush_machete: weapon("a brush machete", ["brush machete", "machete"], "A broad chopping blade in a patched sheath. Useful for cutting as well as fighting.", 0.9, 30, { damage: "1d8", styles: ["slash", "bash"], twoHanded: false }, ["blade:3"]),
  hunting_knife: weapon("a broad hunting knife", ["hunting knife", "broad knife"], "A sturdy belt knife with a textured handle. A useful blade that also works in the off hand.", 0.35, 24, { damage: "1d6", accuracy: 1, styles: ["stab", "slash"], twoHanded: false }, ["blade:3"]),
  quarterstaff: weapon("an ash quarterstaff", ["quarterstaff", "ash staff", "staff"], "A long, smooth staff with iron-shod ends. Takes both hands to use effectively.", 1.8, 15, { damage: "1d8", accuracy: 1, styles: ["bash"], twoHanded: true }),
  splitting_axe: weapon("a splitting axe", ["splitting axe", "wood axe"], "A broad wedge-shaped head on a long wooden haft. A heavy two-handed tool and weapon.", 3.2, 32, { damage: "1d10", accuracy: -1, styles: ["slash", "bash"], twoHanded: true }, ["blade:3", "hammer:2", "chop:3"]),
  sledgehammer: weapon("a short sledgehammer", ["sledgehammer", "sledge", "heavy hammer"], "A dense steel head on a scarred handle. Powerful but slow, and needs both hands.", 4, 28, { damage: "1d10+1", accuracy: -2, styles: ["bash"], twoHanded: true }, ["hammer:3"]),
  recurve_bow: weapon("a recurve bow", ["recurve bow", "recurve", "bow"], "A simple hunting bow with a wrapped grip. Uses field arrows and needs both hands.", 1.1, 55, { damage: "1d8", ranged: true, ammo: "field_arrow", styles: ["shoot"], twoHanded: true, draw: true, recover: 0.6, rangeMods: { close: -3, near: 0, far: 1 } }),
  hunting_crossbow: weapon("a hunting crossbow", ["hunting crossbow", "crossbow"], "A compact crossbow with a repaired stock. Uses field bolts and takes both hands.", 2.6, 75, { damage: "1d10", ranged: true, ammo: "field_bolt", styles: ["shoot"], twoHanded: true, draw: false, recover: 0.5, rangeMods: { close: -2, near: 1, far: 0 } }),
};
export const OUTFIT_AMMO: Record<string, Template> = {
  field_arrow: item("field arrows", ["field arrows", "field arrow", "arrows"], "Matched arrows for a recurve bow. Some can be recovered after a shot.", 0.03, 1, { item: { weight: 0.03, value: 1, qty: 1 }, attrs: { tags: ["ammo"] } }),
  field_bolt: item("field bolts", ["field bolts", "field bolt", "crossbow bolts"], "Short bolts for a hunting crossbow. Some can be recovered after a shot.", 0.025, 1, { item: { weight: 0.025, value: 1, qty: 1 }, attrs: { tags: ["ammo"] } }),
};

export const OUTFIT_TOOLS: Record<string, Template> = {
  adjustable_wrench: tool("an adjustable wrench", ["adjustable wrench", "wrench", "spanner"], "A steel wrench with a thumbwheel that still moves smoothly. Useful for equipment repairs.", 0.6, 16, ["repair:2", "hammer:1"]),
  screwdriver_set: tool("a compact screwdriver set", ["screwdriver set", "screwdrivers", "screwdriver"], "Several interchangeable drivers in a folding case. Useful for small repairs and light prying.", 0.35, 18, ["repair:2", "pry:1"]),
  combination_pliers: tool("a pair of combination pliers", ["combination pliers", "pliers"], "Serrated jaws, wire cutters, and grips repaired with tape. A handy repair tool.", 0.3, 14, ["repair:2", "blade:1"]),
  folding_saw: tool("a folding pruning saw", ["folding saw", "pruning saw", "saw"], "A toothed blade that folds into its handle. A compact cutting tool for wood and brush.", 0.4, 18, ["blade:2", "saw:2"]),
  entrenching_tool: tool("a folding entrenching tool", ["entrenching tool", "folding shovel", "trench shovel"], "A folding spade with a lockable hinge. Less awkward to carry than a full-length shovel.", 1.1, 24, ["dig:3", "pry:1"]),
  socket_set: tool("a small socket set", ["socket set", "ratchet set", "sockets"], "A ratchet and a row of sockets in a battered metal case. Proper tools for repair work.", 1.1, 28, ["repair:3"]),
  sewing_awl: tool("a leatherworker's sewing awl", ["sewing awl", "leatherworking awl", "awl"], "A stout needle in a wooden handle, with spare thread wound under the cap. Helps repair thick cloth and leather.", 0.12, 12, ["repair:2", "blade:1"]),
  utility_shears: tool("a pair of utility shears", ["utility shears", "shears", "heavy scissors"], "Short heavy blades with broad handles. A cutting tool for cloth and thin material.", 0.25, 14, ["blade:2"]),
};

export const OUTFIT_SUPPLIES: Record<string, Template> = {
  oat_bar: item("a wrapped oat bar", ["oat bar", "oat snack", "snack"], "Pressed oats and dried fruit in waxed paper. An easy snack to keep in a pocket.", 0.12, 3, { food: { nutrition: 22, water: -2, energy: 9 } }),
  dried_mango: item("a pouch of dried mango", ["dried mango", "mango", "fruit"], "Sweet, chewy strips of golden fruit in a small resealable pouch.", 0.18, 4, { food: { nutrition: 20, water: -2, energy: 8 } }),
  canned_mackerel: item("a tin of mackerel", ["canned mackerel", "mackerel", "fish tin"], "Firm fish packed in oil under a pull-tab lid. Salty but filling.", 0.3, 5, { food: { nutrition: 35, water: -4, energy: 11 } }),
  sesame_crackers: item("a packet of sesame crackers", ["sesame crackers", "sesame biscuits"], "Thin, crisp crackers in a patched foil packet.", 0.15, 3, { food: { nutrition: 20, water: -4, energy: 7 } }),
  gauze_roll: item("a sealed gauze roll", ["gauze roll", "gauze", "dressing roll"], "A small roll of clean dressing material in an intact wrapper. Used like a bandage.", 0.12, 7, { attrs: { heals: "2d4+1", tags: ["medical:2"] } }),
  field_dressing: item("a sealed field dressing", ["field dressing", "sterile dressing", "dressing"], "A compact absorbent pad with attached ties. A single-use healing supply.", 0.2, 12, { attrs: { heals: "2d6+2", tags: ["medical:3"] } }),
};

export const OUTFITTING_ITEMS = { ...PROTECTIVE_GEAR, ...OUTFIT_CLOTHING, ...OUTFIT_WEAPONS, ...OUTFIT_AMMO, ...OUTFIT_TOOLS, ...OUTFIT_SUPPLIES };
export const OUTFITTING_STOCK = Object.keys(OUTFITTING_ITEMS);
export const OUTFITTING_STARTER_STOCK = ["oat_bar", "dried_mango", "sesame_crackers", "gauze_roll", "fingerless_gloves", "linen_shirt", "screwdriver_set"];
export const OUTFITTING_SPECIALIST_STOCK: Record<string, string[]> = {
  itinerant_tailor: [...Object.keys(OUTFIT_CLOTHING), "knee_pads", "elbow_pads", "padded_knee_wraps"],
  salvage_mechanic: Object.keys(OUTFIT_TOOLS),
  toolsmith: [...Object.keys(OUTFIT_TOOLS), "patrol_baton", "brush_machete", "hunting_knife", "quarterstaff", "splitting_axe", "sledgehammer"],
  herbalist: ["gauze_roll", "field_dressing"],
  camp_cook: ["oat_bar", "dried_mango", "canned_mackerel", "sesame_crackers"],
};
export const OUTFITTING_RECIPES: Recipe[] = [
  { id: "padded_knee_wraps", keywords: ["padded knee wraps", "knee wraps"], makes: "padded_knee_wraps", uses: ["fabric_patch", "fabric_patch", "sewing_thread"], tools: ["sewing_kit"], desc: "Sew padded wraps from spare cloth and thread." },
  { id: "knee_pads", keywords: ["knee pads", "kneepads"], makes: "knee_pads", uses: ["rubber_sheet", "fabric_patch", "leather_strip", "sewing_thread"], tools: ["sewing_kit"], desc: "Assemble protective knee pads from salvaged padding and straps." },
  { id: "elbow_pads", keywords: ["elbow pads"], makes: "elbow_pads", uses: ["rubber_sheet", "fabric_patch", "sewing_thread"], tools: ["sewing_kit"], desc: "Fit padded elbow sleeves with salvaged protective caps." },
];
