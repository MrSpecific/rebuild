import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { setWorldLookup } from "../src/engine/bookmarks";
import { CHARACTERS } from "../src/engine/characters";
import { ORIGINS, showNode, type DialogState } from "../src/engine/dialog";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { relationship } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { NOTICE_ANSWERS, QUESTIONS, TALK_BACK, toldThem, waitingOn } from "../src/engine/talk-back";
import { NOTICES } from "../src/engine/talk-moments";
import type { Entity } from "../src/engine/types";
import { getArea } from "../src/world/world";

setWorldLookup(getArea);
const NOON = 24_000 * HOUR + 12 * HOUR;

function world(at = NOON) {
  const s = new AreaState(getArea("fields")!, withConfig(), scripted([10]));
  initArea(s, at);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const me = newPlayer(s, "Ana", at);
  login(s, me.id, at);
  let now = at;
  const run = (line: string, who: Entity = me) => {
    s.now = now;
    return handle(s, who.id, line, { now, realNow: now }).messages.filter((m) => m.to !== "room" && m.to.includes(who.id)).map((m) => plain(m.text)).join("\n");
  };
  const calm = (npc: Entity) => { if (npc.npc?.mind) npc.npc.mind.hunger = 0; };
  const someone = (template = "drifter") => {
    const npc = s.spawn(template, { area: s.area.id }, now);
    return npc;
  };
  return { s, me, run, someone, calm, wait: (ms: number) => { now += ms; Object.assign(me.needs ?? {}, { hunger: 0, thirst: 0, energy: 100 }); }, now: () => now };
}
const state = (p: Entity) => p.attrs?.dialog as DialogState | undefined;
const pick = (p: Entity, intent: string) => String((state(p)!.choices ?? []).findIndex((c) => c.intent === intent) + 1);

/** Talk until they've said what they used to do, which is when they'd ask. */
function askedWork(w: ReturnType<typeof world>) {
  const npc = w.someone();
  w.run(`talk #${npc.id}`);
  w.run("what did you do before all this?");
  expect(waitingOn(state(w.me))).toMatch(/^(?:work|home)$/);
  return npc;
}

const before = TALK_BACK.curious;
beforeEach(() => { TALK_BACK.curious = 3; });
afterEach(() => { TALK_BACK.curious = before; });

describe("people asking about you", () => {
  it("asks back once they've told you something, and takes an answer", () => {
    const w = world(), npc = askedWork(w);
    const id = waitingOn(state(w.me))!;
    const mine = state(w.me)!.choices!.find((c) => /^yours:\w+:\w+$/.test(c.intent))!;
    const said = w.run(pick(w.me, mine.intent));
    const answer = QUESTIONS.find((q) => q.id === id)!.answers.find((a) => a.id === mine.intent.split(":")[2])!;
    expect([...answer.says, ...(answer.same ?? [])].some((x) => said.includes(x))).toBe(true);
    expect(waitingOn(state(w.me))).toBeUndefined();
    expect(toldThem(npc, w.me)).toEqual([answer.fact]);
    // One thing at a time.
    w.run("what do you miss?");
    w.run("any news?");
    expect(waitingOn(state(w.me))).toBeUndefined();
  });

  it("understands an answer in your own words, and one that isn't on the list", () => {
    for (const [said, is] of [["I was a nurse", "care"], ["I drove a truck", "drive"], ["I trained circus horses", undefined]] as const) {
      const w = world(), npc = w.someone();
      w.run(`talk #${npc.id}`);
      relationship(npc, w.me)!.talk!.yours = { work: { at: w.now() } };
      state(w.me)!.choices = [{ text: "I taught.", intent: "yours:work:teach" }];
      const out = w.run(`say ${said}`);
      expect(relationship(npc, w.me)!.talk!.yours!.work!.is).toBe(is);
      if (!is) expect(QUESTIONS[0]!.own!.some((x) => out.includes(x))).toBe(true);
      expect(waitingOn(state(w.me))).toBeUndefined();
    }
  });

  it("lets you ask something else, keep it to yourself, or walk away", () => {
    const w = world(), npc = askedWork(w), id = waitingOn(state(w.me))!;
    const liked = relationship(npc, w.me)!.opinion;
    w.run(pick(w.me, `yours:${id}:-`));
    expect(relationship(npc, w.me)!.opinion).toBe(liked);
    expect(toldThem(npc, w.me)).toEqual([]);
    const x = world();
    askedWork(x);
    expect(x.run("any news?")).toMatch(/: "/);
    const y = world();
    askedWork(y);
    y.run("0");
    expect(state(y.me)).toBeUndefined();
  });

  it("brings it up another day, once", () => {
    const w = world(), npc = askedWork(w);
    const mine = state(w.me)!.choices!.find((c) => /^yours:\w+:\w+$/.test(c.intent))!;
    const [, id, key] = mine.intent.split(":");
    w.run(pick(w.me, mine.intent));
    w.run("0");
    const later = QUESTIONS.find((q) => q.id === id)!.answers.find((a) => a.id === key)!.later!;
    TALK_BACK.curious = 0;
    w.wait(24 * HOUR);
    w.calm(npc);
    const back = w.run(`talk #${npc.id}`);
    expect(later.some((x) => back.includes(x))).toBe(true);
    w.run("0");
    w.wait(24 * HOUR);
    w.calm(npc);
    const again = w.run(`talk #${npc.id}`);
    expect(later.some((x) => again.includes(x))).toBe(false);
  });

  it("puts what you've told other people first", () => {
    const w = world();
    (w.me.attrs ??= {}).about = { work: "office", home: "abroad" };
    askedWork(w);
    expect(state(w.me)!.choices![0]!.intent).toMatch(/^yours:(?:work:office|home:abroad)$/);
  });

  it("doesn't have everyone asking at once", () => {
    const w = world();
    askedWork(w);
    const other = w.someone();
    w.run(`talk #${other.id}`);
    w.run("what did you do before all this?");
    expect(waitingOn(state(w.me))).toBeUndefined();
  });

  it("isn't for people who've gone off you", () => {
    const w = world(), npc = w.someone();
    w.run(`talk #${npc.id}`);
    relationship(npc, w.me)!.opinion = -15;
    w.run("what did you do before all this?");
    expect(waitingOn(state(w.me))).toBeUndefined();
  });

  it("can be answered when they notice the state you're in", () => {
    const w = world(), npc = w.someone();
    w.me.needs!.hunger = 80;
    const seen = w.run(`talk #${npc.id}`);
    expect(NOTICES.hungry.some((x) => seen.includes(x))).toBe(true);
    const out = w.run(pick(w.me, "yours:notice-hungry:help"));
    expect(out).toMatch(/: "/);
    expect(waitingOn(state(w.me))).toBeUndefined();
  });

  it("has written people ask too, and carries on with their own conversation", () => {
    const w = world(), npc = w.someone("who_gus_pappas"), c = Object.values(CHARACTERS).find((x) => x.appliesTo.templates?.includes("who_gus_pappas"))!;
    w.run(`talk #${npc.id}`);
    for (let i = 0; i < 12 && !waitingOn(state(w.me)); i++) {
      const st = state(w.me)!, options = c.nodes[st.node]!.options;
      const back = st.options!.findIndex((o) => options[o]!.to === c.start && !options[o]!.do?.length);
      w.run(String((back >= 0 ? back : i % st.options!.length) + 1));
    }
    expect(waitingOn(state(w.me))).toBeTruthy();
    const mine = state(w.me)!.choices!.find((x) => x.intent.startsWith("yours:"))!;
    expect(w.run(pick(w.me, mine.intent))).toContain("Gus Pappas");
    expect(state(w.me)).toMatchObject({ char: c.id, node: c.start });
  });

  it("is written out in full", () => {
    const facts = new Set<string>();
    for (const q of QUESTIONS) {
      expect(new Set(q.answers.map((a) => a.id)).size).toBe(q.answers.length);
      for (const a of q.answers) {
        if (!a.then) expect(a.says.length, `${q.id}:${a.id}`).toBeGreaterThanOrEqual(3);
        if (q.when === undefined) expect(a.later?.length && a.fact, `${q.id}:${a.id}`).toBeTruthy();
        // They'd have to wait for an answer nobody can give.
        for (const x of [...a.says, ...(a.later ?? []), ...(a.same ?? [])]) expect(x).not.toMatch(/\?$/);
        if (a.fact) { expect(facts.has(a.fact)).toBe(false); facts.add(a.fact); }
      }
    }
    for (const answers of Object.values(NOTICE_ANSWERS)) expect(answers.length).toBeGreaterThanOrEqual(2);
    // Each of these would recognise somebody who did the same.
    const same = QUESTIONS[0]!.answers.filter((a) => a.same && ORIGINS.some((o) => a.match!.test(o)));
    expect(same.length).toBeGreaterThanOrEqual(6);
  });
});

describe("coming back round to the start of a written conversation", () => {
  it("doesn't greet you all over again", () => {
    TALK_BACK.curious = 0;
    const w = world();
    const npc = w.someone("who_gus_pappas"), c = Object.values(CHARACTERS).find((x) => x.appliesTo.templates?.includes("who_gus_pappas"))!;
    const says = c.nodes[c.start]!.says;
    const greeting = (x: string) => says.some((line) => x.includes(line));
    expect(greeting(plain(w.run(`talk #${npc.id}`)))).toBe(true);
    expect(greeting(w.run(`talk #${npc.id}`))).toBe(false);
    w.run("0");
    w.wait(3 * HOUR);
    expect(greeting(w.run(`talk #${npc.id}`))).toBe(true);
    expect(showNode(w.s, w.me, c, npc, c.start, false, "").messages.map((m) => m.text).join()).not.toContain("()");
  });
});
