import { beforeAll, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { npcTurn } from "../src/engine/combat";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { PARLEY, TALK_RULES, meaningOf } from "../src/engine/conversation";
import { FEARS, LOSSES, ORIGINS, RAIDER_ORIGINS, RAIDER_WANTS, WANTS, type DialogState } from "../src/engine/dialog";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { gmContext } from "../src/engine/gm";
import { plain } from "../src/engine/markup";
import { ensureMind } from "../src/engine/minds";
import { relationship } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { askedOf } from "../src/engine/talk";
import type { Entity, Outcome } from "../src/engine/types";
import { FIRST_PERSON, VOICES, firstPerson, tellings, voiceId } from "../src/engine/voices";
import { getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 12 * HOUR;
beforeAll(() => setWorldLookup(getArea));

function setup(template = "survivor", rolls = [20], areaId = "fields") {
  const s = new AreaState(getArea(areaId)!, withConfig(), scripted(rolls));
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const me = newPlayer(s, "Ana", T0);
  login(s, me.id, T0);
  const npc = s.spawn(template, { area: s.area.id }, T0);
  const raw = (line: string, now = T0) => handle(s, me.id, line, { now, realNow: now });
  const text = (o: Outcome) => o.messages.filter((m) => m.to !== "room" && m.to.includes(me.id)).map((m) => plain(m.text)).join("\n");
  const run = (line: string, now = T0) => text(raw(line, now));
  /** Pick the reply containing these words. */
  const pick = (shown: string, words: string, now = T0) => {
    const n = new RegExp(`(\\d+)\\) [^\\n]*${words}`).exec(shown)?.[1];
    expect(n, `no reply "${words}" in:\n${shown}`).toBeDefined();
    return run(n!, now);
  };
  return { s, me, npc, raw, run, pick, word: npc.keywords[0]! };
}

/** What's on offer about this, and picking it: how it's worded depends on who's being asked. */
const offered = (me: Entity, intent: string) => (me.attrs?.dialog as DialogState | undefined)?.choices?.find((c) => c.intent === intent);
const choose = (run: (line: string, now?: number) => string, me: Entity, intent: string, now = T0) => {
  const n = (me.attrs!.dialog as DialogState).choices!.findIndex((c) => c.intent === intent);
  expect(n, `no "${intent}" in ${JSON.stringify((me.attrs!.dialog as DialogState).choices)}`).toBeGreaterThanOrEqual(0);
  return run(String(n + 1), now);
};

describe("talking to anyone", () => {
  it("is a conversation: replies change as you get to know them", () => {
    const { me, npc, run, word } = setup();
    run(`talk to ${word}`);
    expect(offered(me, "who")).toMatchObject({ intent: "who" });
    expect(offered(me, "story")).toBeUndefined();
    let t = choose(run, me, "who");
    // Asked and answered: still there, but ticked.
    expect(offered(me, "who")).toMatchObject({ asked: true });
    expect(t).toContain(`) ${offered(me, "who")!.text} ✓`);
    t = choose(run, me, "story");
    expect(askedOf(npc, me, "story", T0)).toBe(true);
    const story = offered(me, "story");
    if (story) expect(t).toContain(`) ${story.text} ✓`);
    expect((me.attrs!.dialog as DialogState).choices!.some((c) => /^pt:|^want$/.test(c.intent))).toBe(true);
    expect(run("bye")).not.toMatch(/\d\)/);
    expect(run("1")).toContain("not talking to anyone");
  });

  it("tells their own history in the first person", () => {
    const { npc, run, word } = setup();
    const story = npc.attrs!.backstory as { past: string[] };
    const told = run(`ask ${word} about their past`);
    expect(tellings(story.past[0]!).filter((x) => told.includes(x))).toHaveLength(1);
    for (const x of [...ORIGINS, ...LOSSES, ...WANTS, ...FEARS, ...RAIDER_ORIGINS, ...RAIDER_WANTS]) expect(FIRST_PERSON[x], x).toBeTruthy();
    expect(firstPerson("Lost their keys")).toBe("I lost my keys.");
  });

  it("keeps the hard parts for people they know", () => {
    const { s, npc, run, word } = setup();
    const loss = tellings((npc.attrs!.backstory as { past: string[] }).past[1]!), early = run(`ask ${word} about their family`);
    expect(loss.filter((x) => early.includes(x))).toEqual([]);
    for (let i = 1; i <= TALK_RULES.closeTimes; i++) run(`talk ${word}`, T0 + i * HOUR);
    const told = run("what happened to you?", T0 + 4 * HOUR);
    expect(loss.filter((x) => told.includes(x))).toHaveLength(1);
    expect(s.get(npc.id)).toBe(npc);
  });

  it("showing an interest earns a little goodwill once, not a friendship", () => {
    const { me, npc, run, word } = setup();
    run(`talk ${word}`);
    for (let i = 0; i < 4; i++) { run("who are you?"); run("what did you do before?"); }
    expect(relationship(npc, me)!.opinion).toBe(2 * TALK_RULES.interest);
  });

  it("asks for something they need, and holds you to your word", () => {
    const { s, me, npc, run, pick, word } = setup();
    ensureMind(s, npc, T0).hunger = 80;
    const t = run(`talk ${word}`) && run("do you need any help?");
    expect(t).toContain("I'm hungry");
    pick(t, "I'll bring you");
    expect(npc.npc!.mind!.deals).toMatchObject([{ kind: "promise", player: me.id, template: "canned_food" }]);
    expect(run("do you need anything?")).toContain("already said");
  });

  it("follows up on where they sent you", () => {
    const { me, npc, run, pick, word } = setup();
    run(`ask ${word} about water`);
    const sent = relationship(npc, me)!.talk!.sentTo!;
    (me.attrs!.visited as string[]).push(sent.id);
    const t = run(`talk ${word}`, T0 + 2 * HOUR);
    expect(t).toContain(`Did you find ${sent.name}`);
    pick(t, "Thanks", T0 + 2 * HOUR);
    expect(relationship(npc, me)!.talk!.sentTo).toBeUndefined();
  });

  it("a long chat doesn't push out what matters", () => {
    const { me, npc, run, word } = setup();
    run(`talk ${word}`);
    relationship(npc, me)!.memories.unshift({ at: T0, kind: "gift", text: "Ana gave me soup", delta: 5 });
    for (let i = 0; i < 12; i++) run("any news?");
    expect(relationship(npc, me)!.memories.map((m) => m.kind)).toContain("gift");
  });

  it("gives each person one steady voice, all of them complete", () => {
    const { s, npc } = setup();
    expect(voiceId(npc)).toBe(voiceId(npc));
    const seen = new Set(Array.from({ length: 40 }, () => voiceId(s.spawn("survivor", { area: s.area.id }, T0))));
    expect(seen.size).toBeGreaterThan(2);
    for (const v of Object.values(VOICES)) for (const lines of Object.values(v)) expect(lines.length).toBeGreaterThan(0);
  });

  it.each([
    "mex_soldier", "st_column_scout", "scavenger", "salvage_mechanic", "itinerant_tailor", "camp_cook", "herbalist",
    "radio_tinker", "caravan_guard", "trail_ranger", "traveling_courier", "homesteader", "scrap_prospector", "drifter", "freelance_mercenary",
    "river_outfitter", "seed_keeper", "toolsmith", "stationer", "bridge_engineer", "schoolteacher", "night_watch", "marsh_guide", "field_medic",
  ])("uses revised catalog dialogue for a saved %s", template => {
    const { s, me, npc, run, word } = setup(template);
    // An older save has copied dialogue but none of the new template metadata.
    npc.npc!.talk = ['"A retired line from the old catalog."'];
    delete npc.attrs!.catalogTalk;
    const restored = JSON.parse(JSON.stringify(npc)) as Entity;
    s.add(restored);
    const before = JSON.stringify(restored.npc!.talk);
    const heard = Array.from({ length: 20 }, () => run(`talk ${word}`)).join("\n");
    expect(heard).not.toContain("A retired line from the old catalog.");
    expect(TEMPLATES[template]!.npc!.talk!.some(line => heard.includes(line.replace(/^"|"$/g, "")))).toBe(true);
    expect(JSON.stringify(restored.npc!.talk)).toBe(before);
    expect(s.get(me.id)).toBe(me);
  });

  it("keeps individual dialogue for NPCs without the catalog override", () => {
    const { npc, run, word } = setup();
    npc.npc!.talk = ['"I promised to meet someone beside the east gate."'];
    const heard = Array.from({ length: 20 }, () => run(`talk ${word}`)).join("\n");
    expect(heard).toContain("I promised to meet someone beside the east gate.");
  });

  it("makes every voice reachable and keeps it steady through mood changes and serialization", () => {
    const { s } = setup();
    const seen = new Set<string>();
    for (const template of ["survivor", "scavenger", "raider", "caravan_guard", "field_medic"]) {
      for (let i = 0; i < 80; i++) {
        const npc = s.spawn(template, { area: s.area.id }, T0);
        const voice = voiceId(npc); seen.add(voice);
        const mind = ensureMind(s, npc, T0);
        mind.mood = -90; mind.fear = 100; mind.hunger = 90;
        npc.name = "a renamed traveller";
        expect(voiceId(JSON.parse(JSON.stringify(npc)))).toBe(voice);
      }
    }
    expect([...seen].sort()).toEqual(Object.keys(VOICES).sort());
  });
});

describe("plain speech", () => {
  it.each([
    "I taught adults. They fell asleep over their notebooks.",
    "I'm keeping their letters until someone comes for them.",
    "We helped them carry their supplies.",
    "My neighbors brought their children.",
    "I still wonder where they went?",
  ])("preserves already authored first-person speech: %s", line => {
    expect(firstPerson(line)).toBe(line);
  });
  it.each([
    ["who are you?", "who"], ["what's your name", "who"], ["where are you from?", "home"], ["do you need any help?", "need"],
    ["I'm looking for work", "need"], ["heard any news?", "news"], ["what are you selling?", "cmd:list"], ["I don't want any trouble", "passing"],
    ["how are you", "how"], ["what are you looking for?", "need"], ["what are you hoping for?", "want"], ["where is the bridge?", undefined],
  ])("understands '%s'", (line, meaning) => expect(meaningOf(line)).toBe(meaning));

  it("answers questions typed in the open, with or without 'say'", () => {
    const { run } = setup();
    expect(run("where can I find water?")).toMatch(/(north|south|east|west|just)/i);
    const again = setup();
    again.run("say who are you?");
    expect(offered(again.me, "story")).toBeDefined();
  });

  it("leaves commands alone in the middle of a conversation", () => {
    const { me, run, word } = setup();
    run(`talk ${word}`);
    expect(run("inventory")).toContain("carrying");
    expect(run("what is jerky")).toContain("Better not to ask");
    expect(run("look")).toContain(getArea("fields")!.name);
    expect(me.attrs!.dialog).toBeDefined();
  });

  it("stays out of players' own conversations", () => {
    const { s, run } = setup();
    const bo = newPlayer(s, "Bo", T0);
    login(s, bo.id, T0);
    expect(run("say where should we go next?")).toBe("You say, \"where should we go next?\"");
  });

  it("sends the rest to the game master, with what was said so far and an in-character shrug", () => {
    const { s, me, raw, run, word } = setup();
    run(`talk ${word}`);
    const o = raw("do you like jazz?");
    expect(o.host).toContainEqual(expect.objectContaining({ type: "gm", text: expect.stringContaining("do you like jazz?"), fallback: expect.not.stringContaining("You can ask") }));
    const ctx = gmContext(s, me, "x", [], T0).context;
    expect(ctx.actor.conversation!.at(-1)).toContain("jazz");
    expect(ctx.entities.find((e) => e.mind)!.mind!.voice).toBeTruthy();
    expect((me.attrs!.dialog as DialogState).choices!.length).toBeGreaterThan(0);
  });

  it("matches typed answers to an authored character's replies", () => {
    const { run } = setup("mara");
    run("talk mara");
    expect(run("do you need any help?")).toContain("Rats.");
    run("talk mara");
    expect(run("how long have you kept it going?")).toContain("Since the first winter");
    expect(run("where can I get water?")).toMatch(/rain barrels[\s\S]*1\) Your brother\?/);
  });

  it("tells the game master Mara's real history, not a made-up one, and no secrets", () => {
    const { s, me } = setup("mara");
    const mind = JSON.stringify(gmContext(s, me, "x", [], T0).context.entities.find((e) => e.name.includes("Mara"))!.mind);
    expect(mind).toContain("municipal water plant");
    expect(mind).not.toContain("Jonah's not dead");
  });
});

describe("talking raiders down", () => {
  it("a good word buys time, until you break it", () => {
    const { s, me, npc, run, pick, word } = setup("raider", [20]);
    pick(run(`talk ${word}`), "passing through");
    expect(offered(me, "who")).toBeDefined();
    npcTurn(s, npc, T0 + MINUTE);
    expect(npc.attrs?.target).toBeUndefined();
    npcTurn(s, npc, T0 + PARLEY.truce + MINUTE);
    expect(npc.attrs?.target).toBe(me.id);
    delete npc.attrs!.target;
    relationship(npc, me)!.truceUntil = T0 + 9 * HOUR;
    run(`attack ${word}`, T0 + 2 * HOUR);
    expect(relationship(npc, me)!.truceUntil).toBeUndefined();
  });

  it("a bad one starts the fight, and can't be retried at once", () => {
    const { me, npc, run, pick, word } = setup("raider", [1]);
    pick(run(`talk ${word}`), "regret it");
    expect(npc.attrs?.target).toBe(me.id);
    expect(run(`talk ${word}`)).not.toContain("passing through");
  });

  it("a toll changes hands, and works on someone already coming at you", () => {
    const { s, me, npc, run, pick, word } = setup("raider", [1]);
    s.give(me, "dollars", T0, 50);
    (npc.attrs ??= {}).target = me.id;
    const before = s.countOf(me.id, "dollars");
    pick(run(`talk ${word}`), "let me by");
    expect(npc.attrs.target).toBeUndefined();
    expect(s.countOf(me.id, "dollars")).toBeLessThan(before);
  });
});
