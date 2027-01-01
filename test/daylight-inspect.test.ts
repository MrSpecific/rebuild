import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { dayCycle, wildHere } from "../src/engine/daylight";
import { handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { lightHere } from "../src/engine/interact";
import { plain } from "../src/engine/markup";
import { applyQuality } from "../src/engine/quality";
import { consumePortions } from "../src/engine/portions";
import { scripted } from "../src/engine/rng";
import { doSearch } from "../src/engine/scavenge";
import { AreaState, Out } from "../src/engine/state";
import { detect } from "../src/engine/stealth";
import { clockText } from "../src/engine/ui";
import type { AreaDef, Outcome } from "../src/engine/types";

const DAY = 12 * HOUR, NIGHT = (12 * 24 + 22) * HOUR; // no moon
const area: AreaDef = { id: "test", name: "Ruins", desc: "A ruined street.", outdoor: true, region: "r", exits: [], finds: { easy: ["rag"], medium: ["bandage"], hard: ["knife"] } };
const text = (out: Outcome) => out.messages.map((m) => plain(m.text)).join("\n");
function setup(def = area, now = DAY) {
  const s = new AreaState(structuredClone(def), withConfig({ minds: { enabled: false } }), scripted([10]));
  initArea(s, now);
  const a = newPlayer(s, "Ana", now); login(s, a.id, now);
  const run = (line: string, at = now) => handle(s, a.id, line, { now: at, realNow: at });
  return { s, a, run };
}

describe("a shared day and night cycle", () => {
  it.each([[0, "night"], [4.999, "night"], [5, "dawn"], [7.999, "dawn"], [8, "day"], [12, "day"], [16.999, "day"], [17, "dusk"], [19.999, "dusk"], [20, "night"], [29, "dawn"], [-1, "night"]] as const)("uses the game clock at hour %s", (hour, phase) => {
    expect(dayCycle(hour * HOUR).phase).toBe(phase);
    expect(dayCycle(hour * HOUR).dark).toBe(phase === "night");
  });

  it.each([false, true])("varies the language by day while keeping each period stable (wild: %s)", wild => {
    for (const [start, end] of [[5, 7.999], [8, 11.999], [12, 16.999], [17, 19.999], [20, 28.999]]) {
      const lines = new Set<string>();
      for (let day = -2; day < 10; day++) {
        const at = (day * 24 + start!) * HOUR;
        const cycle = dayCycle(at, wild);
        expect(dayCycle((day * 24 + end!) * HOUR, wild).text).toBe(cycle.text);
        expect(dayCycle(at, wild)).toEqual(cycle);
        expect(cycle.text.length).toBeGreaterThan(0);
        if (wild) expect(cycle.text).not.toMatch(/street|building|roof|ruins|doorway/i);
        lines.add(cycle.text);
      }
      expect(lines.size).toBeGreaterThan(1);
    }
  });

  it("distinguishes morning from afternoon without changing the daylight phase", () => {
    for (const wild of [false, true]) {
      const morning = dayCycle(11 * HOUR, wild), afternoon = dayCycle(12 * HOUR, wild);
      expect(morning.part).toBe("morning"); expect(afternoon.part).toBe("afternoon");
      expect(morning.phase).toBe(afternoon.phase);
      expect(morning.text).not.toBe(afternoon.text);
    }
  });

  it("uses the same clock in status and time commands and explains the cycle", () => {
    const { run } = setup();
    expect(clockText(NIGHT)).toContain("night");
    expect(text(run("time", NIGHT))).toContain("late at night");
    expect(text(run("time", NIGHT))).not.toContain("22:00");
    expect(text(run("time", NIGHT))).toContain("day lasts 6 real hours");
  });

  it("darkens outdoor places at night, keeps lit interiors usable, and respects carried lights", () => {
    const { s, a, run } = setup(area, NIGHT);
    expect(lightHere(s, DAY)).toBe(true); expect(lightHere(s, NIGHT)).toBe(false);
    expect(text(run("look"))).toContain("It's dark");
    const lamp = s.give(a, "flashlight", NIGHT);
    expect(lightHere(s, NIGHT)).toBe(true);
    a.player!.online = false; expect(lightHere(s, NIGHT)).toBe(false);
    a.player!.online = true;
    s.remove(lamp.id); s.area.outdoor = false;
    expect(lightHere(s, NIGHT)).toBe(false); expect(lightHere(s, DAY)).toBe(true);
    s.area.dark = true; expect(lightHere(s, DAY)).toBe(false);
    s.area.tags = ["fire"]; expect(lightHere(s, NIGHT)).toBe(true);
  });

  it("night hinders searching and visual detection, but hearing still works", () => {
    const day = setup(area, DAY), night = setup(area, NIGHT);
    day.s.rng = scripted([15]); night.s.rng = scripted([15]);
    doSearch(day.s, day.a, {}, DAY); doSearch(night.s, night.a, {}, NIGHT);
    day.run("collect all"); night.run("collect all");
    expect(day.s.countOf(day.a.id, "bandage")).toBe(2); // starter plus search
    expect(night.s.countOf(night.a.id, "bandage")).toBe(1);
    const trial = (now: number, sense: "perception" | "hearing") => {
      const { s, a } = setup(area, now);
      const npc = s.spawn("raider", { area: s.area.id }, now);
      npc.stats!.wits = 10; npc.skills = { perception: { xp: 0 }, hearing: { xp: 0 } };
      a.concealment = { mode: "sneaking", area: s.area.id, until: now + HOUR, score: 18, observers: {} };
      s.rng = scripted([20]);
      return detect(s, npc, a, now, new Out(), sense);
    };
    expect(trial(DAY, "perception")).toBe(true);
    expect(trial(NIGHT, "perception")).toBe(false);
    expect(trial(NIGHT, "hearing")).toBe(true);
  });

  it("announces phase changes once and remembers them across saves", () => {
    const { s, a } = setup(area, 19 * HOUR);
    const night = dayCycle(20 * HOUR, wildHere(s.area, s.zones), s.area.id).text;
    expect(text(tick(s, 20 * HOUR))).toContain(night);
    expect(text(tick(s, 20 * HOUR + 1000))).not.toContain(night);
    const saved = new AreaState(s.area, s.config, scripted([10]));
    saved.add(structuredClone(a)); saved.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    expect(text(tick(saved, 21 * HOUR))).not.toContain(night);
    expect(text(tick(saved, 29 * HOUR))).toContain(dayCycle(29 * HOUR, wildHere(saved.area, saved.zones), saved.area.id).text);
  });
});

describe("item knowledge and non-destructive inspection", () => {
  it.each(["what is cetirizine?", "whatis cetirizine", "inspect cetirizine", "what is a blister pack of cetirizine?"])("answers '%s' without needing the item or changing items and vitals", (command) => {
    const { s, a, run } = setup();
    // Inspection records quiet activity, but must not change inventory, vitals, or other world state.
    const snapshot = () => JSON.stringify([...s.entities.values()], (key, value) => key === "quietAt" ? undefined : value);
    const before = snapshot();
    const out = run(command);
    expect(text(out)).toContain("allergy relief");
    expect(text(out)).toContain("use cetirizine");
    expect(text(out)).toContain("4 game servings");
    expect(out.host).toHaveLength(0); expect(out.events).toHaveLength(0);
    expect(snapshot()).toBe(before);
    expect(s.countOf(a.id, "cetirizine")).toBe(0);
  });

  it("inspects actual quality and remaining contents, including from worn bags", () => {
    const { s, a, run } = setup();
    const knife = s.give(a, "knife", DAY); applyQuality(knife, "legendary", 20, "search");
    expect(text(run("inspect legendary knife"))).toContain("Legendary (grade 6/6)");
    const bottle = s.give(a, "bourbon", DAY); consumePortions(s, bottle, 4);
    s.give(a, "backpack", DAY); run("wear backpack"); run("stow bourbon");
    expect(text(run("what is bourbon?"))).toContain("half full; 4/8 servings");
  });

  it("examines a crate without triggering its search action", () => {
    const { s, a, run } = setup({ ...area, outdoor: false });
    s.area.scenery = [{ name: "the crate", keywords: ["crate"], desc: "A sealed relief crate.", actions: [{ verbs: ["search"], label: "Search the crate", give: { template: "canned_food" }, text: "You take the food.", once: "area" }] }];
    const before = JSON.stringify(s.held(a.id));
    const out = run("inspect crate");
    expect(text(out)).toContain("A sealed relief crate");
    expect(JSON.stringify(s.held(a.id))).toBe(before);
    expect(out.events).toHaveLength(0);
    expect(s.sceneDone).toEqual({});
  });

  it("asks about ambiguous names and handles unknown names without invoking the game master", () => {
    const { run } = setup();
    expect(text(run("what is soda?"))).toContain("Which item?");
    const unknown = run("inspect xyzzywhatever");
    expect(text(unknown)).toContain("don't have an item description");
    expect(unknown.host).toHaveLength(0);
    expect(text(run("inspect"))).toContain("Inspect what");
  });
});
