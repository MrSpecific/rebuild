import { itemHandling, type ItemHandling } from "./item-handling";
import { itemTags, type ItemTags } from "./item-card";
/**
 * Trading between players, and gifts that wait to be accepted.
 *
 * Player trades: 'trade Bo' asks; Bo's 'trade Ana' opens a two-sided window. Each side offers
 * things ('trade offer knife') and money ('trade offer 20 dollars'). Both must 'trade accept';
 * any change to either side clears both acceptances. When both have accepted, everything swaps
 * at once, after checking each side still has what it offered. Leaving, or 'trade cancel', ends it.
 *
 * Gifts: 'give knife to Bo' offers it; Bo can 'accept' or 'decline'. It stays with you until then,
 * and the offer lapses after a couple of minutes.
 *
 * Times here are real time (ms): these are conversations between people at their keyboards.
 */
import { regained } from "./theft";
import { CURRENCIES, balance, currencyFromWord, currencyOfTemplate, fmt } from "./currencies";
import { comparer, markOf, type Mark } from "./compare";
import { WARE_KINDS, wareIcon, wareKind } from "./listing";
import { t } from "./markup";
import { copyNote, packOrder, stackKey, stackName } from "./stacks";
import { AreaState, Out } from "./state";
import type { Entity } from "./types";

export interface Side { items: string[]; money: Record<string, number> }
export interface PlayerTrade {
  id: string;
  /** Who asked, who was asked (player names). */
  a: string;
  b: string;
  open: boolean;
  sides: Record<string, Side>;
  ok: Record<string, boolean>;
  /** How many times each side has been changed, so a nod can say which offer it's for. */
  rev?: Record<string, number>;
  /** Real ms of the last change (requests lapse). */
  at: number;
}
export interface Gift { id: string; from: string; to: string; item: string; qty?: number; at: number }

export interface TradeThing extends ItemTags {
  id: string;
  name: string;
  count: number;
  kind: string;
  icon: string;
  handling?: ItemHandling;
  /** In use by the one offering it: worn or in hand. */
  equipped: boolean;
  /** Copies with the same key are one row; the note says what sets this one apart ("3/12 uses left"). */
  stack: { key: string; name: string; note: string };
  /** Better or worse than what you have. */
  vs?: Mark;
}

export interface TradeMoney { id: string; name: string; n: number; text: string }

export interface TradeView {
  kind: "player";
  id: string;
  /** Which of their offers this is: 'trade accept @<rev>' holds good for this one only. */
  rev: number;
  showEquipped: boolean;
  with: string;
  mine: TradeThing[];
  theirs: TradeThing[];
  myMoney: TradeMoney[];
  theirMoney: TradeMoney[];
  /** What you could still add. */
  pack: TradeThing[];
  /** The kinds of thing there are, in the order to show them. */
  kinds: { id: string; icon: string }[];
  wallet: { id: string; name: string; /** For one of it, unless it has a symbol. */ one: string; symbol?: string; have: number }[];
  youAccepted: boolean;
  theyAccepted: boolean;
}

const key = (n: string) => n.toLowerCase();
const revOf = (tr: PlayerTrade, name: string): number => tr.rev?.[key(name)] ?? 0;

export function tradeOf(s: AreaState, me: Entity): PlayerTrade | undefined {
  return Object.values(s.trades).find((x) => key(x.a) === key(me.name) || key(x.b) === key(me.name));
}
function partnerName(tr: PlayerTrade, me: Entity): string {
  return key(tr.a) === key(me.name) ? tr.b : tr.a;
}
function partner(s: AreaState, tr: PlayerTrade, me: Entity): Entity | undefined {
  const p = s.playerByName(partnerName(tr, me));
  return p && p.loc.area === s.area.id && p.player?.online ? p : undefined;
}

/** Drop lapsed requests and gifts, and trades whose people have gone. */
export function tidyTrades(s: AreaState, realNow: number): void {
  const cfg = s.config.bargaining;
  for (const [id, tr] of Object.entries(s.trades)) {
    const here = [tr.a, tr.b].every((n) => { const p = s.playerByName(n); return !!p && p.loc.area === s.area.id && !!p.player?.online; });
    if (!here || (!tr.open && realNow - tr.at > cfg.requestMinutes * 60_000)) delete s.trades[id];
  }
  s.gifts = s.gifts.filter((g) => realNow - g.at <= cfg.giftSeconds * 1000 && !!s.get(g.item));
}

function sideText(s: AreaState, side: Side): string {
  const things = side.items.map((id) => s.get(id)?.name).filter(Boolean) as string[];
  const money = Object.entries(side.money).filter(([, n]) => n > 0).map(([c, n]) => fmt(c, n));
  const all = [...things, ...money];
  return all.length ? all.join(", ") : "nothing yet";
}

/** 'trade <player> ...' and the trade subcommands for player trades. */
export function playerTrade(s: AreaState, me: Entity, sub: string, rest: string, realNow: number, target?: Entity): Out {
  const out = new Out();
  tidyTrades(s, realNow);
  let tr = tradeOf(s, me);
  if (target) {
    if (target === me) return out.to(me.id, "Trade with yourself? Your pack is already yours.");
    if (!target.player?.online) return out.to(me.id, `${target.name} isn't here to trade.`);
    if (tr && !(key(partnerName(tr, me)) === key(target.name))) return out.to(me.id, `You're already trading with ${partnerName(tr, me)}. ('trade cancel' first.)`);
    const theirs = tradeOf(s, target);
    if (theirs && theirs !== tr) return out.to(me.id, `${target.name} is busy trading with someone else.`);
    if (tr && key(tr.b) === key(me.name) && !tr.open) {
      tr.open = true;
      for (const p of [me, target]) if (p.attrs?.cart) { delete p.attrs.cart; s.touch(p); } // a shop left open would hide this window
      tr.at = realNow;
      return out.to(me.id, `You open a trade with ${target.name}.`).to(target.id, `${me.name} agrees to trade.`);
    }
    if (tr) return out.to(me.id, tr.open ? viewText(s, tr, me) : `You've asked ${target.name} to trade. Waiting for them to say yes.`);
    const id = `t${realNow.toString(36)}${s.rng.die(1296).toString(36)}`;
    s.trades[id] = { id, a: me.name, b: target.name, open: false, sides: { [key(me.name)]: { items: [], money: {} }, [key(target.name)]: { items: [], money: {} } }, ok: {}, at: realNow };
    return out.to(me.id, `You ask ${target.name} to trade.`)
      .to(target.id, `${me.name} wants to trade with you. ${t("cmd", `trade ${me.name}`)} to open it, or ignore it.`);
  }
  if (!tr) return out.to(me.id, "You aren't trading with anyone. 'trade <name>' to start (or 'trade' at a trader).");
  const other = partner(s, tr, me);
  if (sub === "cancel" || sub === "close" || sub === "stop" || sub === "decline") {
    delete s.trades[tr.id];
    out.to(me.id, "You call off the trade.");
    if (other) out.to(other.id, `${me.name} calls off the trade.`);
    return out;
  }
  if (!tr.open) return out.to(me.id, `Waiting for ${partnerName(tr, me)} to open the trade.`);
  if (!other) {
    delete s.trades[tr.id];
    return out.to(me.id, `${partnerName(tr, me)} has gone. The trade is off.`);
  }
  const mine = tr.sides[key(me.name)]!;
  const unaccept = Object.keys(tr.ok).length ? " (Any acceptance is cleared.)" : "";
  const changed = () => {
    tr!.ok = {};
    (tr!.rev ??= {})[key(me.name)] = revOf(tr!, me.name) + 1;
    tr!.at = realNow;
  };
  if (sub === "offer" || sub === "add" || sub === "put") {
    const m = /^(\d+)\s+(.+)$/.exec(rest.trim());
    const cur = m ? currencyFromWord(m[2]!) : undefined;
    if (cur && m) {
      const n = Number(m[1]);
      const have = balance(s, me, cur.id);
      if (n + (mine.money[cur.id] ?? 0) > have) return out.to(me.id, `You only have ${fmt(cur.id, have)}.`);
      mine.money[cur.id] = (mine.money[cur.id] ?? 0) + n;
      changed();
      return out.to(me.id, `You offer ${fmt(cur.id, n)}.`).to(other.id, `${me.name} adds ${fmt(cur.id, n)} to the trade.${unaccept}`);
    }
    const it = s.find(rest.trim(), s.held(me.id).filter((x) => !currencyOfTemplate(x.template) && !mine.items.includes(x.id)));
    if (!it) return out.to(me.id, `You don't have "${rest.trim()}" to offer.`);
    mine.items.push(it.id);
    changed();
    return out.to(me.id, `You put ${it.name} on the table.`).to(other.id, `${me.name} offers ${it.name}.${unaccept}`);
  }
  if (sub === "remove" || sub === "withdraw" || sub === "back" || sub === "takeback") {
    const q = rest.trim().replace(/^back\s+/, "");
    const cur = currencyFromWord(q.replace(/^\d+\s+/, ""));
    if (cur && mine.money[cur.id]) {
      delete mine.money[cur.id];
      changed();
      return out.to(me.id, `You take your ${cur.plural} back.`).to(other.id, `${me.name} takes back the ${cur.plural}.${unaccept}`);
    }
    const it = s.find(q, mine.items.map((id) => s.get(id)).filter((x): x is Entity => !!x));
    if (!it) return out.to(me.id, "That isn't on your side of the table.");
    mine.items = mine.items.filter((x) => x !== it.id);
    changed();
    return out.to(me.id, `You take back ${it.name}.`).to(other.id, `${me.name} takes back ${it.name}.${unaccept}`);
  }
  if (sub === "accept" || sub === "ok" || sub === "deal" || sub === "confirm") {
    // They may have changed their side while this was on its way.
    const seen = /^@(\d+)$/.exec(rest.trim());
    if (seen && Number(seen[1]) !== revOf(tr, other.name)) return out.to(me.id, `${other.name} has just changed their offer. Look again before you accept.`);
    tr.ok[key(me.name)] = true;
    if (!tr.ok[key(other.name)]) return out.to(me.id, `You accept. Waiting for ${other.name}.`).to(other.id, `${me.name} accepts the trade as it stands. ${t("cmd", "trade accept")} to close the deal.`);
    return out.merge(swap(s, tr, me, other));
  }
  return out.to(me.id, viewText(s, tr, me));
}

const HOWTO = "'trade offer <item>' or 'trade offer 20 dollars', 'trade remove <item>', 'trade accept', 'trade cancel'.";

function viewText(s: AreaState, tr: PlayerTrade, me: Entity): string {
  const other = partnerName(tr, me);
  return [
    t("head", `Trading with ${other}`),
    `  You offer: ${sideText(s, tr.sides[key(me.name)]!)}${tr.ok[key(me.name)] ? " (accepted)" : ""}`,
    `  ${other} offers: ${sideText(s, tr.sides[key(other)]!)}${tr.ok[key(other)] ? " (accepted)" : ""}`,
    HOWTO,
  ].join("\n");
}

/** Both accepted: check everything is still there, then swap it all at once. */
function swap(s: AreaState, tr: PlayerTrade, a: Entity, b: Entity): Out {
  const out = new Out();
  const sa = tr.sides[key(a.name)]!, sb = tr.sides[key(b.name)]!;
  const problem = (who: Entity, side: Side): string | undefined => {
    const held = new Set(s.held(who.id).map((x) => x.id));
    const gone = side.items.find((id) => !held.has(id));
    if (gone) return `${who.name} no longer has ${s.get(gone)?.name ?? "something they offered"}`;
    const short = Object.entries(side.money).find(([c, n]) => balance(s, who, c) < n);
    if (short) return `${who.name} no longer has ${fmt(short[0], short[1])}`;
    return undefined;
  };
  const p = problem(a, sa) ?? problem(b, sb);
  if (p) {
    tr.ok = {};
    return out.to([a.id, b.id], `The deal falls through: ${p}. Change the offer and accept again.`);
  }
  const move = (from: Entity, to: Entity, side: Side) => {
    for (const id of side.items) {
      const it = s.get(id)!;
      s.unequipIfNeeded(from.id, id);
      it.loc = { in: to.id };
      s.touch(it);
    }
    for (const [c, n] of Object.entries(side.money)) {
      if (n <= 0) continue;
      const tpl = CURRENCIES[c]!.template;
      s.consume(from.id, tpl, n);
      s.give(to, tpl, Date.now(), n);
    }
  };
  move(a, b, sa);
  move(b, a, sb);
  delete s.trades[tr.id];
  out.to(a.id, t("good", `Deal! You get ${sideText(s, sb).replace("nothing yet", "nothing")} for ${sideText(s, sa).replace("nothing yet", "nothing")}.`));
  out.to(b.id, t("good", `Deal! You get ${sideText(s, sa).replace("nothing yet", "nothing")} for ${sideText(s, sb).replace("nothing yet", "nothing")}.`));
  out.room(`${a.name} and ${b.name} shake on a trade.`, a.id, b.id);
  out.event({ type: "give", at: Date.now(), actor: a.id, target: b.id, text: `${a.name} and ${b.name} traded`, data: { trade: "player" } });
  return out;
}

/** The window the client draws for a player trade. */
export function playerTradeView(s: AreaState, me: Entity, realNow: number): TradeView | undefined {
  tidyTrades(s, realNow);
  const tr = tradeOf(s, me);
  if (!tr?.open) return undefined;
  const other = partnerName(tr, me);
  const mine = tr.sides[key(me.name)]!, theirs = tr.sides[key(other)]!;
  const against = comparer(s, me);
  const thing = (x: Entity): TradeThing => {
    const holder = s.get(x.loc.in ?? ""), eq = holder?.equipment, inside = s.contents(x.id).length;
    return { id: x.id, name: x.name, ...itemTags(x), count: x.item?.qty ?? 1, kind: wareKind(x.template, x), icon: wareIcon(x.template, x), handling: itemHandling(x),
      equipped: !!eq && [eq.weapon, eq.offhand, eq.armor, ...Object.values(eq.gear ?? {})].includes(x.id),
      stack: { key: stackKey(x), name: stackName(x), note: [copyNote(x), inside ? `${inside} ${inside === 1 ? "thing" : "things"} inside` : ""].filter(Boolean).join(" · ") }, vs: markOf(against(x)) };
  };
  const named = (ids: string[]) => ids.map((id) => s.get(id)).filter((x): x is Entity => !!x).map(thing);
  const money = (side: Side) => Object.entries(side.money).filter(([, n]) => n > 0).map(([c, n]) => ({ id: c, name: CURRENCIES[c]!.plural, n, text: fmt(c, n) }));
  return {
    kind: "player",
    id: tr.id,
    rev: revOf(tr, other),
    showEquipped: me.attrs?.tradeShowEquipped === true,
    with: other,
    mine: named(mine.items),
    theirs: named(theirs.items),
    myMoney: money(mine),
    theirMoney: money(theirs),
    pack: packOrder(s.held(me.id).filter((x) => !currencyOfTemplate(x.template) && !mine.items.includes(x.id))).map(thing),
    kinds: WARE_KINDS.map(({ id, icon }) => ({ id, icon })),
    wallet: Object.values(CURRENCIES).map((c) => ({ id: c.id, name: c.plural, one: c.name, symbol: c.symbol, have: balance(s, me, c.id) - (mine.money[c.id] ?? 0) })).filter((w) => w.have > 0),
    youAccepted: !!tr.ok[key(me.name)],
    theyAccepted: !!tr.ok[key(other)],
  };
}

// ---------- Gifts ----------

/** 'give knife to Bo' (a player): an offer they can accept. */
export function offerGift(s: AreaState, me: Entity, to: Entity, it: Entity, qty: number | undefined, realNow: number): Out {
  const out = new Out();
  tidyTrades(s, realNow);
  if (s.gifts.some((g) => g.item === it.id)) return out.to(me.id, `You're already offering ${it.name}.`);
  const id = `g${realNow.toString(36)}${s.rng.die(1296).toString(36)}`;
  s.gifts.push({ id, from: me.name, to: to.name, item: it.id, qty, at: realNow });
  const label = qty ? `${qty} ${it.name}` : it.name;
  return out.to(me.id, `You hold out ${label} to ${to.name}. (They have ${s.config.bargaining.giftSeconds >= 60 ? `${Math.round(s.config.bargaining.giftSeconds / 60)} minutes` : `${s.config.bargaining.giftSeconds} seconds`} to take it.)`)
    .to(to.id, `${me.name} offers you ${label}. ${t("cmd", "accept")} or ${t("cmd", "decline")}.`)
    .room(`${me.name} holds out ${label} to ${to.name}.`, me.id, to.id);
}

export function giftFor(s: AreaState, me: Entity, realNow: number): Gift | undefined {
  tidyTrades(s, realNow);
  return s.gifts.find((g) => key(g.to) === key(me.name));
}

export function answerGift(s: AreaState, me: Entity, yes: boolean, realNow: number, now: number): Out {
  const out = new Out();
  const g = giftFor(s, me, realNow);
  if (!g) return out.to(me.id, "Nobody is offering you anything.");
  s.gifts = s.gifts.filter((x) => x !== g);
  const from = s.playerByName(g.from);
  const it = s.get(g.item);
  if (!yes) {
    out.to(me.id, `You wave off ${g.from}'s offer.`);
    if (from) out.to(from.id, `${me.name} declines ${it?.name ?? "it"}.`);
    return out;
  }
  if (!from || !it || from.loc.area !== s.area.id || !s.held(from.id).includes(it)) return out.to(me.id, `${g.from} doesn't have it to give any more.`);
  s.unequipIfNeeded(from.id, it.id);
  let label = it.name;
  if (g.qty !== undefined && it.item?.qty !== undefined && g.qty < it.item.qty) {
    if (!s.consume(from.id, it.template!, g.qty)) return out.to(me.id, `${g.from} doesn't have that many any more.`);
    s.give(me, it.template!, now, g.qty);
    label = `${g.qty} ${it.name}`;
  } else {
    it.loc = { in: me.id };
    s.touch(it);
    regained(s, me, it);
  }
  out.to(me.id, `You take ${label} from ${from.name}.`).to(from.id, `${me.name} takes ${label}.`)
    .room(`${from.name} gives ${label} to ${me.name}.`, me.id, from.id)
    .event({ type: "give", at: now, actor: from.id, target: me.id, text: `${from.name} gave ${label} to ${me.name}` });
  return out;
}

