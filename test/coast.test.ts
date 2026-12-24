import { describe, expect, it } from "vitest";
import { findRoute, setWorldLookup } from "../src/engine/bookmarks";
import { CHARACTERS } from "../src/engine/characters";
import { TEMPLATES } from "../src/engine/content";
import { QUESTS } from "../src/engine/quests";
import { COAST_AREAS, COAST_QUESTS, COAST_RIDES, COAST_TEMPLATES, COAST_WATERS, COAST_ZONES, SAUVIE_MORE } from "../src/world/coast";
import { MISSING_COAST_WAYS, ZONES, allAreas, getArea } from "../src/world/world";

setWorldLookup(getArea);
const ours = [...COAST_AREAS, ...SAUVIE_MORE].map((a) => getArea(a.id)!);

describe("west to Astoria and the Oregon coast", () => {
  it("joins every road, trail and boat it means to", () => {
    expect(MISSING_COAST_WAYS).toEqual([]);
  });

  it("is in the Pacific Northwest, with real coordinates and something to look at everywhere", () => {
    for (const z of COAST_ZONES) expect(ZONES.find((x) => x.id === z.id)?.region).toBe("pacific_northwest");
    for (const a of ours) {
      expect(a, "registered").toBeDefined();
      expect(a.coords!.lat, a.id).toBeGreaterThan(43.8);
      expect(a.coords!.lat, a.id).toBeLessThan(46.4);
      expect(a.coords!.lon, a.id).toBeGreaterThan(-124.2);
      expect(a.coords!.lon, a.id).toBeLessThan(-122.7);
      expect(a.desc.length, a.id).toBeGreaterThanOrEqual(100);
      expect(a.scenery?.length, a.id).toBeGreaterThan(0);
      expect(a.exits.length, a.id).toBeGreaterThan(0);
    }
  });

  it("can be reached from Portland four ways, and from Longview", () => {
    const one = (from: string, to: string) => expect(getArea(from)?.exits.some((x) => x.to === to), `${from} -> ${to}`).toBe(true);
    one("pdx_zoo", "or_banks");
    one("pdx_multnomah_village", "or_van_duzer");
    one("or_rainier", "or_clatskanie");
    one("wa_longview", "wa_cathlamet");
    one("pdx_sauvie_warrior_rock", "or_st_helens");
    expect(findRoute("pdx_pioneer_square", "or_dunes")).toBeDefined();
    expect(findRoute("or_dunes", "pdx_pioneer_square")).toBeDefined();
    expect(findRoute("pdx_sauvie_bridge", "pdx_sauvie_warrior_rock")).toBeDefined();
  });

  it("has people who stay put, with stories and work", () => {
    const fixed = Object.keys(COAST_TEMPLATES).filter((id) => COAST_TEMPLATES[id]?.npc?.roams === false);
    expect(fixed.length).toBeGreaterThanOrEqual(7);
    for (const id of fixed) {
      expect(CHARACTERS[id], id).toBeDefined();
      expect(ours.some((a) => a.spawns?.some((s) => s.template === id)), `${id} has a home`).toBe(true);
    }
    for (const q of Object.values(COAST_QUESTS)) {
      expect(QUESTS[q.id]).toBeDefined();
      for (const o of q.objectives) if ("area" in o && o.area) expect(getArea(o.area), `${q.id} ${o.area}`).toBeDefined();
      for (const o of q.objectives) if ("template" in o && o.template) expect(TEMPLATES[o.template], `${q.id} ${o.template}`).toBeDefined();
      for (const it of q.rewards.items ?? []) expect(TEMPLATES[it], `${q.id} reward ${it}`).toBeDefined();
    }
  });

  it("says where boats can go and where rides turn up, in real outdoor rooms", () => {
    for (const w of COAST_WATERS) for (const s of w.stops) expect(getArea(s)?.outdoor, `${w.water}: ${s}`).toBe(true);
    for (const r of COAST_RIDES) {
      expect(getArea(r.area)?.outdoor, r.area).toBe(true);
      for (const n of r.needs ?? []) expect(TEMPLATES[n], `${r.area} needs ${n}`).toBeDefined();
    }
    const fuel = ours.filter((a) => a.finds && !a.finds.easy?.includes("fuel_can") && [...a.finds.medium ?? [], ...a.finds.hard ?? []].includes("fuel_can"));
    expect(fuel.length).toBeGreaterThan(0);
  });

  it("puts the factions where players can find them", () => {
    const faction = (room: string, f: string) => expect(getArea(room)!.spawns?.some((s) => TEMPLATES[s.template]?.attrs?.faction === f), `${room} ${f}`).toBe(true);
    faction("or_tongue_point", "canada");
    faction("or_air_station", "continuity");
    faction("or_astoria_cannery", "council");
    faction("or_creamery", "commons");
    faction("or_wilson_river", "redoubt");
  });

  it("leaves no room unreachable", () => {
    expect(allAreas().length).toBeGreaterThan(0);
    for (const a of ours) expect(findRoute("pdx_pioneer_square", a.id), a.id).toBeDefined();
  });
});
