import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { tradeView, type NpcTradeView } from "../src/engine/commands";
import { balance } from "../src/engine/currencies";
import { handle, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { skillThreshold } from "../src/engine/progression";
import { relationship, remember } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { purseOf } from "../src/engine/trader-tastes";
import type { Skill } from "../src/engine/types";
// @ts-expect-error browser module
import { reducedPayout } from "../public/trade-balance.js";
import "../src/world/world";

const NOW = 1000 * HOUR;
function setup(personal = false) {
  const s = new AreaState({ id: "market", name: "Market", region: "test", outdoor: false, desc: "A market.", tags: ["lit"], exits: [] }, withConfig({ minds: { enabled: false }, money: { dailyDrift: 0 } }), scripted([20]));
  s.now = NOW;
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  for (const i of s.held(p.id)) s.remove(i.id); p.equipment = {};
  const n = s.spawn(personal ? "survivor" : "scavenger", { area: s.area.id }, NOW);
  n.name = "Fen"; n.attrs = { ...n.attrs, personalTrade: true, accepts: { usd: 1, scrap: 1 } };
  if (personal) { for (const i of s.held(n.id)) s.remove(i.id); n.equipment = {}; s.give(n, "dollars", NOW, 5); }
  remember(s, n, p, NOW, "conversation", "met", 0).opinion = 0;
  const run = (cmd: string, now = NOW) => plain(handle(s, p.id, cmd, { now, realNow: now }).messages.map(m => m.text).join("\n"));
  run(`trade #${n.id}`);
  if (!personal) n.attrs!.sells = ["knife", "rope", "rag", "pistol"];
  const view = () => tradeView(s, p, s.now, s.now) as NpcTradeView;
  const skill = (id: Skill, level: number) => { (p.skills ??= {})[id] = { xp: skillThreshold(s, level) }; };
  const fund = (n = 1000) => s.give(p, "dollars", NOW, n);
  return { s, p, n, run, view, skill, fund };
}

describe("explicit concessions at settlement", () => {
  it("lets an unfunded merchant consider several items but never silently accepts less", () => {
    const g = setup(); g.n.attrs!.purse = { left: 0.8, at: NOW };
    const laptop = g.s.give(g.p, "laptop", NOW), kit = g.s.give(g.p, "first_aid_kit", NOW);
    g.run(`trade sell #${laptop.id}`); g.run(`trade sell #${kit.id}`);
    expect(g.view().sellCount).toBe(2);
    expect(g.run("trade confirm for usd")).toContain("Accept $4");
    expect(g.s.get(laptop.id)?.loc.in).toBe(g.p.id); expect(g.s.get(kit.id)?.loc.in).toBe(g.p.id);
    expect(balance(g.s, g.p, "usd")).toBe(0);
    const offer = reducedPayout(g.view(), "usd", "usd")!;
    expect(offer.amount).toBe(4); expect(offer.forgone).toBeGreaterThan(0);
    expect(g.run(`trade confirm for usd less ${offer.amount}`)).toContain("You accept $4");
    expect(balance(g.s, g.p, "usd")).toBe(4); expect(purseOf(g.s, g.n, NOW)).toBeCloseTo(0);
    expect(g.s.get(laptop.id)).toBeUndefined(); expect(g.s.get(kit.id)).toBeUndefined();
    expect(g.view().sellCount).toBe(0);
  });

  it("requires fresh consent when the merchant budget changes, and allows an explicit zero payout", () => {
    const g = setup(); g.n.attrs!.purse = { left: 4, at: NOW };
    const item = g.s.give(g.p, "laptop", NOW); g.run(`trade sell #${item.id}`);
    g.n.attrs!.purse = { left: 0, at: NOW };
    expect(g.run("trade confirm for usd less 4")).toContain("payment has changed");
    expect(g.s.get(item.id)?.loc.in).toBe(g.p.id);
    expect(g.run("trade confirm for usd less 0")).toContain("You accept $0");
    expect(balance(g.s, g.p, "usd")).toBe(0); expect(g.view().sellCount).toBe(0);
  });

  it("does not move purchases or sales if either side cannot settle the whole cart", () => {
    const g = setup(); g.n.attrs!.purse = { left: 1, at: NOW };
    const item = g.s.give(g.p, "rag", NOW); g.run(`trade sell #${item.id}`); g.run("trade buy pistol");
    expect(g.run("trade confirm with usd for usd")).toContain("Couldn't afford");
    expect(g.s.countOf(g.p.id, "pistol")).toBe(0); expect(g.s.get(item.id)?.loc.in).toBe(g.p.id);
    expect(purseOf(g.s, g.n, NOW)).toBe(1);
  });

  it("supports different payment currencies, with the quote matching the available payout", () => {
    const g = setup(); g.n.attrs!.purse = { left: 2.5, at: NOW }; g.fund();
    const item = g.s.give(g.p, "laptop", NOW); g.run(`trade sell #${item.id}`); g.run("trade buy rag");
    const offer = reducedPayout(g.view(), "usd", "scrap")!;
    expect(offer).toBeDefined();
    expect(g.run(`trade confirm with usd for scrap less ${offer.amount}`)).toContain("You accept");
    expect(balance(g.s, g.p, "scrap")).toBe(offer.amount);
    expect(purseOf(g.s, g.n, NOW)).toBeGreaterThanOrEqual(0);
  });

  it("keeps personal trades tied to real money and item interest when accepting less", () => {
    const g = setup(true), item = g.s.give(g.p, "canned_food", NOW, 3);
    g.run(`trade quantity #${g.n.id} sale sell #${item.id} 3`);
    const offer = reducedPayout(g.view(), "usd", "usd")!;
    expect(offer).toBeDefined();
    expect(g.run(`trade confirm for usd less ${offer.amount}`)).toContain("finish the exchange");
    expect(g.s.countOf(g.n.id, "canned_food")).toBe(3);
    expect(balance(g.s, g.n, "usd")).toBe(0); expect(balance(g.s, g.p, "usd")).toBe(5);
    const extra = g.s.give(g.p, "canned_food", NOW);
    expect(g.run(`trade sell #${extra.id}`)).toContain("doesn't need");
    expect(extra.loc.in).toBe(g.p.id);
  });

  it("rechecks the selected goods before accepting a reduced payout", () => {
    const g = setup(); g.n.attrs!.purse = { left: 0, at: NOW };
    const item = g.s.give(g.p, "laptop", NOW); g.run(`trade sell #${item.id}`);
    item.loc = { area: g.s.area.id };
    expect(g.run("trade confirm for usd less 0")).toContain("has moved");
    expect(relationship(g.n, g.p)!.concededAt).toBeUndefined();
  });
});

describe("cart-specific negotiation", () => {
  it.each([["barter", "bartering"], ["persuade", "persuasion"], ["intimidate", "coercion"]] as const)("uses %s and the player's %s skill", (manner, skill) => {
    const low = setup(), high = setup();
    for (const g of [low, high]) { g.s.rng.die = () => 1; g.p.stats!.wits = 10; g.p.stats!.str = 10; g.n.stats!.wits = 10; g.n.npc!.personality = { ...g.n.npc!.personality, bravery: 0.5 }; g.run("trade buy knife"); }
    high.skill(skill, 100);
    expect(low.run(`trade negotiate ${manner} 10`)).toContain("refuses");
    expect(high.run(`trade negotiate ${manner} 10`)).toContain("accepts 10%");
    expect(low.view().discount).toBe(0); expect(high.view().discount).toBe(10);
    if (manner === "intimidate") expect(relationship(high.n, high.p)!.opinion).toBeLessThan(0);
  });

  it("changes the quoted balance, then settles only the agreed discounted amount", () => {
    const g = setup(); g.fund(); g.skill("bartering", 100); g.run("trade buy 2 knife");
    const before = g.view().money.find(m => m.id === "usd")!.amounts!.buy;
    g.run("trade negotiate barter 20");
    const after = g.view().money.find(m => m.id === "usd")!.amounts!.buy;
    expect(after).toBeLessThan(before);
    const had = balance(g.s, g.p, "usd");
    expect(g.run("trade confirm with usd")).toContain("Bought 2 x");
    expect(balance(g.s, g.p, "usd")).toBe(had - after);
    expect(g.s.countOf(g.p.id, "knife")).toBe(2);
  });

  it("ends a discount on cart edits and prevents rerolls by reopening the shop", () => {
    const g = setup(); g.skill("bartering", 100); g.run("trade buy knife"); g.run("trade negotiate barter 10");
    g.run("trade buy rope"); expect(g.view().discount).toBe(0);
    g.run("trade remove rope"); expect(g.view().discount).toBe(0);
    g.run("trade close"); g.run(`trade #${g.n.id}`); g.run("trade buy knife");
    expect(g.run("trade negotiate persuade 5")).toContain("already considered");
  });

  it("uses the same discounted settlement for a personal trader", () => {
    const g = setup(true); g.fund(); g.skill("bartering", 100);
    const item = g.s.give(g.n, "knife", NOW); g.s.give(g.n, "knife", NOW); g.s.give(g.n, "knife", NOW);
    g.run(`trade buy #${item.id}`);
    // Choose an actually spare instance if this one was reserved as a tool.
    if (!g.view().buyCount) g.run(`trade buy #${g.view().stock[0]!.id}`);
    expect(g.run("trade negotiate barter 15")).toContain("accepts 15%");
    const cost = g.view().money.find(m => m.id === "usd")!.amounts!.buy, had = balance(g.s, g.p, "usd");
    expect(g.run("trade confirm with usd")).toContain("finish the exchange");
    expect(balance(g.s, g.p, "usd")).toBe(had - cost);
  });
});

describe("goodwill from actual forgone value", () => {
  it("sometimes appreciates a meaningful concession, once per day, after goods transfer", () => {
    const g = setup(); g.n.attrs!.purse = { left: 0, at: NOW }; g.s.rng.next = () => 0;
    const give = () => { const item = g.s.give(g.p, "laptop", NOW); g.run(`trade sell #${item.id}`); return g.run("trade confirm for usd less 0"); };
    expect(give()).toContain("I appreciate it");
    const opinion = relationship(g.n, g.p)!.opinion;
    expect(opinion).toBeGreaterThan(0); expect(opinion).toBeLessThanOrEqual(5);
    expect(give()).not.toContain("I appreciate it"); expect(relationship(g.n, g.p)!.opinion).toBe(opinion);
  });

  it("does not guarantee goodwill or let an unsuccessful roll be retried immediately", () => {
    const g = setup(); g.n.attrs!.purse = { left: 0, at: NOW }; g.s.rng.next = () => 0.99;
    const item = g.s.give(g.p, "laptop", NOW); g.run(`trade sell #${item.id}`);
    g.run("trade confirm for usd less 0");
    expect(relationship(g.n, g.p)!.opinion).toBe(0);
    expect(relationship(g.n, g.p)!.concededAt).toBe(NOW);
  });
});
