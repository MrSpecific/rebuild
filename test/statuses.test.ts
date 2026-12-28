import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { npcTurn } from "../src/engine/combat";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { pronounsOf } from "../src/engine/pronouns";
import { scripted, type Rng } from "../src/engine/rng";
import { advanceEntity } from "../src/engine/sim";
import { AreaState, Out } from "../src/engine/state";
import { addStatus, hasStatus, statusMod, statusView } from "../src/engine/statuses";
import type { Entity } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_008 * HOUR + 12 * HOUR;
function area(id: string, rng: Rng = scripted([10])) {
  const s = new AreaState(getArea(id)!, withConfig(), rng);
  s.zones = ZONES;
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  return s;
}
function player(s: AreaState, name = "Ana"): Entity {
  const p = newPlayer(s, name, T0);
  login(s, p.id, T0);
  return p;
}
const run = (s: AreaState, p: Entity, line: string, now = T0, real = now) =>
  handle(s, p.id, line, { now, realNow: real }).messages.filter((m) => m.to === "room" ? !m.except?.includes(p.id) : m.to.includes(p.id)).map((m) => plain(m.text)).join("\n");

describe("buffs, debuffs and statuses", () => {
  it("mods add up per stack, and stacking is capped", () => {
    const s = area("warehouse");
    const a = player(s);
    addStatus(s, a, "poisoned", T0);
    addStatus(s, a, "poisoned", T0);
    expect(a.statuses!.poisoned!.stacks).toBe(2);
    expect(statusMod(a, "attack", T0)).toBe(-2);
    for (let i = 0; i < 5; i++) addStatus(s, a, "poisoned", T0);
    expect(a.statuses!.poisoned!.stacks).toBe(3);
    addStatus(s, a, "encouraged", T0);
    expect(statusMod(a, "attack", T0)).toBe(-2);
    expect(statusMod(a, "defense", T0)).toBe(1);
  });

  it("knocked down: can't walk away until you stand", () => {
    const s = area("warehouse");
    const a = player(s);
    addStatus(s, a, "knocked_down", T0);
    const exit = s.area.exits[0]!.dir;
    expect(run(s, a, exit)).toContain("can't go anywhere while knocked down");
    expect(run(s, a, "flee")).toContain("can't run");
    expect(run(s, a, "get up")).toContain("back to your feet");
    expect(hasStatus(a, "knocked_down", T0)).toBe(false);
    expect(run(s, a, "stand")).toContain("already on your feet");
  });

  it("trip: a good roll puts them down, and an NPC spends its turn getting up", () => {
    const s = area("overpass", scripted([20]));
    const a = player(s);
    const r = s.spawn("raider", { area: s.area.id }, T0);
    expect(run(s, a, `trip ${r.keywords.includes("raider") ? "raider" : r.name}`)).toMatch(/sweep/);
    expect(hasStatus(r, "knocked_down", T0)).toBe(true);
    expect(r.attrs?.target).toBe(a.id);
    const o = npcTurn(s, r, T0, T0 + 60_000);
    expect(o.messages.map((m) => plain(m.text)).join("\n")).toContain(`back to ${pronounsOf(r).determiner} feet`);
    expect(hasStatus(r, "knocked_down", T0)).toBe(false);
  });

  it("trip: a bad roll leaves you off balance", () => {
    const s = area("overpass", scripted([1]));
    const a = player(s);
    s.spawn("raider", { area: s.area.id }, T0);
    expect(run(s, a, "trip raider")).toContain("steps out of the way");
    expect(hasStatus(a, "off_balance", T0)).toBe(true);
    expect(statusView(s, a, T0).map((c) => c.name)).toContain("off balance");
  });

  it("poison wears you down over time but never kills, then wears off", () => {
    const s = area("warehouse");
    const a = player(s);
    a.stats!.hp = 3;
    addStatus(s, a, "poisoned", T0, undefined, { minutes: 600 });
    const out = new Out();
    a.updatedAt = T0;
    advanceEntity(s, a, T0 + 5 * HOUR, out);
    expect(a.stats!.hp).toBeGreaterThanOrEqual(1);
    expect(a.stats!.hp).toBeLessThan(3);
    advanceEntity(s, a, T0 + 11 * HOUR, out);
    expect(hasStatus(a, "poisoned", T0 + 11 * HOUR)).toBe(false);
    expect(out.messages.map((m) => m.text).join("\n")).toContain("worked its way out");
  });

  it("herbs cure poison and sickness", () => {
    const s = area("warehouse");
    const a = player(s);
    addStatus(s, a, "poisoned", T0);
    addStatus(s, a, "sick", T0);
    s.spawn("medicinal_herbs", { in: a.id }, T0);
    expect(run(s, a, "eat yarrow")).toContain("Bitter, but it helps");
    expect(hasStatus(a, "poisoned", T0)).toBe(false);
    expect(hasStatus(a, "sick", T0)).toBe(false);
  });

  it("a proper meal makes you well fed; bad water can make you sick", () => {
    const s = area("warehouse", scripted([1]));
    const a = player(s);
    a.needs!.hunger = 40;
    s.spawn("cooked_meat", { in: a.id }, T0);
    expect(run(s, a, "eat meat")).toContain("pleasantly full");
    expect(hasStatus(a, "well_fed", T0)).toBe(true);
    s.spawn("murky_water", { in: a.id }, T0);
    expect(run(s, a, "drink murky water")).toContain("stomach turns");
    expect(hasStatus(a, "sick", T0)).toBe(true);
    expect(hasStatus(a, "well_fed", T0)).toBe(false);
  });

  it("sleeping until fully rested leaves you well rested", () => {
    const s = area("warehouse");
    const a = player(s);
    a.needs!.energy = 50;
    run(s, a, "sleep");
    a.updatedAt = T0;
    advanceEntity(s, a, T0 + 12 * HOUR, new Out());
    expect(hasStatus(a, "rested", T0 + 12 * HOUR)).toBe(true);
    expect(statusMod(a, "search", T0 + 12 * HOUR)).toBe(2);
  });

  it("encourage gives someone else a short buff, with a cooldown", () => {
    const s = area("warehouse");
    const a = player(s, "Ana");
    const b = player(s, "Bo");
    expect(run(s, a, "encourage")).toContain("shoulder");
    expect(hasStatus(b, "encouraged", T0)).toBe(true);
    expect(hasStatus(a, "encouraged", T0)).toBe(false);
    expect(run(s, a, "encourage bo", T0 + 5 * MINUTE)).toContain("just a little while ago");
  });

  it("the status view folds in bleeding, hunger and the rest, and 'effects' explains them", () => {
    const s = area("warehouse");
    const a = player(s);
    a.conditions = { bleeding: { since: T0, until: T0 + 10 * MINUTE, perMinute: 0.2 } };
    a.needs!.hunger = 90;
    addStatus(s, a, "well_fed", T0);
    const names = statusView(s, a, T0).map((c) => c.name);
    expect(names).toEqual(expect.arrayContaining(["bleeding", "hungry", "well fed"]));
    const fx = run(s, a, "effects");
    expect(fx).toContain("A bandage stops it");
    expect(run(s, a, "score")).toContain("Affecting you");
  });
});
