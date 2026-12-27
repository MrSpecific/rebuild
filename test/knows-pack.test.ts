import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { applyGmEffects, gmContext } from "../src/engine/gm";
import { gearHolding } from "../src/engine/carry";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { sellable } from "../src/engine/commands";
import { drawMs, weaponChoices } from "../src/engine/switching";
import type { Entity } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_008 * HOUR + 12 * HOUR;
function start(): { s: AreaState; a: Entity } {
  const s = new AreaState(getArea("camp_bunker")!, withConfig(), mulberry32(5));
  s.zones = ZONES;
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc" || !e.fixed) s.remove(e.id);
  const a = newPlayer(s, "Ana", T0);
  login(s, a.id, T0);
  for (const e of s.contents(a.id)) s.remove(e.id);
  a.equipment = {};
  return { s, a };
}
const run = (s: AreaState, p: Entity, line: string) =>
  handle(s, p.id, line, { now: T0, realNow: T0 }).messages.filter((m) => (m.to === "room" ? !m.except?.includes(p.id) : m.to.includes(p.id))).map((m) => plain(m.text)).join("\n");

/** Where the makings might be: every one of these is still "what they have". */
const PLACES: Record<string, (s: AreaState, a: Entity) => Entity> = {
  "a worn bag": (s, a) => { const b = s.give(a, "backpack", T0); a.equipment = { ...a.equipment, gear: { back: b.id } }; return b; },
  "a bag they carry but don't wear": (s, a) => s.give(a, "backpack", T0),
  "a bag inside a worn bag": (s, a) => s.give(PLACES["a worn bag"]!(s, a), "belt_pouch", T0),
  "a closed bag": (s, a) => { const b = s.give(a, "backpack", T0); b.container!.closed = true; return b; },
};

describe("things in bags count as things you have", () => {
  for (const [where, bagOf] of Object.entries(PLACES)) {
    it(`crafts by recipe and freeform from ${where}, and uses the things up`, () => {
      const { s, a } = start(), bag = bagOf(s, a);
      s.give(bag, "rag", T0); s.give(bag, "rag", T0);
      expect(s.countOf(a.id, "rag")).toBe(2);
      expect(run(s, a, "craft bandage")).toContain("You make");
      expect(s.countOf(a.id, "rag")).toBeLessThan(2);
      s.give(bag, "hide", T0); s.give(bag, "hide", T0); s.give(bag, "knife", T0); s.give(bag, "rope", T0);
      expect(run(s, a, "craft animal hide blanket")).toContain("You make");
      expect(s.countOf(a.id, "hide")).toBe(0);
    });

    it(`tells the game master about ${where}, and lets it use what's there`, () => {
      const { s, a } = start(), bag = bagOf(s, a);
      const rope = s.give(bag, "rope", T0);
      const seen = gmContext(s, a, "lash the rope to the beam", [], T0).context.actor.carried;
      expect(seen.find((x) => x.id === rope.id)).toMatchObject({ name: rope.name, in: bag.name });
      const done = applyGmEffects(s, a, "lash the rope", [{ type: "destroy_item", item: rope.id }] as never, T0);
      expect(done.refused).toEqual([]);
      expect(s.countOf(a.id, "rope")).toBe(0);
    });

    it(`draws a weapon out of ${where}`, () => {
      const { s, a } = start(), bag = bagOf(s, a);
      const knife = s.give(bag, "knife", T0);
      expect(gearHolding(s, a, knife)?.id).toBe(bag.id);
      expect(run(s, a, "wield knife")).toContain("You wield");
      expect(knife.loc.in).toBe(a.id);
      expect(a.equipment?.weapon).toBe(knife.id);
    });
  }

  it("money and rounds count wherever they're kept", () => {
    const { s, a } = start(), bag = s.give(a, "backpack", T0);
    s.give(bag, "dollars", T0, 12);
    s.give(a, "dollars", T0, 3);
    expect(s.countOf(a.id, "dollars")).toBe(15);
    expect(s.consume(a.id, "dollars", 14)).toBe(true);
    expect(s.countOf(a.id, "dollars")).toBe(1);
  });

  it("trading, looking things up and the weapon menu see into a bag that isn't worn", () => {
    const { s, a } = start(), bag = s.give(a, "backpack", T0);
    const rope = s.give(bag, "rope", T0), gun = s.give(bag, "pistol", T0);
    s.give(bag, "ammo_9mm", T0, 6);
    expect(sellable(s, a)).toContain(rope);
    expect(run(s, a, "inventory rope")).toContain("(in a canvas backpack)");
    expect(weaponChoices(s, a, T0).find((w) => w.id === gun.id)).toMatchObject({ ammo: expect.stringMatching(/^6\//) });
  });

  it("uses a spare from a bag before the one in your hand", () => {
    const { s, a } = start(), held = s.give(a, "knife", T0), bag = s.give(a, "backpack", T0), spare = s.give(bag, "knife", T0);
    a.equipment = { weapon: held.id };
    s.consume(a.id, "knife", 1);
    expect(s.get(spare.id)).toBeUndefined();
    expect(a.equipment.weapon).toBe(held.id);
  });

  it("a light or radio packed in a bag you aren't wearing is yours, but does nothing in there", () => {
    const { s, a } = start(), bag = s.give(a, "backpack", T0), radio = s.give(bag, "frs_radio", T0);
    expect(s.held(a.id)).toContain(radio);
    expect(s.outOrWorn(a.id)).not.toContain(radio);
    a.equipment = { gear: { back: bag.id } };
    expect(s.outOrWorn(a.id)).toContain(radio);
  });

  it("a body you're hauling isn't a bag", () => {
    const { s, a } = start();
    s.add({ id: "corpse:x", kind: "item", name: "a body", keywords: ["body"], desc: "", loc: { in: a.id }, updatedAt: T0, item: { weight: 30, value: 0 }, container: { capacity: 100 } } as Entity);
    s.give(s.get("corpse:x")!, "knife", T0);
    expect(s.countOf(a.id, "knife")).toBe(0);
  });

  it("a quick holster is only quick while it's worn", () => {
    const { s, a } = start(), holster = s.give(a, "holster", T0), gun = s.give(holster, "pistol", T0);
    const loose = drawMs(s, a, gun, holster);
    a.equipment = { gear: { hip: holster.id } };
    expect(drawMs(s, a, gun, holster)).toBeLessThan(loose);
  });

  it("dropping everything leaves a bag packed", () => {
    const { s, a } = start(), bag = s.give(a, "backpack", T0), rope = s.give(bag, "rope", T0), knife = s.give(a, "knife", T0);
    run(s, a, "drop all");
    expect(bag.loc.area).toBe(s.area.id);
    expect(knife.loc.area).toBe(s.area.id);
    expect(rope.loc.in).toBe(bag.id);
  });
});

describe("what the game master is told of a full pack", () => {
  it("marks what's in hand and worn", () => {
    const { s, a } = start(), knife = s.give(a, "knife", T0), bag = s.give(a, "backpack", T0);
    a.equipment = { weapon: knife.id, gear: { back: bag.id } };
    const { carried } = gmContext(s, a, "sniff", [], T0).context.actor;
    expect(carried.find((x) => x.id === knife.id)?.use).toBe("in hand");
    expect(carried.find((x) => x.id === bag.id)?.use).toBe("worn");
  });

  it("puts what they mentioned first when there's too much to list, and names the rest", () => {
    const { s, a } = start(), bag = s.give(a, "backpack", T0);
    for (let i = 0; i < 70; i++) s.give(a, "rag", T0);
    const rope = s.give(bag, "rope", T0);
    const { carried, also_carried } = gmContext(s, a, "swing across on the rope", [], T0).context.actor;
    expect(carried.length).toBe(60);
    expect(carried.some((x) => x.id === rope.id)).toBe(true);
    expect(also_carried).toMatch(/rag.* x\d+/);
  });
});
