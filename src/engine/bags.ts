/**
 * Moving your own things about: into a bag, out of it, from one bag to another. Several things at
 * once and part of a stack both work. Nothing here changes what you carry, only where it is.
 */
import { SLOT_NAMES, gearRefuses, isWorn } from "./carry";
import { stackedNames } from "./stacks";
import { Out, capitalize, newId, type AreaState } from "./state";
import type { Entity } from "./types";

/** Something to move, and how many of it. */
export interface Pick { item: Entity; qty: number }

const countOf = (i: Entity) => i.item?.qty ?? 1;
/** The weight of one of them, with anything inside it. */
const unitWeight = (s: AreaState, i: Entity) => (i.item?.weight ?? 0) + s.carried(i.id) / countOf(i);

/** The bags someone has with them, worn or not. */
export function bagsOf(s: AreaState, me: Entity): Entity[] {
  return s.contents(me.id).filter((e) => e.kind === "item" && !!e.container);
}

/** Everything someone has with them, wherever it's packed. */
export function allCarried(s: AreaState, me: Entity): Entity[] {
  return s.held(me.id).filter((e) => e.kind === "item");
}

/** What a player means by "knife", "3 rags", "all rags", or the panel's "#id, #id:5" (five of that stack). */
export function picksFrom(s: AreaState, text: string, pool: Entity[]): Pick[] {
  const q = text.trim();
  if (q.startsWith("#")) {
    return q.split(/[\s,]+/).filter(Boolean).flatMap((part) => {
      const item = s.find(part, pool);
      if (item) return [{ item, qty: countOf(item) }];
      const m = /^(#.+):(\d+)$/.exec(part), some = m && s.find(m[1]!, pool);
      return some && Number(m![2]) > 0 ? [{ item: some, qty: Math.min(Number(m![2]), countOf(some)) }] : [];
    });
  }
  const all = /^all\s+(?:of\s+)?(?:the\s+|my\s+)?(.+)$/i.exec(q);
  if (all) return s.findAll(all[1]!, pool).map((item) => ({ item, qty: countOf(item) }));
  const some = /^(\d+)\s+(.+)$/.exec(q);
  if (some) {
    let left = Number(some[1]);
    const first = s.find(some[2]!, pool);
    const picks: Pick[] = [];
    for (const item of first ? [first, ...pool.filter((e) => e !== first && e.template === first.template)] : []) {
      if (left <= 0) break;
      const qty = Math.min(left, countOf(item));
      picks.push({ item, qty }); left -= qty;
    }
    if (picks.length) return picks;
  }
  const one = s.find(q, pool);
  return one ? [{ item: one, qty: countOf(one) }] : [];
}

/** Move things into a bag (or, with none, loose into your pack), as many as there's room for. */
export function moveItems(s: AreaState, me: Entity, picks: Pick[], bag: Entity | undefined, now: number, label: (i: Entity) => string): Out {
  const out = new Out(), to = bag?.id ?? me.id;
  const moved: Entity[] = [], noRoom: Entity[] = [], froms = new Set<Entity | undefined>();
  for (const { item, qty } of picks) {
    if (item.id === to || item.loc.in === to) continue;
    const from = item.loc.in && item.loc.in !== me.id ? s.get(item.loc.in) : undefined;
    if (isWorn(me, item)) { out.to(me.id, `You're wearing ${item.name}; take it off first.`); continue; }
    if (from?.container?.closed) { out.to(me.id, `${capitalize(from.name)} is closed. 'open ${from.keywords[0]}' first.`); continue; }
    const no = bag && gearRefuses(bag, item);
    if (no) { out.to(me.id, no); continue; }
    const have = countOf(item), stacks = item.item?.qty !== undefined, each = unitWeight(s, item);
    const free = bag ? bag.container!.capacity - s.carried(bag.id) + 1e-9 : Infinity;
    const n = each > 0 ? Math.min(qty, Math.floor(free / each)) : qty;
    const some = (count: number): Entity => (stacks ? { ...item, item: { ...item.item!, qty: count } } : item);
    if (n < qty) noRoom.push(some(qty - n));
    if (n < 1) continue;
    moved.push(some(n)); froms.add(from);
    s.unequipIfNeeded(me.id, item.id);
    const pile = stacks ? s.contents(to).find((c) => c.template === item.template && c.item?.qty !== undefined) : undefined;
    if (pile) { pile.item!.qty = countOf(pile) + n; s.touch(pile); }
    if (n < have) {
      if (!pile) s.add({ ...structuredClone(item), id: newId("i"), loc: { in: to }, item: { ...item.item!, qty: n }, updatedAt: now });
      item.item!.qty = have - n; s.touch(item);
    } else if (pile) s.remove(item.id);
    else { item.loc = { in: to }; s.touch(item); }
    if (bag) out.event({ type: "put", at: now, actor: me.id, target: item.id, text: `${me.name} put ${item.name} in ${bag.name}` });
  }
  if (moved.length) {
    const things = stackedNames(moved, label).join(", "), [from] = froms;
    if (bag) out.to(me.id, `You put ${things} in ${bag.name}.`).room(`${me.name} puts ${things} in ${bag.name}.`, me.id);
    else out.to(me.id, `You take ${things}${froms.size > 1 ? " out of your bags" : from ? ` from ${from.name}` : ""}.`);
  }
  if (noRoom.length && bag) out.to(me.id, `${capitalize(bag.name)} is too full for ${stackedNames(noRoom, label).join(", ")}.`);
  if (!out.messages.length) out.to(me.id, bag ? `That's already in ${bag.name}.` : "That's already out.");
  return out;
}

/** What's in a bag, for 'look in': how full it is, then its things as the pack lists them. */
export function bagContents(s: AreaState, me: Entity, bag: Entity, label: (i: Entity) => string): string {
  const inside = s.contents(bag.id), room = bag.loc.in === me.id ? ` (${s.carried(bag.id).toFixed(1)}/${bag.container!.capacity}${isWorn(me, bag) ? `, ${SLOT_NAMES[bag.wearable!.slot]}` : ""})` : "";
  return inside.length ? `${capitalize(bag.name)}${room} contains: ${stackedNames(inside, label).join(", ")}.` : `${capitalize(bag.name)}${room} is empty.`;
}

const LOOSE = /^(?:my\s+)?(?:hands?|pockets?|loose|pack)$/i;

/** 'empty satchel [into backpack]', 'unpack satchel' or 'unpack knife', 'move knife to satchel'. Undefined when it isn't about bags of theirs. */
export function sortBags(s: AreaState, me: Entity, verb: string, args: string, now: number, label: (i: Entity) => string): Out | undefined {
  if (!/^(?:empty|unpack|move|transfer)$/.test(verb) || !args.trim()) return undefined;
  const m = /^(.+?)\s+(?:in|into|to|inside)\s+(.+)$/i.exec(args.trim());
  const what = (m ? m[1]! : args.trim()).replace(/^out\s+/i, "").replace(/\s+out$/i, "");
  const bags = bagsOf(s, me), dest = m ? s.find(m[2]!, bags) : undefined;
  if (m && !dest && !LOOSE.test(m[2]!)) return undefined;
  if (dest?.container!.closed) return new Out().to(me.id, `${capitalize(dest.name)} is closed. 'open ${dest.keywords[0]}' first.`);
  if (verb === "empty" || verb === "unpack") {
    const bag = s.find(what, bags);
    if (bag) {
      if (bag.container!.closed) return new Out().to(me.id, `${capitalize(bag.name)} is closed. 'open ${bag.keywords[0]}' first.`);
      const inside = s.contents(bag.id);
      return inside.length ? moveItems(s, me, inside.map((item) => ({ item, qty: countOf(item) })), dest, now, label) : new Out().to(me.id, `${capitalize(bag.name)} is empty.`);
    }
    if (verb === "empty") return undefined;
  } else if (!m) return undefined;
  const from = / from (.+)$/i.exec(what), source = from ? s.find(from[1]!, bags) : undefined;
  const pool = source ? s.contents(source.id) : allCarried(s, me).filter((i) => i.loc.in !== (dest?.id ?? me.id));
  const picks = picksFrom(s, source ? what.slice(0, from!.index) : what, pool);
  return picks.length ? moveItems(s, me, picks, dest, now, label) : undefined;
}
