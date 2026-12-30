import { describe, expect, it } from "vitest";
import { actionView } from "../src/engine/actions";
import { attack, defenseOf, npcTurn } from "../src/engine/combat";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { pronounsOf } from "../src/engine/pronouns";
import { describeMind, setGoal, think } from "../src/engine/minds";
import { RANKED_HABITATS } from "../src/engine/enemy-ranks";
import { NPC_CATALOG } from "../src/engine/npc-catalog";
import { SOCIAL_RULES, attitudeOf, moralsOf, opinionOf, relationship, responseOf } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState, capitalize } from "../src/engine/state";
import type { AreaDef, Outcome } from "../src/engine/types";
import { allAreas } from "../src/world/world";

const NOW = 1000 * HOUR;
const room: AreaDef = { id: "yard", name: "Yard", desc: "A yard.", outdoor: false, region: "r", tags: ["lit"], exits: [{ dir: "north", to: "road" }] };
const text = (o: Outcome) => o.messages.map((m) => plain(m.text)).join("\n");
function setup() {
  const s = new AreaState(structuredClone(room), withConfig(), scripted([20])); initArea(s, NOW);
  const a = newPlayer(s, "Ash", NOW); login(s, a.id, NOW);
  a.stats!.hp = a.stats!.maxHp = 1000;
  delete a.equipment?.weapon;
  const run = (cmd: string, time = NOW) => handle(s, a.id, cmd, { now: time, realNow: time });
  const spawn = (template: string) => s.spawn(template, { area: s.area.id }, NOW, { name: TEMPLATES[template]!.name });
  return { s, a, run, spawn };
}
const blows = (o: Outcome, id: string) => o.events.filter((e) => e.actor === id && ["attack", "miss"].includes(e.type));

/** How someone takes a gift that lands. */
const LIKED = /at you, and smiles|expecting that|kind of you/;

describe("NPC codes and personal responses", () => {
  it("a friendly medic gets angry even at a miss, guards without hitting back, and remembers who did it", () => {
    const { s, a, spawn, run } = setup(); const medic = spawn("field_medic"), b = newPlayer(s, "Bo", NOW);
    expect(attitudeOf(medic, a)).toBe("friendly");
    expect(run("look").messages.some((m) => m.text.includes(`⟦friendly#${medic.id}|${capitalize(medic.name)}`))).toBe(true);
    const defense = defenseOf(s, medic, NOW);
    s.rng = scripted([1]);
    const result = run(`attack #${medic.id}`);
    expect(blows(result, a.id).some((e) => e.type === "miss")).toBe(true);
    expect(blows(result, medic.id)).toEqual([]);
    expect(medic.npc!.mind!.reaction).toMatchObject({ target: a.id, kind: "guard" });
    expect(medic.stats!.hp).toBe(medic.stats!.maxHp);
    expect(defenseOf(s, medic, NOW)).toBe(defense + 3);
    expect(attitudeOf(medic, a)).toBe("hostile"); expect(attitudeOf(medic, b)).toBe("friendly");
    expect(run("look").messages.some((m) => m.text.includes(`⟦hostile|${capitalize(medic.name)}`))).toBe(true);
    expect(relationship(medic, a)?.memories.at(-1)).toMatchObject({ kind: "attack", at: NOW });
    expect(actionView(s, a, NOW).targets.find((t) => t.id === medic.id)?.hostile).toBe(true);
    expect(text(run("look medic"))).toContain(`all of ${pronounsOf(medic).determiner} attention is on you`);
    expect(text(run("talk medic"))).toContain("isn't going to talk to you");
  });

  it("a frightened drifter flees immediately, and cannot escape through a locked door", () => {
    const f = setup(), drifter = f.spawn("drifter");
    f.s.rng = scripted([1]);
    const result = f.run(`attack #${drifter.id}`);
    expect(result.transfers).toContainEqual(expect.objectContaining({ entity: drifter.id, to: "road" }));
    expect(blows(result, drifter.id)).toEqual([]);
    const blocked = setup(), other = blocked.spawn("drifter");
    blocked.s.area.exits[0]!.opensWhen = "door=open"; blocked.s.rng = scripted([1]);
    const stuck = blocked.run(`attack #${other.id}`);
    expect(stuck.transfers).toEqual([]); expect(blows(stuck, other.id)).toEqual([]);
    expect(text(stuck)).toMatch(/cowers|escape|shields/);
    expect(other.npc!.mind!.reaction?.kind).toBe("flee");
  });

  it.each([['freelance_mercenary', 'knockout'], ['rust_enforcer', 'death']])("%s answers an NPC attacker with %s and remembers its identity", (template, event) => {
    const { s, spawn } = setup(); const defender = spawn(template!), aggressor = spawn("drifter");
    aggressor.stats!.hp = 1; aggressor.stats!.str = 1;
    s.rng = scripted([1]); attack(s, aggressor, defender, NOW); s.rng = scripted([20]);
    expect(relationship(defender, aggressor)?.kind).toBe("npc");
    const answer = npcTurn(s, defender, NOW, NOW);
    expect(answer.events).toContainEqual(expect.objectContaining({ type: event, actor: defender.id, target: aggressor.id }));
    if (event === "knockout") {
      expect(s.get(aggressor.id)).toBe(aggressor);
      expect(aggressor.conditions?.unconsciousUntil).toBeGreaterThan(NOW);
      expect(aggressor.conditions?.bleeding).toBeUndefined();
      expect(npcTurn(s, defender, NOW + 6000, NOW + 6000).events).toEqual([]);
    } else expect(s.get(aggressor.id)).toBeUndefined();
  });

  it("retaliates after a thrown item or a trip, not only the attack command", () => {
    for (const command of ["throw rag at medic", "trip medic"]) {
      const { s, a, spawn, run } = setup(); const medic = spawn("field_medic"); s.give(a, "rag", NOW);
      run(command);
      expect(relationship(medic, a)?.lastAttackedAt, command).toBe(NOW);
      expect(attitudeOf(medic, a), command).toBe("hostile");
    }
  });

  it("honors combat cooldowns, safe areas, unconsciousness, binding and stun", () => {
    const { s, a, spawn, run } = setup(); const merc = spawn("freelance_mercenary");
    s.rng = scripted([1]);
    expect(blows(run(`attack #${merc.id}`), merc.id)).toHaveLength(1);
    expect(npcTurn(s, merc, NOW, NOW).events).toEqual([]);
    for (const condition of [{ bound: true }, { unconsciousUntil: NOW + HOUR }, { stunnedUntil: NOW + HOUR }]) {
      merc.conditions = condition;
      expect(npcTurn(s, merc, NOW + 6000, NOW + 6000).events).toEqual([]);
    }
    merc.conditions = {}; s.area.safe = true;
    expect(npcTurn(s, merc, NOW + 6000, NOW + 6000).events).toEqual([]);
    expect(opinionOf(merc, a)).toBeLessThan(0);
  });

  it("honorable NPCs leave a downed or restrained player alone even when ruthless enemies need not", () => {
    const { s, a, spawn, run } = setup(); const merc = spawn("freelance_mercenary");
    s.rng = scripted([1]); run(`attack #${merc.id}`);
    s.config.knockout.npcsSpareDowned = false;
    for (const condition of [{ unconsciousUntil: NOW + HOUR }, { bound: true }]) {
      a.conditions = condition;
      expect(blows(npcTurn(s, merc, NOW + 6000, NOW + 6000), merc.id)).toEqual([]);
    }
  });

  it("a cowardly bandit can threaten strangers but flees once they get hurt", () => {
    const { s, a, spawn, run } = setup(); const bandit = spawn("highway_bandit");
    expect(npcTurn(s, bandit, NOW, NOW).messages.some((m) => m.text.includes("⟦beat#warn|"))).toBe(true);
    expect(blows(npcTurn(s, bandit, NOW + 6000, NOW + 6000), bandit.id)).toHaveLength(1);
    s.rng = scripted([1]);
    expect(run(`attack #${bandit.id}`, NOW + 12000).transfers).toEqual([]); // Not at the first swing.
    bandit.stats!.hp = Math.floor(bandit.stats!.maxHp / 2);
    const counter = run(`attack #${bandit.id}`, NOW + 24000);
    expect(counter.transfers.some((t) => t.entity === bandit.id)).toBe(true);
    expect(relationship(bandit, a)?.lastAttackedAt).toBe(NOW + 24000);
  });
});

describe("gifts and durable relationships", () => {
  it("useful gifts can turn a neutral NPC friendly toward just their giver", () => {
    const { s, a, spawn, run } = setup(); const merc = spawn("freelance_mercenary"), other = newPlayer(s, "Bo", NOW);
    expect(attitudeOf(merc, a)).toBe("neutral");
    s.rng = scripted([1]);
    for (let i = 0; i < 2; i++) {
      s.give(a, "bandage", NOW);
      expect(text(run("give bandage to mercenary", NOW + i * (SOCIAL_RULES.giftInterval + 1)))).toMatch(LIKED);
    }
    expect(attitudeOf(merc, a)).toBe("friendly"); expect(attitudeOf(merc, other)).toBe("neutral");
    expect(text(run("look mercenary", NOW + HOUR))).toContain(`${capitalize(pronounsOf(merc).determiner)} shoulders come down`);
    expect(relationship(merc, a)?.memories.filter((m) => m.kind === "gift")).toHaveLength(2);
  });

  it("a gift can fail to improve opinion; rapid repeated gifts do not reroll", () => {
    const { s, a, spawn, run } = setup(); const merc = spawn("freelance_mercenary");
    s.give(a, "bandage", NOW); s.give(a, "bandage", NOW);
    expect(text(run("give bandage to mercenary"))).not.toMatch(LIKED);
    s.rng = scripted([1]);
    expect(text(run("give bandage to mercenary", NOW + MINUTE))).not.toMatch(LIKED);
    expect(opinionOf(merc, a)).toBe(0);
    expect(s.countOf(merc.id, "bandage")).toBe(3);
  });

  it("rejects zero, excess, and post-assault gifts without taking items or improving opinion", () => {
    const { s, a, spawn, run } = setup(); const medic = spawn("field_medic");
    s.give(a, "scrap", NOW, 2);
    const count = s.countOf(a.id, "scrap");
    for (const line of ["give 0 scrap to medic", "give 999 scrap to medic"]) {
      expect(text(run(line))).toContain("positive quantity");
      expect(s.countOf(a.id, "scrap")).toBe(count);
      expect(relationship(medic, a)).toBeUndefined();
    }
    run(`attack #${medic.id}`);
    const opinion = opinionOf(medic, a);
    expect(text(run("give scrap to medic"))).toContain("won't take anything from you");
    expect(s.countOf(a.id, "scrap")).toBe(count); expect(opinionOf(medic, a)).toBe(opinion);
  });

  it("does not attack a befriended player just because its template is aggressive", () => {
    const { s, a, spawn, run } = setup(); const bandit = spawn("highway_bandit");
    s.rng = scripted([1]);
    for (let i = 0; i < 2; i++) { s.give(a, "bandage", NOW); expect(text(run("give bandage to bandit", NOW + i * HOUR))).toMatch(LIKED); }
    expect(attitudeOf(bandit, a)).toBe("friendly");
    s.rng = scripted([20]);
    expect(npcTurn(s, bandit, NOW + 2 * HOUR, NOW + 2 * HOUR).messages).toEqual([]);
    expect(actionView(s, a, NOW + 2 * HOUR).targets.find((t) => t.id === bandit.id)?.hostile).toBe(false);
  });

  it("stores memories of other NPCs during actual conversations", () => {
    const { s, a, spawn } = setup(); a.player!.online = false;
    const first = spawn("drifter"), second = spawn("field_medic");
    second.stats!.hp = Math.floor(second.stats!.maxHp / 3);
    s.rng = scripted([1]);
    setGoal(s, first, "socialize", NOW, { hours: 1, by: "admin" });
    const result = think(s, first, NOW, NOW);
    expect(result.events.some((e) => e.type === "emote" && e.target === second.id)).toBe(true);
    expect(text(result)).toContain("You look hurt.");
    expect(relationship(first, second)?.memories.at(-1)?.kind).toBe("conversation");
    expect(relationship(second, first)?.memories.at(-1)?.kind).toBe("conversation");
  });

  it("persists through transfers/reloads, separates same-name NPCs, and bounds memory size", () => {
    const { s, a, spawn, run } = setup(); const medic = spawn("field_medic");
    const first = spawn("drifter"), second = spawn("drifter"); first.name = second.name = "Twin";
    s.rng = scripted([1]);
    attack(s, first, medic, NOW); attack(s, second, medic, NOW + MINUTE);
    expect(medic.npc!.mind!.relationships![first.id]).toBeDefined();
    expect(medic.npc!.mind!.relationships![second.id]).toBeDefined();
    for (let i = 0; i < SOCIAL_RULES.maxMemories + 3; i++) attack(s, a, medic, NOW + i * MINUTE, { bonus: -100 });
    // Use conversations to fill many separate identities without killing the recipient.
    for (let i = 0; i < SOCIAL_RULES.maxPeople + 4; i++) {
      const stranger = newPlayer(s, `Guest${i}`, NOW);
      handle(s, stranger.id, "talk medic", { now: NOW + HOUR + i, realNow: NOW + HOUR + i });
    }
    expect(Object.keys(medic.npc!.mind!.relationships!).length).toBeLessThanOrEqual(SOCIAL_RULES.maxPeople);
    expect(relationship(medic, a)?.memories.length ?? 0).toBeLessThanOrEqual(SOCIAL_RULES.maxMemories);
    const before = structuredClone(medic.npc!.mind);
    const dest = new AreaState({ ...room, id: "road" }, withConfig());
    const loaded = dest.receive(JSON.parse(JSON.stringify(s.extract(medic.id))))!;
    expect(loaded.npc!.mind).toEqual(before);
    expect(describeMind(dest, loaded, NOW + 2 * HOUR).moralCode).toBe("peaceful");
    expect(relationship(loaded, a)?.lastAttackedAt).toBeDefined();
  });
});

describe("expanded NPC catalog", () => {
  it("places every new archetype in the world with valid gear, loot and varied principles", () => {
    const { s } = setup(); const snapshot = JSON.stringify(NPC_CATALOG);
    const spawns = new Set(allAreas().flatMap((a) => a.spawns?.map((x) => x.template) ?? []));
    const codes = new Set(), responses = new Set();
    for (const id of Object.keys(NPC_CATALOG)) {
      expect(spawns.has(id) || !!RANKED_HABITATS[id]?.length, id).toBe(true);
      const npc = s.spawn(id, { area: s.area.id }, NOW);
      codes.add(moralsOf(npc)); responses.add(responseOf(npc));
      for (const loot of npc.npc!.loot ?? []) expect(TEMPLATES[loot], loot).toBeDefined();
      expect(npc.stats!.maxHp).toBeGreaterThan(0);
    }
    expect(codes.size).toBe(5); expect(responses.size).toBe(4);
    expect(JSON.stringify(NPC_CATALOG)).toBe(snapshot);
  });

  it("gives old saved NPCs suitable defaults without needing new mind fields", () => {
    const { spawn } = setup();
    for (const id of ["survivor", "mara", "old_tom", "scavenger", "raider", "feral_dog"]) {
      const npc = spawn(id); delete npc.npc!.mind; delete npc.npc!.moralCode; delete npc.npc!.threatResponse;
      expect(moralsOf(npc)).toBeTruthy(); expect(responseOf(npc)).toBeTruthy();
    }
  });
});
