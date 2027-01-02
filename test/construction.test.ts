import { describe, expect, it } from "vitest";
import { baseHere, stashLock } from "../src/engine/bases";
import { shelterHere, workbenchHere } from "../src/engine/building";
import { runCommand } from "../src/engine/commands";
import { readyIn } from "../src/engine/combat";
import { HOUR, withConfig } from "../src/engine/config";
import { BUILDING_PLANS, CONSTRUCTION_STOCK, type BuildingMaterial } from "../src/engine/construction-catalog";
import { CONSTRUCTION, constructionSites, currentBuildingStage } from "../src/engine/construction";
import { TEMPLATES } from "../src/engine/content";
import { restock, stockOf } from "../src/engine/economy";
import { initArea, login, newPlayer } from "../src/engine/engine";
import { lootView, respectPlayerItem } from "../src/engine/loot";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { resourceFinds, resourcesOf } from "../src/engine/scavenge";
import { placeOf } from "../src/engine/shelter";
import { AreaState } from "../src/engine/state";
import { pickerTargets } from "../src/engine/suggest";
import type { Entity } from "../src/engine/types";

const NOW = 1020 * HOUR;
function setup() {
  const s = new AreaState({ id: "construction-test", name: "Rocky clearing", desc: "Open ground among rough stones and grass.", region: "test", outdoor: true, surface: "dirt", tags: ["lit", "wild"], exits: [], spawns: [] }, withConfig(), scripted([20]));
  s.now = NOW; initArea(s, NOW);
  const me = newPlayer(s, "Ana", NOW); login(s, me.id, NOW);
  for (const e of s.contents(me.id)) s.remove(e.id);
  let clock = NOW;
  const run = (line: string, who = me, tick = true) => {
    if (tick) clock += 7000;
    return plain(runCommand(s, who, line, { now: NOW, realNow: clock }).messages.map(m => m.text).join("\n"));
  };
  const give = (id: string, n = 1, who = me) => s.give(who, id, NOW, n);
  const start = (material: BuildingMaterial = "wood") => {
    expect(run(`build ${BUILDING_PLANS[material].name}`)).toContain("mark out a site");
    return constructionSites(s).at(-1)!;
  };
  const supply = (site: Entity, who = me) => {
    const stage = currentBuildingStage(site)!;
    for (const [id, n] of Object.entries(stage.needs)) {
      const remaining = n - (site.construction!.phase!.supplied[id] ?? 0);
      if (remaining > 0) give(id, remaining, who);
    }
    give(stage.tool === "dig" ? "shovel" : stage.tool === "hammer" ? "claw_hammer" : stage.tool, 1, who);
    expect(run(`build supply #${site.id}`, who)).toMatch(/You add|already has its materials/);
  };
  const finish = (site: Entity, who = me) => {
    for (let guard = 0; site.construction!.phase && guard < 150; guard++) {
      const phase = site.construction!.phase;
      if (Object.entries(currentBuildingStage(site)!.needs).some(([id, n]) => (phase.supplied[id] ?? 0) < n)) supply(site, who);
      who.needs!.energy = 100;
      expect(run(`build work #${site.id}`, who)).toContain("You work on");
    }
    expect(site.construction!.phase).toBeUndefined();
  };
  return { s, me, run, give, start, supply, finish };
}
const groundUnits = (s: AreaState, id: string) => s.here().filter(e => e.template === id).reduce((n, e) => n + (e.item?.qty ?? 1), 0);

describe("permanent building projects", () => {
  it("reports a four-second cooldown only for successful building work", () => {
    const { s, me, run, start, supply } = setup(), site = start();
    run(`build work #${site.id}`);
    expect(me.attrs?.buildingWorkedAt).toBeUndefined();
    supply(site); run(`build work #${site.id}`);
    const at = Number(me.attrs!.buildingWorkedAt), work = site.construction!.phase!.work;
    expect(CONSTRUCTION.intervalMs).toBe(4000);
    expect(readyIn(s, me, at, NOW)).toEqual({ ms: 4000, total: 4000, why: "building" });
    expect(readyIn(s, structuredClone(me), at + 2500, NOW)).toEqual({ ms: 1500, total: 4000, why: "building" });
    runCommand(s, me, `build work #${site.id}`, { now: NOW, realNow: at + 3999 });
    expect(site.construction!.phase!.work).toBe(work); expect(me.attrs!.buildingWorkedAt).toBe(at);
    expect(readyIn(s, me, at + 4000, NOW).ms).toBe(0);
    expect(plain(runCommand(s, me, `build work #${site.id}`, { now: NOW, realNow: at + 4000 }).messages.map(m => m.text).join("\n"))).toContain("You work on");
    expect(me.attrs!.buildingWorkedAt).toBe(at + 4000);
  });
  it.each(Object.keys(BUILDING_PLANS) as BuildingMaterial[])("builds a %s structure through supplied stages and provides shelter only when finished", material => {
    const { s, me, run, start, supply, finish } = setup();
    const site = start(material);
    expect(site.container!.closed).toBe(true); expect(shelterHere(s)).toBe(false);
    expect(run(`open #${site.id}`)).toContain("unfinished");
    expect(run(`build work #${site.id}`)).toContain("still needs");
    supply(site);
    const energy = me.needs!.energy!;
    expect(run(`build work #${site.id}`)).toContain("You work on");
    expect(me.needs!.energy).toBe(energy - CONSTRUCTION.energy);
    expect(shelterHere(s)).toBe(false);
    finish(site);
    expect(site.construction!.rooms).toBe(1);
    expect(site.container!.capacity).toBe(BUILDING_PLANS[material].capacity);
    expect(shelterHere(s)).toBe(true);
    run("rest"); expect(placeOf(s, me).cover).toBe("inside");
    expect(site.desc).toContain("dry interior");
    expect(run(`build work #${site.id}`)).toContain("finished");
  });

  it("accepts partial supplies without taking surplus or equipped gear", () => {
    const { s, me, run, give, start } = setup(); const site = start();
    give("building_stone", 2); const heldPlank = give("plank"), spare = give("plank");
    me.equipment = { weapon: heldPlank.id };
    expect(run(`build supply #${site.id}`)).toContain("You add");
    expect(site.construction!.phase!.supplied).toEqual({ building_stone: 2, plank: 1 });
    expect(s.get(heldPlank.id)).toBe(heldPlank); expect(s.get(spare.id)).toBeUndefined();
    expect(run(`build work #${site.id}`)).toContain("still needs");
    give("building_stone", 10); give("plank", 3);
    run(`build supply #${site.id}`);
    expect(s.countOf(me.id, "building_stone")).toBe(8);
    expect(s.countOf(me.id, "plank")).toBe(3);
    expect(run(`build supply #${site.id}`)).toContain("already has");
  });

  it("does not consume another player's protected ground supplies", () => {
    const { s, me, run, start } = setup(); const site = start();
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    const stone = s.spawn("building_stone", { area: s.area.id }, NOW, { item: { ...TEMPLATES.building_stone!.item!, qty: 4 } });
    respectPlayerItem(s, other, stone);
    expect(run(`build supply #${site.id}`)).toContain("none of the missing");
    expect(s.get(stone.id)!.item!.qty).toBe(4);
    expect(site.construction!.phase!.supplied).toEqual({});
    expect(run(`build supply #${site.id}`, other)).toContain("You add");
    expect(site.construction!.phase!.supplied.building_stone).toBe(4);
    expect(s.get(stone.id)).toBeUndefined();
    expect(site.construction!.owner).toBe(me.id);
  });

  it("shares saved progress and deliveries with another builder across a reload", () => {
    const { s, me, run, start, supply } = setup(); const site = start(); supply(site);
    run(`build work #${site.id}`);
    expect(site.construction!.phase!.work).toBeGreaterThan(0);
    const saved = JSON.parse(JSON.stringify(site.construction));
    const loaded = new AreaState(s.area, s.config, scripted([20])); loaded.now = NOW;
    for (const e of s.entities.values()) loaded.add(JSON.parse(JSON.stringify(e)));
    loaded.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    const other = newPlayer(loaded, "Bo", NOW); login(loaded, other.id, NOW); loaded.give(other, "shovel", NOW);
    expect(loaded.get(site.id)!.construction).toEqual(saved);
    const text = plain(runCommand(loaded, other, `build work #${site.id}`, { now: NOW, realNow: NOW + 100000 }).messages.map(m => m.text).join(" "));
    expect(text).toContain("You work on");
    expect(loaded.get(site.id)!.construction!.phase!.stage).toBe(1);
    expect(loaded.get(site.id)!.construction!.owner).toBe(me.id);
    expect(loaded.get(site.id)!.construction!.installed.building_stone).toBe(4);
  });

  it("requires tools and energy, and cannot gain work by spamming", () => {
    const { s, me, run, start, supply, give } = setup(); const site = start(); supply(site);
    for (const e of s.held(me.id)) if (e.template === "shovel") s.remove(e.id);
    const before = JSON.parse(JSON.stringify(site.construction));
    expect(run(`build work #${site.id}`)).toContain("digging tool");
    expect(site.construction).toEqual(before);
    give("shovel"); me.needs!.energy = 0;
    expect(run(`build work #${site.id}`)).toContain("Rest first");
    expect(site.construction).toEqual(before);
    me.needs!.energy = 100; run(`build work #${site.id}`);
    const progress = site.construction!.phase!.work, energy = me.needs!.energy;
    expect(run(`build work #${site.id}`, me, false)).toContain("few seconds");
    expect(site.construction!.phase!.work).toBe(progress); expect(me.needs!.energy).toBe(energy);
    expect(s.held(me.id).find(e => e.template === "shovel")!.attrs!.worn).toBeGreaterThan(0);
  });

  it("accepts a garden trowel for masonry at a slower work rate", () => {
    const { s, me, run, start, supply, give } = setup(); const site = start("stone"); supply(site);
    while (site.construction!.phase!.stage === 0) { me.needs!.energy = 100; run(`build work #${site.id}`); }
    supply(site);
    for (const e of s.held(me.id)) if (e.template === "masonry_trowel") s.remove(e.id);
    give("hand_trowel"); run(`build work #${site.id}`);
    expect(site.construction!.phase!.work).toBe(1);
    give("masonry_trowel"); run(`build work #${site.id}`);
    expect(site.construction!.phase!.work).toBeGreaterThan(2);
  });

  it("prevents dismantling the only building during combat, even without naming it", () => {
    const { s, me, run, start } = setup(); const site = start();
    const raider = s.spawn("raider", { area: s.area.id }, NOW); (raider.attrs ??= {}).target = me.id;
    expect(run("dismantle")).toContain("fight");
    expect(s.get(site.id)).toBe(site);
    s.remove(raider.id);
    expect(run("build STATUS")).toContain("Construction, stage 1/3");
    expect(run("dismantle")).toContain("You take down");
    expect(s.get(site.id)).toBeUndefined();
  });

  it("refuses unsuitable sites, combat, and active travel", () => {
    const { s, me, run } = setup();
    s.area.safe = true; expect(run("build wood")).toContain("shared settlement");
    s.area.safe = false; s.area.outdoor = false; expect(run("build wood")).toContain("open ground");
    s.area.outdoor = true;
    const raider = s.spawn("raider", { area: s.area.id }, NOW); (raider.attrs ??= {}).target = me.id;
    expect(run("build wood")).toContain("fight"); s.remove(raider.id);
    (me.attrs ??= {}).trip = { goal: { kind: "way", dir: "north", verb: "go" }, area: s.area.id, until: NOW + HOUR, total: HOUR };
    expect(run("build wood")).toContain("Stop travelling"); delete me.attrs.trip;
    s.area.journeyStop = { origin: "a", destination: "b", kind: "rest" };
    expect(run("build wood")).toContain("temporary stop");
    expect(constructionSites(s)).toEqual([]);
  });
});

describe("expansion, storage, and salvage", () => {
  it("adds mixed-material rooms and a workshop with a usable crafting bench", () => {
    const { s, me, run, start, finish, give } = setup(); const site = start(); finish(site);
    const original = site.container!.capacity;
    expect(run(`build expand #${site.id} stone workshop`)).toContain("stone workshop addition");
    expect(shelterHere(s)).toBe(true); expect(site.container!.capacity).toBe(original); expect(workbenchHere(s)).toBe(false);
    finish(site);
    expect(workbenchHere(s)).toBe(true);
    expect(s.here().some(e => e.template === "workbench")).toBe(false);
    expect(site.construction!.rooms).toBe(2);
    expect(site.container!.capacity).toBe(original + 60);
    give("plank", 3); give("nails");
    expect(run("craft crate")).toContain("You make");
    expect(run(`build expand #${site.id} brick storage`)).toContain("brick storage addition"); finish(site);
    expect(site.container!.capacity).toBe(original + 240);
    expect(site.construction!.additions).toEqual([{ kind: "workshop", material: "stone" }, { kind: "storage", material: "brick" }]);
    expect(run(`build expand #${site.id} wood workshop`)).toContain("already has a working workshop");
    expect(me.skills?.building?.xp).toBeGreaterThan(0);
  });

  it("requires owner or party approval for expansion while allowing anyone to contribute", () => {
    const { s, me, run, start, finish } = setup(); me.player!.group = "builders";
    const site = start(); finish(site);
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    expect(run(`build expand #${site.id} wood room`, other)).toContain("Only Ana");
    other.player!.group = "builders";
    expect(run(`build expand #${site.id} wood room`, other)).toContain("addition");
    expect(run(`build expand #${site.id} brick room`)).toContain("Finish the current");
    delete other.player!.group;
    expect(run(`build cancel #${site.id}`, other)).toContain("Only Ana");
    expect(run(`dismantle #${site.id}`, other)).toContain("owner or building party");
  });

  it("keeps storage ownership through a rename and leaving a party", () => {
    const { s, me, run, start, finish, give } = setup(); me.player!.group = "builders";
    const site = start(); finish(site); give("knife");
    expect(run(`put knife in #${site.id}`)).toContain("put");
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    expect(stashLock(site, other)).toBeTruthy();
    me.name = "Ana Renamed"; delete me.player!.group;
    expect(stashLock(site, me)).toBeUndefined();
    expect(run(`loot #${site.id}`)).toContain("knife");
    expect(lootView(s, me)?.items.some(e => e.name.includes("knife"))).toBe(true);
    expect(run(`build expand #${site.id} wood room`)).toContain("addition");
    expect(site.construction!.owner).toBe(me.id);
  });

  it("refunds unused stage deliveries fully and installed materials only partly, once", () => {
    const { s, me, run, start, supply } = setup(); const site = start(); supply(site);
    run(`build work #${site.id}`); run(`build work #${site.id}`);
    expect(site.construction!.phase!.stage).toBe(1); supply(site);
    expect(run(`dismantle #${site.id}`)).toContain("Unused deliveries");
    expect(s.get(site.id)).toBeUndefined();
    expect(groundUnits(s, "building_stone")).toBe(2);
    expect(groundUnits(s, "plank")).toBe(9);
    expect(groundUnits(s, "nails")).toBe(2);
    const before = groundUnits(s, "plank"); run(`dismantle #${site.id}`);
    expect(groundUnits(s, "plank")).toBe(before);
    expect(lootView(s, me)?.items.length).toBeGreaterThan(0);
  });

  it("cancels an expansion without removing completed rooms or stored possessions", () => {
    const { s, run, start, finish, supply, give } = setup(); const site = start(); finish(site);
    const knife = give("knife"); run(`put knife in #${site.id}`);
    const capacity = site.container!.capacity;
    run(`build expand #${site.id} brick room`); supply(site);
    expect(run(`build cancel #${site.id}`)).toContain("existing rooms stay usable");
    expect(site.construction!.phase).toBeUndefined(); expect(site.construction!.rooms).toBe(1);
    expect(knife.loc.in).toBe(site.id); expect(site.container!.capacity).toBe(capacity);
    expect(groundUnits(s, "building_stone")).toBe(8);
    run(`build cancel #${site.id}`); expect(groundUnits(s, "building_stone")).toBe(8);
    run(`dismantle #${site.id}`);
    expect(s.get(knife.id)).toBe(knife); expect(knife.loc.area).toBe(s.area.id);
  });

  it("anchors an outdoor base only after completion and keeps base rooms usable", () => {
    const { s, me, run, start, finish } = setup(); const site = start();
    expect(run("base claim")).toContain("Out in the open");
    finish(site);
    expect(run("base claim Workshop Home")).toContain("You claim");
    expect(baseHere(s)?.owner).toBe(me.name);
    expect(run(`dismantle #${site.id}`)).toContain("Abandon this base");
    expect(run(`build expand #${site.id} wood room`)).toContain("addition");
  });

  it("caps sites and rooms without consuming materials", () => {
    const { s, me, run, start, finish } = setup(); const site = start();
    expect(run("build stone")).toContain("Finish or dismantle");
    finish(site); site.construction!.rooms = CONSTRUCTION.maxRooms;
    expect(run(`build expand #${site.id} wood room`)).toContain("already has 6 rooms");
    expect(site.construction!.phase).toBeUndefined();
    for (let i = 1; i < CONSTRUCTION.maxSites; i++) {
      const other = newPlayer(s, `Builder${i}`, NOW); login(s, other.id, NOW); expect(run("build wood", other)).toContain("mark out");
    }
    expect(run("build wood", me)).toContain("no room for another");
  });
});

describe("construction supplies and discovery", () => {
  it("makes stone gatherable outdoors and bricks recoverable from real rubble", () => {
    const { s, me, run } = setup();
    expect(resourcesOf(s.area)).toContain("stone"); expect(resourcesOf(s.area)).not.toContain("bricks");
    expect(run("search for stone")).toContain("building stone"); run("collect all");
    expect(s.countOf(me.id, "building_stone")).toBeGreaterThan(0);
    s.area.name = "Collapsed brick workshop"; s.area.desc = "Brick rubble lies beside the remains of a wall.";
    expect(resourcesOf(s.area)).toContain("bricks");
    expect(run("search for bricks")).toContain("salvaged brick");
    expect(resourceFinds(s.area, "bricks").some(e => e.template === "salvaged_brick")).toBe(true);
    s.area.finds = { resources: { stone: [] } };
    expect(resourceFinds(s.area, "stone")).toEqual([]);
  });

  it("adds construction wares to saved suppliers without refilling existing stock", () => {
    const { s } = setup();
    for (const id of CONSTRUCTION_STOCK) expect(TEMPLATES[id], id).toBeDefined();
    const trader = s.spawn("toolsmith", { area: s.area.id }, NOW);
    trader.attrs = { ...trader.attrs, sells: ["plank"], stock: { plank: 2 }, stockAt: NOW };
    delete trader.attrs.constructionStockV1;
    restock(s, trader, NOW);
    expect(trader.attrs.sells).toContain("building_stone"); expect(trader.attrs.sells).toContain("salvaged_brick");
    expect(trader.attrs.sells).toContain("mortar_mix"); expect(trader.attrs.sells).toContain("roofing_felt");
    expect(stockOf(s, trader, "plank")).toBe(2);
    const once = JSON.stringify(trader.attrs.sells); restock(s, trader, NOW);
    expect(JSON.stringify(trader.attrs.sells)).toBe(once);
  });

  it("offers contextual building commands and leaves state unchanged when suggesting", () => {
    const { s, me, run, start, supply } = setup();
    expect(pickerTargets(s, me, NOW).buildings.some(o => o.fill === "wood")).toBe(true);
    const site = start(); supply(site);
    const saved = JSON.stringify([...s.entities.values()]);
    const options = pickerTargets(s, me, NOW).buildings;
    expect(options.some(o => o.fill === `work #${site.id}`)).toBe(true);
    expect(options.some(o => o.fill === `supply #${site.id}`)).toBe(false);
    expect(JSON.stringify([...s.entities.values()])).toBe(saved);
    expect(run("help construction")).toContain("build supply");
    expect(run("build plans")).toContain("brick house");
  });
});
