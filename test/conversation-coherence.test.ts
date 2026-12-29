import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { meaningOf, needOf, TALK_RULES } from "../src/engine/conversation";
import { dealsWith } from "../src/engine/deals";
import type { Backstory, DialogState } from "../src/engine/dialog";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { gossipAnswer } from "../src/engine/gossip";
import { plain } from "../src/engine/markup";
import { NPC_NEEDS } from "../src/engine/npc-needs";
import { remember, relationship } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { ownPoints } from "../src/engine/talk";
import "../src/world/world";

const NOW = 400 * 24 * HOUR + 12 * HOUR;
function game(template = "st_messenger", opinion = 30) {
  const s = new AreaState({ id: "test", name: "Quiet yard", desc: "An open yard.", region: "test", outdoor: true, tags: ["lit"], exits: [] }, withConfig({ minds: { enabled: false } }), scripted([20]));
  initArea(s, NOW);
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  const npc = s.spawn(template, { area: s.area.id }, NOW);
  const rel = remember(s, npc, p, NOW, "conversation", "met", 0); rel.opinion = opinion;
  npc.npc!.mind!.hunger = 0; npc.stats!.hp = npc.stats!.maxHp;
  const transcript: string[] = [];
  const run = (line: string, now = NOW) => {
    const out = handle(s, p.id, line, { now, realNow: now });
    const text = out.messages.filter(m => m.to !== "room" && m.to.includes(p.id)).map(m => plain(m.text)).join("\n");
    transcript.push(`> ${line}\n${text}`);
    expect(out.host.filter(h => h.type === "gm")).toEqual([]);
    expect(text).not.toMatch(/undefined|NaN|\[object Object\]/);
    return text;
  };
  const pick = (intent: string) => {
    const choices = (p.attrs!.dialog as DialogState).choices!;
    const index = choices.findIndex(c => c.intent === intent);
    expect(index, `Missing ${intent} in ${JSON.stringify(choices)}`).toBeGreaterThanOrEqual(0);
    return run(String(index + 1));
  };
  const memory = () => {
    run(`ask #${npc.id} about what happened to you`);
    const point = ownPoints(npc, p).find(point => point.intent.startsWith("pt:memory:"))!;
    expect(point).toBeDefined();
    run(point.text);
    return point;
  };
  return { s, p, npc, rel, run, pick, memory, transcript };
}

describe("questions keep their meaning", () => {
  it.each([
    ["Where are you from?", "home"], ["Where did you grow up?", "home"],
    ["What happened to your family?", "family"], ["Do you have any children?", "family"],
    ["What do you do for a living?", "occupation"], ["What did you do before?", "story"],
    ["What are you doing?", "doing"],
  ])("routes %s to %s", (text, intent) => expect(meaningOf(text)).toBe(intent));

  it("uses explicit origins and family facts, including direct ask commands", () => {
    const { npc, run } = game();
    const story = npc.attrs!.backstory as Backstory;
    story.origin = "I grew up in Portland, near the river.";
    story.family = "My sister taught me to read a map.";
    run(`talk #${npc.id}`);
    expect(run("Where are you from?")).toContain(story.origin);
    expect(run(`ask #${npc.id} about family`)).toContain(story.family);
    expect(run("What happened to your family?")).not.toContain(story.past[1]);
  });

  it("doesn't treat a current home as birthplace, or invent a family", () => {
    const { s, npc, run } = game();
    npc.npc!.mind!.home = s.area.id;
    run(`talk #${npc.id}`);
    expect(run("Where are you from?")).toContain("These days, I'm based at Quiet yard");
    expect(run("What happened to your family?")).toContain("keep my family out of this");
    npc.npc!.mind!.home = "missing-area";
    expect(run("Where are you from?")).not.toContain("missing-area");
  });

  it("doesn't let a fuzzy offered work question replace an explicit family question", () => {
    const { npc, p, run } = game();
    run(`talk #${npc.id}`);
    const work = ownPoints(npc, p).find(q => q.intent.startsWith("pt:work:"))!;
    (p.attrs!.dialog as DialogState).choices = [{ ...work, text: "What happened to your family before?" }];
    expect(run("What happened to your family?")).toContain("keep my family out of this");
  });

  it("preserves authored menus and doesn't disclose Mara's secret", () => {
    const { npc, p, run } = game("mara");
    run(`talk #${npc.id}`);
    const before = p.attrs!.dialog as DialogState;
    const text = run("What happened to your family?");
    expect(text).toContain("My brother Jonah");
    expect(run(`ask #${npc.id} about family`)).toContain("My brother Jonah");
    expect(text).not.toMatch(/man with his limp|Jonah's not dead/);
    expect(run("What do you do for a living?")).toContain("keep the camp's water system working");
    expect(p.attrs!.dialog).toMatchObject({ char: before.char, node: before.node });
    expect((p.attrs!.dialog as DialogState).options?.length).toBeGreaterThan(0);
  });

  it.each([0, -35])("respects privacy with opinion %s", opinion => {
    const { npc, run } = game("st_messenger", opinion);
    (npc.attrs!.backstory as Backstory).family = "My sister lives by the river.";
    run(`talk #${npc.id}`);
    const text = run("What happened to your family?");
    expect(text).not.toContain("My sister");
    expect(text).toMatch(/private|not telling you/);
  });
});

describe("conversations have remembered consequences", () => {
  it("accepts a disclosed follow-up even when the short menu doesn't display it", () => {
    const { p, npc, run } = game();
    run(`ask #${npc.id} about what happened to you`);
    const point = ownPoints(npc, p).find(q => q.intent.startsWith("pt:memory:"))!;
    (p.attrs!.dialog as DialogState).choices = [{ text: "What do you need?", intent: "need" }];
    expect(run(point.text)).toContain(point.says[0]);
    expect((p.attrs!.dialog as DialogState).choices!.some(c => c.intent === `recollect:help:${point.intent}`)).toBe(true);
  });

  it("remembers listening across reload, once, for this player only", () => {
    const { s, p, npc, rel, run, pick, memory } = game();
    const point = memory();
    rel.opinion = 5;
    pick(`recollect:listen:${point.intent}`);
    expect(rel.opinion).toBe(7);
    const saved = JSON.parse(JSON.stringify(npc)); s.add(saved);
    run("bye");
    expect(run(`talk #${npc.id}`, NOW + TALK_RULES.freshAfter)).toContain("appreciated you listening");
    expect(run(`talk #${npc.id}`, NOW + 2 * TALK_RULES.freshAfter)).not.toContain("appreciated you listening");
    run(point.text, NOW + 2 * TALK_RULES.freshAfter);
    expect((p.attrs!.dialog as DialogState).choices!.some(c => c.intent.startsWith("recollect:"))).toBe(false);
    expect(relationship(saved, p)!.opinion).toBe(7);
    const other = newPlayer(s, "Bo", NOW);
    expect(relationship(saved, other)?.talk?.recollection).toBeUndefined();
  });

  it("turns a friendly offer into an actual errand and rewards actual delivery", () => {
    const { s, p, npc, run, pick, memory, rel } = game();
    const point = memory();
    pick(`recollect:help:${point.intent}`);
    expect(rel.talk?.recollection?.response).toBe("help");
    expect(dealsWith(npc, p)).toEqual([]); // Offering to listen to a request isn't promising delivery.
    const choice = (p.attrs!.dialog as DialogState).choices!.find(c => c.intent.startsWith("bring:"))!;
    expect(choice).toBeDefined();
    pick(choice.intent);
    const deal = dealsWith(npc, p)[0]!;
    const gift = s.give(p, deal.template!, NOW);
    const before = rel.opinion;
    expect(run(`give #${gift.id} to #${npc.id}`)).toContain("You came through");
    expect(dealsWith(npc, p)).toEqual([]);
    expect(s.held(p.id).some(e => e.id === gift.id)).toBe(false);
    expect(rel.opinion).toBeGreaterThan(before);
  });

  it("lets a wary NPC take offense without repeating the penalty on replay", () => {
    const { p, npc, rel, run, pick, memory } = game();
    const point = memory(); rel.opinion = -15;
    const choice = (p.attrs!.dialog as DialogState).choices!.find(c => c.intent.startsWith("recollect:dismiss:"))!;
    expect(pick(choice.intent)).toMatch(/Don't push it|conversation is over/);
    expect(rel.opinion).toBe(-19);
    expect(rel.friction?.score).toBe(2);
    // A stale client cannot apply the same response a second time.
    run(`talk #${npc.id}`);
    (p.attrs!.dialog as DialogState).choices = [choice];
    run("1");
    expect(rel.opinion).toBe(-19);
    expect(rel.talk?.recollection).toMatchObject({ key: point.intent, response: "dismiss" });
  });

  it("checks the pending memory and current hostility before accepting a response", () => {
    const { p, npc, rel, run, memory } = game();
    const point = memory();
    const choice = { text: "I'm listening.", intent: `recollect:listen:${point.intent}` };
    rel.opinion = -35;
    (p.attrs!.dialog as DialogState).choices = [choice];
    expect(run("1")).toContain("I've said enough");
    expect(rel.talk!.recollection!.response).toBeUndefined();
    rel.opinion = 0;
    (p.attrs!.dialog as DialogState).choices = [{ ...choice, intent: `${choice.intent}:invented` }];
    run("1");
    expect(rel.opinion).toBe(0);
    expect(rel.talk!.recollection!.response).toBeUndefined();
  });
});

describe("current claims follow current resources", () => {
  it("requests neither usable supplies already held nor food when there is a ready meal", () => {
    const { s, npc } = game();
    for (const need of NPC_NEEDS) s.give(npc, need.template, NOW);
    expect(needOf(npc, NOW, s)).toBeUndefined();
    npc.npc!.mind!.hunger = 80;
    expect(needOf(npc, NOW, s)).toBeUndefined();
    for (const item of s.held(npc.id)) if (item.food) s.remove(item.id);
    expect(needOf(npc, NOW, s)?.template).toBe("canned_food");
    s.give(npc, "canned_food", NOW);
    expect(needOf(npc, NOW, s)?.template).not.toBe("canned_food");
  });

  it("counts equivalent fuel and rejects empty drinking containers as water supplies", () => {
    const { s, npc } = game();
    for (const item of s.held(npc.id)) s.remove(item.id);
    const plank = s.give(npc, "plank", NOW);
    const water = s.give(npc, "water_bottle", NOW);
    water.portions = { remaining: 0, total: 1, emptyWeight: 0.1 };
    for (let day = 0; day < 100; day++) expect(needOf(npc, NOW + day * 24 * HOUR, s)?.template).not.toBe("firewood");
    expect(Array.from({ length: 100 }, (_, day) => needOf(npc, NOW + day * 24 * HOUR, s)?.template)).toContain("water_bottle");
    s.remove(plank.id);
    expect(Array.from({ length: 100 }, (_, day) => needOf(npc, NOW + day * 24 * HOUR, s)?.template)).toContain("firewood");
  });

  it("distinguishes cooking heat from food, and potential search finds from guaranteed meals", () => {
    const { s, p, npc } = game();
    s.area.tags!.push("fire"); s.spawn("campfire", { area: s.area.id }, NOW);
    expect(gossipAnswer(s, npc, p, "Where can I find food?", NOW)?.messages.map(m => plain(m.text)).join("\n")).toContain("if you have ingredients");
    expect(gossipAnswer(s, npc, p, "Where can I find food?", NOW)?.messages.map(m => plain(m.text)).join("\n")).not.toContain("something to eat right here");
    s.area.tags!.push("loot:food");
    expect(gossipAnswer(s, npc, p, "Where can I find food?", NOW)?.messages.map(m => plain(m.text)).join("\n")).toContain("could search for food");
  });
});
