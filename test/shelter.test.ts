import { describe, expect, it } from "vitest";
import { conditions } from "../src/engine/conditions";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { wetHere } from "../src/engine/fire";
import { placeWords, lightWords } from "../src/engine/gm";
import { glazingOf, lightNow, moonlit } from "../src/engine/light";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { coverOf, nookIn, placeOf, sheltered } from "../src/engine/shelter";
import { AreaState } from "../src/engine/state";
import type { AreaDef, Entity, WeatherReport } from "../src/engine/types";
import { ENCLOSURES } from "../src/world/enclosures";
import { ZONES, allAreas, getArea } from "../src/world/world";

const DAY = 24 * HOUR;
/** Noon on day 1000; midnight at the new moon, and at the full. */
const NOON = 1_000 * DAY + 12 * HOUR;
const nights = Array.from({ length: 30 }, (_, i) => 1_000 * DAY + i * DAY + 23 * HOUR).sort((a, b) => moonlit(a) - moonlit(b));
const NEW = nights[0]!, FULL = nights[29]!;

function room(def: string | AreaDef, now = NOON, sky: WeatherReport["condition"] = "clear") {
  const s = new AreaState(structuredClone(typeof def === "string" ? getArea(def)! : def), withConfig({ minds: { enabled: false } }), mulberry32(3));
  s.zones = ZONES;
  initArea(s, now);
  s.now = now;
  s.weather = { condition: sky, tempC: 8, windKph: 5, source: "test" };
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const me = newPlayer(s, "Ana", now);
  login(s, me.id, now);
  const run = (line: string, at = now, who: Entity = me) => handle(s, who.id, line, { now: at, realNow: at }).messages.filter((m) => m.to !== "room" && m.to.includes(who.id)).map((m) => plain(m.text)).join("\n");
  return { s, me, run };
}
const street = (sc: { name: string; keywords: string[]; desc: string }): AreaDef => ({ id: "st", name: "Street", desc: "A street.", outdoor: true, region: "r", exits: [], scenery: [sc] });
const TRAILER = { name: "the semi-trailers", keywords: ["trailers", "trailer", "semis", "trucks"], desc: "Three dead semi-trailers in a row. One has been opened and emptied." };

describe("inside, outside and in between", () => {
  it("someone asleep in a truck trailer isn't outside", () => {
    const { s, me, run } = room(street(TRAILER), NOON, "rain");
    expect(sheltered(s, me)).toBe(false);
    const said = run("sleep in the trailer");
    expect(said).toMatch(/into one of the semi-trailers/);
    expect(said).not.toMatch(/open/);
    expect(placeOf(s, me)).toMatchObject({ cover: "inside", where: "inside one of the semi-trailers" });
    expect(run("weather")).toMatch(/inside one of the semi-trailers/);
    expect(placeWords(s, me)).toMatch(/^inside/);
    run("wake");
    expect(placeOf(s, me).cover).toBe("open");
  });

  it("a room inside a trailer says so, and the open street still says you're in the open", () => {
    const t = room("i_trailer");
    expect(t.run("sleep")).not.toMatch(/open/);
    expect(t.run("look up")).toMatch(/inside the trailer/);
    const open = room(street({ name: "the hydrant", keywords: ["hydrant"], desc: "Red." }));
    expect(open.run("sleep")).toMatch(/out here in the open/i);
  });

  it("takes the obvious dry place when you just go to sleep", () => {
    const { s, me, run } = room(street({ name: "the freight car", keywords: ["freight car", "boxcar"], desc: "Its door is half open." }));
    expect(run("sleep")).toMatch(/into the freight car/);
    expect(sheltered(s, me)).toBe(true);
  });

  it("won't let you into what's shut", () => {
    const { me, run } = room(street({ name: "the relief cars", keywords: ["relief cars", "boxcars"], desc: "Two boxcars, their door handles twisted shut with heavy wire." }));
    expect(run("sleep in the relief cars")).toMatch(/shut/);
    expect(me.conditions?.resting).toBeUndefined();
  });

  it("a tent is a roof over whoever's lying in it", () => {
    const { s, me, run } = room(street({ name: "the hydrant", keywords: ["hydrant"], desc: "Red." }));
    s.give(me, "tent", NOON);
    run("pitch tent");
    expect(run("sleep")).toMatch(/into the tent/);
    expect(placeOf(s, me).cover).toBe("inside");
  });

  it("rain doesn't fall under a bridge, though you can see it", () => {
    const { s, me, run } = room("under_bridge", NOON, "rain");
    expect(wetHere(s)).toBe(false);
    expect(run("sleep")).not.toMatch(/open/);
    expect(placeOf(s, me).cover).toBe("covered");
    expect(run("weather")).toMatch(/past the edge of the roof/);
    expect(wetHere(room("fields", NOON, "rain").s)).toBe(true);
  });

  it("every marked room exists, and rooms that sound roofed are marked", () => {
    for (const id of Object.keys(ENCLOSURES)) expect(getArea(id), id).toBeDefined();
    const odd = allAreas().filter((a) => a.outdoor && !a.within && /^(?:down )?(?:under|beneath|inside|in a cave)\b/i.test(a.desc));
    expect(odd.map((a) => a.id)).toEqual([]);
    expect(coverOf(getArea("pdx_dry_dock")!)).toBe("covered");
    expect(nookIn({ name: "the hydrant", keywords: ["hydrant"], desc: "" }, 0)).toBeUndefined();
  });
});

describe("light", () => {
  const level = (id: string, now: number, sky: WeatherReport["condition"] = "clear") => lightNow(room(id, now, sky).s, now).level;

  it("a mall is well lit by a good moon, and black under cloud or with no moon", () => {
    expect(glazingOf(getArea("pdx_pioneer_atrium")!)).toBe("skylit");
    expect(level("pdx_pioneer_atrium", NOON)).toBe("clear");
    expect(level("pdx_pioneer_atrium", FULL)).toBe("clear");
    expect(level("pdx_pioneer_atrium", FULL, "cloudy")).toBe("dark");
    expect(level("pdx_pioneer_atrium", NEW)).toBe("dark");
  });

  it("an ordinary room gets a little moon and no more; a closed-in one gets none", () => {
    expect(level("pharmacy", NOON)).toBe("clear");
    expect(level("pharmacy", FULL)).toBe("dim");
    expect(level("pharmacy", NEW)).toBe("dark");
    expect(level("warehouse", FULL)).toBe("dark");
    expect(level("warehouse", NOON, "storm")).not.toBe("dark");
    expect(level("pdx_tunnels", NOON)).toBe("dark");
    expect(level("fields", FULL)).toBe("clear");
    expect(level("fields", NEW)).toBe("dark");
  });

  it("shut in with no light you can't see what's there, until you switch one on", () => {
    const { s, me, run } = room("pharmacy", NEW);
    const thug = s.spawn("raider", { area: s.area.id }, NEW);
    s.spawn("crowbar", { area: s.area.id }, NEW);
    const seen = run("look");
    expect(seen).toMatch(/can't see your own hands/);
    expect(seen).toMatch(/Somebody is in here with you/);
    expect(seen).not.toMatch(/crowbar|raider|pill bottles/i);
    expect(run("take all")).toMatch(/too dark/);
    expect(run("look up")).not.toMatch(/ceiling/);
    expect(lightWords(s, NEW)).toMatch(/pitch dark/);
    expect(run("turn on flashlight")).toMatch(/turn on/);
    const lit = run("look");
    expect(lit).toMatch(/crowbar/);
    expect(lit).toContain(thug.name.replace(/^an? /, ""));
    expect(lightNow(s, NEW)).toMatchObject({ level: "clear", from: "carried" });
    expect(me.player).toBeDefined();
  });

  it("fires, lamps and the people who live somewhere keep it lit", () => {
    expect(level("barge_hall", NEW)).toBe("clear");
    const { s } = room("pharmacy", NEW);
    s.spawn("survivor", { area: s.area.id }, NEW);
    expect(lightNow(s, NEW)).toMatchObject({ level: "clear", from: "lamp" });
  });

  it("searching and hiding in the pitch dark are harder and easier than in the street", () => {
    const inside = conditions(room("pharmacy", NEW).s, NEW), out = conditions(room("fields", NEW).s, NEW);
    expect(inside.sight).toBeLessThan(out.sight);
    expect(inside.search).toBeLessThan(out.search);
    expect(inside.why).toMatch(/touch/);
  });
});
