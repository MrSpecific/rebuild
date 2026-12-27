import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS module served directly to browsers
import { ActionControls } from "../public/action-controls.js";
// @ts-expect-error plain JS module served directly to browsers
import { healthOf, intent, labels } from "../public/target-menu.js";
import { actionView } from "../src/engine/actions";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { initArea, login, newPlayer } from "../src/engine/engine";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { stanceOf, targetIcon } from "../src/engine/targets";
import type { AreaDef, Entity } from "../src/engine/types";
import { fightView } from "../src/engine/ui";
import "../src/world/world";

const NOW = 1000 * HOUR;
const area: AreaDef = { id: "test", name: "Ruins", desc: "Quiet ruins.", region: "r", outdoor: false, tags: ["lit"], exits: [] };
function setup(over: Partial<AreaDef> = {}) {
  const s = new AreaState({ ...structuredClone(area), ...over }, withConfig({ minds: { enabled: false } }), scripted([10]));
  initArea(s, NOW);
  const join = (name: string) => { const p = newPlayer(s, name, NOW); login(s, p.id, NOW); return p; };
  const spawn = (id: string) => s.spawn(id, { area: s.area.id }, NOW);
  const goFor = (e: Entity, at: Entity) => { (e.attrs ??= {}).target = at.id; };
  return { s, me: join("Ash"), join, spawn, goFor, target: (e: Entity) => actionView(s, me(), NOW).targets.find((t) => t.id === e.id) };
  function me() { return s.onlinePlayers().find((p) => p.name === "Ash")!; }
}

describe("what a target is", () => {
  it("gives every animal in the game its own kind of icon, and people theirs, all of them drawn", () => {
    const page = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
    const { spawn } = setup();
    for (const [id, t] of Object.entries(TEMPLATES)) {
      if (!t.npc) continue;
      const icon = targetIcon(spawn(id));
      expect(page, `${id}: ${icon}`).toContain(`<symbol id="i-${icon}"`);
      const animal = ["prey", "predator", "livestock"].includes(t.npc.role ?? "");
      expect(["person", "guard", "raider", "trader"].includes(icon), id).toBe(!animal);
      expect(icon, id).not.toBe("paw");
    }
  });

  it("goes by the animal, not the name somebody gave it, and falls back to a paw", () => {
    const { spawn } = setup();
    const dog = spawn("feral_dog"); dog.name = "Bear";
    expect(targetIcon(dog)).toBe("dog");
    const odd = spawn("rabbit"); odd.template = undefined; odd.name = "a pale crawling thing";
    expect(targetIcon(odd)).toBe("paw");
    odd.name = "a limping wolf";
    expect(targetIcon(odd)).toBe("wolf");
  });
});

describe("whose side they're on", () => {
  it("tells apart those against you, neither, and with you", () => {
    const { s, me, spawn, goFor } = setup();
    const raider = spawn("raider"), folk = spawn("survivor"), dog = spawn("feral_dog");
    dog.npc!.owner = me.name;
    folk.npc!.baseOpinion = 0;
    expect([raider, folk, dog].map((e) => stanceOf(s, me, e, NOW))).toEqual(["hostile", "neutral", "friendly"]);
    goFor(folk, me);
    expect(stanceOf(s, me, folk, NOW)).toBe("hostile");
  });

  it("counts whoever takes on your attacker as with you, and whoever goes for your party as against you", () => {
    const { s, me, join, spawn, goFor, target } = setup();
    const friend = join("Bo"), foe = spawn("survivor"), helper = spawn("survivor");
    foe.npc!.baseOpinion = helper.npc!.baseOpinion = 0;
    goFor(helper, foe);
    expect(stanceOf(s, me, helper, NOW)).toBe("neutral"); // somebody else's quarrel
    expect(target(helper)!.after).toBeTruthy();
    goFor(foe, me);
    expect(stanceOf(s, me, helper, NOW)).toBe("friendly");
    expect(fightView(s, me, NOW)!.allies!.map((a) => a.id)).toEqual([helper.id]);
    goFor(foe, friend);
    expect(stanceOf(s, me, foe, NOW)).toBe("neutral");
    me.player!.group = friend.player!.group = "g";
    expect(stanceOf(s, me, foe, NOW)).toBe("hostile");
  });

  it("doesn't call a running animal hostile", () => {
    const { s, me, spawn, goFor } = setup();
    const rabbit = spawn("rabbit"); goFor(rabbit, me);
    expect(rabbit.npc!.temper).toBe("passive");
    expect(stanceOf(s, me, rabbit, NOW)).not.toBe("hostile");
    expect(actionView(s, me, NOW).targets[0]!.after).toBeUndefined();
  });

  it("gives nothing away about somebody you can only hear, until they come for you", () => {
    const { s, me, spawn, goFor, target } = setup({ dark: true, tags: ["underground"] });
    const raider = spawn("raider"); for (const i of s.held(me.id)) if (i.lamp) i.lamp.on = false;
    expect(target(raider)).toMatchObject({ name: "somebody", icon: "help", stance: "unknown", hostile: false, friendly: false, maxHp: 0 });
    me.player!.combatTarget = { id: raider.id, area: s.area.id };
    expect(fightView(s, me, NOW)!.foes[0]).toMatchObject({ name: "somebody", icon: "help", health: "" });
    goFor(raider, me);
    expect(target(raider)).toMatchObject({ icon: "raider", stance: "hostile", after: "you" });
  });

  it("puts whoever is after you first", () => {
    const { s, me, spawn, goFor } = setup();
    const folk = spawn("survivor"), idle = spawn("raider"), onMe = spawn("raider");
    folk.npc!.baseOpinion = 0; goFor(onMe, me);
    expect(actionView(s, me, NOW).targets.map((t) => t.id)).toEqual([onMe.id, idle.id, folk.id]);
  });
});

describe("the target button", () => {
  const t = (id: string, extra = {}) => ({ id, name: `the ${id}`, hp: 5, maxHp: 10, hostile: true, stance: "hostile", ...extra });
  it("passes over friends and bystanders on Next while there's anybody else", () => {
    const c = new ActionControls(); c.connection(true);
    const ally = t("ally", { hostile: false, stance: "friendly" }), folk = t("folk", { hostile: false, friendly: true, stance: "neutral" });
    c.update({ area: "a", canAct: true, targets: [t("one"), t("two"), folk, ally] }, 0, "", 1);
    expect([c.next().id, c.next().id, c.next().id]).toEqual(["two", "one", "two"]);
    c.update({ area: "a", canAct: true, targets: [folk, ally] }, 0, "", 1);
    expect([c.next().id, c.next().id]).toEqual(["folk", "ally"]);
  });
  it("turns to whoever comes for you once your target is gone, but not after you let one go", () => {
    const c = new ActionControls(); c.connection(true);
    const see = (...targets: unknown[]) => c.update({ area: "a", canAct: true, selected: "one", targets }, 0, "", 1);
    see(t("one"), t("two"));
    see(t("two"));
    expect(c.selected).toBe(""); // hostile, but not coming for you
    see(t("two", { after: "you" }));
    expect(c.selected).toBe("two");
    c.clear();
    see(t("two", { after: "you" }));
    expect(c.selected).toBe("");
  });
  it("words names, health and intent", () => {
    expect(labels([t("rat"), t("rat"), t("dog")])).toEqual(["rat (1)", "rat (2)", "dog"]);
    expect(healthOf(t("rat"))).toBe(50);
    expect(healthOf({ hp: 0, maxHp: 0, health: "" })).toBeUndefined();
    expect([intent({ after: "you" }), intent({ after: "the rat" }), intent({})]).toEqual(["after you", "going for the rat", ""]);
  });
});
