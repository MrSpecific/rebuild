import { beforeAll, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { CHARACTERS } from "../src/engine/characters";
import { HOUR, withConfig } from "../src/engine/config";
import { showNode, type DialogState } from "../src/engine/dialog";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { PERSONAL_TOPICS } from "../src/engine/npc-personalities";
import { QUESTS } from "../src/engine/quests";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { ANNEX_PEOPLE } from "../src/world/people/annex";
import { SCHOOL_ANNEX_AREAS } from "../src/world/school-annex";
import { getArea } from "../src/world/world";

const NOW = 1012 * HOUR;
beforeAll(() => setWorldLookup(getArea));
function visit(area: string) {
  const s = new AreaState(getArea(area)!, withConfig(), mulberry32(3));
  s.quests = QUESTS;
  initArea(s, NOW);
  const p = newPlayer(s, "Ana", NOW);
  login(s, p.id, NOW);
  const run = (text: string) => plain(handle(s, p.id, text, { now: NOW, realNow: NOW }).messages.map(m => m.text).join("\n"));
  const state = () => p.attrs!.dialog as DialogState;
  const pick = (text: string) => {
    const d = state(), c = CHARACTERS[d.char]!;
    const index = d.options!.findIndex(i => c.nodes[d.node]!.options[i]!.text === text);
    expect(index, text).toBeGreaterThanOrEqual(0);
    return run(String(index + 1));
  };
  return { s, p, run, state, pick };
}

describe("the occupied school annex", () => {
  it("has six connected rooms with two existing entrances and usable descriptions", () => {
    expect(SCHOOL_ANNEX_AREAS).toHaveLength(6);
    expect(getArea("school_yard")!.exits).toContainEqual(expect.objectContaining({ dir: "west", to: "school_annex" }));
    expect(getArea("church")!.exits).toContainEqual(expect.objectContaining({ dir: "north", to: "school_courtyard" }));
    for (const a of SCHOOL_ANNEX_AREAS) {
      expect(visit(a.id).run("look")).toContain(a.name);
      for (const exit of a.exits) expect(getArea(exit.to)!.exits.some(e => e.to === a.id)).toBe(true);
    }
  });

  it("spawns each resident with an independent, authored personal profile", () => {
    for (const person of ANNEX_PEOPLE) {
      const { s, run } = visit(person.at);
      const npc = s.here().find(e => e.template === person.id)!;
      expect(npc, person.id).toBeDefined();
      expect(npc.npc!.persona).toEqual(person.persona);
      const second = s.spawn(person.id, { area: s.area.id }, NOW);
      second.npc!.persona!.likes.pop();
      expect(npc.npc!.persona).toEqual(person.persona);
      for (const kind of ["likes", "dislikes", "values", "history"] as const) {
        for (const id of person.persona![kind]) expect(PERSONAL_TOPICS.some(t => t.id === id && t.kind === kind)).toBe(true);
      }
      s.remove(second.id);
      expect(run(`talk #${npc.id}`)).toContain(person.name);
    }
  });

  it("remembers a specific reply once, rejects stale choices, and keeps other players separate", () => {
    const { s, p, run, pick, state } = visit("school_repair");
    const npc = s.here().find(e => e.template === "who_dev_okafor")!;
    run(`talk #${npc.id}`);
    pick("Can you promise a repair will hold?");
    const before = structuredClone(state());
    expect(pick("Tell me what you find, then.")).toContain("I can do that.");
    expect((p.attrs!.trust as Record<string, number>).who_dev_okafor).toBe(1);
    p.attrs!.dialog = before;
    expect(pick("Tell me what you find, then.")).toContain("no longer available");
    expect((p.attrs!.trust as Record<string, number>).who_dev_okafor).toBe(1);
    const other = newPlayer(s, "Bo", NOW);
    showNode(s, other, CHARACTERS.who_dev_okafor!, npc, "chat0");
    expect((other.attrs!.dialog as DialogState).options).toHaveLength(4);
    showNode(s, p, CHARACTERS.who_dev_okafor!, npc, "chat0");
    // Nothing left there but thanks, so it goes back to the questions.
    expect((state() as DialogState).node).toBe(CHARACTERS.who_dev_okafor!.start);
  });

  it("allows polite disagreement without losing trust and keeps services available", () => {
    const { run, pick, p, s } = visit("school_repair");
    const npc = s.here().find(e => e.template === "who_dev_okafor")!;
    run(`talk #${npc.id}`);
    pick("Can you promise a repair will hold?");
    expect(pick("I need a definite answer before I pay.")).toContain("You get a price first.");
    expect((p.attrs!.trust as Record<string, number> | undefined)?.who_dev_okafor ?? 0).toBe(0);
    expect(run("services dev")).toContain("Repair");
  });

  it("recovers shared supplies once and requires materials for the shelf repair", () => {
    const seeds = visit("school_seedstore");
    seeds.run("open seed box"); seeds.run("collect all"); seeds.run("open seed box");
    expect(seeds.s.countOf(seeds.p.id, "carrot_seeds")).toBe(1);
    expect(seeds.s.countOf(seeds.p.id, "pea_seeds")).toBe(1);
    const sewing = visit("school_mending");
    sewing.run("open spares tin"); sewing.run("collect all"); sewing.run("open spares tin");
    expect(sewing.s.countOf(sewing.p.id, "fabric_patch")).toBe(1);
    const repair = visit("school_repair");
    expect(repair.run("fix shelf")).not.toContain("The shelf stays level");
    repair.s.give(repair.p, "fasteners", NOW);
    expect(repair.run("fix shelf")).toContain("The shelf stays level");
    expect(repair.s.countOf(repair.p.id, "fasteners")).toBe(0);
  });
});
