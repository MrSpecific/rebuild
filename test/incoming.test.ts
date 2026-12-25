import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { attack } from "../src/engine/combat";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { initArea, login, newPlayer, shotAt } from "../src/engine/engine";
import { nearMiss } from "../src/engine/incoming";
import type { Shot } from "../src/engine/longshot";
import { plain } from "../src/engine/markup";
import type { Rng } from "../src/engine/rng";
import { AreaState, type Out } from "../src/engine/state";
import type { AreaDef, Entity, Outcome } from "../src/engine/types";
import { getArea } from "../src/world/world";

const NOW = 1_020 * HOUR;
const street: AreaDef = { id: "street", name: "Street", desc: "A street.", outdoor: true, region: "r", coords: { lat: 45, lon: -122 }, exits: [{ dir: "north", to: "roof" }],
  scenery: [{ name: "the windows", keywords: ["windows"], desc: "Windows." }] };
beforeEach(() => setWorldLookup((id) => (id === "street" ? street : undefined)));
afterEach(() => setWorldLookup(getArea));

const fixed = (d20: number): Rng => ({ next: () => 0.5, die: (n) => (n === 20 ? d20 : 1), pick: <T,>(a: readonly T[]) => a[0] } as Rng);

function setup(scenery = street.scenery) {
  const s = new AreaState({ ...structuredClone(street), scenery }, withConfig(), fixed(2));
  initArea(s, NOW);
  s.weather = { condition: "clear", tempC: 15, windKph: 5, source: "test" };
  const join = (name: string) => { const p = newPlayer(s, name, NOW); login(s, p.id, NOW); p.stats!.hp = p.stats!.maxHp = 500; return p; };
  const ash = join("Ash"), bo = join("Bo");
  const arm = (e: Entity, gun: string) => {
    const g = s.give(e, gun, NOW);
    e.equipment = { ...e.equipment, weapon: g.id };
    s.give(e, g.weapon!.ammo!, NOW).item!.qty = 40;
    return g;
  };
  const foe = (gun: string, hidden = true) => {
    const r = s.spawn("raider", { area: "street" }, NOW, { name: "a gaunt raider", keywords: ["raider"] });
    arm(r, gun);
    if (hidden) r.concealment = { mode: "hiding", area: "street", until: NOW + HOUR, score: 99, observers: {} };
    return r;
  };
  const heard = (out: Outcome | Out, p: Entity) => out.messages.filter((m) => (m.to === "room" ? !m.except?.includes(p.id) : m.to.includes(p.id))).map((m) => plain(m.text)).join("\n");
  const roll = (n: number) => { (s as unknown as { rng: Rng }).rng = fixed(n); };
  return { s, ash, bo, foe, arm, heard, roll };
}

describe("a shot from hiding", () => {
  it("is only what it does, until whoever fired it shows themselves", () => {
    const { s, ash, bo, foe, heard } = setup();
    const r = foe("pdx_compound_bow");
    const out = attack(s, r, ash, NOW, { style: "shoot" });
    const lines = heard(out, ash).split("\n");
    expect(lines[0]).toMatch(/^An arrow (?!.*raider)/);
    expect(lines[0]).not.toMatch(/raider|shoots/);
    expect(lines.at(-1)).toMatch(/^That's when you see a gaunt raider, up out of hiding/);
    expect(heard(out, bo).split("\n")[0]).toBe("An arrow from nowhere just misses Ash.");
  });

  it("says what a bullet hits, never that it's a bullet, and hurts without a name", () => {
    const { s, ash, foe, heard, roll } = setup();
    const miss = heard(attack(s, foe("winchester_94"), ash, NOW, { style: "shoot" }), ash);
    expect(miss).toMatch(/window|[Gg]lass|wall|Dirt|ear/);
    expect(miss.split("That's when")[0]).not.toMatch(/raider|bullet/);
    const other = setup();
    other.roll(19);
    const hit = other.heard(attack(other.s, other.foe("winchester_94"), other.ash, NOW, { style: "shoot" }), other.ash);
    expect(hit).toMatch(/: \d+ damage! .*\(\d+\/500 hp\)/);
    expect(hit.split("That's when")[0]).not.toMatch(/raider/);
    void roll;
  });

  it("is named when they can see who it is", () => {
    const { s, ash, foe, heard } = setup();
    const said = heard(attack(s, foe("pdx_compound_bow", false), ash, NOW, { style: "shoot" }), ash);
    expect(said).toMatch(/A gaunt raider shoots at you with .*, but you aren't hit\. (An arrow|Something)/);
    expect(said).not.toMatch(/That's when/);
  });
});

describe("something thrown from hiding", () => {
  const thrown = (what: string, d20: number, hidden = true) => {
    const x = setup();
    const r = x.foe("winchester_94", hidden);
    const item = x.s.give(r, what, NOW);
    item.loc = { area: "street" };
    x.roll(d20);
    const out = attack(x.s, r, x.ash, NOW, { thrown: item });
    return { ash: x.heard(out, x.ash).split("\n"), bo: x.heard(out, x.bo).split("\n") };
  };

  it("is only the thing arriving, until they see who threw it", () => {
    const miss = thrown("pdx_throwing_knife", 2);
    expect(miss.ash[0]).toMatch(/^A throwing knife (goes through a windowpane|lodges in|clatters off|is suddenly|flies past)/);
    expect(miss.ash.at(-1)).toBe("That's when you see a gaunt raider, up out of hiding with one arm still out from the throw.");
    expect(miss.bo[0]).toBe("A throwing knife from nowhere just misses Ash.");
    const hit = thrown("pdx_throwing_knife", 19);
    expect(hit.ash[0]).toMatch(/throwing knife.*: \d+ damage! .*hp\)/);
    expect(hit.ash[0]).not.toMatch(/raider/);
  });

  it("doesn't stick in anything if it isn't sharp", () => {
    const hit = thrown("winchester_94", 19), miss = thrown("winchester_94", 2);
    expect(hit.ash[0]).toMatch(/comes out of nowhere|hits you in the back/);
    expect(miss.ash[0]).not.toMatch(/lodges|standing|raider|shoot/);
  });

  it("is named when they can see who it is", () => {
    const seen = thrown("pdx_throwing_knife", 2, false).ash.join("\n");
    expect(seen).toMatch(/A gaunt raider .*thrown throwing knife/);
    expect(seen).not.toMatch(/nowhere|That's when/);
  });
});

describe("where it went", () => {
  it("goes by what's there, or by what they're behind", () => {
    const { s, ash, foe } = setup([{ name: "the maple", keywords: ["maple"], desc: "A maple." }]);
    const bow = s.get(foe("pdx_compound_bow").equipment!.weapon)!, gun = s.get(foe("winchester_94").equipment!.weapon)!;
    const lines = (g: Entity, cover?: string) => Array.from({ length: 6 }, () => nearMiss(s, ash, g.weapon!, g, cover)).join("\n");
    expect(lines(bow)).toMatch(/An arrow thuds into the maple/);
    expect(lines(gun)).toMatch(/maple/);
    expect(lines(bow, "a burnt car")).toMatch(/a burnt car/);
    for (const text of [lines(bow), lines(gun), lines(gun, "a burnt car")]) expect(text).not.toMatch(/[{}]|undefined/);
  });
});

describe("a shot from another place", () => {
  const from = (x: ReturnType<typeof setup>, gun: string, score: number): Shot => {
    const w = new AreaState({ ...structuredClone(street), id: "roof", exits: [] }, withConfig(), fixed(10));
    const cy = newPlayer(w, "Cy", NOW); login(w, cy.id, NOW);
    cy.player!.pvp = x.ash.player!.pvp = true;
    const g = w.give(cy, gun, NOW); cy.equipment = { weapon: g.id };
    const ammo = w.give(cy, g.weapon!.ammo!, NOW); ammo.item!.qty = 9;
    return { from: "roof", dir: "south", m: 80, height: 4, reach: 300, who: "Ash", stealth: { hidden: true, score }, bundle: structuredClone([cy, g, ammo]) };
  };
  const ctx = (at = NOW) => ({ now: at, realNow: 1_000_000 });

  it("gives away neither the shooter nor the direction to somebody who missed it", () => {
    const x = setup();
    const first = x.heard(shotAt(x.s, from(x, "pdx_compound_bow", 99), ctx()).out, x.ash);
    expect(first).toMatch(/^An arrow/);
    expect(first).not.toMatch(/north|Cy|[Ss]omebody|still can't see/);
    const next = x.heard(shotAt(x.s, from(x, "pdx_compound_bow", 99), ctx(NOW + MINUTE)).out, x.ash);
    expect(next).toMatch(/still can't see who's shooting|not done|nothing to see/);
    const later = x.heard(shotAt(x.s, from(x, "winchester_94", 99), ctx(NOW + HOUR)).out, x.ash);
    expect(later).toMatch(/^A gun goes off somewhere/);
    expect(later).not.toMatch(/north|Cy|still can't see|not done|nothing to see/);
  });

  it("names them, and says where, to somebody who saw", () => {
    const x = setup();
    const said = x.heard(shotAt(x.s, from(x, "winchester_94", -99), ctx()).out, x.ash);
    expect(said).toMatch(/A shot cracks from the north, from high up/);
    expect(said).toMatch(/Cy shoots at you/);
  });

  it("doesn't let the name slip through what anybody else does about it", () => {
    const x = setup();
    const r = x.foe("pdx_compound_bow", false);
    r.stats!.hp = r.stats!.maxHp = 400;
    const wits = r.stats!.wits; r.stats!.wits = 60;
    const { out } = shotAt(x.s, { ...from(x, "winchester_94", 30), who: "raider" }, ctx());
    expect(wits).toBeLessThan(60);
    expect(x.heard(out, x.bo)).not.toMatch(/\bCy\b/);
    expect(x.heard(out, x.bo)).toMatch(/A shot from nowhere (just misses|hits) a gaunt raider/);
  });
});
