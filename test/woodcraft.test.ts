import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { advance, handle, login, newPlayer } from "../src/engine/engine";
import { campfireHere, createCampfire, fireFuelRoom } from "../src/engine/fire";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { pickerTargets, verbTargets } from "../src/engine/suggest";

const NOW = 1000 * HOUR;
function setup() {
  const s = new AreaState({ id: "camp", name: "Camp", desc: "A clearing.", region: "r", outdoor: true, tags: ["lit"], exits: [] }, withConfig(), scripted([20]));
  s.initialized = true; s.now = NOW;
  const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW);
  for (const e of s.held(p.id)) s.remove(e.id);
  const run = (line: string, now = NOW) => plain(handle(s, p.id, line, { now, realNow: now }).messages.filter(m => m.to !== "room" && m.to.includes(p.id)).map(m => m.text).join("\n"));
  return { s, p, run };
}

describe("preparing wood", () => {
  it("bundles several planks from a bag and the ground into real usable firewood", () => {
    const { s, p, run } = setup();
    const bag = s.give(p, "backpack", NOW);
    s.spawn("plank", { in: bag.id }, NOW);
    s.give(p, "plank", NOW);
    const ground = s.spawn("plank", { area: s.area.id }, NOW);
    expect(run("bundle 3 planks")).toContain("3 armfuls of firewood");
    expect(s.get(ground.id)).toBeUndefined();
    expect(s.countOf(p.id, "plank")).toBe(0);
    expect(s.countOf(p.id, "firewood")).toBe(3);
    run("build fire");
    expect(campfireHere(s)).toBeDefined();
    expect(s.countOf(p.id, "firewood")).toBe(1);
  });

  it("bundles whole groups of sticks and leaves spare pieces", () => {
    const { s, p, run } = setup();
    s.give(p, "wood_shaft", NOW, 23);
    expect(run("bundle all sticks")).toContain("2 armfuls of firewood");
    expect(s.countOf(p.id, "wood_shaft")).toBe(3);
    expect(s.countOf(p.id, "firewood")).toBe(2);
  });

  it.each(["bundle 0 planks", "bundle -1 planks", "bundle 1.5 planks", "bundle 1001 planks", "bundle 3 planks", "bundle 11 sticks", "bundle arrows", "bundle firewood"])("doesn't consume anything for %s", command => {
    const { s, p, run } = setup();
    s.give(p, "plank", NOW, 2); s.give(p, "wood_shaft", NOW, 12); s.give(p, "field_arrow", NOW, 5);
    const before = JSON.stringify(s.held(p.id).map(e => [e.id, e.item?.qty]));
    run(command);
    expect(JSON.stringify(s.held(p.id).map(e => [e.id, e.item?.qty]))).toBe(before);
    expect(s.countOf(p.id, "firewood")).toBe(0);
  });

  it("does not reach into someone else's inventory or a ground container", () => {
    const { s, p, run } = setup();
    const npc = s.spawn("survivor", { area: s.area.id }, NOW);
    s.give(npc, "plank", NOW);
    const crate = s.spawn("crate", { area: s.area.id }, NOW);
    s.spawn("plank", { in: crate.id }, NOW);
    const fixed = s.spawn("plank", { area: s.area.id }, NOW); fixed.fixed = true;
    expect(run("bundle planks")).toContain("need planks or small sticks");
    expect(s.countOf(p.id, "firewood")).toBe(0);
    expect(s.countOf(npc.id, "plank")).toBe(1);
    expect(s.contents(crate.id)).toHaveLength(1);
    expect(s.get(fixed.id)).toBeDefined();
  });
});

describe("tending a campfire", () => {
  it("uses wood once, extends the persisted timer and burns out at the new time", () => {
    const { s, p, run } = setup();
    const fire = createCampfire(s, NOW);
    s.give(p, "firewood", NOW, 2);
    expect(run("stoke fire")).toContain("1 hour more burn time");
    expect(s.countOf(p.id, "firewood")).toBe(1);
    expect(fire.decay!.startedAt).toBe(NOW + HOUR);
    const saved = JSON.parse(JSON.stringify(fire)); s.add(saved);
    advance(s, NOW + s.config.cooking.campfireHours * HOUR + MINUTE);
    expect(campfireHere(s)).toBeDefined();
    advance(s, NOW + (s.config.cooking.campfireHours + 1) * HOUR + MINUTE);
    expect(campfireHere(s)).toBeUndefined();
  });

  it("handles explicit plank quantities and small amounts of kindling", () => {
    const { s, p, run } = setup();
    const fire = createCampfire(s, NOW);
    s.give(p, "plank", NOW, 3); s.give(p, "wood_shaft", NOW, 8);
    expect(run("stoke the fire with 2 planks")).toContain("4 hours more burn time");
    expect(run("stoke fire with 5 sticks")).toContain("30 minutes more burn time");
    expect(fire.decay!.startedAt).toBe(NOW + 4.5 * HOUR);
    expect(s.countOf(p.id, "plank")).toBe(1);
    expect(s.countOf(p.id, "wood_shaft")).toBe(3);
  });

  it.each(["feed fire", "feed the fire", "tend fire", "add wood to the fire"])("understands %s", command => {
    const { s, p, run } = setup(); createCampfire(s, NOW); s.give(p, "plank", NOW);
    expect(run(command)).toContain("fire crackles and brightens");
    expect(s.countOf(p.id, "plank")).toBe(0);
  });

  it("does not waste fuel when the fire is full, through either stoke or burn", () => {
    const { s, p, run } = setup(); const fire = createCampfire(s, NOW);
    s.give(p, "plank", NOW, 4);
    run("stoke fire with 3 planks");
    expect(fireFuelRoom(s, fire, NOW)).toBe(0);
    expect(run("stoke fire")).toContain("doesn't need that much wood");
    expect(run("burn plank")).toContain("doesn't need that much fuel");
    expect(s.countOf(p.id, "plank")).toBe(1);
    expect(pickerTargets(s, p, NOW).stokeFires).toEqual([]);
  });

  it("selects a smaller fuel bundle automatically when a plank would overfill the fire", () => {
    const { s, p, run } = setup(); const fire = createCampfire(s, NOW);
    fire.decay!.startedAt += 5 * HOUR;
    s.give(p, "plank", NOW); s.give(p, "wood_shaft", NOW, 12);
    expect(run("stoke fire")).toContain("10 small sticks");
    expect(s.countOf(p.id, "plank")).toBe(1);
    expect(s.countOf(p.id, "wood_shaft")).toBe(2);
  });

  it("requires a burning, finite campfire and does not light an extinguished fire", () => {
    const { s, p, run } = setup(); s.give(p, "plank", NOW);
    expect(run("stoke fire")).toContain("no burning campfire");
    const fire = s.spawn("campfire", { area: s.area.id }, NOW);
    expect(run("stoke fire")).toContain("already tended");
    s.remove(fire.id); createCampfire(s, NOW); run("douse fire");
    expect(run("stoke fire")).toContain("no burning campfire");
    expect(s.countOf(p.id, "plank")).toBe(1);
  });

  it("doesn't burn gear or an insufficient stack", () => {
    const { s, p, run } = setup(); const fire = createCampfire(s, NOW);
    const rag = s.give(p, "rag", NOW); s.give(p, "wood_shaft", NOW, 3);
    run("stoke fire with rag"); run("stoke fire with 10 sticks");
    expect(s.get(rag.id)).toBeDefined();
    expect(s.countOf(p.id, "wood_shaft")).toBe(3);
    expect(fire.decay!.startedAt).toBe(NOW);
  });

  it("offers only actionable autocomplete choices and includes help", () => {
    const { s, p, run } = setup();
    expect(verbTargets().stoke).toBe("stokeFires"); expect(verbTargets().bundle).toBe("bundleWood");
    expect(pickerTargets(s, p, NOW).bundleWood).toEqual([]);
    s.give(p, "plank", NOW); s.give(p, "wood_shaft", NOW, 9);
    expect(pickerTargets(s, p, NOW).bundleWood.map(o => o.fill)).toEqual(["planks"]);
    expect(pickerTargets(s, p, NOW).stokeFires).toEqual([]);
    createCampfire(s, NOW);
    expect(pickerTargets(s, p, NOW).stokeFires.map(o => o.fill)).toEqual(["fire"]);
    expect(pickerTargets(s, p, NOW).stokeWood.map(o => o.fill)).toEqual(["planks"]);
    expect(run("help fire")).toContain("bundle");
    p.conditions = { unconsciousUntil: NOW + HOUR };
    expect(pickerTargets(s, p, NOW).bundleWood).toEqual([]);
    run("bundle planks");
    expect(s.countOf(p.id, "plank")).toBe(1);
  });
});
