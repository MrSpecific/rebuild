import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { restock, stockOf } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { encounterPool } from "../src/engine/npc-encounters";
import { NEW_NPCS, NPC_HOMES } from "../src/engine/npc-expansion";
import { FRONTIER_NPCS } from "../src/engine/npc-frontier";
import type { Backstory } from "../src/engine/dialog";
import { balance } from "../src/engine/currencies";
import { skillLevel } from "../src/engine/progression";
import { prepareRadioOperators } from "../src/engine/radio-encounters";
import { attitudeOf, onAssault, relationship } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { advanceWildlife, onWildlifeKilled, respawn } from "../src/engine/sim";
import { AreaState, Out } from "../src/engine/state";
import type { Skill } from "../src/engine/types";
import { observeArea } from "../src/engine/world-actions";
import { getArea, ZONES } from "../src/world/world";

const NOW = 1008 * HOUR + 12 * HOUR;
function room(id: string) {
  const s = new AreaState(structuredClone(getArea(id)!), withConfig(), scripted([20]));
  s.zones = ZONES; initArea(s, NOW); return s;
}
const traders = Object.keys(NEW_NPCS).filter(id => NEW_NPCS[id]!.npc!.role === "trader");
const animals = Object.keys(NPC_HOMES).filter(id => NPC_HOMES[id]!.wildlife);

describe("authored NPC expansion", () => {
  it("spawns every type with usable equipment, valid wares and bounded skills", () => {
    for (const [id, template] of Object.entries(NEW_NPCS)) {
      const s = room(NPC_HOMES[id]!.area);
      const npc = s.here().find(e => e.template === id)!;
      expect(npc, id).toBeDefined();
      const references = [...(template.inventory ?? []), ...(template.npc!.loot ?? []), ...((template.attrs?.sells as string[] | undefined) ?? []), ...(template.sidearm?.guns ?? [])];
      for (const ref of references) expect(TEMPLATES[ref]?.item, `${id}: ${ref}`).toBeDefined();
      if (template.wield) expect(s.get(npc.equipment!.weapon!)?.weapon, id).toBeDefined();
      if (template.wear) expect(s.get(npc.equipment!.armor!)?.armor, id).toBeDefined();
      for (const skill of Object.keys(template.skills ?? {}) as Skill[]) {
        expect(skillLevel(s, npc, skill), `${id}: ${skill}`).toBeGreaterThan(0);
        expect(skillLevel(s, npc, skill)).toBeLessThanOrEqual(s.config.progression.skillCap);
      }
      expect(new Set(npc.npc!.idle).size, id).toBeGreaterThanOrEqual(3);
      if (!NPC_HOMES[id]!.wildlife) expect(new Set(npc.npc!.talk).size, id).toBeGreaterThanOrEqual(3);
    }
  });

  it.each(traders)("%s sells its specialty stock through actual buy commands and restocks it", id => {
    const s = room(NPC_HOMES[id]!.area);
    const trader = s.here().find(e => e.template === id)!;
    const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW); s.give(me, "dollars", NOW, 1000);
    restock(s, trader, NOW); // Settle one-time catalog additions before comparing ordinary restocks.
    const wares = [...trader.attrs!.sells as string[]], ware = wares[0]!;
    const before = s.countOf(me.id, ware), stock = stockOf(s, trader, ware);
    const result = handle(s, me.id, `buy ${TEMPLATES[ware]!.name} with cash`, { now: NOW, realNow: NOW });
    expect(result.messages.map(m => plain(m.text)).join("\n")).toContain("You buy");
    expect(s.countOf(me.id, ware)).toBe(before + 1);
    expect(stockOf(s, trader, ware)).toBe(stock - 1);
    restock(s, trader, NOW + 24 * HOUR);
    expect(stockOf(s, trader, ware)).toBe(s.config.trade.stockTarget);
    expect(trader.attrs!.sells).toEqual(wares);
  });

  it.each(["itinerant_tailor", "camp_cook", "caravan_guard", "road_marauder", ...Object.keys(FRONTIER_NPCS)])("%s retains its personal response and memory after transfer", id => {
    const s = room(NPC_HOMES[id]!.area), npc = s.here().find(e => e.template === id)!;
    const me = newPlayer(s, "Ash", NOW);
    onAssault(s, npc, me, NOW);
    const memory = structuredClone(relationship(npc, me));
    const dest = room("fields"), loaded = dest.receive(JSON.parse(JSON.stringify(s.extract(npc.id))))!;
    expect(loaded.name).toBe(npc.name); expect(loaded.keywords).toEqual(npc.keywords);
    expect(loaded.attrs!.backstory).toEqual(npc.attrs!.backstory);
    expect(relationship(loaded, me)).toEqual(memory);
    expect(attitudeOf(loaded, me)).toBe("hostile");
    expect(loaded.npc!.mind!.reaction).toMatchObject({ target: me.id, kind: NEW_NPCS[id]!.npc!.threatResponse });
  });

  it("gives watchers, scouts, and animals distinct detection skills", () => {
    const s = room("fields"), ranger = s.here().find(e => e.template === "trail_ranger")!;
    const scout = s.spawn("rust_scout", { area: s.area.id }, NOW);
    const looter = s.spawn("depot_looter", { area: s.area.id }, NOW);
    const fox = s.spawn("red_fox", { area: s.area.id }, NOW);
    expect(skillLevel(s, ranger, "perception")).toBeGreaterThan(skillLevel(s, looter, "perception"));
    expect(skillLevel(s, scout, "stealth")).toBeGreaterThan(skillLevel(s, looter, "stealth"));
    expect(skillLevel(s, fox, "hearing")).toBeGreaterThan(skillLevel(s, scout, "hearing"));
  });

  it.each(animals)("%s cannot respawn after its local population is exhausted", id => {
    const s = room(NPC_HOMES[id]!.area);
    const index = s.area.spawns!.findIndex(sp => sp.template === id), key = `${s.area.id}:${index}`;
    expect(s.populations[index]).toBe(NPC_HOMES[id]!.wildlife);
    for (const npc of s.here().filter(e => e.template === id)) s.remove(npc.id);
    for (let n = 0; n < NPC_HOMES[id]!.wildlife!; n++) onWildlifeKilled(s, key);
    respawn(s, NOW + 24 * HOUR, new Out());
    expect(s.populations[index]).toBe(0);
    expect(s.here().some(e => e.template === id)).toBe(false);
  });

  it("appends spawners without reassigning saved wildlife populations or cooldowns", () => {
    const s = new AreaState(structuredClone(getArea("fields")!), withConfig(), scripted([20]));
    expect(s.area.spawns!.slice(0, 2).map(sp => sp.template)).toEqual(["rabbit", "deer"]);
    s.loadMeta({ initialized: true, populations: { 0: 0, 1: 1 }, spawnClock: { 0: NOW, 1: NOW }, wildlifeAt: NOW });
    advanceWildlife(s, NOW); respawn(s, NOW, new Out());
    expect(s.populations[0]).toBe(0); expect(s.populations[1]).toBe(1);
    expect(s.spawnClock[0]).toBe(NOW); expect(s.spawnClock[1]).toBe(NOW);
    expect(s.here().some(e => e.template === "rabbit" || e.template === "deer")).toBe(false);
    expect(s.here().some(e => e.template === "trail_ranger")).toBe(true);
    expect(s.here().some(e => e.template === "elk")).toBe(true);
  });

  it("activates the tinker's existing radio only once", () => {
    const s = room("signal_box"), npc = s.here().find(e => e.template === "radio_tinker")!;
    const radio = s.contents(npc.id).find(e => e.radio)!;
    prepareRadioOperators(s); expect(radio.radio!.on).toBe(true);
    expect(s.contents(npc.id).filter(e => e.radio)).toHaveLength(1);
    s.remove(radio.id); prepareRadioOperators(s);
    expect(s.contents(npc.id).filter(e => e.radio)).toHaveLength(0);
  });
});

describe("workers, specialists, and frontier adversaries", () => {
  it.each(Object.keys(FRONTIER_NPCS))("%s speaks from its authored history without needing the GM", id => {
    const s = room(NPC_HOMES[id]!.area), npc = s.here().find(e => e.template === id)!;
    const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
    const story = FRONTIER_NPCS[id]!.attrs!.backstory as Backstory;
    expect(npc.attrs!.backstory).toEqual(story);
    const talk = handle(s, me.id, `talk #${npc.id}`, { now: NOW, realNow: NOW });
    expect(talk.host.some(h => h.type === "gm")).toBe(false);
    const spoken = talk.messages.map(m => plain(m.text)).join("\n");
    expect(npc.npc!.talk!.some(line => spoken.includes(line.replace(/^"|"$/g, "")))).toBe(true);
    if (npc.npc!.temper === "aggressive") {
      const refusal = handle(s, me.id, `ask #${npc.id} about history`, { now: NOW, realNow: NOW });
      expect(refusal.messages.map(m => plain(m.text)).join("\n")).toContain("nothing to say");
      me.stats!.wits = 18;
      handle(s, me.id, "I'm only passing through", { now: NOW, realNow: NOW });
      expect(relationship(npc, me)!.truceUntil).toBeGreaterThan(NOW);
    }
    const ask = handle(s, me.id, `ask #${npc.id} about history`, { now: NOW, realNow: NOW });
    expect(ask.host.some(h => h.type === "gm")).toBe(false);
    expect(ask.messages.map(m => plain(m.text)).join("\n")).toContain(story.past[0]);
  });

  it("keeps each new shop unambiguous and hostiles outside safe areas", () => {
    for (const [id, template] of Object.entries(FRONTIER_NPCS)) {
      const s = room(NPC_HOMES[id]!.area);
      if (template.npc!.role === "trader") expect(s.here().filter(e => e.npc?.role === "trader"), id).toHaveLength(1);
      if (template.npc!.temper === "aggressive") expect(s.area.safe, id).not.toBe(true);
    }
  });

  it("lets the mill toolsmith repair worn equipment through a paid service", () => {
    const s = room("cv_mill_yard"), me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
    s.give(me, "dollars", NOW, 1000);
    const pipe = s.give(me, "pipe", NOW); (pipe.attrs ??= {}).worn = 12;
    const before = balance(s, me, "usd");
    const result = handle(s, me.id, "service repair pipe at toolsmith with cash", { now: NOW, realNow: NOW });
    expect(result.messages.map(m => plain(m.text)).join("\n")).toContain("completes the work");
    expect(pipe.attrs!.worn).toBe(0); expect(balance(s, me, "usd")).toBeLessThan(before);
  });

  it("equips the road marksman with ammunition for the actual rifle", () => {
    const s = room("i_truck_wreck"), npc = s.here().find(e => e.template === "road_marksman")!;
    const gun = s.get(npc.equipment!.weapon!)!;
    expect(gun.weapon!.ammo).toBe("ammo_3030");
    expect(s.countOf(npc.id, gun.weapon!.ammo!)).toBe(4);
  });

  it("gives the watchkeeper one working radio that is not replaced if lost", () => {
    const s = room("bell_tower"), npc = s.here().find(e => e.template === "night_watch")!;
    prepareRadioOperators(s);
    const radio = s.contents(npc.id).find(e => e.radio)!;
    expect(radio.radio).toMatchObject({ on: true, channel: 1 });
    s.remove(radio.id); prepareRadioOperators(s);
    expect(s.contents(npc.id).some(e => e.radio)).toBe(false);
  });

  it.each([
    ["old_bridge", ["feral_dog", "deer"], "bridge_engineer"],
    ["school_gym", ["rat_swarm", "field_medic"], "schoolteacher"],
    ["reeds", ["wild_boar", "rabbit", "deer", "canada_goose"], "marsh_guide"],
    ["cv_mill_yard", ["scrap_prospector"], "toolsmith"],
    ["cv_saw_hall", ["depot_looter"], "rust_breaker"],
  ] as const)("adds residents to saved %s without resetting earlier spawners", (area, previous, added) => {
    const s = new AreaState(structuredClone(getArea(area)!), withConfig(), scripted([20]));
    expect(s.area.spawns!.slice(0, previous.length).map(sp => sp.template)).toEqual(previous);
    const clocks = Object.fromEntries(previous.map((_, i) => [i, NOW]));
    const populations = Object.fromEntries(previous.map((_, i) => [i, 0]));
    s.loadMeta({ initialized: true, populations, spawnClock: clocks, wildlifeAt: NOW });
    advanceWildlife(s, NOW); respawn(s, NOW, new Out());
    for (let i = 0; i < previous.length; i++) {
      expect(s.spawnClock[i]).toBe(NOW);
      expect(s.populations[i]).toBe(0);
    }
    expect(s.here().some(e => e.template === added)).toBe(true);
    expect(s.here().some(e => previous.some(id => e.template === id))).toBe(false);
  });
});

describe("location-appropriate visitors", () => {
  function emptyRoom(id: string) {
    const s = room(id);
    for (const e of s.here().filter(e => e.npc)) s.remove(e.id);
    return s;
  }
  it("chooses visitors by habitat, excludes hostiles from safety and keeps wildlife population-backed", () => {
    const road = emptyRoom("i_onramp"), wild = emptyRoom("fields"), safe = emptyRoom("barge_hall");
    expect(encounterPool(road, false)).toContain("traveling_courier");
    expect(encounterPool(road, true)).toContain("road_marauder");
    expect(encounterPool(wild, false)).toContain("trail_ranger");
    expect(encounterPool(wild, false)).not.toContain("road_marauder");
    expect(encounterPool(safe, false)).toContain("camp_cook");
    expect(encounterPool(safe, false).every(id => TEMPLATES[id]!.npc!.temper !== "aggressive")).toBe(true);
    expect(encounterPool(safe, true)).toEqual([]);
    for (const s of [road, wild, safe]) for (const noisy of [true, false]) {
      const pool = encounterPool(s, noisy);
      for (const animal of animals) expect(pool).not.toContain(animal);
      if (noisy) expect(pool.every(id => TEMPLATES[id]!.npc!.temper === "aggressive")).toBe(true);
    }
  });

  it("respects disabled types, present NPCs and the single-trader interface", () => {
    const s = emptyRoom("i_onramp");
    expect(encounterPool(s, false)).toContain("salvage_mechanic");
    expect(encounterPool(s, false)).toContain("road_marauder");
    s.spawn("scavenger", { area: s.area.id }, NOW);
    s.spawn("traveling_courier", { area: s.area.id }, NOW);
    s.worldFlags["spawn:road_marauder"] = 0;
    const pool = encounterPool(s, false);
    expect(pool).not.toContain("traveling_courier"); expect(pool).not.toContain("road_marauder");
    expect(pool.some(id => TEMPLATES[id]!.npc!.role === "trader")).toBe(false);
  });

  it("draws new specialists and threats from their habitats while keeping settlements safe", () => {
    const water = emptyRoom("marsh_jetty"), road = emptyRoom("i_onramp"), workshop = emptyRoom("cv_mill_yard"), safe = emptyRoom("camp_bunker");
    expect(encounterPool(water, false)).toEqual(expect.arrayContaining(["river_outfitter", "marsh_guide"]));
    expect(encounterPool(water, true)).toContain("marsh_ambusher");
    expect(encounterPool(road, true)).toContain("road_marksman");
    expect(encounterPool(road, true)).not.toContain("marsh_ambusher");
    expect(encounterPool(workshop, false)).toContain("toolsmith");
    expect(encounterPool(safe, false)).toEqual(expect.arrayContaining(["stationer", "schoolteacher", "night_watch"]));
    expect(encounterPool(safe, false).every(id => TEMPLATES[id]!.npc!.temper !== "aggressive")).toBe(true);
    expect(encounterPool(safe, true)).toEqual([]);
    safe.spawn("stationer", { area: safe.area.id }, NOW);
    expect(encounterPool(safe, false).some(id => TEMPLATES[id]!.npc!.role === "trader")).toBe(false);
  });

  it("lets observing introduce a new visitor through the existing encounter limit", () => {
    const s = emptyRoom("i_rest_stop"), me = newPlayer(s, "Ash", NOW);
    s.rng = { ...scripted([20, 1]), pick: items => items.find(item => item === "traveling_courier") ?? items[0] };
    const result = observeArea(s, me, NOW, NOW);
    expect(result.events).toContainEqual(expect.objectContaining({ type: "spawn", data: { template: "traveling_courier", interaction: "observe" } }));
    const visitor = s.here().find(e => e.template === "traveling_courier")!;
    expect(visitor.npc!.spawnedBy).toBe(`${s.area.id}:encounter`);
    s.rng = scripted([20, 1]); observeArea(s, me, NOW + HOUR, NOW + HOUR);
    expect(s.here().filter(e => e.npc?.spawnedBy === `${s.area.id}:encounter`)).toHaveLength(1);
  });
});
