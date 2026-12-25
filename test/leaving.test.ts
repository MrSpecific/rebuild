import { beforeAll, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import type { DialogState } from "../src/engine/dialog";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { LEAVING, inSpeech, setOff, stillLeaving } from "../src/engine/leaving";
import { plain } from "../src/engine/markup";
import { ensureMind, exitsFor, fleeThreat, moveNpc, setGoal, think } from "../src/engine/minds";
import { relationship } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState, type Out } from "../src/engine/state";
import type { Entity, Outcome } from "../src/engine/types";
import { getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 12 * HOUR;
beforeAll(() => setWorldLookup(getArea));

function setup(template = "survivor") {
  const s = new AreaState(getArea("fields")!, withConfig(), scripted([20]));
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const join = (name: string) => { const p = newPlayer(s, name, T0); login(s, p.id, T0); return p; };
  const me = join("Ana");
  const npc = s.spawn(template, { area: s.area.id }, T0);
  ensureMind(s, npc, T0);
  const text = (o: Out | Outcome, p = me) => o.messages.filter((m) => m.to === "room" ? !m.except?.includes(p.id) : m.to.includes(p.id)).map((m) => plain(m.text)).join("\n");
  const act = (line: string, now: number, p = me) => handle(s, p.id, line, { now, realNow: now });
  const exit = exitsFor(s, npc).find((x) => !["up", "down", "in", "out"].includes(x.dir))!;
  const off = (now: number) => { s.now = now; return setOff(s, npc, exit, now, "wanders"); };
  const dialog = (p = me) => p.attrs?.dialog as DialogState | undefined;
  const pick = (intent: string, now: number, p = me) => act(String(dialog(p)!.choices!.findIndex((c) => c.intent === intent) + 1), now, p);
  const went = (o: Out | Outcome, e: Entity = npc) => o.transfers.some((x) => x.entity === e.id);
  const like = (opinion: number) => { relationship(npc, me)!.opinion = opinion; };
  /** Talking for long enough that it's fair to make their excuses. */
  const T = T0 + LEAVING.settle + MINUTE;
  const talk = () => { act(`talk #${npc.id}`, T0); };
  return { s, me, npc, join, text, act, exit, off, dialog, pick, went, like, talk, T };
}

describe("leaving a conversation", () => {
  it("says where they're headed, and waits for an answer", () => {
    const { talk, off, went, text, dialog, exit, T } = setup();
    talk();
    const o = off(T), t = text(o);
    expect(went(o)).toBe(false);
    expect(t).toContain(getArea(exit.to)!.name.replace(/^The /, ""));
    expect(t).toMatch(/: "[^"]+"\n +1\) /);
    expect(t).toContain("0) Goodbye.");
    expect(dialog()!.choices!.map((c) => c.intent)).toEqual(["leave:bye", "leave:wait", "leave:along", "leave:rude"]);
  });

  it.each(["0", "bye", "leave:bye", "leave:rude", "get lost"])("goes once you've answered: %s", (answer) => {
    const { talk, off, pick, act, went, text, dialog, exit, npc, me, like, T } = setup();
    talk(); like(0); off(T);
    const o = answer.startsWith("leave:") ? pick(answer, T + MINUTE) : act(answer, T + MINUTE);
    expect(went(o)).toBe(true);
    expect(text(o)).toMatch(new RegExp(`: "[^"]+"\\n.* heads ${exit.dir}\\.`));
    expect(dialog()).toBeUndefined();
    expect(npc.npc!.mind!.leaving).toBeUndefined();
    expect(relationship(npc, me)!.opinion).toBe(/rude|lost/.test(answer) ? -LEAVING.rude : 0);
  });

  it("can be talked into staying a little longer, once", () => {
    const { talk, off, pick, went, dialog, T } = setup();
    talk(); off(T);
    const o = pick("leave:wait", T + MINUTE);
    expect(went(o)).toBe(false);
    expect(dialog()!.choices!.some((c) => c.intent.startsWith("leave:"))).toBe(false);
    expect(off(T + 2 * MINUTE).messages).toEqual([]);
    dialog()!.at = T + MINUTE + LEAVING.extra;
    off(T + 2 * MINUTE + LEAVING.extra);
    expect(dialog()!.choices!.map((c) => c.intent)).not.toContain("leave:wait");
    expect(dialog()!.choices!.map((c) => c.intent)).toContain("leave:rude");
  });

  it("answers a question asked instead of a goodbye", () => {
    const { talk, off, act, went, text, dialog, npc, T } = setup();
    talk(); off(T);
    const o = act("who are you?", T + MINUTE);
    expect(went(o)).toBe(false);
    expect(text(o)).toMatch(/: "[^"]+"/);
    expect(npc.npc!.mind!.leaving).toBeUndefined();
    expect(dialog()!.choices!.length).toBeGreaterThan(0);
  });

  it("takes you along if you ask", () => {
    const { s, me, npc, talk, off, pick, went, T } = setup();
    talk(); off(T);
    pick("leave:along", T + MINUTE);
    expect(me.player!.followingNpc).toBe(npc.id);
    const o = stillLeaving(s, npc, T + MINUTE)!;
    expect(went(o)).toBe(true);
    expect(went(o, me)).toBe(true);
  });

  it("doesn't wait forever", () => {
    const { s, npc, talk, off, went, text, dialog, T } = setup();
    talk(); off(T);
    expect(went(stillLeaving(s, npc, T + MINUTE)!)).toBe(false);
    const o = stillLeaving(s, npc, T + LEAVING.grace)!;
    expect(went(o)).toBe(true);
    expect(text(o)).toMatch(/: "[^"]+"\n.* heads /);
    expect(dialog()).toBeUndefined();
  });

  it("isn't done the moment you say hello, or for someone who stopped listening", () => {
    const { talk, off, went, T } = setup();
    talk();
    expect(off(T0 + MINUTE)).toMatchObject({ messages: [], transfers: [] });
    expect(went(off(T0 + LEAVING.stale + MINUTE))).toBe(true);
    void T;
  });

  it("doesn't happen while you're trading", () => {
    const { off, talk, pick, act, went, T } = setup("scavenger");
    talk();
    act("what are you selling?", T0);
    void pick;
    expect(off(T0 + 2 * MINUTE)).toMatchObject({ messages: [], transfers: [] });
    expect(went(off(T + LEAVING.stale))).toBe(true);
  });

  it("calls places what people would call them", () => {
    expect(inSpeech("Foot of the Water Tower")).toBe("the Foot of the Water Tower");
    expect(inSpeech("Farm & Feed Store")).toBe("the Farm & Feed Store");
    expect(inSpeech("The Last Drop")).toBe("the Last Drop");
    expect(inSpeech("Main Street")).toBe("Main Street");
    expect(inSpeech("Powell's")).toBe("Powell's");
  });

  it("isn't done for people who aren't talking to them", () => {
    const { off, went, T } = setup();
    expect(went(off(T))).toBe(true);
  });

  it("waits for everyone to say goodbye", () => {
    const { npc, join, act, talk, off, pick, went, T } = setup();
    const bo = join("Bo");
    talk(); act(`talk #${npc.id}`, T0, bo); off(T);
    expect(went(pick("leave:bye", T + MINUTE))).toBe(false);
    expect(went(pick("leave:rude", T + MINUTE, bo))).toBe(true);
  });

  it("offers less to someone they've gone off", () => {
    const { s, npc, me, like, talk, exit, dialog, T } = setup();
    talk(); like(-15);
    s.rng.next = () => 0.9;
    s.now = T;
    setOff(s, npc, exit, T, "wanders");
    expect(dialog()!.choices!.map((c) => c.intent)).toEqual(["leave:bye", "leave:rude"]);
    void me;
  });

  it("works for people with a written character, who pick up where they were", () => {
    const { talk, off, pick, text, dialog, went, T } = setup("pdx_steward");
    talk();
    off(T);
    expect(dialog()!.choices).toBeDefined();
    const o = pick("leave:wait", T + MINUTE);
    expect(went(o)).toBe(false);
    expect(dialog()).toMatchObject({ char: "pdx_steward" });
    expect(text(o)).toMatch(/\n +1\) /);
  });

  it("happens when they decide for themselves to move on", () => {
    const { s, npc, talk, dialog, went, T } = setup();
    talk();
    npc.npc!.roams = true;
    npc.npc!.mind!.movedAt = T0 - 5 * HOUR;
    setGoal(s, npc, "wander", T, { hours: 5 });
    s.now = T;
    const o = think(s, npc, T, T + HOUR);
    expect(went(o)).toBe(false);
    expect(npc.npc!.mind!.leaving).toBeDefined();
    expect(dialog()!.choices![0]!.intent).toBe("leave:bye");
  });

  it("is skipped when they're running for it, and the conversation is over", () => {
    const { s, npc, talk, off, went, dialog, exit, T } = setup();
    talk(); off(T);
    const o = fleeThreat(s, npc, T, T);
    expect(went(o)).toBe(true);
    expect(dialog()).toBeUndefined();
    expect(npc.npc!.mind!.leaving).toBeUndefined();
    void exit; void moveNpc;
  });
});
