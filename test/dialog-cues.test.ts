import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { talkWith } from "../src/engine/conversation";
import { showNode, type CharacterDef, type DialogState } from "../src/engine/dialog";
import { newPlayer } from "../src/engine/engine";
import { ansi, plain, segments } from "../src/engine/markup";
import { personalConversation } from "../src/engine/personal-dialog";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";

const NOW = 1000 * HOUR;
function setup() {
  const s = new AreaState({ id: "room", name: "Room", desc: "A room.", outdoor: false, region: "test", exits: [] }, withConfig(), scripted([20]));
  s.now = NOW;
  const p = newPlayer(s, "Ash", NOW), npc = s.spawn("survivor", { area: "room" }, NOW);
  npc.npc!.persona = { version: 1, speech: "measured", likes: ["coffee"], dislikes: [], values: [], history: [] };
  return { s, p, npc };
}
const text = (out: ReturnType<typeof showNode>) => out.messages.map(m => m.text).join("\n");
const cues = (out: ReturnType<typeof showNode>) => segments(text(out)).filter(s => s.kind === "branch").map(s => s.text);

describe("conversation branch cues", () => {
  it("counts personal replies without counting the topic menu or goodbye, and clears the cue at the end", () => {
    const { s, p, npc } = setup();
    const start = personalConversation(s, p, npc, "personal:coffee", NOW);
    expect(cues(start)).toEqual(["3 ways to respond"]);
    expect((p.attrs!.dialog as DialogState).choices).toHaveLength(4);
    const detail = personalConversation(s, p, npc, "personal:coffee:start:listen", NOW);
    expect(cues(detail)).toEqual(["4 ways to respond"]);
    const shared = personalConversation(s, p, npc, "personal:coffee:detail:thanks", NOW);
    expect(cues(shared)).toEqual(["2 ways to respond"]);
    personalConversation(s, p, npc, "personal:coffee:shared:explore_cup", NOW);
    personalConversation(s, p, npc, "personal:coffee:more_cup:leave", NOW);
    personalConversation(s, p, npc, "personal:coffee:shared:explore_company", NOW);
    const done = personalConversation(s, p, npc, "personal:coffee:more_company:leave", NOW);
    expect(cues(done)).toEqual([]);
    expect((p.attrs!.dialog as DialogState).choices).toHaveLength(1);
    expect(plain(text(start))).toContain("3 ways to respond");
    expect(ansi(text(start))).not.toContain("⟦");
  });

  it("counts only currently available replies in an authored thread and preserves their numbering", () => {
    const { s, p, npc } = setup();
    const c: CharacterDef = { id: "test", name: "Mara", appliesTo: { templates: ["survivor"] }, voice: "Plainspoken.",
      backstory: { summary: "A neighbor.", past: [], wants: [], fears: [] }, start: "hello", nodes: {
        hello: { says: ['"Hello."'], options: [{ text: "Tell me more.", to: "thread" }, { text: "Something else?", to: "thread" }] },
        thread: { says: ['"Can you help?"'], options: [
          { text: "Yes.", answer: '"Thanks."' },
          { text: "Not today.", answer: '"All right."' },
          { text: "I found another way.", answer: '"Show me."', when: { world_flag: "another_way" } },
          { text: "Let's talk about something else.", to: "hello" },
        ] },
      } };
    expect(cues(showNode(s, p, c, npc, "hello"))).toEqual([]);
    expect(cues(showNode(s, p, c, npc, "thread"))).toEqual(["2 ways to respond"]);
    expect((p.attrs!.dialog as DialogState).options).toEqual([0, 1, 3]);
    s.worldFlags.another_way = true;
    expect(cues(showNode(s, p, c, npc, "thread", true))).toEqual(["3 ways to respond"]);
    expect((p.attrs!.dialog as DialogState).options).toEqual([0, 1, 2, 3]);
    c.nodes.thread!.options = [c.nodes.thread!.options[0]!, c.nodes.thread!.options[3]!];
    expect(cues(showNode(s, p, c, npc, "thread"))).toEqual([]);
  });

  it("marks alternative approaches to a hostile NPC without labelling a general topic menu", () => {
    const { s, p, npc } = setup();
    expect(cues(talkWith(s, p, npc, NOW))).toEqual([]);
    const raider = s.spawn("raider", { area: "room" }, NOW);
    const out = talkWith(s, p, raider, NOW);
    const choices = (p.attrs!.dialog as DialogState).choices!;
    const responses = choices.filter(c => ["passing", "pay", "threat"].includes(c.intent));
    expect(responses.length).toBeGreaterThanOrEqual(2);
    expect(cues(out)).toEqual([`${responses.length} ways to respond`]);
  });
});
