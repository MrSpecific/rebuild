import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { npcTurn } from "../src/engine/combat";
import { CHARACTERS } from "../src/engine/characters";
import { choose, showNode, type CharacterDef } from "../src/engine/dialog";
import { meaningOf } from "../src/engine/conversation";
import { handle, login, newPlayer } from "../src/engine/engine";
import { opportunities } from "../src/engine/gm-opportunities";
import { currentConversationLines, npcBearing } from "../src/engine/npc-context";
import { personalConversation } from "../src/engine/personal-dialog";
import { relationship, remember } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { socialFriction, tensionWith } from "../src/engine/social-friction";
import { AreaState, type Out } from "../src/engine/state";
import "../src/world/world";

const NOW = 1000 * HOUR, REAL = 1_800_000_000_000;
const text = (out: Pick<Out, "messages">) => out.messages.map(m => m.text).join("\n");
function setup(opinion = -15, roll = 6, template = "survivor") {
  const s = new AreaState({ id: "yard", name: "Test yard", desc: "A yard.", region: "test", outdoor: true, tags: ["lit"], exits: [] }, withConfig({ minds: { enabled: false } }), scripted([roll]));
  s.now = NOW;
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW, REAL);
  const n = s.spawn(template, { area: s.area.id }, NOW);
  n.npc!.temper = "defensive"; n.npc!.threatResponse = "retaliate";
  n.npc!.persona = { version: 1, speech: "measured", likes: ["coffee"], dislikes: [], values: [], history: [] };
  const rel = remember(s, n, p, NOW, "conversation", "Met", 0); rel.opinion = opinion;
  const provoke = (severity = 2, key = "dismiss", at = NOW) => socialFriction(s, p, n, at, { key, text: "I don't see why that matters.", severity, delta: -4 });
  const revenge = () => { n.npc!.storyContact = { event: "actual-death", player: p.id, relation: "sibling", intent: "revenge", subject: "victim", subjectName: "Alex", cause: "killing", place: "Pump House Yard", at: NOW }; };
  return { s, p, n, rel, provoke, revenge };
}

describe("consequences of accepted dialogue choices", () => {
  it("makes a wary NPC more likely to confront than a friend on the same roll", () => {
    const wary = setup(), friend = setup(30);
    expect(wary.provoke().ended).toBe(true);
    expect(wary.n.attrs!.target).toBe(wary.p.id);
    expect(friend.provoke().ended).toBe(false);
    expect(friend.n.attrs?.target).toBeUndefined();
    expect(wary.rel.lastAttackedAt).toBeUndefined();
    expect(wary.rel.memories.some(m => m.kind === "attack")).toBe(false);
  });

  it("makes revenge directed at this player more volatile, without transferring it to someone else", () => {
    const wary = setup(-15, 12), vengeful = setup(-15, 12), unrelated = setup(-15, 12);
    vengeful.revenge(); unrelated.revenge(); unrelated.n.npc!.storyContact!.player = "someone-else";
    expect(wary.provoke().ended).toBe(false);
    expect(vengeful.provoke().ended).toBe(true);
    expect(unrelated.provoke().ended).toBe(false);
  });

  it("warns without attacking in a safe area, and does not reroll repeated choices", () => {
    const g = setup(-15, 1); g.s.area.safe = true;
    expect(text(g.provoke().out)).toContain("Don't push");
    g.s.area.safe = false;
    const opinion = g.rel.opinion;
    expect(g.provoke().ended).toBe(false);
    expect(g.rel.opinion).toBe(opinion);
    expect(g.n.attrs?.target).toBeUndefined();
  });

  it("cools tension through an apology or time without erasing a grudge", () => {
    const g = setup(-15, 20); g.provoke();
    expect(tensionWith(g.n, g.p, NOW)).toBe(2);
    expect(tensionWith(g.n, g.p, NOW + 20 * MINUTE)).toBe(0);
    socialFriction(g.s, g.p, g.n, NOW, { key: "apology", text: "I'm sorry.", severity: -2, delta: 1 });
    expect(tensionWith(g.n, g.p, NOW)).toBe(0);
    expect(g.rel.opinion).toBeLessThan(0);
  });

  it("does not act on absent, bound, or unconscious people", () => {
    const g = setup(-15, 1);
    g.n.loc.area = "elsewhere"; g.provoke();
    expect(g.rel.friction).toBeUndefined();
    g.n.loc.area = g.s.area.id; (g.n.conditions ??= {}).bound = true; g.provoke();
    expect(g.rel.friction).toBeUndefined();
    delete g.n.conditions.bound; g.n.conditions.unconsciousUntil = NOW + HOUR; g.provoke();
    expect(g.rel.friction).toBeUndefined();
  });

  it("applies personal-branch consequences once, and leaves ordinary disagreement harmless", () => {
    const g = setup(-15, 20);
    personalConversation(g.s, g.p, g.n, "personal:coffee:start:differ", NOW);
    expect(g.rel.friction).toBeUndefined();
    personalConversation(g.s, g.p, g.n, "personal:coffee:difference:press", NOW);
    const saved = structuredClone(g.rel);
    personalConversation(g.s, g.p, g.n, "personal:coffee:difference:press", NOW);
    expect(g.rel.opinion).toBe(saved.opinion);
    expect(g.rel.friction).toEqual(saved.friction);
  });

  it("closes a personal conversation when its dismissive reply triggers confrontation", () => {
    const g = setup();
    const out = personalConversation(g.s, g.p, g.n, "personal:coffee:start:dismiss", NOW);
    expect(text(out)).toContain("ready to strike");
    expect(g.p.attrs?.dialog).toBeUndefined();
    expect(g.n.attrs!.target).toBe(g.p.id);
  });

  it("gives a full combat interval before striking after a verbal confrontation", () => {
    const g = setup(); g.provoke(); const hp = g.p.stats!.hp;
    npcTurn(g.s, g.n, NOW, REAL);
    expect(g.n.npc!.mind!.reaction!.ready).toBe(true);
    npcTurn(g.s, g.n, NOW, REAL + 1);
    expect(g.p.stats!.hp).toBe(hp);
    expect(g.n.attrs!.lastAttackAt).toBe(REAL);
  });

  it("keeps peaceful reactions defensive through combat turns and lets verbal tension expire", () => {
    const g = setup(); g.n.npc!.threatResponse = "guard"; g.provoke();
    const hp = g.p.stats!.hp;
    npcTurn(g.s, g.n, NOW, REAL);
    const out = npcTurn(g.s, g.n, NOW + MINUTE, REAL + 60_000);
    expect(text(out)).toMatch(/guard|parry/);
    expect(g.p.stats!.hp).toBe(hp);
    npcTurn(g.s, g.n, NOW + HOUR, REAL + 120_000);
    expect(g.n.attrs?.target).toBeUndefined();
    expect(g.n.npc!.mind!.reaction).toBeUndefined();
  });

  it("recognizes a request for distance without treating it as an explicit threat", () => {
    expect(meaningOf("Please leave me alone.")).toBe("passing");
    expect(meaningOf("Back off.")).toBe("passing");
    expect(meaningOf("Walk away or you'll regret this.")).toBe("threat");
  });

  it("reacts to typed threats even during an authored conversation", () => {
    const g = setup(-15, 1, "who_mavis_chen");
    handle(g.s, g.p.id, `talk #${g.n.id}`, { now: NOW, realNow: REAL });
    const out = handle(g.s, g.p.id, "say Walk away or you'll regret this.", { now: NOW, realNow: REAL });
    expect(text(out)).toContain("ready to strike");
    expect(g.n.attrs!.target).toBe(g.p.id);
    expect(g.p.attrs?.dialog).toBeUndefined();
  });

  it("applies authored negative-trust consequences only after all exchange requirements pass", () => {
    const g = setup(-15, 1, "who_mavis_chen");
    const c: CharacterDef = { ...CHARACTERS.who_mavis_chen!, start: "test", nodes: { test: { says: ["What do you want?"], options: [
      { text: "An insulting offer I cannot pay for.", do: [{ trust: -4 }, { charge: 100_000 }] },
      { text: "Your work is worthless.", do: [{ trust: -4 }] },
    ] } } };
    const chars = { [c.id]: c };
    showNode(g.s, g.p, c, g.n, c.start);
    choose(g.s, g.p, chars, 1, NOW);
    expect(g.rel.friction).toBeUndefined();
    const out = choose(g.s, g.p, chars, 2, NOW);
    expect(text(out)).toContain("ready to strike");
    expect(g.n.attrs!.target).toBe(g.p.id);
  });
});

describe("revenge contact conversations", () => {
  it.each(["listen", "boundary", "dismiss", "threaten"])("offers a grounded %s response once", response => {
    const g = setup(-15, 1); g.revenge();
    expect(text(opportunities(g.s, g.p, `contact ${g.n.id}`, NOW))).toContain("Alex was my sibling");
    expect(text(opportunities(g.s, g.p, `answer ${g.n.id} ${response}`, NOW))).not.toContain("no longer open");
    const saved = structuredClone(g.rel);
    opportunities(g.s, g.p, `contact ${g.n.id}`, NOW);
    opportunities(g.s, g.p, `answer ${g.n.id} ${response}`, NOW);
    expect(g.rel).toEqual(saved);
    expect(g.n.attrs?.target).toBe(["dismiss", "threaten"].includes(response) ? g.p.id : undefined);
    expect(g.rel.opinion).toBeLessThan(0);
    expect(g.rel.memories.some(m => m.kind === "threat")).toBe(response === "threaten");
  });

  it("rejects unopened responses, strangers, and remote answers", () => {
    const g = setup(); g.revenge();
    opportunities(g.s, g.p, `answer ${g.n.id} threaten`, NOW);
    expect(g.rel.friction).toBeUndefined();
    opportunities(g.s, g.p, `contact ${g.n.id}`, NOW);
    const stranger = newPlayer(g.s, "Bo", NOW);
    opportunities(g.s, stranger, `answer ${g.n.id} threaten`, NOW);
    g.n.loc.area = "elsewhere";
    opportunities(g.s, g.p, `answer ${g.n.id} threaten`, NOW);
    expect(g.rel.friction).toBeUndefined();
  });

  it("honors a peaceful request for distance without deleting unrelated goals", () => {
    const g = setup(); g.revenge();
    g.n.npc!.mind!.goal = { kind: "follow", target: g.p.id, since: NOW, until: NOW + HOUR, by: "gm" };
    opportunities(g.s, g.p, `contact ${g.n.id}`, NOW);
    opportunities(g.s, g.p, `answer ${g.n.id} boundary`, NOW);
    expect(g.n.npc!.mind!.goal).toBeUndefined();
    expect(g.n.npc!.storyContact!.intent).toBe("revenge");
    expect(g.rel.opinion).toBe(-15);
  });
});

describe("present-tense NPC context", () => {
  it("combines real hunger and weather, respects shelter, and prioritizes wounds", () => {
    const g = setup(); g.n.npc!.mind!.hunger = 70;
    g.s.weather = { condition: "rain", tempC: 5, windKph: 0, source: "procedural" };
    let lines = currentConversationLines(g.s, g.n, g.p, NOW);
    expect(lines.every(l => /eat/.test(l) && /rain|dry/.test(l))).toBe(true);
    g.s.area.within = "under a roof";
    expect(currentConversationLines(g.s, g.n, g.p, NOW).join(" ")).not.toMatch(/rain|dry/);
    g.n.stats!.hp = 1;
    expect(currentConversationLines(g.s, g.n, g.p, NOW).join(" ")).toContain("wounds");
  });

  it("shows remembered tension only to the right player without changing state on inspection", () => {
    const g = setup(-15, 20); g.provoke();
    const before = JSON.stringify(g.rel);
    expect(npcBearing(g.s, g.n, g.p, NOW)).toContain("gap");
    expect(currentConversationLines(g.s, g.n, g.p, NOW).join(" ")).toContain("what you said");
    const other = newPlayer(g.s, "Bo", NOW);
    expect(npcBearing(g.s, g.n, other, NOW)).toBeUndefined();
    expect(JSON.stringify(g.rel)).toBe(before);
    expect(npcBearing(g.s, g.n, g.p, NOW + HOUR)).toBeUndefined();
  });
});
