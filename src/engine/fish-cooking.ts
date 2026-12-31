/** Species survives cooking without multiplying ingredient templates or recipes. */
import { FISH_SPECIES } from "./fishing-habitat";
import { ingredientItems, portionCount } from "./portions";
import type { AreaState } from "./state";
import type { Entity } from "./types";

export interface FishOrigins { species: string[]; unidentified: boolean }
function origins(item: Entity): FishOrigins | undefined {
  const saved = item.attrs?.cookedFish as FishOrigins | undefined;
  if (saved) return { species: saved.species.filter(id => !!FISH_SPECIES[id]), unidentified: saved.unidentified };
  const caught = item.attrs?.catch as { species?: string } | undefined;
  if (caught?.species && FISH_SPECIES[caught.species]) return { species: [caught.species], unidentified: false };
  if (item.food && /fish|canned_tuna|canned_sardines/.test(item.template ?? "")) return { species: [], unidentified: true };
}
export function fishOrigins(items: Entity[]): FishOrigins | undefined {
  const fish = items.map(origins).filter((o): o is FishOrigins => !!o);
  return fish.length ? { species: [...new Set(fish.flatMap(f => f.species))].sort(), unidentified: fish.some(f => f.unidentified) } : undefined;
}
/** Select the same actual copies, in the same order, that consumeIngredients will use. */
export function cookingFish(s: AreaState, p: Entity, needs: { id: string; qty: number }[], accept?: (item: Entity) => boolean): FishOrigins | undefined {
  const items: Entity[] = [];
  for (const need of needs) {
    let left = need.qty;
    for (const item of ingredientItems(s, p, need.id, accept)) {
      if (left <= 0) break;
      items.push(item); left -= portionCount(item);
    }
  }
  return fishOrigins(items);
}
export function nameFishMeal(s: AreaState, meal: Entity, source: FishOrigins | undefined): void {
  if (!source?.species.length) return;
  const names = source.species.map(id => FISH_SPECIES[id]!.name);
  const label = source.unidentified || names.length > 1 ? "mixed fish" : names[0]!;
  meal.name = /\bfish\b/i.test(meal.name) ? meal.name.replace(/\bfish\b/gi, label)
    : /river chowder/.test(meal.name) ? meal.name.replace("river chowder", `${label} chowder`) : `${meal.name} with ${label}`;
  meal.desc = meal.desc.replace(/\briver fish\b|\bfish\b/gi, word => word[0] === word[0]!.toUpperCase() ? label[0]!.toUpperCase() + label.slice(1) : label)
    + ` Made with ${names.join(" and ")}${source.unidentified ? " and other fish" : ""}.`;
  meal.keywords = [...new Set([...meal.keywords, meal.name.replace(/^(?:a|an|the) /, "").toLowerCase(), ...names.flatMap(name => [name.toLowerCase(), ...name.toLowerCase().split(" ")])])];
  (meal.attrs ??= {}).cookedFish = { species: [...source.species], unidentified: source.unidentified };
  s.touch(meal);
}

/** A named species narrows the consumed fish, not just the resulting label. */
export function fishCookingQuery(query: string): { query: string; accept?: (item: Entity) => boolean } {
  const names = [...new Set([...Object.values(FISH_SPECIES).map(f => f.name.toLowerCase()), "trout", "bass", "perch", "rockfish", "catfish"])]
    .sort((a, b) => b.length - a.length);
  const found = names.find(name => new RegExp(`\\b${name}\\b`).test(query));
  if (!found) return { query };
  const matching = new Set(Object.values(FISH_SPECIES).filter(f => f.name.toLowerCase() === found || new RegExp(`\\b${found}\\b`).test(f.name.toLowerCase())).map(f => f.id));
  return { query: query.replace(new RegExp(`\\b${found}\\b`, "g"), "fish"), accept: item => {
    const source = origins(item);
    return !source || !source.unidentified && source.species.length > 0 && source.species.every(id => matching.has(id));
  } };
}
