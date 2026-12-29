import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { COOKING_RECIPES, TEMPLATES } from "../src/engine/content";
import { balance } from "../src/engine/currencies";
import type { DialogState } from "../src/engine/dialog";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { ensurePersona, personaTopics } from "../src/engine/npc-personalities";
import { validatePersonalTopics } from "../src/engine/personal-catalog";
import { personalConversation, personalOptions } from "../src/engine/personal-dialog";
import { remember, relationship } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { SPECIALIST_PERSONAL_TOPICS } from "../src/engine/specialist-conversations";
import { AreaState } from "../src/engine/state";
import type { Outcome } from "../src/engine/types";
import { allAreas } from "../src/world/world";

const NOW = 1012 * HOUR;
const owners = Object.keys(SPECIALIST_PERSONAL_TOPICS);
function setup(template = "salvage_mechanic") {
  const s = new AreaState({ id: "workshop", name: "Workshop", desc: "A quiet workshop.", region: "r", outdoor: false, tags: ["lit"], exits: [] },
    withConfig({ money: { dailyDrift: 0 }, minds: { enabled: false }, npcs: { variety: false } }), scripted([20]));
  initArea(s, NOW);
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  for (const e of s.held(p.id)) s.remove(e.id);
  p.equipment = {};
  const n = s.spawn(template, { area: s.area.id }, NOW);
  const rel = remember(s, n, p, NOW, "conversation", "met", 30);
  n.attrs!.accepts = { usd: 1 };
  s.give(p, "dollars", NOW, 1000);
  const topic = SPECIALIST_PERSONAL_TOPICS[template]![0]!, next = SPECIALIST_PERSONAL_TOPICS[template]![1]!;
  const practical = topic.practical!, path = topic.followups![0]!;
  const text = (out: Outcome) => plain(out.messages.filter(m => m.to !== "room").map(m => m.text).join("\n"));
  const run = (line: string) => {
    const out = handle(s, p.id, line, { now: NOW, realNow: NOW });
    expect(out.host.some(h => h.type === "gm"), line).toBe(false);
    return text(out);
  };
  const state = () => p.attrs!.dialog as DialogState;
  const branch = (intent = `personal:${topic.id}`) => text(personalConversation(s, p, n, intent, NOW));
  const pick = (suffix: string) => {
    const i = state().choices!.findIndex(c => c.intent.endsWith(suffix));
    expect(i, `${suffix}: ${JSON.stringify(state().choices)}`).toBeGreaterThanOrEqual(0);
    return run(String(i + 1));
  };
  const agree = (response = practical.response) => {
    run(`talk #${n.id}`);
    expect(run(topic.question)).toContain(topic.opening);
    expect(pick(":listen")).toContain(topic.detail);
    expect(pick(`:explore_${path.id}`)).toContain(path.reply.measured);
    expect(pick(":follow")).toContain(path.next.reply.measured);
    return pick(`:respond_${response}`);
  };
  const gear = () => {
    if (practical.service === "cook") {
      const recipe = COOKING_RECIPES[0]!;
      for (const id of recipe.uses) s.give(p, id, NOW);
      return { id: recipe.id, name: TEMPLATES[recipe.makes]!.name, recipe };
    }
    const item = s.give(p, practical.service === "recharge" ? "gmrs_radio" : template === "itinerant_tailor" ? "denim_jacket" : "pipe", NOW);
    if (item.radio) item.radio.charge = 10; else (item.attrs ??= {}).worn = 10;
    return item;
  };
  const quoteFromConversation = (id: string) => {
    pick(`cmd:service ${practical.service} at #${n.id}`);
    const menu = p.attrs!.menu as { options: string[] };
    const i = menu.options.findIndex(cmd => cmd.startsWith(`service ${practical.service} #${id} `));
    expect(i, JSON.stringify(menu)).toBeGreaterThanOrEqual(0);
    expect(run(String(i + 1))).toContain("nothing spent yet");
    return (p.attrs!.menu as { options: string[] }).options.find(cmd => /service confirm .* with usd$/.test(cmd))!;
  };
  return { s, p, n, rel, topic, next, practical, path, run, state, branch, pick, agree, gear, quoteFromConversation };
}

describe("connected specialist conversations", () => {
  it("validates all eight stories, including their outcome and continuation references", () => {
    expect(Object.values(SPECIALIST_PERSONAL_TOPICS).flat()).toHaveLength(8);
    expect(validatePersonalTopics(undefined, Object.keys(TEMPLATES), allAreas().map(a => a.id))).toEqual([]);
    const catalog = structuredClone(SPECIALIST_PERSONAL_TOPICS);
    catalog.salvage_mechanic![0]!.practical!.response = "missing";
    expect(validatePersonalTopics(catalog).join(" ")).toContain("missing practical response");
  });

  it.each(owners)("%s connects a quoted job, real payment and a truthful return conversation", template => {
    const g = setup(template), item = g.gear();
    const money = balance(g.s, g.p, "usd");
    expect(personalOptions(g.s, g.p, g.n, NOW).some(c => c.intent === `personal:${g.next.id}`)).toBe(false);
    g.agree();
    const thread = g.rel.personalTalk!.threads[g.topic.id]!;
    expect(thread.outcome).toEqual({ baseline: 0 });
    expect(balance(g.s, g.p, "usd")).toBe(money);
    const confirm = g.quoteFromConversation(item.id);
    expect(g.rel.services).toBeUndefined();
    expect(balance(g.s, g.p, "usd")).toBe(money);
    expect(g.run(confirm)).toContain("completes the work");
    expect(balance(g.s, g.p, "usd")).toBeLessThan(money);
    expect(g.rel.services?.[g.practical.service]).toMatchObject({ count: 1, item: item.name });
    g.run(`talk #${g.n.id}`);
    expect(g.state().choices!.some(c => c.intent === `personal:${g.topic.id}`)).toBe(true);
    const before = { earned: g.rel.personalTalk!.earned, opinion: g.rel.opinion, money: balance(g.s, g.p, "usd") };
    expect(g.branch()).toContain(g.practical.callback.replaceAll("{item}", item.name));
    expect(g.branch()).toContain(item.name);
    g.pick(":acknowledge_work");
    expect(personalOptions(g.s, g.p, g.n, NOW).some(c => c.intent === `personal:${g.topic.id}`)).toBe(false);
    expect(g.state().choices!.some(c => c.intent === `personal:${g.next.id}`)).toBe(true);
    expect(g.pick(`personal:${g.next.id}`)).toContain(g.next.continues!.openings.quote);
    g.branch(`personal:${g.topic.id}:shared:acknowledge_work`);
    expect({ earned: g.rel.personalTalk!.earned, opinion: g.rel.opinion, money: balance(g.s, g.p, "usd") }).toEqual(before);
    expect(g.run(confirm)).toContain("quote is no longer available");
    expect(g.rel.services?.[g.practical.service]?.count).toBe(1);
  });

  it.each(owners)("%s remembers the player's alternative without pretending a job happened", template => {
    const g = setup(template), alternative = g.path.responses[1]!.id!;
    g.gear();
    g.agree(alternative);
    expect(g.rel.personalTalk!.threads[g.topic.id]!.outcome).toBeUndefined();
    expect(g.state().choices!.some(c => c.intent.startsWith("cmd:service"))).toBe(false);
    expect(g.pick(`personal:${g.next.id}`)).toContain(g.next.continues!.openings[alternative]);
    expect(g.rel.services).toBeUndefined();
  });

  it("does not mistake earlier work, even in the same clock tick, for fulfilling a new offer", () => {
    const g = setup(), item = g.gear();
    g.run(`service repair #${item.id} at #${g.n.id} with cash`);
    expect(g.rel.services?.repair?.count).toBe(1);
    g.agree();
    expect(g.rel.personalTalk!.threads[g.topic.id]!.outcome).toEqual({ baseline: 1 });
    expect(g.branch()).not.toContain("We repaired");
    expect(g.state().choices!.some(c => c.intent.startsWith("cmd:service"))).toBe(false);
  });

  it.each(["cancel", "no money", "lost item"])("does not claim a completed repair after %s", reason => {
    const g = setup(), item = g.gear(); g.agree();
    const confirm = g.quoteFromConversation(item.id);
    if (reason === "cancel") g.run("cancel");
    if (reason === "no money") g.s.consume(g.p.id, "dollars", balance(g.s, g.p, "usd"));
    if (reason === "lost item") g.s.remove(item.id);
    if (reason !== "cancel") g.run(confirm);
    expect(g.rel.services).toBeUndefined();
    expect(g.branch()).not.toContain("We repaired");
    expect(g.rel.personalTalk!.threads[g.topic.id]!.outcome!.done).toBeUndefined();
    const before = structuredClone(g.rel.personalTalk);
    g.branch(`personal:${g.topic.id}:shared:acknowledge_work`);
    expect(g.rel.personalTalk).toEqual(before);
  });

  it("revalidates practical choices and respects the tailor's clothing-only work", () => {
    const g = setup("itinerant_tailor");
    const pipe = g.s.give(g.p, "pipe", NOW); (pipe.attrs ??= {}).worn = 10;
    g.agree();
    expect(g.state().choices!.some(c => c.intent.startsWith("cmd:service"))).toBe(false);
    const jacket = g.gear(); g.branch();
    expect(g.state().choices!.some(c => c.intent.startsWith("cmd:service"))).toBe(true);
    g.s.remove(jacket.id); g.branch();
    expect(g.state().choices!.some(c => c.intent.startsWith("cmd:service"))).toBe(false);
    g.rel.opinion = -100;
    expect(personalOptions(g.s, g.p, g.n, NOW)).toEqual([]);
    expect(g.branch()).toContain("doesn't want to talk");
  });

  it("keeps choices and completed work with the same NPC and listener across reloads and travel", () => {
    const g = setup(), item = g.gear(); g.agree();
    g.run(g.quoteFromConversation(item.id));
    const loaded = new AreaState({ ...g.s.area, id: "next-workshop" }, g.s.config, scripted([20]));
    for (const e of [g.n, g.p]) {
      const copy = structuredClone(e); copy.loc.area = loaded.area.id; loaded.add(copy);
    }
    const n = loaded.get(g.n.id)!, p = loaded.get(g.p.id)!;
    const answer = plain(personalConversation(loaded, p, n, `personal:${g.topic.id}`, NOW).messages.map(m => m.text).join(" "));
    expect(answer).toContain(`We repaired ${item.name}`);
    const stranger = newPlayer(loaded, "Bo", NOW);
    personalConversation(loaded, stranger, n, `personal:${g.topic.id}`, NOW);
    expect(relationship(n, stranger)?.personalTalk?.threads[g.topic.id]!.node).toBe("start");
    expect(relationship(n, stranger)?.services).toBeUndefined();
    const other = loaded.spawn("salvage_mechanic", { area: loaded.area.id }, NOW, { name: n.name });
    personalConversation(loaded, p, other, `personal:${g.topic.id}`, NOW);
    expect(relationship(other, p)?.personalTalk?.threads[g.topic.id]!.node).toBe("start");
    expect(relationship(other, p)?.services).toBeUndefined();
  });

  it.each(owners)("%s keeps its authored voice for disagreement and respecting a boundary", template => {
    const g = setup(template);
    ensurePersona(g.n)!.speech = "terse";
    expect(g.branch()).toContain(g.topic.opening);
    expect(g.pick(":differ")).toContain(g.topic.challenged);
    expect(g.pick(":accept")).toContain(g.topic.voice!.accept);
    const second = setup(template);
    ensurePersona(second.n)!.speech = "conversational";
    second.branch();
    expect(second.pick(":dismiss")).toContain(second.topic.voice!.dismiss);
    expect(second.pick(":apologize")).toContain(second.topic.voice!.apologize);
    expect(second.branch()).toContain(second.topic.voice!.done);
    expect(second.state().choices!.some(c => c.intent.startsWith("cmd:service"))).toBe(false);
  });

  it("keeps specialists' voices separate and preserves already-started generic conversations", () => {
    const g = setup();
    expect(new Set(owners.map(id => SPECIALIST_PERSONAL_TOPICS[id]![0]!.voice!.accept)).size).toBe(4);
    const stranger = g.s.spawn("survivor", { area: g.s.area.id }, NOW, { name: g.n.name });
    ensurePersona(stranger);
    expect(personaTopics(stranger).some(t => t.id === g.topic.id)).toBe(false);
    g.n.npc!.persona = { version: 1, speech: "terse", likes: ["coffee"], dislikes: [], values: [], history: [] };
    g.rel.personalTalk = { earned: 2, threads: { coffee: { node: "detail", lastReply: "I used to rush it. Now I sit down." } } };
    expect(personalOptions(g.s, g.p, g.n, NOW).some(c => c.intent === "personal:coffee")).toBe(true);
    expect(personalOptions(g.s, g.p, g.n, NOW).some(c => c.intent === `personal:${g.topic.id}`)).toBe(true);
  });
});
