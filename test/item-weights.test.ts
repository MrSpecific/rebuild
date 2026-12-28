import { describe, expect, it } from "vitest";
import { withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { AMMO_IDS } from "../src/engine/firearms";
import { ITEM_WEIGHT_VERSION, rebalanceItemWeight } from "../src/engine/item-weights";
import { setCanteen } from "../src/engine/gear-uses";
import { consumePortions } from "../src/engine/portions";
import { plain } from "../src/engine/markup";
import { AreaState } from "../src/engine/state";
import "../src/world/world";

const NOW = 1_000_000;
const CASES = [
  ["field_arrow", 0.03, 0.024, 0.006],
  ["field_bolt", 0.025, 0.02, 0.005],
  ["pdx_arrow", 0.05, 0.04, 0.01],
  ["pdx_bolt", 0.05, 0.04, 0.01],
  ["pdx_steel_shot", 0.05, 0.04, 0.01],
  ["ammo_12g", 0.04, 0.032, 0.008],
  ["ammo_22lr", 0.01, 0.008, 0.002],
  ["ammo_308", 0.03, 0.024, 0.006],
  ["ammo_9mm", 0, 0, 0],
  ["wood_shaft", 0.03, 0.015, 0.0075],
  ["arrowhead", 0.01, 0.005, 0.0025],
  ["nails", 0.3, 0.15, 0.075],
  ["paracord", 0.3, 0.15, 0.075],
  ["fabric_patch", 0.1, 0.05, 0.025],
  ["battery_cells", 0.15, 0.075, 0.0375],
  ["radio_battery", 0.25, 0.2, 0.1],
] as const;

function setup() {
  const s = new AreaState({ id: "weight_test", region: "r", name: "Shop", desc: "A shop.", outdoor: false, safe: true, exits: [] }, withConfig({ minds: { enabled: false } }));
  initArea(s, NOW);
  const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const item of s.contents(me.id)) s.remove(item.id);
  me.equipment = {};
  const run = (cmd: string) => handle(s, me.id, cmd, { now: NOW, realNow: NOW }).messages.map(m => plain(m.text)).join("\n");
  return { s, me, run };
}

describe("stockpile weight revision", () => {
  it.each(CASES)("%s has the same weight fresh or migrated from either older revision", (id, original, previous, current) => {
    expect(TEMPLATES[id]!.item!.weight).toBe(current);
    for (const [version, weight] of [[undefined, original], [1, previous]] as const) {
      const item = structuredClone(TEMPLATES[id]!);
      item.item = { ...item.item!, weight, weightVersion: version };
      const before = structuredClone(item);
      expect(rebalanceItemWeight(item)).toBe(true);
      expect(item).toEqual({ ...before, item: { ...before.item, weight: current, weightVersion: ITEM_WEIGHT_VERSION } });
      const once = JSON.stringify(item);
      expect(rebalanceItemWeight(item)).toBe(false);
      expect(JSON.stringify(item)).toBe(once);
    }
  });

  it("covers every ammo family, including regional and newly added cartridges", () => {
    const ids = [...AMMO_IDS, "field_arrow", "field_bolt", "pdx_arrow", "pdx_bolt", "pdx_steel_shot"];
    for (const id of ids) {
      const item = structuredClone(TEMPLATES[id]!);
      item.item = { ...item.item!, weight: 0.04, weightVersion: 1, qty: 200 };
      expect(rebalanceItemWeight(item)).toBe(true);
      expect(item.item.weight, id).toBe(0.01);
      expect(item.item.qty).toBe(200);
    }
  });

  it("preserves equipment, solid food, medicine and bulk-material weights", () => {
    for (const [id, weight] of [["backpack", 0.8], ["pipe", 2.4], ["canned_food", 0.5], ["bandage", 0.05], ["metal_plate", 0.48]] as const) {
      const item = structuredClone(TEMPLATES[id]!);
      item.item = { ...item.item!, weight, weightVersion: 1 };
      const handling = item.weapon?.twoHanded;
      rebalanceItemWeight(item);
      expect(item.item.weight).toBe(weight);
      expect(item.weapon?.twoHanded).toBe(handling);
      expect(TEMPLATES[id]!.item!.weight).toBe(weight);
    }
    const water = structuredClone(TEMPLATES.canteen!);
    water.item = { ...water.item!, weight: 1.04, weightVersion: 1 };
    water.portions = { ...water.portions!, remaining: 2, emptyWeight: 0.24 };
    rebalanceItemWeight(water);
    expect(water.item.weight).toBe(0.84);
    expect(water.portions.remaining).toBe(2);
    expect(water.portions.emptyWeight).toBe(0.24);
  });

  it.each([["water_bottle", 0.8, 0.6], ["murky_water", 0.8, 0.6], ["canteen", 1.44, 1.14],
    ["fuel_can", 3.2, 2.4], ["oil_can", 0.4, 0.3], ["lighter_fluid", 0.12, 0.09]])("reduces %s contents by a quarter for new and saved items", (id, previous, current) => {
    const { s, me } = setup();
    expect(TEMPLATES[id]!.item!.weight).toBe(current);
    const item = s.give(me, id as string, NOW);
    const food = structuredClone(item.food), value = item.item!.value, empty = item.portions?.emptyWeight;
    item.item = { ...item.item!, weight: previous as number, weightVersion: 2 };
    s.add(item);
    expect(item.item.weight).toBe(current);
    expect(item.portions?.emptyWeight).toBe(empty);
    expect(item.item.value).toBe(value); expect(item.food).toEqual(food);
    const saved = JSON.stringify(item); s.add(item);
    expect(JSON.stringify(item)).toBe(saved);
  });

  it("uses the reduced liquid mass through drinking, emptying and refilling a canteen", () => {
    const { s, me } = setup();
    const canteen = s.give(me, "canteen", NOW);
    expect(canteen.item!.weight).toBe(1.14);
    consumePortions(s, canteen);
    expect(canteen.item!.weight).toBeCloseTo(0.84);
    consumePortions(s, canteen, 2);
    expect(canteen.item!.weight).toBe(0.24);
    setCanteen(s, canteen, 3, false);
    expect(canteen.item!.weight).toBe(1.14);
    expect(s.carried(me.id)).toBeCloseTo(1.14);
  });

  it("keeps old refilled bottles consistent with new ones across save transfers", () => {
    const { s, me, run } = setup();
    s.area.scenery = [{ name: "a cistern", keywords: ["cistern"], desc: "Clean water." }];
    const old = s.give(me, "empty_plastic_bottle", NOW), fresh = s.give(me, "empty_plastic_bottle", NOW);
    run(`fill #${old.id}`); run(`fill #${fresh.id}`);
    old.item = { ...old.item!, weight: 0.82, weightVersion: 2 };
    const dest = new AreaState(s.area, s.config);
    dest.receive(JSON.parse(JSON.stringify(s.extract(me.id))));
    expect(dest.get(old.id)!.item!.weight).toBe(0.62);
    expect(dest.get(fresh.id)!.item!.weight).toBe(0.62);
    consumePortions(dest, dest.get(old.id)!);
    expect(dest.get(old.id)!.item!.weight).toBe(0.02);
  });

  it.each(["lager", "red_wine", "bourbon", "brewed_coffee", "lamp_oil"])("reduces %s without shrinking its empty container or repeatedly scaling saves", id => {
    const { s, me } = setup();
    const item = s.give(me, id, NOW);
    item.item = { ...item.item!, weight: 1, weightVersion: 2 };
    const empty = item.portions?.emptyWeight ?? 0;
    s.add(item);
    expect(item.item.weight).toBeCloseTo(empty + (1 - empty) * 0.75, 4);
    if (item.portions) expect(item.portions.emptyWeight).toBe(empty);
    expect(rebalanceItemWeight(item)).toBe(false);
  });

  it("does not rescale fixed scenery, explicit current overrides, or future revisions", () => {
    const item = structuredClone(TEMPLATES.field_arrow!);
    item.fixed = true; item.item!.weight = 5; item.item!.weightVersion = 1;
    rebalanceItemWeight(item);
    expect(item.item!.weight).toBe(5);
    item.fixed = false; item.item!.weightVersion = ITEM_WEIGHT_VERSION + 1;
    expect(rebalanceItemWeight(item)).toBe(false);
    expect(item.item!.weight).toBe(5);
    const { s, me } = setup();
    const custom = s.spawn("field_arrow", { in: me.id }, NOW, { item: { weight: 0.123, qty: 5, value: 2 } });
    expect(custom.item!.weight).toBe(0.123);
    expect(rebalanceItemWeight(custom)).toBe(false);
  });

  it("migrates loaded stacks on transfer once, retaining quantity, value, and ownership", () => {
    const { s, me, run } = setup();
    const pack = s.give(me, "backpack", NOW);
    run(`wear #${pack.id}`);
    const arrows = s.spawn("pdx_arrow", { in: pack.id }, NOW);
    arrows.item = { ...arrows.item!, weight: 0.04, weightVersion: 1, qty: 100 };
    const price = arrows.item.value;
    const dest = new AreaState(s.area, s.config);
    const saved = dest.receive(JSON.parse(JSON.stringify(s.extract(me.id))))!;
    const migrated = dest.get(arrows.id)!;
    expect(migrated.item).toMatchObject({ qty: 100, weight: 0.01, value: price, weightVersion: ITEM_WEIGHT_VERSION });
    expect(migrated.loc.in).toBe(pack.id);
    expect(dest.carried(pack.id)).toBeCloseTo(1);
    expect(dest.carried(saved.id)).toBeCloseTo(1.8);
    const next = new AreaState(s.area, s.config);
    const again = next.receive(JSON.parse(JSON.stringify(dest.extract(saved.id))))!;
    expect(next.carried(again.id)).toBeCloseTo(1.8);
    expect(next.countOf(again.id, "pdx_arrow")).toBe(100);
  });

  it("uses the new weight for purchased ammunition and nested storage", () => {
    const { s, me, run } = setup();
    s.spawn("scavenger", { area: s.area.id }, NOW);
    s.give(me, "dollars", NOW, 1000);
    expect(run("buy 3 12 gauge shells with cash")).toContain("You buy");
    expect(s.countOf(me.id, "ammo_12g")).toBe(3);
    expect(s.carried(me.id)).toBeCloseTo(0.024);
    const bag = s.give(me, "belt_pouch", NOW);
    run(`wear #${bag.id}`);
    run(`put 12 gauge shells in #${bag.id}`);
    expect(s.carried(bag.id)).toBeCloseTo(0.024);
    expect(s.carried(me.id)).toBeCloseTo(bag.item!.weight + 0.024);
  });
});
