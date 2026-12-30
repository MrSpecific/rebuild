import { describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import type { DialogState } from "../src/engine/dialog";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { encounterLines, encountersOf, type EncounterMemory } from "../src/engine/encounters";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { groupWords, howTheyKnow, overheard, radioReport, tellSighting, whenWords } from "../src/engine/sightings";
import { AreaState } from "../src/engine/state";
import { positionText, reportsOf, type IntelReport } from "../src/engine/territory";
import type { Entity } from "../src/engine/types";
import { getArea } from "../src/world/world";

setWorldLookup(getArea);
const NOON = 24_000 * HOUR + 12 * HOUR;

function world() {
  const s = new AreaState(getArea("fields")!, withConfig(), scripted([10]));
  initArea(s, NOON);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const me = newPlayer(s, "Ana", NOON);
  login(s, me.id, NOON);
  s.now = NOON;
  const place = getArea(s.area.exits[0]!.to)!;
  const someone = (faction?: string) => { const e = s.spawn("drifter", { area: s.area.id }, NOON); if (faction) (e.attrs ??= {}).faction = faction; return e; };
  const report = (npc: Entity, over: Partial<IntelReport> = {}): IntelReport => ({ area: place.id, name: place.name, at: NOON - HOUR, revision: 1, state: "passing", forces: [{ faction: "unaffiliated", role: "raiders", count: 4, aggressive: true }],
    observer: npc.name, observerId: npc.id, via: npc.name, receivedAt: NOON - HOUR, hops: 0, source: "seen", ...over });
  const run = (line: string) => handle(s, me.id, line, { now: NOON, realNow: NOON }).messages.map((m) => plain(m.text)).join("\n");
  const choices = () => (me.attrs!.dialog as DialogState).choices!;
  return { s, me, place, someone, report, run, choices };
}
const told = { observer: "a gaunt, bald drifter", observerId: "x", via: "a gaunt, bald drifter", hops: 1, source: "rumor" as const };
const talk = { ...told, via: "Mae Tran", hops: 2 };

describe("putting a sighting into words", () => {
  it("dates things the way people do", () => {
    const at = (day: number, hour: number) => 24_000 * HOUR + day * 24 * HOUR + hour * HOUR;
    expect(whenWords(at(0, 11.8), at(0, 12))).toBe("a little while ago");
    expect(whenWords(at(0, 10), at(0, 12))).toBe("a couple of hours ago");
    expect(whenWords(at(0, 7), at(0, 13))).toBe("this morning");
    expect(whenWords(at(0, 23), at(1, 9))).toBe("last night");
    expect(whenWords(at(0, 21), at(1, 2))).toBe("earlier tonight");
    expect(whenWords(at(0, 14), at(1, 9))).toBe("yesterday afternoon");
    expect(whenWords(at(0, 14), at(3, 9))).toBe("three days ago");
  });

  it("counts for a witness, rounds for anyone else, and knows its own people", () => {
    const f = { faction: "commons", role: "garrison" as const, count: 4 };
    expect(groupWords(f).text).toBe("four people from the Commons");
    expect(groupWords(f, { counted: false }).text).toBe("a few people from the Commons");
    expect(groupWords(f, { ours: "commons" }).text).toBe("some of our people");
    expect(groupWords({ ...f, role: "patrol" }, { ours: "commons" }).text).toBe("one of our patrols");
  });

  it("says who it came from, then only that it was heard, and never recites the record", () => {
    const { s, me, someone, report } = world();
    for (let i = 0; i < 40; i++) {
      const npc = someone();
      const lines = [{}, told, talk].map((x) => tellSighting(s, npc, me, report(npc, x), NOON));
      expect(lines[0]).toMatch(/\bI\b/);
      expect(lines[0]).toMatch(/four raiders/i);
      expect(lines[1]).toMatch(/a drifter/i);
      expect(lines[1]).not.toMatch(/gaunt|four/);
      expect(lines[2]).toMatch(/I heard|people are saying|somebody saw/i);
      expect(lines[2]).not.toContain("Mae Tran");
      expect(howTheyKnow(s, npc, me, report(npc, talk), NOON)).toMatch(/Mae Tran told me.*a drifter who saw it/);
      for (const line of lines) expect(line).not.toMatch(/[{}]|undefined|unaffiliated|passing forces|reached me through|\bseen by\b/);
      s.remove(npc.id);
    }
  });

  it("leaves nothing unfilled, whoever it's about and however old it is", () => {
    const { s, me, someone, report } = world(), npc = someone("commons"), other = someone();
    for (const state of ["held", "contested", "passing", "cleared"] as const) for (const age of [0, 5, 20, 60]) for (const x of [{}, told, talk]) for (const id of ["unaffiliated", "commons", "redoubt", "canada", "rust_gang"]) {
      const r = report(npc, { ...x, state, at: NOON - age * HOUR, controller: state === "held" || state === "contested" ? id : undefined, forces: state === "cleared" ? [] : [{ faction: id, role: "raiders", count: 2 }, { faction: id, role: "patrol", count: 3 }] });
      for (let i = 0; i < 4; i++) for (const line of [tellSighting(s, npc, me, r, NOON), overheard(s, npc, other, r, undefined, NOON), radioReport(s, npc, r, NOON)]) {
        expect(line).not.toMatch(/[{}]|undefined|  |\.\.|\ba lot of of\b/);
        expect(line).toContain(r.name);
        if (age >= 20 && state === "held" && id !== "commons" && !line.includes("here.") && !line.startsWith("This is") && !line.startsWith("Anyone")) expect(line).not.toMatch(/\bare holding\b/);
      }
    }
  });

  it("notices when it's changed since the player last knew", () => {
    const { s, me, someone, report } = world(), npc = someone();
    (me.attrs ??= {}).territoryIntel = { [report(npc).area]: report(npc, { at: NOON - 9 * HOUR, state: "cleared", forces: [] }) };
    expect(tellSighting(s, npc, me, report(npc), NOON)).toMatch(/changed|out of date|moved on/);
  });

  it("lets you ask how they know, and who those people are", () => {
    const w = world(), npc = w.someone();
    const r = w.report(npc, { ...talk, state: "held", controller: "rust_gang", forces: [{ faction: "rust_gang", role: "raiders", count: 3 }] });
    (npc.attrs ??= {}).territoryIntel = { [r.area]: r };
    w.run(`talk #${npc.id}`);
    const ask = w.choices().findIndex((c) => c.intent === "ask:field reports");
    expect(w.choices()[ask]!.text).toContain(r.name);
    expect(w.run(String(ask + 1))).toContain(r.name);
    expect(reportsOf(w.me)[r.area]).toMatchObject({ hops: 3, at: r.at });
    const sure = w.choices().findIndex((c) => c.intent === `sure:${r.area}`);
    expect(w.choices().some((c) => /the Rust Gang\?$/.test(c.text))).toBe(true);
    expect(w.run(String(sure + 1))).toContain("Mae Tran told me");
    expect(w.choices().some((c) => c.intent.startsWith("sure:"))).toBe(false);
  });

  it("answers a question about danger from the map when there's no report", () => {
    const w = world(), npc = w.someone();
    w.run(`talk #${npc.id}`);
    expect(w.run("Is there any danger around here?")).not.toMatch(/undefined/);
    expect(reportsOf(w.me)).toEqual({});
  });

  it("gets an answer from whoever is told, and keeps exact numbers for the map", () => {
    const { s, someone, report } = world(), a = someone(), b = someone(), r = report(a);
    expect(overheard(s, a, b, r, undefined, NOON).split("\n")).toHaveLength(2);
    expect(overheard(s, a, b, r, report(a, { state: "cleared", forces: [] }), NOON)).toMatch(/not what I'd heard|Since when/);
    expect(positionText(r)).toBe("4 raiders passing through");
  });

  it("tells you about a fight you missed when you ask for news", () => {
    const w = world(), npc = w.someone();
    const m: EncounterMemory = { id: "kill:r:1", at: NOON - 5 * MINUTE, area: "elsewhere", place: "Elk Meadow", kind: "kill", subject: { id: "r", name: "a gaunt, bald raider", animal: false, aggressive: true },
      actor: { id: "bo", name: "Bo", player: true }, players: ["bo"], foughtWith: ["bo"], participated: false, foughtBack: true, hurt: false, threat: true, ally: false, surface: { base: "grass", exposed: true } as EncounterMemory["surface"], saidTo: [] };
    (npc.attrs ??= {}).encounters = [m];
    expect(encountersOf(npc, NOON)).toHaveLength(1);
    expect(encounterLines(npc, m, w.me, NOON).join(" ")).not.toMatch(/gaunt/);
    w.run(`talk #${npc.id}`);
    expect(Array.from({ length: 4 }, () => w.run("any news?")).join("\n")).toMatch(/the raider[\s\S]*Elk Meadow/i);
  });
});
