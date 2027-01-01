import { expect, it } from "vitest";
import { CAPABILITIES, can, capsOf, type Capability } from "../src/engine/capabilities";
import { TEMPLATES } from "../src/engine/content";
import type { Entity } from "../src/engine/types";

it("recognizes component and custom-tag capabilities on every kind of item", () => {
  for (const [id, template] of Object.entries(TEMPLATES).filter(([, t]) => t.kind === "item")) {
    // No template fallback: exercise the fast component path for custom/changed items too.
    const e = { ...structuredClone(template), id, loc: { area: "yard" } } as Entity;
    const caps = capsOf(e);
    for (const cap of Object.keys(CAPABILITIES) as Capability[]) {
      const expected = cap === "light" && e.lamp ? e.lamp.on && e.lamp.charge > 0
        : cap === "ignite" && e.attrs?.refillWith && Number(e.attrs.worn ?? 0) >= (e.durability ?? Infinity) ? false
        : caps.has(cap);
      expect(can(e, cap), `${id}: ${cap}`).toBe(expected);
    }
  }
});

it("immediately notices fuel, charge, lit state, and custom capability changes", () => {
  const e = { id: "tool", name: "a tool", kind: "item", keywords: ["tool"], loc: { area: "yard" }, attrs: {} } as Entity;
  expect(can(e, "ignite")).toBe(false);
  e.attrs!.lit = true;
  expect(can(e, "ignite")).toBe(true);
  expect(can(e, "light")).toBe(true);
  delete e.attrs!.lit;
  expect(can(e, "light")).toBe(false);
  e.attrs!.tags = ["dig:3"];
  expect(can(e, "dig")).toBe(true);
  e.attrs!.tags = [];
  expect(can(e, "dig")).toBe(false);
  e.template = "flashlight";
  e.lamp = { on: true, charge: 1, hours: 8, refill: "battery" };
  e.lamp.on = true; e.lamp.charge = 1;
  expect(can(e, "light")).toBe(true);
  e.lamp.charge = 0;
  expect(can(e, "light")).toBe(false);
  e.attrs!.tags = ["ignite"]; e.attrs!.refillWith = "lighter_fluid"; e.durability = 10; e.attrs!.worn = 10;
  expect(can(e, "ignite")).toBe(false);
  e.attrs!.worn = 0;
  expect(can(e, "ignite")).toBe(true);
});
