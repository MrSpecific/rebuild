import type { Recipe, Template } from "./content";
import type { Armor, GearSlot } from "./types";

function clothing(name: string, keywords: string[], desc: string, slot: GearSlot, insulation: number, weight: number, value: number): Template {
  return { kind: "item", name, keywords, desc, item: { weight, value }, wearable: { slot, carry: 0 }, attrs: { insulation } };
}
function armor(name: string, keywords: string[], desc: string, protection: Armor, weight: number, value: number, insulation = 0): Template {
  return { kind: "item", name, keywords, desc, item: { weight, value }, armor: protection, attrs: { insulation } };
}
function material(name: string, keywords: string[], desc: string, weight: number, value: number, tags: string[] = []): Template {
  return { kind: "item", name, keywords, desc, item: { weight, value, qty: 1 }, attrs: { tags: ["material", ...tags] } };
}
function lamp(name: string, keywords: string[], desc: string, weight: number, value: number, hours: number, refill: string, flame = false): Template {
  return { kind: "item", name, keywords, desc, item: { weight, value }, lamp: { on: false, charge: 100, hours, refill, flame } };
}

export const CLOTHING: Record<string, Template> = {
  wool_beanie: clothing("a wool beanie", ["wool beanie", "beanie", "knit cap", "hat"], "A thick knit cap, darned at the crown. Keeps some warmth in when worn.", "head", 1, 0.15, 8),
  wool_scarf: clothing("a wool scarf", ["wool scarf", "scarf"], "A long striped scarf that smells faintly of cedar. An extra warm layer around your neck.", "neck", 1, 0.2, 8),
  flannel_shirt: clothing("a plaid flannel shirt", ["flannel shirt", "flannel", "shirt"], "Soft checked flannel with mismatched buttons. A light insulating layer.", "torso", 0.5, 0.4, 9),
  wool_sweater: clothing("a thick wool sweater", ["wool sweater", "sweater", "jumper"], "Heavy wool, carefully patched at the elbows. Warmer than a shirt.", "torso", 1.5, 0.7, 16),
  fleece_jacket: clothing("a fleece jacket", ["fleece jacket", "fleece"], "A light fleece with a working zipper. Warm without much carrying weight.", "outer", 1.5, 0.6, 18),
  winter_parka: clothing("an insulated winter parka", ["winter parka", "parka", "winter coat"], "A bulky quilted coat with a deep hood. A useful outer layer in cold weather.", "outer", 3, 1.8, 45),
  canvas_coat: clothing("a canvas work coat", ["canvas coat", "work coat"], "A tough work coat, lined with faded flannel. Warm, but not combat armor.", "outer", 1, 1.2, 15),
  cargo_trousers: clothing("a pair of cargo trousers", ["cargo trousers", "cargo pants", "trousers", "pants"], "Roomy work trousers with reinforced knees. A light layer against the cold.", "legs", 0.5, 0.7, 12),
  thermal_trousers: clothing("a pair of thermal trousers", ["thermal trousers", "thermal pants", "thermals"], "Quilted cold-weather trousers with repaired cuffs.", "legs", 1.5, 0.8, 22),
  // Pieces: what big materials are cut into (materials.ts).
  wood_shaft: {
    kind: "item", name: "straight wooden shafts", keywords: ["shafts", "shaft", "wooden shafts", "sticks", "stick"], desc: "Cut to length and shaved straight. Give them points and they're arrows. 'bundle sticks' gathers ten into an armful of firewood; 'stoke fire with sticks' feeds a campfire directly.",
    item: { weight: 0.03, value: 0.2, qty: 1 }, attrs: { tags: ["material", "flammable"] },
  },
  arrowhead: {
    kind: "item", name: "small sharp points", keywords: ["points", "arrowheads", "arrowhead", "point"], desc: "Chipped, snipped or filed to a tip, small enough to bind to a shaft.",
    item: { weight: 0.01, value: 0.4, qty: 1 }, attrs: { tags: ["material"] },
  },
  cord_length: {
    kind: "item", name: "lengths of cord", keywords: ["cord", "cords", "lengths of cord", "length of cord", "string"], desc: "Arm's-length pieces, good for lashing one thing to another.",
    item: { weight: 0.02, value: 0.8, qty: 1 }, attrs: { tags: ["material", "binding:1"] },
  },
  hiking_boots: clothing("a pair of hiking boots", ["hiking boots", "boots"], "Scuffed leather boots with intact soles and a little insulation.", "feet", 0.5, 1.1, 20),
  insulated_boots: clothing("a pair of insulated winter boots", ["winter boots", "insulated boots"], "Heavy lined boots. More weight, but warmer feet on a long watch.", "feet", 1.5, 1.6, 30),
  wool_gloves: clothing("a pair of wool gloves", ["wool gloves", "gloves", "mittens"], "Wool gloves with neatly repaired fingertips.", "hands", 1, 0.15, 8),
};

export const BODY_ARMOR: Record<string, Template> = {
  padded_vest: armor("a padded cloth vest", ["padded vest", "padded cloth vest"], "Layers of cloth padding soften glancing blows. Occupies your body-armor slot.", { soak: 1, kind: "soft", resist: { blunt: 1 } }, 1.8, 20, 1),
  denim_jacket: armor("a reinforced denim jacket", ["denim jacket", "reinforced jacket"], "Denim reinforced with salvaged fabric patches. Light protection with little bulk.", { soak: 1, kind: "soft" }, 1.2, 18, 0.5),
  motorcycle_jacket: armor("a padded motorcycle jacket", ["motorcycle jacket", "motorcycle armor"], "Thick riding leather with protective padding sewn inside.", { soak: 2, kind: "soft", bulk: 1, resist: { slash: 1, blunt: 1 } }, 3.5, 55, 1),
  chainmail_vest: armor("a salvaged chainmail vest", ["chainmail vest", "chainmail", "mail vest"], "An unlikely find from a reenactor's kit. Heavy rings offer good protection against cuts.", { soak: 2, kind: "hard", bulk: 2, resist: { slash: 2, blunt: -1 } }, 5, 65),
  ballistic_vest: armor("a worn ballistic vest", ["ballistic vest", "ballistic armor"], "A battered protective vest. Its protection ratings are game values, and its bulk makes dodging harder.", { soak: 2, kind: "soft", bulk: 1, resist: { ballistic: 3 } }, 3.5, 95),
  plate_carrier: armor("a salvaged plate carrier", ["plate carrier", "plated armor"], "A heavy carrier with salvaged protective plates. Strong protection at the cost of mobility.", { soak: 3, kind: "hard", bulk: 2, resist: { ballistic: 3, pierce: 1 } }, 7, 150),
  scrap_armor: armor("a riveted scrap cuirass", ["scrap cuirass", "scrap armor", "cuirass"], "Scavenged plates secured over a padded lining. Awkward, heavy, and better than bare cloth.", { soak: 3, kind: "hard", bulk: 3, resist: { slash: 1, blunt: -1 } }, 6, 45),
};

export const COMPONENTS: Record<string, Template> = {
  fabric_patch: material("fabric patches", ["fabric patch", "fabric patches", "fabric", "patches"], "Sturdy squares of salvaged cloth for sewing and padding.", 0.1, 2),
  leather_strip: material("leather strips", ["leather strip", "leather strips", "strips"], "Cut leather ties for repairs, straps, and lacing.", 0.1, 3, ["binding:2"]),
  sewing_thread: material("spools of sewing thread", ["sewing thread", "thread", "spool"], "Strong thread for clothing, padding, and equipment repairs.", 0.02, 3),
  metal_plate: material("salvaged metal plates", ["metal plate", "metal plates", "plates"], "Small plates useful in improvised armor and repair work.", 0.6, 5),
  fasteners: material("packets of fasteners", ["fasteners", "nuts and bolts", "bolts"], "Mixed small fittings for joining scavenged components.", 0.1, 2),
  rubber_sheet: material("rubber sheets", ["rubber sheet", "rubber sheets", "rubber"], "Flexible salvaged rubber for lining and equipment repairs.", 0.2, 3),
  copper_coil: material("copper coils", ["copper coil", "copper coils", "coil"], "Recovered coils from old electrical equipment.", 0.15, 5),
  led_module: material("LED modules", ["led module", "led modules", "led"], "Small working light modules, ready to use in a crafted lamp.", 0.05, 6),
  glass_jar: material("empty glass jars", ["glass jar", "glass jars", "jar"], "Clean, empty jars. Useful as housings for small camp lights.", 0.2, 2),
  lamp_wick: material("lamp wicks", ["lamp wick", "lamp wicks", "wick"], "Replacement wicks for crafted oil lamps.", 0.02, 2),
};

export const UTILITY_GEAR: Record<string, Template> = {
  battery_cells: material("battery packs", ["battery cells", "battery packs", "cells"], "Matched cells for portable lights. 'refill <light>' fits one pack.", 0.15, 7, ["power"]),
  lamp_oil: material("bottles of lamp oil", ["lamp oil", "lantern fuel"], "A measured refill for an oil lamp or lantern. 'refill lantern'.", 0.3, 6, ["fuel:1", "flammable"]),
  led_flashlight: lamp("an LED flashlight", ["led flashlight", "battery flashlight"], "A compact battery light. 'light led flashlight', 'douse led flashlight', or 'refill led flashlight'.", 0.25, 28, 12, "battery_cells"),
  headlamp: { ...lamp("an LED headlamp", ["headlamp", "head torch"], "A small light on an elastic head strap. Wear it or carry it; 'use headlamp' switches it on and off.", 0.15, 30, 10, "battery_cells"), wearable: { slot: "head", carry: 0 } },
  electric_lantern: lamp("an electric camping lantern", ["electric lantern", "camping lantern"], "A broad camp light that can be carried or left on the ground. Runs on battery packs.", 0.7, 40, 18, "battery_cells"),
  oil_lantern: lamp("a hooded oil lantern", ["oil lantern", "hooded lantern", "lantern"], "An enclosed oil light for camp. Needs an ignition source to light and lamp oil to refill.", 1, 25, 16, "lamp_oil", true),
  jar_lamp: lamp("a homemade jar lamp", ["jar lamp", "oil lamp"], "A small salvaged-glass lamp. Needs an ignition source and lamp oil; provides light without cooking heat.", 0.35, 10, 6, "lamp_oil", true),
  sewing_kit: { kind: "item", name: "a compact sewing kit", keywords: ["sewing kit", "sewing", "needle"], desc: "Needles, thread, and small repair supplies. Used as a tool in clothing recipes or with 'repair <item>'.", item: { weight: 0.2, value: 18 }, attrs: { tags: ["repair:2"] }, durability: 20 },
  repair_kit: { kind: "item", name: "an equipment repair kit", keywords: ["equipment repair kit", "repair kit"], desc: "A bundle of patches, fittings, and adhesive. 'repair <item>' restores worn equipment.", item: { weight: 0.8, value: 30 }, attrs: { tags: ["repair:3"] }, durability: 30 },
  caltrops: { kind: "item", name: "a pouch of caltrops", keywords: ["caltrops", "caltrop"], desc: "A single-use game obstacle. 'set caltrops' delays the next hostile NPC closing on you or a party member; 'disarm caltrops' recovers it before it triggers.", item: { weight: 0.7, value: 16 }, trap: { kind: "caltrops" } },
  noise_trap: { kind: "item", name: "a salvage noise trap", keywords: ["noise trap", "alarm trap", "trip alarm"], desc: "A single-use alarm. 'set noise trap' reveals and startles the next NPC attacking you or your party, costing it a turn. 'disarm noise trap' recovers it before it triggers.", item: { weight: 0.5, value: 12 }, trap: { kind: "alarm" } },
};

export const EXPEDITION_GEAR = { ...CLOTHING, ...BODY_ARMOR, ...COMPONENTS, ...UTILITY_GEAR };
export const EXPEDITION_STOCK = [...Object.keys(EXPEDITION_GEAR), "snare_kit"];
export const EXPEDITION_RECIPES: Recipe[] = [
  { id: "fabric_patch", keywords: ["fabric patches", "fabric patch"], makes: "fabric_patch", uses: ["rag", "rag"], tools: ["blade"], desc: "Turn spare rags into a sturdy fabric patch." },
  { id: "leather_strip", keywords: ["leather strips", "leather strip"], makes: "leather_strip", uses: ["hide"], tools: ["blade"], desc: "Prepare hide for lacing and repairs." },
  { id: "lamp_wick", keywords: ["lamp wick", "wick"], makes: "lamp_wick", uses: ["rag"], tools: ["blade"], desc: "Prepare a spare wick from cloth." },
  { id: "padded_vest", keywords: ["padded vest", "padded cloth vest"], makes: "padded_vest", uses: ["fabric_patch", "fabric_patch", "sewing_thread"], tools: ["sewing_kit"], desc: "Sew a padded vest from fabric patches and thread." },
  { id: "wool_scarf", keywords: ["wool scarf", "scarf"], makes: "wool_scarf", uses: ["fabric_patch", "sewing_thread"], tools: ["sewing_kit"], desc: "Piece together a warm scarf from salvaged fabric." },
  { id: "scrap_armor", keywords: ["scrap armor", "scrap cuirass"], makes: "scrap_armor", uses: ["metal_plate", "metal_plate", "leather_strip", "fabric_patch", "fasteners"], tools: ["hammer"], desc: "Assemble salvaged components into improvised body armor." },
  { id: "repair_kit", keywords: ["equipment repair kit", "repair kit"], makes: "repair_kit", uses: ["fabric_patch", "rubber_sheet", "fasteners", "duct_tape"], desc: "Bundle scavenged repair supplies into a useful kit." },
  { id: "jar_lamp", keywords: ["jar lamp", "oil lamp"], makes: "jar_lamp", uses: ["glass_jar", "lamp_wick", "lamp_oil"], desc: "Craft a small camp lamp from salvaged parts and a fuel refill." },
  { id: "electric_lantern", keywords: ["electric lantern", "camping lantern"], makes: "electric_lantern", uses: ["led_module", "copper_coil", "glass_jar", "battery_cells"], tools: ["repair"], desc: "Assemble a camping light from recovered electrical components." },
  { id: "noise_trap", keywords: ["noise trap", "alarm trap"], makes: "noise_trap", uses: ["scrap", "wire", "fasteners"], desc: "Craft a single-use salvage alarm. Deploy it with 'set noise trap'." },
  { id: "caltrops", keywords: ["caltrops", "caltrop"], makes: "caltrops", uses: ["scrap", "metal_plate"], tools: ["hammer"], desc: "Craft a single-use obstacle pouch. Deploy it with 'set caltrops'." },
  { id: "snare_kit", keywords: ["snare kit", "portable snare", "wire snare"], makes: "snare_kit", uses: ["wire"], desc: "Coil wire into a portable wildlife snare. 'set snare' deploys it outdoors." },
];
