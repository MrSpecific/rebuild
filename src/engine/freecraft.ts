/**
 * Freeform crafting: "craft animal hide blanket", "make a studded club",
 * "craft bone charm called Lucky". When no recipe matches, the engine finds the
 * kind of thing (an archetype: blanket, cloak, vest, club, spear, shiv, pouch,
 * trinket), picks materials you carry (preferring the ones you named), checks
 * the tools, uses them up and makes the base item with honest stats.
 *
 * Then, if no name was given and the game master is on, it gets one quiet call
 * to name and describe the thing and nudge its stats a step or two within the
 * archetype's ranges ("tune_item"). Better in one way usually costs another:
 * the engine allows one free step up (two with real crafting skill) and clamps
 * everything else.
 */
import { weaponDamage } from "./ballistics";
import { atHand } from "./carry";
import { can, findWith, qualityOf, type Capability } from "./capabilities";
import { makeBatch, offcuts, takeBit } from "./materials";
import { fitExtras, freeParts, underMods } from "./gear-mods";
import { DURABILITY } from "./interact";
import { TEMPLATES } from "./content";
import { t as mk } from "./markup";
import { practice, skillBonus, skillPower } from "./progression";
import { AreaState, Out, capitalize } from "./state";
import type { Entity, GearSlot, HostRequest } from "./types";

type Group = "board" | "plate" | "padding" | "bar" | "edge" | "woven" | "soft" | "hatting" | "hide" | "wood" | "point" | "metal" | "cord" | "stave" | "any";
const SOFT = ["hide", "rag", "tarp", "fabric_patch", "canvas_panel", "felt_sheet"], WOVEN = ["willow_rods", "reed_bundle"], WOOD = ["plank", "firewood", "pdx_log_slab"];
const GROUPS: Record<Group, string[]> = {
  board: ["plank", "metal_plate", "street_sign", ...WOVEN, "pdx_log_slab", "hide"],
  plate: ["metal_plate", "street_sign", "hide", "rubber_sheet", "bone", "leather_strip"],
  padding: ["hide", "leather_strip", "rubber_sheet", "fabric_patch", "felt_sheet", "canvas_panel", "metal_plate", "street_sign", "book"],
  bar: ["pipe"],
  edge: ["metal_plate", "street_sign", "scrap", "glass_shard", "bone"],
  woven: [...WOVEN, "wire", "pdx_bike_tube", "cord_length"],
  soft: [...SOFT, "wool_blanket", "woven_coverlet", "wool_scarf"],
  hatting: [...SOFT, ...WOVEN, "paper"],
  hide: ["hide", "leather_strip", "canvas_webbing", "rubber_sheet", "pdx_bike_tube"],
  wood: [...WOOD, "pipe"],
  point: ["bone", "glass_shard", "scrap", "nails", "arrowhead", "metal_plate", "street_sign", "fish_hook"],
  metal: ["scrap", "pipe", "wire", "nails", "metal_plate", "fasteners", "copper_coil", "street_sign"],
  cord: ["cord_length", "leather_strip", "sewing_thread", "heavy_thread", "canvas_webbing", "paracord", "rope", "fishing_line", "pdx_bike_tube", "wire"],
  stave: [...WOOD, "willow_rods"],
  any: ["fabric_patch", "leather_strip", "metal_plate", "fasteners", "rubber_sheet", "copper_coil", "feather", "bone", "glass_shard", "wire", "rag", "hide", "plank", "firewood", "scrap", "paper", "nails", "tarp",
    ...WOVEN, "wood_shaft", "cord_length", "fish_hook", "led_module", "pdx_vacuum_tube", "pdx_spark_plugs", "pdx_bike_tube", "pdx_record", "pdx_log_slab", "street_sign", "cork_float", "cork_sheet", "wooden_toggle", "steel_buckle", "brass_rivets", "felt_sheet", "canvas_panel", "canvas_webbing", "glass_jar", "book"],
};
/** Things in their own right: cut up only when they're named. */
const IF_NAMED = new Set(["wool_blanket", "woven_coverlet", "wool_scarf", "book", "pdx_record", "pdx_log_slab", "pdx_vacuum_tube", "pdx_spark_plugs", "fishing_line", "led_module"]);
/** Bits that make a club or spear nastier. */
const STUDS = ["nails", "glass_shard", "scrap", "wire"];

export type StatKey = "damage" | "accuracy" | "soak" | "warmth" | "capacity" | "weight";
export interface Archetype {
  id: string;
  /** Nouns a player might use. The one they typed becomes the item's noun. */
  words: string[];
  needs: { group: Group; n: number }[];
  tools?: Capability[];
  /** Default stats and the ranges the game master can tune within. */
  stats: Partial<Record<StatKey, { base: number; min: number; max: number }>>;
  styles?: ("stab" | "slash" | "bash" | "shoot")[];
  /** A ranged weapon: what it shoots. */
  ammo?: string;
  blade?: boolean;
  /** Worn here. Warmth counts as insulation then. */
  wear?: { slot: GearSlot; carry?: number };
  /** Hard armor can block. */
  hard?: boolean;
  /** What it's good for, beyond its numbers. */
  tags?: string[];
  twoHanded?: boolean;
  desc: string;
}

/** What the stuff itself does to the result, within the archetype's ranges. `life` is how well it lasts. */
const MATERIAL: Record<string, Partial<Record<StatKey, number>> & { life?: number }> = {
  hide: { warmth: 1 }, felt_sheet: { warmth: 1 }, wool_blanket: { warmth: 1 }, wool_scarf: { warmth: 1 }, reed_bundle: { life: 0.6 }, book: { life: 0.6 }, metal_plate: { soak: 1 }, street_sign: { soak: 1 }, glass_shard: { damage: 1, life: 0.4 }, rag: { life: 0.7 }, scrap: { life: 0.8 },
};

/** Damage steps: index into this list. */
export const DAMAGE_DICE = ["1d3", "1d4", "1d6", "1d8", "1d10"];

export const ARCHETYPES: Archetype[] = [
  { id: "blanket", words: ["blanket", "quilt", "throw", "bedroll", "bedding", "rug", "comforter"], needs: [{ group: "soft", n: 2 }],
    stats: { warmth: { base: 2, min: 1, max: 3 }, weight: { base: 2, min: 1, max: 3 } }, desc: "Pieced together and stitched with care. Sleeping rough is warmer with it." },
  { id: "cloak", words: ["cloak", "poncho", "cape", "shawl", "mantle", "coat", "wrap", "jacket", "robe"], needs: [{ group: "soft", n: 2 }], tools: ["binding"],
    wear: { slot: "outer" },
    stats: { warmth: { base: 1, min: 0, max: 3 }, soak: { base: 0, min: 0, max: 1 }, weight: { base: 1.5, min: 1, max: 2.5 } }, desc: "Something to wear against wind and rain." },
  { id: "vest", words: ["vest", "jerkin", "armor", "armour", "breastplate", "chestplate", "pauldrons"], needs: [{ group: "padding", n: 2 }], tools: ["binding"],
    stats: { soak: { base: 1, min: 0, max: 2 }, weight: { base: 3, min: 2, max: 5 } }, desc: "Layered and laced tight. It will turn a glancing blow." },
  ...([
    ["hat", ["hat", "cap", "beanie", "hood", "bonnet", "balaclava"], "head", 1, "Pulled down over the ears, it keeps the wind out of your thoughts."],
    ["scarf", ["scarf", "neckerchief", "bandana", "muffler"], "neck", 1, "Long enough to go round twice."],
    ["gloves", ["gloves", "mittens", "mitts", "glove"], "hands", 1, "Stitched a finger at a time, more or less."],
    ["tunic", ["tunic", "shirt", "sweater", "jumper", "smock"], "torso", 2, "Cut simply and stitched twice where it counts."],
    ["trousers", ["trousers", "pants", "leggings", "chaps", "kilt", "skirt"], "legs", 2, "Roomy where it matters, tied where it isn't."],
    ["boots", ["boots", "shoes", "moccasins", "slippers", "sandals", "footwraps"], "feet", 2, "Folded, stitched and laced to your own feet."],
  ] as [string, string[], GearSlot, number, string][]).map(([id, words, slot, n, desc]): Archetype => ({
    id, words, needs: [{ group: id === "hat" ? "hatting" : "soft", n }], tools: ["binding"], wear: { slot }, stats: { warmth: { base: 1, min: 0, max: 2 }, weight: { base: 0.3 * n, min: 0.1, max: n } }, desc,
  })),
  ...([
    ["helmet", ["helmet", "helm"], "head", "Beaten to the shape of a head, and padded so it stays that shape."],
    ["gauntlets", ["gauntlets", "gauntlet"], "hands", "Plates laced over the backs of the hands."],
    ["bracers", ["bracers", "bracer", "vambraces", "armguards"], "elbows", "Strapped along the forearms, where blows land when you flinch."],
    ["greaves", ["greaves", "greave", "shinguards", "kneepads"], "knees", "Strapped from knee to ankle."],
  ] as [string, string[], GearSlot, string][]).map(([id, words, slot, desc]): Archetype => ({
    id, words, needs: [{ group: "plate", n: 1 }, { group: "cord", n: 1 }], tools: ["blade"], wear: { slot }, stats: { soak: { base: 0, min: 0, max: 1 }, weight: { base: 1, min: 0.5, max: 2 } }, desc,
  })),
  { id: "shield", words: ["shield", "buckler", "targe"], needs: [{ group: "board", n: 1 }, { group: "cord", n: 1 }], wear: { slot: "shield" }, hard: true,
    stats: { soak: { base: 0, min: 0, max: 1 }, weight: { base: 3, min: 1.5, max: 5 } }, desc: "A board with a strap for the arm. Hold it between you and them." },
  { id: "basket", words: ["basket", "creel", "trug", "hamper"], needs: [{ group: "woven", n: 2 }], tools: ["blade"],
    stats: { capacity: { base: 5, min: 3, max: 7 }, weight: { base: 0.6, min: 0.3, max: 1.5 } }, desc: "Over and under, over and under, and a handle at the end of it." },
  { id: "mat", words: ["mat", "screen", "pallet"], needs: [{ group: "woven", n: 2 }],
    stats: { warmth: { base: 1, min: 1, max: 2 }, weight: { base: 0.8, min: 0.4, max: 1.5 } }, desc: "Woven flat, to lie between you and the ground." },
  { id: "pack", words: ["backpack", "rucksack", "knapsack", "haversack"], needs: [{ group: "soft", n: 3 }, { group: "cord", n: 1 }], tools: ["blade"], wear: { slot: "back", carry: 4 },
    stats: { capacity: { base: 8, min: 6, max: 11 }, weight: { base: 1, min: 0.6, max: 2 } }, desc: "Two straps, one flap, and more stitches than you'd like to count." },
  { id: "belt", words: ["belt", "toolbelt", "harness"], needs: [{ group: "hide", n: 2 }], tools: ["blade"], wear: { slot: "waist", carry: 1 },
    stats: { capacity: { base: 2, min: 1, max: 3 }, weight: { base: 0.4, min: 0.2, max: 1 } }, desc: "Loops and folds for the things you reach for most." },
  { id: "axe", words: ["axe", "ax", "hatchet", "tomahawk", "adze", "cleaver"], needs: [{ group: "wood", n: 1 }, { group: "edge", n: 1 }], tools: ["binding"], tags: ["blade:1"],
    stats: { damage: { base: 2, min: 1, max: 4 }, accuracy: { base: 0, min: -1, max: 1 }, weight: { base: 1.8, min: 1, max: 3 } }, styles: ["slash", "bash"], blade: true, desc: "An edge wedged into a split haft and lashed there." },
  { id: "hammer", words: ["hammer", "mallet", "sledge", "sledgehammer", "warhammer"], needs: [{ group: "wood", n: 1 }, { group: "metal", n: 1 }], tools: ["binding"], tags: ["hammer:1"],
    stats: { damage: { base: 2, min: 1, max: 3 }, accuracy: { base: 0, min: -1, max: 1 }, weight: { base: 2, min: 1, max: 4 } }, styles: ["bash"], desc: "A lump of metal on the end of a stick. It has built most of what there is." },
  { id: "staff", words: ["staff", "quarterstaff", "pole", "crook", "stave"], needs: [{ group: "wood", n: 1 }], twoHanded: true,
    stats: { damage: { base: 2, min: 1, max: 3 }, accuracy: { base: 1, min: 0, max: 2 }, weight: { base: 1.8, min: 1, max: 3 } }, styles: ["bash"], desc: "Shoulder high and worn smooth where your hands go." },
  { id: "shovel", words: ["shovel", "spade", "hoe", "trowel"], needs: [{ group: "wood", n: 1 }, { group: "board", n: 1 }], tools: ["binding"], tags: ["dig:1"],
    stats: { damage: { base: 1, min: 0, max: 2 }, accuracy: { base: 0, min: -1, max: 0 }, weight: { base: 2.2, min: 1, max: 4 } }, styles: ["bash"], desc: "It moves earth, a little at a time." },
  { id: "prybar", words: ["prybar", "crowbar", "jemmy", "lever"], needs: [{ group: "bar", n: 1 }], tools: ["hammer"], tags: ["pry:1"],
    stats: { damage: { base: 2, min: 1, max: 3 }, accuracy: { base: 0, min: -1, max: 1 }, weight: { base: 2, min: 1, max: 3 } }, styles: ["bash"], desc: "Hammered flat at one end and bent, for getting into things." },
  { id: "club", words: ["club", "cudgel", "bat", "mace", "cosh", "bludgeon", "maul", "baton", "truncheon", "flail"], needs: [{ group: "wood", n: 1 }],
    stats: { damage: { base: 2, min: 1, max: 3 }, accuracy: { base: 0, min: -1, max: 1 }, weight: { base: 2, min: 1, max: 4 } }, styles: ["bash"], desc: "Heavy at one end, with a grip worn into the other." },
  { id: "spear", words: ["spear", "pike", "javelin", "lance", "harpoon", "trident", "glaive"], needs: [{ group: "wood", n: 1 }, { group: "point", n: 1 }], tools: ["binding"],
    stats: { damage: { base: 3, min: 2, max: 4 }, accuracy: { base: 0, min: -1, max: 1 }, weight: { base: 3, min: 2, max: 4 } }, styles: ["stab", "bash"], blade: true, desc: "A point lashed to a long haft." },
  { id: "shiv", words: ["shiv", "dagger", "knife", "blade", "stiletto", "shank", "dirk"], needs: [{ group: "point", n: 1 }, { group: "soft", n: 1 }],
    stats: { damage: { base: 1, min: 0, max: 2 }, accuracy: { base: 0, min: -1, max: 1 }, weight: { base: 0.4, min: 0.2, max: 1 } }, styles: ["stab", "slash"], blade: true, desc: "A sharp edge with a wrapped grip." },
  { id: "pouch", words: ["pouch", "bag", "sack", "satchel", "purse", "quiver", "bandolier", "holster", "pack"], needs: [{ group: "soft", n: 1 }], tools: ["blade"],
    stats: { capacity: { base: 2, min: 1, max: 4 }, weight: { base: 0.4, min: 0.2, max: 1 } }, desc: "Cut, folded and laced to hold small things." },
  { id: "bow", words: ["bow", "longbow", "shortbow", "recurve", "flatbow"], needs: [{ group: "stave", n: 1 }, { group: "cord", n: 1 }], tools: ["blade"],
    stats: { damage: { base: 2, min: 1, max: 3 }, accuracy: { base: 0, min: -1, max: 1 }, weight: { base: 1.2, min: 0.8, max: 2 } }, styles: ["shoot", "bash"], ammo: "pdx_arrow",
    desc: "A stave shaved down and strung tight. It takes some strength to draw." },
  { id: "trinket", words: ["charm", "necklace", "totem", "amulet", "talisman", "figurine", "carving", "doll", "toy", "bracelet", "ring", "mask", "ornament", "chime", "crown", "flute", "whistle", "token", "pendant", "earring", "keepsake", "statue", "dreamcatcher"],
    needs: [{ group: "any", n: 1 }], stats: { weight: { base: 0.2, min: 0.1, max: 0.5 } }, desc: "Made by hand, for no reason but to have it." },
];

const tplName = (t: string) => (TEMPLATES[t]?.name ?? t).replace(/^(a|an|some|the)\s+/i, "");
const ADJ: Record<string, string> = { hide: "hide", rag: "rag", tarp: "tarp", plank: "plank", firewood: "wooden", pipe: "pipe", bone: "bone", glass_shard: "glass", scrap: "scrap", nails: "nail", wire: "wire", feather: "feather", paper: "paper",
  canvas_panel: "canvas", canvas_webbing: "webbing", felt_sheet: "felt", cork_sheet: "cork", wooden_toggle: "carved", steel_buckle: "buckle", brass_rivets: "brass", willow_rods: "willow", reed_bundle: "reed", metal_plate: "steel", street_sign: "road-sign", rubber_sheet: "rubber", pdx_bike_tube: "rubber", fabric_patch: "patchwork", leather_strip: "leather", copper_coil: "copper", pdx_log_slab: "log", book: "book-leather", wool_blanket: "wool", wool_scarf: "wool", woven_coverlet: "woven", cord_length: "cord", wood_shaft: "stick", fasteners: "bolt-metal", glass_jar: "glass", led_module: "circuit", pdx_vacuum_tube: "vacuum-tube", pdx_spark_plugs: "spark-plug", pdx_record: "vinyl", arrowhead: "sharp", fish_hook: "hook", cork_float: "cork" };

export function findArchetype(words: string[]): { arch: Archetype; noun: string } | undefined {
  for (let i = words.length - 1; i >= 0; i--) {
    const w = words[i]!.replace(/s$/, "");
    const arch = ARCHETYPES.find((a) => a.words.includes(words[i]!) || a.words.includes(w));
    if (arch) return { arch, noun: arch.words.includes(words[i]!) ? words[i]! : w };
  }
  return undefined;
}

/** Split "animal hide blanket called Grandma's Quilt" into the description and a name. */
export function parseFreeCraft(raw: string): { desc: string; name?: string } {
  const m = /^(.*?)\s+(?:called|named|titled)\s+["']?(.+?)["']?$/i.exec(raw.trim());
  if (m) return { desc: m[1]!.trim(), name: m[2]!.trim().slice(0, 40) };
  return { desc: raw.trim() };
}

export function cleanName(name: string): string {
  return name.replace(/[^\p{L}\p{N}' -]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40);
}

export interface FreeCraftResult { out: Out; made?: Entity }

/**
 * Try to make something no recipe covers. Returns undefined when the words don't
 * name anything we know how to make (the caller shows the recipe list).
 */
export function freeCraft(s: AreaState, me: Entity, raw: string, now: number, gmOn = s.config.gm.enabled): FreeCraftResult | undefined {
  const batch = makeBatch(s, me, raw, now);
  if (batch) return { out: batch };
  const { desc, name } = parseFreeCraft(raw);
  // "A club with a leather grip and nails": the thing first, then what's to go on it.
  const [head = "", ...withs] = desc.split(/\s+with\s+/i);
  const words = desc.toLowerCase().replace(/[^a-z0-9\s']/g, " ").split(/\s+/).filter((w) => w && !["a", "an", "the", "some", "of", "from", "with", "out", "made", "and"].includes(w));
  const found = findArchetype(head.toLowerCase().split(/[^a-z0-9']+/)) ?? findArchetype(words);
  if (!found) return undefined;
  const { arch, noun } = found;
  const out = new Out();
  const have = (t: string) => s.countOf(me.id, t);
  const inHead = head.toLowerCase().split(/[^a-z0-9']+/);
  const named = (t: string) => words.some((w) => TEMPLATES[t]?.keywords.includes(w) || TEMPLATES[t]?.keywords.includes(w.replace(/s$/, "")) || TEMPLATES[t]?.keywords.includes(`${w}s`) || ADJ[t] === w);

  const called = (t: string) => inHead.some((w) => ADJ[t] === w || TEMPLATES[t]?.keywords.includes(w));

  // Pick materials, preferring the ones the player named, then the cheapest.
  const take = new Map<string, number>();
  const missing: string[] = [];
  for (const need of arch.needs) {
    const options = GROUPS[need.group].filter((t) => TEMPLATES[t] && (!IF_NAMED.has(t) || named(t))).sort((a, b) => Number(called(b)) - Number(called(a)) || (["point", "edge", "metal", "cord"].includes(need.group) ? Number(named(b)) - Number(named(a)) : 0) || (TEMPLATES[a]!.item?.value ?? 0) - (TEMPLATES[b]!.item?.value ?? 0));
    let left = need.n;
    // Use one kind where possible ("2 hides", not a hide and a rag), unless the player named a mix.
    const single = options.find((t) => have(t) - (take.get(t) ?? 0) >= left);
    for (const t of single ? [single] : options) {
      const n = Math.min(left, have(t) - (take.get(t) ?? 0));
      if (n > 0) { take.set(t, (take.get(t) ?? 0) + n); left -= n; }
      if (!left) break;
    }
    if (left > 0) missing.push(`${need.n > 1 ? `${need.n} of ` : ""}${GROUPS[need.group].filter((t) => TEMPLATES[t] && !IF_NAMED.has(t)).map(tplName).join(", ")}`);
  }
  for (const tool of arch.tools ?? []) {
    if (!findWith(atHand(s, me), tool) && !(tool === "binding" && GROUPS.cord.some(have))) missing.push(tool === "binding" ? "something to tie or stitch with (kept)" : `${tool === "blade" ? "a blade" : tool} (kept)`);
  }
  if (missing.length) {
    out.to(me.id, `To make ${/s$/.test(noun) ? "" : /^[aeiou]/.test(noun) ? "an " : "a "}${noun} you need: ${missing.join("; ")}. ${mk("sys", "(Materials must be in your pack.)")}`);
    return { out };
  }
  // Extras the player named make a club or spear nastier ("nail-studded club").
  let studs = 0;
  if (arch.id === "club" || arch.id === "spear") {
    for (const t of STUDS) if (named(t) && have(t) - (take.get(t) ?? 0) > 0 && studs < 1) { take.set(t, (take.get(t) ?? 0) + 1); studs++; }
  }

  let value = 0;
  let weight = 0;
  const over: string[] = [];
  // Only what binds it, or a single haft, comes out of a big piece: the rest is kept.
  const lashed = new Set(arch.needs.filter((n) => n.group === "cord").flatMap((n) => GROUPS[n.group]));
  const haft = arch.needs.some((n) => ["wood", "stave", "any"].includes(n.group) && n.n === 1);
  for (const [t, n] of take) {
    if (lashed.has(t) && t !== [...take.keys()][0]) {
      const bit = takeBit(s, me, t, n, now, out);
      value += bit.value; weight += bit.weight;
      continue;
    }
    s.consume(me.id, t, n);
    const spare = haft && n === 1 ? offcuts(s, me, t, now) : undefined;
    if (spare) over.push(spare);
    value += (TEMPLATES[t]?.item?.value ?? 1) * n;
    weight += (TEMPLATES[t]?.item?.weight ?? 0.5) * n * (spare ? 0.5 : 1);
  }
  const main = [...take.keys()][0]!;
  const autoName = `${ADJ[main] ?? tplName(main)} ${noun}`;
  const display = name ? cleanName(name) : autoName;
  const article = name ? "" : /^[aeiou]/i.test(display) ? "an " : "a ";
  const made = s.spawn("crafted_thing", { in: me.id }, now, {
    name: `${article}${display}`,
    keywords: [...new Set([noun, arch.id, ...display.toLowerCase().split(/\s+/).filter((w) => w.length > 2)])],
    desc: arch.desc,
  });
  const stats = arch.stats;
  const tune: Record<string, number> = {};
  for (const [k, r] of Object.entries(stats)) tune[k] = r!.base;
  let life = 1;
  for (const t of take.keys()) {
    const { life: lasts, ...does } = MATERIAL[t] ?? {};
    // A blanket is a blanket; what you wear or fight with shows what it's made of.
    if (arch.wear || arch.id === "axe" || arch.id === "vest") for (const [k, n] of Object.entries(does)) if (tune[k] !== undefined) tune[k] = Math.min(stats[k as StatKey]!.max, tune[k]! + n!);
    if (arch.wear || arch.id === "axe" || arch.id === "shiv") life = Math.min(life, lasts ?? 1);
  }
  if (studs) tune.damage = Math.min((stats.damage?.max ?? 0) + 1, (tune.damage ?? 0) + 1);
  applyStats(made, arch, tune, Math.max(weight * 0.9, stats.weight?.min ?? 0.1), Math.max(2, Math.round(value * 1.3)));
  made.attrs = { ...(made.attrs ?? {}), crafted: { archetype: arch.id, by: me.name, steps: tune, from: [...take.keys()] } };
  if (life < 1) made.durability = Math.round((made.weapon ? DURABILITY.weapon / DURABILITY.weaponLife : DURABILITY.armor) * life);
  const plainly = made.name;
  const extras = fitExtras(s, me, made, [...withs.flatMap((w) => w.split(/\s+and\s+|,\s*/)), ...inHead.filter((w) => /(?:ed|proof)$/.test(w))], now, out);
  s.touch(made);
  for (const line of statLine(made)) out.to(me.id, line);
  out.to(me.id, `You make ${plainly} from ${[...take].map(([t, n]) => n > 1 ? `${n} ${tplName(t)}` : tplName(t)).join(" and ")}${extras.length ? `, with ${extras.join(" and ")}` : ""}.${over.length ? ` ${mk("sys", `(Left over: ${over.join(", ")}.)`)}` : ""}`).room(`${me.name} makes ${made.name}.`, me.id);
  out.event({ type: "craft", at: now, actor: me.id, target: made.id, text: `${me.name} crafted ${made.name} (${arch.id})` });
  if (!name && gmOn) {
    made.attrs.gm_tunable = me.id;
    const ranges = Object.entries(stats).map(([k, r]) => `${k} ${r!.min}..${r!.max} (now ${tune[k]})`).join(", ");
    const req: HostRequest = {
      type: "gm", player: me.name, beat: true,
      text: `(crafting) ${me.name} just made ${made.id} "${made.name}" (a ${arch.id}) from ${[...take.keys()].map(tplName).join(", ")}, described as: "${desc.slice(0, 80)}". Give it a name and a one or two sentence description true to that, with tune_item. Stat steps you may set, each -1, 0 or 1 from now: ${ranges}.`,
    };
    out.host.push(req);
  } else if (!name) {
    out.to(me.id, mk("sys", `(Name it yourself: 'craft ${desc} called <name>'.)`));
  }
  return { out, made };
}

/** Put archetype stats onto the item. `steps` are absolute values per stat, already clamped. */
function applyStats(e: Entity, arch: Archetype, v: Record<string, number>, weight: number, value: number): void {
  e.item = { weight: Math.round((v.weight ?? weight) * 10) / 10, value, weightVersion: e.item?.weightVersion };
  delete e.weapon; delete e.armor; delete e.container;
  if (v.damage !== undefined) {
    e.weapon = { damage: DAMAGE_DICE[Math.max(0, Math.min(DAMAGE_DICE.length - 1, v.damage))]!, accuracy: v.accuracy ?? 0, styles: arch.styles };
    if (arch.twoHanded) e.weapon.twoHanded = true;
    if (arch.ammo) Object.assign(e.weapon, { ranged: true, ammo: arch.ammo, draw: true, twoHanded: true });
  }
  if (arch.hard) e.armor = { soak: 0, kind: "hard", bulk: 1, resist: { slash: 1 + (v.soak ?? 0), blunt: 1 + (v.soak ?? 0) } };
  else if (v.soak || (v.soak !== undefined && arch.id !== "cloak")) e.armor = { soak: v.soak ?? 0, kind: "soft", ...(arch.wear ? { resist: { slash: 1 } } : {}) };
  if (v.capacity !== undefined) e.container = { capacity: v.capacity };
  if (arch.wear) e.wearable = { slot: arch.wear.slot, carry: arch.wear.carry ?? 0 };
  e.attrs = { ...(e.attrs ?? {}) };
  if (arch.tags) e.attrs.tags = [...arch.tags];
  delete e.attrs.warmth;
  delete e.attrs.insulation;
  if (v.warmth && arch.wear) e.attrs.insulation = v.warmth * 0.5;
  // Something big enough to wear over everything is big enough to sleep under.
  if (v.warmth !== undefined && (!arch.wear || arch.wear.slot === "outer")) e.attrs.warmth = v.warmth;
  if (arch.blade) e.attrs.blade = true;
}

/** "(1d6 bash, +1 to hit)", "(warmth 2)": what the thing does, in brief. */
export function statLine(e: Entity): string[] {
  const bits: string[] = [];
  if (e.weapon) bits.push(`${weaponDamage(e.weapon)} ${(e.weapon.styles ?? ["bash"]).join("/")}${e.weapon.accuracy ? `, ${e.weapon.accuracy > 0 ? "+" : ""}${e.weapon.accuracy} to hit` : ""}`);
  if (e.armor && (e.armor.soak || !e.wearable)) bits.push(`soaks ${e.armor.soak}`);
  if (e.armor?.kind === "hard") bits.push("blocks, off hand");
  if (e.attrs?.insulation) bits.push(`insulation ${e.attrs.insulation}`);
  if (e.wearable?.carry) bits.push(`+${e.wearable.carry} carry`);
  if (e.container) bits.push(`holds ${e.container.capacity}`);
  if (typeof e.attrs?.warmth === "number") bits.push(`warmth ${e.attrs.warmth}`);
  return bits.length ? [mk("sys", `(${bits.join(", ")}; weight ${e.item?.weight ?? 0})`)] : [];
}

/**
 * The game master's tune_item: rename, describe and nudge stats. Only on an item the actor
 * just made, once, within the archetype's ranges, and with at most one free step up
 * (two with crafting skill): anything better must be paid for by a step down.
 */
export function tuneItem(s: AreaState, actor: Entity, fx: { item: string; name?: string; desc?: string; steps?: Partial<Record<StatKey, number>> }): string | undefined {
  const e = s.get(fx.item);
  if (!e || e.attrs?.gm_tunable !== actor.id) return "not something the actor just made";
  const info = e.attrs.crafted as { archetype: string; steps: Record<string, number> } | undefined;
  const arch = ARCHETYPES.find((a) => a.id === info?.archetype);
  if (!arch || !info) return "not a crafted thing";
  delete e.attrs.gm_tunable;
  // What was fitted to it stays fitted, whatever the thing underneath turns out to be.
  underMods(e, () => tuneBare(s, actor, e, arch, info, fx));
  s.touch(e);
  return undefined;
}

function tuneBare(s: AreaState, actor: Entity, e: Entity, arch: Archetype, info: { steps: Record<string, number> }, fx: { name?: string; desc?: string; steps?: Partial<Record<StatKey, number>> }): void {
  const name = cleanName(fx.name ?? "");
  if (name) {
    e.name = /^(a|an|the)\s/i.test(name) || /^[A-Z]/.test(name) ? name : `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`;
    e.keywords = [...new Set([...e.keywords, ...name.toLowerCase().replace(/^(a|an|the)\s+/, "").split(/\s+/).filter((w) => w.length > 2)])].slice(0, 10);
  }
  if (fx.desc) e.desc = fx.desc.replace(/[<>⟦⟧]/g, "").replace(/\s+/g, " ").trim().slice(0, 240) || e.desc;
  const allowance = 1 + (skillBonus(s, actor, "crafting") >= 2 ? 1 : 0);
  const next = { ...info.steps };
  let up = 0;
  let down = 0;
  const order = Object.entries(fx.steps ?? {}).sort(([, a], [, b]) => (a ?? 0) - (b ?? 0)); // downs first
  for (const [k, raw] of order) {
    const r = arch.stats[k as StatKey];
    const step = Math.max(-1, Math.min(1, Math.round(Number(raw) || 0)));
    if (!r || !step) continue;
    // Weight going up is a cost, going down is a gain.
    const good = k === "weight" ? -step : step;
    if (good > 0 && up + 1 > down + allowance) continue;
    const before = next[k]!;
    const after = Math.max(r.min, Math.min(r.max, before + (k === "weight" ? step * Math.max(0.2, (r.max - r.min) / 4) : step)));
    if (after === before) continue;
    next[k] = Math.round(after * 10) / 10;
    if (good > 0) up++; else down++;
  }
  applyStats(e, arch, next, e.item?.weight ?? 1, e.item?.value ?? 2);
  info.steps = next;
}

/** What a thing the game master invents may be good for. The parts have to support it. */
export const INVENT_TAGS = ["blade", "pry", "hammer", "dig", "climb", "binding", "light", "ignite", "container", "fishing", "bedding", "cookware", "lure", "signal", "deterrent", "music", "flammable", "scope"] as const satisfies readonly Capability[];

/** Materials that will do for a use, besides anything that already has it. */
const WILL_DO: Partial<Record<(typeof INVENT_TAGS)[number], string[]>> = {
  blade: ["glass_shard", "scrap", "metal_plate", "bone", "street_sign"], pry: ["pipe", "metal_plate"], hammer: ["pipe", "metal_plate", "scrap"],
  dig: ["metal_plate", "street_sign", "plank", "bone"], climb: ["rope", "paracord"], binding: GROUPS.cord, container: [...GROUPS.soft, "metal_plate"],
  fishing: ["fish_hook", "wire", "paracord", "bone"], bedding: GROUPS.soft, cookware: ["metal_plate", "street_sign"], lure: ["feather", "copper_coil", "glass_shard"],
  signal: ["glass_shard", "metal_plate", "copper_coil"], deterrent: ["glass_shard", "scrap", "wire", "nails"], music: ["bone", "pipe", "wire", "willow_rods", "reed_bundle", "metal_plate"],
  flammable: ["plank", "firewood", "rag", "paper", "tarp"],
};

/**
 * The game master's way in, for a new thing made from what the player carries that no recipe or
 * archetype covers. What's in `uses` is spent. Returns why not, or undefined when done.
 */
export function inventItem(s: AreaState, me: Entity, fx: { name: string; desc?: string; uses: string[]; tags?: string[]; steps?: Partial<Record<StatKey, number>> }, now: number, out: Out): string | undefined {
  const name = cleanName(fx.name ?? "");
  if (!name) return "it needs a name";
  const ids = [...new Set((fx.uses ?? []).filter(Boolean))].slice(0, 8), free = freeParts(s, me);
  if (!ids.length) return "it has to be made from something";
  const found = ids.map((id) => free.find((e) => e.id === id));
  if (found.some((p) => !p)) return "a part isn't something the player has free to use";
  const parts = found as Entity[];
  if (parts.some((p) => can(p, "currency") || can(p, "ammo"))) return "money and ammunition aren't parts";

  const tags = [...new Set(fx.tags ?? [])].filter((x): x is (typeof INVENT_TAGS)[number] => (INVENT_TAGS as readonly string[]).includes(x))
    .filter((x) => parts.some((p) => (can(p, x) && !p.lamp && !p.attrs?.refillWith) || WILL_DO[x]?.includes(p.template ?? ""))).slice(0, 3);
  const quality = (x: Capability) => Math.max(1, Math.min(2, ...parts.filter((p) => can(p, x)).map((p) => qualityOf(p, x))));
  // More than one part, or some skill, before it's better than rough.
  const best = 1 + Number(parts.length > 1 && skillPower(s, me, "crafting") >= 2) + Number(skillPower(s, me, "crafting") >= 6);
  const step = (k: StatKey, max = best) => Math.max(0, Math.min(max, Math.round(Number(fx.steps?.[k]) || 0)));
  const weight = parts.reduce((n, p) => n + (p.item?.weight ?? 0.3), 0), value = parts.reduce((n, p) => n + (p.item?.value ?? 1), 0);
  const soft = parts.some((p) => GROUPS.soft.includes(p.template ?? "")), hard = parts.some((p) => GROUPS.plate.includes(p.template ?? ""));
  const holds = step("capacity") || Number(tags.includes("container"));

  const lamp = parts.find((p) => p.lamp)?.lamp;
  for (const p of parts) if ((p.item?.qty ?? 1) > 1) { p.item!.qty!--; s.touch(p); } else s.remove(p.id);
  const made = s.spawn("crafted_thing", { in: me.id }, now, {
    name: /^[A-Z]/.test(name) || /^(?:a|an|the|some)\s/i.test(name) ? name : `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`,
    keywords: [...new Set(name.toLowerCase().replace(/^(?:a|an|the|some)\s+/, "").split(/[^a-z0-9'-]+/).filter((w) => w.length > 2).reverse())],
    desc: String(fx.desc ?? "").replace(/[<>⟦⟧]/g, "").replace(/\s+/g, " ").trim().slice(0, 240) || "Nobody has made one of these before.",
  });
  if (!made.keywords.length) made.keywords = [name.toLowerCase()];
  made.item = { weight: Math.max(0.1, Math.round(weight * 9) / 10), value: Math.max(1, Math.round(value)), weightVersion: made.item?.weightVersion };
  const at = (made.attrs = { ...(made.attrs ?? {}) });
  at.crafted = { archetype: "invention", by: me.name, from: parts.map((p) => p.template) };
  if (tags.length) at.tags = tags.map((x) => `${x}:${quality(x)}`);
  if (lamp) made.lamp = lamp;
  if (step("damage")) {
    const sharp = tags.includes("blade");
    made.weapon = { damage: DAMAGE_DICE[step("damage")]!, accuracy: Math.max(-1, Math.min(1, Math.round(Number(fx.steps?.accuracy) || 0))), styles: sharp ? ["slash", "stab"] : ["bash"] };
    if (sharp) at.blade = true;
  }
  if (step("soak") && (soft || hard)) made.armor = { soak: step("soak", hard ? best : 1), kind: "soft" };
  if (step("warmth") && soft) at.warmth = step("warmth");
  if (holds) made.container = { capacity: 1 + holds };
  if (tags.length && !made.weapon && !made.armor && !made.container) made.durability = 20;
  s.touch(made);
  practice(s, me, "crafting", now, out);
  for (const line of statLine(made)) out.to(me.id, line);
  out.event({ type: "craft", at: now, actor: me.id, target: made.id, text: `${me.name} invented ${made.name}` });
  return undefined;
}
