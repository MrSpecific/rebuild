import { describe, expect, it } from "vitest";
import { asExercise, EXERCISES } from "../src/engine/exercise";
import { wholesome } from "../src/engine/diet";
import { CHARACTERS } from "../src/engine/characters";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { COOKING_RECIPES, TEMPLATES } from "../src/engine/content";
import { advance, endOfTrip, handle, initArea, login, logout, newPlayer } from "../src/engine/engine";
import { energyVigor, exert, fitnessOf, healingVigor, metabolism, train } from "../src/engine/fitness";
import { plain } from "../src/engine/markup";
import { canMeditate, disturb, learnMeditation, MEDITATION_FLAG } from "../src/engine/meditation";
import { mulberry32 } from "../src/engine/rng";
import { AreaState, Out } from "../src/engine/state";
import { addStatus, stacksOf } from "../src/engine/statuses";
import type { AreaDef, Entity } from "../src/engine/types";
import { LESSONS } from "../src/world/people/lessons";
import { getArea, MISSING_TEACHERS } from "../src/world/world";

const T0 = 1_000 * HOUR;
type Outcome = ReturnType<typeof handle>;
const heard = (o: Pick<Outcome, "messages">, p: Entity) => o.messages.filter((m) => (m.to === "room" ? !m.except?.includes(p.id) : m.to.includes(p.id))).map((m) => plain(m.text)).join("\n");
const run = (s: AreaState, p: Entity, line: string, now = T0) => heard(handle(s, p.id, line, { now, realNow: now }), p);

function setup(area: Partial<AreaDef> = {}) {
  const s = new AreaState({ id: "camp", name: "Camp", desc: "A quiet camp.", exits: [], safe: true, outdoor: false, region: "test", ...area },
    withConfig({ idle: { afterMinutes: 100_000 }, needs: { hungerPerHour: 0, thirstPerHour: 0 } }), mulberry32(1));
  s.now = T0;
  return { s, p: join(s) };
}
function join(s: AreaState, name = "Ana") {
  const p = newPlayer(s, name, T0); login(s, p.id, T0);
  Object.assign(p.needs!, { energy: 20, hunger: 10, thirst: 10 });
  return p;
}
const pass = (s: AreaState, from: number, hours: number, step = 0.1) => { for (let i = 1; i <= Math.round(hours / step); i++) advance(s, from + i * step * HOUR); };
const gain = (s: AreaState, p: Entity, hours = 0.4) => { const e = p.needs!.energy!; pass(s, T0, hours, hours / 4); return p.needs!.energy! - e; };

describe("healing on its own", () => {
  const healed = (does?: (s: AreaState, p: Entity) => void) => {
    const { s, p } = setup(); p.stats!.hp = 1; p.stats!.maxHp = 100; does?.(s, p); pass(s, T0, 2, 0.5); return p.stats!.hp - 1;
  };
  it("is slow on your feet, quicker sitting down, and quickest asleep", () => {
    const up = healed(), rest = healed((_s, p) => { p.conditions = { resting: "rest" }; }), sleep = healed((_s, p) => { p.conditions = { resting: "sleep" }; });
    expect(up).toBe(6); expect(rest).toBeGreaterThan(up * 3); expect(sleep).toBeGreaterThan(rest);
  });
  it("goes faster with the wound dressed", () => {
    expect(healed((s, p) => addStatus(s, p, "dressed", T0))).toBeGreaterThan(healed());
    const { s, p } = setup(); p.stats!.hp = 1; p.stats!.maxHp = 100; s.give(p, "bandage", T0);
    run(s, p, "bandage me");
    expect(stacksOf(p, "dressed", T0)).toBe(1);
  });
});

describe("fitness", () => {
  it("changes nothing to start with, and helps the higher it is", () => {
    const { s, p } = setup();
    for (const f of [() => energyVigor(s, p, T0), () => healingVigor(s, p, T0), () => metabolism(s, p)]) {
      delete p.player!.fitness; expect(f()).toBe(1);
      p.player!.fitness = { level: 80, exertedAt: T0, told: 80 }; expect(f()).toBeGreaterThan(1.1);
    }
  });
  it("walking about builds it, but only so far", () => {
    const { s, p } = setup();
    for (let i = 0; i < 100_000; i++) exert(s, p, 3, T0);
    expect(fitnessOf(s, p)).toBeGreaterThan(50); expect(fitnessOf(s, p)).toBeLessThanOrEqual(s.config.fitness.activeMost);
    train(s, p, 10, 100, T0); expect(fitnessOf(s, p)).toBeGreaterThan(s.config.fitness.activeMost);
  });
  it("fades after hours of doing nothing, the same however it's counted, and never past where it began", () => {
    const levels = [0.5, 20].map((step) => {
      const { s, p } = setup(); p.player!.activeAt = T0 + 100 * HOUR; p.player!.fitness = { level: 50, exertedAt: T0, told: 50 };
      pass(s, T0, 20, step); return fitnessOf(s, p);
    });
    expect(levels[0]).toBeCloseTo(50 - 12); expect(levels[1]).toBeCloseTo(levels[0]!);
    const { s, p } = setup(); p.player!.activeAt = T0 + 900 * HOUR; p.player!.fitness = { level: 50, exertedAt: T0, told: 50 };
    pass(s, T0, 200, 1); expect(fitnessOf(s, p)).toBe(s.config.fitness.base);
  });
  it("doesn't fade while you're logged out", () => {
    const { s, p } = setup(); p.player!.fitness = { level: 50, exertedAt: T0, told: 50 };
    logout(s, p.id, T0 + MINUTE); login(s, p.id, T0 + 24 * 30 * HOUR);
    pass(s, T0 + 24 * 30 * HOUR, 2);
    expect(fitnessOf(s, p)).toBe(50);
  });
  it("shows with your skills", () => {
    const { s, p } = setup(); expect(run(s, p, "skills")).toMatch(/Fitness\D+20/);
  });
});

describe("exercise", () => {
  it("understands how people say it, and leaves other things alone", () => {
    for (const [said, id] of [["do push-ups", "pushups"], ["do 20 pushups", "pushups"], ["do some yoga", "yoga"], ["go for a run", "run"], ["jog", "run"], ["do sit ups", "situps"], ["squats", "squats"], ["do a plank", "situps"], ["shadow box", "boxing"]])
      expect(asExercise(said!), said).toBe(`exercise ${id}`);
    for (const said of ["run north", "run", "plank", "take plank", "do nothing", "stretch", "practice lockpicking", "do the dishes"]) expect(asExercise(said), said).toBeUndefined();
  });
  it("makes you fitter, less each time, until you need a break", () => {
    const { s, p } = setup(); const gains: number[] = [];
    for (let i = 0; i < 5; i++) { p.needs!.energy = 100; const was = fitnessOf(s, p); expect(run(s, p, "do push-ups")).not.toBe(""); gains.push(fitnessOf(s, p) - was); expect(p.needs!.energy).toBeLessThan(100); }
    expect(gains[0]).toBeGreaterThan(2); expect(gains[4]).toBeLessThan(gains[0]! / 2); expect(gains[4]).toBeGreaterThan(0);
    p.needs!.energy = 100; const at = fitnessOf(s, p);
    expect(run(s, p, "do push-ups")).toContain("few hours"); expect(fitnessOf(s, p)).toBe(at);
    s.now = T0 + 7 * HOUR; expect(run(s, p, "do push-ups", T0 + 7 * HOUR)).not.toContain("few hours"); expect(fitnessOf(s, p)).toBeGreaterThan(at - 1);
  });
  it("needs energy, room to run and something to hang from", () => {
    const { s, p } = setup(); p.needs!.energy = 6;
    expect(run(s, p, "do push-ups")).toContain("too tired");
    p.needs!.energy = 100;
    expect(run(s, p, "go for a run")).toContain("room to run"); expect(run(s, p, "do pull-ups")).toContain("hang from");
    expect(p.needs!.energy).toBe(100);
    const menu = run(s, p, "exercise"); expect(menu).toContain("Push-ups"); expect(menu).not.toContain("Pull-ups");
    expect(run(s, p, "1")).not.toContain("Pick"); expect(p.needs!.energy).toBeLessThan(100);
  });
  it("is better with somebody else", () => {
    const one = setup(), two = setup(), bo = join(two.s, "Bo");
    for (const p of [one.p, two.p, bo]) p.needs!.energy = 100;
    run(two.s, bo, "do squats"); expect(run(two.s, two.p, "do squats")).toContain("Bo"); run(one.s, one.p, "do squats");
    expect(fitnessOf(two.s, two.p)).toBeGreaterThan(fitnessOf(one.s, one.p));
  });
  it("takes a moment on the bar in the live game, and 'stop' ends it", () => {
    const { s, p } = setup(); p.needs!.energy = 100;
    const at = { now: T0, realNow: T0, trips: "start" as const };
    handle(s, p.id, "do squats", at);
    expect(p.needs!.energy).toBe(100); expect(p.attrs?.trip).toBeDefined();
    const out = endOfTrip(s, p.id, { now: T0 + MINUTE, realNow: T0 + s.config.exercise.setMs + 1, trips: "start" });
    expect(p.needs!.energy).toBeLessThan(100); expect(heard(out!, p)).not.toBe(""); expect(fitnessOf(s, p)).toBeGreaterThan(20);
    handle(s, p.id, "do squats", { ...at, realNow: T0 + 20_000 }); expect(p.attrs?.trip).toBeDefined();
    handle(s, p.id, "stop", { ...at, realNow: T0 + 21_000 }); expect(p.attrs?.trip).toBeUndefined();
  });
  it("every kind has a way to say it", () => { for (const x of EXERCISES) expect(asExercise(x.id === "run" ? "go for a run" : `do ${x.label.toLowerCase()}`), x.id).toBe(`exercise ${x.id}`); });
});

describe("meditation", () => {
  const taught = (area: Partial<AreaDef> = {}) => { const g = setup(area); learnMeditation(g.s, g.p, "somebody", T0, new Out()); return g; };
  it("has to be taught", () => {
    const { s, p } = setup(); run(s, p, "meditate"); expect(p.conditions?.resting).toBeUndefined();
    learnMeditation(s, p, "somebody", T0, new Out()); run(s, p, "meditate"); expect(p.conditions?.resting).toBe("meditate");
  });
  it("brings energy back faster than sleep", () => {
    const by = (line: string) => { const { s, p } = taught(); p.needs!.energy = 0; run(s, p, line); return gain(s, p); };
    expect(by("meditate")).toBeGreaterThan(by("sleep")); expect(by("sleep")).toBeGreaterThan(by("rest"));
  });
  it("needs quiet, and noise breaks it", () => {
    const { s, p } = taught(); disturb(s, T0 - MINUTE);
    run(s, p, "meditate"); expect(p.conditions?.resting).toBeUndefined();
    const later = T0 + HOUR; run(s, p, "meditate", later); expect(p.conditions?.resting).toBe("meditate");
    disturb(s, later + 2 * MINUTE); const out = advance(s, later + 3 * MINUTE);
    expect(p.conditions?.resting).toBe("rest"); expect(heard(out, p)).toContain("lose the thread");
  });
  it("won't work in a crowd or somewhere lively", () => {
    const lively = taught({ musicSetting: "social" }); run(lively.s, lively.p, "meditate"); expect(lively.p.conditions?.resting).toBeUndefined();
    const { s, p } = taught(); for (let i = 0; i < 4; i++) join(s, `Bo${"abcd"[i]}`);
    run(s, p, "meditate"); expect(p.conditions?.resting).toBeUndefined();
  });
  it("talking ends it, looking doesn't", () => {
    const { s, p } = taught(); run(s, p, "meditate"); run(s, p, "look"); expect(p.conditions?.resting).toBe("meditate");
    run(s, p, "say hello"); expect(p.conditions?.resting).toBe("rest");
  });
  it("getting all the way there leaves you focused", () => {
    const { s, p } = taught(); run(s, p, "meditate"); pass(s, T0, 1);
    expect(p.needs!.energy).toBe(100); expect(stacksOf(p, "focused", T0 + HOUR)).toBe(1);
  });
  it("every teacher exists, teaches, and lives somewhere you could do it", () => {
    expect(MISSING_TEACHERS).toEqual([]);
    for (const l of LESSONS) {
      const c = CHARACTERS[l.id]!, ask = c.nodes[c.start]!.options.find((o) => o.to === "lesson")!;
      expect(ask.when?.not_flag, l.id).toBe(MEDITATION_FLAG); expect(c.nodes.lesson!.options[0]!.do).toContainEqual({ teaches: "meditation" });
    }
  });
  it("can be learned by asking", () => {
    const s = new AreaState({ ...getArea("school_reading")! }, withConfig(), mulberry32(3)); initArea(s, T0); s.now = T0;
    const p = join(s), nell = s.here().find((e) => e.template === "who_nell_mercer")!;
    expect(nell).toBeDefined();
    run(s, p, "talk nell"); expect(run(s, p, "Do you ever just sit here and do nothing?")).toContain("Most afternoons");
    run(s, p, "I'd like that."); expect(canMeditate(p)).toBe(true);
    expect(run(s, p, "talk nell")).not.toContain("just sit here and do nothing");
    run(s, p, "bye"); run(s, p, "meditate"); expect(p.conditions?.resting).toBe("meditate");
  });
});

describe("diet", () => {
  const eat = (g: ReturnType<typeof setup>, id: string) => { g.p.needs!.hunger = 60; g.s.give(g.p, id, T0); return run(g.s, g.p, `eat ${TEMPLATES[id]!.name.replace(/^(?:an?|some|the) /, "")}`); };
  it("everything it names exists, and home cooking counts for most", () => {
    const { s, p } = setup();
    for (const r of COOKING_RECIPES) { const i = s.give(p, r.makes, T0); if (i.food && !i.food.alcohol) expect(wholesome(i), r.makes).toBe(2); }
    expect(wholesome(s.give(p, "apple", T0))).toBe(1); expect(wholesome(s.give(p, "chocolate_bar", T0))).toBe(0);
  });
  it("good food and variety build up; the same again doesn't", () => {
    const g = setup(); eat(g, "apple"); expect(stacksOf(g.p, "nourished", T0)).toBe(1);
    eat(g, "apple"); expect(stacksOf(g.p, "nourished", T0)).toBe(1);
    eat(g, "carrot"); expect(stacksOf(g.p, "nourished", T0)).toBe(2);
    expect(energyVigor(g.s, g.p, T0)).toBeGreaterThan(1.1);
  });
  it("junk food costs nothing", () => {
    const g = setup(), plainOne = setup(); eat(g, "apple"); const was = energyVigor(g.s, g.p, T0), hunger = 60;
    eat(g, "chocolate_bar"); expect(energyVigor(g.s, g.p, T0)).toBe(was); expect(g.p.needs!.hunger).toBeLessThan(hunger);
    eat(plainOne, "chocolate_bar"); expect(energyVigor(plainOne.s, plainOne.p, T0)).toBe(1); expect(Object.keys(plainOne.p.statuses ?? {})).not.toContain("nourished");
  });
});
