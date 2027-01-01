import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser module
import { bodyAt, clockText as shownClock, moonPath, partOf, pictureFor } from "../public/sky.js";
import { DEFAULT_CONFIG, HOUR, withConfig } from "../src/engine/config";
import { dayCycle, wildHere } from "../src/engine/daylight";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { moonPhase } from "../src/engine/light";
import { AreaState } from "../src/engine/state";
import { roughTime } from "../src/engine/telling-time";
import { clockText, panelView } from "../src/engine/ui";
import { ZONES, getArea } from "../src/world/world";

const page = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const T0 = 1_008 * HOUR;

describe("the sky in the top bar", () => {
  it("keeps the game's hours, so it can go on by itself between messages", () => {
    for (let at = T0; at < T0 + 48 * HOUR; at += HOUR / 4) {
      expect(partOf(at)).toBe(dayCycle(at).part);
      expect(shownClock(at)).toBe(clockText(at));
    }
  });
  it("has the sun up by day and the moon by night, rising on the left and setting on the right", () => {
    expect(bodyAt(T0 + 12.5 * HOUR)).toMatchObject({ sun: true, x: 18, y: 9 });
    expect(bodyAt(T0 + 6 * HOUR).x).toBeLessThan(bodyAt(T0 + 19 * HOUR).x);
    expect(bodyAt(T0 + 22 * HOUR).sun).toBe(false);
    expect(bodyAt(T0 + 2 * HOUR).x).toBeGreaterThan(bodyAt(T0 + 22 * HOUR).x);
    for (const h of [5.5, 19.4]) expect(bodyAt(T0 + h * HOUR).y).toBeGreaterThan(19); // below the ground line
  });
  it("lights the moon on the right side as it waxes and the left as it wanes", () => {
    expect(moonPath(0.25)).toMatch(/^M0 -5A5 5 0 0 1 0 5A0.00 /); // half: down the right, straight up the middle
    expect(moonPath(0.5)).toBe("M0 -5A5 5 0 0 0 0 5A5.00 5 0 0 0 0 -5z");
    expect(moonPath(0.1)).toContain("0 0 0 0 -5z"); // a crescent: back up the same side
    expect(moonPath(0.75)).toMatch(/^M0 -5A5 5 0 0 0 0 5/);
  });
  it("has a picture for every kind of weather, and a roof when you can't see it", () => {
    for (const kind of Object.keys(DEFAULT_CONFIG.light.cloud)) if (kind !== "clear") expect(pictureFor(kind, T0)).toBe(kind);
    expect(pictureFor("clear", T0 + 12 * HOUR)).toBe("sun");
    expect(pictureFor("clear", T0 + 23 * HOUR)).toBe("stars");
    expect(pictureFor("clear", T0 + 19.7 * HOUR)).toBe("stars"); // the sun has set, though it's still evening
    expect(pictureFor(undefined, T0)).toBe("indoors");
  });
  it("is told the time everywhere, and the weather only outdoors", () => {
    const now = T0 + 9 * HOUR;
    for (const [id, kind] of [["camp_square", "rain"], ["camp_bunker", undefined]] as const) {
      const s = new AreaState(getArea(id)!, withConfig());
      initArea(s, now);
      s.weather = { condition: "rain", tempC: 9, windKph: 10, source: "procedural" };
      const p = newPlayer(s, "Ana", now), { sky } = panelView(s, p, now);
      expect(sky).toMatchObject({ at: now, scale: s.config.time.scale });
      expect(sky.moon).toBeCloseTo(moonPhase(now), 2);
      expect(sky.kind).toBe(kind);
    }
  });
});

describe("the report behind the sky", () => {
  const report = (id: string, hour: number) => {
    const now = T0 + hour * HOUR, s = new AreaState(getArea(id)!, withConfig());
    initArea(s, now);
    s.weather = { condition: "rain", tempC: 9, windKph: 10, source: "open-meteo", fetchedAt: 0 };
    const p = newPlayer(s, "Ana", now); login(s, p.id, now);
    return handle(s, p.id, "weather", { now, realNow: now }).messages.filter((m) => m.to !== "room").map((m) => m.text).join("\n");
  };
  it("says what time of day it is, once, and not where the weather comes from", () => {
    const id = "camp_square";
    for (const hour of [2, 6.5, 9, 14, 18.25]) {
      const said = report(id, hour), light = dayCycle(T0 + hour * HOUR, wildHere(getArea(id)!, ZONES), id).text.replace(/^It's (?:night|morning|afternoon|past noon)\b[^.]*\.\s*/, "");
      expect(said.startsWith(`It's ${roughTime(T0 + hour * HOUR)}.`)).toBe(true);
      expect(said).toContain(light);
      expect(said).not.toMatch(/source:|Open-Meteo|checked/i);
    }
    expect(report("camp_bunker", 18.25)).toMatch(/^It's early evening\.\n/);
  });
});

describe("your menu", () => {
  it("has friends, a new username and logging out, and nothing left behind in the bar", () => {
    for (const id of ["friends", "rename", "logout"]) expect(page).toContain(`data-id="${id}"`);
    expect(page).not.toContain('id="changeName"');
    expect(page.match(/ id="logout"/g)).toHaveLength(1);
  });
});
