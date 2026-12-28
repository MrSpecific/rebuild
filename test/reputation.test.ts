import { beforeAll, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { kill } from "../src/engine/combat";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { gmContext } from "../src/engine/gm";
import { greetArrival } from "../src/engine/gossip";
import { plain } from "../src/engine/markup";
import { attitudeOf, onAssault, onHelped, opinionOf, relationship } from "../src/engine/relationships";
import { REPUTATION, deedsOf, heardOf, recordDeed } from "../src/engine/reputation";
import { WORD, reputationReport, retell } from "../src/engine/word";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

beforeAll(() => setWorldLookup(getArea));

const T0 = 1_000 * HOUR + 12 * HOUR;
function area(id = "fields") {
  const s = new AreaState({ ...getArea(id)!, tags: [...(getArea(id)!.tags ?? []), "lit"] }, withConfig(), mulberry32(7));
  s.zones = ZONES;
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  return s;
}
function player(s: AreaState, name: string): Entity {
  const p = newPlayer(s, name, T0);
  login(s, p.id, T0);
  return p;
}
const npc = (s: AreaState, tpl: string) => s.spawn(tpl, { area: s.area.id }, T0);
/** A stranger somewhere else, judging a player who carries the same deeds. */
function strangerIn(id: string, tpl = "survivor") {
  const s = area(id);
  return npc(s, tpl);
}

describe("reputation: what witnesses see", () => {
  it("attacking someone harmless turns the onlookers against you, and gets talked about", () => {
    const s = area();
    const ana = player(s, "Ana");
    const victim = s.spawn("survivor", { area: s.area.id }, T0, { name: "Jo" });
    const onlooker = npc(s, "scavenger");
    const before = opinionOf(onlooker, ana, T0);
    onAssault(s, victim, ana, T0);
    expect(deedsOf(ana)).toMatchObject([{ kind: "violence", text: `attacked ${victim.name}`, delta: -10 }]);
    expect(opinionOf(onlooker, ana, T0)).toBeLessThan(before - 10);
    expect(relationship(onlooker, ana)!.memories.at(-1)!.kind).toBe("saw");
  });

  it("killing a raider earns respect from decent folk and hatred from other raiders", () => {
    const s = area();
    const ana = player(s, "Ana");
    const raider = npc(s, "raider");
    const villager = npc(s, "scavenger");
    const gangmate = npc(s, "raider");
    gangmate.attrs = { ...(gangmate.attrs ?? {}) };
    onAssault(s, raider, ana, T0);
    kill(s, raider, T0 + MINUTE, ana);
    expect(deedsOf(ana).map((d) => d.kind)).toEqual(["protection"]);
    expect(opinionOf(villager, ana, T0 + MINUTE)).toBeGreaterThan(0);
    expect(opinionOf(gangmate, ana, T0 + MINUTE)).toBeLessThan(-20);
  });

  it("fighting back against someone who started it is not held against you", () => {
    const s = area();
    const ana = player(s, "Ana");
    const angry = npc(s, "survivor");
    angry.attrs = { ...(angry.attrs ?? {}), target: ana.id };
    onAssault(s, angry, ana, T0);
    kill(s, angry, T0 + MINUTE, ana);
    expect(deedsOf(ana).every((d) => d.kind !== "violence")).toBe(true);
  });

  it("hunting animals isn't a deed at all", () => {
    const s = area();
    const ana = player(s, "Ana");
    const rabbit = npc(s, "rabbit");
    onAssault(s, rabbit, ana, T0);
    kill(s, rabbit, T0 + MINUTE, ana);
    expect(deedsOf(ana)).toEqual([]);
  });
});

describe("reputation: word spreads", () => {
  it("reaches the rest of the zone within the hour, and other zones only for big things, later", () => {
    const s = area();
    const ana = player(s, "Ana");
    recordDeed(s, ana, "violence", "killed a ragged survivor", -25, T0);
    recordDeed(s, ana, "kindness", "were generous to Mara", 3, T0);
    const nearby = strangerIn("main_street");
    expect(heardOf(nearby, ana, "pragmatic", T0 + 10 * MINUTE).score).toBe(0);
    expect(heardOf(nearby, ana, "pragmatic", T0 + HOUR).score).toBeLessThan(-10);
    const far = strangerIn("river_landing");
    expect(heardOf(far, ana, "pragmatic", T0 + 2 * HOUR).score).toBe(0);
    const later = heardOf(far, ana, "pragmatic", T0 + 13 * HOUR);
    expect(later.score).toBeLessThan(0);
    expect(later.top!.text).toBe("killed a ragged survivor");
  });

  it("fades over weeks", () => {
    const s = area();
    const ana = player(s, "Ana");
    recordDeed(s, ana, "protection", "killed a Rust Gang raider", 30, T0);
    const here = npc(s, "scavenger");
    const fresh = heardOf(here, ana, "pragmatic", T0).score;
    const old = heardOf(here, ana, "pragmatic", T0 + REPUTATION.halfLife).score;
    expect(old).toBeLessThan(fresh);
    expect(old).toBeGreaterThan(0);
  });

  it("a stranger who has heard lets it show on arrival, once, without announcing it", () => {
    const s = area();
    const ana = player(s, "Ana");
    for (let i = 0; i < 3; i++) recordDeed(s, ana, "protection", "killed a Rust Gang raider", 12, T0);
    expect(deedsOf(ana)).toHaveLength(1);
    const there = area("main_street");
    const keeper = npc(there, "scavenger");
    ana.loc = { area: "main_street" };
    there.add(ana);
    const now = T0 + HOUR;
    expect(attitudeOf(keeper, ana, now)).toBe("friendly");
    const first = plain(greetArrival(there, ana, now).messages.map((m) => m.text).join("\n"));
    expect(first).toMatch(/nods|room for you|almost smiles/);
    expect(first).not.toMatch(/raider|Ana|heard/);
    expect(plain(greetArrival(there, ana, now + MINUTE).messages.map((m) => m.text).join("\n"))).toBe("");
  });

  it("raiders read the same story the other way", () => {
    const s = area();
    const ana = player(s, "Ana");
    recordDeed(s, ana, "protection", "killed a Rust Gang raider", 30, T0);
    const raider = npc(s, "raider");
    expect(heardOf(raider, ana, "ruthless", T0).score).toBeLessThan(0);
  });
});

describe("reputation: bookkeeping", () => {
  it("records finished jobs, keeps the list bounded, and reports it", () => {
    const s = area();
    const ana = player(s, "Ana");
    onHelped(s, ana, "helped out with \"Clean Water\"", T0);
    for (let i = 0; i < 40; i++) recordDeed(s, ana, "kindness", `were generous to person ${i}`, 1, T0 + i * MINUTE);
    expect(deedsOf(ana).length).toBe(REPUTATION.maxDeeds);
    expect(deedsOf(ana).some((d) => d.text.includes("Clean Water"))).toBe(true);
    expect(reputationReport(s, ana, T0 + HOUR)).toMatch(/Clean Water/);
  });

  it("gives the game master what the actor is known for", () => {
    const s = area();
    const ana = player(s, "Ana");
    recordDeed(s, ana, "protection", "killed a Rust Gang raider", 20, T0);
    expect(gmContext(s, ana, "x", [], T0).context.actor.known_for).toEqual(["killed a Rust Gang raider"]);
  });
});

describe("word: how it comes out", () => {
  const talkTo = (s: AreaState, p: Entity, n: Entity, now: number) => plain(handle(s, p.id, `talk #${n.id}`, { now, realNow: now }).messages.map((m) => m.text).join("\n"));
  /** The player turns up somewhere else with their deeds. */
  const travel = (p: Entity, id: string) => { const s = area(id); p.loc = { area: id }; delete p.attrs?.dialog; s.add(p); return s; };

  it("tells several killings as one story, without what they looked like", () => {
    const s = area();
    const ana = player(s, "Ana");
    npc(s, "scavenger"); // Someone must identify the killer for the story to spread.
    for (let i = 0; i < 3; i++) {
      const r = npc(s, "raider");
      onAssault(s, r, ana, T0 + i * MINUTE);
      kill(s, r, T0 + i * MINUTE, ana);
    }
    expect(deedsOf(ana)).toHaveLength(1);
    expect(reputationReport(s, ana, T0 + HOUR)).toContain("They say you killed a few raiders.");
  });

  it("strips the looks from stories saved before", () => {
    expect(retell({ at: 0, area: "fields", kind: "protection", text: "killed a ragged, wiry raider", delta: 8 })).toBe("killed a raider");
    expect(retell({ at: 0, area: "fields", kind: "word", text: "kept their word to Mara", delta: 6 }, true)).toBe("kept your word to Mara");
  });

  it("one person brings a story up, once, and the next leaves it alone", () => {
    const s = area();
    const ana = player(s, "Ana");
    recordDeed(s, ana, "protection", "killed a raider", 30, T0);
    const there = travel(ana, "main_street");
    const [a, b] = [npc(there, "drifter"), npc(there, "drifter")];
    const now = T0 + 2 * HOUR;
    talkTo(there, ana, a, now);
    expect(deedsOf(ana)[0]!.told).toBe(now);
    expect(relationship(a, ana)!.raised).toHaveLength(1);
    talkTo(there, ana, b, now + MINUTE);
    expect(relationship(b, ana)!.raised).toBeUndefined();
    const later = now + WORD.quietFor + HOUR;
    talkTo(there, ana, a, later);
    expect(deedsOf(ana)[0]!.told).toBe(now); // They've said their piece.
    talkTo(there, ana, b, later);
    expect(deedsOf(ana)[0]!.told).toBe(later);
  });

  it("gets vaguer a zone away", () => {
    const s = area();
    const ana = player(s, "Ana");
    recordDeed(s, ana, "violence", "killed a survivor", -40, T0);
    const there = travel(ana, "river_landing");
    const said = talkTo(there, ana, npc(there, "field_medic"), T0 + 20 * HOUR);
    expect(said).toMatch(/Old Town/);
    expect(said.split("\n").filter((l) => l.includes("Old Town")).join()).not.toMatch(/killed|survivor/);
  });

  it("a killing nobody saw creates no reputation or suspicion", () => {
    const s = area();
    const ana = player(s, "Ana");
    const victim = npc(s, "survivor");
    onAssault(s, victim, ana, T0);
    kill(s, victim, T0 + MINUTE, ana);
    expect(deedsOf(ana)).toMatchObject([{ unseen: true, text: expect.stringMatching(/^killed /) }]);
    expect(heardOf(npc(s, "scavenger"), ana, "pragmatic", T0 + HOUR).score).toBe(0);
    expect(heardOf(strangerIn("river_landing"), ana, "pragmatic", T0 + 20 * HOUR).score).toBe(0);
    expect(reputationReport(s, ana, T0 + HOUR)).not.toMatch(/killed|wonder/);
  });

  it("with a witness it's known, and the killing replaces the attack", () => {
    const s = area();
    const ana = player(s, "Ana");
    const victim = npc(s, "survivor");
    npc(s, "scavenger");
    onAssault(s, victim, ana, T0);
    kill(s, victim, T0 + MINUTE, ana);
    expect(deedsOf(ana)).toHaveLength(1);
    expect(deedsOf(ana)[0]!.unseen).toBeUndefined();
    expect(deedsOf(ana)[0]!.delta).toBe(-25);
  });

  it("a thief is watched, not lectured", () => {
    const s = area();
    const ana = player(s, "Ana");
    for (let i = 0; i < 3; i++) recordDeed(s, ana, "theft", "were caught stealing from Mara", -8, T0);
    const there = travel(ana, "main_street");
    npc(there, "scavenger");
    expect(plain(greetArrival(there, ana, T0 + HOUR).messages.map((m) => m.text).join("\n"))).toMatch(/moves their bag|over their pocket/);
  });

  it("asked outright, people say what they've heard", () => {
    const s = area();
    const ana = player(s, "Ana");
    recordDeed(s, ana, "protection", "killed a raider", 30, T0);
    const there = travel(ana, "main_street");
    const n = npc(there, "scavenger");
    const now = T0 + 2 * HOUR;
    talkTo(there, ana, n, now);
    const said = plain(handle(there, ana.id, "what do people say about me?", { now, realNow: now }).messages.map((m) => m.text).join("\n"));
    expect(said).toMatch(/They say you killed a raider over at/);
  });

  it("only having heard of you isn't knowing you", () => {
    const s = area();
    const ana = player(s, "Ana");
    recordDeed(s, ana, "protection", "killed a raider", 40, T0);
    const there = travel(ana, "main_street");
    npc(there, "scavenger");
    const enter = (now: number) => plain(greetArrival(there, ana, now).messages.map((m) => m.text).join("\n"));
    expect(enter(T0 + HOUR)).not.toBe("");
    expect(enter(T0 + 10 * HOUR)).toBe("");
  });
});
