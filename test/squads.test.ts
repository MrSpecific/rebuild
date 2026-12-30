import { describe, expect, it } from "vitest";
import { attack, creditFor, kill, knockOut } from "../src/engine/combat";
import { advanceBleeding } from "../src/engine/bleeding";
import { blockedExits } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { RANKED_ENEMIES } from "../src/engine/enemy-ranks";
import { handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { battleSwings, foeView, paceOf, squadTurn, SQUADS, swingFor } from "../src/engine/squads";
import { AreaState, isAwake, Out } from "../src/engine/state";
import { hasStatus } from "../src/engine/statuses";
import { setRange } from "../src/engine/tactics";
import { threatOf } from "../src/engine/threat";
import { xpForLevel } from "../src/engine/progression";
import type { AreaDef, Entity } from "../src/engine/types";
import "../src/world/world";

const NOW = 1012 * HOUR, REAL = 5_000_000;
const exits = [{ dir: "north", to: "a", kind: "road" }, { dir: "east", to: "b", kind: "road" }, { dir: "south", to: "c", kind: "road" }, { dir: "west", to: "d", kind: "road" }] as AreaDef["exits"];
function yard(foes: string[], o: { level?: number; exits?: AreaDef["exits"]; next?: number; die?: number; seed?: number } = {}) {
  const s = new AreaState({ id: "yard", name: "Yard", desc: "A yard.", region: "r", outdoor: true, tags: ["lit"], exits: o.exits ?? exits }, withConfig({ npcs: { variety: false } }), mulberry32(o.seed ?? 5));
  initArea(s, NOW);
  const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW, REAL);
  me.player!.xp = xpForLevel(s.config, o.level ?? 10); me.stats!.hp = me.stats!.maxHp = 60;
  const npcs = foes.map((id) => { const e = s.spawn(id, { area: s.area.id }, NOW); e.attrs = { ...e.attrs, target: me.id }; setRange(s, e, me, "close", NOW); return e; });
  const base = s.rng;
  if (o.next !== undefined || o.die !== undefined) s.rng = { ...base, next: () => o.next ?? base.next(), die: (n) => Math.min(n, o.die ?? base.die(n)), pick: (xs) => xs[0] };
  return { s, me, npcs };
}
const said = (o: Pick<Out, "messages"> | undefined) => (o?.messages ?? []).map((m) => plain(m.text)).join("\n");
const intent = (e: Entity) => (e.attrs?.intent as { kind: string } | undefined)?.kind;
/** Somebody goes down, and the others hear about it. */
function fell(s: AreaState, who: Entity, by: Entity, out: Out) { return battleSwings(s, out.events, NOW, REAL, out); }

describe("the wider range of enemies", () => {
  it.each(Object.keys(RANKED_ENEMIES))("%s has gear, loot and a place on the scale", (id) => {
    const t = TEMPLATES[id]!, { s } = yard([]), e = s.spawn(id, { area: "yard" }, NOW);
    expect(threatOf(e)).toBeGreaterThanOrEqual(1); expect(threatOf(e)).toBeLessThanOrEqual(5);
    for (const item of [...t.inventory ?? [], ...t.npc?.loot ?? [], ...t.gear ?? []]) expect(TEMPLATES[item]?.item, item).toBeDefined();
    expect(t.npc?.talk?.length).toBeGreaterThan(0);
    for (const g of t.gear ?? []) expect(Object.values(e.equipment ?? {}).flatMap((x) => typeof x === "string" ? [x] : Object.values(x ?? {})).map((x) => s.get(x as string)?.template), g).toContain(g);
  });
  it("gets faster and harder up the scale", () => {
    const { s, npcs: [weak, strong] } = yard(["hungry_scrapper", "pit_fighter"]);
    expect(paceOf(s, strong!)).toBeLessThan(paceOf(s, weak!));
    expect(strong!.stats!.maxHp).toBeGreaterThan(weak!.stats!.maxHp * 3);
  });
});

describe("moves", () => {
  it("shows a huge swing a turn ahead, and it hits air if you've backed off", () => {
    const { s, me, npcs: [brute] } = yard(["pit_fighter"], { next: 0 });
    expect(squadTurn(s, brute!, me, NOW, REAL)?.out?.messages.some((m) => m.text.includes("⟦beat#warn|"))).toBe(true);
    expect(intent(brute!)).toBe("windup");
    setRange(s, brute!, me, "near", NOW);
    const next = squadTurn(s, brute!, me, NOW, REAL + 3000)!;
    expect(next.blow).toBeUndefined(); expect(said(next.out)).toMatch(/where you were|you aren't there/);
    expect(hasStatus(brute!, "off_balance", NOW)).toBe(true);
  });
  it("lands harder if you stayed for it", () => {
    const { s, me, npcs: [brute] } = yard(["pit_fighter"], { next: 0 });
    squadTurn(s, brute!, me, NOW, REAL);
    expect(squadTurn(s, brute!, me, NOW, REAL + 3000)!.blow).toMatchObject({ heavy: true });
  });
  it("loses an aim or a flank when hurt", () => {
    const { s, me, npcs: [a] } = yard(["deserter_rifleman"], { die: 20 });
    a!.attrs!.intent = { kind: "aim", target: me.id, until: REAL + 9000 }; a!.stats!.hp = a!.stats!.maxHp = 200;
    const out = attack(s, me, a!, NOW);
    expect(intent(a!)).toBeUndefined(); expect(said(out)).toMatch(/loses (his|her|their) aim/);
  });
  it("limits how many blows land on one person at once", () => {
    const { s, me, npcs } = yard(["raider", "raider", "raider", "raider"], { next: 0.99 });
    const blows = npcs.map((n) => { const m = squadTurn(s, n, me, NOW, REAL); m?.after?.(new Out()); return !!m?.blow; });
    expect(blows.filter(Boolean)).toHaveLength(SQUADS.crowd.usual);
  });
  it("leaves animals and people who aren't fighting a player alone", () => {
    const { s, me, npcs: [dog, r] } = yard(["feral_dog", "raider"], { next: 0 });
    expect(squadTurn(s, dog!, me, NOW, REAL)).toBeUndefined();
    expect(squadTurn(s, r!, dog!, NOW, REAL)).toBeUndefined();
  });
});

describe("losing heart", () => {
  it("a crowd breaks and runs, leaving whoever's down", () => {
    const { s, me, npcs: [a, b] } = yard(["raider", "raider"], { next: 0.21 });
    const down = knockOut(s, a!, NOW, me), out = fell(s, a!, me, down);
    expect(out.transfers.map((x) => x.entity)).toEqual([b!.id]);
    expect(said(out)).toMatch(/runs|bolts/); expect(said(out)).toMatch(/lying there|right over|leaves \S+ to it/);
    expect(out.events.find((e) => e.type === "rout")).toMatchObject({ actor: b!.id, data: { why: "friends" } });
  });
  it("a trained squad pulls back together and drags its own away, unless you stop them", () => {
    const go = (stop: boolean) => {
      const { s, me, npcs: [lead, a, b] } = yard(["deserter_sergeant", "deserter_rifleman", "deserter_breacher"], { next: 0, die: 20 });
      const out = fell(s, lead!, me, knockOut(s, lead!, NOW, me));
      expect(out.transfers).toEqual([]); // They're seen to go first.
      const dragger = [a!, b!].find((e) => intent(e) === "drag")!;
      expect(foeView(s, me, dragger, NOW, REAL)).toMatchObject({ leaving: true, intent: { kind: "drag", target: lead!.id } });
      if (stop) { dragger.stats!.hp = dragger.stats!.maxHp = 200; attack(s, me, dragger, NOW); }
      const left = new Out(); for (const e of [a!, b!]) left.merge(squadTurn(s, e, me, NOW, REAL + 5000)!.out!);
      return { left, lead: lead!, two: [a!.id, b!.id] };
    };
    const away = go(false), ids = away.left.transfers.map((x) => x.entity);
    expect(new Set(ids)).toEqual(new Set([...away.two, away.lead.id]));
    expect(new Set(away.left.transfers.map((x) => x.to)).size).toBe(1);
    expect(away.left.transfers.find((x) => x.entity === away.lead.id)).toMatchObject({ how: "dragged" });
    expect(go(true).left.transfers.map((x) => x.entity)).not.toContain(away.lead.id);
  });
  it("falters instead when there's no way out", () => {
    const { s, me, npcs: [a, b] } = yard(["raider", "raider"], { next: 0, exits: [] });
    const out = fell(s, a!, me, kill(s, a!, NOW, me, "killed"));
    expect(out.transfers).toEqual([]); expect(hasStatus(b!, "shaken", NOW)).toBe(true);
  });
  it("pays for seeing them off once, and never more than beating them", () => {
    const { s, me, npcs: [a, b] } = yard(["raider", "raider"], { next: 0.21 });
    const before = () => me.player!.xp;
    (b!.attrs ??= {}).hitBy = { [me.id]: NOW };
    const x0 = before(), down = knockOut(s, a!, NOW, me), x1 = before(); fell(s, a!, me, down); const x2 = before();
    expect(x1 - x0).toBeGreaterThan(0); expect(x2 - x1).toBeGreaterThan(0); expect(x2 - x1).toBeLessThanOrEqual(Math.ceil((x1 - x0) / 2));
    kill(s, a!, NOW, me, "killed"); expect(before()).toBe(x2); // Already beaten.
    expect(creditFor(s, b!, NOW, me)).toContain(me);
  });
});

describe("the swing of it", () => {
  it("reads who's winning, and when it's time to go", () => {
    const { s, me, npcs } = yard(["deserter_sergeant", "deserter_rifleman", "deserter_breacher"], { level: 5 });
    me.stats!.hp = 12;
    expect(swingFor(s, me, NOW)).toEqual({ tide: -2, dire: true });
    for (const n of npcs.slice(1)) s.extract(n.id);
    me.stats!.hp = 60; npcs[0]!.stats!.hp = 1;
    expect(swingFor(s, me, NOW)!.tide).toBeGreaterThan(0); expect(swingFor(s, me, NOW)!.dire).toBeUndefined();
    s.extract(npcs[0]!.id); expect(swingFor(s, me, NOW)).toBeUndefined();
  });
});

describe("ways out", () => {
  const squad = ["deserter_sergeant", "deserter_rifleman", "deserter_breacher", "deserter_medic", "deserter_rifleman", "deserter_rifleman"];
  it("are held by trained groups more than by crowds, and one is always open", () => {
    const held = (foes: string[], e = exits) => { const { s, me } = yard(foes, { exits: e }); return Object.keys(blockedExits(s, me, NOW)).length; };
    expect(held(["raider"])).toBe(0);
    expect(held(squad)).toBe(3);
    expect(held(squad)).toBeGreaterThan(held(["raider", "raider", "raider"]));
    expect(held(squad, exits.slice(0, 1))).toBe(0); expect(held(squad, exits.slice(0, 2))).toBe(1);
  });
  it("can be got past, more easily each time you try, and never at no chance", () => {
    const { s, me } = yard(squad, { die: 2 });
    const [dir, b] = Object.entries(blockedExits(s, me, NOW))[0]!;
    expect(b.odds).toBeGreaterThanOrEqual(0.1); expect(b.by).toBeTruthy();
    const out = handle(s, me.id, dir, { now: NOW, realNow: REAL });
    expect(said(out)).toContain("gets in front of you"); expect(out.transfers).toEqual([]);
    expect(blockedExits(s, me, NOW)[dir as "north"]!.odds).toBeGreaterThan(b.odds);
  });
  it("the open one works, and fleeing finds it", () => {
    const { s, me } = yard(squad), open = exits.find((x) => !blockedExits(s, me, NOW)[x.dir])!;
    me.stats!.hp = me.stats!.maxHp = 900;
    const out = handle(s, me.id, "flee", { now: NOW, realNow: REAL });
    expect(JSON.stringify([out.transfers, me.attrs])).toContain(open.dir);
  });
  it("aren't held by anybody asleep, bound or stunned", () => {
    const { s, me, npcs } = yard(squad);
    for (const n of npcs) knockOut(s, n, NOW, me);
    expect(blockedExits(s, me, NOW)).toEqual({});
  });
});

describe("put out rather than killed", () => {
  const finish = (weapon: string, next: number, awake = true) => {
    const { s, me, npcs: [r] } = yard(["raider"], { die: 20, next });
    me.equipment = { weapon: s.give(me, weapon, NOW).id }; r!.stats!.hp = 1;
    if (!awake) r!.conditions = { ...r!.conditions, unconsciousUntil: NOW + HOUR };
    attack(s, me, r!, NOW); return { alive: !!s.get(r!.id), awake: isAwake(r!, NOW) };
  };
  it("happens with a club more than a blade, and not to somebody already down", () => {
    expect(finish("nail_bat", 0.2)).toEqual({ alive: true, awake: false });
    expect(finish("knife", 0.2).alive).toBe(false);
    expect(finish("nail_bat", 0.2, false).alive).toBe(false);
  });
  it("happens to people bleeding out", () => {
    const { s, me, npcs: [r] } = yard(["raider"]);
    let rolls = 0; s.rng = { ...s.rng, next: () => (rolls++ % 2 ? 0 : 0.99) }; // Never clots, and always passes out.
    r!.stats!.hp = 2; r!.attrs!.hitBy = { [me.id]: NOW };
    r!.conditions = { ...r!.conditions, bleeding: { since: NOW, until: NOW + HOUR, perMinute: 1 } };
    const out = new Out(), before = me.player!.xp; advanceBleeding(s, r!, NOW, NOW + 10 * 60_000, out);
    expect(isAwake(r!, NOW + 10 * 60_000)).toBe(false); expect(r!.conditions!.bleeding).toBeUndefined();
    expect(out.events.find((e) => e.type === "knockout")).toMatchObject({ actor: me.id }); expect(me.player!.xp).toBeGreaterThan(before);
  });
});

it("a whole fight with a squad runs its course", () => {
  for (let seed = 1; seed <= 6; seed++) {
    const { s, me } = yard(["deserter_sergeant", "deserter_rifleman", "deserter_medic"], { seed, level: 20 });
    me.stats!.hp = me.stats!.maxHp = 400; me.equipment = { weapon: s.give(me, "splitting_axe", NOW).id };
    let i = 0;
    for (; i < 200; i++) {
      const foe = s.here().find((e) => e.npc && isAwake(e, NOW + i * 6000)); if (!foe) break;
      const out = handle(s, me.id, `attack #${foe.id}`, { now: NOW + i * 6000, realNow: REAL + i * 1500 });
      for (const t of out.transfers) if (t.entity !== me.id) s.extract(t.entity);
      if (i % 4 === 0) for (const t of tick(s, NOW + i * 6000, REAL + i * 1500).transfers) s.extract(t.entity);
    }
    expect(i).toBeLessThan(200);
  }
});
