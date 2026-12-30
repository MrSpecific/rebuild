import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { AreaState, isAwake } from "../src/engine/state";
import { addStatus, hasStatus } from "../src/engine/statuses";
import { pickerTargets, verbTargets } from "../src/engine/suggest";
import "../src/world/world";

const NOW = 1000 * HOUR;
function setup(kind: "npc" | "player" = "npc") {
  const s = new AreaState({ id: "yard", name: "Yard", desc: "A quiet yard.", outdoor: false, region: "test", tags: ["lit"], exits: [] }, withConfig({ minds: { enabled: false } }), scripted([20]));
  s.now = NOW;
  const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  const target = kind === "npc" ? s.spawn("survivor", { area: s.area.id }, NOW) : newPlayer(s, "Leah Amsel", NOW);
  if (target.player) login(s, target.id, NOW);
  target.name = "Leah Amsel"; target.keywords = ["leah amsel", "leah", "leah_amsel"];
  for (const who of [me, target]) {
    for (const item of s.held(who.id)) s.remove(item.id);
    who.equipment = {}; who.conditions = {}; who.statuses = {};
  }
  const run = (command: string) => handle(s, me.id, command, { now: NOW, realNow: NOW });
  const text = (command: string) => plain(run(command).messages.filter(m => m.to !== "room" && m.to.includes(me.id)).map(m => m.text).join("\n"));
  const down = () => { target.conditions = { unconsciousUntil: NOW + HOUR }; target.stats!.hp = 1; };
  return { s, me, target, run, text, down };
}

describe.each(["npc", "player"] as const)("helping a nearby %s", kind => {
  it.each(["wake leah amsel", "wake up leah amsel", "wake leah amsel up", "rouse leah amsel", "revive leah amsel", "resuscitate leah amsel"])("%s revives the named person, not the actor", command => {
    const g = setup(kind); g.down();
    g.me.conditions = { resting: "rest" };
    const hp = g.me.stats!.hp, out = g.run(command);
    expect(isAwake(g.target, NOW)).toBe(true);
    expect(g.target.stats!.hp).toBeGreaterThan(1);
    expect(g.me.conditions.resting).toBe("rest"); expect(g.me.stats!.hp).toBe(hp);
    expect(out.events.filter(e => e.type === "wake")).toEqual([expect.objectContaining({ actor: g.me.id, target: g.target.id })]);
    expect(out.messages.some(m => m.to !== "room" && m.to.includes(g.target.id) && m.text.includes("consciousness"))).toBe(true);
    // Repeating a stale wake action cannot award more healing or experience.
    const xp = g.me.player!.xp, healed = g.target.stats!.hp;
    expect(g.text(command)).toContain("awake already");
    expect(g.me.player!.xp).toBe(xp); expect(g.target.stats!.hp).toBe(healed);
  });

  it("wakes ordinary sleepers without revival healing or experience", () => {
    const g = setup(kind); g.target.conditions = { resting: "sleep" }; g.target.stats!.hp = 5;
    const xp = g.me.player!.xp;
    expect(g.text("wake leah amsel")).toContain("gently wake Leah Amsel");
    expect(g.target.conditions.resting).toBeUndefined(); expect(g.target.stats!.hp).toBe(5);
    expect(g.me.player!.xp).toBe(xp);
  });

  it.each(["help leah amsel up", "help up leah amsel", "assist leah amsel up", "stand leah amsel"])("%s helps someone knocked down to their feet", command => {
    const g = setup(kind); addStatus(g.s, g.target, "knocked_down", NOW);
    expect(g.text(command)).toContain("You help Leah Amsel back");
    expect(hasStatus(g.target, "knocked_down", NOW)).toBe(false);
  });

  it("offers help through inspection and a menu whose commands address the exact person", () => {
    const g = setup(kind); g.down(); g.target.conditions!.bound = true; g.s.give(g.me, "bandage", NOW);
    expect(g.text("inspect leah amsel")).toContain("help Leah Amsel");
    expect(g.text("help leah amsel")).toContain("Tend Leah Amsel's wounds");
    const options = (g.me.attrs!.menu as { options: string[] }).options;
    expect(options).toEqual([`diagnose #${g.target.id}`, `wake #${g.target.id}`, `bandage #${g.target.id}`, `free #${g.target.id}`]);
    const out = g.run("2");
    expect(isAwake(g.target, NOW)).toBe(true); expect(g.target.conditions!.bound).toBe(true);
    expect(out.events.some(e => e.type === "wake" && e.target === g.target.id)).toBe(true);
  });

  it("heals wounds with actual supplies and reports the actual HP restored", () => {
    const g = setup(kind); g.target.stats!.hp = g.target.stats!.maxHp - 1;
    g.target.conditions!.bleeding = { since: NOW, until: NOW + HOUR, perMinute: 1 }; const supply = g.s.give(g.me, "bandage", NOW);
    expect(g.text("heal leah amsel")).toContain("+1 HP");
    expect(g.target.stats!.hp).toBe(g.target.stats!.maxHp); expect(g.target.conditions!.bleeding).toBeUndefined();
    expect(g.s.get(supply.id)).toBeUndefined();
  });

  it("does not resurrect the dead or waste their helper's medical supplies", () => {
    const g = setup(kind); g.down(); g.target.conditions!.dead = true;
    const supply = g.s.give(g.me, "bandage", NOW), xp = g.me.player!.xp;
    for (const command of ["wake", "revive", "heal", "aid"]) {
      expect(g.text(`${command} leah amsel`)).toContain("dead");
      expect(g.target.stats!.hp).toBe(1); expect(g.target.conditions!.dead).toBe(true);
    }
    expect(g.s.get(supply.id)).toBe(supply); expect(g.me.player!.xp).toBe(xp);
  });

  it("suggests unconscious targets for wake and revive, and drops stale targets", () => {
    const g = setup(kind); g.down();
    for (const command of ["wake", "rouse", "revive", "aid", "help"]) {
      const options = pickerTargets(g.s, g.me, NOW)[verbTargets()[command]!];
      expect(options!.some(o => g.s.find(o.fill, g.s.here()) === g.target)).toBe(true);
    }
    g.run("wake leah amsel");
    expect(pickerTargets(g.s, g.me, NOW).fallen).toEqual([]);
    expect(pickerTargets(g.s, g.me, NOW).wakeable).toEqual([]);
  });
});

describe("care boundaries", () => {
  it("preserves self wake and documentation help", () => {
    const g = setup(); g.me.conditions = { resting: "sleep" };
    expect(g.text("wake up")).toContain("You wake and stretch");
    expect(g.text("wake")).toContain("already up");
    expect(g.text("help fighting")).toContain("trip <target>");
    expect(g.text("help wake")).toContain("wake [name]");
    expect(g.text("help")).toContain("help moving");
  });

  it("does not substitute the actor, an item, or an absent person for an unknown target", () => {
    const g = setup(); g.me.conditions = { resting: "sleep" };
    const item = g.s.spawn("bandage", { area: g.s.area.id }, NOW);
    for (const query of ["nobody here", `#${item.id}`, "leah amsel"]) {
      g.target.loc.area = "elsewhere";
      expect(g.text(`wake ${query}`)).toContain("Wake whom?");
      expect(g.me.conditions.resting).toBe("sleep");
    }
  });

  it("does not act on a stale menu after its patient leaves", () => {
    const g = setup(); g.down(); g.run("help leah amsel"); g.target.loc.area = "elsewhere";
    g.run("2"); expect(isAwake(g.target, NOW)).toBe(false);
  });

  it("browsing care leaves wound compression in place until the player actually helps", () => {
    const g = setup(); g.down(); g.me.stats!.hp = 5;
    g.me.conditions = { bleeding: { since: NOW, until: NOW + HOUR, perMinute: 1, compression: { since: NOW, until: NOW + HOUR } } };
    g.run("help leah amsel");
    expect(g.me.conditions.bleeding!.compression).toBeDefined();
    g.run("2");
    expect(g.me.conditions.bleeding!.compression).toBeUndefined();
    expect(isAwake(g.target, NOW)).toBe(true);
  });

  it("doesn't let unconscious or bound helpers bypass action restrictions through help", () => {
    const g = setup(); g.down();
    for (const conditions of [{ unconsciousUntil: NOW + HOUR }, { bound: true }]) {
      g.me.conditions = conditions;
      const out = g.run("help leah amsel up");
      expect(out.events.some(e => e.type === "wake")).toBe(false);
      expect(isAwake(g.target, NOW)).toBe(false);
      expect(g.me.attrs?.menu).toBeUndefined();
    }
  });

  it("waking does not untie someone or stop ongoing bleeding", () => {
    const g = setup(); g.down(); g.target.conditions!.bound = true;
    g.target.conditions!.bleeding = { since: NOW, until: NOW + HOUR, perMinute: 1 };
    addStatus(g.s, g.target, "knocked_down", NOW);
    g.run("wake leah amsel");
    expect(g.target.conditions!.bound).toBe(true); expect(g.target.conditions!.bleeding?.perMinute).toBe(1);
    expect(g.text("help leah amsel up")).toContain("Free Leah Amsel");
    expect(hasStatus(g.target, "knocked_down", NOW)).toBe(true);
  });

  it("rejects aid to an actively attacking NPC before taking ground supplies", () => {
    const g = setup(); g.target.stats!.hp = 1; g.target.attrs = { ...g.target.attrs, target: g.me.id };
    const supply = g.s.spawn("bandage", { area: g.s.area.id }, NOW);
    expect(g.text("heal leah amsel")).toContain("won't let you get that close");
    expect(supply.loc).toEqual({ area: g.s.area.id }); expect(g.target.stats!.hp).toBe(1);
  });
});
