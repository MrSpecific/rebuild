import { describe, expect, it, vi } from "vitest";
import { describeRoom, repeatApplicable, completionWords } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { exitOpen, sceneMenuOptions, toolsFor } from "../src/engine/interact";
import { plain } from "../src/engine/markup";
import { powerThreshold } from "../src/engine/progression";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity, RememberedAction } from "../src/engine/types";
import { allAreas, getArea, ZONES } from "../src/world/world";
import { validateWorld } from "../src/world/validate";

const NOW = 1020 * HOUR; // noon
function setup(id: string) {
  const s = new AreaState(getArea(id)!, withConfig(), scripted([20]));
  initArea(s, NOW);
  for (const e of s.here()) if (e.npc) s.remove(e.id);
  const a = newPlayer(s, "Ash", NOW); login(s, a.id, NOW);
  s.rng = scripted([20]);
  const act = (line: string, actor = a, now = NOW) => handle(s, actor.id, line, { now, realNow: now });
  const run = (line: string, actor = a, now = NOW) => {
    const out = act(line, actor, now);
    expect(out.host.some(h => h.type === "gm"), line).toBe(false);
    return out.messages.filter(m => Array.isArray(m.to) && m.to.includes(actor.id)).map(m => plain(m.text)).join("\n");
  };
  const give = (template: string, qty = 1) => { for (let i = 0; i < qty; i++) s.give(a, template, NOW); };
  return { s, a, act, run, give };
}

function menu(a: Entity): string[] { return (a.attrs?.menu as { options: string[] } | undefined)?.options ?? []; }

describe("environmental encounters", () => {
  it("registers reachable optional areas with free return routes and valid rewards", () => {
    expect(validateWorld(allAreas(), ZONES)).toEqual([]);
    for (const [from, dir, to, back] of [["fields", "east", "ditch_orchard", "west"], ["mall_atrium", "down", "mall_service_alcove", "up"]]) {
      const { s, a, act } = setup(from!);
      expect(act(dir!).transfers).toEqual([]);
      expect(exitOpen(s, s.area.exits.find(x => x.to === to)!, a)).toBe(false);
      const destination = setup(to!);
      expect(destination.act(back!).transfers).toContainEqual(expect.objectContaining({ to: from }));
    }
  });

  it("shows material costs, risk, and a tool-free alternative at a blocked crossing", () => {
    const { run, a } = setup("fields");
    const text = run("inspect footbridge");
    expect(text).toContain("2 × a wooden plank");
    expect(text).toContain("8 energy per attempt");
    expect(text).toContain("risk: up to 4 HP");
    expect(run("east")).toContain("Climb down");
    expect(menu(a)).toContain("climb footbridge");
  });

  it("consumes all required components only on success and opens a shared route", () => {
    const { s, a, run, give, act } = setup("fields");
    give("crowbar"); give("plank", 2); give("nails");
    const energy = a.needs!.energy;
    expect(run("repair footbridge")).toContain("You need to carry");
    expect(s.countOf(a.id, "plank")).toBe(2);
    expect(a.needs!.energy).toBe(energy);
    give("nails");
    expect(run("use crowbar on footbridge")).toContain("repaired crossing");
    expect(s.countOf(a.id, "plank")).toBe(0);
    expect(s.countOf(a.id, "nails")).toBe(0);
    expect(a.needs!.energy).toBe(energy! - 4);
    expect(menu(a)).toContain("east");
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    expect(act("east", other).transfers).toContainEqual(expect.objectContaining({ to: "ditch_orchard" }));
    expect(run("climb footbridge")).toContain("already done");
    expect(a.needs!.energy).toBe(energy! - 4);
    const loaded = setup("fields"); loaded.s.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    expect(loaded.act("east").transfers).toContainEqual(expect.objectContaining({ to: "ditch_orchard" }));
    expect(plain(describeRoom(loaded.s, loaded.a, NOW))).toContain("now leads east");
    expect(plain(describeRoom(loaded.s, loaded.a, NOW))).not.toContain("blocks an orchard");
  });

  it("charges for failed attempts, limits retry spam across reloads, and never kills with a minor mishap", () => {
    const { s, a, run } = setup("fields");
    s.rng = scripted([1]); a.stats!.agi = 10; a.stats!.hp = 3;
    expect(run("climb footbridge")).toContain("HP -2");
    expect(a.stats!.hp).toBe(1);
    expect(a.needs!.energy).toBe(92);
    expect(s.scene.enc_bridge).toBeUndefined();
    const xp = a.skills?.athletics?.xp;
    a.attrs = JSON.parse(JSON.stringify(a.attrs)); // the saved player restores the retry timer
    expect(run("climb footbridge")).toContain("reassess");
    expect(a.needs!.energy).toBe(92);
    expect(a.skills?.athletics?.xp).toBe(xp);
    s.rng = scripted([20]);
    expect(run("climb footbridge", a, NOW + 5 * 60_000)).toContain("solid crossing");
    expect(a.needs!.energy).toBeCloseTo(84 - s.config.energy.drainPerHour / 12);
  });

  it("leaves repair materials intact when an improvised tool fails", () => {
    const { s, a, run, give } = setup("fields");
    give("pipe"); give("plank", 2); give("nails", 2);
    s.rng = scripted([1]); a.stats!.str = 10;
    run("repair footbridge");
    expect(s.scene.enc_bridge).toBeUndefined();
    expect(s.countOf(a.id, "plank")).toBe(2);
    expect(s.countOf(a.id, "nails")).toBe(2);
    expect(a.needs!.energy).toBe(96);
  });

  it("uses perception rather than the default survival skill for examining the cache", () => {
    const novice = setup("under_bridge"), expert = setup("under_bridge");
    for (const f of [novice, expert]) { f.s.rng = scripted([7]); f.a.stats!.wits = 10; }
    expert.a.skills = { perception: { xp: powerThreshold(expert.s, 6) } };
    novice.run("survey cache"); expert.run("survey cache");
    expect(novice.s.scene.enc_cache_survey).toBeUndefined();
    expect(expert.s.scene.enc_cache_survey).toBe("done");
    expect(novice.a.skills?.perception?.xp).toBeGreaterThan(0);
    expect(novice.a.skills?.survival).toBeUndefined();
  });

  it("shares risky retries across alternatives but allows a safe solution", () => {
    const { s, a, run, give } = setup("under_bridge");
    run("survey cache");
    s.rng = scripted([1]); a.stats!.agi = 10;
    run("pull cache");
    expect(run("open cache")).toContain("reassess");
    give("knife"); s.rng = scripted([20]);
    expect(run("cut cache")).toContain("are intact");
    expect(s.scene.enc_cache).toBe("done");
  });

  it.each([
    ["under_bridge", "survey cache", "knife", "cut cache", "pull cache", "enc_cache"],
    ["warehouse", "", "", "brace shelving", "salvage shelving", "enc_shelf"],
  ])("%s: stale menus and alternate methods cannot duplicate a shared reward", (id, prepare, tool, safe, risky, state) => {
    const { s, a, run, give } = setup(id);
    if (tool) give(tool);
    if (id === "warehouse") { give("plank"); give("paracord"); }
    if (prepare) run(prepare);
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    run(`inspect ${id === "warehouse" ? "shelving" : "cache"}`, other);
    const choice = menu(other).indexOf(risky) + 1;
    expect(choice).toBeGreaterThan(0);
    expect(run(safe)).toContain("collect all");
    expect(s.scene[state]).toBe("done");
    const items = s.here().filter(e => e.kind === "item").map(e => e.id);
    expect(run(String(choice), other)).toContain("already done");
    expect(run(risky)).toContain("already done");
    expect(s.here().filter(e => e.kind === "item").map(e => e.id)).toEqual(items);
    const loaded = setup(id); loaded.s.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    expect(loaded.run(risky)).toContain("already done");
  });

  it("keeps loot optional and preserves more supplies through the cautious cache route", () => {
    const safe = setup("under_bridge"), risky = setup("under_bridge");
    safe.give("knife"); safe.run("survey cache"); safe.run("disarm cache");
    expect(safe.s.countOf(safe.a.id, "radio_battery")).toBe(0);
    safe.run("collect none");
    expect(safe.s.here().some(e => e.template === "radio_battery")).toBe(true);
    const before = risky.s.countOf(risky.a.id, "bandage");
    risky.run("pull cache"); risky.run("collect all");
    expect(risky.s.countOf(risky.a.id, "radio_battery")).toBe(0);
    expect(risky.s.countOf(risky.a.id, "bandage")).toBe(before + 1);
  });

  it("chains camp clues to a separate finite stash and hides exhausted choices", () => {
    const { s, a, run, give } = setup("i_motel");
    give("shovel");
    expect(run("dig camp")).toContain("Follow the chalk");
    run("search camp"); run("collect all");
    expect(s.countOf(a.id, "wool_scarf")).toBe(1);
    run("survey camp");
    expect(menu(a)).toContain("dig abandoned camp");
    expect(run("1")).toContain("wrapped bundle");
    run("collect all");
    expect(s.countOf(a.id, "fish_hook")).toBe(3);
    expect(run("inspect camp")).toContain("No usable supplies remain");
    expect(menu(a)).toEqual([]);
    expect(run("dig camp")).toContain("already done");
  });

  it.each(["oil sluice", "pry sluice"])("%s drains the service steps without replenishing them", command => {
    const { s, a, run, give, act } = setup("mall_atrium");
    give("crowbar"); give("cooking_fat");
    expect(run(command)).toMatch(/drain|rushes out/);
    expect(act("down").transfers).toContainEqual(expect.objectContaining({ to: "mall_service_alcove" }));
    const energy = a.needs!.energy;
    expect(run(command === "oil sluice" ? "pry sluice" : "oil sluice")).toContain("already done");
    expect(a.needs!.energy).toBe(energy);
    expect(plain(describeRoom(s, a, NOW))).not.toContain("flooded service passage descends");
  });

  it.each([["ditch_orchard", "search basket", "dried_apples", 3], ["mall_service_alcove", "open case", "radio_battery", 2]] as const)("%s has one shared supply cache", (id, command, template, qty) => {
    const { s, a, run } = setup(id);
    run(command); run("collect all");
    expect(s.countOf(a.id, template)).toBe(qty);
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    expect(run(command, other)).toContain("already done");
    expect(s.countOf(other.id, template)).toBe(0);
  });

  it("rejects darkness, exhaustion and missing tools without charging or rolling", () => {
    const { s, a, run, give } = setup("under_bridge");
    const roll = vi.spyOn(s.rng, "die");
    s.area = { ...s.area, outdoor: false, dark: true };
    expect(run("pull cache")).toContain("too dark");
    s.area = { ...s.area, dark: false };
    expect(a.needs!.energy).toBe(100);
    a.needs!.energy = 4;
    expect(run("pull cache")).toContain("need 5 energy");
    expect(roll).not.toHaveBeenCalled();
    a.needs!.energy = 100; run("survey cache");
    const energy = a.needs!.energy;
    for (const tool of toolsFor(s, a, "blade")) s.remove(tool.id);
    expect(run("cut cache")).toContain("need a blade");
    expect(a.needs!.energy).toBe(energy);
    give("knife"); a.conditions = { bound: true };
    expect(run("use knife on cache")).toContain("tied up");
    expect(s.scene.enc_cache).toBeUndefined();
  });

  it("keeps recent shortcuts read-only and filters unavailable encounter actions", () => {
    const { s, a, give } = setup("warehouse");
    const action: RememberedAction = { line: "brace shelving", label: "Brace", area: s.area.id, scenery: { key: "shelving", action: 0 } };
    expect(repeatApplicable(s, a, action, NOW)).toBe(false);
    give("plank"); give("paracord");
    const before = JSON.stringify([...s.entities.values()]);
    const die = vi.spyOn(s.rng, "die");
    expect(repeatApplicable(s, a, action, NOW)).toBe(true);
    expect(JSON.stringify([...s.entities.values()])).toBe(before);
    expect(die).not.toHaveBeenCalled();
    a.needs!.energy = 0;
    expect(repeatApplicable(s, a, action, NOW)).toBe(false);
    a.needs!.energy = 100; s.scene.enc_shelf = "done";
    expect(repeatApplicable(s, a, action, NOW)).toBe(false);
    expect(sceneMenuOptions(s, a, s.area.scenery!.find(sc => sc.keywords.includes("shelving"))!)).toEqual([]);
  });

  it("offers local encounter names in autocomplete", () => {
    const { s, a } = setup("under_bridge");
    expect(completionWords(s, a)).toContain("suspicious cache");
    expect(completionWords(s, a)).not.toContain("footbridge");
  });
});
