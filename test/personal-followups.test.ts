import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import type { DialogState } from "../src/engine/dialog";
import { newPlayer } from "../src/engine/engine";
import { plain, segments } from "../src/engine/markup";
import { PERSONAL_FOLLOWUPS } from "../src/engine/personal-followups";
import { PERSONAL_TOPICS } from "../src/engine/npc-personalities";
import { personalConversation, personalOptions } from "../src/engine/personal-dialog";
import { relationship, remember } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { NpcPersona } from "../src/engine/types";

const NOW = 1000 * HOUR;
const styles = ["terse", "measured", "conversational"] as const;
function setup(topicId = "coffee", style: NpcPersona["speech"] = "measured") {
  const s = new AreaState({ id: "room", name: "Room", desc: "A room.", region: "test", outdoor: false, exits: [] }, withConfig(), scripted([20]));
  s.now = NOW;
  const p = newPlayer(s, "Ash", NOW), npc = s.spawn("survivor", { area: "room" }, NOW);
  const topic = PERSONAL_TOPICS.find(t => t.id === topicId)!;
  npc.npc!.persona = { version: 1, speech: style, likes: [], dislikes: [], values: [], history: [], [topic.kind]: [topicId] };
  remember(s, npc, p, NOW, "conversation", "met", 0).opinion = topic.kind === "history" ? 20 : 0;
  // The old ungrounded walking story is retained only for conversations already in a save.
  if (topicId === "walking") relationship(npc, p)!.personalTalk = { earned: 0, threads: { walking: { node: "start" } } };
  const run = (intent: string) => personalConversation(s, p, npc, intent, NOW);
  const choices = () => (p.attrs!.dialog as DialogState).choices!;
  const pick = (action: string) => {
    const choice = choices().find(c => c.intent.endsWith(`:${action}`));
    expect(choice, action).toBeDefined();
    return run(choice!.intent);
  };
  const rel = () => relationship(npc, p)!;
  return { s, p, npc, run, choices, pick, rel, topicId };
}
const text = (out: ReturnType<typeof personalConversation>) => plain(out.messages.map(m => m.text).join("\n"));

describe("deeper personal threads", () => {
  const paths = Object.entries(PERSONAL_FOLLOWUPS).flatMap(([id, followups]) => followups.flatMap(path => styles.map(style => ({ id, path, style }))));
  it.each(paths)("follows $id / $path.id in the $style voice through its own response choices", ({ id, path, style }) => {
    const g = setup(id, style), before = g.rel().opinion;
    g.run(`personal:${id}`); g.pick("listen");
    expect(text(g.pick(`explore_${path.id}`))).toContain(path.reply[style]);
    expect(g.rel().personalTalk!.threads[id]!.node).toBe(`more_${path.id}`);
    expect(g.choices().map(c => c.text)).toContain(path.next.ask);
    const follow = g.pick("follow");
    expect(text(follow)).toContain(path.next.reply[style]);
    expect(segments(follow.messages.map(m => m.text).join("\n")).filter(s => s.kind === "branch").map(s => s.text)).toEqual(["2 ways to respond"]);
    expect(text(g.pick("respond_0"))).toContain(path.responses[0]!.reply[style]);
    expect(g.rel().opinion).toBe(before + 4);
    expect(g.rel().personalTalk!.threads[id]!.explored).toEqual([path.id]);
    expect(g.choices().some(c => c.intent.endsWith(`explore_${path.id}`))).toBe(false);
    expect(g.rel().memories.at(-1)?.text).toContain(path.responses[0]!.text);
    const snapshot = structuredClone(g.rel().personalTalk);
    g.run(`personal:${id}:more_${path.id}_detail:respond_0`);
    g.run(`personal:${id}:shared:explore_${path.id}`);
    expect(g.rel().personalTalk).toEqual(snapshot);
    expect(g.rel().opinion).toBe(before + 4);
  });

  it("keeps polite disagreement neutral and offers a different follow-up afterward", () => {
    const g = setup();
    g.run("personal:coffee"); g.pick("listen"); g.pick("explore_cup"); g.pick("follow");
    const before = g.rel().opinion;
    expect(text(g.pick("respond_1"))).toContain("You can have the nice one");
    expect(g.rel().opinion).toBe(before);
    expect(g.choices().some(c => c.intent.endsWith("explore_company"))).toBe(true);
  });

  it("resumes the same branch after leaving the conversation and reloading", () => {
    const g = setup("repairing");
    g.run("personal:repairing"); g.pick("listen"); g.pick("explore_teaching"); g.pick("follow");
    const saved = JSON.parse(JSON.stringify([...g.s.entities.values()]));
    const loaded = new AreaState(g.s.area, g.s.config, scripted([20]));
    for (const e of saved) loaded.add(e);
    const p = loaded.get(g.p.id)!, npc = loaded.get(g.npc.id)!;
    delete p.attrs!.dialog;
    const out = personalConversation(loaded, p, npc, "personal:repairing", NOW);
    expect(text(out)).toContain("A loose handle or a hinge");
    expect((p.attrs!.dialog as DialogState).choices![0]!.intent).toBe("personal:repairing:more_teaching_detail:respond_0");
    const other = newPlayer(loaded, "Bo", NOW);
    personalConversation(loaded, other, npc, "personal:repairing", NOW);
    expect(relationship(npc, other)!.personalTalk!.threads.repairing!.node).toBe("start");
    expect(relationship(npc, p)!.personalTalk!.threads.repairing!.node).toBe("more_teaching_detail");
  });

  it("opens new follow-ups on completed old saves, but respects topics the NPC closed", () => {
    const g = setup();
    g.rel().personalTalk = { earned: 4, threads: { coffee: { node: "shared", lastReply: "You're welcome." } } };
    const out = g.run("personal:coffee");
    expect(g.choices().filter(c => c.intent.includes("explore_"))).toHaveLength(2);
    expect(text(out)).toContain("2 ways to respond");
    expect(personalOptions(g.s, g.p, g.npc, NOW)[0]!.weight).toBe(88);
    g.rel().personalTalk!.threads.coffee!.node = "repaired";
    g.run("personal:coffee");
    expect(g.choices().some(c => c.intent.includes("explore_"))).toBe(false);
  });

  it("ends after both paths, keeps an exit at every step, and cannot farm goodwill", () => {
    const g = setup();
    g.run("personal:coffee"); g.pick("listen"); g.pick("thanks");
    g.rel().personalTalk!.earned = 11;
    for (const path of PERSONAL_FOLLOWUPS.coffee!) {
      for (const action of [`explore_${path.id}`, "follow", "respond_0"]) {
        expect(g.choices().some(c => c.intent === `cmd:talk #${g.npc.id}`)).toBe(true);
        g.pick(action);
      }
    }
    expect(g.rel().personalTalk!.earned).toBe(12);
    expect(g.rel().opinion).toBe(5);
    expect(g.choices()).toHaveLength(1);
    expect(personalOptions(g.s, g.p, g.npc, NOW)).toEqual([]);
    const out = g.run("personal:coffee");
    expect(segments(out.messages.map(m => m.text).join("\n")).some(s => s.kind === "branch")).toBe(false);
    expect(g.rel().opinion).toBe(5);
  });

  it("keeps history follow-ups behind the existing trust threshold", () => {
    const g = setup("wrong_turn"); g.rel().opinion = 0;
    expect(text(g.run("personal:wrong_turn"))).toContain("another time");
    expect(g.rel().personalTalk).toBeUndefined();
  });

  it("has unique, well-formed paths and all three speaking styles for every reply", () => {
    for (const [id, followups] of Object.entries(PERSONAL_FOLLOWUPS)) {
      expect(PERSONAL_TOPICS.some(topic => topic.id === id), id).toBe(true);
      expect(new Set(followups.map(path => path.id)).size).toBe(followups.length);
      for (const path of followups) {
        expect(path.id).toMatch(/^[a-z_]+$/);
        expect(path.id).not.toMatch(/_detail$/);
        expect(path.responses).toHaveLength(2);
        expect(new Set(path.responses.map(r => r.text)).size).toBe(2);
        for (const reply of [path.reply, path.next.reply, ...path.responses.map(r => r.reply)]) {
          for (const style of styles) expect(reply[style].trim().length).toBeGreaterThan(2);
        }
      }
    }
  });
});
