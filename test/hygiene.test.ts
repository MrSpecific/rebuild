import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { AreaState } from "../src/engine/state";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { advanceEntity } from "../src/engine/sim";
import { advanceBleeding } from "../src/engine/bleeding";
import { Out } from "../src/engine/state";
import { advanceHygiene, changeHygiene, hairWords, hygieneOf, hygieneHealing } from "../src/engine/hygiene";
import { washingWater } from "../src/engine/hygiene-actions";
import { addStatus, advanceStatuses, hasStatus, statusView } from "../src/engine/statuses";
import { friendOverview } from "../src/engine/friend-overview";
import { doSearch } from "../src/engine/scavenge";
import { restock } from "../src/engine/economy";
import { HYGIENE_STOCK } from "../src/engine/field-gear";
import { getArea } from "../src/world/world";
import { attack } from "../src/engine/combat";
import { scripted } from "../src/engine/rng";
import type { AreaDef } from "../src/engine/types";

const NOW = 1000 * HOUR + 12 * HOUR;
function setup(extra: Partial<AreaDef> = {}) {
  const s = new AreaState({ id: "test", name: "Test", region: "r", desc: "A quiet yard.", outdoor: true, tags: ["lit"], exits: [],
    bathing: { name: "the wash tubs", keywords: ["tubs", "water"], clean: true }, ...extra },
    withConfig({ minds: { enabled: false }, idle: { afterMinutes: 120 }, combat: { clotBaseChance: 0, clotHealthBonus: 0, clotFedBonus: 0, clotHydratedBonus: 0, clotWellFedBonus: 0 } }), scripted([20, 6, 20]));
  initArea(s, NOW); const me = newPlayer(s, "Ana", NOW); login(s, me.id, NOW);
  for (const i of s.contents(me.id)) s.remove(i.id);
  me.equipment = {}; let calls = 0;
  const run = (line: string, realNow = NOW + calls++ * 20_000) => handle(s, me.id, line, { now: NOW, realNow });
  const text = (line: string, realNow?: number) => run(line, realNow).messages.map(m => m.text).join("\n");
  return { s, me, run, text };
}

describe("persistent player hygiene", () => {
  it("reads old saves without mutation, bounds buildup, and survives save/load and transfers", () => {
    const { s, me } = setup(); const before = JSON.stringify(me);
    expect(hygieneOf(me)).toEqual({ dirt: 0, blood: 0, hairMm: 80 });
    friendOverview(s, me, NOW); expect(JSON.stringify(me)).toBe(before);
    changeHygiene(s, me, 200, 180); expect(me.hygiene).toMatchObject({ dirt: 100, blood: 100 });
    const saved = JSON.parse(JSON.stringify(s.extract(me.id))); s.receive(saved);
    expect(s.get(me.id)!.hygiene).toEqual(me.hygiene);
  });

  it("accrues dirt from active time and searches, but invalid resource requests do not dirty a player", () => {
    const { s, me } = setup(); advanceHygiene(s, me, 2);
    expect(hygieneOf(me).dirt).toBe(4); expect(hygieneOf(me).hairMm).toBeCloseTo(80.04);
    doSearch(s, me, {}, NOW); expect(hygieneOf(me).dirt).toBe(9);
    doSearch(s, me, { careful: true }, NOW); expect(hygieneOf(me).dirt).toBe(19);
    doSearch(s, me, { target: { kind: "resource", id: "unobtainium" } }, NOW); expect(hygieneOf(me).dirt).toBe(19);
  });

  it("freezes dirt, blood and hair offline and limits buildup to the active portion of idle time", () => {
    const { s, me } = setup(); changeHygiene(s, me, 20, 30);
    me.player!.online = false; const before = structuredClone(me.hygiene);
    advanceEntity(s, me, NOW + 24 * HOUR, new Out()); expect(me.hygiene).toEqual(before);
    me.player!.online = true; me.updatedAt = NOW; me.player!.activeAt = NOW;
    advanceEntity(s, me, NOW + 10 * HOUR, new Out()); expect(me.hygiene!.dirt).toBe(24);
  });

  it("shows grime and blood in statuses, self inspection and friend overviews", () => {
    const { s, me, text } = setup(); changeHygiene(s, me, 80, 60);
    expect(statusView(s, me, NOW)).toEqual(expect.arrayContaining([expect.objectContaining({ id: "dirty", name: "grimy" }), expect.objectContaining({ id: "bloody" })]));
    expect(text("inspect self")).toContain("heavily bloodstained");
    expect(friendOverview(s, me, NOW).appearance).toContain("thick with grime");
    expect(hygieneHealing(me)).toBe(0.75);
  });

  it("actually reduces natural healing when heavily grimy", () => {
    const clean = setup(), dirty = setup();
    for (const x of [clean, dirty]) { x.me.stats!.hp = 5; x.me.needs!.hunger = x.me.needs!.thirst = 0; }
    changeHygiene(dirty.s, dirty.me, 80);
    advanceEntity(clean.s, clean.me, NOW + HOUR, new Out()); advanceEntity(dirty.s, dirty.me, NOW + HOUR, new Out());
    const hp = (x: typeof clean) => x.me.stats!.hp + (x.me.stats!.hpCarry ?? 0) - 5;
    expect(hp(dirty)).toBeCloseTo(hp(clean) * 0.75);
  });

  it("leaves blood from edged combat and subsequent wound loss without rerolling or duplicating elapsed time", () => {
    const { s, me } = setup(); const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    me.player!.pvp = other.player!.pvp = true;
    me.equipment!.weapon = s.give(me, "knife", NOW).id;
    attack(s, me, other, NOW, { style: "slash" });
    expect(hygieneOf(other).blood).toBeGreaterThan(0); expect(hygieneOf(me).blood).toBeGreaterThan(0);
    other.conditions!.bleeding = { since: NOW, until: NOW + 10 * MINUTE, perMinute: 1 };
    advanceBleeding(s, other, NOW, NOW + MINUTE, new Out()); const blood = hygieneOf(other).blood;
    advanceBleeding(s, other, NOW, NOW + MINUTE, new Out()); expect(hygieneOf(other).blood).toBe(blood);
  });
});

describe("washing, bathing and swimming", () => {
  it("quick washing removes some dirt and blood; soap makes it thorough and consumes exactly one portion", () => {
    const { s, me, text } = setup(); changeHygiene(s, me, 90, 90);
    text("wash hands"); expect(hygieneOf(me)).toMatchObject({ dirt: 55, blood: 35 });
    s.give(me, "washing_soap", NOW, 3); text("wash");
    expect(hygieneOf(me)).toMatchObject({ dirt: 0, blood: 0 }); expect(s.countOf(me.id, "washing_soap")).toBe(2);
    expect(hasStatus(me, "refreshed", NOW)).toBe(true);
  });

  it("does not cure bleeding, and an untreated wound stains the player again", () => {
    const { s, me, text } = setup(); changeHygiene(s, me, 40, 50);
    me.conditions!.bleeding = { since: NOW, until: NOW + 10 * MINUTE, perMinute: 1 };
    expect(text("wash")).toContain("still bleeding"); expect(me.conditions!.bleeding).toBeDefined();
    expect(hygieneOf(me).blood).toBe(0);
    advanceBleeding(s, me, NOW, NOW + MINUTE, new Out()); expect(hygieneOf(me).blood).toBeGreaterThan(0);
  });

  it("gives baths and swims distinct energy costs and applies wetness and cold exposure", () => {
    const bath = setup(); changeHygiene(bath.s, bath.me, 90, 90); bath.text("bathe");
    expect(hygieneOf(bath.me)).toMatchObject({ dirt: 20, blood: 0 }); expect(bath.me.needs!.energy).toBe(96);
    expect(hasStatus(bath.me, "wet", NOW)).toBe(true); expect(hasStatus(bath.me, "chilled", NOW)).toBe(false);
    const swim = setup({ bathing: { name: "the sheltered steps", keywords: ["steps"], swim: true, cold: true } });
    expect(swim.text("swim")).toContain("climb back out"); expect(swim.me.needs!.energy).toBe(88);
    expect(hasStatus(swim.me, "chilled", NOW)).toBe(true); expect(friendOverview(swim.s, swim.me, NOW).appearance).toContain("soaked");
  });

  it("allows water scenery for a quick wash but never treats a fountain, rapid or view as a swimming route", () => {
    const { s, me, text } = setup({ bathing: undefined, scenery: [{ name: "the fountain", keywords: ["fountain"], desc: "Water fills the stone basin." }] });
    changeHygiene(s, me, 60, 60); expect(text("wash in the fountain")).toContain("wash at");
    expect(text("swim in the fountain")).toContain("isn't a suitable swimming spot");
    expect(text("bathe in the fountain")).toContain("no suitable place");
    s.area.scenery![0]!.desc = "A dry fountain full of leaves.";
    const before = structuredClone(me.hygiene); expect(text("wash fountain")).toContain("dry"); expect(me.hygiene).toEqual(before);
  });

  it("rejects storms, bleeding, exhaustion and overburdening without consuming soap or changing the player", () => {
    const { s, me, text } = setup({ bathing: { name: "steps", keywords: ["steps"], swim: true } }); s.give(me, "washing_soap", NOW, 2);
    s.weather = { condition: "storm", tempC: 18, windKph: 60, source: "test" };
    expect(text("swim")).toContain("unsafe"); s.weather = undefined;
    me.conditions!.bleeding = { since: NOW, until: NOW + HOUR, perMinute: 1 }; expect(text("swim")).toContain("Tend your bleeding"); delete me.conditions!.bleeding;
    me.needs!.energy = 24; expect(text("swim")).toContain("at least 25"); me.needs!.energy = 100;
    const heavy = s.give(me, "knife", NOW); heavy.item!.weight = 10_000; expect(text("swim")).toContain("Put down some weight"); s.remove(heavy.id);
    expect(me.needs!.energy).toBe(100); expect(s.countOf(me.id, "washing_soap")).toBe(2); expect(me.hygiene).toBeUndefined();
  });

  it("checks access and action state, and throttles repeated self-care without consuming extra resources", () => {
    const { s, me, text } = setup(); s.give(me, "washing_soap", NOW, 3);
    me.conditions!.bound = true; expect(text("bathe", NOW)).toContain("hands free"); delete me.conditions!.bound;
    me.conditions!.resting = "sleep"; expect(text("bathe", NOW)).toContain("awake"); delete me.conditions!.resting;
    me.attrs!.searching = { until: NOW + HOUR }; expect(text("bathe", NOW)).toContain("searching"); delete me.attrs!.searching;
    text("bathe", NOW); const energy = me.needs!.energy;
    expect(text("wash", NOW + 1)).toContain("moment"); expect(s.countOf(me.id, "washing_soap")).toBe(2); expect(me.needs!.energy).toBe(energy);
  });

  it("dries with carried cloth, warms at a fire, or dries naturally over time", () => {
    const { s, me, text } = setup({ bathing: { name: "steps", keywords: ["steps"], swim: true, cold: true } });
    text("bathe"); expect(text("dry off")).toContain("towel or rag");
    s.give(me, "bath_towel", NOW); text("dry off"); expect(hasStatus(me, "wet", NOW)).toBe(false); expect(hasStatus(me, "chilled", NOW)).toBe(true);
    s.area.tags!.push("fire"); text("warm up"); expect(hasStatus(me, "chilled", NOW)).toBe(false);
    addStatus(s, me, "wet", NOW, new Out()); advanceStatuses(s, me, NOW, NOW + 31 * MINUTE, new Out()); expect(hasStatus(me, "wet", NOW + 31 * MINUTE)).toBe(false);
  });

  it("uses authored facilities in the actual world and leaves unrelated washing actions alone", () => {
    const pump = setup(structuredClone(getArea("pump_yard")!)), river = setup(structuredClone(getArea("river_landing")!));
    expect(washingWater(pump.s)?.bath).toBe(true); expect(pump.text("bathe")).toContain("communal wash tubs");
    expect(washingWater(river.s)?.swim).toBe(true); expect(river.text("go for a swim")).toContain("sheltered bathing steps");
    const dishes = setup({ scenery: [{ name: "the dishes", keywords: ["dishes"], desc: "A stack of dishes.", actions: [{ verbs: ["wash"], label: "Wash dishes", text: "You wash the dishes for the kitchen." }] }] });
    expect(dishes.text("wash dishes")).toContain("for the kitchen");
  });
});

describe("grooming and supplies", () => {
  it("needs accessible tools, persists haircuts, and cannot grow hair by trimming", () => {
    const { s, me, text } = setup(); expect(text("cut hair")).toContain("need grooming");
    const bag = s.spawn("backpack", { area: s.area.id }, NOW); s.spawn("grooming_shears", { in: bag.id }, NOW);
    expect(text("cut hair")).toContain("need grooming"); bag.loc = { in: me.id };
    expect(text("cut hair")).toContain("short hair"); expect(hygieneOf(me).hairMm).toBe(30);
    expect(text("cut hair")).toContain("already that short");
    text("cut hair cropped"); expect(hygieneOf(me).hairMm).toBe(8);
    expect(text("shave head")).toContain("need a grooming razor"); s.give(me, "grooming_razor", NOW); text("shave head");
    expect(hairWords(me)).toBe("a shaved head"); advanceHygiene(s, me, 200); expect(hairWords(me)).toBe("closely cropped hair");
  });

  it("adds supplies to saved starter and nonstarter shops once, preserving existing wares", () => {
    for (const starter of [false, true]) {
      const { s } = setup({ starter }); const trader = s.spawn("scavenger", { area: s.area.id }, NOW);
      trader.attrs = { sells: ["rag"], fieldStockV1: true, starterStockV1: true };
      restock(s, trader, NOW); restock(s, trader, NOW);
      const wares = trader.attrs.sells as string[];
      for (const id of [...HYGIENE_STOCK, "rag"]) expect(wares.filter(v => v === id)).toHaveLength(1);
    }
  });
});
