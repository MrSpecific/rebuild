/**
 * What items can do. Actions ask "does the player have something that can cut?" rather than
 * "do they have a knife?", so any item with the capability works, and messages can say exactly
 * what's missing and which items would do.
 *
 * Capabilities are read from the item's template every time (plus anything on the item itself),
 * so items created before a template gained a tag still work.
 */
import { TEMPLATES, type Template } from "./content";
import type { Entity } from "./types";

export type Capability =
  | "chop" | "saw" | "blade" | "pry" | "binding" | "medical" | "medicine" | "food" | "drink" | "fuel" | "fire"
  | "container" | "bottle" | "fishing" | "bait" | "weapon" | "ranged" | "armor" | "ammo" | "hide" | "material" | "power" | "currency"
  | "ignite" | "light" | "dig" | "climb" | "unlock" | "lubricant" | "write" | "hammer" | "masonry" | "flammable" | "wheels" | "repair" | "radio"
  | "sharpen" | "gun_care" | "bow_care" | "clothing" | "trap" | "apothecary" | "fermentation" | "distillation"
  | "antidote" | "purify" | "cookware" | "seed" | "bedding" | "shelter" | "scope" | "sight" | "attachment" | "charger" | "lure" | "deterrent" | "signal" | "music" | "keepsake" | "quiet" | "interface" | "data" | "hygiene" | "clock";

/** How well an item does something: 1 poor (may fail, may break), 2 decent, 3 the proper tool. */
export type Quality = 1 | 2 | 3;

export const CAPABILITIES: Record<Capability, { label: string; doesWhat: string }> = {
  masonry: { label: "a masonry tool", doesWhat: "beds stone and brick in mortar during building work ('build work')" },
  hygiene: { label: "personal care", doesWhat: "helps with washing, drying or grooming; inspect the item for its use" },
  chop: { label: "a woodcutting axe", doesWhat: "fells trees and splits logs into firewood" },
  saw: { label: "a wood saw", doesWhat: "saws logs into rough planks" },
  apothecary: { label: "apothecary tools", doesWhat: "crafts remedies ('recipes medicine')" },
  fermentation: { label: "a fermentation vessel", doesWhat: "holds a timed brewing batch ('brew recipes', 'brew status')" },
  distillation: { label: "a still", doesWhat: "makes spirits and herbal hydrosol beside a fire ('distill recipes')" },
  clothing: { label: "clothing", doesWhat: "can be worn in a body slot; insulating layers reduce extra hunger from cold" },
  antidote: { label: "an antidote", doesWhat: "settles poison" },
  purify: { label: "a water treatment", doesWhat: "makes dirty water safe" },
  cookware: { label: "camp cookware", doesWhat: "boils and cooks" },
  seed: { label: "something to plant", doesWhat: "grows, given earth and water" },
  bedding: { label: "bedding", doesWhat: "makes for better sleep, most of all outdoors" },
  shelter: { label: "a shelter", doesWhat: "keeps the weather off" },
  scope: { label: "something to see far with", doesWhat: "brings the distance closer" },
  sight: { label: "a weapon sight", doesWhat: "goes on a weapon" },
  attachment: { label: "a weapon attachment", doesWhat: "fits compatible mounting hardware through the modify menu" },
  charger: { label: "a charger", doesWhat: "charges radios and battery lights" },
  lure: { label: "a lure", doesWhat: "brings animals in" },
  deterrent: { label: "a way out of trouble", doesWhat: "gives something that's after you second thoughts" },
  signal: { label: "a signal", doesWhat: "burns bright enough to be seen from far off" },
  interface: { label: "a computer", doesWhat: "gets other machines talking" },
  data: { label: "somebody's records", doesWhat: "is worth something to collectors" },
  quiet: { label: "something to quiet a weapon", doesWhat: "takes the edge off a shot" },
  keepsake: { label: "a keepsake", doesWhat: "matters to whoever it belonged to" },
  clock: { label: "a timepiece", doesWhat: "tells you the exact time" },
  music: { label: "an instrument", doesWhat: "makes music" },
  trap: { label: "a field trap", doesWhat: "can be deployed with 'set <trap>' and recovered before triggering with 'disarm <trap>'" },
  radio: { label: "a radio", doesWhat: "receives broadcasts and, on transmitting sets, sends messages on shared channels" },
  blade: { label: "a blade", doesWhat: "cuts: skin and butcher carcasses, slash and stab" },
  pry: { label: "a prying tool", doesWhat: "pries things open" },
  binding: { label: "something to tie with", doesWhat: "ties people up, lashes things together in crafting" },
  medical: { label: "medical supplies", doesWhat: "bandages wounds and stops bleeding" },
  medicine: { label: "medicine", doesWhat: "provides a temporary game effect ('use <medicine>')" },
  food: { label: "food", doesWhat: "can be eaten" },
  drink: { label: "something to drink", doesWhat: "quenches thirst" },
  fuel: { label: "fuel", doesWhat: "feeds a fire ('build fire')" },
  fire: { label: "a fire", doesWhat: "cooks raw food" },
  container: { label: "a container", doesWhat: "holds other things ('put X in Y')" },
  bottle: { label: "a reusable bottle", doesWhat: "stores one serving of water or a prepared drink ('fill bottle', 'bottle <drink>')" },
  fishing: { label: "fishing gear", doesWhat: "catches fish at water ('fish')" },
  bait: { label: "fishing bait", doesWhat: "draws fish to a hook or a spear ('fish bait <bait>')" },
  weapon: { label: "a weapon", doesWhat: "can be wielded to fight" },
  ranged: { label: "a ranged weapon", doesWhat: "shoots from a distance" },
  armor: { label: "armor", doesWhat: "can be worn to soak up damage" },
  ammo: { label: "ammunition", doesWhat: "feeds a gun" },
  hide: { label: "animal hide", doesWhat: "crafting material, sells well" },
  material: { label: "crafting material", doesWhat: "used in recipes ('recipes')" },
  power: { label: "a power source", doesWhat: "makes electricity (for a base, later)" },
  currency: { label: "money", doesWhat: "spends as money where it's taken ('wallet')" },
  ignite: { label: "something to start a fire", doesWhat: "lights fires, torches and fuses ('light torch', 'burn')" },
  light: { label: "a light", doesWhat: "lights up dark places, so you can read and search" },
  dig: { label: "something to dig with", doesWhat: "digs (and roots out things underground)" },
  climb: { label: "climbing gear", doesWhat: "gets you up and down where there's no ladder" },
  unlock: { label: "something to open locks", doesWhat: "opens locks" },
  lubricant: { label: "oil or grease", doesWhat: "frees rusted machinery ('oil levers')" },
  write: { label: "something to write with", doesWhat: "writes or carves ('write', 'carve')" },
  hammer: { label: "something to hammer with", doesWhat: "knocks things together, repairs, breaks things loose" },
  wheels: { label: "wheels", doesWhat: "goes" },
  flammable: { label: "something flammable", doesWhat: "catches fire ('burn')" },
  repair: { label: "repair supplies", doesWhat: "patches up worn gear ('repair <item>')" },
  sharpen: { label: "something to sharpen a blade", doesWhat: "puts an edge back on a blade ('sharpen knife')" },
  gun_care: { label: "a way to clean a gun", doesWhat: "cleans and oils a gun so it doesn't jam ('clean pistol')" },
  bow_care: { label: "bowstring wax", doesWhat: "keeps a bowstring from fraying ('wax bow')" },
};

/** Tags templates declare beyond what their components imply ("pry:1" declares a quality). */
function declared(t: Template | Entity | undefined): string[] {
  return ((t?.attrs?.tags as string[] | undefined) ?? []).map((x) => x.split(":")[0]!);
}

function declaredQuality(t: Template | Entity | undefined, cap: Capability): number | undefined {
  const tag = ((t?.attrs?.tags as string[] | undefined) ?? []).find((x) => x.split(":")[0] === cap);
  const q = tag?.split(":")[1];
  return q ? Number(q) : undefined;
}

/** Test just the requested component, without allocating the full capability list. */
function implies(t: Template | Entity, cap: Capability): boolean {
  switch (cap) {
    case "blade": return !!t.attrs?.blade;
    case "binding": return !!t.attrs?.binds;
    case "fire": return !!t.attrs?.fire;
    case "medical": return !!t.attrs?.heals;
    case "weapon": return !!t.weapon;
    case "ranged": return !!t.weapon?.ranged;
    case "armor": return !!t.armor;
    case "container": return !!t.container;
    case "clothing": return !!t.wearable && !t.container;
    case "light": return !!t.lamp || !!t.attrs?.lit;
    case "trap": return !!t.trap;
    case "pry": return !!t.attrs?.pries;
    case "drink": return !!t.food && (!!t.food.drink || t.food.water > t.food.nutrition);
    case "food": return !!t.food && !t.food.drink && !(t.food.water > t.food.nutrition);
    case "medicine": return !!t.medicine;
    case "ignite": return !!t.attrs?.lit;
    default: return false;
  }
}

function implied(t: Template | Entity | undefined): Capability[] {
  if (!t) return [];
  const caps: Capability[] = [];
  if (t.attrs?.blade) caps.push("blade");
  if (t.attrs?.binds) caps.push("binding");
  if (t.attrs?.fire) caps.push("fire");
  if (t.attrs?.heals) caps.push("medical");
  if (t.weapon) caps.push("weapon");
  if (t.weapon?.ranged) caps.push("ranged");
  if (t.armor) caps.push("armor");
  if (t.container) caps.push("container");
  if (t.wearable && !t.container) caps.push("clothing");
  if (t.lamp) caps.push("light");
  if (t.trap) caps.push("trap");
  if (t.attrs?.pries) caps.push("pry");
  if (t.food) caps.push(t.food.drink || t.food.water > t.food.nutrition ? "drink" : "food");
  if (t.medicine) caps.push("medicine");
  // A burning torch lights the way and lights other things.
  if (t.attrs?.lit) caps.push("light", "ignite");
  return caps;
}

/** What a template gives everything made from it. Templates don't change once the game is running. */
const byTemplate = new WeakMap<Template, Capability[]>();
function templateCaps(id: string | undefined): Capability[] {
  const t = id ? TEMPLATES[id] : undefined;
  if (!t) return [];
  let caps = byTemplate.get(t);
  if (!caps) byTemplate.set(t, (caps = [...implied(t), ...declared(t)] as Capability[]));
  return caps;
}

/** Every capability an item has (template first, then the item's own data). */
export function capsOf(e: Entity): Set<Capability> {
  return new Set([...templateCaps(e.template), ...implied(e), ...declared(e)] as Capability[]);
}

export function can(e: Entity, cap: Capability): boolean {
  if (cap === "light" && e.lamp) return e.lamp.on && e.lamp.charge > 0;
  if (cap === "ignite" && e.attrs?.refillWith && Number(e.attrs.worn ?? 0) >= (e.durability ?? Infinity)) return false;
  return templateCaps(e.template).includes(cap) || implies(e, cap)
    || ((e.attrs?.tags as string[] | undefined) ?? []).some(tag => tag === cap || tag.startsWith(`${cap}:`));
}

/** How good an item is at something (0 if it can't): the item's own tag, else its template's, else 2. */
export function qualityOf(e: Entity, cap: Capability): number {
  if (!can(e, cap)) return 0;
  const t = e.template ? TEMPLATES[e.template] : undefined;
  return declaredQuality(e, cap) ?? declaredQuality(t, cap) ?? 2;
}

export function qualityWord(q: number): string {
  return q >= 3 ? "the right tool for it" : q === 2 ? "will do the job" : "might do, at a push";
}

/** The best item in a list with a capability (a wielded one wins ties). */
export function findWith(items: Entity[], cap: Capability, wielded?: string): Entity | undefined {
  const hits = items.filter((i) => can(i, cap));
  hits.sort((a, b) => qualityOf(b, cap) - qualityOf(a, cap) || (b.id === wielded ? 1 : 0) - (a.id === wielded ? 1 : 0));
  return hits[0];
}

/** Every item in a list with a capability, best first. */
export function allWith(items: Entity[], cap: Capability): Entity[] {
  return items.filter((i) => can(i, cap)).sort((a, b) => qualityOf(b, cap) - qualityOf(a, cap));
}

/** Template ids of items that have a capability (for "you need X, e.g. ..." messages). */
export function templatesWith(cap: Capability): string[] {
  return Object.entries(TEMPLATES)
    .filter(([, t]) => t.kind === "item" && !t.fixed && new Set([...implied(t), ...declared(t)]).has(cap))
    .map(([id]) => id);
}

/** "You need a blade to skin anything (a kitchen knife, a bone knife or a spear would do)." */
export function needMessage(cap: Capability, toDo: string): string {
  const ids = templatesWith(cap).sort((a, b) => (declaredQuality(TEMPLATES[b], cap) ?? 2) - (declaredQuality(TEMPLATES[a], cap) ?? 2));
  const names = ids.slice(0, 5).map((id) => TEMPLATES[id]!.name);
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}` : names[0];
  return `You need ${CAPABILITIES[cap].label} to ${toDo}${list ? ` (${list} would do)` : ""}.`;
}

/** One line on what an item can do, for 'look' and inventory. */
export function usesLine(e: Entity): string {
  const caps = [...capsOf(e)];
  if (!caps.length) return "";
  const label = (c: Capability) => {
    const base = CAPABILITIES[c]?.label.replace(/^(a|an|some|something) /, "") ?? c;
    const q = qualityOf(e, c);
    return q === 1 ? `${base} (poor)` : q >= 3 ? `${base} (good)` : base;
  };
  return `Can be used as: ${caps.map(label).join(", ")}.`;
}

export function isCapability(x: string): x is Capability {
  return x in CAPABILITIES;
}
