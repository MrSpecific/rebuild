import { describe, expect, it } from "vitest";
import { playtest } from "../scripts/playtest";

describe("scripted playtest", () => {
  it("every area answers everyday commands without silence, confusion or junk", () => {
    expect(playtest()).toEqual([]);
  });
});
