import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, login, newPlayer } from "../src/engine/engine";
import { canTrade } from "../src/engine/trade-access";
import { ensurePersonalSupplies } from "../src/engine/npc-pockets";
import { personalStock } from "../src/engine/personal-trade";
import { tradeOffer } from "../src/engine/talk";
import { pickerTargets } from "../src/engine/suggest";
import { panelView } from "../src/engine/ui";
import { AreaState } from "../src/engine/state";
import { mulberry32 } from "../src/engine/rng";
import "../src/world/world";

const NOW = 1000 * HOUR;
function setup() {
  const s = new AreaState({ id: "camp", name: "Camp", desc: "", region: "r", outdoor: false, tags: ["lit"], exits: [] }, withConfig({ minds: { enabled: false } }), mulberry32(3));
  s.now = NOW; s.initialized = true;
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  const npc = s.spawn("survivor", { area: s.area.id }, NOW);
  npc.attrs!.personalTrade = true;
  for (const i of s.contents(npc.id)) s.remove(i.id);
  npc.equipment = {};
  return { s, p, npc };
}
describe("personal trade resources", () => {
  it("hides empty trades in conversations and autocomplete and rejects direct entry without creating goods", () => {
    const { s, p, npc } = setup(), before = s.entities.size;
    expect(canTrade(s, npc, p, NOW)).toBe(false);
    expect(tradeOffer(npc, p, NOW, s)).toBeUndefined();
    expect(pickerTargets(s, p, NOW).traders).toEqual([]);
    handle(s, p.id, `trade #${npc.id}`, { now: NOW, realNow: NOW });
    expect(p.attrs?.cart).toBeUndefined(); expect(s.entities.size).toBe(before);
    const essential = s.give(npc, "knife", NOW); npc.equipment!.weapon = essential.id;
    expect(canTrade(s, npc, p, NOW)).toBe(false);
    s.give(npc, "dollars", NOW, 5); expect(canTrade(s, npc, p, NOW)).toBe(true);
    expect(tradeOffer(npc, p, NOW, s)).toBeDefined();
    for (const i of s.contents(npc.id).filter(i => i.template === "dollars")) s.remove(i.id);
    // Even a materials enthusiast has a genuine surplus beyond their eight-item reserve.
    for (let i = 0; i < 9; i++) s.give(npc, "rope", NOW);
    expect(canTrade(s, npc, p, NOW)).toBe(true);
  });

  it("also hides exhausted shopkeepers until stock or spending money is available", () => {
    const { s, p } = setup();
    const shop = s.spawn("scavenger", { area: s.area.id }, NOW);
    shop.attrs = { ...shop.attrs, sells: ["lager"], stock: { lager: 0 }, stockAt: NOW, purseUsual: 0, purse: { left: 0, at: NOW } };
    expect(canTrade(s, shop, p, NOW)).toBe(false);
    expect(panelView(s, p, NOW).shop).toBeUndefined();
    expect(canTrade(s, shop, p, NOW + 24 * HOUR)).toBe(true);
    expect(shop.attrs.stock).toEqual({ lager: 0 }); // A read projects recovery without mutating stock.
    shop.attrs.stock = { lager: 1 }; expect(canTrade(s, shop, p, NOW)).toBe(true);
  });

  it("gives most new ordinary NPCs small real pockets, with varied spare supplies", () => {
    const { s, p } = setup(); let money = 0, spares = 0; const kinds = new Set<string>();
    for (let n = 0; n < 200; n++) {
      const npc = s.spawn("survivor", { area: s.area.id }, NOW, { id: `pocket-test-${n}` });
      const cash = s.countOf(npc.id, "dollars");
      if (cash) money++;
      expect(cash).toBeLessThanOrEqual(18);
      if (personalStock(s, npc, p, NOW).length) spares++;
      for (const i of s.held(npc.id)) if (i.template) kinds.add(i.template);
    }
    expect(money).toBeGreaterThan(140); expect(money).toBeLessThan(190);
    expect(spares).toBeGreaterThan(50); expect(kinds.size).toBeGreaterThan(4);
    expect(kinds.has("pale_ale") || kinds.has("wheat_beer")).toBe(true);
  });

  it("backfills old saves once and never replenishes sold, spent or looted belongings", () => {
    const { s, npc } = setup(); delete npc.attrs!.personalPocketsV1;
    ensurePersonalSupplies(s, npc, NOW);
    expect(npc.attrs!.personalPocketsV1).toBe(true);
    for (const i of s.contents(npc.id)) s.remove(i.id);
    const saved = JSON.parse(JSON.stringify(npc)); s.add(saved);
    ensurePersonalSupplies(s, saved, NOW + 100 * HOUR);
    expect(s.held(saved.id)).toEqual([]);
    const animal = s.spawn("deer", { area: s.area.id }, NOW);
    expect(animal.attrs?.personalPocketsV1).toBeUndefined(); expect(s.countOf(animal.id, "dollars")).toBe(0);
  });
});
