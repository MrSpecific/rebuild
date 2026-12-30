import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { setGazetteer } from "../src/engine/hearsay";
import { setWorldLookup } from "../src/engine/bookmarks";
import { stockOf } from "../src/engine/economy";
import { arrive, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { jobsView } from "../src/engine/journal-view";
import { plain } from "../src/engine/markup";
import { finishQuest, takeQuest } from "../src/engine/missions";
import { canOffer, questLog, questProgress } from "../src/engine/quests";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { tradeHeld, tradeMissionReplies } from "../src/engine/trade-missions";
import { getArea, ZONES } from "../src/world/world";
import { gazetteer } from "../src/world/known-as";
import { TRADE_MISSIONS } from "../src/world/trade-missions";

const NOW = 1008 * HOUR + 12 * HOUR;
setWorldLookup(getArea);
setGazetteer(() => gazetteer(getArea, ZONES));
function setup(id = "trade_rope_for_forge") {
  const def = TRADE_MISSIONS[id]!, terms = def.trade!;
  function area(at: string) {
    const s = new AreaState(structuredClone(getArea(at)!), withConfig({ minds: { enabled: false } }), scripted([20]));
    initArea(s, NOW); return s;
  }
  let s = area(terms.from), p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  for (const item of s.held(p.id)) s.remove(item.id); p.equipment = {};
  s.give(p, "dollars", NOW, 100);
  const seller = s.here().find(n => n.template === def.giver)!;
  seller.attrs!.stock = { [terms.template]: terms.count + 2 };
  seller.conditions = {};
  const run = (line: string) => handle(s, p.id, line, { now: NOW, realNow: NOW });
  const text = (line: string) => plain(run(line).messages.map(m => m.text).join("\n"));
  return { def, terms, seller, get s() { return s; }, get p() { return p; }, run, text,
    go(at = terms.at) { const next = area(at); p = next.receive(JSON.parse(JSON.stringify(s.extract(p.id))))!; s = next; arrive(s, p.id, NOW, "west"); },
    money: () => s.countOf(p.id, "dollars"), buy: () => run(`tradejob buy ${def.id}`), sell: () => run(`tradejob sell ${def.id}`),
  };
}

describe("trading missions", () => {
  it.each(Object.keys(TRADE_MISSIONS))("%s buys stock and delivers real goods to its actual buyer once", id => {
    const g = setup(id), t = g.terms;
    expect(tradeMissionReplies(g.s, g.seller, g.p, NOW).some(r => r.intent === `cmd:tradejob offer ${id}`)).toBe(true);
    const offer = g.text(`tradejob offer ${id}`);
    expect(offer).toContain(`$${t.buy}`); expect(offer).toContain(`$${t.sell}`); expect(offer).toContain(`$${t.sell - t.buy}`);
    expect(g.money()).toBe(100); expect(questLog(g.p)[id]).toBeUndefined();
    g.buy();
    expect(g.money()).toBe(100 - t.buy); expect(stockOf(g.s, g.seller, t.template)).toBe(2);
    expect(g.s.countOf(g.p.id, t.template)).toBe(t.count);
    const before = g.money(); g.buy(); expect(g.money()).toBe(before);
    expect(jobsView(g.s, g.p, NOW).jobs.find(j => j.id === id)).toMatchObject({ go: { room: t.at }, abandon: `abandon ${id}` });
    expect(jobsView(g.s, g.p, NOW).jobs.find(j => j.id === id)?.ready).toBeUndefined();
    g.sell(); expect(g.money()).toBe(before); // The source cannot pay the buyer's order.
    g.go();
    const buyer = g.s.here().find(n => n.template === t.to)!;
    const held = g.s.countOf(buyer.id, t.template);
    const goods = g.s.held(g.p.id).filter(e => e.template === t.template).map(e => e.id);
    expect(jobsView(g.s, g.p, NOW).jobs.find(j => j.id === id)?.ready).toBe(true);
    const conversation = g.text(`talk #${buyer.id}`);
    const reply = conversation.split("\n").find(line => /^\s*\d+\)/.test(line) && line.includes(`About your order: ${g.def.title}`));
    expect(reply, conversation).toBeDefined();
    expect(g.text(/^\s*(\d+)\)/.exec(reply!)![1]!)).toContain(`Sell the lot for $${t.sell}`);
    g.run("1");
    expect(g.money()).toBe(100 - t.buy + t.sell);
    expect(g.s.countOf(g.p.id, t.template)).toBe(0); expect(g.s.countOf(buyer.id, t.template)).toBe(held + t.count);
    expect(goods.every(id => g.s.get(id)?.loc.in === buyer.id)).toBe(true);
    expect(questLog(g.p)[id]?.done).toBe(true); expect(jobsView(g.s, g.p, NOW).jobs).toEqual([]);
    const xp = g.p.player!.xp; g.sell(); expect(g.money()).toBe(100 - t.buy + t.sell); expect(g.p.player!.xp).toBe(xp);
  });

  it("exposes trade orders in authored conversations", () => {
    const g = setup();
    expect(g.text(`talk #${g.seller.id}`)).toContain(g.def.title);
  });

  it("rechecks stock and money without partial purchases or free goods", () => {
    const g = setup(); g.text(`tradejob offer ${g.def.id}`);
    g.seller.attrs!.stock = { [g.terms.template]: g.terms.count - 1 };
    expect(g.text(`tradejob buy ${g.def.id}`)).toContain("no longer has enough stock");
    expect(g.money()).toBe(100); expect(questLog(g.p)[g.def.id]).toBeUndefined();
    g.seller.attrs!.stock = { [g.terms.template]: g.terms.count };
    g.s.consume(g.p.id, "dollars", 100);
    g.buy(); expect(stockOf(g.s, g.seller, g.terms.template)).toBe(g.terms.count);
    expect(g.s.countOf(g.p.id, g.terms.template)).toBe(0); expect(questLog(g.p)[g.def.id]).toBeUndefined();
  });

  it("doesn't accept used, contaminated, or stolen products, but permits replacements", () => {
    const g = setup("trade_wine_to_portland"); g.buy(); g.go();
    const bottle = g.s.held(g.p.id).find(e => e.template === g.terms.template)!;
    bottle.portions!.remaining--;
    expect(tradeHeld(g.s, g.p, g.def)).toBe(g.terms.count - 1);
    const money = g.money(); g.sell(); expect(g.money()).toBe(money);
    bottle.portions!.remaining = bottle.portions!.total; (bottle.attrs ??= {}).stolen = { from: "someone" };
    g.sell(); expect(g.money()).toBe(money);
    delete bottle.attrs.stolen; bottle.attrs.effects = [{ status: "poisoned" }];
    g.sell(); expect(g.money()).toBe(money);
    g.s.give(g.p, g.terms.template, NOW); g.sell();
    expect(g.money()).toBe(money + g.terms.sell); expect(bottle.loc.in).toBe(g.p.id);
  });

  it("keeps purchased goods and money unchanged on abandonment, and closes stale sale and purchase buttons", () => {
    const g = setup(); g.buy(); const money = g.money(), items = g.s.held(g.p.id).map(e => e.id);
    g.text(`focus ${g.def.id}`);
    expect(g.text(`abandon ${g.def.id}`)).toContain("no refund");
    expect(questLog(g.p)[g.def.id]!.done).toBeUndefined();
    g.run("1");
    expect(questLog(g.p)[g.def.id]).toMatchObject({ done: true, failed: true, abandoned: true });
    expect(g.money()).toBe(money); expect(g.s.held(g.p.id).map(e => e.id)).toEqual(items);
    expect(jobsView(g.s, g.p, NOW).jobs).toEqual([]); expect(g.p.attrs!.focusedJobs).toEqual([]);
    expect(canOffer(g.def, g.p)).toBe(false); g.buy(); expect(g.money()).toBe(money);
    g.go(); g.sell(); finishQuest(g.s, g.p, g.def, NOW);
    expect(g.money()).toBe(money); expect(g.s.countOf(g.p.id, g.terms.template)).toBe(g.terms.count);
    expect(g.text("quests")).toContain(`[abandoned] ${g.def.title}`);
  });

  it("requires the specified, conscious buyer to be present and visible", () => {
    const g = setup(); g.buy(); g.go(); const buyer = g.s.here().find(n => n.template === g.terms.to)!;
    const money = g.money();
    buyer.conditions = { unconsciousUntil: NOW + HOUR }; g.sell(); expect(g.money()).toBe(money);
    buyer.conditions = {}; buyer.loc.area = "elsewhere"; g.sell(); expect(g.money()).toBe(money);
    expect(questLog(g.p)[g.def.id]?.done).toBeUndefined();
  });

  it("doesn't share a paid order, a purchase, or sale profits with the party", () => {
    const g = setup(); const mate = newPlayer(g.s, "Bo", NOW); login(g.s, mate.id, NOW);
    g.p.player!.group = mate.player!.group = "caravan";
    takeQuest(g.s, g.p, g.def);
    expect(questLog(mate)[g.def.id]).toBeUndefined(); expect(g.s.countOf(mate.id, g.terms.template)).toBe(0);
  });

  it("does not advance abandoned objectives or unlock prerequisites", () => {
    const g = setup(); const def = { ...g.def, id: "ordinary", trade: undefined, objectives: [{ type: "kill" as const, template: "raider", count: 1, label: "Defeat a raider" }] };
    g.s.quests = { ...g.s.quests, ordinary: def }; takeQuest(g.s, g.p, def);
    g.run("abandon ordinary confirm");
    questProgress(g.s.quests, g.p, { type: "death", at: NOW, text: "A raider falls.", data: { template: "raider", credit: [g.p.id] } }, g.s.area.id);
    expect(questLog(g.p).ordinary!.counts).toEqual([0]);
    expect(canOffer({ ...def, id: "next", requires: ["ordinary"] }, g.p)).toBe(false);
    const xp = g.p.player!.xp; finishQuest(g.s, g.p, def, NOW); expect(g.p.player!.xp).toBe(xp);
  });
});
