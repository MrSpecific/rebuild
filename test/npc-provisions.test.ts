import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { hasFire } from "../src/engine/commands";
import { handle, login, newPlayer } from "../src/engine/engine";
import { createCampfire } from "../src/engine/fire";
import { fishingPressure } from "../src/engine/fishing";
import { ensureMind, setGoal, think } from "../src/engine/minds";
import { npcFoodPlan } from "../src/engine/npc-provisions";
import { portionCount } from "../src/engine/portions";
import { scripted } from "../src/engine/rng";
import { left } from "../src/engine/scavenge";
import { AreaState } from "../src/engine/state";
import type { AreaDef } from "../src/engine/types";
import { getArea } from "../src/world/world";

const NOW = 1000 * HOUR;
function setup(over: Partial<AreaDef> = {}, imposed = true) {
  const s = new AreaState({ id: "test", name: "Camp", region: "r", outdoor: true, tags: ["lit"], desc: "", exits: [],
    finds: { easy: [], medium: [], hard: [], resources: {} }, ...over }, withConfig({ minds: { hungerPerHour: 0 } }), scripted([20]));
  s.now = NOW; s.initialized = true;
  const n = s.spawn("survivor", { area: s.area.id }, NOW);
  for (const e of s.held(n.id)) s.remove(e.id);
  n.equipment = {}; n.skills = {}; n.stats!.wits = 10;
  ensureMind(s, n, NOW).hunger = 95;
  if (imposed) setGoal(s, n, "eat", NOW, { hours: 24, by: "admin" });
  let now = NOW;
  const step = (minutes = 10) => { now += minutes * MINUTE; s.now = now; return think(s, n, now, now); };
  return { s, n, step, give: (id: string, qty = 1) => s.give(n, id, now, qty), now: () => now };
}

describe("NPC food routines", () => {
  it("chooses cooking naturally, consumes real raw ingredients, then eats the cooked meal", () => {
    const { s, n, give, step } = setup({ tags: ["lit", "fire"] }, false);
    const meat = give("raw_meat");
    const first = step();
    expect(n.npc!.mind!.goal?.kind).toBe("eat");
    expect(first.events.some(e => e.type === "eat")).toBe(false);
    expect(s.get(meat.id)).toBeDefined();
    expect(s.countOf(n.id, "cooked_meat")).toBe(0);
    const cooked = step();
    expect(s.get(meat.id)).toBeUndefined();
    expect(s.countOf(n.id, "cooked_meat")).toBe(1);
    expect(cooked.events.some(e => e.type === "craft")).toBe(true);
    const eaten = step();
    expect(eaten.events.some(e => e.type === "eat" && /roast meat/.test(e.text ?? ""))).toBe(true);
    expect(n.npc!.mind!.hunger).toBe(35);
    expect(s.countOf(n.id, "cooked_meat")).toBe(0);
  });

  it("prefers ready food in a carried bag and doesn't treat a beverage as a meal", () => {
    const { s, n, give, step } = setup();
    const water = give("water_bottle"), meat = give("raw_meat"), beans = give("canned_food"), bag = give("backpack");
    beans.loc = { in: bag.id };
    const servings = portionCount(beans), nutrition = beans.food!.nutrition;
    step();
    expect(s.get(water.id)).toBeDefined(); expect(s.get(meat.id)).toBeDefined();
    expect(s.get(beans.id) ? portionCount(beans) : 0).toBe(servings - 1);
    expect(n.npc!.mind!.hunger).toBe(95 - nutrition);
  });

  it("doesn't eat raw or poisonous food when cooking is unavailable", () => {
    const { s, n, give, step } = setup({ outdoor: false });
    const meat = give("raw_meat"), water = give("water_bottle"), bad = give("pale_mushrooms");
    for (let i = 0; i < 5; i++) expect(step().events.some(e => e.type === "eat")).toBe(false);
    expect(s.get(meat.id)).toBeDefined(); expect(s.get(water.id)).toBeDefined(); expect(s.get(bad.id)).toBeDefined();
    expect(n.npc!.mind!.hunger).toBe(95);
    expect(hasFire(s)).toBe(false);
  });

  it("gathers shared firewood, builds one usable fire, then cooks and eats", () => {
    const { s, n, give, step, now } = setup({ finds: { easy: [], medium: [], hard: [], resources: { wood: ["firewood"] } } });
    give("raw_meat");
    const events = [];
    for (let i = 0; i < 8; i++) events.push(...step().events);
    expect(events.filter(e => e.type === "craft")).toHaveLength(2);
    expect(events.some(e => e.type === "eat")).toBe(true);
    expect(s.countOf(n.id, "firewood")).toBe(0);
    expect(left(s, "res:wood", now())).toBeLessThan(4);
    const fires = s.here().filter(e => e.template === "campfire");
    expect(fires).toHaveLength(1); expect(fires[0]!.decay?.stages[0]?.hours).toBe(s.config.cooking.campfireHours);
    expect(hasFire(s)).toBe(true);
  });

  it("uses carried fuel without creating extra wood or duplicate fires", () => {
    const { s, n, give, step } = setup();
    give("raw_meat"); give("firewood"); give("plank");
    step();
    expect(s.countOf(n.id, "firewood") + s.countOf(n.id, "plank")).toBe(0);
    expect(s.here().filter(e => e.template === "campfire")).toHaveLength(1);
    step(); step(); step();
    expect(s.here().filter(e => e.template === "campfire")).toHaveLength(1);
  });

  it("uses a donated plank and a bundle of sticks as cooking fuel, leaving spare sticks", () => {
    const { s, n, give, step } = setup();
    give("raw_meat"); give("plank"); give("wood_shaft", 13);
    step();
    expect(s.countOf(n.id, "plank")).toBe(0);
    expect(s.countOf(n.id, "wood_shaft")).toBe(3);
    expect(s.here().filter(e => e.template === "campfire")).toHaveLength(1);
    step(); step();
    expect(s.countOf(n.id, "raw_meat")).toBe(0);
  });

  it.each([false, true])("does not light an unsafe fire indoors or in heavy rain (outdoors=%s)", outdoor => {
    const { s, give, step } = setup({ outdoor });
    if (outdoor) s.weather = { condition: "storm", tempC: 8, windKph: 40, source: "procedural" };
    const meat = give("raw_meat"); give("firewood", 2);
    step(); step();
    expect(s.get(meat.id)).toBeDefined(); expect(hasFire(s)).toBe(false);
  });

  it.each([true, false])("forages or searches only the location's real food pool (outdoors=%s)", outdoor => {
    const item = outdoor ? "wild_greens" : "canned_food";
    const { s, n, step, now } = setup({ outdoor, tags: ["lit", outdoor ? "wild" : "loot:food"], finds: { easy: [item], medium: [], hard: [] } });
    step(); expect(s.countOf(n.id, item)).toBe(0);
    const found = step();
    expect(s.countOf(n.id, item)).toBe(1);
    expect(found.events.some(e => e.type === "take")).toBe(true);
    expect(left(s, outdoor ? "res:plants" : "tier:easy", now())).toBe(outdoor ? 4 : 5);
    step(); expect(n.npc!.mind!.hunger).toBeLessThan(95);
  });

  it("revalidates the shared pool when another actor exhausts it during a search", () => {
    const { s, n, step } = setup({ outdoor: false, finds: { easy: ["canned_food"], medium: [], hard: [] } });
    step(); s.pools["tier:easy"] = 0; s.poolsAt = s.now + 10 * MINUTE;
    step();
    expect(s.countOf(n.id, "canned_food")).toBe(0);
    expect(s.pools["tier:easy"]).toBe(0);
  });

  it.each([["River bank", "northern pikeminnow"], ["Lake shore", "rainbow trout"], ["Coastal beach", "sand sole"]])("fishes with actual tackle and shares fishing pressure at %s", (place, fishKind) => {
    const { s, n, give, step, now } = setup({ name: place, tags: ["lit", "water"] });
    expect(npcFoodPlan(s, n, NOW)).toBeUndefined();
    give("fishing_line");
    step(); expect(s.countOf(n.id, "fish")).toBe(0);
    const caught = step();
    expect(s.countOf(n.id, "fish")).toBe(1);
    const fish = s.held(n.id).find(e => e.template === "fish")!;
    expect(fish.name).toContain(fishKind);
    expect(fish.attrs?.catch).toMatchObject({ place, at: now() });
    expect(caught.events.some(e => /caught/.test(e.text ?? ""))).toBe(true);
    expect(fishingPressure(s, now())).toBe(1);
    expect(n.npc!.mind!.hunger).toBe(95);
  });

  it("doesn't award fish for failed casts or without the original tackle", () => {
    for (const lostGear of [false, true]) {
      const { s, n, give, step } = setup({ name: "River bank", tags: ["lit", "water"] });
      const gear = give("fishing_line"); step();
      if (lostGear) s.remove(gear.id); else s.rng = scripted([1]);
      step();
      expect(s.countOf(n.id, "fish")).toBe(0);
    }
  });

  it("cancels cooking when its fire goes out, without consuming the meat", () => {
    const { s, n, give, step } = setup();
    const fire = createCampfire(s, NOW), meat = give("raw_meat"); step();
    delete fire.attrs!.fire;
    step(); expect(s.get(meat.id)).toBeDefined();
    expect(s.countOf(n.id, "cooked_meat")).toBe(0); expect(n.attrs?.npcFoodWork).toBeUndefined();
  });

  it("cancels preparation for combat or unconsciousness", () => {
    for (const danger of ["combat", "unconscious"]) {
      const { s, n, give, step } = setup({ tags: ["lit", "fire"] });
      const meat = give("raw_meat"); step();
      if (danger === "unconscious") n.conditions = { unconsciousUntil: NOW + HOUR };
      else { const attacker = s.spawn("raider", { area: s.area.id }, NOW); (attacker.attrs ??= {}).target = n.id; }
      step();
      expect(s.get(meat.id)).toBeDefined(); expect(n.attrs?.npcFoodWork).toBeUndefined();
      expect(s.countOf(n.id, "cooked_meat")).toBe(0);
    }
  });

  it("respects food and wood a player sets down", () => {
    const { s, n, give, step } = setup(); give("raw_meat");
    const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
    for (const id of ["canned_food", "firewood"]) {
      const item = s.give(p, id, NOW);
      handle(s, p.id, `drop #${item.id}`, { now: NOW, realNow: NOW });
    }
    step(); step();
    expect(s.countOf(n.id, "canned_food") + s.countOf(n.id, "firewood")).toBe(0);
    expect(s.here().some(e => e.template === "canned_food")).toBe(true);
  });

  it.each(["gorge_multnomah_lodge", "gorge_cascade_cafe", "or_timberline_hall"])("shares the maintained cooking facility at %s with players and NPCs", id => {
    const { s, n, give, step } = setup(getArea(id)!);
    expect(hasFire(s)).toBe(true);
    give("raw_meat"); step(); step();
    expect(s.countOf(n.id, "cooked_meat")).toBe(1);
    const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
    const meat = s.give(p, "raw_meat", NOW);
    handle(s, p.id, `cook #${meat.id}`, { now: s.now, realNow: s.now });
    expect(s.countOf(p.id, "cooked_meat")).toBe(1);
    expect(s.get(meat.id)).toBeUndefined();
  });
});
