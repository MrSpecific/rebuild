import { beforeAll, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import type { Backstory, DialogState } from "../src/engine/dialog";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { MANY, suits } from "../src/engine/manner";
import { plain } from "../src/engine/markup";
import { relationship } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { FEAR_TALK, LOSS_TALK, ORIGIN_TALK, WANT_TALK } from "../src/engine/talk-lives";
import { NPC_BACKGROUNDS } from "../src/engine/npc-backgrounds";
import { ANSWERS, TELLINGS } from "../src/engine/tellings";
import type { Entity } from "../src/engine/types";
import { FIRST_PERSON, tellings } from "../src/engine/voices";
import { WORK_TELLINGS } from "../src/engine/work-tellings";
import { getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 12 * HOUR;
beforeAll(() => setWorldLookup(getArea));

function setup(count = 1) {
  const s = new AreaState(getArea("fields")!, withConfig(), scripted([20]));
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const me = newPlayer(s, "Ana", T0);
  login(s, me.id, T0);
  const npcs = Array.from({ length: count }, (_, i) => s.spawn("survivor", { area: s.area.id }, T0, { id: `manner-${i}` }));
  const run = (line: string, now = T0) => plain(handle(s, me.id, line, { now, realNow: now }).messages.filter((m) => m.to !== "room" && m.to.includes(me.id)).map((m) => m.text).join("\n"));
  const choices = () => (me.attrs!.dialog as DialogState | undefined)?.choices ?? [];
  const pick = (intent: string) => { const n = choices().findIndex((c) => c.intent === intent); expect(n, `${intent} in ${choices().map((c) => c.intent)}`).toBeGreaterThanOrEqual(0); return run(String(n + 1)); };
  /** They know each other well enough for the hard parts. */
  const close = (npc: Entity) => { run(`talk #${npc.id}`); const rel = relationship(npc, me)!; rel.talk!.times = 3; rel.talk!.told.push("who", "story"); return rel; };
  return { s, me, npcs, npc: npcs[0]!, run, choices, pick, close };
}
const LOST = { summary: "x", past: ["Was a bus driver before the Collapse.", "Lost their home to the spring floods."], wants: ["a real bed"], fears: ["dogs"] } satisfies Backstory;

describe("telling the same life in different ways", () => {
  it("has a short and a long way to tell every part of every life, and to answer what follows", () => {
    expect(Object.keys(TELLINGS).sort()).toEqual(Object.keys(FIRST_PERSON).sort());
    const asked = [ORIGIN_TALK, LOSS_TALK, WANT_TALK, FEAR_TALK].flatMap((t) => Object.values(t).flat().map((qa) => qa[0]));
    expect(new Set(asked).size).toBe(asked.length); // ANSWERS goes by the question.
    expect(Object.keys(ANSWERS).sort()).toEqual([...asked].sort());
    const lines = [...Object.values(TELLINGS), ...Object.values(ANSWERS)].flat();
    expect(new Set(lines).size).toBe(lines.length);
    for (const x of lines) expect(x, x).not.toMatch(/[—"⟦⟧]|undefined|\s{2}/);
  });

  it("does the same for what people with a trade want and worry about", () => {
    expect(Object.keys(WORK_TELLINGS).sort()).toEqual(NPC_BACKGROUNDS.flatMap((b) => [...b.wants, ...b.fears]).sort());
    const lines = Object.values(WORK_TELLINGS).flat();
    expect(new Set(lines).size).toBe(lines.length);
    for (const [short, long] of Object.values(WORK_TELLINGS)) expect(short.length, short).toBeLessThan(long.length);
    for (const x of lines) expect(x, x).not.toMatch(/[—⟦⟧]|undefined|\s{2}|^I'd like an?\b|^I worry about\b/);
  });

  it("gives people who say little the short ones, and talkers the long ones", () => {
    const { npc } = setup();
    const lines = ["No.", "Not today.", "I thought about it for a good long while.", "Well, I did think about it, and then I thought about it some more."];
    const as = (speech: "terse" | "conversational" | "measured") => { npc.npc!.persona = { ...npc.npc!.persona!, speech }; return suits(npc, lines); };
    expect(as("terse")).toEqual(lines.slice(0, 2));
    expect(as("conversational")).toEqual(lines.slice(2));
    expect(as("measured")).toEqual(lines);
  });

  it("holds somebody to the telling they gave", () => {
    const { npc, run, close } = setup();
    npc.attrs!.backstory = structuredClone(LOST);
    close(npc);
    const all = tellings(LOST.past[1]!), told = (t: string) => all.filter((x) => t.includes(x));
    const first = told(run("what happened to you?"));
    expect(first).toHaveLength(1);
    expect(told(run("what happened to you?"))).toEqual(first);
  });

  it("doesn't have three bus drivers say the same thing to one player", () => {
    const { npcs, run, close } = setup(3);
    const said = npcs.map((n) => { n.attrs!.backstory = structuredClone(LOST); close(n); const t = run("what happened to you?"); run("bye"); return tellings(LOST.past[1]!).find((x) => t.includes(x)); });
    expect(new Set(said).size).toBe(3);
  });
});

describe("saying something back", () => {
  it("offers kindness and the other thing after a loss, and only then", () => {
    const { me, npc, run, choices, pick, close } = setup();
    npc.attrs!.backstory = structuredClone(LOST);
    const rel = close(npc);
    run("what happened to you?");
    expect(choices().slice(0, 3).map((c) => [c.intent, c.tone])).toEqual([["react:grief:sorry", "kind"], ["react:grief:same", undefined], ["react:grief:harsh", "harsh"]]);
    const before = rel.opinion;
    pick("react:grief:sorry");
    expect(rel.opinion).toBeGreaterThan(before);
    expect(choices().some((c) => c.intent.startsWith("react:"))).toBe(false);
    run("what happened to you?");
    expect(choices().some((c) => c.intent.startsWith("react:"))).toBe(false);
    expect(me.attrs!.dialog).toBeTruthy();
  });

  it("costs something to be unkind", () => {
    const { npc, run, pick, close } = setup();
    npc.attrs!.backstory = structuredClone(LOST);
    const rel = close(npc);
    run("what happened to you?");
    const before = rel.opinion;
    pick("react:grief:harsh");
    expect(rel.opinion).toBeLessThan(before);
  });

  it("doesn't take a typed 'I'm sorry' about a loss for an apology", () => {
    const { npc, run, close } = setup();
    npc.attrs!.backstory = structuredClone(LOST);
    close(npc);
    run("what happened to you?");
    expect(run("say I'm sorry to hear that")).not.toMatch(/apolog/i);
  });
});

describe("where the talk has been", () => {
  it("is mentioned on the way out", () => {
    const { npc, run, close } = setup();
    npc.attrs!.backstory = structuredClone(LOST);
    close(npc);
    run("what happened to you?");
    expect(run("bye")).toMatch(/listening|tell people all that|glad I told you/);
  });

  it("gets a remark once, from a stranger asked thing after thing", () => {
    const { npcs, run, choices } = setup(6);
    for (const npc of npcs) {
      run(`talk #${npc.id}`);
      let said = "";
      for (let i = 0; i < 14; i++) {
        const n = choices().findIndex((c) => !c.asked && !/^(?:cmd|bring|react):/.test(c.intent));
        if (n < 0) break;
        said += run(String(n + 1));
      }
      expect(MANY.says.filter((x) => said.includes(x)).length).toBeLessThanOrEqual(1);
      run("bye");
    }
  });
});
