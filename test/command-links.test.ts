import { expect, it } from "vitest";
import { ansi, around, commandLink, plain, segments } from "../src/engine/markup";

it("preserves an exact command through nested styling without displaying its payload", () => {
  const command = "drink #bottle|with%odd⟦characters⟧";
  const text = around("warn", `You can ${commandLink(command, "drink a bottle of clean water")}.`);
  expect(plain(text)).toBe("You can drink a bottle of clean water.");
  expect(segments(text)).toContainEqual({ kind: "cmd", text: "drink a bottle of clean water" });
  expect(ansi(text)).not.toContain("bottle|with");
  expect(decodeURIComponent(/⟦cmd#([^|]+)\|/.exec(text)![1]!)).toBe(command);
});
