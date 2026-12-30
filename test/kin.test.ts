import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { CHARACTERS } from "../src/engine/characters";
import { TEMPLATES } from "../src/engine/content";
import { arrive, handle, initArea, login, newPlayer, tick, welcome } from "../src/engine/engine";
import { KIN, kinApproach, kinHears, mattersOf, temperOf, type Matter } from "../src/engine/kin";
import * as WORDS from "../src/engine/kin-words";
import { plain } from "../src/engine/markup";
import { dealsWith } from "../src/engine/deals";
import { kill, knockOut } from "../src/engine/combat";
import { deedsOf } from "../src/engine/reputation";
import { onAssault, opinionOf, relationship } from "../src/engine/relationships";
import { PRONOUNS } from "../src/engine/pronouns";
import { scripted, mulberry32, type Rng } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import "../src/world/world";
import type { DialogState } from "../src/engine/dialog";
import type { AreaDef, Entity, Outcome } from "../src/engine/types";

const NOW = 1000 * HOUR;
const road: AreaDef = { id: "road", name: "Ferry Road", desc: "A road.", outdoor: true, region: "r", zone: "z", tags: ["lit"], exits: [{ dir: "north", to: "yard" }] };
const text = (o: Outcome) => o.messages.map((m) => plain(m.text)).join("\n");

beforeEach(() => { KIN.chance = KIN.minor = 1; KIN.match = 1; KIN.roughFeud = 0; KIN.caught = 0; KIN.feudChance = 1; });
afterEach(() => { KIN.chance = KIN.minor = 0; KIN.match = 0.5; KIN.roughFeud = 0.4; KIN.caught = 0.35; KIN.feudChance = 0.4; });

function setup(rng: Rng = mulberry32(5), def: Partial<AreaDef> = {}) {
  const s = new AreaState({ ...structuredClone(road), ...def }, withConfig(), rng);
  initArea(s, NOW);
  const p = newPlayer(s, "Ash", NOW);
  login(s, p.id, NOW);
  p.stats!.hp = p.stats!.maxHp = 1000;
  p.player!.xp = 1000;
  s.give(p, "dollars", NOW, 500);
  let at = NOW, real = 1_000_000;
  const wait = (ms: number) => { at += ms; real += ms / 4; s.now = at; };
  const run = (cmd: string) => { wait(20_000); return handle(s, p.id, cmd, { now: at, realNow: real }); };
  const turn = () => { wait(20_000); return tick(s, at, real); };
  /** Somebody of a given temper, awake and with nothing in their past that says they're alone. */
  const someone = (template = "survivor", temper: WORDS.Temper = "soft") => {
    const e = s.spawn(template, { area: s.area.id }, at);
    e.npc!.personality = { ...e.npc!.personality, bravery: temper === "fierce" ? 0.9 : 0.1, aggression: temper === "fierce" ? 0.9 : 0.1 };
    if (temper === "cold") { e.npc!.moralCode = "honorable"; e.npc!.personality.bravery = 0.6; }
    e.attrs = { ...e.attrs, backstory: { summary: "x", past: ["Was a nurse before the Collapse.", "Lost their home to the spring floods."], wants: ["to be left alone"], fears: ["dogs"] } };
    return e;
  };
  /** Somebody this happened to, now gone, and long enough ago that people have heard. */
  const done = (act: Matter["act"], how = {}, template = "survivor") => {
    const v = s.spawn(template, { area: s.area.id }, at);
    kinHears(s, p, v, act, at, how);
    s.remove(v.id);
    wait(3 * HOUR);
    return mattersOf(p)[0]!;
  };
  const choices = () => (p.attrs?.dialog as DialogState | undefined)?.choices ?? [];
  const pick = (key: string) => {
    const i = choices().findIndex((c) => c.intent.endsWith(`:${key}`));
    if (i < 0) throw new Error(`no ${key} in ${choices().map((c) => c.intent).join(", ")}`);
    return run(String(i + 1));
  };
  return { s, p, wait, run, turn, someone, done, choices, pick, now: () => at, real: () => real };
}

describe("a family comes to ask", () => {
  it("somebody walks up about a death, once word has reached them, and not before", () => {
    const { s, p, someone, done, choices, now, real } = setup();
    const v = s.spawn("survivor", { area: s.area.id }, NOW);
    kinHears(s, p, v, "killed", NOW);
    s.remove(v.id);
    const kin = someone();
    expect(kinApproach(s, p, NOW + 10 * MINUTE).messages).toHaveLength(0);
    done("killed");
    const o = welcome(s, p.id, now(), real());
    expect(mattersOf(p)[0]).toMatchObject({ state: "told", kinId: kin.id });
    expect(text(o)).toContain(mattersOf(p)[0]!.rel);
    expect(choices().map((c) => c.intent.split(":")[2])).toEqual(["defend", "sorry", "pay", "dismiss"]);
    expect(text(o)).not.toMatch(/[{}]/);
    expect(p.player!.journal!.some((n) => n.kind === "news" && /family/.test(n.text))).toBe(true);
  });

  it("is what they talk about first, whoever starts the conversation", () => {
    const { run, someone, done, p } = setup();
    const kin = someone();
    done("hurt");
    run(`talk #${kin.id}`);
    expect(mattersOf(p)[0]!.state).toBe("told");
  });

  it("a gentle person takes an apology, a fierce one doesn't", () => {
    for (const temper of ["soft", "fierce"] as const) {
      const { run, someone, done, p, pick, choices } = setup(scripted([1]));
      const kin = someone("survivor", temper);
      expect(temperOf(kin)).toBe(temper);
      const m = done("killed");
      run(`talk #${kin.id}`);
      pick("sorry");
      expect(m.state).toBe(temper === "soft" ? "done" : "told");
      if (temper === "fierce") expect(choices().some((c) => c.intent.endsWith(":sorry"))).toBe(false);
    }
  });

  it("the truth is easier to believe than a lie", () => {
    const tried = (started: boolean) => {
      const { run, someone, done, p, pick } = setup(scripted([10]));
      const kin = someone();
      const m = done("killed", { started });
      run(`talk #${kin.id}`);
      pick("defend");
      return { state: m.state, lied: m.lied, p };
    };
    expect(tried(true)).toMatchObject({ state: "done", lied: undefined });
    expect(tried(false)).toMatchObject({ state: "told" });
  });

  it("a lie that comes out is worse than the truth", () => {
    KIN.caught = 1;
    const { run, someone, done, p, pick, wait, now, s, choices } = setup(scripted([20]));
    const kin = someone();
    const m = done("killed", { started: false });
    run(`talk #${kin.id}`);
    pick("defend");
    expect(m).toMatchObject({ state: "done", lied: "defend" });
    const before = opinionOf(kin, p, now());
    wait(KIN.caughtAfter + HOUR);
    run(`talk #${kin.id}`);
    expect(m.state).toBe("told");
    expect(opinionOf(kin, p, now())).toBeLessThan(before);
    expect(choices().some((c) => c.intent.endsWith(":defend"))).toBe(false);
    expect(s.here()).toContain(kin);
  });

  it("amends can be paid now, or within the week", () => {
    const { s, run, someone, done, p, pick } = setup();
    const kin = someone("survivor", "fierce");
    const m = done("killed");
    run(`talk #${kin.id}`);
    const had = s.countOf(p.id, "dollars");
    pick("pay");
    expect(had - s.countOf(p.id, "dollars")).toBe(60);
    expect(m.state).toBe("done");
    expect(deedsOf(p).some((d) => /^made things right with the family of/.test(d.text))).toBe(true);
  });

  it("owing it is a debt, and paying it off closes the matter", () => {
    const { s, run, someone, done, p, pick } = setup();
    const kin = someone("survivor", "cold");
    s.consume(p.id, "dollars", s.countOf(p.id, "dollars"));
    const m = done("killed");
    run(`talk #${kin.id}`);
    pick("owe");
    expect(m.state).toBe("owes");
    expect(dealsWith(kin, p)[0]).toMatchObject({ kind: "debt", qty: 60, amends: m.id });
    s.give(p, "dollars", NOW, 100);
    const o = run(`give 60 dollars to #${kin.id}`);
    expect(m.state).toBe("done");
    expect(WORDS.PAID_LATE.some((l) => text(o).includes(l))).toBe(true);
  });

  it("nobody knows about an unseen killing, so they only ask", () => {
    const { run, someone, done, p, pick, now } = setup();
    const kin = someone();
    const m = done("killed", { unseen: true });
    expect(text(run(`talk #${kin.id}`))).not.toContain(m.rel); // Not with the body lying there.
    m.area = "yard";
    const o = run(`talk #${kin.id}`);
    expect(o.messages.map((x) => plain(x.text)).join(" ").match(/: "([^"]*)"/)![1]).not.toMatch(/killed|you did/i);
    expect(opinionOf(kin, p, now())).toBeGreaterThanOrEqual(0);
    pick("confess");
    expect(m.unseen).toBeUndefined();
    expect(opinionOf(kin, p, now())).toBeLessThan(0);
  });

  it("typing an answer works as well as picking one", () => {
    const { run, someone, done } = setup();
    const kin = someone();
    const m = done("hurt");
    run(`talk #${kin.id}`);
    run("I'm sorry, I shouldn't have");
    expect(m.state).toBe("done");
  });

  it("people with names have the families they've always had", () => {
    const { s, p, wait, run } = setup();
    const ruth = CHARACTERS.hl_ruth!;
    const tom = s.spawn("old_tom", { area: s.area.id }, NOW);
    kinHears(s, p, tom, "patched", NOW);
    expect(mattersOf(p)).toContainEqual(expect.objectContaining({ victim: "old_tom", kin: ruth.id, rel: "father" }));
    wait(3 * HOUR);
    const e = s.spawn("hl_ruth", { area: s.area.id }, NOW);
    expect(text(run(`talk #${e.id}`))).toMatch(/father/);
  });
});

describe("afterwards", () => {
  it("somebody whose family you killed doesn't greet you like a friend", () => {
    const { s, p, someone, done, wait, pick, now, real } = setup();
    done("killed");
    const kin = someone();
    welcome(s, p.id, now(), real());
    pick("sorry");
    delete p.attrs!.dialog;
    relationship(kin, p)!.opinion = 90;
    wait(26 * HOUR);
    const said = text(welcome(s, p.id, now(), real())).split("\n").filter((l) => l.includes(plain(kin.name)) || /^(A|The) /.test(l)).join("\n");
    expect(WORDS.GRIEF_RETURN.some((l) => said.includes(l.replace("{npc} ", "").split(",")[0]!.replace(/\.$/, "")))).toBe(true);
  });
});

describe("secrets", () => {
  it("Mara isn't told about Jonah by accident", () => {
    const { s, p } = setup();
    const jonah = s.spawn("hl_jonah", { area: s.area.id }, NOW);
    kinHears(s, p, jonah, "patched", NOW);
    expect(mattersOf(p).some((m) => m.kin === "mara")).toBe(false);
    p.attrs!.flags = ["hl_jonah_home"];
    p.player!.kin = [];
    kinHears(s, p, jonah, "patched", NOW);
    expect(mattersOf(p).some((m) => m.kin === "mara" && m.rel === "brother")).toBe(true);
  });
});

describe("revenge", () => {
  function hunted(rng?: Rng) {
    const x = setup(rng);
    const kin = x.someone("survivor", "fierce");
    kin.npc!.temper = "passive";
    const m = x.done("killed");
    x.run(`talk #${kin.id}`);
    x.pick("dismiss");
    expect(m.state).toBe("feud");
    x.wait(KIN.feudAfter + HOUR);
    const o = arrive(x.s, x.p.id, x.now());
    const who = x.s.here().find((e) => e.attrs?.kin === m.id)!;
    return { ...x, m, o, who };
  }
  it("turn a proud family away and another of them finds you, and speaks first", () => {
    const { o, who, choices, p } = hunted();
    expect(who).toBeDefined();
    expect(who.attrs?.target).toBeUndefined();
    expect(choices().some((c) => c.intent.endsWith(":fight"))).toBe(true);
    expect(text(o)).not.toMatch(/[{}]/);
    expect(p.attrs?.dialog).toBeDefined();
  });
  it("left without an answer, they attack", () => {
    const { who, turn, wait, p } = hunted();
    turn();
    expect(who.attrs?.target).toBeUndefined();
    wait(KIN.patience);
    turn();
    expect(who.attrs?.target).toBe(p.id);
  });
  it("money sends them home", () => {
    const { s, who, pick, m } = hunted();
    pick("pay");
    expect(s.get(who.id)).toBeUndefined();
    expect(m.state).toBe("done");
  });
  it("beaten and let live, they call it finished", () => {
    const { s, who, pick, m, p, wait, turn, now } = hunted();
    pick("fight");
    expect(who.attrs?.target).toBe(p.id);
    const out = knockOut(s, who, now(), p);
    expect(out.events[0]!.type).toBe("knockout");
    // As the engine does after any command.
    who.attrs!.downedBy = { p: p.id, at: now() };
    delete who.attrs!.leavesAt;
    wait(3 * HOUR);
    turn();
    expect(m.state).toBe("done");
    expect(s.get(who.id)).toBeUndefined();
  });
  it("kill them and there's one more, and then nobody", () => {
    const { s, who, m, p, now } = hunted();
    kill(s, who, now(), p);
    expect(m.state).toBe("feud");
    m.hunted = KIN.hunters;
    const next = s.spawn("avenger", { area: s.area.id }, now());
    next.attrs = { ...next.attrs, kin: m.id };
    kill(s, next, now(), p);
    expect(m.state).toBe("done");
  });
});

describe("gratitude", () => {
  it("a family thanks you, and owes you for it", () => {
    const { run, someone, done, pick, p, now } = setup();
    const kin = someone();
    const m = done("patched");
    run(`talk #${kin.id}`);
    expect(opinionOf(kin, p, now())).toBeGreaterThanOrEqual(KIN.thanked);
    pick("welcome");
    expect(m.state).toBe("done");
    expect(dealsWith(kin, p)[0]).toMatchObject({ kind: "favour" });
  });
  it("somebody you save from a raider thanks you and will stand by you", () => {
    const { s, p, run, someone, now } = setup(scripted([19]));
    const w = someone();
    const raider = s.spawn("raider", { area: s.area.id }, NOW);
    onAssault(s, w, raider, now());
    delete w.attrs!.target;
    raider.stats!.hp = 1;
    raider.attrs!.target = p.id;
    s.give(p, "knife", NOW);
    let all = "";
    for (let i = 0; i < 12 && !raider.conditions?.unconsciousUntil && s.get(raider.id); i++) all += text(run(`attack #${raider.id}`));
    expect(relationship(w, p)?.owed?.[0]?.what).toBe("saved");
    expect(opinionOf(w, p, now())).toBeGreaterThanOrEqual(20);
    expect(deedsOf(p).some((d) => /^saved /.test(d.text))).toBe(true);
    expect(all).not.toMatch(/[{}]/);
  });
  it("somebody who came at you and was let live leaves you alone", () => {
    KIN.mercy.ruthless = KIN.mercy.other = 1;
    const { s, p, wait, turn, now } = setup(scripted([19]));
    const raider = s.spawn("raider", { area: s.area.id }, NOW);
    raider.attrs!.target = p.id;
    onAssault(s, raider, p, now());
    knockOut(s, raider, now(), p);
    raider.attrs!.downedBy = { p: p.id, at: now() };
    wait(3 * HOUR);
    turn();
    expect(relationship(raider, p)!.truceUntil).toBeGreaterThan(now());
    for (let i = 0; i < 5; i++) turn();
    expect(raider.attrs?.target).toBeUndefined();
    KIN.mercy.ruthless = 0.55; KIN.mercy.other = 0.85;
  });
});

describe("the words", () => {
  it("read properly whatever the pronouns", () => {
    // "they was", "he were": a verb that agrees needs {was} or {v:is|are}.
    const lines: string[] = [];
    const walk = (x: unknown): void => { if (typeof x === "string") lines.push(x); else if (x && typeof x === "object") Object.values(x).forEach(walk); };
    walk(Object.values(WORDS));
    expect(lines.length).toBeGreaterThan(150);
    for (const l of lines) expect(l, l).not.toMatch(/\{he\}(?:'s)? (?:is|was|has|says|does|doesn't|wants|goes|isn't|wasn't)\b|\{he\}'s\b/i);
    expect(PRONOUNS["they/them"]!.plural).toBe(true);
  });
  it("ties point at real people", () => {
    for (const c of Object.values(CHARACTERS)) for (const t of c.backstory.ties ?? []) {
      if (t.id) expect(CHARACTERS[t.id], `${c.id} -> ${t.id}`).toBeDefined();
      if (t.kin) expect(t.id, `${c.id}: ${t.who}`).toBeDefined();
    }
    expect(TEMPLATES.avenger).toBeDefined();
  });
});
