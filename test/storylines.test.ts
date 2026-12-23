import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { PLOTS, advancePlot, canOffer, plotFlags, plotNews, questLog, reconcileQuestProgress, startPlot, type PlotState } from "../src/engine/quests";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { creditStory, dressed, storyBrief } from "../src/engine/story";
import type { Entity, GameEvent, Outcome } from "../src/engine/types";
import { stagedAreas, validateWorld } from "../src/world/validate";
import { ZONES, allAreas, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR;
const at = (plot: string, stage: string, round = 0) => plotFlags(PLOTS, { [plot]: { ...startPlot(PLOTS[plot]!, 0), stage, round } });

function area(id: string, flags: AreaState["worldFlags"] = {}) {
  const s = new AreaState(dressed(getArea(id)!, flags), withConfig({ combat: { npcAggroRoll: 99 } }), mulberry32(3));
  s.zones = ZONES;
  s.worldFlags = flags;
  initArea(s, T0);
  return s;
}
function player(s: AreaState, name: string, group?: string): Entity {
  const p = newPlayer(s, name, T0);
  login(s, p.id, T0);
  if (group) p.player!.group = group;
  return p;
}
const go = (s: AreaState, p: Entity, line: string, now = T0) => handle(s, p.id, line, { now, realNow: now });
const seen = (o: Outcome, p: Entity) => o.messages.filter((m) => (m.to === "room" ? !m.except?.includes(p.id) : m.to.includes(p.id))).map((m) => plain(m.text)).join("\n");
const help = (o: Outcome) => o.events.filter((e) => e.type === "aid").map((e) => e.data!);
/** Pick the numbered reply whose text matches. */
function pick(s: AreaState, p: Entity, shown: string, text: RegExp, now = T0) {
  const line = shown.split("\n").find((l) => /^\s*\d+\)/.test(l) && text.test(l));
  expect(line, `no reply like ${text} in:\n${shown}`).toBeTruthy();
  return seen(go(s, p, /(\d+)\)/.exec(line!)![1]!, now), p);
}
const ev = (track: string, name: string, points: number): GameEvent => ({ type: "aid", at: 0, text: "", data: { track, name, points } });

describe("world plots", () => {
  it("every version of the world the plots can make still passes the world check", () => {
    const base = new Set(validateWorld(allAreas(), ZONES));
    expect([...base]).toEqual([]);
    // Plot definitions are checked once, above, against the world as it is without them.
    const touched = stagedAreas(allAreas()).flatMap(({ where, areas }) => validateWorld(areas, ZONES).filter((x) => !x.startsWith("plot ")).map((x) => `${where}: ${x}`));
    expect(touched).toEqual([]);
  }, 60_000);

  it("help adds up from anyone, new hands count extra, and everyone who helped is thanked", () => {
    const def = PLOTS.the_cough!;
    let st = startPlot(def, 0);
    st = advancePlot(def, st, 1, ev("medicine", "ana", 5)).state;
    st = advancePlot(def, st, 2, ev("medicine", "ben", 3)).state;
    expect(st.aid!.medicine).toBe(9);
    expect(advancePlot(def, st, 3, ev("levee", "ana", 50)).changed).toBe(false);
    expect(plotNews(def, st)).toMatch(/nearly keeping up.*Ana and Ben/);
    const ch = advancePlot(def, st, 4, ev("medicine", "ana", 3));
    expect(ch.state.stage).toBe("contained");
    expect(ch.credit!.names.sort()).toEqual(["ana", "ben"]);
    expect(ch.state.helpers).toEqual({});
  });

  it("left alone, every plot keeps moving and comes round again", () => {
    for (const def of Object.values(PLOTS)) {
      let st: PlotState = startPlot(def, 0), now = 0;
      for (let i = 0; i < 24 * 200 && !st.round; i++) st = advancePlot(def, st, (now += HOUR)).state;
      expect(st.round, def.id).toBe(1);
    }
  });

  it("help before things turn bad still earns thanks after, and killing the boss changes the gang's story", () => {
    const cough = PLOTS.the_cough!;
    let st = advancePlot(cough, startPlot(cough, 0), 1, ev("medicine", "ana", 2)).state;
    st = advancePlot(cough, st, 30 * 24 * HOUR).state;
    expect(st.stage).toBe("outbreak");
    expect(advancePlot(cough, st, 0, ev("medicine", "ben", 24)).credit!.names.sort()).toEqual(["ana", "ben"]);

    const gang = PLOTS.rust_gang!;
    const kill = (template: string): GameEvent => ({ type: "death", at: 0, text: "", data: { template, credit: ["p:ana"] } });
    let ch = advancePlot(gang, startPlot(gang, 0), 1, kill("pdx_rust_boss"));
    expect(ch.state.stage).toBe("leaderless");
    expect(ch.credit!.names).toEqual(["ana"]);
    expect(plotFlags(PLOTS, { rust_gang: ch.state })["spawn:pdx_rust_boss"]).toBe(0);
    ch = advancePlot(gang, ch.state, 6 * 24 * HOUR);
    expect(ch.state.stage).toBe("vee");
    expect(advancePlot(gang, ch.state, 6 * 24 * HOUR, kill("pdx_road_captain")).state.stage).toBe("scattered");
  });

  it("the bridge goes the way more people push it", () => {
    const def = PLOTS.the_bridge!;
    const st = advancePlot(def, startPlot(def, 0), 1, ev("arms", "ana", 10)).state;
    expect(advancePlot(def, st, 2, ev("bread", "ben", 16)).state.stage).toBe("open");
    expect(advancePlot(def, st, 2, ev("arms", "ben", 5)).state.stage).toBe("standoff");
  });
});

describe("plots in a room", () => {
  it("change what's there while they last, and leave the room as it was", () => {
    const def = getArea("pdx_vanport")!;
    expect(dressed(def, {})).toBe(def);
    const wet = dressed(def, at("the_levee", "rising"));
    expect(wet.desc).toContain("foot of the levee");
    expect(wet.scenery!.length).toBe(def.scenery!.length + 1);
    expect(def.scenery!.some((x) => x.name === "the sandbags")).toBe(false);
    const lake = dressed(def, at("the_levee", "flooded"));
    expect(lake.spawns!.slice(0, def.spawns!.length)).toEqual(def.spawns);
  });

  it("every piece of work can be done, tires you, and counts for more beside your party", () => {
    for (const [room, stage, line, track] of [
      ["pdx_vanport", "rising", "fill sandbags", "levee"], ["pdx_vanport", "rising", "stack sandbags", "levee"],
      ["pdx_columbia_slough", "rising", "clear culvert", "levee"], ["pdx_houseboats", "rising", "tie mooring", "levee"],
      ["pdx_vanport", "flooded", "fill breach", "cleanup"],
    ] as const) {
      const s = area(room, at("the_levee", stage));
      const a = player(s, "Ana", "g"), b = player(s, "Ben", "g");
      a.stats!.str = 40; // sure of any check
      const o = go(s, a, line);
      expect(help(o), `${line}: ${seen(o, a)}`).toEqual([{ track, points: 2, name: "ana" }]);
      expect(o.host.some((h) => h.type === "plot")).toBe(true);
      expect(a.needs!.energy).toBeLessThan(100);
      expect(help(go(s, a, line))).toEqual([]);
      b.player!.group = undefined;
      b.stats!.str = 40;
      expect(help(go(s, b, line))[0]!.points).toBe(1);
      expect(help(go(s, a, line, T0 + 6 * HOUR)).length).toBe(1);
    }
  });

  it("gifts to someone collecting are put to use; the same gift later is only a gift", () => {
    const s = area("pdx_nw_clinic", at("the_cough", "spreading"));
    const p = player(s, "Ana");
    const medic = s.here().find((e) => e.template === "pdx_medic")!;
    const had = s.countOf(medic.id, "pdx_honey");
    s.give(p, "pdx_honey", T0);
    const o = go(s, p, "give honey to medic");
    expect(seen(o, p)).toContain("sets it aside for the sick");
    expect(help(o)).toEqual([{ track: "medicine", points: 2, name: "ana" }]);
    expect(s.countOf(medic.id, "pdx_honey")).toBe(had);
    s.worldFlags = at("the_cough", "contained");
    s.give(p, "pdx_honey", T0);
    const later = go(s, p, "give honey to medic");
    expect(help(later)).toEqual([]);
    expect(s.countOf(medic.id, "pdx_honey")).toBe(had + 1);
  });

  it("people bring it up, and the militia will take food", () => {
    const s = area("pdx_interstate_bridge", at("the_bridge", "shut"));
    const p = player(s, "Ana");
    expect(seen(go(s, p, "talk sentry"), p)).toMatch(/carrying food|three new holes/);
    s.give(p, "canned_food", T0);
    expect(help(go(s, p, "give can to sentry"))[0]).toMatchObject({ track: "bread", points: 2 });
    expect(storyBrief(s).join()).toContain("Washington militia");
    const clinic = area("pdx_nw_clinic", at("the_cough", "spreading"));
    const q = player(clinic, "Ben");
    expect(seen(go(clinic, q, "talk medic"), q)).toMatch(/nine of them|seen this one before/);
  });

  it("thanks reach the player as experience, a name, and something to keep", () => {
    const s = area("pdx_houseboats");
    const p = player(s, "Ana");
    const xp = p.player!.xp;
    const how = PLOTS.the_levee!.stages.held!.credit!;
    expect(seen(creditStory(s, p, how, T0), p)).toContain("cut a notch");
    expect(p.player!.xp).toBe(xp + how.xp);
    expect(p.player!.deeds!.at(-1)!.text).toBe(how.deed);
    expect(s.countOf(p.id, "pdx_smoked_salmon")).toBe(2);
  });
});

describe("jobs that belong to a plot", () => {
  const def = () => area("pdx_nw_clinic").quests.pdx_house_calls!;

  it("are offered while it lasts, go stale when it's over, and come round again", () => {
    const s = area("pdx_nw_clinic");
    const p = player(s, "Ana");
    expect(canOffer(def(), p, {})).toBe(false);
    expect(canOffer(def(), p, at("the_cough", "contained"))).toBe(false);
    expect(canOffer(def(), p, at("the_cough", "spreading"))).toBe(true);
    questLog(p).pdx_house_calls = { counts: [1, 0, 0], round: 0 };
    expect(reconcileQuestProgress(s.quests, p, s.area.id, at("the_cough", "outbreak"))).toEqual([]);
    expect(reconcileQuestProgress(s.quests, p, s.area.id, {})).toEqual([]);
    expect(reconcileQuestProgress(s.quests, p, s.area.id, at("the_cough", "broken")).join()).toContain("over, one way or the other");
    expect(questLog(p).pdx_house_calls).toBeUndefined();
    questLog(p).pdx_house_calls = { counts: [1, 1, 1], round: 0, done: true };
    expect(canOffer(def(), p, at("the_cough", "outbreak"))).toBe(false);
    expect(canOffer(def(), p, at("the_cough", "spreading", 1))).toBe(true);
  });

  it("can be taken and handed in by a party, by talking, and move the plot", () => {
    const s = area("pdx_nw_clinic", at("the_cough", "spreading"));
    const a = player(s, "Ana", "g"), b = player(s, "Ben", "g");
    a.attrs!.visited = ["pdx_old_town"]; // been there before: doesn't count this time
    pick(s, a, pick(s, a, pick(s, a, seen(go(s, a, "talk medic"), a), /ahead of this cough/), /I'll do it/), /I'll do it/);
    expect(questLog(a).pdx_house_calls!.counts).toEqual([0, 0, 0]);
    expect(questLog(b).pdx_house_calls).toBeDefined();
    for (const who of [a, b]) questLog(who).pdx_house_calls!.counts = [1, 1, 1];
    const back = pick(s, a, seen(go(s, a, "talk medic"), a), /I counted them/);
    const line = back.split("\n").find((l) => /It's done/.test(l))!;
    const o = go(s, a, /(\d+)\)/.exec(line)![1]!);
    expect(seen(o, b)).toContain("starts moving beds");
    expect(questLog(b).pdx_house_calls!.done).toBe(true);
    expect(help(o)).toHaveLength(2);
  });
});

describe("missions as a party", () => {
  it("share a job, pool what they carry, and are both paid a little extra", () => {
    const s = area("pdx_nw_clinic");
    const a = player(s, "Ana", "g"), b = player(s, "Ben", "g"), c = player(s, "Cy");
    a.attrs!.offered = "pdx_herbs_for_the_clinic";
    expect(seen(go(s, a, "accept"), b)).toContain("Ana takes on a job for your party");
    expect(questLog(c).pdx_herbs_for_the_clinic).toBeUndefined();
    s.give(a, "medicinal_herbs", T0);
    s.give(b, "medicinal_herbs", T0);
    s.give(c, "medicinal_herbs", T0);
    expect(seen(go(s, a, "quests"), a)).toContain("(2/3)");
    s.give(b, "medicinal_herbs", T0);
    const xp = [a.player!.xp, b.player!.xp];
    pick(s, a, pick(s, a, seen(go(s, a, "talk medic"), a), /I brought you herbs/), /It's done/);
    for (const [i, who] of [a, b].entries()) {
      expect(questLog(who).pdx_herbs_for_the_clinic!.done).toBe(true);
      expect(who.player!.xp - xp[i]!).toBe(63); // 50, and a quarter again for doing it together
      expect(s.countOf(who.id, "medicinal_herbs")).toBe(0);
    }
    expect(s.countOf(c.id, "medicinal_herbs")).toBe(1);
  });

  it("don't finish it for someone who hasn't done their part", () => {
    const s = area("pdx_pioneer_square");
    const a = player(s, "Ana", "g"), b = player(s, "Ben", "g");
    questLog(a).pdx_fountain_run = { counts: [1, 0] };
    questLog(b).pdx_fountain_run = { counts: [0, 0] };
    s.consume(a.id, "water_bottle", 1);
    const short = seen(go(s, a, "talk steward"), a);
    expect(short).toContain("(1/2)"); // Ben hasn't been to the fountain, so Ben's bottles don't count
    go(s, a, "0");
    s.give(a, "water_bottle", T0);
    pick(s, a, pick(s, a, seen(go(s, a, "talk steward"), a), /water|bottles|drink/i), /It's done/);
    expect(questLog(a).pdx_fountain_run!.done).toBe(true);
    expect(questLog(b).pdx_fountain_run!.done).toBeUndefined();
    expect(s.countOf(b.id, "water_bottle")).toBe(2);
  });
});
