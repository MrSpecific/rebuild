import { describe, expect, it } from "vitest";
import { kill } from "../src/engine/combat";
import { blame, reckon, tieUp } from "../src/engine/captives";
import { HOUR, withConfig } from "../src/engine/config";
import { encountersOf, recordEncounters } from "../src/engine/encounters";
import { newPlayer, login } from "../src/engine/engine";
import { gmContext } from "../src/engine/gm";
import { onAssault, opinionOf, relationship } from "../src/engine/relationships";
import { deedsOf, heardOf } from "../src/engine/reputation";
import { mulberry32 } from "../src/engine/rng";
import { AreaState, Out } from "../src/engine/state";
import { beginConcealment, reveal } from "../src/engine/stealth";
import { lootedPerson } from "../src/engine/theft";
import { witnessesOf } from "../src/engine/witnesses";
import { reputationReport } from "../src/engine/word";
import "../src/world/world";

const NOW = 1012 * HOUR;
function setup() {
  const s = new AreaState({ id: "witness_test", name: "Quiet road", desc: "A road.", region: "pdx", outdoor: false, tags: ["lit"], exits: [] }, withConfig(), mulberry32(7));
  const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW);
  const npc = (template = "survivor") => s.spawn(template, { area: s.area.id }, NOW);
  const victim = npc(); victim.attrs = { ...victim.attrs, faction: "continuity" };
  return { s, p, victim, npc };
}

describe("identified eyewitnesses", () => {
  it.each(["survivor", "raider"])("an unseen %s killing changes neither reputation nor any faction", template => {
    const { s, p, victim, npc } = setup(); s.remove(victim.id);
    const target = npc(template); target.attrs = { ...target.attrs, faction: "continuity" };
    const standing = structuredClone(p.player!.standing);
    onAssault(s, target, p, NOW);
    expect(relationship(target, p)).toBeDefined(); // The living victim can identify their attacker.
    const out = kill(s, target, NOW + 1, p);
    expect(out.events.find(e => e.type === "death")!.data!.witnesses).toEqual([]);
    expect(p.player!.standing).toEqual(standing);
    expect(deedsOf(p).every(d => d.unseen)).toBe(true);
    const newcomer = npc();
    for (const at of [NOW + 2, NOW + HOUR, NOW + 24 * HOUR]) {
      expect(heardOf(newcomer, p, "pragmatic", at).score).toBe(0);
      expect(opinionOf(newcomer, p, at)).toBe(newcomer.npc!.baseOpinion ?? 0);
      expect(reputationReport(s, p, at)).not.toMatch(/killed|wonder/);
    }
    expect(gmContext(s, p, "hello", [], NOW + 2).context.actor.known_for ?? []).toEqual([]);
  });

  it.each(["sleeping", "unconscious", "dead", "zero hp", "animal", "offline", "away", "dark", "hidden", "hidden victim"])("does not attribute a killing through a %s observer", reason => {
    const { s, p, victim, npc } = setup();
    const w = reason === "animal" ? npc("rabbit") : reason === "offline" ? newPlayer(s, "Bo", NOW) : npc();
    if (reason === "offline") w.player!.online = false;
    if (reason === "sleeping") w.conditions = { resting: "sleep" };
    if (reason === "unconscious") w.conditions = { unconsciousUntil: NOW + HOUR };
    if (reason === "dead") w.conditions = { dead: true };
    if (reason === "zero hp") w.stats!.hp = 0;
    if (reason === "away") w.loc = { area: "elsewhere" };
    if (reason === "dark") { s.area.tags = []; s.area.dark = true; }
    if (reason === "hidden") beginConcealment(s, p, "hiding", NOW);
    if (reason === "hidden victim") beginConcealment(s, victim, "hiding", NOW);
    expect(witnessesOf(s, p, NOW, victim)).toEqual([]);
    const before = structuredClone(p.player!.standing);
    kill(s, victim, NOW, p);
    expect(p.player!.standing).toEqual(before);
    expect(relationship(w, p)).toBeUndefined();
    expect(deedsOf(p)[0]!.unseen).toBe(true);
  });

  it("an awake witness preserves consequences and encounter dialogue", () => {
    const { s, p, victim, npc } = setup(), w = npc();
    const out = kill(s, victim, NOW, p);
    expect(out.events.find(e => e.type === "death")!.data!.witnesses).toContain(w.id);
    expect(p.player!.standing!.continuity!.n).toBeLessThan(0);
    expect(deedsOf(p)[0]!.unseen).toBeUndefined();
    expect(relationship(w, p)!.memories.at(-1)!.kind).toBe("saw");
    recordEncounters(s, out.events, NOW);
    expect(encountersOf(w, NOW)).toHaveLength(1);
  });

  it("revealing after a hidden killing does not manufacture an eyewitness", () => {
    const { s, p, victim, npc } = setup(), w = npc();
    beginConcealment(s, p, "hiding", NOW);
    onAssault(s, victim, p, NOW);
    expect(relationship(victim, p)).toBeUndefined();
    const out = kill(s, victim, NOW, p);
    reveal(s, p);
    recordEncounters(s, out.events, NOW);
    expect(encountersOf(w, NOW)).toEqual([]);
    expect(relationship(w, p)).toBeUndefined();
  });

  it("a secret killing does not erase an earlier witnessed assault", () => {
    const { s, p, victim, npc } = setup(), w = npc();
    onAssault(s, victim, p, NOW);
    const standing = structuredClone(p.player!.standing);
    s.remove(w.id);
    kill(s, victim, NOW + 1, p);
    expect(p.player!.standing).toEqual(standing);
    expect(deedsOf(p).find(d => d.text.startsWith("attacked"))?.unseen).toBeUndefined();
    expect(deedsOf(p).find(d => d.text.startsWith("killed"))?.unseen).toBe(true);
    expect(heardOf(npc(), p, "pragmatic", NOW + 2).score).toBeLessThan(0);
  });

  it.each([false, true])("finding a bound corpse does not invent attribution (binding witnessed=%s)", witnessed => {
    const { s, p, victim, npc } = setup();
    const w = witnessed ? npc() : undefined;
    tieUp(s, victim, p.name, NOW);
    if (w) s.remove(w.id);
    const out = kill(s, victim, NOW + 1, undefined, "starved");
    const corpse = s.get(out.events.find(e => e.type === "death")!.data!.corpse as string)!;
    blame(s, victim, corpse); // Starvation calls this after creating the corpse.
    npc(); // A late arrival did not see who tied the victim up.
    reckon(s, p, NOW + 2);
    const deed = deedsOf(p).find(d => d.text.includes("tied up"));
    expect(deed).toBeDefined();
    expect(deed!.unseen).toBe(witnessed ? undefined : true);
  });

  it.each([false, true])("looting an unconscious NPC requires an awake witness (awake=%s)", awake => {
    const { s, p, victim, npc } = setup(), w = npc();
    w.npc!.moralCode = "honorable";
    victim.conditions = { unconsciousUntil: NOW + HOUR };
    if (!awake) w.conditions = { resting: "sleep" };
    const item = s.give(victim, "knife", NOW), standing = structuredClone(p.player!.standing);
    lootedPerson(s, p, victim, item, NOW, new Out());
    expect(relationship(victim, p)).toBeUndefined();
    if (awake) {
      expect(deedsOf(p)).toHaveLength(1);
      expect(relationship(w, p)).toBeDefined();
    } else {
      expect(deedsOf(p)).toEqual([]);
      expect(p.player!.standing).toEqual(standing);
      expect(relationship(w, p)).toBeUndefined();
    }
  });
});
