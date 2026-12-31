/** Contents belong to a physical item, not to a merged stack. */
import { qualityRank } from "./quality";
import { emptyPlasticBottle } from "./plastic-bottles";
import type { AreaState } from "./state";
import type { Entity } from "./types";
import { tripOf } from "./trips";

export function portionCount(item: Entity): number { return item.portions?.remaining ?? item.item?.qty ?? 1; }
export function portionText(item: Entity): string {
  const p = item.portions;
  if (!p) return "";
  const fill = p.remaining === 0 ? "empty" : p.remaining === p.total ? "full" : p.remaining * 2 === p.total ? "half full" : "partly full";
  return `${fill}; ${p.remaining}/${p.total} servings`;
}
export function displayItem(item: Entity): string {
  return item.name + (item.portions ? ` (${portionText(item)})` : "");
}

/** Consume exactly these contents. Leftover packaging and contents retain their identity. */
export function consumePortions(s: AreaState, item: Entity, count = 1): boolean {
  if (!s.get(item.id) || !Number.isInteger(count) || count < 1 || portionCount(item) < count) return false;
  const p = item.portions;
  if (p) {
    const before = p.remaining;
    p.remaining -= count;
    if (!p.remaining && item.attrs?.plasticBottle) {
      emptyPlasticBottle(item);
      s.touch(item);
      return true;
    }
    if (item.item) {
      item.item.weight = Math.round((p.emptyWeight + (item.item.weight - p.emptyWeight) * p.remaining / before) * 10_000) / 10_000;
      // A vessel is worth having empty.
      if (!item.attrs?.vessel) item.item.value = Math.round(item.item.value * p.remaining / before * 10_000) / 10_000;
    }
    if (!p.remaining && item.attrs?.vessel) { delete item.attrs.effects; item.name = item.name.replace(/ of cloudy water$/, ""); }
    if (p.remaining || p.keepEmpty) { s.touch(item); return true; }
  } else if ((item.item?.qty ?? 1) > count) {
    item.item!.qty! -= count;
    s.touch(item);
    return true;
  }
  if (item.loc.in) s.unequipIfNeeded(item.loc.in, item.id);
  s.remove(item.id);
  return true;
}

export function ingredientItems(s: AreaState, actor: Entity, id: string, accept: (item: Entity) => boolean = () => true): Entity[] {
  const trip = tripOf(s, actor);
  return [...s.held(actor.id), ...(trip && trip.goal.kind !== "shift" ? [] : s.here())].filter((e) => e.kind === "item" && !e.fixed && e.template === id && portionCount(e) > 0 && accept(e))
    .sort((a, b) => Number(!!a.loc.area) - Number(!!b.loc.area) || qualityRank(a) - qualityRank(b));
}
export function ingredientCount(s: AreaState, actor: Entity, id: string, accept?: (item: Entity) => boolean): number {
  return ingredientItems(s, actor, id, accept).reduce((n, e) => n + portionCount(e), 0);
}
export function consumeIngredients(s: AreaState, actor: Entity, needs: { id: string; qty: number }[], accept?: (item: Entity) => boolean): boolean {
  const totals = new Map<string, number>();
  for (const { id, qty } of needs) totals.set(id, (totals.get(id) ?? 0) + qty);
  if ([...totals].some(([id, qty]) => !Number.isInteger(qty) || qty < 1 || ingredientCount(s, actor, id, accept) < qty)) return false;
  for (const [id, qty] of totals) {
    let left = qty;
    for (const item of ingredientItems(s, actor, id, accept)) {
      const take = Math.min(left, portionCount(item));
      if (take) consumePortions(s, item, take);
      left -= take;
      if (!left) break;
    }
  }
  return true;
}

/** Bottles scavenged from the world may already have been opened; shops sell full ones. */
export function discoverPortions(s: AreaState, item: Entity): void {
  if (item.portions?.keepEmpty && item.portions.total > 1 && item.portions.remaining === item.portions.total && s.rng.next() < 0.35) {
    consumePortions(s, item, s.rng.die(item.portions.total - 1));
  }
}
