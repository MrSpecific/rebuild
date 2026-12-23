import { beforeAll, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { priceFor } from "../src/engine/economy";
import { handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { questLog, startQuest, QUESTS } from "../src/engine/quests";
import { deedsOf } from "../src/engine/reputation";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { THIEVES } from "../src/engine/thieves";
import type { AreaDef, Entity, Outcome } from "../src/engine/types";
import { findRoute } from "../src/engine/bookmarks";
import { getArea } from "../src/world/world";

beforeAll(() => setWorldLookup(getArea));

const T0 = 1000 * HOUR + 12 * HOUR;
const road: AreaDef = { id: "road", name: "Road", desc: "A road.", region: "r", outdoor: false, tags: ["lit"], exits: [{ dir: "north", to: "elsewhere" }] };

function setup(area: Partial<AreaDef> = {}) {
  const s = new AreaState({ ...structuredClone(road), ...area }, withConfig({ minds: { enabled: false }, npcs: { variety: false } }), scripted([1]));
  s.quests = QUESTS;
  initArea(s, T0);
  const join = (name: string) => { const p = newPlayer(s, name, T0); login(s, p.id, T0); p.player!.xp = 5000; for (const i of s.held(p.id)) s.remove(i.id); return p; };
  const ana = join("Ana");
  const text = (p: Entity, out: Outcome) => out.messages.filter((m) => (m.to === "room" ? !m.except?.includes(p.id) : m.to.includes(p.id))).map((m) => plain(m.text)).join("\n");
  const as = (p: Entity, line: string, now = T0) => text(p, handle(s, p.id, line, { now, realNow: now }));
  const dice = (...n: number[]) => { s.rng = scripted(n); };
  /** A minute-by-minute stretch with the player at the keys. */
  const pass = (from: number, minutes: number, p = ana) => {
    const lines: string[] = [], transfers: { entity: string; to: string }[] = [];
    for (let m = 1; m <= minutes; m++) {
      const now = from + m * MINUTE;
      for (const o of s.onlinePlayers()) o.player!.activeAt = now;
      const out = tick(s, now, now);
      lines.push(text(p, out)); transfers.push(...out.transfers); for (const x of out.transfers) s.extract(x.entity);
    }
    return { text: lines.filter(Boolean).join("\n"), transfers };
  };
  const thief = () => s.spawn("pickpocket", { area: s.area.id }, T0);
  return { s, ana, as, dice, pass, thief, join };
}
const knife = (f: ReturnType<typeof setup>) => f.s.give(f.ana, "lockpick", T0);

describe("thieves who aren't players", () => {
  it("come closer first, then take one small thing, are missed, and leave by a way you can follow", () => {
    const f = setup(), thief = f.thief(), item = knife(f);
    f.dice(1); // moves in at once
    expect(f.pass(T0, 1).text).toMatch(/you\./);
    expect(item.loc.in).toBe(f.ana.id);
    f.dice(20);
    f.pass(T0 + MINUTE, 3);
    expect(item.loc.in).toBe(thief.id);
    const later = f.pass(T0 + 4 * MINUTE, 6);
    expect(later.transfers).toMatchObject([{ entity: thief.id, to: "elsewhere" }]);
    expect(later.text).toContain("Somebody has been in your things.");
    expect(later.text).toMatch(/the chatty traveller, who went north/);
  });

  it("think better of it when you look at them, or speak to them, and leave you alone after", () => {
    for (const line of ["look traveller", "talk traveller"]) {
      const f = setup(), thief = f.thief(), item = knife(f);
      f.dice(1);
      f.pass(T0, 1);
      expect(thief.attrs!.eyeing).toBeDefined();
      f.as(f.ana, line, T0 + MINUTE);
      expect(thief.attrs!.eyeing).toBeUndefined();
      f.dice(1);
      f.pass(T0 + MINUTE, 20);
      expect(item.loc.in).toBe(f.ana.id);
    }
  });

  it("are always noticed when they miss, and hitting them for it isn't held against you", () => {
    const f = setup(), thief = f.thief(), item = knife(f);
    f.dice(1);
    const seen = f.pass(T0, 4);
    expect(seen.text).toContain("Fingers at your pocket");
    expect(item.loc.in).toBe(f.ana.id);
    f.as(f.ana, "attack traveller", T0 + 4 * MINUTE);
    expect(deedsOf(f.ana).some((d) => d.kind === "violence")).toBe(false);
    expect(thief.attrs!.tried).toEqual([f.ana.id]);
  });

  it("company makes you harder to rob", () => {
    const got = (friends: number) => {
      const f = setup(), item = knife(f);
      f.thief();
      f.ana.player!.group = "g";
      for (let i = 0; i < friends; i++) f.join(["Ben", "Cal", "Dee"][i]!).player!.group = "g";
      f.dice(1);
      f.pass(T0, 1);
      f.dice(11);
      f.pass(T0 + MINUTE, 3);
      return item.loc.in !== f.ana.id;
    };
    expect(got(0)).toBe(true);
    expect(got(3)).toBe(false);
  });

  it("never bother safe places, newcomers, the idle, or things people need", () => {
    const quiet = (prep: (f: ReturnType<typeof setup>) => void, area: Partial<AreaDef> = {}) => {
      const f = setup(area), thief = f.thief();
      prep(f);
      f.dice(1);
      f.pass(T0, 1);
      return thief.attrs!.eyeing === undefined;
    };
    expect(quiet(knife)).toBe(false);
    expect(quiet(knife, { safe: true })).toBe(true);
    expect(quiet((f) => { knife(f); f.ana.player!.xp = 0; })).toBe(true);
    expect(quiet((f) => { f.s.give(f.ana, "bandage", T0); f.s.give(f.ana, "canned_food", T0); f.s.give(f.ana, "flashlight", T0); f.s.give(f.ana, "dollars", T0, 15); })).toBe(true);
    const f = setup(); const thief = f.thief(); knife(f); f.dice(1);
    f.ana.player!.activeAt = T0 - 24 * HOUR;
    tick(f.s, T0 + MINUTE, T0 + MINUTE);
    expect(thief.attrs!.eyeing).toBeUndefined();
  });

  it("take a few dollars at most, and only from people with some to spare", () => {
    const f = setup(), thief = f.thief();
    f.s.give(f.ana, "dollars", T0, 400);
    f.dice(1);
    f.pass(T0, 1);
    f.dice(20);
    f.pass(T0 + MINUTE, 3);
    expect(f.s.countOf(f.ana.id, "dollars")).toBe(390);
    f.as(f.ana, "accuse traveller", T0 + 4 * MINUTE);
    expect(f.s.countOf(f.ana.id, "dollars")).toBe(400);
    expect(thief.attrs!.took).toEqual([]);
  });
});

describe("getting it back", () => {
  const robbed = () => {
    const f = setup(), thief = f.thief(), item = knife(f);
    f.dice(1); f.pass(T0, 1); f.dice(20); f.pass(T0 + MINUTE, 3);
    expect(item.loc.in).toBe(thief.id);
    return { ...f, thief, item, now: T0 + 4 * MINUTE };
  };

  it("by facing them with it; a bad try only sends them next door", () => {
    const a = robbed();
    expect(a.as(a.ana, "accuse traveller", a.now)).toContain("lockpick");
    expect(a.item.loc.in).toBe(a.ana.id);
    expect(a.item.attrs!.stolen).toBeUndefined();
    expect(a.ana.attrs!.lost).toBeUndefined();
    expect(a.ana.attrs!.missed).toBeUndefined();
    const b = robbed();
    b.dice(1);
    const out = handle(b.s, b.ana.id, "accuse traveller", { now: b.now, realNow: b.now });
    expect(out.transfers).toMatchObject([{ entity: b.thief.id, to: "elsewhere" }]);
    expect(b.item.loc.in).toBe(b.thief.id);
  });

  it("by picking their pocket, which is nobody's crime", () => {
    const f = robbed();
    f.dice(20);
    expect(f.as(f.ana, "steal from traveller", f.now)).toContain("back where it belongs");
    expect(f.item.loc.in).toBe(f.ana.id);
    const g = robbed();
    g.dice(1);
    g.as(g.ana, "steal from traveller", g.now);
    expect(deedsOf(g.ana)).toEqual([]);
  });

  it("from their body", () => {
    const f = robbed();
    f.thief.stats!.hp = 1;
    f.thief.stats!.agi = 1;
    let now = f.now;
    for (let i = 0; i < 6 && f.s.get(f.thief.id); i++) { now += 10_000; f.dice(20); f.as(f.ana, "attack traveller", now); if (f.s.get(f.thief.id)?.conditions?.unconsciousUntil) break; }
    f.as(f.ana, f.s.get(f.thief.id) ? "take all from traveller" : "take all from corpse", now + 1000);
    f.as(f.ana, "collect all", now + 2000);
    expect(f.item.loc.in).toBe(f.ana.id);
    expect(f.ana.attrs!.lost).toBeUndefined();
  });

  it("from a fence once it's been sold on, for half the asking price, once", () => {
    const f = robbed();
    const late = f.now + THIEVES.sellHours * HOUR;
    f.pass(late, 1);
    expect(f.s.get(f.item.id)).toBeUndefined();
    const fence = f.s.spawn("pdx_fence", { area: "road" }, late);
    (fence.attrs!.sells as string[]).splice(0, 1); // not a lockpick on the shelf
    f.s.give(f.ana, "dollars", late, 200);
    expect(f.as(f.ana, "list", late)).toContain("something you know");
    expect(f.as(f.ana, "buy lockpick", late)).toContain("You buy back");
    expect(f.s.countOf(f.ana.id, "lockpick")).toBe(1);
    expect(f.as(f.ana, "list", late)).not.toContain("something you know");
  });
});

describe("the fence", () => {
  it("pays more for goods with a history, but never more than they'd cost", () => {
    const f = setup(), fence = f.s.spawn("pdx_fence", { area: "road" }, T0);
    const clean = f.s.give(f.ana, "claw_hammer", T0), hot = f.s.give(f.ana, "claw_hammer", T0);
    hot.attrs = { ...hot.attrs, stolen: { from: "x", name: "someone", at: T0 } };
    expect(priceFor(f.s, fence, "claw_hammer", "sell", hot)).toBeGreaterThan(priceFor(f.s, fence, "claw_hammer", "sell", clean));
    expect(priceFor(f.s, fence, "claw_hammer", "sell", hot)).toBeLessThan(priceFor(f.s, fence, "claw_hammer", "buy"));
  });

  it("lives under Old Town, out of sight of the street", () => {
    expect(getArea("pdx_lamp_room")!.exits.map((x) => x.to)).toEqual(["pdx_tunnels"]);
    expect(findRoute("pdx_pioneer_square", "pdx_lamp_room")).toBeUndefined();
  });

  it("theft jobs count quiet thefts from the right people, for whoever did the distracting too", () => {
    const f = setup(), ben = f.join("Ben");
    for (const p of [f.ana, ben]) { startQuest(QUESTS.pdx_light_fingers!, p); startQuest(QUESTS.pdx_rust_pockets!, p); }
    const survivor = f.s.spawn("survivor", { area: "road" }, T0);
    f.dice(1);
    f.as(f.ana, "steal from survivor");
    expect(questLog(f.ana).pdx_light_fingers!.counts).toEqual([0]);
    delete survivor.attrs!.wary;
    f.dice(20);
    f.as(ben, "distract survivor", T0 + 30 * MINUTE);
    survivor.attrs!.distracted = { by: ben.id, until: T0 + 60 * MINUTE };
    f.as(f.ana, "steal from survivor", T0 + 31 * MINUTE);
    expect(questLog(f.ana).pdx_light_fingers!.counts).toEqual([1]);
    expect(questLog(ben).pdx_light_fingers!.counts).toEqual([1]);
    expect(questLog(f.ana).pdx_rust_pockets!.counts).toEqual([0]);
    expect(TEMPLATES.pdx_fence!.attrs!.quests).toContain("pdx_rust_pockets");
  });
});
