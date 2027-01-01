/**
 * Changing gear you already have: nails through a bat, a scope on a rifle, plates in a coat, rags
 * round your boots. Each way of changing something is a row in MODS: what it fits, what it takes,
 * what it does. Players don't pick from a list of recipes; they say what they're doing ("drive the
 * nails through the bat", "wrap the handle in tape") and findMod works out which row they mean from
 * the thing, the part and the words. What no row covers goes to the game master (modifyItem).
 *
 * A mod is kept on the item (attrs.mods) with exactly what it added, so it can come off again.
 * Numbers go straight onto the item's own weapon, armor and so on, so fights, comparisons and
 * shops need no special cases; what those have no field for is read with modSum.
 */
import type { Hooks } from "./affordances";
import { PAINT_COLORS, DYE_COLORS, paintMaterial, dyeMaterial } from "./appearance-catalog";
import { allWith, can, qualityOf, type Capability } from "./capabilities";
import { atHand } from "./carry";
import { RECIPES, TEMPLATES } from "./content";
import { cleanName, type StatKey } from "./freecraft";
import { cleanGiven, giveName, plainName, setPlain } from "./item-names";
import { maxDurability, shortName, wear } from "./interact";
import { wareIcon, wareKind } from "./listing";
import { commandLink, t as mk } from "./markup";
import { showMenu, type MenuOption } from "./menus";
import { practice, skillBonus, skillPower } from "./progression";
import { QUALITY, addToDice, averageRoll, canGrade, playerLevel, qualityRank, raiseQuality } from "./quality";
import { mod as statBonus } from "./rng";
import type { Sight } from "./optics";
import { batchOf, offcuts, takeBit } from "./materials";
import { careKind, conditionWord } from "./upkeep";
import { AreaState, Out, capitalize, matchTier } from "./state";
import { rangedKind, weaponTraits, type Band } from "./tactics";
import type { Armor, AttackStyle, DamageType, Entity, Lamp, Skill, Weapon } from "./types";

export const MOD_RULES = {
  /** Changes one thing can carry, and one more once you're this practised. Trimmings don't count. */
  most: 3, oneMoreAt: 6,
  /** What a workbench adds to the roll. */
  bench: 3,
  /** Missing by this little still works, for this many blows. */
  shaky: 3, shakyUses: 30,
  /** Share of the parts' worth that shows in the item's. */
  keepsValue: 0.6,
  /** Skill (power) needed to work a thing up to each grade, by the grade's rank. */
  finer: [0, 1, 4, 8] as const,
};

/** Where on a thing a change goes. One each. */
type Slot = "head" | "grip" | "edge" | "coating" | "haft" | "guard" | "brace" | "sight" | "rail" | "muzzle" | "barrel" | "stock" | "string" | "strap" | "magazine" | "limbs" | "lining" | "shell" | "finish" | "sole" | "pocket" | "frame" | "seams" | "closure" | "color" | "trim" | "odd";

/** What a change adds. Everything here can be taken away again. */
interface Added {
  damage?: number; accuracy?: number; soak?: number; bulk?: number; insulation?: number; warmth?: number; stealth?: number;
  capacity?: number; carry?: number; magazine?: number; uses?: number; weight?: number; value?: number;
  resist?: Partial<Record<DamageType, number>>;
  /** How much further off you can place a shot, as a share (longshot.ts). */
  reach?: number;
  range?: Partial<Record<Band, number>>;
  styles?: AttackStyle[]; tags?: string[];
  /** Fights ask for these (modSum). */
  bleed?: number; stun?: number; parry?: number; poison?: number; ready?: number;
  /** Damage up close from something that otherwise shoots. */
  melee?: string;
  quiet?: boolean; twoHanded?: boolean;
}

/** One change, as kept on the item. */
export interface Fitted {
  id: string; slot: Slot;
  /** "nails through the head": what you see. */
  look: string; adj?: string;
  add: Added;
  /** Things that went on whole and come off whole. */
  parts?: Entity[];
  /** A material you get back. */
  from?: string;
  /** Blows or shots left before it's spent or shaken loose. */
  left?: number;
  /** There's no undoing it. */
  forGood?: boolean;
  /** Fields the item didn't have before. */
  made?: ("armor" | "category")[];
}

type Pick = string[] | ((e: Entity) => boolean);
interface Need { of: Pick; n?: number; /** What to call it when you haven't any. */ say: string; whole?: boolean }
interface Mod {
  id: string; slot: Slot;
  /** Required Picatinny mounting position, in addition to weapon type. */
  mount?: "top" | "underbarrel";
  /** Words for the result or the place: "spikes", "grip". */
  words: string[];
  /** Verbs that mean this one in particular: "pad", "serrate". */
  verbs?: string[];
  fits: (e: Entity) => boolean;
  /** The first is the part itself; the rest just hold it together. */
  needs: Need[];
  tool?: { cap: Capability; q?: number };
  /** Skill (power) before you'd know how. */
  power?: number;
  skill?: Skill;
  dc: number;
  adj: string | ((part: Entity | undefined) => string);
  /** What there is to see, after "Fitted:". */
  look: (part: string) => string;
  /** Told when it works. */
  done: (item: string, part: string) => string;
  add: (item: Entity, part: Entity | undefined) => Added;
  uses?: number; forGood?: boolean;
}

// ---------- What things are ----------

/** "the oak cudgel", but "Bonk". */
const the = (e: Entity) => (!/^[A-Z]/.test(e.name) ? `the ${shortName(e)}` : shortName(e));
const tpl = (e: Entity) => TEMPLATES[e.template ?? ""];
const weapon = (e: Entity): Weapon | undefined => (e.weapon ? { ...tpl(e)?.weapon, ...e.weapon } : undefined);
const kind = (e: Entity) => { const w = weapon(e); return w && rangedKind(w, e); };
const words = (e: Entity) => `${plainName(e)} ${e.keywords.join(" ")}`.toLowerCase();
const swung = (e: Entity) => !!weapon(e) && !weapon(e)!.ranged && !e.attrs?.improvised;
const blunt = (e: Entity) => swung(e) && (weapon(e)!.styles ?? ["bash"]).includes("bash");
const edged = (e: Entity) => swung(e) && (weapon(e)!.styles ?? []).some((x) => x === "stab" || x === "slash");
const isGun = (e: Entity) => ["pistol", "revolver", "rifle", "shotgun"].includes(kind(e) ?? "");
const longGun = (e: Entity) => ["rifle", "shotgun"].includes(kind(e) ?? "");
const hasRail = (e: Entity, position: "top" | "underbarrel") => weapon(e)?.mounts?.[position] === "picatinny";
function mountingLines(e: Entity): string[] {
  const mounts = weapon(e)?.mounts;
  return !isGun(e) ? [] : [`Mounts: ${[mounts?.top === "picatinny" ? "Picatinny top rail" : mounts?.top === "scope" ? "conventional scope mounts" : "", mounts?.underbarrel === "picatinny" ? "Picatinny underbarrel rail" : ""].filter(Boolean).join("; ") || "no fitted rails"}.`];
}
const isBow = (e: Entity) => kind(e) === "bow";
const handBow = (e: Entity) => isBow(e) && weaponTraits(weapon(e)!, e).draw;
const crossbow = (e: Entity) => isBow(e) && !weaponTraits(weapon(e)!, e).draw;
/** Shouts, or would without whatever is on the end of it. */
const shouts = (e: Entity) => ["pistol", "rifle"].includes(kind(e) ?? "") && (weaponTraits(weapon(e)!, e).loud || silenced(e));
const slotOf = (e: Entity) => e.wearable?.slot;
const garment = (e: Entity) => (!!e.wearable && !e.container && slotOf(e) !== "shield" && !e.lamp) || (!!e.armor && !e.wearable);
const covers = (e: Entity) => garment(e) && (!e.wearable || ["outer", "torso", "legs", "head"].includes(slotOf(e)!));
const bag = (e: Entity) => !!e.container && !!e.wearable && !e.wearable.holds?.length;
/** Dye belongs on fabric, not rigid protection, leather, electronics or jewelry. */
const fabric = (e: Entity) => (garment(e) || !!e.container && !!e.wearable) && e.armor?.kind !== "hard" && !e.radio
  && !/helmet|shield|goggles|glasses|leather|rubber|poncho|plastic|metal|steel|iron|plate|chainmail|watch|necklace|respirator|canteen|flask|bottle|box/.test(`${e.template ?? ""} ${tpl(e)?.name ?? e.attrs?.plainName ?? plainName(e)}`.toLowerCase());
const paintable = (e: Entity) => !!(e.weapon || e.armor || e.wearable || e.container || can(e, "music") || can(e, "repair") || can(e, "hammer") || can(e, "dig")) && !e.food && !e.medicine && !e.portions;
const cosmetic = (m: { slot: Slot }) => m.slot === "trim" || m.slot === "color";
const toxic = (e: Entity) => ((e.attrs?.effects as { status: string }[] | undefined) ?? []).some((x) => x.status === "poisoned");
const already = (e: Entity, re: RegExp) => re.test((e.attrs?.plainName as string | undefined) ?? plainName(e)) || !!(e.attrs?.crafted as { from?: string[] } | undefined)?.from?.some((x) => re.test(x));

/** Something made to go on a weapon (optics.ts), and what it does there. */
const sightOf = (e: Entity | undefined) => (e?.attrs?.sight ?? TEMPLATES[e?.template ?? ""]?.attrs?.sight) as Sight | undefined;
const sighted = (p: Entity | undefined): Added => {
  const { close = 0, near = 0, far = 0, reach } = sightOf(p) ?? { adj: "" };
  return { range: { ...(close ? { close } : {}), ...(near ? { near } : {}), ...(far ? { far } : {}) }, ...(reach ? { reach } : {}) };
};

const CORD = ["canvas_webbing", "cord_length", "leather_strip", "paracord", "duct_tape", "sewing_thread", "wire", "rag", "rope", "pdx_bike_tube", "willow_rods"];
const CLOTH = ["felt_sheet", "canvas_panel", "fabric_patch", "rag", "hide", "reed_bundle", "wool_scarf", "wool_blanket", "flannel_shirt"];
const WRAP = ["canvas_webbing", "cork_sheet", "leather_strip", "cord_length", "duct_tape", "paracord", "rubber_sheet", "pdx_bike_tube", "rag", "hide", "fabric_patch"];
const PLATE = ["metal_plate", "street_sign", "rubber_sheet"];
const hold: Need = { of: CORD, say: "something to lash it with" };

const WRAPPED: Record<string, string> = { canvas_webbing: "webbing-wrapped", cork_sheet: "cork-gripped", leather_strip: "leather-wrapped", hide: "hide-wrapped", duct_tape: "taped", paracord: "cord-wrapped", cord_length: "cord-wrapped", rubber_sheet: "rubber-gripped", pdx_bike_tube: "rubber-gripped", rag: "rag-wrapped", fabric_patch: "cloth-wrapped" };
const STUDDED: Record<string, string> = { nails: "nail-studded", brass_rivets: "rivet-studded", glass_shard: "glass-studded", scrap: "scrap-studded", fasteners: "bolt-studded", wire: "wire-wrapped", bone: "bone-studded", fish_hook: "hook-studded", arrowhead: "spiked" };

export const MODS: Mod[] = [
  // ----- Things you swing -----
  { id: "spikes", slot: "head", words: ["spikes", "spike", "studs", "stud", "barbs", "nails", "teeth", "spiked", "studded", "barbed"], verbs: ["spike", "stud", "drive", "hammer", "stick"],
    fits: (e) => blunt(e) && !edged(e) && !already(e, /nail|stud|spik|glass_shard|scrap|wire/), needs: [{ of: Object.keys(STUDDED), say: "something sharp to stud it with" }], dc: 8,
    adj: (p) => STUDDED[p?.template ?? ""] ?? "spiked", look: (p) => `${p} standing out of the business end`, done: (i, p) => `You work ${p} into ${i} until the business end bristles.`,
    add: () => ({ damage: 1, bleed: 0.1 }) },
  { id: "weight", slot: "head", words: ["weight", "weights", "weighted", "heavier", "head"], verbs: ["weight", "weigh"],
    fits: (e) => blunt(e) && !edged(e), needs: [{ of: ["metal_plate", "street_sign", "pipe", "pdx_spark_plugs"], say: "something heavy for the end of it" }, hold], dc: 9,
    adj: "weighted", look: (p) => `${p} lashed to the end for weight`, done: (i, p) => `You lash ${p} to the end of ${i}. It swings slower, and it doesn't stop.`,
    add: () => ({ damage: 2, accuracy: -1, stun: 0.1 }) },
  { id: "grip", slot: "grip", words: ["grip", "grips", "handle", "wrapped", "hilt"], verbs: ["wrap", "wind", "grip"],
    fits: (e) => !!weapon(e) && !e.attrs?.improvised, needs: [{ of: WRAP, say: "something to wrap it in" }], dc: 6,
    adj: (p) => WRAPPED[p?.template ?? ""] ?? "wrapped", look: (p) => `a grip wound with ${p}`, done: (i, p) => `You wind ${p} tight around the grip of ${i}. It sits better in the hand.`,
    add: () => ({ accuracy: 1 }) },
  { id: "serrated", slot: "edge", words: ["serrations", "serrated", "saw", "notches", "notched"], verbs: ["serrate", "notch", "file"],
    fits: (e) => edged(e) && !already(e, /serrated|glass|bone/), needs: [], tool: { cap: "sharpen" }, power: 1, dc: 10, forGood: true,
    adj: "serrated", look: () => "teeth filed into the edge", done: (i) => `You file teeth into the edge of ${i}, one at a time.`,
    add: () => ({ bleed: 0.15 }) },
  { id: "haft", slot: "haft", words: ["haft", "pole", "shaft", "polearm", "spear", "longer", "reach"], verbs: ["lengthen", "extend"],
    fits: (e) => edged(e) && !weaponTraits(weapon(e)!, e).twoHanded && (e.item?.weight ?? 0) < 1.5, needs: [{ of: ["plank", "firewood", "pipe", "pdx_log_slab"], say: "a pole" }, hold], dc: 9,
    adj: "long-hafted", look: (p) => `${p} for a haft`, done: (i, p) => `You lash ${i} to the end of ${p}. It takes both hands now, and keeps things at a distance.`,
    add: () => ({ damage: 2, twoHanded: true, styles: ["stab"] }) },
  { id: "guard", slot: "guard", words: ["guard", "handguard", "crossguard", "knuckle"], verbs: [],
    fits: swung, needs: [{ of: ["metal_plate", "street_sign", "wire", "leather_strip", "bone"], say: "something to bend into a guard" }], tool: { cap: "hammer" }, dc: 10,
    adj: "guarded", look: (p) => `a hand guard bent from ${p}`, done: (i, p) => `You bend ${p} into a guard for ${i}, and try it against your knuckles.`,
    add: () => ({ parry: 0.08 }) },
  { id: "poison", slot: "coating", words: ["poison", "poisoned", "venom", "toxic"], verbs: ["poison", "coat", "smear", "rub", "dip"],
    fits: (e) => edged(e) || isBow(e), needs: [{ of: toxic, say: "something poisonous" }], skill: "survival", dc: 9, uses: 6,
    adj: "", look: () => "something dark drying on the edge", done: (i, p) => `You crush ${p} and work the juice along ${i}. You wipe your hands. Then you wipe them again.`,
    add: () => ({ poison: 0.5 }) },

  // ----- Things you shoot -----
  { id: "optic", slot: "sight", words: ["scope", "sight", "sights", "scoped", "optic", "optics", "dot"], verbs: ["scope", "mount"],
    fits: (e) => longGun(e) || isBow(e), needs: [{ of: (e) => !!sightOf(e), say: "a scope or a sight", whole: true }], skill: "mechanics", dc: 7,
    adj: (p) => sightOf(p)?.adj ?? "scoped", look: (p) => `${p} mounted along the top`, done: (i, p) => `You mount ${p} on ${i} and spend a while on a distant fence post, until they agree.`,
    add: (_i, p) => sighted(p) },
  { id: "dot", slot: "sight", words: ["sight", "sights", "optic", "optics", "dot"], verbs: ["mount"],
    fits: (e) => ["pistol", "revolver"].includes(kind(e) ?? ""), needs: [{ of: (e) => !!sightOf(e)?.small, say: "a sight small enough", whole: true }], skill: "mechanics", dc: 7,
    adj: (p) => sightOf(p)?.adj ?? "", look: (p) => `${p} clamped on top`, done: (i, p) => `You clamp ${p} onto ${i} and nudge it about until the dot sits where the barrel looks.`,
    add: (_i, p) => sighted(p) },
  { id: "scope", slot: "sight", words: ["scope", "sight", "sights", "scoped", "optic"], verbs: ["scope", "mount"],
    fits: (e) => longGun(e) || isBow(e), needs: [{ of: (e) => can(e, "scope") && !sightOf(e) && !e.weapon, say: "something to see far with", whole: true }, hold], power: 2, skill: "mechanics", dc: 12,
    adj: "scoped", look: (p) => `${p} mounted along the top`, done: (i, p) => `You mount ${p} on ${i} and spend a while on a distant fence post, until they agree.`,
    add: () => ({ range: { far: 2, close: -1 }, reach: 0.25 }) },
  { id: "light", slot: "rail", words: ["light", "flashlight", "torch", "lamp", "headlamp"], verbs: ["mount", "tape", "strap"],
    fits: (e) => !e.lamp && ((!!weapon(e) && !can(e, "light")) || slotOf(e) === "head" || slotOf(e) === "back" || slotOf(e) === "chest"),
    needs: [{ of: (e) => !e.weapon && !e.armor && (e.lamp ? !e.lamp.flame && (e.item?.weight ?? 9) < 0.5 : e.template === "flashlight"), say: "a small light", whole: true }, hold], dc: 7,
    adj: "", look: (p) => `${p} strapped on, pointing where it points`, done: (i, p) => `You strap ${p} to ${i}.`,
    add: (_i, p) => (p?.lamp ? {} : { tags: ["light:3"] }) },
  { id: "bayonet", slot: "muzzle", words: ["bayonet"], verbs: ["fix"],
    fits: (e) => longGun(e) || isBow(e), needs: [{ of: (e) => edged(e) && (e.item?.weight ?? 9) <= 0.6, say: "a knife", whole: true }, hold], dc: 8,
    adj: "bayoneted", look: (p) => `${p} lashed under the end`, done: (i, p) => `You lash ${p} under the end of ${i}. For when they get close.`,
    add: (_i, p) => ({ styles: ["stab"], melee: addToDice(p?.weapon?.damage ?? "1d4", 2) }) },
  { id: "muffler", slot: "muzzle", words: ["muffler", "silencer", "suppressor", "muffled", "quiet", "quieter"], verbs: ["muffle", "silence", "suppress", "quiet"],
    fits: (e) => isGun(e) && weaponTraits(weapon(e)!, e).loud && kind(e) !== "shotgun" && kind(e) !== "revolver", needs: [{ of: ["rag", "fabric_patch"], n: 2, say: "cloth" }, { of: ["scrap", "metal_plate"], say: "some metal" }],
    power: 3, skill: "mechanics", dc: 13, uses: 12,
    adj: "muffled", look: () => "a lumpy muffler on the end", done: (i) => `It's ugly, and it won't last, but ${i} should cough now instead of shouting.`,
    add: () => ({ quiet: true, accuracy: -1 }) },
  { id: "suppressor", slot: "muzzle", words: ["silencer", "suppressor", "silenced", "quiet", "quieter"], verbs: ["silence", "suppress", "screw", "thread", "quiet"],
    fits: shouts, needs: [{ of: ["silencer"], say: "a silencer", whole: true }], skill: "mechanics", dc: 5,
    adj: "silenced", look: (p) => `${p} on the end of the barrel`, done: (i, p) => `You thread ${p} onto ${i} until it seats.`,
    add: () => ({ quiet: true }) },
  { id: "stringsilencers", slot: "string", words: ["silencers", "silencer", "silenced", "string", "puffs", "quiet", "quieter"], verbs: ["silence", "quiet", "muffle"],
    fits: isBow, needs: [{ of: ["string_silencers"], say: "string silencers", whole: true }], dc: 5,
    adj: "silenced", look: () => "tufts of fur tied into the string", done: (i, p) => `You tie ${p} into the string of ${i}. It thumps now, where it used to sing.`,
    add: () => ({ quiet: true }) },
  { id: "sawnoff", slot: "barrel", words: ["sawn-off", "sawed-off", "shorter", "barrel"], verbs: ["saw", "saw off", "cut down", "shorten"],
    fits: (e) => kind(e) === "shotgun" && !already(e, /sawn|sawed/), needs: [], tool: { cap: "blade", q: 2 }, skill: "mechanics", dc: 9, forGood: true,
    adj: "sawn-off", look: () => "a barrel that ends sooner than it did", done: (i) => `It takes a long time and sets your teeth on edge, but the end of ${i} drops off and rings on the ground.`,
    add: (e) => ({ damage: 1, range: { close: 2, near: -1, far: -4 }, weight: -Math.round((e.item?.weight ?? 0) * 25) / 100, ready: 0.25 }) },
  { id: "magazine", slot: "magazine", words: ["magazine", "mag", "capacity", "rounds"], verbs: [],
    fits: (e) => (kind(e) === "pistol" || kind(e) === "rifle") && !!weaponTraits(weapon(e)!, e).magazine, needs: [{ of: ["metal_plate"], say: "a metal plate" }, { of: ["fasteners", "copper_coil"], say: "small fittings" }],
    tool: { cap: "repair" }, power: 3, skill: "mechanics", dc: 12, forGood: true,
    adj: "", look: () => "a magazine welded out of two", done: (i) => `You splice a longer magazine together for ${i}, and it feeds. Mostly to your surprise.`,
    add: () => ({ magazine: 4 }) },
  { id: "backing", slot: "limbs", words: ["backing", "backed", "limbs", "sinew"], verbs: ["back"],
    fits: isBow, needs: [{ of: ["leather_strip", "hide", "bone"], say: "hide or bone" }, { of: ["sewing_thread", "duct_tape", "bowstring_wax"], say: "something to bind it down" }], power: 1, dc: 11,
    adj: "backed", look: (p) => `limbs backed with ${p}`, done: (i, p) => `You lay ${p} along the back of ${i} and bind it down. It pulls harder now.`,
    add: () => ({ damage: 1 }) },
  { id: "sling", slot: "strap", words: ["strap", "sling", "lanyard"], verbs: ["strap", "sling"],
    fits: (e) => !!weapon(e) && weaponTraits(weapon(e)!, e).twoHanded && !e.attrs?.improvised, needs: [{ of: ["canvas_webbing", "leather_strip", "cord_length", "paracord", "rope", "fabric_patch", "pdx_bike_tube"], say: "a strap" }], dc: 5,
    adj: "", look: (p) => `a strap of ${p}`, done: (i, p) => `You rig a strap for ${i} from ${p}. It hangs where your hand can find it.`,
    add: () => ({ ready: 0.35 }) },

  // ----- Workshop weapon upgrades (fictional game effects) -----
  { id: "counterweight", slot: "haft", words: ["counterweight", "balanced pommel", "balance weight"],
    fits: (e) => edged(e) && !weaponTraits(weapon(e)!, e).twoHanded, needs: [{ of: ["fasteners", "brass_rivets"], say: "small metal weights" }, { of: ["leather_strip", "canvas_webbing"], say: "a retaining wrap" }], tool: { cap: "hammer" }, dc: 10,
    adj: "balanced", look: () => "a small counterweight at the pommel", done: (i) => `You fit a counterweight to ${i}. The balance feels steadier, though the added weight is noticeable.`,
    add: () => ({ accuracy: 1, parry: 0.04, ready: -0.05 }) },
  { id: "rivetedguard", slot: "guard", words: ["riveted guard", "basket guard", "rivetedguard"],
    fits: swung, needs: [{ of: ["metal_plate", "street_sign"], say: "a metal plate" }, { of: ["brass_rivets"], say: "brass rivets" }], tool: { cap: "hammer", q: 2 }, power: 1, dc: 12,
    adj: "basket-guarded", look: () => "a broad riveted hand guard", done: (i) => `You fit a broad guard to ${i}. It covers more of your hand, but makes the weapon slower to bring out.`,
    add: () => ({ parry: 0.14, ready: -0.1 }) },
  { id: "shaftcollar", slot: "brace", words: ["shaft collar", "reinforced collar", "shaftcollar"],
    fits: (e) => swung(e) && weaponTraits(weapon(e)!, e).twoHanded, needs: [{ of: ["metal_plate"], say: "a metal plate" }, { of: ["fasteners", "brass_rivets"], say: "small fasteners" }], tool: { cap: "hammer" }, power: 1, dc: 11,
    adj: "collared", look: () => "a reinforcing collar around the upper shaft", done: (i) => `You reinforce the shaft of ${i} with a metal collar. The joint is firmer, with some extra weight toward the head.`,
    add: (e) => ({ damage: 1, uses: Math.ceil((maxDurability(e) ?? 0) * 0.2), ready: -0.1 }) },
  { id: "lacedgrip", slot: "grip", words: ["laced grip", "cork grip", "lacedgrip"],
    fits: swung, needs: [{ of: ["canvas_webbing", "leather_strip"], say: "webbing or a leather strip" }, { of: ["cork_sheet"], say: "a cork sheet" }, { of: ["heavy_thread", "sewing_thread"], say: "thread" }], dc: 9,
    adj: "cork-gripped", look: () => "a cork-lined grip with a laced cover", done: (i) => `You lace a cover over the cork grip of ${i}. It gives a little under your fingers and stays firm when you turn the weapon.`,
    add: () => ({ accuracy: 1, parry: 0.05 }) },
  { id: "recoilpad", slot: "stock", words: ["recoil pad", "buttpad", "recoilpad"],
    fits: longGun, needs: [{ of: ["rubber_sheet", "pdx_bike_tube", "cork_sheet"], say: "rubber or cork padding" }, { of: ["canvas_webbing", "leather_strip"], say: "a retaining strap" }], dc: 8,
    adj: "", look: () => "a padded stock end", done: (i) => `You fit a pad to the stock of ${i}. It sits more comfortably against your shoulder.`,
    add: () => ({ range: { close: 1, near: 1 }, ready: -0.05 }) },
  { id: "cheekrest", slot: "stock", words: ["cheek rest", "cheekrest", "raised comb"],
    fits: (e) => longGun(e) || crossbow(e), needs: [{ of: ["felt_sheet", "cork_sheet"], say: "felt or cork" }, { of: ["leather_strip", "canvas_webbing"], say: "a retaining wrap" }], dc: 9,
    adj: "", look: () => "a raised cheek rest on the stock", done: (i) => `You fit a cheek rest to ${i}. Your eye settles into the same position each time you shoulder it.`,
    add: () => ({ range: { far: 2, close: -1 } }) },
  { id: "foregrip", slot: "rail", words: ["foregrip", "forward grip"],
    fits: longGun, needs: [{ of: ["wood_shaft", "plank"], say: "a wooden grip blank" }, { of: ["fasteners"], say: "fasteners" }], tool: { cap: "repair", q: 2 }, power: 1, skill: "mechanics", dc: 11,
    adj: "", look: () => "a short forward grip", done: (i) => `You fit a forward grip to ${i}. It gives your supporting hand a firmer hold when turning toward a close target.`,
    add: () => ({ range: { close: 2, far: -1 } }) },
  { id: "bipod", slot: "brace", words: ["bipod", "folding support"],
    fits: (e) => kind(e) === "rifle" || crossbow(e), needs: [{ of: ["pipe"], n: 2, say: "short lengths of pipe" }, { of: ["fasteners"], say: "fasteners" }], tool: { cap: "repair", q: 2 }, power: 2, skill: "mechanics", dc: 13,
    adj: "", look: () => "a folding support beneath the fore-end", done: (i) => `You fit a folding support to ${i}. It steadies longer shots, but the extra bulk gets in the way up close.`,
    add: () => ({ range: { far: 2, near: 1, close: -2 }, ready: -0.15 }) },
  { id: "adjustablesling", slot: "strap", words: ["adjustable sling", "quick sling", "adjustablesling"],
    fits: (e) => !!weapon(e) && weaponTraits(weapon(e)!, e).twoHanded && !e.attrs?.improvised, needs: [{ of: ["canvas_webbing"], say: "canvas webbing" }, { of: ["steel_buckle"], say: "a steel buckle" }, { of: ["heavy_thread", "sewing_thread"], say: "thread" }], dc: 10,
    adj: "", look: () => "an adjustable webbing sling", done: (i) => `You fit an adjustable sling to ${i} and shorten it until the weapon hangs within easy reach.`,
    add: () => ({ ready: 0.45 }) },
  { id: "arrowrest", slot: "rail", words: ["arrow rest", "arrowrest"],
    fits: handBow, needs: [{ of: ["bone", "cork_sheet"], say: "bone or cork for the rest" }, { of: ["heavy_thread", "sewing_thread"], say: "thread" }], power: 1, dc: 10,
    adj: "", look: () => "a small arrow rest above the grip", done: (i) => `You fit an arrow rest to ${i}. Each arrow now sits in a more consistent position.`,
    add: () => ({ range: { near: 1, far: 1 } }) },
  { id: "stringserving", slot: "string", words: ["string serving", "served string", "stringserving"],
    fits: handBow, needs: [{ of: ["heavy_thread", "sewing_thread"], say: "serving thread" }, { of: ["bowstring_wax"], say: "bowstring wax" }], power: 1, dc: 10,
    adj: "", look: () => "a protected serving around the bowstring's worn contact points", done: (i) => `You renew the string serving on ${i}. The contact points are protected from wear.`,
    add: (e) => ({ uses: Math.ceil((maxDurability(e) ?? 0) * 0.25) }) },
  { id: "boltguide", slot: "rail", words: ["bolt guide", "boltguide"],
    fits: crossbow, needs: [{ of: ["metal_plate"], say: "a metal plate" }, { of: ["fasteners"], say: "fasteners" }, { of: ["bowstring_wax"], say: "bowstring wax" }], tool: { cap: "repair", q: 2 }, power: 2, skill: "mechanics", dc: 12,
    adj: "", look: () => "a fitted bolt guide", done: (i) => `You fit a new bolt guide to ${i}. The bolts sit more consistently along the stock.`,
    add: () => ({ range: { near: 1, far: 2, close: -1 } }) },
  { id: "slingcradle", slot: "head", words: ["sling cradle", "shot pouch", "slingcradle"],
    fits: (e) => kind(e) === "sling", needs: [{ of: ["leather_strip", "hide"], say: "leather or hide" }, { of: ["heavy_thread", "sewing_thread"], say: "thread" }], dc: 8,
    adj: "", look: () => "a reinforced leather shot pouch", done: (i) => `You replace the shot pouch on ${i}. It holds the ammunition evenly instead of twisting around it.`,
    add: () => ({ accuracy: 1, range: { near: 1 } }) },

  // ----- Things you wear -----
  { id: "padding", slot: "lining", words: ["padding", "lining", "liner", "padded", "lined", "quilting", "warmer"], verbs: ["pad", "line", "quilt", "stuff", "insulate"],
    fits: (e) => garment(e) && !e.attrs?.serviceReinforced, needs: [{ of: CLOTH, n: 2, say: "cloth or hide" }, { of: ["sewing_thread", "heavy_thread", "leather_strip", "cord_length", "paracord"], say: "thread" }], dc: 8,
    adj: (p) => (p?.template === "hide" ? "fur-lined" : "padded"), look: (p) => `a lining of ${p}`, done: (i, p) => `You stitch ${p} into ${i}. Your fingers know about it by the end.`,
    add: (_e, p) => ({ insulation: p?.template === "hide" ? 1.5 : 1, resist: { blunt: 1 } }) },
  { id: "plates", slot: "shell", words: ["plates", "plate", "plating", "armor", "armour", "plated", "armored"], verbs: ["plate", "armor", "armour", "reinforce"],
    fits: covers, needs: [{ of: PLATE, n: 2, say: "metal plates" }, { of: ["brass_rivets", "leather_strip", "sewing_thread", "heavy_thread", "fasteners", "wire", "nails", "cord_length", "paracord", "duct_tape"], say: "something to fix them in with" }], power: 1, dc: 11,
    adj: "plated", look: (p) => `${p} fixed inside`, done: (i, p) => `You fix ${p} into ${i}. You sound like a kitchen, but you'd rather be hit now than before.`,
    add: () => ({ soak: 1, bulk: 1, resist: { slash: 1, pierce: 1 } }) },
  { id: "camouflage", slot: "finish", words: ["camouflage", "camo", "leaves", "branches", "netting"], verbs: ["camouflage", "disguise", "cover"],
    fits: (e) => garment(e) && ["outer", "head", undefined].includes(slotOf(e)), needs: [{ of: ["wild_greens", "reed_bundle", "tarp", "spray_paint"], say: "greenery, paint or netting" }], skill: "survival", dc: 8,
    adj: "camouflaged", look: (p) => `${p} worked into the outside`, done: (i, p) => `You work ${p} over ${i} until it stops looking like anything much.`,
    add: () => ({ stealth: 1 }) },
  { id: "waxed", slot: "finish", words: ["waterproofing", "waterproof", "waxed", "wax", "oiled"], verbs: ["waterproof", "wax", "oil"],
    fits: (e) => garment(e) && ["outer", "head", "feet"].includes(slotOf(e) ?? ""), needs: [{ of: ["bowstring_wax", "cooking_fat", "rubber_sheet", "tarp"], say: "wax, fat or something waterproof" }], dc: 6,
    adj: "waterproofed", look: () => "a proofed outside that sheds the wet", done: (i, p) => `You work ${p} into ${i}. Water will think twice.`,
    add: () => ({ insulation: 0.5 }) },
  { id: "soles", slot: "sole", words: ["soles", "sole", "soft", "quiet", "muffled"], verbs: ["muffle", "wrap", "sole", "quiet", "silence"],
    fits: (e) => slotOf(e) === "feet" && !e.attrs?.stealth, needs: [{ of: ["rag", "hide", "fabric_patch", "rubber_sheet", "pdx_bike_tube"], say: "something soft for the soles" }], dc: 6,
    adj: "muffled", look: (p) => `soles muffled with ${p}`, done: (i, p) => `You bind ${p} under ${i}. You take three steps and can't hear them.`,
    add: () => ({ stealth: 1 }) },
  { id: "pocket", slot: "pocket", words: ["pocket", "pockets", "pouch", "pouches", "loops"], verbs: [],
    fits: (e) => bag(e) || (garment(e) && ["outer", "torso", "legs", "chest"].includes(slotOf(e) ?? "")), needs: [{ of: ["fabric_patch", "canvas_panel", "rag", "hide"], say: "cloth" }, { of: ["sewing_thread", "heavy_thread", "leather_strip", "cord_length", "paracord"], say: "thread" }], dc: 7,
    adj: "", look: (p) => `extra pockets made from ${p}`, done: (i, p) => `You sew pockets onto ${i} from ${p}.`,
    add: (e) => (bag(e) ? { capacity: 3, carry: 1 } : { carry: 1 }) },
  { id: "frame", slot: "frame", words: ["frame", "stiffener", "framed", "stays"], verbs: ["frame", "stiffen", "brace"],
    fits: (e) => bag(e) && slotOf(e) === "back", needs: [{ of: ["pipe", "plank", "willow_rods", "firewood"], say: "something stiff for a frame" }, hold], dc: 8,
    adj: "framed", look: (p) => `a frame made from ${p}`, done: (i, p) => `You build a frame for ${i} out of ${p}. The weight moves to your hips, where it belongs.`,
    add: () => ({ carry: 4 }) },

  { id: "quiltedliner", slot: "lining", words: ["quilted liner", "quiltedliner"],
    fits: (e) => garment(e) && ["outer", "torso", undefined].includes(slotOf(e)) && !e.attrs?.serviceReinforced,
    needs: [{ of: ["felt_sheet"], n: 2, say: "felt sheets" }, { of: ["canvas_panel", "fabric_patch"], say: "cloth" }, { of: ["heavy_thread", "sewing_thread"], say: "thread" }], power: 1, dc: 10,
    adj: "quilt-lined", look: () => "a thick quilted liner", done: i => `You sew a quilted liner into ${i}. It is warmer and cushions blows, though the extra layers feel bulky.`,
    add: () => ({ insulation: 1.5, resist: { blunt: 1 }, bulk: 1 }) },
  { id: "leatherpanels", slot: "shell", words: ["leather panels", "leatherpanels"],
    fits: covers, needs: [{ of: ["hide", "leather_strip"], n: 2, say: "pieces of leather or hide" }, { of: ["heavy_thread", "sewing_thread"], say: "thread" }], dc: 10,
    adj: "leather-paneled", look: () => "overlapping leather panels", done: i => `You secure leather panels over the exposed sections of ${i}. They offer a little more protection from cuts.`,
    add: () => ({ resist: { slash: 1 } }) },
  { id: "jointpadding", slot: "shell", words: ["joint padding", "jointpadding"],
    fits: e => garment(e) && ["outer", "legs", "knees", "elbows"].includes(slotOf(e) ?? ""),
    needs: [{ of: ["cork_sheet", "rubber_sheet"], say: "cork or rubber padding" }, { of: ["felt_sheet"], say: "felt" }, { of: ["canvas_webbing", "leather_strip"], say: "straps" }], dc: 9,
    adj: "joint-padded", look: () => "cushioned pads over the joints", done: i => `You fit cushioned joint pads to ${i}. They soften knocks, but make bending a little awkward.`,
    add: () => ({ resist: { blunt: 2 }, bulk: 1 }) },
  { id: "reinforcedseams", slot: "seams", words: ["reinforced seams", "reinforcedseams"],
    fits: e => (garment(e) || bag(e)) && !!maxDurability(e) && e.armor?.kind !== "hard" && !/helmet|goggles/.test(words(e)),
    needs: [{ of: ["canvas_webbing", "leather_strip"], say: "reinforcing strips" }, { of: ["heavy_thread"], say: "heavy thread" }], dc: 9,
    adj: "", look: () => "reinforced seams and strap joins", done: i => `You reinforce the seams and strap joins on ${i}, covering the places that take the most strain.`,
    add: e => ({ uses: Math.ceil((maxDurability(e) ?? 0) * 0.25) }) },
  { id: "stormflap", slot: "closure", words: ["storm flap", "stormflap"],
    fits: e => garment(e) && ["outer", "torso"].includes(slotOf(e) ?? ""),
    needs: [{ of: ["canvas_panel", "fabric_patch"], say: "a cloth panel" }, { of: ["wooden_toggle"], say: "a toggle" }, { of: ["heavy_thread", "sewing_thread"], say: "thread" }], dc: 8,
    adj: "", look: () => "a cloth flap over the front fastening", done: i => `You add a flap over the front of ${i} and fasten it with a toggle. It closes the gap where the wind used to get in.`,
    add: () => ({ insulation: 0.5 }) },
  { id: "utilityloops", slot: "pocket", words: ["utility loops", "utilityloops"],
    fits: e => bag(e) || garment(e) && ["outer", "torso", "legs", undefined].includes(slotOf(e)),
    needs: [{ of: ["canvas_webbing"], say: "canvas webbing" }, { of: ["steel_buckle"], say: "a buckle" }, { of: ["heavy_thread", "sewing_thread"], say: "thread" }], dc: 9,
    adj: "", look: () => "buckled loops for small supplies", done: i => `You sew buckled loops onto ${i}. They leave a few more places to carry small supplies.`,
    add: e => bag(e) ? { capacity: 2, carry: 2 } : { carry: 2 } },
  { id: "shieldrim", slot: "shell", words: ["shield rim", "shieldrim"],
    fits: e => slotOf(e) === "shield", needs: [{ of: ["metal_plate"], n: 2, say: "metal plates" }, { of: ["fasteners", "brass_rivets"], say: "fasteners" }], tool: { cap: "hammer", q: 2 }, power: 2, dc: 12,
    adj: "rim-reinforced", look: () => "reinforcement around the shield rim", done: i => `You reinforce the rim of ${i}. The edge feels sturdier, but the shield is more cumbersome.`,
    add: e => ({ uses: Math.ceil((maxDurability(e) ?? 0) * 0.25), resist: { blunt: 1, slash: 1 }, bulk: 1 }) },
  { id: "helmetliner", slot: "lining", words: ["helmet liner", "helmetliner"],
    fits: e => slotOf(e) === "head" && !!e.armor && /helmet/.test(words(e)),
    needs: [{ of: ["cork_sheet", "felt_sheet"], say: "cork or felt padding" }, { of: ["fabric_patch"], say: "a cloth cover" }, { of: ["heavy_thread", "sewing_thread"], say: "thread" }], dc: 9,
    adj: "cushion-lined", look: () => "a fitted cushion liner inside the helmet", done: i => `You replace the thin liner inside ${i} with a fitted cushion. The hard edges no longer rest against your head.`,
    add: () => ({ resist: { blunt: 1 }, insulation: 0.5 }) },

  // ----- Field adaptations: existing slots keep these choices mutually exclusive. -----
  { id: "wristloop", slot: "strap", words: ["wrist loop", "wrist strap", "wristloop"],
    fits: e => (swung(e) && !weaponTraits(weapon(e)!, e).twoHanded) || ["pistol", "revolver"].includes(kind(e) ?? ""),
    needs: [{ of: ["canvas_webbing", "leather_strip", "cord_length"], say: "a short strap" }, { of: ["heavy_thread", "sewing_thread"], say: "thread" }], dc: 7,
    adj: "", look: () => "a short wrist loop at the grip", done: i => `You fit a wrist loop to ${i}. It leaves the grip easy to find at your side.`,
    add: () => ({ ready: 0.2 }) },
  { id: "bowstabilizer", slot: "brace", words: ["bow stabilizer", "stabilizer", "bowstabilizer"],
    fits: handBow, needs: [{ of: ["wood_shaft"], say: "a straight wooden shaft" }, { of: ["rubber_sheet", "cork_sheet"], say: "cushioning" }, { of: ["fasteners"], say: "fasteners" }], tool: { cap: "repair" }, power: 1, dc: 11,
    adj: "", look: () => "a short stabilizer projecting below the grip", done: i => `You fit a stabilizer to ${i}. It settles more steadily on distant targets, but the extra length is awkward up close.`,
    add: () => ({ range: { far: 2, close: -1 }, ready: -0.1 }) },
  { id: "packhipbelt", slot: "strap", words: ["padded hip belt", "hip belt", "packhipbelt"],
    fits: e => bag(e) && slotOf(e) === "back", needs: [{ of: ["canvas_webbing"], n: 2, say: "lengths of webbing" }, { of: ["felt_sheet"], say: "felt padding" }, { of: ["steel_buckle"], say: "a buckle" }, { of: ["heavy_thread"], say: "heavy thread" }], power: 1, dc: 10,
    adj: "", look: () => "a broad padded hip belt", done: i => `You fit a broader padded hip belt to ${i}. The load rests more comfortably across your hips.`,
    add: () => ({ carry: 3 }) },
  { id: "shoulderpads", slot: "strap", words: ["shoulder pads", "padded straps", "shoulderpads"],
    fits: e => bag(e) && ["back", "shoulder"].includes(slotOf(e) ?? ""), needs: [{ of: ["felt_sheet", "cork_sheet"], say: "padding" }, { of: ["fabric_patch", "canvas_panel"], say: "a cloth cover" }, { of: ["sewing_thread", "heavy_thread"], say: "thread" }], dc: 7,
    adj: "", look: () => "soft sleeves around the shoulder straps", done: i => `You pad the straps of ${i}. They spread the load instead of digging into your shoulders.`,
    add: () => ({ carry: 2 }) },
  { id: "sidepouches", slot: "pocket", words: ["side pouches", "side pockets", "sidepouches"],
    fits: bag, needs: [{ of: ["canvas_panel"], n: 2, say: "canvas panels" }, { of: ["canvas_webbing"], say: "webbing" }, { of: ["wooden_toggle", "steel_buckle"], n: 2, say: "fastenings" }, { of: ["heavy_thread"], say: "heavy thread" }], power: 1, dc: 11,
    adj: "", look: () => "a pair of roomy side pouches", done: i => `You add side pouches to ${i}. There is room for more supplies, though the bag takes up more space against your side.`,
    add: () => ({ capacity: 6, carry: 1 }) },
  { id: "compressionstraps", slot: "closure", words: ["compression straps", "compressionstraps"],
    fits: e => bag(e) && slotOf(e) === "back" && e.container!.capacity >= 8,
    needs: [{ of: ["canvas_webbing"], n: 2, say: "webbing straps" }, { of: ["steel_buckle"], n: 2, say: "buckles" }, { of: ["heavy_thread"], say: "heavy thread" }], dc: 9,
    adj: "", look: () => "compression straps cinching the load close", done: i => `You add compression straps to ${i}. The tighter load is easier to carry, at the cost of a little packing space.`,
    add: () => ({ carry: 2, capacity: -2 }) },
  { id: "feltcollar", slot: "lining", words: ["felt collar", "warm collar", "feltcollar"],
    fits: e => garment(e) && ["outer", "torso"].includes(slotOf(e) ?? "") && e.armor?.kind !== "hard",
    needs: [{ of: ["felt_sheet"], say: "felt" }, { of: ["fabric_patch"], say: "a cloth cover" }, { of: ["sewing_thread", "heavy_thread"], say: "thread" }], dc: 6,
    adj: "", look: () => "a soft felt collar inside the neckline", done: i => `You sew a felt collar into ${i}. It closes the cold gap around your neck without adding a full liner.`,
    add: () => ({ insulation: 0.75 }) },
  { id: "bootinsoles", slot: "lining", words: ["felt insoles", "insoles", "bootinsoles"],
    fits: e => slotOf(e) === "feet" && /boot|shoe/.test(words(e)), needs: [{ of: ["felt_sheet"], say: "felt" }, { of: ["cork_sheet"], say: "cork" }], dc: 6,
    adj: "", look: () => "felt insoles backed with cork", done: i => `You fit felt insoles inside ${i}. There is another layer between your feet and the cold ground.`,
    add: () => ({ insulation: 0.5 }) },
  { id: "toecaps", slot: "shell", words: ["toe caps", "toe guards", "toecaps"],
    fits: e => slotOf(e) === "feet" && /boot/.test(words(e)), needs: [{ of: ["metal_plate"], say: "a metal plate" }, { of: ["leather_strip"], say: "leather straps" }, { of: ["brass_rivets", "fasteners"], say: "fasteners" }], tool: { cap: "hammer" }, dc: 10,
    adj: "toe-guarded", look: () => "metal guards over the toes", done: i => `You secure toe guards to ${i}. They offer more protection from knocks, but make the boots clumsier.`,
    add: () => ({ resist: { blunt: 2 }, bulk: 1 }) },
  { id: "reinforcedpalms", slot: "shell", words: ["reinforced palms", "palm patches", "reinforcedpalms"],
    fits: e => slotOf(e) === "hands" && /glove|mitten/.test(words(e)) && e.armor?.kind !== "hard",
    needs: [{ of: ["leather_strip", "hide"], say: "leather or hide" }, { of: ["heavy_thread"], say: "heavy thread" }], dc: 8,
    adj: "", look: () => "overlapping leather patches across the palms", done: i => `You reinforce the palms of ${i}. The extra leather offers a little protection from cuts.`,
    add: () => ({ resist: { slash: 1 } }) },
  { id: "quietfastenings", slot: "closure", words: ["quiet fastenings", "buckle wraps", "quietfastenings"],
    fits: e => bag(e) || garment(e) && ["outer", "torso", "legs"].includes(slotOf(e) ?? ""),
    needs: [{ of: ["felt_sheet", "fabric_patch"], say: "soft cloth" }, { of: ["sewing_thread", "heavy_thread"], say: "thread" }], dc: 7,
    adj: "", look: () => "cloth sleeves keeping the fastenings from rattling", done: i => `You cover the loose fastenings on ${i}. Their little clicks disappear when you move.`,
    add: () => ({ stealth: 1 }) },
  { id: "shieldfacing", slot: "shell", words: ["leather shield facing", "shield facing", "shieldfacing"],
    fits: e => slotOf(e) === "shield", needs: [{ of: ["hide"], n: 2, say: "pieces of hide" }, { of: ["brass_rivets", "fasteners"], say: "fasteners" }], tool: { cap: "hammer" }, dc: 10,
    adj: "hide-faced", look: () => "a thick hide facing over the shield", done: i => `You cover ${i} with a thick hide facing. It offers more protection against cuts, with a little extra bulk.`,
    add: () => ({ resist: { slash: 2 }, bulk: 1 }) },

  // Rail hardware is specific to the actual item, including saved per-instance overrides.
  { id: "railforegrip", slot: "rail", mount: "underbarrel", words: ["rail foregrip", "rail-mounted foregrip", "railforegrip"],
    fits: e => longGun(e) && hasRail(e, "underbarrel"), needs: [{ of: ["rail_foregrip"], say: "a rail-mounted foregrip", whole: true }], dc: 5,
    adj: "", look: () => "a foregrip clamped to the accessory rail", done: i => `You fit a foregrip to the rail on ${i}. Your supporting hand settles naturally behind it.`,
    add: () => ({ range: { close: 2, near: 1, far: -1 } }) },
  { id: "railbipod", slot: "rail", mount: "underbarrel", words: ["rail bipod", "folding rail bipod", "railbipod"],
    fits: e => longGun(e) && hasRail(e, "underbarrel"), needs: [{ of: ["rail_bipod"], say: "a folding rail bipod", whole: true }], dc: 5,
    adj: "", look: () => "a folding bipod clamped beneath the fore-end", done: i => `You fit a folding bipod to ${i}. It steadies distant shots, though the legs still get in the way up close.`,
    add: () => ({ range: { far: 3, near: 1, close: -2 }, ready: -0.05 }) },
  { id: "raillight", slot: "rail", mount: "underbarrel", words: ["rail light", "rail flashlight", "raillight"],
    fits: e => isGun(e) && hasRail(e, "underbarrel") && !e.lamp && !can(e, "light"),
    needs: [{ of: e => !e.weapon && !e.armor && (e.lamp ? !e.lamp.flame && (e.item?.weight ?? 9) < 0.5 : e.template === "flashlight"), say: "a small flashlight", whole: true }, { of: ["rail_light_mount"], say: "a rail flashlight mount", whole: true }], dc: 5,
    adj: "", look: p => `${p} held in a rail clamp`, done: (i, p) => `You secure ${p} in the rail mount on ${i}. The switch remains within reach.`,
    add: (_i, p) => p?.lamp ? {} : { tags: ["light:3"] } },
  { id: "railoptic", slot: "sight", mount: "top", words: ["rail optic", "rail sight", "railoptic"],
    fits: e => longGun(e) && hasRail(e, "top"), needs: [{ of: e => !!sightOf(e), say: "a scope or sight", whole: true }], skill: "mechanics", dc: 5,
    adj: p => sightOf(p)?.adj ?? "scoped", look: p => `${p} secured to the top rail`, done: (i, p) => `You secure ${p} to the top rail of ${i}. It sits neatly in line with the stock.`,
    add: (_i, p) => ({ ...sighted(p), ready: 0.1 }) },

  // Color is permanent but can be covered with a new finish. It never changes combat stats.
  ...PAINT_COLORS.map((color): Mod => ({ id: `paint_${color}`, slot: "color", words: [`${color} paint`],
    fits: paintable, needs: [{ of: [paintMaterial(color)], say: `${color} paint` }], dc: 1, forGood: true,
    adj: `${color}-painted`, look: () => `a ${color} painted finish`, done: i => `You paint ${i} ${color}. The new finish covers the old color.`, add: () => ({}) })),
  ...DYE_COLORS.map((color): Mod => ({ id: `dye_${color}`, slot: "color", words: [`${color} dye`, `${color} fabric dye`],
    fits: fabric, needs: [{ of: [dyeMaterial(color)], say: `${color} fabric dye` }], dc: 1, forGood: true,
    adj: `${color}-dyed`, look: () => `fabric dyed ${color}`, done: i => `You work the ${color} dye into ${i}. The fabric takes on its new color.`, add: () => ({}) })),

  // ----- Anything that wears out -----
  { id: "brace", slot: "brace", words: ["brace", "braces", "bracing", "reinforcement", "splint", "stronger", "tougher", "reinforced"], verbs: ["reinforce", "brace", "strengthen", "toughen", "splint", "bind"],
    fits: (e) => !!maxDurability(e) && !e.portions && !e.attrs?.refillWith && !!(e.weapon || e.armor || can(e, "dig") || can(e, "pry") || can(e, "hammer") || can(e, "blade")),
    needs: [{ of: ["wire", "metal_plate", "duct_tape", "leather_strip", "fasteners"], say: "wire, metal, tape or leather" }], dc: 7,
    adj: "reinforced", look: (p) => `the weak spots bound with ${p}`, done: (i, p) => `You find where ${i} means to break, and bind it with ${p} before it can.`,
    add: (e) => ({ uses: Math.ceil((maxDurability(e) ?? 0) * 0.35) }) },
  { id: "trim", slot: "trim", words: ["decoration", "decorations", "charm", "trimmings", "trim", "tassel", "paint", "colours", "colors"], verbs: ["decorate", "trim", "paint", "adorn", "personalise", "personalize"],
    fits: (e) => !!(e.weapon || e.armor || e.wearable || e.container || can(e, "music")), needs: [{ of: (e) => ["feather", "bone", "spray_paint", "marker", "copper_coil", "fabric_patch", "glass_shard", "paper", "led_module", "pdx_record", "pdx_vacuum_tube", "fish_hook", "cork_float", "wooden_toggle", "steel_buckle", "brass_rivets"].includes(e.template ?? "") || (e.attrs?.crafted as { archetype?: string } | undefined)?.archetype === "trinket", say: "something to decorate it with" }], dc: 1,
    adj: "", look: (p) => `${p} for decoration`, done: (i, p) => `You dress up ${i} with ${p}. It's nobody's but yours now.`,
    add: () => ({ value: 2 }) },
];

// ---------- What's on a thing ----------

export function modsOf(e: Entity | undefined): Fitted[] {
  return (e?.attrs?.mods as Fitted[] | undefined) ?? [];
}

/** Catalog rules also cover older saves; custom permanent changes keep their saved flag. */
function permanent(m: Fitted): boolean {
  return !!m.forGood || !!MODS.find(row => row.id === m.id)?.forGood;
}

/** What a thing's changes add up to, for what weapons and armor have no field for. */
export function modSum(e: Entity | undefined, key: "bleed" | "stun" | "parry" | "poison" | "ready" | "reach"): number {
  return modsOf(e).reduce((n, m) => n + (m.add[key] ?? 0), 0);
}

/** Quiet enough to shoot from hiding and stay there: a silencer, a muffler, or tufts on a bowstring. */
export function silenced(e: Entity | undefined): boolean {
  return modsOf(e).some((m) => m.add.quiet);
}

/** Damage up close from something that otherwise shoots (a bayonet). */
export function meleeOf(e: Entity | undefined): string | undefined {
  return modsOf(e).find((m) => m.add.melee)?.add.melee;
}

/** One thing a change does, and whether you'd want it. */
export interface Effect { text: string; tone?: "good" | "bad" }
export interface ModView { icon: string; label: string; effects: Effect[]; note?: string }

const signed = (n: number) => `${n > 0 ? "+" : ""}${n}`;
/** "hits harder" in the numbers the rest of the game shows. */
function effectsOf(a: Added, light = false): Effect[] {
  const bits: Effect[] = [];
  const say = (text: string, tone?: Effect["tone"]) => { bits.push({ text, tone }); };
  const num = (n: number | undefined, label: string) => { if (n) say(`${signed(n)} ${label}`, n > 0 ? "good" : "bad"); };
  num(a.damage, "damage"); num(a.accuracy, "to hit"); num(a.soak, "protection"); num(a.bulk && -a.bulk, "dodging");
  for (const [k, v] of Object.entries(a.resist ?? {})) num(v, `against ${{ slash: "cuts", pierce: "stabs", blunt: "blows", ballistic: "bullets" }[k]}`);
  num(a.range?.far, "at long range"); num(a.range?.near, "at middling range"); num(a.range?.close, "up close");
  if (a.reach) say(`${Math.round(a.reach * 100)}% more range`, "good");
  if (a.bleed) say("draws blood", "good"); if (a.stun) say("staggers", "good"); if (a.poison) say("poisons", "good");
  if (a.parry) say("parries better", "good"); if (a.melee) say(`stabs for ${a.melee}`, "good"); if (a.quiet) say("quiet", "good");
  if (a.ready) say(a.ready > 0 ? "quicker to ready" : "slower to ready", a.ready > 0 ? "good" : "bad"); if (a.twoHanded) say("two-handed");
  num(a.insulation, "insulation"); num(a.warmth, "warmth"); num(a.stealth, "stealth"); num(a.capacity, "space"); num(a.carry, "carry"); num(a.magazine, "rounds");
  if (light) say("gives light", "good");
  if (a.uses) say("lasts longer", "good");
  for (const x of a.tags ?? []) say(x.split(":")[0]!, "good");
  return bits;
}
const effectWords = (a: Added, light = false): string => effectsOf(a, light).map((x) => x.text).join(", ");

/** The picture for a change: whole things show as themselves, the rest by where they go. */
const SLOT_ICONS: Record<Slot, string> = {
  head: "nail", grip: "glove", edge: "whetstone", coating: "drop", haft: "log", guard: "shield", brace: "spool", sight: "scope", rail: "sight", muzzle: "silencer", barrel: "cutters",
  stock: "cloth", string: "bow", strap: "belt", magazine: "ammo", limbs: "bow", lining: "cloth", shell: "plate", finish: "leaf", sole: "boot", pocket: "pouch", frame: "toolbox",
  seams: "needle", closure: "pin", color: "spray", trim: "star", odd: "gear",
};
/** What's been done to a thing, for a list or a row of icons. */
export function modViews(e: Entity): ModView[] {
  return modsOf(e).map((m) => ({
    icon: m.parts?.[0] ? wareIcon(m.parts[0].template, m.parts[0]) : SLOT_ICONS[m.slot] ?? "gear", label: capitalize(m.look),
    effects: effectsOf(m.add, m.parts?.some((p) => p.lamp)), note: permanent(m) ? "permanent" : m.left !== undefined ? `good for ${m.left} more` : undefined,
  }));
}

/** For 'look': what's been done to it. */
export function modLines(e: Entity): string[] {
  const was = e.attrs?.was as string | undefined;
  return [...mountingLines(e), ...(was ? [`It started out as ${was}.`] : []), ...modsOf(e).map((m) => { const w = effectWords(m.add, m.parts?.some((p) => p.lamp)); return `${capitalize(m.look)}${w ? ` (${w})` : ""}${permanent(m) ? " — permanent" : m.left !== undefined ? `, good for ${m.left} more` : ""}.`; })];
}

// ---------- Putting on and taking off ----------

const round = (n: number) => Math.round(n * 1000) / 1000;

/** Pockets don't make a coat a bag, nor a light a rifle a lamp. */
function keepKind(e: Entity, m: Fitted, by: 1 | -1): void {
  const at = e.attrs!;
  if (by > 0 && !at.category) { at.category = wareKind(e.template, e); (m.made ??= []).push("category"); }
  if (by < 0 && m.made?.includes("category") && !modsOf(e).some((x) => x !== m && (x.add.carry || x.parts?.some((p) => p.lamp)))) delete at.category;
}

/** Add (1) or take away (-1) what a change does. */
function shift(e: Entity, m: Fitted, by: 1 | -1): void {
  const a = m.add, at = (e.attrs ??= {});
  if (e.weapon && e.template) e.weapon = { ...tpl(e)?.weapon, ...e.weapon };
  if (e.weapon) {
    if (a.damage) e.weapon.damage = addToDice(e.weapon.damage, by * a.damage);
    if (a.accuracy) e.weapon.accuracy = (e.weapon.accuracy ?? 0) + by * a.accuracy;
    if (a.magazine) e.weapon.magazine = (weaponTraits(e.weapon, e).magazine ?? 0) + by * a.magazine;
    if (a.quiet) { if (by > 0) e.weapon.loud = false; else delete e.weapon.loud; }
    if (a.twoHanded) { if (by > 0) e.weapon.twoHanded = true; else e.weapon.twoHanded = false; }
    if (a.range) {
      const now = (e.weapon.rangeMods = { ...weaponTraits(e.weapon, e).profile });
      for (const [b, n] of Object.entries(a.range) as [Band, number][]) if (now[b] !== undefined) now[b] = now[b]! + by * n;
    }
    if (a.styles?.length) {
      const had = e.weapon.styles ?? [e.weapon.ranged ? "shoot" : "bash"];
      // Only what it couldn't do already comes off again.
      if (by > 0) a.styles = a.styles.filter((x) => !had.includes(x));
      e.weapon.styles = by > 0 ? [...had, ...a.styles] : had.filter((x) => !a.styles!.includes(x));
    }
  }
  if (a.soak || a.bulk || a.resist) {
    if (!e.armor && by > 0) { e.armor = { soak: 0, kind: "soft" }; (m.made ??= []).push("armor"); }
    if (e.armor) {
      const armor: Armor = (e.armor = { ...tpl(e)?.armor, ...e.armor });
      armor.soak += by * (a.soak ?? 0);
      if (a.bulk) armor.bulk = (armor.bulk ?? 0) + by * a.bulk;
      for (const [k, n] of Object.entries(a.resist ?? {}) as [DamageType, number][]) armor.resist = { ...armor.resist, [k]: (armor.resist?.[k] ?? 0) + by * n };
      if (by < 0 && m.made?.includes("armor") && !modsOf(e).some((x) => x !== m && (x.add.soak || x.add.resist))) delete e.armor;
    }
  }
  for (const k of ["insulation", "warmth", "stealth"] as const) if (a[k]) { at[k] = round(Number(at[k] ?? 0) + by * a[k]!); if (!at[k]) delete at[k]; }
  if (a.uses) at.extraUses = Number(at.extraUses ?? 0) + by * a.uses;
  if (a.capacity && e.container) e.container = { ...e.container, capacity: e.container.capacity + by * a.capacity };
  if (a.carry && e.wearable) {
    if (!e.container) keepKind(e, m, by);
    e.wearable = { ...e.wearable, carry: e.wearable.carry + by * a.carry };
  }
  if (a.tags?.length) {
    const had = (at.tags as string[] | undefined) ?? [];
    at.tags = by > 0 ? [...had, ...a.tags] : had.filter((x) => !a.tags!.includes(x));
  }
  if (e.item) {
    e.item = { ...e.item, weight: Math.max(0.01, round(e.item.weight + by * (a.weight ?? 0))), value: Math.max(0, round(e.item.value + by * (a.value ?? 0))) };
  }
  // A light keeps its own charge, whatever it's strapped to.
  const lit = m.parts?.find((p) => p.lamp);
  if (lit) keepKind(e, m, by);
  if (lit && by > 0) e.lamp = lit.lamp as Lamp;
  else if (lit) { lit.lamp = e.lamp; delete e.lamp; }
}

/** "a baseball bat" becomes "a green baseball bat". Colour is all that shows in a name; the rest is listed when you look. Proper names are left alone. */
export function recolor(e: Entity): void {
  const at = (e.attrs ??= {});
  const color = modsOf(e).find((m) => m.slot === "color")?.adj?.replace(/-(?:painted|dyed)$/, "");
  const plain = (at.plainName as string | undefined) ?? plainName(e);
  if (!/^(?:a|an|some) /i.test(plain)) return;
  if (!color) { if (at.plainName) setPlain(e, plain); delete at.plainName; return; }
  at.plainName = plain;
  const [, , of = "", rest = ""] = /^(an?|some) ((?:pair|length|coil) of )?(.*)$/i.exec(plain) ?? [];
  const name = `${of}${color} ${rest.replace(/^(?:(?:black|white|red|blue|green|yellow|orange|brown|purple|olive|tan|gr[ae]y)\s+)+/i, "")}`;
  setPlain(e, `${/^some/i.test(plain) ? "some" : /^[aeiou]/i.test(name) ? "an" : "a"} ${name}`);
}

function put(e: Entity, m: Fitted): void {
  const at = (e.attrs ??= {});
  at.mods = [...modsOf(e), m];
  shift(e, m, 1);
  if (m.adj && !e.keywords.includes(m.adj)) e.keywords = [...e.keywords, m.adj];
  recolor(e);
}

function off(e: Entity, m: Fitted): void {
  shift(e, m, -1);
  const left = modsOf(e).filter((x) => x !== m);
  if (left.length) e.attrs!.mods = left; else delete e.attrs!.mods;
  if (m.adj) e.keywords = e.keywords.filter((k) => k !== m.adj);
  recolor(e);
}

/** Work on the thing itself, under whatever's been added to it: its grade, its name, its own numbers. */
export function underMods(e: Entity, work: () => void): void {
  const on = modsOf(e);
  for (const m of [...on].reverse()) off(e, m);
  work();
  for (const m of on) { delete m.made; put(e, m); }
}

/** Hand back what went on whole, and a bit of what didn't. */
function giveBack(s: AreaState, me: Entity, m: Fitted, now: number): string[] {
  const back: string[] = [];
  for (const p of m.parts ?? []) {
    const { id: _id, loc: _loc, updatedAt: _at, ...rest } = p;
    const e = s.spawn(p.template!, { in: me.id }, now, rest);
    back.push(e.name);
  }
  if (m.from && TEMPLATES[m.from]) back.push(s.give(me, m.from, now).name);
  return back;
}

/** A blow or a shot: coatings wear off, and what was only half fixed on shakes loose. */
export function spendMods(s: AreaState, me: Entity, item: Entity | undefined, out: Out, shot = false): void {
  if (!item || !s.get(item.id)) return;
  for (const m of modsOf(item)) {
    if (permanent(m) || m.left === undefined || !!m.add.quiet !== shot) continue;
    m.left--;
    s.touch(item!);
    if (m.left > 0) continue;
    off(item!, m);
    out.to(me.id, mk("warn", m.id === "poison" ? `The last of the poison is gone from ${the(item!)}.` : `${capitalize(m.look)}: not any more. It comes away from ${the(item!)}.`));
    giveBack(s, me, { ...m, from: undefined }, s.now);
  }
}

/** It broke: the scope, the light or the knife that was on it is still good. */
export function salvageMods(s: AreaState, me: Entity, item: Entity, out: Out): void {
  const kept = modsOf(item).filter((m) => !permanent(m) && m.parts?.length).reverse().flatMap((m) => { off(item, m); return giveBack(s, me, { ...m, from: undefined }, s.now); });
  if (kept.length) out.to(me.id, `You save ${kept.join(" and ")} from what's left of it.`);
}

// ---------- Working out what they mean ----------

/** Things you can change: one at a time, in your hands or your bags. */
export const changeable = (e: Entity) => e.kind === "item" && !e.fixed && !!e.item && (e.item.qty ?? 1) === 1 && !e.food && !e.medicine && !e.portions
  && !!(e.weapon || e.armor || e.wearable || e.container || e.lamp || e.radio || maxDurability(e) || can(e, "music"));
const meets = (need: Need, e: Entity) => (typeof need.of === "function" ? need.of(e) : need.of.includes(e.template ?? ""));
/** What could go into something: not in use, and not full of other things. */
export const freeParts = (s: AreaState, me: Entity, item?: Entity) => {
  const eq = Object.values({ ...me.equipment, gear: undefined });
  return atHand(s, me).filter((e) => e.kind === "item" && e.id !== item?.id && !eq.includes(e.id) && !Object.values(me.equipment?.gear ?? {}).includes(e.id) && !s.contents(e.id).length);
};
const count = (items: Entity[], id: string | undefined) => items.filter((e) => e.template === id).reduce((n, e) => n + (e.item?.qty ?? 1), 0);

/** The things a need would use, from what's there: the one asked for if any, else the cheapest. */
function choose(need: Need, items: Entity[], wanted?: Entity): Entity | undefined {
  const n = need.n ?? 1;
  const fit = items.filter((e) => meets(need, e) && (need.whole ? (e.item?.qty ?? 1) === 1 : count(items, e.template) >= n));
  if (wanted) return fit.find((e) => e.id === wanted.id);
  const order = Array.isArray(need.of) ? need.of : [];
  return fit.sort((a, b) => Number(!!need.whole) * ((a.item?.value ?? 0) - (b.item?.value ?? 0)) || order.indexOf(a.template!) - order.indexOf(b.template!))[0];
}

interface Plan { mod: Mod; part?: Entity; rest: Entity[]; tool?: Entity; missing: string[] }

function planFor(s: AreaState, me: Entity, item: Entity, mod: Mod, wanted?: Entity): Plan {
  let items = freeParts(s, me, item);
  const missing: string[] = [], chosen: Entity[] = [];
  mod.needs.forEach((need, i) => {
    const e = choose(need, items, i === 0 ? wanted : undefined);
    if (!e) return void missing.push(`${(need.n ?? 1) > 1 ? `${need.n} of ` : ""}${need.say}`);
    chosen.push(e);
    // One thread can't be two things at once.
    const left = (e.item?.qty ?? 1) - (need.n ?? 1);
    if (need.whole || left < 1) items = items.filter((x) => x.id !== e.id);
  });
  let tool: Entity | undefined;
  if (mod.tool) {
    tool = allWith(items.concat(s.get(me.equipment?.weapon) ?? []).filter((e) => !chosen.includes(e) && e.id !== item.id), mod.tool.cap).find((e) => qualityOf(e, mod.tool!.cap) >= (mod.tool!.q ?? 1));
    if (!tool) missing.push({ hammer: "something to hammer with", sharpen: "a file or a whetstone", blade: "a proper saw or blade", repair: "repair tools" }[mod.tool.cap as string] ?? mod.tool.cap);
  }
  return { mod, part: mod.needs.length ? chosen[0] : undefined, rest: chosen.slice(1), tool, missing };
}

const room = (s: AreaState, me: Entity, item: Entity) =>
  modsOf(item).filter((m) => !cosmetic(m)).length < MOD_RULES.most + Number(skillPower(s, me, "crafting") >= MOD_RULES.oneMoreAt);

/** Why this can't go on, before any question of parts. */
function problem(s: AreaState, me: Entity, item: Entity, mod: Mod): string | undefined {
  const there = modsOf(item).find((m) => m.slot === mod.slot);
  if (there && (mod.slot !== "color" || there.id === mod.id)) return there.id === mod.id ? `${capitalize(the(item))} already has that: ${there.look}.` : `The ${modPlace(item, mod)} of ${the(item)} already has ${there.look}. ${permanent(there) ? "That change is permanent." : "Remove it first to fit this upgrade."}`;
  if (!cosmetic(mod) && !room(s, me, item)) return `There's hardly any of ${the(item)} left under all that. ${modsOf(item).some(m => !cosmetic(m) && !permanent(m)) ? "Something would have to come off first." : "The existing changes are permanent."}`;
  if ((mod.power ?? 0) > skillPower(s, me, mod.skill ?? "crafting")) return `You can picture it, but that's finer work than you've learned to do yet.`;
  return undefined;
}

/** The change they most likely mean: by its verb, its name and the part they named. */
function findMod(s: AreaState, me: Entity, item: Entity, verb: string, said: string[], part?: Entity): Mod | undefined {
  const phrase = ` ${said.join(" ")} `;
  const scored = MODS.filter((m) => m.fits(item)).map((m) => {
    const specificity = Math.max(0, ...m.words.filter(w => phrase.includes(` ${w} `)).map(w => w.split(" ").length));
    const v = m.verbs?.includes(verb), p = !!part && !!m.needs[0] && meets(m.needs[0], part);
    // A part that has nothing to do with it rules it out.
    if (part && !p) return { m, score: 0 };
    return { m, score: specificity * 5 + Number(!!v) * 3 + Number(p) * 2 };
  }).filter((x) => x.score >= 2);
  // Between equals, the one there's room and parts for.
  const ready = new Map(scored.map(({ m }) => [m, (problem(s, me, item, m) ? 10 : 0) + planFor(s, me, item, m, part).missing.length]));
  return scored.sort((a, b) => b.score - a.score || ready.get(a.m)! - ready.get(b.m)!)[0]?.m;
}

// ---------- Doing it ----------

/** Whole attachments stay distinct; interchangeable supplies are offered once per material. */
function partChoices(s: AreaState, me: Entity, item: Entity, mod: Mod): Entity[] {
  const need = mod.needs[0];
  if (!need) return [];
  const free = freeParts(s, me, item), seen = new Set<string>();
  return free.filter(p => {
    if (!meets(need, p) || !choose(need, free, p) || planFor(s, me, item, mod, p).missing.length) return false;
    const key = need.whole ? p.id : p.template ?? p.id;
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
}

function partMenu(s: AreaState, me: Entity, item: Entity, mod: Mod, page = 0): Out {
  const why = problem(s, me, item, mod);
  if (why) return new Out().to(me.id, why);
  const parts = partChoices(s, me, item, mod);
  if (!parts.length) return new Out().to(me.id, `For that you need ${planFor(s, me, item, mod).missing.join(" and ") || mod.needs[0]?.say || "suitable parts"}.`);
  // Six parts leave room for two page links and a way back.
  const pages = Math.ceil(parts.length / 6);
  page = Math.max(0, Math.min(pages - 1, page));
  const options: MenuOption[] = parts.slice(page * 6, (page + 1) * 6).map(p => {
    const max = maxDurability(p), worn = Number(p.attrs?.worn ?? 0);
    const notes = [
      p.lamp ? `${Math.ceil(p.lamp.charge)}% battery; ${p.lamp.on ? "on" : "off"}` : "",
      p.quality ? QUALITY[p.quality.tier].label : "",
      max ? `${Math.max(0, max - worn)}/${max} durability` : "",
      conditionWord(p),
      effectWords(mod.add(item, p), !!p.lamp),
    ].filter(Boolean);
    return { label: `${capitalize(p.name)}${notes.length ? ` — ${notes.join("; ")}` : ""}`, cmd: `modify #${item.id} for =${mod.id} using #${p.id}` };
  });
  if (page > 0) options.push({ group: "Navigation", label: "Previous parts", cmd: `modify #${item.id} for =${mod.id} choose ${page}` });
  if (page + 1 < pages) options.push({ group: "Navigation", label: "More parts", cmd: `modify #${item.id} for =${mod.id} choose ${page + 2}` });
  options.push({ group: "Navigation", label: "Back to modifications (use nothing)", cmd: `modify #${item.id}` });
  s.touch(me);
  return new Out().to(me.id, showMenu(me, {
    title: `Choose ${mod.needs[0]!.say} for ${the(item)}\n${capitalize(mod.words[0]!)} — ${modPlace(item, mod)}${pages > 1 ? ` (page ${page + 1}/${pages})` : ""}`,
    options, hint: `Selecting a part attempts the modification.${mod.needs[0]!.whole ? " The selected attachment is fitted whole." : " The selected material is used."} Other required supplies are used too; tools are kept.`,
  }));
}

function doMod(s: AreaState, me: Entity, item: Entity, mod: Mod, wanted: Entity | undefined, now: number): Out {
  const out = new Out(), say = (text: string) => out.to(me.id, text);
  const why = problem(s, me, item, mod);
  if (why) return say(why);
  if (!wanted && mod.needs[0]?.whole && partChoices(s, me, item, mod).length > 1) return partMenu(s, me, item, mod);
  const plan = planFor(s, me, item, mod, wanted);
  if (plan.missing.length) return say(`For that you need ${plan.missing.join(" and ")}.`);
  const skill = mod.skill ?? "crafting";
  const bench = s.here().some((e) => e.template === "workbench") ? MOD_RULES.bench : 0;
  const best = Math.max(statBonus(me.stats?.wits ?? 10), statBonus(me.stats?.agi ?? 10));
  const total = mod.slot === "color" ? mod.dc : s.rng.die(20) + best + skillBonus(s, me, skill) + bench + Math.min(2, s.groupmatesHere(me).length);
  const short = mod.dc - total;
  // Only a weapon gets knocked about enough to shake something loose.
  const shaky = short > 0 && short <= MOD_RULES.shaky && !!item.weapon && !mod.forGood;
  const works = short <= 0 || shaky;
  if (plan.tool) wear(s, me, plan.tool, out);
  if (mod.slot !== "color") practice(s, me, skill, now, out, works);
  const partName = plan.part ? shortName(plan.part) : "";
  if (!works) {
    const lost = plan.rest[0] ?? (mod.needs[0]?.whole ? undefined : plan.part);
    if (lost) takeBit(s, me, lost.template!, 1, now, out);
    return say(`You try, and it won't hold.${lost ? ` That's some ${bare(lost)} wasted.` : ""} ${capitalize(the(item))} is none the worse for it.`)
      .room(`${me.name} fiddles with ${item.name} and swears at it.`, me.id);
  }
  const was = item.name;
  const add = fitOn(s, me, item, plan, now, out, shaky);
  if (add.twoHanded) loosenHands(me, item);
  say(`${mod.done(the({ ...item, name: was }), plan.part ? the(plan.part) : "")}${shaky ? " It'll do, for now." : ""} ${mk("sys", `(${capitalize(shortName(item))}: ${effectWords(add, mod.id === "light" && !!item.lamp) || "all yours"})`)}`);
  return out.room(`${me.name} works on ${was}.`, me.id)
    .event({ type: "craft", at: now, actor: me.id, target: item.id, text: `${me.name} fitted ${was} with ${mod.id}` });
}

/** It takes both hands now, so whatever was in the other one goes away. */
function loosenHands(me: Entity, item: Entity): void {
  const eq = me.equipment;
  if (!eq || (eq.weapon !== item.id && eq.offhand !== item.id)) return;
  delete eq.offhand;
  if (eq.gear) delete eq.gear.shield;
}

/** Use up the parts and put it on. */
function fitOn(s: AreaState, me: Entity, item: Entity, plan: Plan, now: number, out: Out, shaky = false): Added {
  const mod = plan.mod, partName = !plan.part ? "" : mod.needs[0]!.whole ? plan.part.name : shortName(plan.part);
  if (mod.slot === "color") for (const old of modsOf(item).filter(m => m.slot === "color")) off(item, old);
  const add = structuredClone(mod.add(item, plan.part));
  let weight = 0, value = 0;
  const kept: Entity[] = [];
  let back: string | undefined;
  mod.needs.forEach((need, i) => {
    const e = i === 0 ? plan.part! : plan.rest[i - 1]!, n = need.n ?? 1;
    if (need.whole) {
      weight += e.item?.weight ?? 0; value += e.item?.value ?? 0;
      kept.push(structuredClone(e));
      return s.remove(e.id);
    }
    const bit = takeBit(s, me, e.template!, n, now, out);
    weight += bit.weight; value += bit.value;
    if (i === 0) back = bit.back;
    // The pole came out of something bigger.
    const spare = mod.id === "haft" ? offcuts(s, me, e.template!, now) : undefined;
    if (spare) { back = undefined; out.to(me.id, mk("sys", `(Left over: ${spare}.)`)); }
  });
  add.weight = mod.slot === "color" ? 0 : round((add.weight ?? 0) + weight * 0.9);
  add.value = mod.slot === "color" ? 0 : round((add.value ?? 0) + value * MOD_RULES.keepsValue);
  const adj = typeof mod.adj === "string" ? mod.adj : mod.adj(plan.part);
  const uses = mod.uses ?? (shaky ? MOD_RULES.shakyUses : undefined);
  put(item, {
    id: mod.id, slot: mod.slot, look: mod.look(partName), add,
    ...(adj ? { adj } : {}), ...(kept.length ? { parts: kept } : {}), ...(uses ? { left: uses } : {}), ...(mod.forGood ? { forGood: true } : {}),
    ...(!kept.length && !mod.uses && back && mod.slot !== "color" ? { from: back } : {}),
  });
  s.touch(item);
  return add;
}

/**
 * Something just made with extras asked for ("a club with a leather grip"): the ones there's
 * stuff for go on as part of the making.
 */
export function fitExtras(s: AreaState, me: Entity, item: Entity, asked: string[], now: number, out: Out): string[] {
  const did: string[] = [];
  for (const phrase of asked) {
    const said = phrase.toLowerCase().split(/[^a-z-]+/).filter(Boolean);
    const part = thing(s, me, phrase, (e) => e.id !== item.id) ?? said.map((w) => mine(s, me, w, (e) => e.id !== item.id && !e.container)).find(Boolean);
    const m = (part && findMod(s, me, item, "", said, part)) ?? findMod(s, me, item, "", said);
    if (!m || problem(s, me, item, m)) continue;
    const plan = planFor(s, me, item, m, part && m.needs[0] && meets(m.needs[0], part) ? part : undefined);
    if (plan.missing.length) continue;
    fitOn(s, me, item, plan, now, out);
    did.push(modsOf(item).at(-1)!.look);
  }
  return did;
}

const bare = (e: Entity) => shortName(e).toLowerCase();

function takeOff(s: AreaState, me: Entity, item: Entity, m: Fitted, now: number): Out {
  if (permanent(m)) return new Out().to(me.id, m.slot === "color" ? "That color is permanent. You can cover it with fresh paint or dye, but you can't take it off and recover the materials." : "That modification is permanent. There's no undoing it.");
  off(item, m);
  s.touch(item);
  const back = giveBack(s, me, m, now);
  return new Out().to(me.id, `You strip ${the(item)} back.${back.length ? ` You keep ${back.join(" and ")}.` : ""}`)
    .room(`${me.name} works on ${item.name}.`, me.id)
    .event({ type: "craft", at: now, actor: me.id, target: item.id, text: `${me.name} took the ${m.id} off ${item.name}` });
}

// ---------- Working a thing up to a better grade ----------

const METAL = ["scrap", "brass_rivets", "metal_plate", "fasteners", "pipe"], SOFT = ["fabric_patch", "canvas_panel", "felt_sheet", "leather_strip", "hide", "sewing_thread", "heavy_thread"], WOOD = ["leather_strip", "bowstring_wax", "sewing_thread", "firewood"];
const softThing = (e: Entity) => !e.weapon && (!!e.wearable && !e.lamp || e.armor?.kind === "soft");

/** What it takes to make this a grade better, or why it can't be. */
function finer(s: AreaState, me: Entity, item: Entity): { why: string } | { need: Need; tool: Capability; rank: number } {
  const rank = qualityRank(item) + 1, name = capitalize(the(item));
  if (!canGrade(item) || item.food || item.attrs?.heals || item.attrs?.improvised) return { why: `${name} is as good as it's going to get.` };
  const power = MOD_RULES.finer[rank];
  if (power === undefined) return { why: `${name} is beyond anything you could add to it.` };
  if (Number(item.attrs?.worn ?? 0) > (maxDurability(item) ?? Infinity) / 2) return { why: `${name} wants repairing before it's worth improving.` };
  if (skillPower(s, me, "crafting") < power) return { why: `You can't see how to make ${the(item)} any better than it is. Not yet.` };
  if (rank > 1 && !s.here().some((e) => e.template === "workbench")) return { why: `That's bench work. You'd need a workbench to do more for ${the(item)}.` };
  const soft = softThing(item), bow = isBow(item) || can(item, "music");
  return { rank, tool: soft || bow ? "repair" : "hammer", need: { of: soft ? SOFT : bow ? WOOD : METAL, n: rank * 2, say: soft ? "cloth, leather or thread" : bow ? "leather, thread or wax" : "scrap, plate or fittings" } };
}

function improve(s: AreaState, me: Entity, item: Entity, wanted: Entity | undefined, now: number): Out {
  const f = finer(s, me, item), out = new Out();
  if ("why" in f) return out.to(me.id, f.why);
  const items = freeParts(s, me, item), part = choose(f.need, items, wanted);
  const tool = allWith(atHand(s, me).filter((e) => e.id !== item.id && e.id !== part?.id), f.tool)[0];
  const missing = [...(part ? [] : [`${f.need.n} of ${f.need.say}`]), ...(tool ? [] : [f.tool === "hammer" ? "something to hammer with" : "repair tools"])];
  if (missing.length) return out.to(me.id, `To make ${the(item)} better you need ${missing.join(" and ")}.`);
  const total = s.rng.die(20) + skillBonus(s, me, "crafting") + statBonus(me.stats?.wits ?? 10) + (s.here().some((e) => e.template === "workbench") ? MOD_RULES.bench : 0) + qualityOf(tool!, f.tool) - 1;
  const ok = total >= 7 + f.rank * 3;
  s.consume(me.id, part!.template!, ok ? f.need.n! : Math.ceil(f.need.n! / 2));
  wear(s, me, tool!, out);
  practice(s, me, "crafting", now, out, ok);
  if (!ok) return out.to(me.id, `You go over ${the(item)} for a long while, and end up about where you started. Some of the ${bare(part!)} is gone.`);
  const was = item.name;
  const value = part!.item?.value ?? 0;
  underMods(item, () => raiseQuality(item, playerLevel(s, me), value * f.need.n!));
  s.touch(item);
  return out.to(me.id, `You take ${was} apart, put right everything that ever annoyed you about it, and put it back together. ${mk("good", `${capitalize(shortName(item))}: ${QUALITY[item.quality!.tier].label.toLowerCase()} work.`)}`)
    .room(`${me.name} works on ${was} for a long while.`, me.id)
    .event({ type: "craft", at: now, actor: me.id, target: item.id, text: `${me.name} improved ${was}` });
}

// ---------- What could be done with it ----------

/** These are parts of the selected item, not the player's equipment slots. */
const MOD_PLACES: Record<Slot, string> = {
  head: "striking end", grip: "grip", edge: "blade edge", coating: "weapon surface", haft: "shaft",
  guard: "handguard", brace: "structure", sight: "sight mount", rail: "accessory mount", muzzle: "front end",
  barrel: "barrel", stock: "stock", string: "bowstring", strap: "straps", magazine: "magazine", limbs: "bow limbs",
  lining: "inner lining", shell: "outer protection", finish: "outer finish", sole: "soles", pocket: "pockets",
  frame: "frame", seams: "seams", closure: "fastenings", color: "color", trim: "decoration", odd: "item body",
};
function modPlace(item: Entity, m: { slot: Slot; id?: string }): string {
  const mount = MODS.find(row => row.id === m.id)?.mount;
  if (mount) return `${mount} Picatinny rail`;
  return m.slot === "head" && kind(item) === "sling" ? "shot pouch" : MOD_PLACES[m.slot];
}

function removalReturns(m: Fitted): string {
  const names = (m.parts ?? []).map(p => p.name);
  if (m.from && TEMPLATES[m.from]) names.push(TEMPLATES[m.from]!.name);
  return names.length ? `returns ${names.join(" and ")}` : "no materials recovered";
}

function upgradeCatalog(s: AreaState, me: Entity, item: Entity): Out {
  const lines = MODS.filter(m => m.fits(item)).map(m => {
    const needs = m.needs.map(n => `${n.n ?? 1} × ${Array.isArray(n.of) ? n.of.filter(id => TEMPLATES[id]).map(id => shortName(TEMPLATES[id]! as Entity)).join(" / ") || n.say : n.say}`);
    const plan = planFor(s, me, item, m);
    const why = problem(s, me, item, m);
    const example = plan.part ?? (m.needs[0] ? Object.entries(TEMPLATES).map(([id, t]) => ({ ...t, template: id } as Entity)).find(e => e.kind === "item" && meets(m.needs[0]!, e)) : undefined);
    return `${capitalize(m.words[0]!)} — ${modPlace(item, m)}: ${effectWords(m.add(item, example)) || "decoration"}.\n  Parts: ${needs.join("; ") || "none"}${m.tool ? `; ${m.tool.cap} tool${m.tool.q && m.tool.q > 1 ? " (good quality)" : ""} kept` : ""}.\n  ${why ?? (plan.missing.length ? `Missing: ${plan.missing.join("; ")}.` : "Ready to fit.")}${m.forGood ? " Permanent; cannot be removed." : ""} ${commandLink(`modify #${item.id} for =${m.id}${partChoices(s, me, item, m).length > 1 ? " choose" : ""}`, `Apply ${m.words[0]} to ${shortName(item)}`)}`;
  });
  return new Out().to(me.id, `${capitalize(shortName(item))} — upgrade catalog\n${mountingLines(item).join("\n")}${isGun(item) ? "\nRail attachments require a Picatinny rail in the matching position. Improvised mounts remain separate options.\n" : ""}One upgrade per slot; ${MOD_RULES.most} functional upgrades, or one extra with enough crafting practice. Color and decoration don't use that limit. Fresh paint or dye replaces the previous color.\n${lines.join("\n\n")}`);
}

function ideas(s: AreaState, me: Entity, item: Entity, page = 0): Out {
  const options: MenuOption[] = [], later: string[] = [];
  const f = finer(s, me, item);
  if (!("why" in f) && choose(f.need, freeParts(s, me, item))) options.push({ group: "Workmanship", label: "Improve the item's quality", cmd: `improve #${item.id}` });
  for (const m of MODS) {
    if (m.slot === "color" || !m.fits(item) || problem(s, me, item, m)) continue;
    const p = planFor(s, me, item, m);
    if (p.missing.length) { if (m.id !== "trim") later.push(m.words[0]!); continue; }
    const multiple = partChoices(s, me, item, m).length > 1;
    options.push({ group: "Add or alter", label: `${m.forGood ? "Alter" : "Add"} ${m.words[0]}${multiple ? " (choose a part…)" : p.part ? ` (${shortName(p.part)})` : ""} — ${modPlace(item, m)}: ${multiple ? "compare parts and effects" : effectWords(m.add(item, p.part), !!p.part?.lamp) || "for show"}${m.forGood ? " — permanent; cannot remove" : ""}`, cmd: `modify #${item.id} for =${m.id}${multiple ? " choose" : ""}` });
  }
  const fitted = modsOf(item), colored = fitted.some(m => m.slot === "color");
  if (paintable(item)) options.push({ group: "Appearance", label: `${colored ? "Replace existing color" : "Paint the surface"} — choose paint…`, cmd: `paint #${item.id}` });
  if (fabric(item)) options.push({ group: "Appearance", label: `${colored ? "Replace existing color" : "Dye the fabric"} — choose dye…`, cmd: `dye #${item.id}` });
  const on: MenuOption[] = fitted.filter((m) => !permanent(m)).map((m) => ({ group: "Remove installed mods", label: `Remove ${MODS.find(row => row.id === m.id)?.words[0] ?? m.look} — ${modPlace(item, m)}; ${removalReturns(m)}`, cmd: `strip ${m.id} from #${item.id}` }));
  const lines = fitted.length ? ["Currently installed:", ...fitted.map(m => {
    const effects = effectWords(m.add, m.parts?.some(p => p.lamp));
    const status = permanent(m) ? m.slot === "color" ? "recolor only; cannot remove" : "permanent; cannot remove" : "removable";
    return `  ${capitalize(modPlace(item, m))}: ${m.look}${effects ? ` (${effects})` : ""} — ${status}${m.left !== undefined ? `; ${m.left} uses left` : ""}.`;
  })] : ["No modifications installed."];
  const more = later.length ? `With other parts: ${later.slice(0, 6).join(", ")}.` : "";
  const all: MenuOption[] = [...options, ...on, { group: "Browse", label: "All compatible upgrades and requirements", cmd: `modify #${item.id} catalog` }];
  const pages = Math.max(1, Math.ceil(all.length / 7));
  page = Math.max(0, Math.min(pages - 1, page));
  const shown = all.slice(page * 7, (page + 1) * 7);
  if (page > 0) shown.push({ group: "Pages", label: "Previous options", cmd: `modify #${item.id} page ${page}` });
  if (page + 1 < pages) shown.push({ group: "Pages", label: "More options", cmd: `modify #${item.id} page ${page + 2}` });
  s.touch(me);
  return new Out().to(me.id, showMenu(me, { title: [`Modifying ${the(item)}${pages > 1 ? ` (page ${page + 1}/${pages})` : ""}`, ...mountingLines(item), ...lines].join("\n"), options: shown, hint: `All choices affect this item. Remove an installed mod before fitting another in the same place; recoloring replaces color directly. ${more}${more ? " " : ""}For materials and tools, choose 'All compatible upgrades and requirements'.` }));
}

// ---------- In their own words ----------

/** "nails to the bat": the part first. */
const ONTO = /^(add|attach|fix|affix|strap|tape|tie|lash|bind|bolt|screw|nail|hammer|drive|stick|glue|sew|stitch|mount|fit|fasten|wrap|wind|put|clip|weld|rivet|hang|tuck|smear|rub|work|set|pin|clamp|jam)\s+(.+?)\s+(to|onto|on|around|round|into|in|inside|over|under|underneath|through|along|across|for|with)\s+(.+)$/;
/** "the bat with nails": the thing first. */
const WITH = /^(wrap|pad|line|quilt|insulate|reinforce|spike|stud|weight|weigh|armou?r|plate|cover|coat|dip|modify|mod|upgrade|improve|customi[sz]e|personali[sz]e|fit|decorate|trim|adorn|paint|camouflage|disguise|muffle|silence|suppress|quiet|waterproof|poison|back|modify|tune|strengthen|toughen|brace|splint|stiffen|frame|extend|lengthen|equip|stuff|scope|bind|wind|smear|rub|oil|wax|serrate|notch|file|shorten|cut down|saw off|saw|sole|grip|outfit)\s+(.+?)(?:\s+(?:with|in|using|out of|from|for|by adding|and add)\s+(.+))?$/;
const OFF = /^(?:remove|take|strip|detach|unfasten|unscrew|pry|pull|cut|unstrap|untie|get)\s+(.+?)\s+(?:from|off(?: of)?|out of)\s+(.+)$/;
const ASK = /^(?:modify|mod|mods|upgrade|improve|customi[sz]e|tinker with|tinker|work on|rework|refine)\s+(.+)$/;
const TOGETHER = /^(?:combine|join|put together|experiment with|fit together|rig up|cobble together)\s+(.+?)\s+(?:and|with|plus|to|&)\s+(.+?)(?:\s+together)?$/;
const USE = /^use\s+(.+?)\s+on\s+(.+)$/;
const NAME = /^(?:name|nickname|christen|dub|call|rename)\s+(.+)$/i;
const UNNAME = /^(?:unname|(?:clear|remove|drop|forget) the name (?:of|from|on|off))\s+(.+)$/i;
const PLAIN_VERBS = new Set(["put", "tie", "bind", "cover", "fix", "set", "work", "hang", "get", "take", "pull", "cut", "remove", "stick", "try", "line", "back", "wax", "oil", "paint", "mix", "coat", "file", "drive", "tuck", "stuff"]);

const strip = (q: string) => q.trim().replace(/^(?:(?:the|a|an|my|some|more|extra|bits? of|pieces? of|the end of|end of|handle of|the handle of|blade of) )+/, "").replace(/'s (?:handle|grip|blade|barrel|head|edge|soles?)$/, "").replace(/ (?:handle|grip|barrel|edge|end|head|soles?)$/, "").trim();

/** Something of theirs by name, only if they plainly meant it. */
function mine(s: AreaState, me: Entity, q: string, ok: (e: Entity) => boolean = () => true): Entity | undefined {
  if (!q) return undefined;
  const items = atHand(s, me).filter((e) => e.kind === "item" && ok(e));
  if (q.startsWith("#")) return items.find((e) => `#${e.id}` === q);
  const using = new Set([me.equipment?.weapon, me.equipment?.armor, ...Object.values(me.equipment?.gear ?? {})]);
  return items.map((e) => ({ e, t: matchTier(e, q) })).filter((x) => x.t >= 3).sort((a, b) => b.t - a.t || Number(using.has(b.e.id)) - Number(using.has(a.e.id)))[0]?.e;
}
/** The whole phrase, or without the word for the place ("bat handle"). */
const thing = (s: AreaState, me: Entity, q: string, ok?: (e: Entity) => boolean) => mine(s, me, q.trim().replace(/^(?:the|my|a|an) /, ""), ok) ?? mine(s, me, strip(q), ok);

/** "Name my bat Persuader." It's that one thing's name, whoever has it. */
function christen(s: AreaState, me: Entity, item: Entity, name: string): Out {
  const was = item.name, before = the(item), called = giveName(item, name);
  s.touch(item);
  if (!called) return new Out().to(me.id, was === item.name ? `${capitalize(before)} hasn't got a name of its own.` : `${was} is just ${item.name} again.`);
  return new Out().to(me.id, `${capitalize(before)} is ${called} from now on.`)
    .event({ type: "craft", at: s.now, actor: me.id, target: item.id, text: `${me.name} named ${was} "${called}"` });
}

/** The game master's name for something: "Old Faithful" is its own, "a jar-topped bat" is what it now is. */
export function describeAs(item: Entity, name: string, fresh = false): void {
  if (/^[A-Z]/.test(name) && !/^(?:An?|Some)\s/.test(name)) { giveName(item, name); return; }
  const at = (item.attrs ??= {});
  if (!fresh) at.was ??= (at.plainName as string | undefined) ?? plainName(item);
  delete at.plainName;
  setPlain(item, /^(?:a|an|the|some)\s/i.test(name) ? name.replace(/^[A-Z]/, (c) => c.toLowerCase()) : `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`);
  recolor(item);
  item.keywords = [...new Set([...item.keywords, ...name.toLowerCase().replace(/^(?:a|an|the|some)\s+/, "").split(/[^a-z0-9'-]+/).filter((w) => w.length > 2)])].slice(0, 12);
}

/** No built-in change covers it: the game master may see what they have in mind. */
function ask(s: AreaState, me: Entity, line: string, otherwise: string): Out {
  const out = new Out();
  if (!s.config.gm.enabled) return out.to(me.id, otherwise);
  out.host.push({ type: "gm", player: me.name, text: line.trim(), attempt: true, fallback: otherwise });
  return out;
}

/**
 * A line about changing something they carry, or undefined if it isn't one. Ordinary verbs ("put",
 * "tie") only count when both the thing and what's done to it are plain.
 */
export function modifyGear(s: AreaState, me: Entity, raw: string, now: number, hooks: Hooks): Out | undefined {
  const line = raw.trim().toLowerCase().replace(/[.!?]+$/, "");
  const busy = () => hooks.blocked() ?? (hooks.fighting() ? "Not in the middle of this." : undefined);
  const unless = (go: () => Out): Out => { const no = busy(); return no ? new Out().to(me.id, no) : go(); };
  const incompatible = (item: Entity, mod: Mod) => new Out().to(me.id, `That upgrade doesn't fit ${the(item)}.${mod.mount && !hasRail(item, mod.mount) ? ` It requires a Picatinny ${mod.mount} rail.` : ""} ${commandLink(`modify #${item.id} catalog`, `See compatible upgrades for ${the(item)}`)}.`);
  const selection = /^modify (#[^\s]+) for =([a-z0-9_]+) (?:choose(?: (\d+))?|using (#[^\s]+))$/.exec(line);
  if (selection) return unless(() => {
    const item = thing(s, me, selection[1]!, changeable), mod = MODS.find(m => m.id === selection[2]);
    if (!item || !mod) return new Out().to(me.id, "That item or modification is no longer available.");
    if (!mod.fits(item)) return incompatible(item, mod);
    if (!selection[4]) return partMenu(s, me, item, mod, Number(selection[3] ?? 1) - 1);
    const part = freeParts(s, me, item).find(p => `#${p.id}` === selection[4]);
    if (!part) return new Out().to(me.id, "That part is no longer free to use. Choose another part from the modify menu.");
    return doMod(s, me, item, mod, part, now);
  });
  const attempt = (item: Entity, verb: string, partWords: string, given?: Entity): Out | undefined => {
    const exact = partWords.startsWith("=") ? MODS.find(m => m.id === partWords.slice(1)) : MODS.find(m => m.words.includes(partWords));
    if (exact && !exact.fits(item)) return unless(() => incompatible(item, exact));
    if (partWords.startsWith("=") && exact) return unless(() => doMod(s, me, item, exact, undefined, now));
    const said = partWords.split(/[^a-z-]+/).filter(Boolean);
    // "nails and tape": the first thing named is the part.
    const part = given ?? partWords.split(/\s+(?:and|with|using)\s+|,\s*/).map((q) => thing(s, me, q, (e) => e.id !== item.id && !s.contents(e.id).length && !(e.container && !can(e, "light")))).find(Boolean);
    let m = findMod(s, me, item, verb, said, part);
    // "a leather grip": the word names the change, whatever the leather is.
    if (!m && !part) m = findMod(s, me, item, "", said);
    if (m) return unless(() => {
      if (m.needs[0]?.whole && !partWords.startsWith("#") && partWords && partChoices(s, me, item, m).filter(p => matchTier(p, partWords) >= 3).length > 1) return partMenu(s, me, item, m);
      return doMod(s, me, item, m, part && m.needs[0] && meets(m.needs[0], part) ? part : undefined, now);
    });
    // Oil, wax and whetstones have their own commands, and an everyday verb may mean anything.
    if (part ? ["sharpen", "gun_care", "bow_care", "lubricant"].some((c) => can(part, c as Capability)) : PLAIN_VERBS.has(verb)) return undefined;
    if (!part) return partWords ? unless(() => ask(s, me, raw, `You have nothing like that to put on ${the(item)}.`)) : undefined;
    return unless(() => ask(s, me, raw, `You hold ${the(part)} up against ${the(item)}, and can't see it helping.`));
  };

  const coloring = /^(paint|repaint|dye|redye)(?:\s+(.+))?$/.exec(line);
  if (coloring) {
    const dye = coloring[1]!.includes("dye"), verb = dye ? "dye" : "paint", body = coloring[2] ?? "";
    const palette: readonly string[] = dye ? DYE_COLORS : PAINT_COLORS;
    const using = /^(.+?)\s+(?:with|using)\s+(.+)$/.exec(body);
    let item = thing(s, me, using?.[1] ?? body), requested = using?.[2] ?? "";
    if (!item && !using) {
      const bits = body.split(/\s+/);
      for (let n = bits.length - 1; n > 0; n--) {
        item = thing(s, me, bits.slice(0, n).join(" "));
        if (item) { requested = bits.slice(n).join(" "); break; }
      }
    }
    if (item) {
      const target = item;
      return unless(() => {
        if (!changeable(target) || !(dye ? fabric(target) : paintable(target))) return new Out().to(me.id, dye ? "Fabric dye works on cloth clothing and fabric bags. That item isn't suitable." : "That item isn't suitable for an equipment paint finish.");
        if (!requested) {
          s.touch(me);
          const existing = modsOf(target).find(m => m.slot === "color");
          return new Out().to(me.id, showMenu(me, { title: `${dye ? "Dye the fabric of" : "Paint the surface of"} ${the(target)}${existing ? `\nReplacing: ${existing.look}.` : ":"}`, options: palette.map(color => {
            const mod = MODS.find(m => m.id === `${verb}_${color}`)!;
            const missing = planFor(s, me, target, mod).missing.length > 0;
            const current = modsOf(target).some(m => m.id === mod.id);
            return { label: `${current ? "Keep" : existing ? "Replace with" : "Apply"} ${color}${current ? " (current color)" : missing ? " (needs matching " + (dye ? "fabric dye" : "paint") + ")" : " (ready)"}`, cmd: `${verb} #${target.id} ${color}` };
          }), hint: "Cosmetic only. Applying a color uses one can or bottle and covers any previous color. Cannot be removed or recovered; you can recolor it later. No functional upgrade slot needed." }));
        }
        const material = thing(s, me, requested, e => e.id !== target.id);
        const color = palette.find(c => requested === c || requested === `${c} ${verb}` || requested === `${c} fabric dye` || requested === `${c} spray paint`
          || material?.template === (dye ? dyeMaterial(c) : paintMaterial(c)));
        if (!color) return new Out().to(me.id, `${dye ? "Dye" : "Paint"} colors: ${palette.join(", ")}. Try ${commandLink(`${verb} #${target.id} ${palette[0]}`, `${verb} ${target.name} ${palette[0]}`)}.`);
        return doMod(s, me, target, MODS.find(m => m.id === `${verb}_${color}`)!, material, now);
      });
    }
    if (dye || !body) return unless(() => new Out().to(me.id, `Choose an item you're carrying: '${verb} <item> [color]'. Colors: ${palette.join(", ")}.`));
    // Painting scenery or writing on walls still belongs to the existing graffiti command.
  }

  const unnamed = UNNAME.exec(raw.trim().replace(/[.!?]+$/, ""));
  if (unnamed) {
    const item = thing(s, me, unnamed[1]!.toLowerCase(), changeable);
    if (item) return unless(() => christen(s, me, item, ""));
  }
  const named = NAME.exec(raw.trim().replace(/[.!?]+$/, ""));
  if (named) {
    const bits = named[1]!.split(/\s+/);
    for (let n = bits.length - 1; n > 0; n--) {
      const item = thing(s, me, bits.slice(0, n).join(" ").toLowerCase(), changeable);
      const name = item && cleanGiven(bits.slice(n).join(" ").replace(/^(?:as|to|=)\s+/i, ""));
      if (item && name) return unless(() => christen(s, me, item, name));
    }
  }

  const from = OFF.exec(line);
  if (from) {
    const item = thing(s, me, from[2]!, (e) => modsOf(e).length > 0);
    const q = strip(from[1]!), said = q.split(/\s+/);
    const m = item && modsOf(item).find((x) => x.slot === "color" && /^(?:paint|dye|colou?r|finish)$/.test(q) || said.some((w) => x.id === w) || !!MODS.find(r => r.id === x.id)?.words.some(w => ` ${from[1]} `.includes(` ${w} `)) || x.parts?.some((p) => matchTier(p, q) >= 3) || (!!x.from && matchTier(TEMPLATES[x.from]!, q) >= 3) || /^(?:everything|it all|all)$/.test(q));
    if (item && m) return unless(() => takeOff(s, me, item, m, now));
  }

  const asked = ASK.exec(line);
  if (asked && !/\s(?:with|for|using|by adding)\s/.test(line)) {
    const browse = /^(.*?)\s+(catalog|all|page\s+(\d+))$/.exec(asked[1]!);
    const item = thing(s, me, browse?.[1] ?? asked[1]!, changeable);
    if (item) return unless(() => browse ? (browse[3] ? ideas(s, me, item, Number(browse[3]) - 1) : upgradeCatalog(s, me, item)) : (/^(?:improve|refine|rework)/.test(line) ? improve(s, me, item, undefined, now) : ideas(s, me, item)));
    // "Improve my aim" isn't about a thing.
    if (/^(?:modify|mod|mods|customi)/.test(line)) return new Out().to(me.id, `You aren't carrying any "${strip(asked[1]!)}" you could change.`);
  }

  const onto = ONTO.exec(line);
  if (onto) {
    const [, verb, partWords, prep, itemWords] = onto as unknown as [string, string, string, string, string];
    const item = thing(s, me, itemWords.replace(/\s+(?:with|using)\s+.+$/, ""), changeable);
    // "Put the knife in the backpack" is packing.
    const packing = item?.container && /^(?:in|into|inside)$/.test(prep) && !/^(?:sew|stitch|rivet)$/.test(verb);
    if (item && !packing && !(prep === "with" && !/^(?:wrap|wind|fit|set)$/.test(verb))) {
      const flip = prep === "with" ? undefined : attempt(item, verb, partWords);
      if (flip) return flip;
    }
  }
  const wth = WITH.exec(line);
  if (wth) {
    const verb = wth[1]!.replace(/^armour$/, "armor"), item = thing(s, me, wth[2]!, changeable);
    if (item) {
      if (/^(?:improve|upgrade)$/.test(verb) && wth[3]) {
        const part = thing(s, me, wth[3], (e) => e.id !== item.id);
        if (part && !findMod(s, me, item, "", wth[3].split(/\s+/), part)) return unless(() => improve(s, me, item, part, now));
      }
      if (wth[3] || !PLAIN_VERBS.has(verb)) {
        const done = attempt(item, verb, `${wth[3] ?? ""} ${/handle|grip/.exec(wth[2]!)?.[0] ?? ""}`.trim());
        if (done) return done;
      }
    }
  }

  const both = TOGETHER.exec(line);
  if (both) {
    const a = thing(s, me, both[1]!), b = thing(s, me, both[2]!, (e) => e.id !== a?.id);
    if (a && b) {
      // A recipe for just these comes first; then one on the other, either way round.
      const recipe = RECIPES.find((r) => r.uses.includes(a.template!) && r.uses.includes(b.template!) && r.uses.every((u) => u === a.template || u === b.template));
      const batch = batchOf(a, b);
      if (batch) return hooks.run(`craft ${batch}`);
      if (recipe) return hooks.run(`craft ${recipe.keywords[0]}`);
      if (a.food || b.food || a.medicine || b.medicine) return undefined;
      for (const [item, part] of [[b, a], [a, b]] as const) if (changeable(item) && findMod(s, me, item, "", [], part)) return attempt(item, "", "", part);
      return unless(() => ask(s, me, raw, `You put ${the(a)} and ${the(b)} together every way you can think of. They stay two things.`));
    }
  }

  // "Use the scope on the rifle", when that's what it's for.
  const use = USE.exec(line);
  if (use) {
    const item = thing(s, me, use[2]!, changeable), part = item && thing(s, me, use[1]!, (e) => e.id !== item.id);
    if (item && part && !careKind(part) && findMod(s, me, item, "", [], part)) return attempt(item, "", use[1]!, part);
  }
  return undefined;
}

/**
 * The game master's way in, for a modification no built-in one covers. Every id must be
 * something the player has; what's in `uses` is spent. Returns why not, or undefined when done.
 * Anything blank or missing in `fx` is simply left as it was.
 */
export function modifyItem(s: AreaState, me: Entity, fx: { item: string; name?: string; desc?: string; uses?: string[]; steps?: Partial<Record<StatKey, number>> }, now: number, out: Out): string | undefined {
  const mineNow = atHand(s, me), item = mineNow.find((e) => e.id === fx.item);
  if (!item) return "the player isn't carrying that";
  if (!changeable(item)) return "that can't be modified";
  const ids = [...new Set((fx.uses ?? []).filter(Boolean))].slice(0, 8);
  const free = freeParts(s, me, item), parts = ids.map((id) => free.find((e) => e.id === id));
  if (parts.some((p) => !p)) return "a part isn't something the player has free to use";
  if (parts.some((p) => can(p!, "currency") || can(p!, "ammo"))) return "money and ammunition aren't parts";

  // At most one free step up (two for a practised hand); the rest must be paid for with a step down.
  const add: Added = {};
  let up = 0, down = 0;
  const allowance = parts.length ? 1 + Number(skillPower(s, me, "crafting") >= 4) : 0;
  const able: Record<StatKey, boolean> = { damage: !!item.weapon, accuracy: !!item.weapon, soak: !!item.armor || covers(item), warmth: garment(item) || !!item.attrs?.warmth, capacity: !!item.container, weight: true };
  const steps = (Object.entries(fx.steps ?? {}) as [StatKey, number][]).map(([k, v]) => [k, Math.max(-1, Math.min(1, Math.round(Number(v) || 0)))] as const).filter(([k, v]) => v && able[k]);
  for (const [k, v] of steps.sort(([a, x], [b, y]) => (a === "weight" ? -x : x) - (b === "weight" ? -y : y))) {
    const good = k === "weight" ? -v : v;
    if (good > 0 && up >= down + allowance) continue;
    if (good > 0) up++; else down++;
    if (k === "warmth") { if (item.attrs?.warmth) add.warmth = v; else add.insulation = v * 0.5; }
    else if (k === "capacity") add.capacity = v * 2;
    else if (k === "weight") add.weight = v * round((item.item?.weight ?? 1) * 0.2);
    else add[k] = v;
  }
  // Nothing below what bare hands or bare cloth would do.
  if ((add.damage ?? 0) < 0 && averageRoll(item.weapon!.damage) <= 2) delete add.damage;
  if ((add.soak ?? 0) < 0 && (item.armor?.soak ?? 0) < 1) delete add.soak;
  if ((add.capacity ?? 0) < 0 && item.container!.capacity + add.capacity! < Math.max(1, s.carried(item.id))) delete add.capacity;
  const changes = Object.keys(add).length > 0;
  const clean = (x: string | undefined, max: number) => String(x ?? "").replace(/[<>⟦⟧"]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
  const name = cleanGiven(fx.name ?? ""), desc = clean(fx.desc, 240);
  if (!changes && !name && !desc) return "nothing would change";
  if (modsOf(item).some((m) => m.slot === (changes ? "odd" : "trim"))) return changes ? "it already has one odd modification" : "it has been decorated already";
  if (changes && !room(s, me, item)) return "there's no room for more on it";

  for (const p of parts as Entity[]) {
    add.weight = round((add.weight ?? 0) + (p.item?.weight ?? 0) * 0.9);
    add.value = round((add.value ?? 0) + (p.item?.value ?? 0) * MOD_RULES.keepsValue);
    if ((p.item?.qty ?? 1) > 1) { p.item!.qty!--; s.touch(p); } else s.remove(p.id);
  }
  const was = item.name;
  const look = parts.length ? `${(parts as Entity[]).map(shortName).join(" and ")}, worked in by hand` : "something done to it by hand";
  put(item, { id: "odd", slot: changes ? "odd" : "trim", look, add, forGood: true });
  if (name) describeAs(item, name);
  if (desc) item.desc = desc;
  s.touch(item);
  practice(s, me, "crafting", now, out);
  out.to(me.id, mk("sys", `(${capitalize(shortName(item))}${effectWords(add) ? `: ${effectWords(add)}` : ""})`));
  out.event({ type: "craft", at: now, actor: me.id, target: item.id, text: `${me.name} modified ${was}` });
  return undefined;
}
