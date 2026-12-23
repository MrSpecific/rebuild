import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32, scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { AreaDef, HostRequest, Scenery } from "../src/engine/types";
import { allAreas } from "../src/world/world";

const NOW = 1_000 * HOUR + 12 * HOUR;
const sc = (name: string, keywords: string[], more: Partial<Scenery> = {}): Scenery => ({ name, keywords, desc: `It is ${name}.`, ...more });
const library = () => sc("the little library", ["library", "books", "box"]);
const shaft = () => sc("the elevator shaft", ["shaft", "elevator"]);
const shop = () => sc("the hanging bikes", ["bikes", "bicycles"]);

function place(scenery: Scenery[], more: Partial<AreaDef> = {}, rolls: number[] | "random" = [20]) {
  const area: AreaDef = { id: "spot", name: "Spot", desc: "A spot.", outdoor: true, region: "pdx", tags: ["lit"], scenery,
    exits: [{ dir: "north", to: "next" }, { dir: "in", to: "inside" }], ...more };
  const s = new AreaState(area, withConfig(), rolls === "random" ? mulberry32(7) : scripted(rolls));
  initArea(s, NOW);
  for (const e of s.here()) s.remove(e.id);
  const join = (name: string) => {
    const p = newPlayer(s, name, NOW);
    login(s, p.id, NOW);
    for (const i of s.contents(p.id)) s.remove(i.id);
    return p;
  };
  const a = join("Ana");
  let host: HostRequest[] = [], went = "";
  const run = (line: string, actor = a, now = NOW) => {
    const out = handle(s, actor.id, line, { now, realNow: now });
    host = out.host;
    went = out.transfers[0]?.to ?? "";
    return out.messages.filter((m) => m.to === "room" ? !m.except?.includes(actor.id) : m.to.includes(actor.id)).map((m) => plain(m.text)).join("\n");
  };
  const carries = (tpl: string, p = a) => s.contents(p.id).find((e) => e.template === tpl);
  const ground = (tpl: string) => s.here().find((e) => e.template === tpl);
  return { s, a, run, join, carries, ground, host: () => host, went: () => went };
}

describe("bikes", () => {
  it("one lifted from a shop has a flat, a new tube mends it, and the shop runs out", () => {
    const { s, a, run, carries } = place([shop()]);
    expect(run("ride bike")).toContain("flat");
    expect(run("ride bike")).toContain("flub");
    s.give(a, "pdx_bike_tube", NOW);
    expect(run("fix bike")).toContain("holds air");
    expect(carries("pdx_bike_tube")).toBeUndefined();
    expect(carries("bicycle")!.name).toBe("a bicycle");
    run("park bike");
    s.remove(s.here().find((e) => e.template === "bicycle")!.id);
    expect(run("ride bike")).toContain("missing a wheel");
  });

  it("costs money honestly, and nothing is lifted in a safe place", () => {
    const { s, a, run, carries } = place([shop()], { safe: true });
    expect(run("take bike")).toContain("People are watching");
    expect(run("buy bike")).toContain("don't have it");
    s.give(a, "dollars", NOW, 35);
    expect(run("buy bike")).toContain("count out $30");
    expect(carries("dollars")!.item!.qty).toBe(5);
    expect(carries("bicycle")!.attrs?.flat).toBeFalsy();
  });

  it("saves your legs along a street, unless the tyre's flat", () => {
    const cost = (kit: (g: ReturnType<typeof place>) => void) => {
      const g = place([]);
      kit(g);
      g.a.needs!.energy = 100;
      g.run("north");
      expect(g.went()).toBe("next");
      return 100 - g.a.needs!.energy;
    };
    const foot = cost(() => {});
    expect(cost((g) => g.s.give(g.a, "bicycle", NOW))).toBeLessThan(foot / 2);
    expect(cost((g) => { (g.s.give(g.a, "bicycle", NOW).attrs ??= {}).flat = true; })).toBe(foot);
  });

  it("waits outside when you go in, where anyone can take it", () => {
    const { s, a, run, join, carries, ground, went } = place([]);
    s.give(a, "bicycle", NOW);
    expect(run("ride in")).toBe("Not on a bike.");
    expect(run("in")).toContain("leave the bike behind");
    expect(went()).toBe("inside");
    expect(ground("bicycle")).toBeDefined();
    const bo = join("Bo");
    run("ride north", bo);
    expect(carries("bicycle", bo)).toBeDefined();
    expect(went()).toBe("next");
  });

  it("broken glass is bad for tyres", () => {
    const { s, a, run, carries } = place([], {}, [1]);
    s.rng.next = () => 0.1;
    s.traces["cars:smashed"] = { at: NOW, until: NOW + HOUR };
    s.give(a, "bicycle", NOW);
    expect(run("north")).toContain("Glass crunches");
    expect(carries("bicycle")!.attrs!.flat).toBe(true);
  });
});

describe("books and letters", () => {
  it("a book passes from one player to another with what was written in it", () => {
    const { s, a, run, join, carries } = place([library()]);
    const bo = join("Bo");
    expect(run("take book")).toContain("run a finger along the spines");
    expect(run("write watch the bridge in book")).toContain("nothing to write with");
    s.give(a, "marker", NOW);
    expect(run("write watch the bridge in book")).toContain("in the margin");
    expect(run("put book in library")).toContain("whoever comes next");
    expect(carries("book")).toBeUndefined();
    expect(run("look at library", bo)).toContain("Somebody has left");
    expect(run("read book in library", bo)).toContain('"watch the bridge" (Ana)');
    const again = new AreaState(s.area, withConfig(), scripted([1]));
    again.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    expect(Object.values(again.traces).some((t) => t.items?.length === 1)).toBe(true);
    run("take book from library", bo);
    expect(carries("book", bo)!.attrs!.margins).toHaveLength(1);
    expect(run("look at library")).not.toContain("Somebody has left");
  });

  it("a shelf runs low", () => {
    const { run } = place([library()]);
    for (let i = 0; i < 3; i++) run("take book from library");
    expect(run("take book from library")).toContain("somebody putting one back");
  });

  it("something tucked away shows only to whoever looks there", () => {
    const { s, a, run, join, ground, carries } = place([sc("the bench", ["bench"])]);
    const bo = join("Bo");
    s.give(a, "lighter", NOW);
    expect(run("hide lighter under bench")).toContain("out of sight");
    expect(carries("lighter")).toBeUndefined();
    expect(run("look", bo)).not.toContain("lighter");
    expect(run("look at bench", bo)).not.toContain("lighter");
    expect(run("look under bench", bo)).toContain("didn't get there by itself");
    expect(ground("lighter")).toBeDefined();
  });

  it("money is counted out and comes back whole", () => {
    const { s, a, run, carries } = place([library()]);
    s.give(a, "dollars", NOW, 10);
    run("put 4 dollars in library");
    expect(carries("dollars")!.item!.qty).toBe(6);
    expect(run("take dollars from library")).toContain("4 dollars");
    expect(carries("dollars")!.item!.qty).toBe(10);
    expect(s.contents(a.id).filter((e) => e.template === "dollars")).toHaveLength(1);
  });

  it("big things don't fit", () => {
    const { s, a, run, carries } = place([library()]);
    s.give(a, "bicycle", NOW);
    expect(run("put bicycle in library")).toContain("won't fit");
    expect(carries("bicycle")).toBeDefined();
  });
});

describe("holes in the ground", () => {
  it("what goes down a shaft can be climbed for, with a rope", () => {
    const { s, a, run, carries, ground } = place([shaft()], { outdoor: false });
    s.give(a, "lighter", NOW);
    run("drop lighter down shaft");
    expect(carries("lighter")).toBeUndefined();
    expect(run("climb down shaft")).toContain("nothing to hold on to");
    s.give(a, "rope", NOW);
    expect(run("climb down shaft")).toContain("Brought up");
    expect(ground("lighter")).toBeDefined();
    expect(run("climb down shaft")).toContain("Somebody has been here before you");
  });

  it("a fall hurts but never kills", () => {
    const { s, a, run } = place([shaft()], { outdoor: false }, [1]);
    s.give(a, "rope", NOW);
    a.stats!.hp = 2;
    run("climb down shaft");
    expect(a.stats!.hp).toBe(1);
  });

  it("a grate takes small things, and gives them back to a bit of wire", () => {
    const { s, a, run, ground } = place([sc("the sidewalk grate", ["grate"])]);
    s.give(a, "lighter", NOW);
    s.give(a, "rope", NOW);
    expect(run("drop rope into grate")).toContain("between the bars");
    run("drop lighter into grate");
    expect(run("reach into grate")).toContain("just past your fingertips");
    s.give(a, "wire", NOW);
    expect(run("reach into grate")).toContain("up through the bars");
    expect(ground("lighter")).toBeDefined();
  });
});

describe("birds", () => {
  const pigeons = { desc: "Pigeons crowd a ledge overhead." };
  it("go up all at once, are heard about next door, and give away anyone hiding", () => {
    const { a, run, join, host, s } = place([sc("the wall", ["wall"], { desc: "A wall. Good cover." })], pigeons);
    const bo = join("Bo");
    run("hide", bo);
    const text = run("scare pigeons");
    expect(text).toContain("go up all at once");
    expect(text.includes("there's Bo")).toBe(true);
    expect(host().some((h) => h.type === "noise" && h.kind === "birds")).toBe(true);
    expect(run("feed birds")).toContain("up on the wires");
    expect(s.get(a.id)).toBeDefined();
  });

  it("remember who feeds them, but not three times in one minute", () => {
    const { s, a, run } = place([], pigeons);
    s.give(a, "grain", NOW, 1);
    for (let i = 0; i < 6; i++) s.give(a, "grain", NOW);
    for (let i = 0; i < 3; i++) expect(run("feed birds")).not.toContain("boot");
    expect(run("feed birds", a, NOW + 7 * HOUR)).not.toContain("boot");
    expect(run("feed birds", a, NOW + 14 * HOUR)).toContain("boot");
  });

  it("aren't there where nobody described any", () => {
    const { s, run, } = place([]);
    run("scare pigeons");
    expect(Object.keys(s.traces)).toHaveLength(0);
  });
});

describe("across the whole world", () => {
  it("nothing throws, and nothing carried is lost without a trace", () => {
    const seen = new Set<string>();
    for (const area of allAreas()) for (const x of area.scenery ?? []) {
      if (seen.has(x.name)) continue;
      seen.add(x.name);
      const k = x.keywords[0];
      const g = place([structuredClone(x)], { safe: false, exits: area.exits, outdoor: area.outdoor }, "random");
      for (const t of ["lighter", "rope", "wire", "marker", "book", "bicycle"]) g.s.give(g.a, t, NOW);
      for (const l of [`put lighter in ${k}`, `take lighter from ${k}`, `hide lighter under ${k}`, `search ${k}`, `take book from ${k}`, `drop book down ${k}`, `climb down ${k}`, `reach into ${k}`, `ride ${k}`, `listen to ${k}`]) {
        g.a.needs!.energy = 100;
        expect(g.run(l), `${l} (${x.name})`).not.toMatch(/undefined|NaN|\[object/);
      }
      expect(g.a.stats!.hp).toBeGreaterThan(0);
      expect(JSON.stringify([g.s.meta(), g.s.contents(g.a.id), g.s.here()]).includes('"template":"lighter"'), x.name).toBe(true);
    }
    expect(seen.size).toBeGreaterThan(200);
  }, 60_000);
});
