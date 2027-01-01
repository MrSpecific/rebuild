import { describe, expect, it } from "vitest";
import { tradeView } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { balance } from "../src/engine/currencies";
import { FENCE_PREMIUM, dealFactor, onBought, onSold, priceFor } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { mannerOf } from "../src/engine/haggle";
import { plain } from "../src/engine/markup";
import { agree } from "../src/engine/pronouns";
import { ensureMind } from "../src/engine/minds";
import { skillThreshold } from "../src/engine/progression";
import { relationship, remember } from "../src/engine/relationships";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { TASTES, changePurse, purseOf, tasteFactor, tastesOf, usualPurse } from "../src/engine/trader-tastes";
import type { Skill } from "../src/engine/types";
import { getArea } from "../src/world/world";

const T0 = 1000 * HOUR;
const SETTLED = ["starterStockV1", "pantryStockV1", "refreshmentStockV1", "beerSelectionV1", "fieldStockV1", "fieldStockV2", "hygieneStockV1", "firearmsStockV1", "firearmsStockV2", "tackleStockV1", "packStockV1", "expeditionStockV1", "usefulStockV1", "instrumentStockV1", "everydayStockV1", "homesteadStockV1", "homesteadStockV2", "apothecaryStockV1", "orchardStockV1", "reedbankStockV1", "outfittingStockV1", "workshopStockV1", "workshopStockV2", "energyRefreshmentStockV1", "energySnackStockV1", "constructionStockV1", "timepieceStockV1"];

function setup(template = "scavenger", sells?: string[]) {
  const s = new AreaState(structuredClone(getArea("camp_square")!), withConfig({ money: { dailyDrift: 0 } }), mulberry32(7));
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const me = newPlayer(s, "Ash", T0); login(s, me.id, T0);
  const t = s.spawn(template, { area: s.area.id }, T0);
  t.name = "Fen"; t.keywords = ["fen"];
  for (const flag of SETTLED) (t.attrs ??= {})[flag] = true;
  if (sells) t.attrs!.sells = sells;
  t.attrs!.accepts = { usd: 1 };
  ensureMind(s, t, T0).mood = 0;
  const run = (command: string, now = T0) => handle(s, me.id, command, { now, realNow: now }).messages
    .filter((m) => m.to !== "room" && m.to.includes(me.id)).map((m) => plain(m.text)).join("\n");
  const skill = (name: Skill, level: number) => { (me.skills ??= {})[name] = { xp: skillThreshold(s, level) }; };
  return { s, me, t, run, skill };
}

describe("a trader's money", () => {
  it("runs out as they buy, comes back as they sell, and returns to the usual in a day", () => {
    const { s, me, t, run } = setup("scavenger", ["knife", "rope"]);
    const usual = usualPurse(s, t);
    expect(usual).toBeGreaterThan(0);
    for (let n = 0; n < 60; n++) s.give(me, "first_aid_kit", T0);
    let sold = 0, reply = "";
    while (sold < 60 && !/to spend/.test(reply = run("sell first aid kit"))) sold++;
    expect(sold).toBeGreaterThan(0);
    expect(sold).toBeLessThan(20);
    expect(reply).toContain(agree(t, "has", "have"));
    expect(reply).toMatch(/ to spend\./);
    const left = purseOf(s, t, T0), had = balance(s, me, "usd");
    expect(run("sell first aid kit")).toMatch(/to spend/);
    expect(balance(s, me, "usd")).toBe(had);
    run("buy knife");
    expect(purseOf(s, t, T0)).toBeGreaterThan(left);
    expect(purseOf(s, t, T0 + 24 * HOUR)).toBeCloseTo(usual, 1);
    // And someone flush with it doesn't stay that way.
    changePurse(s, t, 500, T0);
    expect(purseOf(s, t, T0 + 400 * HOUR)).toBe(usual);
  });

  it("buys as many of a pile as it stretches to, and says so in one line", () => {
    const { s, me, t, run } = setup("scavenger", ["knife"]);
    for (let n = 0; n < 5; n++) s.give(me, "rope", T0);
    const each = priceFor(s, t, "rope", "sell", undefined, me);
    t.attrs!.purse = { left: each * 2, at: T0 };
    expect(run("sell all rope")).toMatch(/^You sell .*\(x2\) for \$\d+\. That's all Fen can pay for\.$/m);
    expect(s.countOf(me.id, "rope")).toBe(3);
  });

  it("can't make change it hasn't got, in a barter or an exchange", () => {
    const { s, me, t, run } = setup("scavenger", ["rag"]);
    t.attrs!.accepts = { usd: 1, scrap: 1 };
    s.give(me, "pistol", T0); s.give(me, "scrap", T0, 100);
    t.attrs!.purse = { left: 1, at: T0 };
    const before = balance(s, me, "usd");
    expect(run("barter pistol for rag")).toContain("can't make the change");
    expect(run("exchange 50 scrap for dollars")).toContain("hasn't got that much");
    expect(s.countOf(me.id, "pistol")).toBe(1);
    expect(balance(s, me, "usd")).toBe(before);
  });

  it("lends only what it has, and goes down for it", () => {
    const { s, me, t, run } = setup("scavenger", ["rag"]);
    remember(s, t, me, T0, "gift", "helped", 60);
    t.attrs!.purse = { left: 1, at: T0 };
    expect(run("ask fen about a loan")).toContain("short myself");
    t.attrs!.purse = { left: 20, at: T0 };
    run("ask fen about a loan");
    expect(purseOf(s, t, T0)).toBeCloseTo(16, 1);
  });
});

describe("the shop window", () => {
  it("closes a sale of several copies in one line for each kind of thing", () => {
    const { s, me, run } = setup("scavenger", ["knife"]);
    for (let n = 0; n < 3; n++) { s.give(me, "rope", T0); s.give(me, "rag", T0); }
    s.give(me, "dollars", T0, 500);
    run("trade");
    for (let n = 0; n < 3; n++) run("trade sell rope");
    run("trade sell rag"); run("trade buy 2 knife");
    const quoted = tradeView(s, me, T0, T0) as never as { money: { sell: string }[] };
    const had = balance(s, me, "usd");
    const text = run("trade confirm"), lines = text.split("\n");
    expect(lines.filter((l) => l.startsWith("Sold"))).toHaveLength(2);
    expect(text).toMatch(/Sold .*rope.* \(x3\) for \$\d+\./);
    expect(lines.filter((l) => l.startsWith("Bought"))).toHaveLength(1);
    const got = [...text.matchAll(/^Sold .* for \$(\d+)\.$/gm)].reduce((n, m) => n + Number(m[1]), 0);
    const paid = Number(/^Bought .* for \$(\d+)\.$/m.exec(text)![1]);
    expect(quoted.money[0]!.sell).toBe(`$${got}`);
    expect(balance(s, me, "usd")).toBe(had + got - paid);
  });

  it("keeps offers beyond the trader budget selected so purchases can cover the difference", () => {
    const { s, me, t, run } = setup("scavenger", ["pistol"]);
    s.consume(me.id, "dollars", balance(s, me, "usd"));
    s.give(me, "laptop", T0); s.give(me, "first_aid_kit", T0); s.give(me, "dollars", T0, 400);
    const laptop = priceFor(s, t, "laptop", "sell", undefined, me);
    t.attrs!.purse = { left: laptop / 2, at: T0 };
    run("trade");
    expect(run("trade sell laptop")).toContain("You'll sell");
    const view = () => tradeView(s, me, T0, T0) as never as { sellCount: number; purse: string; wants: string; yours: { name: string; tooMuch: boolean }[] };
    expect(view().sellCount).toBe(1);
    expect(view().yours.find((y) => y.name.includes("laptop"))!.tooMuch).toBe(true);
    expect(view().purse).toMatch(/^\$\d+$/);
    run("trade buy pistol");
    expect(view().sellCount).toBe(1);
    const text = run("trade confirm");
    expect(text).toMatch(/Sold .*laptop/); expect(text).toMatch(/Bought .*pistol/);
    expect(s.countOf(me.id, "pistol")).toBe(1);
  });

  it("doesn't hand over money it hasn't got when the buying falls through", () => {
    const { s, me, t, run } = setup("scavenger", ["pistol"]);
    s.consume(me.id, "dollars", balance(s, me, "usd"));
    s.give(me, "laptop", T0);
    t.attrs!.purse = { left: 2, at: T0 };
    run("trade"); run("trade buy pistol"); run("trade sell laptop"); // the pistol is more than you'd have
    const text = run("trade confirm");
    expect(text).toContain("You keep"); expect(text).toContain("Couldn't afford");
    expect(balance(s, me, "usd")).toBe(0);
    expect(s.countOf(me.id, "laptop")).toBe(1);
  });
});

describe("what a trader knows and wants", () => {
  it("specialists charge less for their own line, pay more for it, and little for what's no use to them", () => {
    const { s, t } = setup("herbalist");
    const { own, wants } = tastesOf(t);
    expect(own.has("medicine")).toBe(true);
    expect(tasteFactor(t, "aspirin", "buy")).toBe(TASTES.ownLine);
    expect(tasteFactor(t, "aspirin", "sell")).toBe(TASTES.wanted);
    const useless = Object.keys(TEMPLATES).find((id) => TEMPLATES[id]!.weapon && TEMPLATES[id]!.item?.value && tasteFactor(t, id, "sell") === TASTES.unwanted)!;
    expect(useless).toBeDefined();
    expect(priceFor(s, t, useless, "sell")).toBeLessThan(priceFor(s, undefined, useless, "sell"));
    expect(wants.size).toBeGreaterThan(0);
  });

  it("general dealers buy anything, and no two have quite the same tastes or money", () => {
    const seen = new Set<string>(), purses = new Set<number>();
    for (const name of ["Fen", "Abe", "Ruth", "Moss", "Dell", "Ivy"]) {
      const { s, t } = setup();
      t.name = name;
      const { own, wants, cool } = tastesOf(t);
      expect(own.size).toBe(0);
      expect(cool && !wants.has(cool)).toBe(true);
      seen.add([...wants, cool].join()); purses.add(usualPurse(s, t));
    }
    expect(seen.size).toBeGreaterThan(3); expect(purses.size).toBeGreaterThan(3);
  });
});

describe("who's asking", () => {
  it("friends get better prices and enemies worse, both ways", () => {
    const { s, me, t } = setup();
    const at = (opinion: number) => { remember(s, t, me, T0, "conversation", "x", 0); relationship(t, me)!.opinion = opinion; return [priceFor(s, t, "pistol", "buy", undefined, me), priceFor(s, t, "pistol", "sell", undefined, me)] as const; };
    const [friendBuy, friendSell] = at(80), [buy, sell] = at(0), [foeBuy, foeSell] = at(-80);
    expect(friendBuy).toBeLessThan(buy); expect(buy).toBeLessThan(foeBuy);
    expect(friendSell).toBeGreaterThan(sell); expect(sell).toBeGreaterThan(foeSell);
  });

  it("persuasion works on the sociable, coercion on the timid, and the better one counts", () => {
    const { s, me, t, skill } = setup();
    const plainDeal = dealFactor(s, t, me, "buy");
    t.npc!.personality = { ...t.npc!.personality, bravery: 0.1, sociability: 0.2 };
    skill("coercion", 60);
    const timid = dealFactor(s, t, me, "buy");
    t.npc!.personality = { ...t.npc!.personality, bravery: 1 };
    expect(timid).toBeLessThan(plainDeal);
    expect(dealFactor(s, t, me, "buy")).toBeGreaterThan(timid);
    skill("persuasion", 60);
    const charmed = dealFactor(s, t, me, "buy");
    expect(charmed).toBeLessThan(plainDeal);
    remember(s, t, me, T0, "attack", "hit me", -100); // no charming someone who can't stand you
    expect(dealFactor(s, t, me, "buy")).toBeGreaterThan(1);
  });

  it("haggles with figures, charm or menace", () => {
    expect(mannerOf("hard with Fen")).toEqual({ manner: "hard", who: "Fen" });
    expect(mannerOf("with fen nicely")).toEqual({ manner: "nicely", who: "fen" });
    expect(mannerOf("harden")).toEqual({ manner: undefined, who: "harden" });
    const { s, me, t, run, skill } = setup();
    skill("coercion", 100);
    s.rng.die = () => 20;
    expect(run("haggle hard with fen")).toContain("Prices are better");
    expect(relationship(t, me)!.opinion).toBeLessThan(0);
    expect(me.skills!.coercion!.practicedAt).toBe(T0);
    expect(me.skills!.bartering?.practicedAt).toBeUndefined();
  });
});

describe("no money for nothing", () => {
  const master = (template: string) => {
    const x = setup(template);
    for (const k of ["bartering", "persuasion", "coercion"] as Skill[]) x.skill(k, 100);
    x.t.npc!.personality = { ...x.t.npc!.personality, bravery: 0, sociability: 1 };
    x.t.npc!.mind!.mood = 100;
    remember(x.s, x.t, x.me, T0, "gift", "saved my life", 100);
    relationship(x.t, x.me)!.haggle = { at: T0, until: T0 + HOUR, off: 0.1 };
    return x;
  };
  const traders = Object.entries(TEMPLATES).filter(([, t]) => t.npc?.role === "trader" && t.attrs?.sells).map(([id]) => id);

  it("nothing bought can be sold straight back for more, by anyone, to anyone, at any stock", () => {
    expect(traders.length).toBeGreaterThan(15);
    for (const id of traders) for (const fence of [false, true]) {
      const { s, me, t } = master(id);
      if (fence) t.attrs!.fence = true;
      for (const ware of t.attrs!.sells as string[]) for (const stock of [1, 1.5, 4, 7, 12]) {
        t.attrs!.stock = { [ware]: stock };
        const paid = priceFor(s, t, ware, "buy", undefined, me);
        onBought(s, t, ware);
        const it = structuredClone(TEMPLATES[ware]!) as never as { attrs?: Record<string, unknown> };
        if (fence) (it.attrs ??= {}).stolen = { from: "x" };
        const back = priceFor(s, t, ware, "sell", it as never, me);
        onSold(s, t, ware);
        if (paid > 0.1) expect(back, `${id} ${ware} at ${stock}`).toBeLessThan(paid);
      }
    }
  });

  it("nor carried to another trader who wants it, at ordinary stock", () => {
    const { s, me } = master("scavenger");
    const best = 1.5 * TASTES.ownLine * 0.9 * dealFactor(s, s.here().find((e) => e.name === "Fen"), me, "buy");
    const most = 0.5 * TASTES.wanted * 1.1 * dealFactor(s, s.here().find((e) => e.name === "Fen"), me, "sell");
    expect(most).toBeLessThan(best);
    expect(FENCE_PREMIUM).toBeLessThanOrEqual(1.5);
  });
});
