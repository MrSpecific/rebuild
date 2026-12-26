import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { arrive, endOfTrip, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { regard } from "../src/engine/relationships";
import { mulberry32, scripted } from "../src/engine/rng";
import { fits } from "../src/engine/scenes";
import { SHIFT_KINDS } from "../src/engine/shift-catalog";
import { cardFor } from "../src/engine/shift-drinks";
import { shiftOf, workAt } from "../src/engine/shifts";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { allAreas, getArea } from "../src/world/world";

type Outcome = ReturnType<typeof handle>;
const T0 = 1020 * HOUR;
const PUB = allAreas().find((a) => /^The pub/.test(a.name))!.id;

function place(id: string, spawns = false) {
  const s = new AreaState({ ...getArea(id)!, ...(spawns ? {} : { spawns: [] }) }, withConfig(), mulberry32(7));
  initArea(s, T0);
  return s;
}
function join(s: AreaState, name = "Ash") { const p = newPlayer(s, name, T0); login(s, p.id, T0); return p; }
const heard = (o: Outcome, p: Entity) => o.messages.filter((m) => (m.to === "room" ? !m.except?.includes(p.id) : m.to.includes(p.id))).map((m) => plain(m.text)).join("\n");
const run = (s: AreaState, p: Entity, line: string, now = T0) => heard(handle(s, p.id, line, { now, realNow: now }), p);
const best = (p: Entity) => { const ways = shiftOf(p)!.step.ways; return 1 + Math.max(0, ways.findIndex((w) => !w.wrong && w.fit === 1)); };
/** Work a whole shift, always choosing the same way. */
function through(s: AreaState, p: Entity, pick: (p: Entity) => number, die = 12, now = T0) {
  let text = "";
  for (let i = 0; i < 10 && shiftOf(p); i++) { const n = pick(p), r = s.rng; s.rng = { ...r, die: () => die }; text = run(s, p, String(n), now); s.rng = r; }
  return text;
}

describe("shifts", () => {
  it("every place, boss and gift in the catalog exists", () => {
    for (const k of SHIFT_KINDS) {
      for (const id of k.areas) expect(getArea(id), `${k.id} at ${id}`).toBeDefined();
      for (const t of [...k.bosses, ...(k.goods ?? [])]) expect(TEMPLATES[t], `${k.id}: ${t}`).toBeDefined();
      expect(allAreas().some((a) => workAt(a).includes(k)), k.id).toBe(true);
      expect(new Set(k.tasks.map((t) => t.id)).size).toBe(k.tasks.length);
      for (const t of k.tasks) { expect(new Set(t.ways.map((w) => w.id)).size, t.id).toBe(t.ways.length); expect(t.ways.some((w) => w.fit === 1), t.id).toBe(true); }
    }
  });

  it("there's enough to do at any hour and in any weather", () => {
    const need = withConfig().work.tasks;
    for (const k of SHIFT_KINDS) for (const m of [[], ["day", "bright", "dry"], ["night", "cold", "clear"], ["day", "lying", "snow"], ["dusk", "wet", "fog"]]) {
      const n = k.tasks.filter((t) => !t.when || fits(new Set(m), t.when)).length;
      expect(n, `${k.id} ${m.join(" ")}`).toBeGreaterThanOrEqual(k.orders ? 1 : need);
    }
  });

  it("a bar shows its card, takes orders, and pays wages and tips", () => {
    const s = place(PUB), a = join(s);
    expect(run(s, a, "look")).toContain("tend bar");
    const o = run(s, a, "tend bar");
    expect(o).toContain("The card behind the bar:");
    expect(o).toContain("1) ");
    for (const x of cardFor(PUB)) expect(o.toLowerCase()).toContain(x.base);
    const end = through(s, a, best);
    expect(end).toMatch(/You get paid \$\d+, \$\d+ of it in tips/);
    expect(shiftOf(a)).toBeUndefined();
    expect(s.countOf(a.id, "dollars")).toBeGreaterThan(0);
  });

  it("every order has exactly one right answer among different ones", () => {
    for (let seed = 0; seed < 60; seed++) {
      const s = place(PUB), a = join(s);
      s.rng = mulberry32(seed);
      run(s, a, "tend bar");
      const { ways } = shiftOf(a)!.step;
      expect(ways.filter((w) => !w.wrong)).toHaveLength(1);
      expect(new Set(ways.map((w) => w.label)).size).toBe(4);
    }
  });

  it("the wrong drink earns nothing extra, however good you are", () => {
    const pay = (pick: (p: Entity) => number) => { const s = place(PUB), a = join(s); const had = s.countOf(a.id, "dollars"); run(s, a, "tend bar"); through(s, a, pick, 20); return s.countOf(a.id, "dollars") - had; };
    const wrong = (p: Entity) => 1 + Math.max(0, shiftOf(p)!.step.ways.findIndex((w) => w.wrong));
    expect(pay(best)).toBeGreaterThan(pay(wrong) * 1.8);
  });

  it("farm work pays, sends you off with something, and wants you back after a while", () => {
    const s = place("pdx_sauvie_farms"), a = join(s), had = s.countOf(a.id, "dollars");
    expect(run(s, a, "work")).toContain("more than one sort of work");
    const before = a.needs!.energy!;
    run(s, a, "farm work");
    expect(shiftOf(a)?.kind).toBe("farm");
    const end = through(s, a, best);
    expect(end).toContain("sent off with");
    const got = s.countOf(a.id, "dollars") - had;
    expect(got).toBeGreaterThanOrEqual(25);
    expect(got).toBeLessThan(60);
    expect(before - a.needs!.energy!).toBeCloseTo(15, 0);
    expect(run(s, a, "work farm")).toContain("done a shift recently");
    expect(run(s, a, "work farm", T0 + 5 * HOUR)).toContain("1) ");
  });

  it("takes a moment, and stopping or doing something else leaves the job where it was", () => {
    const s = place("pdx_sauvie_farms"), a = join(s);
    run(s, a, "work farm");
    const go = (line: string, realNow = T0) => heard(handle(s, a.id, line, { now: T0, realNow, trips: "start" }), a);
    const n = String(best(a));
    go(n);
    const trip = a.attrs!.trip as { until: number };
    expect(trip.until).toBe(T0 + s.config.work.taskMs);
    expect(shiftOf(a)!.done).toBe(0);
    go(n, T0 + 500); // clicked twice
    expect((a.attrs!.trip as { until: number }).until).toBe(trip.until);
    go("say nearly there");
    expect(a.attrs!.trip).toBeDefined();
    expect(go("stop")).toContain("You stop.");
    endOfTrip(s, a.id, { now: T0, realNow: T0 + 3000 });
    expect(shiftOf(a)!.done).toBe(0);
    go(`work`);
    go(n, T0 + 4000);
    expect(heard(endOfTrip(s, a.id, { now: T0, realNow: T0 + 7000 }), a)).toContain("1) ");
    expect(shiftOf(a)!.done).toBe(1);
    // Nobody following along sets off too, and it can't come due twice.
    endOfTrip(s, a.id, { now: T0, realNow: T0 + 7000 });
    expect(shiftOf(a)!.done).toBe(1);
  });

  it("knocking off early pays for what's done, and so does walking out", () => {
    const s = place("river_landing"), a = join(s);
    run(s, a, "work docks");
    expect(run(s, a, "work done")).toContain("before you've started");
    run(s, a, "work docks");
    run(s, a, String(best(a)));
    expect(run(s, a, "stop")).toMatch(/knock off early, and get paid \$\d+/);

    const b = join(s, "Bo");
    run(s, b, "work docks");
    run(s, b, String(best(b)));
    const there = place("camp_square");
    const bag = s.held(b.id);
    b.loc = { area: "camp_square" };
    there.entities.set(b.id, b);
    for (const e of bag) there.entities.set(e.id, e);
    expect(heard(arrive(there, b.id, T0), b)).toMatch(/left in the middle of a shift\. You've got \$\d+/);
    expect(shiftOf(b)).toBeUndefined();
  });

  it("goes better, and pays better, with somebody beside you", () => {
    const shiftPay = (two: boolean) => {
      const s = place("pdx_sauvie_farms"), a = join(s), b = join(s, "Bo"), had = s.countOf(a.id, "dollars");
      if (two) run(s, b, "work farm");
      const o = run(s, a, "work farm");
      if (two) expect(o).toContain("Bo is already at it, and makes room for you.");
      through(s, a, best);
      return s.countOf(a.id, "dollars") - had;
    };
    expect(shiftPay(true)).toBeGreaterThan(shiftPay(false));
  });

  it("whoever runs the place remembers a good shift, and won't have somebody they can't stand", () => {
    const s = place("pdx_commons_kitchen", true), a = join(s);
    const cook = s.here().find((e) => e.template === "commons_cook")!;
    run(s, a, "work kitchen");
    through(s, a, best, 18);
    expect(a.player!.standing?.commons).toBeTruthy();
    const b = join(s, "Bo");
    regard(s, cook, b, "burned the kitchen down", -100, T0);
    expect(run(s, b, "work kitchen")).toContain("Not you.");
  });

  it("isn't on offer in the street, in a fight or out cold", () => {
    const street = place("main_street"), a = join(street);
    expect(run(street, a, "work")).toContain("no work going here");
    const s = place(PUB), b = join(s);
    (b.conditions ??= {}).unconsciousUntil = T0 + HOUR;
    run(s, b, "tend bar");
    expect(shiftOf(b)).toBeUndefined();
  });

  it("the choices are free text too, and a wrong word changes nothing", () => {
    const s = place("camp_square"), a = join(s);
    run(s, a, "work");
    const w = shiftOf(a)!.step.ways[0]!;
    expect(run(s, a, "work juggle ferrets")).toContain("1) ");
    expect(shiftOf(a)!.done).toBe(0);
    s.rng = scripted([15]);
    run(s, a, `work ${w.label}`);
    expect(shiftOf(a)!.done).toBe(1);
  });
});
