import { describe, expect, it } from "vitest";
import { attack } from "../src/engine/combat";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { restock, stockOf } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { AMMUNITION, AMMO_IDS, FIREARMS, FIREARM_IDS, FIREARM_STOCK } from "../src/engine/firearms";
import { plain } from "../src/engine/markup";
import { applyQuality } from "../src/engine/quality";
import { scripted } from "../src/engine/rng";
import { findsOf } from "../src/engine/scavenge";
import { AreaState } from "../src/engine/state";

const NOW = 1000 * HOUR;
function setup() {
  const s = new AreaState({ id: "test", name: "Depot", desc: "", region: "r", outdoor: false, exits: [], tags: ["lit", "loot:weapons"] }, withConfig(), scripted([10]));
  initArea(s, NOW);
  const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const e of s.contents(me.id)) s.remove(e.id);
  me.equipment = {};
  const text = (line: string) => handle(s, me.id, line, { now: NOW, realNow: NOW }).messages
    .filter(m => Array.isArray(m.to) && m.to.includes(me.id)).map(m => plain(m.text)).join("\n");
  const target = () => {
    const e = s.spawn("raider", { area: s.area.id }, NOW);
    e.stats!.hp = e.stats!.maxHp = 1000;
    e.conditions = { bound: true };
    e.equipment = {};
    return e;
  };
  return { s, me, text, target };
}

describe("firearm catalog", () => {
  it.each(FIREARM_IDS)("inspects, equips, grades and fires %s using only its matching ammunition", (id) => {
    const { s, me, text, target } = setup();
    const tpl = FIREARMS[id]!, ammo = tpl.weapon!.ammo!;
    const original = structuredClone(tpl);
    const catalog = text(`inspect ${tpl.keywords[0]}`);
    expect(catalog).toContain(TEMPLATES[ammo]!.name);
    expect(catalog).toContain("consumes 1 per shot");
    const gun = s.give(me, id, NOW);
    applyQuality(gun, "superb", 15, "search");
    text(`wield ${tpl.keywords[0]}`);
    expect(me.equipment!.weapon).toBe(gun.id);
    for (const kind of AMMO_IDS) s.give(me, kind, NOW, 3);
    expect(text(`inspect ${tpl.keywords[0]}`)).toContain("(3 carried)");
    const result = attack(s, me, target(), NOW, { style: "shoot" });
    expect(result.events.find(e => e.type === "attack")?.data).toMatchObject({ weapon: id, style: "shoot", type: "ballistic" });
    for (const kind of AMMO_IDS) expect(s.countOf(me.id, kind)).toBe(kind === ammo ? 2 : 3);
    expect(gun.weapon!.damage).not.toBe(tpl.weapon!.damage);
    expect(FIREARMS[id]).toEqual(original);
  });

  it("keeps all guns and their ammunition discoverable and sold by fresh traders", () => {
    const { s } = setup();
    const finds = findsOf(s.area);
    const trader = s.spawn("scavenger", { area: s.area.id }, NOW);
    const wares = trader.attrs!.sells as string[];
    expect(new Set(wares).size).toBe(wares.length);
    for (const id of FIREARM_IDS) expect(finds.hard).toContain(id);
    for (const id of AMMO_IDS) expect(finds.medium).toContain(id);
    for (const id of FIREARM_STOCK) expect(wares).toContain(id);
    for (const ammo of Object.values(AMMUNITION)) {
      expect(ammo.attrs!.tags).toContain("ammo");
      expect(ammo.attrs!.tags).not.toContain("currency");
    }
  });

  it("updates saved traders once, preserves stock, and buys a named gun and matching ammo", () => {
    const { s, me, text } = setup();
    const trader = s.spawn("scavenger", { area: s.area.id }, NOW);
    trader.attrs = { sells: ["rope", "glock_19"], stock: { rope: 0, glock_19: 1 }, stockAt: NOW,
      tackleStockV1: true, packStockV1: true, pantryStockV1: true, refreshmentStockV1: true, beerSelectionV1: true, expeditionStockV1: true, fieldStockV1: true, fieldStockV2: true, hygieneStockV1: true, usefulStockV1: true, preservationStockV1: true, quietStockV1: true, instrumentStockV1: true, everydayStockV1: true, homesteadStockV1: true, homesteadStockV2: true, apothecaryStockV1: true, orchardStockV1: true, reedbankStockV1: true, outfittingStockV1: true, workshopStockV1: true, workshopStockV2: true, energyRefreshmentStockV1: true, energySnackStockV1: true, constructionStockV1: true, opticStockV1: true, opticStockV2: true, timepieceStockV1: true };
    restock(s, trader, NOW); restock(s, trader, NOW);
    expect(trader.attrs.sells).toEqual([...new Set(["rope", "glock_19", ...FIREARM_STOCK])]);
    expect(trader.attrs.stock).toEqual({ rope: 0, glock_19: 1 });
    s.give(me, "dollars", NOW, 2000);
    expect(text("buy glock 19 with cash")).toContain("You buy");
    expect(s.countOf(me.id, "glock_19")).toBe(1);
    restock(s, trader, NOW);
    expect(stockOf(s, trader, "glock_19")).toBe(0);
    for (const id of Object.keys(AMMUNITION)) {
      expect(text(`buy ${TEMPLATES[id]!.keywords[0]} with cash`)).toContain("You buy");
      expect(s.countOf(me.id, id)).toBe(1);
    }
  });

  it("draws ammunition from a worn bandolier and preserves the old pistol", () => {
    const { s, me, text, target } = setup();
    s.give(me, "pistol", NOW); s.give(me, "bandolier", NOW);
    s.give(me, "ammo_9mm", NOW, 3);
    text("wear bandolier"); text("put 9mm rounds in bandolier"); text("wield pistol");
    const rounds = s.held(me.id).find(e => e.template === "ammo_9mm")!;
    expect(rounds.loc.in).not.toBe(me.id);
    expect(text("inspect pistol")).toContain("(3 carried)");
    attack(s, me, target(), NOW, { style: "shoot" });
    expect(rounds.item!.qty).toBe(2);
    expect(TEMPLATES.ammo_9mm!.attrs!.tags).toContain("currency");
  });

  it.each([
    ["12 gauge shells", "ammo_12g"], ["5.56 rounds", "ammo_556"],
    ["22 lr rounds", "ammo_22lr"], [".308 rounds", "ammo_308"],
    ["380 acp rounds", "ammo_380"], ["38 special rounds", "ammo_38special"],
    ["10mm rounds", "ammo_10mm"], ["44 magnum rounds", "ammo_44mag"],
    ["20 gauge shells", "ammo_20g"], ["30-06 rounds", "ammo_3006"],
    ["7.62x39 rounds", "ammo_76239"],
  ])("understands '%s' as ammunition rather than a quantity or duplicate selector", (query, id) => {
    const { s, me, text } = setup();
    s.spawn("scavenger", { area: s.area.id }, NOW);
    s.give(me, "dollars", NOW, 1000);
    expect(text(`buy ${query} with cash`)).toContain("You buy");
    expect(s.countOf(me.id, id!)).toBe(1);
    expect(text(`inspect ${query}`)).toContain(TEMPLATES[id!]!.desc);
    expect(text(`drop ${query}`)).toContain("You drop");
    expect(s.countOf(me.id, id!)).toBe(0);
    expect(text(`buy 2 ${query} with cash`)).toContain("You buy 2 x");
    expect(s.countOf(me.id, id!)).toBe(2);
  });

  it("uses modest blunt damage when ammunition is missing or a gun is used to bash", () => {
    function strike(style: "shoot" | "bash", supply: boolean) {
      const { s, me, target } = setup();
      const gun = s.give(me, "ruger_american", NOW);
      me.equipment!.weapon = gun.id;
      if (supply) s.give(me, "ammo_308", NOW, 3);
      s.give(me, "ammo_9mm", NOW, 7);
      const out = attack(s, me, target(), NOW, { style });
      return { data: out.events.find(e => e.type === "attack")!.data!, s, me, out };
    }
    const empty = strike("shoot", false), bash = strike("bash", true), shot = strike("shoot", true);
    expect(empty.data).toMatchObject({ style: "bash", type: "blunt" });
    expect(empty.data.dmg).toBe(bash.data.dmg);
    expect(empty.data.dmg).toBeLessThan(shot.data.dmg as number);
    expect(empty.s.countOf(empty.me.id, "ammo_9mm")).toBe(7);
    expect(bash.s.countOf(bash.me.id, "ammo_308")).toBe(3);
    expect(empty.out.messages.some(m => m.text.includes("Click"))).toBe(true);
  });
});
