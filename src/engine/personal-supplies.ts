/** Real possessions reserved for personal needs, and the remainder available for trade. */
import { capsOf } from "./capabilities";
import { CURRENCIES, currencyOfTemplate } from "./currencies";
import { isCargo } from "./runs";
import { opinionOf } from "./relationships";
import { qualityRank } from "./quality";
import { portionCount } from "./portions";
import { wareKind } from "./listing";
import { packOrder } from "./stacks";
import { tastesOf } from "./trader-tastes";
import type { AreaState } from "./state";
import type { Entity } from "./types";
const count = (i: Entity) => i.item?.qty ?? 1;
const equipped = (p: Entity, i: Entity) => [p.equipment?.weapon, p.equipment?.armor, p.equipment?.offhand, ...Object.values(p.equipment?.gear ?? {})].includes(i.id);

interface Need { key: string; limit: number; discretionary?: boolean }

/** The same needs drive both keeping possessions and interest in buying more. */
export function personalNeeds(s: AreaState, npc: Entity, item: Entity): Need[] {
  const out: Need[] = [];
  const kind = wareKind(item.template, item);
  const usable = portionCount(item) > 0;
  if (usable && kind === "food" && (item.food?.nutrition ?? 0) > 0) out.push({ key: "food", limit: 3 });
  if (usable && kind === "drinks" && (item.food?.water ?? 0) > 0) out.push({ key: "water", limit: 3 });
  if (usable && (item.attrs?.heals || item.medicine)) out.push({ key: "medicine", limit: 2 });
  if (kind === "ammo" && s.held(npc.id).some(i => i.weapon?.ammo === item.template)) out.push({ key: `ammo:${item.template}`, limit: 30 });
  if (item.weapon && !npc.equipment?.weapon) out.push({ key: "defense", limit: 1 });
  if (item.armor && !npc.equipment?.armor) out.push({ key: "armor", limit: 1 });
  if (item.wearable && !npc.equipment?.gear?.[item.wearable.slot]) out.push({ key: `wear:${item.wearable.slot}`, limit: 1 });
  if (item.radio) out.push({ key: "radio", limit: 1 });
  if (item.lamp) out.push({ key: "lamp", limit: 1 });
  const caps = capsOf(item);
  for (const cap of ["blade", "ignite", "repair", "purify", "bottle"] as const) if (caps.has(cap)) out.push({ key: `tool:${cap}`, limit: 1 });
  if ((usable || !["food", "drinks", "medicine"].includes(kind)) && tastesOf(npc).wants.has(kind)) out.push({ key: `interest:${kind}`, limit: kind === "materials" ? 8 : kind === "ammo" ? 20 : 2, discretionary: true });
  return out;
}

export const addNeeds = (have: Map<string, number>, wants: Need[], quantity: number) => {
  for (const need of wants) have.set(need.key, (have.get(need.key) ?? 0) + quantity);
};

/** Close friends may share discretionary extras, but never essentials or explicit keepsakes. */
export function personalSurplus(s: AreaState, npc: Entity, player?: Entity, now = s.now): { item: Entity; quantity: number }[] {
  const close = !!player && opinionOf(npc, player, now) >= 40;
  const keeps = new Set((npc.attrs?.keepItems as string[] | undefined) ?? []);
  const held = s.held(npc.id), eligible = new Set(held.filter(i => i.item && !i.fixed && !isCargo(i) && !s.contents(i.id).length).map(i => i.id)), reserved = new Map<string, number>();
  const keep = (i: Entity) => !eligible.has(i.id) || equipped(npc, i) || !!(i.attrs?.notForSale || i.attrs?.keepsake || i.radio?.on || i.lamp?.on)
    || keeps.has(i.id) || !!i.template && keeps.has(i.template);
  for (const item of held.filter(keep)) addNeeds(reserved, personalNeeds(s, npc, item), count(item));
  const spareCandidates = packOrder(held.filter(i => !keep(i))).sort((a, b) => qualityRank(b) - qualityRank(a)
    || Number(a.attrs?.worn ?? 0) - Number(b.attrs?.worn ?? 0));
  return spareCandidates.flatMap(item => {
    const wants = personalNeeds(s, npc, item);
    const reserve = Math.min(count(item), Math.max(0, ...wants.map(need =>
      (close && need.discretionary ? Math.ceil(need.limit / 2) : need.limit) - (reserved.get(need.key) ?? 0))));
    addNeeds(reserved, wants, reserve);
    const quantity = count(item) - reserve;
    return quantity ? [{ item, quantity }] : [];
  });
}

export function personalStock(s: AreaState, npc: Entity, player?: Entity, now = s.now) {
  return personalSurplus(s, npc, player, now).filter(x => !currencyOfTemplate(x.item.template));
}

/** Ammunition and scrap used as money can also be supplies they need to keep. */
export function personalFunds(s: AreaState, npc: Entity, player: Entity, id: string, now: number): number {
  return personalSurplus(s, npc, player, now).filter(x => x.item.template === CURRENCIES[id]?.template).reduce((n, x) => n + x.quantity, 0);
}

