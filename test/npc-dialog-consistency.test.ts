import { describe, expect, it } from "vitest";
import "../src/world/world";
import { CHARACTERS } from "../src/engine/characters";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { FEARS, LOSSES, ORIGINS, RAIDER_ORIGINS, RAIDER_WANTS, WANTS, ensureBackstory, generateBackstory, type Backstory } from "../src/engine/dialog";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { backgroundFor, NPC_BACKGROUNDS } from "../src/engine/npc-backgrounds";
import { PERSONAL_TOPICS, PERSONAL_VOICES } from "../src/engine/npc-personalities";
import { personalConversation, personalOptions } from "../src/engine/personal-dialog";
import { relationship, remember } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { answer, fresh, ownPoints, theirs, unheard } from "../src/engine/talk";
import type { Entity } from "../src/engine/types";

const NOW = 1012 * HOUR;
function setup(template = "can_sailor") {
  const s = new AreaState({ id: "dialog_test", name: "Quiet yard", desc: "A quiet yard.", outdoor: true, region: "test", tags: ["lit"], exits: [] }, withConfig(), scripted([20]));
  initArea(s, NOW);
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  const npc = s.spawn(template, { area: s.area.id }, NOW);
  remember(s, npc, p, NOW, "conversation", "met", 0).opinion = 0;
  const run = (line: string) => {
    const out = handle(s, p.id, line, { now: NOW, realNow: NOW });
    expect(out.host.some(h => h.type === "gm"), line).toBe(false);
    return out.messages.map(m => plain(m.text)).join("\n");
  };
  return { s, p, npc, run };
}

/** The exact old generator, to reproduce real saved records without marking them as generated. */
function legacy(e: Entity): Backstory {
  let h = 2166136261;
  for (let i = 0; i < e.id.length; i++) h = Math.imul(h ^ e.id.charCodeAt(i), 16777619);
  h >>>= 0;
  const pick = (xs: string[]) => { h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0; return xs[h % xs.length]!; };
  const origin = pick(e.npc?.role === "raider" ? RAIDER_ORIGINS : ORIGINS), loss = pick(LOSSES);
  const cap = (x: string) => x[0]!.toUpperCase() + x.slice(1);
  return { summary: `${cap(e.name)}: once ${origin}, now a ${e.npc?.role}.`, past: [`Was ${origin} before the Collapse.`, `${cap(loss)}.`],
    wants: [pick(e.npc?.role === "raider" ? RAIDER_WANTS : WANTS)], fears: [pick(FEARS)] };
}

describe("NPC occupational consistency", () => {
  it.each([
    ["can_sailor", "sailor"], ["st_angler", "fisher"], ["field_medic", "medic"], ["itinerant_tailor", "tailor"],
    ["salvage_mechanic", "mechanic"], ["camp_cook", "cook"], ["radio_tinker", "radio"], ["trail_ranger", "ranger"],
  ])("keeps %s's generated life and work questions within the %s profile", (template, id) => {
    const { npc, p } = setup(template), profile = NPC_BACKGROUNDS.find(x => x.id === id)!;
    expect(backgroundFor(npc, TEMPLATES[template])?.id).toBe(id);
    const stories = new Set<string>();
    for (let n = 0; n < 40; n++) {
      const copy = structuredClone(npc); copy.id = `person-${n}`;
      const story = generateBackstory(copy)!;
      expect(story.generated).toEqual({ version: 2, profile: id });
      expect(profile.past).toContain(story.past[0]);
      expect(profile.history).toContain(story.past[1]);
      expect(profile.wants).toContain(story.wants[0]);
      expect(profile.fears).toContain(story.fears[0]);
      expect(generateBackstory(copy)).toEqual(story);
      stories.add(JSON.stringify(story));
    }
    expect(stories.size).toBeGreaterThan(10);
    expect(ownPoints(npc, p).filter(x => x.intent.startsWith(`pt:work:${id}:`))).toHaveLength(3);
  });

  it("repairs a saved sailor who was randomly given a seamstress's life", () => {
    const { s, npc, p, run } = setup();
    for (let n = 0; n < 1000; n++) {
      npc.id = `sailor-${n}`;
      if (legacy(npc).past[0]!.includes("seamstress")) break;
    }
    const old = legacy(npc);
    expect(old.past[0]).toContain("seamstress");
    npc.attrs!.backstory = old;
    npc.attrs!.answers = { "origin:0": "old", "role": "old", "small:book": "keep" };
    const rel = remember(s, npc, p, NOW, "conversation", "an existing memory", 0);
    rel.talk = { times: 4, last: NOW, told: ["who", "story"] };
    const memories = structuredClone(rel.memories);
    const loaded = JSON.parse(JSON.stringify(npc)) as Entity;
    s.add(loaded);
    expect((loaded.attrs!.backstory as Backstory).generated?.profile).toBe("sailor");
    expect(loaded.attrs!.answers).toEqual({ "small:book": "keep" });
    expect(relationship(loaded, p)!.memories).toEqual(memories);
    expect(ownPoints(loaded, p).some(x => x.intent.startsWith("pt:origin:"))).toBe(false);
    expect(run(`ask #${loaded.id} about their past`)).not.toMatch(/seamstress|wedding dress|alterations|my shop/i);
    expect(ensureBackstory(loaded)).toBe(false);
  });

  it("uses Remy Thibault's written biography, including for old generated saves", () => {
    const { npc } = setup("who_thibault"), written = CHARACTERS.who_thibault!.backstory;
    expect((npc.attrs!.backstory as Backstory).past).toEqual(written.past);
    npc.attrs!.backstory = legacy(npc);
    expect(ensureBackstory(npc)).toBe(true);
    expect((npc.attrs!.backstory as Backstory).past).toEqual(written.past);
    expect((npc.attrs!.backstory as Backstory).secrets).toBeUndefined();
    expect(ensureBackstory(npc)).toBe(false);
  });

  it("preserves custom backstories and edited legacy records", () => {
    const { npc } = setup();
    const custom = { summary: "A sailor who once worked as a tailor.", past: ["I used to run an alterations shop."], wants: ["to write home"], fears: ["losing the letter"] };
    npc.attrs!.backstory = structuredClone(custom);
    expect(ensureBackstory(npc)).toBe(false);
    expect(npc.attrs!.backstory).toEqual(custom);
    const edited = legacy(npc); edited.past[1] = "I keep a letter from my sister.";
    npc.attrs!.backstory = structuredClone(edited);
    expect(ensureBackstory(npc)).toBe(false);
    expect(npc.attrs!.backstory).toEqual(edited);
  });

  it("uses catalog identity even when a nickname or carried item mentions another job", () => {
    const { npc } = setup();
    npc.name = "The Tailor"; npc.keywords.push("tailor");
    expect(backgroundFor(npc, TEMPLATES.can_sailor)?.id).toBe("sailor");
    expect(generateBackstory(npc)!.generated?.profile).toBe("sailor");
  });
});

describe("less repetitive conversations", () => {
  it("rotates compatible work advice while keeping biography fixed", () => {
    const { s, p, npc } = setup();
    const story = structuredClone(npc.attrs!.backstory);
    const question = ownPoints(npc, p).find(x => x.intent.startsWith("pt:work:sailor:"))!;
    const first = answer(s, p, npc, question), second = answer(s, p, npc, question);
    expect(first).not.toBe(second);
    expect(question.says).toContain(first); expect(question.says).toContain(second);
    expect(npc.attrs!.backstory).toEqual(story);
  });

  it("remembers hearing another listener's established answer before assigning it to someone else", () => {
    const { s, p, npc } = setup("survivor"), other = newPlayer(s, "Bo", NOW);
    const options = ["I kept the red notebook.", "I kept the blue notebook."];
    const settled = theirs(s, other, npc, "keepsake", options);
    expect(unheard(p, [settled])).toEqual([settled]);
    expect(theirs(s, p, npc, "keepsake", options)).toBe(settled);
    expect(unheard(p, [settled])).toEqual([]);
    const next = s.spawn("survivor", { area: s.area.id }, NOW);
    expect(theirs(s, p, next, "keepsake", options)).not.toBe(settled);
  });

  it("resumes shared personal topics without repeating their introduction and hides finished ones", () => {
    const { s, p, npc } = setup();
    npc.npc!.persona = { version: 1, speech: "terse", likes: ["coffee"], dislikes: [], values: [], history: [] };
    relationship(npc, p)!.personalTalk = { earned: 4, threads: { coffee: { node: "shared", lastReply: "Sure." } } };
    const reply = () => plain(personalConversation(s, p, npc, "personal:coffee", NOW).messages.map(m => m.text).join("\n"));
    const a = reply(), b = reply();
    expect(a.split("\n")[0]).not.toBe(b.split("\n")[0]);
    expect(a).not.toContain(PERSONAL_VOICES.coffee!.terse);
    expect(a).not.toContain(PERSONAL_TOPICS.find(t => t.id === "coffee")!.opening);
    relationship(npc, p)!.personalTalk!.threads.coffee!.node = "done";
    expect(personalOptions(s, p, npc, NOW)).toEqual([]);
    expect(reply()).not.toContain(PERSONAL_VOICES.coffee!.terse);
    expect(relationship(npc, p)!.personalTalk!.earned).toBe(4);
  });

  it("prefers personal topics whose opening the player hasn't already heard", () => {
    const { s, p, npc } = setup();
    npc.npc!.persona = { version: 1, speech: "terse", likes: ["coffee", "reading"], dislikes: [], values: [], history: [] };
    // Another NPC used the measured voice; changing the style doesn't make it a new story.
    fresh(s, p, npc, [PERSONAL_TOPICS.find(t => t.id === "coffee")!.opening]);
    const options = personalOptions(s, p, npc, NOW);
    expect(options.find(x => x.intent === "personal:reading")!.weight).toBeGreaterThan(options.find(x => x.intent === "personal:coffee")!.weight);
  });
});
