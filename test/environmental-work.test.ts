import { describe, expect, it } from "vitest";
import { cacheHiddenFrom } from "../src/engine/bases";
import { placeStructure } from "../src/engine/building";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { advanceGear, setCanteen } from "../src/engine/gear-uses";
import { plain } from "../src/engine/markup";
import { rainHours } from "../src/engine/rain-catchments";
import { scripted } from "../src/engine/rng";
import { AreaState, Out } from "../src/engine/state";
import type { AreaDef } from "../src/engine/types";
import { timberLeft } from "../src/engine/woodcutting";

const NOW = 1012 * HOUR;
function game(more: Partial<AreaDef> = {}) {
  let s = new AreaState({ id: "wood", name: "Woodland", desc: "A stand of trees.", region: "pdx", outdoor: true,
    tags: ["forest", "lit"], exits: [], ...more }, withConfig({}), scripted([20]));
  initArea(s, NOW);
  const join = (name: string) => { const p = newPlayer(s, name, NOW); login(s, p.id, NOW); for (const e of s.contents(p.id)) s.remove(e.id); return p; };
  let me = join("Ana"), now = NOW;
  const run = (line: string, actor = me) => {
    now += 10_000;
    const out = handle(s, actor.id, line, { now, realNow: now });
    return out.messages.filter(m => m.to === "room" ? !m.except?.includes(actor.id) : m.to.includes(actor.id)).map(m => plain(m.text)).join("\n");
  };
  return {
    get s() { return s; }, get me() { return me; }, run, join, now: () => now,
    give: (id: string, n = 1) => s.give(me, id, now, n),
    ground: (id: string) => s.here().filter(e => e.template === id),
    build: (id: string) => placeStructure(s, me, id, undefined, now, new Out()),
    reload: () => {
      const next = new AreaState(s.area, s.config, scripted([20]));
      next.loadMeta(JSON.parse(JSON.stringify(s.meta())));
      for (const e of s.entities.values()) next.entities.set(e.id, JSON.parse(JSON.stringify(e)));
      next.now = now;
      s = next; me = s.get(me.id)!;
    },
  };
}

describe("woodcutting", () => {
  it("saves shared partial work and leaves logs for two different uses", () => {
    const g = game(); g.give("hatchet"); g.give("bow_saw");
    expect(g.run("cut down a tree")).toContain("notch");
    expect(g.ground("timber_log")).toHaveLength(0);
    g.reload();
    const bo = g.join("Bo"); g.s.give(bo, "hatchet", g.now());
    expect(g.run("fell tree", bo)).toContain("One more effort");
    expect(g.run("chop tree down")).toContain("two logs");
    const [first, second] = g.ground("timber_log");
    expect(g.run(`split #${first!.id}`)).toContain("two armfuls");
    expect(g.run(`saw #${second!.id} into planks`)).toContain("two rough planks");
    expect(g.ground("firewood")).toHaveLength(2);
    expect(g.ground("plank")).toHaveLength(2);
    expect(g.ground("timber_log")).toHaveLength(0);
    expect(g.run("split log")).toContain("need a cut log");
    expect(g.s.timber).toEqual({ felled: 1, cuts: 0 });
  });
  it("requires woodcutting tools, energy and suitable terrain", () => {
    const g = game(); g.give("knife");
    expect(g.run("fell tree")).toContain("hatchet");
    expect(g.s.timber.cuts).toBe(0);
    g.give("hatchet"); g.me.needs!.energy = 0;
    expect(g.run("fell tree")).toContain("too tired");
    for (const more of [{ outdoor: false }, { safe: true }, { environment: { treeCover: 0 } }]) {
      const other = game(more); other.give("hatchet");
      expect(other.run("fell tree")).toContain("no suitable");
    }
  });
  it("cannot harvest the same tree twice after an area reload", () => {
    const g = game({ environment: { treeCover: 0.4 } }); g.give("splitting_axe");
    const trees = timberLeft(g.s);
    for (let i = 0; i < trees * 3; i++) { g.me.needs!.energy = 100; g.run("fell tree"); }
    expect(g.ground("timber_log")).toHaveLength(trees * 2);
    g.reload();
    expect(g.run("fell tree")).toContain("no suitable");
    expect(g.ground("timber_log")).toHaveLength(trees * 2);
  });
  it("does not process someone else's stored logs or let a sleeping player work", () => {
    const g = game(); g.give("hatchet");
    const box = g.build("lockbox"), log = g.s.spawn("timber_log", { in: box.id }, NOW);
    expect(g.run(`split #${log.id}`)).not.toContain("two armfuls");
    expect(g.s.get(log.id)).toBeDefined();
    g.run("sleep");
    g.run("fell tree");
    expect(g.s.timber.cuts).toBe(0);
  });
});

describe("rain catchments", () => {
  it("builds an empty catchment and collects historical rain after reload, even under a clear sky", () => {
    const g = game();
    for (const id of ["tarp", "paracord", "plank", "knife"]) g.give(id);
    expect(g.run("build tarp catchment")).toContain("catchment");
    const id = g.ground("tarp_catchment")[0]!.id, built = g.now();
    g.reload();
    g.s.rainHistory = { start: built, step: HOUR, wet: [true, false, true, true] };
    g.s.weather = { condition: "clear", tempC: 18, windKph: 0, source: "test" };
    advanceGear(g.s, built + 4 * HOUR, new Out());
    expect(g.s.get(id)!.attrs!.water).toBeCloseTo(2.25);
    advanceGear(g.s, built + 4 * HOUR, new Out());
    expect(g.s.get(id)!.attrs!.water).toBeCloseTo(2.25);
  });
  it("counts only overlapping wet hours at the game clock's scale", () => {
    const g = game();
    g.s.rainHistory = { start: NOW, step: 4 * HOUR, wet: [false, true, false] };
    expect(rainHours(g.s, NOW + 5 * HOUR, NOW + 10 * HOUR)).toBe(3);
    expect(rainHours(g.s, NOW - HOUR, NOW)).toBe(0);
  });
  it("caps water, excludes snow and covered or packed collectors", () => {
    const g = game(), tarp = g.build("tarp_catchment"), barrel = g.build("rain_barrel");
    g.s.weather = { condition: "rain", tempC: 18, windKph: 0, source: "test" };
    advanceGear(g.s, NOW + 20 * HOUR, new Out());
    expect([tarp.attrs!.water, barrel.attrs!.water]).toEqual([6, 12]);
    tarp.attrs!.water = 0; tarp.loc = { in: g.me.id };
    advanceGear(g.s, NOW + 30 * HOUR, new Out());
    expect(tarp.attrs!.water).toBe(0);
    tarp.loc = { area: g.s.area.id }; g.s.weather.condition = "snow";
    advanceGear(g.s, NOW + 40 * HOUR, new Out());
    expect(tarp.attrs!.water).toBe(0);
    g.s.weather.condition = "rain"; g.s.area.outdoor = false;
    advanceGear(g.s, NOW + 50 * HOUR, new Out());
    expect(tarp.attrs!.water).toBe(0);
  });
  it("draws only from the named collector and never substitutes river water for a dry one", () => {
    const g = game({ tags: ["lit", "water"] });
    const dry = g.build("rain_barrel"), wet = g.build("tarp_catchment"); wet.attrs!.water = 2;
    const canteen = g.give("canteen"); setCanteen(g.s, canteen, 0, false);
    expect(g.run(`fill canteen from #${dry.id}`)).toContain("dry");
    expect(canteen.portions!.remaining).toBe(0);
    expect(g.run("fill canteen from missing spring")).toContain("no water");
    expect(canteen.portions!.remaining).toBe(0);
    expect(g.run(`fill canteen from #${wet.id}`)).toContain("collected rainwater");
    expect(canteen.portions!.remaining).toBe(2);
    expect(wet.attrs!.water).toBe(0);
    const bottle = g.give("empty_plastic_bottle");
    expect(g.run("fill bottle from catchment")).toContain("dry");
    expect(bottle.portions?.remaining ?? 0).toBe(0);
    wet.attrs!.water = 1;
    expect(g.run("fill bottle from catchment")).toContain("clean water");
    expect(bottle.portions!.remaining).toBe(1);
    expect(wet.attrs!.water).toBe(0);
  });
  it("allows an extra drink and schedules the existing bathroom reminder", () => {
    const g = game(), tarp = g.build("tarp_catchment"); tarp.attrs!.water = 1;
    g.me.needs!.thirst = 0;
    expect(g.run("drink from catchment")).toContain("scoop up");
    expect(tarp.attrs!.water).toBe(0);
    expect(g.me.player!.urination?.dueAt).toBeGreaterThan(g.now());
    expect(g.run("drink from catchment")).toContain("not enough");
  });
  it("still fills bottles and canteens from a rain barrel authored as scenery", () => {
    const g = game({ scenery: [{ name: "a rain barrel", keywords: ["barrel", "rain barrel"], desc: "A full barrel beneath a downspout." }] });
    const canteen = g.give("canteen"); setCanteen(g.s, canteen, 0, false);
    g.run("fill canteen from barrel");
    expect(canteen.portions!.remaining).toBe(3);
    const bottle = g.give("empty_plastic_bottle");
    expect(g.run("fill bottle from barrel")).toContain("clean water");
    expect(bottle.portions!.remaining).toBe(1);
  });
  it("rejects covered construction before consuming the materials", () => {
    const g = game({ outdoor: false });
    for (const id of ["tarp", "paracord", "plank", "knife"]) g.give(id);
    expect(g.run("build tarp catchment")).toContain("outdoors");
    expect(g.s.countOf(g.me.id, "tarp")).toBe(1);
    expect(g.ground("tarp_catchment")).toHaveLength(0);
  });
});

describe("persistent storage", () => {
  it("builds an owned lockbox and retrieves the same item after reloading", () => {
    const g = game();
    for (const id of ["plank", "metal_plate", "fasteners", "padlock", "claw_hammer"]) g.give(id);
    expect(g.run("build lockbox")).toContain("lockbox");
    const box = g.ground("lockbox")[0]!, bandage = g.give("bandage");
    expect(box.container!.owner).toBe("ana");
    g.run("stash bandage");
    expect(bandage.loc.in).toBe(box.id);
    const bo = g.join("Bo");
    g.run("get bandage from lockbox", bo);
    expect(bandage.loc.in).toBe(box.id);
    g.reload();
    g.run("get bandage from lockbox");
    expect(g.s.get(bandage.id)!.loc.in).toBe(g.me.id);
  });
  it("hides items in an existing cache without exposing it to strangers", () => {
    const g = game(); g.give("plank"); g.give("shovel");
    g.run("build cache");
    const box = g.ground("cache")[0]!, bandage = g.give("bandage");
    g.run("hide bandage in cache");
    expect(bandage.loc.in).toBe(box.id);
    const bo = g.join("Bo");
    expect(cacheHiddenFrom(g.s, bo, box)).toBe(true);
    expect(g.run("look", bo)).not.toContain("hidden cache");
    g.reload(); g.run("get bandage from cache");
    expect(g.s.get(bandage.id)!.loc.in).toBe(g.me.id);
  });
  it("keeps capacity checks and asks which stash when there are several", () => {
    const g = game(), box = g.build("lockbox"); box.container!.capacity = 0;
    const item = g.give("bandage");
    g.run("stash bandage"); expect(item.loc.in).toBe(g.me.id);
    box.container!.capacity = 40; g.build("cache");
    expect(g.run("stash bandage")).toContain("more than one");
    expect(item.loc.in).toBe(g.me.id);
    g.run("stash bandage in lockbox"); expect(item.loc.in).toBe(box.id);
  });
  it("shares a newly built lockbox with the builder's party and spills contents when dismantled", () => {
    const g = game(); g.me.player!.group = "campers";
    const box = g.build("lockbox"), item = g.give("bandage");
    g.run("stash bandage");
    const bo = g.join("Bo"); bo.player!.group = "campers";
    g.run("get bandage from lockbox", bo);
    expect(item.loc.in).toBe(bo.id);
    g.run("stash bandage in lockbox", bo);
    g.run("dismantle lockbox");
    expect(g.s.get(box.id)).toBeUndefined();
    expect(item.loc.area).toBe(g.s.area.id);
  });
});
