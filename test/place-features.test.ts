import { describe, expect, it } from "vitest";
import { affordanceTools } from "../src/engine/affordances";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, login, newPlayer } from "../src/engine/engine";
import { restingFireHours, restingFireIntervals } from "../src/engine/fire";
import { setCanteen } from "../src/engine/gear-uses";
import { gossipAnswer } from "../src/engine/gossip";
import { changeHygiene } from "../src/engine/hygiene";
import { washingWater } from "../src/engine/hygiene-actions";
import { cookingFireHere, fireHere } from "../src/engine/interact";
import { plain } from "../src/engine/markup";
import { withDescriptionFeatures } from "../src/engine/place-features";
import { portionCount } from "../src/engine/portions";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { hasStatus } from "../src/engine/statuses";
import { pickerTargets } from "../src/engine/suggest";
import type { AreaDef, Scenery } from "../src/engine/types";
import { INTERIORS } from "../src/world/portland/interiors";
import { getArea } from "../src/world/world";

const NOW = 1012 * HOUR;
const camp: AreaDef = { id: "features", name: "Camp", desc: "A quiet clearing.", outdoor: true, region: "test", tags: ["lit"], exits: [] };
function setup(over: Partial<AreaDef> = {}) {
  const s = new AreaState(structuredClone({ ...camp, ...over }), withConfig({ minds: { enabled: false } }), scripted([20]));
  s.initialized = true; s.now = NOW;
  const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW);
  for (const e of s.held(p.id)) s.remove(e.id);
  const canteen = s.give(p, "canteen", NOW); setCanteen(s, canteen, 0, false);
  const run = (line: string) => plain(handle(s, p.id, line, { now: NOW, realNow: NOW }).messages.map(m => m.text).join("\n"));
  return { s, p, canteen, run };
}

describe("features promised by the current description", () => {
  it("recognizes a waterfall described only in the room and makes it inspectable and usable", () => {
    const area = { ...camp, desc: "A waterfall pours into a shallow basin beside the path." };
    const { s, p, canteen, run } = setup(area);
    expect(s.area.scenery).toHaveLength(1);
    expect(withDescriptionFeatures(s.area).scenery).toHaveLength(1);
    expect(area.scenery).toBeUndefined();
    expect(run("look waterfall")).toContain("fill containers");
    expect(pickerTargets(s, p, NOW).fillable.some(x => /canteen/.test(x.label))).toBe(true);
    run("fill canteen from waterfall");
    expect(portionCount(canteen)).toBe(3);
    expect(canteen.attrs?.effects).toBeDefined();
    p.needs!.thirst = 60; run("drink from waterfall");
    expect(p.needs!.thirst).toBeLessThan(60);
    changeHygiene(s, p, 60, 60);
    expect(run("wash waterfall")).toContain("wash at");
  });

  it.each(["waterfall", "water falls", "falls", "cascades"])("recognizes %s as water without needing a water tag", word => {
    const { s, canteen, run } = setup({ scenery: [{ name: `the ${word}`, keywords: [word], desc: "Cold water tumbles into the basin." }] });
    expect(affordanceTools.waterHere(s)).toBe("raw");
    run(`fill canteen from ${word}`); expect(portionCount(canteen)).toBe(3);
  });

  it("applies repair requirements to drinking and washing as well as filling, even with a water tag", () => {
    const tap: Scenery = { name: "the cistern tap", keywords: ["tap", "water"], desc: "The tap supplies treated water once repaired.", waterSource: { when: "pump=fixed", quality: "clean" } };
    const { s, p, canteen, run } = setup({ tags: ["lit", "water"], scenery: [tap] });
    p.needs!.thirst = 60;
    run("fill canteen"); run("drink from tap");
    expect(portionCount(canteen)).toBe(0); expect(p.needs!.thirst).toBe(60);
    expect(washingWater(s, "tap")?.dry).toBe(true);
    s.scene.pump = "fixed";
    run("fill canteen from tap"); run("drink from tap");
    expect(portionCount(canteen)).toBe(3); expect(p.needs!.thirst).toBeLessThan(60);
    expect(canteen.attrs?.effects).toBeUndefined(); expect(washingWater(s, "tap")?.clean).toBe(true);
  });

  it("reads the source's current state instead of its original wet description", () => {
    const { s, p, canteen, run } = setup({ tags: ["lit", "water"], scenery: [{ name: "the spring", keywords: ["spring", "water"], desc: "A spring bubbles between the rocks.", states: [{ when: "spring=dry", desc: "The spring has dried up." }] }] });
    expect(affordanceTools.waterHere(s)).toBe("raw");
    s.scene.spring = "dry"; run("fill canteen");
    expect(portionCount(canteen)).toBe(0);
    expect(pickerTargets(s, p, NOW).fillable).toEqual([]);
    expect(washingWater(s, "spring")?.dry).toBe(true);
  });

  it.each(["lw_falls_view", "wa_deception_falls", "gorge_crown_point", "gorge_benson_bridge"])("doesn't grant water from a distant view at %s", id => {
    const { s, canteen, run } = setup(getArea(id)!);
    expect(affordanceTools.waterHere(s)).toBeUndefined();
    run("fill canteen"); expect(portionCount(canteen)).toBe(0);
  });

  it("honors an explicit inaccessible source", () => {
    const { s, run, canteen } = setup({ tags: ["lit", "water"], scenery: [{ name: "the river", keywords: ["river", "water"], desc: "A deep channel behind a locked fence.", waterSource: { quality: "raw", accessible: false } }] });
    run("fill canteen"); expect(portionCount(canteen)).toBe(0);
    expect(run("wash river")).toContain("cannot safely reach");
    expect(affordanceTools.waterHere(s)).toBeUndefined();
  });

  it("recognizes a local described cooking fire without inventing one in an ordinary clearing", () => {
    expect(cookingFireHere(setup().s)).toBe(false);
    const { s, p, run } = setup({ desc: "A cooking fire burns in a stone ring beside the shelter." });
    expect(cookingFireHere(s)).toBe(true); expect(fireHere(s)).toBe(true);
    const meat = s.give(p, "raw_meat", NOW); run("cook raw meat");
    expect(s.get(meat.id)).toBeUndefined(); expect(s.countOf(p.id, "cooked_meat")).toBe(1);
    expect(run("stoke fire")).toContain("already tended");
    expect(run("look hearth")).toContain("cook recipes");
  });

  it.each([
    "A campfire crackles beside the shelter.",
    "A small camp fire burns inside a ring of stones.",
    "A bonfire glows beside the tents.",
    "Cookfires smoke beneath the tarps.",
    "A campfire stands beside the benches.",
    "Cold wind rattles an abandoned shed. A campfire crackles beside the shelter.",
    "An old mill used to stand here. A campfire crackles beside the shelter.",
    "A campfire crackles in the cold air.",
  ])("makes described fires usable: %s", desc => {
    const { s, p, run } = setup({ desc });
    expect(cookingFireHere(s)).toBe(true);
    expect(fireHere(s)).toBe(true);
    s.give(p, "raw_meat", NOW);
    run("cook raw meat");
    expect(s.countOf(p.id, "cooked_meat")).toBe(1);
    run("warm up");
    expect(hasStatus(p, "warm", NOW)).toBe(true);
    expect(restingFireHours(restingFireIntervals(s), NOW, NOW + HOUR)).toBe(1);
    expect(run("stoke fire")).toContain("already tended");
    expect(run("look campfire")).toContain("cook recipes");
    expect(withDescriptionFeatures(s.area).scenery).toHaveLength(1);
  });

  it("recognizes authored campfires and respects their current extinguished state", () => {
    const { s } = setup({ scenery: [{ name: "the campfire", keywords: ["campfire", "fire"], desc: "A small campfire crackles in the cold air.", states: [{ when: "fire=out", desc: "The campfire has gone out. Cold ashes fill the ring." }] }] });
    expect(cookingFireHere(s)).toBe(true);
    s.scene.fire = "out";
    expect(cookingFireHere(s)).toBe(false);
    expect(fireHere(s)).toBe(false);
  });

  it.each([
    "A cold campfire lies beside the shelter.",
    "The campfire is unlit.",
    "The campfire has gone out.",
    "The campfire has been extinguished.",
    "A campfire stands in the clearing. It is unlit.",
    "The remains of a campfire lie in the clearing.",
    "A campfire's ring of stones marks the clearing.",
    "A campfire pit stands beside the shelter. Grass grows through the stones.",
    "You could build a campfire here.",
    "There is no campfire here.",
    "A campfire burns in the distance. Birds wheel overhead.",
    "A painting shows a campfire burning beside a tent.",
    "A campfire used to burn here.",
  ])("does not turn inactive or nonlocal campfires into heat: %s", desc => {
    expect(cookingFireHere(setup({ desc }).s)).toBe(false);
    expect(cookingFireHere(setup({ scenery: [{ name: "the campfire", keywords: ["campfire"], desc }] }).s)).toBe(false);
  });

  it("keeps explicit cooking restrictions authoritative even when the room mentions a campfire", () => {
    const { s } = setup({ desc: "A campfire burns in the stone ring.", scenery: [{ name: "the campfire", keywords: ["campfire"], desc: "A campfire burns in the stone ring.", cooking: false }] });
    expect(cookingFireHere(s)).toBe(false);
    expect(s.area.scenery).toHaveLength(1);
  });

  it("recognizes cooking permission on an authored cookfire", () => {
    const { s } = setup({ scenery: [{ name: "the cookfires", keywords: ["cookfire", "fire"], desc: "Pots of something brown bubble over low fires. Anyone can cook here." }] });
    expect(cookingFireHere(s)).toBe(true);
  });

  it("does not bypass a cooking facility's repairs by guessing from its description", () => {
    const { s, p, run } = setup({ scenery: [{ name: "the kitchen range", keywords: ["range", "kitchen"], desc: "A working range once repairs are complete.", cooking: true, cookingWhen: "range=fixed" }] });
    s.give(p, "raw_meat", NOW); s.give(p, "firewood", NOW); s.give(p, "matches", NOW);
    expect(cookingFireHere(s)).toBe(false);
    expect(run("light range")).toContain("needs repairing");
    run("cook raw meat"); expect(s.countOf(p.id, "raw_meat")).toBe(1);
    s.scene.range = "fixed";
    expect(cookingFireHere(s)).toBe(true); run("cook raw meat");
    expect(s.countOf(p.id, "cooked_meat")).toBe(1);
  });

  it.each(["A cold hearth stands beside the wall.", "Smoke rises from a cooking fire in the distance.", "A painting shows a waterfall pouring over a cliff.", "The kitchen next door has a working stove.", "A stream runs through the map on the wall."])("does not invent resources from: %s", desc => {
    const { s } = setup({ desc });
    expect(cookingFireHere(s)).toBe(false); expect(affordanceTools.waterHere(s)).toBeUndefined();
  });

  it.each(["gorge_troutdale_store", "wa_chief_factors_house", "wa_tacoma_dome_floor", "bc_surrey_camp", "gorge_sandy_beach", "wa_lake_quinault"])("makes the described cooking facility usable at %s", id => {
    const { s, p, run } = setup(getArea(id)!);
    expect(cookingFireHere(s)).toBe(true);
    s.give(p, "raw_meat", NOW); run("cook raw meat");
    expect(s.countOf(p.id, "cooked_meat")).toBe(1);
    const npc = s.spawn("survivor", { area: s.area.id }, NOW);
    expect(plain(gossipAnswer(s, npc, p, "fire", NOW)!.messages.map(m => m.text).join("\n"))).toContain("cooking heat right here");
  });

  it.each(["the coffee shop", "the loft building", "the pub", "the cast-iron front"])("keeps generated %s interiors useful", key => {
    const room = INTERIORS[key]!.inside;
    const { s } = setup({ desc: room.desc, scenery: room.scenery });
    expect(cookingFireHere(s)).toBe(true);
  });
});
