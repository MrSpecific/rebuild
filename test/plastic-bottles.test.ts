import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, login, newPlayer } from "../src/engine/engine";
import { setCanteen } from "../src/engine/gear-uses";
import { wareIcon } from "../src/engine/listing";
import { plain } from "../src/engine/markup";
import { consumeIngredients, ingredientCount, portionCount } from "../src/engine/portions";
import { scripted } from "../src/engine/rng";
import { applyQuality } from "../src/engine/quality";
import { stackKey, stackName } from "../src/engine/stacks";
import { AreaState } from "../src/engine/state";
import { hasStatus } from "../src/engine/statuses";
import type { AreaDef, Entity } from "../src/engine/types";
import { panelView } from "../src/engine/ui";
import { commandWords, pickerTargets, verbTargets } from "../src/engine/commands";

const NOW = 1000 * HOUR;
function setup(more: Partial<AreaDef> = {}) {
  const s = new AreaState({ id: "test", name: "Camp", desc: "", region: "r", outdoor: false, tags: ["lit"], exits: [], ...more }, withConfig(), scripted([20]));
  s.initialized = true; s.now = NOW;
  const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW);
  for (const i of s.contents(p.id)) s.remove(i.id);
  p.equipment = {};
  s.rng.next = () => 0.5;
  const give = (id: string, qty = 1) => s.give(p, id, NOW, qty);
  const run = (line: string) => handle(s, p.id, line, { now: NOW, realNow: NOW }).messages.map(m => plain(m.text)).join("\n");
  return { s, p, give, run };
}

describe("reusable plastic bottles", () => {
  it.each(["fill water bottles", "fill bottles", "refill water bottles", "fill all my water bottles from cistern"])("fills every empty bottle with local clean water: %s", line => {
    const { s, p, give, run } = setup({ scenery: [{ name: "a cistern", keywords: ["cistern"], desc: "Clean water." }] });
    const full = give("empty_plastic_bottle");
    run(`fill #${full.id}`);
    const untouched = structuredClone(full);
    const a = give("empty_plastic_bottle"), b = give("empty_plastic_bottle");
    const pack = give("backpack"); b.loc = { in: pack.id };
    const result = run(line);
    expect(result).toContain("2 of 2 empty bottles");
    expect(result).toContain("clean water");
    for (const bottle of [a, b]) {
      expect(s.get(bottle.id)).toBe(bottle);
      expect(bottle.template).toBe("water_bottle");
      expect(portionCount(bottle)).toBe(1);
      expect(bottle.attrs?.effects).toBeUndefined();
    }
    expect(full).toEqual(untouched);
    expect(s.held(p.id).filter(e => e.attrs?.plasticBottle)).toHaveLength(3);
    expect(run(line)).toContain("already full");
  });

  it("recognizes a singular water bottle even when an empty bottle no longer has water keywords", () => {
    const { give, run } = setup({ scenery: [{ name: "a cistern", keywords: ["cistern"], desc: "Clean water." }] });
    const full = give("empty_plastic_bottle"); run(`fill #${full.id}`);
    const empty = give("empty_plastic_bottle");
    expect(run("fill water bottle")).toContain("clean water");
    expect(portionCount(empty)).toBe(1);
  });

  it("stops a batch at the finite clean supply instead of switching to untreated water", () => {
    const { s, give, run } = setup({ tags: ["lit", "water"] });
    const barrel = s.spawn("rain_barrel", { area: s.area.id }, NOW, { attrs: { water: 1 } });
    const a = give("empty_plastic_bottle"), b = give("empty_plastic_bottle");
    const result = run("fill water bottles");
    expect(result).toContain("1 of 2 empty bottles");
    expect(result).toContain("dry");
    expect(barrel.attrs!.water).toBe(0);
    expect(a.template).toBe("water_bottle");
    expect(portionCount(b)).toBe(0);
  });

  it("explains missing containers, missing water and unknown targets without suggesting kill", () => {
    const { give, run } = setup();
    expect(run("fill")).toContain("Fill which container");
    expect(run("fill water bottles")).toContain("need an empty plastic bottle");
    expect(run("fill shoes")).toContain("don't have a refillable");
    const empty = give("empty_plastic_bottle");
    expect(run("fill water bottles")).toContain("no water");
    expect(run("fill water bottles from missing spring")).toContain("no water or drink by that name");
    expect(portionCount(empty)).toBe(0);
  });

  it("keeps untreated water risks when filling multiple bottles", () => {
    const { give, run } = setup({ tags: ["lit", "water"] });
    const a = give("empty_plastic_bottle"), b = give("empty_plastic_bottle");
    expect(run("fill water bottles")).toContain("untreated");
    for (const bottle of [a, b]) {
      expect(bottle.template).toBe("murky_water");
      expect(bottle.attrs?.effects).toBeDefined();
    }
  });

  it("doesn't fill bottles while incapacitated", () => {
    const { s, p, give, run } = setup();
    const barrel = s.spawn("rain_barrel", { area: s.area.id }, NOW, { attrs: { water: 2 } });
    const a = give("empty_plastic_bottle"), b = give("empty_plastic_bottle");
    p.conditions = { unconsciousUntil: NOW + HOUR };
    run("fill water bottles");
    expect(portionCount(a) + portionCount(b)).toBe(0);
    expect(barrel.attrs!.water).toBe(2);
  });

  it("completes fill with containers that can use the available water", () => {
    const { s, p, give, run } = setup();
    give("empty_plastic_bottle"); give("empty_plastic_bottle");
    const canteen = give("canteen"); setCanteen(s, canteen, 1, false);
    give("flashlight");
    expect(commandWords()).toContain("fill");
    expect(verbTargets().fill).toBe("fillable");
    expect(pickerTargets(s, p, NOW).fillable).toEqual([]);
    const barrel = s.spawn("rain_barrel", { area: s.area.id }, NOW, { attrs: { water: 4 } });
    const suggestions = pickerTargets(s, p, NOW).fillable!;
    expect(suggestions.some(o => o.fill === "water bottles")).toBe(true);
    expect(suggestions.some(o => o.fill.includes("canteen"))).toBe(true);
    expect(suggestions.some(o => o.fill.includes("flashlight"))).toBe(false);
    run("fill water bottles"); run("fill canteen");
    expect(barrel.attrs!.water).toBe(0);
    expect(pickerTargets(s, p, NOW).fillable).toEqual([]);
  });

  it.each([[0.74, 1], [0.75, 0], [0.99, 0]])("recovers a usable water bottle at roll %s", (roll, count) => {
    const { s, p, give, run } = setup();
    const water = give("water_bottle"); s.rng.next = () => roll;
    const drank = run(`drink #${water.id}`);
    expect(s.get(water.id)).toBeUndefined();
    expect(s.countOf(p.id, "empty_plastic_bottle")).toBe(count);
    if (count) {
      const empty = s.held(p.id)[0]!;
      expect(drank).toContain(`drop ${empty.name}`);
      expect(drank).not.toContain(empty.id);
      expect(empty.item!.weight).toBe(0.02);
      expect(run(`drop #${empty.id}`)).toContain("drop");
      expect(empty.loc.area).toBe(s.area.id);
    }
  });

  it("does not recover bottles from coffee cups or crafting with unopened water", () => {
    const { s, p, give, run } = setup();
    s.rng.next = () => 0;
    run(`drink #${give("brewed_coffee").id}`);
    give("water_bottle");
    expect(consumeIngredients(s, p, [{ id: "water_bottle", qty: 1 }])).toBe(true);
    expect(s.countOf(p.id, "empty_plastic_bottle")).toBe(0);
  });

  it("also recovers a bottle from murky water without removing its drinking risks", () => {
    const { s, p, give, run } = setup();
    s.rng.next = () => 0;
    run(`drink #${give("murky_water").id}`);
    expect(s.countOf(p.id, "empty_plastic_bottle")).toBe(1);
    expect(hasStatus(p, "poisoned", NOW)).toBe(true);
  });

  it("waits for the last serving before recovering packaging", () => {
    const { s, p, give, run } = setup();
    const water = give("water_bottle");
    water.portions = { total: 2, remaining: 2, emptyWeight: 0.02 };
    s.rng.next = () => 0;
    run(`drink #${water.id}`);
    expect(s.countOf(p.id, "empty_plastic_bottle")).toBe(0);
    run(`drink #${water.id}`);
    expect(s.countOf(p.id, "empty_plastic_bottle")).toBe(1);
  });

  it("uses the selected water source instead of a cleaner one nearby", () => {
    const { give, run } = setup({ scenery: [
      { name: "a cistern", keywords: ["cistern"], desc: "Clean water." },
      { name: "a river", keywords: ["river"], desc: "Muddy water." },
    ] });
    const bottle = give("empty_plastic_bottle");
    expect(run("fill bottle from river")).toContain("untreated");
    expect(bottle.template).toBe("murky_water");
  });

  it("fills from a clean source and reuses the same bottle without extra recovery rolls", () => {
    const { s, p, give, run } = setup({ scenery: [{ name: "a cistern", keywords: ["cistern"], desc: "Clean water." }] });
    const bottle = give("empty_plastic_bottle");
    for (let n = 0; n < 3; n++) {
      expect(run(`fill #${bottle.id} from cistern`)).toContain("clean water");
      expect(ingredientCount(s, p, "water_bottle")).toBe(1);
      expect(run(`drink #${bottle.id}`)).toContain("ready to refill");
      expect(bottle.template).toBe("empty_plastic_bottle");
      expect(bottle.food).toBeUndefined();
      expect(bottle.item!.weight).toBe(0.02);
      expect(s.held(p.id)).toHaveLength(1);
    }
  });

  it("requires a bottle, respects barrel quantities, and refuses to overwrite contents", () => {
    const { s, give, run } = setup();
    const barrel = s.spawn("rain_barrel", { area: s.area.id }, NOW, { attrs: { water: 1 } });
    expect(run("fill bottle")).toContain("need an empty plastic bottle");
    expect(barrel.attrs!.water).toBe(1);
    const bottle = give("empty_plastic_bottle");
    run("fill bottle from rain barrel");
    expect(barrel.attrs!.water).toBe(0);
    expect(bottle.template).toBe("water_bottle");
    const coffee = give("brewed_coffee");
    expect(run(`fill #${bottle.id} with #${coffee.id}`)).toContain("full already");
    expect(s.get(coffee.id)).toBeDefined();
    run(`drink #${bottle.id}`);
    expect(run("fill bottle from rain barrel")).toContain("dry");
    expect(portionCount(bottle)).toBe(0);
  });

  it("doesn't substitute local water for a missing or unsuitable drink", () => {
    const { s, p, give, run } = setup({ tags: ["lit", "water"] });
    const bottle = give("empty_plastic_bottle");
    expect(run("fill bottle with brewed coffee")).toContain("no water or drink by that name");
    expect(run("bottle brewed coffee")).toContain("don't have that drink");
    const food = give("trail_mix");
    expect(run(`fill bottle with #${food.id}`)).toContain("doesn't contain a drink");
    expect(s.get(food.id)).toBeDefined();
    expect(ingredientCount(s, p, "water_bottle")).toBe(0);
    expect(portionCount(bottle)).toBe(0);
  });

  it.each(["purify water", "boil water"])("retains a raw-water bottle through %s", treatment => {
    const { s, p, give, run } = setup({ tags: ["lit", "water", "fire"] });
    const bottle = give("empty_plastic_bottle");
    run("fill bottle");
    expect(bottle.template).toBe("murky_water");
    expect(bottle.attrs!.effects).toBeDefined();
    give("purification_tablets"); give("cooking_pot");
    run(treatment);
    expect(s.get(bottle.id)).toBe(bottle);
    expect(bottle.template).toBe("water_bottle");
    expect(bottle.attrs!.effects).toBeUndefined();
    expect(ingredientCount(s, p, "water_bottle")).toBe(1);
    run(`drink #${bottle.id}`);
    expect(bottle.template).toBe("empty_plastic_bottle");
  });

  it("preserves contamination until treated, including the last serving", () => {
    const { s, p, give, run } = setup({ tags: ["lit", "water"] });
    const bottle = give("empty_plastic_bottle"); run("fill bottle");
    s.rng.next = () => 0;
    run(`drink #${bottle.id}`);
    expect(hasStatus(p, "poisoned", NOW)).toBe(true);
    expect(hasStatus(p, "sick", NOW)).toBe(true);
    expect(bottle.attrs!.effects).toBeUndefined();
  });

  it.each(["brewed_coffee", "black_tea_cup", "herbal_tea_cup", "bottled_sweet_tea", "lager"])("stores one serving of %s with its effects and survives saving", id => {
    const { s, p, give, run } = setup();
    const bottle = give("empty_plastic_bottle"), source = give(id);
    const before = portionCount(source), food = structuredClone(source.food!);
    const effects = structuredClone(source.attrs?.effects);
    expect(run(`bottle #${source.id} in #${bottle.id}`)).toContain("one serving");
    expect(s.get(source.id) ? portionCount(source) : 0).toBe(before - 1);
    expect(bottle.food).toEqual(food);
    expect(bottle.attrs!.effects).toEqual(effects);
    const saved = JSON.parse(JSON.stringify(bottle)) as Entity;
    s.remove(bottle.id); s.add(saved);
    p.needs!.energy = 10; p.needs!.thirst = 80; p.stats!.hp = 10;
    const result = run(`drink #${saved.id}`);
    expect(result).toContain("plastic bottle");
    expect(p.needs!.thirst).toBe(80 - food.water);
    if (food.energy) expect(p.needs!.energy).toBe(10 + food.energy);
    if (food.healing) expect(p.stats!.hp).toBe(10 + food.healing);
    if (food.caffeine) expect(hasStatus(p, "caffeinated", NOW)).toBe(true);
    if (food.alcohol) expect(hasStatus(p, "tipsy", NOW)).toBe(true);
    if (id === "herbal_tea_cup") expect(hasStatus(p, "soothed", NOW)).toBe(true);
    expect(saved.template).toBe("empty_plastic_bottle");
    expect(s.countOf(p.id, "empty_plastic_bottle")).toBe(1);
  });

  it("brews with refilled water without consuming the reusable bottle", () => {
    const { s, p, give, run } = setup({ tags: ["lit", "fire"], scenery: [{ name: "a cistern", keywords: ["cistern"], desc: "Water." }] });
    const bottle = give("empty_plastic_bottle");
    give("ground_coffee"); run("fill bottle");
    expect(run("brew ground coffee")).toContain("two cups");
    expect(bottle.template).toBe("empty_plastic_bottle");
    expect(s.countOf(p.id, "brewed_coffee")).toBe(2);
    expect(run("fill bottle with brewed coffee")).toContain("one serving");
    expect(s.countOf(p.id, "brewed_coffee")).toBe(2); // One cup, one bottled serving.
    expect(bottle.food!.caffeine).toBe(true);
  });

  it("moves a canteen serving without losing contamination or treating the bottle as a canteen", () => {
    const { s, give, run } = setup();
    const bottle = give("empty_plastic_bottle"), canteen = give("canteen");
    setCanteen(s, canteen, 2, true);
    run("fill bottle with canteen");
    expect(portionCount(canteen)).toBe(1);
    expect(bottle.template).toBe("murky_water");
    expect(bottle.name).toContain("cloudy water");
    expect(bottle.attrs!.effects).toEqual(canteen.attrs!.effects);
  });

  it("preserves graded drinks without grouping bottles with cups or inflating value on each transfer", () => {
    const { give, run } = setup();
    const a = give("empty_plastic_bottle"), b = give("empty_plastic_bottle"), coffee = give("brewed_coffee");
    applyQuality(coffee, "superb", 20, "cooking");
    const food = structuredClone(coffee.food);
    run(`fill #${a.id} with #${coffee.id}`);
    expect(a.food).toEqual(food);
    expect(stackName(a)).toBe("a plastic bottle of brewed coffee");
    expect(stackKey(a)).not.toBe(stackKey(coffee));
    const value = a.item!.value + b.item!.value;
    const weight = a.item!.weight + b.item!.weight;
    for (const [from, to] of [[a, b], [b, a], [a, b]]) {
      run(`fill #${to!.id} with #${from!.id}`);
      expect(to!.food).toEqual(food);
      expect(to!.quality!.tier).toBe("superb");
      expect(from!.template).toBe("empty_plastic_bottle");
      expect(a.item!.value + b.item!.value).toBeCloseTo(value);
      expect(a.item!.weight + b.item!.weight).toBeCloseTo(weight);
    }
  });

  it("shows a bottle icon and fill action while empty, and permits normal dropping", () => {
    const { s, p, give, run } = setup();
    const bottle = give("empty_plastic_bottle");
    expect(wareIcon(bottle.template, bottle)).toBe("bottle");
    const panel = panelView(s, p, NOW);
    expect(JSON.stringify(panel.items)).toContain(`fill #${bottle.id}`);
    expect(run(`drink #${bottle.id}`)).toContain("empty");
    run(`drop #${bottle.id}`);
    expect(bottle.loc.area).toBe(s.area.id);
  });
});
