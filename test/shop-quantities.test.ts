import { afterEach, describe, expect, it, vi } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { tradeView, type NpcTradeView } from "../src/engine/commands";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { applyQuality } from "../src/engine/quality";
import { AreaState } from "../src/engine/state";
// @ts-expect-error browser module
import { ShopQuantities, stackSales } from "../public/shop-quantities.js";

const NOW = 1020 * HOUR;
function setup() {
  const s = new AreaState({ id: "shop", name: "Shop", desc: "A shop.", region: "r", outdoor: false, safe: true, exits: [] },
    withConfig({ money: { dailyDrift: 0 }, trade: { stockTarget: 40 } }));
  initArea(s, NOW);
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  const npc = s.spawn("scavenger", { area: s.area.id }, NOW);
  const run = (line: string) => handle(s, p.id, line, { now: NOW, realNow: NOW });
  run(`trade #${npc.id}`);
  const view = () => structuredClone(tradeView(s, p, NOW, NOW) as NpcTradeView);
  let request = 0;
  const quantity = (side: string, id: string, count: number, trader = npc.id) => run(`trade quantity #${trader} test-${++request} ${side} #${id} ${count}`);
  return { s, p, npc, run, view, quantity };
}
afterEach(() => vi.useRealTimers());

describe("absolute shop quantities", () => {
  it("sets, decreases by one and clears buys without duplicate additions", () => {
    const { quantity, view } = setup();
    quantity("buy", "bandage", 8); quantity("buy", "bandage", 8);
    expect(view().buyCount).toBe(8);
    quantity("buy", "bandage", 7); expect(view().buyCount).toBe(7);
    quantity("buy", "bandage", 0); expect(view().buyCount).toBe(0);
  });

  it("acknowledges rejected edits and preserves the cart when stock or limits change", () => {
    const { npc, quantity, view } = setup();
    quantity("buy", "bandage", 3);
    npc.attrs!.stock = { bandage: 4 };
    quantity("buy", "bandage", 8);
    expect(view().quantityAck).toMatchObject({ id: "test-2", error: expect.stringContaining("Only 4") });
    expect(view().buyCount).toBe(3);
    quantity("buy", "bandage", 1001);
    expect(view().quantityAck!.error).toContain("0 to 1000");
    expect(view().buyCount).toBe(3);
  });

  it("does not reopen closed carts or apply delayed requests to another trader", () => {
    const { s, npc, run, quantity, view } = setup();
    run("trade close"); quantity("buy", "bandage", 5);
    expect(view()).toBeUndefined();
    const other = s.spawn("scavenger", { area: s.area.id }, NOW);
    run(`trade #${other.id}`); quantity("buy", "bandage", 5, npc.id);
    expect(view().npc).toBe(other.id); expect(view().buyCount).toBe(0);
  });

  it("selects multiple stack units, quotes them and sells only those units", () => {
    const { s, p, quantity, run, view } = setup();
    const stack = s.give(p, "fasteners", NOW, 12);
    quantity("sell", stack.id, 7);
    const quoted = view();
    expect(quoted.sellCount).toBe(7); expect(quoted.yours.find(i => i.id === stack.id)!.inCart).toBe(7);
    expect(stackSales(quoted.yours).find((row: any) => row.id === stack.id)).toMatchObject({ count: 12, inCart: 7 });
    run("trade confirm for usd");
    expect(stack.item!.qty).toBe(5); expect(view().sellCount).toBe(0);
  });

  it("groups identical copies but keeps other grades and equipped gear separate", () => {
    const { s, p, quantity, view } = setup();
    // Remove the starting knife so this fixture has exactly three identical copies.
    for (const item of s.held(p.id)) if (item.template === "knife") s.remove(item.id);
    p.equipment = {};
    const a = s.give(p, "knife", NOW), b = s.give(p, "knife", NOW), c = s.give(p, "knife", NOW);
    const graded = s.give(p, "knife", NOW); applyQuality(graded, "superb", 10, "search");
    const worn = s.give(p, "knife", NOW); p.equipment.weapon = worn.id;
    quantity("sell", a.id, 3);
    const selected = view().yours.filter(i => i.inCart).map(i => i.id);
    expect(selected.sort()).toEqual([a.id, b.id, c.id].sort());
    quantity("sell", a.id, 2); expect(view().sellCount).toBe(2);
    quantity("sell", a.id, 0); expect(view().sellCount).toBe(0);
  });

  it("revalidates stack quantities before checkout and preserves unaffordable choices", () => {
    const { s, p, npc, quantity, view, run } = setup();
    const stack = s.give(p, "fasteners", NOW, 8);
    quantity("sell", stack.id, 6); stack.item!.qty = 2;
    expect(run("trade confirm for usd").messages.map(m => m.text).join(" ")).toContain("no longer have the selected quantity");
    expect(stack.item!.qty).toBe(2);
    quantity("sell", stack.id, 2); expect(view().sellCount).toBe(2);
    // No money left: choices stay editable; settlement requires an explicit concession.
    npc.attrs!.purse = { left: 0, at: NOW };
    stack.item!.qty = 8;
    quantity("sell", stack.id, 7);
    expect(view().quantityAck!.error).toBeUndefined(); expect(view().sellCount).toBe(7);
    expect(run("trade confirm for usd").messages.map(m => m.text).join(" ")).toContain("Accept $0");
    expect(stack.item!.qty).toBe(8);
    quantity("sell", stack.id, 1); expect(view().sellCount).toBe(1);
  });
});

describe("debounced shop quantities", () => {
  function client() {
    vi.useFakeTimers(); vi.setSystemTime(10_000);
    const game = setup(), sent: string[] = [], errors: string[] = [];
    const q = new ShopQuantities({ send: (cmd: string) => { sent.push(cmd); return true; }, ready: () => true,
      changed: () => {}, error: (text: string) => errors.push(text) });
    q.update(game.view());
    const row = () => q.rows().find((r: any) => r.buying && r.id === "bandage");
    const ack = () => { game.run(sent.at(-1)!); q.update(game.view()); };
    return { ...game, q, sent, errors, row, ack };
  }

  it("shows rapid taps immediately and sends a single absolute quantity after the pause", () => {
    const { q, row, sent, ack } = client();
    for (let i = 0; i < 8; i++) { q.set(row(), q.value(row()) + 1); vi.advanceTimersByTime(40); }
    expect(q.value(row())).toBe(8); expect(sent).toHaveLength(0); expect(q.pending()).toBe(true);
    vi.advanceTimersByTime(250);
    expect(sent).toHaveLength(1); expect(sent[0]).toMatch(/buy #bandage 8$/);
    ack(); expect(q.pending()).toBe(false); expect(q.value(row())).toBe(8);
  });

  it("keeps newer clicks while a request is in flight and ignores unrelated status pushes", () => {
    const { q, row, sent, ack, view } = client();
    const old = view(); q.set(row(), 4); vi.advanceTimersByTime(250);
    q.set(row(), 7); vi.advanceTimersByTime(250);
    q.update(old); vi.advanceTimersByTime(250);
    expect(q.value(row())).toBe(7); expect(sent).toHaveLength(1); expect(q.pending()).toBe(true);
    ack(); vi.advanceTimersByTime(0);
    expect(sent).toHaveLength(2); expect(sent[1]).toMatch(/buy #bandage 7$/);
    ack(); expect(q.value(row())).toBe(7); expect(q.pending()).toBe(false);
  });

  it("handles reversing an edit in flight and synchronizes multiple rows serially", () => {
    const { q, row, sent, ack } = client();
    q.set(row(), 5); vi.advanceTimersByTime(250); q.set(row(), 0);
    const knife = q.rows().find((r: any) => r.buying && r.id === "knife"); q.set(knife, 2);
    vi.advanceTimersByTime(250); ack(); vi.advanceTimersByTime(0);
    expect(sent[1]).toMatch(/buy #bandage 0$/);
    ack(); vi.advanceTimersByTime(0); expect(sent[2]).toMatch(/buy #knife 2$/);
    ack(); expect(q.counts()).toMatchObject({ buy: 2 }); expect(q.pending()).toBe(false);
  });

  it("rolls back rejected quantities and surfaces the server's explanation", () => {
    const { q, npc, row, sent, ack, errors } = client();
    q.set(row(), 10); vi.advanceTimersByTime(250); npc.attrs!.stock = { bandage: 2 };
    ack(); vi.advanceTimersByTime(1000);
    expect(errors[0]).toContain("Only 2"); expect(q.value(row())).toBe(0);
    expect(q.pending()).toBe(false); expect(sent).toHaveLength(1);
  });

  it("drops drafts on close, trader change, disconnect or failed sends", () => {
    const { q, row, sent, view, errors } = client();
    q.set(row(), 4); q.cancel(); vi.advanceTimersByTime(500); expect(sent).toHaveLength(0);
    q.set(row(), 4); q.update(undefined); vi.advanceTimersByTime(500); expect(sent).toHaveLength(0);
    q.update(view()); q.set(row(), 4); q.update({ ...view(), npc: "different" });
    vi.advanceTimersByTime(500); expect(sent).toHaveLength(0);
    q.send = () => false; q.set(row(), 3); vi.advanceTimersByTime(500);
    expect(q.pending()).toBe(false); expect(errors[0]).toContain("weren't sent");
  });

  it("does not retry or leave checkout waiting forever when an acknowledgement is lost", () => {
    const { q, row, sent, errors, view } = client();
    q.set(row(), 4); vi.advanceTimersByTime(250);
    q.update(view()); vi.advanceTimersByTime(10_000);
    expect(sent).toHaveLength(1); expect(q.pending()).toBe(false);
    expect(q.value(row())).toBe(0); expect(errors[0]).toContain("Couldn't confirm");
  });
});
