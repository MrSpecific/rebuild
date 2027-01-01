import { beforeEach, describe, expect, it } from "vitest";
import { attack } from "../src/engine/combat";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { applyGmEffects } from "../src/engine/gm";
import { modsOf } from "../src/engine/gear-mods";
import type { ItemCard } from "../src/engine/item-card";
import { giveName, inFull, introduce, plainName, typeName } from "../src/engine/item-names";
import { wareIcon } from "../src/engine/listing";
import { plain } from "../src/engine/markup";
import { applyQuality } from "../src/engine/quality";
import { mulberry32 } from "../src/engine/rng";
import { stackKey } from "../src/engine/stacks";
import { AreaState } from "../src/engine/state";
import { rangedKind } from "../src/engine/tactics";
import type { Entity } from "../src/engine/types";
import { panelView } from "../src/engine/ui";
import { ZONES, getArea } from "../src/world/world";

const T0 = 2_000 * HOUR;
let s: AreaState, ana: Entity;
const luck = (n: number) => { s.rng.die = () => n; s.rng.next = () => (n > 10 ? 0.01 : 0.99); };
const say = (line: string, me = ana) => handle(s, me.id, line, { now: T0, realNow: T0 });
const run = (line: string, me = ana) => plain(say(line, me).messages.filter((m) => m.to === "room" || m.to.includes(me.id)).map((m) => m.text).join("\n"));
const card = (line: string) => say(line).messages.find((m) => m.card)?.card as ItemCard;
const give = (id: string, n = 1, to = ana) => s.give(to, id, T0, n);
const row = (e: Entity) => panelView(s, ana, T0).items.find((i) => i.id === e.id)!;
const ridge = "winchester_94";

beforeEach(() => {
  s = new AreaState(getArea("fields")!, withConfig({}), mulberry32(7));
  s.zones = ZONES;
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  ana = newPlayer(s, "Ana", T0);
  login(s, ana.id, T0);
  for (const e of s.contents(ana.id)) s.remove(e.id);
  luck(18);
});

describe("a name of its own", () => {
  it("is kept beside what the thing is", () => {
    const gun = give(ridge), was = gun.name;
    run("name rifle Sally, the rifle");
    expect(gun.name).toBe("Sally");
    expect(plainName(gun)).toBe(was);
    expect(introduce(gun)).toBe("Sally, the Winchester");
    expect(row(gun)).toMatchObject({ name: "Sally", type: typeName(gun) });
    give("red_paint"); run("paint sally red");
    expect(gun.name).toBe("Sally");
    expect(plainName(gun)).toMatch(/^a red .*rifle$/);
  });

  it("keeps a comma and answers to either name", () => {
    const gun = give(ridge);
    run("name my rifle Sally, Queen of the Hill");
    expect(gun.name).toBe("Sally, Queen of the Hill");
    expect(introduce(gun)).toBe("Sally, Queen of the Hill");
    for (const q of ["sally", "rifle"]) expect(s.find(q, s.contents(ana.id))).toBe(gun);
  });

  it("can be changed or taken away, by whoever has it", () => {
    const gun = give(ridge), was = gun.name, bo = newPlayer(s, "Bo", T0);
    login(s, bo.id, T0);
    run("name rifle Sally"); run("give sally to bo"); run("accept", bo);
    expect(gun.loc).toMatchObject({ in: bo.id }); expect(gun.name).toBe("Sally");
    run("name sally Ruth", bo); expect(gun.name).toBe("Ruth");
    expect(run("unname ruth", bo)).toMatch(/Ruth is just .*rifle again/);
    expect(gun.name).toBe(was); expect(gun.attrs?.called).toBeUndefined();
  });

  it("changes nothing about how a thing works", () => {
    const gun = give("pistol"), icon = wareIcon(gun.template, gun);
    run("name pistol Shotgun");
    expect(gun.name).toBe("Shotgun");
    expect(rangedKind(gun.weapon!, gun)).toBe("pistol");
    expect(wareIcon(gun.template, gun)).toBe(icon);
  });

  it("keeps it out of a stack", () => {
    const a = give("knife"), b = give("knife");
    expect(stackKey(a)).toBe(stackKey(b));
    run(`name #${a.id} Needle`);
    expect(stackKey(a)).not.toBe(stackKey(b));
  });

  it("can come from the game master, without using up a change", () => {
    const gun = give(ridge), bo = newPlayer(s, "Bo", T0); login(s, bo.id, T0);
    const his = give("knife", 1, bo);
    expect(applyGmEffects(s, ana, "x", [{ type: "name_item", item: gun.id, name: "Sally" } as never], T0).applied).toEqual(["name_item"]);
    expect(gun.name).toBe("Sally"); expect(modsOf(gun)).toEqual([]);
    expect(applyGmEffects(s, ana, "x", [{ type: "name_item", item: his.id, name: "Mine" } as never], T0).refused).toHaveLength(1);
    expect(his.name).not.toBe("Mine");
  });
});

describe("what a thing is called", () => {
  it("leaves grade and changes out of the name, and says the grade where there's only words", () => {
    const knife = give("knife"), other = give("knife"), was = knife.name;
    applyQuality(knife, "fine", 1, "search");
    give("leather_strip"); run(`wrap #${knife.id} with leather strip`);
    expect(knife.name).toBe(was);
    expect(inFull(knife)).toBe(`a fine ${typeName(knife)}`);
    expect(row(knife)).toMatchObject({ grade: { label: "Fine" }, mods: [expect.objectContaining({ label: expect.stringMatching(/leather/i) })] });
    for (const q of ["fine knife", "leather-wrapped knife"]) expect(s.find(q, s.contents(ana.id))).toBe(knife);
    expect(stackKey(knife)).not.toBe(stackKey(other));
  });

  it("puts things saved the old way right", () => {
    const load = (e: Entity) => { const again = new AreaState(getArea("fields")!, withConfig({}), mulberry32(7)); return again.add(JSON.parse(JSON.stringify(e))); };
    const a = give("knife"), plainest = a.name;
    applyQuality(a, "fine", 1, "search"); give("leather_strip"); run(`wrap #${a.id} with leather strip`);
    Object.assign(a, { name: "a fine leather-wrapped kitchen knife" }); a.attrs!.plainName = "a fine kitchen knife";
    expect(load(a).name).toBe(plainest);
    const b = give("knife"); b.name = "Old Shotgun"; b.attrs = { ...b.attrs, givenName: plainest }; b.keywords = [...b.keywords, "old", "shotgun"];
    const named = load(b);
    expect(named).toMatchObject({ name: "Old Shotgun", attrs: { called: "Old Shotgun", plain: plainest } });
    expect(named.keywords).not.toContain("shotgun");
    expect(load(named)).toEqual(named);
  });

  it("is short in a fight", () => {
    luck(10);
    const gun = give(ridge); give(gun.weapon!.ammo!, 200); ana.equipment = { weapon: gun.id };
    const foe = s.spawn("raider", { area: s.area.id }, T0, { stats: { str: 10, agi: 10, wits: 10, hp: 50000, maxHp: 50000 } as never });
    const shots = () => Array.from({ length: 40 }, (_, i) => attack(s, ana, foe, T0 + i * 10_000)).flatMap((o) => o.messages.map((m) => plain(m.text))).join("\n");
    expect(shots()).not.toMatch(/Winchester Model 94/);
    giveName(gun, "Sally");
    const said = shots();
    expect(said).toMatch(/Sally/);
    expect(said).not.toMatch(/your Sally|the Sally|a Sally/i);
  });
});

describe("its details laid out", () => {
  it("says everything the text does, each once", () => {
    const gun = give(ridge); applyQuality(gun, "fine", 1, "search"); give("binoculars"); give("leather_strip", 3);
    (ana.skills ??= {}).mechanics = { xp: 100_000 } as never;
    run("mount binoculars on rifle"); run("name rifle Sally");
    const c = card("inspect sally");
    expect(c).toMatchObject({ name: "Sally", type: typeName(gun), grade: { label: "Fine" }, desc: gun.desc });
    expect(c.mods).toHaveLength(1);
    expect(c.tiles.map((t) => t.label)).toEqual(expect.arrayContaining(["damage", "loaded", "weight"]));
    const fight = c.sections.find((x) => x.title === "In a fight")!.lines.map((l) => l.text);
    expect(fight.some((l) => /^Two-handed/.test(l))).toBe(true);
    expect(new Set(fight).size).toBe(fight.length);
    expect(run("inspect sally").split("\n")[0]).toBe(`Sally, a ${typeName(gun)}`);
  });
  it("is there for other things, and not for people", () => {
    for (const id of ["canned_food", "hide_vest", "backpack", "bandage", "canteen"]) {
      const e = give(id), c = card(`inspect #${e.id}`);
      expect(c.name, id).toBe(e.name); expect(c.tiles.length, id).toBeGreaterThan(0);
      const lines = c.sections.flatMap((x) => x.lines.map((l) => l.text));
      expect(lines.join("\n"), id).not.toContain("⟦"); expect(new Set(lines).size, id).toBe(lines.length);
    }
    expect(card("inspect me")).toBeUndefined();
  });
});
