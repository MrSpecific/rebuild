import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS module served directly to browsers
import { ActionControls } from "../public/action-controls.js";
import type { ActionView } from "../src/engine/actions";

const enemies = ["a", "b"].map((id) => ({ id, name: "a raider", hp: 30, maxHp: 40, hostile: true }));
const view = (extra: Partial<ActionView> = {}): ActionView => ({ area: "yard", canAct: true, targets: enemies, ...extra });
function setup(v = view()) {
  const c = new ActionControls(); c.connection(true); c.update(v, 0, "", 1000); return c;
}
const repeat = (line = "attack #a", target: string | undefined = "a") => ({ line, label: line, combat: !!target, available: true, target });

describe("mobile action controls", () => {
  it("toggles targeting outside combat without selecting a target or sending an attack", () => {
    const c = setup(view({ targets: enemies.map(t => ({ ...t, hostile: false, friendly: true })) }));
    expect(c.combatVisible()).toBe(false);
    c.toggleCombat();
    expect(c.combatVisible()).toBe(true);
    expect(c.selected).toBe("");
    expect(c.busy).toBe(false);
    expect(c.attack(1000)).toBeUndefined();
    c.update(view({ targets: [] }), 0, "", 1000);
    expect(c.combatVisible()).toBe(true);
    c.toggleCombat();
    expect(c.combatVisible()).toBe(false);
  });

  it("keeps an outside-combat choice across updates but forces controls open during a fight", () => {
    const c = setup();
    c.toggleCombat();
    c.update(view(), 0, "", 1000);
    expect(c.combatVisible()).toBe(false);
    expect(c.combatVisible(true)).toBe(true);
    expect(c.combatVisible(false)).toBe(false);
    c.update(view({ recovery: [{ label: "Wake up", cmd: "wake" }] }), 0, "", 1000);
    expect(c.combatVisible(true)).toBe(false);
    c.update(view({ area: "road" }), 0, "", 1000);
    expect(c.combatVisible()).toBe(true);
  });

  it("closes combat controls during recovery and restores them on the next awake update", () => {
    const c = setup(view({ selected: "a", repeat: repeat() }));
    expect(c.combatVisible()).toBe(true);
    c.update(view({ canAct: false, targets: [], recent: [], recovery: [{ label: "Wake up", cmd: "wake" }] }), 0, "", 1000);
    expect(c.combatVisible()).toBe(false);
    expect(c.recent).toEqual([]);
    expect(c.attack(1000)).toBeUndefined();
    c.update(view({ selected: "a", repeat: repeat() }), 0, "", 1000);
    expect(c.recovery).toBeUndefined();
    expect(c.combatVisible()).toBe(true);
    expect(c.attack(1000)?.line).toBe("attack #a");
  });
  it("replaces Recent with the server's applicable actions even when the last command is unchanged", () => {
    const observe = { line: "observe", label: "observe", combat: false, available: true };
    const pickup = { ...observe, line: "take beans", label: "take beans" };
    const c = setup(view({ repeat: observe, recent: [observe, pickup, repeat()] }));
    expect(c.recent).toHaveLength(3);
    c.update(view({ repeat: observe, recent: [observe] }), 0, "", 1000);
    expect(c.recent).toEqual([observe]);
    expect(c.useRecent(1, 1000)).toBeUndefined();
    c.update(view({ repeat: { ...observe, available: false }, recent: [] }), 0, "", 1000);
    expect(c.recent).toEqual([]); expect(c.useRecent(0, 1000)).toBeUndefined();
  });

  it("collapses around only friends or no targets, and expands for eligible targets or an explicit friendly selection", () => {
    const friends = enemies.map(t => ({ ...t, hostile: false, friendly: true }));
    const c = setup(view({ targets: friends }));
    expect(c.combatVisible()).toBe(false);
    c.update(view({ targets: friends, selected: "b" }), 0, "", 1000);
    expect(c.combatVisible()).toBe(true);
    c.update(view({ targets: friends, selected: "" }), 0, "", 1000);
    expect(c.combatVisible()).toBe(false);
    c.update(view({ targets: [enemies[0]!] }), 0, "", 1000);
    expect(c.combatVisible()).toBe(true);
    c.update(view({ targets: [], selected: "a" }), 0, "", 1000);
    expect(c.chosen).toBe(true); expect(c.combatVisible()).toBe(false);
    c.update(view({ targets: [{ ...enemies[0]!, hostile: false, friendly: false }] }), 0, "", 1000);
    expect(c.combatVisible()).toBe(true);
  });

  it("accepts the server's last-attacker selection after a kill without auto-attacking or skipping recovery", () => {
    const c = setup(view({ selected: "a", repeat: repeat() }));
    c.update(view({ selected: "b", targets: [enemies[1]!], repeat: repeat("attack #b", "b") }), 2000, "recovering", 1000);
    expect(c.selected).toBe("b"); expect(c.combatVisible()).toBe(true); expect(c.busy).toBe(false);
    expect(c.attack(2999)).toBeUndefined(); expect(c.repeatLast(2999)).toBeUndefined();
    expect(c.attack(3000)?.line).toBe("attack #b");
  });

  it("sends exactly one attack, blocks double taps, and enables again only after a fresh status and cooldown", () => {
    const c = setup();
    expect(c.attack(1000)).toEqual({ line: "attack #a", label: "Attack a raider" });
    expect(c.attack(1000)).toBeUndefined();
    expect(c.attack(9000)).toBeUndefined();
    c.update(view({ selected: "a", repeat: repeat() }), 2000, "recovering", 1000);
    expect(c.attack(2999)).toBeUndefined();
    expect(c.repeatLast(2999)).toBeUndefined();
    expect(c.attack(3000)?.line).toBe("attack #a");
  });

  it("never substitutes a same-name enemy for a lost target; Next explicitly switches", () => {
    const c = setup();
    c.update(view({ selected: "a", targets: [enemies[1]!], repeat: { ...repeat(), available: false } }), 0, "", 1000);
    expect(c.selected).toBe("");
    expect(c.attack(1000)).toBeUndefined();
    expect(c.repeatLast(1000)).toBeUndefined();
    expect(c.useRecent(0, 1000)).toBeUndefined();
    expect(c.next().id).toBe("b");
    expect(c.attack(1000)?.line).toBe("attack #b");
  });

  it("honours typed selection and clearing, and does not automatically choose neutral NPCs", () => {
    const c = setup(view({ targets: enemies.map((t) => ({ ...t, hostile: false })) }));
    expect(c.selected).toBe("");
    c.update(view({ selected: "b" }), 0, "", 1000);
    expect(c.selected).toBe("b");
    c.update(view({ selected: "" }), 0, "", 1000);
    expect(c.selected).toBe("");
    expect(c.attack(1000)).toBeUndefined();
  });

  it("requires both connectivity and fresh status after reconnect or travel", () => {
    const c = setup(); c.connection(false);
    expect(c.attack(1000)).toBeUndefined();
    c.connection(true);
    expect(c.attack(1000)).toBeUndefined();
    c.update(view({ repeat: repeat() }), 0, "", 1000);
    expect(c.recent).toHaveLength(1);
    c.update(view({ area: "camp", targets: [] }), 0, "", 1000);
    expect(c.recent).toEqual([]); expect(c.repeatLast(1000)).toBeUndefined();
    c.update(undefined);
    expect(c.attack(1000)).toBeUndefined();
  });

  it("allows noncombat repeats during swing recovery, but waits during searching or stun", () => {
    for (const why of ["recovering", "searching", "stunned"]) {
      const c = setup(); c.update(view({ repeat: { line: "eat beans", label: "eat beans", combat: false, available: true } }), 2000, why, 1000);
      expect(!!c.repeatLast(1000)).toBe(why === "recovering");
    }
  });

  it("keeps five distinct recent actions, revalidates targets and disables all while incapacitated", () => {
    const c = setup();
    for (let i = 0; i < 7; i++) c.update(view({ repeat: { line: `find item${i}`, label: `find item${i}`, combat: false, available: true } }), 0, "", 1000);
    expect(c.recent).toHaveLength(5);
    expect(c.useRecent(0, 1000)?.line).toBe("find item6");
    c.update(view({ canAct: false, repeat: repeat() }), 0, "", 1000);
    expect(c.attack(1000)).toBeUndefined(); expect(c.repeatLast(1000)).toBeUndefined(); expect(c.useRecent(1, 1000)).toBeUndefined();
  });
});
