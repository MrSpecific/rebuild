import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
// @ts-expect-error: plain browser module
import { KINDS, kindCounts, midway, pagesOf } from "../public/journal.js";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import { makeDeal } from "../src/engine/deals";
import { arrive, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { JOURNAL, jot, notesOf } from "../src/engine/journal";
import { fullJournal, jobsView, storyView } from "../src/engine/journal-view";
import { plain } from "../src/engine/markup";
import { finishQuest, takeQuest } from "../src/engine/missions";
import { PLOTS, QUESTS, questLog, startPlot } from "../src/engine/quests";
import { recordDeed, REPUTATION } from "../src/engine/reputation";
import { scripted } from "../src/engine/rng";
import { pickerTargets } from "../src/engine/suggest";
import { keepsWalking } from "../src/engine/trips";
import { bringAlong, escortedBy } from "../src/engine/escorts";
import { AreaState } from "../src/engine/state";
import { getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 12 * HOUR;
beforeAll(() => setWorldLookup(getArea));

function room(id = "camp_square", name = "Ana") {
  const s = new AreaState(structuredClone(getArea(id)!), withConfig(), scripted([10]));
  initArea(s, T0);
  const me = newPlayer(s, name, T0);
  login(s, me.id, T0);
  let real = T0;
  const run = (line: string, now = T0) => handle(s, me.id, line, { now, realNow: real += 6000 }).messages
    .filter((m) => m.to !== "room" && m.to.includes(me.id)).map((m) => plain(m.text)).join("\n");
  const entries = () => fullJournal(s, me).days.flatMap((d) => d.entries);
  return { s, me, run, entries };
}
const texts = (list: { kind: string; text: string }[], kind: string) => list.filter((e) => e.kind === kind).map((e) => e.text);

describe("jobs you have on", () => {
  it("stars missions above ready jobs, persists the choice, and supports unstar and autocomplete", () => {
    const { s, me, run } = room();
    takeQuest(s, me, QUESTS.rats_in_the_pumphouse!);
    takeQuest(s, me, QUESTS.the_rust_gang!);
    questLog(me).rats_in_the_pumphouse!.counts = [3];
    expect(jobsView(s, me, T0).jobs[0]!.id).toBe("rats_in_the_pumphouse");
    expect(run("focus on the rust gang")).toContain("Focused: The Rust Gang");
    me.attrs = JSON.parse(JSON.stringify(me.attrs));
    expect(jobsView(s, me, T0).jobs[0]).toMatchObject({ id: "the_rust_gang", starred: true });
    expect(pickerTargets(s, me, T0).starredMissions.map(x => x.fill)).toEqual(["the_rust_gang"]);
    expect(run("quests").indexOf("★ The Rust Gang")).toBeLessThan(run("quests").indexOf("Rats in the Pump House"));
    run("star the_rust_gang"); expect(me.attrs!.focusedJobs).toEqual(["the_rust_gang"]);
    run("unstar the rust gang");
    expect(jobsView(s, me, T0).jobs[0]!.id).toBe("rats_in_the_pumphouse");
    expect(jobsView(s, me, T0).jobs.every(j => !j.starred)).toBe(true);
    expect(pickerTargets(s, me, T0).starredMissions).toEqual([]);
  });

  it("asks which job when names overlap, and doesn't let stale focus or abandon choices reopen finished jobs", () => {
    const { s, me, run } = room();
    takeQuest(s, me, QUESTS.rats_in_the_pumphouse!); takeQuest(s, me, QUESTS.the_rust_gang!);
    expect(run("focus the")).toContain("which mission?"); expect(me.attrs!.focusedJobs).toBeUndefined();
    run("abandon rats_in_the_pumphouse");
    expect(questLog(me).rats_in_the_pumphouse!.done).toBeUndefined();
    run("2"); expect(questLog(me).rats_in_the_pumphouse!.done).toBeUndefined();
    questLog(me).rats_in_the_pumphouse!.done = true;
    expect(run("abandon rats_in_the_pumphouse confirm")).toContain("No matching active mission");
    expect(run("focus rats_in_the_pumphouse")).toContain("No matching active mission");
    expect(questLog(me).rats_in_the_pumphouse!.abandoned).toBeUndefined();
  });

  it("abandons only the player's share of a party mission and preserves their inventory", () => {
    const { s, me, run } = room(); const friend = newPlayer(s, "Bo", T0); login(s, friend.id, T0);
    me.player!.group = friend.player!.group = "friends";
    takeQuest(s, me, QUESTS.rats_in_the_pumphouse!);
    const before = s.held(me.id).map(i => i.id), xp = me.player!.xp;
    run("abandon mission rats_in_the_pumphouse confirm");
    expect(questLog(me).rats_in_the_pumphouse).toMatchObject({ done: true, abandoned: true, failed: true });
    expect(questLog(friend).rats_in_the_pumphouse!.done).toBeUndefined();
    expect(s.held(me.id).map(i => i.id)).toEqual(before); expect(me.player!.xp).toBe(xp);
    expect(jobsView(s, me, T0).jobs).toEqual([]); expect(jobsView(s, friend, T0).jobs).toHaveLength(1);
  });

  it("journal controls are safe to use while travelling without making base actions travel-safe", () => {
    for (const command of ["focus the_rust_gang", "unstar the_rust_gang", "abandon the_rust_gang confirm"]) expect(keepsWalking(command)).toBe(true);
    expect(keepsWalking("abandon base")).toBe(false);
  });

  it("releases an abandoned escort, or lets a party member still doing the mission lead", () => {
    for (const shared of [false, true]) {
      const { s, me, run } = room();
      const def = { ...QUESTS.the_rust_gang!, id: "escort_test", objectives: [{ type: "escort" as const, who: "survivor", to: "overpass", arrive: "Home at last.", label: "Escort a survivor" }] };
      s.quests = { ...s.quests, [def.id]: def };
      const mate = newPlayer(s, "Bo", T0); login(s, mate.id, T0);
      if (shared) me.player!.group = mate.player!.group = "crew";
      takeQuest(s, me, def); bringAlong(s, me, def.id, T0);
      const npc = s.here().find(e => escortedBy(e, me))!;
      expect(npc).toBeDefined(); run("abandon escort_test confirm");
      expect(escortedBy(npc, me)).toBe(false);
      expect(npc.npc!.mind?.goal?.target).toBe(shared ? mate.id : undefined);
      expect(escortedBy(npc, mate)).toBe(shared);
    }
  });

  it("shows what's left to do, where to go next, and when it's ready", () => {
    const { s, me } = room();
    expect(jobsView(s, me, T0).jobs).toEqual([]);
    me.attrs!.visited = ["camp_square", "main_street"];
    takeQuest(s, me, QUESTS.the_rust_gang!);
    let [job] = jobsView(s, me, T0).jobs;
    expect(job).toMatchObject({ kind: "job", title: "The Rust Gang", goals: [{ have: 0, need: 1 }, { have: 0, need: 3 }], go: { room: "overpass" } });
    expect(job!.ready).toBeUndefined();
    questLog(me).the_rust_gang!.counts = [1, 5];
    [job] = jobsView(s, me, T0).jobs;
    expect(job).toMatchObject({ ready: true, goals: [{ have: 1 }, { have: 3, need: 3 }] });
    // Already where it's handed in, so there's nowhere to head for.
    expect(job!.go).toBeUndefined();
    questLog(me).the_rust_gang!.done = true;
    expect(jobsView(s, me, T0).jobs).toEqual([]);
  });

  it("only offers the way to somewhere they know of", () => {
    const { s, me } = room();
    me.attrs!.visited = []; delete me.attrs!.spotted; delete me.attrs!.heard;
    takeQuest(s, me, QUESTS.the_rust_gang!);
    expect(jobsView(s, me, T0).jobs[0]!.go).toBeUndefined();
  });

  it("puts something promised to a person beside the jobs, counts what's carried, and says when it's late", () => {
    const { s, me } = room("fields");
    const emil = s.spawn("homesteader", { area: s.area.id }, T0);
    emil.name = "Emil"; emil.keywords = ["emil"]; emil.attrs!.title = "Emil, a slight homesteader";
    takeQuest(s, me, QUESTS.the_rust_gang!);
    makeDeal(s, emil, me, { kind: "promise", template: "firewood", qty: 2, hours: 24 }, T0);
    const promise = (now = T0) => jobsView(s, me, now).jobs.find((j) => j.kind === "promise")!;
    expect(promise()).toMatchObject({ title: "2 firewood for Emil", goals: [{ have: 0, need: 2 }] });
    expect(promise().due).toBeTruthy();
    s.give(me, "firewood", T0); s.give(me, "firewood", T0);
    expect(promise()).toMatchObject({ ready: true, goals: [{ have: 2, need: 2 }] });
    // Whatever can be handed in is first.
    expect(jobsView(s, me, T0).jobs[0]!.kind).toBe("promise");
    expect(promise(T0 + 30 * HOUR)).toMatchObject({ late: true });
  });

  it("tells how every plot stands without breaking, and who has helped", () => {
    for (const def of Object.values(PLOTS)) {
      const st = startPlot(def, T0);
      for (const stage of Object.keys(def.stages)) {
        const v = storyView(def, { ...st, stage }, ["ana"]);
        if (v?.share !== undefined) { expect(v.share).toBeGreaterThanOrEqual(0); expect(v.share).toBeLessThanOrEqual(1); }
        expect(v?.helped).toBeUndefined();
      }
      expect(storyView(def, { ...st, helpers: { any: { ana: 2 } } } as never, ["ana"])?.helped ?? true).toBe(true);
    }
  });
});

describe("the journal", () => {
  it("writes down a place once, and who was met there, without command hints", () => {
    const { s, me, run, entries } = room();
    run("talk tom"); run("talk tom");
    arrive(s, me.id, T0);
    expect(texts(entries(), "place")).toEqual(["Camp Square"]);
    const tom = entries().filter((e) => e.kind === "person");
    expect(tom).toMatchObject([{ text: "Old Tom", where: "Camp Square" }]);
    expect(tom[0]!.more).toMatch(/hunting rifle/);
    expect(tom[0]!.more).not.toMatch(/Try '/);
  });

  it("tells how a finished job ended, once, though people talk about it too", () => {
    const { s, me, entries } = room();
    takeQuest(s, me, QUESTS.the_rust_gang!);
    questLog(me).the_rust_gang!.counts = [1, 3];
    finishQuest(s, me, QUESTS.the_rust_gang!, T0);
    expect(texts(entries(), "job")).toEqual(["The Rust Gang"]);
    expect(entries().find((e) => e.kind === "job")!.more).toBeTruthy();
    expect(texts(entries(), "deed")).toEqual([]);
  });

  it("keeps a deed after people have stopped telling it", () => {
    const { s, me, entries } = room();
    for (let i = 0; i <= REPUTATION.maxDeeds; i++) recordDeed(s, me, "kindness", `helped stranger${i} out`, 1, T0 + i * HOUR);
    expect(me.player!.deeds!.length).toBe(REPUTATION.maxDeeds);
    expect(texts(entries(), "deed")).toHaveLength(REPUTATION.maxDeeds + 1);
  });

  it("gives players from before journals the places and jobs they already had", () => {
    const { s, me } = room();
    delete me.player!.journal;
    me.attrs!.visited = ["camp_square", "main_street"];
    questLog(me).the_rust_gang = { counts: [1, 3], done: true };
    const { days } = fullJournal(s, me);
    expect(days).toHaveLength(1);
    expect(days[0]!.day).toBeUndefined();
    expect(texts(days[0]!.entries, "job")).toEqual(["The Rust Gang"]);
    expect(texts(days[0]!.entries, "place").sort()).toEqual(["Camp Square", "Main Street"]);
  });

  it("stays a sensible size, letting go of places before people", () => {
    const { me } = room();
    me.player!.journal = [];
    jot(me, { at: T0, kind: "person", text: "Mara", ref: "mara" });
    for (let i = 0; i < JOURNAL.max + 20; i++) jot(me, { at: T0 + i, kind: "place", text: `Place ${i}`, ref: `r${i}` });
    expect(notesOf(me)).toHaveLength(JOURNAL.max);
    expect(notesOf(me)[0]!.text).toBe("Mara");
  });

  it("changes its stamp when there's something new to read, and can be read as text", () => {
    const { s, me, run } = room();
    const before = jobsView(s, me, T0).pages;
    run("talk tom");
    expect(jobsView(s, me, T0).pages).not.toBe(before);
    expect(run("journal")).toMatch(/Met Old Tom/);
    expect(run("quests")).not.toMatch(/Met Old Tom/);
  });
});

describe("the journal in the browser", () => {
  const view = { days: [
    { day: "Day 2", entries: [{ kind: "place", text: "The Rail Yard", part: "night" }, { kind: "place", text: "Main Street", part: "night" }, { kind: "person", text: "Mara", part: "night" }, { kind: "place", text: "Camp Square", part: "morning" }] },
    { entries: [{ kind: "job", text: "Clean Water" }] },
  ] };
  it("puts places come to one after another on one line, and filters", () => {
    expect(kindCounts(view)).toEqual([{ kind: "job", count: 1 }, { kind: "person", count: 1 }, { kind: "place", count: 3 }]);
    const all = pagesOf(view);
    expect(all.days[0].rows.map((r: { places?: unknown[] }) => r.places?.length ?? 0)).toEqual([2, 0, 1]);
    expect(pagesOf(view, "person").days).toHaveLength(1);
    expect(pagesOf(view, "all", 3)).toMatchObject({ more: 2 });
    expect(midway("The Rail Yard")).toBe("the Rail Yard");
  });
  it("has an icon for every kind of page", () => {
    const html = readFileSync("public/index.html", "utf8");
    for (const k of Object.values(KINDS) as { icon: string }[]) expect(html).toContain(`id="i-${k.icon}"`);
  });
});
