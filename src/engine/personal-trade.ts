/** Occasional trades move real belongings and currency; there is no stock or replenishing purse. */
import type { NpcCart, NpcTradeView } from "./commands";
import { capsOf } from "./capabilities";
import { comparer, markOf } from "./compare";
import { accepted, amountFor, balance, CURRENCIES, choosePayment, currencyFromWord, currencyOfTemplate, fmt, priceText, walletShort, worthHere } from "./currencies";
import { priceFor } from "./economy";
import { itemHandling } from "./item-handling";
import { isCargo } from "./runs";
import { opinionOf } from "./relationships";
import { qualityRank } from "./quality";
import { portionCount } from "./portions";
import { wareIcon, wareKind, WARE_KINDS } from "./listing";
import { copyNote, packOrder, stackKey } from "./stacks";
import { AreaState, newId, Out } from "./state";
import { tastesOf } from "./trader-tastes";
import { willTrade } from "./trade-access";
import type { Entity } from "./types";

const count = (i: Entity) => i.item?.qty ?? 1;
const equipped = (p: Entity, i: Entity) => [p.equipment?.weapon, p.equipment?.armor, p.equipment?.offhand, ...Object.values(p.equipment?.gear ?? {})].includes(i.id);
const goods = (s: AreaState, p: Entity) => s.held(p.id).filter(i => i.item && !i.fixed && !isCargo(i) && !currencyOfTemplate(i.template) && !s.contents(i.id).length);
const price = (s: AreaState, p: Entity, i: Entity, side: "buy" | "sell") => priceFor(s, undefined, i.template ?? "", side, i, p);
const label = (i: Entity) => [i.name, copyNote(i)].filter(Boolean).join(" · ");

interface Need { key: string; limit: number; discretionary?: boolean }

/** The same needs drive both keeping possessions and interest in buying more. */
function needs(s: AreaState, npc: Entity, item: Entity): Need[] {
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

const addNeeds = (have: Map<string, number>, wants: Need[], quantity: number) => {
  for (const need of wants) have.set(need.key, (have.get(need.key) ?? 0) + quantity);
};

/** Close friends may share discretionary extras, but never essentials or explicit keepsakes. */
function personalSurplus(s: AreaState, npc: Entity, player?: Entity, now = s.now): { item: Entity; quantity: number }[] {
  const close = !!player && opinionOf(npc, player, now) >= 40;
  const keeps = new Set((npc.attrs?.keepItems as string[] | undefined) ?? []);
  const held = s.held(npc.id), eligible = new Set(held.filter(i => i.item && !i.fixed && !isCargo(i) && !s.contents(i.id).length).map(i => i.id)), reserved = new Map<string, number>();
  const keep = (i: Entity) => !eligible.has(i.id) || equipped(npc, i) || !!(i.attrs?.notForSale || i.attrs?.keepsake || i.radio?.on || i.lamp?.on)
    || keeps.has(i.id) || !!i.template && keeps.has(i.template);
  for (const item of held.filter(keep)) addNeeds(reserved, needs(s, npc, item), count(item));
  const spareCandidates = packOrder(held.filter(i => !keep(i))).sort((a, b) => qualityRank(b) - qualityRank(a)
    || Number(a.attrs?.worn ?? 0) - Number(b.attrs?.worn ?? 0));
  return spareCandidates.flatMap(item => {
    const wants = needs(s, npc, item);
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

function buyingRoom(s: AreaState, npc: Entity, item: Entity, cart: NpcCart): number {
  const have = new Map<string, number>();
  for (const owned of s.held(npc.id)) addNeeds(have, needs(s, npc, owned), count(owned) - (cart.buy[owned.id] ?? 0));
  for (const id of cart.sell) { const incoming = s.get(id); if (incoming) addNeeds(have, needs(s, npc, incoming), 1); }
  return Math.max(0, ...needs(s, npc, item).map(need => need.limit - (have.get(need.key) ?? 0)));
}

function totals(s: AreaState, me: Entity, cart: NpcCart) {
  const buy = Object.entries(cart.buy).reduce((n, [id, qty]) => n + (s.get(id) ? price(s, me, s.get(id)!, "buy") * qty : 0), 0);
  const sell = cart.sell.reduce((n, id) => n + (s.get(id) ? price(s, me, s.get(id)!, "sell") : 0), 0);
  return { buy, sell };
}

export function personalTradeView(s: AreaState, me: Entity, npc: Entity, cart: NpcCart, now: number): NpcTradeView {
  const against = comparer(s, me), total = totals(s, me, cart), ok = accepted(s, npc);
  const funds = ok.reduce((n, [id]) => n + personalFunds(s, npc, me, id, now) * worthHere(s, id, now, npc), 0);
  const stock = personalStock(s, npc, me, now).map(({ item: i, quantity }) => ({ id: i.id, name: label(i), kind: wareKind(i.template, i), icon: wareIcon(i.template, i),
    handling: itemHandling(i), price: priceText(s, price(s, me, i, "buy"), now, npc), left: quantity, inCart: cart.buy[i.id] ?? 0, vs: markOf(against(i)) }));
  const yours = packOrder(goods(s, me)).filter(i => needs(s, npc, i).length > 0).map(i => {
    const selected = cart.sell.filter(id => id === i.id).length;
    const room = buyingRoom(s, npc, i, cart), offer = price(s, me, i, "sell");
    return { id: i.id, stack: stackKey(i), name: label(i), kind: wareKind(i.template, i), icon: wareIcon(i.template, i), handling: itemHandling(i),
      offer: priceText(s, offer, now, npc, "get"), tooMuch: offer > funds + total.buy - total.sell + 0.05 || !room,
      count: Math.min(count(i), room + selected), inCart: selected, equipped: equipped(me, i), vs: markOf(against(i)) };
  }).filter(i => i.count > 0);
  return { kind: "npc", personal: true, with: npc.name, npc: npc.id, quantityLimit: s.config.trade.quantityLimit, quantityAck: cart.quantityAck,
    money: ok.map(([id]) => {
      const buy = amountFor(s, total.buy, id, now, "pay", npc), sell = amountFor(s, total.sell, id, now, "get", npc);
      return { id, name: CURRENCIES[id]!.plural, symbol: CURRENCIES[id]!.symbol, have: fmt(id, balance(s, me, id)), buy: fmt(id, buy), sell: fmt(id, sell),
        amounts: { buy, sell, have: balance(s, me, id), npcCanCoverNet: sell - buy <= personalFunds(s, npc, me, id, now),
          npcCanCoverSales: sell <= personalFunds(s, npc, me, id, now) } };
    }),
    buyCount: Object.values(cart.buy).reduce((n, q) => n + q, 0), sellCount: cart.sell.length, stock, yours,
    kinds: WARE_KINDS.map(({ id, icon }) => ({ id, icon })), wallet: walletShort(s, me),
    purse: ok.map(([id]) => ({ id, amount: personalFunds(s, npc, me, id, now) })).filter(x => x.amount > 0).map(x => fmt(x.id, x.amount)).join(", ") || "no money to spare",
    takes: ok.map(([id]) => CURRENCIES[id]!.plural).join(", "), wants: "useful supplies and a few personal interests",
    total: !total.buy && !total.sell ? "Nothing chosen yet." : `You pay ${priceText(s, total.buy, now, npc)}; you receive ${priceText(s, total.sell, now, npc, "get")}.` };
}

/** Transfer exact instances, splitting only stack quantity and retaining condition, notes and modifications. */
function move(s: AreaState, from: Entity, to: Entity, item: Entity, qty: number, now: number): void {
  if (qty < count(item)) {
    const part = structuredClone(item);
    part.id = newId("i"); part.item!.qty = qty; part.loc = { in: to.id }; part.updatedAt = now;
    item.item!.qty! -= qty;
    s.touch(item); s.add(part);
  } else {
    s.unequipIfNeeded(from.id, item.id);
    item.loc = { in: to.id }; item.updatedAt = now; s.touch(item);
  }
}

function moveMoney(s: AreaState, from: Entity, to: Entity, id: string, qty: number, now: number, available?: { item: Entity; quantity: number }[]): void {
  const coins = available ?? s.held(from.id).map(item => ({ item, quantity: count(item) }));
  for (const { item, quantity } of coins.filter(x => x.item.template === CURRENCIES[id]!.template)) {
    const n = Math.min(qty, quantity);
    if (n) move(s, from, to, item, n, now);
    qty -= n;
    if (!qty) break;
  }
}

export function personalTradeCommand(s: AreaState, me: Entity, npc: Entity, cart: NpcCart, sub: string, rest: string, now: number): Out {
  const say = (text: string) => new Out().to(me.id, text);
  const done = (text: string) => { s.touch(me); return say(text); };
  if (["close", "cancel", "stop", "decline"].includes(sub)) { delete me.attrs!.cart; return done(`You finish trading with ${npc.name}.`); }
  if (sub === "clear") { cart.buy = {}; cart.sell = []; return done("You clear your choices."); }
  const edit = sub === "quantity" ? /^#(\S+) ([a-zA-Z0-9-]{1,64}) (buy|sell) #(\S+) (\d+)$/.exec(rest) : undefined;
  if (sub === "quantity" && (!edit || edit[1] !== npc.id)) return say("That quantity edit no longer belongs to this trade.");
  if (edit) { cart.quantityAck = { id: edit[2]! }; s.touch(me); }
  const fail = (message: string) => { if (edit) cart.quantityAck!.error = message; return say(message); };
  if (!willTrade(npc, me, now)) return fail(`${npc.name} isn't willing to trade with you right now.`);
  if (edit || ["buy", "sell", "offer", "add", "put"].includes(sub)) {
    const side = edit?.[3] ?? (sub === "buy" ? "buy" : "sell");
    const match = /^(\d+)\s+(.+)$/.exec(rest), query = edit ? `#${edit[4]}` : match?.[2] ?? rest;
    const pool = side === "buy" ? personalStock(s, npc, me, now).map(x => x.item) : goods(s, me);
    const item = s.find(query, pool);
    if (!item) return fail(side === "buy" ? "That item is no longer available to buy." : "You aren't carrying that to sell.");
    const previous = side === "buy" ? cart.buy[item.id] ?? 0 : cart.sell.filter(id => id === item.id).length;
    const quantity = edit ? Number(edit[5]) : previous + Number(match?.[1] ?? 1);
    if (!Number.isSafeInteger(quantity) || quantity < 0 || quantity > s.config.trade.quantityLimit) return fail(`Choose a quantity from 0 to ${s.config.trade.quantityLimit}.`);
    if (side === "buy") {
      const available = personalStock(s, npc, me, now).find(x => x.item.id === item.id)!.quantity;
      if (quantity > available) return fail(`${npc.name} can spare only ${available} of that item.`);
      if (quantity) cart.buy[item.id] = quantity; else delete cart.buy[item.id];
    } else {
      // The client groups identical sale rows; keep quantities idempotent across those copies.
      const view = personalTradeView(s, me, npc, cart, now), anchor = view.yours.find(i => i.id === item.id);
      const copies = edit && anchor ? view.yours.filter(i => i.stack === anchor.stack && i.offer === anchor.offer && i.equipped === anchor.equipped) : [];
      const ids = new Set(copies.length ? copies.map(i => i.id) : [item.id]);
      const saved = cart.sell;
      cart.sell = cart.sell.filter(id => !ids.has(id));
      const room = buyingRoom(s, npc, item, cart);
      const available = copies.length ? copies.reduce((n, i) => n + i.count, 0) : count(item);
      if (quantity > Math.min(room, available)) { cart.sell = saved; return fail(`${npc.name} doesn't need that many of those. Try fewer or another item.`); }
      let remaining = quantity;
      const candidates = copies.length ? copies.map(i => s.get(i.id)!) : [item];
      for (const i of candidates) { const n = Math.min(remaining, count(i)); cart.sell.push(...Array<string>(n).fill(i.id)); remaining -= n; }
    }
    return done("Updated your trade choices.");
  }
  if (["remove", "withdraw", "back", "takeback"].includes(sub)) {
    const item = s.find(rest, [...new Set([...Object.keys(cart.buy), ...cart.sell])].map(id => s.get(id)).filter((i): i is Entity => !!i));
    if (!item) return say("That isn't in this trade.");
    delete cart.buy[item.id]; cart.sell = cart.sell.filter(id => id !== item.id);
    return done(`You remove ${item.name} from the trade.`);
  }
  if (!["confirm", "accept", "ok", "deal"].includes(sub)) {
    const view = personalTradeView(s, me, npc, cart, now);
    return say(`${npc.name} is willing to compare supplies. ${view.stock.length ? `Can spare: ${view.stock.map(i => `${i.name} (${i.left}) — ${i.price}`).join(", ")}.` : "Has nothing spare to sell right now."} Has ${view.purse} to trade with. Only useful purchases appear under Sell.`);
  }
  // Recheck the whole deal before moving anything: NPCs may use items, or another player may buy them.
  const available = personalStock(s, npc, me, now), owned = goods(s, me), sold = new Map<string, number>();
  for (const [id, n] of Object.entries(cart.buy)) if (!Number.isSafeInteger(n) || n < 1 || n > (available.find(x => x.item.id === id)?.quantity ?? 0)) return say("Their belongings have changed. Update your trade choices first.");
  for (const id of cart.sell) sold.set(id, (sold.get(id) ?? 0) + 1);
  const checking: NpcCart = { npc: npc.id, buy: cart.buy, sell: [] };
  for (const [id, n] of sold) {
    const item = owned.find(i => i.id === id);
    if (!item || n > count(item)) return say("You no longer have everything you offered. Update your trade choices first.");
    if (n > buyingRoom(s, npc, item, checking)) return say(`${npc.name} no longer needs everything you offered. Update your trade choices first.`);
    checking.sell.push(...Array<string>(n).fill(id));
  }
  if (!sold.size && !Object.keys(cart.buy).length) return say("Nothing chosen yet. Pick something to buy or sell first.");
  const match = /^(?:with (.+?))?(?:\s*for (.+))?$/.exec(rest.trim());
  if (!match) return say("Use 'trade confirm with <currency> for <currency>'.");
  const currencies = accepted(s, npc).map(([id]) => id);
  const payment = match[1] === "auto" ? "auto" : match[1] ? currencyFromWord(match[1])?.id : currencies[0];
  const payout = match[2] ? currencyFromWord(match[2])?.id : currencies[0];
  if (!payment || !payout || payment !== "auto" && !currencies.includes(payment) || !currencies.includes(payout)) return say("Choose a currency they accept.");
  const total = totals(s, me, cart), transfers = new Map<string, number>(); // positive: player pays NPC
  const get = amountFor(s, total.sell, payout, now, "get", npc);
  if (payment === payout) {
    transfers.set(payment, amountFor(s, total.buy, payment, now, "pay", npc) - get);
  } else {
    const pay = choosePayment(s, me, total.buy, now, npc, payment);
    if ("error" in pay) return say(pay.error);
    for (const part of pay.parts) transfers.set(part.id, part.amount);
    transfers.set(payout, (transfers.get(payout) ?? 0) - get);
  }
  const spareMoney = personalSurplus(s, npc, me, now);
  for (const [id, n] of transfers) {
    if (n > balance(s, me, id)) return say(`You need ${fmt(id, n)} to finish this trade.`);
    const funds = spareMoney.filter(x => x.item.template === CURRENCIES[id]!.template).reduce((sum, x) => sum + x.quantity, 0);
    if (-n > funds) return say(`${npc.name} only has ${fmt(id, funds)} to spare. Offer less, buy something too, or choose another payment.`);
  }
  for (const [id, n] of sold) move(s, me, npc, s.get(id)!, n, now);
  for (const [id, n] of Object.entries(cart.buy)) move(s, npc, me, s.get(id)!, n, now);
  for (const [id, n] of transfers) if (n) moveMoney(s, n > 0 ? me : npc, n > 0 ? npc : me, id, Math.abs(n), now, n < 0 ? spareMoney : undefined);
  cart.buy = {}; cart.sell = []; s.touch(me);
  return say(`You finish the exchange with ${npc.name}. You have ${walletShort(s, me)}.`)
    .room(`${me.name} and ${npc.name} trade supplies.`, me.id)
    .event({ type: "give", at: now, actor: me.id, target: npc.id, text: `${me.name} traded with ${npc.name}`, data: { trade: "personal" } });
}
