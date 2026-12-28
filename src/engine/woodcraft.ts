/** Preparing and tending a camp uses real, accessible wood, never arbitrary flammable gear. */
import { breakInProblem } from "./bases";
import { HOUR } from "./config";
import { sceneryCookingHere } from "./interact";
import { campfireHere, feedCampfire, fireFuelRoom } from "./fire";
import { supplyBundle, supplyItems, supplyUnits } from "./supplies";
import { AreaState, Out } from "./state";
import type { Entity } from "./types";

export function usableWood(s: AreaState, me: Entity, pool: Entity[]): Entity[] {
  return pool.filter(e => e.kind === "item" && !e.fixed && !e.container && supplyUnits("firewood", e) > 0 && !breakInProblem(s, me, e));
}

const pieces = (items: Entity[]) => items.reduce((n, e) => n + (e.item?.qty ?? 1), 0);
const woodName = (template: string, qty: number) => template === "plank" ? `${qty} plank${qty === 1 ? "" : "s"}`
  : template === "wood_shaft" ? `${qty} small stick${qty === 1 ? "" : "s"}` : `${qty} armful${qty === 1 ? "" : "s"} of firewood`;

/** Category names pool loose copies; an explicit instance keeps its own stack selected. */
function woodSelection(s: AreaState, items: Entity[], query: string): { items: Entity[]; qty: number } | undefined {
  const match = /^(?:(all|\d+)\s+)?(?:(?:the|my|a|an|some)\s+)?(.+)$/i.exec(query.trim());
  if (!match) return undefined;
  const name = match[2]!.toLowerCase();
  const template = /^(?:planks?|boards?|timber)$/.test(name) ? "plank"
    : /^(?:sticks?|small sticks?|shafts?|wooden shafts?)$/.test(name) ? "wood_shaft"
    : /^(?:wood|firewood|kindling)$/.test(name) ? "firewood" : undefined;
  const one = template ? undefined : s.find(name, items);
  const selected = template ? items.filter(e => e.template === template) : one ? [one] : [];
  const qty = match[1]?.toLowerCase() === "all" ? pieces(selected) : match[1] ? Number(match[1])
    : supplyBundle("firewood", template ?? one?.template ?? "");
  return { items: selected, qty };
}

function useWood(s: AreaState, me: Entity, items: Entity[], qty: number): void {
  for (const item of items) {
    const take = Math.min(qty, item.item?.qty ?? 1);
    if (take <= 0) break;
    if (s.held(me.id).some(e => e.id === item.id)) s.consumeItem(me.id, item, take);
    else if ((item.item?.qty ?? 1) > take) { item.item!.qty! -= take; s.touch(item); }
    else s.remove(item.id);
    qty -= take;
  }
}

export function bundleWood(s: AreaState, me: Entity, pool: Entity[], args: string, now: number): Out {
  const out = new Out();
  const selected = woodSelection(s, usableWood(s, me, pool).filter(e => e.template !== "firewood"), args);
  const help = "Try 'bundle planks' (one plank per armful) or 'bundle sticks' (ten small sticks per armful). You can specify a quantity, or 'bundle all planks'.";
  if (!selected || !selected.items.length) return out.to(me.id, `You need planks or small sticks within reach. ${help}`);
  const { items } = selected, template = items[0]!.template!, size = supplyBundle("firewood", template);
  const qty = /^all\s/i.test(args.trim()) ? Math.floor(selected.qty / size) * size : selected.qty;
  if (!Number.isSafeInteger(qty) || qty < 1 || qty > 1000) return out.to(me.id, "Bundle between 1 and 1000 pieces at a time.");
  if (qty % size) return out.to(me.id, `Bundle small sticks in groups of ${size}. You haven't used any wood.`);
  if (pieces(items) < qty) return out.to(me.id, `You need ${woodName(template, qty)}; you have ${pieces(items)} within reach.`);
  useWood(s, me, items, qty);
  const made = s.give(me, "firewood", now, qty / size);
  const action = template === "plank" ? "break down" : "gather";
  return out.to(me.id, `You ${action} ${woodName(template, qty)} and stack the pieces into ${woodName("firewood", qty / size)}. It's ready for a fire.`)
    .room(`${me.name} gathers wood into neat bundles.`, me.id)
    .event({ type: "craft", at: now, actor: me.id, target: made.id, text: `${me.name} bundled ${woodName(template, qty)} into firewood` });
}

export function stokeFire(s: AreaState, me: Entity, pool: Entity[], args: string, now: number): Out {
  const out = new Out();
  const match = /^(?:(?:the\s+)?(?:fire|campfire|cookfire|bonfire))?(?:\s*(?:with|using)\s+(.+))?$/i.exec(args.trim());
  if (!match) return out.to(me.id, "Try 'stoke fire' or 'stoke fire with 2 planks'.");
  const fire = campfireHere(s);
  if (!fire) return out.to(me.id, sceneryCookingHere(s) || s.area.tags?.includes("fire")
    ? "The cooking fire here is already tended; it doesn't need your wood."
    : "There's no burning campfire here to stoke. 'build fire' starts a new one.");
  if (!fire.decay) return out.to(me.id, "That fire is already tended; it doesn't need your wood.");
  if (now >= fire.decay.startedAt + (fire.decay.stages[0]?.hours ?? 0) * HOUR) return out.to(me.id, "The fire has burned out. 'build fire' starts a new one.");
  const wood = usableWood(s, me, pool);
  const choices = supplyItems(wood, "firewood").filter(e => pieces(wood.filter(x => x.template === e.template)) >= supplyBundle("firewood", e.template!));
  const first = choices.find(e => (e.template === "plank" ? 2 : 1) * s.config.fire.fuelHours <= fireFuelRoom(s, fire, now)) ?? choices[0];
  const selected = match[1] ? woodSelection(s, wood, match[1]) : first
    ? { items: wood.filter(e => e.template === first.template), qty: supplyBundle("firewood", first.template!) } : undefined;
  if (!selected?.items.length) return out.to(me.id, "You need firewood, a plank, or ten small sticks within reach to feed the fire.");
  const { items, qty } = selected, template = items[0]!.template!;
  if (!Number.isSafeInteger(qty) || qty < 1 || qty > 1000) return out.to(me.id, "Add between 1 and 1000 pieces of wood at a time.");
  if (pieces(items) < qty) return out.to(me.id, `You need ${woodName(template, qty)}; you have ${pieces(items)} within reach.`);
  const hours = qty * (template === "plank" ? 2 : supplyUnits("firewood", items[0]!)) * s.config.fire.fuelHours;
  if (hours > fireFuelRoom(s, fire, now) + 1e-6) return out.to(me.id, "The fire doesn't need that much wood yet. Add less, or let it burn down a little first.");
  if (!feedCampfire(s, fire, hours, now)) return out.to(me.id, "The fire has burned out. 'build fire' starts a new one.");
  useWood(s, me, items, qty);
  const minutes = Math.round(hours * 60), time = minutes < 60 ? `${minutes} minutes` : `${Math.round(hours * 100) / 100} hour${hours === 1 ? "" : "s"}`;
  return out.to(me.id, `You settle ${woodName(template, qty)} over the coals. The fire crackles and brightens, with about ${time} more burn time.`)
    .room(`${me.name} feeds wood into the campfire. Sparks lift above the coals.`, me.id)
    .event({ type: "fire", at: now, actor: me.id, target: fire.id, text: `${me.name} stoked the campfire with ${woodName(template, qty)}` });
}
