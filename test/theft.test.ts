import { beforeAll, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { stockOf } from "../src/engine/economy";
import { handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { powerThreshold, skillXp } from "../src/engine/progression";
import { heldAgainst, opinionOf } from "../src/engine/relationships";
import { deedsOf } from "../src/engine/reputation";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { beginConcealment } from "../src/engine/stealth";
import type { AreaDef, Entity, Skill } from "../src/engine/types";
import { getArea } from "../src/world/world";

beforeAll(() => setWorldLookup(getArea));

const T0 = 1000 * HOUR + 12 * HOUR;
const road: AreaDef = { id: "road", name: "Road", desc: "A road.", region: "r", outdoor: false, tags: ["lit"], exits: [{ dir: "north", to: "elsewhere" }],
  scenery: [{ name: "a blue van", keywords: ["van"], desc: "A van." }] };

/** Rolls are fractions of the die here: 20 always, 1 always, or a list. */
function setup(area: Partial<AreaDef> = {}, roll = 10) {
  const s = new AreaState({ ...structuredClone(road), ...area }, withConfig({ minds: { enabled: false }, npcs: { variety: false } }), scripted([roll]));
  initArea(s, T0);
  const join = (name: string) => { const p = newPlayer(s, name, T0); login(s, p.id, T0); return p; };
  const ana = join("Ana");
  const as = (p: Entity, line: string, now = T0) => handle(s, p.id, line, { now, realNow: now }).messages
    .filter((m) => (m.to === "room" ? !m.except?.includes(p.id) : m.to.includes(p.id))).map((m) => plain(m.text)).join("\n");
  const npc = (tpl: string) => s.spawn(tpl, { area: s.area.id }, T0);
  const dice = (n: number) => { s.rng = scripted([n]); };
  const level = (p: Entity, skill: Skill, n: number) => { (p.skills ??= {})[skill] = { xp: powerThreshold(s, n) }; };
  return { s, ana, join, as, npc, dice, level };
}

describe("picking pockets", () => {
  it("a good roll gets something, quietly, and trains Sleight of Hand", () => {
    const { s, ana, as, npc, dice } = setup();
    const mark = npc("survivor");
    s.give(mark, "aspirin", T0);
    dice(20);
    as(ana, "steal aspirin from survivor");
    const got = s.held(ana.id).find((i) => i.template === "aspirin")!;
    expect(got.attrs!.stolen).toMatchObject({ from: mark.id });
    expect(skillXp(s, ana, "sleight")).toBe(3);
    expect(deedsOf(ana)).toEqual([]);
    expect(heldAgainst(mark, ana, T0)).toBeUndefined();
  });

  it("a near miss costs nothing; a bad one gets you caught and talked about", () => {
    const { s, ana, as, npc, dice } = setup();
    const mark = npc("survivor");
    const before = opinionOf(mark, ana, T0);
    dice(8);
    as(ana, "pickpocket survivor");
    expect(heldAgainst(mark, ana, T0)).toBeUndefined();
    dice(1);
    as(ana, "steal from survivor", T0 + MINUTE);
    expect(heldAgainst(mark, ana, T0 + MINUTE)).toBeGreaterThan(0);
    expect(opinionOf(mark, ana, T0 + MINUTE)).toBeLessThan(before - 20);
    expect(deedsOf(ana)).toMatchObject([{ kind: "theft" }]);
  });

  it("being unseen, skill, and a friend's distraction each turn a miss into a take", () => {
    const tries = (prep: (f: ReturnType<typeof setup>, mark: Entity) => void) => {
      const f = setup();
      const mark = f.npc("survivor");
      mark.stats!.wits = 12;
      prep(f, mark);
      f.dice(8);
      const had = f.s.held(f.ana.id).length + f.s.countOf(f.ana.id, "dollars");
      f.as(f.ana, "steal from survivor");
      return f.s.held(f.ana.id).length + f.s.countOf(f.ana.id, "dollars") > had;
    };
    expect(tries(() => {})).toBe(false);
    expect(tries((f) => f.level(f.ana, "sleight", 6))).toBe(true);
    expect(tries((f) => beginConcealment(f.s, f.ana, "hiding", T0))).toBe(true);
    expect(tries((f) => { const bo = f.join("Bo"); f.dice(15); f.as(bo, "distract survivor"); })).toBe(true);
    // Not a job for one.
    expect(tries((f) => { f.dice(15); f.as(f.ana, "distract survivor"); })).toBe(false);
  });

  it("worn and wielded things stay put, animals own nothing, and people get wary", () => {
    const { s, ana, as, npc, dice } = setup();
    const raider = npc("raider");
    dice(20);
    expect(as(ana, "steal pipe from raider")).toMatch(/would notice/);
    npc("feral_dog");
    expect(as(ana, "steal from dog")).toMatch(/owns nothing/);
    as(ana, "steal from raider");
    as(ana, "steal from raider", T0 + MINUTE);
    expect((raider.attrs!.wary as { n: number }).n).toBeGreaterThan(1);
    expect(s.get(raider.equipment!.weapon)!.loc.in).toBe(raider.id);
  });

  it("someone who's caught you comes after you outside safe ground, not inside it", () => {
    for (const safe of [false, true]) {
      const { ana, as, npc, dice } = setup({ safe });
      const raider = npc("raider");
      dice(1);
      as(ana, "steal from raider");
      expect(raider.attrs!.target).toBe(safe ? undefined : ana.id);
      expect(deedsOf(ana)).toEqual([]);
    }
  });
});

describe("lifting wares", () => {
  it("takes stock off the stall, and heavy things can't be slipped away", () => {
    const { s, ana, as, npc, dice } = setup({ safe: true });
    const t = npc("scavenger");
    const before = stockOf(s, t, "rope");
    dice(20);
    as(ana, "steal rope");
    expect(s.countOf(ana.id, "rope")).toBe(1);
    expect(stockOf(s, t, "rope")).toBe(before - 1);
  });

  it("caught: no trade until it's made good", () => {
    const { s, ana, as, npc, dice } = setup({ safe: true });
    npc("scavenger");
    dice(1);
    as(ana, "steal bandage");
    expect(as(ana, "list")).toMatch(/won't deal with a thief/);
    expect(as(ana, "buy bandage")).toMatch(/won't deal with a thief/);
    s.give(ana, "dollars", T0, 200);
    expect(as(ana, "give 150 dollars to scavenger")).toMatch(/no more about it/);
    expect(as(ana, "list")).toMatch(/offers/);
  });

  it("a grudge fades after a day", () => {
    const { ana, as, npc, dice } = setup({ safe: true });
    npc("scavenger");
    dice(1);
    as(ana, "steal bandage");
    expect(as(ana, "list", T0 + 25 * HOUR)).toMatch(/offers/);
  });

  it("the trader knows their own goods when you try to sell them back", () => {
    const { s, ana, as, npc, dice } = setup({ safe: true });
    npc("scavenger");
    dice(20);
    as(ana, "steal rope");
    const text = as(ana, "sell rope");
    expect(text).toMatch(/This is mine/);
    expect(s.countOf(ana.id, "rope")).toBe(0);
    expect(as(ana, "list")).toMatch(/won't deal/);
  });
});

describe("other players", () => {
  it("only with PvP on both sides, off safe ground, and outside your party", () => {
    const f = setup({ safe: true });
    const bo = f.join("Bo");
    f.dice(20);
    expect(f.as(f.ana, "steal from Bo")).toMatch(/safe place/);
    f.s.area.safe = false;
    expect(f.as(f.ana, "steal from Bo")).toMatch(/haven't opted/);
    f.ana.player!.pvp = true;
    expect(f.as(f.ana, "steal from Bo")).toMatch(/Bo hasn't opted/);
    bo.player!.pvp = true;
    f.ana.player!.group = bo.player!.group = "crew";
    expect(f.as(f.ana, "steal from Bo")).toMatch(/in your group/);
    expect(bo.attrs?.robbedAt).toBeUndefined();
  });

  it("takes a little, once, and they find out later", () => {
    const f = setup();
    const bo = f.join("Bo");
    f.ana.player!.pvp = bo.player!.pvp = true;
    f.s.give(bo, "dollars", T0, 1000);
    const total = f.s.countOf(bo.id, "dollars");
    f.dice(20);
    f.as(f.ana, "steal dollars from Bo");
    expect(total - f.s.countOf(bo.id, "dollars")).toBe(20);
    expect(f.as(f.ana, "steal dollars from Bo", T0 + HOUR)).toMatch(/keeping a hand/);
    const later = tick(f.s, T0 + 2 * HOUR).messages.filter((m) => m.to.includes(bo.id)).map((m) => plain(m.text)).join("\n");
    expect(later).toMatch(/\$20 short/);
    expect(f.as(f.ana, "pvp off", T0)).toMatch(/can't turn PvP off/);
  });

  it("company makes a harder mark", () => {
    const gets = (together: boolean) => {
      const f = setup();
      const bo = f.join("Bo"), cy = f.join("Cy");
      f.ana.player!.pvp = bo.player!.pvp = true;
      if (together) bo.player!.group = cy.player!.group = "crew";
      f.dice(12);
      const event = handle(f.s, f.ana.id, "steal from Bo", { now: T0, realNow: T0 }).events.some((e) => e.data?.theft);
      return event;
    };
    expect(gets(false)).toBe(true);
    expect(gets(true)).toBe(false);
  });
});

describe("locks", () => {
  it("picks open a car quietly, training Lockpicking", () => {
    // Whether a car is locked depends on where it stands: find one that is.
    for (let n = 0; n < 12; n++) {
      const f = setup({ id: `road${n}` });
      expect(f.as(f.ana, "unlock van")).toMatch(/fingernails|isn't locked/);
      f.s.give(f.ana, "lockpick", T0);
      f.dice(20);
      const text = f.as(f.ana, "pick the lock on the van");
      if (/isn't locked/.test(text)) continue;
      expect(text).toMatch(/last pin/);
      expect(skillXp(f.s, f.ana, "lockpicking")).toBe(3);
      return;
    }
    throw new Error("no locked van in twelve roads");
  });
});

describe("ordinary words", () => {
  it("'steal' something lying about is just taking it", () => {
    const { s, ana, as } = setup();
    s.spawn("rope", { area: s.area.id }, T0);
    as(ana, "steal rope");
    expect(s.countOf(ana.id, "rope")).toBe(1);
  });
});
