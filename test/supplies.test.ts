import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES, wouldDo } from "../src/engine/content";
import { needOf } from "../src/engine/conversation";
import { dealsWith, makeDeal, openPromises, owedNow } from "../src/engine/deals";
import type { DialogState } from "../src/engine/dialog";
import { handle, login, newPlayer } from "../src/engine/engine";
import { jobsView } from "../src/engine/journal-view";
import { plain } from "../src/engine/markup";
import { ensureMind } from "../src/engine/minds";
import { finishQuest, questHeld, takeQuest } from "../src/engine/missions";
import { questLog, type QuestDef } from "../src/engine/quests";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { countSupplies } from "../src/engine/supplies";

const NOW = 1000 * 24 * HOUR;
function setup() {
  const s = new AreaState({ id: "test", name: "Camp", desc: "", region: "r", outdoor: false, tags: ["lit"], exits: [] }, withConfig(), scripted([20]));
  s.initialized = true; s.now = NOW;
  const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW);
  for (const item of s.held(p.id)) s.remove(item.id);
  const npc = s.spawn("survivor", { area: s.area.id }, NOW);
  npc.stats!.hp = npc.stats!.maxHp; ensureMind(s, npc, NOW).hunger = 0;
  const run = (line: string) => handle(s, p.id, line, { now: NOW, realNow: NOW }).messages.map(m => plain(m.text)).join("\n");
  return { s, p, npc, run };
}

describe("purpose-specific supply substitutions", () => {
  it.each([
    ["firewood", "plank"], ["rag", "fabric_patch"], ["rope", "paracord"],
    ["sewing_thread", "cord_length"], ["nails", "fasteners"], ["wire", "copper_coil"],
    ["bandage", "gauze_roll"], ["bandage", "field_dressing"], ["matches", "flint"], ["matches", "zippo_lighter"],
  ])("fulfills a %s promise with real %s and updates the journal", (request, alternative) => {
    const { s, p, npc, run } = setup();
    expect(TEMPLATES[alternative]).toBeDefined();
    makeDeal(s, npc, p, { kind: "promise", template: request, qty: 1 }, NOW);
    const item = s.give(p, alternative, NOW);
    expect(jobsView(s, p, NOW).jobs[0]!.ready).toBe(true);
    expect(owedNow(s, npc, p)[0]!.run).toBe(`give 1 #${item.id} to #${npc.id}`);
    expect(run(owedNow(s, npc, p)[0]!.run)).toContain("You came through");
    expect(dealsWith(npc, p)).toHaveLength(0);
    expect(s.held(npc.id).some(e => e.id === item.id)).toBe(true);
  });

  it("counts sticks in bundles, remembers partial gifts after saving, and combines them with planks", () => {
    const { s, p, npc, run } = setup();
    makeDeal(s, npc, p, { kind: "promise", template: "firewood", qty: 2 }, NOW);
    const sticks = s.give(p, "wood_shaft", NOW, 15);
    expect(jobsView(s, p, NOW).jobs[0]!.goals[0]!.have).toBe(1.5);
    expect(jobsView(s, p, NOW).jobs[0]!.ready).toBeUndefined();
    run(`give 4 #${sticks.id} to #${npc.id}`);
    expect(dealsWith(npc, p)[0]!.got).toBe(0.4);
    const saved = JSON.parse(JSON.stringify(npc)); s.add(saved);
    run(`give 6 #${sticks.id} to #${saved.id}`);
    expect(dealsWith(saved, p)[0]!.got).toBe(1);
    expect(s.countOf(p.id, "wood_shaft")).toBe(5);
    const plank = s.give(p, "plank", NOW);
    expect(run(`give #${plank.id} to #${saved.id}`)).toContain("You came through");
    expect(openPromises(p, NOW)).toHaveLength(0);
  });

  it("offers the actual alternative in conversation and explains the bundle size", () => {
    const { s, p, npc, run } = setup();
    const old = npc.id;
    for (let i = 0; i < 10000; i++) {
      npc.id = `wood-request-${i}`;
      if (needOf(npc, NOW).template === "firewood") break;
    }
    expect(needOf(npc, NOW).template).toBe("firewood");
    s.entities.delete(old); s.add(npc);
    const sticks = s.give(p, "wood_shaft", NOW, 12);
    run(`talk #${npc.id}`);
    expect(run("what are you looking for?")).toContain("ten small sticks");
    const choices = (p.attrs!.dialog as DialogState).choices!;
    expect(choices.some(c => c.intent === `cmd:give 10 #${sticks.id} to #${npc.id}`)).toBe(true);
  });

  it("does not count empty food or exhausted lighters", () => {
    const { s, p, npc, run } = setup();
    makeDeal(s, npc, p, { kind: "promise", template: "matches", qty: 1 }, NOW);
    const lighter = s.give(p, "zippo_lighter", NOW);
    lighter.attrs!.worn = lighter.durability;
    expect(owedNow(s, npc, p)).toEqual([]);
    expect(run(`give #${lighter.id} to #${npc.id}`)).not.toContain("You came through");
    expect(dealsWith(npc, p)[0]!.got ?? 0).toBe(0);
    const tin = s.give(p, "canned_soup", NOW);
    tin.portions = { ...tin.portions!, remaining: 0 };
    expect(countSupplies(s.held(p.id), "canned_food")).toBe(0);
  });

  it("keeps specific medicines, ammunition and requested finished goods exact", () => {
    for (const id of ["ibuprofen", "radio_battery", "tomato_seeds", "plank", "fabric_patch"])
      expect(wouldDo(id)).toEqual([id]);
  });

  it("reserves overlapping quest supplies and consumes only the necessary bundle pieces", () => {
    const { s, p } = setup();
    const job: QuestDef = { id: "supplies", title: "Winter repairs", giver: "survivor", offer: "Bring wood and a plank.",
      reminder: "Still need supplies.", complete: "Repairs complete.", rewards: { xp: 1 },
      objectives: [
        { type: "collect", template: "firewood", count: 1, label: "Fuel" },
        { type: "collect", template: "plank", count: 1, label: "Repair plank" },
      ] };
    takeQuest(s, p, job);
    const plank = s.give(p, "plank", NOW);
    s.give(p, "wood_shaft", NOW, 9);
    expect(questHeld(s, p, job)("firewood")).toBe(0.9);
    finishQuest(s, p, job, NOW);
    expect(questLog(p)[job.id]!.done).not.toBe(true);
    expect(s.get(plank.id)).toBeDefined();
    expect(s.countOf(p.id, "wood_shaft")).toBe(9);
    s.give(p, "wood_shaft", NOW, 3);
    finishQuest(s, p, job, NOW);
    expect(questLog(p)[job.id]!.done).toBe(true);
    expect(s.get(plank.id)).toBeUndefined();
    expect(s.countOf(p.id, "wood_shaft")).toBe(2);
  });
});
