import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser module
import { notesFor } from "../public/target-menu.js";
import { beat, plain, t, type Beat } from "../src/engine/markup";

const page = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

describe("the fight on screen", () => {
  it("the page never shows the tag that says whose blow it was", () => {
    expect(plain(`You stab Cinder: ${t("good", "3 damage")}.${beat("hit")}`)).toBe("You stab Cinder: 3 damage.");
    expect(page).toContain('m[1] === "beat"');
    for (const kind of ["hit", "hurt", "down", "warn"] satisfies Beat[]) expect(page).toContain(`main .beat.b-${kind}`);
  });
  it("says only what's worth knowing about somebody", () => {
    expect(notesFor({ health: "unhurt", after: "you" })).toEqual(["after you"]);
    expect(notesFor({ health: "badly hurt", leader: true, cover: "a rusted car", held: "you", after: "the dog" })).toEqual(["leader", "badly hurt", "behind a rusted car", "in your grip", "going for the dog"]);
  });
});
