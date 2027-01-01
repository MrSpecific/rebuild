import { expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { BONES_NAME, repairBonesWeight } from "../src/engine/corpse-weights";
import { ITEM_WEIGHT_VERSION, rebalanceItemWeight } from "../src/engine/item-weights";
import { advanceEntity, makeCorpse } from "../src/engine/sim";
import { AreaState, Out } from "../src/engine/state";

const NOW = 1000 * HOUR;
function setup(weight = 70) {
  const s = new AreaState({ id: "yard", name: "Yard", desc: "Grass.", region: "test", outdoor: true, exits: [] },
    withConfig({ decay: { corpseFreshHours: 2, corpseRottingHours: 4, corpseBonesHours: 100 } }));
  const dead = s.spawn("raider", { area: s.area.id }, NOW);
  dead.attrs = { ...dead.attrs, weight };
  const body = makeCorpse(s, dead, NOW);
  return { s, body, age: (hours: number) => advanceEntity(s, body, NOW + hours * HOUR, new Out()) };
}

it.each([2, 70, 350])("reduces a %s-weight body only when it becomes bones", weight => {
  const { s, body, age } = setup(weight);
  age(1);
  expect(body.item!.weight).toBe(weight);
  age(3);
  expect(body.name).toContain("rotting");
  expect(body.item!.weight).toBe(weight);
  const gear = structuredClone(s.tree(body.id).slice(1));
  age(6);
  expect(body.name).toBe(BONES_NAME);
  expect(body.item!.weight).toBeCloseTo(weight * 0.1);
  expect(s.tree(body.id).slice(1)).toEqual(gear);
  age(7);
  expect(body.item!.weight).toBeCloseTo(weight * 0.1);
  expect(rebalanceItemWeight(body)).toBe(false);
});

it.each([undefined, ITEM_WEIGHT_VERSION])("repairs old bone piles at weight revision %s once, including carried gear", version => {
  const { s, body } = setup(70.4);
  body.name = BONES_NAME;
  body.item!.weightVersion = version;
  const bag = s.give(body, "backpack", NOW);
  const knife = s.give(bag, "knife", NOW);
  const gearWeight = s.carried(body.id), gear = structuredClone(s.tree(body.id).slice(1));
  const loaded = JSON.parse(JSON.stringify(s.tree(body.id)));
  const destination = new AreaState(s.area, s.config);
  const bones = destination.receive(loaded)!;
  expect(bones.item!.weight).toBe(7.04);
  expect(destination.tree(bones.id).slice(1)).toEqual(gear);
  expect(destination.carried(bones.id) + bones.item!.weight).toBeCloseTo(gearWeight + 7.04);
  expect(destination.get(knife.id)!.loc.in).toBe(bag.id);
  expect(repairBonesWeight(bones)).toBe(false);
  expect(rebalanceItemWeight(bones)).toBe(false);
  const again = new AreaState(s.area, s.config);
  again.receive(JSON.parse(JSON.stringify(destination.tree(bones.id))));
  expect(again.get(bones.id)!.item!.weight).toBe(7.04);
});

it("corrects already-saved 56-weight bones on the next simulation step", () => {
  const { body, age } = setup(56);
  body.name = BONES_NAME;
  body.item!.weightVersion = ITEM_WEIGHT_VERSION;
  age(6);
  expect(body.item!.weight).toBe(5.6);
  age(7);
  expect(body.item!.weight).toBe(5.6);
});

it("waits for temperature-adjusted decay before reducing the mass", () => {
  const { s, body, age } = setup();
  s.weather = { condition: "snow", tempC: -5, windKph: 0, source: "test" };
  age(6);
  expect(body.name).not.toBe(BONES_NAME);
  expect(body.item!.weight).toBe(70);
  s.weather.tempC = 18;
  age(12);
  expect(body.name).toBe(BONES_NAME);
  expect(body.item!.weight).toBe(7);
});

it("leaves ordinary bone items and unrelated decay alone", () => {
  const { s } = setup();
  const bone = s.spawn("bone", { area: s.area.id }, NOW);
  bone.name = BONES_NAME;
  bone.decay = { startedAt: NOW, stages: [{ name: BONES_NAME, desc: "Some bones.", hours: 20 }] };
  const before = structuredClone(bone);
  expect(repairBonesWeight(bone)).toBe(false);
  expect(bone).toEqual(before);
});
