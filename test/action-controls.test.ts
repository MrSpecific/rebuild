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

  it("lines up one attack while recovering, on somebody you're fighting, and is free again once it has had its turn", () => {
    const c = setup();
    c.update(view(), 2000, "recovering", 1000);
    expect(c.attack(1500)).toBeUndefined();
    expect(c.lineUp(1500)).toEqual({ line: "attack #a", label: "Attack a raider, next" });
    c.update(view(), 1400, "recovering", 1600); // the answer: still recovering, and it's waiting
    expect(c.lined).toBe(true); expect(c.lineUp(1700)).toBeUndefined();
    c.update(view(), 2000, "recovering", 3050); // it has been made
    expect(c.lined).toBe(false); expect(c.lineUp(3100)?.line).toBe("attack #a");
  });
  it("lines nothing up against bystanders, or while stunned or searching", () => {
    const c = setup(view({ selected: "a", targets: enemies.map((t) => ({ ...t, hostile: false })) }));
    c.update(view({ selected: "a", targets: enemies.map((t) => ({ ...t, hostile: false })) }), 2000, "recovering", 1000);
    expect(c.lineUp(1500)).toBeUndefined();
    for (const why of ["stunned", "searching"]) { c.update(view(), 2000, why, 1000); expect(c.lineUp(1500)).toBeUndefined(); }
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

describe("aiming, ways of attacking and reloading", () => {
  const ways = [
    { id: "stab", label: "Stab", note: "", icon: "knife", cmd: "attack {t}" },
    { id: "slash", label: "Slash", note: "", icon: "sword", cmd: "slash {t}" },
    { id: "grapple", label: "Grapple", note: "", icon: "hands-two", cmd: "grapple {t}" },
  ];
  const knife = { weapon: "knife", ways };
  const pistol = (ready: number, canReload = true) => ({ weapon: "pistol", ways: [{ id: "shoot", label: "Shoot", note: "", icon: "locate", cmd: "attack {t}" }, ways[2]], gun: { ready, size: 8, canReload } });
  const armed = (strike: unknown, extra: Partial<ActionView> = {}) => { const c = setup(view({ selected: "a", ...extra })); c.arm(strike, [], 1000); return c; };

  it("uses the weapon's own way until another is picked, and remembers that for each weapon", () => {
    const c = armed(knife);
    expect(c.attack(1000)).toEqual({ line: "attack #a", label: "Stab a raider" });
    c.busy = false;
    expect(c.pickWay("slash")).toBe(true);
    expect(c.busy).toBe(false); // picking isn't attacking
    expect(c.attack(1000)).toEqual({ line: "slash #a", label: "Slash a raider" });
    c.busy = false; c.arm(pistol(8), [], 1000);
    expect(c.attack(1000)?.line).toBe("attack #a");
    c.arm(knife, [], 1000);
    expect(c.way().id).toBe("slash");
    expect(c.preferred).toEqual({ knife: "slash" });
    expect(c.pickWay("shoot")).toBe(false);
    c.pickWay("stab"); expect(c.preferred).toEqual({});
  });
  it("turns into Reload when the gun is empty, with or without anybody to shoot", () => {
    const c = armed(pistol(0));
    expect(c.mustReload()).toBe(true);
    expect(c.attack(1000)).toEqual({ line: "reload", label: "Reload" });
    c.busy = false; c.clear();
    expect(c.attack(1000)?.line).toBe("reload");
    c.busy = false; c.select("a"); c.pickWay("grapple");
    expect(c.attack(1000)?.line).toBe("grapple #a"); // no need of the gun for that
    expect(armed(pistol(0, false)).mustReload()).toBe(false);
    expect(armed(pistol(3)).attack(1000)?.line).toBe("attack #a");
    expect(armed(pistol(8, false)).reload(1000)).toBeUndefined();
  });
  it("shows how steady the aim is, only on whoever it's on, and never holds up the attack", () => {
    const c = armed({ ...knife, aim: { target: "a", ms: 2000, total: 2000, holdMs: 32_000 } });
    expect(c.steadiness(1000)).toBe(0); expect(c.steadiness(2000)).toBe(0.5); expect(c.steadiness(9000)).toBe(1);
    expect(c.steadiness(34_000)).toBeUndefined();
    c.select("b"); expect(c.steadiness(2000)).toBeUndefined();
    expect(c.aim(2000)?.line).toBe("aim #b");
    c.busy = false; c.select("a");
    expect(c.attack(1500)?.line).toBe("attack #a");
    c.busy = false;
    expect(c.aim(2000)?.line).toBe("aim off");
  });
  it("aims at the only one there is without choosing first, but not at one of several", () => {
    const deer = { ...enemies[0]!, hostile: false };
    const c = setup(view({ targets: [deer], selected: "" })); c.arm(knife, [], 1000);
    expect(c.attack(1000)).toBeUndefined();
    expect(c.aim(1000)?.line).toBe("aim #a"); expect(c.selected).toBe("a");
    const two = setup(view({ targets: [deer, { ...deer, id: "b" }], selected: "" })); two.arm(knife, [], 1000);
    expect(two.aimTarget()).toBeUndefined(); expect(two.aim(1000)).toBeUndefined();
  });
  it("can start aiming while still recovering, but not while stunned", () => {
    const c = setup(view({ selected: "a" })); c.arm(knife, [], 1000);
    c.update(view({ selected: "a" }), 1500, "recovering", 1000);
    expect(c.attack(1100)).toBeUndefined(); expect(c.aim(1100)?.line).toBe("aim #a");
    c.update(view({ selected: "a" }), 1500, "stunned", 1000);
    expect(c.aim(1100)).toBeUndefined();
  });
  it("says Choke for somebody you have hold of, and still works with an older server", () => {
    const c = armed(knife); c.arm(knife, ["a"], 1000); c.pickWay("grapple");
    expect(c.way().label).toBe("Choke");
    c.select("b"); expect(c.way().label).toBe("Grapple");
    const old = setup(view({ selected: "a" })); old.arm(undefined, [], 1000);
    expect(old.way().label).toBe("Attack"); expect(old.aim(1000)).toBeUndefined();
  });
});

describe("the fight bar before the server answers", () => {
  const strike = { weapon: "knife", ways: [{ id: "stab", label: "Stab", cmd: "attack {t}" }], recoverMs: 1500, aimMs: 1000 };
  const armed = () => { const c = setup(view({ selected: "a" })); c.arm(strike, [], 1000); return c; };
  const press = (c: any, n: number, now: number) => { const a = c.attack(now) ?? c.lineUp(now); if (a) { c.pending(); c.sent(n); } return a; };

  it("starts recovering on the press, and lines up the next one without waiting", () => {
    const c = armed(); expect(press(c, 5, 1000)?.line).toBe("attack #a");
    expect(c.busy).toBe(false); expect(c.remaining(1000)).toBe(1500); expect(c.readyWhy).toBe("recovering");
    expect(press(c, 6, 1100)?.label).toBe("Stab a raider, next"); expect(press(c, 7, 1200)).toBeUndefined();
  });
  it("isn't put off by news sent before the swing got there, and takes the answer when it comes", () => {
    const c = armed(); press(c, 5, 1000);
    c.arm(strike, [], 1100, 4); c.update(view({ selected: "a" }), 0, "", 1100, 4); c.pending();
    expect(c.remaining(1100)).toBe(1400); expect(c.busy).toBe(false);
    c.update(view({ selected: "a" }), 0, "", 1200, 5); expect(c.remaining(1200)).toBe(0); // it never happened: out of reach
  });
  it("keeps its clock when the answer agrees, instead of starting again", () => {
    const c = armed(); press(c, 5, 1000); c.update(view({ selected: "a" }), 1500, "recovering", 1300, 5);
    expect(c.remaining(1300)).toBe(1280);
    const slow = armed(); press(slow, 5, 1000); slow.update(view({ selected: "a" }), 2600, "recovering", 1300, 5);
    expect(slow.remaining(1300)).toBe(2600);
  });
  it("goes on hitting the same enemy while held, and nobody else", () => {
    const c = armed(); press(c, 5, 1000); c.hold(true);
    expect(c.due(2000)).toBeUndefined();
    c.update(view({ selected: "a" }), 1400, "recovering", 1200, 5);
    expect(c.due(2700)?.line).toBe("attack #a"); c.pending(); c.sent(6);
    c.update(view({ selected: "b", targets: [enemies[1]!] }), 0, "", 5000, 6);
    expect(c.due(5000)).toBeUndefined(); expect(c.holdingOn).toBeUndefined();
    const calm = armed(); calm.update(view({ selected: "a", targets: [{ ...enemies[0]!, hostile: false }] }), 0, "", 1000); calm.hold(true);
    expect(calm.due(9000)).toBeUndefined();
  });
  it("stops at an empty gun, and never repeats a throw", () => {
    const gun = { ...strike, weapon: "pistol", ways: [{ id: "shoot", label: "Shoot", cmd: "attack {t}" }], gun: { ready: 1, size: 8, canReload: true } };
    const c = armed(); c.arm(gun, [], 1000); c.hold(true); c.arm({ ...gun, gun: { ...gun.gun, ready: 0 } }, [], 1000);
    expect(c.due(1000)).toBeUndefined(); expect(c.holdingOn).toBeUndefined();
    const t = armed(); t.arm({ ...strike, ways: [{ id: "throw", label: "Throw", cmd: "throw #k at {t}" }] }, [], 1000); t.hold(true); expect(t.holdingOn).toBeUndefined();
  });
  it("shows an aim settling at once", () => {
    const c = armed(); expect(c.aim(1000)?.line).toBe("aim #a"); c.sent(5);
    expect(c.steadiness(1500)).toBe(0.5); c.arm(strike, [], 1500, 4); expect(c.steadiness(1500)).toBe(0.5);
    c.arm(strike, [], 1600, 5); expect(c.steadiness(1600)).toBeUndefined();
  });
});

it("keeps an aim on screen through a drop, and takes a second press for impatience", () => {
  const strike = { weapon: "glock_19", ways: [{ id: "shoot", label: "Shoot", cmd: "shoot {t}" }], recoverMs: 2000, aimMs: 1000 };
  const view = { area: "yard", targets: [{ id: "a", name: "a raider", hostile: true, stance: "hostile" }], selected: "a", canAct: true, recent: [] };
  const c = new ActionControls();
  c.connection(true); c.arm(strike, [], 1000); c.update(view, 0, "", 1000);
  expect(c.aim(1000)?.line).toBe("aim #a"); c.sent(5);
  c.connection(false); c.connection(true);
  // Back, and the server hasn't had it yet.
  c.arm(strike, [], 3000, 4); c.update(view, 0, "", 3000, 4);
  expect(c.steadiness(3000)).toBe(1);
  expect(c.aim(3000)).toBeUndefined();
  c.arm({ ...strike, aim: { target: "a", ms: 0, total: 1000, holdMs: 30000 } }, [], 4000, 5); c.update(view, 0, "", 4000, 5);
  c.connection(false);
  expect(c.steadiness(90000)).toBe(1);
  c.connection(true); c.update(view, 0, "", 5000, 5);
  expect(c.aim(5000)?.line).toBe("aim off");
});
