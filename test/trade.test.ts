import { describe, expect, it } from "vitest";
import { tradeView } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR;
function setup() {
  const s = new AreaState(getArea("camp_square")!, withConfig(), mulberry32(3));
  s.zones = ZONES;
  initArea(s, T0);
  const ana = newPlayer(s, "Ana", T0);
  const bo = newPlayer(s, "Bo", T0);
  login(s, ana.id, T0);
  login(s, bo.id, T0);
  let real = 1_700_000_000_000;
  const run = (p: Entity, line: string) => {
    real += 1000;
    return handle(s, p.id, line, { now: T0, realNow: real }).messages.filter((m) => m.to !== "room" && m.to.includes(p.id)).map((m) => plain(m.text)).join("\n");
  };
  return { s, ana, bo, run, real: () => real, skip: (ms: number) => { real += ms; } };
}

describe("trading", () => {
  it("saves equipment visibility per character across shop visits and area transfers", () => {
    const { s, ana, bo, run, real } = setup();
    run(ana, "trade");
    expect(tradeView(s, ana, T0, real())?.showEquipped).toBe(false);
    s.dirty.clear();
    expect(run(ana, "trade equipment show")).toContain("Equipped items are shown");
    expect(s.dirty.has(ana.id)).toBe(true);
    expect(tradeView(s, ana, T0, real())?.showEquipped).toBe(true);
    run(bo, "trade"); expect(tradeView(s, bo, T0, real())?.showEquipped).toBe(false);
    run(ana, "trade close"); run(ana, "trade");
    expect(tradeView(s, ana, T0, real())?.showEquipped).toBe(true);
    run(ana, "trade equipment invalid"); expect(ana.attrs?.tradeShowEquipped).toBe(true);
    const destination = new AreaState(s.area, s.config, mulberry32(3));
    initArea(destination, T0);
    const arrived = destination.receive(JSON.parse(JSON.stringify(s.extract(ana.id))))!;
    handle(destination, arrived.id, "trade", { now: T0, realNow: real() });
    expect(tradeView(destination, arrived, T0, real())?.showEquipped).toBe(true);
    handle(destination, arrived.id, "trade equipment hide", { now: T0, realNow: real() });
    expect(tradeView(destination, arrived, T0, real())?.showEquipped).toBe(false);
  });

  it("changes player trade visibility without changing either offer or acceptance", () => {
    const { s, ana, bo, run, real } = setup();
    run(ana, "trade Bo"); run(bo, "trade Ana");
    run(ana, "trade offer knife"); run(ana, "trade accept");
    const before = structuredClone(s.trades);
    run(ana, "trade equipment show");
    expect(s.trades).toEqual(before);
    expect(tradeView(s, ana, T0, real())?.showEquipped).toBe(true);
    expect(tradeView(s, bo, T0, real())?.showEquipped).toBe(false);
    run(ana, "trade equipment hide"); expect(s.trades).toEqual(before);
  });

  it("trader window: pick, see totals, confirm sells then buys", () => {
    const { s, ana, run, real } = setup();
    expect(s.here().some((e) => e.npc?.role === "trader")).toBe(true);
    expect(run(ana, "trade")).toMatch(/You open a trade/);
    const v = tradeView(s, ana, T0, real())!;
    expect(v.kind).toBe("npc");
    if (v.kind !== "npc") return;
    expect(v.stock.length).toBeGreaterThan(0);
    s.give(ana, "hide", T0);
    expect(run(ana, "trade sell hide")).toMatch(/You'll sell an animal hide[\s\S]*you get/i);
    expect(run(ana, "trade buy bandage")).toMatch(/Added a clean bandage[\s\S]*you pay/i);
    const before = s.countOf(ana.id, "bandage");
    expect(run(ana, "trade confirm")).toContain("Choose how to pay");
    const done = run(ana, "trade confirm with usd for usd");
    expect(done).toMatch(/Sold an animal hide/);
    expect(done).toMatch(/Bought a clean bandage/);
    expect(s.countOf(ana.id, "hide")).toBe(0);
    expect(s.countOf(ana.id, "bandage")).toBe(before + 1);
    expect(run(ana, "trade close")).toMatch(/finish trading/);
    expect(tradeView(s, ana, T0, real())).toBeUndefined();
  });

  it("player trade: both offer, any change clears acceptance, swap is all at once", () => {
    const { s, ana, bo, run, real } = setup();
    expect(run(ana, "trade Bo")).toMatch(/ask Bo to trade/);
    expect(run(bo, "trade Ana")).toMatch(/open a trade with Ana/);
    const knife = s.contents(ana.id).find((e) => e.template === "knife")!;
    run(ana, "trade offer knife");
    run(bo, "trade offer 10 dollars");
    expect(run(ana, "trade accept")).toMatch(/Waiting for Bo/);
    run(bo, "trade offer bandage");
    const v = tradeView(s, ana, T0, real())!;
    expect(v.kind === "player" && !v.youAccepted).toBe(true);
    const anaUsd = s.countOf(ana.id, "dollars");
    run(ana, "trade accept");
    expect(run(bo, "trade accept")).toMatch(/Deal!/);
    expect(knife.loc.in).toBe(bo.id);
    expect(s.countOf(ana.id, "dollars")).toBe(anaUsd + 10);
    expect(s.countOf(ana.id, "bandage")).toBeGreaterThan(0);
    expect(Object.keys(s.trades)).toHaveLength(0);
  });

  it("the window says what each thing is, takes things by id, and warns of a lost acceptance only when there was one", () => {
    const { s, ana, bo, run, real } = setup();
    run(ana, "trade Bo"); run(bo, "trade Ana");
    const view = (p: Entity) => { const v = tradeView(s, p, T0, real())!; if (v.kind !== "player") throw new Error("not a player trade"); return v; };
    const a = s.give(ana, "knife", T0), b = s.give(ana, "knife", T0);
    expect(run(ana, `trade offer #${b.id}`)).toContain("on the table");
    expect(view(bo).theirs).toMatchObject([{ id: b.id, count: 1, kind: "weapons", stack: { name: b.name } }]);
    expect(view(ana).pack.map((i) => i.id)).toContain(a.id);
    run(ana, "trade offer 3 dollars");
    expect(view(bo).theirMoney).toEqual([{ id: "usd", name: "dollars", n: 3, text: "$3" }]);
    run(ana, "trade remove dollars"); run(ana, `trade remove #${b.id}`);
    expect(view(bo)).toMatchObject({ theirs: [], theirMoney: [] });
    const heard = (p: Entity, line: string) => handle(s, p.id, line, { now: T0, realNow: real() }).messages.map((m) => m.text).join();
    expect(heard(ana, "trade offer 1 dollar")).not.toContain("acceptance");
    run(bo, "trade accept");
    expect(heard(ana, "trade offer 1 dollar")).toContain("acceptance is cleared");
  });

  it("finds the player when a survivor shares their name, and shuts a shop left open", () => {
    const { s, ana, bo, run, real } = setup();
    s.here().find((e) => e.kind === "npc")!.name = "Bo";
    run(bo, "trade");
    expect(run(ana, "trade Bo")).toMatch(/ask Bo to trade/);
    run(bo, "trade Ana");
    expect(tradeView(s, bo, T0, real())?.kind).toBe("player");
  });

  it("a deal falls through if something offered is gone", () => {
    const { s, ana, bo, run } = setup();
    run(ana, "trade Bo");
    run(bo, "trade Ana");
    run(ana, "trade offer knife");
    run(ana, "trade accept");
    const knife = s.contents(ana.id).find((e) => e.template === "knife")!;
    knife.loc = { area: s.area.id };
    expect(run(bo, "trade accept")).toMatch(/falls through/);
    expect(knife.loc.area).toBe(s.area.id);
  });

  it("give to a player is an offer: accept, decline, or it lapses", () => {
    const { s, ana, bo, run, skip } = setup();
    const can = s.contents(ana.id).find((e) => e.template === "canned_food")!;
    expect(run(ana, "give beans to Bo")).toMatch(/hold out/);
    expect(can.loc.in).toBe(ana.id);
    expect(run(bo, "accept")).toMatch(/You take/);
    expect(can.loc.in).toBe(bo.id);
    run(bo, "give beans to Ana");
    expect(run(ana, "decline")).toMatch(/wave off/);
    expect(can.loc.in).toBe(bo.id);
    run(bo, "give beans to Ana");
    skip(s.config.bargaining.giftSeconds * 1000 + 5000);
    expect(run(ana, "accept")).not.toMatch(/You take/);
    expect(can.loc.in).toBe(bo.id);
  });
});
