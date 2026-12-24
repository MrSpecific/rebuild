import { beforeAll, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { DEALS, dealsWith, makeDeal, templateFromWords } from "../src/engine/deals";
import { handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { applyGmEffects, gmContext } from "../src/engine/gm";
import { plain } from "../src/engine/markup";
import { commonName } from "../src/engine/naming";
import { opinionOf } from "../src/engine/relationships";
import { deedsOf } from "../src/engine/reputation";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

beforeAll(() => setWorldLookup(getArea));

const T0 = 1_000 * HOUR + 12 * HOUR;
function setup(tpl = "survivor") {
  const s = new AreaState(getArea("fields")!, withConfig({ minds: { enabled: false } } as never), mulberry32(7));
  s.zones = ZONES;
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const ana = newPlayer(s, "Ana", T0);
  login(s, ana.id, T0);
  const npc = s.spawn(tpl, { area: s.area.id }, T0);
  const run = (line: string, now = T0) => plain(handle(s, ana.id, line, { now, realNow: now }).messages.filter((m) => m.to === "room" || m.to.includes(ana.id)).map((m) => m.text).join("\n"));
  return { s, ana, npc, run };
}
const said = (o: { messages: { text: string }[] }) => plain(o.messages.map((m) => m.text).join("\n"));

describe("deals: promises in plain speech", () => {
  it("names items loosely", () => {
    expect(templateFromWords("firewood")).toBe("firewood");
    expect(templateFromWords("bandages")).toBe("bandage");
    expect(templateFromWords("unicorns")).toBeUndefined();
  });

  it("holds you to 'I'll bring you two firewood tomorrow', and thanks you when you do", () => {
    const { s, ana, npc, run } = setup();
    const reply = run("say I'll bring you two firewood tomorrow");
    expect(reply).toMatch(/2 firewood, by tomorrow\. I'll hold you to that/);
    expect(dealsWith(npc, ana)).toMatchObject([{ kind: "promise", template: "firewood", qty: 2 }]);
    const before = opinionOf(npc, ana, T0);
    s.give(ana, "firewood", T0);
    expect(run(`give firewood to ${npc.keywords[0]}`, T0 + HOUR)).toMatch(/1 of 2/);
    s.give(ana, "firewood", T0);
    expect(run(`give firewood to ${npc.keywords[0]}`, T0 + 2 * HOUR)).toMatch(/You came through/);
    expect(dealsWith(npc, ana)).toEqual([]);
    expect(opinionOf(npc, ana, T0 + 2 * HOUR)).toBeGreaterThan(before);
    expect(deedsOf(ana).map((d) => d.text)).toContain(`kept their word to ${commonName(npc)}`);
  });

  it("reminds you near the deadline and holds a grudge when you miss it", () => {
    const { s, ana, npc } = setup();
    makeDeal(s, npc, ana, { kind: "promise", template: "firewood", qty: 1, hours: 24 }, T0);
    expect(said(tick(s, T0 + HOUR))).not.toMatch(/counting on you/);
    expect(said(tick(s, T0 + 14 * HOUR))).toMatch(/Still counting on you for an armful of firewood/);
    expect(said(tick(s, T0 + 15 * HOUR))).not.toMatch(/counting on you/);
    const before = opinionOf(npc, ana, T0 + 24 * HOUR);
    expect(said(tick(s, T0 + 25 * HOUR))).toMatch(/won't forget that you didn't/);
    expect(opinionOf(npc, ana, T0 + 25 * HOUR)).toBeLessThan(before);
    expect(deedsOf(ana).some((d) => d.kind === "word" && d.delta < 0)).toBe(true);
    expect(dealsWith(npc, ana)).toEqual([]);
  });

  it("limits open deals and refuses nonsense", () => {
    const { s, ana, npc } = setup();
    expect(makeDeal(s, npc, ana, { kind: "promise", template: "dragon_egg" }, T0)).toMatch(/no such item/);
    expect(makeDeal(s, npc, ana, { kind: "debt" }, T0)).toMatch(/needs an item/);
    makeDeal(s, npc, ana, { kind: "promise", template: "firewood" }, T0);
    expect(makeDeal(s, npc, ana, { kind: "promise", template: "firewood" }, T0)).toBe("already agreed");
    makeDeal(s, npc, ana, { kind: "promise", template: "rope" }, T0);
    makeDeal(s, npc, ana, { kind: "favour", text: "helped me" }, T0);
    expect(makeDeal(s, npc, ana, { kind: "promise", template: "bandage" }, T0)).toMatch(/too many/);
  });
});

describe("deals: loans and favours", () => {
  it("a friendly trader lends money and wants it back with interest", () => {
    const { s, ana, npc, run } = setup("scavenger");
    expect(run("ask scavenger about a loan")).toMatch(/don't know you well enough/);
    npc.npc!.baseOpinion = 30;
    if (npc.npc!.mind?.relationships) delete npc.npc!.mind.relationships[ana.id];
    const r = run("ask scavenger about a loan");
    expect(r).toMatch(/back within two days/);
    const debt = dealsWith(npc, ana)[0]!;
    expect(debt).toMatchObject({ kind: "debt", qty: Math.round(DEALS.loan * 1.2) });
    expect(run("ask scavenger about a loan")).toMatch(/Pay back what you owe/);
    expect(run("ask scavenger about deals")).toMatch(/you owe me/);
  });

  it("an unpaid debt to a raider means they come to collect", () => {
    const { s, ana, npc } = setup("raider");
    makeDeal(s, npc, ana, { kind: "debt", template: "scrap", qty: 10, hours: 2 }, T0);
    delete npc.attrs?.target;
    expect(said(tick(s, T0 + 3 * HOUR))).toMatch(/here to collect/);
    expect(npc.attrs?.target).toBe(ana.id);
  });

  it("feeding someone hungry earns a favour they repay later", () => {
    const { s, ana, npc, run } = setup();
    npc.npc!.mind = { mood: 0, fear: 0, hunger: 80, boredom: 0 };
    s.rng = mulberry32(1);
    const food = s.give(ana, "canned_food", T0);
    let tries = 0;
    while (!dealsWith(npc, ana).length && tries++ < 20) {
      const f = s.contents(ana.id).find((e) => e.template === "canned_food") ?? s.give(ana, "canned_food", T0);
      run(`give ${f.keywords[0]} to ${npc.keywords[0]}`, T0 + tries * 40 * MINUTE);
    }
    expect(food).toBeDefined();
    expect(dealsWith(npc, ana)[0]).toMatchObject({ kind: "favour", text: "fed me when I was starving" });
    s.give(npc, "bandage", T0);
    const later = said(tick(s, T0 + 20 * HOUR));
    expect(later).toMatch(/I owe you for that time you fed me/);
    expect(s.contents(ana.id).some((e) => e.template === "bandage")).toBe(true);
  });
});

describe("deals: game master", () => {
  it("can record a deal and sees what's open", () => {
    const { s, ana, npc } = setup();
    const r = applyGmEffects(s, ana, "promise to fix the radio", [{ type: "deal", npc: npc.id, kind: "promise", text: "bring me a radio battery", item: "rope", qty: 1, hours: 12 }], T0);
    expect(r.applied).toEqual(["deal"]);
    const ctx = gmContext(s, ana, "x", [], T0);
    expect(ctx.context.entities.find((e) => e.id === npc.id)!.mind!.deals_with_actor).toEqual(["actor promised to bring me a radio battery, due in 12h"]);
    expect(applyGmEffects(s, ana, "x", [{ type: "deal", npc: "nobody", kind: "favour", text: "x" }], T0).refused[0]!.why).toMatch(/no such person/);
  });
});
