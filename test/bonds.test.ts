import { beforeAll, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { CHARACTERS } from "../src/engine/characters";
import { HOUR, withConfig } from "../src/engine/config";
import type { DialogState } from "../src/engine/dialog";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { SECRETS } from "../src/engine/kin";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { CALLED, nameFlag } from "../src/world/people/called";
import { BONDS, KIN_BACK, weaveBonds, type Bond, type Side } from "../src/world/people/bonds";
import { KINFOLK } from "../src/world/people/kinfolk";
import { MISSING_BONDS, MISSING_NAMES, getArea } from "../src/world/world";

const NOW = 1012 * HOUR;
beforeAll(() => setWorldLookup(getArea));

/** The game puts their name where a line opens with He or She. */
const line = (text: string) => text.replace(/^(?:He|She) /, "");

/** Somebody they trust, in a room with one of them at a time, saying written replies by their words. */
function between(b: Bond, trust = 5) {
  const s = new AreaState({ id: "bond_test", name: "Quiet room", desc: "A quiet room.", region: "test", outdoor: false, tags: ["lit"], exits: [] }, withConfig(), scripted([20]));
  initArea(s, NOW);
  const p = newPlayer(s, "Ana", NOW);
  login(s, p.id, NOW);
  (p.attrs ??= {}).trust = { [b.a.id]: trust, [b.b.id]: trust };
  const run = (command: string) => plain(handle(s, p.id, command, { now: NOW, realNow: NOW }).messages.map((m) => m.text).join("\n"));
  /** Written replies on offer now, in the order they're numbered. */
  const offered = () => {
    const d = p.attrs!.dialog as DialogState | undefined;
    return d ? d.options!.map((i) => CHARACTERS[d.char]!.nodes[d.node]!.options[i]!.text) : [];
  };
  const say = (text: string) => {
    const n = offered().indexOf(text);
    expect(n, `"${text}" among ${JSON.stringify(offered())}`).toBeGreaterThanOrEqual(0);
    return run(String(n + 1));
  };
  let there: string | undefined;
  const visit = (side: Side) => {
    delete p.attrs!.dialog;
    if (there) s.entities.delete(there);
    const npc = s.spawn(CHARACTERS[side.id]!.appliesTo.templates![0]!, { area: s.area.id }, NOW);
    there = npc.id;
    run(`talk ${npc.keywords[0]}`);
    return offered();
  };
  return { p, run, say, visit, offered };
}

describe("who belongs to whom", () => {
  it("is written down on both of them, once, and agrees", () => {
    expect(MISSING_BONDS).toEqual([]);
    expect(new Set(BONDS.map((b) => [b.a.id, b.b.id].sort().join())).size).toBe(BONDS.length);
    for (const { a, b, feel } of BONDS) {
      for (const [me, them] of [[a, b], [b, a]] as const) {
        const ties = CHARACTERS[me.id]!.backstory.ties!.filter((t) => t.id === them.id);
        expect(ties, `${me.id} and ${them.id}`).toHaveLength(1);
        expect(ties[0]).toMatchObject({ who: CHARACTERS[them.id]!.name, how: me.how });
        expect(ties[0]!.feel).toBe(feel);
        if (me.kin) expect(KIN_BACK[me.kin], `${them.id} is ${me.id}'s ${me.kin}`).toContain(them.kin);
        else expect(them.kin, them.id).toBeUndefined();
      }
    }
  });

  it("names family the same from both ends, wherever it was written", () => {
    for (const c of Object.values(CHARACTERS)) for (const t of c.backstory.ties ?? []) {
      if (!t.kin) continue;
      const back = CHARACTERS[t.id!]!.backstory.ties?.find((x) => x.id === c.id);
      expect(KIN_BACK[t.kin], `${c.id} and ${t.id}`).toContain(back?.kin);
    }
  });

  it("keeps families who think each other lost from reacting until there's news, by a flag that gets set", () => {
    const news = BONDS.map((b) => `news:${b.a.id}>${b.b.id}`);
    for (const x of SECRETS.filter((x) => x.until.startsWith("news:"))) {
      expect(news).toContain(x.until);
      expect(x.until).toBe(`news:${x.pair.join(">")}`);
    }
  });

  it("doesn't pile up if it's put together twice", () => {
    const count = () => Object.values(CHARACTERS).reduce((n, c) => n + (c.backstory.ties?.length ?? 0) + c.nodes[c.start]!.options.length, 0);
    const before = count();
    weaveBonds();
    expect(count()).toBe(before);
  });

  it("gives everybody who came last somebody they came for", () => {
    for (const p of KINFOLK) expect(CHARACTERS[p.id]!.backstory.ties?.some((t) => t.id), p.id).toBe(true);
  });
});

describe("asking about somebody", () => {
  it.each(BONDS.map((b) => [`${b.a.id} and ${b.b.id}`, b] as const))("%s: each has their side, and more to say once you've heard the other's", (_, b) => {
    for (const [me, them] of [[b.a, b.b], [b.b, b.a]] as const) {
      const g = between(b);
      expect(g.visit(me)).toContain(me.ask);
      if (me.met) expect(g.offered()).not.toContain(me.met[0]);
      expect(g.say(me.ask)).toContain(line(me.says));
      g.visit(them);
      g.say(them.ask);
      if (!me.met) continue;
      expect(g.visit(me)).toContain(me.met[0]);
      expect(g.say(me.met[0])).toContain(line(me.met[1]));
    }
  });

  it("waits until they trust you, for the ones that take trust", () => {
    for (const b of BONDS) for (const me of [b.a, b.b]) {
      if (!me.trust) continue;
      expect(between(b, 0).visit(me), me.id).not.toContain(me.ask);
    }
  });
});

describe("carrying a message", () => {
  const carried = BONDS.filter((b) => b.word);
  it.each(carried.map((b) => [`${b.a.id} and ${b.b.id}`, b] as const))("%s: offered, given, and brought back, once each", (_, b) => {
    const w = b.word!, [from, to] = w.from === "b" ? [b.b, b.a] : [b.a, b.b];
    const g = between(b);
    // Nothing to deliver until you've been asked to.
    expect(g.visit(to)).not.toContain(w.tell);
    g.say(to.ask);
    g.visit(from);
    if (w.known) {
      g.say(from.ask);
      expect(g.offered()).not.toContain(w.offer);
      g.visit(from);
      g.say(from.met![0]);
    } else g.say(from.ask);
    expect(g.say(w.offer)).toContain(line(w.gives));
    expect(g.visit(from)).not.toContain(w.back);
    expect(g.visit(to)).toContain(w.tell);
    expect(g.say(w.tell)).toContain(line(w.hears));
    expect(g.p.attrs!.flags).toContain(`news:${b.a.id}>${b.b.id}`);
    expect(g.visit(to)).not.toContain(w.tell);
    expect(g.visit(from)).toContain(w.back);
    expect(g.say(w.back)).toContain(line(w.thanks));
    expect(g.visit(from)).not.toContain(w.back);
  });
});

describe("the names of people known by their trade", () => {
  const spawned = (id: string) => {
    const s = new AreaState({ id: "name_test", name: "Quiet room", desc: "A quiet room.", region: "test", outdoor: false, tags: ["lit"], exits: [] }, withConfig(), scripted([20]));
    initArea(s, NOW);
    const p = newPlayer(s, "Ana", NOW);
    login(s, p.id, NOW);
    const npc = s.spawn(id, { area: s.area.id }, NOW);
    return { p, npc, run: (command: string) => plain(handle(s, p.id, command, { now: NOW, realNow: NOW }).messages.map((m) => m.text).join("\n")) };
  };

  it("belong to somebody in the world, and no two are the same", () => {
    expect(MISSING_NAMES).toEqual([]);
    const names = Object.values(CALLED).map((c) => c.name);
    expect(new Set(names).size).toBe(names.length);
    const others = new Set(Object.values(CHARACTERS).map((c) => c.name));
    for (const n of names) expect(others.has(n), n).toBe(false);
  });

  it.each(Object.keys(CALLED))("%s tells you theirs once, and goes by it with you afterward", (id) => {
    const { name } = CALLED[id]!, g = spawned(id), c = CHARACTERS[id]!;
    const ask = c.nodes[c.start]!.options.find((o) => o.do?.some((fx) => "flag" in fx && fx.flag === nameFlag(id)))!;
    expect(g.run(`talk ${g.npc.keywords[0]}`)).not.toContain(name);
    const d = g.p.attrs!.dialog as DialogState;
    const n = d.options!.findIndex((i) => c.nodes[c.start]!.options[i] === ask);
    expect(n).toBeGreaterThanOrEqual(0);
    expect(g.run(String(n + 1))).toContain(name.split(" ")[0]);
    expect(g.p.attrs!.flags).toContain(nameFlag(id));
    delete g.p.attrs!.dialog;
    const again = g.run(`talk ${name.split(" ").at(-1)!.toLowerCase()}`);
    expect(again).not.toContain(ask.text);
    expect(g.p.attrs!.dialog).toBeTruthy();
  });
});
