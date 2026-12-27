import { describe, expect, it } from "vitest";
import { pickerTargets, verbTargets, type PickOption } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { AreaState } from "../src/engine/state";
import { makeCorpse } from "../src/engine/combat";
// @ts-expect-error plain JS module served to the browser
import { complete, pickerFor } from "../public/complete.js";

const NOW = 1008 * HOUR + 12 * HOUR;
function setup() {
  const s = new AreaState({ id: "room", name: "Room", desc: "A quiet room.", region: "r", outdoor: false, safe: true, tags: ["lit"], exits: [] }, withConfig());
  initArea(s, NOW);
  const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const item of s.contents(me.id)) s.remove(item.id);
  me.equipment = {};
  const give = (template: string) => s.give(me, template, NOW);
  const run = (line: string) => handle(s, me.id, line, { now: NOW, realNow: NOW });
  const options = (command: string): PickOption[] => pickerFor(`${command} `, verbTargets(), pickerTargets(s, me, NOW))?.options ?? [];
  const ids = (command: string) => options(command).map(o => s.find(o.fill, s.held(me.id))?.id);
  return { s, me, give, run, options, ids };
}

describe("relevant item suggestions", () => {
  it("offers a killed elk for butchering, never recovered arrows or living animals", () => {
    const { s, me, give, run, options } = setup();
    const blade = give("knife");
    const elk = s.spawn("elk", { area: s.area.id }, NOW), body = makeCorpse(s, elk, NOW);
    const arrows = s.spawn("field_arrow", { area: s.area.id }, NOW);
    s.spawn("elk", { area: s.area.id }, NOW);
    for (const verb of ["butcher", "skin", "carve", "gut", "dress"]) {
      const choices = options(verb);
      expect(choices).toHaveLength(1);
      expect(s.find(choices[0]!.fill, [body])).toBe(body);
      for (const line of [`${verb} arr`, `  ${verb} arr`, `${verb}\tarr`]) {
        expect(pickerFor(line, verbTargets(), pickerTargets(s, me, NOW))).toBeNull();
        expect(complete(line, null, [], ["arrows"], verbTargets())).toBeNull();
      }
    }
    s.remove(blade.id); expect(options("butcher")).toEqual([]);
    give("knife"); run(`butcher ${options("butcher")[0]!.fill}`);
    expect(s.get(body.id)).toBeUndefined(); expect(s.get(arrows.id)).toBe(arrows);
    expect(options("butcher")).toEqual([]);
  });

  it("keeps carcass numbering when only the second animal has a usable skin or fresh meat", () => {
    const { s, give, run, options } = setup(); give("knife");
    const corpse = () => {
      const elk = s.spawn("elk", { area: s.area.id }, NOW); elk.name = "an elk";
      return makeCorpse(s, elk, NOW);
    };
    const first = corpse(), second = corpse();
    first.attrs!.yields = { raw_meat: 2 };
    first.decay!.startedAt = NOW - 100 * HOUR;
    expect(options("butcher")).toHaveLength(1);
    const choice = options("skin")[0]!;
    expect(choice.fill).toMatch(/^second /);
    run(`skin ${choice.fill}`);
    expect((first.attrs!.yields as Record<string, number>).raw_meat).toBe(2);
    expect((second.attrs!.yields as Record<string, number>).hide).toBeUndefined();
    expect(options("skin")).toEqual([]);
  });

  it("suggests accessible open containers for looking inside, with the command's naming order", () => {
    const { s, give, run, options } = setup();
    const floor = s.spawn("backpack", { area: s.area.id }, NOW), held = give("backpack");
    const closed = s.spawn("crate", { area: s.area.id }, NOW); closed.container!.closed = true;
    give("knife");
    for (const verb of ["look in", "look inside", "look into", "l in"]) {
      expect(options(verb).map(o => o.fill)).toEqual(["canvas backpack", "second canvas backpack"]);
    }
    s.spawn("rag", { in: floor.id }, NOW);
    expect(run(`look in ${options("look in")[1]!.fill}`).messages.map(m => m.text).join(" ")).toContain("rag");
    expect(run(`look in ${options("look in")[0]!.fill}`).messages.map(m => m.text).join(" ")).toContain("empty");
    expect(held.container).toBeDefined();
  });

  it("offers wearable gear for wear, weapons for wield, and valid equipment for equip, including aliases", () => {
    const { give, ids } = setup();
    give("trail_mix"); give("water_bottle"); give("scrap");
    const pipe = give("pipe"), jacket = give("leather_jacket"), pack = give("backpack");
    for (const verb of ["wear", "don", "put on"]) expect(ids(verb)).toEqual([jacket.id, pack.id]);
    for (const verb of ["wield", "hold", "brandish", "draw"]) expect(ids(verb)).toEqual([pipe.id]);
    expect(ids("equip")).toEqual([pipe.id, jacket.id, pack.id]);
    expect(ids("remove")).toEqual([]);
  });

  it("keeps duplicate numbering when hiding already equipped items, and selects the correct copy", () => {
    const { me, give, run, options, ids } = setup();
    const first = give("leather_jacket"), second = give("leather_jacket");
    run("wear jacket"); expect(me.equipment!.armor).toBe(first.id);
    expect(ids("wear")).toEqual([second.id]);
    const choice = options("wear")[0]!;
    expect(choice.fill).toBe("second scuffed leather jacket"); expect(choice.label).toContain("(#2)");
    run(`wear ${choice.fill}`); expect(me.equipment!.armor).toBe(second.id);
    expect(ids("wear")).toEqual([first.id]); expect(ids("equip")).toEqual([first.id]);
    for (const verb of ["remove", "unequip", "take off", "doff"]) expect(ids(verb)).toEqual([second.id]);
    run(`remove ${options("remove")[0]!.fill}`);
    expect(me.equipment!.armor).toBeUndefined(); expect(ids("remove")).toEqual([]);
    expect(ids("wear")).toEqual([first.id, second.id]);
  });

  it("respects occupied gear slots and offers items in bags, worn or not", () => {
    const { s, me, give, run, ids, options } = setup();
    const pack = give("backpack"), spare = give("backpack"), pipe = give("pipe");
    const packedPipe = s.spawn("pipe", { in: pack.id }, NOW);
    expect(ids("wield")).toEqual([pipe.id, packedPipe.id]);
    run("wear backpack");
    expect(ids("wear")).toEqual([]); expect(ids("equip")).toEqual([pipe.id, packedPipe.id]);
    expect(ids("remove")).toEqual([pack.id]);
    expect(options("drop").find(o => o.fill === "canvas backpack")?.label).toContain("(equipped)");
    const choice = options("wield").find(o => o.fill.startsWith("second"))!;
    run(`wield ${choice.fill}`); expect(me.equipment!.weapon).toBe(packedPipe.id);
    expect(ids("wield")).toEqual([pipe.id]);
    expect(ids("remove")).toEqual([pack.id, packedPipe.id]);
    run("remove backpack"); expect(ids("wear")).toEqual([pack.id, spare.id]);
  });

  it("filters food and drink separately, excluding empty portions and preserving duplicate handles", () => {
    const { give, ids, options, run, s } = setup();
    const food = give("trail_mix"), water = give("water_bottle");
    give("pipe"); give("backpack");
    const empty = give("bourbon"), full = give("bourbon"), medicine = give("acetaminophen");
    empty.portions!.remaining = 0;
    for (const verb of ["eat", "consume", "munch"]) expect(ids(verb)).toEqual([food.id, medicine.id]);
    for (const verb of ["drink", "sip", "gulp"]) expect(ids(verb)).toEqual([water.id, full.id]);
    const choice = options("drink").find(o => o.fill.startsWith("second"))!;
    const before = full.portions!.remaining;
    run(`drink ${choice.fill}`);
    expect(full.portions!.remaining).toBe(before - 1); expect(empty.portions!.remaining).toBe(0);
    run(`eat ${options("eat")[0]!.fill}`); expect(s.get(food.id)).toBeUndefined();
    expect(ids("eat")).toEqual([medicine.id]);
  });

  it("shows no unsuitable suggestions and preserves explicit automatic pickup commands", () => {
    const { s, me, give, run, options } = setup();
    give("trail_mix"); give("scrap");
    expect(options("wear")).toEqual([]); expect(options("equip")).toEqual([]);
    const pipe = s.spawn("pipe", { area: s.area.id }, NOW);
    expect(options("wield")).toEqual([]);
    run("wield pipe"); expect(pipe.loc.in).toBe(me.id); expect(me.equipment!.weapon).toBe(pipe.id);
    const food = s.spawn("canned_food", { area: s.area.id }, NOW);
    run("eat beans"); expect(s.get(food.id)).toBeUndefined();
  });
});
