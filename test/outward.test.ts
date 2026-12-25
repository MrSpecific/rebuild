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

  it("are in the Pacific Northwest, described, with somewhere to go", () => {
    for (const z of OUTWARD_ZONES) expect(ZONES.find((x) => x.id === z.id)?.region).toBe("pacific_northwest");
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
});
