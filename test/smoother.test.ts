import { describe, expect, it } from "vitest";
import { TEMPLATES } from "../src/engine/content";
import { restock, STARTER_STOCK } from "../src/engine/economy";
import { handle, initArea, login, newPlayer, runNext } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { AreaState } from "../src/engine/state";
import { HOUR, withConfig } from "../src/engine/config";
import { mulberry32 } from "../src/engine/rng";
import { ZONES, allAreas, getArea, neighbourNames } from "../src/world/world";
import type { HostRequest, Outcome } from "../src/engine/types";

const T0 = 1_000 * HOUR;
type Next = Extract<HostRequest, { type: "next" }>;
function setup(id: string) {
  const def = getArea(id)!;
  const s = new AreaState(def, withConfig(), mulberry32(3));
  s.zones = ZONES;
  s.neighbourNames = neighbourNames(def);
  initArea(s, T0);
  const a = newPlayer(s, "Ana", T0);
  login(s, a.id, T0);
  const go = (line: string) => handle(s, a.id, line, { now: T0, realNow: T0 });
  const run = (line: string) => go(line).messages.filter((m) => Array.isArray(m.to) && m.to.includes(a.id)).map((m) => plain(m.text)).join("\n");
  return { s, a, go, run };
}
const nextOf = (o: Outcome) => o.host.find((r): r is Next => r.type === "next");
const text = (o: Outcome) => plain(o.messages.map((m) => m.text).join("\n"));

describe("moves made during recovery", () => {
  function fight() {
    const { s, a } = setup("main_street");
    for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
    const foe = s.spawn("feral_dog", { area: s.area.id }, T0);
    foe.stats!.hp = foe.stats!.maxHp = 500;
    a.stats!.hp = a.stats!.maxHp = 500;
    const at = (line: string, ms: number) => handle(s, a.id, line, { now: T0 + ms, realNow: T0 + ms });
    at("attack dog", 0);
    return { s, a, foe, at };
  }

  it.each(["attack dog", "stab dog", "again", "trip dog", "knock out dog", "throw can at dog", "retreat"])("'%s' waits its turn, then happens", (line) => {
    const { s, a, at } = fight();
    const early = at(line, 500);
    expect(text(early)).toMatch(/still recovering \(1\.0s\), then you'll/);
    const next = nextOf(early)!;
    expect(next).toMatchObject({ player: a.id, ms: 1000 });
    const done = runNext(s, next, { now: T0 + 1520, realNow: T0 + 1520 });
    expect(nextOf(done)).toBeUndefined();
    expect(text(done)).not.toMatch(/recovering|whom|don't|aren't carrying/);
    expect(a.attrs!.lastAttackAt).toBe(T0 + 1520);
  });

  it("is dropped if the target is gone, and never lands on somebody else", () => {
    const { s, foe, at } = fight();
    const next = nextOf(at("attack dog", 500))!;
    s.remove(foe.id);
    const other = s.spawn("feral_dog", { area: s.area.id }, T0);
    const done = runNext(s, next, { now: T0 + 1520, realNow: T0 + 1520 });
    expect(done.messages).toEqual([]);
    expect(other.stats!.hp).toBe(other.stats!.maxHp);
  });

  it("is dropped if you've left or been knocked out", () => {
    const { s, a, at } = fight();
    const next = nextOf(at("attack dog", 500))!;
    a.player!.online = false;
    expect(runNext(s, next, { now: T0 + 1520, realNow: T0 + 1520 }).messages).toEqual([]);
  });
});

describe("the first trader", () => {
  it("carries everyday goods where new players land, and the full range elsewhere", () => {
    const { s, run } = setup("camp_square");
    run("list");
    const trader = s.here().find((e) => e.template === "scavenger")!;
    expect(trader.attrs!.sells).toEqual(STARTER_STOCK);
    expect(STARTER_STOCK.length).toBeLessThan(100);
    expect(new Set(STARTER_STOCK).size).toBe(STARTER_STOCK.length);
    for (const id of STARTER_STOCK) expect(TEMPLATES[id], id).toBeDefined();
    expect(run("buy plate carrier")).not.toContain("You buy");
    const far = setup("fish_market");
    far.run("list");
    expect((far.s.here().find((e) => e.template === "scavenger")!.attrs!.sells as string[]).length).toBeGreaterThan(150);
    expect(allAreas().filter((x) => x.starter).length).toBeGreaterThan(4);
  });

  it("trims a saved trader once, keeping stock counts and unusual wares", () => {
    const { s } = setup("camp_square");
    const trader = s.here().find((e) => e.template === "scavenger")!;
    trader.attrs!.sells = [...(TEMPLATES.scavenger!.attrs!.sells as string[]), "pdx_honey"];
    trader.attrs!.stock = { rope: 1 };
    restock(s, trader, T0); restock(s, trader, T0);
    expect(trader.attrs!.sells).toEqual([...STARTER_STOCK, "pdx_honey"]);
    expect(trader.attrs!.stock).toEqual({ rope: 1 });
  });
});

describe("the words for setting out", () => {
  it("says a way out once, and the hours after the setting off", () => {
    const air = setup("pdx_airport_terminal");
    for (const e of air.s.here()) if (e.kind === "npc") air.s.remove(e.id);
    expect(air.run("out")).not.toMatch(/out, out/);
    const road = setup("pdx_airport");
    for (const e of road.s.here()) if (e.kind === "npc") road.s.remove(e.id);
    expect(road.run("northeast")).toMatch(/You set off on the long road east to the I-205 bridge over the Columbia\.\nYou walk for about an hour/);
  });
});
