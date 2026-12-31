import { expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { tradeView, type NpcTradeView } from "../src/engine/commands";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { TEMPLATES } from "../src/engine/content";
import { applyQuality } from "../src/engine/quality";
import { AreaState } from "../src/engine/state";
// @ts-expect-error browser module
import { ShopQuantities } from "../public/shop-quantities.js";
// @ts-expect-error browser module
import { cartTotals } from "../public/trade-balance.js";

const NOW = 1020 * HOUR;
function setup(stockTarget = 4) {
  const s = new AreaState({ id: "shop", name: "Shop", desc: "A shop.", region: "r", outdoor: false, safe: true, exits: [] }, withConfig({ trade: { stockTarget } }));
  initArea(s, NOW); const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  const npc = s.spawn("scavenger", { area: s.area.id }, NOW); npc.attrs!.accepts = { usd: 1, scrap: 0.9, ammo: 1 };
  const run = (line: string) => handle(s, p.id, line, { now: NOW, realNow: NOW });
  const view = () => structuredClone(tradeView(s, p, NOW, NOW) as NpcTradeView);
  const q = new ShopQuantities({ send: () => true, ready: () => false, changed: () => {}, error: () => {} });
  let request = 0;
  /** Totals worked out by the page for these quantities, then the server's once it has them. */
  const both = (picks: [side: string, id: string, n: number][]) => {
    q.cancel(); q.update(view());
    const row = (side: string, id: string) => q.rows().find((r: any) => r.buying === (side === "buy") && (r.id === id || r.copies?.some((c: any) => c.id === id)));
    const wanted = new Map(picks.map(([side, id, n]) => [`${side}:${row(side, id).id}`, n]));
    const guess = cartTotals(q.view, q.rows(), (r: any) => wanted.get(`${r.buying ? "buy" : "sell"}:${r.id}`) ?? Number(r.inCart));
    for (const [side, id, n] of picks) run(`trade quantity #${npc.id} t${++request} ${side} #${row(side, id).id} ${n}`);
    expect(view().quantityAck!.error).toBeUndefined();
    return [guess, view()].map(v => v && { buyCount: v.buyCount, sellCount: v.sellCount, discount: v.discount, money: v.money.map((m: any) => [m.id, m.amounts.buy, m.amounts.sell, m.amounts.npcCanCoverNet]) });
  };
  return { s, p, npc, run, view, both };
}

it("works out the same totals as the engine, as shelves empty and fill", () => {
  for (const target of [4, 40]) {
    const { s, p, run, both, npc } = setup(target);
    const ropes = [1, 2, 3].map(() => s.give(p, "rope", NOW)), nails = s.give(p, "fasteners", NOW, 30);
    run(`trade #${npc.id}`);
    // Something they don't deal in: the shelf starts from nothing.
    const odd = s.give(p, Object.keys(TEMPLATES).find(id => TEMPLATES[id]!.kind === "item" && (TEMPLATES[id]!.item?.value ?? 0) > 20 && TEMPLATES[id]!.item!.qty === undefined && !(npc.attrs!.sells as string[]).includes(id))!, NOW);
    s.give(p, odd.template!, NOW); npc.attrs!.stock = { ...(npc.attrs!.stock as object), bandage: 12.35, knife: 7 };
    for (const picks of [[["buy", "bandage", 1]], [["buy", "bandage", 12], ["buy", "knife", 3]], [["sell", ropes[0]!.id, 3]], [["sell", nails.id, 30], ["buy", "bandage", 5]], [["sell", nails.id, 7], ["sell", odd.id, 2]], [["buy", "bandage", 0], ["buy", "knife", 0]]] as [string, string, number][][]) {
      const [guess, real] = both(picks);
      expect(guess, JSON.stringify(picks)).toEqual(real);
    }
  }
});

it("leaves it to the server when two grades of one thing share a shelf", () => {
  const { s, p, npc, run, both } = setup();
  const plain = s.give(p, "rope", NOW), fine = s.give(p, "knife", NOW), knife = s.give(p, "knife", NOW); applyQuality(fine, "superb", 10, "search");
  run(`trade #${npc.id}`);
  expect(both([["sell", plain.id, 1], ["sell", knife.id, 1]])[0]).toBeDefined();
  expect(both([["sell", fine.id, 1]])[0]).toBeUndefined();
});

it("counts on a discount only while the cart stays as it was", () => {
  const { npc, run, both, p, s, view } = setup(); s.give(p, "dollars", NOW, 500);
  run(`trade #${npc.id}`); both([["buy", "bandage", 3]]);
  (p.attrs!.cart as any).negotiated = { key: JSON.stringify([npc.id, [["bandage", 3]], []]), percent: 20, until: NOW + HOUR };
  expect(view().discount).toBe(20);
  const [guess, real] = both([["buy", "bandage", 4]]);
  expect(guess).toEqual(real); expect(guess!.discount).toBe(0);
});
