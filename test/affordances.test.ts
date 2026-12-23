import { describe, expect, it } from "vitest";
import { seenFromAfar } from "../src/engine/affordances";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { hearNoise } from "../src/engine/noise";
import { plain } from "../src/engine/markup";
import { mulberry32, scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { opinionOf } from "../src/engine/relationships";
import type { AreaDef, HostRequest, Scenery } from "../src/engine/types";
import { allAreas } from "../src/world/world";

const NOW = 1_000 * HOUR + 12 * HOUR; // Around midday.
const sc = (name: string, keywords: string[], more: Partial<Scenery> = {}): Scenery => ({ name, keywords, desc: `It is ${name}.`, ...more });

function place(scenery: Scenery[], more: Partial<AreaDef> = {}, rolls: number[] | "random" = [20]) {
  const area: AreaDef = { id: "spot", name: "Spot", desc: "A spot.", outdoor: false, region: "pdx", exits: [{ dir: "north", to: "next" }], tags: ["lit"], scenery, ...more };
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
  let host: HostRequest[] = [];
  const run = (line: string, actor = a, now = NOW) => {
    const out = handle(s, actor.id, line, { now, realNow: now });
    host = out.host;
    return out.messages.filter((m) => m.to === "room" ? !m.except?.includes(actor.id) : m.to.includes(actor.id)).map((m) => plain(m.text)).join("\n");
  };
  const on = (tpl: string) => s.here().filter((e) => e.template === tpl).length;
  return { s, a, run, join, on, host: () => host };
}
/** Whether the car on a spot is locked is fixed by its area; find one of each. */
const car = (locked: boolean, rolls: number[] | "random" = [20]) => {
  for (let i = 0; i < 40; i++) {
    const g = place([sc("the parked cars", ["cars", "car", "curb"])], { id: `lot${i}` }, rolls);
    if (/lock/i.test(g.run("search car")) === locked) return place([sc("the parked cars", ["cars", "car", "curb"])], { id: `lot${i}` }, rolls);
  }
  throw new Error("no such car");
};

describe("ordinary scenery does what you'd expect", () => {
  it("a locked car can be smashed open, and everyone sees it afterwards", () => {
    const { s, run, join, on, host } = car(true);
    expect(run("search car")).toMatch(/lock/i);
    expect(run("smash car window")).toContain("side window");
    expect(host().some((h) => h.type === "noise")).toBe(true);
    expect(on("glass_shard")).toBe(1);
    expect(run("smash window")).toContain("no glass left");
    const bo = join("Bo");
    expect(run("look", bo)).toContain("Broken safety glass");
    expect(run("look at cars", bo)).toContain("smashed in");
    expect(run("search car")).toContain("From the parked cars");
    expect(run("search car", bo)).not.toContain("From the parked cars");
    // Saved and loaded with the area.
    const again = new AreaState(s.area, withConfig(), scripted([1]));
    again.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    expect(Object.keys(again.traces)).toEqual(Object.keys(s.traces));
    // And somebody sweeps up in the end.
    expect(run("look", bo, NOW + 30 * 24 * HOUR)).not.toContain("Broken safety glass");
  });

  it("breaks the window you meant", () => {
    const { s, run } = place([sc("the hotel", ["hotel", "windows"]), sc("the parked cars", ["cars", "car"]), sc("the delivery van", ["van"])]);
    run("smash the van's window");
    run("smash car window");
    expect(Object.keys(s.traces).sort()).toEqual(["cars:smashed", "van:smashed"]);
  });

  it("prying a car open is the quiet way", () => {
    const { s, a, run, host } = car(true);
    expect(run("pry car")).toContain("fingernails");
    s.give(a, "crowbar", NOW);
    expect(run("pry car")).toContain("lock gives");
    expect(host().some((h) => h.type === "noise")).toBe(false);
    expect(run("search car")).toContain("From the parked cars");
  });

  it("looked-after places don't get wrecked", () => {
    const { run, on } = place([sc("the pub", ["pub"]), sc("the tables", ["tables"])], { safe: true });
    run("smash window");
    run("chop tables");
    expect(on("glass_shard") + on("firewood")).toBe(0);
  });

  it("wishes pile up in a fountain until somebody takes them", () => {
    const { s, a, run, join, on } = place([sc("the pocket park", ["park", "fountain", "patch"])]);
    s.give(a, "dollars", NOW, 3);
    run("throw a coin into the fountain");
    run("toss dollar in fountain");
    expect(s.countOf(a.id, "dollars")).toBe(1);
    expect(a.statuses?.lucky).toBeDefined();
    const bo = join("Bo");
    expect(run("look at fountain", bo)).toContain("wishes");
    run("take coins from fountain", bo);
    expect(s.here().find((e) => e.template === "dollars")?.item?.qty).toBe(2);
    expect(bo.statuses?.unlucky).toBeDefined();
    run("take coins from the fountain", bo);
    expect(on("dollars")).toBe(1);
  });

  it("trees give a few apples a day", () => {
    const { run, on } = place([sc("the apple trees", ["apple trees", "trees", "apples", "orchard"])]);
    for (let i = 0; i < 8; i++) run("pick apples");
    expect(on("apple")).toBe(4);
    run("pick apples", undefined, NOW + 25 * HOUR);
    expect(on("apple")).toBe(5);
  });

  it("people mind when you help yourself, unless they like you", () => {
    const { s, a, run } = place([sc("the raised beds", ["beds", "garden", "tomatoes"])]);
    const n = s.spawn("survivor", { area: "spot" }, NOW);
    const before = opinionOf(n, a);
    run("pick tomatoes");
    expect(opinionOf(n, a)).toBeLessThan(before);
  });

  it("a cold fireplace becomes a fire you can cook on", () => {
    const { s, a, run } = place([sc("the fireplace", ["fireplace", "fire", "bricks"])]);
    expect(run("light fireplace")).toContain("nothing in it to burn");
    s.give(a, "firewood", NOW);
    expect(run("light fireplace")).toContain("nothing to start it");
    s.give(a, "matches", NOW);
    expect(run("light the fireplace")).toContain("catches");
    expect(s.countOf(a.id, "firewood")).toBe(0);
    expect(s.here().some((e) => e.template === "campfire" && e.attrs?.fire)).toBe(true);
    expect(run("light fireplace")).toContain("already burning");
  });

  it("lighting lanterns lights a dark room for everyone", () => {
    const { s, a, run } = place([sc("the red lanterns", ["lanterns", "lantern"])], { dark: true, tags: [] });
    expect(run("look")).toContain("It's dark");
    s.give(a, "matches", NOW);
    run("light lanterns");
    expect(run("look")).toContain("A spot.");
    run("put out the lanterns");
    expect(run("look")).toContain("It's dark");
    run("light lanterns");
    expect(run("look", a, NOW + 20 * HOUR)).toContain("It's dark");
  });

  it("climbing asks next door what can be seen, and falling never kills", () => {
    const tree = [sc("the maple", ["maple", "tree"])];
    const up = place(tree);
    up.s.area.outdoor = true;
    up.run("climb tree");
    expect(up.host()).toContainEqual({ type: "lookout", player: "Ana", areas: [{ id: "next", dir: "north" }] });
    const down = place(tree, {}, [1]);
    down.a.stats!.hp = 2;
    for (let i = 0; i < 5; i++) down.run("climb tree");
    expect(down.a.stats!.hp).toBe(1);
  });

  it("from up high you make out people and animals, not names", () => {
    const { s } = place([], { outdoor: true });
    s.spawn("deer", { area: "spot" }, NOW);
    expect(seenFromAfar(s, NOW)).toBe("someone moving about; an animal");
  });

  it("music lifts everyone in the room, once in a while", () => {
    const { a, run, join } = place([sc("the piano", ["piano", "keys"])]);
    const bo = join("Bo");
    run("play piano");
    expect(a.statuses?.heartened && bo.statuses?.heartened).toBeTruthy();
  });

  it("drinks from whatever water is there, whatever the scenery is called", () => {
    const { a, run } = place([sc("the seawall", ["seawall", "river", "rail"])]);
    a.needs!.thirst = 60;
    run("drink from the river");
    expect(a.needs!.thirst).toBe(35);
  });

  it("a dry fountain has no water until it rains, but still takes wishes", () => {
    const { s, a, run } = place([sc("the pocket park", ["park", "fountain"])], { outdoor: true, desc: "A pocket park, its fountain dry." });
    s.give(a, "dollars", NOW);
    a.needs!.thirst = 60;
    run("drink from fountain");
    expect(a.needs!.thirst).toBe(60);
    expect(run("make a wish")).toContain("still counts");
    s.weather = { condition: "rain", tempC: 9, windKph: 5, source: "procedural" };
    run("drink from fountain");
    expect(a.needs!.thirst).toBeLessThan(60);
  });

  it("takes money back out of the water even with money in your pocket", () => {
    const { s, a, run } = place([sc("the pool", ["pool", "water"])]);
    s.give(a, "dollars", NOW, 5);
    run("make a wish");
    expect(run("get money from pool")).toContain("other people's wishes");
  });

  it("anything can be searched, using the area's ordinary finds", () => {
    const { run } = place([sc("the cubicle maze", ["maze"])]);
    expect(run("search maze")).toContain("You go through the cubicle maze.");
  });

  it("authored actions and real things come first", () => {
    const own = sc("the van", ["van"], { actions: [{ verbs: ["search"], label: "Search", text: "AUTHORED" }] });
    expect(place([own]).run("search van")).toContain("AUTHORED");
    const { s, a, run } = place([sc("the apple trees", ["trees", "apples"])]);
    s.spawn("apple", { area: "spot" }, NOW);
    run("get apple");
    expect(s.countOf(a.id, "apple")).toBe(1);
  });

  it("waits for a fight, and for free hands", () => {
    const { s, a, run } = car(true);
    a.conditions = { ...a.conditions, bound: true } as typeof a.conditions;
    expect(run("smash car")).toContain("tied up");
    expect(Object.keys(s.traces)).toHaveLength(0);
  });

  it("neighbours hear which way a crash came from", () => {
    const { s } = place([]);
    const text = hearNoise(s, "next", NOW, "crash").messages.map((m) => plain(m.text)).join();
    expect(text).toContain("crash somewhere to the north");
  });
});

/** Everything the world describes, poked with every verb. */
describe("across the whole world", () => {
  const VERBS = ["smash", "kick", "climb", "drink from", "fill", "wash in", "shake", "pick", "honk", "siphon", "strip", "light", "play", "knock on", "touch", "read", "sit on", "search", "chop", "feed", "pry", "lift", "look over", "listen to", "walk along", "swing on", "slide down", "pray at", "warm my hands at", "add mark to", "take"];
  it("nothing throws, and nobody is left dead or below zero", () => {
    const seen = new Set<string>();
    for (const area of allAreas()) for (const x of area.scenery ?? []) {
      if (seen.has(x.name)) continue;
      seen.add(x.name);
      const g = place([structuredClone(x)], { safe: false, exits: area.exits, outdoor: area.outdoor }, "random");
      for (const t of ["crowbar", "matches", "firewood", "grain", "pdx_bike_tube"]) g.s.give(g.a, t, NOW);
      for (const v of VERBS) {
        g.a.needs!.energy = 100;
        const text = g.run(`${v} ${x.keywords[0]}`);
        expect(text, `${v} ${x.name}`).not.toMatch(/undefined|NaN|\[object/);
      }
      expect(g.a.stats!.hp).toBeGreaterThan(0);
    }
    expect(seen.size).toBeGreaterThan(200);
  }, 60_000);
});
