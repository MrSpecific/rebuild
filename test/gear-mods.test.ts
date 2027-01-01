import { beforeEach, describe, expect, it } from "vitest";
import { attack } from "../src/engine/combat";
import { HOUR, withConfig } from "../src/engine/config";
import { RECIPES, TEMPLATES } from "../src/engine/content";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { inventItem, tuneItem } from "../src/engine/freecraft";
import { MODS, modifyItem, modsOf } from "../src/engine/gear-mods";
import { drawMs } from "../src/engine/switching";
import { maxDurability, wear } from "../src/engine/interact";
import { wareKind } from "../src/engine/listing";
import { plain } from "../src/engine/markup";
import { PIECES, YIELDS } from "../src/engine/materials";
import { mulberry32 } from "../src/engine/rng";
import { AreaState, Out } from "../src/engine/state";
import { weaponTraits } from "../src/engine/tactics";
import type { Entity, Skill } from "../src/engine/types";
import { panelView } from "../src/engine/ui";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 12 * HOUR;
let s: AreaState, ana: Entity;
/** Dice always land well (or badly). */
const luck = (n: number) => { s.rng.die = () => n; s.rng.next = () => (n > 10 ? 0.01 : 0.99); };
const run = (line: string) => {
  const o = handle(s, ana.id, line, { now: T0, realNow: T0 });
  return { text: plain(o.messages.filter((m) => m.to === "room" || m.to.includes(ana.id)).map((m) => m.text).join("\n")), host: o.host };
};
const give = (id: string, n = 1) => id === "baseball_bat"
  ? s.spawn("patrol_baton", { in: ana.id }, T0, { name: "a baseball bat", keywords: ["bat", "baseball bat"], weapon: { damage: "1d6", accuracy: 0, styles: ["bash"] } })
  : s.give(ana, id, T0, n);
const skilled = (skill: Skill, xp = 100_000) => { (ana.skills ??= {})[skill] = { xp } as never; };
const count = (id: string) => s.countOf(ana.id, id);
/** What matters about a thing, for checking that a change comes off cleanly. */
const shape = (e: Entity) => JSON.stringify({ n: e.name, d: e.weapon?.damage, a: e.weapon?.accuracy ?? 0, st: e.weapon?.styles, lo: e.weapon && weaponTraits(e.weapon, e), ar: e.armor && { soak: e.armor.soak, kind: e.armor.kind, bulk: e.armor.bulk ?? 0, resist: Object.fromEntries(Object.entries(e.armor.resist ?? {}).filter(([, v]) => v)) }, w: e.item, c: e.container, we: e.wearable, k: wareKind(e.template, e), ins: e.attrs?.insulation ?? 0, tags: e.attrs?.tags ?? [], lamp: e.lamp, max: maxDurability(e) });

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

describe("changing gear in your own words", () => {
  it("drives nails through a bat, and they come back out", () => {
    const bat = give("baseball_bat"), before = shape(bat);
    give("nails");
    expect(run("hammer the nails into the bat").text).toMatch(/bristles/);
    expect(bat.name).toBe("a baseball bat");
    expect(count("nails")).toBe(0);
    expect(run("look bat").text).toMatch(/draws blood/);
    expect(run("take the nails off the bat").text).toMatch(/You keep a handful of nails/);
    expect(shape(bat)).toBe(before);
  });

  it.each([
    ["wrap the knife handle in a leather strip", "knife", ["leather_strip"], "grip"],
    ["wrap my knife with tape", "knife", ["duct_tape"], "grip"],
    ["mount the binoculars on the rifle", "winchester_94", ["binoculars", "paracord"], "scope"],
    ["tape the flashlight to the rifle", "winchester_94", ["led_flashlight", "duct_tape"], "light"],
    ["strap the knife to the rifle", "winchester_94", ["knife", "leather_strip"], "bayonet"],
    ["line the vest with hide", "hide_vest", ["hide", "hide", "sewing_thread"], "padding"],
    ["reinforce the vest with metal plates", "hide_vest", ["metal_plate", "metal_plate", "leather_strip"], "plates"],
    ["sew a pocket onto the vest", "hide_vest", ["rag", "sewing_thread"], ""],
    ["wrap rags around my boots", "hiking_boots", ["rag"], "soles"],
    ["poison the knife", "knife", ["duskroot"], ""],
    ["use the binoculars on the rifle", "winchester_94", ["binoculars", "wire"], "scope"],
    ["lash the knife onto a plank", "knife", ["plank", "cord_length"], ""],
    ["combine the nails and the bat", "baseball_bat", ["nails"], "spikes"],
  ])("%s", (line, thing, parts, mod) => {
    skilled("crafting"); skilled("mechanics");
    const e = give(thing);
    for (const p of parts) give(p);
    const text = run(line).text;
    if (mod) expect([text, modsOf(e)[0]?.id]).toEqual([text, mod]);
    else expect(text).not.toMatch(/don't understand|undefined/i);
  });

  it("leaves other people's meanings alone", () => {
    const bag = give("backpack");
    run("wear backpack");
    give("knife");
    run("put knife in backpack");
    expect(s.contents(bag.id).some((e) => e.template === "knife")).toBe(true);
    expect(modsOf(bag)).toEqual([]);
    give("cooking_fat"); give("bowstring_wax"); give("whetstone");
    expect(run("sharpen knife").text).not.toMatch(/teeth/);
  });

  it("every change comes off without a trace, except what can't be undone", () => {
    skilled("crafting"); skilled("mechanics"); skilled("survival");
    let tried = 0;
    for (const [id, t] of Object.entries(TEMPLATES)) {
      if (t.kind !== "item" || t.fixed || !t.item || !(t.weapon || t.armor || t.wearable || t.container)) continue;
      const e = give(id);
      for (const m of MODS.filter((x) => x.fits(e) && !x.forGood)) {
        for (const need of m.needs) {
          const p = Array.isArray(need.of) ? need.of.find((x) => TEMPLATES[x])! : Object.keys(TEMPLATES).find((x) => { const y = { ...TEMPLATES[x], id: "x", template: x } as Entity; return y.kind === "item" && x !== id && (need.of as (e: Entity) => boolean)(y); })!;
          give(p, need.n ?? 1);
        }
        for (const x of ["claw_hammer", "repair_kit", "whetstone"]) give(x);
        const before = shape(e);
        const said = run(`modify #${e.id} for =${m.id}`).text;
        expect([id, m.id, said, modsOf(e).length]).toEqual([id, m.id, said, 1]);
        expect(shape(e)).not.toBe(m.id === "poison" ? "" : before);
        run(`strip ${m.id} from #${e.id}`);
        expect([id, m.id, modsOf(e).length]).toEqual([id, m.id, 0]);
        expect(shape(e)).toBe(before);
        tried++;
        for (const x of s.contents(ana.id)) if (x.id !== e.id) s.remove(x.id);
        delete ana.equipment;
      }
      s.remove(e.id);
    }
    expect(tried).toBeGreaterThan(300);
  }, 60_000);

  it("a botched job costs a little stuff, never the thing or the scope", () => {
    skilled("mechanics", 3000);
    const rifle = give("winchester_94");
    give("binoculars"); give("leather_strip");
    luck(1);
    ana.stats!.wits = 8; ana.stats!.agi = 8;
    expect(run("mount binoculars on rifle").text).toMatch(/won't hold/);
    expect(modsOf(rifle)).toEqual([]);
    expect(count("binoculars")).toBe(1);
    expect(count("leather_strip")).toBe(0);
  });

  it("won't be done in a fight, twice over, or past what the thing will take", () => {
    const bat = give("baseball_bat");
    give("nails", 2);
    run("spike the bat with nails");
    expect(run("spike the bat with nails").text).toMatch(/already has that/);
    for (const p of ["leather_strip", "leather_strip", "metal_plate", "wire", "duct_tape", "claw_hammer"]) give(p);
    run("wrap bat with leather strip"); run("reinforce bat with tape");
    expect(modsOf(bat)).toHaveLength(3);
    expect(run("add a guard to the bat").text).toMatch(/hardly any/);
  });

  it("lists what could be done with what you have, and does what you pick", () => {
    const bat = give("baseball_bat");
    give("nails"); give("leather_strip");
    const text = run("modify bat").text;
    expect(text).toMatch(/1\) .*\n/);
    expect(text).toMatch(/Spikes \(nails\)/i);
    run("1");
    expect(modsOf(bat).length + Number(!!bat.quality)).toBe(1);
  });

  it("separates fitting and removal, and removes from the selected item by number", () => {
    const bat = give("baseball_bat"), other = give("baseball_bat");
    give("nails", 2);
    run(`modify #${bat.id} for =spikes`);
    run(`modify #${other.id} for =spikes`);
    give("leather_strip");
    const text = run(`modify #${bat.id}`).text;
    expect(text).toContain("Modifying the baseball bat");
    expect(text).toContain("Striking end: nails standing out of the business end");
    expect(text).toContain("Add or alter:");
    expect(text).toContain("Remove installed mods:");
    expect(text).toMatch(/Remove spikes — striking end; returns .*nails/);
    const options = (ana.attrs!.menu as { options: string[] }).options;
    const choice = options.indexOf(`strip spikes from #${bat.id}`) + 1;
    expect(choice).toBeGreaterThan(0);
    run(String(choice));
    expect(modsOf(bat)).toEqual([]);
    expect(modsOf(other).map(m => m.id)).toEqual(["spikes"]);
    expect(count("nails")).toBe(1);
  });

  it("goes to the game master with whatever else they think of", () => {
    give("baseball_bat"); give("glass_jar");
    const r = run("tape the glass jar to the bat");
    expect(r.host).toContainEqual(expect.objectContaining({ type: "gm", attempt: true, fallback: expect.any(String) }));
  });

  it("names things", () => {
    const bat = give("baseball_bat");
    expect(run("name my bat Old Persuader").text).toMatch(/Old Persuader from now on/);
    give("nails");
    run("spike persuader with nails");
    expect(bat.name).toBe("Old Persuader");
    expect(run("look persuader").text).toMatch(/baseball bat/);
  });
});

describe("what changes do", () => {
  const foe = () => s.spawn("raider", { area: s.area.id }, T0, { stats: { str: 10, agi: 10, wits: 10, hp: 500, maxHp: 500 } as never });
  it("poison gets into them, and runs out", () => {
    const knife = give("knife");
    const berry = Object.keys(TEMPLATES).find((id) => (TEMPLATES[id]!.attrs?.effects as { status: string }[] | undefined)?.some((x) => x.status === "poisoned"))!;
    give(berry);
    run("poison the knife");
    expect(modsOf(knife)[0]?.left).toBe(6);
    ana.equipment = { weapon: knife.id };
    const r = foe();
    const said = Array.from({ length: 8 }, (_, i) => attack(s, ana, r, T0 + i * 10_000, { style: "stab" })).flatMap((o) => o.messages.map((m) => plain(m.text))).join("\n");
    expect(r.statuses?.poisoned).toBeTruthy();
    expect(said).toMatch(/last of the poison/);
    expect(modsOf(knife)).toEqual([]);
  });

  it("a light on a gun lights, and keeps its charge when it comes off", () => {
    const rifle = give("winchester_94"), light = give("led_flashlight");
    give("duct_tape");
    light.lamp!.charge = 40;
    run("tape flashlight to rifle");
    expect(rifle.lamp?.charge).toBe(40);
    expect(wareKind(rifle.template, rifle)).toBe("weapons");
    run("turn on rifle");
    rifle.lamp!.charge = 31;
    run("take the flashlight off the rifle");
    expect(rifle.lamp).toBeUndefined();
    expect(s.contents(ana.id).find((e) => e.template === "led_flashlight")?.lamp?.charge).toBe(31);
  });

  it("a bayonet stabs with the knife's damage, not the gun's; a strap is quicker; a scope helps far off", () => {
    skilled("mechanics");
    const rifle = give("winchester_94"), far = weaponTraits(rifle.weapon!, rifle).profile.far!, ready = drawMs(s, ana, rifle);
    give("knife"); give("binoculars"); give("leather_strip", 3);
    run("strap knife to rifle"); run("mount binoculars on rifle"); run("add a strap to the rifle");
    expect(modsOf(rifle).map((m) => m.id)).toEqual(["bayonet", "scope", "sling"]);
    expect(rifle.weapon!.styles).toContain("stab");
    expect(weaponTraits(rifle.weapon!, rifle).profile.far).toBe(far + 2);
    expect(drawMs(s, ana, rifle)).toBeLessThan(ready);
    // What was strapped on outlives the gun.
    wear(s, ana, rifle, new Out(), 100_000);
    expect(count("knife") + count("binoculars")).toBe(2);
  });

  it("shows in the pack", () => {
    const bat = give("baseball_bat");
    give("nails");
    run("spike bat with nails");
    const row = panelView(s, ana, T0).items.find((i) => i.id === bat.id)!;
    expect(row.name).toBe("a baseball bat");
    expect(row.mods).toMatchObject([{ icon: "nail", effects: expect.arrayContaining([expect.objectContaining({ tone: "good" })]) }]);
    expect(row.actions.some((a) => a.label === "Modify")).toBe(true);
  });
});

describe("better workmanship", () => {
  it("takes a thing up a grade at a time, as skill allows, and keeps what's fitted", () => {
    const knife = give("knife"), value = knife.item!.value;
    give("claw_hammer"); give("scrap", 40); give("leather_strip");
    run("wrap knife with leather strip");
    expect(run("improve knife").text).toMatch(/Not yet/);
    skilled("crafting");
    run("improve knife");
    expect(knife.quality?.tier).toBe("fine");
    expect(knife.name).toBe("a kitchen knife");
    expect(run("improve knife").text).toMatch(/workbench/);
    s.spawn("workbench", { area: s.area.id }, T0);
    run("improve knife"); run("improve knife");
    expect(knife.quality?.tier).toBe("exceptional");
    expect(knife.name).toBe("a kitchen knife");
    expect(run("improve knife").text).toMatch(/beyond anything/);
    // Sold back, the work isn't a money machine.
    expect(knife.item!.value).toBeLessThan(value * 1.4 + 20);
  });
});

describe("how much there is in things", () => {
  it.each([["plank", 16], ["firewood", 8], ["willow_rods", 10], ["reed_bundle", 8]])("a %s makes %i arrows", (wood, n) => {
    give(wood); give("scrap", 10); give("knife");
    expect(run("craft arrows").text).toContain(`You make ${n} arrows`);
    expect(count("pdx_arrow")).toBe(n);
    expect(count(wood)).toBe(0);
    expect(count("scrap")).toBe(10 - Math.ceil(n / 3));
  });

  it("makes as many as asked, from what's named, and keeps the rest", () => {
    give("plank"); give("willow_rods"); give("bone", 2); give("knife");
    expect(run("craft 6 arrows from willow rods").text).toMatch(/6 arrows from 1 bundle of willow rods|6 arrows/);
    expect(count("plank")).toBe(1);
    expect(count("wood_shaft")).toBe(4);
    expect(count("arrowhead")).toBe(2);
    run("craft arrows");
    expect(count("pdx_arrow")).toBe(8);
  });

  it("says what it needs, and one bone is only so many points", () => {
    give("willow_rods"); give("knife");
    expect(run("craft arrows").text).toMatch(/something for points \(/);
    give("bone");
    run("combine bone and willow rods");
    expect(count("pdx_arrow")).toBe(4);
    expect(count("wood_shaft")).toBe(6);
  });

  it("cuts lengths off a rope, turns off a roll of tape, and keeps the offcuts of a plank", () => {
    const bat = give("baseball_bat");
    give("rope"); give("metal_plate");
    run("weight the bat with a metal plate");
    expect(modsOf(bat)[0]?.id).toBe("weight");
    expect(count("cord_length")).toBe(7);
    give("knife"); give("plank");
    expect(run("craft staff").text).toMatch(/Left over: 8/);
    const roll = give("duct_tape");
    run("wrap knife with tape");
    expect(s.get(roll.id)).toBeTruthy();
    give("hide");
    run("craft leather strips");
    expect(count("leather_strip")).toBe(YIELDS.leather_strip);
  });

  it("isn't a way to turn a trader's planks into a profit", () => {
    const { markup, buyback } = s.config.trade;
    const v = (id: string) => TEMPLATES[id]!.item!.value;
    const per = (k: keyof typeof PIECES, not?: string) => Math.min(...Object.entries(PIECES[k].of as Record<string, number>).filter(([id]) => TEMPLATES[id] && id !== not && id !== "street_sign" && !["wood_shaft", "arrowhead", "cord_length"].includes(id)).map(([id, n]) => v(id) * markup / n));
    const eps = 0.13;
    for (const id of ["pdx_arrow", "pdx_bolt", "field_arrow", "field_bolt"]) expect(v(id) * buyback).toBeLessThanOrEqual(per("shaft") + per("point") + eps);
    expect(v("pdx_steel_shot") * buyback).toBeLessThanOrEqual(per("pellet") + eps);
    for (const [k, id] of [["shaft", "wood_shaft"], ["point", "arrowhead"], ["cord", "cord_length"]] as const) expect(v(id) * buyback).toBeLessThanOrEqual(per(k) + eps);
    for (const [id, n] of Object.entries(YIELDS)) { const r = RECIPES.find((x) => x.id === id)!; expect(v(r.makes) * n * buyback).toBeLessThanOrEqual(r.uses.reduce((a, u) => a + v(u), 0) * markup + 0.51); }
  });
});

describe("making more kinds of thing", () => {
  it.each([
    ["willow basket", ["willow_rods", "willow_rods", "knife"], (e: Entity) => e.container!.capacity >= 4],
    ["reed hat", ["reed_bundle", "cord_length"], (e: Entity) => e.wearable!.slot === "head"],
    ["hide boots", ["hide", "hide", "sewing_thread"], (e: Entity) => Number(e.attrs!.insulation) >= 1],
    ["road-sign shield", ["street_sign", "rope"], (e: Entity) => e.armor!.kind === "hard" && e.wearable!.slot === "shield"],
    ["glass axe", ["firewood", "glass_shard", "cord_length"], (e: Entity) => !!e.attrs!.blade && maxDurability(e)! < 200],
    ["shovel", ["plank", "metal_plate", "paracord"], (e: Entity) => (e.attrs!.tags as string[]).includes("dig:1")],
    ["wool cloak", ["wool_blanket", "wool_blanket", "sewing_thread"], (e: Entity) => e.wearable!.slot === "outer"],
    ["club with a leather grip", ["firewood", "leather_strip"], (e: Entity) => modsOf(e)[0]?.id === "grip"],
    ["padded hide vest called Tortoise", ["hide", "hide", "rag", "rag", "sewing_thread"], (e: Entity) => modsOf(e)[0]?.id === "padding" && e.name === "Tortoise"],
  ] as [string, string[], (e: Entity) => boolean][])("%s", (what, parts, check) => {
    for (const p of parts) give(p);
    const text = run(`craft ${what}`).text;
    const e = s.contents(ana.id).find((x) => x.template === "crafted_thing");
    expect([text, !!e]).toEqual([text, true]);
    expect([text, JSON.stringify(e), check(e!)]).toEqual([text, JSON.stringify(e), true]);
  });

  it("doesn't cut up a good blanket unless told to", () => {
    give("wool_blanket", 2); give("sewing_thread");
    run("craft cloak");
    expect(count("wool_blanket")).toBe(2);
  });

  it("the game master's touch leaves the extras on", () => {
    give("firewood"); give("leather_strip");
    run("craft club with a leather grip");
    const e = s.contents(ana.id).find((x) => x.template === "crafted_thing")!;
    expect(tuneItem(s, ana, { item: e.id, name: "Kneebreaker", steps: { damage: 1 } })).toBeUndefined();
    expect(e.name).toBe("Kneebreaker");
    expect(modsOf(e)).toHaveLength(1);
    expect(e.weapon).toMatchObject({ damage: "1d8", accuracy: 1 });
  });
});

describe("the game master's modify_item and invent_item", () => {
  it("only uses what the player has free, and spends it", () => {
    const bat = give("baseball_bat"), jar = give("glass_jar"), out = new Out();
    const other = s.spawn("wire", { area: s.area.id }, T0);
    expect(modifyItem(s, ana, { item: bat.id, uses: [other.id] }, T0, out)).toBeTruthy();
    expect(modifyItem(s, ana, { item: other.id, name: "x" }, T0, out)).toBeTruthy();
    expect(modifyItem(s, ana, { item: bat.id, uses: [jar.id], name: "jar-topped bat", desc: "", steps: { damage: 1, accuracy: 1, soak: 1 } }, T0, out)).toBeUndefined();
    expect(bat.name).toBe("a jar-topped bat");
    expect(count("glass_jar")).toBe(0);
    const m = modsOf(bat)[0]!;
    expect(Number(!!m.add.damage) + Number(!!m.add.accuracy)).toBe(1);
    expect(bat.armor).toBeUndefined();
    expect(modifyItem(s, ana, { item: bat.id, uses: [], steps: { damage: 1 } }, T0, out)).toBeTruthy();
  });

  it("invents things as good as their parts", () => {
    const pipe = give("pipe"), rope = give("rope"), out = new Out();
    expect(inventItem(s, ana, { name: "", uses: [pipe.id] }, T0, out)).toBeTruthy();
    expect(inventItem(s, ana, { name: "door ram", uses: [] }, T0, out)).toBeTruthy();
    expect(inventItem(s, ana, { name: "door ram", desc: "Swing it.", uses: [pipe.id, rope.id], tags: ["pry", "light", "unlock"], steps: { damage: 9 } }, T0, out)).toBeUndefined();
    const e = s.contents(ana.id).find((x) => x.template === "crafted_thing")!;
    expect(e.attrs!.tags).toEqual([expect.stringMatching(/^pry:/)]);
    expect(e.weapon!.damage).toBe("1d4");
    expect(count("pipe") + count("rope")).toBe(0);
    expect(run("look ram").text).toMatch(/Swing it/);
  });
});
