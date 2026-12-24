import { describe, expect, it } from "vitest";
import { playtest } from "../scripts/playtest";

describe("scripted playtest", () => {
  it("every area answers everyday commands without silence, confusion or junk", () => {
    expect(playtest()).toEqual([]);
  }, 180_000); // hundreds of street corners: a few seconds per hundred rooms
});
