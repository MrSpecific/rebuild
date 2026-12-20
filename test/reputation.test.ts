import { beforeAll, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { kill } from "../src/engine/combat";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { initArea, login, newPlayer } from "../src/engine/engine";
import { gmContext } from "../src/engine/gm";
import { greetArrival } from "../src/engine/gossip";
import { plain } from "../src/engine/markup";
import { attitudeOf, onAssault, onHelped, opinionOf, relationship } from "../src/engine/relationships";
import { REPUTATION, deedsOf, heardOf, recordDeed, reputationReport } from "../src/engine/reputation";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

beforeAll(() => setWorldLookup(getArea));

const T0 = 1_000 * HOUR + 12 * HOUR;
function area(id = "fields") {
  const s = new AreaState(getArea(id)!, withConfig(), mulberry32(7));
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
    const victim = npc(s, "survivor");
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

  it("strangers who heard say so on arrival, once, and treat you accordingly", () => {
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
    expect(first).toMatch(/killed a Rust Gang raider/);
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
