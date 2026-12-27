import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS module served to the browser
import { applySuggestion, complete, suggestionFrom } from "../public/complete.js";

describe("tab completion", () => {
  it("reads the game's suggestion and fills it in, keeping the target", () => {
    expect(suggestionFrom("I don't know 'stbb'. Did you mean 'stab'? (Type 'help' for all commands.)")).toBe("stab");
    expect(suggestionFrom("I don't know 'stbb'. Did you mean '⟦cmd|stab old tom's dog⟧'?")).toBe("stab");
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

  it("does not fall back to unrelated names after a command with filtered targets", () => {
    const verbs = { wear: "wearable", equip: "equippable", "put on": "wearable" };
    const words = ["beans", "jacket", "raider"];
    for (const input of ["wear ", "wear be", "equip ra", "put on be", "Wear jacket", "  wear be", "wear\tbe", "  put   on\tbe"]) {
      expect(complete(input, null, ["wear"], words, verbs)).toBeNull();
    }
    const stale = complete("look b", null, [], words)!;
    expect(complete("wear be", stale.cycle, ["wear"], words, verbs)).toBeNull();
    expect(complete("we", null, ["wear"], words, verbs)!.value).toBe("wear ");
  });
});

describe("target picker", () => {
  // @ts-expect-error plain JS module
  const load = () => import("../public/complete.js");
  const verbs = { "talk to": "people", talk: "people", take: "here", attack: "foes", stab: "foes", go: "exits" };
  const targets = {
    people: [{ label: "Wren, a gaunt survivor", fill: "wren" }, { label: "The ferryman", fill: "ferryman" }],
    here: [{ label: "a torn rag", fill: "torn rag" }, { label: "a torn rag (#2)", fill: "second torn rag" }],
    foes: [{ label: "A tall, scarred raider", fill: "tall scarred raider" }],
    exits: [{ label: "north (The Old Bridge)", fill: "north" }],
  };

  it("lists who you can talk to after 'talk to ', filtered as you type", async () => {
    const { pickerFor } = await load();
    const p = pickerFor("Talk to ", verbs, targets)!;
    expect(p.prefix).toBe("Talk to ");
    expect(p.options.map((o: { fill: string }) => o.fill)).toEqual(["wren", "ferryman"]);
    expect(pickerFor("talk to fer", verbs, targets)!.options).toHaveLength(1);
    expect(pickerFor("talk to ferryman", verbs, targets)).toBeNull();
  });

  it("works for every verb with a target kind, and stays out of the way otherwise", async () => {
    const { pickerFor } = await load();
    expect(pickerFor("take ", verbs, targets)!.options).toHaveLength(2);
    expect(pickerFor("stab ", verbs, targets)!.options[0].fill).toBe("tall scarred raider");
    expect(pickerFor("go old", verbs, targets)!.options[0].fill).toBe("north");
    expect(pickerFor("say hello", verbs, targets)).toBeNull();
    expect(pickerFor("take", verbs, targets)).toBeNull();
  });

  it("preserves whitespace and longest phrases, and accepts articles while filtering targets", async () => {
    const { pickerFor } = await load();
    const p = pickerFor("  Talk\t to  the fer", verbs, targets)!;
    expect(p.prefix).toBe("  Talk\t to  ");
    expect(p.options.map((o: { fill: string }) => o.fill)).toEqual(["ferryman"]);
    expect(pickerFor("  ta", verbs, targets, ["take", "talk"])?.prefix).toBe("  ");
    const staged = { give: "gifts" }, choices = { ...targets, gifts: [{ label: "Beans", fill: "beans to ", then: "people" }] };
    for (const line of ["give beans  to\tfer", " give the beans  to\tfer"]) {
      const next = pickerFor(line, staged, choices)!;
      expect(next.prefix).toBe(line.slice(0, -3)); expect(next.options).toEqual([targets.people[1]]);
    }
  });
});
