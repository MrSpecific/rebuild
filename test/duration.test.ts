import { expect, it } from "vitest";
import { durationWords } from "../src/engine/duration";

it.each([
  [0, "less than a minute"], [0.2, "1 minute"], [60, "1 hour"], [90, "1 hour and 30 minutes"],
  [1200, "20 hours"], [1440, "1 day"], [1501, "1 day, 1 hour and 1 minute"], [2880, "2 days"],
])("describes %s minutes naturally", (minutes, expected) => {
  expect(durationWords(minutes as number)).toBe(expected);
});
