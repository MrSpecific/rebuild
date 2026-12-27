import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { moveNpc } from "../src/engine/minds";
import { DEFAULT_PARTY_RULES, partyCommand, partyMates, partyOf, type PartyBook } from "../src/engine/parties";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity, Outcome } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR;
function area(id: string) {
  const s = new AreaState(getArea(id)!, withConfig({ combat: { npcAggroRoll: 99 } }), mulberry32(3));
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
const go = (s: AreaState, p: Entity, line: string) => handle(s, p.id, line, { now: T0, realNow: T0 });
function seen(o: Outcome, id: string): string {
  return o.messages.filter((m) => (m.to === "room" ? !m.except?.includes(id) : m.to.includes(id))).map((m) => plain(m.text)).join("\n");
}
const run = (s: AreaState, p: Entity, line: string) => seen(go(s, p, line), p.id);

describe("following", () => {
  it("follow a player, move with them, unfollow", () => {
    const s = area("camp_bunker");
    const a = player(s, "Ana");
    const b = player(s, "Ben");
    const o = go(s, b, "follow ana");
    expect(seen(o, a.id)).toContain("Ben starts following you");
    expect(run(s, a, "followers")).toContain("Following you: Ben");
    expect(go(s, a, "up").transfers.map((t) => t.entity).sort()).toEqual([a.id, b.id].sort());
    expect(run(s, b, "unfollow")).toContain("You stop following Ana");
    expect(go(s, a, "up").transfers.map((t) => t.entity)).toEqual([a.id]);
  });

  it("no follow loops, and 'lose' shakes someone off", () => {
    const s = area("camp_bunker");
    const a = player(s, "Ana");
    const b = player(s, "Ben");
    go(s, b, "follow ana");
    expect(run(s, a, "follow ben")).toContain("Ben is following you");
    const o = go(s, a, "lose ben");
    expect(seen(o, b.id)).toContain("You stop following them");
    expect(b.player?.following).toBeUndefined();
  });

  it("nofollow turns away strangers but not party members", () => {
    const s = area("camp_bunker");
    const a = player(s, "Ana");
    const b = player(s, "Ben");
    const c = player(s, "Cy");
    go(s, c, "follow ana");
    expect(run(s, a, "nofollow on")).toContain("Cy stops following you");
    expect(run(s, b, "follow ana")).toContain("doesn't want company");
    go(s, a, "party invite ben");
    go(s, b, "party accept");
    expect(run(s, b, "follow ana")).toContain("You start following Ana");
  });

  it("follow an NPC and go where it goes; hostile ones won't have it", () => {
    const s = area("camp_square");
    const a = player(s, "Ana");
    const sc = s.spawn("scavenger", { area: s.area.id }, T0);
    expect(run(s, a, `follow ${sc.keywords[0]}`)).toContain("You fall in behind");
    const o = moveNpc(s, sc, s.area.exits[0]!, T0, "heads");
    expect(o.transfers.map((t) => t.entity)).toContain(a.id);
    expect(seen(o, a.id)).toContain("You follow");
    const r = s.spawn("raider", { area: s.area.id }, T0);
    r.npc!.temper = "aggressive";
    expect(run(s, a, "follow raider")).toContain("Stop dogging me");
  });

  it("a tamed animal heels and comes along, or stays", () => {
    const s = area("camp_bunker");
    const a = player(s, "Ana");
    const dog = s.spawn("feral_dog", { area: s.area.id }, T0);
    dog.npc!.owner = "Ana";
    expect(run(s, a, "heel dog")).toContain("trots to your side");
    expect(go(s, a, "up").transfers.map((t) => t.entity)).toContain(dog.id);
    run(s, a, "stay dog");
    expect(go(s, a, "up").transfers.map((t) => t.entity)).not.toContain(dog.id);
  });
});

describe("parties", () => {
  const world = (names: string[], online: string[] = names) => ({
    account: (n: string) => names.find((x) => x.toLowerCase() === n.toLowerCase()),
    online: (n: string) => online.some((x) => x.toLowerCase() === n.toLowerCase()),
    where: (n: string) => (n === "Bo" ? "Rail Yard" : undefined),
  });

  it("create, invite someone anywhere (even offline), accept, chat, and survive across calls", () => {
    const book: PartyBook = { parties: {} };
    const w = world(["Ana", "Bo", "Cy"], ["Ana"]);
    let r = partyCommand(book, "Ana", "create Night Shift", 0, w);
    expect(r.groups).toEqual({ ana: "night-shift" });
    r = partyCommand(book, "Ana", "invite bo", 0, w);
    expect(r.notes.find((n) => n.to.includes("Bo"))?.text).toContain("party accept");
    expect(r.notes.find((n) => n.to.includes("Ana"))?.text).toContain("not around");
    r = partyCommand(book, "Bo", "accept", 10, w);
    expect(r.groups).toEqual({ bo: "night-shift" });
    expect(r.notes.find((n) => n.to.includes("Ana"))?.text).toContain("Bo has joined");
    r = partyCommand(book, "Bo", "say on my way", 20, w);
    expect(r.notes[0]).toMatchObject({ to: ["Ana"] });
    expect(plain(r.notes[0]!.text)).toContain("[Night Shift] Bo: on my way");
    expect(plain(partyCommand(book, "Ana", "", 30, w).notes[0]!.text)).toMatch(/Bo: offline, Rail Yard/);
    expect(partyMates(book, "Ana")).toEqual(["Bo"]);
  });

  it("only the leader kicks, promotes, renames or disbands; leaving hands over the lead", () => {
    const book: PartyBook = { parties: {} };
    const w = world(["Ana", "Bo", "Cy"]);
    partyCommand(book, "Ana", "invite Bo", 0, w);
    partyCommand(book, "Bo", "accept", 0, w);
    partyCommand(book, "Ana", "invite Cy", 0, w);
    partyCommand(book, "Cy", "accept", 0, w);
    expect(partyCommand(book, "Bo", "kick cy", 0, w).notes[0]!.text).toContain("Only the leader");
    expect(partyCommand(book, "Ana", "kick cy", 0, w).groups).toEqual({ cy: null });
    partyCommand(book, "Ana", "lead bo", 0, w);
    expect(partyOf(book, "Ana")!.leader).toBe("Bo");
    partyCommand(book, "Bo", "leave", 0, w);
    expect(partyOf(book, "Ana")!.leader).toBe("Ana");
    partyCommand(book, "Ana", "leave", 0, w);
    expect(Object.keys(book.parties)).toEqual([]);
  });

  it("invites expire, parties have a size limit, and you can decline", () => {
    const book: PartyBook = { parties: {} };
    const names = ["Ana", "Bo", "Cy", "Di", "Ed"];
    const w = world(names);
    const rules = { ...DEFAULT_PARTY_RULES, maxSize: 3 };
    partyCommand(book, "Ana", "invite Bo", 0, w, rules);
    partyCommand(book, "Ana", "invite Cy", 0, w, rules);
    expect(partyCommand(book, "Ana", "invite Di", 0, w, rules).notes[0]!.text).toContain("full");
    expect(partyCommand(book, "Cy", "decline", 0, w, rules).notes.map((n) => n.text).join()).toContain("declined");
    expect(partyCommand(book, "Bo", "accept", 25 * HOUR, w, rules).notes[0]!.text).toContain("Nothing to accept");
  });

  it("does not send or extend a duplicate invitation, even when open invitations fill the party", () => {
    const book: PartyBook = { parties: {} }, w = world(["Ana", "Bo"]);
    const rules = { ...DEFAULT_PARTY_RULES, maxSize: 2 };
    partyCommand(book, "Ana", "invite Bo", 0, w, rules);
    const res = partyCommand(book, "Ana", "invite bo", HOUR, w, rules);
    expect(res.changed).toBe(false);
    expect(res.notes).toHaveLength(1);
    expect(res.notes[0]!.text).toContain("already has an open invitation");
    expect(partyOf(book, "Ana")!.invites.bo!.at).toBe(0);
  });

  it("in a single area (offline play), party commands set the in-area group for teamwork", () => {
    const s = area("overpass");
    const a = player(s, "Ana");
    const b = player(s, "Ben");
    go(s, a, "party invite ben");
    expect(run(s, b, "accept")).toContain("You join");
    expect(a.player!.group).toBe(b.player!.group);
    expect(seen(go(s, b, "psay hello"), a.id)).toContain("Ben: hello");
  });
});
