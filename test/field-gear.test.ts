import { describe, expect, it } from "vitest";
import { can } from "../src/engine/capabilities";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { FIELD_STOCK } from "../src/engine/field-gear";
import { restock } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { wear } from "../src/engine/interact";
import { plain } from "../src/engine/markup";
import { FIND_TABLES } from "../src/engine/scavenge";
import { AreaState, Out } from "../src/engine/state";
import { pickerTargets } from "../src/engine/commands";

const NOW = 1008 * HOUR + 12 * HOUR;
function setup() {
  const s = new AreaState({ id: "camp", name: "Camp", desc: "", outdoor: true, region: "r", safe: true, tags: ["lit", "water"], exits: [] }, withConfig());
  initArea(s, NOW); const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const e of s.contents(me.id)) s.remove(e.id); me.equipment = {};
  const run = (line: string) => handle(s, me.id, line, { now: NOW, realNow: NOW });
  const text = (line: string) => run(line).messages.map(m => plain(m.text)).join("\n");
  return { s, me, run, text };
}

describe("field gear", () => {
  it("crafts hooks, consumes them in paracord tackle, and keeps the original improvised line recipe", () => {
    const { s, me, text } = setup();
    const blade = s.give(me, "knife", NOW); s.give(me, "wire", NOW); s.give(me, "paracord", NOW);
    text("craft fish hooks"); expect(s.countOf(me.id, "fish_hook")).toBe(4);
    expect(s.countOf(me.id, "wire")).toBe(0); expect(s.get(blade.id)).toBeDefined();
    text("craft fishing tackle"); expect(s.countOf(me.id, "fish_hook")).toBe(3); expect(s.countOf(me.id, "paracord")).toBe(0);
    expect(can(s.held(me.id).find(e => e.template === "fishing_line")!, "fishing")).toBe(true);
    s.give(me, "rag", NOW); s.give(me, "scrap", NOW); text("craft line");
    expect(s.countOf(me.id, "fishing_line")).toBe(2);
  });

  it("requires materials and a blade before consuming any hook ingredients", () => {
    const { s, me, text } = setup(); s.give(me, "wire", NOW);
    expect(text("craft hook")).toContain("blade"); expect(s.countOf(me.id, "wire")).toBe(1);
    expect(s.countOf(me.id, "fish_hook")).toBe(0);
    expect(can(s.give(me, "paracord", NOW), "binding")).toBe(true);
  });

  it("retains an empty Zippo, blocks ignition, and refills it without mutating templates", () => {
    const { s, me, text } = setup(); const zippo = s.give(me, "zippo_lighter", NOW);
    wear(s, me, zippo, new Out(), zippo.durability);
    expect(s.get(zippo.id)).toBeDefined(); expect(can(zippo, "ignite")).toBe(false);
    expect(text("refill zippo")).toContain("lighter fluid");
    s.give(me, "lighter_fluid", NOW, 2);
    expect(text("refill zippo")).toContain("You refill"); expect(can(zippo, "ignite")).toBe(true);
    expect(s.countOf(me.id, "lighter_fluid")).toBe(1);
    text("refill zippo"); expect(s.countOf(me.id, "lighter_fluid")).toBe(1);
    expect(TEMPLATES.zippo_lighter!.attrs!.worn).toBeUndefined();
    const disposable = s.give(me, "lighter", NOW);
    expect(text("refill disposable")).toContain("can't refill");
    wear(s, me, disposable, new Out(), disposable.durability); expect(s.get(disposable.id)).toBeUndefined();
  });

  it("adds new gear to existing traders once while preserving depleted stock", () => {
    const { s } = setup(); const trader = s.spawn("scavenger", { area: s.area.id }, NOW);
    trader.attrs = { sells: ["rope"], stock: { rope: 0 }, stockAt: NOW, pantryStockV1: true, refreshmentStockV1: true, beerSelectionV1: true, expeditionStockV1: true, firearmsStockV1: true, firearmsStockV2: true, tackleStockV1: true, packStockV1: true, usefulStockV1: true, preservationStockV1: true, quietStockV1: true, opticStockV1: true, opticStockV2: true, timepieceStockV1: true, instrumentStockV1: true, everydayStockV1: true, homesteadStockV1: true, homesteadStockV2: true, apothecaryStockV1: true, orchardStockV1: true, reedbankStockV1: true, outfittingStockV1: true, workshopStockV1: true, workshopStockV2: true, energyRefreshmentStockV1: true, energySnackStockV1: true, constructionStockV1: true };
    restock(s, trader, NOW); restock(s, trader, NOW);
    expect(trader.attrs.sells).toEqual(["rope", ...FIELD_STOCK]); expect(trader.attrs.stock).toEqual({ rope: 0 });
    const finds = Object.values(FIND_TABLES).flatMap(table => [...table.easy, ...table.medium, ...table.hard]);
    for (const id of FIELD_STOCK) expect(finds).toContain(id);
  });

  it("provides inspection, environment information and relevant autocomplete", () => {
    const { s, me, text } = setup(); expect(pickerTargets(s, me, NOW).radios).toEqual([]);
    s.give(me, "frs_radio", NOW);
    expect(text("inspect frs")).toContain("battery 100%");
    expect(text("terrain")).toContain("Tree cover"); expect(text("environment")).toContain("biome");
    expect(pickerTargets(s, me, NOW).radios.some(o => o.fill.includes("walkie"))).toBe(true);
    expect(text("help radio")).toContain("radio");
  });

  it.each([false, true])("adds headsets to older shops without refilling depleted stock (starter: %s)", starter => {
    const { s } = setup(); s.area.starter = starter;
    const trader = s.spawn("scavenger", { area: s.area.id }, NOW);
    restock(s, trader, NOW);
    trader.attrs!.sells = (trader.attrs!.sells as string[]).filter(id => id !== "radio_headset");
    trader.attrs!.fieldStockV1 = true; delete trader.attrs!.fieldStockV2;
    trader.attrs!.stock = { frs_radio: 0 }; trader.attrs!.stockAt = NOW;
    restock(s, trader, NOW); restock(s, trader, NOW);
    expect((trader.attrs!.sells as string[]).filter(id => id === "radio_headset")).toHaveLength(1);
    expect(trader.attrs!.stock).toEqual({ frs_radio: 0 });
  });
});
