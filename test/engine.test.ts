import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { arrive, handle, initArea, login, logout, newPlayer, tick } from "../src/engine/engine";
import { PLOTS, advancePlot, startPlot } from "../src/engine/quests";
import { mulberry32, scripted, type Rng } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { plain } from "../src/engine/markup";
import type { Entity, Outcome } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR;

function area(id: string, rng: Rng = mulberry32(7), cfg = withConfig()) {
  const s = new AreaState(getArea(id)!, cfg, rng);
  s.zones = ZONES;
  initArea(s, T0);
  return s;
}

function player(s: AreaState, name: string, now = T0): Entity {
  const p = newPlayer(s, name, now);
  login(s, p.id, now);
  return p;
}

const ctx = (now = T0, realNow = now) => ({ now, realNow });

/** All text a given entity would see from an outcome. */
function seen(s: AreaState, o: Outcome, id: string): string {
  return o.messages
    .filter((m) => (m.to === "room" ? !m.except?.includes(id) && s.get(id)?.loc.area === s.area.id : m.to.includes(id)))
    .map((m) => plain(m.text))
    .join("\n");
}

function npcs(s: AreaState, template: string) {
  return s.here().filter((e) => e.template === template && e.kind === "npc");
}

describe("perception and talk", () => {
  it("describes the room with exits, NPCs and fixtures", () => {
    const s = area("camp_bunker");
    const a = player(s, "Ana");
    const o = handle(s, a.id, "look", ctx());
    const text = seen(s, o, a.id);
    expect(text).toContain("The Bunker");
    expect(text).toContain("Exits: up");
    expect(text).toContain("steel supply locker");
  });

  it("announces say to others in the area but not to the speaker", () => {
    const s = area("camp_bunker");
    // This checks player chat routing; residents can independently answer greetings.
    for (const e of s.here()) if (e.npc) s.remove(e.id);
    const a = player(s, "Ana");
    const b = player(s, "Ben");
    const o = handle(s, a.id, "say hello there", ctx());
    expect(seen(s, o, a.id)).toBe('You say, "hello there"');
    expect(seen(s, o, b.id)).toBe('Ana says, "hello there"');
    expect(o.events[0]?.type).toBe("say");
  });

  it("routes shout, tell and mail to the host", () => {
    const s = area("main_street");
    const a = player(s, "Ana");
    expect(handle(s, a.id, "shout anyone there?", ctx()).host[0]).toMatchObject({ type: "shout", areas: ["camp_square", "pharmacy", "feed_store", "overpass"] });
    expect(handle(s, a.id, "tell ben hi", ctx()).host[0]).toMatchObject({ type: "tell", to: "ben", text: "hi" });
    expect(handle(s, a.id, "mail send ben Meet up: at the bunker", ctx()).host[0]).toMatchObject({ type: "mail", action: "send", subject: "Meet up", body: "at the bunker" });
  });

  it("hands unknown actions to the game master", () => {
    const s = area("camp_bunker");
    const a = player(s, "Ana");
    expect(handle(s, a.id, "juggle three cans", ctx()).host[0]).toEqual({ type: "gm", player: "Ana", text: "juggle three cans" });
  });
});

describe("follow-up questions", () => {
  it("answers 'Bandage whom?' with the next line, and understands 'my wounds'", () => {
    const s = area("camp_bunker");
    const a = player(s, "Ana");
    const b = player(s, "Ash");
    s.give(a, "bandage", T0);
    b.stats!.hp = 5;
    expect(seen(s, handle(s, a.id, "bandage the stranger", ctx()), a.id)).toContain("Bandage whom?");
    const o = handle(s, a.id, "Ash", ctx(T0, T0 + 5000));
    expect(seen(s, o, a.id)).toContain("You bandage Ash's wounds");
    expect(b.stats!.hp).toBeGreaterThan(5);
    a.stats!.hp = 5;
    expect(seen(s, handle(s, a.id, "bandage my wounds", ctx()), a.id)).toContain("You bandage yourself");
    expect(seen(s, handle(s, b.id, "bandage myself", ctx()), b.id)).toContain("You bandage yourself");
  });

  it("treats a real command as a new command, supports cancel, and expires", () => {
    const s = area("pharmacy");
    // Test the missing-target prompt, regardless of who now lives at the pharmacy.
    for (const e of s.here()) if (e.npc) s.remove(e.id);
    const a = player(s, "Ana");
    handle(s, a.id, "talk", ctx());
    expect(seen(s, handle(s, a.id, "look", ctx()), a.id)).toContain("Looted Pharmacy");
    handle(s, a.id, "talk", ctx());
    expect(seen(s, handle(s, a.id, "cancel", ctx()), a.id)).toContain("never mind");
    handle(s, a.id, "talk", ctx(T0, 0));
    expect(handle(s, a.id, "nobody special", ctx(T0, 10 * MINUTE)).host[0]).toMatchObject({ type: "gm" });
  });

  it("answers 'Go where?' with a direction", () => {
    const s = area("camp_bunker");
    const a = player(s, "Ana");
    expect(seen(s, handle(s, a.id, "go", ctx()), a.id)).toContain("Go where?");
    expect(handle(s, a.id, "up", ctx()).transfers).toHaveLength(1);
  });
});

describe("movement and vitals", () => {
  it("moves through exits with a transfer, and followers come along", () => {
    const s = area("camp_bunker");
    const a = player(s, "Ana");
    const b = player(s, "Ben");
    handle(s, b.id, "follow ana", ctx());
    const o = handle(s, a.id, "up", ctx());
    expect(o.transfers.map((t) => t.entity).sort()).toEqual([a.id, b.id].sort());
    expect(o.transfers[0]).toMatchObject({ to: "camp_square", dir: "up" });
  });

  it("needs a group of two to open the warehouse shutter", () => {
    const s = area("overpass", mulberry32(1), withConfig({ combat: { npcAggroRoll: 99 } }));
    const a = player(s, "Ana");
    expect(seen(s, handle(s, a.id, "east", ctx()), a.id)).toContain("needs 2 people");
    const b = player(s, "Ben");
    handle(s, a.id, "group invite ben", ctx());
    handle(s, b.id, "group accept", ctx());
    const o = handle(s, a.id, "east", ctx());
    expect(o.transfers).toHaveLength(1);
    expect(seen(s, o, b.id)).toContain("heave the way east open");
  });

  it("forces a stop when exhausted or starving, and resting restores energy", () => {
    const s = area("main_street");
    const a = player(s, "Ana");
    a.needs!.energy = 2;
    expect(seen(s, handle(s, a.id, "west", ctx()), a.id)).toContain("exhausted");
    handle(s, a.id, "sleep", ctx());
    const later = T0 + 3 * HOUR;
    handle(s, a.id, "score", ctx(later));
    expect(a.needs!.energy).toBeGreaterThan(90);
    handle(s, a.id, "wake", ctx(later));
    a.needs!.hunger = 99;
    expect(seen(s, handle(s, a.id, "west", ctx(later)), a.id)).toContain("too weak from hunger");
    handle(s, a.id, "eat can", ctx(later));
    expect(a.needs!.hunger).toBeLessThan(70);
    expect(handle(s, a.id, "west", ctx(later)).transfers).toHaveLength(1);
  });

  it("keeps needs gentle while a player is offline", () => {
    const s = area("camp_bunker");
    const a = player(s, "Ana");
    logout(s, a.id, T0);
    const hunger = a.needs!.hunger;
    tick(s, T0 + 48 * HOUR);
    expect(a.needs!.hunger).toBeLessThan(s.config.needs.warnAt);
    login(s, a.id, T0 + 48 * HOUR);
    tick(s, T0 + 50 * HOUR);
    expect(a.needs!.hunger).toBeGreaterThan(hunger);
  });

  it("rate-limits fast travel and charges energy and hunger", () => {
    const s = area("camp_square");
    const a = player(s, "Ana");
    const o = handle(s, a.id, "travel riverside", ctx(T0, 0));
    expect(o.transfers[0]).toMatchObject({ to: "river_landing" });
    expect(a.needs!.energy).toBeLessThan(80);
    const again = handle(s, a.id, "travel riverside", ctx(T0, 10 * MINUTE));
    expect(again.transfers).toHaveLength(0);
    expect(seen(s, again, a.id)).toMatch(/again in 20 minute/);
  });
});

describe("items", () => {
  it("takes, drops, puts and wields", () => {
    const s = area("feed_store");
    const a = player(s, "Ana");
    handle(s, a.id, "get rope", ctx());
    expect(s.contents(a.id).some((i) => i.template === "rope")).toBe(true);
    handle(s, a.id, "drop rope", ctx());
    expect(s.here().some((i) => i.template === "rope")).toBe(true);
    handle(s, a.id, "get all", ctx());
    expect(s.countOf(a.id, "grain")).toBe(2);
  });

  it("locks claimed lockers to a group", () => {
    const s = area("camp_bunker");
    const a = player(s, "Ana");
    const b = player(s, "Ben");
    const c = player(s, "Cy");
    handle(s, a.id, "group invite ben", ctx());
    handle(s, b.id, "accept", ctx());
    handle(s, a.id, "claim locker", ctx());
    handle(s, a.id, "put bandage in locker", ctx());
    expect(seen(s, handle(s, c.id, "get bandage from locker", ctx()), c.id)).toContain("locked");
    handle(s, b.id, "get bandage from locker", ctx());
    expect(s.countOf(b.id, "bandage")).toBe(2);
  });

  it("needs two people to haul the generator", () => {
    const s = area("warehouse");
    const a = player(s, "Ana");
    expect(seen(s, handle(s, a.id, "get generator", ctx()), a.id)).toContain("too heavy");
    const b = player(s, "Ben");
    handle(s, a.id, "group invite ben", ctx());
    handle(s, b.id, "accept", ctx());
    handle(s, a.id, "get generator", ctx());
    expect(s.countOf(a.id, "generator")).toBe(1);
  });

  it("buys and sells with a trader", () => {
    const s = area("camp_square");
    const a = player(s, "Ana");
    const cash = s.countOf(a.id, "dollars");
    handle(s, a.id, "buy rope with cash", ctx());
    expect(s.countOf(a.id, "rope")).toBe(1);
    const left = s.countOf(a.id, "dollars");
    expect(left).toBeLessThan(cash);
    handle(s, a.id, "sell rope for cash", ctx());
    expect(s.countOf(a.id, "dollars")).toBeGreaterThan(left);
    expect(s.countOf(a.id, "dollars")).toBeLessThan(cash); // traders buy low and sell high
  });

  it("co-op crafting needs a groupmate", () => {
    const s = area("camp_bunker");
    const a = player(s, "Ana");
    s.give(a, "rag", T0);
    expect(seen(s, handle(s, a.id, "craft filter", ctx()), a.id)).toContain("2 people");
    const b = player(s, "Ben");
    handle(s, a.id, "group invite ben", ctx());
    handle(s, b.id, "accept", ctx());
    handle(s, a.id, "craft filter", ctx());
    expect(s.countOf(a.id, "filter_cartridge")).toBe(1);
  });

  it("finds supplies by searching, until the place is picked clean", () => {
    const s = area("pharmacy", scripted([20]));
    const a = player(s, "Ana");
    a.needs!.energy = 100;
    const before = s.contents(a.id).length;
    expect(seen(s, handle(s, a.id, "search", ctx()), a.id)).toContain("1) Quick look around");
    handle(s, a.id, "1", ctx());
    handle(s, a.id, "collect all", ctx());
    expect(s.contents(a.id).length).toBeGreaterThan(before);
    let last = "";
    for (let i = 0; i < 12; i++) { a.needs!.energy = 100; last = seen(s, handle(s, a.id, "search around", ctx(T0 + MINUTE)), a.id); }
    expect(last).toContain("picked clean");
  });
});

describe("combat", () => {
  it("kills an NPC, leaves a corpse with its belongings, and shares XP with the group", () => {
    const s = area("pharmacy", scripted([20]));
    const a = player(s, "Ana");
    const b = player(s, "Ben");
    handle(s, a.id, "group invite ben", ctx());
    handle(s, b.id, "accept", ctx());
    const dog = npcs(s, "feral_dog")[0]!;
    let now = T0;
    while (s.entities.has(dog.id)) {
      handle(s, a.id, "attack dog", ctx(now, now));
      now += 2000;
    }
    const corpse = s.here().find((e) => e.name.includes("carcass"))!;
    expect(corpse).toBeDefined();
    expect(s.contents(corpse.id).map((i) => i.template)).toContain("jerky");
    expect(corpse.attrs!.yields).toMatchObject({ hide: 1 });
    expect(a.player!.xp).toBeGreaterThan(0);
    expect(b.player!.xp).toBe(a.player!.xp);
  });

  it("gives a teamwork bonus to allies hitting the same target", () => {
    const s = area("pharmacy", scripted([10]));
    const a = player(s, "Ana");
    const b = player(s, "Ben");
    s.get(npcs(s, "feral_dog")[0]!.id)!.stats!.hp = 999;
    handle(s, a.id, "attack dog", ctx());
    const o = handle(s, b.id, "attack dog", ctx(T0 + 1000));
    expect(seen(s, o, b.id)).toContain("teamwork +2");
  });

  it("downs players instead of killing them, and friends can revive", () => {
    const s = area("pharmacy", scripted([20]));
    const a = player(s, "Ana");
    const b = player(s, "Ben");
    a.stats!.hp = 1;
    const dog = npcs(s, "feral_dog")[0]!;
    dog.attrs = { target: a.id };
    tick(s, T0);
    expect(a.conditions?.unconsciousUntil).toBeGreaterThan(T0);
    expect(seen(s, handle(s, a.id, "north", ctx()), a.id)).toContain("unconscious");
    handle(s, b.id, "revive ana", ctx());
    expect(a.conditions?.unconsciousUntil).toBeUndefined();
    expect(a.stats!.hp).toBeGreaterThan(1);
  });

  it("blocks PvP unless both players opted in", () => {
    const s = area("main_street");
    const a = player(s, "Ana");
    const b = player(s, "Ben");
    expect(seen(s, handle(s, a.id, "attack ben", ctx()), a.id)).toContain("haven't opted into PvP");
    handle(s, a.id, "pvp on", ctx());
    expect(seen(s, handle(s, a.id, "attack ben", ctx()), a.id)).toContain("hasn't opted into PvP");
    handle(s, b.id, "pvp on", ctx());
    expect(handle(s, a.id, "attack ben", ctx(T0, T0 + 5000)).events.some((e) => e.type === "attack" || e.type === "miss")).toBe(true);
  });

  it("paces NPC attacks: a warning first, then at most one attack per cooldown", () => {
    // Exercise the combat scheduler independently of species-specific territorial decisions.
    const s = area("pharmacy", scripted([20]), withConfig({ minds: { enabled: false } }));
    const a = player(s, "Ana");
    a.stats!.hp = a.stats!.maxHp = 999;
    const dog = npcs(s, "feral_dog")[0]!;
    dog.stats!.hp = dog.stats!.maxHp = 999;
    const first = tick(s, T0, 0);
    expect(seen(s, first, a.id)).toContain("turns on you");
    expect(a.stats!.hp).toBe(999);
    // Rapid player attacks don't make the dog bite back faster than its cooldown.
    let bites = 0;
    for (let t = 1600; t <= 10_000; t += 1600) {
      const o = handle(s, a.id, "attack dog", ctx(T0, t));
      bites += o.events.filter((e) => e.actor === dog.id).length;
    }
    expect(bites).toBe(1);
  });

  it("keeps hit points whole numbers through slow regeneration", () => {
    const s = area("camp_bunker");
    const a = player(s, "Ana");
    a.stats!.hp = 3;
    for (let m = 1; m <= 50; m += 7) tick(s, T0 + m * MINUTE);
    expect(Number.isInteger(a.stats!.hp)).toBe(true);
    expect(a.stats!.hp).toBeGreaterThan(3);
    const text = seen(s, handle(s, a.id, "score", ctx(T0 + 50 * MINUTE)), a.id);
    expect(text).toMatch(/HP \d+\/\d+ /);
  });

  it("forbids fighting in safe areas", () => {
    const s = area("camp_square");
    const a = player(s, "Ana");
    expect(seen(s, handle(s, a.id, "attack scavenger", ctx()), a.id)).toContain("safe place");
  });
});

describe("persistent consequences", () => {
  it("a subdued, tied-up raider stays put, starves, and rots to bones over game days", () => {
    const s = area("overpass", scripted([20]));
    const a = player(s, "Ana");
    s.give(a, "rope", T0);
    const raider = npcs(s, "raider")[0]!;
    // Remove the second raider so the test is about one.
    for (const r of npcs(s, "raider").slice(1)) s.remove(r.id);
    let now = T0;
    while (!raider.conditions?.unconsciousUntil) {
      handle(s, a.id, "subdue raider", ctx(now, now));
      now += 2000;
    }
    expect(s.entities.has(raider.id)).toBe(true);
    handle(s, a.id, "tie raider", ctx(now));
    expect(raider.conditions?.bound).toBe(true);
    logout(s, a.id, now);

    // Two game days later: awake, still tied, hungry.
    tick(s, now + 48 * HOUR);
    expect(s.entities.has(raider.id)).toBe(true);
    expect(raider.conditions?.unconsciousUntil).toBeUndefined();
    expect(raider.conditions?.bound).toBe(true);
    expect(raider.needs!.hunger).toBeGreaterThan(50);

    // A week later: dead. A corpse is left with the raider's gear.
    const o = tick(s, now + 7 * 24 * HOUR);
    expect(s.entities.has(raider.id)).toBe(false);
    const corpse = s.get(`c${raider.id}`)!;
    expect(corpse.name).toContain("raider");
    expect(o.events.some((e) => e.type === "starve")).toBe(true);
    expect(s.contents(corpse.id).some((i) => i.template === "pipe")).toBe(true);

    // Weeks later: bones, then gone, with belongings left on the ground.
    tick(s, now + 12 * 24 * HOUR);
    expect(corpse.name).toBe("a pile of bones");
    tick(s, now + 40 * 24 * HOUR);
    expect(s.entities.has(corpse.id)).toBe(false);
    expect(s.here().some((i) => i.template === "pipe")).toBe(true);
  });
});

describe("wildlife and livestock", () => {
  it("hunting an area out depletes it, and animals return slowly", () => {
    const cfg = withConfig();
    const s = area("fields", scripted([20]), cfg);
    const a = player(s, "Ana");
    let now = T0;
    for (let i = 0; i < 20; i++) {
      for (const r of npcs(s, "rabbit")) {
        handle(s, a.id, `attack ${r.keywords[0]}`, ctx(now, now));
        now += 2000;
      }
      now += 31 * MINUTE;
      tick(s, now);
    }
    const pop = s.populations[0]!;
    expect(pop).toBeLessThan(1);
    expect(npcs(s, "rabbit")).toHaveLength(0);
    // A game week later, some have wandered back.
    tick(s, now + 7 * 24 * HOUR);
    expect(s.populations[0]!).toBeGreaterThan(1);
    expect(npcs(s, "rabbit").length).toBeGreaterThan(0);
  });

  it("tamed chickens lay eggs over time", () => {
    const s = area("feed_store");
    const a = player(s, "Ana");
    handle(s, a.id, "get grain", ctx());
    handle(s, a.id, "tame chicken", ctx());
    const hen = s.here().find((e) => e.npc?.owner === "Ana")!;
    expect(hen.name).toMatch(/^Ana's .*chicken$/);
    tick(s, T0 + 25 * HOUR);
    expect(s.here().filter((e) => e.template === "egg")).toHaveLength(2);
  });
});

describe("quests and plots", () => {
  it("Mara's quest: talk, accept, clear rats with a friend, turn in", () => {
    const yard = area("pump_yard");
    let a = player(yard, "Ana");
    const say = (line: string, now = T0) => seen(yard, handle(yard, a.id, line, ctx(now)), a.id);
    /** Pick a dialogue answer by its text. */
    const answer = (out: string, text: string, now = T0) => {
      const n = new RegExp(`(\\d+)\\) ${text}`).exec(out)?.[1];
      expect(n, `option "${text}" in:\n${out}`).toBeDefined();
      return say(n!, now);
    };
    let o0 = answer(say("talk mara"), "Anything I can help with");
    expect(answer(o0, "I'll deal with them")).toContain("Rats got into the pump house");
    handle(yard, a.id, "accept", ctx());

    const cellar = area("pump_house", scripted([20]));
    a = cellar.receive(yard.extract(a.id))!;
    const b = player(cellar, "Ben");
    handle(cellar, a.id, "group invite ben", ctx());
    handle(cellar, b.id, "accept", ctx());
    let now = T0;
    for (let i = 0; i < 20 && ((a.attrs!.quests as any).rats_in_the_pumphouse.counts[0] ?? 0) < 3; i++) {
      // Ben does the killing; Ana still gets credit as his groupmate.
      const rat = npcs(cellar, "rat_swarm")[0];
      if (rat) handle(cellar, b.id, "attack rats", ctx(now, now));
      now += 21 * MINUTE;
      tick(cellar, now);
    }
    expect((a.attrs!.quests as any).rats_in_the_pumphouse.counts[0]).toBe(3);

    a = yard.receive(cellar.extract(a.id))!;
    arrive(yard, a.id, now, "up");
    o0 = answer(say("talk mara", now), "The rats are gone", now);
    expect(answer(o0, "Three swarms, cleared", now)).toContain("Quiet as a church");
    expect(yard.countOf(a.id, "water_bottle")).toBeGreaterThanOrEqual(4);
    expect(answer(say("talk mara", now), "What about that filter", now)).toContain("filter's shot");
  });

  it("world plots advance on events from anywhere, and on time", () => {
    const def = PLOTS.rust_gang!;
    let st = startPlot(def, 0);
    const death = { type: "death" as const, at: 0, text: "", data: { template: "raider" } };
    for (let i = 0; i < 9; i++) st = advancePlot(def, st, i, death).state;
    expect(st.stage).toBe("rising");
    const ch = advancePlot(def, st, 10, death);
    expect(ch.changed && ch.state.stage).toBe("scattered");
    expect(ch.announce).toContain("scattered");
    expect(ch.flags).toEqual({ "spawn:raider": 0.5 });
    expect(advancePlot(def, ch.state, 10 + 72 * HOUR).state.stage).toBe("regrouping");
  });

  it("world flags change spawn numbers", () => {
    const s = new AreaState(getArea("overpass")!, withConfig(), mulberry32(3));
    s.worldFlags["spawn:raider"] = 0.5;
    initArea(s, T0);
    expect(npcs(s, "raider")).toHaveLength(1);
  });
});

describe("downed players", () => {
  it("explains options and time until waking, which counts down", () => {
    const s = area("pharmacy", scripted([20]));
    const a = player(s, "Ana");
    const b = player(s, "Ben");
    handle(s, a.id, "group invite ben", ctx());
    handle(s, b.id, "accept", ctx());
    a.stats!.hp = 1;
    const dog = npcs(s, "feral_dog")[0]!;
    dog.attrs = { target: a.id };
    const o = tick(s, T0);
    const text = seen(s, o, a.id);
    expect(text).toContain("You collapse");
    expect(text).toMatch(/come to on your own in about 3 minutes/); // 10 game min at 4x
    expect(text).toContain("Ben is right here and can 'revive Ana'");
    const later = T0 + 6 * MINUTE; // 1.5 real minutes later
    expect(seen(s, handle(s, a.id, "north", ctx(later)), a.id)).toMatch(/about 1 minute\b/);
    expect(seen(s, handle(s, a.id, "wait", ctx(later)), a.id)).toContain("unconscious");
    expect(seen(s, handle(s, a.id, "score", ctx(later)), a.id)).toContain("UNCONSCIOUS");
    expect(handle(s, a.id, "shout help!", ctx(later)).host[0]).toMatchObject({ type: "shout" });
  });
});

describe("admin", () => {
  const admin = { areaIds: ["camp_square", "pharmacy"] };

  it("is refused without admin powers", () => {
    const s = area("pharmacy");
    const a = player(s, "Ana");
    expect(seen(s, handle(s, a.id, "@heal", ctx()), a.id)).toContain("don't have admin powers");
  });

  it("revives yourself even while unconscious, heals, sets vitals, and logs it", () => {
    const s = area("pharmacy");
    const a = player(s, "Ana");
    a.stats!.hp = 0;
    a.conditions = { unconsciousUntil: T0 + HOUR };
    const o = handle(s, a.id, "@revive", { ...ctx(), admin });
    expect(a.conditions.unconsciousUntil).toBeUndefined();
    expect(a.stats!.hp).toBeGreaterThan(0);
    expect(o.events.some((e) => e.type === "admin" && e.text.includes("revived Ana"))).toBe(true);
    handle(s, a.id, "@vitals hunger 90", { ...ctx(), admin });
    expect(a.needs!.hunger).toBe(90);
    handle(s, a.id, "@heal", { ...ctx(), admin });
    expect(a.needs!.hunger).toBe(0);
    expect(a.stats!.hp).toBe(a.stats!.maxHp);
  });

  it("gives items, spawns, teleports, advances time and resets the area", () => {
    const s = area("pharmacy");
    const a = player(s, "Ana");
    handle(s, a.id, "@item rope 2", { ...ctx(), admin });
    expect(s.countOf(a.id, "rope")).toBe(2);
    handle(s, a.id, "@spawn deer", { ...ctx(), admin });
    expect(npcs(s, "deer")).toHaveLength(1);
    expect(handle(s, a.id, "@goto camp_square", { ...ctx(), admin }).transfers[0]).toMatchObject({ to: "camp_square" });
    const h = a.needs!.hunger;
    handle(s, a.id, "@advance 24", { ...ctx(), admin });
    expect(a.needs!.hunger).toBeGreaterThan(h + 20);
    handle(s, a.id, "@reset", { ...ctx(), admin });
    expect(npcs(s, "deer")).toHaveLength(0);
    expect(npcs(s, "feral_dog")).toHaveLength(1);
    expect(s.countOf(a.id, "rope")).toBe(2);
  });
});

describe("visited areas", () => {
  it("records areas a player has been to", async () => {
    const { visitedAreas } = await import("../src/engine/engine");
    const s = area("camp_square");
    let a = player(s, "Ana");
    expect(visitedAreas(a)).toEqual(["camp_square"]);
    const t = area("main_street");
    a = t.receive(s.extract(a.id))!;
    arrive(t, a.id, T0, "east");
    expect(visitedAreas(a)).toEqual(["camp_square", "main_street"]);
  });
});

describe("hunting, butchering, cooking, fishing", () => {
  it("'hunt deer' tracks game, strikes from cover, and the carcass can be skinned and butchered", () => {
    const s = area("fields", scripted([20]));
    const a = player(s, "Ana");
    for (const d of npcs(s, "deer")) s.remove(d.id);
    const o = handle(s, a.id, "hunt deer", ctx());
    expect(seen(s, o, a.id)).toMatch(/creep up on an? [a-z, -]*white-tailed deer/);
    let now = T0;
    for (let i = 0; i < 10 && npcs(s, "deer").length; i++) {
      now += 2000;
      handle(s, a.id, "hunt deer", ctx(now, now));
    }
    const carcass = s.here().find((e) => /carcass of an? [a-z, -]*white-tailed deer/.test(e.name))!;
    expect(carcass).toBeDefined();
    expect(seen(s, handle(s, a.id, "skin deer", ctx(now)), a.id)).toContain("2 x an animal hide");
    expect(s.countOf(a.id, "hide")).toBe(2);
    handle(s, a.id, "butcher carcass", ctx(now));
    expect(s.countOf(a.id, "raw_meat")).toBe(3);
    expect(s.countOf(a.id, "bone")).toBe(2);
    expect(s.entities.has(carcass.id)).toBe(false);
  });

  it("can't butcher without a blade; meat spoils but hide keeps", () => {
    const s = area("fields", scripted([20]));
    const a = player(s, "Ana");
    const rabbit = npcs(s, "rabbit")[0]!;
    handle(s, a.id, "hunt rabbit", ctx());
    expect(s.entities.has(rabbit.id)).toBe(false);
    const knife = s.contents(a.id).find((i) => i.template === "knife")!;
    s.remove(knife.id);
    expect(seen(s, handle(s, a.id, "butcher rabbit", ctx()), a.id)).toContain("You need a blade");
    s.give(a, "bone_knife", T0);
    const later = T0 + 30 * HOUR;
    expect(seen(s, handle(s, a.id, "butcher rabbit", ctx(later)), a.id)).toContain("meat had gone bad");
    expect(s.countOf(a.id, "hide")).toBe(1);
  });

  it("hunting an area out says so", () => {
    const s = area("fields", scripted([20]));
    const a = player(s, "Ana");
    for (const n of s.here().filter(e => ["prey", "predator", "livestock"].includes(e.npc?.role ?? ""))) s.remove(n.id);
    s.populations = Object.fromEntries((s.area.spawns ?? []).flatMap((sp, i) => sp.wildlife ? [[i, 0]] : []));
    s.wildlifeAt = T0;
    expect(seen(s, handle(s, a.id, "hunt", ctx()), a.id)).toContain("hunted out");
  });

  it("builds a campfire from firewood and cooks meat on it", () => {
    const s = area("fields");
    const a = player(s, "Ana");
    s.give(a, "raw_meat", T0, 2);
    expect(seen(s, handle(s, a.id, "cook meat", ctx()), a.id)).toContain("You need a fire");
    s.give(a, "firewood", T0, 2);
    handle(s, a.id, "light a fire", ctx());
    expect(s.here().some((e) => e.template === "campfire")).toBe(true);
    handle(s, a.id, "cook all", ctx());
    expect(s.countOf(a.id, "cooked_meat")).toBe(2);
    // The fire burns out.
    s.give(a, "raw_meat", T0);
    tick(s, T0 + 7 * HOUR);
    expect(seen(s, handle(s, a.id, "cook", ctx(T0 + 7 * HOUR)), a.id)).toContain("You need a fire");
  });

  it("fishes where there's water, with a cooldown", () => {
    const s = area("pump_yard", scripted([20]));
    const a = player(s, "Ana");
    handle(s, a.id, "fish", ctx());
    expect(s.countOf(a.id, "fish")).toBe(1);
    expect(seen(s, handle(s, a.id, "go fishing", ctx(T0 + MINUTE)), a.id)).toContain("gone quiet");
    const dry = area("pharmacy");
    const b = player(dry, "Ben");
    expect(seen(dry, handle(dry, b.id, "fish", ctx()), b.id)).toContain("no water");
  });

  it("loots a corpse and uses items", () => {
    const s = area("pharmacy", scripted([20]));
    const a = player(s, "Ana");
    let now = T0;
    while (npcs(s, "feral_dog").length) {
      handle(s, a.id, "attack dog", ctx(now, now));
      now += 2000;
    }
    handle(s, a.id, "loot carcass", ctx(now));
    handle(s, a.id, "collect all", ctx(now));
    expect(s.countOf(a.id, "jerky")).toBe(1);
    a.needs!.hunger = 50;
    handle(s, a.id, "use jerky", ctx(now));
    expect(a.needs!.hunger).toBeLessThan(50);
  });
});

describe("synonyms", () => {
  it("'stab dog' attacks, 'pick up' takes, 'knock out' subdues", () => {
    const s = area("pharmacy", scripted([20]));
    const a = player(s, "Ana");
    const o = handle(s, a.id, "stab dog", ctx());
    expect(o.events.some((e) => e.type === "attack" && e.actor === a.id)).toBe(true);
    const f = area("feed_store");
    const b = player(f, "Ben");
    handle(f, b.id, "pick up the rope", ctx());
    expect(f.countOf(b.id, "rope")).toBe(1);
    handle(f, b.id, "grab grain", ctx());
    expect(f.countOf(b.id, "grain")).toBe(1);
  });

  it("understands other names for things", () => {
    const s = area("pharmacy");
    const a = player(s, "Ana");
    expect(seen(s, handle(s, a.id, "look at that mutt", ctx()), a.id)).toContain("feral dog");
  });

  it("suggests the closest command for typos", () => {
    const s = area("camp_bunker");
    const a = player(s, "Ana");
    expect(seen(s, handle(s, a.id, "inventroy", ctx()), a.id)).toContain("Did you mean 'inventory'?");
    expect(handle(s, a.id, "juggle three cans", ctx()).host[0]).toMatchObject({ type: "gm" });
  });
});

describe("hostiles and downed players", () => {
  it("hostile NPCs tend to wander off while a player is downed", () => {
    const s = area("overpass", mulberry32(5), withConfig({ knockout: { hostilesLeaveChance: 0.5 } }));
    const a = player(s, "Ana");
    a.stats!.hp = 0;
    a.conditions = { unconsciousUntil: T0 + 10 * HOUR };
    const before = npcs(s, "raider").length;
    expect(before).toBe(2);
    let msgs = "";
    for (let i = 0; i < 20 && npcs(s, "raider").length; i++) msgs += seen(s, tick(s, T0 + i * 1000, i * 6000), a.id);
    expect(npcs(s, "raider").length).toBe(0);
    expect(msgs).toContain("loses interest and slinks away");
  });

  it("they stay while someone awake is fighting them", () => {
    const s = area("overpass", mulberry32(5), withConfig({ knockout: { hostilesLeaveChance: 1 } }));
    const a = player(s, "Ana");
    const b = player(s, "Ben");
    a.conditions = { unconsciousUntil: T0 + 10 * HOUR };
    for (const r of npcs(s, "raider")) r.attrs = { ...r.attrs, target: b.id };
    tick(s, T0);
    expect(npcs(s, "raider").length).toBe(2);
  });
});
