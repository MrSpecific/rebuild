import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { amountFor, balance, CURRENCIES, fmt } from "../src/engine/currencies";
import { onBought, priceFor, stockOf } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { applyQuality } from "../src/engine/quality";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { getArea } from "../src/world/world";

const NOW = 1000 * HOUR;
function setup() {
  const s = new AreaState(structuredClone(getArea("camp_square")!), withConfig({ money: { dailyDrift: 0 } }), mulberry32(7));
  initArea(s, NOW);
  const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  const trader = s.here().find((e) => e.npc?.role === "trader")!;
  trader.attrs!.accepts = { usd: 1, ammo: 1, scrap: 1 };
  trader.attrs!.starterStockV1 = true; // this one sells just what we say
  trader.attrs!.sells = ["belt_pouch", "tool_belt", "rag", "rope", "knife"];
  trader.attrs!.pantryStockV1 = true; trader.attrs!.refreshmentStockV1 = true;
  const run = (command: string) => {
    const out = handle(s, me.id, command, { now: NOW, realNow: NOW });
    return out.messages.filter((m) => m.to !== "room" && m.to.includes(me.id)).map((m) => plain(m.text)).join("\n");
  };
  const wallet = () => Object.fromEntries(Object.keys(CURRENCIES).map((id) => [id, balance(s, me, id)]));
  const fund = () => { s.give(me, "dollars", NOW, 1000); s.give(me, "ammo_9mm", NOW, 100); s.give(me, "scrap", NOW, 100); };
  const pick = (shown: string, label: string) => {
    const line = shown.split("\n").find((line) => line.includes(label) && /^\s*\d+\)/.test(line));
    expect(line, shown).toBeDefined();
    return run(/^\s*(\d+)\)/.exec(line!)![1]!);
  };
  return { s, me, trader, run, wallet, fund, pick };
}

describe("choosing trade payments", () => {
  it.each(["usd", "ammo", "scrap"])("chooses %s after selecting an ambiguous ware, without spending early", (currency) => {
    const { s, me, trader, run, wallet, fund, pick } = setup(); fund();
    const before = wallet(), stock = stockOf(s, trader, "belt_pouch");
    const wares = run("buy belt");
    expect(wares).toContain("1) a belt pouch"); expect(wares).toContain("2) a tool belt");
    const payment = pick(wares, "a belt pouch");
    expect(payment).toContain("how will you pay?"); expect(payment).toContain("you have");
    expect(wallet()).toEqual(before); expect(stockOf(s, trader, "belt_pouch")).toBe(stock);
    expect(s.countOf(me.id, "belt_pouch")).toBe(0);
    const cost = amountFor(s, priceFor(s, trader, "belt_pouch", "buy"), currency, NOW, "pay", trader);
    expect(pick(payment, `Pay ${fmt(currency, cost)}`)).toContain("You buy a belt pouch");
    expect(wallet()).toEqual({ ...before, [currency]: before[currency]! - cost });
    expect(s.countOf(me.id, "belt_pouch")).toBe(1); expect(stockOf(s, trader, "belt_pouch")).toBe(stock - 1);
    expect(me.attrs?.menu).toBeUndefined();
  });

  it("preserves quantity and explicit currency through item suggestions", () => {
    const { s, me, run, wallet, fund, pick } = setup(); fund(); const before = wallet();
    const result = pick(run("buy 2 belt with 9mm rounds"), "a belt pouch");
    expect(result).toContain("You buy 2 x a belt pouch");
    expect(s.countOf(me.id, "belt_pouch")).toBe(2);
    expect(wallet().usd).toBe(before.usd); expect(wallet().scrap).toBe(before.scrap);
    expect(wallet().ammo).toBeLessThan(before.ammo!);
  });

  it("quotes bulk totals including scarcity without reducing stock until selection", () => {
    const { s, me, trader, run, wallet, fund, pick } = setup(); fund();
    const stock = stockOf(s, trader, "belt_pouch"), before = wallet();
    const quote = structuredClone(trader);
    let total = 0;
    for (let n = 0; n < 3; n++) {
      total += amountFor(s, priceFor(s, quote, "belt_pouch", "buy"), "scrap", NOW, "pay", quote);
      onBought(s, quote, "belt_pouch");
    }
    const menu = run("buy 3 belt pouch");
    expect(menu).toContain(`Pay ${total} scrap`); expect(menu).toContain("Buy 3 x");
    expect(stockOf(s, trader, "belt_pouch")).toBe(stock); expect(wallet()).toEqual(before);
    expect(pick(menu, `Pay ${total} scrap`)).toContain("You buy 3 x");
    expect(wallet().scrap).toBe(before.scrap! - total); expect(s.countOf(me.id, "belt_pouch")).toBe(3);
  });

  it("never falls back to another currency if the selected one is insufficient", () => {
    const { s, me, trader, run, wallet, fund } = setup(); fund();
    s.consume(me.id, "ammo_9mm", balance(s, me, "ammo"));
    const before = wallet(), stock = stockOf(s, trader, "belt_pouch");
    expect(run("buy belt pouch")).toMatch(/9mm rounds.*not enough/);
    expect(run("2")).toContain("you have 0 9mm rounds");
    expect(wallet()).toEqual(before); expect(stockOf(s, trader, "belt_pouch")).toBe(stock);
    expect(s.countOf(me.id, "belt_pouch")).toBe(0);
  });

  it("can combine currencies only after automatic payment is selected", () => {
    const { s, me, trader, run, wallet, pick } = setup();
    for (const c of Object.values(CURRENCIES)) s.consume(me.id, c.template, balance(s, me, c.id));
    const value = priceFor(s, trader, "belt_pouch", "buy");
    s.give(me, "dollars", NOW, 5); s.give(me, "scrap", NOW, Math.ceil(value - 1));
    const before = wallet(), menu = run("buy belt pouch");
    expect(wallet()).toEqual(before); expect(s.countOf(me.id, "belt_pouch")).toBe(0);
    expect(pick(menu, "Automatic payment")).toMatch(/You buy a belt pouch for \$5 and \d+ scrap/);
    expect(s.countOf(me.id, "belt_pouch")).toBe(1);
  });

  it.each(["cancel", "look", "menu cancel"])("leaves the transaction unchanged on %s", (command) => {
    const { s, me, trader, run, wallet, pick } = setup(); const before = wallet(), stock = stockOf(s, trader, "belt_pouch");
    const menu = run("buy belt pouch");
    const reply = command === "menu cancel" ? pick(menu, "Cancel") : run(command);
    if (command !== "look") expect(reply).toContain("Okay, never mind");
    expect(wallet()).toEqual(before); expect(stockOf(s, trader, "belt_pouch")).toBe(stock);
    expect(s.countOf(me.id, "belt_pouch")).toBe(0); expect(me.attrs?.menu).toBeUndefined();
  });

  it("rechecks stock and funds when a payment choice is used", () => {
    const { s, me, trader, run, wallet, fund } = setup(); fund(); const before = wallet();
    run("buy belt pouch"); trader.attrs!.stock = { belt_pouch: 0 };
    expect(run("1")).toContain("is out of"); expect(wallet()).toEqual(before);
    trader.attrs!.stock = { belt_pouch: 4 }; run("buy belt pouch");
    s.consume(me.id, "dollars", balance(s, me, "usd"));
    expect(run("1")).toContain("you have $0"); expect(s.countOf(me.id, "belt_pouch")).toBe(0);
    expect(wallet().scrap).toBe(before.scrap);
  });

  it("buys directly when only one currency is accepted, and rejects unavailable stock before prompting", () => {
    const { s, me, trader, run, fund } = setup(); fund();
    trader.attrs!.accepts = { scrap: 1 };
    expect(run("buy belt pouch")).toMatch(/You buy a belt pouch for \d+ scrap/);
    expect(me.attrs?.menu).toBeUndefined();
    trader.attrs!.accepts = { usd: 1, scrap: 1 }; trader.attrs!.stock = { tool_belt: 0 };
    expect(run("buy tool belt")).toContain("is out of"); expect(me.attrs?.menu).toBeUndefined();
    expect(run("buy 0 belt pouch")).toContain("at least one"); expect(s.countOf(me.id, "belt_pouch")).toBe(1);
  });

  it("lets barter pay a difference in the chosen currency, preserving the offered item until then", () => {
    const { s, me, trader, run, wallet, fund, pick } = setup(); fund(); const item = s.give(me, "rag", NOW);
    const before = wallet();
    const menu = run("barter rag for belt pouch");
    expect(menu).toContain("pay the difference?"); expect(s.get(item.id)).toBe(item); expect(wallet()).toEqual(before);
    const cost = amountFor(s, priceFor(s, trader, "belt_pouch", "buy") - priceFor(s, trader, "rag", "sell", item), "ammo", NOW, "pay", trader);
    expect(pick(menu, `Pay ${fmt("ammo", cost)}`)).toContain("You trade");
    expect(wallet()).toEqual({ ...before, ammo: before.ammo! - cost });
    expect(s.get(item.id)).toBeUndefined(); expect(s.countOf(me.id, "belt_pouch")).toBe(1);
  });

  it("lets barter select the currency of change and sales select payment", () => {
    const { s, me, run, wallet, pick } = setup(); s.give(me, "tool_belt", NOW);
    const before = wallet(); let menu = run("barter tool belt for rag");
    expect(menu).toContain("how would you like your change?"); expect(wallet()).toEqual(before);
    expect(pick(menu, "scrap")).toMatch(/get \d+ scrap back/);
    expect(wallet().usd).toBe(before.usd); expect(wallet().scrap).toBeGreaterThan(before.scrap!);
    s.give(me, "hide", NOW); const beforeSell = wallet(); menu = run("sell hide");
    expect(menu).toContain("which payment would you like?"); expect(wallet()).toEqual(beforeSell);
    expect(pick(menu, "9mm")).toMatch(/You sell.*9mm round/);
    expect(wallet().usd).toBe(beforeSell.usd); expect(wallet().ammo).toBeGreaterThan(beforeSell.ammo!);
  });

  it("keeps the selected grade and rejects a lost offered item or unsupported payout", () => {
    const { s, me, trader, run, wallet } = setup();
    const common = s.give(me, "knife", NOW), fine = s.give(me, "knife", NOW); applyQuality(fine, "fine", 5, "search");
    run("sell fine knife"); expect(run("3")).toContain("You sell a fine");
    expect(s.get(common.id)).toBe(common); expect(s.get(fine.id)).toBeUndefined();
    run(`barter #${common.id} for tool belt`); s.remove(common.id); const before = wallet();
    expect(run("1")).toContain("no longer in your inventory"); expect(wallet()).toEqual(before);
    s.give(me, "hide", NOW); trader.attrs!.accepts = { usd: 1 };
    expect(run("sell hide for scrap")).toContain("doesn't deal in scrap"); expect(s.countOf(me.id, "hide")).toBe(1);
  });
});
