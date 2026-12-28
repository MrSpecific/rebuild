import { describe, expect, it, vi } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { friendOverview } from "../src/engine/friend-overview";
import { gmContext } from "../src/engine/gm";
import { plain } from "../src/engine/markup";
import { ensureMind } from "../src/engine/minds";
import { ambientAction } from "../src/engine/narration";
import { AUTHORED_IDENTITIES, ensureNpcIdentity, generatedIdentity, identityAppearance } from "../src/engine/npc-identities";
import { PRONOUNS, agree, contractedBe, parsePronouns, personText, pronounsOf } from "../src/engine/pronouns";
import { relationshipLine } from "../src/engine/relationships";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { pickerTargets } from "../src/engine/suggest";
import { ownTrip } from "../src/engine/trips";
import type { Entity, Outcome } from "../src/engine/types";
import { PEOPLE } from "../src/world/people";
import { getArea } from "../src/world/world";

const NOW = 1012 * HOUR;
const text = (o: Outcome) => plain(o.messages.map(m => m.text).join("\n"));
function setup() {
  const s = new AreaState({ id: "test", name: "Quiet yard", region: "r", desc: "A quiet yard.", outdoor: true, tags: ["lit"],
    exits: [{ dir: "east", to: "camp_square", kind: "road", overland: { hours: 24 } }] }, withConfig({ minds: { enabled: false } }), mulberry32(3));
  initArea(s, NOW); const p = newPlayer(s, "Alex", NOW); login(s, p.id, NOW);
  const run = (line: string) => handle(s, p.id, line, { now: NOW, realNow: NOW, trips: "start" });
  return { s, p, run };
}

describe("player pronouns", () => {
  it("defaults old saves to they, offers a menu, and persists changes through storage and travel", () => {
    const { s, p, run } = setup();
    expect(pronounsOf(p).label).toBe("they/them");
    expect(text(run("pronouns"))).toContain("2) she/her");
    expect(text(run("2"))).toContain("Your pronouns are now she/her.");
    expect(text(run("score"))).toContain("Pronouns: she/her.");
    expect(text(run("look self"))).toContain("Pronouns: she/her.");
    expect(s.dirty.has(p.id)).toBe(true);
    const bundle = JSON.parse(JSON.stringify(s.extract(p.id))) as Entity[];
    const next = setup().s; const arrived = next.receive(bundle)!;
    expect(arrived.pronouns).toEqual(PRONOUNS["she/her"]);
    expect(text(handle(next, arrived.id, "pronouns he/they", { now: NOW, realNow: NOW }))).toContain("he/they");
    expect(pronounsOf(arrived).subject).toBe("he");
  });

  it("allows changes while incapacitated, and does not force a travelling player to stop", () => {
    const { s, p, run } = setup();
    p.conditions = { ...p.conditions, bound: true };
    expect(pickerTargets(s, p, NOW).pronouns).toEqual(expect.arrayContaining([expect.objectContaining({ fill: "xe/xem" })]));
    expect(text(run("pronouns xe/xem"))).toContain("now xe/xem");
    p.conditions.bound = false;
    run("east"); const trip = ownTrip(s, p); expect(trip).toBeDefined();
    run("pronouns"); run("3.");
    expect(pronounsOf(p).label).toBe("he/him");
    expect(ownTrip(s, p)).toEqual(trip);
  });

  it("supports custom forms, validates input, and updates name-only forms after a rename", () => {
    const { p, run } = setup();
    expect(text(run("pronouns custom ey em eir eirs emself plural"))).toContain("now ey/em");
    expect(agree(p, "has", "have")).toBe("Ey have");
    run("pronouns custom <b> em eir eirs emself plural");
    expect(pronounsOf(p).label).toBe("ey/em");
    run("pronouns name"); p.name = "Jess";
    expect(personText(p, "{Subject} {have} {their} bag beside {object}." )).toBe("Jess has Jess' bag beside Jess.");
    run("pronouns reset"); expect(pronounsOf(p).label).toBe("they/them");
    expect(parsePronouns("constructor")).toBeUndefined();
    expect(parsePronouns("She / Her")).toEqual(PRONOUNS["she/her"]);
  });

  it.each([
    ["she/her", "She's", "She has", "her"], ["he/him", "He's", "He has", "his"],
    ["they/them", "They're", "They have", "their"], ["xe/xem", "Xe is", "Xe has", "xyr"],
    ["they/she", "They're", "They have", "their"],
  ])("uses %s in inspection, friend overview, templates and GM context", (set, be, has, own) => {
    const { s, p, run } = setup(); run(`pronouns ${set}`);
    p.stats!.str = 18;
    expect(contractedBe(p)).toBe(be);
    expect(friendOverview(s, p, NOW).appearance).toContain(`${be} muscled`);
    expect(friendOverview(s, p, NOW).appearance).toContain(`Pronouns: ${set}.`);
    expect(personText(p, "{Subject} {have} {their} pack.")).toBe(`${has} ${own} pack.`);
    expect(personText(p, '"They have my tools," {subject} says.')).toContain('"They have my tools,"');
    expect(gmContext(s, p, "look", [], NOW).context.actor_pronouns?.label).toBe(set);
    const observer = newPlayer(s, "Bo", NOW); login(s, observer.id, NOW);
    expect(text(handle(s, observer.id, "inspect Alex", { now: NOW, realNow: NOW }))).toContain(`${be} muscled`);
    expect(gmContext(s, observer, "look", [], NOW).context.entities.find(e => e.id === p.id)?.pronouns?.label).toBe(set);
  });
});

describe("NPC identities", () => {
  it("preserves every authored voice and adds consistent, understated backgrounds", () => {
    expect(getArea("camp_square")).toBeDefined(); // World registration includes the named cast.
    const { s } = setup();
    for (const who of PEOPLE) {
      const npc = s.spawn(who.id, { area: s.area.id }, NOW);
      expect(who.voice.toLowerCase(), who.id).toContain(pronounsOf(npc).label);
    }
    for (const [id, identity] of Object.entries(AUTHORED_IDENTITIES)) {
      expect(TEMPLATES[id], id).toBeDefined();
      const npc = s.spawn(id, { area: s.area.id }, NOW);
      expect(npc.npc?.identity, id).toEqual(identity);
      expect(identityAppearance(npc)).not.toMatch(/transgender|nonbinary|heritage|\{subject\}/i);
    }
    expect(AUTHORED_IDENTITIES.who_leon_saye?.transgender).toBe(true);
    expect(AUTHORED_IDENTITIES.who_nell_mercer?.transgender).toBe(true);
  });

  it("generates a broad, stable mix without assigning identity by profession or changing mechanics", () => {
    const counts: Record<string, number> = {}, backgrounds = new Set<string>(); let trans = 0;
    for (let i = 0; i < 4000; i++) {
      const identity = generatedIdentity(`population-${i}`);
      counts[identity.gender] = (counts[identity.gender] ?? 0) + 1;
      backgrounds.add(identity.heritage!); if (identity.transgender) trans++;
    }
    expect(counts.woman! / 4000).toBeGreaterThan(0.38); expect(counts.woman! / 4000).toBeLessThan(0.50);
    expect(counts.man! / 4000).toBeGreaterThan(0.38); expect(counts.man! / 4000).toBeLessThan(0.50);
    expect(counts.nonbinary! / 4000).toBeGreaterThan(0.08); expect(counts.nonbinary! / 4000).toBeLessThan(0.16);
    expect(trans).toBeGreaterThan(100); expect(trans).toBeLessThan(400); expect(backgrounds.size).toBe(9);
    const { s } = setup(); const base = s.spawn("survivor", { area: s.area.id }, NOW);
    const next = vi.spyOn(s.rng, "next"); next.mockClear();
    for (const role of ["survivor", "trader", "guard", "raider"] as const) {
      const e = structuredClone(base); e.id = "same-person"; e.name = "a traveler"; delete e.template;
      e.npc!.role = role; delete e.npc!.identity; delete e.pronouns;
      const stats = structuredClone(e.stats), attrs = structuredClone(e.attrs);
      ensureNpcIdentity(e);
      expect(e.npc!.identity).toEqual(generatedIdentity("same-person"));
      expect(e.stats).toEqual(stats); expect(e.attrs).toEqual(attrs);
      expect(ensureNpcIdentity(e)).toBe(false);
    }
    expect(next).not.toHaveBeenCalled();
  });

  it("migrates existing NPCs once, preserves explicit pronouns and survives area transfers", () => {
    const { s } = setup(); const n = s.spawn("survivor", { area: s.area.id }, NOW);
    delete n.pronouns; delete n.npc!.identity;
    expect(ensureNpcIdentity(n, TEMPLATES.survivor)).toBe(true);
    n.pronouns = parsePronouns("they/she"); const before = structuredClone(n.npc!.identity);
    const next = setup().s, arrived = next.receive(JSON.parse(JSON.stringify(s.extract(n.id))))!;
    expect(arrived.npc!.identity).toEqual(before); expect(arrived.pronouns?.label).toBe("they/she");
    const animal = s.spawn("deer", { area: s.area.id }, NOW);
    expect(animal.npc!.identity).toBeUndefined(); expect(pronounsOf(animal).label).toBe("it/its");
  });

  it("uses assigned pronouns in NPC looks, relationships, ambient actions and direct questions", () => {
    const { s, p, run } = setup();
    const n = s.spawn("salvage_mechanic", { area: s.area.id }, NOW, { name: "Rowan", pronouns: parsePronouns("she/her") });
    expect(text(run("look Rowan"))).toContain("She trades parts");
    expect(text(run("look Rowan"))).not.toMatch(/\{(?:verb|subject|their)/i);
    expect(relationshipLine(n, p)).toContain("She checks the way out");
    ensureMind(s, n, NOW);
    expect(ambientAction(s, n, ["adjusts {their} pack and steadies {self}"], NOW)).toContain("her pack and steadies herself");
    expect(text(run("ask Rowan about pronouns"))).toContain("she/her");
    expect(text(run("what are your pronouns?"))).toContain("she/her");
  });
});
