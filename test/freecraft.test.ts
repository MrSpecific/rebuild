import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { freeCraft, parseFreeCraft } from "../src/engine/freecraft";
import { plainName } from "../src/engine/item-names";
import { applyGmEffects } from "../src/engine/gm";
import { GM_SCHEMA } from "../src/engine/gm-prompt";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 12 * HOUR;
function setup(gm = true) {
  const s = new AreaState(getArea("fields")!, withConfig({ gm: { enabled: gm } } as never), mulberry32(7));
  s.zones = ZONES;
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const ana = newPlayer(s, "Ana", T0);
  login(s, ana.id, T0);
  for (const e of s.contents(ana.id)) s.remove(e.id);
  const run = (line: string) => {
    const o = handle(s, ana.id, line, { now: T0, realNow: T0 });
    return { text: plain(o.messages.filter((m) => m.to === "room" || m.to.includes(ana.id)).map((m) => m.text).join("\n")), host: o.host };
  };
  return { s, ana, run };
}
const made = (s: AreaState, ana: Entity) => s.contents(ana.id).find((e) => e.template === "crafted_thing");

describe("freeform crafting: the engine", () => {
  it("makes an animal hide blanket from two hides, with warmth", () => {
    const { s, ana, run } = setup(false);
    s.give(ana, "hide", T0, 2);
    const r = run("craft animal hide blanket");
    expect(r.text).toMatch(/You make a hide blanket from 2 animal hide/);
    const b = made(s, ana)!;
    expect(b.attrs?.warmth).toBe(2);
    expect(s.countOf(ana.id, "hide")).toBe(0);
    expect(r.text).toMatch(/called <name>/);
  });

  it("says what's missing, without using anything up", () => {
    const { s, ana, run } = setup(false);
    s.give(ana, "hide", T0, 1);
    expect(run("craft quilt").text).toMatch(/To make a quilt you need: 2 of animal hide, torn rag, plastic tarp/);
    expect(s.countOf(ana.id, "hide")).toBe(1);
    s.give(ana, "plank", T0);
    s.give(ana, "bone", T0);
    expect(run("craft bone javelin").text).toMatch(/something to tie or stitch with/);
  });

  it("takes a name, and studs make a club hit harder", () => {
    const { s, ana, run } = setup(false);
    s.give(ana, "plank", T0);
    s.give(ana, "nails", T0);
    run("craft nail-studded club called Persuader");
    const club = made(s, ana)!;
    expect(club.name).toBe("Persuader");
    expect(club.weapon).toMatchObject({ damage: "1d8", styles: ["bash"] });
    expect(club.keywords).toContain("club");
    expect(parseFreeCraft("bone charm named 'Lucky'")).toEqual({ desc: "bone charm", name: "Lucky" });
  });

  it("leaves unknown things to the recipe list", () => {
    const { s, ana } = setup(false);
    expect(freeCraft(s, ana, "spaceship", T0)).toBeUndefined();
  });

  it("asks the game master to name it, quietly, when it's on", () => {
    const { s, ana, run } = setup(true);
    s.give(ana, "hide", T0, 2);
    const r = run("craft hide blanket");
    const req = r.host.find((h) => h.type === "gm") as { text: string; beat?: boolean };
    expect(req.beat).toBe(true);
    expect(req.text).toMatch(/^\(crafting\)/);
    expect(made(s, ana)!.attrs?.gm_tunable).toBe(ana.id);
  });
});

describe("freeform crafting: the game master's touch", () => {
  function blanket() {
    const ctx = setup(true);
    ctx.s.give(ctx.ana, "hide", T0, 2);
    ctx.run("craft animal hide blanket");
    return { ...ctx, item: made(ctx.s, ctx.ana)! };
  }

  it("names, describes and tunes within the ranges, once", () => {
    const { s, ana, item } = blanket();
    const r = applyGmEffects(s, ana, "(crafting)", [{ type: "tune_item", item: item.id, name: "Grandma's Quilt", desc: "Two elk hides, fur in, stitched with fishing line.", steps: { warmth: 1, weight: 1 } }], T0, { quiet: true });
    expect(r.applied).toEqual(["tune_item"]);
    expect(item.name).toBe("Grandma's Quilt");
    expect(item.desc).toMatch(/elk hides/);
    expect(item.attrs?.warmth).toBe(3);
    expect(plainName(item)).toMatch(/blanket/);
    expect(s.find("quilt", s.contents(ana.id))).toBe(item);
    const again = applyGmEffects(s, ana, "x", [{ type: "tune_item", item: item.id, name: "x", desc: "y" }], T0);
    expect(again.refused[0]!.why).toMatch(/just made/);
  });

  it("allows only a small net improvement", () => {
    const ctx = setup(true);
    ctx.s.give(ctx.ana, "plank", T0);
    ctx.run("craft cudgel");
    const club = made(ctx.s, ctx.ana)!;
    applyGmEffects(ctx.s, ctx.ana, "x", [{ type: "tune_item", item: club.id, name: "a mean club", desc: "Mean.", steps: { damage: 1, accuracy: 1, weight: -1 } }], T0);
    const ups = (club.weapon!.damage === "1d8" ? 1 : 0) + (club.weapon!.accuracy === 1 ? 1 : 0) + ((club.item!.weight ?? 2) < 2 ? 1 : 0);
    expect(ups).toBe(1);
    expect(club.name).toBe("a mean club");
  });

  it("can't touch other things", () => {
    const { s, ana } = setup(true);
    const knife = s.give(ana, "knife", T0);
    const r = applyGmEffects(s, ana, "x", [{ type: "tune_item", item: knife.id, name: "Excalibur", desc: "x", steps: { damage: 1 } }], T0);
    expect(r.refused[0]!.why).toMatch(/just made/);
    expect(knife.name).not.toBe("Excalibur");
    expect(JSON.stringify(GM_SCHEMA)).toContain("\"tune_item\"");
  });
});
