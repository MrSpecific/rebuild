/** Cart-specific concessions. Quotes and rolls never transfer goods or money. */
import { HOUR } from "./config";
import { accepted, amountFor, balance, choosePayment, fmt, worthHere } from "./currencies";
import type { NpcCart } from "./commands";
import { profileOf } from "./minds";
import { practice, skillBonus, skillPower } from "./progression";
import { opinionOf, relationship, remember } from "./relationships";
import { mod } from "./rng";
import { Out, type AreaState } from "./state";
import { isShopkeeper, willTrade } from "./trade-access";
import { personalFunds } from "./personal-supplies";
import { purseOf } from "./trader-tastes";
import type { Entity, Skill } from "./types";

export const cartKey = (cart: NpcCart) => JSON.stringify([cart.npc, Object.entries(cart.buy).sort(([a], [b]) => a.localeCompare(b)), [...cart.sell].sort()]);
export function cartDiscount(cart: NpcCart, now: number): number {
  const deal = cart.negotiated;
  return deal && deal.until > now && deal.key === cartKey(cart) ? deal.percent / 100 : 0;
}

export function negotiateCart(s: AreaState, p: Entity, npc: Entity, cart: NpcCart, args: string, now: number): Out {
  const out = new Out(), match = /^(barter|persuade|intimidate) (5|10|15|20|25|30)$/.exec(args.trim());
  if (!match) return out.to(p.id, "Use 'trade negotiate barter|persuade|intimidate 5|10|15|20|25|30' for a percentage off this cart's purchases.");
  if (!willTrade(npc, p, now) || !Object.values(cart.buy).some(n => n > 0)) return out.to(p.id, "Choose something to buy from a willing trader first.");
  const rel = relationship(npc, p) ?? remember(s, npc, p, now, "conversation", "Discussed a trade.", 0);
  if (rel.negotiatedAt !== undefined && now - rel.negotiatedAt < HOUR) return out.to(p.id, "They've already considered your offer. Try again in a game hour; changing the cart won't give another attempt.");
  const manner = match[1]!, percent = Number(match[2]), hard = manner === "intimidate";
  const skill: Skill = hard ? "coercion" : manner === "persuade" ? "persuasion" : "bartering";
  const ability = hard ? Math.max(p.stats?.str ?? 10, p.stats?.wits ?? 10) : p.stats?.wits ?? 10;
  const roll = s.rng.die(20) + mod(ability) + skillPower(s, p, skill);
  const resistance = hard ? Math.round(profileOf(npc).personality.bravery * 8) + (s.area.safe ? 2 : 0)
    : skillBonus(s, npc, "bartering") + mod(npc.stats?.wits ?? 10) - Math.round(opinionOf(npc, p, now) / (manner === "persuade" ? 10 : 20));
  const won = roll >= 8 + Math.ceil(percent / 3) + resistance;
  rel.negotiatedAt = now;
  practice(s, p, skill, now, out, won);
  if (hard) remember(s, npc, p, now, "threat", `${p.name} intimidated me over a trade`, -6);
  if (won) cart.negotiated = { key: cartKey(cart), percent, until: now + HOUR };
  else delete cart.negotiated;
  s.touch(npc); s.touch(p);
  return out.to(p.id, won ? `${npc.name} accepts ${percent}% off the purchases in this cart. Review the new balance before confirming. Changing the items ends this offer.`
    : `${npc.name} refuses ${percent}% off. Your goods and money stay with you; you can still trade at the quoted price.`);
}

export function spareTradeMoney(s: AreaState, npc: Entity, p: Entity, currency: string, now: number): number {
  const rate = worthHere(s, currency, now, npc);
  return isShopkeeper(npc) ? rate > 0 ? Math.max(0, Math.floor(purseOf(s, npc, now) / rate + 1e-8)) : 0 : personalFunds(s, npc, p, currency, now);
}

/** Positive transfers are payments to the NPC. A short payout requires a separately accepted exact amount. */
export function settlement(s: AreaState, p: Entity, npc: Entity, buys: number[], sales: number[], payment: string, payout: string, now: number, acceptLess?: number) {
  const transfers = new Map<string, number>();
  const get = sales.reduce((n, value) => n + amountFor(s, value, payout, now, "get", npc), 0);
  if (payment === "auto") {
    const chosen = choosePayment(s, p, buys.reduce((n, v) => n + v, 0), now, npc, "auto", id => balance(s, p, id) + (id === payout ? get : 0));
    if ("error" in chosen) return { error: `Couldn't afford this cart: ${chosen.error} You keep everything. Try 'trade negotiate barter 10', persuade, or intimidate.` };
    for (const part of chosen.parts) transfers.set(part.id, part.amount);
  } else transfers.set(payment, buys.reduce((n, v) => n + amountFor(s, v, payment, now, "pay", npc), 0));
  transfers.set(payout, (transfers.get(payout) ?? 0) - get);
  for (const [id, n] of transfers) if (n > balance(s, p, id)) return { error: `Couldn't afford this cart: you need ${fmt(id, n)}. You keep everything. Try 'trade negotiate barter 10', persuade, or intimidate.` };
  const owing = Math.max(0, -(transfers.get(payout) ?? 0));
  const incoming = [...transfers].reduce((n, [id, amount]) => n + Math.max(0, amount) * worthHere(s, id, now, npc), 0);
  const available = isShopkeeper(npc) ? Math.max(0, Math.floor((purseOf(s, npc, now) + incoming) / worthHere(s, payout, now, npc) + 1e-8)) : personalFunds(s, npc, p, payout, now);
  let forgone = 0;
  if (owing > available) {
    if (acceptLess === undefined) return { error: `${npc.name} only has ${fmt(payout, available)} to spare for this balance (quoted ${fmt(payout, owing)}). You keep everything. Accept less explicitly, buy something too, or change currencies.`, short: available };
    if (acceptLess !== available) return { error: "Their available payment has changed. Review the new balance before accepting less." };
    transfers.set(payout, -available);
    forgone = (owing - available) * worthHere(s, payout, now, npc);
  } else if (acceptLess !== undefined) return { error: "This trade no longer needs a reduced payout. Review and confirm it at full value." };
  return { transfers, forgone, get };
}

/** One meaningful concession per day may earn goodwill; unsuccessful rolls also consume the opportunity. */
export function appreciateConcession(s: AreaState, p: Entity, npc: Entity, value: number, now: number, out: Out): void {
  if (value < 3) return;
  const rel = relationship(npc, p) ?? remember(s, npc, p, now, "conversation", "Completed a trade.", 0);
  if (rel.concededAt !== undefined && now - rel.concededAt < 24 * HOUR) return;
  rel.concededAt = now; s.touch(npc);
  if (s.rng.next() >= Math.min(0.75, 0.25 + value / 100)) return;
  remember(s, npc, p, now, "gift", `${p.name} accepted less than the agreed value of their goods`, Math.min(5, 1 + Math.floor(value / 10)));
  out.to(p.id, `${npc.name}: "You didn't have to let that difference go. I appreciate it."`);
}
