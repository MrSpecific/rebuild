import { describe, expect, it } from "vitest";
import { findRoute, setWorldLookup } from "../src/engine/bookmarks";
import { CHARACTERS } from "../src/engine/characters";
import { TEMPLATES } from "../src/engine/content";
import { QUESTS } from "../src/engine/quests";
import { NORTH_AREAS, NORTH_QUESTS, NORTH_TEMPLATES, NORTH_ZONES } from "../src/world/north";
import { MISSING_NORTH_WAYS, ZONES, allAreas, getArea } from "../src/world/world";

setWorldLookup(getArea);
const north = allAreas().filter((a) => NORTH_AREAS.some((n) => n.id === a.id));

describe("Washington, north to the Canadian line", () => {
  it("joins every road, rail line and ferry it means to", () => {
    expect(MISSING_NORTH_WAYS).toEqual([]);
  });

  it("is in the Pacific Northwest, with real coordinates and something to look at everywhere", () => {
    for (const z of NORTH_ZONES) expect(ZONES.find((x) => x.id === z.id)?.region).toBe("pacific_northwest");
    expect(north.length).toBe(NORTH_AREAS.length);
    for (const a of north) {
      expect(a.coords!.lat, a.id).toBeGreaterThan(45.5);
      expect(a.coords!.lat, a.id).toBeLessThan(49.01);
      expect(a.coords!.lon, a.id).toBeGreaterThan(-123.2);
      expect(a.coords!.lon, a.id).toBeLessThan(-121.6);
      expect(a.desc.length, a.id).toBeGreaterThanOrEqual(100);
      expect(a.scenery?.length, a.id).toBeGreaterThan(0);
      expect(a.exits.length, a.id).toBeGreaterThan(0);
    }
  });

  it("can be reached from Portland four ways, and from the Gorge", () => {
    const one = (from: string, to: string) => expect(getArea(from)?.exits.some((x) => x.to === to), `${from} -> ${to}`).toBe(true);
    one("pdx_interstate_bridge", "wa_vancouver_waterfront");
    one("pdx_airport", "wa_glenn_jackson");
    one("pdx_sauvie_lake", "wa_ridgefield");
    one("pdx_linnton", "or_st_helens");
    one("gorge_stevenson", "wa_cape_horn");
    expect(findRoute("pdx_pioneer_square", "wa_peace_arch")).toBeDefined();
    expect(findRoute("wa_peace_arch", "pdx_pioneer_square")).toBeDefined();
    expect(findRoute("wa_friday_harbor", "wa_ape_cave")).toBeDefined();
  });

  it("keeps the old Interstate Bridge shut until Portland and Vancouver open it, both ways", () => {
    const south = getArea("pdx_interstate_bridge")!.exits.find((x) => x.to === "wa_vancouver_waterfront")!;
    const back = getArea("wa_vancouver_waterfront")!.exits.find((x) => x.to === "pdx_interstate_bridge")!;
    expect(south.opensWhen).toBe("flag:pdx_bridge_open");
    expect(back.opensWhen).toBe("flag:pdx_bridge_open");
  });

  it("has people who stay put, with stories and work, in the places they belong to", () => {
    const fixed = Object.keys(NORTH_TEMPLATES).filter((id) => NORTH_TEMPLATES[id]?.npc?.roams === false);
    expect(fixed.length).toBeGreaterThanOrEqual(8);
    for (const id of fixed) {
      expect(TEMPLATES[id], id).toBeDefined();
      expect(CHARACTERS[id], id).toBeDefined();
      expect(north.some((a) => a.spawns?.some((s) => s.template === id)), `${id} has a home`).toBe(true);
    }
    for (const q of Object.values(NORTH_QUESTS)) {
      expect(QUESTS[q.id]).toBeDefined();
      expect(TEMPLATES[q.giver], q.id).toBeDefined();
      for (const o of q.objectives) if ("area" in o && o.area) expect(getArea(o.area), `${q.id} ${o.area}`).toBeDefined();
      for (const o of q.objectives) if ("template" in o && o.template) expect(TEMPLATES[o.template], `${q.id} ${o.template}`).toBeDefined();
      for (const it of q.rewards.items ?? []) expect(TEMPLATES[it], `${q.id} reward ${it}`).toBeDefined();
    }
  });

  it("puts the factions where players can find them", () => {
    const faction = (room: string, f: string) => expect(getArea(room)!.spawns?.some((s) => TEMPLATES[s.template]?.attrs?.faction === f), `${room} ${f}`).toBe(true);
    faction("wa_fort_vancouver", "vancouver");
    faction("wa_jblm_gate", "continuity");
    faction("wa_tacoma_port", "council");
    faction("wa_peace_arch", "canada");
  });
});
