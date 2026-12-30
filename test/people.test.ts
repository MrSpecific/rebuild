import { describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { CHARACTERS } from "../src/engine/characters";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { encounterPool } from "../src/engine/npc-encounters";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { QUESTS } from "../src/engine/quests";
import { mulberry32 } from "../src/engine/rng";
import { covers, pastime } from "../src/engine/routines";
import { AreaState } from "../src/engine/state";
import { STREET_NAMES, STREET_PEOPLE } from "../src/engine/street-people";
import { VARIETY } from "../src/engine/variety";
import { COUNTRY_PEOPLE } from "../src/engine/street-people";
import { PEOPLE, passerBy, withPeople } from "../src/world/people";
import { KINFOLK } from "../src/world/people/kinfolk";
import { MISSIONS } from "../src/world/missions";
import { MISSING_PEOPLE, ZONES, allAreas, getArea } from "../src/world/world";
import type { AreaDef } from "../src/engine/types";

setWorldLookup(getArea);
const T0 = 1_008 * HOUR;

function visit(id: string, hour: number) {
  const now = T0 + hour * HOUR;
  const s = new AreaState(getArea(id)!, withConfig(), mulberry32(3));
  s.zones = ZONES;
  s.quests = QUESTS;
  initArea(s, now);
  const p = newPlayer(s, "Ana", now);
  login(s, p.id, now);
  const look = () => handle(s, p.id, "look", { now, realNow: now }).messages.map((m) => plain(m.text)).join("\n");
  return { s, p, now, look, who: (template: string) => s.here().find((e) => e.template === template)! };
}

describe("people with names", () => {
  it("all live somewhere, once, and can be talked to", () => {
    expect(MISSING_PEOPLE).toEqual([]);
    expect(new Set(PEOPLE.map((p) => p.id)).size).toBe(PEOPLE.length);
    expect(new Set(PEOPLE.map((p) => p.name)).size).toBe(PEOPLE.length);
    for (const p of PEOPLE) {
      expect(CHARACTERS[p.id], p.id).toBeTruthy();
      expect(getArea(p.at)!.spawns!.filter((s) => s.template === p.id), p.id).toHaveLength(1);
    }
  });

  it("that came last are last in their rooms, so a saved world keeps everyone else's place", () => {
    for (const p of KINFOLK) expect(getArea(p.at)!.spawns!.at(-1)!.template, p.id).toBe(p.id);
  });

  it("ask for things that exist, and pay in things that exist", () => {
    for (const p of PEOPLE) {
      const e = p.errand;
      for (const id of [...(p.sells ?? []), ...(p.carries ?? []), ...(e?.rewards.items ?? [])]) expect(TEMPLATES[id], `${p.id}: ${id}`).toBeTruthy();
      for (const o of e?.objectives ?? []) {
        if ("template" in o && o.template) expect(TEMPLATES[o.template], `${p.id}: ${o.template}`).toBeTruthy();
        if ("area" in o && o.area) expect(getArea(o.area), `${p.id}: ${o.area}`).toBeTruthy();
      }
    }
  });
});

describe("a day", () => {
  it("covers every hour exactly once, for everyone who has one", () => {
    for (const [id, t] of Object.entries(TEMPLATES)) {
      const day = t.npc?.day;
      if (!day) continue;
      for (let h = 0; h < 24; h++) expect(day.filter((part) => covers(part, h)), `${id} at ${h}`).toHaveLength(1);
      for (const part of day) for (const doing of part.doing) expect(doing, id).toMatch(/^[a-z].*[^.]$/);
    }
    expect(covers({ from: 21, to: 5 }, 2)).toBe(true);
    expect(covers({ from: 21, to: 5 }, 12)).toBe(false);
  });

  it("shows in the room, and changes with the hour", () => {
    expect(visit("gorge_bridal_veil", 14).look()).toContain("Adelaide Firth is here, stamping an envelope with great ceremony.");
    expect(visit("gorge_bridal_veil", 8).look()).toContain("Adelaide Firth is here, sorting wedding invitations that never went out.");
  });

  it("stops for a wound, a rope, or being somewhere else", () => {
    const { s, now, who } = visit("gorge_bridal_veil", 14);
    const npc = who("who_adelaide_firth");
    expect(pastime(s, npc, now)).toBeTruthy();
    npc.stats!.hp = 1;
    expect(pastime(s, npc, now)).toBeUndefined();
    npc.stats!.hp = npc.stats!.maxHp;
    npc.conditions = { ...npc.conditions, bound: true } as typeof npc.conditions;
    expect(pastime(s, npc, now)).toBeUndefined();
  });
});

describe("people on the street", () => {
  const street = [...allAreas()].flatMap((a) => (a.spawns ?? []).filter((s) => STREET_PEOPLE[s.template]).map((s) => ({ a, id: s.template })));

  it("have enough to say, a look of their own, and stock that exists", () => {
    expect(new Set(STREET_NAMES).size).toBe(STREET_NAMES.length);
    for (const [id, p] of Object.entries(STREET_PEOPLE)) {
      const t = p.template;
      expect(t.npc!.talk!.length, id).toBeGreaterThanOrEqual(4);
      expect(VARIETY[id]!.details!.length, id).toBeGreaterThanOrEqual(2);
      for (const [ask, ...says] of t.asks ?? []) { expect(ask).toMatch(/\?$/); expect(says.length, `${id}: ${ask}`).toBeGreaterThanOrEqual(3); }
      for (const item of [...(t.inventory ?? []), ...((t.attrs?.sells as string[] | undefined) ?? []), ...(t.wield ? [t.wield] : [])]) expect(TEMPLATES[item], `${id}: ${item}`).toBeTruthy();
    }
  });

  it("every kind turns up somewhere, on ground that suits it, and trouble keeps out of safe places", () => {
    expect(new Set(street.map((x) => x.id))).toEqual(new Set(Object.keys(STREET_PEOPLE)));
    expect(street.length).toBeGreaterThan(250);
    for (const { a, id } of street) if (a.safe) expect(TEMPLATES[id]!.npc!.temper, `${id} in ${a.id}`).not.toBe("aggressive");
    const rough = street.filter((x) => TEMPLATES[x.id]!.npc!.temper === "aggressive").length;
    expect(rough / street.length).toBeLessThan(0.2);
  });

  it("are added after whoever was there, and never a second trader", () => {
    const before = new Map<string, AreaDef>([["pdx_x_t", { ...getArea("pdx_x_w_6th_oak")!, id: "pdx_x_t", spawns: [{ template: "scavenger", max: 1, respawnMinutes: 30 }] }]]);
    withPeople(before);
    expect(before.get("pdx_x_t")!.spawns).toEqual([{ template: "scavenger", max: 1, respawnMinutes: 30 }]);
    for (const { a, id } of street) {
      if (TEMPLATES[id]!.npc!.role !== "trader") continue;
      expect(a.spawns!.filter((s) => TEMPLATES[s.template]?.npc?.role === "trader"), a.id).toHaveLength(1);
    }
  });

  it("include trades of the plateau, coast and mountains, who stay out there and come after everyone but the newest", () => {
    const newest = new Set([...KINFOLK, ...MISSIONS.flatMap((m) => m.people ?? [])].map((p) => p.id));
    const country = street.filter((x) => COUNTRY_PEOPLE[x.id]);
    expect(country.length).toBeGreaterThan(50);
    for (const { a, id } of country) {
      expect(COUNTRY_PEOPLE[id]!.zones!.test(a.zone!), `${id} in ${a.id}`).toBe(true);
      expect(a.spawns!.filter((s) => !newest.has(s.template)).at(-1)!.template, a.id).toBe(id);
    }
    // The first pick doesn't know about them, so nobody already on a corner is swapped for somebody else.
    for (const a of allAreas()) expect(COUNTRY_PEOPLE[passerBy(a, []) ?? ""]).toBeUndefined();
  });

  it("can also wander in, but only where they belong", () => {
    const { s } = visit("pdx_powells", 12);
    const pool = encounterPool(s, false);
    expect(pool.some((id) => STREET_PEOPLE[id])).toBe(true);
    expect(pool).not.toContain("st_redoubt_trader");
  });
});
