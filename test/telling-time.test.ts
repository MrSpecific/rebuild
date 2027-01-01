import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser module
import { exactText } from "../public/sky.js";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { restock } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { wareIcon, wareKind } from "../src/engine/listing";
import { FIND_TABLES } from "../src/engine/scavenge";
import { AreaState } from "../src/engine/state";
import { clockTime, exactTime, roughTime } from "../src/engine/telling-time";
import { TIMEPIECE_STOCK } from "../src/engine/timepieces";
import { panelView } from "../src/engine/ui";
import { getArea } from "../src/world/world";

const DAY = 1_008 * HOUR, AFTERNOON = DAY + 16.25 * HOUR, NIGHT = DAY + 2 * HOUR;

function place(now = AFTERNOON, id = "camp_square", over: object = {}) {
  const s = new AreaState({ ...getArea(id)!, ...over }, withConfig());
  initArea(s, now);
  s.weather = { condition: "clear", tempC: 15, windKph: 5, source: "test" };
  const me = newPlayer(s, "Ana", now);
  login(s, me.id, now);
  const run = (line: string, at = now) => handle(s, me.id, line, { now: at, realNow: at }).messages.filter((m) => m.to !== "room" && m.to.includes(me.id)).map((m) => m.text).join("\n");
  const sky = (at = now) => panelView(s, me, at).sky;
  return { s, me, run, sky, give: (t: string) => s.give(me, t, now) };
}

describe("without a watch", () => {
  it("only says roughly what time it is, everywhere it's mentioned", () => {
    for (let h = 0.25; h < 24; h += 0.5) {
      const g = place(DAY + h * HOUR);
      for (const line of ["time", "weather", "what time is it"]) {
        const said = g.run(line);
        expect(said, `${line} at ${h}`).toContain(`It's ${roughTime(DAY + h * HOUR)}.`);
        expect(said).not.toMatch(/\d\d?:\d\d/);
      }
      expect(g.sky().by).toBeUndefined();
    }
  });
});

describe("with one", () => {
  it("a wristwatch tells the time once it's on your wrist", () => {
    const g = place(), watch = g.give("wind_up_watch")!;
    expect(g.run("time")).not.toContain("16:15");
    expect(g.run("use watch")).toContain("isn't on your wrist");
    expect(g.run("wear watch")).toContain("on your wrist");
    expect(g.me.equipment?.gear?.wrist).toBe(watch.id);
    for (const line of ["time", "weather"]) expect(g.run(line)).toContain("It's late afternoon, 16:15 by your wind-up wristwatch.");
    expect(g.sky().by).toBe("your wind-up wristwatch");
    for (const line of ["check watch", "look at watch", "read watch"]) expect(g.run(line), line).toContain("16:15");
    g.run("remove watch");
    expect(g.run("time")).not.toContain("16:15");
  });
  it("a pocket watch works on you, but not from the bottom of a bag", () => {
    const g = place(), watch = g.give("pocket_watch")!, bag = g.give("backpack")!;
    expect(g.run("time")).toContain("16:15 by your silver pocket watch");
    watch.loc = { in: bag.id };
    expect(g.run("time")).not.toContain("16:15");
  });
  it("a clock tells everybody in the room, and so does a public one that still runs", () => {
    const g = place(), clock = g.give("alarm_clock")!;
    g.run("drop clock");
    expect(clock.loc.in).toBeUndefined();
    expect(g.run("time")).toContain("16:15 by the wind-up alarm clock");
    expect(g.run("read clock")).toContain("16:15");
    expect(place(AFTERNOON, "bc_gastown").run("time")).toContain("16:15 by the steam clock");
  });
  it("hands can't be read in the pitch dark, unless they glow", () => {
    const g = place(NIGHT, "camp_bunker", { dark: true, tags: [], desc: "A bare concrete room.", scenery: [] });
    for (const e of g.s.here()) if (e.kind !== "player") g.s.remove(e.id);
    const plain = g.give("wind_up_watch")!, glows = g.give("dive_watch")!;
    g.me.equipment = { gear: { wrist: plain.id } };
    expect(exactTime(g.s, g.me, NIGHT)).toBeUndefined();
    g.me.equipment = { gear: { wrist: glows.id } };
    expect(exactTime(g.s, g.me, NIGHT)).toBe("02:00 by your dive watch");
  });
  it("a sundial gives the nearest quarter hour, in the sun", () => {
    const g = place(DAY + 16.4 * HOUR); g.give("pocket_sundial");
    expect(g.run("time")).toContain("about 16:30 by your brass pocket sundial");
    expect(g.sky().by).toBeUndefined();
    g.s.weather!.condition = "rain";
    expect(g.run("time")).not.toMatch(/16:/);
    expect(g.run("use sundial")).toContain("no shadow");
  });
  it("the top bar's clock and the game's agree to the minute", () => {
    for (let m = 0; m < 1440; m += 7) expect(exactText(DAY + m * HOUR / 60)).toBe(clockTime(m / 60));
  });
});

describe("getting one", () => {
  it("they turn up in searches and on scavengers' stalls, each with its own icon", () => {
    const finds = Object.values(FIND_TABLES).flatMap((t) => [...t.easy, ...t.medium, ...t.hard]);
    const g = place(AFTERNOON, "camp_square", { starter: false }), trader = g.s.spawn("scavenger", { area: "camp_square" }, AFTERNOON);
    trader.attrs = { ...trader.attrs, sells: ["rope"] };
    restock(g.s, trader, AFTERNOON);
    for (const id of TIMEPIECE_STOCK) {
      expect(finds, id).toContain(id);
      expect(trader.attrs!.sells, id).toContain(id);
      expect(wareKind(id)).toBe("tools");
      expect(wareIcon(id)).toMatch(/^(watch|clock|alarm|sundial)$/);
      expect(TEMPLATES[id]!.desc).not.toMatch(/'[a-z]+ [a-z]+'/);
    }
  });
});
