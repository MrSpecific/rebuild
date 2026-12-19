import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS module served to the browser
import { applySuggestion, complete, suggestionFrom } from "../public/complete.js";

describe("tab completion", () => {
  it("reads the game's suggestion and fills it in, keeping the target", () => {
    expect(suggestionFrom("I don't know 'stbb'. Did you mean 'stab'? (Type 'help' for all commands.)")).toBe("stab");
    expect(suggestionFrom("You see nothing.")).toBeNull();
    expect(applySuggestion("stbb tall raider", "stab")).toBe("stab tall raider");
    expect(applySuggestion("lok", "look")).toBe("look");
  });

  it("completes commands first, then names, and cycles on repeated Tab", () => {
    const cmds = ["look", "loot", "stab", "stance"];
    const words = ["raider", "rabbit", "rope", "tall"];
    expect(complete("loo", null, cmds, words)!.value).toBe("look");
    const first = complete("stab ra", null, cmds, words)!;
    expect(first.value).toBe("stab rabbit");
    const second = complete(first.value, first.cycle, cmds, words)!;
    expect(second.value).toBe("stab raider");
    expect(complete(second.value, second.cycle, cmds, words)!.value).toBe("stab rabbit");
    expect(complete("stab ta", null, cmds, words)!.value).toBe("stab tall ");
    expect(complete("xyz", null, cmds, words)).toBeNull();
  });
});
