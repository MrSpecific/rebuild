import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { needOf } from "../src/engine/conversation";
import { dealsWith, openPromises } from "../src/engine/deals";
import type { DialogState } from "../src/engine/dialog";
import { handle, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { ensureMind } from "../src/engine/minds";
import { COMMON_NEEDS, NPC_NEEDS } from "../src/engine/npc-needs";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";

const NOW = 1000 * 24 * HOUR;
function setup() {
  const s = new AreaState({ id: "test", name: "Camp", desc: "", region: "r", outdoor: false, tags: ["lit"], exits: [] }, withConfig(), scripted([20]));
  s.initialized = true; s.now = NOW;
  const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW);
  for (const item of s.contents(p.id)) s.remove(item.id);
  const npc = s.spawn("survivor", { area: s.area.id }, NOW);
  npc.stats!.hp = npc.stats!.maxHp; ensureMind(s, npc, NOW).hunger = 0;
  const run = (line: string) => handle(s, p.id, line, { now: NOW, realNow: NOW }).messages.map(m => plain(m.text)).join("\n");
  return { s, p, npc, run };
}

describe("everyday NPC errands", () => {
  it("keeps water and firewood common while offering every catalog request", () => {
    const { npc } = setup();
    const counts = new Map<string, number>();
    for (let day = 0; day < 10000; day++) {
      const need = needOf(npc, NOW + day * 24 * HOUR);
      counts.set(need.template, (counts.get(need.template) ?? 0) + 1);
    }
    expect([...counts.keys()].sort()).toEqual([...COMMON_NEEDS].sort());
    const staples = counts.get("firewood")! + counts.get("water_bottle")!;
    expect(staples / 10000).toBeGreaterThan(0.34);
    expect(staples / 10000).toBeLessThan(0.45);
    for (const [id, count] of counts) if (!["firewood", "water_bottle"].includes(id)) {
      expect(count).toBeLessThan(counts.get("firewood")!);
      expect(count).toBeLessThan(counts.get("water_bottle")!);
    }
  });

  it("stays consistent throughout the day and after saving, without making everyone ask for the same thing", () => {
    const { npc } = setup();
    const expected = needOf(npc, NOW);
    expect(needOf(npc, NOW + 23 * HOUR)).toEqual(expected);
    expect(needOf(JSON.parse(JSON.stringify(npc)), NOW)).toEqual(expected);
    const people = Array.from({ length: 100 }, (_, i) => needOf({ ...npc, id: `resident-${i}` }, NOW).template);
    expect(new Set(people).size).toBeGreaterThan(15);
  });

  it("prioritizes hunger and injuries over ordinary supplies", () => {
    const { npc } = setup();
    npc.npc!.mind!.hunger = 50;
    expect(needOf(npc, NOW).template).toBe("canned_food");
    npc.npc!.mind!.hunger = 0; npc.stats!.hp = npc.stats!.maxHp / 2;
    expect(needOf(npc, NOW).template).toBe("bandage");
  });

  it.each(NPC_NEEDS)("can accept, save and fulfill the $template request through conversation", request => {
    const { s, p, npc, run } = setup();
    // Select an NPC identity that asks for this item today; no special test-only request override.
    const old = npc.id;
    let id = "";
    for (let n = 0; n < 10000; n++) {
      const candidate = `request-${request.template}-${n}`;
      if (needOf({ ...npc, id: candidate }, NOW).template === request.template) { id = candidate; break; }
    }
    expect(id).not.toBe("");
    s.entities.delete(old); npc.id = id; s.add(npc);
    const item = TEMPLATES[request.template]!;
    expect(item?.kind).toBe("item");
    expect(item.fixed).not.toBe(true);
    run(`talk #${npc.id}`);
    const offer = run("what are you looking for?");
    expect(request.why.some(why => offer.includes(why))).toBe(true);
    const choices = (p.attrs!.dialog as DialogState).choices!;
    const accept = choices.findIndex(c => c.intent === `bring:${request.template}`);
    expect(accept).toBeGreaterThanOrEqual(0);
    run(String(accept + 1));
    expect(dealsWith(npc, p)).toMatchObject([{ kind: "promise", template: request.template, qty: 1 }]);
    expect(openPromises(p, NOW)[0]!.template).toBe(request.template);
    const saved = JSON.parse(JSON.stringify(npc)) as Entity;
    s.add(saved);
    expect(run("do you need anything?")).toContain("already said");
    const gift = s.give(p, request.template, NOW);
    expect(run(`give #${gift.id} to #${saved.id}`)).toContain("You came through");
    expect(dealsWith(saved, p)).toEqual([]);
    expect(openPromises(p, NOW)).toEqual([]);
    expect(s.held(p.id).some(e => e.id === gift.id)).toBe(false);
  });

  it("keeps an accepted errand when the daily selection changes", () => {
    const { s, p, npc, run } = setup();
    run(`talk #${npc.id}`); run("do you need anything?");
    const choice = (p.attrs!.dialog as DialogState).choices!.findIndex(c => c.intent.startsWith("bring:"));
    run(String(choice + 1));
    const promised = structuredClone(dealsWith(npc, p)[0]!);
    const later = NOW + 2 * 24 * HOUR;
    const out = handle(s, p.id, "do you need anything?", { now: later, realNow: later });
    expect(out.messages.map(m => plain(m.text)).join("\n")).toContain("already said");
    expect(dealsWith(npc, p)[0]!.template).toBe(promised.template);
    expect(dealsWith(npc, p)[0]!.due).toBe(promised.due);
  });
});
