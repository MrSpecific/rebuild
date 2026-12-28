/** Shared, purpose-specific supply matching for errands, jobs and NPC provisions. */
import { can } from "./capabilities";
import { TEMPLATES, wouldDo } from "./content";
import type { AreaState } from "./state";
import type { Entity } from "./types";

export const roundSupply = (n: number): number => Math.round(n * 1e6) / 1e6;

/** Actual pieces needed for one requested unit. Shafts/sticks are kindling, not whole armfuls. */
export function supplyBundle(request: string, template: string): number {
  return request === "firewood" && template === "wood_shaft" ? 10 : 1;
}

export function supplyUnits(request: string, item: Entity): number {
  if (item.fixed || !item.template || !wouldDo(request).includes(item.template)) return 0;
  // An empty container can be the request itself; only consumable contents need portions.
  if (TEMPLATES[request]?.food && item.portions && item.portions.remaining <= 0) return 0;
  if (item.durability !== undefined && Number(item.attrs?.worn ?? 0) >= item.durability) return 0;
  if (request === "matches" && !can(item, "ignite")) return 0;
  if ((request === "canned_food" || request === "water_bottle") &&
      (item.attrs?.effects as { status: string }[] | undefined)?.some(e => ["sick", "poisoned"].includes(e.status))) return 0;
  return 1 / supplyBundle(request, item.template);
}

export function supplyItems(items: Entity[], request: string): Entity[] {
  const ids = wouldDo(request);
  return items.filter(e => supplyUnits(request, e) > 0)
    .sort((a, b) => ids.indexOf(a.template!) - ids.indexOf(b.template!));
}

export function countSupplies(items: Entity[], request: string): number {
  return roundSupply(items.reduce((n, e) => n + supplyUnits(request, e) * (e.item?.qty ?? 1), 0));
}

export interface SupplyTake { item: Entity; qty: number }

/** Reserve exact items first, then alternatives; an item cannot satisfy two objectives. */
export function planSupplies(items: Entity[], needs: ReadonlyMap<string, number>): { have: Map<string, number>; takes: SupplyTake[]; ready: boolean } {
  const remaining = new Map(items.map(e => [e.id, e.item?.qty ?? 1]));
  const have = new Map<string, number>();
  const takes: SupplyTake[] = [];
  for (const exact of [true, false]) for (const [request, need] of needs) {
    for (const item of supplyItems(items, request)) {
      if ((item.template === request) !== exact) continue;
      const left = roundSupply(need - (have.get(request) ?? 0));
      if (left <= 0) break;
      const unit = supplyUnits(request, item);
      const qty = Math.min(remaining.get(item.id) ?? 0, Math.ceil(roundSupply(left / unit)));
      if (!qty) continue;
      remaining.set(item.id, remaining.get(item.id)! - qty);
      have.set(request, roundSupply((have.get(request) ?? 0) + qty * unit));
      takes.push({ item, qty });
    }
  }
  return { have, takes, ready: [...needs].every(([t, n]) => (have.get(t) ?? 0) >= n) };
}

/** Consume the planned instances, including partial stacks, from the supplied holders. */
export function consumeSupplies(s: AreaState, holders: Entity[], takes: SupplyTake[]): void {
  for (const { item, qty } of takes) {
    const holder = holders.find(who => s.held(who.id).some(e => e.id === item.id));
    if (holder) s.consumeItem(holder.id, item, qty);
  }
}
