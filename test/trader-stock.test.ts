import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { onBought, onSold, priceFor, restock, stockOf } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { tradeView, type NpcTradeView } from "../src/engine/commands";
import { wareKind } from "../src/engine/listing";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { onDisplay, pileOf, shelfOf, stockNews } from "../src/engine/trader-stock";
import type { Entity } from "../src/engine/types";
import { MARKETS } from "../src/world/markets";
import { getArea, MISSING_MARKETS } from "../src/world/world";

const DAY = 24 * HOUR, NOW = 1000 * DAY + 12 * HOUR;
const cfg = () => withConfig({ minds: { enabled: false }, money: { dailyDrift: 0 }, trade: { evenStock: false } });

function market(id: string, now = NOW) {
  const s = new AreaState(structuredClone(getArea(id)!), cfg(), mulberry32(3));
  initArea(s, now);
  const me = newPlayer(s, "Ash", now); login(s, me.id, now); s.give(me, "dollars", now, 5000);
  const run = (cmd: string, at = now) => handle(s, me.id, cmd, { now: at, realNow: at }).messages.filter((m) => m.to !== "room" && m.to.includes(me.id)).map((m) => plain(m.text)).join("\n");
  return { s, me, run, view: () => tradeView(s, me, now, now) as NpcTradeView, stall: (template: string) => s.here().find((e) => e.template === template)! };
}

/** One trader in a bare room, named so they're the same every time. */
function trader(template: string, name = "Sol", area: Record<string, unknown> = {}) {
  const s = new AreaState({ id: "lot", name: "Lot", desc: "A lot.", region: "r", outdoor: true, safe: true, exits: [], ...area } as never, cfg(), mulberry32(3));
  s.now = NOW;
  const t = s.spawn(template, { area: "lot" }, NOW);
  t.name = name;
  restock(s, t, NOW);
  return { s, t, sells: () => t.attrs!.sells as string[], on: (now = NOW) => onDisplay(s, t, (id) => Math.floor(shelfOf(s, t, id, now).usual), now) };
}
const alike = (a: string[], b: string[]) => a.filter((x) => b.includes(x)).length / Math.max(1, Math.min(a.length, b.length));

describe("what a trader has out", () => {
  it("keeps cheap small things by the handful and dear ones singly", () => {
    expect(pileOf("ammo_9mm")).toBeGreaterThan(15);
    expect(pileOf("ruger_american")).toBeLessThan(1);
    expect(pileOf("grain")).toBeGreaterThan(pileOf("tent") * 5);
    const { s, t, on } = trader("scavenger");
    const amounts = on().map((id) => stockOf(s, t, id));
    expect(new Set(amounts).size).toBeGreaterThan(8);
    expect(amounts.every(Number.isInteger)).toBe(true);
  });

  it("puts out part of what a general dealer might have, different for each of them", () => {
    const names = ["Sol", "Rook", "Jun", "Wren", "Dell", "Ezra"], stalls = names.map((name) => trader("scavenger", name).on());
    for (const stall of stalls) { expect(stall.length).toBeGreaterThan(20); expect(stall.length).toBeLessThan(180); }
    for (let i = 1; i < stalls.length; i++) expect(alike(stalls[0]!, stalls[i]!)).toBeLessThan(0.6);
    // Each leans to some kinds: the commonest kind isn't the same for everybody.
    const most = stalls.map((stall) => { const n: Record<string, number> = {}; for (const id of stall) n[wareKind(id)] = (n[wareKind(id)] ?? 0) + 1; return Object.entries(n).sort((a, b) => b[1] - a[1])[0]![0]; });
    expect(new Set(most).size).toBeGreaterThan(1);
  });

  it("is the same all day, turns over in part from one day to the next, and keeps its regulars", () => {
    const { on } = trader("scavenger");
    expect(on(NOW + HOUR)).toEqual(on(NOW));
    const next = alike(on(NOW), on(NOW + DAY)), later = alike(on(NOW), on(NOW + 12 * DAY));
    expect(next).toBeGreaterThan(0.6); expect(next).toBeLessThan(1);
    expect(later).toBeLessThan(next); expect(later).toBeGreaterThan(0.3);
  });

  it("never leaves out what somebody small sells, or what was put on a list by hand", () => {
    for (let day = 0; day < 20; day++) {
      const { s, t } = trader("scavenger", `Trader ${day}`);
      t.attrs!.sells = [...t.attrs!.sells as string[], "pdx_honey"];
      expect(stockOf(s, t, "pdx_honey")).toBeGreaterThanOrEqual(1);
      const few = trader("st_egg_seller", `Seller ${day}`);
      for (const id of few.sells().slice(0, 3)) expect(stockOf(few.s, few.t, id), id).toBeGreaterThanOrEqual(1);
    }
  });

  it("gives new arrivals the basics whatever day they land", () => {
    for (const name of ["Sol", "Rook", "Jun"]) {
      const { s, t } = trader("scavenger", name, { starter: true });
      for (let day = 0; day < 10; day++) for (const id of ["water_bottle", "bandage", "canned_food", "knife", "ammo_9mm"]) expect(shelfOf(s, t, id, NOW + day * DAY).usual, `${id} on day ${day}`).toBeGreaterThanOrEqual(1);
    }
  });

  it("is plentiful and cheaper where a thing comes from", () => {
    let near = 0, far = 0;
    for (let i = 0; i < 40; i++) {
      const coast = trader("scavenger", `T${i}`, { zone: "or_north_coast" }), inland = trader("scavenger", `T${i}`, { zone: "or_blue_mountains" });
      near += shelfOf(coast.s, coast.t, "canned_tuna").usual; far += shelfOf(inland.s, inland.t, "canned_tuna").usual;
    }
    expect(near).toBeGreaterThan(far * 1.5);
  });

  it("says what's new and what's run out, only of what they deal in", () => {
    let fresh = 0, short = 0;
    for (let day = 0; day < 8; day++) {
      const { s, t, sells } = trader("scavenger");
      const news = stockNews(s, t, (id) => shelfOf(s, t, id, NOW + day * DAY).usual, NOW + day * DAY);
      fresh += news.fresh.length; short += news.short.length;
      for (const id of [...news.fresh, ...news.short]) expect(sells()).toContain(id);
    }
    expect(fresh).toBeGreaterThan(4); expect(short).toBeGreaterThan(4);
  });
});

describe("stock that players change", () => {
  it("fills back up to that ware's own amount, in the same time for a big pile as a small one", () => {
    const { s, t, on } = trader("scavenger"), big = on().filter((id) => stockOf(s, t, id) >= 20)[0]!, one = on().filter((id) => stockOf(s, t, id) === 1)[0]!;
    const had = stockOf(s, t, big);
    while (stockOf(s, t, big) >= 1) onBought(s, t, big);
    onBought(s, t, one);
    const usual = () => shelfOf(s, t, big, s.now).usual;
    s.now = NOW + 8 * HOUR; restock(s, t, s.now);
    expect(stockOf(s, t, big)).toBeGreaterThan(had * 0.3);
    s.now = NOW + 40 * HOUR; restock(s, t, s.now);
    expect(stockOf(s, t, big)).toBe(usual());
    expect(stockOf(s, t, one)).toBe(shelfOf(s, t, one).usual);
  });

  it("puts what players sell them out secondhand, one of each, until it goes", () => {
    const { s, t, sells } = trader("mk_fishmonger", "Ned");
    const wares = [...sells()];
    expect(wares).not.toContain("laptop");
    onSold(s, t, "laptop");
    expect(sells()).toEqual([...wares, "laptop"]);
    expect(Math.floor(stockOf(s, t, "laptop"))).toBe(1);
    s.now = NOW + 10 * HOUR; restock(s, t, s.now);
    expect(Math.floor(stockOf(s, t, "laptop"))).toBe(1);
    s.now = NOW + 20 * HOUR; restock(s, t, s.now);
    expect(sells()).toEqual(wares);
    expect(t.attrs!.secondhand).toEqual([]);
  });

  it("never pays more for a thing than it could be bought back for", () => {
    for (const template of ["scavenger", "mk_arms", "mk_greengrocer", "mk_curios"]) {
      const { s, t, on } = trader(template);
      const me = newPlayer(s, "Ash", NOW);
      for (const id of [...on().slice(0, 40), "laptop", "tent"]) for (let n = 0; n < 12; n++) {
        const paid = priceFor(s, t, id, "sell", undefined, me);
        onSold(s, t, id);
        expect(priceFor(s, t, id, "buy", undefined, me), `${template} ${id}`).toBeGreaterThanOrEqual(paid);
        if (n > 8) { const cost = priceFor(s, t, id, "buy", undefined, me); onBought(s, t, id); expect(priceFor(s, t, id, "sell", undefined, me)).toBeLessThan(cost); onSold(s, t, id); }
      }
    }
  });
});

describe("marketplaces", () => {
  it("are all still on the map, with every stall up and its line of goods out", () => {
    expect(MISSING_MARKETS).toEqual([]);
    for (const [id, stalls] of Object.entries(MARKETS)) {
      const { s } = market(id);
      for (const template of stalls) {
        const t = s.here().find((e) => e.template === template) as Entity;
        expect(t, `${template} at ${id}`).toBeDefined();
        const left = (t.attrs!.sells as string[]).filter((ware) => stockOf(s, t, ware) >= 1);
        expect(left.length, `${template} at ${id}`).toBeGreaterThan(6);
        for (const ware of (t.attrs!.basics as string[] | undefined) ?? []) expect(left, `${template} at ${id}`).toContain(ware);
        for (const ware of t.attrs!.sells as string[]) expect(TEMPLATES[ware]?.item, ware).toBeDefined();
      }
    }
  });

  it("lets you ask at a stall by name, and goes on meaning that one", () => {
    const { run, me, stall } = market("wa_pike_place");
    expect(run("list fishmonger")).toContain("fish");
    expect(me.attrs!.stall).toBe(stall("mk_fishmonger").id);
    expect(run("list")).toMatch(/Also selling here: .*Greens and fruit/);
    expect(run("list greengrocer")).toContain("seeds");
    expect(run("list")).toContain("seeds");
  });

  it("buys from whichever stall has it when the one you're at doesn't", () => {
    const { run, s, me, stall } = market("wa_pike_place");
    run("list fishmonger");
    expect(run("buy onion with dollars")).toContain("You buy");
    expect(s.countOf(me.id, "onion")).toBe(1);
    expect(me.attrs!.stall).toBe(stall("mk_greengrocer").id);
  });

  it("shows a tab for each stall, and keeps what you picked at the others until you shut the window", () => {
    const { run, me, view, stall } = market("wa_pike_place");
    run("trade fishmonger"); run("trade buy muddy fish");
    expect(view().buyCount).toBe(1);
    expect(view().stalls!.length).toBeGreaterThanOrEqual(5);
    expect(view().stalls!.filter((x) => x.open).map((x) => x.cmd)).toEqual([`trade #${stall("mk_fishmonger").id}`]);
    run("trade greengrocer");
    expect(view().buyCount).toBe(0);
    run("trade fishmonger");
    expect(view().buyCount).toBe(1);
    run("trade close");
    expect(me.attrs!.carts).toBeUndefined();
    run("trade fishmonger");
    expect(view().buyCount).toBe(0);
  });

  it("shows no tabs for a trader on their own, and only what they have or usually have", () => {
    const { run, view, stall } = market("camp_square");
    run("trade");
    expect(view().stalls).toBeUndefined();
    const sells = stall("scavenger").attrs!.sells as string[];
    expect(view().stock.length).toBeLessThan(sells.length);
    expect(view().stock.some((x) => x.left > 9)).toBe(true);
  });
});
