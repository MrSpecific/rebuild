/**
 * Deals: promises, debts and favours between a player and an NPC. The NPC
 * keeps them (in its mind, so they travel and persist with it), watches for
 * the player to come through, and follows up: a reminder when it's nearly due,
 * thanks when it's kept, and a grudge (and a story that gets around) when it's
 * broken. A favour runs the other way: the NPC owes the player and pays it back
 * the next time they meet.
 *
 * Deals start from plain speech ("I'll bring you two firewood tomorrow"),
 * from asking a friendly trader for a loan, from a gift that landed when
 * someone was in need, or from the game master.
 */
import { roundSupply, supplyItems, supplyUnits } from "./supplies";
import { HOUR, MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { t as mk } from "./markup";
import { ensureMind, feel } from "./minds";
import { commonName } from "./naming";
import { recordDeed } from "./reputation";
import { amendsBroken, amendsPaid } from "./kin";
import { COMMON_NEEDS } from "./npc-needs";
import { AreaState, Out, capitalize, isAlive, isAwake, newId } from "./state";
import { changePurse, covers } from "./trader-tastes";
import type { Entity } from "./types";

export type DealKind = "promise" | "debt" | "favour";
export interface Deal {
  id: string;
  player: string;
  playerName: string;
  kind: DealKind;
  /** In the NPC's words, after "you": "bring me 2 firewood". For a favour: what the player did. */
  text: string;
  template?: string;
  qty?: number;
  got?: number;
  at: number;
  due?: number;
  remindedAt?: number;
  /** Paid for something done to one of their family: which (kin.ts). */
  amends?: string;
  /** Where it was agreed. Someone waiting on a promise stays around here. */
  area?: string;
}

/** The player's own note of what they said they'd do, so their list of jobs can show it from anywhere. */
export interface PromiseNote {
  id: string;
  npc: string;
  name: string;
  kind: DealKind;
  template: string;
  /** How many are still to come. */
  left: number;
  due?: number;
  area: string;
  place: string;
}

export const DEALS = {
  maxPerNpc: 6,
  maxOpenWith: 3,
  maxQty: 100,
  minHours: 1,
  maxHours: 7 * 24,
  defaultHours: 24,
  remindWithin: 12 * HOUR,
  remindEvery: 3 * HOUR,
  keptOpinion: 12,
  brokenOpinion: -20,
  loan: 20,
  loanInterest: 0.2,
  loanHours: 48,
  /** How long someone gives you when you offer to fetch what they need. */
  errandHours: 7 * 24,
  /** Opinion won back by turning up with it after all. */
  mendedOpinion: 10,
  favourHours: 1,
};

/** Hooks into relationships.ts, set there (avoids an import cycle). */
// A var with no starting value: import order can have relationships.ts set this before this file's own body has run.
// eslint-disable-next-line no-var
var adjustOpinion: ((s: AreaState, npc: Entity, p: Entity, delta: number, text: string, now: number) => void) | undefined;
export function setOpinionHook(fn: NonNullable<typeof adjustOpinion>): void {
  adjustOpinion = fn;
}

export function dealsOf(npc: Entity): Deal[] {
  return npc.npc?.mind?.deals ?? [];
}
export function dealsWith(npc: Entity, p: Entity): Deal[] {
  return dealsOf(npc).filter((d) => d.player === p.id);
}

export { COMMON_NEEDS } from "./npc-needs";

export const qtyName = (template: string, qty: number) => {
  const t = TEMPLATES[template];
  if (qty === 1) return t?.name ?? template;
  if (!Number.isInteger(qty)) {
    if (template === "firewood") {
      const armfuls = Math.floor(qty), sticks = Math.round((qty - armfuls) * 10);
      return `${armfuls ? `${armfuls} armful${armfuls === 1 ? "" : "s"} of firewood and ` : ""}${sticks} small stick${sticks === 1 ? "" : "s"}`;
    }
    return `${roundSupply(qty)} × ${t?.name ?? template}`;
  }
  const kw = t?.keywords[0] ?? template;
  return `${qty} ${/(s|wood|scrap|meat|water|feed|grain|fish|ammo)$/.test(kw) ? kw : `${kw}s`}`;
};

/** The player's things that would settle a deal, or go toward it. */
export function heldFor(s: AreaState, p: Entity, deal: Deal): Entity[] {
  if (deal.kind === "favour" || !deal.template) return [];
  return supplyItems(s.held(p.id), deal.template);
}

/** What this person is waiting for that the player has on them, and the command that hands it over. */
export function owedNow(s: AreaState, npc: Entity, p: Entity): { deal: Deal; items: Entity[]; qty: number; run: string }[] {
  return dealsWith(npc, p).flatMap((deal) => {
    const items = heldFor(s, p, deal);
    if (!items.length) return [];
    const same = items.filter((e) => e.template === items[0]!.template).reduce((n, e) => n + (e.item?.qty ?? 1), 0);
    const left = roundSupply((deal.qty ?? 1) - (deal.got ?? 0));
    const qty = Math.min(items[0]!.item?.qty ?? same, Math.ceil(roundSupply(left / supplyUnits(deal.template!, items[0]!))));
    return [{ deal, items, qty, run: `give ${qty} #${items[0]!.id} to #${npc.id}` }];
  });
}

/** Is this person staying put for someone who promised them something? */
export function waiting(npc: Entity, now: number): Deal | undefined {
  return dealsOf(npc).find((d) => d.kind === "promise" && d.due !== undefined && d.due > now);
}

const notes = (p: Entity) => (p.attrs?.promises as PromiseNote[] | undefined) ?? [];

function setNotes(s: AreaState, p: Entity, next: PromiseNote[]): void {
  if (next.length) (p.attrs ??= {}).promises = next;
  else delete p.attrs?.promises;
  s.touch(p);
}

/** Bring the player's note of a deal up to date. */
function noteDeal(s: AreaState, npc: Entity, p: Entity, deal: Deal): void {
  if (deal.kind === "favour" || !deal.template) return;
  const note: PromiseNote = { id: deal.id, npc: npc.id, name: npc.name, kind: deal.kind, template: deal.template, left: roundSupply((deal.qty ?? 1) - (deal.got ?? 0)), due: deal.due, area: s.area.id, place: s.area.name };
  const old = notes(p).find((n) => n.id === deal.id);
  if (old && JSON.stringify(old) === JSON.stringify(note)) return;
  setNotes(s, p, [...notes(p).filter((n) => n.id !== deal.id), note]);
}

/** There's nobody left to keep the promise to. */
export function forgetPromises(s: AreaState, p: Entity, npc: string): void {
  if (notes(p).some((n) => n.npc === npc)) setNotes(s, p, notes(p).filter((n) => n.npc !== npc));
}

/** What the player has said they'd bring people and can still make good on. */
export function openPromises(p: Entity, now: number): PromiseNote[] {
  return notes(p).filter((n) => n.due === undefined || now - n.due < DEALS.maxHours * HOUR);
}

/** The same in words, for their list of jobs. */
export function promisesOf(p: Entity, now: number): string[] {
  return openPromises(p, now).map((n) => {
    const what = qtyName(n.template, n.left);
    const when = n.due === undefined ? "" : now > n.due ? ", overdue" : `, ${hoursText(n.due - now)}`;
    return `${n.kind === "debt" ? "You owe" : "You promised"} ${n.name} ${what} (${n.place}${when}).`;
  });
}

/** Add a deal after checking it makes sense. Returns the deal, or why not. */
export function makeDeal(s: AreaState, npc: Entity, p: Entity, d: { kind: DealKind; text?: string; template?: string; qty?: number; hours?: number; amends?: string }, now: number): Deal | string {
  if (!npc.npc || p.kind !== "player") return "not a person and a player";
  if (!["promise", "debt", "favour"].includes(d.kind)) return "unknown kind of deal";
  if (d.template !== undefined && TEMPLATES[d.template]?.kind !== "item") return `no such item ${d.template}`;
  if (d.kind !== "favour" && !d.template) return "a promise or debt needs an item";
  const qty = d.template ? Math.max(1, Math.min(DEALS.maxQty, Math.round(d.qty ?? 1))) : undefined;
  const open = dealsWith(npc, p);
  if (open.length >= DEALS.maxOpenWith) return "too many open deals with them";
  const same = open.find((x) => x.kind === d.kind && x.template === d.template && d.template);
  if (same) return "already agreed";
  const hours = Math.max(DEALS.minHours, Math.min(DEALS.maxHours, d.hours ?? DEALS.defaultHours));
  const text = (d.text?.trim() || (d.template ? `bring me ${qtyName(d.template, qty!)}` : "helped me")).slice(0, 100);
  const deal: Deal = { id: newId("d"), player: p.id, playerName: p.name, kind: d.kind, text, template: d.template, qty, got: 0, at: now, due: d.kind === "favour" ? undefined : now + hours * HOUR, area: s.area.id, ...(d.amends ? { amends: d.amends } : {}) };
  const m = ensureMind(s, npc, now);
  m.deals = [...(m.deals ?? []), deal];
  // Room for new deals: drop the oldest favours first, then the oldest anything.
  while (m.deals.length > DEALS.maxPerNpc) {
    const i = m.deals.findIndex((x) => x.kind === "favour");
    m.deals.splice(i >= 0 ? i : 0, 1);
  }
  s.touch(npc);
  noteDeal(s, npc, p, deal);
  return deal;
}

function close(s: AreaState, npc: Entity, deal: Deal): void {
  const m = npc.npc?.mind;
  if (!m?.deals) return;
  m.deals = m.deals.filter((x) => x.id !== deal.id);
  const p = s.get(deal.player);
  if (p && notes(p).some((n) => n.id === deal.id)) setNotes(s, p, notes(p).filter((n) => n.id !== deal.id));
  if (!m.deals.length) delete m.deals;
  s.touch(npc);
}

const line = (npc: Entity, text: string) => `${mk("friendly", capitalize(npc.name))}: "${text}"`;
export const hoursText = (ms: number) => (ms < 90 * MINUTE ? "within the hour" : ms < 20 * HOUR ? `in about ${Math.round(ms / HOUR)} hours` : ms < 36 * HOUR ? "by tomorrow" : `in ${Math.round(ms / (24 * HOUR))} days`);

/** The player handed something over: count it toward what they owe. */
export function onGiven(s: AreaState, npc: Entity, p: Entity, item: Entity, qty: number, now: number): Out {
  const out = new Out();
  const template = item.template;
  if (!template) return out;
  for (const deal of dealsWith(npc, p)) {
    if (deal.kind === "favour" || !deal.template || !supplyUnits(deal.template, item) || !deal.qty) continue;
    deal.got = roundSupply((deal.got ?? 0) + qty * supplyUnits(deal.template, item));
    if (deal.kind === "debt") changePurse(s, npc, qty * (TEMPLATES[template]?.item?.value ?? 0), now);
    s.touch(npc);
    if (deal.got < deal.qty) {
      noteDeal(s, npc, p, deal);
      out.to(p.id, line(npc, Number.isInteger(deal.got) ? `That's ${deal.got} of ${deal.qty}. I'm counting.` : `That helps. I still need ${qtyName(deal.template, roundSupply(deal.qty - deal.got))}.`));
      return out;
    }
    close(s, npc, deal);
    const late = deal.due !== undefined && now > deal.due;
    adjustOpinion?.(s, npc, p, late ? Math.round(DEALS.keptOpinion / 2) : DEALS.keptOpinion, `${p.name} ${deal.kind === "debt" ? "paid back what they owed" : "kept their word"}`, now);
    feel(s, npc, 8, `${p.name} came through`, now);
    recordDeed(s, p, "word", `kept their word to ${commonName(npc)}`, late ? 3 : 6, now);
    out.to(p.id, line(npc, deal.amends ? amendsPaid(s, p, npc, deal.amends, now) : deal.kind === "debt" ? (late ? "Late, but paid. We're square." : "Paid in full. We're square, and I'll remember you're good for it.") : (late ? "Took you long enough. Still, you came through." : "You came through. I won't forget that.")));
    return out;
  }
  // Too late for the promise, but not too late to turn up with it.
  const rel = npc.npc?.mind?.relationships?.[p.id];
  const broken = rel?.memories.find((m) => {
    const about = m.kind === "deal" ? /broke their word(?: about (.+))?$/.exec(m.text) : null;
    const promised = about?.[1] && (TEMPLATES[about[1]] ? about[1] : Object.entries(TEMPLATES).find(([, t]) => t.name === about[1])?.[0]);
    return !!about && (about[1] ? !!promised && supplyUnits(promised, item) > 0 : COMMON_NEEDS.some(t => supplyUnits(t, item) > 0));
  });
  if (!rel || !broken) return out;
  rel.memories = rel.memories.filter((m) => m !== broken);
  adjustOpinion?.(s, npc, p, DEALS.mendedOpinion, `${p.name} came through late`, now);
  feel(s, npc, 6, `${p.name} came through late`, now);
  recordDeed(s, p, "word", `made good on a late promise to ${commonName(npc)}`, 4, now);
  return out.to(p.id, line(npc, "I'd given up on you. I shouldn't have. Thank you."));
}

/** What the NPC says about open deals when they see the player: thanks, reminders, grudges, repayment. */
export function followUp(s: AreaState, npc: Entity, p: Entity, now: number, opts: { talking?: boolean } = {}): Out {
  const out = new Out();
  if (!npc.npc || !isAlive(npc) || !isAwake(npc, now) || npc.conditions?.bound) return out;
  for (const deal of dealsWith(npc, p)) {
    if (deal.kind === "favour") {
      if (now - deal.at < DEALS.favourHours * HOUR && !opts.talking) continue;
      out.merge(repayFavour(s, npc, p, deal, now));
      continue;
    }
    if (deal.due === undefined) continue;
    noteDeal(s, npc, p, deal);
    const what = deal.template && deal.qty ? qtyName(deal.template, deal.qty - (deal.got ?? 0)) : deal.text;
    if (deal.kind === "promise" && now > deal.due && heldFor(s, p, deal).length) {
      // Late, but they've got it with them.
      if (opts.talking || deal.remindedAt === undefined || now - deal.remindedAt >= DEALS.remindEvery) {
        deal.remindedAt = now;
        s.touch(npc);
        out.to(p.id, line(npc, `You're late. Tell me that's ${what} you've got there.`));
      }
      continue;
    }
    if (now > deal.due) {
      close(s, npc, deal);
      const debt = deal.kind === "debt";
      adjustOpinion?.(s, npc, p, debt ? DEALS.brokenOpinion - 10 : DEALS.brokenOpinion, `${p.name} ${debt ? "never paid me back" : `broke their word about ${qtyName(deal.template ?? "supplies", 1)}`}`, now);
      feel(s, npc, -10, `${p.name} let me down`, now);
      recordDeed(s, p, "word", debt ? `skipped out on a debt to ${commonName(npc)}` : `broke their word to ${commonName(npc)}`, debt ? -12 : -8, now);
      if (deal.amends) { out.to(p.id, line(npc, amendsBroken(s, p, npc, deal.amends, now))); continue; }
      const ruthless = npc.npc.moralCode === "ruthless" || npc.npc.temper === "aggressive";
      if (debt && ruthless && !s.area.safe) {
        (npc.attrs ??= {}).target = p.id;
        out.to(p.id, line(npc, `You owe me ${what}. I'm here to collect.`));
      } else {
        out.to(p.id, line(npc, debt ? `You still owe me ${what}. I trusted you.` : `You said you'd ${deal.text}. I won't forget that you didn't.`));
      }
      continue;
    }
    const left = deal.due - now;
    if ((opts.talking || left <= DEALS.remindWithin) && (deal.remindedAt === undefined || now - deal.remindedAt >= DEALS.remindEvery)) {
      deal.remindedAt = now;
      s.touch(npc);
      out.to(p.id, line(npc, deal.kind === "debt" ? `Don't forget, you owe me ${what}, ${hoursText(left)}.` : `Still counting on you for ${what}, ${hoursText(left)}.`));
    }
  }
  return out;
}

const USEFUL = (e: Entity) => !!e.item && (!!e.food || !!e.attrs?.heals || e.template === "water_bottle" || e.template === "bandage");

/** Paying back a favour: something useful they carry, or failing that, money or a tip. */
function repayFavour(s: AreaState, npc: Entity, p: Entity, deal: Deal, now: number): Out {
  const out = new Out();
  close(s, npc, deal);
  const gift = s.contents(npc.id).find((e) => USEFUL(e));
  if (gift) {
    const qty = gift.item?.qty ?? 1;
    if (qty > 1) {
      s.consumeItem(npc.id, gift, 1);
      s.give(p, gift.template!, now);
    } else {
      gift.loc = { in: p.id };
      s.touch(gift);
    }
    out.to(p.id, line(npc, `I owe you for that time you ${deal.text.replace(/^helped me/, "helped me out")}. Here, take this.`) + `\n${capitalize(npc.name)} gives you ${gift.name}.`);
    out.event({ type: "give", at: now, actor: npc.id, target: p.id, text: `${npc.name} repaid a favour to ${p.name} with ${gift.name}` });
  } else {
    adjustOpinion?.(s, npc, p, 5, `owe ${p.name} a favour`, now);
    out.to(p.id, line(npc, "I still owe you, and I haven't got much. Ask me anything, I'll tell you straight."));
  }
  return out;
}

/** A gift that lands when someone needs it becomes a favour they mean to repay. */
export function favourFromGift(s: AreaState, npc: Entity, p: Entity, item: Entity, now: number): void {
  if (!npc.npc || p.kind !== "player" || npc.npc.moralCode === "ruthless") return;
  const hungry = (npc.npc.mind?.hunger ?? npc.needs?.hunger ?? 0) >= 40 && !!item.food;
  const hurt = !!npc.stats && npc.stats.hp < npc.stats.maxHp && !!item.attrs?.heals;
  if (!hungry && !hurt) return;
  makeDeal(s, npc, p, { kind: "favour", text: hungry ? "fed me when I was starving" : "patched me up" }, now);
}

/** A friendly trader will lend a little money, to be paid back with interest. */
export function askLoan(s: AreaState, npc: Entity, p: Entity, friendly: boolean, currency: string | undefined, now: number): Out {
  const out = new Out();
  const sells = !!npc.attrs?.sells;
  if (!sells || !currency) return out.to(p.id, line(npc, "I'm no bank. Try a trader."));
  if (dealsWith(npc, p).some((d) => d.kind === "debt")) return out.to(p.id, line(npc, "Pay back what you owe me first."));
  if (!friendly) return out.to(p.id, line(npc, "Lend to you? I don't know you well enough."));
  const lent = DEALS.loan * (TEMPLATES[currency]?.item?.value ?? 0);
  if (!covers(s, npc, lent, now)) return out.to(p.id, line(npc, "I would, but I'm short myself. Ask me another day."));
  const owe = Math.round(DEALS.loan * (1 + DEALS.loanInterest));
  const tpl = currency;
  const deal = makeDeal(s, npc, p, { kind: "debt", template: tpl, qty: owe, hours: DEALS.loanHours, text: `pay me back ${qtyName(tpl, owe)}` }, now);
  if (typeof deal === "string") return out.to(p.id, line(npc, "Not right now."));
  s.give(p, tpl, now, DEALS.loan);
  changePurse(s, npc, -lent, now);
  out.to(p.id, line(npc, `All right. ${qtyName(tpl, DEALS.loan)} now, ${qtyName(tpl, owe)} back within two days. Don't make me come looking.`) + `\n${mk("sys", `(You owe ${npc.name} ${qtyName(tpl, owe)}. 'give ${owe} ${TEMPLATES[tpl]?.keywords[0] ?? tpl} to ${npc.keywords[0]}' to pay it back.)`)}`);
  out.event({ type: "give", at: now, actor: npc.id, target: p.id, text: `${npc.name} lent ${p.name} ${qtyName(tpl, DEALS.loan)}` });
  return out;
}

/** "ask <npc> about deals": what's open between you, in their words. Collecting a favour happens here too. */
export function describeDeals(s: AreaState, npc: Entity, p: Entity, now: number): Out {
  const out = new Out();
  const open = dealsWith(npc, p);
  if (!open.length) return out.to(p.id, line(npc, "We're square, you and me."));
  out.merge(followUp(s, npc, p, now, { talking: true }));
  return out;
}

// ---------- Promises in plain speech ----------

const NUMBERS: Record<string, number> = { a: 1, an: 1, one: 1, some: 2, two: 2, couple: 2, three: 3, few: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const PROMISE = /\b(?:i'?ll|i will|i promise(?: to)?|i can|let me)\s+(?:bring|get|find|fetch|grab)\s+(?:you\s+)?(?:back\s+)?(\d+|a|an|one|some|two|couple(?: of)?|three|few|four|five|six|seven|eight|nine|ten)?\s*([a-z][a-z' -]*?)(?:\s+(by tonight|tonight|by tomorrow|tomorrow|today|soon|later|in (\d+) (?:hours?|days?))|\s*[.!,]|\s*$)/i;

/** Find the item template a few words name, by keywords. */
export function templateFromWords(words: string): string | undefined {
  const w = words.toLowerCase().trim().replace(/^(of|the|some|more)\s+/, "").replace(/\s+for you$/, "");
  if (!w) return undefined;
  const singular = (x: string) => x.replace(/ies$/, "y").replace(/(ch|sh|x)es$/, "$1").replace(/s$/, "");
  let best: { id: string; score: number } | undefined;
  for (const [id, t] of Object.entries(TEMPLATES)) {
    if (t.kind !== "item" || id.startsWith("corpse")) continue;
    const kws = t.keywords.map((k) => k.toLowerCase());
    const score = kws.includes(w) ? 3 : kws.includes(singular(w)) ? 2 : (t.name ?? "").toLowerCase().replace(/^(a|an|some) /, "") === w ? 3 : 0;
    if (score && (!best || score > best.score)) best = { id, score };
  }
  return best?.id;
}

/** "I'll bring you two firewood tomorrow": the person spoken to holds you to it. */
export function promiseFromSay(s: AreaState, npc: Entity, p: Entity, text: string, now: number): Out | undefined {
  const m = PROMISE.exec(text);
  if (!m) return undefined;
  const template = templateFromWords(m[2] ?? "");
  if (!template) return undefined;
  const n = m[1] ? (/^\d+$/.test(m[1]) ? Number(m[1]) : NUMBERS[m[1].toLowerCase().split(" ")[0]!] ?? 1) : 1;
  const when = (m[3] ?? "").toLowerCase();
  const hours = m[4] ? Number(m[4]) * (/day/.test(when) ? 24 : 1) : /tonight|today/.test(when) ? 8 : /soon/.test(when) ? 6 : DEALS.defaultHours;
  const deal = makeDeal(s, npc, p, { kind: "promise", template, qty: n }, now, ) ;
  if (typeof deal === "string") {
    if (deal === "already agreed") return new Out().to(p.id, line(npc, "You already said. I'm still waiting."));
    return undefined;
  }
  deal.due = now + Math.max(DEALS.minHours, Math.min(DEALS.maxHours, hours)) * HOUR;
  noteDeal(s, npc, p, deal);
  const out = new Out();
  out.to(p.id, line(npc, `${qtyName(template, deal.qty!)}, ${hoursText(deal.due - now)}. I'll hold you to that.`));
  out.event({ type: "deal", at: now, actor: p.id, target: npc.id, text: `${p.name} promised ${npc.name} ${qtyName(template, deal.qty!)}` });
  return out;
}

/** Short lines for the game master's context: what's open between this NPC and the actor. */
export function dealsForGm(npc: Entity, p: Entity, now: number): string[] | undefined {
  const open = dealsWith(npc, p);
  if (!open.length) return undefined;
  return open.map((d) => d.kind === "favour" ? `owes the actor a favour: actor ${d.text}` : `actor ${d.kind === "debt" ? "owes them" : "promised to"} ${d.text}${d.due ? `, due in ${Math.max(0, Math.round((d.due - now) / HOUR))}h` : ""}`);
}
