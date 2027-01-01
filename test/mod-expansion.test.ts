import { describe, expect, it } from "vitest";
import "../src/world/world";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { restock } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { MODS, modLines, modsOf } from "../src/engine/gear-mods";
import { maxDurability } from "../src/engine/interact";
import { plain } from "../src/engine/markup";
import { RAIL_ACCESSORIES } from "../src/engine/optics";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { weaponTraits } from "../src/engine/tactics";
import type { Entity } from "../src/engine/types";

const NOW = 1012 * HOUR;
function setup() {
  let s = new AreaState({ id: "workshop", name: "Workshop", desc: "A quiet workshop.", region: "test", outdoor: true, tags: ["lit"], exits: [] }, withConfig(), scripted([20]));
  initArea(s, NOW);
  let me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const e of s.contents(me.id)) s.remove(e.id);
  me.skills = { crafting: { xp: 100_000 }, mechanics: { xp: 100_000 }, survival: { xp: 100_000 } };
  const run = (line: string) => {
    s.rng = scripted([20]);
    const out = handle(s, me.id, line, { now: NOW, realNow: NOW });
    expect(out.host.some(h => h.type === "gm"), line).toBe(false);
    return out.messages.map(m => plain(m.text)).join("\n");
  };
  return { get s() { return s; }, get me() { return me; }, run,
    options: () => (me.attrs!.menu as { options: string[] }).options,
    give: (id: string, qty = 1) => s.give(me, id, NOW, qty),
    parts: (id: string) => {
      for (const n of MODS.find(m => m.id === id)!.needs) {
        if (!Array.isArray(n.of)) throw new Error("Supply whole attachments explicitly");
        s.give(me, n.of[0]!, NOW, n.n ?? 1);
      }
      s.give(me, "claw_hammer", NOW); s.give(me, "repair_kit", NOW);
    },
    reload: () => {
      const next = new AreaState(s.area, s.config, scripted([20]));
      next.loadMeta(JSON.parse(JSON.stringify(s.meta())));
      for (const e of s.entities.values()) next.entities.set(e.id, JSON.parse(JSON.stringify(e)));
      next.now = NOW; s = next; me = s.get(me.id)!;
    },
  };
}
function stats(e: Entity) {
  return JSON.parse(JSON.stringify({ name: e.name, weight: e.item?.weight, value: e.item?.value, capacity: e.container?.capacity,
    carry: e.wearable?.carry, insulation: Number(e.attrs?.insulation ?? 0), stealth: Number(e.attrs?.stealth ?? 0),
    durability: maxDurability(e), range: e.weapon && weaponTraits(e.weapon, e).profile, armor: e.armor && { soak: e.armor.soak, bulk: e.armor.bulk ?? 0,
      resist: Object.fromEntries(Object.entries(e.armor.resist ?? {}).filter(([, n]) => n)) } }));
}

describe("field modifications", () => {
  it.each([
    ["wristloop", "knife"], ["bowstabilizer", "recurve_bow"], ["packhipbelt", "backpack"], ["shoulderpads", "satchel"],
    ["sidepouches", "backpack"], ["compressionstraps", "backpack"], ["feltcollar", "canvas_coat"],
    ["bootinsoles", "hiking_boots"], ["toecaps", "hiking_boots"], ["reinforcedpalms", "work_gloves"],
    ["quietfastenings", "canvas_coat"], ["shieldfacing", "riot_shield"],
    ["railforegrip", "utility_carbine"], ["railbipod", "utility_carbine"],
  ])("fits %s to %s, survives reload, and restores stats when removed", (id, template) => {
    const g = setup(), item = g.give(template), before = stats(item);
    g.parts(id); g.run(`modify #${item.id} for =${id}`);
    expect(modsOf(item).map(m => m.id)).toEqual([id]);
    expect(stats(item)).not.toEqual(before);
    g.reload();
    const loaded = g.s.get(item.id)!;
    expect(modsOf(loaded).map(m => m.id)).toEqual([id]);
    g.run(`strip ${id} from #${item.id}`);
    expect(stats(loaded)).toEqual(before);
  });
  it("trades pack space for carrying support and makes strap upgrades compete", () => {
    const g = setup(), pack = g.give("backpack");
    const space = pack.container!.capacity, carry = pack.wearable!.carry;
    g.parts("compressionstraps"); g.run(`modify #${pack.id} for =compressionstraps`);
    expect(pack.container!.capacity).toBe(space - 2);
    expect(pack.wearable!.carry).toBe(carry + 2);
    g.parts("packhipbelt"); g.run(`modify #${pack.id} for =packhipbelt`);
    g.parts("shoulderpads");
    const before = JSON.stringify(g.s.contents(g.me.id));
    expect(g.run(`modify #${pack.id} for =shoulderpads`)).toContain("Remove it first");
    expect(JSON.stringify(g.s.contents(g.me.id))).toBe(before);
  });
});

describe("choosing modification parts", () => {
  it("uses the chosen flashlight, preserves its charge through fitting/removal, and leaves the other alone", () => {
    const g = setup(), rifle = g.give("utility_carbine"), first = g.give("led_flashlight"), second = g.give("led_flashlight");
    first.lamp!.charge = 23; second.lamp!.charge = 81; second.name = "Ash's torch";
    const mount = g.give("rail_light_mount");
    const before = JSON.stringify([...g.s.entities.values()].filter(e => e.id !== g.me.id));
    const text = g.run(`modify #${rifle.id} for =raillight`);
    expect(text).toContain("23% battery"); expect(text).toContain("81% battery"); expect(text).toContain("Ash's torch");
    expect(JSON.stringify([...g.s.entities.values()].filter(e => e.id !== g.me.id))).toBe(before);
    const index = g.options().indexOf(`modify #${rifle.id} for =raillight using #${second.id}`);
    expect(index).toBeGreaterThanOrEqual(0); g.run(String(index + 1));
    expect(g.s.get(first.id)?.lamp?.charge).toBe(23);
    expect(g.s.get(second.id)).toBeUndefined(); expect(g.s.get(mount.id)).toBeUndefined();
    expect(rifle.lamp?.charge).toBe(81);
    g.reload(); const loaded = g.s.get(rifle.id)!; loaded.lamp!.charge = 61;
    g.run(`strip raillight from #${rifle.id}`);
    expect(loaded.lamp).toBeUndefined();
    expect(g.s.contents(g.me.id).find(e => e.name === "Ash's torch")?.lamp?.charge).toBe(61);
    expect(g.s.countOf(g.me.id, "rail_light_mount")).toBe(1);
  });
  it("prompts for duplicate named flashlights but honors an explicit item id", () => {
    const g = setup(), rifle = g.give("winchester_94"), a = g.give("led_flashlight"), b = g.give("led_flashlight");
    g.give("canvas_webbing");
    expect(g.run(`mount led flashlight on #${rifle.id}`)).toContain("Choose");
    expect(modsOf(rifle)).toEqual([]);
    g.run(`mount #${b.id} on #${rifle.id}`);
    expect(modsOf(rifle)[0]?.parts?.[0]?.id).toBe(b.id);
    expect(g.s.get(a.id)).toBeDefined();
  });
  it("compares optics and lets the player choose materials from the modify menu", () => {
    const g = setup(), rifle = g.give("utility_carbine"), dot = g.give("red_dot_sight"), scope = g.give("long_range_scope");
    const text = g.run(`modify #${rifle.id} for =railoptic`);
    expect(text).toContain("+5 at long range"); expect(text).toContain("+1 up close");
    g.run(String(g.options().indexOf(`modify #${rifle.id} for =railoptic using #${dot.id}`) + 1));
    expect(modsOf(rifle)[0]?.parts?.[0]?.id).toBe(dot.id); expect(g.s.get(scope.id)).toBeDefined();
    const knife = g.give("knife"), leather = g.give("leather_strip"), cork = g.give("cork_sheet");
    const menu = g.run(`modify #${knife.id}`);
    expect(menu).toContain("Add grip (choose a part…)");
    g.run(String(g.options().indexOf(`modify #${knife.id} for =grip choose`) + 1));
    g.run(String(g.options().indexOf(`modify #${knife.id} for =grip using #${cork.id}`) + 1));
    expect(modsOf(knife)[0]?.look).toContain("cork"); expect(g.s.get(leather.id)).toBeDefined();
  });
  it("paginates every copy, allows backing out, and refuses a part equipped after opening the picker", () => {
    const g = setup(), rifle = g.give("winchester_94");
    const parts = Array.from({ length: 14 }, () => g.give("led_flashlight")); g.give("canvas_webbing");
    g.run(`modify #${rifle.id} for =light choose`);
    const commands: string[] = [];
    for (let page = 0; page < 3; page++) {
      commands.push(...g.options()); expect(g.options().length).toBeLessThanOrEqual(9);
      if (page < 2) g.run(String(g.options().findIndex(cmd => cmd.endsWith(`choose ${page + 2}`)) + 1));
    }
    for (const part of parts) expect(commands).toContain(`modify #${rifle.id} for =light using #${part.id}`);
    g.run(String(g.options().indexOf(`modify #${rifle.id}`) + 1)); expect(modsOf(rifle)).toEqual([]);
    const chosen = parts[0]!; (g.me.equipment ??= {}).offhand = chosen.id;
    expect(g.run(`modify #${rifle.id} for =light using #${chosen.id}`)).toContain("no longer free");
    expect(modsOf(rifle)).toEqual([]); expect(g.s.get(chosen.id)).toBeDefined();
    g.s.remove(chosen.id);
    expect(g.run(`modify #${rifle.id} for =light using #${chosen.id}`)).toContain("no longer free");
    expect(g.s.countOf(g.me.id, "canvas_webbing")).toBe(1);
  });
});

describe("item-specific mounting hardware", () => {
  it("distinguishes conventional mounts, top rails, and underbarrel rails in catalogs and commands", () => {
    const g = setup(), hunting = g.give("ruger_american"), top = g.give("ruger_mini14"), both = g.give("utility_carbine");
    const huntingMenu = g.run(`modify #${hunting.id} catalog`);
    expect(huntingMenu).toContain("conventional scope mounts"); expect(huntingMenu).not.toContain("Rail foregrip —");
    expect(huntingMenu).not.toContain("Rail optic —");
    const topMenu = g.run(`modify #${top.id} catalog`);
    expect(topMenu).toContain("Rail optic — top Picatinny rail"); expect(topMenu).not.toContain("Rail foregrip —");
    expect(g.run(`modify #${both.id} catalog`)).toContain("Rail foregrip — underbarrel Picatinny rail");
    g.give("rail_foregrip");
    expect(g.run(`modify #${hunting.id} for =railforegrip`)).toContain("requires a Picatinny underbarrel rail");
    expect(g.s.countOf(g.me.id, "rail_foregrip")).toBe(1);
    g.run(`modify #${both.id} for =railforegrip`); expect(modsOf(both)[0]?.id).toBe("railforegrip");
    g.give("rail_bipod");
    expect(g.run(`modify #${both.id} for =railbipod`)).toContain("Remove it first");
  });
  it("uses template hardware for older saves but respects explicit per-instance hardware", () => {
    const g = setup(), old = g.give("utility_carbine"), stripped = g.give("utility_carbine"), converted = g.give("ridge_rifle");
    delete old.weapon!.mounts; stripped.weapon!.mounts = {}; converted.weapon!.mounts = { top: "picatinny" };
    g.reload();
    expect(g.run(`modify #${old.id} catalog`)).toContain("Rail foregrip —");
    expect(g.run(`modify #${stripped.id} catalog`)).not.toContain("Rail foregrip —");
    expect(g.run(`modify #${converted.id} catalog`)).toContain("Rail optic —");
    expect(g.run(`modify #${converted.id} catalog`)).not.toContain("Rail foregrip —");
    expect(modLines(g.s.get(old.id)!).join(" ")).toContain("Picatinny underbarrel rail");
  });
  it("updates old specialist shops once without restoring sold-out accessories", () => {
    const g = setup(), trader = g.s.spawn("toolsmith", { area: g.s.area.id }, NOW);
    trader.attrs = { ...trader.attrs, opticStockV1: true, opticStockV2: false, sells: ["rifle_scope"], stock: { rail_bipod: 0 }, stockAt: NOW };
    restock(g.s, trader, NOW);
    for (const id of Object.keys(RAIL_ACCESSORIES)) {
      expect(TEMPLATES[id]).toBeDefined(); expect(trader.attrs.sells).toContain(id);
    }
    expect((trader.attrs.stock as Record<string, number>).rail_bipod).toBe(0);
    const before = JSON.stringify(trader.attrs); restock(g.s, trader, NOW); expect(JSON.stringify(trader.attrs)).toBe(before);
  });
});
