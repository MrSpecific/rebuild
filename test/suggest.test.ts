// @ts-expect-error plain JS module served to the browser
import { complete, pickerFor } from "../public/complete.js";
import { describe, expect, it } from "vitest";
import { commandWords, findRecipe, pickerTargets, verbTargets, type PickOption } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { makeCorpse } from "../src/engine/combat";
import { spawnRide } from "../src/engine/transport";
import { ZONES, allAreas } from "../src/world/world";
import type { Entity } from "../src/engine/types";

const NOW = 1020 * HOUR;
/** Every how many of the world's places to try. EVERY=1 is all of them, and takes minutes. */
const EVERY = Number(process.env.EVERY ?? 90);
const PACK = ["pipe", "leather_jacket", "backpack", "canned_food", "canned_food", "water_bottle", "rag", "rag", "rope", "knife", "knife", "pistol", "plank", "plank", "plank", "nails", "nails",
  "firewood", "firewood", "matches", "bandage", "raw_meat", "fish", "potato", "duct_tape", "whetstone", "caltrops", "flashlight", "crowbar", "grain", "holster", "paper", "gun_cleaning_kit"];

interface Yard { s: AreaState; me: Entity; bo: Entity; spawn: (t: string, o?: Partial<Entity>) => Entity }
function yard(over: Record<string, unknown> = {}): Yard {
  const s = new AreaState({
    id: "room", name: "Yard", desc: "A yard.", region: "r", zone: "z", outdoor: false, safe: false, tags: ["lit", "water", "loot:general"],
    exits: [{ dir: "north", to: "b" }, { dir: "east", to: "c" }], scenery: [{ name: "a notice", keywords: ["notice"], desc: "A notice.", read: "Hello." }], ...over,
  } as never, withConfig(), mulberry32(7));
  s.neighbourNames = { b: "Mill Road", c: "The Dock" };
  initArea(s, NOW);
  const me = newPlayer(s, "Ash", NOW), bo = newPlayer(s, "Old Bear", NOW);
  for (const p of [me, bo]) login(s, p.id, NOW);
  return { s, me, bo, spawn: (t, o = {}) => Object.assign(s.spawn(t, { area: "room" }, NOW), o) };
}
/** Everybody and everything at once. */
function busyYard(over: Record<string, unknown> = {}): Yard & Record<"trader" | "survivor" | "raider" | "dog" | "hen" | "down", Entity> {
  const y = yard(over), { s, me, bo, spawn } = y;
  me.player!.pvp = true; me.stats!.hp = 12; bo.stats!.hp = 5; me.needs!.energy = 100; me.needs!.hunger = 40;
  for (const t of PACK) s.give(me, t, NOW);
  s.give(me, "dollars", NOW, 200); s.give(me, "scrap", NOW, 20); s.give(me, "ammo_9mm", NOW, 20);
  s.held(me.id).find((e) => e.template === "pipe")!.attrs = { worn: 3 };
  const who = { trader: spawn("scavenger"), survivor: spawn("survivor"), raider: spawn("raider"), dog: spawn("feral_dog"), hen: spawn("feral_chicken"), down: spawn("raider", { conditions: { unconsciousUntil: NOW + 5 * HOUR } }) };
  for (const t of ["campfire", "locker", "crate", "workbench", "rag"]) { const c = spawn(t); if (c.container) s.spawn("rope", { in: c.id }, NOW); }
  act(y, "wear backpack"); act(y, "wield pipe");
  return { ...y, ...who };
}
/** The same room again, to try something in without spoiling it for the next. */
function copyOf({ s, me }: Yard): Yard {
  const t = new AreaState(s.area, s.config, mulberry32(7));
  t.neighbourNames = s.neighbourNames; t.now = s.now;
  t.writings = structuredClone(s.writings);
  for (const e of s.entities.values()) t.entities.set(e.id, structuredClone(e));
  return { s: t, me: t.get(me.id)!, bo: t.get("p:old_bear")!, spawn: () => { throw new Error("copy"); } };
}
function act({ s, me }: Yard, line: string) {
  const out = handle(s, me.id, line, { now: NOW, realNow: NOW + 60_000 });
  return { out, text: out.messages.filter((m) => m.to.includes(me.id)).map((m) => m.text).join(" / ").replace(/\n/g, " ") };
}
const raiderName = (e: Entity) => (e.name.replace(/^an? |,/g, ""));
const kinds = (y: Yard) => pickerTargets(y.s, y.me, NOW);
const fills = (list: PickOption[] | undefined) => (list ?? []).map((o) => o.fill);

/** How the game turns something down. */
const WORDY = new Set(["look", "work"]); // They answer with a paragraph: only silence would be wrong.
const REFUSED = /^You (can't|don't|need|have no|haven't|aren't|already) |you don't see|bash instead|isn't (here|in a state)|aren't here|^(there's )?nobody|^no one|not while|^(\w+ ){0,3}(whom|what|which|where)\?|^nothing |don't know|^To make |^.{0,60} (is|are|you're) already (?!full)|too (heavy|big|far|tired)|won't fit|no use|^That (isn't|won't)|^They (don't|won't|aren't)/i;


/** Runs what's offered (a few of each kind) and returns what the game turned down. */
function refusals(y: Yard, each = 6): string[] {
  const targets = kinds(y), tried = new Set<string>(), bad: string[] = [];
  for (const [verb, kind] of Object.entries(verbTargets())) {
    if (tried.has(kind)) continue;
    tried.add(kind);
    for (const o of (targets[kind] ?? []).slice(0, each)) for (const next of o.then ? targets[o.then]!.slice(0, 2) : [{ fill: "" }]) {
      const line = `${verb} ${o.fill}${next.fill}`;
      // Words are still to come: a message, a name for the place.
      if (line.endsWith(" ")) continue;
      const { out, text } = act(copyOf(y), line);
      // What somebody says back, or what's written there, isn't the game talking. Taking all but the generator is still taking things.
      const said = text.replace(/⟦item\|.*/, "").replace(/"[^"]*("|$)/g, "").replace(/ \/ .*/, "");
      if (!WORDY.has(verb) && REFUSED.test(said) || !text && (!(out.host.length || out.transfers.length) || out.host.some((h) => h.type === "gm"))) bad.push(`${line} => ${text.slice(0, 160)}`);
    }
  }
  return bad;
}

describe("suggestions the game would accept", () => {
  it("in a rough place full of people", () => expect(refusals(busyYard())).toEqual([]), 30_000);
  it("in a safe place full of people", () => expect(refusals(busyYard({ safe: true }))).toEqual([]), 30_000);
  it("in a base of your own, with company, a captive, a locked door and a gun in hand", () => {
    const y = busyYard({ tags: ["water", "loot:general", "road"] }), { s, me, trader, survivor, raider, dog, down, spawn } = y;
    for (const e of [trader, survivor, dog]) s.entities.delete(e.id);
    for (const t of ["frs_radio", "radio_battery", "fermentation_crock", "torch", "lockpicks", "bow", "arrows", "camp_still", "spray_paint"]) if (TEMPLATES[t]) s.give(me, t, NOW);
    for (const line of ["base claim", "radio on", "tie " + raiderName(down), "build barricade north", "light flashlight", "wield pistol", "write hello", "party create", "bookmark den", "set caltrops", "claim crate", "remove backpack"]) act(y, line);
    makeCorpse(s, raider, NOW); s.entities.delete(raider.id);
    spawnRide(s, { ride: "horse" as never }, NOW, 80);
    void spawn;
    expect(me.equipment!.weapon).toBeTruthy();
    expect(refusals(y)).toEqual([]);
  }, 30_000);
  it("in the middle of a fight", () => {
    const y = busyYard(); y.raider.attrs = { ...y.raider.attrs, target: y.me.id };
    act(y, "wield pistol"); act(y, "attack " + raiderName(y.raider));
    expect(refusals(y)).toEqual([]);
  }, 30_000);
  it("in places from the world itself", () => {
    const bad: string[] = [];
    for (const area of allAreas().filter((_, i) => i % EVERY === 0)) {
      const s = new AreaState(area, withConfig(), mulberry32(7)); s.zones = ZONES; initArea(s, NOW);
      const me = newPlayer(s, "Ash", NOW), bo = newPlayer(s, "Old Bear", NOW); for (const p of [me, bo]) login(s, p.id, NOW);
      for (const t of PACK) s.give(me, t, NOW); s.give(me, "dollars", NOW, 200);
      bad.push(...refusals({ s, me, bo, spawn: undefined as never }, 3).map((x) => `${area.id}: ${x}`));
    }
    expect(bad).toEqual([]);
  }, EVERY < 90 ? 900_000 : 60_000);
});

describe("who and what is offered", () => {
  it("offers to trade only with those who would", () => {
    const y = busyYard(), traders = () => fills(kinds(y).traders);
    // Personal trading is a stable individual preference; exercise both outcomes explicitly.
    (y.survivor.attrs ??= {}).personalTrade = true;
    y.s.give(y.survivor, "dollars", NOW, 5); // Willingness also requires real goods or spending money.
    expect(traders()).toHaveLength(3);
    y.survivor.attrs.personalTrade = false;
    // Raiders and animals are still unavailable; the shopkeeper and the other player remain.
    expect(traders()).toHaveLength(2);
    expect(traders()).toContain("Old Bear");
    y.trader.npc!.mind = { ...y.trader.npc!.mind, mood: -100 } as never;
    y.trader.conditions = { unconsciousUntil: NOW + HOUR };
    expect(traders()).toEqual(["Old Bear"]);
    expect(kinds(y).wares).toEqual([]);
    y.bo.conditions = { unconsciousUntil: NOW + HOUR };
    expect(traders()).toEqual([]);
  });

  it("keeps quiet about anyone the player hasn't noticed", () => {
    const y = yard(), lurker: Entity = y.spawn("raider", { name: "a lurking stranger", keywords: ["stranger"] });
    const told = () => JSON.stringify(kinds(y)).includes("lurking");
    expect(told()).toBe(true);
    const hidden = { area: "room", steady: true, until: NOW + HOUR, observers: {} as Record<string, unknown> };
    lurker.concealment = hidden as never;
    expect(told()).toBe(false);
    hidden.observers[y.me.id] = { detected: true };
    expect(told()).toBe(true);
  });

  it("changes nothing and rolls nothing", () => {
    const y = busyYard(), look = () => JSON.stringify([...y.s.entities.values()]), before = look();
    y.s.dirty.clear();
    y.s.rng = { next: () => { throw new Error("rolled"); } } as never;
    kinds(y);
    expect(look()).toBe(before);
    expect(y.s.dirty.size).toBe(0);
  });

  it("refreshes recipe counts and container space after inventory changes", () => {
    const y = yard(), { s, me } = y;
    const bag = s.give(me, "backpack", NOW), rag = s.give(me, "rag", NOW, 2);
    const bandage = () => kinds(y).crafts.some(o => findRecipe(o.fill)?.id === "bandage");
    bag.container!.capacity = 1;
    const space = () => {
      const targets = kinds(y), put = targets.puttable.find(o => o.fill.includes("rag in "));
      return put?.then ? targets[put.then]?.some(o => o.fill.includes("backpack")) : false;
    };
    expect(bandage()).toBe(true);
    expect(space()).toBe(true);
    s.spawn("plank", { in: bag.id }, NOW);
    expect(space()).toBe(false);
    expect(s.consume(me.id, "rag", 1)).toBe(true);
    expect(bandage()).toBe(false);
    // Dropping, collecting, and changing the contents of a bag must invalidate the next pass too.
    for (const item of s.contents(bag.id)) s.remove(item.id);
    s.remove(rag.id);
    s.spawn("rag", { in: bag.id }, NOW);
    s.spawn("rag", { in: bag.id }, NOW);
    expect(bandage()).toBe(true);
  });

  it("leads from a thing to who or where it goes, for names with spaces too", () => {
    const y = busyYard(), verbs = verbTargets(), t = kinds(y), at = (line: string) => pickerFor(line, verbs, t, commandWords());
    expect(fills(at("give ").options)).toContain("dented can of beans to ");
    const who = at("give dented can of beans to ");
    expect(who.prefix).toBe("give dented can of beans to ");
    expect(fills(who.options)).toContain("Old Bear");
    // The tied, the sleeping and the feral don't hold out a hand.
    expect(who.options.some((o: PickOption) => o.label.includes(y.down.name))).toBe(false);
    expect(fills(at("give the beans to old").options)).toEqual(["Old Bear"]);
    expect(fills(at("put rope in ").options)).toContain("steel supply locker");
    expect(at("give dented can of beans to Old Bear")).toBeNull();
    expect(fills(at("party ").options)).toEqual(["create", "invite "]);
    expect(fills(at("party invite ").options)).toEqual(["Old Bear"]);
  });

  it("lists the commands a word could be, and only those with something to do here", () => {
    const y = yard(), verbs = verbTargets(), at = (line: string) => fills(pickerFor(line, verbs, kinds(y), commandWords())?.options);
    for (const e of y.s.held(y.me.id)) y.s.remove(e.id);
    y.s.entities.delete(y.bo.id);
    expect(at("bu")).not.toContain("buy ");
    expect(at("tra")).not.toContain("trade ");
    expect(complete("trad", null, commandWords(), [], verbs, kinds(y))).toBeNull();
    y.spawn("scavenger");
    expect(at("bu")).not.toContain("buy "); // Not with empty pockets.
    y.s.give(y.me, "dollars", NOW, 200);
    expect(at("bu")).toContain("buy ");
    expect(at("tra")).toContain("trade ");
    expect(complete("trad", null, commandWords(), [], verbs, kinds(y)).value).toBe("trade ");
    // One letter could be anything, and a whole command needs no help.
    expect(at("t")).toEqual([]);
    expect(at("look")).toEqual([]);
  });

  it("has a rule for every command that takes a target", () => {
    const t = kinds(busyYard()), later = new Set(["guests", "letIn"]); // Only listed inside a base of yours.
    expect([...new Set(Object.values(verbTargets()))].filter((k) => !t[k] && !later.has(k))).toEqual([]);
  });
});

it("works out a pack with hundreds of loose rounds without looking each one up", () => {
  const { s, me, spawn } = yard();
  for (let i = 0; i < 240; i++) for (const t of ["ammo_9mm", "trail_pistol"]) Object.assign(spawn(t), { loc: { in: me.id } });
  let looked = 0;
  const find = AreaState.prototype.find;
  AreaState.prototype.find = function (...a) { looked++; return find.apply(this, a); };
  try {
    const t = pickerTargets(s, me, NOW), pistols = s.contents(me.id).filter((e) => e.template === "trail_pistol");
    expect(looked).toBeLessThan(500); // it was tens of thousands, and eleven seconds a command on the live site
    // And a name that starts with a number can still be counted past ten.
    expect(s.find("11th 10mm trail pistol", pistols)).toBe(pistols[10]);
    expect(Object.values(t).flat().length).toBeGreaterThan(0);
  } finally { AreaState.prototype.find = find; }
});
