import { beforeAll, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { CHARACTERS } from "../src/engine/characters";
import { HOUR, withConfig } from "../src/engine/config";
import { DEALS, dealsWith, makeDeal } from "../src/engine/deals";
import { handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { ensureMind, think } from "../src/engine/minds";
import { QUESTS, questLog, startQuest } from "../src/engine/quests";
import { relationship } from "../src/engine/relationships";
import { mulberry32, scripted, type Rng } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { allAreas, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 12 * HOUR;
beforeAll(() => setWorldLookup(getArea));

function room(areaId = "fields", rng: Rng = scripted([10])) {
  const s = new AreaState(getArea(areaId)!, withConfig(), rng);
  initArea(s, T0);
  const me = newPlayer(s, "Ana", T0);
  login(s, me.id, T0);
  let real = T0;
  const run = (line: string, now = T0) => handle(s, me.id, line, { now, realNow: real += 6000 }).messages
    .filter((m) => m.to !== "room" && m.to.includes(me.id)).map((m) => plain(m.text)).join("\n");
  return { s, me, run };
}

/** Emil, waiting on an armful of firewood. */
function promised(rng?: Rng, qty = 1) {
  const r = room("fields", rng);
  for (const e of r.s.here()) if (e.kind === "npc") r.s.remove(e.id);
  const emil = r.s.spawn("homesteader", { area: r.s.area.id }, T0);
  emil.name = "Emil"; emil.keywords = ["emil"]; emil.attrs!.title = "Emil, a slight homesteader";
  ensureMind(r.s, emil, T0);
  makeDeal(r.s, emil, r.me, { kind: "promise", template: "firewood", qty, hours: 48 }, T0);
  return { ...r, emil, open: () => dealsWith(emil, r.me).length };
}

describe("bringing someone what you promised", () => {
  it.each([
    ["give firewood to emil"], ["give emil firewood"], ["give Emil the firewood"], ["hand emil my firewood"], ["give 1 firewood to emil"],
    ["give firewood"], ["give firewood to him"], ["here's the firewood"], ["say here's the firewood you wanted"],
    ["talk to emil", "1"], ["talk to emil", "I found the firewood"], ["talk to emil", "here you go"], ["talk to emil", "give them the wood"],
  ])("takes %s %s", (...lines) => {
    const { s, me, emil, run, open } = promised();
    s.give(me, "firewood", T0);
    let said = "";
    for (const l of lines) if (l) said = run(l, T0 + HOUR);
    expect(said).toContain("You came through");
    expect(open()).toBe(0);
    expect(s.countOf(me.id, "firewood")).toBe(0);
    expect(s.countOf(emil.id, "firewood")).toBe(1);
  });

  it("leaves talk alone when there's nothing to hand over", () => {
    const { s, me, run, open } = promised();
    expect(run("talk to emil")).not.toContain("as promised");
    run("I haven't found the firewood yet");
    s.give(me, "firewood", T0);
    run("where can I find firewood?");
    run("I have no firewood for you");
    expect(open()).toBe(1);
    expect(s.countOf(me.id, "firewood")).toBe(1);
  });

  it("counts loose things together", () => {
    const { s, me, run, open } = promised(undefined, 2);
    s.give(me, "firewood", T0, 3);
    expect(run("talk to emil")).toContain("Here's 2 firewood, as promised");
    expect(run("1")).toContain("You came through");
    expect(open()).toBe(0);
    expect(s.countOf(me.id, "firewood")).toBe(1);
  });

  it("shows among your jobs until it's done", () => {
    const { s, me, run } = promised();
    expect(run("quests")).toContain(`You promised Emil an armful of firewood (${s.area.name}`);
    s.give(me, "firewood", T0);
    run("give firewood to emil");
    expect(run("quests")).not.toContain("Emil");
  });

  it("is still good late, and even after they've given up on you", () => {
    const late = T0 + 60 * HOUR;
    const a = promised();
    delete a.me.attrs!.promises; // As saved before players kept notes.
    a.s.give(a.me, "firewood", T0);
    tick(a.s, late);
    expect(a.open()).toBe(1);
    expect(a.run("quests", late)).toContain("overdue");
    expect(a.run("give firewood to emil", late)).toContain("you came through");

    for (const old of ["current", "no-item", "template-id"]) {
      const b = promised();
      tick(b.s, late);
      expect(b.open()).toBe(0);
      const rel = relationship(b.emil, b.me)!;
      if (old !== "current") for (const m of rel.memories) m.text = m.text.replace(/ about .+$/, old === "template-id" ? " about firewood" : "");
      const before = rel.opinion;
      b.s.give(b.me, "firewood", late, 2);
      expect(b.run("give firewood to emil", late)).toContain("given up on you");
      expect(rel.opinion).toBeGreaterThanOrEqual(before + DEALS.mendedOpinion);
      expect(b.run("give firewood to emil", late)).not.toContain("given up on you");
    }
  });

  it("keeps them where you agreed to meet, though they'd wander otherwise", () => {
    const leaves = (deal: boolean) => {
      const { s, me } = room("fields", mulberry32(7));
      for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
      const npc = s.spawn("survivor", { area: s.area.id }, T0);
      ensureMind(s, npc, T0);
      if (deal) makeDeal(s, npc, me, { kind: "promise", template: "firewood", qty: 1, hours: 48 }, T0);
      me.player!.online = false; // Company would give them another reason to stay.
      for (let i = 1; i < 400; i++) {
        npc.npc!.mind!.boredom = 100;
        if (think(s, npc, T0 + i * 0.1 * HOUR, T0 + i * 60_000).transfers.some((t) => t.entity === npc.id)) return true;
      }
      return false;
    };
    expect(leaves(false)).toBe(true);
    expect(leaves(true)).toBe(false);
  });
});

// Paid trading orders are sold through the buyer's order, covered end to end in trade-missions.test.ts.
const collecting = Object.values(QUESTS).filter((q) => !q.run && !q.trade && q.objectives.some((o) => o.type === "collect"));

/** Whoever takes this job in, and the place to find them. */
function taker(id: string) {
  const c = Object.values(CHARACTERS).find((x) => Object.values(x.nodes).some((n) => n.options.some((o) => o.do?.some((fx) => "turn_in" in fx && fx.turn_in === id))))!;
  expect(c, `nobody takes in ${id}`).toBeDefined();
  const area = allAreas().find((a) => (c.appliesTo.scenery && a.scenery?.some((x) => x.keywords[0] === c.appliesTo.scenery && x.talk?.length)) || a.spawns?.some((x) => c.appliesTo.templates?.includes(x.template)))!;
  expect(area, `${c.id} is nowhere to be found`).toBeDefined();
  return { c, area };
}

describe("every job can be handed in", () => {
  function ready(id: string, short = false) {
    const def = QUESTS[id]!;
    const { c, area } = taker(id);
    const r = room(area.id);
    for (const e of r.s.here()) if (e.kind === "npc" && !c.appliesTo.templates?.includes(e.template!)) r.s.remove(e.id);
    if (def.during) r.s.worldFlags = { ...r.s.worldFlags, [`plot:${def.during.plot}`]: def.during.stages[0]! };
    const npc = r.s.here().find((e) => e.kind === "npc");
    startQuest(def, r.me, r.s.worldFlags).counts = def.objectives.map((o) => ("count" in o ? o.count : 1));
    for (const o of def.objectives) if (o.type === "collect") r.s.give(r.me, o.template, T0, short ? Math.max(1, o.count - 1) : o.count);
    return { ...r, def, who: npc?.keywords[0] ?? c.appliesTo.scenery! };
  }

  it.each(Object.keys(QUESTS).filter((id) => !QUESTS[id]!.run && !QUESTS[id]!.trade))("%s, by talking", (id) => {
    const { me, run, who } = ready(id);
    let shown = run(`talk to ${who}`);
    // Follow whichever replies lead to handing it in.
    const { c } = taker(id);
    const node = Object.entries(c.nodes).find(([, n]) => n.options.some((o) => o.do?.some((fx) => "turn_in" in fx && fx.turn_in === id)))!;
    const pick = (text: string) => {
      const line = shown.split("\n").find((l) => /^\s*\d+\)/.test(l) && l.includes(text));
      expect(line, `no "${text}" in:\n${shown}`).toBeDefined();
      shown = run(/\d+/.exec(line!)![0]);
    };
    if (node[0] !== c.start) pick(c.nodes[c.start]!.options.find((o) => o.to === node[0])!.text);
    pick(node[1].options.find((o) => o.do?.some((fx) => "turn_in" in fx && fx.turn_in === id))!.text);
    expect(questLog(me)[id]!.done, shown).toBe(true);
  });

  it.each(collecting.map((q) => q.id))("%s, by giving", (id) => {
    const { s, me, run, def, who } = ready(id);
    const o = def.objectives.find((x) => x.type === "collect")!;
    const item = s.contents(me.id).find((e) => o.type === "collect" && e.template === o.template)!;
    const said = run(`give ${item.keywords[0]} to ${who}`);
    expect(questLog(me)[id]!.done, said).toBe(true);
  });

  it("doesn't swallow part of what was asked for", () => {
    const { s, me, run, who } = ready("ferry_nets", true);
    expect(run(`give rope to ${who}`)).toContain("(1/2)");
    expect(s.countOf(me.id, "rope")).toBe(1);
    s.give(me, "rope", T0);
    run(`talk to ${who}`);
    run("here's the rope");
    expect(questLog(me).ferry_nets!.done).toBe(true);
    expect(s.countOf(me.id, "rope")).toBe(0);
  });

  it("takes any can of food when food is what they asked for", () => {
    const { s, me, run, who } = ready("pdx_empty_chairs");
    while (s.countOf(me.id, "canned_food")) s.consume(me.id, "canned_food", 1);
    s.give(me, "canned_soup", T0); s.give(me, "canned_peaches", T0);
    run(`give soup to ${who}`);
    expect(questLog(me).pdx_empty_chairs!.done).toBe(true);
    expect(s.countOf(me.id, "canned_soup") + s.countOf(me.id, "canned_peaches")).toBe(0);
  });
});
