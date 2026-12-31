import { describe, expect, it } from "vitest";
import { findRoute, setWorldLookup } from "../src/engine/bookmarks";
import { CHARACTERS } from "../src/engine/characters";
import { TEMPLATES } from "../src/engine/content";
import { QUESTS } from "../src/engine/quests";
import { OUTWARD_AREAS, OUTWARD_QUESTS, OUTWARD_TEMPLATES, OUTWARD_ZONES } from "../src/world/outward";
import { MISSING_OUTWARD_WAYS, ZONES, getArea } from "../src/world/world";

setWorldLookup(getArea);
const ours = OUTWARD_AREAS.map((a) => getArea(a.id)!);

describe("the regions further out", () => {
  it("join every way they mean to", () => {
    expect(MISSING_OUTWARD_WAYS).toEqual([]);
  });

  it("are in the Pacific Northwest or on the Columbia Plateau, described, with somewhere to go", () => {
    for (const z of OUTWARD_ZONES) expect(ZONES.find((x) => x.id === z.id)?.region).toBe(z.region === "heartland" ? "heartland" : "pacific_northwest");
    for (const a of ours) {
      expect(a.desc.length, a.id).toBeGreaterThanOrEqual(100);
      expect(a.scenery?.length, a.id).toBeGreaterThan(0);
      expect(a.exits.length, a.id).toBeGreaterThan(0);
    }
  });

  it("can all be reached from Portland, and Portland from them", () => {
    for (const a of ours) {
      expect(findRoute("pdx_pioneer_square", a.id), a.id).toBeDefined();
      expect(findRoute(a.id, "pdx_pioneer_square"), a.id).toBeDefined();
    }
  });

  it("have people who stay put, with stories and work", () => {
    const fixed = Object.keys(OUTWARD_TEMPLATES).filter((id) => OUTWARD_TEMPLATES[id]?.npc?.roams === false);
    for (const id of fixed) {
      expect(CHARACTERS[id], id).toBeDefined();
      expect(ours.some((a) => a.spawns?.some((s) => s.template === id)), `${id} has a home`).toBe(true);
    }
    for (const q of Object.values(OUTWARD_QUESTS)) {
      expect(QUESTS[q.id]).toBeDefined();
      expect(TEMPLATES[q.giver], q.id).toBeDefined();
      for (const o of q.objectives) if ("area" in o && o.area) expect(getArea(o.area), `${q.id} ${o.area}`).toBeDefined();
      for (const o of q.objectives) if ("template" in o && o.template) expect(TEMPLATES[o.template], `${q.id} ${o.template}`).toBeDefined();
      for (const it of q.rewards.items ?? []) expect(TEMPLATES[it], `${q.id} reward ${it}`).toBeDefined();
    }
  });

  it("join the valley to Oregon City, Portland and the coast, and Mount Hood and The Dalles to the Gorge", () => {
    const one = (from: string, to: string) => expect(getArea(from)?.exits.some((x) => x.to === to), `${from} -> ${to}`).toBe(true);
    one("lw_oc_main", "or_canby");
    one("pdx_multnomah_village", "or_newberg");
    one("or_van_duzer", "or_mcminnville");
    one("or_newport_bayfront", "or_toledo");
    one("or_florence", "or_mapleton");
    one("gorge_troutdale", "or_sandy");
    one("gorge_hood_river", "or_parkdale");
    one("gorge_hood_river", "or_mosier");
    one("gorge_hood_river", "wa_white_salmon");
    one("wa_white_salmon", "gorge_stevenson");
  });

  it("join the Olympic Peninsula to Kitsap, Olympia and Long Beach, and the Cascades and British Columbia to Seattle and the line", () => {
    const one = (from: string, to: string) => expect(getArea(from)?.exits.some((x) => x.to === to), `${from} -> ${to}`).toBe(true);
    one("wa_kingston", "wa_hood_canal_bridge");
    one("wa_olympia_capitol", "wa_shelton");
    one("wa_long_beach", "wa_raymond");
    one("wa_capitol_hill", "wa_bellevue");
    one("wa_everett", "wa_monroe");
    one("wa_goldendale", "wa_ellensburg");
    one("wa_peace_arch", "bc_white_rock");
    one("wa_sumas", "bc_abbotsford");
    one("wa_port_angeles", "bc_inner_harbour");
  });

  it("join the Blue Mountains to Pendleton, Pilot Rock and Athena", () => {
    const both = (a: string, b: string) => {
      expect(getArea(a)?.exits.some((x) => x.to === b), `${a} -> ${b}`).toBe(true);
      expect(getArea(b)?.exits.some((x) => x.to === a), `${b} -> ${a}`).toBe(true);
    };
    both("or_pendleton_main", "or_deadman_pass");
    both("cv_mill_yard", "or_ukiah");
    both("or_athena", "or_tollgate");
    both("or_union", "or_north_powder");
    expect(findRoute("or_baker_city", "or_pendleton_main")).toBeDefined();
  });

  it("leave islands, rocks and summits open for anyone to build a hideout on", async () => {
    const { OUTWARD_POCKETS } = await import("../src/world/outward");
    const { constructionPlaceProblem } = await import("../src/engine/construction");
    const { AreaState } = await import("../src/engine/state");
    const { withConfig, HOUR } = await import("../src/engine/config");
    const { mulberry32 } = await import("../src/engine/rng");
    const { initArea, newPlayer, login } = await import("../src/engine/engine");
    expect(OUTWARD_POCKETS.length).toBeGreaterThanOrEqual(15);
    // Every pocket but the dam, where the operator lives.
    for (const id of OUTWARD_POCKETS.filter((id) => id !== "or_hells_canyon_dam")) {
      const a = getArea(id)!;
      expect(findRoute("pdx_pioneer_square", id), id).toBeDefined();
      const s = new AreaState(a, withConfig(), mulberry32(3)); s.zones = ZONES; initArea(s, 100 * HOUR);
      const me = newPlayer(s, "Ash", 100 * HOUR); login(s, me.id, 100 * HOUR);
      expect(constructionPlaceProblem(s, me), id).toBeUndefined();
    }
  });
});

