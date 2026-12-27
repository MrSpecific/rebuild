import { beforeAll, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import { type DialogState } from "../src/engine/dialog";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { gmContext } from "../src/engine/gm";
import { plain } from "../src/engine/markup";
import { ensurePersona, PERSONAL_TOPICS, PERSONAL_VOICES } from "../src/engine/npc-personalities";
import { personalConversation, personalHistoryOpen, personalOptions } from "../src/engine/personal-dialog";
import { relationship, remember } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { getArea } from "../src/world/world";

const NOW = 1012 * HOUR;
beforeAll(() => setWorldLookup(getArea));
function setup(template = "survivor") {
  const s = new AreaState(getArea("fields")!, withConfig(), scripted([20]));
  initArea(s, NOW);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const p = newPlayer(s, "Ana", NOW);
  login(s, p.id, NOW);
  // Identity influences the small menu's topic ordering; keep this fixture reproducible.
  const npc = s.spawn(template, { area: s.area.id }, NOW, { id: `personal-${template}` });
  npc.npc!.persona = { version: 1, speech: "terse", likes: ["coffee", "reading"], dislikes: ["noise"], values: ["honesty"], history: ["kept_note"] };
  remember(s, npc, p, NOW, "conversation", "met", 0).opinion = 0;
  const run = (text: string) => plain(handle(s, p.id, text, { now: NOW, realNow: NOW }).messages.map(m => m.text).join("\n"));
  const branch = (intent: string) => plain(personalConversation(s, p, npc, intent, NOW).messages.map(m => m.text).join("\n"));
  const state = () => p.attrs!.dialog as DialogState;
  const pick = (suffix: string) => {
    const index = state().choices!.findIndex(c => c.intent.endsWith(suffix));
    expect(index).toBeGreaterThanOrEqual(0);
    return run(String(index + 1));
  };
  return { s, p, npc, run, branch, state, pick };
}

describe("personal conversations", () => {
  it("backs old NPCs with stable profiles without replacing their history", () => {
    const { s, npc } = setup();
    delete npc.npc!.persona;
    const backstory = structuredClone(npc.attrs!.backstory);
    const profile = structuredClone(ensurePersona(npc));
    delete npc.npc!.persona;
    expect(ensurePersona(npc)).toEqual(profile);
    const copy = structuredClone(npc);
    s.add(copy);
    expect(copy.npc!.persona).toEqual(profile);
    expect(copy.attrs!.backstory).toEqual(backstory);
    expect(ensurePersona(s.spawn("rabbit", { area: s.area.id }, NOW))).toBeUndefined();
  });

  it("assigns varied profiles with voiced catalog entries", () => {
    const { npc } = setup();
    const combinations = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const copy = structuredClone(npc); copy.id = `person-${i}`; delete copy.npc!.persona;
      const profile = ensurePersona(copy)!;
      expect(profile.likes).toHaveLength(2);
      for (const id of [...profile.likes, ...profile.dislikes, ...profile.values, ...profile.history]) {
        expect(PERSONAL_TOPICS.some(t => t.id === id)).toBe(true);
        expect(PERSONAL_VOICES[id]).toBeTruthy();
      }
      combinations.add(JSON.stringify(profile));
    }
    expect(combinations.size).toBeGreaterThan(20);
  });

  it("offers personal questions and changes replies after a numbered or typed choice", () => {
    const { npc, p, run, state, pick } = setup();
    run(`talk #${npc.id}`);
    expect(state().choices!.some(c => c.intent.startsWith("personal:"))).toBe(true);
    expect(run("what do you like?")).toContain("Coffee first");
    const text = state().choices![0]!.text;
    expect(run(text)).toContain("Better way to start");
    expect(state().choices![0]!.intent).toBe("personal:coffee:detail:thanks");
    pick(":thanks");
    expect(relationship(npc, p)!.opinion).toBe(4);
    expect(relationship(npc, p)!.personalTalk!.threads.coffee!.node).toBe("shared");
    pick(`cmd:talk #${npc.id}`);
    expect(state().choices!.some(c => c.intent === "who")).toBe(true);
  });

  it("allows disagreement, closes a dismissed topic, and accepts one apology", () => {
    const { npc, p, branch, pick, state } = setup();
    branch("personal:coffee"); pick(":differ");
    expect(relationship(npc, p)!.opinion).toBe(0);
    expect(state().choices!.some(c => c.intent.endsWith(":accept"))).toBe(true);
    pick(":press");
    expect(relationship(npc, p)!.opinion).toBe(-2);
    pick(":apologize");
    expect(relationship(npc, p)!.opinion).toBe(-1);
    branch("personal:coffee:closed:apologize");
    expect(relationship(npc, p)!.opinion).toBe(-1);
    branch("personal:reading"); pick(":dismiss");
    expect(state().choices!.some(c => c.intent.endsWith(":apologize"))).toBe(true);
  });

  it("saves progress per player, rejects stale edges and caps goodwill", () => {
    const { s, npc, p, branch } = setup();
    branch("personal:coffee"); branch("personal:coffee:start:listen");
    branch("personal:coffee:start:listen");
    expect(relationship(npc, p)!.opinion).toBe(2);
    const copy = structuredClone(npc); s.add(copy);
    personalConversation(s, p, copy, "personal:coffee", NOW);
    expect((p.attrs!.dialog as DialogState).choices![0]!.intent).toBe("personal:coffee:detail:thanks");
    const other = newPlayer(s, "Bo", NOW);
    personalConversation(s, other, copy, "personal:coffee", NOW);
    expect(relationship(copy, other)!.personalTalk!.threads.coffee!.node).toBe("start");
    const rel = relationship(copy, p)!;
    rel.personalTalk!.earned = 11;
    personalConversation(s, p, copy, "personal:coffee:detail:thanks", NOW);
    expect(rel.personalTalk!.earned).toBe(12);
    expect(rel.opinion).toBe(3);
    personalConversation(s, p, copy, "personal:reading:start:listen", NOW);
    expect(rel.opinion).toBe(3);
  });

  it("keeps personal memories out of choices and GM context until rapport grows", () => {
    const { s, npc, p, branch } = setup();
    expect(personalHistoryOpen(npc, p, NOW)).toBe(false);
    expect(personalOptions(s, p, npc, NOW).some(c => c.intent === "personal:kept_note")).toBe(false);
    expect(branch("personal:kept_note")).toContain("another time");
    expect(JSON.stringify(gmContext(s, p, "hello", [], NOW))).not.toContain("a note worth keeping");
    for (const id of ["coffee", "reading"]) {
      branch(`personal:${id}`); branch(`personal:${id}:start:listen`); branch(`personal:${id}:detail:thanks`);
    }
    expect(personalHistoryOpen(npc, p, NOW)).toBe(true);
    expect(JSON.stringify(gmContext(s, p, "hello", [], NOW))).toContain("a note worth keeping");
    branch("personal:kept_note"); branch("personal:kept_note:start:listen");
    const other = newPlayer(s, "Bo", NOW);
    expect(JSON.stringify(gmContext(s, other, "hello", [], NOW))).not.toContain("Bad day, I read it");
  });

  it("uses distinct saved speech styles and refuses conversations across areas", () => {
    const { npc, branch, p } = setup();
    const terse = branch("personal:coffee");
    npc.npc!.persona!.speech = "conversational";
    expect(branch("personal:coffee")).toContain("halfway out the door");
    npc.npc!.persona!.speech = "measured";
    expect(branch("personal:coffee")).toContain("few minutes to myself");
    expect(terse).toContain("Coffee first");
    p.loc.area = "elsewhere";
    expect(branch("personal:coffee:start:listen")).toBe("The conversation is over.");
    expect(relationship(npc, p)!.opinion).toBe(0);
  });

  it("adds personal branches to authored characters and returns to their own dialog", () => {
    const { npc, run, state, pick } = setup("who_dev_okafor");
    run(`talk #${npc.id}`);
    expect(state().char).toBe("who_dev_okafor");
    const index = state().extras!.findIndex(e => e.intent.startsWith("personal:"));
    expect(index).toBeGreaterThanOrEqual(0);
    run(String(state().options!.length + index + 1));
    expect(state().choices!.some(c => c.intent.startsWith("personal:"))).toBe(true);
    pick(`cmd:talk #${npc.id}`);
    expect(state().char).toBe("who_dev_okafor");
    expect(state().options!.length).toBeGreaterThan(0);
  });
});
