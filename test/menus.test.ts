import { expect, it } from "vitest";
import { plain } from "../src/engine/markup";
import { pickFromMenu, showMenu } from "../src/engine/menus";
import type { Entity } from "../src/engine/types";

it("keeps headings out of numbered choices and preserves the nine-option limit", () => {
  const me = { attrs: {} } as Entity;
  const text = plain(showMenu(me, {
    title: "Modify the rifle",
    options: Array.from({ length: 10 }, (_, i) => ({
      group: i < 4 ? "Add" : i < 8 ? "Remove" : "Pages",
      label: `Choice ${i + 1}`, cmd: `command ${i + 1}`,
    })),
  }));
  expect(text.match(/^Add:$/gm)).toHaveLength(1);
  expect(text).toContain("Remove:\n  5) Choice 5");
  expect(text).toContain("Pages:\n  9) Choice 9");
  expect(text).not.toContain("Choice 10");
  expect(pickFromMenu(me, 9)).toBe("command 9");
  expect(pickFromMenu(me, 1)).toBeUndefined();
});
