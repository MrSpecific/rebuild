// Long lists made readable: a trader's wares by kind, and the recipe book by what you can make now.

import { RECIPES, TEMPLATES, type Recipe, type Template } from "./content";
import { t as mk } from "./markup";

// ---------- Wares ----------

/** The kinds a trader's wares are sorted into, in the order shown. The words work after 'list'. */
export const WARE_KINDS = [
  { id: "food", words: ["food", "foods", "eats", "meals", "groceries"] },
  { id: "drinks", words: ["drinks", "drink", "beverages", "water"] },
  { id: "alcohol", words: ["alcohol", "booze", "liquor", "beer", "spirits"] },
  { id: "medicine", words: ["medicine", "medicines", "meds", "medical", "drugs"] },
  { id: "weapons", words: ["weapons", "weapon", "guns", "firearms", "arms"] },
  { id: "ammo", words: ["ammo", "ammunition", "rounds", "bullets"] },
  { id: "clothing", words: ["clothing", "clothes", "armor", "armour"] },
  { id: "bags", words: ["bags", "bag", "packs"] },
  { id: "lights", words: ["lights", "light", "lamps", "lanterns"] },
  { id: "radios", words: ["radios", "radio"] },
  { id: "supplies", words: ["supplies", "tools", "materials", "parts", "other", "misc"] },
] as const;
export type WareKind = (typeof WARE_KINDS)[number]["id"];

const AMMO = new Set(Object.values(TEMPLATES).flatMap((tpl) => (tpl.weapon?.ammo ? [tpl.weapon.ammo] : [])));

export function wareKind(id: string, tpl: Template | undefined = TEMPLATES[id]): WareKind {
  if (!tpl) return "supplies";
  if (AMMO.has(id)) return "ammo";
  if (tpl.medicine || id === "bandage") return "medicine";
  if (tpl.food) return tpl.food.alcohol ? "alcohol" : tpl.food.drink ? "drinks" : "food";
  if (tpl.radio) return "radios";
  if (tpl.lamp) return "lights";
  if (tpl.weapon) return "weapons";
  if (tpl.wearable?.carry) return "bags";
  if (tpl.armor || tpl.wearable) return "clothing";
  return "supplies";
}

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
    const kind = WARE_KINDS.find((k) => (k.words as readonly string[]).includes(q));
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
export function recipeBook(missing: (r: Recipe) => string[], all: boolean): string {
  const rows = (list: Recipe[], text: (r: Recipe) => string) => {
    const width = Math.max(...list.map((r) => recipeWord(r).length));
    return list.map((r) => `  ${mk("cmd", `craft ${recipeWord(r)}`)}${" ".repeat(width - recipeWord(r).length)}  ${text(r)}`);
  };
  if (all) return [mk("head", "Everything you know how to make"), ...rows(RECIPES, (r) => r.desc)].join("\n");
  const ready: Recipe[] = [], close: { r: Recipe; needs: string }[] = [], rest: Recipe[] = [];
  for (const r of RECIPES) {
    const m = missing(r);
    if (!m.length) ready.push(r);
    else if (m.length === 1 && r.uses.length + (r.tools?.length ?? 0) > 1) close.push({ r, needs: m[0]! });
    else rest.push(r);
  }
  const lines: string[] = [];
  if (ready.length) lines.push(mk("head", "You can make now"), ...rows(ready, (r) => r.desc));
  if (close.length) lines.push(mk("head", "One thing short"), ...rows(close.map((c) => c.r), (r) => `needs ${close.find((c) => c.r === r)!.needs}`));
  if (rest.length) lines.push(mk("head", ready.length || close.length ? "You also know" : "You know how to make"), `  ${rest.map(recipeWord).join(", ")}`);
  lines.push(`Meals are in ${mk("cmd", "cook recipes")}.`);
  return lines.join("\n");
}
