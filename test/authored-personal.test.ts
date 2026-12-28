import { beforeAll, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import type { DialogState } from "../src/engine/dialog";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { gmContext } from "../src/engine/gm";
import { plain } from "../src/engine/markup";
import { AUTHORED_PERSONAL_TOPICS, personalOpening, personaTopics, type PersonalTopic } from "../src/engine/npc-personalities";
import { personalConversation, personalOptions } from "../src/engine/personal-dialog";
import { relationship, remember } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { PEOPLE, withPeople } from "../src/world/people";
import { NEIGHBOR_PEOPLE } from "../src/world/people/neighbors";
import { getArea } from "../src/world/world";

const NOW = 1012 * HOUR;
beforeAll(() => setWorldLookup(getArea));
function setup(template = "who_dev_okafor") {
  const s = new AreaState({ id: "personal_test", name: "Quiet room", desc: "A quiet room.", region: "test", outdoor: false, tags: ["lit"], exits: [] }, withConfig(), scripted([20]));
  initArea(s, NOW);
  const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW);
  const npc = s.spawn(template, { area: s.area.id }, NOW);
  const rel = remember(s, npc, p, NOW, "conversation", "met", 0); rel.opinion = 0;
  const run = (command: string) => {
    const out = handle(s, p.id, command, { now: NOW, realNow: NOW });
    expect(out.host.some(h => h.type === "gm")).toBe(false);
    return plain(out.messages.map(m => m.text).join("\n"));
  };
  const branch = (intent: string) => plain(personalConversation(s, p, npc, intent, NOW).messages.map(m => m.text).join("\n"));
  const state = () => p.attrs!.dialog as DialogState;
  const pick = (suffix: string) => {
    const index = state().choices!.findIndex(c => c.intent.endsWith(suffix));
    expect(index, suffix).toBeGreaterThanOrEqual(0);
    return run(String(index + 1));
  };
  return { s, p, npc, rel, run, branch, state, pick };
}

describe("personal stories belonging to named people", () => {
  const stories = PEOPLE.flatMap(person => (person.personal ?? []).map(topic => ({ template: person.id, topic })));

  it.each(stories)("offers $topic.id through $template's normal conversation and completes its follow-up", ({ template, topic }) => {
    const g = setup(template);
    if (topic.kind === "history") g.rel.opinion = 20;
    const unlock = (t: PersonalTopic) => {
      if (!t.continues) return;
      const source = AUTHORED_PERSONAL_TOPICS[template]!.find(x => x.id === t.continues!.topic)!;
      unlock(source);
      const path = source.followups!.find(x => x.id === t.continues!.path)!;
      g.branch(`personal:${source.id}`); g.pick(":listen");
      g.pick(`:explore_${path.id}`); g.pick(":follow"); g.pick(`:respond_${path.responses[0]!.id ?? 0}`);
    };
    unlock(topic);
    g.run(`talk #${g.npc.id}`);
    expect(g.state().extras!.filter(c => c.intent.startsWith("personal:"))).toHaveLength(1);
    expect(personalOptions(g.s, g.p, g.npc, NOW).some(c => c.intent === `personal:${topic.id}`)).toBe(true);
    // A typed menu question enters the same thread as a numbered choice.
    expect(g.run(topic.question)).toContain(personalOpening(topic, g.rel.personalTalk?.threads ?? {}));
    expect(g.pick(":listen")).toContain(topic.detail);
    expect(g.pick(":thanks")).toContain(topic.acknowledge);
    for (const path of topic.followups!) {
      expect(g.pick(`:explore_${path.id}`)).toContain(path.reply.measured);
      expect(g.pick(":follow")).toContain(path.next.reply.measured);
      expect(g.pick(`:respond_${path.responses[0]!.id ?? 0}`)).toContain(path.responses[0]!.reply.measured);
    }
    expect(personalOptions(g.s, g.p, g.npc, NOW).some(c => c.intent === `personal:${topic.id}`)).toBe(false);
    const before = structuredClone(g.rel.personalTalk);
    const path = topic.followups![0]!;
    g.branch(`personal:${topic.id}:more_${path.id}_detail:respond_${path.responses[0]!.id ?? 0}`);
    expect(g.rel.personalTalk).toEqual(before);
    g.pick(`cmd:talk #${g.npc.id}`);
    expect(g.state().char).toBe(template);
  });

  it("keeps authored stories out of other people's personas, even with matching names", () => {
    const g = setup();
    const stranger = g.s.spawn("survivor", { area: g.s.area.id }, NOW);
    stranger.name = g.npc.name;
    stranger.npc!.persona = structuredClone(g.npc.npc!.persona);
    expect(personaTopics(stranger).some(t => t.id === "dev_labels")).toBe(false);
    const out = personalConversation(g.s, g.p, stranger, "personal:dev_labels", NOW);
    expect(plain(out.messages.map(m => m.text).join("\n"))).toContain("another time");
    expect(relationship(stranger, g.p)?.personalTalk).toBeUndefined();
    const ids = stories.map(({ topic }) => topic.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(Object.keys(AUTHORED_PERSONAL_TOPICS).sort()).toEqual(PEOPLE.filter(p => p.personal).map(p => p.id).sort());
  });

  it("preserves old profiles and ongoing generic threads when new stories become available", () => {
    const g = setup();
    g.npc.npc!.persona = { version: 1, speech: "terse", likes: ["coffee"], dislikes: [], values: [], history: [] };
    g.rel.personalTalk = { earned: 2, threads: { coffee: { node: "detail", lastReply: "I used to rush it. Now I sit down. Better way to start." } } };
    const profile = structuredClone(g.npc.npc!.persona), progress = structuredClone(g.rel.personalTalk);
    const loaded = JSON.parse(JSON.stringify(g.npc)) as Entity; g.s.add(loaded);
    const options = personalOptions(g.s, g.p, loaded, NOW);
    expect(options.map(c => c.intent)).toContain("personal:dev_labels");
    expect(options.map(c => c.intent)).toContain("personal:coffee");
    expect(loaded.npc!.persona).toEqual(profile);
    expect(relationship(loaded, g.p)!.personalTalk).toEqual(progress);
  });

  it("resumes an authored branch after saving and moving, independently for each listener", () => {
    const g = setup();
    g.branch("personal:dev_labels"); g.pick(":listen"); g.pick(":explore_drawer"); g.pick(":follow");
    const saved = JSON.parse(JSON.stringify([g.npc, g.p])) as Entity[];
    const loaded = new AreaState({ ...g.s.area, id: "another_room" }, g.s.config, scripted([20]));
    loaded.now = NOW;
    for (const e of saved) { e.loc.area = loaded.area.id; loaded.add(e); }
    const p = loaded.get(g.p.id)!, npc = loaded.get(g.npc.id)!;
    delete p.attrs!.dialog;
    const out = personalConversation(loaded, p, npc, "personal:dev_labels", NOW);
    expect(plain(out.messages.map(m => m.text).join("\n"))).toContain("other ear looked understocked");
    expect((p.attrs!.dialog as DialogState).choices![0]!.intent).toBe("personal:dev_labels:more_drawer_detail:respond_0");
    const other = newPlayer(loaded, "Bo", NOW);
    personalConversation(loaded, other, npc, "personal:dev_labels", NOW);
    expect(relationship(npc, other)!.personalTalk!.threads.dev_labels!.node).toBe("start");
    expect(relationship(npc, p)!.personalTalk!.threads.dev_labels!.node).toBe("more_drawer_detail");
  });

  it("keeps private stories out of menus and generated-dialogue context until rapport is earned", () => {
    const g = setup("who_mavis_chen");
    const context = (p = g.p) => JSON.stringify(gmContext(g.s, p, "hello", [], NOW));
    expect(g.branch("personal:mavis_shirt")).toContain("another time");
    expect(context()).not.toContain("yellow shirt");
    expect(personalOptions(g.s, g.p, g.npc, NOW).some(c => c.intent === "personal:mavis_shirt")).toBe(false);
    g.branch("personal:mavis_dominoes"); g.pick(":listen"); g.pick(":thanks");
    g.pick(":explore_rules"); g.pick(":follow"); g.pick(":respond_0");
    expect(g.rel.personalTalk!.earned).toBe(6);
    expect(context()).toContain("yellow shirt");
    expect(g.state().choices!.some(c => c.intent === "personal:mavis_shirt")).toBe(true);
    expect(context(newPlayer(g.s, "Bo", NOW))).not.toContain("yellow shirt");
  });

  it("accepts disagreement, respects a closed subject and still caps goodwill across stories", () => {
    const g = setup("who_mavis_chen");
    g.branch("personal:mavis_dominoes");
    expect(g.pick(":differ")).toContain("You'd hate playing me");
    expect(g.rel.opinion).toBe(0);
    g.pick(":press"); g.pick(":apologize");
    const before = g.rel.opinion;
    g.branch("personal:mavis_dominoes:closed:apologize");
    expect(g.rel.opinion).toBe(before);
    expect(personalOptions(g.s, g.p, g.npc, NOW).some(c => c.intent === "personal:mavis_dominoes")).toBe(false);
    g.rel.personalTalk!.earned = 11;
    g.branch("personal:mavis_shirt"); g.pick(":listen"); g.pick(":thanks");
    expect(g.rel.personalTalk!.earned).toBe(12);
    expect(g.rel.opinion).toBe(before + 1);
    g.rel.opinion = -100;
    expect(personalOptions(g.s, g.p, g.npc, NOW)).toEqual([]);
    expect(g.branch("personal:mavis_shirt")).toContain("doesn't want to talk");
  });
});

describe("new camp neighbors", () => {
  it("appends residents without shifting existing respawn positions", () => {
    for (const person of NEIGHBOR_PEOPLE) {
      const existing = [{ template: "survivor", max: 1, respawnMinutes: 60 }, { template: "rabbit", max: 1, respawnMinutes: 30 }];
      const areas = new Map([[person.at, { ...getArea(person.at)!, spawns: structuredClone(existing) }]]);
      withPeople(areas);
      expect(areas.get(person.at)!.spawns!.slice(0, existing.length)).toEqual(existing);
      expect(areas.get(person.at)!.spawns!.at(-1)!.template).toBe(person.id);
      expect(getArea(person.at)!.spawns!.at(-1)!.template).toBe(person.id);
    }
  });
});

describe("returning to a conversation", () => {
  const callbacks = [
    ["who_dizzy", "dizzy_advice", "advice"],
    ["who_kofi_asante", "kofi_labels", "help"],
    ["who_marguerite_sloane", "marguerite_rowing", "nervous"],
    ["who_wilhelmina_oakes", "wilhelmina_seats", "seat"],
    ["who_amos_reddick", "amos_letters", "readback"],
    ["who_carol_lindgren", "carol_supper", "texture"],
    ["who_clementine_archer", "clementine_quiet", "company"],
  ] as const;

  it.each(callbacks)("lets %s recall either actual answer when the player types the offered About option", (template, id, pathId) => {
    const topic = AUTHORED_PERSONAL_TOPICS[template]!.find(t => t.id === id)!;
    const path = topic.followups!.find(f => f.id === pathId)!;
    for (const response of path.responses) {
      const g = setup(template);
      g.run(`talk #${g.npc.id}`); g.run(topic.question);
      g.pick(":listen"); g.pick(`:explore_${pathId}`); g.pick(":follow"); g.pick(`:respond_${response.id}`);
      const earned = g.rel.personalTalk!.earned, opinion = g.rel.opinion;
      g.run("bye"); g.run(`talk #${g.npc.id}`);
      const offered = g.state().extras!.find(c => c.intent === `personal:${id}`)!;
      expect(offered.text).toBe(`About ${topic.subject}...`);
      const resumed = g.run(offered.text);
      expect(resumed).toContain(response.recall!.measured);
      expect(resumed).not.toContain(topic.opening);
      for (const other of path.responses.filter(other => other.id !== response.id)) expect(resumed).not.toContain(other.recall!.measured);
      expect(g.state().choices!.some(c => c.intent.includes(`explore_${pathId}`))).toBe(false);
      expect(g.state().choices!.some(c => c.intent.includes(":explore_"))).toBe(true);
      expect(g.rel.personalTalk!.earned).toBe(earned); expect(g.rel.opinion).toBe(opinion);
    }
  });

  it("keeps the remembered answer through a transfer and separate from another listener", () => {
    const g = setup("who_wilhelmina_oakes");
    const topic = AUTHORED_PERSONAL_TOPICS.who_wilhelmina_oakes!.find(t => t.id === "wilhelmina_seats")!;
    const path = topic.followups!.find(p => p.id === "seat")!;
    g.branch("personal:wilhelmina_seats"); g.pick(":listen"); g.pick(":explore_seat"); g.pick(":follow"); g.pick(":respond_window");
    const restored = new AreaState({ ...g.s.area, id: "next_station" }, g.s.config, scripted([20]));
    restored.now = NOW;
    const [npc, p] = JSON.parse(JSON.stringify([g.npc, g.p])) as [Entity, Entity];
    for (const e of [npc, p]) { e.loc.area = restored.area.id; restored.add(e); }
    delete p.attrs!.dialog;
    const resume = (listener: Entity) => plain(personalConversation(restored, listener, npc, "personal:wilhelmina_seats", NOW).messages.map(m => m.text).join("\n"));
    expect(resume(p)).toContain(path.responses.find(r => r.id === "window")!.recall!.measured);
    const stranger = newPlayer(restored, "Bo", NOW); login(restored, stranger.id, NOW);
    expect(resume(stranger)).toContain(topic.opening);
    expect(resume(stranger)).not.toContain("You'd choose a window, you said");
    expect(relationship(npc, stranger)?.personalTalk?.threads.wilhelmina_seats?.responses).toBeUndefined();
  });

  it("uses a character's own bridge before a choice exists and keeps exhausted topics finished", () => {
    const g = setup("who_kofi_asante"), topic = AUTHORED_PERSONAL_TOPICS.who_kofi_asante![0]!;
    g.branch(`personal:${topic.id}`); g.pick(":listen"); g.pick(":thanks");
    expect(g.branch(`personal:${topic.id}`)).toContain(topic.resume);
    expect(g.rel.personalTalk!.threads[topic.id]!.responses).toBeUndefined();
    for (const path of topic.followups!) {
      g.pick(`:explore_${path.id}`); g.pick(":follow"); g.pick(`:respond_${path.responses[0]!.id}`);
    }
    expect(personalOptions(g.s, g.p, g.npc, NOW).some(c => c.intent === `personal:${topic.id}`)).toBe(false);
    expect(g.branch(`personal:${topic.id}`)).not.toContain(topic.resume);
    expect(g.state().choices!.some(c => c.intent.includes(":explore_"))).toBe(false);
  });

  it.each([
    ["who_dizzy", "dizzy_advice", "advice", "quiet", "dizzy_riverwalk", "pdx_esplanade"],
    ["who_wilhelmina_oakes", "wilhelmina_seats", "seat", "window", "wilhelmina_garden", "pdx_lan_su"],
    ["who_clementine_archer", "clementine_quiet", "company", "quiet", "clementine_pond", "pdx_tanner_springs"],
  ])("grounds %s's private retreat in the earlier answer and a real map destination", (template, id, path, response, next, place) => {
    const g = setup(template!);
    const topic = AUTHORED_PERSONAL_TOPICS[template!]!.find(t => t.id === next)!;
    expect(g.branch(`personal:${next}`)).toContain("another time");
    expect(JSON.stringify(gmContext(g.s, g.p, "hello", [], NOW))).not.toContain(topic.subject);
    g.branch(`personal:${id}`); g.pick(":listen"); g.pick(":thanks");
    g.pick(`:explore_${path}`); g.pick(":follow"); g.pick(`:respond_${response}`);
    expect(g.rel.personalTalk!.earned).toBe(6);
    expect(g.branch(`personal:${next}`)).toContain(topic.continues!.openings[response!]);
    expect(getArea(place!)).toBeDefined();
    expect(g.state().choices).toContainEqual({ text: `Show me the way to ${getArea(place!)!.name}.`, intent: `cmd:route ${getArea(place!)!.name}` });
  });
});

it("lets the player cook the supper Carol describes using the ingredients she names", () => {
  const g = setup("who_carol_lindgren");
  g.s.area.tags!.push("fire");
  g.branch("personal:carol_supper");
  expect(g.pick(":listen")).toContain("Cultivated mushrooms, barley grits, one leek and filtered water");
  expect(g.pick(":thanks")).toContain("cook mushroom barley pot");
  expect(g.s.contents(g.npc.id).some(e => e.template === "cultivated_mushrooms")).toBe(true);
  g.run("bye");
  for (const id of ["cultivated_mushrooms", "barley_grits", "leek", "water_bottle"]) g.s.give(g.p, id, NOW);
  expect(g.run("cook mushroom barley pot")).toContain("2 servings");
  expect(g.s.countOf(g.p.id, "mushroom_barley_pot")).toBe(2);
});
