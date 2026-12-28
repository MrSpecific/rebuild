import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { kill } from "../src/engine/combat";
import { choicesFor } from "../src/engine/conversation";
import { balance } from "../src/engine/currencies";
import { handle, initArea, login, newPlayer, gmTurn, tick } from "../src/engine/engine";
import { applyGmEffects, gmContext, type GmEffect } from "../src/engine/gm";
import { activityChance, activityContext, considerPersonalMoment, recordPlayerActivity } from "../src/engine/gm-history";
import { contactOf, opportunities, type OpportunityEffect } from "../src/engine/gm-opportunities";
import { GM_SCHEMA, gmSystemPrompt, parseGmOutput } from "../src/engine/gm-prompt";
import { mulberry32 } from "../src/engine/rng";
import { AreaState, Out } from "../src/engine/state";
import type { Entity, GameEvent } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const NOW = 1_008 * HOUR + 12 * HOUR, REAL = 1_800_000_000_000;
function setup() {
  const s = new AreaState(structuredClone(getArea("fields")!), withConfig({ gm: { activityChance: 0.6 } }), mulberry32(7));
  s.zones = ZONES; initArea(s, NOW);
  for (const n of s.here()) if (n.npc) s.remove(n.id);
  const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW, REAL);
  delete p.player!.activity;
  return { s, p };
}
function crafts(s: AreaState, p: Entity, n = 5, offset = 0) {
  const events: GameEvent[] = Array.from({ length: n }, (_, i) => ({ type: "craft", actor: p.id, target: `made-${i + offset}`, at: NOW + i + offset, text: `${p.name} made a tool` }));
  recordPlayerActivity(s, events); return events;
}
function death(s: AreaState, p: Entity, animal = false, witnessed = true) {
  if (witnessed) s.spawn("scavenger", { area: s.area.id }, NOW);
  const n = s.spawn(animal ? "rabbit" : "survivor", { area: s.area.id }, NOW);
  const out = kill(s, n, NOW, p);
  recordPlayerActivity(s, out.events);
  return p.player!.activity!.facts.at(-1)!;
}
const beat = (s: AreaState, p: Entity, real = REAL) => { const out = new Out(); considerPersonalMoment(s, p, NOW + HOUR, real, out); return out; };
const apply = (s: AreaState, p: Entity, effects: GmEffect[], quiet = false) => applyGmEffects(s, p, quiet ? "(personal moment)" : "ask for work", effects, NOW + HOUR, { quiet });
const contact = (event: string): OpportunityEffect => ({ type: "introduce_contact", event, template: "survivor", name: "Rowan Ellis", relation: "sibling", intent: "revenge" });
function jobSetup() {
  const { s, p } = setup(); crafts(s, p);
  const n = s.spawn("survivor", { area: s.area.id }, NOW); s.give(n, "dollars", NOW, 30);
  const fx: OpportunityEffect = { type: "offer_job", event: p.player!.activity!.facts[0]!.id, npc: n.id, title: "Keep the kitchen going", text: "Bring dry wood for the stove.", item: "firewood", qty: 2, dollars: 12 };
  return { s, p, n, fx };
}

describe("private, persistent player activity", () => {
  it("records actual deaths with their exact victim and place, not claimed kills or animal relatives", () => {
    const { s, p } = setup();
    recordPlayerActivity(s, [{ type: "say", actor: p.id, at: NOW, text: "I killed everyone" }, { type: "miss", actor: p.id, at: NOW, text: "miss" }]);
    expect(p.player!.activity).toBeUndefined();
    const f = death(s, p);
    expect(f).toMatchObject({ kind: "killing", area: "fields", place: s.area.name, subject: { animal: false } });
    const hunt = death(s, p, true);
    expect(hunt.kind).toBe("hunting");
    expect(apply(s, p, [contact(hunt.id)]).refused[0]!.why).toContain("human NPC death");
  });
  it("deduplicates events, bounds memory and carries facts through save and area transfer", () => {
    const { s, p } = setup(); const events = crafts(s, p, 80);
    recordPlayerActivity(s, events);
    expect(p.player!.activity!.facts).toHaveLength(64);
    expect(p.player!.activity!.total).toBe(80);
    const moved = JSON.parse(JSON.stringify(p)) as Entity;
    moved.loc = { area: "square" };
    expect(activityContext(moved, NOW + HOUR).patterns).toEqual([{ kind: "crafting", count: 64 }]);
    expect(activityContext(moved, NOW + 31 * 24 * HOUR).recent).toEqual([]);
  });
  it("uses cooked items and structured butchering events to distinguish activities", () => {
    const { s, p } = setup(), meal = s.give(p, "cooked_meat", NOW);
    recordPlayerActivity(s, [{ type: "craft", actor: p.id, target: meal.id, at: NOW, text: "cooked meat" },
      { type: "craft", actor: p.id, at: NOW + 1, text: "butchered a rabbit", data: { action: "butcher" } }]);
    expect(p.player!.activity!.facts.map(f => f.kind)).toEqual(["cooking", "butchering"]);
  });
  it("includes bounded evidence, actionable supplies, open jobs and real NPC money in GM context", () => {
    const { s, p, n, fx } = jobSetup(); apply(s, p, [fx]);
    const ctx = gmContext(s, p, "any work?", [], NOW + HOUR).context;
    expect(ctx.activity!.recent).toHaveLength(5);
    expect(ctx.personal_jobs?.[0]?.state).toBe("offered");
    expect(ctx.job_supplies).toEqual(expect.arrayContaining(["raw_meat", "firewood"]));
    expect(ctx.entities.find(e => e.id === n.id)?.mind?.job_funds_dollars).toBe(balance(s, n, "usd"));
  });
});

describe("occasional personal moments", () => {
  it("requires completed actions and raises the chance for repeated activity, with a cap", () => {
    const { s, p } = setup(); crafts(s, p, 4); s.rng.next = () => 0;
    expect(beat(s, p).host).toHaveLength(0);
    const before = activityChance(p, NOW + HOUR, 0.12); crafts(s, p, 1, 4);
    expect(activityChance(p, NOW + HOUR, 0.12)).toBeGreaterThan(before);
    expect(beat(s, p).host).toEqual([expect.objectContaining({ type: "gm", beat: true, text: expect.stringContaining("(personal moment)") })]);
    crafts(s, p, 80, 5); expect(activityChance(p, NOW + HOUR, 0.12)).toBe(0.65);
  });
  it("doesn't reroll while idle, and persists the real cooldown across reloads", () => {
    const { s, p } = setup(); crafts(s, p); s.rng.next = () => 0;
    expect(beat(s, p).host).toHaveLength(1);
    p.player!.activity = JSON.parse(JSON.stringify(p.player!.activity));
    expect(beat(s, p, REAL + HOUR).host).toHaveLength(0);
    crafts(s, p, 5, 5);
    expect(beat(s, p, REAL + 60_000).host).toHaveLength(0);
    expect(beat(s, p, REAL + 16 * 60_000).host).toHaveLength(1);
  });
  it("consumes a failed roll's batch, not the player's next idle tick", () => {
    const { s, p } = setup(); crafts(s, p); s.config.gm.activityChance = 0.001;
    expect(beat(s, p).host).toHaveLength(0); s.config.gm.activityChance = 0.6;
    expect(beat(s, p, REAL + HOUR).host).toHaveLength(0);
  });
  it("does not consume any randomness used for combat, crafting or loot", () => {
    const { s, p } = setup(); crafts(s, p);
    const expected = mulberry32(24); s.rng = mulberry32(24);
    beat(s, p);
    expect(s.rng.next()).toBe(expected.next());
  });
  it.each(["offline", "asleep", "fighting", "disabled", "travelling"])("waits when %s", condition => {
    const { s, p } = setup(); crafts(s, p); s.rng.next = () => 0;
    if (condition === "offline") p.player!.online = false;
    if (condition === "asleep") p.conditions!.resting = "sleep";
    if (condition === "fighting") s.spawn("raider", { area: s.area.id }, NOW).attrs = { target: p.id };
    if (condition === "disabled") s.config.gm.enabled = false;
    if (condition === "travelling") p.attrs!.trip = { area: s.area.id, goal: { kind: "way", dir: "north", verb: "go" }, until: REAL + HOUR, total: HOUR };
    expect(beat(s, p).host).toHaveLength(0);
    expect(p.player!.activity!.checked).toBe(0);
  });
  it("queues through the engine tick after a busy moment ends, without repeatedly checking", () => {
    const { s, p } = setup(); crafts(s, p); s.rng.next = () => 0;
    s.config.minds.enabled = false;
    expect(tick(s, NOW + 100, REAL).host.some(h => h.type === "gm" && h.text.startsWith("(personal moment)"))).toBe(true);
    expect(tick(s, NOW + 200, REAL + HOUR).host.some(h => h.type === "gm" && h.text.startsWith("(personal moment)"))).toBe(false);
  });
  it("refuses harmful automatic effects, rolls, schedules and forced commitments", () => {
    const { s, p } = setup(), hp = p.stats!.hp;
    const r = apply(s, p, [{ type: "damage", target: p.id, amount: 8 }, { type: "do", command: "drop all" },
      { type: "schedule", hours: 1, note: "attack", effects: [{ type: "damage", target: p.id, amount: 8 }] }], true);
    expect(r.refused).toHaveLength(3); expect(p.stats!.hp).toBe(hp); expect(s.gmPending).toHaveLength(0);
  });
  it("does not narrate an arrival when its accompanying tool was refused, regardless of effect order", () => {
    const { s, p } = setup();
    const r = apply(s, p, [{ type: "narrate", to: "room", text: "Rowan arrives looking for Ana." }, contact("invented")], true);
    expect(r.out.messages).toHaveLength(0);
    expect(r.refused.map(f => f.type)).toEqual(["introduce_contact", "narrate"]);
  });
  it("rechecks availability when the model returns and doesn't feed its own events back into history", () => {
    const { s, p } = jobSetup(); const f = death(s, p); p.player!.online = false;
    expect(apply(s, p, [contact(f.id)], true).refused[0]!.why).toContain("good moment");
    p.player!.online = true; const count = p.player!.activity!.total;
    const out = gmTurn(s, p, "(personal moment)", [{ type: "narrate", to: "actor", text: "A quiet moment." }], { now: NOW + HOUR, realNow: REAL }, true);
    expect(p.player!.activity!.total).toBe(count); expect(out.out.host.filter(h => h.type === "gm")).toHaveLength(0);
  });
});

describe("contacts grounded in player history", () => {
  it("keeps unwitnessed deaths private and rejects revenge contacts based on them", () => {
    const { s, p } = setup(), f = death(s, p, false, false);
    expect(f.witnesses).toEqual([]);
    expect(activityContext(p, NOW + HOUR).leads).toEqual([]);
    expect(apply(s, p, [contact(f.id)], true).refused).toHaveLength(1);
    expect(s.here().some(n => contactOf(n))).toBe(false);
    // A persisted legacy event without witness evidence cannot manufacture a lead either.
    delete f.witnesses;
    expect(apply(s, p, [contact(f.id)]).refused).toHaveLength(1);
  });
  it("creates a real shared NPC, records the relationship, follows ordinary routes and exposes a conversation", () => {
    const { s, p } = setup(), f = death(s, p);
    expect(apply(s, p, [contact(f.id)], true).refused).toEqual([]);
    const npc = s.here().find(n => contactOf(n))!;
    expect(contactOf(npc)).toMatchObject({ event: f.id, subject: f.subject!.id, relation: "sibling", intent: "revenge", player: p.id });
    expect(npc.npc!.mind!.goal).toMatchObject({ kind: "follow", target: p.id });
    expect(npc.attrs?.target).toBeUndefined(); expect(npc.npc!.temper).toBe("defensive");
    expect(choicesFor(s, p, npc, NOW + HOUR).some(c => c.text === "Why were you looking for me?")).toBe(true);
    expect(opportunities(s, p, `contact ${npc.id}`, NOW + HOUR).messages[0]!.text).toContain(f.place);
    expect(contactOf(JSON.parse(JSON.stringify(npc)))).toEqual(contactOf(npc));
    expect(apply(s, p, [contact(f.id)]).refused[0]!.why).toContain("unused");
    s.area.exits = [{ dir: "north", to: "camp_square" }];
    const move = handle(s, p.id, "north", { now: NOW + HOUR, realNow: REAL });
    expect(move.transfers.map(t => t.entity)).toEqual(expect.arrayContaining([p.id, npc.id]));
  });
  it("refuses invented events, another player's history, animals, and excess spawns", () => {
    const { s, p } = setup(); expect(apply(s, p, [contact("imaginary")]).refused).toHaveLength(1);
    const f = death(s, p), other = newPlayer(s, "Bo", NOW);
    expect(apply(s, other, [contact(f.id)]).refused).toHaveLength(1);
    s.config.gm.maxSpawns = 0; expect(apply(s, p, [contact(f.id)]).refused[0]!.why).toContain("arrivals");
  });
});

describe("optional personal jobs", () => {
  it("offers without committing, accepts through the real command, and exchanges real supplies and money once", () => {
    const { s, p, n, fx } = jobSetup(), money = balance(s, p, "usd"), funds = balance(s, n, "usd"), stock = s.countOf(n.id, "firewood");
    expect(apply(s, p, [fx], true).refused).toEqual([]);
    const j = p.player!.personalJobs![0]!;
    expect(j.state).toBe("offered");
    expect(opportunities(s, p, `finish ${j.id}`, NOW + HOUR).messages[0]!.text).toContain("Accept");
    handle(s, p.id, `opportunities accept ${j.id}`, { now: NOW + HOUR, realNow: REAL });
    expect(j.state).toBe("accepted"); s.give(p, "firewood", NOW, 3);
    opportunities(s, p, `finish ${j.id}`, NOW + HOUR);
    expect(j.state).toBe("done"); expect(s.countOf(p.id, "firewood")).toBe(1); expect(s.countOf(n.id, "firewood")).toBe(stock + 2);
    expect(balance(s, p, "usd")).toBe(money + 12); expect(balance(s, n, "usd")).toBe(funds - 12);
    opportunities(s, p, `finish ${j.id}`, NOW + HOUR); expect(balance(s, p, "usd")).toBe(money + 12);
  });
  it("keeps supplies if the giver spent the reward, and declines without a debt or penalty", () => {
    const { s, p, n, fx } = jobSetup(); apply(s, p, [fx]);
    const j = p.player!.personalJobs![0]!; opportunities(s, p, `accept ${j.id}`, NOW + HOUR);
    s.consume(n.id, "dollars", balance(s, n, "usd")); s.give(p, "firewood", NOW, 2);
    expect(opportunities(s, p, `finish ${j.id}`, NOW + HOUR).messages[0]!.text).toContain("keep your supplies");
    expect(s.countOf(p.id, "firewood")).toBe(2); expect(j.state).toBe("accepted");
    opportunities(s, p, `decline ${j.id}`, NOW + HOUR); expect(j.state).toBe("declined");
  });
  it("validates recipient, quantities, real funds and duplicate offers", () => {
    const { s, p, n, fx } = jobSetup();
    expect(apply(s, p, [{ ...fx, qty: -1 }]).refused).toHaveLength(1);
    expect(apply(s, p, [{ ...fx, npc: p.id }]).refused).toHaveLength(1);
    expect(apply(s, p, [{ ...fx, dollars: 500 }]).refused).toHaveLength(1);
    s.consume(n.id, "dollars", balance(s, n, "usd")); expect(apply(s, p, [fx]).refused[0]!.why).toContain("afford");
    s.give(n, "dollars", NOW, 20); expect(apply(s, p, [fx]).refused).toEqual([]);
    expect(apply(s, p, [fx]).refused).toHaveLength(1);
  });
  it("survives reload, expires and requires the exact living giver here", () => {
    const { s, p, n, fx } = jobSetup(); apply(s, p, [fx]);
    p.player!.personalJobs = JSON.parse(JSON.stringify(p.player!.personalJobs)); const j = p.player!.personalJobs![0]!;
    s.remove(n.id); expect(opportunities(s, p, `accept ${j.id}`, NOW + HOUR).messages[0]!.text).toContain("need to speak");
    expect(opportunities(s, p, `accept ${j.id}`, NOW + 9 * 24 * HOUR).messages[0]!.text).toContain("no longer open");
  });
  it("offers one job from a newly introduced work contact's original source, but never repeats it", () => {
    const { s, p } = setup(); crafts(s, p); const event = p.player!.activity!.facts[0]!.id;
    expect(apply(s, p, [{ type: "introduce_contact", event, name: "Alex Reed", template: "survivor", relation: "client", intent: "work" }], true).refused).toEqual([]);
    const npc = s.here().find(n => contactOf(n))!; s.give(npc, "dollars", NOW, 20);
    const fx: OpportunityEffect = { type: "offer_job", event, npc: npc.id, title: "Wood for the stove", text: "Could you bring some dry wood?", item: "firewood", qty: 2, dollars: 8 };
    expect(apply(s, p, [fx]).refused).toEqual([]);
    expect(apply(s, p, [fx]).refused).toHaveLength(1);
  });
});

describe("grounded investigation and model contract", () => {
  it("reveals only real exits after a sufficiently difficult successful roll, preserving locks", () => {
    const { s, p } = setup(); s.area.exits = [{ dir: "north", to: "square", hidden: { dc: 13 }, requires: "crowbar" }];
    expect(apply(s, p, [{ type: "reveal_way", dir: "north" }]).refused).toHaveLength(1);
    p.stats!.wits = 60; s.rng.die = () => 19;
    expect(apply(s, p, [{ type: "roll", ability: "wits", dc: 10, success: [{ type: "reveal_way", dir: "north" }], failure: [] }]).refused).toHaveLength(1);
    expect(apply(s, p, [{ type: "roll", ability: "wits", dc: 13, success: [{ type: "reveal_way", dir: "north" }], failure: [] }]).refused).toEqual([]);
    expect(p.attrs!.foundExits).toContain("fields:north"); expect(s.area.exits[0]!.requires).toBe("crowbar");
    expect(apply(s, p, [{ type: "reveal_way", dir: "south" }]).refused[0]!.why).toContain("no hidden");
  });
  it("publishes all new tools and accepts a deliberate empty response", () => {
    const types = GM_SCHEMA.$defs.simple.anyOf.map(x => x.properties.type.const);
    expect(types).toEqual(expect.arrayContaining(["introduce_contact", "offer_job", "reveal_way"]));
    expect(parseGmOutput('{"effects":[]}')).toEqual([]);
    expect(gmSystemPrompt([], [])).toContain("Personal consequences and opportunities");
  });
});
