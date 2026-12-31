import { beforeAll, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { TALK_RULES } from "../src/engine/conversation";
import { FEARS, LOSSES, ORIGINS, RAIDER_ORIGINS, RAIDER_WANTS, WANTS, check, type CharacterDef, type DialogState } from "../src/engine/dialog";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { FACTIONS } from "../src/engine/factions";
import { plain } from "../src/engine/markup";
import { ensureMind } from "../src/engine/minds";
import { relationship } from "../src/engine/relationships";
import { CHARACTERS } from "../src/engine/characters";
import { onAssault } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { TALK_POOL, answer, code, fresh, momentPoints, ownPoints, repeatable, theirs, willTrade } from "../src/engine/talk";
import { FEAR_TALK, LOSS_TALK, MEMBER_TALK, ORIGIN_TALK, ROLE_TALK, SMALL_TALK, TRADE_TALK, WANT_TALK } from "../src/engine/talk-lives";
import { ASK_ABOUT, COOL, CORE_ASKS, FRIENDLY, MOMENTS, NOTICES, OPENERS } from "../src/engine/talk-moments";
import type { Entity } from "../src/engine/types";
import { getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 12 * HOUR;
beforeAll(() => setWorldLookup(getArea));

function setup(template = "survivor", count = 1, now = T0) {
  const s = new AreaState(getArea("fields")!, withConfig(), scripted([20]));
  initArea(s, now);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const me = newPlayer(s, "Ana", now);
  login(s, me.id, now);
  // Menu wording is keyed by identity; use stable identities so diversity checks are reproducible.
  const npcs = Array.from({ length: count }, (_, i) => s.spawn(template, { area: s.area.id }, now, { id: `talk-${template}-${i}` }));
  const raw = (line: string, at = now) => handle(s, me.id, line, { now: at, realNow: at }).messages.filter((m) => m.to !== "room" && m.to.includes(me.id)).map((m) => m.text).join("\n");
  const run = (line: string, at = now) => plain(raw(line, at));
  const choices = () => (me.attrs!.dialog as DialogState).choices!;
  const like = (npc: Entity, opinion: number) => {
    ensureMind(s, npc, now).relationships = { ...npc.npc!.mind!.relationships, [me.id]: { name: me.name, kind: "player", opinion, lastSeenAt: now, memories: [] } as never };
  };
  return { s, me, npc: npcs[0]!, npcs, raw, run, choices, like };
}

describe("what people have to say", () => {
  it("covers every history, and never leaves a question without a choice of answers", () => {
    expect(Object.keys(ORIGIN_TALK).sort()).toEqual([...ORIGINS, ...RAIDER_ORIGINS].sort());
    expect(Object.keys(LOSS_TALK).sort()).toEqual([...LOSSES].sort());
    expect(Object.keys(WANT_TALK).sort()).toEqual([...WANTS, ...RAIDER_WANTS].sort());
    expect(Object.keys(FEAR_TALK).sort()).toEqual([...FEARS].sort());
    expect(Object.keys(TRADE_TALK).filter((t) => !TEMPLATES[t])).toEqual([]);
    expect(Object.keys(MEMBER_TALK).filter((f) => !FACTIONS[f])).toEqual([]);
    for (const table of [TRADE_TALK, ROLE_TALK, MEMBER_TALK]) for (const [k, qas] of Object.entries(table)) for (const qa of qas) expect(qa.length, `${k}: ${qa[0]}`).toBeGreaterThanOrEqual(3);
  });

  it("has no two lines the same, or taken for each other", () => {
    const lines = [ORIGIN_TALK, LOSS_TALK, WANT_TALK, FEAR_TALK, TRADE_TALK, ROLE_TALK, MEMBER_TALK].flatMap((t) => Object.values(t).flat()).flatMap((qa) => qa.slice(1))
      .concat(SMALL_TALK.flatMap((x) => x.qa.slice(1)), [...MOMENTS, ...FRIENDLY, ...COOL].flatMap((x) => x.says), OPENERS.flatMap((x) => x.says), Object.values(NOTICES).flat());
    expect(lines.filter((x, i) => lines.indexOf(x) !== i)).toEqual([]);
    for (const x of lines) expect(x, x).not.toMatch(/[—"⟦⟧]|undefined/);
    for (const asks of [...Object.values(CORE_ASKS), ...ASK_ABOUT.map((x) => x[1])]) expect(asks.length).toBeGreaterThan(0);
  });

  it("doesn't have two people in a row say the same thing", () => {
    const { s, me, npcs } = setup("survivor", 5);
    const lines = ["a.", "b.", "c.", "d.", "e."];
    expect(new Set(npcs.map((n) => fresh(s, me, n, lines))).size).toBe(5);
    // All heard: the one from longest ago comes round.
    expect(lines).toContain(fresh(s, me, npcs[0], lines));
    expect((me.attrs!.heardLines as string).length).toBeLessThanOrEqual(3 * TALK_POOL.heard);
  });

  it("holds each of them to what they said about themselves", () => {
    const { s, me, npcs } = setup("survivor", 2);
    const bo = newPlayer(s, "Bo", T0);
    const lines = ["a.", "b.", "c."];
    const first = theirs(s, me, npcs[0]!, "x", lines);
    expect(theirs(s, me, npcs[1]!, "x", lines)).not.toBe(first);
    expect(theirs(s, bo, npcs[0]!, "x", lines)).toBe(first);
    expect(theirs(s, me, npcs[0]!, "x", lines)).toBe(first);
  });
});

describe("what you can ask", () => {
  it("differs between people of the same kind", () => {
    const { npcs, run, choices } = setup("survivor", 8);
    const lists = npcs.map((n) => { run(`talk #${n.id}`); const t = choices().map((c) => c.text); run("bye"); return t; });
    expect(new Set(lists.map((x) => x.join("|"))).size).toBe(8);
    expect(new Set(lists.flat()).size).toBeGreaterThanOrEqual(10);
    for (const x of lists) { expect(x.length).toBeGreaterThanOrEqual(3); expect(x.length).toBeLessThanOrEqual(TALK_RULES.maxOptions); }
  });

  it("ticks off what you've asked this person, and only this person", () => {
    const { npcs, run, raw, choices } = setup("survivor", 2);
    run(`talk #${npcs[0]!.id}`);
    const at = choices().findIndex((c) => c.intent === "who");
    const shown = raw(String(at + 1));
    expect(shown).toMatch(/⟦asked\|\d\) [^⟧]+ ✓⟧/);
    // What's new comes first.
    const ticks = choices().map((c) => !!c.asked);
    expect(ticks).toEqual([...ticks].sort());
    expect(ticks.filter(Boolean)).toHaveLength(1);
    run("bye");
    run(`talk #${npcs[0]!.id}`);
    expect(choices().find((c) => c.intent === "who")?.asked).toBe(true);
    run(`talk #${npcs[1]!.id}`);
    expect(choices().find((c) => c.intent === "who")?.asked).toBeUndefined();
  });

  it("can ask for the news again another day", () => {
    const { npc, run, choices } = setup();
    run(`talk #${npc.id}`);
    run("any news?");
    expect(choices().find((c) => c.intent === "news")?.asked).toBe(true);
    const later = T0 + TALK_POOL.renews + HOUR;
    run(`talk #${npc.id}`, later);
    expect(choices().find((c) => c.intent === "news")?.asked).toBeFalsy();
  });

  it("answers every question it offers, all the way down", () => {
    for (const template of ["survivor", "scavenger", "herbalist", "drifter"]) {
      const { npc, run, choices } = setup(template);
      run(`talk #${npc.id}`);
      for (let i = 0; i < 40; i++) {
        const n = choices().findIndex((c) => !c.asked && !/^(cmd|bring):/.test(c.intent));
        if (n < 0) break;
        const { text } = choices()[n]!;
        const t = run(String(n + 1));
        expect(t, text).toMatch(/: "[^"]{2,}/);
        expect(t, text).not.toMatch(/undefined|\{\w+\}/);
      }
    }
  });

  it("depends on how they feel about you", () => {
    const { s, me, npc, like } = setup();
    const ids = () => momentPoints(s, me, npc, T0).map((x) => x.intent);
    expect(ids().some((x) => x.startsWith("pt:friend:") || x === "pt:now:wrong")).toBe(false);
    like(npc, 60);
    expect(ids().filter((x) => x.startsWith("pt:friend:"))).toHaveLength(4);
    like(npc, -25);
    expect(ids()).toContain("pt:now:wrong");
    expect(ids().some((x) => x.startsWith("pt:friend:"))).toBe(false);
  });

  it("gets short with people it's gone off", () => {
    const { npc, run, choices, like } = setup();
    like(npc, -25);
    run(`talk #${npc.id}`);
    expect(choices().length).toBeLessThanOrEqual(TALK_RULES.freshCool);
    expect(choices().map((c) => c.intent)).toContain("pt:now:wrong");
  });

  it("lets you start again, once", () => {
    const { s, me, npc, like } = setup();
    like(npc, -15);
    const again = () => answer(s, me, npc, momentPoints(s, me, npc, T0).find((x) => x.intent === "pt:startover")!);
    again();
    const rel = relationship(npc, me)!;
    expect(rel.opinion).toBe(-15 + TALK_POOL.startOver);
    rel.talk = { times: 1, last: T0, told: [], asked: { "pt:startover": T0 } };
    again();
    expect(rel.opinion).toBe(-15 + TALK_POOL.startOver);
  });

  it("changes with the hour", () => {
    const at = (hour: number) => {
      const now = 1_000 * 24 * HOUR + hour * HOUR, { s, me, npc } = setup("survivor", 1, now);
      const found = new Set<string>();
      for (let i = 0; i < 60; i++) for (const x of momentPoints(s, me, { ...npc, id: `n${i}` }, now)) found.add(x.intent);
      return found;
    };
    const hours = Array.from({ length: 24 }, (_, h) => at(h));
    expect(hours.some((x) => x.has("pt:now:night"))).toBe(true);
    expect(hours.some((x) => x.has("pt:now:dusk"))).toBe(true);
    expect(hours.every((x) => x.has("pt:now:night"))).toBe(false);
  });

  it("leads on from what they've told you", () => {
    const { s, me, npc } = setup();
    const rel = () => (npc.npc!.mind!.relationships![me.id]!);
    ensureMind(s, npc, T0).relationships = { [me.id]: { name: "Ana", kind: "player", opinion: 0, lastSeenAt: T0, memories: [], talk: { times: 1, last: T0, told: [] } } as never };
    expect(ownPoints(npc, me).some((x) => x.intent.startsWith("pt:origin:"))).toBe(false);
    rel().talk!.told.push("story", "loss", "want", "fear");
    const ids = ownPoints(npc, me).map((x) => x.intent.split(":")[1]);
    for (const x of ["origin", "loss", "want", "fear"]) expect(ids).toContain(x);
  });

  it("takes a question typed in your own words", () => {
    const { npc, run, choices } = setup("scavenger");
    run(`talk #${npc.id}`);
    run("who are you?");
    const c = [...choices()].find((x) => /^(pt|ask):/.test(x.intent) && !x.asked)!;
    run(c.text.toLowerCase().replace(/[?.,']/g, ""));
    expect(choices().find((x) => x.intent === c.intent)?.asked ?? true).toBe(true);
    expect(relationship(npc, { id: Object.keys(npc.npc!.mind!.relationships!)[0]! } as Entity)!.talk!.asked).toHaveProperty(c.intent);
  });
});

describe("people with a written character", () => {
  const find = () => {
    for (const id of Object.keys(TEMPLATES)) {
      const x = setup(id);
      if (x.npc.npc?.temper === "aggressive") continue;
      x.run(`talk #${x.npc.id}`);
      const st = x.me.attrs?.dialog as DialogState | undefined;
      if (st?.options && st.options.length > 2) return { ...x, st };
    }
    throw new Error("nobody");
  };

  it("keeps its own dialogue without filling the menu with generic personal or weather questions", () => {
    const { run, me, npc } = setup("mara");
    run(`talk #${npc.id}`);
    const dialog = me.attrs!.dialog as DialogState;
    expect(dialog.options!.length).toBeGreaterThan(0);
    expect((dialog.extras ?? []).some(x => x.intent.startsWith("personal:") || x.intent.startsWith("pt:now:") || x.intent.startsWith("pt:friend:"))).toBe(false);
  });

  it("remember a reply by its words, not its number", () => {
    const { me, run, raw, npc, st } = find();
    me.attrs!.picked = { [st.char]: [] };
    run("1");
    const picked = (me.attrs!.picked as Record<string, string[]>)[st.char]!;
    if (picked.length) expect(picked[0]).toMatch(/^[0-9a-z]{3}$/);
    expect(code("x")).toHaveLength(3);
    expect(raw(`talk #${npc.id}`)).toMatch(/⟦(opt|asked)\|1\)/);
  });

  it("can have options for the hour, and for how things are between you", () => {
    const { s, me, npc, like } = setup();
    const c = { id: "x" } as CharacterDef;
    expect(check(s, me, c, npc, { now: "night" })).toBe(!check(s, me, c, npc, { now: "!night" }));
    expect(check(s, me, c, npc, { feels: "friendly" })).toBe(false);
    like(npc, 60);
    expect(check(s, me, c, npc, { feels: "friendly" })).toBe(true);
    like(npc, -30);
    expect(check(s, me, c, npc, { feels: "cool" })).toBe(true);
  });
});

describe("things you'd say more than once", () => {
  it("are never ticked with anybody", () => {
    for (const x of ["Thanks.", "Goodbye.", "I'm sorry.", "I'll do it.", "Back to business.", "Let's trade.", "About that job...", "Not today."]) expect(repeatable(x), x).toBe(true);
    for (const x of ["Who are you?", "Thinking of leaving?", "How did you get here?", "You're up late.", "Tell me about the submarine."]) expect(repeatable(x), x).toBe(false);
    const { npc, run, raw, choices, like } = setup();
    like(npc, -40);
    run(`talk #${npc.id}`);
    const sorry = () => choices().findIndex((c) => c.intent === "sorry");
    if (sorry() >= 0) {
      raw(String(sorry() + 1));
      expect(choices()[sorry()]?.asked).toBeFalsy();
    }
  });

  it("keeps manners available but retires an exhausted question from the main menu", () => {
    const c = Object.values(CHARACTERS).find((x) => x.appliesTo.templates?.includes("pdx_steward"))!;
    const { npc, me, run, raw } = setup("pdx_steward");
    run(`talk #${npc.id}`);
    const at = () => me.attrs!.dialog as DialogState;
    const i = at().options!.findIndex((o) => c.nodes.hello!.options[o]!.to?.startsWith("chat"));
    const text = c.nodes.hello!.options[at().options![i]!]!.text;
    // They answer, and the questions come straight back, without a "Thanks." to press first.
    const said = raw(String(i + 1));
    expect(said).not.toContain(") Thanks.");
    expect(at().node).toBe(c.start);
    expect(said.slice(said.indexOf("1) "))).not.toContain(text);
    expect(at().options!.map(o => c.nodes.hello!.options[o]!.text)).not.toContain(text);
  });
});

describe("trading, in conversation", () => {
  const TRADE = /(\d+)\) (?:Let's trade\.|Want to trade\?|What have you got to trade\?|Can we trade\?)/;

  it("is offered by everyone who trades, written characters included, and opens the trade", () => {
    for (const [id, t] of Object.entries(TEMPLATES)) {
      if (t.npc?.role !== "trader" || !Array.isArray(t.attrs?.sells)) continue;
      const { npc, me, run, raw } = setup(id);
      const n = TRADE.exec(run(`talk #${npc.id}`))?.[1];
      expect(n, id).toBeDefined();
      expect(run(n!), id).toContain("You open a trade with");
      expect((me.attrs!.cart as { npc: string }).npc).toBe(npc.id);
      run("trade close");
      expect(raw(`talk #${npc.id}`), id).toMatch(new RegExp(`⟦opt\\|${TRADE.source}`));
    }
  });

  it("goes to the one you're talking to, when there are two", () => {
    const { npcs, me, run } = setup("scavenger", 2);
    for (const npc of npcs) {
      run(TRADE.exec(run(`talk #${npc.id}`))![1]!);
      expect((me.attrs!.cart as { npc: string }).npc).toBe(npc.id);
      run("trade close");
    }
  });

  it("isn't offered by people who don't trade, or won't with you", () => {
    const other = setup("survivor");
    (other.npc.attrs ??= {}).personalTrade = false;
    expect(other.run(`talk #${other.npc.id}`)).not.toMatch(TRADE);
    const { s, me, npc, run } = setup("scavenger");
    expect(willTrade(npc, me, T0)).toBe(true);
    s.area = { ...s.area, tags: [...(s.area.tags ?? []), "lit"] }; // The victim sees who attacked.
    onAssault(s, npc, me, T0);
    expect(willTrade(npc, me, T0)).toBe(false);
    expect(run(`talk #${npc.id}`)).not.toMatch(TRADE);
    expect(run(`trade #${npc.id}`)).not.toContain("You open a trade");
  });

  it("can be asked for in words", () => {
    const { npc, run } = setup("pdx_smith");
    run(`talk #${npc.id}`);
    expect(run("what are you selling?")).toContain("You open a trade with");
  });
});
