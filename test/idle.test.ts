import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { advance, handle, login, logout, newPlayer } from "../src/engine/engine";
import { idleSince } from "../src/engine/idle";
import type { DialogState } from "../src/engine/dialog";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { panelView } from "../src/engine/ui";

const T0 = 1_000 * HOUR;

function setup() {
  const s = new AreaState({ id: "camp", name: "Camp", desc: "A quiet camp.", exits: [], safe: true, outdoor: false, region: "test" }, withConfig(), mulberry32(1));
  const p = newPlayer(s, "Ana", T0);
  login(s, p.id, T0);
  Object.assign(p.needs!, { energy: 20, hunger: 10, thirst: 10 });
  p.stats!.hp = 4;
  return { s, p };
}

/** Ticks every game half hour, as the host would. */
function pass(s: AreaState, from: number, hours: number): void {
  for (let h = 0.5; h <= hours; h += 0.5) advance(s, from + h * HOUR);
}

describe("idle and away", () => {
  it("restores energy and HP while idle, energy fastest, with a gentle rise in hunger and thirst", () => {
    const { s, p } = setup();
    pass(s, T0, 2);
    const energy = (p.needs!.energy! - 20) / 80, hp = (p.stats!.hp - 4) / 20;
    expect(energy).toBeGreaterThan(hp);
    expect(hp).toBeGreaterThan(0.4);
    expect(p.needs!.hunger).toBeGreaterThan(10);
    expect(p.needs!.hunger).toBeLessThan(12);
  });

  it("keeps spending energy while actively searching", () => {
    const { s, p } = setup();
    for (let m = 5; m <= 120; m += 5) handle(s, p.id, "search around", { now: T0 + m * MINUTE, realNow: T0 + m * MINUTE });
    expect(p.needs!.energy).toBeLessThan(20);
  });

  it("gives the same result in one step as in many", () => {
    const a = setup(), b = setup();
    pass(a.s, T0, 6);
    advance(b.s, T0 + 6 * HOUR);
    for (const k of ["energy", "hunger", "thirst"] as const) expect(a.p.needs![k]).toBeCloseTo(b.p.needs![k]!, 5);
  });

  it("rests you while logged out, says so on return, and never lets a long absence make you hungry enough to matter", () => {
    const { s, p } = setup();
    logout(s, p.id, T0 + MINUTE);
    const out = login(s, p.id, T0 + 24 * 30 * HOUR);
    expect(p.needs!.energy).toBe(100);
    expect(p.stats!.hp).toBe(p.stats!.maxHp);
    expect(p.needs!.hunger).toBe(s.config.idle.needsCap);
    expect(p.needs!.thirst).toBe(s.config.idle.needsCap);
    expect(s.config.idle.needsCap).toBeLessThan(s.config.needs.warnAt);
    expect(out.messages.map((m) => m.text).join("\n")).toContain("You rested while you were away: +80 energy, +20 HP.");
  });

  it("doesn't lower needs already past the cap, or rest anyone who is being fought", () => {
    const { s, p } = setup();
    p.needs!.hunger = 80;
    logout(s, p.id, T0 + MINUTE);
    login(s, p.id, T0 + 10 * HOUR);
    expect(p.needs!.hunger).toBeCloseTo(80, 0);
    p.needs!.energy = 50;
    const raider = s.spawn("raider", { area: "camp" }, T0 + 10 * HOUR);
    (raider.attrs ??= {}).target = p.id;
    advance(s, T0 + 12 * HOUR);
    expect(p.needs!.energy).toBeLessThan(50);
  });

  it("shows idle recovery in the panel", () => {
    const { s, p } = setup();
    expect(panelView(s, p, T0 + MINUTE).recovering).not.toContain("energy");
    expect(panelView(s, p, T0 + HOUR).recovering).toEqual(expect.arrayContaining(["energy", "hp"]));
  });
});


describe("catching your breath during quiet activities", () => {
  it.each(["inventory", "i", "look", "inspect self", "help", "wait", "say Hello there", "'Hello", "recipes", "list"])("recovers over elapsed time while using %s", line => {
    const { s, p } = setup();
    for (let m = 0; m <= 30; m += 2) handle(s, p.id, line, { now: T0 + m * MINUTE, realNow: T0 + m * MINUTE });
    expect(p.needs!.energy).toBeCloseTo(35);
    expect(panelView(s, p, T0 + 30 * MINUTE).recovering).toContain("energy");
    expect(idleSince(s, p, T0 + 30 * MINUTE)).toBeUndefined();
    expect(p.needs!.hunger).toBeCloseTo(10 + s.config.needs.hungerPerHour / 2);
  });

  it("recovers while moving items in and out of bags and changing equipment", () => {
    const { s, p } = setup(), pack = s.give(p, "backpack", T0), knife = s.contents(p.id).find(i => i.template === "knife")!;
    const lines = [`wear #${pack.id}`, `remove #${knife.id}`, `put #${knife.id} in #${pack.id}`, `close #${pack.id}`, `open #${pack.id}`, `get #${knife.id} from #${pack.id}`, `wield #${knife.id}`];
    for (let n = 0; n < lines.length; n++) handle(s, p.id, lines[n]!, { now: T0 + n * 2 * MINUTE, realNow: T0 + n * 2 * MINUTE });
    expect(knife.loc.in).toBe(p.id); expect(p.equipment!.weapon).toBe(knife.id);
    expect(p.needs!.energy).toBeCloseTo(26);
  });

  it("includes numbered replies and free-text NPC conversations", () => {
    const { s, p } = setup(), npc = s.spawn("survivor", { area: s.area.id }, T0);
    handle(s, p.id, `talk #${npc.id}`, { now: T0, realNow: T0 });
    const dialog = p.attrs!.dialog as DialogState;
    const who = dialog.choices!.findIndex(c => c.intent === "who");
    expect(who).toBeGreaterThanOrEqual(0);
    handle(s, p.id, String(who + 1), { now: T0 + 2 * MINUTE, realNow: T0 + 2 * MINUTE });
    handle(s, p.id, "How are you?", { now: T0 + 4 * MINUTE, realNow: T0 + 4 * MINUTE });
    advance(s, T0 + 6 * MINUTE);
    expect(p.needs!.energy).toBeCloseTo(23);
    expect(p.player!.quietAt).toBe(T0 + 4 * MINUTE);
  });

  it("treats a command chosen from conversation according to the action it actually performs", () => {
    const { s, p } = setup(), npc = s.spawn("survivor", { area: s.area.id }, T0);
    handle(s, p.id, `talk #${npc.id}`, { now: T0, realNow: T0 });
    (p.attrs!.dialog as DialogState).choices = [{ text: "Search nearby.", intent: "cmd:search around" }];
    handle(s, p.id, "1", { now: T0 + 2 * MINUTE, realNow: T0 + 2 * MINUTE });
    expect(p.player!.quietAt).toBeUndefined();
    expect(p.needs!.energy).toBeCloseTo(21 - s.config.explore.energyCost);
  });

  it("stops recovery and charges normal energy on an actual step to another area", () => {
    const { s, p } = setup(); s.area.exits = [{ dir: "north", to: "camp_square" }];
    handle(s, p.id, "inventory", { now: T0, realNow: T0 });
    const out = handle(s, p.id, "north", { now: T0 + 2 * MINUTE, realNow: T0 + 2 * MINUTE });
    expect(out.transfers).toHaveLength(1);
    expect(p.player!.quietAt).toBeUndefined();
    expect(p.needs!.energy).toBeCloseTo(21 - s.config.energy.perMove);
  });

  it("does not give energy for clicks, retroactively credit active time, or exceed 100", () => {
    const { s, p } = setup();
    handle(s, p.id, "inventory", { now: T0 + 2 * MINUTE, realNow: T0 + 2 * MINUTE });
    const before = 20 - s.config.energy.drainPerHour * 2 / 60;
    expect(p.needs!.energy).toBeCloseTo(before);
    for (let n = 0; n < 50; n++) handle(s, p.id, "inventory", { now: T0 + 2 * MINUTE, realNow: T0 + 2 * MINUTE });
    expect(p.needs!.energy).toBeCloseTo(before);
    advance(s, T0 + 4 * MINUTE); expect(p.needs!.energy).toBeCloseTo(before + 1);
    p.needs!.energy = 99.8;
    advance(s, T0 + 6 * MINUTE); expect(p.needs!.energy).toBe(100);
    expect(panelView(s, p, T0 + 6 * MINUTE).recovering).not.toContain("energy");
  });

  it("ends quiet recovery for movement, work, and searching, then resumes when quiet", () => {
    for (const action of ["north", "work", "search around", "look for wood"]) {
      const { s, p } = setup();
      handle(s, p.id, "inventory", { now: T0, realNow: T0 });
      handle(s, p.id, action, { now: T0 + 2 * MINUTE, realNow: T0 + 2 * MINUTE });
      expect(p.player!.quietAt, action).toBeUndefined();
      const before = p.needs!.energy!;
      advance(s, T0 + 4 * MINUTE);
      expect(p.needs!.energy, action).toBeLessThan(before);
      handle(s, p.id, "inventory", { now: T0 + 4 * MINUTE, realNow: T0 + 4 * MINUTE });
      advance(s, T0 + 6 * MINUTE); expect(p.needs!.energy, action).toBeGreaterThan(before - 0.1);
    }
  });

  it("does not recover during NPC attacks, PvP, or an ongoing careful search", () => {
    for (const mode of ["npc", "pvp", "search"]) {
      const { s, p } = setup();
      if (mode === "npc") {
        const npc = s.spawn("raider", { area: s.area.id }, T0); npc.attrs!.target = p.id;
      } else if (mode === "pvp") {
        const other = newPlayer(s, "Bo", T0); login(s, other.id, T0);
        p.player!.recentAttackers = [{ id: other.id, area: s.area.id, at: T0 }];
      } else p.attrs!.searching = { until: T0 + HOUR, total: HOUR };
      handle(s, p.id, "inventory", { now: T0, realNow: T0 });
      advance(s, T0 + MINUTE);
      expect(p.needs!.energy, mode).toBeLessThan(20);
      expect(panelView(s, p, T0 + MINUTE).recovering, mode).not.toContain("energy");
    }
  });

  it("survives save/load and gives the same energy with large or small time steps", () => {
    const a = setup(), b = setup();
    for (const { s, p } of [a, b]) handle(s, p.id, "inventory", { now: T0, realNow: T0 });
    b.s.add(JSON.parse(JSON.stringify(b.p)));
    for (let m = 2; m <= 30; m += 2) advance(a.s, T0 + m * MINUTE);
    advance(b.s, T0 + 30 * MINUTE);
    expect(a.p.needs!.energy).toBeCloseTo(b.s.get(b.p.id)!.needs!.energy!);
    expect(a.p.needs!.energy).toBeCloseTo(35);
  });
});
