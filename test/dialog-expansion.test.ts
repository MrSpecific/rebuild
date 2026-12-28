import { beforeAll, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import type { DialogState } from "../src/engine/dialog";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { gmContext } from "../src/engine/gm";
import { heardOf, placeAt, setGazetteer } from "../src/engine/hearsay";
import { plain } from "../src/engine/markup";
import { validatePersonalTopics } from "../src/engine/personal-catalog";
import { personalConversation, personalOptions } from "../src/engine/personal-dialog";
import { AUTHORED_PERSONAL_TOPICS, personalOpening, type PersonalTopic } from "../src/engine/npc-personalities";
import { relationship, remember } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { PEOPLE } from "../src/world/people";
import { gazetteer } from "../src/world/known-as";
import { allAreas, getArea, ZONES } from "../src/world/world";
import type { Outcome } from "../src/engine/types";

const NOW = 1012 * HOUR;
beforeAll(() => { setWorldLookup(getArea); setGazetteer(() => gazetteer(getArea, ZONES)); });
function game(template: string) {
  const person = PEOPLE.find(p => p.id === template)!;
  const s = new AreaState(getArea(person.at)!, withConfig(), scripted([20]));
  s.zones = ZONES; initArea(s, NOW);
  for (const e of s.here()) if (e.npc) s.remove(e.id);
  const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW);
  const npc = s.spawn(template, { area: s.area.id }, NOW);
  const rel = remember(s, npc, p, NOW, "conversation", "met", 0); rel.opinion = 0;
  const state = () => p.attrs!.dialog as DialogState;
  const branch = (intent: string) => personalConversation(s, p, npc, intent, NOW);
  const run = (command: string) => handle(s, p.id, command, { now: NOW, realNow: NOW });
  const pick = (action: string) => {
    const index = state().choices!.findIndex(x => x.intent.endsWith(`:${action}`));
    expect(index, action).toBeGreaterThanOrEqual(0);
    return run(String(index + 1));
  };
  return { s, p, npc, rel, branch, run, pick, state };
}
const text = (out: Outcome) => plain(out.messages.map(m => m.text).join("\n"));
const continuations = PEOPLE.flatMap(p => (p.personal ?? []).filter(t => t.continues).map(topic => ({ template: p.id, topic })));

describe("remembering an actual answer", () => {
  it.each(continuations)("$template recalls either answer in $topic.id without borrowing another listener's choice", ({ template, topic }) => {
    const c = topic.continues!, parent = AUTHORED_PERSONAL_TOPICS[template]!.find(t => t.id === c.topic)!;
    const path = parent.followups!.find(p => p.id === c.path)!;
    for (const response of path.responses) {
      const g = game(template);
      expect(personalOptions(g.s, g.p, g.npc, NOW).some(x => x.intent === `personal:${topic.id}`)).toBe(false);
      expect(text(g.branch(`personal:${topic.id}`))).toContain("another time");
      g.branch(`personal:${parent.id}`); g.pick("listen"); g.pick("thanks"); g.pick(`explore_${path.id}`); g.pick("follow");
      expect(text(g.branch(`personal:${topic.id}`))).toContain("another time");
      // Restore the source after the refused attempt and answer the actual offered choice.
      g.branch(`personal:${parent.id}`); g.pick(`respond_${response.id}`);
      expect(g.rel.personalTalk!.threads[parent.id]!.responses![path.id]).toBe(response.id);
      // Finish any other branches before the next story replaces this topic's questions.
      for (const remaining of parent.followups!.filter(p => p.id !== path.id)) {
        g.pick(`explore_${remaining.id}`); g.pick("follow"); g.pick(`respond_${remaining.responses[0]!.id ?? 0}`);
      }
      expect(g.state().choices!.some(x => x.intent === `personal:${topic.id}`)).toBe(true);
      const saved = JSON.parse(JSON.stringify(g.npc)); g.s.add(saved);
      const out = personalConversation(g.s, g.p, saved, `personal:${topic.id}`, NOW);
      expect(text(out)).toContain(c.openings[response.id!]!);
      const context = JSON.stringify(gmContext(g.s, g.p, "hello", [], NOW));
      expect(context).toContain(c.openings[response.id!]!);
      const other = newPlayer(g.s, "Bo", NOW);
      expect(text(personalConversation(g.s, other, saved, `personal:${topic.id}`, NOW))).toContain("another time");
      expect(JSON.stringify(gmContext(g.s, other, "hello", [], NOW))).not.toContain(c.openings[response.id!]!);
      const progress = structuredClone(relationship(saved, g.p)!.personalTalk);
      personalConversation(g.s, g.p, saved, `personal:${parent.id}:more_${path.id}_detail:respond_${path.responses.find(r => r.id !== response.id)!.id}`, NOW);
      expect(relationship(saved, g.p)!.personalTalk).toEqual(progress);
    }
  });

  it("does not invent an answer when an older save only recorded entering the path", () => {
    const g = game("who_teo_vance");
    g.rel.personalTalk = { earned: 6, threads: { teo_parcels: { node: "shared", explored: ["wrapping"] } } };
    expect(text(g.branch("personal:teo_labels"))).toContain("another time");
    expect(JSON.stringify(gmContext(g.s, g.p, "hello", [], NOW))).not.toContain("You said dry mattered more than neat");
  });

  it("uses response IDs rather than their display order", () => {
    const g = game("who_teo_vance");
    g.branch("personal:teo_parcels"); g.pick("listen"); g.pick("explore_wrapping"); g.pick("follow"); g.pick("respond_careful");
    const original = AUTHORED_PERSONAL_TOPICS.who_teo_vance!;
    const copy = structuredClone(original);
    const path = copy.find(t => t.id === "teo_parcels")!.followups![0]!;
    path.responses = [...path.responses].reverse();
    try {
      AUTHORED_PERSONAL_TOPICS.who_teo_vance = copy;
      expect(text(g.branch("personal:teo_labels"))).toContain("You said you'd notice careful wrapping");
    } finally { AUTHORED_PERSONAL_TOPICS.who_teo_vance = original; }
  });
});

describe("grounded recommendations and smaller menus", () => {
  const retreats = PEOPLE.flatMap(p => (p.personal ?? []).filter(t => t.place).map(topic => ({ template: p.id, topic })));
  it.each(retreats)("$template names a real destination only after rapport, then offers a usable route", ({ template, topic }) => {
    const g = game(template), place = placeAt(topic.place!)!;
    expect(place).toBeDefined();
    expect(text(g.branch(`personal:${topic.id}`))).toContain("another time");
    expect(heardOf(g.p)[place.id]).toBeUndefined();
    expect(JSON.stringify(gmContext(g.s, g.p, "hello", [], NOW))).not.toContain(topic.opening);
    g.rel.opinion = 20;
    if (topic.continues) {
      // Rapport alone must not invent a choice required by a personal recommendation.
      expect(text(g.branch(`personal:${topic.id}`))).toContain("another time");
      const c = topic.continues, parent = AUTHORED_PERSONAL_TOPICS[template]!.find(t => t.id === c.topic)!;
      const path = parent.followups!.find(p => p.id === c.path)!;
      g.branch(`personal:${parent.id}`); g.pick("listen"); g.pick(`explore_${path.id}`); g.pick("follow"); g.pick(`respond_${path.responses[0]!.id}`);
    }
    g.run(`talk #${g.npc.id}`);
    const answer = g.run("Where do you go to clear your head?");
    expect(text(answer)).toContain(personalOpening(topic, g.rel.personalTalk?.threads ?? {}));
    expect(heardOf(g.p)[place.id]).toBe(g.npc.name);
    expect(answer.host.some(h => h.type === "map")).toBe(true);
    const index = g.state().choices!.findIndex(c => c.intent === `cmd:route ${getArea(topic.place!)!.name}`);
    expect(index).toBeGreaterThanOrEqual(0);
    const route = text(g.run(String(index + 1)));
    expect(route).not.toMatch(/don't know|cannot find|no route|which place/i);
    expect(route).toContain(getArea(topic.place!)!.name);
    const other = newPlayer(g.s, "Bo", NOW);
    expect(heardOf(other)[place.id]).toBeUndefined();
  });

  it("doesn't add generic personal menus to people who already have a written life", () => {
    const g = game("who_itzel_morales");
    g.run(`talk #${g.npc.id}`);
    expect(g.state().extras!.filter(x => x.intent.startsWith("personal:"))).toHaveLength(1);
    expect(personalOptions(g.s, g.p, g.npc, NOW).map(x => x.intent)).toEqual(["personal:itzel_shade"]);
    expect(g.state().extras!.some(x => x.intent.startsWith("pt:now:") || x.intent.startsWith("pt:friend:"))).toBe(false);
  });
});

describe("personal dialogue authoring checks", () => {
  const fixture = () => ({ who_teo_vance: structuredClone(AUTHORED_PERSONAL_TOPICS.who_teo_vance!) as PersonalTopic[] });
  it("validates every registered topic, destination, follow-up and continuation", () => {
    expect(validatePersonalTopics(AUTHORED_PERSONAL_TOPICS, Object.keys(TEMPLATES), allAreas().map(a => a.id))).toEqual([]);
  });
  it("rejects missing or cross-character references, incomplete callbacks and cycles", () => {
    const catalog = fixture(), continuation = catalog.who_teo_vance.find(t => t.id === "teo_labels")!;
    continuation.continues!.topic = "somebody_elses_story";
    expect(validatePersonalTopics(catalog).join("\n")).toContain("missing continuation source");
    continuation.continues!.topic = "teo_parcels";
    delete continuation.continues!.openings.careful;
    expect(validatePersonalTopics(catalog).join("\n")).toContain("missing callback for careful");
    const parent = catalog.who_teo_vance.find(t => t.id === "teo_parcels")!;
    parent.continues = { topic: "teo_labels", path: "bad_hand", openings: { checked: "One.", same: "Two." } };
    expect(validatePersonalTopics(catalog).join("\n")).toContain("continuation cycle");
  });
  it("rejects duplicate intent IDs, nonexistent places and unstable callback response IDs", () => {
    const catalog = fixture(), parent = catalog.who_teo_vance.find(t => t.id === "teo_parcels")!;
    catalog.who_teo_vance.push(structuredClone(parent));
    expect(validatePersonalTopics(catalog).join("\n")).toContain("duplicate topic ID");
    catalog.who_teo_vance.pop();
    parent.followups![0]!.responses = parent.followups![0]!.responses.map(({ id: _id, ...rest }) => rest);
    expect(validatePersonalTopics(catalog).join("\n")).toContain("needs stable response IDs");
    expect(validatePersonalTopics(catalog, ["who_teo_vance"], []).join("\n")).toContain("unknown destination");
  });
});
