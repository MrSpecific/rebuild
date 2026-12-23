import { describe, expect, it } from "vitest";
import { findRoute, setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import { dayCycle, wildHere } from "../src/engine/daylight";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { CHARACTERS } from "../src/engine/characters";
import { TEMPLATES } from "../src/engine/content";
import { QUESTS } from "../src/engine/quests";
import { checkAtlas, placeOf } from "../src/world/atlas";
import { GORGE_AREAS, GORGE_CHARACTERS, GORGE_QUESTS, GORGE_TEMPLATES } from "../src/world/gorge";
import { validateWorld } from "../src/world/validate";
import { ZONES, allAreas, getArea } from "../src/world/world";

setWorldLookup(getArea);
const T0 = 1_000 * HOUR;
const gorge = allAreas().filter((a) => a.id.startsWith("gorge_"));

describe("the Columbia River Gorge", () => {
  it("is in the Pacific Northwest, east of Portland, with real coordinates", () => {
    for (const id of ["gorge_west", "gorge_east"]) expect(ZONES.find((z) => z.id === id)?.region).toBe("pacific_northwest");
    expect(gorge.length).toBe(GORGE_AREAS.length);
    for (const a of gorge) {
      expect(a.coords!.lat, a.id).toBeGreaterThan(45.5);
      expect(a.coords!.lat, a.id).toBeLessThan(45.75);
      expect(a.coords!.lon, a.id).toBeGreaterThan(-122.4);
      expect(a.coords!.lon, a.id).toBeLessThan(-121.5);
      expect(a.desc.length, a.id).toBeGreaterThanOrEqual(100);
      expect(a.scenery?.length, a.id).toBeGreaterThan(0);
      expect(a.finds, a.id).toBeDefined();
    }
  });

  it("can be walked to from Portland and back, out to Hood River", () => {
    expect(findRoute("pdx_x_ne_47th_halsey", "gorge_troutdale")?.length).toBe(1);
    expect(findRoute("pdx_pioneer_square", "gorge_hood_river")).toBeDefined();
    expect(findRoute("gorge_packing_barn", "pdx_pioneer_square")).toBeDefined();
    expect(findRoute("gorge_bridge_of_gods", "gorge_stevenson")).toBeDefined();
  });

  it("has the dam's powerhouse, fish ladder and lock, and the bridge, as rooms of their own", () => {
    for (const id of ["gorge_bonneville", "gorge_powerhouse", "gorge_fish_ladder", "gorge_navigation_lock", "gorge_bridge_of_gods"]) expect(getArea(id), id).toBeDefined();
    expect(placeOf("gorge_powerhouse")).toBe(placeOf("gorge_bonneville"));
  });

  it("has people who stay put, each with a character and their quests registered", () => {
    for (const id of Object.keys(GORGE_TEMPLATES)) expect(TEMPLATES[id], id).toBeDefined();
    for (const id of Object.keys(GORGE_CHARACTERS)) {
      expect(CHARACTERS[id], id).toBe(GORGE_CHARACTERS[id]);
      const homes = gorge.filter((a) => a.spawns?.some((s) => s.template === id));
      expect(homes.length, id).toBe(1);
      expect(homes[0]!.spawns!.find((s) => s.template === id)!.max).toBe(1);
      for (const q of (TEMPLATES[id]!.attrs?.quests as string[] | undefined) ?? []) expect(QUESTS[q], q).toBe(GORGE_QUESTS[q]);
    }
  });

  it("charges a toll on the bridge, and has a quieter way across", () => {
    expect(getArea("gorge_bridge_of_gods")!.exits.find((x) => x.to === "gorge_stevenson")?.fare).toBeDefined();
    expect(getArea("gorge_marine_park")!.exits.find((x) => x.to === "gorge_stevenson")?.hidden).toBeDefined();
  });

  it("has hidden trails, some of them seen from high places", () => {
    const hidden = gorge.flatMap((a) => a.exits.filter((x) => x.hidden).map((x) => `${a.id}:${x.dir}`));
    expect(hidden).toEqual(expect.arrayContaining(["gorge_multnomah_top:west", "gorge_punch_bowl:south", "gorge_oneonta_slot:up"]));
    expect(getArea("gorge_vista_gallery")!.height).toBeGreaterThan(4);
  });

  it("has creeks that can flood", () => {
    for (const [a, b, name] of [["gorge_oneonta", "gorge_oneonta_slot", "Oneonta Creek"], ["gorge_eagle_creek", "gorge_punch_bowl", "Eagle Creek"], ["gorge_sandy_bridge", "gorge_sandy_beach", "the Sandy River"]]) {
      expect(getArea(a!)!.exits.find((x) => x.to === b)?.water?.name, name).toBe(name);
      expect(getArea(b!)!.exits.find((x) => x.to === a)?.water?.name, name).toBe(name);
    }
  });

  it("is clean for the validator and the atlas", () => {
    expect(validateWorld(allAreas(), ZONES).filter((p) => p.includes("gorge_"))).toEqual([]);
    const atlas = checkAtlas(ZONES, getArea);
    expect(atlas.issues).toEqual([]);
  });
});

describe("hidden lanes in Portland", () => {
  it("run out of a few back yards, two ways, and leave every other way alone", () => {
    const lanes = allAreas().filter((a) => a.id.startsWith("pdx_") && a.id.endsWith("_back")).flatMap((a) => a.exits.filter((x) => x.hidden).map((x) => ({ a, x })));
    expect(lanes.length).toBeGreaterThan(20);
    for (const { a, x } of lanes) {
      const there = getArea(x.to)!;
      expect(there.exits.find((y) => y.to === a.id)?.hidden, `${a.id} → ${x.to}`).toBeDefined();
      expect(a.exits.filter((y) => !y.hidden).length).toBeGreaterThan(0);
    }
  });
});

describe("playing the Gorge", () => {
  const at = (id: string) => {
    const s = new AreaState(getArea(id)!, withConfig({}), mulberry32(5));
    s.zones = ZONES;
    initArea(s, T0);
    const p = newPlayer(s, "Ana", T0);
    login(s, p.id, T0);
    p.attrs = { ...(p.attrs ?? {}), noob: false };
    return { s, p };
  };
  const seen = (o: { messages: { to: unknown; text: string }[] }, id: string) => o.messages.filter((m) => Array.isArray(m.to) && m.to.includes(id)).map((m) => plain(m.text)).join("\n");

  it("whoever takes a hidden trail knows the way back along it", () => {
    const { s, p } = at("gorge_multnomah_top");
    p.attrs!.foundExits = ["gorge_multnomah_top:west"];
    const o = handle(s, p.id, "west", { now: T0, realNow: T0 });
    expect(o.transfers[0]).toMatchObject({ to: "gorge_wahkeena" });
    expect(p.attrs!.foundExits).toContain("gorge_wahkeena:up");
  });

  it("goes round the Dodson raiders by the Gorge Trail, and up the river by boat", () => {
    expect(getArea("gorge_horsetail")!.exits.find((x) => x.to === "gorge_bonneville" && x.kind === "trail")).toBeDefined();
    const { s, p } = at("gorge_sternwheeler");
    p.attrs!.flags = ["gorge_free_passage"];
    const out = seen(handle(s, p.id, "east", { now: T0, realNow: T0 }), p.id);
    expect(out).toContain("The trip takes about 2 hours");
    expect(out).toContain("waved aboard for free");
  });

  it("speaks of the land, not the streets, out in the wild", () => {
    expect(dayCycle(12 * HOUR, wildHere(getArea("gorge_latourell")!, ZONES)).text).not.toMatch(/streets|ruins/);
    expect(wildHere(getArea("gorge_cascade_locks")!, ZONES)).toBe(false);
  });
});
