import { describe, expect, it } from "vitest";
import { completionWords, repeatApplicable } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { doAction, sceneDesc, sceneMenuOptions } from "../src/engine/interact";
import { advanceLocalOpportunities, eligibleLocalOpportunities, localOpportunityPoint, makeLocalOpportunity, withLocalOpportunities, type LocalOpportunityKind } from "../src/engine/local-opportunities";
import { protectedPickup } from "../src/engine/loot";
import { plain } from "../src/engine/markup";
import { mulberry32, scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { momentPoints } from "../src/engine/talk";
import type { AreaDef, Entity, Outcome } from "../src/engine/types";

const NOW = 1020 * HOUR;
const DRY = { snowCm: 0, wetMm: 0, ice: false, stream: 0, river: 0, snowChange: 0, dryDays: 3 };
const sites: Record<LocalOpportunityKind, Partial<AreaDef>> = {
  windfall: { name: "Cedar Woods", desc: "Trees above fallen leaves.", tags: ["forest", "lit"] },
  rain_pool: { name: "Grassy Clearing", desc: "A clearing in the grass." },
  river_drift: { name: "Riverbank", desc: "An earthen riverbank beside a river.", tags: ["water", "lit"] },
  loose_sheet: { name: "Loading Yard", desc: "Pavement beside a shed clad in corrugated steel." },
};
const words = (out: Outcome) => plain(out.messages.map(m => m.text).join("\n"));
function setup(kind: LocalOpportunityKind, chance = 1, id = kind as string) {
  const area: AreaDef = { id, name: "Place", desc: "A place.", region: "r", outdoor: true, safe: true,
    tags: ["lit"], exits: [{ dir: "north", to: "elsewhere" }], ...sites[kind] };
  const s = new AreaState(area, withConfig({ minds: { enabled: false }, localOpportunities: { chance } }), scripted([20]));
  s.weather = { condition: kind === "rain_pool" ? "rain" : "clear", tempC: 12, windKph: ["windfall", "loose_sheet"].includes(kind) ? 40 : 5, source: "procedural" };
  s.ground = { ...DRY, river: kind === "river_drift" ? 0.9 : 0, wetMm: kind === "rain_pool" ? 5 : 0 };
  initArea(s, NOW);
  const a = newPlayer(s, "Ash", NOW); login(s, a.id, NOW);
  for (const item of s.contents(a.id)) s.remove(item.id);
  const act = (line: string, actor = a, now = NOW) => handle(s, actor.id, line, { now, realNow: now });
  const run = (line: string, actor = a, now = NOW) => {
    const out = act(line, actor, now);
    expect(out.host.some(h => h.type === "gm"), line).toBe(false);
    return words(out);
  };
  const give = (id: string, n = 1, player = a) => { for (let i = 0; i < n; i++) s.give(player, id, NOW); };
  const other = () => { const p = newPlayer(s, "Bo", NOW); login(s, p.id, NOW); return p; };
  return { s, a, area, run, act, give, other };
}
function restore(s: AreaState) {
  const loaded = new AreaState({ ...s.area, scenery: s.area.scenery?.filter(x => !x.instance) }, s.config, scripted([20]));
  loaded.now = s.now; loaded.weather = structuredClone(s.weather); loaded.ground = structuredClone(s.ground);
  for (const e of s.entities.values()) loaded.add(JSON.parse(JSON.stringify(e)) as Entity);
  loaded.loadMeta(JSON.parse(JSON.stringify(s.meta())));
  return loaded;
}

describe("shared procedural opportunities", () => {
  it.each(Object.keys(sites) as LocalOpportunityKind[])("generates %s from real conditions and exposes existing inspect/action controls", kind => {
    const g = setup(kind), active = g.s.localOpportunities.active!;
    expect(active.kind).toBe(kind);
    expect(active.source.windKph).toBe(g.s.weather!.windKph);
    expect(active.source.river).toBe(g.s.ground!.river);
    expect(g.area.scenery).toBeUndefined(); // no mutation of the authored definition
    expect(g.run("look")).toContain(active.scenery.desc);
    expect(g.run(`inspect ${active.scenery.keywords[0]}`).toLowerCase()).toContain(active.scenery.name);
    expect(sceneMenuOptions(g.s, g.a, active.scenery).length).toBeGreaterThan(0);
    expect(completionWords(g.s, g.a)).toContain(active.scenery.keywords[0]);
    for (const action of active.scenery.actions!) {
      for (const gift of Array.isArray(action.give) ? action.give : action.give ? [action.give] : []) expect(TEMPLATES[gift.template]).toBeDefined();
    }
    const snapshot = structuredClone(g.s.localOpportunities);
    for (let i = 0; i < 12; i++) { g.run("look"); g.run(`inspect ${active.scenery.keywords[0]}`); }
    expect(g.s.localOpportunities).toEqual(snapshot);
    const loaded = restore(g.s);
    expect(loaded.localOpportunities).toEqual(snapshot);
    expect(loaded.area.scenery?.filter(x => x.instance)).toHaveLength(1);
    loaded.area = withLocalOpportunities(loaded, g.area);
    loaded.area = withLocalOpportunities(loaded, loaded.area);
    expect(loaded.area.scenery?.filter(x => x.instance)).toHaveLength(1);
  });

  it("does not invent features in the wrong weather, under shelter, on a bridge or on frozen ground", () => {
    for (const kind of Object.keys(sites) as LocalOpportunityKind[]) {
      const { s } = setup(kind, 0);
      s.area = { ...s.area, outdoor: false };
      expect(eligibleLocalOpportunities(s)).toEqual([]);
      s.area = { ...s.area, outdoor: true, within: "under a roof" };
      expect(eligibleLocalOpportunities(s)).toEqual([]);
      delete s.area.within;
      s.ground!.snowCm = 2;
      expect(eligibleLocalOpportunities(s)).toEqual([]);
      s.ground = { ...DRY };
      s.weather = { ...s.weather!, condition: "clear", windKph: 0 };
      expect(eligibleLocalOpportunities(s)).toEqual([]);
      expect(makeLocalOpportunity(s, kind, NOW)).toBeUndefined();
    }
    const { s } = setup("river_drift", 0);
    s.area.name = "River Bridge";
    expect(eligibleLocalOpportunities(s)).not.toContain("river_drift");
    s.area.name = "Ocean Beach"; s.area.desc = "Sand along the ocean shore.";
    expect(eligibleLocalOpportunities(s)).not.toContain("river_drift");
  });

  it("requires actual metal scenery for salvage and avoids authored keyword collisions", () => {
    const { s, a } = setup("loose_sheet", 0);
    s.area.desc = "An urban plaza."; s.area.tags = ["urban", "lit"];
    expect(eligibleLocalOpportunities(s)).not.toContain("loose_sheet");
    s.area.desc = sites.loose_sheet.desc!;
    s.area.scenery = [{ name: "the original sheet", keywords: ["loose sheet"], desc: "An authored puzzle." }];
    s.config = withConfig({ localOpportunities: { chance: 1 } });
    advanceLocalOpportunities(s, NOW + 6 * HOUR);
    expect(s.localOpportunities.active).toBeUndefined();
    expect(s.area.scenery).toHaveLength(1);
    expect(sceneDesc(s, s.area.scenery[0]!)).toBe("An authored puzzle.");
    expect(a.player!.online).toBe(true);
  });

  it("shares investigation and rewards between players, including after reload", () => {
    const g = setup("river_drift"), b = g.other(), active = g.s.localOpportunities.active!;
    expect(g.run("cut river drift")).toContain("Survey");
    expect(g.run("survey river drift")).toContain("trace the tangled cord");
    expect(g.run("inspect river drift", b)).toContain("bindings have been checked");
    const loaded = restore(g.s), bo = loaded.get(b.id)!;
    loaded.give(bo, "knife", NOW);
    const outcome = handle(loaded, bo.id, "cut river drift", { now: NOW, realNow: NOW });
    expect(words(outcome)).toContain("two armfuls");
    const loot = loaded.here().filter(e => ["firewood", "paracord"].includes(e.template ?? ""));
    expect(loot.filter(e => e.template === "firewood").reduce((n, e) => n + (e.item?.qty ?? 1), 0)).toBe(2);
    expect(loot.every(e => protectedPickup(loaded, e, NOW))).toBe(true);
    expect(loaded.scene[active.key]).toBe("done");
    const before = loaded.here().map(e => e.id).sort();
    expect(words(handle(loaded, g.a.id, "pull river drift", { now: NOW, realNow: NOW }))).toContain("already done");
    expect(loaded.here().map(e => e.id).sort()).toEqual(before);
    expect(localOpportunityPoint(loaded, NOW)!.says).toEqual([active.finished]);
  });

  it("requires empty containers and gives a single shared batch of untreated water", () => {
    const g = setup("rain_pool"), active = g.s.localOpportunities.active!;
    g.give("empty_plastic_bottle");
    const energy = g.a.needs!.energy;
    expect(g.run("fill rainwater hollow")).toContain("You need to carry");
    expect(g.s.countOf(g.a.id, "empty_plastic_bottle")).toBe(1);
    expect(g.a.needs!.energy).toBe(energy);
    g.give("empty_plastic_bottle");
    expect(g.run("fill rainwater hollow")).toContain("boiling or purification");
    expect(g.s.countOf(g.a.id, "empty_plastic_bottle")).toBe(0);
    const water = g.s.here().filter(e => e.template === "murky_water");
    expect(water).toHaveLength(2);
    const b = g.other(); g.give("empty_plastic_bottle", 2, b);
    expect(g.run("fill rainwater hollow", b)).toContain("already done");
    expect(g.s.countOf(b.id, "empty_plastic_bottle")).toBe(2);
    expect(g.s.scene[active.key]).toBe("done");
  });

  it.each(["gather fallen boughs", "chop fallen boughs"])("offers a finite tool-free or tool-assisted harvest through '%s'", command => {
    const g = setup("windfall");
    if (command.startsWith("chop")) g.give("splitting_axe");
    expect(g.run(command)).toContain("firewood");
    const qty = g.s.here().filter(e => e.template === "firewood").reduce((n, e) => n + (e.item?.qty ?? 1), 0);
    expect(qty).toBeGreaterThanOrEqual(command.startsWith("chop") ? 2 : 1);
    expect(g.run("gather fallen boughs", g.other())).toContain("already done");
    expect(g.s.here().filter(e => e.template === "firewood").reduce((n, e) => n + (e.item?.qty ?? 1), 0)).toBe(qty);
  });

  it("shows risks, preserves supplies on failure, and lets another player take a cautious approach", () => {
    const g = setup("loose_sheet"), active = g.s.localOpportunities.active!;
    expect(g.run("inspect loose sheet")).toContain("risk: up to 4 HP");
    g.s.rng = scripted([1]); g.a.stats!.agi = 10; g.a.stats!.hp = 3;
    expect(g.run("pull loose sheet")).toContain("HP -2");
    expect(g.a.stats!.hp).toBe(1);
    expect(g.s.scene[active.key]).toBeUndefined();
    expect(g.s.here().some(e => e.template === "scrap")).toBe(false);
    const energy = g.a.needs!.energy;
    expect(g.run("pull loose sheet")).toContain("reassess");
    expect(g.a.needs!.energy).toBe(energy);
    const b = g.other(); g.give("crowbar", 1, b); g.s.rng = scripted([20]);
    g.run("survey loose sheet", b);
    expect(g.run("pry loose sheet", b)).toContain("usable metal");
    expect(g.s.scene[active.key]).toBe("done");
  });

  it("keeps generated scenery out of gameplay RNG and never rerolls a checked window", () => {
    const g = setup("windfall", 0);
    expect(g.s.localOpportunities.active).toBeUndefined();
    g.s.config = withConfig({ localOpportunities: { chance: 1 } });
    g.s.rng = mulberry32(91); const control = mulberry32(91);
    const loaded = restore(g.s);
    for (let i = 0; i < 30; i++) advanceLocalOpportunities(loaded, NOW + i * 1000);
    expect(loaded.localOpportunities.active).toBeUndefined();
    advanceLocalOpportunities(g.s, NOW + 6 * HOUR);
    expect(g.s.localOpportunities.active?.kind).toBe("windfall");
    expect(g.s.rng.next()).toBe(control.next());
    const same = setup("windfall", 0);
    same.s.config = g.s.config;
    advanceLocalOpportunities(same.s, NOW + 6 * HOUR);
    expect(same.s.localOpportunities.active).toEqual(g.s.localOpportunities.active);
  });

  it("expires bounded scene state while preserving loot and rejects shortcuts from an older instance", () => {
    const g = setup("loose_sheet"), active = g.s.localOpportunities.active!;
    g.run("survey loose sheet");
    const repeat = structuredClone(g.a.player!.repeatAction!);
    g.give("crowbar"); g.run("pry loose sheet");
    const loot = g.s.here().filter(e => e.template === "scrap").map(e => e.id);
    expect(loot.length).toBeGreaterThan(0);
    g.s.scene.authored = "untouched"; g.s.sceneDone["authored:0"] = NOW;
    advanceLocalOpportunities(g.s, active.expires);
    expect(g.s.localOpportunities.active).toBeUndefined();
    expect(g.s.area.scenery?.some(sc => sc.instance === active.id)).toBe(false);
    expect(g.s.scene).toEqual({ authored: "untouched" });
    expect(g.s.sceneDone).toEqual({ "authored:0": NOW });
    for (const id of loot) expect(g.s.get(id)).toBeDefined();
    expect(repeatApplicable(g.s, g.a, repeat, active.expires)).toBe(false);
    advanceLocalOpportunities(g.s, NOW + 72 * HOUR);
    expect(g.s.localOpportunities.active!.id).not.toBe(active.id);
    expect(repeatApplicable(g.s, g.a, repeat, NOW + 72 * HOUR)).toBe(false);
    const before = g.a.needs!.energy;
    const stale = doAction(g.s, g.a, active.scenery, active.scenery.actions![0]!, 0, NOW + 72 * HOUR);
    expect(words(stale)).toContain("no longer here");
    expect(g.a.needs!.energy).toBe(before);
    expect(g.s.area.exits).toEqual(g.area.exits);
  });

  it("allows new players to discover the same stop without rolling a second reward", () => {
    const g = setup("windfall"), active = g.s.localOpportunities.active!;
    g.s.area.journeyStop = { origin: "first", destination: "second", fraction: 0.5, kind: "natural" };
    const b = g.other();
    expect(g.s.localOpportunities.active!.id).toBe(active.id);
    expect(g.run("look", b)).toContain(active.scenery.desc);
    g.run("gather fallen boughs", b);
    expect(g.run("look")).toContain(active.finished);
  });

  it("retires frozen rainwater without refilling it or creating a replacement during cooldown", () => {
    const g = setup("rain_pool"), active = g.s.localOpportunities.active!;
    g.s.ground!.ice = true;
    advanceLocalOpportunities(g.s, NOW + HOUR);
    expect(g.s.localOpportunities.active).toBeUndefined();
    g.s.ground!.ice = false;
    advanceLocalOpportunities(g.s, NOW + 6 * HOUR);
    expect(g.s.localOpportunities.active).toBeUndefined();
    expect(g.s.localOpportunities.nextAt).toBeGreaterThan(active.expires);
  });

  it("does not build an offline backlog and can disable new generation", () => {
    const g = setup("windfall", 0);
    g.s.config = withConfig({ localOpportunities: { chance: 1 } });
    g.a.player!.online = false;
    const later = NOW + 365 * 24 * HOUR;
    advanceLocalOpportunities(g.s, later);
    expect(g.s.localOpportunities.active).toBeUndefined();
    g.a.player!.online = true;
    advanceLocalOpportunities(g.s, later);
    expect(g.s.localOpportunities.active!.created).toBe(later);
    expect(g.s.area.scenery?.filter(sc => sc.instance)).toHaveLength(1);
    g.s.config = withConfig({ localOpportunities: { enabled: false, chance: 1 } });
    advanceLocalOpportunities(g.s, later + 72 * HOUR);
    expect(g.s.localOpportunities.active).toBeUndefined();
  });

  it("keeps bookkeeping bounded across repeated generations", () => {
    const g = setup("windfall");
    for (let n = 0; n < 20; n++) {
      const now = NOW + n * 72 * HOUR;
      advanceLocalOpportunities(g.s, now);
      const active = g.s.localOpportunities.active!;
      g.s.scene[active.key] = "done";
      g.s.sceneDone[`${active.id}:0`] = now;
      (g.a.attrs ??= {}).sceneRetries = { [`${g.s.area.id}:${active.id}`]: now + HOUR };
      advanceLocalOpportunities(g.s, active.expires);
      expect(g.s.scene).toEqual({});
      expect(g.s.sceneDone).toEqual({});
      expect(g.a.attrs!.sceneRetries).toEqual({});
      expect(g.s.area.scenery?.some(sc => sc.instance)).toBe(false);
    }
  });

  it("only offers NPC observations about visible, current shared state", () => {
    const g = setup("river_drift"), npc = g.s.spawn("survivor", { area: g.s.area.id }, NOW);
    const active = g.s.localOpportunities.active!;
    expect(momentPoints(g.s, g.a, npc, NOW).some(p => p.says.includes(active.advice))).toBe(true);
    g.run("talk survivor");
    expect(g.run(localOpportunityPoint(g.s, NOW)!.text)).toContain(active.advice);
    g.run("bye"); g.run("survey river drift");
    expect(localOpportunityPoint(g.s, NOW)!.says).toEqual([active.surveyed]);
    g.give("knife"); g.run("cut river drift");
    expect(localOpportunityPoint(g.s, NOW)!.says).toEqual([active.finished]);
    advanceLocalOpportunities(g.s, active.expires);
    expect(localOpportunityPoint(g.s, active.expires)).toBeUndefined();
  });
});
