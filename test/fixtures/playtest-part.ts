import { describe, expect, it } from "vitest";
import { playtest } from "../../scripts/playtest";

// Separate files let Vitest schedule the existing six partitions on isolated workers.
// Every area still runs every command; keep the five playtest-part-N files and part 0 together.
export const PLAYTEST_PARTS = 6;
export function playtestPart(part: number): void {
  describe("scripted playtest", () => {
    it(`every area answers everyday commands without silence, confusion or junk (part ${part})`, () => {
      expect(playtest(part, PLAYTEST_PARTS)).toEqual([]);
    }, 60_000);
  });
}
