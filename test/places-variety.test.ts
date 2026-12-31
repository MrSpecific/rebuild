import { describe, expect, it } from "vitest";
import "../src/engine/commands";
import { firstSentence } from "../src/engine/arrival";
import { HAS, LINES } from "../src/engine/scenes";
import { SIGHTS } from "../src/world/sights";
import { allAreas } from "../src/world/world";

/** Everywhere that was written by hand, which is everywhere but Portland's street grid. */
const places = allAreas().filter((a) => !a.id.startsWith("pdx_"));

describe("places beyond Portland", () => {
  it("no two share a description, or the sentence people meet first", () => {
    for (const read of [(d: string) => d, firstSentence]) {
      const seen = new Map<string, string>();
      for (const a of places) {
        expect(seen.get(read(a.desc)), a.id).toBeUndefined();
        seen.set(read(a.desc), a.id);
      }
    }
  });

  it("few towns open like an entry in an atlas", () => {
    const atlas = places.filter((a) => /^(?:An?|The) (?:[\w-]+,? ){0,3}(?:town|village|city) /.test(a.desc)).map((a) => `${a.id}: ${firstSentence(a.desc).slice(0, 50)}`);
    expect(atlas.length, atlas.join("\n")).toBeLessThanOrEqual(12);
  });

  it("most places out of doors have something of their own that changes with the hour and the weather", () => {
    const out = places.filter((a) => a.outdoor);
    const own = Object.entries(HAS).filter(([k]) => !["any", "sky", "corridor"].includes(k)).map(([, r]) => r);
    const none = out.filter((a) => !SIGHTS[a.id] && !own.some((r) => r.test(`${a.name}. ${a.desc}`)));
    expect(none.length / out.length).toBeLessThan(0.05);
  });

  it("every kind of country has a line for rain or wind, for the dark or the evening, and for ordinary days", () => {
    const kinds = ["surf", "sand", "boats", "creek", "fields", "orchard", "sage", "cliffs", "highway", "conifers"] as const;
    for (const k of kinds) {
      const when = LINES.filter((l) => l.has === k).map((l) => l.when).join(" ; ");
      expect(when, k).toMatch(/hard|wet|windy|rain/);
      expect(when, k).toMatch(/dark|dusk|night/);
      expect(when, k).toMatch(/day|dawn|still/);
    }
  });

  it("no line is written twice", () => {
    expect(new Set(LINES.map((l) => l.text)).size).toBe(LINES.length);
  });

  it("every sight belongs to a place that exists, uses words the game knows, and is said in one place only", () => {
    const ids = new Set(allAreas().map((a) => a.id));
    const words = (when: string) => when.split(/[ |]/).map((w) => w.replace("!", ""));
    const known = new Set([...LINES.flatMap((l) => words(l.when)), "parched", "cloudy"]);
    const seen = new Set(LINES.map((l) => l.text));
    for (const [id, lines] of Object.entries(SIGHTS)) {
      expect(ids.has(id), id).toBe(true);
      // Enough that something fits in most weather, by day and after dark.
      expect(lines.length, id).toBeGreaterThanOrEqual(3);
      for (const [when, text] of lines) {
        for (const w of words(when)) expect(known.has(w), `${id}: ${when}`).toBe(true);
        expect(seen.has(text), text).toBe(false);
        seen.add(text);
      }
    }
  });
});
