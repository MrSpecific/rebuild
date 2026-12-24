// Long lists made readable: a trader's wares by kind, and the recipe book by what you can make now.

import { RECIPES, TEMPLATES, type Recipe, type Template } from "./content";
import { capsOf, type Capability } from "./capabilities";
import { t as mk } from "./markup";
import type { Entity } from "./types";

// ---------- Kinds of item ----------

/**
 * The kinds that items are sorted into, in the order shown: a trader's wares, and what you carry.
 * The words work after 'list' and 'inventory'. An item's kind comes from what it is and does
 * (see wareKind); a template's attrs.category overrides that.
 */
export const WARE_KINDS = [
  { id: "weapons", icon: "sword", words: ["weapons", "weapon", "guns", "firearms", "arms"] },
  { id: "ammo", icon: "ammo", words: ["ammo", "ammunition", "rounds", "bullets", "arrows"] },
  { id: "armor", icon: "shield", words: ["armor", "armour", "protection"] },
  { id: "clothing", icon: "shirt", words: ["clothing", "clothes", "garments"] },
  { id: "bags", icon: "bag", words: ["bags", "bag", "packs", "containers", "holsters"] },
  { id: "medicine", icon: "med", words: ["medicine", "medicines", "meds", "medical", "drugs"] },
  { id: "food", icon: "food", words: ["food", "foods", "eats", "meals", "groceries"] },
  { id: "drinks", icon: "drop", words: ["drinks", "drink", "beverages", "water"] },
  { id: "alcohol", icon: "bottle", words: ["alcohol", "booze", "liquor", "beer", "spirits"] },
  { id: "tools", icon: "wrench", words: ["tools", "tool"] },
  { id: "lights", icon: "bulb", words: ["lights", "light", "lamps", "lanterns"] },
  { id: "radios", icon: "radio", words: ["radios", "radio"] },
  { id: "outdoors", icon: "tent", words: ["outdoors", "camping", "camp", "fishing", "traps", "seeds", "fuel"] },
  { id: "reading", icon: "note", words: ["reading", "books", "papers", "notes", "maps"] },
  { id: "materials", icon: "gear", words: ["materials", "material", "parts", "scrap", "salvage"] },
  { id: "other", icon: "box", words: ["other", "misc", "supplies", "everything else"] },
] as const;
export type WareKind = (typeof WARE_KINDS)[number]["id"];

/** An item, or the template for one: they say what they are in the same fields. */
type Thing = Pick<Template, "name" | "weapon" | "armor" | "food" | "medicine" | "wearable" | "radio" | "lamp" | "trap" | "container" | "attrs">;

const AMMO = new Set(Object.values(TEMPLATES).flatMap((tpl) => (tpl.weapon?.ammo ? [tpl.weapon.ammo] : [])));
const KIND_IDS = new Set<string>(WARE_KINDS.map((k) => k.id));

/** Things whose best-known use isn't what they're kept for. New items can say it themselves with attrs.category. */
const PLACED: Record<string, WareKind> = {
  rag: "materials", bone: "materials", wire: "materials", nails: "materials", glass_shard: "materials", cooking_fat: "materials",
  duct_tape: "tools", paracord: "tools", rope: "tools", fuel_can: "outdoors", firewood: "outdoors", tarp: "outdoors",
  snare_kit: "outdoors", fish_hook: "outdoors", pdx_seed_packet: "outdoors", lamp_oil: "lights", lamp_wick: "lights",
  coffee_beans: "drinks", ground_coffee: "drinks", instant_coffee: "drinks", black_tea: "drinks", green_tea: "drinks", herbal_tea: "drinks",
  marker: "tools", spray_paint: "tools",
};

/** The kind a word names: 'guns' is weapons. */
export function kindNamed(word: string): (typeof WARE_KINDS)[number] | undefined {
  const w = word.trim().toLowerCase();
  return WARE_KINDS.find((k) => k.id === w || (k.words as readonly string[]).includes(w));
}

const capsFor = (id: string | undefined, thing: Thing) => capsOf({ ...thing, template: id } as Entity);

/** What kind of item this is, for sorting a shop or a pack. */
export function wareKind(id: string | undefined, thing: Thing | undefined = id ? TEMPLATES[id] : undefined): WareKind {
  if (!thing) return "other";
  const chosen = thing.attrs?.category ?? (id && TEMPLATES[id]?.attrs?.category);
  if (typeof chosen === "string" && KIND_IDS.has(chosen)) return chosen as WareKind;
  if (id && PLACED[id]) return PLACED[id]!;
  if (/\b(corpse|carcass|bones) of\b/.test(thing.name)) return "other";
  const caps = capsFor(id, thing);
  const any = (...list: Capability[]) => list.some((c) => caps.has(c));
  if ((id && AMMO.has(id)) || caps.has("ammo")) return "ammo";
  if (thing.medicine || any("medical", "antidote")) return "medicine";
  if (thing.food) return thing.food.alcohol ? "alcohol" : thing.food.drink || !thing.food.nutrition ? "drinks" : "food";
  if (thing.radio) return "radios";
  if (thing.lamp) return "lights";
  if (thing.weapon) return "weapons";
  if (thing.wearable && (thing.wearable.carry || thing.container) || thing.container) return "bags";
  if (thing.armor) return "armor";
  if (thing.wearable) return "clothing";
  if (thing.attrs?.torch || caps.has("light")) return "lights";
  if (any("trap", "bedding", "shelter", "cookware", "seed", "fishing", "lure", "signal", "deterrent", "purify", "climb")) return "outdoors";
  if (any("repair", "sharpen", "gun_care", "bow_care", "unlock", "dig", "hammer", "pry", "blade", "ignite", "scope", "charger", "lubricant", "power")) return "tools";
  if (thing.attrs?.text !== undefined || /\b(book|note|letter|map|paper|magazine|journal|postcard)\b/.test(thing.name)) return "reading";
  if (any("material", "binding", "hide")) return "materials";
  if (any("fuel")) return "outdoors";
  return "other";
}

/** The icon that stands for an item: its kind's, or a closer one where a glance should tell them apart. */
export function wareIcon(id: string | undefined, thing: Thing | undefined = id ? TEMPLATES[id] : undefined): string {
  const kind = wareKind(id, thing);
  const base = WARE_KINDS.find((k) => k.id === kind)!.icon;
  if (!thing) return base;
  const caps = capsFor(id, thing);
  const has = (c: Capability) => caps.has(c);
  if (/\b(corpse|carcass|bones) of\b/.test(thing.name)) return "skull";
  if (kind !== "ammo" && has("currency")) return "coin";
  if (kind === "weapons") {
    if (thing.weapon?.ammo) return thing.weapon.ammo.startsWith("ammo_") ? "gun" : "bow";
    return has("blade") || thing.weapon?.styles?.some((x) => x === "slash" || x === "stab") ? "sword" : "hammer";
  }
  if (kind === "tools") return has("binding") ? "rope" : has("write") ? "note" : has("unlock") && !has("blade") && !has("pry") ? "key" : has("dig") ? "shovel" : has("ignite") ? "flame" : has("power") || has("charger") ? "plug" : has("scope") ? "eye" : has("hammer") ? "hammer" : base;
  if (kind === "outdoors") return has("fishing") ? "fish" : has("fuel") || has("signal") || has("cookware") ? "flame" : has("seed") || id === "pdx_seed_packet" ? "leaf" : has("climb") ? "rope" : has("purify") ? "drop" : base;
  if (kind === "materials") return has("binding") ? "rope" : base;
  if (kind === "lights") return thing.attrs?.torch || thing.lamp?.flame ? "flame" : base;
  if (kind === "other") return has("wheels") ? "bike" : has("music") ? "music" : base;
  return base;
}

// ---------- Wares ----------

export interface Ware { id: string; name: string; price: string; left: number }

/** Up to this many wares are simply listed; more are summed up by kind. */
const SHORT_LIST = 15;

/**
 * The body of 'list [what]': everything for a small stall, a summary by kind for a big one,
 * or just the wares of a kind ('list weapons') or matching a word ('list knife').
 */
export function wareList(wares: Ware[], asked: string): { body: string; miss?: string } {
  const q = asked.trim().toLowerCase();
  if (q === "all" || (!q && wares.length <= SHORT_LIST)) return { body: wareRows(wares) };
  if (q) {
    const kind = kindNamed(q);
    const hits = kind ? wares.filter((w) => wareKind(w.id) === kind.id)
      : wares.filter((w) => w.name.toLowerCase().includes(q) || (TEMPLATES[w.id]?.keywords ?? []).some((k) => k === q));
    if (hits.length) return { body: wareRows(hits) };
  }
  const width = Math.max(...WARE_KINDS.map((k) => k.id.length));
  const rows = WARE_KINDS.flatMap((k) => {
    const of = wares.filter((w) => wareKind(w.id) === k.id && w.left > 0);
    if (!of.length) return [];
    const names = of.slice(0, 3).map((w) => w.name.replace(/^(a|an|the|some) /, ""));
    return [`  ${mk("cmd", `list ${k.id}`)}${" ".repeat(width - k.id.length)}  ${names.join(", ")}${of.length > 3 ? ` and ${of.length - 3} more` : ""}`];
  });
  return { body: rows.join("\n") || "  Nothing left today.", miss: q || undefined };
}

function wareRows(wares: Ware[]): string {
  const name = Math.max(...wares.map((w) => w.name.length)), price = Math.max(...wares.map((w) => w.price.length));
  return wares.map((w) => `  ${w.name.padEnd(name)}  ${w.price.padEnd(price)}  ${w.left > 0 ? `x${w.left}` : "sold out"}`).join("\n");
}

// ---------- Recipes ----------

/** What to type for a recipe: its keyword, or its full name when two share a keyword (the spears). */
export function recipeWord(r: Recipe): string {
  const word = r.keywords[0]!;
  if (RECIPES.filter((x) => x.keywords[0] === word).length < 2) return word;
  return (TEMPLATES[r.makes]?.name ?? word).replace(/^(a|an|the|some) /, "");
}

/** The recipe book: what you can make right now, what's one thing short, and the rest by name. */
export function recipeBook(missing: (r: Recipe) => string[], all: boolean, only: (r: Recipe) => boolean = () => true): string {
  const rows = (list: Recipe[], text: (r: Recipe) => string) => {
    const width = Math.max(...list.map((r) => recipeWord(r).length));
    return list.map((r) => `  ${mk("cmd", `craft ${recipeWord(r)}`)}${" ".repeat(width - recipeWord(r).length)}  ${text(r)}`);
  };
  if (all) return [mk("head", "Everything you know how to make"), ...rows(RECIPES.filter(only), (r) => r.desc)].join("\n");
  const ready: Recipe[] = [], close: { r: Recipe; needs: string }[] = [], rest: Recipe[] = [];
  for (const r of RECIPES.filter(only)) {
    const m = missing(r);
    if (!m.length) ready.push(r);
    else if (m.length === 1 && r.uses.length + (r.tools?.length ?? 0) > 1) close.push({ r, needs: m[0]! });
    else rest.push(r);
  }
  const lines: string[] = [];
  if (ready.length) lines.push(mk("head", "You can make now"), ...rows(ready, (r) => r.desc));
  if (close.length) lines.push(mk("head", "One thing short"), ...rows(close.map((c) => c.r), (r) => `needs ${close.find((c) => c.r === r)!.needs}`));
  if (rest.length) lines.push(mk("head", ready.length || close.length ? "You also know" : "You know how to make"), `  ${rest.map(recipeWord).join(", ")}`);
  if (only(RECIPES.find((r) => !r.place)!)) lines.push(`Meals: ${mk("cmd", "cook recipes")}. Remedies: ${mk("cmd", "recipes medicine")}. Brewing: ${mk("cmd", "brew recipes")}. Distillation: ${mk("cmd", "distill recipes")}.`);
  return lines.join("\n");
}
