import { baseSurface } from "./surfaces";
import { ENERGY_SNACK_STOCK, ENERGY_SNACK_STARTER_STOCK } from "./energy-snacks";
import { changeHygiene, HYGIENE } from "./hygiene";
import { WORKSHOP_WEAPONS, WORKSHOP_ARMOR, WORKSHOP_GEAR, WORKSHOP_MATERIALS, WORKSHOP_INGREDIENTS, WORKSHOP_MEALS } from "./workshop-catalog";
import { PROTECTIVE_GEAR, OUTFIT_CLOTHING, OUTFIT_WEAPONS, OUTFIT_AMMO, OUTFIT_TOOLS } from "./outfitting-catalog";
import { REEDBANK_INGREDIENTS, REEDBANK_MEALS } from "./reedbank-catalog";
import { ORCHARD_FRUIT, ORCHARD_PRESERVES } from "./orchard-catalog";
import { CRAFTED_MEDICINES } from "./apothecary-catalog";
/**
 * Searching. Every area has things that are easy, medium and hard to find (its own `finds`, or
 * defaults from its loot tags), plus resources (wood, water, plants...) you only turn up by
 * looking for them on purpose. What's there runs out as people search, and comes back slowly.
 *
 * - A quick search ('search around') takes a moment.
 * - A careful search ('search carefully') takes real time (the cooldown bar shows it), can be
 *   interrupted by a fight, and rolls twice with a bonus: better odds of the hard-to-find.
 * - 'search for wood', 'find water', 'chop wood', 'look for a lighter': aim at one thing.
 *
 * The roll: d20 + wits + 1 per groupmate here + familiarity with the place (up to +3) + bonuses,
 * against easy 6 / medium 13 / hard 18. Darkness, weather and lying snow count against it (conditions.ts).
 */
import { roofed } from "./shelter";
import { canForageWater } from "./natural-water";
import { conditions } from "./conditions";
import { spotCaches } from "./bases";
import { gearBonus } from "./carry";
import { HOUR } from "./config";
import { CLOTHING, BODY_ARMOR, COMPONENTS } from "./expedition-gear";
import { EVERYDAY_BAGS, EVERYDAY_CLOTHING, EVERYDAY_TOOLS, PANTRY_ADDITIONS } from "./everyday-catalog";
import { CAMP_BEDDING, CAMP_COOKWARE, GARDEN_SEEDS, WRITING_TOOLS } from "./homestead-catalog";
import { TEMPLATES } from "./content";
import { INSTRUMENT_STOCK } from "./instruments";
import { AMMO_IDS, FIREARM_IDS } from "./firearms";
import { practice, skillBonus } from "./progression";
import { gradeDiscovery, playerLevel } from "./quality";
import { discoverPortions, displayItem } from "./portions";
import { SOFT_DRINKS, COFFEE_STOCK, BEERS, WINES, SPIRITS, MEDICINES } from "./refreshments";
import { lightHere, toolBonus, toolsFor, wear } from "./interact";
import { t as mk } from "./markup";
import { type MenuOption } from "./menus";
import { offerLoot } from "./loot";
import { mod } from "./rng";
import { AreaState, Out } from "./state";
import { statusMod } from "./statuses";
import type { AreaDef, Entity, Finds } from "./types";

export type Tier = "easy" | "medium" | "hard";
export const TIERS: Tier[] = ["hard", "medium", "easy"];
export const DC: Record<Tier, number> = { easy: 6, medium: 13, hard: 18 };

/** Default finds by loot tag. Areas can override any tier with `finds`. */
export const FIND_TABLES: Record<string, Required<Pick<Finds, "easy" | "medium" | "hard">>> = {
  clothing: { easy: ["flannel_shirt", "cargo_trousers", "wool_scarf"], medium: Object.keys(CLOTHING), hard: ["winter_parka", "insulated_boots", "motorcycle_jacket"] },
  armor: { easy: ["fabric_patch", "leather_strip"], medium: ["padded_vest", "denim_jacket"], hard: Object.keys(BODY_ARMOR) },
  general: { easy: ["rag", "scrap", "paper", "dollars"], medium: ["water_bottle", "crackers", "trail_mix", "matches", "duct_tape", "nails", "lighter", "flannel_shirt", "wool_beanie", "cargo_trousers", "canteen", "wool_blanket", "sun_hat", "work_gloves"], hard: ["wind_up_watch", "alarm_clock", "pocket_watch", "harmonica", "soft_shoes", "binoculars", "lighter", "flashlight", "backpack", "satchel", "zippo_lighter", "frs_radio", "knife_sharpener", ...Object.keys(CLOTHING)] },
  scrap: { easy: ["scrap", "wire", "nails", ...Object.keys(COMPONENTS)], medium: ["pipe", "glass_shard", "duct_tape"], hard: ["crowbar", "shovel"] },
  tools: { easy: ["nails", "wire", "scrap", "fish_hook"], medium: ["rope", "pipe", "oil_can", "duct_tape", "belt_pouch", "paracord", "lighter_fluid", "whetstone", "gun_oil"], hard: ["claw_hammer", "hatchet", "padlock", "bow_saw", "multitool", "bolt_cutters", "grappling_hook", "crowbar", "lockpick", "shovel", "pickaxe", "tool_belt", "zippo_lighter", "sewing_kit", "repair_kit", "oil_lantern", "lamp_oil", "jar_lamp", "snare_kit"] },
  supplies: { easy: ["rag", "paper", "canned_food", "canned_soup", "crackers", "school_bag", "spoiled_rations"], medium: ["preserving_salt", "cider_vinegar", "water_bottle", "bandage", "tarp", "matches", "backpack", "canned_sardines", "canteen", "cooking_pot", "purification_tablets", "road_flare"], hard: ["sleeping_bag", "tent", "camp_stove", "respirator", "hiking_pack", "flashlight", "ration_pack"] },
  medical: { easy: ["rag", "paper", "aspirin", "calcium_carbonate"], medium: ["bandage", "medicinal_herbs", "acetaminophen", "ibuprofen", "loratadine", "charcoal_tablets"], hard: ["first_aid_kit", "bandage", ...MEDICINES] },
  drinks: { easy: SOFT_DRINKS, medium: ["canned_coffee", "canned_latte", "instant_coffee", "sports_drink", ...BEERS], hard: ["cold_brew", "energy_drink"] },
  coffee: { easy: ["ground_coffee", "black_tea", "herbal_tea"], medium: COFFEE_STOCK, hard: ["coffee_beans", "cold_brew", "green_tea"] },
  alcohol: { easy: BEERS, medium: WINES, hard: SPIRITS },
  food: { easy: ["grain", "canned_food", "canned_soup", "crackers", "dried_apples", ...ENERGY_SNACK_STARTER_STOCK], medium: ["jerky", "canned_peaches", "canned_sardines", "trail_mix", "cooking_fat", "tomato_seeds", "corn_seeds", "potato_seeds", "cooking_pot"], hard: ["peanut_butter", "ration_pack", ...ENERGY_SNACK_STOCK.filter(id => !ENERGY_SNACK_STARTER_STOCK.includes(id))] },
  electronics: { easy: ["wire", "scrap", "radio_battery", "battery_cells"], medium: ["filter_cartridge", "duct_tape", "radio_headset", "frs_radio", "weather_radio"], hard: ["digital_watch", "laptop", "data_stick", "solar_charger", "flashlight", "gmrs_radio", "ham_handheld", "ham_field_radio", "cb_radio", "led_flashlight", "headlamp", "electric_lantern"] },
  weapons: { easy: ["scrap", "pipe"], medium: ["knife", ...AMMO_IDS, "holster", "bandolier", "gun_oil", "whetstone", "bowstring_wax"], hard: ["crowbar", "ammo_9mm", "gun_cleaning_kit", "chest_rig", "military_rucksack", ...FIREARM_IDS, "red_dot_sight", "rifle_scope", "long_range_scope", ...Object.keys(BODY_ARMOR), "caltrops", "noise_trap", "pepper_spray", "smoke_canister", "ghillie_cloak", "silencer", "string_silencers"] },
  water: { easy: ["murky_water", "fish_hook"], medium: ["water_bottle", "fishing_line", "paracord"], hard: ["dive_watch", "fishing_rod", "fish_trap", "fishing_line", "weather_radio"] },
  wild: { easy: ["firewood", "wild_greens"], medium: ["bone", "feather", "medicinal_herbs", "yarrow_seeds"], hard: ["flint", "game_call"] },
  fuel: { easy: ["firewood", "scrap"], medium: ["oil_can", "cooking_fat"], hard: ["fuel_can"] },
  knowledge: { easy: ["paper", "charcoal"], medium: ["marker"], hard: ["spray_paint"] },
  curios: { easy: ["scrap", "dollars"], medium: ["spray_paint", "matches", "firecrackers"], hard: ["pocket_sundial", "pocket_watch", "harmonica", "lighter"] },
};

// Small repaired bags turn up readily; expedition equipment takes a careful search.
FIND_TABLES.supplies!.easy.push("patched_daypack", "zip_hip_pouch");
FIND_TABLES.supplies!.medium.push("commuter_pack", "wicker_pack", "courier_bag", "canvas_duffel");
FIND_TABLES.supplies!.hard.push("ultralight_pack", "portage_pack", "expedition_framepack", "lumbar_pack");
FIND_TABLES.medical!.hard.push("medical_haversack");
FIND_TABLES.tools!.hard.push("salvagers_vest");

FIND_TABLES.weapons!.hard.push(...Object.keys(WORKSHOP_WEAPONS), ...Object.keys(WORKSHOP_ARMOR));
FIND_TABLES.tools!.medium.push(...Object.keys(WORKSHOP_GEAR));
FIND_TABLES.scrap!.easy.push(...Object.keys(WORKSHOP_MATERIALS));
FIND_TABLES.food!.medium.push(...Object.keys(WORKSHOP_INGREDIENTS));
FIND_TABLES.food!.hard.push(...Object.keys(WORKSHOP_MEALS));

FIND_TABLES.armor!.medium.push("knee_pads", "elbow_pads", "padded_knee_wraps");
FIND_TABLES.armor!.hard.push(...Object.keys(PROTECTIVE_GEAR));
FIND_TABLES.general!.hard.push(...Object.keys(OUTFIT_CLOTHING), "wooden_shield");
FIND_TABLES.supplies!.hard.push("elbow_pads", "padded_knee_wraps");
FIND_TABLES.weapons!.hard.push(...Object.keys(OUTFIT_WEAPONS), "kevlar_vest", "combat_helmet", "riot_helmet", "riot_shield");
FIND_TABLES.weapons!.medium.push(...Object.keys(OUTFIT_AMMO), "patrol_baton");
FIND_TABLES.clothing!.medium.push(...Object.keys(OUTFIT_CLOTHING));
FIND_TABLES.tools!.medium.push(...Object.keys(OUTFIT_TOOLS));
FIND_TABLES.supplies!.medium.push("gauze_roll", "knee_pads", "rain_poncho");
FIND_TABLES.medical!.medium.push("gauze_roll", "field_dressing");
FIND_TABLES.food!.easy.push("oat_bar", "dried_mango", "sesame_crackers");
FIND_TABLES.food!.medium.push("canned_mackerel");

FIND_TABLES.supplies!.medium.push("washing_soap", "bath_towel");
FIND_TABLES.tools!.medium.push("grooming_shears", "grooming_razor");
FIND_TABLES.wild!.medium.push("dawnleaf", "duskroot", "silvermoss");
FIND_TABLES.curios!.hard.push(...INSTRUMENT_STOCK);
FIND_TABLES.general!.hard.push("tin_whistle", "tambourine", "acoustic_guitar");
FIND_TABLES.medical!.medium.push("dawnleaf", "duskroot", "silvermoss");
FIND_TABLES.medical!.hard.push("apothecary_kit", ...Object.keys(CRAFTED_MEDICINES));
FIND_TABLES.food!.medium.push("honey", "malt", "brewer_culture");
FIND_TABLES.tools!.hard.push("camp_still", "fermentation_crock");

FIND_TABLES.food!.medium.push(...Object.keys(ORCHARD_FRUIT));
FIND_TABLES.food!.hard.push(...Object.keys(ORCHARD_PRESERVES));
FIND_TABLES.wild!.medium.push("willow_rods", "blackberries", "orchard_apple");
FIND_TABLES.tools!.medium.push("pruning_knife");
FIND_TABLES.supplies!.medium.push("gathering_basket");
FIND_TABLES.clothing!.medium.push("orchard_apron", "waxed_cape");

FIND_TABLES.food!.medium.push(...Object.keys(REEDBANK_INGREDIENTS));
FIND_TABLES.food!.hard.push(...Object.keys(REEDBANK_MEALS));
FIND_TABLES.water!.easy.push("cork_float", "reed_bundle");
FIND_TABLES.water!.medium.push("bank_handline", "watercress");
FIND_TABLES.water!.hard.push("fishing_creel", "river_lantern");
FIND_TABLES.wild!.easy.push("worms");
FIND_TABLES.wild!.medium.push("grubs");
FIND_TABLES.water!.easy.push("worms");
FIND_TABLES.water!.medium.push("spinner_lure", "cane_pole");
FIND_TABLES.water!.hard.push("fly_rod", "fish_spear", "dry_fly", "streamer_fly");
FIND_TABLES.tools!.medium.push("marlinspike", "net_mending_roll");
FIND_TABLES.supplies!.medium.push("reed_sleeping_mat");
FIND_TABLES.clothing!.medium.push("oilskin_smock", "wool_watchcap");

// Broader catalogs still use the existing tier pools and depletion budgets.
FIND_TABLES.food!.easy.push(...Object.keys(PANTRY_ADDITIONS));
FIND_TABLES.clothing!.medium.push(...Object.keys(EVERYDAY_CLOTHING));
FIND_TABLES.general!.hard.push(...Object.keys(EVERYDAY_CLOTHING));
FIND_TABLES.supplies!.medium.push(...Object.keys(EVERYDAY_BAGS));
FIND_TABLES.tools!.medium.push(...Object.keys(EVERYDAY_TOOLS));
FIND_TABLES.medical!.hard.push("medical_roll");
FIND_TABLES.water!.hard.push("forager_satchel");
FIND_TABLES.food!.medium.push(...Object.keys(GARDEN_SEEDS));
FIND_TABLES.supplies!.medium.push(...Object.keys(CAMP_COOKWARE));
FIND_TABLES.supplies!.hard.push(...Object.keys(CAMP_BEDDING));
FIND_TABLES.knowledge!.medium.push(...Object.keys(WRITING_TOOLS));
FIND_TABLES.tools!.medium.push("carpenters_pencil", "mortar_mix", "roofing_felt", "masonry_trowel");
FIND_TABLES.scrap!.easy.push("salvaged_brick", "building_stone");
FIND_TABLES.clothing!.easy.push("tailors_chalk");

/** Resources: what you get, and how hard each is to come by when you look for it. */
export const RESOURCES: Record<string, { words: string[]; label: string; finds: { template: string; tier: Tier }[] }> = {
  food: { words: ["food", "something to eat", "edibles", "meal", "snacks"], label: "food", finds: [] },
  wood: { words: ["wood", "firewood", "sticks", "kindling", "timber", "logs", "log", "branches", "branch", "tree", "trees", "lumber", "planks", "plank", "boards"], label: "wood", finds: [{ template: "firewood", tier: "easy" }, { template: "plank", tier: "medium" }] },
  water: { words: ["water", "drink", "drinking water", "something to drink", "rainwater"], label: "water", finds: [{ template: "murky_water", tier: "easy" }, { template: "water_bottle", tier: "medium" }] },
  plants: { words: ["plants", "greens", "forage", "berries", "weeds", "leaves", "mushrooms", "nettles"], label: "edible plants", finds: [{ template: "wild_greens", tier: "easy" }, { template: "pale_mushrooms", tier: "medium" }] },
  medicine: { words: ["medicine", "meds", "medical", "herbs", "yarrow", "first aid", "bandages"], label: "medicine", finds: [{ template: "medicinal_herbs", tier: "medium" }, { template: "bandage", tier: "hard" }] },
  metal: { words: ["metal", "scrap", "salvage", "iron", "steel"], label: "scrap metal", finds: [{ template: "scrap", tier: "easy" }, { template: "pipe", tier: "medium" }] },
  wire: { words: ["wire", "copper", "cable", "cables"], label: "wire", finds: [{ template: "wire", tier: "easy" }] },
  cloth: { words: ["cloth", "rags", "rag", "fabric", "clothes", "sheets"], label: "cloth", finds: [{ template: "rag", tier: "easy" }, { template: "tarp", tier: "medium" }] },
  fuel: { words: ["fuel", "oil", "diesel", "gas", "petrol", "gasoline", "grease"], label: "fuel", finds: [{ template: "cooking_fat", tier: "medium" }, { template: "oil_can", tier: "medium" }, { template: "fuel_can", tier: "hard" }] },
  paper: { words: ["paper", "books", "pages", "newspaper"], label: "paper", finds: [{ template: "paper", tier: "easy" }] },
  glass: { words: ["glass", "shards", "shard"], label: "glass", finds: [{ template: "glass_shard", tier: "easy" }] },
  bones: { words: ["bone", "bones"], label: "bones", finds: [{ template: "bone", tier: "medium" }] },
  stone: { words: ["stone", "stones", "rock", "rocks", "fieldstone"], label: "building stone", finds: [{ template: "building_stone", tier: "easy" }] },
  flint: { words: ["flint"], label: "flint", finds: [{ template: "flint", tier: "hard" }] },
  bricks: { words: ["brick", "bricks", "salvaged bricks"], label: "salvaged bricks", finds: [{ template: "salvaged_brick", tier: "easy" }] },
  fire: { words: ["fire", "lighter", "matches", "something to light a fire"], label: "a way to make fire", finds: [{ template: "matches", tier: "medium" }, { template: "lighter", tier: "hard" }] },
};

/** New resources follow the actual surface and built remains, not an arbitrary city-wide loot roll. */
export function constructionResources(a: AreaDef): string[] {
  const surface = baseSurface(a), tags = a.tags ?? [];
  const rubble = /\b(bricks?|masonry|rubble|demolition|collapsed walls?)\b/i.test(`${a.name} ${a.desc}`)
    || tags.includes("loot:scrap") || tags.includes("ruins");
  return [...(rubble || a.outdoor && ["stone", "gravel", "dirt", "leaves", "ground", "grass"].includes(surface) ? ["stone"] : []),
    ...(rubble || a.outdoor && (a.environment?.buildingDensity ?? 0) >= 0.4 ? ["bricks"] : [])];
}

/** Which resources an area has, from its tags (areas can list their own). */
export function resourcesOf(a: AreaDef): string[] {
  const food = Object.values(findsOf(a)).flat().some((id) => isFood(id)) ? ["food"] : [];
  if (a.finds?.resources) return [...new Set([...food, ...Object.keys(a.finds.resources), ...constructionResources(a).filter(r => !Object.hasOwn(a.finds!.resources!, r))])];
  const tags = new Set(a.tags ?? []);
  const loot = (t: string) => tags.has(`loot:${t}`);
  const out: string[] = [...food, ...constructionResources(a)];
  if (a.outdoor || loot("supplies") || loot("scrap") || tags.has("shelter")) out.push("wood");
  if (tags.has("water") || canForageWater(a)) out.push("water");
  if (a.outdoor && (tags.has("wild") || tags.has("water"))) out.push("plants", "bones", "stone", "flint");
  if (a.outdoor && tags.has("wild")) out.push("medicine");
  if (loot("medical")) out.push("medicine");
  if (loot("scrap") || loot("tools") || loot("electronics") || loot("weapons")) out.push("metal", "wire");
  if (!a.outdoor || loot("supplies")) out.push("cloth", "paper");
  if (!tags.has("wild")) out.push("glass");
  if (loot("tools") || loot("scrap") || loot("fuel") || tags.has("fire")) out.push("fuel");
  if (loot("general") || loot("supplies") || loot("curios") || tags.has("fire")) out.push("fire");
  return [...new Set(out)];
}

/** Templates for a resource here. */
export function resourceFinds(a: AreaDef, r: string): { template: string; tier: Tier }[] {
  if (r === "food") {
    const tables = findsOf(a);
    return TIERS.flatMap((tier) => tables[tier].filter(isFood).map((template) => ({ template, tier })));
  }
  const own = a.finds?.resources?.[r];
  if (own) return own.map((template, i) => ({ template, tier: (["easy", "medium", "hard"] as Tier[])[Math.min(i, 2)]! }));
  // A good woodland search still gathers untreated water, not a magically sealed bottle.
  if (r === "water" && canForageWater(a) && !a.tags?.includes("water")) return [{ template: "murky_water", tier: "easy" }];
  if (r === "medicine" && a.tags?.includes("loot:medical")) {
    const tables = findsOf(a);
    return [...RESOURCES.medicine!.finds, ...TIERS.flatMap((tier) => tables[tier].filter((id) => TEMPLATES[id]?.medicine).map((template) => ({ template, tier })))];
  }
  return RESOURCES[r]?.finds ?? [];
}

function isFood(id: string): boolean {
  return (TEMPLATES[id]?.food?.nutrition ?? 0) > 0 && !TEMPLATES[id]?.food?.alcohol;
}

/** The area's easy/medium/hard lists. */
export function findsOf(a: AreaDef): Record<Tier, string[]> {
  const tags = (a.tags ?? []).filter((t) => t.startsWith("loot:")).map((t) => t.slice(5));
  if (a.tags?.includes("water")) tags.push("water");
  if (a.outdoor && (a.tags?.includes("wild") || !tags.length)) tags.push("wild");
  if (!tags.length) tags.push("general");
  const merged: Record<Tier, string[]> = { easy: [], medium: [], hard: [] };
  for (const t of tags) for (const tier of ["easy", "medium", "hard"] as Tier[]) merged[tier].push(...(FIND_TABLES[t]?.[tier] ?? []));
  if (canForageWater(a) && !merged.easy.includes("murky_water")) merged.easy.push("murky_water");
  for (const tier of ["easy", "medium", "hard"] as Tier[]) if (a.finds?.[tier]) merged[tier] = a.finds[tier]!;
  return merged;
}

/** A resource from what the player typed ("firewood", "something to drink"). */
export function resourceFromWords(q: string): string | undefined {
  const w = q.toLowerCase().replace(/^(some|any|a|an|the|for)\s+/g, "").trim();
  for (const [id, r] of Object.entries(RESOURCES)) if (r.words.includes(w) || id === w) return id;
  for (const [id, r] of Object.entries(RESOURCES)) if (r.words.some((x) => w.split(/\s+/).includes(x))) return id;
  return undefined;
}

// ---------- What's left ----------

const CAP: Record<string, number> = { easy: 6, medium: 3, hard: 1, res: 5, water: 8 };
const REGROW: Record<string, number> = { easy: 1, medium: 0.3, hard: 0.04, res: 0.5, water: 1 };

function poolKind(key: string): string {
  if (key === "res:water") return "water";
  return key.startsWith("res:") ? "res" : key.slice(5);
}

/** Bring the pools up to date (lazy regrowth) and return what's left for a key. */
export function left(s: AreaState, key: string, now: number): number {
  const last = s.poolsAt ?? now;
  const hours = Math.max(0, (now - last) / HOUR);
  if (hours > 0) {
    for (const k of Object.keys(s.pools)) s.pools[k] = Math.min(CAP[poolKind(k)]!, s.pools[k]! + REGROW[poolKind(k)]! * hours);
  }
  s.poolsAt = now;
  return s.pools[key] ?? CAP[poolKind(key)]!;
}

function take(s: AreaState, key: string, now: number): void {
  s.pools[key] = Math.max(0, left(s, key, now) - 1);
}

/** Something else (filling a bottle) that draws on the same finite pools. */
export const takeFromPool = take;

// ---------- Searching ----------

export interface SearchOpts {
  /** A resource id or an item template to look for. */
  target?: { kind: "resource" | "item"; id: string };
  careful?: boolean;
  /** Chopping wood: a blade or hammer helps. */
  chop?: boolean;
}

function familiarity(me: Entity, area: string): number {
  const n = ((me.attrs?.searchCount as Record<string, number> | undefined) ?? {})[area] ?? 0;
  return Math.min(3, Math.floor(n / 2));
}

function bump(s: AreaState, me: Entity): void {
  const c = (((me.attrs ??= {}).searchCount as Record<string, number> | undefined) ??= {});
  c[s.area.id] = (c[s.area.id] ?? 0) + 1;
  s.touch(me);
}

function roll(s: AreaState, me: Entity, bonus: number, now: number): number {
  const experience = Math.min(s.config.loot.maxSearchBonus, Math.max(0, playerLevel(s, me) - 1) * s.config.loot.searchBonusPerLevel);
  return s.rng.die(20) + experience + skillBonus(s, me, "survival") + statusMod(me, "search", now) + gearBonus(s, me, "search") + mod(me.stats?.wits ?? 10) + s.groupmatesHere(me).length + familiarity(me, s.area.id) + bonus + conditions(s, now).search;
}

function giveFound(s: AreaState, me: Entity, tpl: string, now: number, out: Out, how: string): Entity {
  const qty = TEMPLATES[tpl]?.item?.qty !== undefined ? 1 + s.rng.die(tpl === "dollars" ? 12 : 3) : 1;
  const got = s.spawn(tpl, { area: s.area.id }, now);
  if (got.item?.qty !== undefined) got.item.qty = qty;
  gradeDiscovery(s, got, playerLevel(s, me), "search");
  discoverPortions(s, got);
  practice(s, me, "survival", now, out);
  out.to(me.id, mk("good", `${how} ${qty > 1 ? `${qty} ${displayItem(got)}` : displayItem(got)}!`));
  if (tpl === "murky_water") out.to(me.id, "This water is untreated. Boil or purify it before drinking.");
  return got;
}

/** Observation exposes one item on the ground, spending the same finite pools as searching. */
export function spotFind(s: AreaState, me: Entity, now: number): Entity | undefined {
  if (!lightHere(s, now)) return;
  const tables = findsOf(s.area);
  const experience = Math.min(s.config.loot.maxSearchBonus, Math.max(0, playerLevel(s, me) - 1) * s.config.loot.searchBonusPerLevel);
  const result = s.rng.die(20) + mod(me.stats?.wits ?? 10) + skillBonus(s, me, "perception") + experience + conditions(s, now).search;
  const tier = TIERS.find(t => result >= DC[t] && tables[t].length && left(s, `tier:${t}`, now) >= 1);
  if (!tier) return;
  const template = s.rng.pick(tables[tier])!;
  take(s, `tier:${tier}`, now);
  const item = s.spawn(template, { area: s.area.id }, now);
  if (item.item?.qty !== undefined) item.item.qty = 1;
  gradeDiscovery(s, item, playerLevel(s, me), "search");
  discoverPortions(s, item);
  s.touch(item);
  return item;
}

/** One search. The caller handles energy, fights and timing. */
export function doSearch(s: AreaState, me: Entity, opts: SearchOpts, now: number): Out {
  const out = new Out();
  const a = s.area;
  const help = s.groupmatesHere(me).length;
  bump(s, me);
  const why = conditions(s, now).why;
  const dark = why ? ` ${why}` : "";
  const careful = opts.careful ? 5 : 0;
  const rolls = opts.careful ? 2 : 1;

  if (opts.target) {
    // Looking for one thing.
    let candidates: { template: string; tier: Tier; key: string }[];
    if (opts.target.kind === "resource") {
      const r = opts.target.id;
      if (!resourcesOf(a).includes(r)) {
        const here = resourcesOf(a).map((x) => RESOURCES[x]!.label);
        return out.to(me.id, `You won't find ${RESOURCES[r]?.label ?? r} around here.${here.length ? ` This place might give up: ${here.join(", ")}.` : ""}`);
      }
      candidates = resourceFinds(a, r).map((f) => ({ ...f, key: r === "food" ? `tier:${f.tier}` : `res:${r}` }));
    } else {
      const f = findsOf(a);
      const tier = (["easy", "medium", "hard"] as Tier[]).find((t) => f[t].includes(opts.target!.id));
      const viaRes = Object.keys(RESOURCES).filter((r) => r !== "food" && resourcesOf(a).includes(r)).flatMap((r) => resourceFinds(a, r).filter((x) => x.template === opts.target!.id).map((x) => ({ ...x, key: `res:${r}` })));
      candidates = tier ? [{ template: opts.target.id, tier, key: `tier:${tier}` }] : viaRes;
      if (!candidates.length) {
        const name = TEMPLATES[opts.target.id]?.name ?? opts.target.id;
        const likely = [...new Set([...f.easy, ...f.medium])].slice(0, 5).map((id) => TEMPLATES[id]?.name ?? id);
        return out.to(me.id, `You doubt you'll find ${name} here.${likely.length ? ` You might turn up ${likely.join(", ")}.` : ""}`);
      }
    }
    // A blade or a hammer makes short work of chopping wood.
    let toolB = 0;
    if (opts.chop) {
      const tool = toolsFor(s, me, "blade")[0] ?? toolsFor(s, me, "hammer")[0];
      if (tool) { toolB = toolBonus(2); wear(s, me, tool, out); }
    }
    // Hardest first: a good roll gets the better thing.
    const sorted = [...candidates].sort((x, y) => TIERS.indexOf(x.tier) - TIERS.indexOf(y.tier));
    // Water's easy to come by when it's falling out of the sky, or lying about frozen.
    const wetFind = opts.target.kind === "resource" && opts.target.id === "water" && !roofed(s) && (/rain|storm|drizzle|snow/.test(s.weather?.condition ?? "") || (s.ground?.snowCm ?? 0) >= 3 || (s.ground?.wetMm ?? 0) >= 4);
    const waterBonus = opts.target.kind === "resource" && opts.target.id === "water" && canForageWater(a) ? 2 : 0;
    let best = -99;
    changeHygiene(s, me, HYGIENE.searchDirt * (opts.careful ? 2 : 1));
    for (let i = 0; i < rolls; i++) best = Math.max(best, roll(s, me, 2 + careful + toolB + waterBonus + (wetFind ? 6 : 0), now));
    let hit = sorted.find((c) => best >= DC[c.tier] && left(s, c.key, now) >= 1);
    if (hit && opts.target.kind === "resource" && (opts.target.id === "food" || opts.target.id === "medicine")) {
      const tier = hit.tier;
      hit = s.rng.pick(sorted.filter((c) => c.tier === tier && left(s, c.key, now) >= 1));
    }
    if (!hit) {
      const empty = sorted.every((c) => left(s, c.key, now) < 1);
      if (!empty) practice(s, me, "survival", now, out, false);
      return out.to(me.id, empty
        ? `Somebody has picked this place clean of that. Give it time, or try somewhere else.`
        : `You look${help ? " together" : ""} for a while, but come up empty.${dark}`);
    }
    take(s, hit.key, now);
    const found = giveFound(s, me, hit.template, now, out, opts.chop ? "You chop and gather" : "You find");
    offerLoot(s, me, [found], out, "Search finds");
    return out;
  }

  // A general search: the best tier the roll reaches that still has something left.
  const f = findsOf(a);
  const finds: Entity[] = [];
  changeHygiene(s, me, HYGIENE.searchDirt * (opts.careful ? 2 : 1));
  for (let i = 0; i < rolls; i++) {
    const r = roll(s, me, careful, now);
    const tier = TIERS.find((t) => r >= DC[t] && f[t].length && left(s, `tier:${t}`, now) >= 1);
    if (!tier) continue;
    take(s, `tier:${tier}`, now);
    const tpl = s.rng.pick(f[tier])!;
    finds.push(giveFound(s, me, tpl, now, out, tier === "hard" ? "Tucked well out of sight, you find" : "You find"));
  }
  if (!finds.length) {
    const empty = TIERS.every((t) => !f[t].length || left(s, `tier:${t}`, now) < 1);
    if (!empty) practice(s, me, "survival", now, out, false);
    out.to(me.id, empty ? "This place has been picked clean. It'll be worth another look in a while." : `You search${help ? " together" : ""} but turn up nothing useful.${dark}`);
  }
  if (finds.length) offerLoot(s, me, finds, out, "Search finds");
  // A good look around can turn up somebody's hidden cache.
  out.merge(spotCaches(s, me, !!opts.careful));
  return out;
}

/** The search menu: quick, careful, and the resources this place has. */
export function searchMenu(s: AreaState): MenuOption[] {
  const opts: MenuOption[] = [
    { label: "Quick look around (a moment)", cmd: "search around" },
    { label: "Careful search (takes a while, better finds)", cmd: "search carefully" },
  ];
  for (const r of resourcesOf(s.area).slice(0, 6)) opts.push({ label: `Look for ${RESOURCES[r]!.label}`, cmd: `search for ${r}` });
  return opts;
}

/** What's left here, in words (for 'search' and admins). */
export function scarcityNote(s: AreaState, now: number): string {
  const easy = left(s, "tier:easy", now);
  return easy < 1 ? "This place looks picked over." : easy < 3 ? "Someone has been through here recently." : "";
}
