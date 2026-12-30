import { describe, expect, it } from "vitest";
import { CHARACTERS } from "../src/engine/characters";
import { HOUR, withConfig } from "../src/engine/config";
import { discuss, showNode } from "../src/engine/dialog";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { ensureMind, setGoal, think } from "../src/engine/minds";
import { ambientAction, varyLine } from "../src/engine/narration";
import { mulberry32, scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Outcome } from "../src/engine/types";

const NOW = 1_000 * HOUR;
const text = (out: Outcome) => out.messages.map((m) => plain(m.text)).join("\n");
function setup() {
  const s = new AreaState({ id: "test", name: "Camp", desc: "A camp.", region: "r", outdoor: true, safe: true, exits: [], tags: ["fire"] },
    withConfig({ npcs: { variety: false }, minds: { thinkEveryMs: 0, idleChatter: 1 } }), scripted([1]));
  initArea(s, NOW);
  const a = newPlayer(s, "Ash", NOW);
  login(s, a.id, NOW);
  let nextNpc = 0;
  const npc = (template = "survivor") => {
    const n = s.spawn(template, { area: s.area.id }, NOW, { id: `speaker-${nextNpc++}` });
    ensureMind(s, n, NOW);
    return n;
  };
  const run = (line: string) => handle(s, a.id, line, { now: NOW, realNow: NOW });
  return { s, a, npc, run };
}

describe("recent narration choices", () => {
  it.each([2, 3, 5])("avoids recent repeats with a pool of %s lines", (size) => {
    const { s, a } = setup();
    const options = ["one", "two", "three", "four", "five"].slice(0, size);
    const spoken: string[] = [];
    for (let n = 0; n < 30; n++) {
      const line = varyLine(s, a, "test", options);
      expect(options).toContain(line);
      expect(spoken.slice(-Math.min(3, size - 1))).not.toContain(line);
      spoken.push(line);
    }
    expect(new Set(spoken).size).toBe(size);
  });

  it("handles single lines and changed conditional pools without hiding required replies", () => {
    const { s, a } = setup();
    expect(varyLine(s, a, "quest", ["Bring the rope."])).toBe("Bring the rope.");
    expect(varyLine(s, a, "quest", ["Bring the rope."])).toBe("Bring the rope.");
    expect(varyLine(s, a, "quest", ["The job is done."])).toBe("The job is done.");
    expect(varyLine(s, a, "quest", [])).toBe("");
    for (let n = 0; n < 10; n++) expect(varyLine(s, a, "same", ["same", "same"])).toBe("same");
  });

  it("keeps memory bounded and independent of gameplay randomness", () => {
    const { s, a } = setup();
    s.rng = mulberry32(37);
    const control = mulberry32(37);
    for (let n = 0; n < 100; n++) varyLine(s, a, `channel${n}`, ["a", "b", "c", "d"]);
    expect(Object.keys(a.narration!)).toHaveLength(24);
    for (const history of Object.values(a.narration!)) expect(history.recent.length).toBeLessThanOrEqual(3);
    expect(s.rng.next()).toBe(control.next());
    expect(s.rng.die(20)).toBe(control.die(20));
  });

  it("remembers choices through a saved player transfer", () => {
    const { s, a } = setup();
    const first = varyLine(s, a, "test", ["hello", "good morning"]);
    const dest = setup().s;
    const moved = dest.receive(JSON.parse(JSON.stringify(s.extract(a.id))))!;
    expect(varyLine(dest, moved, "test", ["hello", "good morning"])).not.toBe(first);
    expect(dest.dirty.has(moved.id)).toBe(true);
  });
});

describe("ambient NPC actions", () => {
  it("varies the survivor greeting and spaces out successive messages", () => {
    const { s, a, npc } = setup();
    const survivor = npc();
    survivor.name = "a gaunt, watchful survivor";
    setGoal(s, survivor, "socialize", NOW, { hours: 1 });
    const first = think(s, survivor, NOW, NOW);
    expect(text(first)).toContain(a.name);
    expect(first.events.filter((e) => e.type === "emote")).toHaveLength(1);
    const quiet = think(s, survivor, NOW, NOW + 15_000);
    expect(quiet.messages).toHaveLength(0);
    expect(quiet.events.filter((e) => e.type === "emote")).toHaveLength(0);
    const second = think(s, survivor, NOW, NOW + 45_000);
    expect(text(second)).toContain(a.name);
    expect(text(second)).not.toBe(text(first));
    const third = think(s, survivor, NOW, NOW + 90_000);
    expect([text(first), text(second)]).not.toContain(text(third));
  });

  it("talks to different nearby companions instead of always choosing the first", () => {
    const { s, a, npc } = setup();
    const b = newPlayer(s, "Bo", NOW);
    login(s, b.id, NOW);
    const survivor = npc();
    setGoal(s, survivor, "socialize", NOW, { hours: 1 });
    const first = think(s, survivor, NOW, NOW).events.find((e) => e.type === "emote")!;
    const next = think(s, survivor, NOW, NOW + 45_000).events.find((e) => e.type === "emote")!;
    expect(first.target).toBe(a.id);
    expect(next.target).toBe(b.id);
  });

  it("limits room chatter and suppresses duplicate lines from identically named NPCs", () => {
    const { s, a, npc } = setup();
    const one = npc(), two = npc();
    one.name = two.name = "a watchful survivor";
    const actions = ["nods to {other}"];
    const first = ambientAction(s, one, actions, NOW, a);
    expect(first).toContain("nods to Ash");
    expect(ambientAction(s, two, ["waves to {other}"], NOW, a)).toBeUndefined();
    expect(ambientAction(s, two, actions, NOW + 5_000, a)).toBeUndefined();
    expect(ambientAction(s, two, ["nods to {other}", "waves to {other}"], NOW + 5_000, a)).toContain("waves to Ash");
    expect(ambientAction(s, one, actions, NOW + 120_000, a)).toBe(first);
  });

  it("persists speaker and room cooldowns across reloads, and tolerates old saves", () => {
    const { s, npc } = setup();
    const n = npc();
    ambientAction(s, n, ["pauses to listen"], NOW);
    const loaded = new AreaState(s.area, s.config, scripted([1]));
    loaded.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    const restored = loaded.add(JSON.parse(JSON.stringify(n)));
    expect(ambientAction(loaded, restored, ["checks their boots"], NOW + 10_000)).toBeUndefined();
    expect(ambientAction(loaded, restored, ["pauses to listen"], NOW + 60_000)).toBeUndefined();
    expect(ambientAction(loaded, restored, ["pauses to listen"], NOW + 120_000)).toContain("pauses to listen");
    loaded.loadMeta({ initialized: true });
    expect(loaded.ambient).toEqual([]);
  });

  it.each(["idle", "trade"] as const)("varies %s actions and retains custom idle lines", (goal) => {
    const { s, a, npc } = setup();
    const n = npc("scavenger");
    n.npc!.idle = ["taps a rhythm on their cart"];
    setGoal(s, n, goal, NOW, { hours: 1 });
    const lines = Array.from({ length: 30 }, (_, i) => {
      const realNow = NOW + i * 45_000;
      handle(s, a.id, "look", { now: NOW, realNow });
      return text(think(s, n, NOW, realNow));
    });
    for (let i = 1; i < lines.length; i++) {
      expect(lines[i]).not.toBe("");
      expect(lines[i]).not.toBe(lines[i - 1]);
    }
    expect(new Set(lines).size).toBeGreaterThanOrEqual(4);
    if (goal === "idle") expect(lines.some((line) => line.includes("taps a rhythm"))).toBe(true);
  });

  it("still reports real item transfers while ambient chatter is cooling down", () => {
    const { s, npc } = setup();
    const n = npc();
    ambientAction(s, n, ["nods"], NOW);
    const rope = s.spawn("rope", { area: s.area.id }, NOW);
    setGoal(s, n, "scavenge", NOW, { hours: 1 });
    const result = think(s, n, NOW, NOW + 1_000);
    expect(text(result)).toContain("picks up a coil of nylon rope");
    expect(result.events.some((e) => e.type === "take" && e.target === rope.id)).toBe(true);
    expect(rope.loc.in).toBe(n.id);
  });
});

describe("player actions and conversations", () => {
  it("varies waiting without advancing the mechanical RNG", () => {
    const { s, run } = setup();
    s.rng = mulberry32(9);
    const control = mulberry32(9);
    const lines = Array.from({ length: 8 }, () => text(run("wait")));
    for (let i = 1; i < lines.length; i++) expect(lines[i]).not.toBe(lines[i - 1]);
    expect(s.rng.next()).toBe(control.next());
  });

  it("doesn't announce sitting down again when the player is already resting", () => {
    const { a, run } = setup();
    run("rest");
    const repeated = run("rest");
    expect(text(repeated)).toContain("already resting");
    expect(repeated.messages.some((m) => m.to === "room")).toBe(false);
    expect(a.conditions!.resting).toBe("rest");
    run("stand");
    expect(text(run("rest"))).not.toContain("already resting");
  });

  it("varies eating and cooking prose without changing food benefits or recipe yields", () => {
    const { s, a, run } = setup();
    const meals: string[] = [], eating: string[] = [];
    for (let i = 0; i < 4; i++) {
      s.give(a, "potato", NOW);
      meals.push(text(run("cook potato")));
      a.needs!.hunger = 70;
      eating.push(text(run("eat baked potato")));
      expect(a.needs!.hunger).toBe(40);
      expect(s.countOf(a.id, "baked_potato")).toBe(0);
    }
    expect(new Set(meals).size).toBe(4);
    expect(new Set(eating).size).toBe(4);
  });

  it("varies authored greetings while preserving menu options and mood conditions", () => {
    const { s, a, npc } = setup();
    const mara = npc("mara");
    const c = CHARACTERS.mara!;
    // Each a conversation of its own: in the middle of one they don't greet you again.
    const greet = () => { delete a.attrs?.dialog; return text(showNode(s, a, c, mara, c.start)); };
    const first = greet().split("\n");
    const second = greet().split("\n");
    expect(second[0]).not.toBe(first[0]);
    expect(second.slice(1)).toEqual(first.slice(1));
    mara.npc!.mind!.mood = -40;
    const cold = greet();
    expect(cold).toContain("Not now. Unless you're carrying a filter cartridge");
    expect(greet()).toBe(cold);
  });

  it("cycles topic replies within the current conditional answer", () => {
    const { s, a, npc } = setup();
    const mara = npc("mara");
    const c = structuredClone(CHARACTERS.mara!);
    c.topics = [
      { keywords: ["water"], when: { world_flag: "fixed" }, says: ["The pump runs now."] },
      { keywords: ["water"], says: ["Bring oil.", "The bearings need grease."] },
    ];
    const first = text(discuss(s, a, mara, "water", c));
    expect(text(discuss(s, a, mara, "water", c))).not.toBe(first);
    s.worldFlags.fixed = true;
    expect(text(discuss(s, a, mara, "water", c))).toContain("The pump runs now.");
  });

  it("adds new generic talk choices for NPCs from old saves", () => {
    const { npc, run } = setup();
    const trader = npc("scavenger");
    trader.npc!.talk = ["\"Buying hides and scrap, selling the good stuff. 'list' to see.\""];
    const lines = Array.from({ length: 3 }, () => /\([a-z]+\): (.*)/.exec(text(run("talk scavenger")))?.[1]);
    expect(new Set(lines).size).toBe(3);
    expect(lines.every(Boolean)).toBe(true);
  });
});
