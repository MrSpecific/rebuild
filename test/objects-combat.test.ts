import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { attack, kill, readyIn, resolveStyle } from "../src/engine/combat";
import { advance } from "../src/engine/sim";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { mulberry32, scripted, type Rng } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { plain } from "../src/engine/markup";
import { VARIETY, deadName, listName, varietyFor } from "../src/engine/variety";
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
function seen(s: AreaState, o: Outcome, id: string): string {
  return o.messages
    .filter((m) => (m.to === "room" ? !m.except?.includes(id) : m.to.includes(id)))
    .map((m) => plain(m.text))
    .join("\n");
}
/** An empty-ish room to stage things in. */
function bare(id = "camp_bunker", rng?: Rng) {
  const s = area(id, rng);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  return s;
}
function dogCorpse(s: AreaState): Entity {
  const dog = s.spawn("feral_dog", { area: s.area.id }, T0);
  kill(s, dog, T0);
  return s.here().find((e) => e.name.includes("carcass") && e.name.includes(deadName(dog).replace(/^an? /, "")))!;
}

describe("picking things up and moving them", () => {
  it.each(["loot corpse", "get all from corpse", "search corpse"])("groups corpse loot for '%s' while preserving quantities and take events", (command) => {
    const s = bare(), a = player(s, "Ana"), witness = player(s, "Bo");
    const corpse = dogCorpse(s);
    corpse.name = "the corpse of Wick, a lanky raider";
    for (const item of s.contents(corpse.id)) s.remove(item.id);
    const before = s.countOf(a.id, "scrap");
    const scrap = s.spawn("scrap", { in: corpse.id }, T0); scrap.item!.qty = 3;
    const food = s.spawn("trail_mix", { in: corpse.id }, T0);
    const pipe = s.spawn("pipe", { in: corpse.id }, T0);
    const offered = handle(s, a.id, command, ctx());
    const result = command === "get all from corpse" ? offered : handle(s, a.id, "collect all", ctx());
    const message = seen(s, result, a.id);
    expect(message).toContain(`From ${corpse.name}, you find and take:\n- 3 scrap\n- ${food.name}\n- ${pipe.name}`);
    expect(message.split(corpse.name)).toHaveLength(2);
    expect(seen(s, result, witness.id).split(corpse.name)).toHaveLength(2);
    expect(s.countOf(a.id, "scrap")).toBe(before + 3);
    expect(food.loc.in).toBe(a.id); expect(pipe.loc.in).toBe(a.id);
    expect(s.contents(corpse.id)).toHaveLength(0);
    expect(result.events.filter(e => e.type === "take").map(e => e.target)).toEqual([scrap.id, food.id, pipe.id]);
  });

  it("summarizes only successful pickups and keeps group-lift failures explicit", () => {
    const s = bare(), a = player(s, "Ana"), corpse = dogCorpse(s);
    for (const item of s.contents(corpse.id)) s.remove(item.id);
    const heavy = s.spawn("pipe", { in: corpse.id }, T0); heavy.item!.weight = 10000; heavy.item!.liftPeople = 2;
    const food = s.spawn("trail_mix", { in: corpse.id }, T0);
    handle(s, a.id, "loot corpse", ctx());
    const result = handle(s, a.id, "collect all", ctx());
    const message = seen(s, result, a.id);
    expect(message).toContain(`you find and take:\n- ${food.name}`);
    expect(message).not.toContain(`- ${heavy.name}`);
    expect(message).toContain("need 2 people");
    expect(heavy.loc.in).toBe(corpse.id); expect(food.loc.in).toBe(a.id);
    expect(result.events.filter(e => e.type === "take")).toHaveLength(1);
    const denied = handle(s, a.id, "loot corpse", ctx());
    expect(seen(s, denied, a.id)).not.toContain("you find and take");
    expect(denied.events.filter(e => e.type === "take")).toHaveLength(0);
  });

  it("picks up a dog corpse, then 'second corpse', even above comfortable weight", () => {
    const s = bare();
    const a = player(s, "Ana");
    const c1 = dogCorpse(s);
    const c2 = dogCorpse(s);
    expect(seen(s, handle(s, a.id, "pick up dog carcass", ctx()), a.id)).toMatch(/You (pick up|take)/);
    expect(c1.loc.in ?? c2.loc.in).toBe(a.id);
    const third = dogCorpse(s);
    const o = handle(s, a.id, "take second carcass", ctx());
    expect(seen(s, o, a.id)).not.toContain("won't budge");
    // Another carcass is allowed even when it burdens the carrier.
    const deer = s.spawn("deer", { area: s.area.id }, T0);
    kill(s, deer, T0);
    const heavy = seen(s, handle(s, a.id, "take deer carcass", ctx()), a.id);
    expect(heavy).toContain("You take");
    expect(s.carried(a.id)).toBeGreaterThan(s.capacity(a));
    expect(third).toBeDefined();
  });

  it("stacks identical things in the room listing and takes 'all' of them", () => {
    const s = bare();
    const a = player(s, "Ana");
    for (let i = 0; i < 3; i++) s.spawn("rag", { area: s.area.id }, T0);
    expect(seen(s, handle(s, a.id, "look", ctx()), a.id)).toContain("a torn rag (x3)");
    handle(s, a.id, "take all rags", ctx());
    expect(s.countOf(a.id, "rag")).toBeGreaterThanOrEqual(3);
    expect(s.here().filter((e) => e.template === "rag")).toHaveLength(0);
  });

  it("drags a heavy carcass to the next area", () => {
    const s = area("fields");
    const a = player(s, "Ana");
    const deer = s.here().find((e) => e.template === "deer")!;
    kill(s, deer, T0);
    const o = handle(s, a.id, "drag carcass west", ctx());
    expect(o.transfers.length).toBe(2);
    expect(o.transfers[0]!.how).toBe("dragged");
    expect(o.transfers[1]!.entity).toBe(a.id);
  });

  it("throws an item at a target, in a direction, or aside", () => {
    const s = bare("main_street", scripted([20, 1, 1, 1, 1, 1]));
    const a = player(s, "Ana");
    const dog = s.spawn("feral_dog", { area: s.area.id }, T0);
    s.give(a, "rag", T0);
    s.give(a, "rope", T0);
    const hit = seen(s, handle(s, a.id, `throw rope at ${dog.name.split(" ").slice(-2).join(" ")}`, ctx()), a.id);
    expect(hit).toMatch(/a coil of nylon rope/);
    const o = handle(s, a.id, "throw rag west", ctx(T0 + 5000, T0 + 5000));
    expect(o.transfers[0]?.how).toBe("thrown");
  });

  it("opens and closes containers, and a closed one hides its contents", () => {
    const s = bare();
    const a = player(s, "Ana");
    s.give(a, "backpack", T0);
    expect(seen(s, handle(s, a.id, "close backpack", ctx()), a.id)).toContain("You close");
    expect(seen(s, handle(s, a.id, "put rag in backpack", ctx()), a.id)).toMatch(/closed/);
    expect(seen(s, handle(s, a.id, "open backpack", ctx()), a.id)).toContain("You open");
  });
});

describe("attack styles and defenses", () => {
  it("picks a style the weapon supports, or falls back with a note", () => {
    expect(resolveStyle({ damage: "1d4", styles: ["stab", "slash"] }, "slash").style).toBe("slash");
    const r = resolveStyle({ damage: "1d6", styles: ["bash"] }, "stab");
    expect(r).toEqual({ style: "bash", fellBack: true });
    expect(resolveStyle({ damage: "1d6", styles: ["bash"] }, "unarmed").style).toBe("unarmed");
  });

  it("'stab' with a knife reads as a stab; 'bash' with a knife falls back", () => {
    const s = bare("main_street", scripted([15, 3, 21, 21, 21]));
    const a = player(s, "Ana");
    const dog = s.spawn("feral_dog", { area: s.area.id }, T0);
    handle(s, a.id, "wield knife", ctx());
    dog.stats!.hp = dog.stats!.maxHp = 50; // survives both style checks
    s.rng = scripted([15, 3, 21, 21, 21]);
    const o = handle(s, a.id, "stab dog", ctx());
    expect(seen(s, o, a.id)).toMatch(/(?:You .*dog|^Your .*dog).*: \d+ damage/m);
    expect(o.events.find((e) => e.type === "attack")?.data?.style).toBe("stab");
    const o2 = handle(s, a.id, "bash dog", ctx(T0 + 5000, T0 + 5000));
    expect(seen(s, o2, a.id)).toContain("You can't bash with");
    expect(dog).toBeDefined();
  });

  it("punch and kick fight unarmed even while holding a weapon", () => {
    const s = bare("main_street", scripted([15, 2, 21, 21]));
    const a = player(s, "Ana");
    s.spawn("feral_dog", { area: s.area.id }, T0);
    handle(s, a.id, "wield knife", ctx());
    const o = handle(s, a.id, "punch dog", ctx());
    expect(o.events.find((e) => e.type === "attack")?.data?.style).toBe("unarmed");
    expect(seen(s, o, a.id)).not.toMatch(/knife/);
  });

  it("slashes can cause bleeding that a bandage stops, and bleeding never kills", () => {
    // d20 hit, damage, then the bleed roll (0 < chance).
    // d20 15 hits, Ben's parry fails (21), 1 damage, then the bleed check succeeds (a scripted 1 reads as 0.0).
    const s = bare("main_street", scripted([15, 21, 1, 1]));
    const a = player(s, "Ana");
    const b = player(s, "Ben");
    const dog = s.spawn("feral_dog", { area: s.area.id }, T0);
    s.rng = scripted([15, 21, 1, 1]);
    const out = attack(s, dog, b, T0, { style: "slash" });
    expect(b.conditions?.bleeding).toBeDefined();
    expect(seen(s, out, b.id)).toContain("bleeding");
    b.stats!.hp = 2;
    advance(s, T0 + 60 * MINUTE);
    expect(b.stats!.hp).toBeGreaterThanOrEqual(1);
    expect(b.conditions?.bleeding).toBeUndefined();
    // A fresh bleed, stopped by a bandage.
    b.conditions = { ...b.conditions, bleeding: { since: T0 + 60 * MINUTE, until: T0 + 90 * MINUTE, perMinute: 1 } };
    s.give(a, "bandage", T0);
    const o = handle(s, a.id, "bandage Ben", ctx(T0 + 60 * MINUTE));
    expect(b.conditions?.bleeding).toBeUndefined();
    expect(seen(s, o, b.id)).toContain("bleeding stops");
  });

  it("blunt hits can stun; a stunned player can't attack and sees how long", () => {
    const s = bare("main_street", scripted([15, 21, 1, 1]));
    const a = player(s, "Ana");
    const dog = s.spawn("raider", { area: s.area.id }, T0);
    const pipe = s.contents(dog.id).find(e => e.template === "pipe")!;
    dog.equipment = { ...dog.equipment, weapon: pipe.id };
    s.rng = scripted([15, 21, 1, 1]);
    attack(s, dog, a, T0, { style: "bash" });
    expect(a.conditions?.stunnedUntil).toBeGreaterThan(T0);
    expect(seen(s, handle(s, a.id, "attack raider", ctx(T0 + 1, T0 + 1)), a.id)).toContain("reeling");
    const r = readyIn(s, a, T0 + 1, T0 + 1);
    expect(r.why).toBe("stunned");
    expect(r.ms).toBeGreaterThan(0);
  });

  it("reports the swing cooldown for the UI", () => {
    const s = bare("main_street", scripted([1]));
    const a = player(s, "Ana");
    s.spawn("feral_dog", { area: s.area.id }, T0);
    handle(s, a.id, "attack dog", ctx());
    const r = readyIn(s, a, T0 + 500, T0 + 500);
    expect(r).toEqual({ ms: s.config.combat.attackCooldownMs - 500, total: s.config.combat.attackCooldownMs, why: "recovering" });
    expect(seen(s, handle(s, a.id, "attack dog", ctx(T0 + 500, T0 + 500)), a.id)).toMatch(/recovering .*\(1\.0s\)/);
    expect(readyIn(s, a, T0 + 60_000, T0 + 60_000).why).toBe("");
  });

  it("armor resists some damage types more than others", () => {
    const hitWith = (style: "stab" | "bash", weapon: string) => {
      const s = bare("main_street", scripted([15, 21, 4, 21, 21, 21]));
      const a = player(s, "Ana");
      const w = s.spawn(weapon, { in: a.id }, T0);
      a.equipment = { ...a.equipment, weapon: w.id };
      const b = player(s, "Ben");
      const vest = s.spawn("riot_vest", { in: b.id }, T0);
      b.equipment = { ...b.equipment, armor: vest.id };
      const before = b.stats!.hp;
      a.stats!.str = 10;
      s.rng = scripted([15, 21, 4, 21, 21, 21]);
      attack(s, a, b, T0, { style });
      return before - b.stats!.hp;
    };
    // Same crowbar, same roll: the riot vest (hard, resists pierce, weak to blunt) takes a bash worse than a stab.
    expect(hitWith("bash", "crowbar") - hitWith("stab", "crowbar")).toBe(1);
  });

  it("a defensive stance raises defense and is reported", () => {
    const s = bare();
    const a = player(s, "Ana");
    expect(seen(s, handle(s, a.id, "stance defensive", ctx()), a.id)).toContain("defensive stance");
    expect(a.attrs?.stance).toBe("defensive");
    expect(seen(s, handle(s, a.id, "stance", ctx()), a.id)).toContain("defensive");
  });
});

describe("NPC looks and names", () => {
  it("gives each NPC stable looks from the tables, and sometimes a name", () => {
    const v = varietyFor(VARIETY.raider!, "seed-1");
    expect(varietyFor(VARIETY.raider!, "seed-1")).toEqual(v);
    expect(v.title).toMatch(/^an? .*raider$/);
    const names = new Set(Array.from({ length: 40 }, (_, i) => varietyFor(VARIETY.raider!, `s${i}`).name));
    expect(names.size).toBeGreaterThan(10);
  });

  it("several raiders in one place look different and can be targeted by their looks", () => {
    const s = bare("overpass");
    const a = player(s, "Ana");
    const rs = [0, 1, 2, 3].map(() => s.spawn("raider", { area: s.area.id }, T0));
    expect(new Set(rs.map((r) => r.name)).size).toBe(4);
    const r = rs.find((x) => !x.attrs?.title) ?? rs[0]!;
    const word = (r.attrs!.looks as string[])[0]!;
    const target = s.find(`${word} raider`, s.here().filter((e) => e.kind === "npc"));
    expect((target?.attrs?.looks as string[]).includes(word)).toBe(true);
    const named = rs.find((x) => x.attrs?.title);
    if (named) expect(s.find(named.name, s.here())).toBe(named);
    const room = seen(s, handle(s, a.id, "look", ctx()), a.id);
    for (const x of rs) expect(room).toContain(listName(x).slice(1));
  });

  it("the corpse keeps who it was", () => {
    const s = bare("overpass");
    const r = s.spawn("raider", { area: s.area.id }, T0);
    kill(s, r, T0);
    const corpse = s.here().find((e) => e.name.startsWith("the corpse"))!;
    expect(corpse.name).toContain(deadName(r));
    expect(corpse.name).toContain("raider");
  });

  it("a corpse drops looks that only fit the living", () => {
    const s = bare("overpass");
    const r = s.spawn("raider", { area: s.area.id }, T0);
    r.name = "a broad-shouldered, limping raider";
    delete r.attrs!.title;
    r.attrs!.looks = ["broad-shouldered", "limping"];
    r.keywords = [...new Set([...r.keywords, "broad", "shouldered", "limping"])];
    expect(deadName(r)).toBe("a broad-shouldered raider");
    kill(s, r, T0);
    const corpse = s.here().find((e) => e.name.startsWith("the corpse"))!;
    expect(corpse.name).toBe("the corpse of a broad-shouldered raider");
    expect(corpse.keywords).not.toContain("limping");
    expect(s.find("limping raider", s.here())).toBeUndefined();
  });
});
