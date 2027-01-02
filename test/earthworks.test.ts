import { describe, expect, it } from "vitest";
import { spotCaches } from "../src/engine/bases";
import { makeCorpse, readyIn } from "../src/engine/combat";
import { apparent, runCommand } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { disposalWater } from "../src/engine/corpse-disposal";
import { DIGGING, diggingGround, earthSites } from "../src/engine/earthworks";
import { initArea, login, newPlayer } from "../src/engine/engine";
import { lootView, offerLoot } from "../src/engine/loot";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { advanceEntity } from "../src/engine/sim";
import { AreaState, Out } from "../src/engine/state";
import { pickerTargets } from "../src/engine/suggest";
import type { AreaDef } from "../src/engine/types";

const NOW = 1020 * HOUR;
function setup(surface: AreaDef["surface"] = "sand", water = true) {
  const s = new AreaState({ id: "earth-test", name: water ? "Pacific Beach" : "Test clearing", desc: water ? "Sand beside the ocean surf." : "Open ground.",
    region: "test", surface, outdoor: true, safe: true, tags: ["lit", ...(water ? ["water"] : [])], exits: [] }, withConfig(), scripted([20]));
  s.now = NOW; initArea(s, NOW);
  const me = newPlayer(s, "Ana", NOW); login(s, me.id, NOW);
  for (const item of s.contents(me.id)) s.remove(item.id);
  let clock = NOW;
  const run = (line: string, who = me, tick = true) => {
    if (tick) clock += 5000;
    return plain(runCommand(s, who, line, { now: NOW, realNow: clock }).messages.map(m => m.text).join("\n"));
  };
  const give = (id: string) => s.give(me, id, NOW);
  const finish = (size = "hole") => {
    const first = run(`dig ${size}`);
    const site = earthSites(s, me).find(e => e.excavation!.size === size && !e.excavation!.sealed)!;
    expect(site, first).toBeDefined();
    for (let i = 0; site.excavation!.work < site.excavation!.required && i < 100; i++) {
      expect(run(`dig #${site.id}`)).toContain("You work through");
    }
    expect(site.excavation!.work).toBe(site.excavation!.required);
    return site;
  };
  const corpse = (template = "deer") => makeCorpse(s, s.spawn(template, { area: s.area.id }, NOW), NOW);
  return { s, me, run, give, finish, corpse };
}

describe("digging in shared ground", () => {
  it("reports a three-second stroke cooldown that matches when digging is accepted again", () => {
    const { s, me, run, give } = setup();
    run("dig grave");
    expect(readyIn(s, me, NOW + 5000, NOW).ms).toBe(0);
    give("shovel"); run("dig grave");
    const at = Number(me.attrs!.dugAt), site = earthSites(s, me)[0]!, work = site.excavation!.work;
    expect(DIGGING.intervalMs).toBe(3000);
    expect(readyIn(s, me, at, NOW)).toEqual({ ms: 3000, total: 3000, why: "digging" });
    // The saved timestamp also gives an accurate bar after reconnecting.
    const saved = structuredClone(me);
    expect(readyIn(s, saved, at + 1500, NOW)).toEqual({ ms: 1500, total: 3000, why: "digging" });
    runCommand(s, me, `dig #${site.id}`, { now: NOW, realNow: at + 2999 });
    expect(site.excavation!.work).toBe(work); expect(me.attrs!.dugAt).toBe(at);
    expect(readyIn(s, me, at + 3000, NOW).ms).toBe(0);
    runCommand(s, me, `dig #${site.id}`, { now: NOW, realNow: at + 3000 });
    expect(site.excavation!.work).toBeGreaterThan(work);
    expect(readyIn(s, me, at + 3000, NOW).ms).toBe(3000);
    me.conditions = { ...me.conditions, stunnedUntil: NOW + 2 * s.config.time.scale * 1000 };
    expect(readyIn(s, me, at + 3000, NOW).why).toBe("stunned");
  });
  it("requires tools, persists work, and finishes sand faster than soil or paving", () => {
    const totals: number[] = [];
    for (const surface of ["sand", "dirt", "pavement"] as const) {
      const { s, me, run, give, finish } = setup(surface);
      expect(run("dig hole")).toMatch(/need a digging tool/);
      expect(earthSites(s, me)).toHaveLength(0);
      give(surface === "pavement" ? "pickaxe" : "shovel");
      const energy = me.needs!.energy!;
      const site = finish();
      totals.push(energy - me.needs!.energy!);
      expect(site.container!.closed).toBe(false);
      expect(run("look hole")).toContain("open hole");
      expect(s.held(me.id).find(e => e.template === (surface === "pavement" ? "pickaxe" : "shovel"))!.attrs!.worn).toBeGreaterThan(0);
    }
    expect(totals[0]).toBeLessThan(totals[1]!);
    expect(totals[1]).toBeLessThan(totals[2]!);
  });

  it("refuses indoor floors and weak tools on hard ground; frozen ground takes more work", () => {
    const { s, run, give } = setup("pavement");
    give("hand_trowel");
    expect(run("dig hole")).toContain("pickaxe or crowbar");
    s.area.outdoor = false;
    expect(run("dig hole")).toContain("no accessible ground");
    s.area.outdoor = true; s.area.surface = "dirt";
    const normal = diggingGround(s)!.effort;
    s.ground = { snowCm: 2, wetMm: 3, ice: true, stream: 0, river: 0, snowChange: 0, dryDays: 0 };
    expect(diggingGround(s)!.effort).toBeGreaterThan(normal);
  });

  it("blocks rapid repeats, low energy, and creating extra holes during a stroke", () => {
    const { s, me, run, give } = setup(); give("shovel");
    run("dig hole");
    const site = earthSites(s, me)[0]!, work = site.excavation!.work, energy = me.needs!.energy;
    expect(run("dig hole", me, false)).toContain("few seconds");
    expect(run("dig new hole", me, false)).toContain("last load");
    expect(site.excavation!.work).toBe(work);
    expect(me.needs!.energy).toBe(energy);
    expect(earthSites(s, me)).toHaveLength(1);
    me.needs!.energy = 0;
    expect(run("dig hole")).toContain("Rest");
    expect(site.excavation!.work).toBe(work);
    expect(run("rest")).not.toContain("too tired");
  });

  it.each(["sand", "pavement"] as const)("finds terrain-appropriate items in %s and protects the pickup offer", surface => {
    const { s, me, give, finish } = setup(surface);
    give(surface === "sand" ? "shovel" : "pickaxe"); s.rng = scripted([3]);
    finish();
    const found = s.here().find(e => e.template === (surface === "sand" ? "razor_clams" : "pipe"));
    expect(found).toBeDefined();
    expect(lootView(s, me)?.items.some(e => e.id === found!.id)).toBe(true);
    expect(me.player!.lootOffer!.choices.find(e => e.id === found!.id)!.npcGraceUntil).toBeGreaterThan(NOW);
  });

  it("does not invent coastal clams on a freshwater sandbank", () => {
    const { s, give, finish } = setup("sand", false); give("shovel"); s.rng = scripted([3]);
    finish();
    expect(s.here().some(e => e.template === "razor_clams")).toBe(false);
    expect(s.here().some(e => e.template === "flint")).toBe(true);
  });

  it("distinguishes wild gravel from rubble in a developed location", () => {
    for (const developed of [false, true]) {
      const { s, give, finish } = setup("gravel", false); give("shovel"); s.rng = scripted([3]);
      if (developed) s.area.tags!.push("loot:scrap");
      finish();
      expect(s.here().some(e => e.template === (developed ? "pipe" : "flint"))).toBe(true);
      expect(s.here().some(e => e.template === (developed ? "flint" : "pipe"))).toBe(false);
    }
  });

  it("finds a rare cache once, with shared cooldowns surviving save/load", () => {
    const { s, me, give, finish, run } = setup(); give("shovel"); s.rng = scripted([1]);
    const first = finish();
    expect(lootView(s, me)?.items).toHaveLength(3);
    const ids = lootView(s, me)!.items.map(e => e.id);
    run(`dig #${first.id}`); run(`fill #${first.id}`); finish();
    expect(lootView(s, me)!.items.map(e => e.id)).toEqual(ids);
    const saved = JSON.parse(JSON.stringify(s.meta()));
    const loaded = new AreaState(s.area, s.config); loaded.loadMeta(saved);
    expect(loaded.interactionClock.digFind).toBe(NOW);
    expect(DIGGING.findInterval).toBeGreaterThan(0);
  });

  it("allows another player to finish the same saved excavation", () => {
    const { s, me, run, give } = setup("dirt"); give("shovel"); run("dig hole");
    const old = earthSites(s, me)[0]!;
    const loaded = new AreaState(s.area, s.config, scripted([20])); loaded.now = NOW;
    for (const e of s.entities.values()) loaded.add(JSON.parse(JSON.stringify(e)));
    loaded.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    const other = newPlayer(loaded, "Ben", NOW); login(loaded, other.id, NOW); loaded.give(other, "shovel", NOW);
    const result = runCommand(loaded, other, `dig #${old.id}`, { now: NOW, realNow: NOW + 20000 });
    expect(result.messages.map(m => m.text).join(" ")).toContain("work through");
    expect(loaded.get(old.id)!.excavation!.work).toBeGreaterThan(old.excavation!.work);
  });

  it("blocks digging while fighting, bound, or travelling, and works at a temporary journey stop", () => {
    const { s, me, run, give } = setup(); give("shovel");
    const enemy = s.spawn("raider", { area: s.area.id }, NOW); (enemy.attrs ??= {}).target = me.id;
    expect(run("dig hole")).toContain("fight");
    s.remove(enemy.id);
    (me.conditions ??= {}).bound = true;
    expect(run("dig hole")).toContain("tied up"); delete me.conditions.bound;
    (me.attrs ??= {}).trip = { goal: { kind: "way", dir: "north", verb: "go" }, area: s.area.id, until: NOW + HOUR, total: HOUR };
    expect(run("dig hole")).toContain("Stop travelling"); delete me.attrs.trip;
    expect(earthSites(s, me)).toHaveLength(0);
    s.area.journeyStop = { origin: "start", destination: "end", kind: "rest" };
    expect(run("dig hole")).toContain("work through");
  });
});

describe("burial and recovery", () => {
  it("buries intact containers, blocks opening/looting through earth, and restores the same items", () => {
    const { s, me, run, give, finish } = setup(); give("shovel"); const hole = finish();
    const bag = give("backpack"), knife = s.spawn("knife", { in: bag.id }, NOW);
    knife.attrs = { ...knife.attrs, worn: 12 };
    const saved = JSON.parse(JSON.stringify(knife));
    expect(run(`bury #${bag.id}`)).toContain("replace the earth");
    expect(bag.loc.in).toBe(hole.id);
    expect(run(`open #${hole.id}`)).toContain("dig up");
    expect(run(`take backpack from #${hole.id}`)).not.toContain("You take");
    expect(run(`loot #${bag.id}`)).toContain("don't see");
    expect(run(`force #${hole.id}`)).toContain("no lock");
    expect(run(`fill #${hole.id}`)).toContain("already filled");
    expect(run(`dig up #${hole.id}`)).toContain("uncovered");
    expect(run(`take #${bag.id}`)).toContain("take");
    expect(bag.loc.in).toBe(me.id);
    expect(knife).toEqual(saved);
  });

  it.each(["deer", "raider"])("offers marked, unmarked, and hidden burial for a %s corpse before moving it", template => {
    const { s, me, give, finish, corpse, run } = setup(); give("shovel"); const grave = finish("grave"); const body = corpse(template);
    const before = me.needs!.energy;
    expect(run(`bury #${body.id}`)).toContain("How will you bury");
    expect(body.loc.area).toBe(s.area.id); expect(me.needs!.energy).toBe(before);
    expect((me.attrs!.menu as { options: string[] }).options).toHaveLength(3);
    expect(run("1")).toContain("need a plank");
    expect(body.loc.area).toBe(s.area.id);
    give("plank");
    expect(run(`bury #${body.id} marked`)).toContain("wooden marker");
    expect(grave.name).toContain("marked grave");
    expect(body.loc.in).toBe(grave.id);
    expect(s.countOf(me.id, "plank")).toBe(0);
  });

  it("requires a grave for bodies and refuses living targets or equipped gear", () => {
    const { s, run, give, finish, corpse } = setup(); give("shovel"); finish();
    expect(run(`bury #${corpse().id} unmarked`)).toContain("finished grave");
    const npc = s.spawn("survivor", { area: s.area.id }, NOW);
    expect(run(`bury #${npc.id}`)).toContain("Living people");
    give("knife"); run("wield knife");
    expect(run("bury knife")).toContain("Unequip");
  });

  it("does not consume equipped wood for a marker or bury an oversized load", () => {
    const { s, me, run, give, finish, corpse } = setup(); give("shovel"); const grave = finish("grave"), body = corpse();
    const plank = give("plank"); me.equipment = { ...me.equipment, weapon: plank.id };
    expect(run(`bury #${body.id} marked`)).toContain("need a plank");
    expect(s.get(plank.id)).toBe(plank); expect(me.equipment.weapon).toBe(plank.id);
    body.item!.weight = 700;
    expect(run(`bury #${body.id} unmarked`)).toContain("will not fit");
    expect(body.loc.area).toBe(s.area.id); expect(grave.excavation!.sealed).toBe(false);
  });

  it("conceals graves from new arrivals, remembers witnesses, and makes searching reveal them", () => {
    const { s, me, run, give, finish, corpse } = setup(); give("shovel"); const grave = finish("grave");
    const witness = newPlayer(s, "Witness", NOW); login(s, witness.id, NOW);
    const body = corpse(); run(`bury #${body.id} hidden`);
    expect(apparent(s, me)).toContain(grave); expect(apparent(s, witness)).toContain(grave);
    const stranger = newPlayer(s, "Stranger", NOW); login(s, stranger.id, NOW);
    expect(apparent(s, stranger)).not.toContain(grave);
    expect(run(`dig up #${grave.id}`, stranger)).not.toContain("work through");
    s.rng = scripted([20]);
    expect(plain(spotCaches(s, stranger, true).messages.map(m => m.text).join(" "))).toContain("disturbed ground");
    expect(apparent(s, stranger)).toContain(grave);
    me.name = "Ana Renamed";
    expect(apparent(s, me)).toContain(grave);
  });

  it("round-trips a concealed grave and nested belongings without resetting identity or location", () => {
    const { s, me, run, give, finish, corpse } = setup(); give("shovel"); const grave = finish("grave"), body = corpse();
    const knife = s.spawn("knife", { in: body.id }, NOW); run(`bury #${body.id} hidden`);
    const loaded = new AreaState(s.area, s.config); loaded.now = NOW;
    for (const e of s.entities.values()) loaded.add(JSON.parse(JSON.stringify(e)));
    loaded.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    expect(loaded.get(grave.id)!.excavation).toEqual(grave.excavation);
    expect(loaded.get(body.id)!.loc).toEqual({ in: grave.id });
    expect(loaded.get(knife.id)!.loc).toEqual({ in: body.id });
    expect(apparent(loaded, loaded.get(me.id)!)).toContain(loaded.get(grave.id));
  });

  it("suggests useful grave actions without leaking hidden sites or offering locks", () => {
    const { s, me, run, give, finish, corpse } = setup(); give("shovel"); const grave = finish("grave"), body = corpse();
    expect(pickerTargets(s, me, NOW).burying?.some(o => o.fill.includes("deer"))).toBe(true);
    expect(pickerTargets(s, me, NOW).claimable?.some(o => /grave|hole/.test(o.fill))).toBe(false);
    run(`bury #${body.id} hidden`);
    const stranger = newPlayer(s, "Visitor", NOW); login(s, stranger.id, NOW); s.give(stranger, "shovel", NOW);
    expect(pickerTargets(s, stranger, NOW).graves).toEqual([]);
    expect(pickerTargets(s, me, NOW).digging?.some(o => o.fill === `up #${grave.id}`)).toBe(true);
  });

  it("keeps corpse belongings buried after decay and brings matching projectiles into the grave", () => {
    const { s, run, give, finish, corpse } = setup(); give("shovel"); const grave = finish("grave"), body = corpse();
    const knife = s.spawn("knife", { in: body.id }, NOW), arrow = s.spawn("pdx_arrow", { area: s.area.id }, NOW);
    (arrow.attrs ??= {}).projectileTarget = body.attrs!.wasId;
    run(`bury #${body.id} unmarked`);
    expect(arrow.loc.in).toBe(body.id);
    advanceEntity(s, body, NOW + 500 * HOUR, new Out());
    expect(s.get(body.id)).toBeUndefined();
    expect(knife.loc.in).toBe(grave.id); expect(arrow.loc.in).toBe(grave.id);
    expect(s.here()).not.toContain(knife);
  });

  it("invalidates old loot offers when a body is buried, and never rerolls a reopened hole", () => {
    const { s, me, run, give, finish, corpse } = setup(); give("shovel"); const grave = finish("grave"), body = corpse();
    const knife = s.spawn("knife", { in: body.id }, NOW); offerLoot(s, me, [knife], new Out());
    run(`bury #${body.id} unmarked`);
    expect(lootView(s, me)).toBeUndefined();
    s.rng = scripted([1]); s.interactionClock.digFind = NOW - HOUR;
    for (let i = 0; grave.excavation!.sealed && i < 10; i++) run(`dig up #${grave.id}`);
    expect(s.here().some(e => e.template === "bandage")).toBe(false);
    expect(body.loc.area).toBe(s.area.id);
    expect(lootView(s, me)?.items.some(e => e.id === knife.id)).toBe(true);
    expect(me.player!.lootOffer!.choices.find(e => e.id === knife.id)!.npcGraceUntil).toBeGreaterThan(NOW);
    expect(run(`loot #${body.id}`)).toContain("knife");
  });

  it("backfills contents without deleting them and removes empty holes", () => {
    const { s, run, give, finish } = setup(); give("shovel"); const hole = finish(), item = give("scrap");
    run(`put scrap in #${hole.id}`);
    expect(run(`fill #${hole.id}`)).toContain("tamp the ground");
    expect(item.loc.in).toBe(hole.id); expect(hole.excavation!.sealed).toBe(true);
    run(`dig up #${hole.id}`); run(`take #${item.id}`); run(`fill #${hole.id}`);
    expect(s.get(hole.id)).toBeUndefined(); expect(s.get(item.id)).toBeDefined();
  });
});

describe("other corpse disposal", () => {
  it("requires a real campfire and sufficient fuel, then burns over time while preserving belongings", () => {
    const { s, me, run, give, corpse } = setup(); const body = corpse("raider"), knife = s.spawn("knife", { in: body.id }, NOW);
    const arrow = s.spawn("pdx_arrow", { area: s.area.id }, NOW); (arrow.attrs ??= {}).projectileTarget = body.attrs!.wasId;
    give("lighter");
    expect(run(`burn #${body.id}`)).toContain("burning campfire");
    const fire = s.spawn("campfire", { area: s.area.id }, NOW); (fire.attrs ??= {}).fire = true;
    expect(run(`burn #${body.id}`)).toContain("pyre needs");
    expect(knife.loc.in).toBe(body.id);
    for (let i = 0; i < 12; i++) give("firewood");
    expect(run(`burn #${body.id}`)).toContain("funeral pyre");
    expect(body.disposal).toBe("burning"); expect(body.fixed).toBe(true); expect(body.attrs?.yields).toBeUndefined();
    expect(knife.loc.area).toBe(s.area.id); expect(arrow.loc.area).toBe(s.area.id);
    expect(lootView(s, me)?.items.some(e => e.id === knife.id)).toBe(true);
    expect(run(`take #${body.id}`)).not.toContain("You take");
    advanceEntity(s, body, NOW + 2 * HOUR, new Out());
    expect(body.name).toContain("ashes");
    expect(body.attrs?.fire).toBeUndefined();
    expect(run(`burn #${body.id}`)).toContain("already");
    expect(s.get(knife.id)).toBeDefined();
  });

  it("lets a funeral pyre be smothered without restoring butcher yields or losing belongings", () => {
    const { s, run, give, corpse } = setup(); const body = corpse();
    s.spawn("campfire", { area: s.area.id }, NOW);
    for (let i = 0; i < 12; i++) give("firewood");
    run(`burn #${body.id}`);
    expect(body.attrs?.fire).toBe(true);
    expect(run(`douse #${body.id}`)).toContain("last flames go out");
    expect(body.attrs?.fire).toBeUndefined(); expect(body.attrs?.yields).toBeUndefined();
    expect(body.name).toContain("charred remains");
  });

  it("preserves equipped wood when building a pyre and clears equipment if an improvised body weapon is disposed of", () => {
    const { s, me, run, give, corpse } = setup(); const body = corpse();
    s.spawn("campfire", { area: s.area.id }, NOW);
    const wood = give("plank"); me.equipment = { ...me.equipment, weapon: wood.id };
    give("firewood");
    expect(run(`burn #${body.id}`)).toContain("pyre needs");
    expect(s.get(wood.id)).toBe(wood); expect(me.equipment.weapon).toBe(wood.id);
    me.equipment.weapon = body.id;
    body.loc = { in: me.id };
    expect(run(`dump #${body.id} in sea`)).toContain("into the sea");
    expect(me.equipment.weapon).toBeUndefined();
  });

  it.each(["river", "lake", "sea"] as const)("allows disposal in a %s and leaves recoverable belongings", water => {
    const { s, me, run, corpse } = setup();
    s.area.fishing = { habitat: water === "sea" ? "surf" : water };
    expect(disposalWater(s)).toBe(water);
    const body = corpse(), knife = s.spawn("knife", { in: body.id }, NOW);
    expect(run(`dump #${body.id} in ${water}`)).toContain(`into the ${water}`);
    expect(s.get(body.id)).toBeUndefined(); expect(knife.loc.area).toBe(s.area.id);
    expect(lootView(s, me)?.items.some(e => e.id === knife.id)).toBe(true);
    expect(run(`dump #${body.id} in ${water}`)).toContain("which corpse");
  });

  it("refuses wells, small streams, the wrong water, and living targets without losing anything", () => {
    const { s, run, corpse } = setup(); const body = corpse();
    expect(run(`dump #${body.id} in river`)).toContain("need access");
    s.area.fishing = { habitat: "stream" };
    expect(run(`dump #${body.id} in water`)).toContain("small creek");
    s.area.fishing = { habitat: "none" };
    expect(run(`dump #${body.id} in water`)).toContain("need access");
    expect(body.loc.area).toBe(s.area.id);
    const alive = s.spawn("survivor", { area: s.area.id }, NOW);
    expect(run(`dump #${alive.id} in water`)).toContain("which corpse");
    expect(s.get(alive.id)).toBeDefined();
  });
});
