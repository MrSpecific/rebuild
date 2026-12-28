import { describe, expect, it } from "vitest";
import { CHARACTERS } from "../src/engine/characters";
import { HOUR, withConfig } from "../src/engine/config";
import { initArea, login, newPlayer } from "../src/engine/engine";
import { storyView } from "../src/engine/journal-view";
import { finishQuest } from "../src/engine/missions";
import { POWER, backing, lend, powerLevel, push, settle, startPower } from "../src/engine/power";
import { PLOTS, QUESTS, advancePlot, plotFlags, plotNews, plotsCareAbout, startPlot, startQuest, type PlotDef, type PlotState } from "../src/engine/quests";
import { mulberry32 } from "../src/engine/rng";
import { respawn } from "../src/engine/sim";
import { AreaState, Out } from "../src/engine/state";
import { STORY, aid, dressed } from "../src/engine/story";
import type { GameEvent } from "../src/engine/types";
import { CONTESTS } from "../src/world/factions/contests";
import { DELEGATE_CHARACTERS, DELEGATE_HOMES, DELEGATE_QUESTS, DELEGATE_TEMPLATES } from "../src/world/factions/delegates";
import { STRENGTHS } from "../src/world/factions/strength";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_008 * HOUR + 12 * HOUR;
const DAY = 24 * HOUR;

const help = (track: string, points: number, name = "ana", at = T0): GameEvent => ({ id: 1, type: "aid", at, text: "", data: { track, points, name } }) as unknown as GameEvent;
const moved = (by: Record<string, number>, name = "ana", at = T0): GameEvent => ({ id: 1, type: "power", at, text: "", data: { by, name } }) as unknown as GameEvent;
function setup(id: string, flags: Record<string, string | number> = {}) {
  const s = new AreaState(dressed(getArea(id)!, flags), withConfig(), mulberry32(4));
  s.worldFlags = { ...s.worldFlags, ...flags };
  s.zones = ZONES;
  s.quests = QUESTS;
  initArea(s, T0);
  const p = newPlayer(s, "Ana", T0);
  login(s, p.id, T0);
  return { s, p };
}
const water = CONTESTS.ct_water!, [pipes, works] = water.contest!.map((c) => c.track) as [string, string];

describe("a place two groups both want", () => {
  it("every contest can go to either side, be dug into, and be lost again", () => {
    for (const def of Object.values(CONTESTS)) {
      for (const [us, them] of [def.contest!, [...def.contest!].reverse()]) {
        let st = startPlot(def, T0);
        const seen = [st.stage];
        const work = (track: string) => { for (let i = 0; i < 30; i++) { const ch = advancePlot(def, st, T0, help(track, 1)); if (ch.state.stage !== st.stage) { st = ch.state; seen.push(st.stage); return ch; } st = ch.state; } throw new Error(`${def.id} never moved for ${track}`); };
        expect(work(us!.track).credit?.names, def.id).toEqual(["ana"]);
        work(us!.track);
        const lost = [work(them!.track), work(them!.track)].flatMap((c) => c.loss?.names ?? []);
        expect(lost, def.id).toContain("ana");
        expect(seen.at(-1), def.id).toBe("open");
        expect(new Set(seen).size, def.id).toBe(3);
      }
    }
  });

  it("two people on opposite sides cancel each other out, and two on the same side do better than either", () => {
    let st = startPlot(water, T0);
    for (let i = 0; i < 60; i++) st = advancePlot(water, st, T0, help(i % 2 ? pipes : works, 1, i % 2 ? "ana" : "ben")).state;
    expect(st.stage).toBe("open");
    const until = (names: string[]) => { let x = startPlot(water, T0), n = 0; while (x.stage === "open") x = advancePlot(water, x, T0, help(pipes, 1, names[n++ % names.length]!)).state; return n; };
    expect(until(["ana", "ben"])).toBeLessThan(until(["ana"]));
  });

  it("shows who's on which side", () => {
    let st = startPlot(water, T0);
    st = advancePlot(water, st, T0, help(pipes, 5, "ana")).state;
    st = advancePlot(water, st, T0, help(works, 1, "ben")).state;
    const news = plotNews(water, st)!;
    expect(news).toMatch(/Ana for the Commons/);
    expect(news).toMatch(/Ben for the Continuity/);
    const view = storyView(water, st, ["ana"])!;
    expect(view).toBeDefined();
  });

  it("left alone it changes hands by itself, and always comes round", () => {
    for (const def of Object.values(CONTESTS)) {
      let st = startPlot(def, T0);
      const seen = new Set([st.stage]);
      for (let d = 0; d < 80; d++) { st = advancePlot(def, st, T0 + d * DAY).state; seen.add(st.stage); }
      expect(seen.size, def.id).toBeGreaterThan(1);
      expect([...seen].some((x) => x.endsWith("_firm")), def.id).toBe(false);
    }
  });

  it("one person can only pitch in so much by hand in a day, but a finished job always counts", () => {
    const { s, p } = setup("pdx_mt_tabor", { "plot:ct_water": "open" });
    let n = 0;
    while (aid(s, p, pipes, 1, new Out(), T0) && n < 50) n++;
    expect(n).toBe(STORY.contestDay);
    expect(aid(s, p, pipes, 1, new Out(), T0, false, true)).toBe(true);
    expect(aid(s, p, pipes, 1, new Out(), T0 + DAY)).toBe(true);
  });
});

describe("how strong a faction is", () => {
  it("goes up with help and down with harm, up to what one person can do in a day", () => {
    let p = push(startPower(T0), "ana", 5).power;
    expect(p.n).toBe(POWER.base + 5);
    p = push(p, "ana", 100).power;
    expect(p.n).toBe(POWER.base + POWER.perDay);
    p = push(p, "ben", 5).power;
    expect(p.n).toBe(POWER.base + POWER.perDay + 5);
    expect(push({ ...p, at: T0 + DAY }, "ana", 3).came).toBe(3);
    expect(push(startPower(T0), "cat", -100).power.n).toBe(POWER.base - POWER.perDay);
  });

  it("drifts back when nobody's helping, but some of what was done stays", () => {
    const p = push(startPower(T0), "ana", 10).power, later = settle(p, T0 + 60 * DAY, 0);
    expect(later.n).toBeCloseTo(POWER.base + 10 * POWER.roots);
    expect(settle(p, T0 + 60 * DAY, 32).n).toBeCloseTo(POWER.base + 3 + 32);
  });

  it("holding a place is what keeps it strong", () => {
    const states: Record<string, PlotState> = { ct_water: { ...startPlot(water, T0), stage: "commons_firm" } };
    expect(backing(PLOTS, states).commons).toBeGreaterThan(0);
    expect(backing(PLOTS, { ct_water: startPlot(water, T0) }).commons ?? 0).toBe(0);
  });

  it("one person at it for a week or two is enough to change what a faction can do, and it doesn't last without them", () => {
    for (const def of Object.values(STRENGTHS) as PlotDef[]) {
      let st = startPlot(def, T0), day = 0;
      for (; day < 14 && st.stage !== "strong"; day++) st = advancePlot(def, st, T0 + day * DAY, moved({ [def.power!]: 6 }, "ana", T0 + day * DAY)).state;
      expect(st.stage, def.id).toBe("strong");
      expect(plotFlags({ [def.id]: def }, { [def.id]: st })[`power:${def.power}`], def.id).toBe(2);
      for (let d = day; d < day + 60; d++) st = advancePlot(def, st, T0 + d * DAY).state;
      expect(st.stage, def.id).toBe(def.start);
    }
  });

  it("killing its people weakens it, and it can be run right down", () => {
    const def = STRENGTHS.pow_rust_gang!;
    let st = startPlot(def, T0);
    const death = { id: 1, type: "death", at: T0, text: "", data: { faction: "rust_gang", credit: ["p:ana"] } } as unknown as GameEvent;
    expect(plotsCareAbout({ x: def }, death)).toBe(true);
    st = advancePlot(def, st, T0, death).state;
    expect(st.power!.n).toBeCloseTo(POWER.base + POWER.killed);
    for (let d = 0; d < 6; d++) st = advancePlot(def, st, T0 + d * DAY, moved({ rust_gang: -12 }, "ana", T0 + d * DAY)).state;
    expect(st.stage).toBe("weak");
  });

  it("only players move it, and an area can see it", () => {
    const { s, p } = setup("pdx_mt_tabor", { "power:commons": 3 });
    expect(powerLevel(s, "commons")).toBe(3);
    expect(powerLevel(s, "council")).toBe(1);
    const out = new Out();
    lend(p, { commons: 2, council: 0 }, 1.5, out, T0);
    expect(out.events.filter((e) => e.type === "power").map((e) => e.data?.by)).toEqual([{ commons: 3 }]);
  });
});

describe("the people who want them", () => {
  it("all live somewhere, and have a job that can go either way", () => {
    for (const id of Object.keys(DELEGATE_CHARACTERS)) expect(CHARACTERS[id], id).toBeDefined();
    const homes = JSON.stringify(DELEGATE_HOMES);
    for (const id of Object.keys(DELEGATE_TEMPLATES).filter((x) => DELEGATE_TEMPLATES[x]!.kind === "npc")) expect(homes, id).toContain(id);
    for (const [id, q] of Object.entries(DELEGATE_QUESTS)) {
      expect(QUESTS[id], id).toBe(q);
      expect(Object.keys(q.endings ?? {}).length, id).toBe(1);
    }
  });

  it("the same job helps one side or the other, depending on who it's handed to", () => {
    for (const [id, q] of Object.entries(DELEGATE_QUESTS)) {
      const tracks = [undefined, Object.keys(q.endings!)[0]].map((ending) => {
        const contest = Object.values(CONTESTS).find((c) => JSON.stringify(q).includes(c.contest![0]!.track) || JSON.stringify(q).includes(c.contest![1]!.track))!;
        const { s, p } = setup(Object.keys(contest.stages.open!.props!)[0]!, { [`plot:${contest.id}`]: "open" });
        for (const objective of q.objectives) if (objective.type === "collect") s.give(p, objective.template, T0, objective.count);
        const out = (startQuest(q, p), finishQuest(s, p, q, T0, ending));
        const ev = out.events.find((e) => e.type === "aid");
        expect(ev, `${id}/${ending}`).toBeDefined();
        return ev!.data!.track;
      });
      expect(new Set(tracks).size, id).toBe(2);
    }
  });
});

describe("whoever moved in", () => {
  it("packs up when their side loses the place", () => {
    const [stage, area] = Object.entries(water.stages).flatMap(([id, st]) => Object.keys(st.spawns ?? {}).map((a) => [id, a] as const))[0]!;
    const { s } = setup(area, { "plot:ct_water": stage });
    respawn(s, T0, new Out());
    const brought = s.here().filter((e) => e.npc?.spawnedBy?.includes("ct_water"));
    expect(brought.length).toBeGreaterThan(0);
    s.area = dressed(getArea(area)!, { "plot:ct_water": "open" });
    s.worldFlags["plot:ct_water"] = "open";
    respawn(s, T0 + HOUR, new Out());
    for (const e of brought) expect(s.get(e.id)).toBeUndefined();
  });
});
