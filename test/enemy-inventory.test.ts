import { describe, expect, it } from "vitest";
import { kill } from "../src/engine/combat";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { ENEMY_HOMES, ENEMY_NPCS } from "../src/engine/enemy-expansion";
import { handle, login, newPlayer } from "../src/engine/engine";
import { encounterPool } from "../src/engine/npc-encounters";
import { rollInventory, type InventoryRoll } from "../src/engine/npc-inventory";
import { mulberry32, type Rng } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { getArea } from "../src/world/world";

const NOW = 1000 * HOUR;
const at = (value: number): Rng => ({ ...mulberry32(1), next: () => value });
const room = (seed = 1) => new AreaState({ id: "yard", name: "Yard", desc: "An empty yard.", region: "test", exits: [], outdoor: true },
  withConfig({ npcs: { variety: false }, minds: { enabled: false }, loot: { enemyChanceStart: 0, enemyChanceEnd: 0 } }), mulberry32(seed));

describe("enemy carried supplies", () => {
  it("respects weighted boundaries, chance and inclusive quantity limits", () => {
    const slots: InventoryRoll[] = [{ items: [{ template: "scrap", weight: 3, qty: [1, 3] }, { template: "wire", weight: 1, qty: [1, 3] }] }];
    expect(rollInventory(slots, at(0))).toEqual([{ template: "scrap", qty: 1 }]);
    expect(rollInventory(slots, at(0.749))).toEqual([{ template: "scrap", qty: 3 }]);
    expect(rollInventory(slots, at(0.75))).toEqual([{ template: "wire", qty: 3 }]);
    expect(rollInventory(slots, at(0.999))).toEqual([{ template: "wire", qty: 3 }]);
    expect(rollInventory([{ ...slots[0]!, chance: 0 }], at(0))).toEqual([]);
    expect(rollInventory([{ ...slots[0]!, chance: 0.5 }], at(0.5))).toEqual([]);
    expect(rollInventory([{ ...slots[0]!, chance: 0.5 }], at(0.49))).toHaveLength(1);
  });

  it("gives both new and established enemies varied, bounded supplies", () => {
    const types = Object.entries(TEMPLATES).filter(([, t]) => t.npc && t.randomInventory);
    expect(types.length).toBeGreaterThanOrEqual(22);
    for (const [id, t] of types) {
      const possible = new Set(t.randomInventory!.flatMap(slot => slot.items.map(item => item.template)));
      const fixed = new Set([...(t.inventory ?? []), t.wield, t.wear, ...(t.sidearm?.guns ?? [])]);
      const seen = new Set<string>();
      for (let seed = 1; seed <= 60; seed++) {
        const s = room(seed), npc = s.spawn(id, { area: s.area.id }, NOW);
        const carried = s.contents(npc.id);
        for (const item of carried) {
          expect(item.item, `${id}: ${item.template}`).toBeDefined();
          if (possible.has(item.template!) && !fixed.has(item.template)) seen.add(item.template!);
        }
        const fixedCount = (t.inventory?.length ?? 0) + Number(!!t.wield) + Number(!!t.wear) + (t.sidearm ? 2 : 0);
        // Personal pockets add at most one currency stack and two small spare items.
        expect(carried.length, id).toBeLessThanOrEqual(fixedCount + t.randomInventory!.length + 3);
        expect(npc).not.toHaveProperty("randomInventory");
      }
      expect(seen.size, id).toBeGreaterThanOrEqual(4);
    }
  });

  it("keeps the same possessions through a save, travel, death and repeated corpse inspection", () => {
    const s = room(), npc = s.spawn("medicine_thief", { area: s.area.id }, NOW);
    const original = s.contents(npc.id).map(e => ({ id: e.id, template: e.template, qty: e.item?.qty })).sort((a, b) => a.id.localeCompare(b.id));
    const restored = room(999);
    for (const entity of JSON.parse(JSON.stringify([...s.entities.values()]))) restored.add(entity);
    const destination = room(123);
    const transferred = destination.receive(restored.extract(npc.id))!;
    const me = newPlayer(destination, "Ash", NOW); login(destination, me.id, NOW);
    kill(destination, transferred, NOW, me);
    const corpse = destination.get(`c${npc.id}`)!;
    const contents = () => destination.contents(corpse.id).map(e => ({ id: e.id, template: e.template, qty: e.item?.qty })).sort((a, b) => a.id.localeCompare(b.id));
    expect(contents()).toEqual(original);
    for (let i = 0; i < 2; i++) {
      handle(destination, me.id, "look in corpse", { now: NOW, realNow: NOW });
      handle(destination, me.id, "loot corpse", { now: NOW, realNow: NOW });
      expect(contents()).toEqual(original);
    }
    kill(destination, transferred, NOW, me);
    expect(contents()).toEqual(original);
    const stackTotals = new Map<string, number>();
    for (const item of original) if (item.qty !== undefined && item.template) {
      stackTotals.set(item.template, (stackTotals.get(item.template) ?? destination.countOf(me.id, item.template)) + item.qty);
    }
    handle(destination, me.id, "collect all", { now: NOW, realNow: NOW });
    expect(destination.contents(corpse.id)).toHaveLength(0);
    for (const item of original) if (item.qty === undefined) expect(destination.get(item.id)?.loc.in).toBe(me.id);
    for (const [template, total] of stackTotals) expect(destination.countOf(me.id, template)).toBe(total);
    handle(destination, me.id, "loot corpse", { now: NOW, realNow: NOW });
    expect(destination.contents(corpse.id)).toHaveLength(0);
    for (const [template, total] of stackTotals) expect(destination.countOf(me.id, template)).toBe(total);
  });

  it("places the new enemies in unsafe homes and excludes them from safe encounters", () => {
    for (const [id, home] of Object.entries(ENEMY_HOMES)) {
      const area = getArea(home.area)!;
      expect(area.safe, id).toBeFalsy();
      expect(area.spawns?.some(spawn => spawn.template === id), id).toBe(true);
      const s = new AreaState(structuredClone(area), withConfig(), mulberry32(1));
      expect(encounterPool(s, true), id).toContain(id);
      s.area.safe = true;
      expect(encounterPool(s, false), id).not.toContain(id);
      expect(encounterPool(s, true)).toEqual([]);
    }
  });

  it("limits the new rifle enemy to three matching rounds and no random ammunition", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = room(seed), npc = s.spawn("relay_ambusher", { area: s.area.id }, NOW);
      const gun = s.get(npc.equipment!.weapon!)!;
      expect(gun.weapon?.ammo).toBe("ammo_22lr");
      expect(s.contents(npc.id).find(item => item.template === gun.weapon!.ammo)?.item?.qty).toBe(3);
    }
    for (const t of Object.values(TEMPLATES)) {
      for (const slot of t.randomInventory ?? []) {
        for (const choice of slot.items) expect(choice.template).not.toMatch(/^ammo_/);
      }
    }
    expect(Object.keys(ENEMY_NPCS)).toHaveLength(6);
    expect(TEMPLATES.rattlesnake?.randomInventory).toBeUndefined();
    expect(TEMPLATES.feral_dog?.randomInventory).toBeUndefined();
  });
});
