import { beforeAll, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { barrierOn } from "../src/engine/building";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { priceFor } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { setGazetteer } from "../src/engine/hearsay";
import { plain } from "../src/engine/markup";
import { pronounsOf } from "../src/engine/pronouns";
import { SKILLS, skillLevel, powerThreshold, skillXp } from "../src/engine/progression";
import { heldAgainst, opinionOf, relationship } from "../src/engine/relationships";
import { deedsOf } from "../src/engine/reputation";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { AreaDef, Entity, Skill } from "../src/engine/types";
import { getArea } from "../src/world/world";

beforeAll(() => setWorldLookup(getArea));

const T0 = 1000 * HOUR + 12 * HOUR;
const road: AreaDef = { id: "road", name: "Road", desc: "A road.", region: "r", outdoor: false, tags: ["lit", "fire"], exits: [{ dir: "north", to: "elsewhere" }],
  scenery: [{ name: "a blue van", keywords: ["van"], desc: "A van." }] };

/** Rolls are fractions of the die here: 20 always, 1 always, or a list. */
function setup(area: Partial<AreaDef> = {}, roll = 10) {
  const s = new AreaState({ ...structuredClone(road), ...area }, withConfig({ minds: { enabled: false }, npcs: { variety: false } }), scripted([roll]));
  initArea(s, T0);
  const join = (name: string) => { const p = newPlayer(s, name, T0); login(s, p.id, T0); return p; };
  const ana = join("Ana");
  const out = (p: Entity, line: string, now = T0) => handle(s, p.id, line, { now, realNow: now });
  const as = (p: Entity, line: string, now = T0) => out(p, line, now).messages
    .filter((m) => (m.to === "room" ? !m.except?.includes(p.id) : m.to.includes(p.id))).map((m) => plain(m.text)).join("\n");
  const npc = (tpl: string) => s.spawn(tpl, { area: s.area.id }, T0);
  const dice = (...n: number[]) => { s.rng = scripted(n); };
  const level = (p: Entity, skill: Skill, n: number) => { (p.skills ??= {})[skill] = { xp: powerThreshold(s, n) }; };
  return { s, ana, join, as, out, npc, dice, level };
}

describe("coercion", () => {
  it("gets a little money out of somebody, who remembers it and tells people", () => {
    const { s, ana, as, npc, dice } = setup();
    const mark = npc("survivor");
    const before = opinionOf(mark, ana, T0);
    dice(20);
    const had = s.countOf(ana.id, "dollars");
    expect(as(ana, "threaten survivor for money")).toMatch(/You have \$/);
    expect(s.countOf(ana.id, "dollars")).toBeGreaterThan(had);
    expect(opinionOf(mark, ana, T0)).toBeLessThan(before - 15);
    expect(heldAgainst(mark, ana, T0)).toBeGreaterThan(0);
    expect(deedsOf(ana)).toMatchObject([{ kind: "violence", text: expect.stringMatching(/^threatened /) }]);
    expect(skillXp(s, ana, "coercion")).toBe(3);
    // Not again today, and nothing changes for asking.
    const cash = s.countOf(ana.id, "dollars");
    as(ana, "threaten survivor for money", T0 + HOUR);
    expect(s.countOf(ana.id, "dollars")).toBe(cash);
    expect(as(ana, "reputation")).toContain("leaned on");
  });

  it("one named thing changes hands; a big ask at a stall is refused before any roll", () => {
    const { s, ana, as, npc, dice } = setup();
    const mark = npc("survivor");
    s.give(mark, "aspirin", T0);
    dice(20);
    as(ana, "intimidate survivor for aspirin");
    expect(s.countOf(ana.id, "aspirin")).toBeGreaterThan(0);
    const t = npc("scavenger");
    t.attrs!.sells = ["solar_charger"];
    const text = as(ana, "threaten scavenger for solar charger");
    expect(s.countOf(ana.id, "solar_charger")).toBe(0);
    expect(text).toContain("hard look");
    expect(relationship(t, ana)?.leanedAt).toBeUndefined();
  });

  it("failing makes an enemy of someone who'd fight, but not in a safe place; players can't be coerced", () => {
    for (const safe of [false, true]) {
      const { ana, as, npc, dice, join } = setup({ safe });
      const mark = npc("survivor");
      mark.npc!.threatResponse = "retaliate";
      dice(1);
      as(ana, "threaten survivor");
      expect(mark.attrs?.target).toBe(safe ? undefined : ana.id);
      join("Ben");
      expect(as(ana, "threaten Ben for money")).toContain("Tell them yourself");
    }
  });

  it("sends a wanderer away, but nobody who belongs there", () => {
    const { ana, as, out, npc, dice } = setup();
    const mark = npc("survivor");
    mark.npc!.roams = true;
    npc("scavenger");
    dice(20);
    expect(out(ana, "threaten survivor to leave").transfers.map((t) => t.to)).toEqual(["elsewhere"]);
    expect(as(ana, "threaten scavenger to leave")).toContain("belongs here");
  });
});

describe("persuasion", () => {
  it("lifts a low mood once in a while", () => {
    const { s, ana, as, npc, dice } = setup();
    const mark = npc("survivor");
    mark.npc!.mind = { mood: -40, fear: 0, hunger: 0, boredom: 0, home: "road", trail: [], updatedAt: T0 };
    dice(20);
    as(ana, "calm down survivor");
    expect(mark.npc!.mind!.mood).toBe(-25);
    as(ana, "calm survivor", T0 + MINUTE);
    expect(mark.npc!.mind!.mood).toBe(-25);
    expect(skillXp(s, ana, "persuasion")).toBe(3);
  });
});

describe("bartering", () => {
  it("moves prices with skill, for that player only, and never past what the trader would pay", () => {
    const { s, ana, join, npc, level } = setup();
    const ben = join("Ben"), t = npc("scavenger");
    const plainBuy = priceFor(s, t, "rope", "buy"), plainSell = priceFor(s, t, "rope", "sell");
    level(ana, "bartering", 17);
    expect(priceFor(s, t, "rope", "buy", undefined, ana)).toBeLessThan(plainBuy);
    expect(priceFor(s, t, "rope", "sell", undefined, ana)).toBeGreaterThan(plainSell);
    expect(priceFor(s, t, "rope", "buy", undefined, ben)).toBe(plainBuy);
    (t.npc!.mind ??= { mood: 100, fear: 0, hunger: 0, boredom: 0, home: "road", trail: [], updatedAt: T0 }).mood = 100;
    t.npc!.mind.relationships = { [ana.id]: { name: "Ana", kind: "player", opinion: 0, lastSeenAt: T0, memories: [], haggle: { at: T0, until: T0 + HOUR, off: 0.08 } } };
    s.now = T0;
    expect(priceFor(s, t, "rope", "buy", undefined, ana)).toBeGreaterThan(priceFor(s, t, "rope", "sell", undefined, ana));
    t.attrs!.fence = true;
    expect(priceFor(s, t, "rope", "buy", undefined, ana)).toBeGreaterThan(priceFor(s, t, "rope", "sell", { ...s.give(ana, "rope", T0), attrs: { stolen: {} } }, ana));
  });

  it("a haggle lasts an hour, and there's one a day in it", () => {
    const { s, ana, as, npc, dice } = setup();
    const t = npc("scavenger");
    s.now = T0;
    const before = () => priceFor(s, t, "rope", "buy");
    dice(20);
    expect(as(ana, "haggle")).toContain("better");
    expect(priceFor(s, t, "rope", "buy", undefined, ana)).toBeLessThan(before());
    expect(as(ana, "haggle with scavenger", T0 + 2 * MINUTE)).toContain("Don't push it");
    s.now = T0 + 2 * HOUR;
    expect(priceFor(s, t, "rope", "buy", undefined, ana)).toBe(before());
    dice(1);
    as(ana, "haggle", T0 + 13 * HOUR);
    expect(relationship(t, ana)!.haggle!.off).toBeLessThan(0);
  });

  it("is learned by trading things worth having", () => {
    const { s, ana, as, npc } = setup();
    npc("scavenger");
    s.give(ana, "dollars", T0, 500);
    as(ana, "buy rope with dollars");
    expect(s.countOf(ana.id, "rope")).toBe(1);
    expect(skillXp(s, ana, "bartering")).toBe(3);
  });
});

describe("hacking", () => {
  it("runs on radio batteries too, and says so plainly when there's nothing here to hack", () => {
    const f = setup({ scenery: [{ name: "a ticket machine", keywords: ["ticket machine", "machine"], desc: "Dead." }] }, 20);
    f.s.give(f.ana, "radio_battery", T0);
    expect(f.as(f.ana, "hack ticket machine")).toContain("cash box");
    const g = setup();
    expect(g.as(g.ana, "hack")).toContain("nothing here to get into");
  });

  it("needs light to find the plug", () => {
    const f = setup({ tags: ["dark"], dark: true, scenery: [{ name: "a ticket machine", keywords: ["ticket machine", "machine"], desc: "Dead." }] } as Partial<AreaDef>, 20);
    f.s.give(f.ana, "battery_cells", T0);
    expect(f.as(f.ana, "hack ticket machine")).toContain("too dark");
  });

  const machine = { name: "the ticket machine", keywords: ["ticket machine", "machine"], desc: "It took money once." };
  const computer = { name: "the dispatch computer", keywords: ["computer", "dispatch"], desc: "Dead." };

  it("needs power, pays once, and leaves the battery spent", () => {
    const { s, ana, as, dice } = setup({ scenery: [machine] });
    expect(as(ana, "hack ticket machine")).toContain("battery pack");
    expect(skillXp(s, ana, "hacking")).toBe(0);
    s.give(ana, "battery_cells", T0);
    const had = s.countOf(ana.id, "dollars");
    dice(20);
    expect(as(ana, "hack ticket machine")).toContain("cash box");
    expect(s.countOf(ana.id, "dollars")).toBeGreaterThan(had);
    expect(s.countOf(ana.id, "battery_cells")).toBe(0);
    const now = s.countOf(ana.id, "dollars");
    as(ana, "hack ticket machine", T0 + HOUR);
    expect(s.countOf(ana.id, "dollars")).toBe(now);
  });

  it("a bad miss locks it, and a machine with money in it calls for help", () => {
    const { s, ana, as, out, dice } = setup({ scenery: [machine] });
    s.give(ana, "battery_cells", T0);
    dice(1);
    const o = out(ana, "hack ticket machine");
    expect(o.host).toContainEqual(expect.objectContaining({ type: "noise", kind: "alarm" }));
    expect(as(ana, "look ticket machine")).toContain("TOO MANY ATTEMPTS");
    expect(Object.keys(s.traces).some((k) => k.endsWith(":locked"))).toBe(true);
  });

  it("records put real places on the map, and a solar panel will run it", () => {
    setGazetteer(() => [{ id: "road", rooms: ["road"], name: "The Road", region: "r", names: ["The Road"] }, { id: "mill", rooms: ["mill"], name: "The Old Mill", region: "r", names: ["The Old Mill"] }]);
    const { s, ana, as, dice } = setup({ scenery: [computer] });
    s.give(ana, "solar_charger", T0);
    dice(20);
    expect(as(ana, "hack the computer")).toContain("The Old Mill");
    expect(ana.attrs!.heard).toMatchObject({ mill: "the dispatch computer" });
    setGazetteer(() => []);
  });

  it("a laptop is a puzzle once, and then helps with everything else", () => {
    const { s, ana, as, dice } = setup();
    const it = s.give(ana, "laptop", T0);
    s.give(ana, "battery_cells", T0);
    dice(20);
    expect(as(ana, "hack laptop")).toContain("You're in");
    expect(it.attrs!.unlocked).toBe(true);
    const near = setup({ scenery: [computer] });
    const tries = (laptop: boolean) => {
      const f = setup({ scenery: [computer] });
      f.s.give(f.ana, "battery_cells", T0);
      if (laptop) (f.s.give(f.ana, "laptop", T0).attrs ??= {}).unlocked = true;
      f.dice(10);
      return f.as(f.ana, "hack computer").includes("You're in");
    };
    expect(near.ana).toBeDefined();
    expect([tries(false), tries(true)]).toEqual([false, true]);
  });

  it("leaves chopping and slashing to the axe", () => {
    const { ana, as, npc } = setup();
    npc("raider");
    expect(as(ana, "hack raider")).not.toContain("nothing like that");
    expect(as(ana, "hack computer")).toContain("nothing like that");
  });
});

describe("first aid", () => {
  it("a stranger patched up is grateful, once in a while, and word gets round", () => {
    const { s, ana, as, npc } = setup();
    const mark = npc("survivor");
    s.give(ana, "bandage", T0); s.give(ana, "bandage", T0);
    mark.stats!.hp = 3;
    const before = opinionOf(mark, ana, T0);
    as(ana, "bandage survivor");
    const after = opinionOf(mark, ana, T0);
    expect(after).toBeGreaterThan(before + 5);
    expect(deedsOf(ana)).toMatchObject([{ kind: "kindness", text: expect.stringMatching(/^patched up /) }]);
    mark.stats!.hp = 3;
    as(ana, "bandage survivor", T0 + HOUR);
    expect(opinionOf(mark, ana, T0)).toBe(after);
  });

  it("skill eases sickness, and gets a friend up in better shape", () => {
    const { s, ana, join, as, level } = setup();
    const ben = join("Ben");
    const down = () => { ben.stats!.hp = 0; ben.conditions = { unconsciousUntil: T0 + HOUR }; };
    down(); as(ana, "revive Ben"); const plainHp = ben.stats!.hp;
    level(ana, "medicine", 10);
    down(); as(ana, "revive Ben"); expect(ben.stats!.hp).toBeGreaterThan(plainHp);
    ben.statuses = { sick: { until: T0 + 2 * HOUR, stacks: 1, since: T0, at: T0 } };
    s.give(ana, "bandage", T0);
    as(ana, "bandage Ben");
    expect(ben.statuses.sick!.until).toBe(T0 + HOUR);
    expect(as(ana, "diagnose Ben")).toMatch(/sick/i);
  });
});

describe("building, cooking and the rest", () => {
  it("a better builder's barricade is stronger, and can be reinforced", () => {
    const { s, ana, as, level } = setup();
    level(ana, "building", 5);
    for (const id of ["plank", "plank", "plank", "claw_hammer"]) s.give(ana, id, T0);
    s.give(ana, "nails", T0, 5);
    as(ana, "build barricade north");
    const exit = s.area.exits[0]!;
    expect(barrierOn(s, exit)!.b.hp).toBe(Math.round(s.config.building.barricadeHp * 1.4));
    const key = barrierOn(s, exit)!.key;
    s.worldFlags[key] = JSON.stringify({ ...barrierOn(s, exit)!.b, hp: 5 });
    as(ana, "repair barricade", T0 + MINUTE);
    expect(barrierOn(s, exit)!.b.hp).toBe(27);
    expect(s.countOf(ana.id, "plank")).toBe(0);
    expect(skillXp(s, ana, "building")).toBeGreaterThan(powerThreshold(s, 5));
  });

  it("a cook with some practice makes a stew of whatever there is, dangerous mushrooms and all", () => {
    const { s, ana, as, level } = setup();
    s.give(ana, "jerky", T0); s.give(ana, "pale_mushrooms", T0);
    const tins = s.countOf(ana.id, "jerky");
    as(ana, "cook jerky and pale mushrooms");
    expect(s.countOf(ana.id, "improvised_stew")).toBe(0);
    expect(s.countOf(ana.id, "jerky")).toBe(tins);
    level(ana, "cooking", 2);
    as(ana, "cook jerky and pale mushrooms");
    const bowls = s.held(ana.id).filter((e) => e.template === "improvised_stew");
    expect(bowls).toHaveLength(2);
    expect(bowls[0]!.attrs!.effects).toBeDefined();
    expect(s.countOf(ana.id, "jerky")).toBe(tins - 1);
  });

  it("nobody loses what they had when a skill is split in two", () => {
    const { s, ana, npc, level } = setup();
    level(ana, "marksmanship", 6);
    expect(skillLevel(s, ana, "archery")).toBeGreaterThanOrEqual(3);
    const r = npc("raider");
    expect(skillLevel(s, r, "archery")).toBe(skillLevel(s, r, "marksmanship"));
    expect(Object.keys(SKILLS)).toHaveLength(20);
  });
});

describe("describing yourself, and inspecting", () => {
  it("says what you're like in words, without the numbers", () => {
    const { ana, as, level } = setup();
    expect(as(ana, "inspect self")).toContain("Nothing much sets you apart yet");
    Object.assign(ana.stats!, { str: 17, end: 14 });
    level(ana, "bartering", 4); level(ana, "archery", 3); level(ana, "stealth", 2); level(ana, "cooking", 1);
    const text = as(ana, "inspect self");
    expect(text).toContain("You're good with bartering and archery, fit, muscled, and stealthy.");
    expect(text).toContain("getting the hang of cooking");
    expect(text).not.toMatch(/STR|\d+\/\d+/);
    for (const line of ["look me", "inspect me", "inspect myself", "who am i", "inspect Ana", "examine self"]) expect(as(ana, line)).toContain("good with bartering");
    expect(as(ana, "score")).toContain("good with bartering");
    level(ana, "bartering", 17); level(ana, "archery", 12); level(ana, "stealth", 14);
    expect(as(ana, "inspect self")).toContain("You're legendary with bartering, superb with archery, fit, muscled, and remarkably stealthy.");
    expect(as(ana, "score")).not.toMatch(/STR|AGI/);
  });

  it("works when you're down", () => {
    const { ana, as } = setup();
    ana.stats!.hp = 0; ana.conditions = { unconsciousUntil: T0 + HOUR };
    expect(as(ana, "inspect self")).toContain("out cold");
  });

  it("sizes people up, better with a better eye, and never changes anything", () => {
    const { s, ana, as, npc, level } = setup();
    const r = npc("raider");
    Object.assign(r.stats!, { str: 17 }); level(r, "lockpicking", 5);
    const dull = as(ana, "inspect raider");
    expect(dull).toContain("muscled");
    expect(dull).not.toContain("locks");
    expect(["bet on yourself", "close thing", `could take ${pronounsOf(r).object}`].some(words => dull.includes(words))).toBe(true);
    level(ana, "perception", 6);
    const before = JSON.stringify([...s.entities.values()].filter((e) => e.id !== ana.id));
    expect(as(ana, "inspect raider")).toContain("locks");
    expect(JSON.stringify([...s.entities.values()].filter((e) => e.id !== ana.id))).toBe(before);
  });

  it("compares things with what you're using, and says what they could become", () => {
    const { s, ana, as } = setup();
    s.give(ana, "knife", T0); as(ana, "wield knife");
    s.give(ana, "pipe", T0);
    expect(as(ana, "inspect pipe")).toMatch(/than your|as your/);
    s.give(ana, "plank", T0);
    expect(as(ana, "inspect plank")).toContain("You could make something of it");
  });

  it("takes in a place, a way out, and scenery", () => {
    const { ana, as } = setup();
    const here = as(ana, "inspect here");
    expect(here).toContain("the blue van");
    expect(here).toContain("a fire to cook on");
    expect(here).toContain("north");
    expect(as(ana, "inspect north")).toMatch(/north/i);
    expect(as(ana, "inspect van")).toContain("A van.");
  });
});
