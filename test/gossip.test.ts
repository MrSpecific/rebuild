import { beforeAll, describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { setWorldLookup } from "../src/engine/bookmarks";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { feel } from "../src/engine/minds";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { resourcesOf } from "../src/engine/scavenge";
import { AreaState } from "../src/engine/state";
import type { Entity, Outcome } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";
import { gossipAnswer } from "../src/engine/gossip";

const T0 = 1_000 * HOUR + 12 * HOUR;
const mine = (o: Outcome, id: string) => o.messages.filter((m) => m.to !== "room" && m.to.includes(id)).map((m) => plain(m.text)).join("\n");

beforeAll(() => setWorldLookup(getArea));

function setup() {
  const s = new AreaState(getArea("fields")!, withConfig(), mulberry32(3));
  s.zones = ZONES;
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const ana = newPlayer(s, "Ana", T0);
  login(s, ana.id, T0);
  const npc = s.spawn("survivor", { area: s.area.id }, T0);
  const run = (line: string, now = T0) => handle(s, ana.id, line, { now, realNow: now });
  return { s, ana, npc, run, word: npc.keywords[0]! };
}

/** Make them like or dislike Ana (relationships are what attitude reads). */
function opinion(s: AreaState, npc: Entity, who: Entity, value: number) {
  feel(s, npc, 0, "setup", T0);
  const m = npc.npc!.mind!;
  (m.relationships ??= {})[who.id] = { name: who.name, kind: "player", opinion: value, lastSeenAt: T0, memories: [{ at: T0, kind: "conversation", text: "talked", delta: 0 }] };
}

describe("local knowledge", () => {
  it("gives true directions to water, from the map", () => {
    const { run, ana, word } = setup();
    const t = mine(run(`ask ${word} about water`), ana.id);
    const directions = /(?:[Tt]ry|bet's|go to|[Tt]here's) ([A-Z][^.,]*?)(?:, myself)?(?:, |\. (?:It|That)'s )([A-Za-z, ]+)\./.exec(t);
    expect(directions, t).not.toBeNull();
    let destination = getArea("fields")!;
    for (const direction of directions![2]!.replace(/^just /i, "").replace(/ of here$/i, "").split(/,\s*(?:then\s+)?/)) {
      const exit = destination.exits.find(x => x.dir === direction);
      expect(exit, `${destination.id}: ${direction}`).toBeDefined();
      expect(exit!.hidden || exit!.opensWhen).toBeFalsy();
      destination = getArea(exit!.to)!;
    }
    expect(destination.name).toBe(directions![1]);
    expect(resourcesOf(destination)).toContain("water");
  });

  it("names places nearby and how to get there", () => {
    const { run, ana, word } = setup();
    expect(mine(run(`ask ${word} about the water tower`), ana.id)).toMatch(/Foot of the Water Tower\? Just north of here/);
    expect(mine(run(`ask ${word} about places nearby`), ana.id)).toContain("Farm & Feed Store (west)");
  });

  it("shares more with friends and nothing with enemies", () => {
    const friend = setup();
    opinion(friend.s, friend.npc, friend.ana, 40);
    const f = mine(friend.run(`ask ${friend.word} about trade`), friend.ana.id);
    expect(f).toContain("Farm & Feed Store");
    expect(f).toContain("Main Street");

    const neutral = setup();
    const n = mine(neutral.run(`ask ${neutral.word} about trade`), neutral.ana.id);
    expect(n).toContain("Farm & Feed Store");
    expect(n).not.toContain("Main Street");
    expect(n).toMatch(/don't know you that well|keep that one to myself|tell people about/);

    const enemy = setup();
    opinion(enemy.s, enemy.npc, enemy.ana, -60);
    expect(mine(enemy.run(`ask ${enemy.word} about water`), enemy.ana.id)).not.toMatch(/Pump/);
  });

  it("gives an opinion of someone in the room, and of you", () => {
    const { s, ana, npc, run, word } = setup();
    const bo = newPlayer(s, "Bo", T0);
    login(s, bo.id, T0);
    opinion(s, npc, bo, -40);
    expect(mine(run(`ask ${word} about Bo`), ana.id)).toContain("I don't trust Bo");
    expect(mine(run(`ask ${word} about me`), ana.id)).toContain("all right, so far");
  });

  it("leaves questions it can't answer to the game master", () => {
    const { s, ana, npc } = setup();
    expect(gossipAnswer(s, npc, ana, "the old dam", T0)).toBeUndefined();
  });
});

describe("greetings and replies", () => {
  it("someone answers a hello, and a named person answers in particular", () => {
    const { s, ana, npc, run } = setup();
    const other = s.spawn("survivor", { area: s.area.id }, T0);
    const hi = run("say hello");
    expect(mine(hi, ana.id)).toMatch(new RegExp(`(${npc.name}|${other.name})`, "i"));
    const named = run(`say thanks ${other.keywords.find((k) => k.length > 2 && !npc.keywords.includes(k)) ?? other.name}`);
    expect(mine(named, ana.id).toLowerCase()).toContain(other.name.toLowerCase());
    expect(mine(run("say the weather is odd"), ana.id)).not.toMatch(new RegExp(`${npc.name} says`, "i"));
  });

  it("people who know you greet you when you come back, but not every minute", () => {
    const { s, ana, npc } = setup();
    opinion(s, npc, ana, 40);
    const later = T0 + 2 * HOUR;
    const first = login(s, ana.id, later);
    expect(mine(first, ana.id)).toContain("Ana");
    expect(mine(first, ana.id)).toMatch(new RegExp(npc.name, "i"));
    const again = login(s, ana.id, later + 5 * MINUTE);
    expect(mine(again, ana.id)).not.toMatch(/Good to see you|made it back|There they are/);
  });

  it("strangers don't greet you", () => {
    const { s, ana, npc } = setup();
    expect(mine(login(s, ana.id, T0 + 2 * HOUR), ana.id)).not.toMatch(new RegExp(`${npc.name} (looks up|waves|nods)`, "i"));
  });
});
