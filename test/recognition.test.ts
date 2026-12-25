import { describe, expect, it, vi } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { newPlayer } from "../src/engine/engine";
import { greetArrival } from "../src/engine/gossip";
import { HOSTILE_RETURN_LINES, NAMED_RETURN_LINES, recognitionLines, renderRecognition, RETURN_LINES, RETURN_PLACES, THEFT_RETURN_LINES } from "../src/engine/recognition";
import { relationship, remember } from "../src/engine/relationships";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { VOICES } from "../src/engine/voices";
import { getArea } from "../src/world/world";

const T0 = 1012 * HOUR;
function setup(template = "survivor", opinion = 40, area = RETURN_PLACES[template] ?? "fields") {
  const s = new AreaState(getArea(area)!, withConfig(), mulberry32(12));
  s.now = T0;
  const p = newPlayer(s, "Ana", T0);
  const npc = s.spawn(template, { area }, T0);
  const rel = remember(s, npc, p, T0, "conversation", "talked", 0);
  rel.opinion = opinion;
  const greet = (now = T0 + 2 * HOUR) => greetArrival(s, p, now).messages.map(m => m.text);
  return { s, p, npc, rel, greet };
}

describe("recognizing a returning player", () => {
  it("has distinct friendly, familiar, and cool lines for every voice and named resident", () => {
    expect(Object.keys(RETURN_LINES).sort()).toEqual(Object.keys(VOICES).sort());
    for (const table of [RETURN_LINES, NAMED_RETURN_LINES]) for (const [id, pool] of Object.entries(table)) {
      for (const mood of ["friendly", "known", "cool"] as const) {
        expect(pool[mood].length, `${id}/${mood}`).toBeGreaterThanOrEqual(2);
        expect(new Set(pool[mood]).size).toBe(pool[mood].length);
      }
      expect(pool.friendly.some(line => pool.cool.includes(line)), id).toBe(false);
    }
  });

  it("varies repeated returns and preserves the recent choices after saving", () => {
    const { s, p, npc, greet } = setup();
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) seen.push(greet(T0 + (i + 2) * HOUR)[0]!);
    expect(new Set(seen).size).toBe(4);
    const savedPlayer = structuredClone(p), savedNpc = structuredClone(npc);
    s.add(savedPlayer); s.add(savedNpc);
    const next = greetArrival(s, savedPlayer, T0 + 6 * HOUR).messages[0]!.text;
    expect(next).not.toBe(seen.at(-1));
    expect(next).not.toMatch(/\{(?:npc|name)\}/);
  });

  it("uses named residents' work-specific lines only at their own locations", () => {
    for (const id of Object.keys(NAMED_RETURN_LINES)) {
      const { npc, p, greet } = setup(id);
      const options = NAMED_RETURN_LINES[id]!.friendly.map(line => renderRecognition(line, npc, p));
      expect(options, id).toContain(greet()[0]);
      npc.loc = { area: "fields" };
      expect(recognitionLines(npc, "friendly"), id).not.toBe(NAMED_RETURN_LINES[id]!.friendly);
    }
  });

  it("keeps unfriendly and theft reactions separate from warm greetings", () => {
    for (const [opinion, mood] of [[0, "known"], [-10, "cool"]] as const) {
      const { npc, p, greet } = setup("survivor", opinion);
      expect(recognitionLines(npc, mood).map(line => renderRecognition(line, npc, p))).toContain(greet()[0]);
    }
    const hostile = setup("survivor", -50);
    expect(HOSTILE_RETURN_LINES.map(line => renderRecognition(line, hostile.npc, hostile.p))).toContain(hostile.greet()[0]);
    const theft = setup("survivor", -50);
    theft.rel.stole = { at: T0, worth: 10 };
    expect(THEFT_RETURN_LINES.map(line => renderRecognition(line, theft.npc, theft.p))).toContain(theft.greet()[0]);
  });

  it("keeps the existing cooldown and limits an arrival to two familiar greetings", () => {
    const { s, p, greet } = setup();
    expect(greet()).toHaveLength(1);
    expect(greet(T0 + 2 * HOUR + 44 * MINUTE)).toEqual([]);
    expect(greet(T0 + 2 * HOUR + 45 * MINUTE)).toHaveLength(1);
    for (let i = 0; i < 3; i++) {
      const npc = s.spawn("survivor", { area: s.area.id }, T0);
      remember(s, npc, p, T0, "conversation", "talked", 40);
    }
    expect(greet(T0 + 4 * HOUR)).toHaveLength(2);
  });

  it("does not mistake hearsay for having met, or greet while asleep or unable to see the player", () => {
    const { p, npc, rel, greet, s } = setup();
    rel.memories = [{ at: T0, kind: "heard", text: "heard about Ana", delta: 0 }];
    expect(greet()).toEqual([]);
    rel.memories[0]!.kind = "conversation";
    npc.conditions = { resting: "sleep" };
    expect(greet()).toEqual([]);
    npc.conditions = {};
    p.concealment = { mode: "hiding", area: s.area.id, score: 30, until: T0 + 4 * HOUR, observers: {} };
    expect(greet()).toEqual([]);
    delete p.concealment;
    expect(greet()).toHaveLength(1);
  });

  it("does not change opinion or consume combat randomness when choosing a line", () => {
    const { s, p, npc, greet } = setup();
    const random = [vi.spyOn(s.rng, "next"), vi.spyOn(s.rng, "die"), vi.spyOn(s.rng, "pick")];
    const before = relationship(npc, p)!.opinion;
    greet();
    expect(relationship(npc, p)!.opinion).toBe(before);
    for (const spy of random) expect(spy).not.toHaveBeenCalled();
    expect(p.narration?.[`greet:${npc.id}`]).toBeDefined();
  });
});
