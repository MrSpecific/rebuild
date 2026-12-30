/** Paid trading opportunities. Goods are ordinary inventory; the quoted order is personal. */
import { TEMPLATES } from "./content";
import { onBought, stockOf } from "./economy";
import { shuns } from "./factions";
import { learnPlaces, placeAt } from "./hearsay";
import { jot } from "./journal";
import { showMenu } from "./menus";
import { grantXp, practice } from "./progression";
import { canOffer, questLog, startQuest, type QuestDef } from "./quests";
import { attitudeOf } from "./relationships";
import { AreaState, Out, isAlive, isAwake, newId } from "./state";
import { canSee } from "./stealth";
import { canTrade } from "./trade-access";
import { changePurse } from "./trader-tastes";
import type { Entity } from "./types";

export const tradeTerms = (def: QuestDef): string => {
  const t = def.trade!;
  return `${t.count} × ${TEMPLATES[t.template]!.name}. Buy the lot for $${t.buy}; sell it to ${t.toName} for $${t.sell}. Potential profit: $${t.sell - t.buy}, before travel expenses. This is a one-time order. The goods are yours to use or keep; abandoning closes the order with no refund or payout.`;
};

/** Exact products in saleable condition, including stock packed in bags. */
export function tradeGoods(s: AreaState, p: Entity, def: QuestDef): Entity[] {
  return s.held(p.id).filter(e => e.template === def.trade!.template && !e.fixed && !e.attrs?.stolen &&
    (!e.portions || e.portions.remaining === e.portions.total) &&
    (!e.durability || Number(e.attrs?.worn ?? 0) < e.durability) &&
    !(e.attrs?.effects as { status: string }[] | undefined)?.some(x => ["sick", "poisoned"].includes(x.status)));
}

export const tradeHeld = (s: AreaState, p: Entity, def: QuestDef): number => tradeGoods(s, p, def).reduce((n, e) => n + (e.item?.qty ?? 1), 0);

function contact(s: AreaState, p: Entity, template: string, at: string, now: number): Entity | undefined {
  if (s.area.id !== at) return;
  return s.here().find(e => e.template === template && e.npc && isAlive(e) && isAwake(e, now) &&
    !e.conditions?.bound && e.conditions?.resting !== "sleep" && canSee(s, p, e, now) &&
    attitudeOf(e, p, now) !== "hostile" && !shuns(e, p, now));
}

export function tradeMissionReplies(s: AreaState, npc: Entity, p: Entity, now: number): { text: string; intent: `cmd:${string}` }[] {
  const out: { text: string; intent: `cmd:${string}` }[] = [];
  for (const def of Object.values(s.quests)) {
    const t = def.trade;
    if (!t) continue;
    if (npc.template === def.giver && s.area.id === t.from && canOffer(def, p, s.worldFlags) && canTrade(s, npc, p, now) && stockOf(s, npc, t.template) >= t.count) {
      out.push({ text: `Tell me about the trading order: ${def.title}.`, intent: `cmd:tradejob offer ${def.id}` });
    }
    const prog = questLog(p)[def.id];
    if (npc.template === t.to && s.area.id === t.at && prog && !prog.done) {
      out.push({ text: `About your order: ${def.title}.`, intent: `cmd:tradejob offer ${def.id}` });
    }
  }
  return out;
}

export function buyTradeMission(s: AreaState, p: Entity, def: QuestDef, now: number): Out {
  const out = new Out(), t = def.trade!;
  const npc = contact(s, p, def.giver, t.from, now);
  if (!npc || !canTrade(s, npc, p, now)) return out.to(p.id, "You need to buy this lot from its seller in person.");
  if (!canOffer(def, p, s.worldFlags)) return out.to(p.id, "That trading order is already active or closed.");
  if (stockOf(s, npc, t.template) < t.count) return out.to(p.id, "The seller no longer has enough stock for that lot. You haven't been charged.");
  if (!s.consume(p.id, "dollars", t.buy)) return out.to(p.id, `You need $${t.buy} for this lot. You haven't bought anything yet.`);
  changePurse(s, npc, t.buy, now);
  for (let i = 0; i < t.count; i++) onBought(s, npc, t.template);
  s.give(p, t.template, now, t.count);
  startQuest(def, p, s.worldFlags).from = s.area.id;
  if (p.attrs?.offered === def.id) delete p.attrs.offered;
  s.touch(p);
  out.to(p.id, `You buy the lot from ${npc.name} for $${t.buy}.\n${tradeTerms(def)}\n${def.returnTo}`);
  const place = placeAt(t.at);
  if (place) out.merge(learnPlaces(s, p, [place], npc.name));
  return out;
}

export function sellTradeMission(s: AreaState, p: Entity, def: QuestDef, now: number): Out {
  const out = new Out(), t = def.trade!, prog = questLog(p)[def.id];
  if (!prog || prog.done) return out.to(p.id, "You don't have that trading order open.");
  const npc = contact(s, p, t.to, t.at, now);
  if (!npc) return out.to(p.id, `Find ${t.toName} at the agreed destination to sell this lot. ${def.returnTo}`);
  if (tradeHeld(s, p, def) < t.count) return out.to(p.id, `${npc.name} needs the full lot: ${t.count} × ${TEMPLATES[t.template]!.name}, intact and fit for sale. You can replace missing goods, or abandon the mission and keep what remains.`);
  let left = t.count;
  for (const item of tradeGoods(s, p, def)) {
    if (!left) break;
    const qty = Math.min(left, item.item?.qty ?? 1);
    if (qty < (item.item?.qty ?? 1)) {
      const part = structuredClone(item);
      part.id = newId("i"); part.item!.qty = qty; part.loc = { in: npc.id }; part.updatedAt = now;
      item.item!.qty! -= qty; s.touch(item); s.add(part);
    } else {
      s.unequipIfNeeded(p.id, item.id); item.loc = { in: npc.id }; item.updatedAt = now; s.touch(item);
    }
    left -= qty;
  }
  // A commissioned order has an agreed budget, like other mission payments, separate from a shop's till.
  s.give(p, "dollars", now, t.sell);
  Object.assign(prog, { done: true, doneAt: now });
  jot(p, { at: now, kind: "job", text: def.title, more: `Bought for $${t.buy}; sold for $${t.sell}. ${def.complete}`, area: s.area.id });
  s.touch(p);
  practice(s, p, "bartering", now, out);
  return out.to(p.id, `${def.complete}\nYou sell the lot for $${t.sell}. Trade profit: $${t.sell - t.buy}, before travel or replacement costs.`)
    .merge(grantXp(s, p, def.rewards.xp, ` for completing "${def.title}"`));
}

/** Dialogue buttons always recheck the live seller, buyer, funds, goods and mission state. */
export function tradeMissionCommand(s: AreaState, p: Entity, args: string, now: number): Out {
  const [action, id] = args.trim().split(/\s+/), def = id ? s.quests[id] : undefined;
  const out = new Out();
  if (!def?.trade) return out.to(p.id, "Ask a trader about trading orders to see the products, route and prices.");
  if (action === "buy") return buyTradeMission(s, p, def, now);
  if (action === "sell") return sellTradeMission(s, p, def, now);
  if (action !== "offer") return out.to(p.id, "Use the trading order's buy or sell option.");
  const t = def.trade!, prog = questLog(p)[id!], active = prog && !prog.done;
  const npc = contact(s, p, active ? t.to : def.giver, active ? t.at : t.from, now);
  if (!npc || !active && !canOffer(def, p, s.worldFlags)) return out.to(p.id, "That order isn't available here now.");
  const title = [active ? def.reminder : def.offer, tradeTerms(def), def.returnTo].join("\n");
  return out.to(p.id, showMenu(p, { title, options: active
    ? [{ label: `Sell the lot for $${t.sell}`, cmd: `tradejob sell ${def.id}` }, { label: "Abandon this mission; keep my goods", cmd: `abandon ${def.id}` }]
    : [{ label: `Buy the lot for $${t.buy}`, cmd: `tradejob buy ${def.id}` }, { label: "Not now", cmd: "look" }] }));
}
