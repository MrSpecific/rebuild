import { describe, expect, it } from "vitest";
import { tradeView, type NpcTradeView } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { balance } from "../src/engine/currencies";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { ensureMind } from "../src/engine/minds";
import { personalStock } from "../src/engine/personal-trade";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { tradeOffer } from "../src/engine/talk";
import { willTrade } from "../src/engine/trade-access";
import "../src/world/world";

const NOW = 1000 * HOUR;
function setup() {
  const s = new AreaState({ id: "yard", name: "Yard", desc: "A quiet yard.", safe: true, outdoor: true, region: "r", tags: ["lit"], exits: [] },
    withConfig({ money: { dailyDrift: 0 }, minds: { enabled: false } }), mulberry32(7));
  initArea(s, NOW);
  const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  const npc = s.spawn("survivor", { area: s.area.id }, NOW);
  npc.name = "Fen"; npc.keywords = ["fen"];
  npc.attrs = { ...npc.attrs, personalTrade: true, accepts: { usd: 1 }, interests: ["tools"] };
  for (const p of [me, npc]) { for (const item of s.contents(p.id)) s.remove(item.id); p.equipment = {}; }
  npc.equipment = { weapon: s.give(npc, "pipe", NOW).id };
  s.give(npc, "knife", NOW); // Their utility knife stays with them; additional knives can be spare.
  const run = (command: string, actor = me, now = NOW) => plain(handle(s, actor.id, command, { now, realNow: now }).messages.map(m => m.text).join("\n"));
  const view = () => tradeView(s, me, s.now, s.now) as NpcTradeView;
  const open = () => run(`trade #${npc.id}`);
  const qty = (side: string, id: string, n: number) => run(`trade quantity #${npc.id} test-${n} ${side} #${id} ${n}`);
  return { s, me, npc, run, view, open, qty };
}

describe("ordinary NPC willingness to trade", () => {
  it("shares the character's equipped-item visibility preference with shops and player trades", () => {
    const { s, me, npc, run, open, view } = setup();
    s.give(npc, "dollars", NOW, 10);
    open(); expect(view().showEquipped).toBe(false);
    run("trade equipment show"); expect(view().showEquipped).toBe(true);
    expect(me.attrs?.tradeShowEquipped).toBe(true);
    run("trade equipment hide"); expect(view().showEquipped).toBe(false);
  });

  it("offers stable, common opportunities and makes friends substantially more willing", () => {
    const { npc, me } = setup(); delete npc.attrs!.personalTrade;
    let neutral = 0, friendly = 0, cold = 0;
    for (let n = 0; n < 200; n++) {
      const person = structuredClone(npc); person.id = `person-${n}`;
      person.npc!.baseOpinion = 0;
      const willing = willTrade(person, me, NOW);
      expect(willTrade(person, me, NOW + HOUR)).toBe(willing);
      neutral += Number(willing);
      person.npc!.baseOpinion = 30; friendly += Number(willTrade(person, me, NOW));
      person.npc!.baseOpinion = -10; cold += Number(willTrade(person, me, NOW));
    }
    expect(neutral).toBeGreaterThan(90); expect(neutral).toBeLessThan(150);
    expect(friendly).toBeGreaterThan(neutral + 35); expect(friendly).toBeLessThan(200);
    expect(cold).toBeLessThan(neutral);
  });

  it("offers a personal conversation option, but respects refusal, aggression, animals and incapacitation", () => {
    const { s, npc, me, run } = setup();
    s.give(npc, "dollars", NOW, 5);
    expect(tradeOffer(npc, me, NOW, s)?.intent).toBe(`cmd:trade #${npc.id}`);
    expect(run(`talk #${npc.id}`)).toContain(tradeOffer(npc, me, NOW, s)!.text);
    expect(run("1")).toContain("compare supplies");
    npc.attrs!.personalTrade = false;
    expect(tradeOffer(npc, me, NOW, s)).toBeUndefined();
    npc.attrs!.personalTrade = true; npc.npc!.temper = "aggressive";
    expect(willTrade(npc, me, NOW)).toBe(false);
    npc.npc!.temper = "defensive";
    npc.attrs!.target = me.id; expect(willTrade(npc, me, NOW)).toBe(false); delete npc.attrs!.target;
    npc.conditions = { ...npc.conditions, bound: true }; expect(willTrade(npc, me, NOW)).toBe(false);
    expect(willTrade(s.spawn("deer", { area: s.area.id }, NOW), me, NOW)).toBe(false);
  });

  it("opens from a conversation command or a named request without turning the NPC into a shopkeeper", () => {
    const { s, npc, run, open, view } = setup();
    expect(open()).toContain("isn't willing to trade");
    expect(view()).toBeUndefined();
    s.give(npc, "dollars", NOW, 5);
    const before = s.entities.size;
    expect(open()).toContain("nothing spare"); expect(view().personal).toBe(true);
    expect(view().purse).toBe("$5"); expect(view().stock).toEqual([]);
    run("trade close"); expect(run("trade with Fen")).toContain("compare supplies");
    expect(s.entities.size).toBe(before); expect(npc.npc!.role).toBe("survivor");
    expect(npc.attrs!.stock).toBeUndefined(); expect(npc.attrs!.purse).toBeUndefined(); expect(npc.attrs!.sells).toBeUndefined();
  });
});

describe("real belongings and money", () => {
  it("moves the exact purchased instance, keeping its condition and custom details, and pays the NPC", () => {
    const { s, me, npc, open, qty, run, view } = setup();
    const knife = s.give(npc, "knife", NOW); knife.name = "Fen's chipped knife";
    knife.attrs = { ...knife.attrs, worn: 7, inscription: "Keep going" };
    s.give(me, "dollars", NOW, 500);
    open(); const cost = Number(view().stock.find(i => i.id === knife.id)!.price.slice(1));
    qty("buy", knife.id, 1); expect(run("trade confirm with usd")).toContain("finish the exchange");
    expect(s.get(knife.id)).toBe(knife); expect(knife.loc.in).toBe(me.id);
    expect(knife.attrs).toMatchObject({ worn: 7, inscription: "Keep going" });
    expect(balance(s, npc, "usd")).toBe(cost); expect(balance(s, me, "usd")).toBe(500 - cost);
    expect(view().stock).toEqual([]);
    run("trade close"); run(`trade #${npc.id}`, me, NOW + 48 * HOUR);
    expect(view().stock).toEqual([]); expect(balance(s, npc, "usd")).toBe(cost);
  });

  it("offers only spare gear and keeps ammunition and provisions in reserve", () => {
    const { s, npc, open, view } = setup();
    const bow = s.give(npc, "pdx_compound_bow", NOW); npc.equipment = { weapon: bow.id };
    const arrows = s.give(npc, "pdx_arrow", NOW, 40);
    s.give(npc, "canned_food", NOW, 4);
    const bag = s.give(npc, "backpack", NOW); s.spawn("rope", { in: bag.id }, NOW);
    open();
    expect(view().stock.some(i => i.id === bow.id || i.id === bag.id)).toBe(false);
    expect(view().stock.find(i => i.id === arrows.id)!.left).toBe(10);
    expect(personalStock(s, npc).filter(x => x.item.template === "canned_food").reduce((n, x) => n + x.quantity, 0)).toBe(1);
  });

  it("splits stack quantity without losing instance data or generating extra units", () => {
    const { s, me, npc, open, qty, run } = setup();
    const arrows = s.give(npc, "pdx_arrow", NOW, 10); arrows.attrs = { ...arrows.attrs, inscription: "Fen" };
    s.give(me, "dollars", NOW, 500);
    open(); qty("buy", arrows.id, 4); qty("buy", arrows.id, 4);
    expect(run("trade confirm with usd")).toContain("finish the exchange");
    expect(arrows.item!.qty).toBe(6);
    expect(s.countOf(me.id, "pdx_arrow")).toBe(4);
    expect(s.held(me.id).find(i => i.template === "pdx_arrow")!.attrs!.inscription).toBe("Fen");
  });

  it("keeps essentials, valued possessions, and personal interests; friends can share discretionary extras", () => {
    const { s, me, npc, open, view, qty, run } = setup();
    s.give(npc, "rope", NOW, 2); s.give(npc, "canned_food", NOW, 3);
    const keepsake = s.give(npc, "rag", NOW); keepsake.attrs = { ...keepsake.attrs, keepsake: true };
    const privateItem = s.give(npc, "knife", NOW); npc.attrs!.keepItems = [privateItem.id];
    const unsold = s.give(npc, "bourbon", NOW); unsold.attrs = { ...unsold.attrs, notForSale: true };
    open(); expect(view().stock.some(i => s.get(i.id)?.template === "rope")).toBe(false);
    npc.npc!.baseOpinion = 50;
    const spareRope = view().stock.filter(i => s.get(i.id)?.template === "rope");
    expect(spareRope).toHaveLength(1);
    expect(view().stock.some(i => [keepsake.id, privateItem.id, unsold.id].includes(i.id) || s.get(i.id)?.template === "canned_food")).toBe(false);
    expect(qty("buy", privateItem.id, 1)).toContain("no longer available");
    s.give(me, "dollars", NOW, 100); qty("buy", spareRope[0]!.id, 1);
    npc.npc!.baseOpinion = 0;
    expect(run("trade confirm with usd")).toContain("belongings have changed");
    expect(balance(s, me, "usd")).toBe(100);
    expect(s.countOf(npc.id, "rope")).toBe(2);
  });

  it("keeps the last useful tool and refuses a sale if it becomes needed after selection", () => {
    const { s, me, npc, open, view, qty, run } = setup();
    const ownKnife = s.held(npc.id).find(i => i.template === "knife")!;
    expect(personalStock(s, npc, me).some(x => x.item.id === ownKnife.id)).toBe(false);
    const spare = s.give(npc, "knife", NOW); s.give(me, "dollars", NOW, 100);
    open(); expect(view().stock.some(i => i.id === spare.id)).toBe(true); qty("buy", spare.id, 1);
    s.remove(ownKnife.id);
    expect(run("trade confirm with usd")).toContain("belongings have changed");
    expect(spare.loc.in).toBe(npc.id); expect(balance(s, me, "usd")).toBe(100);
  });

  it("doesn't pay away needed ammunition merely because that ammunition is also currency", () => {
    const { s, me, npc, open, qty, run } = setup();
    npc.attrs!.accepts = { ammo: 1 };
    npc.equipment!.weapon = s.give(npc, "pistol", NOW).id;
    s.give(npc, "ammo_9mm", NOW, 30);
    const food = s.give(me, "canned_food", NOW);
    open(); qty("sell", food.id, 1);
    expect(run("trade confirm for ammo")).toContain("only has 0 9mm rounds to spare");
    expect(food.loc.in).toBe(me.id); expect(s.countOf(npc.id, "ammo_9mm")).toBe(30);
    s.give(npc, "ammo_9mm", NOW, 2);
    expect(run("trade confirm for ammo")).toContain("finish the exchange");
    expect(s.countOf(npc.id, "ammo_9mm")).toBeGreaterThanOrEqual(30);
    expect(s.countOf(npc.id, "ammo_9mm") + s.countOf(me.id, "ammo_9mm")).toBe(32);
  });

  it("pays for useful purchases from real currency and keeps the purchased item", () => {
    const { s, me, npc, open, qty, view, run } = setup();
    const food = s.give(me, "canned_food", NOW); s.give(npc, "dollars", NOW, 50);
    open(); const offer = Number(view().yours.find(i => i.id === food.id)!.offer.slice(1));
    qty("sell", food.id, 1); expect(run("trade confirm for usd")).toContain("finish the exchange");
    expect(food.loc.in).toBe(npc.id); expect(balance(s, npc, "usd")).toBe(50 - offer); expect(balance(s, me, "usd")).toBe(offer);
  });

  it("doesn't invent money, refuses unwanted goods, and caps useful purchases", () => {
    const { s, me, npc, open, qty, run, view } = setup();
    s.give(npc, "knife", NOW); // A spare permits bartering even though they have no cash.
    const food = s.give(me, "canned_food", NOW, 5);
    const items = ["rope", "rag", "bourbon", "leather_jacket"].map(id => s.give(me, id, NOW));
    open();
    const unwanted = items.find(i => !view().yours.some(x => x.id === i.id))!;
    expect(unwanted).toBeDefined(); expect(qty("sell", unwanted.id, 1)).toContain("doesn't need");
    expect(qty("sell", food.id, 4)).toContain("doesn't need");
    qty("sell", food.id, 2); expect(run("trade confirm for usd")).toContain("only has $0");
    expect(view().money[0]!.amounts!.npcCanCoverNet).toBe(false);
    expect(food.loc.in).toBe(me.id); expect(s.countOf(me.id, "canned_food")).toBe(5); expect(balance(s, me, "usd")).toBe(0);
    s.give(npc, "dollars", NOW, 100);
    expect(run("trade confirm for usd")).toContain("finish the exchange");
    expect(s.countOf(npc.id, "canned_food")).toBe(2);
    const remaining = s.held(me.id).find(i => i.template === "canned_food")!;
    expect(qty("sell", remaining.id, 2)).toContain("doesn't need");
  });

  it("can offset supplies against a purchase without requiring money neither side owes", () => {
    const { s, me, npc, open, qty, run, view } = setup();
    const item = s.give(npc, "knife", NOW), food = s.give(me, "canned_food", NOW);
    open();
    const cost = Number(view().stock.find(i => i.id === item.id)!.price.slice(1));
    const offer = Number(view().yours.find(i => i.id === food.id)!.offer.slice(1));
    expect(cost).toBeGreaterThan(offer);
    s.give(me, "dollars", NOW, cost - offer);
    qty("buy", item.id, 1); qty("sell", food.id, 1);
    expect(view().money[0]!.amounts).toMatchObject({ buy: cost, sell: offer, have: cost - offer, npcCanCoverNet: true });
    expect(run("trade confirm with usd for usd")).toContain("finish the exchange");
    expect(item.loc.in).toBe(me.id); expect(food.loc.in).toBe(npc.id);
    expect(balance(s, me, "usd")).toBe(0); expect(balance(s, npc, "usd")).toBe(cost - offer);
  });

  it("validates both inventories before exchanging anything and rejects stale purchases", () => {
    const { s, me, npc, open, qty, run } = setup();
    const knife = s.give(npc, "knife", NOW), food = s.give(me, "canned_food", NOW);
    s.give(me, "dollars", NOW, 500); s.give(npc, "dollars", NOW, 50);
    open(); qty("buy", knife.id, 1); qty("sell", food.id, 1);
    knife.loc = { area: s.area.id };
    expect(run("trade confirm with usd for usd")).toContain("belongings have changed");
    expect(food.loc.in).toBe(me.id); expect(balance(s, me, "usd")).toBe(500); expect(balance(s, npc, "usd")).toBe(50);
  });

  it("requires the actual requested payout currency, even when another currency has value", () => {
    const { s, me, npc, open, qty, run } = setup();
    npc.attrs!.accepts = { usd: 1, scrap: 1 };
    const food = s.give(me, "canned_food", NOW); s.give(npc, "scrap", NOW, 20);
    open(); qty("sell", food.id, 1);
    expect(run("trade confirm for usd")).toContain("only has $0");
    expect(food.loc.in).toBe(me.id); expect(balance(s, npc, "scrap")).toBe(20);
    expect(run("trade confirm for scrap")).toContain("finish the exchange");
    expect(food.loc.in).toBe(npc.id);
    expect(balance(s, npc, "scrap") + balance(s, me, "scrap")).toBe(20);
    expect(balance(s, me, "scrap")).toBeGreaterThan(0);
    expect(balance(s, npc, "usd") + balance(s, me, "usd")).toBe(0);
  });

  it("preserves depleted inventory and funds when the area reloads", () => {
    const { s, me, npc, open, qty, run } = setup();
    const food = s.give(me, "canned_food", NOW); s.give(npc, "dollars", NOW, 50);
    open(); qty("sell", food.id, 1); run("trade confirm for usd");
    const left = balance(s, npc, "usd");
    const loaded = new AreaState(s.area, s.config);
    for (const item of s.entities.values()) loaded.add(JSON.parse(JSON.stringify(item)));
    const person = loaded.get(npc.id)!, player = loaded.get(me.id)!;
    handle(loaded, player.id, `trade #${person.id}`, { now: NOW + 48 * HOUR, realNow: NOW });
    expect(balance(loaded, person, "usd")).toBe(left);
    expect(loaded.get(food.id)!.loc.in).toBe(person.id);
    expect(person.attrs!.purse).toBeUndefined();
  });

  it("rechecks interest and willingness when confirming an old cart", () => {
    const { s, me, npc, open, qty, run } = setup();
    const food = s.give(me, "canned_food", NOW, 2); s.give(npc, "dollars", NOW, 50);
    open(); qty("sell", food.id, 2); s.give(npc, "canned_food", NOW, 3);
    expect(run("trade confirm for usd")).toContain("no longer needs"); expect(food.loc.in).toBe(me.id);
    npc.attrs!.personalTrade = false;
    expect(run("trade confirm for usd")).toContain("isn't willing");
    expect(run("trade cancel")).toContain("finish trading");
  });

  it("doesn't let two players buy the same item or accept stale quantity edits", () => {
    const { s, me, npc, open, qty, run, view } = setup();
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    const knife = s.give(npc, "knife", NOW); s.give(me, "dollars", NOW, 500); s.give(other, "dollars", NOW, 500);
    open(); qty("buy", knife.id, 1);
    run(`trade #${npc.id}`, other); run(`trade buy #${knife.id}`, other); run("trade confirm with usd", other);
    expect(knife.loc.in).toBe(other.id);
    expect(run("trade confirm with usd")).toContain("belongings have changed");
    qty("buy", knife.id, 1); expect(view().quantityAck?.error).toContain("no longer available");
    expect(run(`trade quantity #wrong stale buy #${knife.id} 0`)).toContain("no longer belongs");
    expect(balance(s, me, "usd")).toBe(500);
  });
});
