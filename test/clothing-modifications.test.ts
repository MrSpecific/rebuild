import { describe, expect, it } from "vitest";
import "../src/world/world";
import { DYE_COLORS, PAINT_COLORS, dyeMaterial, paintMaterial, COLOR_MATERIALS } from "../src/engine/appearance-catalog";
import { HOUR, withConfig } from "../src/engine/config";
import { restock } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { MODS, modLines, modsOf, underMods } from "../src/engine/gear-mods";
import { maxDurability } from "../src/engine/interact";
import { plain } from "../src/engine/markup";
import { raiseQuality } from "../src/engine/quality";
import { scripted } from "../src/engine/rng";
import { stackKey } from "../src/engine/stacks";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";

const NOW = 1012 * HOUR;
function setup() {
  let s = new AreaState({ id: "wardrobe", name: "Workshop", desc: "A quiet workshop.", region: "test", outdoor: true, tags: ["lit"], exits: [] }, withConfig(), scripted([20]));
  initArea(s, NOW);
  let me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const e of s.contents(me.id)) s.remove(e.id);
  me.skills = { crafting: { xp: 100_000 }, mechanics: { xp: 100_000 }, survival: { xp: 100_000 } };
  const run = (line: string) => {
    const out = handle(s, me.id, line, { now: NOW, realNow: NOW });
    expect(out.host.some(h => h.type === "gm"), line).toBe(false);
    return out.messages.map(m => plain(m.text)).join("\n");
  };
  return { get s() { return s; }, get me() { return me; }, run,
    give: (id: string, qty = 1) => s.give(me, id, NOW, qty),
    parts: (id: string) => {
      for (const n of MODS.find(m => m.id === id)!.needs) if (Array.isArray(n.of)) s.give(me, n.of[0]!, NOW, n.n ?? 1);
      s.give(me, "claw_hammer", NOW);
      s.give(me, "repair_kit", NOW);
    },
    reload: () => {
      const next = new AreaState(s.area, s.config, scripted([20]));
      next.loadMeta(JSON.parse(JSON.stringify(s.meta())));
      for (const e of s.entities.values()) next.entities.set(e.id, JSON.parse(JSON.stringify(e)));
      next.now = NOW; s = next; me = s.get(me.id)!;
    },
  };
}
const stats = (e: Entity) => JSON.stringify({ item: e.item, weapon: e.weapon, armor: e.armor, wearable: e.wearable, quality: e.quality, uses: maxDurability(e) });

describe("armor and clothing upgrades", () => {
  it.each([
    ["quiltedliner", "canvas_coat"], ["leatherpanels", "kevlar_vest"], ["jointpadding", "work_coveralls"],
    ["reinforcedseams", "kevlar_vest"], ["stormflap", "field_jacket"], ["utilityloops", "backpack"],
    ["shieldrim", "riot_shield"], ["helmetliner", "combat_helmet"],
  ])("fits %s to %s, survives a save, and can be removed", (id, template) => {
    const g = setup(), item = g.give(template), row = MODS.find(m => m.id === id)!;
    g.parts(id); g.run(`modify #${item.id} for ${row.words[0]}`);
    expect(modsOf(item).map(m => m.id)).toEqual([id]);
    g.reload();
    expect(modsOf(g.s.get(item.id)).map(m => m.id)).toEqual([id]);
    g.run(`strip ${row.words[0]} from #${item.id}`);
    expect(modsOf(g.s.get(item.id))).toEqual([]);
  });
  it("uses real protection and bulk tradeoffs without adding ballistic resistance", () => {
    const g = setup(), shield = g.give("riot_shield"), before = structuredClone(shield.armor!), uses = maxDurability(shield)!;
    g.parts("shieldrim"); g.run(`modify #${shield.id} for shield rim`);
    expect(shield.armor!.resist!.blunt).toBe(before.resist!.blunt! + 1);
    expect(shield.armor!.bulk).toBe(before.bulk! + 1);
    expect(shield.armor!.resist!.ballistic).toBe(before.resist!.ballistic);
    expect(maxDurability(shield)).toBeGreaterThan(uses);
    expect(shield.wearable!.slot).toBe("shield");
  });
  it("blocks incompatible upgrades and competing liners before spending materials", () => {
    const g = setup(), helmet = g.give("combat_helmet");
    g.parts("helmetliner"); g.run(`modify #${helmet.id} for helmet liner`);
    g.parts("padding");
    const before = JSON.stringify(g.s.contents(g.me.id));
    const blocked = g.run(`modify #${helmet.id} for padding`);
    expect(blocked).toContain("inner lining");
    expect(blocked).toContain("Remove it first");
    expect(g.run(`modify #${helmet.id} for shield rim`)).toContain("doesn't fit");
    expect(JSON.stringify(g.s.contents(g.me.id))).toBe(before);
  });
});

describe("painting and dyeing", () => {
  it.each(PAINT_COLORS)("paints equipment %s using the matching can", color => {
    const g = setup(), shield = g.give("riot_shield"), before = stats(shield);
    g.give(paintMaterial(color)); g.run(`paint #${shield.id} ${color}`);
    expect(modsOf(shield).map(m => m.id)).toEqual([`paint_${color}`]);
    expect(shield.name).toBe(`${color === "orange" ? "an" : "a"} ${color} riot shield`);
    expect(g.s.countOf(g.me.id, paintMaterial(color))).toBe(0);
    expect(stats(shield)).toBe(before);
  });
  it.each(DYE_COLORS)("dyes clothing %s without changing its stats", color => {
    const g = setup(), coat = g.give("field_jacket"), before = stats(coat);
    g.give(dyeMaterial(color)); g.run(`dye #${coat.id} ${color}`);
    expect(coat.name).toBe(`a ${color} field jacket`);
    expect(stats(coat)).toBe(before);
    expect(g.s.countOf(g.me.id, dyeMaterial(color))).toBe(0);
    expect(g.run(`look #${coat.id}`)).toContain(`Fabric dyed ${color}`);
  });
  it("recolors a saved, upgraded item without stat drift, refunds or old color keywords", () => {
    const g = setup(), coat = g.give("canvas_coat");
    g.parts("quiltedliner"); g.run(`modify #${coat.id} for quilted liner`);
    const before = stats(coat);
    g.give("blue_fabric_dye"); g.run(`dye #${coat.id} blue`); g.reload();
    const loaded = g.s.get(coat.id)!;
    g.give("red_fabric_dye"); g.run(`redye #${coat.id} with red fabric dye`);
    expect(modsOf(loaded).map(m => m.id)).toEqual(["quiltedliner", "dye_red"]);
    expect(loaded.name).toBe("a red canvas work coat");
    expect(loaded.keywords).not.toContain("blue-dyed");
    expect(stats(loaded)).toBe(before);
    expect(g.s.countOf(g.me.id, "blue_fabric_dye")).toBe(0);
    expect(g.run(`strip red dye from #${coat.id}`)).toContain("permanent");
    expect(g.run(`strip dye from #${coat.id}`)).toContain("permanent");
    g.run(`strip quilted liner from #${coat.id}`);
    expect(modsOf(loaded).map(m => m.id)).toEqual(["dye_red"]);
  });
  it("doesn't consume materials or erase a color for missing supplies, invalid colors or a duplicate finish", () => {
    const g = setup(), coat = g.give("canvas_coat");
    g.give("blue_fabric_dye", 2); g.run(`dye #${coat.id} blue`);
    const before = JSON.stringify(g.s.contents(g.me.id));
    expect(g.run(`dye #${coat.id} red`)).toContain("need");
    expect(g.run(`dye #${coat.id} pink`)).toContain("colors:");
    expect(g.run(`dye #${coat.id} blue`)).toContain("already");
    expect(JSON.stringify(g.s.contents(g.me.id))).toBe(before);
  });
  it.each(["combat_helmet", "riot_shield", "leather_work_boots", "knife", "water_bottle"])("refuses fabric dye on %s", template => {
    const g = setup(), item = g.give(template); g.give("blue_fabric_dye");
    expect(g.run(`dye #${item.id} blue`)).toContain("isn't suitable");
    expect(modsOf(item)).toEqual([]);
    expect(g.s.countOf(g.me.id, "blue_fabric_dye")).toBe(1);
  });
  it("keeps custom names and distinguishes colored items in inventory stacks", () => {
    const g = setup(), a = g.give("canvas_coat"), b = g.give("canvas_coat");
    g.run(`name #${a.id} Sunday Best`);
    g.give("blue_fabric_dye"); g.run(`dye #${a.id} with blue dye`);
    expect(a.name).toBe("Sunday Best");
    expect(modLines(a).join(" ")).toContain("Fabric dyed blue");
    expect(stackKey(a)).not.toBe(stackKey(b));
  });
  it("accepts fabric bags and preserves existing graffiti commands", () => {
    const g = setup(), bag = g.give("canvas_tool_roll");
    g.give("green_fabric_dye"); g.run(`dye #${bag.id} green`);
    expect(modsOf(bag)[0]?.id).toBe("dye_green");
    g.give("spray_paint");
    g.run("paint Water this way");
    expect(g.s.writings.some(w => w.text === "Water this way")).toBe(true);
    expect(modsOf(bag)[0]?.id).toBe("dye_green");
  });
  it("supports color menus and functional upgrades at the normal limit", () => {
    const g = setup(), rifle = g.give("winchester_94");
    for (const id of ["recoilpad", "foregrip", "bipod", "adjustablesling"]) { g.parts(id); g.run(`modify #${rifle.id} for =${id}`); }
    g.give("blue_paint"); g.run(`paint #${rifle.id}`);
    const options = (g.me.attrs!.menu as { options: string[] }).options;
    g.run(String(options.indexOf(`paint #${rifle.id} blue`) + 1));
    expect(modsOf(rifle)).toHaveLength(5);
    g.give("red_paint"); g.run(`repaint #${rifle.id} red`);
    expect(modsOf(rifle)).toHaveLength(5);
    g.run(`strip foregrip from #${rifle.id}`);
    g.parts("grip"); g.run(`modify #${rifle.id} for =grip`);
    expect(modsOf(rifle)).toHaveLength(5);
    underMods(rifle, () => raiseQuality(rifle, 2, 0));
    expect(modsOf(rifle).some(m => m.id === "paint_red")).toBe(true);
    expect(rifle.name).toBe("a red Winchester Model 94 rifle");
  });
  it("distinguishes recoloring from removal and keeps color choices attached to the selected item", () => {
    const g = setup(), rifle = g.give("winchester_94"), other = g.give("winchester_94");
    g.give("blue_paint"); g.run(`paint #${rifle.id} blue`);
    g.give("red_paint");
    const modify = g.run(`modify #${rifle.id}`);
    expect(modify).toContain("recolor only; cannot remove");
    expect(modify).toContain("Replace existing color");
    expect((g.me.attrs!.menu as { options: string[] }).options.some(cmd => cmd.startsWith("strip paint_"))).toBe(false);
    const colors = g.run(`paint #${rifle.id}`);
    expect(colors).toContain("Replacing: a blue painted finish");
    expect(colors).toContain("Replace with red (ready)");
    expect(colors).toContain("Cannot be removed or recovered");
    const options = (g.me.attrs!.menu as { options: string[] }).options;
    g.run(String(options.indexOf(`paint #${rifle.id} red`) + 1));
    expect(modsOf(rifle).map(m => m.id)).toEqual(["paint_red"]);
    expect(modsOf(other)).toEqual([]);
  });
  it("upgrades an already migrated trader without refilling sold-out paint", () => {
    const g = setup(), trader = g.s.spawn("itinerant_tailor", { area: g.s.area.id }, NOW);
    trader.attrs = { ...trader.attrs, workshopStockV1: true, sells: ["felt_sheet"], stock: { blue_fabric_dye: 0 }, stockAt: NOW };
    restock(g.s, trader, NOW);
    for (const id of Object.keys(COLOR_MATERIALS)) expect(trader.attrs.sells).toContain(id);
    expect((trader.attrs.stock as Record<string, number>).blue_fabric_dye).toBe(0);
    const once = JSON.stringify(trader.attrs); restock(g.s, trader, NOW);
    expect(JSON.stringify(trader.attrs)).toBe(once);
  });
});
