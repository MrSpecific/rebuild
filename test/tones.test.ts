import { describe, expect, it } from "vitest";
import "../src/engine/commands";
import "../src/world/world";
import { CHARACTERS } from "../src/engine/characters";
import { optionLine, showNode, choose, type CharacterDef, type DialogState } from "../src/engine/dialog";
import { HOUR, withConfig } from "../src/engine/config";
import { newPlayer } from "../src/engine/engine";
import { ansi, plain } from "../src/engine/markup";
import { QUESTS } from "../src/engine/quests";
import { personalConversation } from "../src/engine/personal-dialog";
import { hear } from "../src/engine/conversation";
import { scripted } from "../src/engine/rng";
import { AreaState, type Out } from "../src/engine/state";
import type { IntelReport } from "../src/engine/territory";
import { ENDING_TONES, LINES, TONES, toneOf, toneOfOption } from "../src/engine/tones";

const NOW = 1000 * HOUR;
const text = (out: Out) => out.messages.map((m) => m.text).join("\n");
const written = Object.values(CHARACTERS).flatMap((c) => Object.values(c.nodes).flatMap((n) => n.options));
function setup(template = "survivor") {
  const s = new AreaState({ id: "room", name: "Room", desc: "A room.", outdoor: false, region: "test", exits: [] }, withConfig(), scripted([20]));
  s.now = NOW;
  const p = newPlayer(s, "Ash", NOW), npc = s.spawn(template, { area: "room" }, NOW);
  return { s, p, npc, at: () => p.attrs!.dialog as DialogState };
}

describe("marks on replies", () => {
  it("go in the tag, and never in the words", () => {
    const line = optionLine(2, "No. Sorry.", false, "lie");
    expect(line).toBe("⟦opt#lie|2) No. Sorry.⟧");
    expect(plain(line)).toBe("2) No. Sorry.");
    expect(ansi(line)).toContain("2) No. Sorry.");
    expect(optionLine(1, "I'm sorry.", true, "kind")).toBe("⟦asked#kind|1) I'm sorry. ✓⟧");
    expect(optionLine(1, "Who are you?")).toBe("⟦opt|1) Who are you?⟧");
  });

  it("say what a reply is by what it means, and leave plain talk alone", () => {
    const by: Record<string, string | undefined> = { "kin:a1:never": "lie", "kin:a1:confess": undefined, "kin:a1:pay": "pay", "kin:a1:dismiss": "harsh", "kin:a1:fight": "threat",
      "score:s1:force": "threat", "score:s1:nothing": "lie", "leave:rude": "harsh", "leave:bye": undefined, threat: "threat", sorry: "kind", "bring:bandage": "help", "tell:done": undefined,
      who: undefined, news: undefined, thanks: undefined, "ask:water": undefined, "sure:room": undefined };
    for (const [intent, tone] of Object.entries(by)) expect(toneOf(intent), intent).toBe(tone);
  });

  it("only names jobs, endings and lines that are written somewhere", () => {
    for (const key of Object.keys(ENDING_TONES)) {
      const [id, ending] = key.split(":");
      expect(QUESTS[id!], key).toBeDefined();
      expect(written.some((o) => o.do?.some((fx) => "turn_in" in fx && fx.turn_in === id && (fx.ending ?? "") === ending)), key).toBe(true);
    }
    for (const line of Object.keys(LINES)) expect(written.some((o) => o.text === line), line).toBe(true);
  });

  it("leaves questions and thanks unmarked in everything that's written", () => {
    for (const o of written) if (/^(?:Thanks|Who|What|Where|How|Why)\b/.test(o.text) && !o.do?.some((fx) => "turn_in" in fx || "offer_quest" in fx || "charge" in fx)) expect(toneOfOption(o), o.text).toBeUndefined();
    const marked = written.filter((o) => toneOfOption(o));
    expect(new Set(marked.map((o) => toneOfOption(o)))).toEqual(new Set(["lie", "harsh", "threat", "kind", "help", "betray"].filter((x) => x in TONES)));
    expect(marked.length / written.length).toBeLessThan(0.25);
  });

  it("marks warmth and rudeness when somebody tells you about themselves", () => {
    const { s, p, npc, at } = setup();
    npc.npc!.persona = { version: 1, speech: "measured", likes: ["coffee"], dislikes: [], values: [], history: [] };
    const out = text(personalConversation(s, p, npc, "personal:coffee", NOW));
    const [listen, differ, dismiss] = at().choices!;
    expect([listen!.tone, differ!.tone, dismiss!.tone]).toEqual([undefined, undefined, "harsh"]);
    expect(out).toContain("⟦opt#harsh|3) I don't see why that matters.⟧");
  });
});

const chat = (): CharacterDef => ({ id: "test", name: "Mara", appliesTo: { templates: ["survivor"] }, voice: "Plainspoken.",
  backstory: { summary: "A neighbor.", past: [], wants: [], fears: [] }, start: "hello", nodes: {
    hello: { says: ['"Hello."'], options: [{ text: "How long have you been here?", to: "past" }, { text: "What's that?", to: "that" }] },
    past: { says: ['"Nine years."'], options: [{ text: "Thanks.", to: "hello", do: [{ trust: 1 }] }] },
    that: { says: ['"A pump."'], options: [{ text: "Does it work?", answer: '"No."', to: "hello" }, { text: "Thanks.", to: "hello" }] },
  } });

describe("answers with nothing to say but thanks", () => {
  it("go straight back to the questions, and count for the same, once", () => {
    const { s, p, npc, at } = setup(), c = chat(), all = { test: c };
    showNode(s, p, c, npc, "hello");
    const said = text(choose(s, p, all, 1, NOW));
    expect(said).toContain("Nine years.");
    expect(said).not.toContain("Thanks.");
    expect(said).toContain("What's that?");
    expect(at().node).toBe("hello");
    expect(at().log!.join("\n")).toContain("Nine years.");
    const trust = () => (p.attrs!.trust as Record<string, number>).test;
    expect(trust()).toBe(1);
    showNode(s, p, c, npc, "past");
    expect(trust()).toBe(1);
  });

  it("wait for you when there's something to answer", () => {
    const { s, p, npc, at } = setup(), c = chat();
    showNode(s, p, c, npc, "hello");
    const said = text(choose(s, p, { test: c }, 2, NOW));
    expect(said).toContain("Does it work?");
    expect(at().node).toBe("that");
  });
});

describe("asking a named character how they know", () => {
  const told = () => {
    const w = setup("mara");
    const report = { area: "bridge", name: "the Old Bridge", at: NOW - 2 * HOUR, revision: 1, state: "held", controller: "rust_gang", forces: [{ faction: "rust_gang", count: 4 }],
      observer: "a tired drifter", observerId: "npc-x", via: "a tired drifter", hops: 1, source: "rumor", receivedAt: NOW - HOUR } as unknown as IntelReport;
    (w.npc.attrs ??= {}).territoryIntel = { bridge: report };
    return w;
  };
  it("is offered once they've told you something, answered, and then gone", () => {
    const { s, p, npc, at } = told(), c = CHARACTERS.mara!;
    showNode(s, p, c, npc, c.start);
    const n = at().extras!.findIndex((x) => x.intent === "ask:field reports");
    expect(n).toBeGreaterThanOrEqual(0);
    const pick = (i: number) => text(choose(s, p, CHARACTERS, at().options!.length + i + 1, NOW));
    expect(pick(n)).toContain("Old Bridge");
    const sure = at().extras!.findIndex((x) => x.intent === "sure:bridge");
    expect(sure).toBe(0);
    expect(at().extras!.some((x) => x.intent.startsWith("ask:rust"))).toBe(true);
    expect(pick(sure)).toMatch(/drifter told me/i);
    expect(at().extras?.some((x) => x.intent === "sure:bridge")).toBeFalsy();
    const who = at().extras!.findIndex((x) => x.intent.startsWith("ask:rust"));
    expect(pick(who)).toMatch(/rust gang/i);
    expect(at().extras?.some((x) => x.intent.startsWith("ask:rust"))).toBeFalsy();
  });
  it("can be typed", () => {
    const { s, p, npc, at } = told(), c = CHARACTERS.mara!;
    showNode(s, p, c, npc, c.start);
    choose(s, p, CHARACTERS, at().options!.length + at().extras!.findIndex((x) => x.intent === "ask:field reports") + 1, NOW);
    const out = hear(s, p, "how do you know that?", NOW) as Out;
    expect(text(out)).toMatch(/drifter told me/i);
  });
});
