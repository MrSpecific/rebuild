// Descriptions that change with the hour, the weather and what people have done there.
import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { arrive, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { applyGmEffects, gmContext } from "../src/engine/gm";
import { emptyBook, gmAllow } from "../src/engine/gm-prompt";
import { kill } from "../src/engine/combat";
import { plain } from "../src/engine/markup";
import { HAS, LINES, SWAPS, asItReads, fits, markNotes, moment, recordMarks, sceneLines, weatherProse } from "../src/engine/scenes";
import { mulberry32 } from "../src/engine/rng";
import { AreaState, Out } from "../src/engine/state";
import { leaveTrace } from "../src/engine/traces";
import type { AreaDef } from "../src/engine/types";
import { allAreas } from "../src/world/world";

const DAY = 24 * HOUR, NOON = 400 * DAY + 12 * HOUR, MIDNIGHT = 400 * DAY + 23 * HOUR;
const DRY = { snowCm: 0, wetMm: 0, ice: false, stream: 0, river: 0, snowChange: 0, dryDays: 3 };
const STREET = "Broad Street runs between brick shops, their awnings faded. Rain drips from every awning. A crow watches from a wire.";

function place(now: number, condition: string, area: Partial<AreaDef> = {}, ground = {}) {
  const s = new AreaState({ id: "x", name: "Broad Street", desc: STREET, region: "r", outdoor: true, tags: ["lit"], exits: [{ dir: "north", to: "y" }], ...area },
    withConfig({ minds: { enabled: false } }));
  s.weather = { condition, tempC: condition === "snow" ? -3 : 9, windKph: 15 } as any;
  s.ground = { ...DRY, ...ground };
  initArea(s, now);
  const me = newPlayer(s, "Ash", now); login(s, me.id, now);
  const run = (line: string, at = now) => handle(s, me.id, line, { now: at, realNow: at }).messages.filter((m) => Array.isArray(m.to) && m.to.includes(me.id)).map((m) => plain(m.text)).join("\n");
  return { s, me, run };
}

describe("rewording what isn't so", () => {
  it.each([
    ["grass", /grass/], ["leaves", /leaves/], ["dirt", /mud/], ["sand", /sand/],
    ["gravel", /gravel|stones/], ["stone", /stone/], ["boards", /boards/],
    ["pavement", /pavement/], ["ground", /ground|raining steadily/],
  ] as const)("grounds rain in the actual %s surface", (surface, expected) => {
    const { s, run } = place(NOON, "rain", { name: "Test place", desc: "An open place.", surface });
    expect(weatherProse(s)).toMatch(expected);
    expect(run("weather")).toContain(weatherProse(s));
    expect(run("look")).toContain(weatherProse(s));
    if (surface !== "pavement") expect(weatherProse(s)).not.toMatch(/pavement|street|asphalt|ruins/);
  });

  it("describes rain on lying snow and falling snow over a meadow", () => {
    const { s } = place(NOON, "rain", { name: "Open Meadow", desc: "A grassy meadow." }, { snowCm: 5 });
    expect(weatherProse(s)).toContain("snow");
    expect(weatherProse(s)).not.toContain("grass");
    s.weather!.condition = "snow";
    expect(weatherProse(s)).toMatch(/still snowing|last lot/);
    s.ground!.snowCm = 0;
    expect(weatherProse(s)).toBe("Snow is coming down on the grass");
  });

  it.each(["fog", "snow", "heatwave"])("describes %s in the woods without inventing a street", condition => {
    const { s } = place(NOON, condition, { name: "Cedar Woods", desc: "Tall trees over fallen leaves." });
    expect(weatherProse(s)).toMatch(/trees|trunks/);
    expect(weatherProse(s)).not.toMatch(/street|asphalt|pavement|ruins/);
  });

  it("keeps rain outside shelter and prose independent of gameplay randomness", () => {
    const { s } = place(NOON, "rain", { within: "under a bridge" }, { snowCm: 8 });
    expect(weatherProse(s)).toContain("past the edge of the roof");
    expect(weatherProse(s)).not.toContain("fallen snow");
    s.area.within = undefined;
    s.rng = mulberry32(23);
    const control = mulberry32(23), first = weatherProse(s);
    for (let i = 0; i < 20; i++) expect(weatherProse(s)).toBe(first);
    expect(s.rng.next()).toBe(control.next());
  });

  it.each(["rain", "snow", "fog"])("uses sensations rather than visible detail for %s in unlit woods", condition => {
    const { s } = place(MIDNIGHT, condition, { name: "Cedar Woods", desc: "Trees above fallen leaves.", tags: [] });
    expect(weatherProse(s)).toContain("in the dark");
    expect(weatherProse(s)).not.toMatch(/outlines|white ground|dimples|beads/);
  });

  it("only says the awnings drip when it's raining, and puts the crow to bed at night", () => {
    expect(asItReads(place(NOON, "rain").s, NOON)).toBe(STREET);
    const dry = asItReads(place(NOON, "clear").s, NOON);
    expect(dry).not.toContain("Rain drips");
    expect(dry).toContain("hang faded and dry");
    expect(asItReads(place(NOON, "clear", {}, { snowCm: 10 }).s, NOON)).toContain("Snow rests along the edges");
    expect(asItReads(place(MIDNIGHT, "clear").s, MIDNIGHT)).toContain("A crow is asleep");
  });

  it("each phrase is still in the world somewhere, so none has gone stale", () => {
    const all = allAreas().map((a) => a.desc).join("\n");
    expect(SWAPS.filter((x) => !x.was.test(all)).map((x) => String(x.was))).toEqual([]);
    expect(Object.entries(HAS).filter(([, r]) => !r.test(all)).map(([k]) => k)).toEqual([]);
  });

  it("leaves the world's own data alone", () => {
    const { s, run } = place(NOON, "clear");
    run("look");
    expect(s.area.desc).toBe(STREET);
  });
});

describe("a line about something that's here", () => {
  it("fits needs every word: alternatives with |, and ! for not", () => {
    const m = new Set(["out", "night", "clear"]);
    expect(fits(m, "out night|dusk !wet")).toBe(true);
    expect(fits(m, "out night !clear")).toBe(false);
  });

  it("keeps every authored condition correct as the moment changes and cached syntax is evicted", () => {
    const conditions = new Set([...LINES.map(line => line.when), ...SWAPS.flatMap(swap => swap.now.map(([when]) => when)), "", " out", "out  wet", "!rain|snow"]);
    for (const when of conditions) {
      const words = [...new Set(when.split(" ").flatMap(word => word[0] === "!" ? [word.slice(1)] : word.split("|")))];
      const moment = new Set<string>();
      for (let mask = 0; mask < 2 ** words.length; mask++) {
        moment.clear(); words.forEach((word, bit) => { if (mask & (1 << bit)) moment.add(word); });
        const expected = when.split(" ").every(word => word[0] === "!" ? !moment.has(word.slice(1)) : word.split("|").some(w => moment.has(w)));
        expect(fits(moment, when), when).toBe(expected);
      }
    }
    for (let i = 0; i < 2050; i++) fits(new Set(), `generated_${i}`);
    expect(fits(new Set(["out", "dusk"]), "out night|dusk !wet")).toBe(true);
    expect(fits(new Set(["out", "dusk", "wet"]), "out night|dusk !wet")).toBe(false);
  });

  it("only mentions what the place has, in weather it's having", () => {
    const { s, me } = place(NOON, "rain", {}, { wetMm: 6 });
    const said = sceneLines(s, me, NOON, false);
    expect(said.length).toBeGreaterThan(0);
    for (const text of said) {
      const l = LINES.find((x) => x.text === text)!;
      expect(HAS[l.has].test(STREET)).toBe(true);
      expect(l.when).not.toMatch(/night|dusk|snow|bright/);
    }
  });

  it("reads the same if you look again, and isn't repeated up the street", () => {
    const { s, me, run } = place(NOON, "rain", {}, { wetMm: 6 });
    const first = run("look");
    expect(run("look")).toBe(first);
    const here = sceneLines(s, me, NOON, false);
    const next = new AreaState({ ...s.area, id: "y" }, s.config);
    next.weather = s.weather; next.ground = s.ground;
    const there = sceneLines(next, me, NOON, false);
    expect(there.filter((x) => here.includes(x))).toEqual([]);
    expect(sceneLines(next, me, NOON + 30 * HOUR, false).length).toBeGreaterThan(0);
  });

  it("adds at most one line as you walk through, and remembers only a handful", () => {
    const me = place(NOON, "rain").me;
    delete me.attrs!.sceneRead;
    let lines = 0;
    for (let i = 0; i < 200; i++) {
      const s = place(NOON, "rain", { id: `z${i}` }, { wetMm: 6 }).s;
      const got = sceneLines(s, me, NOON + i * 1000, true);
      expect(got.length).toBeLessThanOrEqual(1);
      lines += got.length;
    }
    expect(lines).toBeGreaterThan(2);
    expect(lines).toBeLessThan(30);
    expect(Object.keys(me.attrs!.sceneRead as object).length).toBeLessThan(30);
  });

  it("in the dark, gives only what can be heard or felt", () => {
    const { s, me, run } = place(MIDNIGHT, "clear", { tags: [] });
    s.weather = { condition: "storm", tempC: 9, windKph: 50 } as any;
    const heard = sceneLines(s, me, MIDNIGHT, false);
    expect(heard.length).toBeGreaterThan(0);
    expect(heard.length).toBeLessThanOrEqual(2);
    for (const line of heard) expect(LINES.find((l) => l.text === line)!.when).toContain("dark");
    expect(run("look")).not.toContain("crow");
  });
});

describe("what gets in from outside", () => {
  const all = (p: ReturnType<typeof place>, now: number) => moment(p.s, now);
  it("knows a street from the space under a bridge, a glass hall from a cellar", () => {
    const wet = { wetMm: 8 };
    expect(all(place(NOON, "rain", {}, wet), NOON)).toContain("hard");
    const bridge = all(place(NOON, "rain", { within: "under the bridge" }, wet), NOON);
    for (const w of ["wet", "hard", "puddles", "dry", "rain"]) expect(bridge).not.toContain(w);
    expect(all(place(NOON, "rain", { outdoor: false, light: "skylit" }), NOON)).toContain("skylit");
    const cellar = all(place(NOON, "rain", { outdoor: false, environment: { terrain: "underground" } as any }), NOON);
    for (const w of ["wet", "glazed", "skylit"]) expect(cellar).not.toContain(w);
  });

  it("mentions the moon only when there's one to see, and your light only when you have one", () => {
    const nights = Array.from({ length: 30 }, (_, i) => MIDNIGHT + i * DAY);
    const p = place(MIDNIGHT, "clear");
    const seen = nights.filter((n) => moment(p.s, n).has("moon")).length;
    expect(seen).toBeGreaterThan(8);
    expect(seen).toBeLessThan(25);
    p.s.weather = { condition: "rain", tempC: 9, windKph: 5 } as any;
    expect(nights.some((n) => moment(p.s, n).has("moon"))).toBe(false);
    expect(LINES.filter((l) => /your light/i.test(l.text) && !/carried/.test(l.when))).toEqual([]);
  });

  it("keeps rain off blood under a roof with no walls", () => {
    const p = place(NOON, "rain", { within: "under the bridge" }, { wetMm: 8 });
    leaveTrace(p.s, "scene", "blood", { at: NOON, until: NOON + 4 * DAY, n: 1 });
    expect(markNotes(p.s, NOON + 8 * HOUR)[0]).toContain("dried brown");
  });
});

describe("what happened here", () => {
  const slay = (s: AreaState, me: any, template: string, now: number) => {
    const t = s.spawn(template, { area: s.area.id }, now);
    const out = kill(s, t, now, me);
    recordMarks(s, out.events, out);
    return out;
  };

  it("blood shows, dries, and is gone in the end", () => {
    const { s, me } = place(NOON, "clear");
    slay(s, me, "raider", NOON);
    expect(markNotes(s, NOON + HOUR / 2)).toHaveLength(1);
    expect(markNotes(s, NOON + HOUR / 2)[0]).toMatch(/fresh blood.*(?:on the pavement|marks the pavement)/i);
    expect(markNotes(s, NOON + 10 * HOUR)[0]).toContain("dried brown");
    expect(markNotes(s, NOON + 3 * DAY)[0]).toContain("old dark stain");
    expect(markNotes(s, NOON + 5 * DAY)).toEqual([]);
  });

  it("rain washes it off the street but not off a floor, and snow covers it", () => {
    const out = place(NOON, "rain", {}, { wetMm: 8 }), inside = place(NOON, "rain", { outdoor: false }, { wetMm: 8 });
    for (const p of [out, inside]) slay(p.s, p.me, "raider", NOON);
    expect(markNotes(out.s, NOON + 2 * HOUR)[0]).toContain("Rain is thinning the blood");
    expect(markNotes(out.s, NOON + 8 * HOUR)).toEqual([]);
    expect(markNotes(inside.s, NOON + 8 * HOUR)[0]).toContain("on the floor");
    const snow = place(NOON, "snow", {}, { snowCm: 12 });
    slay(snow.s, snow.me, "raider", NOON);
    expect(markNotes(snow.s, NOON + 5 * HOUR)[0]).toContain("under the snow");
    expect(markNotes(snow.s, NOON + 30 * HOUR)).toEqual([]);
  });

  it("somebody with a name gets it scratched up, once they've lain a while", () => {
    const { s, me } = place(NOON, "clear");
    slay(s, me, "raider", NOON); // whatever this one was called, they get no stone
    expect(Object.keys(s.traces)).toEqual(["scene:blood"]);
    slay(s, me, "pdx_rust_boss", NOON);
    expect(markNotes(s, NOON + HOUR).join()).not.toContain("KINGPIN");
    expect(markNotes(s, NOON + 10 * DAY)).toEqual(["Somebody has scratched KINGPIN ROOK into the wall, and a line under it."]);
    s.spawn("pdx_rust_boss", { area: s.area.id }, NOON);
    expect(markNotes(s, NOON + 10 * DAY)).toEqual([]);
  });

  it("is cleaned up quickly somewhere safe, and outlives a restart", () => {
    const { s, me } = place(NOON, "clear", { safe: true });
    slay(s, me, "raider", NOON);
    expect(JSON.parse(JSON.stringify(s.traces))["scene:blood"].n).toBe(1);
    expect(markNotes(s, NOON + 6 * HOUR)).toHaveLength(1);
    expect(markNotes(s, NOON + 13 * HOUR)).toEqual([]);
  });

  it("shows in the room when anybody looks, however late they come, and to the game master", () => {
    const { s, me, run } = place(NOON, "clear");
    slay(s, me, "raider", NOON);
    expect(run("look", NOON + HOUR)).toContain("fresh blood");
    s.add({ ...structuredClone(me), id: "p:bo", name: "Bo", loc: { area: "x" } });
    arrive(s, "p:bo", NOON + HOUR, "south");
    expect(handle(s, "p:bo", "look", { now: NOON + HOUR, realNow: NOON }).messages.some((m) => m.text.includes("fresh blood"))).toBe(true);
    expect(JSON.stringify(gmContext(s, me, "hum", [], NOON + HOUR).context.area)).toContain("fresh blood");
  });

  describe("a line from the game master", () => {
    const asks = (out: Out) => out.host.filter((h) => h.type === "gm") as any[];

    it("is asked for after something people would remember, and not again for days", () => {
      const { s, me } = place(NOON, "clear");
      expect(asks(slay(s, me, "raider", NOON))).toEqual([]);
      slay(s, me, "raider", NOON);
      const [ask] = asks(slay(s, me, "raider", NOON));
      expect(ask).toMatchObject({ player: "Ash", beat: true });
      expect(ask.text).toMatch(/^\(aftermath:blood\) 3 people/);
      expect(asks(slay(s, me, "raider", NOON + HOUR))).toEqual([]);
    });

    it("stands in for the engine's own, and may do nothing else", () => {
      const { s, me } = place(NOON, "clear");
      slay(s, me, "raider", NOON);
      const before = s.here().length;
      const r = applyGmEffects(s, me, "(aftermath:blood) 3 people have died here.", [
        { type: "spawn_npc", template: "raider", hostile: true },
        { type: "change_place", key: "whatever", text: "Three helmets hang from a parking meter.", days: 60 },
      ] as any, NOON, { quiet: true });
      expect(r.applied).toEqual(["change_place"]);
      expect(s.here()).toHaveLength(before);
      expect(markNotes(s, NOON + HOUR)).toEqual([]);
      expect(Object.values(s.traces).find((t) => t.note?.includes("helmets"))!.until).toBe(NOON + s.config.scenes.aftermathDays * DAY);
    });

    it("isn't needed: with the game master off, nothing is asked and the marks still show", () => {
      const { s, me } = place(NOON, "clear");
      s.config.gm.enabled = false;
      for (let i = 0; i < 4; i++) expect(asks(slay(s, me, "raider", NOON))).toEqual([]);
      expect(markNotes(s, NOON + HOUR)[0]).toContain("blood in several patches on the pavement");
    });

    it("can't use up what players would spend", () => {
      const cfg = withConfig({}).gm, book = { ...emptyBook(NOON), spentUsd: cfg.monthlyUsd * 0.7 };
      expect(gmAllow(book, "Ash (quiet)", NOON, cfg)).toEqual({ ok: false, why: "budget" });
      expect(gmAllow(book, "Ash", NOON, cfg)).toEqual({ ok: true });
    });
  });
});
