import { describe, expect, it } from "vitest";
import { pickerTargets, verbTargets, type PickOption } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { AreaState } from "../src/engine/state";
// @ts-expect-error plain JS module served to the browser
import { pickerFor } from "../public/complete.js";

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
