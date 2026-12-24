import { describe, expect, it } from "vitest";
import { playtest } from "../scripts/playtest";

// In parts with a pause before each: a minute without one, and the runner thinks this file has died.
const PARTS = 6;

describe("scripted playtest", () => {
  it.each([...Array(PARTS).keys()])("every area answers everyday commands without silence, confusion or junk (part %i)", async (part) => {
    await new Promise((done) => setTimeout(done, 5));
    expect(playtest(part, PARTS)).toEqual([]);
  }, 60_000);
});
