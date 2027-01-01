import { itemHandling, type ItemHandling } from "./item-handling";
import { itemTags, type ItemTags } from "./item-card";
/** Pending pickup choices refer to real items, never copies or promises of new loot. */
import { atHand } from "./carry";
import { comparer, markOf, type Mark } from "./compare";
import { wareIcon } from "./listing";
import { t as mk } from "./markup";
import { rowName } from "./portions";
import { canSee } from "./stealth";
import { isAlive, isAwake, isBody, newId, type AreaState, type Out } from "./state";
import type { Entity } from "./types";

/** Sleeping players and awake people are not loot containers. */
export const searchableNpc = (e: Entity, now: number): boolean => e.kind === "npc" && isAlive(e) && (!isAwake(e, now) || !!e.conditions?.bound);

/** Belongings plus recoverable projectiles left here by attacks against this particular body. */
export function lootItems(s: AreaState, source: Entity): Entity[] {
  const target = isBody(source) ? source.attrs?.wasId : undefined;
  const nearby = typeof target === "string" ? s.here().filter(e => e.attrs?.projectileTarget === target) : [];
  return [...s.contents(source.id), ...nearby].filter(e => e.kind === "item" && !e.fixed);
}

export interface LootChoice {
  id: string;
  from?: string;
  /** Game-clock deadline, scaled from real seconds. Internal only; not shown in LootView. */
  npcGraceUntil?: number;
}
export interface LootOffer { id: string; area: string; title: string; choices: LootChoice[]; /** You've taken something from it: declining the rest is "done", not "none". */ taken?: boolean }
export interface LootView {
  id: string;
  title: string;
  canTake: boolean;
  taken: boolean;
  weight: number;
  capacity: number;
  items: (ItemTags & { id: string; number: number; name: string; description: string; source: string; weight: number; icon: string; /** It takes this many people to lift. */ lift?: number; handling?: ItemHandling; /** Better or worse than what you have. */ vs?: Mark })[];
}

interface PlacedItemClaim { player: string; area: string; visit: string }

/** Respect gear a player deliberately leaves here for this stay, independently of search choices. */
export function respectPlayerItem(s: AreaState, player: Entity, item: Entity): void {
  if (!player.player || player.attrs?.afar || player.loc.area !== s.area.id || item.loc.area !== s.area.id) return;
  player.player.pickupVisit ??= newId("stay");
  (item.attrs ??= {}).placedBy = { player: player.id, area: s.area.id, visit: player.player.pickupVisit } satisfies PlacedItemClaim;
  s.touch(player); s.touch(item);
}

/** An absent player, a moved item, or a later visit cannot revive an old claim. */
export function respectedBy(s: AreaState, item: Entity): string | undefined {
  const claim = item.attrs?.placedBy as PlacedItemClaim | undefined;
  if (!claim || claim.area !== s.area.id || item.loc.area !== s.area.id) return;
  const player = s.get(claim.player);
  return player?.player && player.loc.area === s.area.id && player.player.pickupVisit === claim.visit ? player.id : undefined;
}

/** NPCs respect placed gear for the owner's stay and discoveries for their brief grace period. */
export function protectedPickup(s: AreaState, item: Entity, now: number): boolean {
  if (respectedBy(s, item)) return true;
  return s.here().some(p => p.player?.lootOffer?.area === s.area.id && p.player.lootOffer.choices.some(c =>
    c.id === item.id && (c.npcGraceUntil ?? 0) > now &&
    (c.from ? item.loc.in === c.from : item.loc.area === s.area.id)));
}

/** Once picked up, dropping the same instance should not restore its old grace period. */
export function releasePickup(s: AreaState, id: string): void {
  const item = s.get(id);
  if (item?.attrs && (item.attrs.placedBy || item.attrs.projectileTarget)) {
    delete item.attrs.placedBy;
    delete item.attrs.projectileTarget;
    s.touch(item);
  }
  for (const p of s.here()) {
    const choice = p.player?.lootOffer?.choices.find(c => c.id === id);
    if (choice?.npcGraceUntil) { choice.npcGraceUntil = 0; s.touch(p); }
  }
}

/** Check the original location as well as identity: a moved item is no longer offered. */
export function offeredItem(s: AreaState, me: Entity, choice: LootChoice): Entity | undefined {
  const item = s.get(choice.id);
  if (!item || item.kind !== "item" || item.fixed) return;
  if (!choice.from) return item.loc.area === s.area.id && canSee(s, me, item, s.now) ? item : undefined;
  const source = s.get(choice.from);
  if (!source || item.loc.in !== source.id || source.container?.closed) return;
  if (source.kind === "player" || source.kind === "npc" && !searchableNpc(source, s.now)) return;
  if (source.container?.group && source.container.group !== me.player?.group && source.construction?.owner !== me.id) return;
  if (source.construction && (!source.construction.rooms || source.container?.owner && source.construction.owner !== me.id && (!source.container.group || source.container.group !== me.player?.group))) return;
  if (!source.container && !searchableNpc(source, s.now)) return;
  if (!(source.loc.area === s.area.id && canSee(s, me, source, s.now)) && !atHand(s, me).includes(source)) return;
  return item;
}

export function lootView(s: AreaState, me: Entity): LootView | undefined {
  const offer = me.player?.lootOffer;
  if (!offer || offer.area !== s.area.id) return;
  const against = comparer(s, me);
  const items = offer.choices.flatMap((choice, i) => {
    const item = offeredItem(s, me, choice);
    if (!item) return [];
    const source = choice.from ? s.get(choice.from) : undefined;
    const equipped = source?.equipment && [source.equipment.weapon, source.equipment.offhand, source.equipment.armor, ...Object.values(source.equipment.gear ?? {})].includes(item.id);
    return [{ id: item.id, number: i + 1, name: `${(item.item?.qty ?? 1) > 1 ? `${item.item!.qty} × ` : ""}${rowName(item)}`, ...itemTags(item),
      description: [equipped ? "Currently equipped." : "", source?.kind === "npc" ? "Taking belongings that aren't yours counts as theft." : "", item.desc, itemHandling(item)?.description].filter(Boolean).join(" "), source: source?.name ?? "On the ground",
      weight: Math.round(((item.item?.weight ?? 0) * (item.item?.qty ?? 1) + s.carried(item.id)) * 100) / 100, icon: wareIcon(item.template, item), ...((item.item?.liftPeople ?? 1) > 1 ? { lift: item.item!.liftPeople } : {}), handling: itemHandling(item), vs: markOf(against(item)) }];
  });
  if (!items.length) return;
  return { id: offer.id, title: offer.title, items, taken: !!offer.taken, canTake: isAlive(me) && isAwake(me, s.now) && me.conditions?.resting !== "sleep" && !me.conditions?.bound,
    weight: Math.round(s.carried(me.id) * 10) / 10, capacity: s.capacity(me) };
}

/** A new discovery preserves still-available choices from previous discoveries in this area. */
export function offerLoot(s: AreaState, me: Entity, items: Entity[], out: Out, title = "Choose what to take"): void {
  if (!me.player) return;
  const previous = me.player.lootOffer;
  const choices = previous?.area === s.area.id ? previous.choices.filter(c => offeredItem(s, me, c)) : [];
  for (const item of items) {
    const choice: LootChoice = { id: item.id, from: item.loc.in,
      npcGraceUntil: s.now + s.config.loot.pickupGraceSeconds * 1000 * s.config.time.scale };
    if (offeredItem(s, me, choice) && !choices.some(c => c.id === item.id)) choices.push(choice);
  }
  if (!choices.length) return;
  me.player.lootOffer = { id: newId("loot"), area: s.area.id, title: choices.length > items.length ? "Choose what to take" : title, choices };
  s.touch(me);
  const view = lootView(s, me)!;
  out.to(me.id, `${view.title}:\n${view.items.map(item => `  ${item.number}) ${item.name} (${item.weight} weight)`).join("\n")}\n  ${mk("cmd", "collect all")}, or by number`);
}
