import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

describe("where the text is scrolled to", () => {
  it("only ever scrolls through follow(), which stops at the top of what's unread", () => {
    expect(page).not.toContain("out.scrollTop = out.scrollHeight");
    expect(page.match(/out\.scrollTop = /g)).toHaveLength(1);
    expect(page).toContain("Math.min(end, topOf(from))");
  });
  it("has somewhere to say there's more, or a blow, out of sight", () => {
    expect(page).toContain('id="moreBelow"');
    expect(page).toContain("b-(?:hurt|dodge|warn)");
  });
});
