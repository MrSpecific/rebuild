import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { maxDurability } from "../src/engine/interact";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR;
function setup() {
  // Keep weapon-wear checks independent of prey escaping through real exits.
  const s = new AreaState(getArea("fields")!, withConfig({ hunting: { preyBoltChance: 0 } }), mulberry32(2));
  s.zones = ZONES;
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const a = newPlayer(s, "Ana", T0);
  login(s, a.id, T0);
  let now = T0;
  const run = (line: string) => {
    now += 10_000;
    return handle(s, a.id, line, { now, realNow: now }).messages.filter((m) => m.to !== "room" && m.to.includes(a.id)).map((m) => plain(m.text)).join("\n");
  };
  return { s, a, run };
}
const worn = (e: Entity) => (e.attrs?.worn as number | undefined) ?? 0;

describe("makeshift weapons and wear", () => {
  it("anything heavy can be wielded as a makeshift weapon that breaks quickly", () => {
    const { s, a, run } = setup();
    const plank = s.give(a, "plank", T0);
    expect(run("wield plank")).toMatch(/makeshift weapon/);
    expect(a.equipment?.weapon).toBe(plank.id);
    expect(maxDurability(plank)).toBe(24);
    let broke = false;
    for (let i = 0; i < 60 && !broke; i++) {
      if (!s.here().some((e) => e.template === "rabbit")) s.spawn("rabbit", { area: s.area.id }, T0);
      broke = /breaks!/.test(run("attack rabbit"));
    }
    expect(broke).toBe(true);
    expect(s.get(plank.id)).toBeUndefined();
  });

  it("weapons wear with hits and repair patches them up; a workbench restores fully", () => {
    const { s, a, run } = setup();
    const knife = s.contents(a.id).find((e) => e.template === "knife")!;
    knife.attrs!.worn = 300;
    expect(run("look knife")).toMatch(/uses left/);
    expect(run("repair knife")).toMatch(/You need something to patch|repair/i);
    s.give(a, "duct_tape", T0);
    expect(run("repair knife")).toContain("You patch up");
    expect(worn(knife)).toBeLessThan(300);
    expect(worn(knife)).toBeGreaterThan(0);
    s.spawn("workbench", { area: s.area.id }, T0);
    run("repair knife");
    expect(worn(knife)).toBe(0);
  });
});
