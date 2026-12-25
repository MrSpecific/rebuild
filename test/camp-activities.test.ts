import { describe, expect, it } from "vitest";
import { placeStructure } from "../src/engine/building";
import { completionWords, hasFire } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { restock } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { setCanteen } from "../src/engine/gear-uses";
import { exitOpen } from "../src/engine/interact";
import { plain } from "../src/engine/markup";
import { ingredientCount } from "../src/engine/portions";
import { PRESERVATION_RECIPES } from "../src/engine/preservation-catalog";
import { scripted } from "../src/engine/rng";
import { AreaState, Out } from "../src/engine/state";
import { getArea } from "../src/world/world";

const NOW = 1020 * HOUR;
function setup(area?: string) {
  let s = new AreaState(area ? { ...getArea(area)!, tags: [...getArea(area)!.tags ?? [], "lit"], spawns: [] } : {
    id: "camp", name: "Camp", desc: "A dry campsite.", outdoor: true, region: "oldtown", tags: ["lit"], exits: [],
  }, withConfig(), scripted([20]));
  initArea(s, NOW);
  const join = (name: string) => { const p = newPlayer(s, name, NOW); login(s, p.id, NOW); for (const e of s.contents(p.id)) s.remove(e.id); return p; };
  let me = join("Ash");
  const act = (line: string, now = NOW, actor = me) => {
    s.rng = scripted([20]);
    actor.updatedAt = now;
    return handle(s, actor.id, line, { now, realNow: now });
  };
  const run = (line: string, now = NOW, actor = me) => {
    const out = act(line, now, actor);
    expect(out.host.some(h => h.type === "gm"), line).toBe(false);
    return out.messages.filter(m => m.to === "room" ? !m.except?.includes(actor.id) : m.to.includes(actor.id)).map(m => plain(m.text)).join("\n");
  };
  return { get s() { return s; }, get me() { return me; }, run, act, join,
    give: (id: string, n = 1) => s.give(me, id, NOW, n),
    station: (id: string) => placeStructure(s, me, id, undefined, NOW, new Out()),
    ground: (id: string) => s.here().filter(e => e.template === id),
    reload: () => {
      const next = new AreaState(s.area, s.config, scripted([20]));
      next.loadMeta(JSON.parse(JSON.stringify(s.meta())));
      for (const e of s.entities.values()) next.entities.set(e.id, JSON.parse(JSON.stringify(e)));
      next.now = s.now; s = next; me = s.get(me.id)!;
    },
  };
}

describe("preservation", () => {
  it("recognizes preservation as a new command while another prompt is pending and completes recipe names", () => {
    const g = setup();
    (g.me.attrs ??= {}).pending = { verb: "get", at: NOW };
    expect(g.run("preserve recipes")).toContain("preserve smoked fish");
    expect(completionWords(g.s, g.me)).toContain("smoked fish");
  });
  it.each(PRESERVATION_RECIPES)("finishes $id after saved game time, with no duplicate collection", recipe => {
    const g = setup(), station = g.station(recipe.station);
    for (const n of recipe.uses) g.give(n.id, n.qty);
    g.give("lighter");
    expect(g.run(`preserve ${recipe.id}`)).toContain("Ready in");
    const before = ingredientCount(g.s, g.me, recipe.uses[0]!.id);
    expect(g.run(`preserve ${recipe.id} in #${station.id}`)).toContain("already has a batch");
    expect(ingredientCount(g.s, g.me, recipe.uses[0]!.id)).toBe(before);
    expect(g.run(`preserve collect #${station.id}`)).toContain("remaining");
    expect(g.ground(recipe.makes)).toHaveLength(0);
    g.reload();
    const at = NOW + recipe.hours * HOUR;
    expect(g.run("preserve status", at)).toContain("ready to collect");
    expect(g.run(`preserve collect #${station.id}`, at)).toContain("finished package");
    expect(g.ground(recipe.makes)).toHaveLength(recipe.yield);
    expect(g.run(`preserve collect #${station.id}`, at)).toContain("No matching batch");
    expect(g.ground(recipe.makes)).toHaveLength(recipe.yield);
  });
  it("builds the three stations from discoverable recipes", () => {
    for (const [id, command, supplies] of [
      ["camp_smoker", "build smoker", ["plank", "plank", "metal_plate", "wire", "claw_hammer"]],
      ["drying_rack", "build drying rack", ["plank", "wire", "tarp", "paracord", "knife"]],
      ["pickling_vat", "build pickling vat", ["glass_jar", "glass_jar", "plank", "rag"]],
    ] as const) {
      const g = setup(); for (const id of supplies) g.give(id);
      g.run(command);
      expect(g.ground(id)).toHaveLength(1);
    }
  });
  it("checks fire and all ingredients before consuming anything, using individual salt servings", () => {
    const g = setup(); g.station("camp_smoker"); g.give("fish", 2);
    const salt = g.give("preserving_salt");
    expect(g.run("preserve smoked fish")).toContain("ignition tool");
    expect(g.s.countOf(g.me.id, "fish")).toBe(2);
    g.give("lighter");
    expect(g.run("preserve smoked fish")).toContain("Missing ingredients");
    expect(salt.portions!.remaining).toBe(4);
    g.give("firewood");
    g.run("preserve smoked fish");
    expect(salt.portions!.remaining).toBe(3);
    expect(g.s.countOf(g.me.id, "firewood")).toBe(0);
    expect(g.s.countOf(g.me.id, "fish")).toBe(0);
  });
  it("protects batches from strangers, shares with party members, and protects against accidental dismantling", () => {
    const g = setup(); g.me.player!.group = "campers";
    const station = g.station("drying_rack"); g.give("apple", 3);
    g.run("preserve dried apples");
    expect(g.run("dismantle drying rack")).toContain("still a batch");
    const bo = g.join("Bo");
    expect(g.run(`preserve discard #${station.id}`, NOW, bo)).toContain("someone else");
    expect(g.run(`preserve collect #${station.id}`, NOW + 12 * HOUR, bo)).toContain("someone else");
    bo.player!.group = "campers";
    g.run(`preserve collect #${station.id}`, NOW + 12 * HOUR, bo);
    expect(g.ground("dried_apples")).toHaveLength(2);
    expect(station.preservation).toBeUndefined();
  });
  it("does not start while asleep and supports explicit discard without refunding ingredients", () => {
    const g = setup(), station = g.station("drying_rack"); g.give("apple", 3);
    g.me.conditions = { resting: "sleep" };
    expect(g.run("preserve dried apples")).toContain("Wake up");
    expect(g.s.countOf(g.me.id, "apple")).toBe(3);
    g.me.conditions = {};
    g.run("preserve dried apples");
    expect(g.run(`preserve discard #${station.id}`)).toContain("discard the batch");
    expect(station.preservation).toBeUndefined();
    expect(g.s.countOf(g.me.id, "apple")).toBe(0);
    g.run("dismantle drying rack");
    expect(g.s.get(station.id)).toBeUndefined();
  });
  it("asks which ready batch to collect when several are available", () => {
    const g = setup(); g.station("drying_rack"); g.station("drying_rack"); g.give("apple", 6);
    g.run("preserve dried apples"); g.run("preserve dried apples");
    expect(g.run("preserve collect", NOW + 12 * HOUR)).toContain("Choose a station");
    expect(g.ground("dried_apples")).toHaveLength(0);
  });
  it("adds supplies to saved traders who already received older stock expansions", () => {
    const g = setup(), trader = g.s.spawn("scavenger", { area: g.s.area.id }, NOW);
    trader.attrs = { ...trader.attrs, usefulStockV1: true, sells: ["rope"] };
    restock(g.s, trader, NOW);
    expect(trader.attrs.sells).toEqual(expect.arrayContaining(["preserving_salt", "cider_vinegar"]));
  });
});

describe("targeted salvage", () => {
  it("offers separate recoverable parts and remembers depletion across reloads", () => {
    const g = setup("rail_yard"); g.give("repair_kit"); g.give("knife"); g.give("crowbar");
    expect(g.run("inspect signal cabinet")).toContain("relay assembly");
    expect(g.run("unbolt signal cabinet")).toContain("intact copper coil");
    expect(g.ground("copper_coil")).toHaveLength(1);
    g.reload();
    expect(g.run("unbolt signal cabinet")).toContain("already");
    expect(g.run("cut signal cabinet")).toContain("three usable lengths");
    expect(g.ground("wire")).toHaveLength(3);
    g.run("strip signal cabinet");
    const scrap = g.ground("scrap").reduce((n, e) => n + (e.item?.qty ?? 1), 0);
    g.run("salvage signal cabinet");
    expect(g.ground("scrap").reduce((n, e) => n + (e.item?.qty ?? 1), 0)).toBe(scrap);
    expect(g.ground("copper_coil")).toHaveLength(1);
  });
  it("stripping first ruins the recoverable components, and other players see the depletion", () => {
    const g = setup("mall_service_alcove"); g.give("crowbar");
    g.run("strip vending unit");
    const bo = g.join("Bo"); g.s.give(bo, "repair_kit", NOW);
    expect(g.run("unbolt vending unit", NOW, bo)).toContain("already");
    expect(g.ground("copper_coil")).toHaveLength(0);
  });
  it("refuses precise salvage without the tool or light", () => {
    const g = setup("rail_yard");
    expect(g.run("unbolt signal cabinet")).toContain("need");
    expect(g.s.scene.salv_signal_a).toBeUndefined();
    g.give("repair_kit"); g.s.area = { ...g.s.area, outdoor: false, dark: true, tags: [] };
    expect(g.run("unbolt signal cabinet")).toContain("too dark");
    expect(g.s.scene.salv_signal_a).toBeUndefined();
  });
});

describe("public repairs", () => {
  it("saves pump stages, checks materials, then provides clean bottle and canteen refills to everyone", () => {
    const g = setup("feed_store");
    const bottle = g.give("empty_plastic_bottle");
    expect(g.run("fill bottle from cistern tap")).toContain("no water");
    g.give("rubber_sheet"); g.give("knife");
    expect(g.run("repair cistern tap")).toContain("fresh seal");
    expect(g.s.scene.works_tap).toBe("sealed");
    g.reload();
    expect(g.run("fill bottle from cistern tap")).toContain("no water");
    expect(g.run("repair cistern tap")).toContain("need");
    g.give("pipe"); g.give("fasteners"); g.give("repair_kit");
    expect(g.run("repair cistern tap")).toContain("Clean water runs");
    g.run("fill bottle from cistern tap");
    expect(g.s.get(bottle.id)!.portions!.remaining).toBe(1);
    const bo = g.join("Bo"), canteen = g.s.give(bo, "canteen", NOW);
    setCanteen(g.s, canteen, 0, false);
    g.run("fill canteen from cistern tap", NOW, bo);
    expect(canteen.portions!.remaining).toBe(3);
    expect(canteen.attrs?.effects).toBeUndefined();
    expect(g.run("repair cistern tap")).toContain("already");
  });
  it("restores a shared cookstove and actually enables cooking", () => {
    const g = setup("school_courtyard");
    expect(hasFire(g.s)).toBe(false);
    g.give("raw_meat");
    expect(g.run("cook meat")).toContain("fire");
    for (const id of ["metal_plate", "claw_hammer", "wire", "wire", "fasteners", "firewood", "firewood", "lighter"]) g.give(id);
    expect(g.run("repair school cookstove")).toContain("patch");
    expect(hasFire(g.s)).toBe(false);
    g.reload();
    expect(g.run("repair school cookstove")).toContain("working cookstove");
    expect(hasFire(g.s)).toBe(true);
    g.run("cook meat");
    expect(g.s.countOf(g.me.id, "cooked_meat")).toBe(1);
  });
  it("opens the loading platform only after both walkway stages and survives reload", () => {
    const g = setup("warehouse"), exit = g.s.area.exits.find(x => x.to === "loading_platform")!;
    expect(exitOpen(g.s, exit, g.me)).toBe(false);
    for (const id of ["claw_hammer", "plank", "plank", "plank", "fasteners", "nails", "nails"]) g.give(id);
    g.run("repair loading walkway");
    expect(exitOpen(g.s, exit, g.me)).toBe(false);
    g.reload();
    g.run("repair loading walkway");
    expect(exitOpen(g.s, exit, g.me)).toBe(true);
    const bo = g.join("Bo");
    expect(g.act("east", NOW, bo).transfers).toContainEqual(expect.objectContaining({ to: "loading_platform" }));
    expect(getArea("loading_platform")!.exits).toContainEqual(expect.objectContaining({ dir: "west", to: "warehouse" }));
  });
  it("lets the existing repaired Reedbank pump fill carried containers too", () => {
    const g = setup("rb_pump_house"); g.give("rubber_sheet"); g.give("wire");
    const bottle = g.give("empty_plastic_bottle");
    g.run("repair hand pump");
    expect(g.run("fill bottle from hand pump")).toContain("clean water");
    expect(bottle.portions!.remaining).toBe(1);
  });
});
