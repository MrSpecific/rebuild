import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { arrive, handle, initArea, login, logout, newPlayer, tick } from "../src/engine/engine";
import { applyGmEffects, gmContext, type GmEffect, type GmEffort, type GmSchedule } from "../src/engine/gm";
import { plain } from "../src/engine/markup";
import { opinionOf } from "../src/engine/relationships";
import { PLOTS, stageFlag } from "../src/engine/quests";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const DAY = 24 * HOUR;
const T0 = 1_008 * HOUR + 12 * HOUR; // noon
function area(id = "fields") {
  const s = new AreaState({ ...getArea(id)!, spawns: [] }, withConfig(), mulberry32(7));
  s.zones = ZONES;
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  return s;
}
function player(s: AreaState, name: string): Entity {
  const p = newPlayer(s, name, T0);
  login(s, p.id, T0);
  return p;
}
const ctx = (now: number) => ({ now, realNow: now });
const said = (o: { messages: { text: string }[] }) => o.messages.map((m) => plain(m.text)).join("\n");
const why = (r: { refused: { why: string }[] }) => r.refused.map((x) => x.why);

/** Ana ties someone up with the ordinary command. */
function captive(s: AreaState, ana: Entity, template = "scavenger") {
  const npc = s.spawn(template, { area: s.area.id }, T0);
  npc.conditions = { ...npc.conditions, unconsciousUntil: T0 + 10 * MINUTE };
  s.give(ana, "rope", T0);
  const out = handle(s, ana.id, `tie #${npc.id}`, ctx(T0));
  expect(npc.conditions?.bound).toBe(true);
  return { npc, out };
}

describe("captives", () => {
  it.each(["raider", "rust_scout", "highway_bandit", "drifter", "old_tom"])("a %s left tied up starves, and whoever left them answers for it", (template) => {
    const s = area();
    const ana = player(s, "Ana");
    const { npc } = captive(s, ana, template);
    logout(s, ana.id, T0 + HOUR);
    const back = login(s, ana.id, T0 + 12 * DAY);
    expect(s.get(npc.id)).toBeUndefined();
    expect(said(back)).toMatch(/where you left them/);
    expect(ana.player!.deeds!.some((d) => d.kind === "violence" && /tied up to die/.test(d.text))).toBe(true);
    // Only once.
    const n = ana.player!.deeds!.length;
    logout(s, ana.id, T0 + 12 * DAY + MINUTE);
    login(s, ana.id, T0 + 12 * DAY + HOUR);
    expect(ana.player!.deeds!.length).toBe(n);
  });

  it("live on what they're given, even from the one who tied them", () => {
    const s = area();
    const ana = player(s, "Ana");
    const { npc } = captive(s, ana);
    for (let d = 1; d <= 12; d++) {
      const now = T0 + d * DAY;
      ana.updatedAt = now;
      s.give(ana, "canned_food", now);
      s.give(ana, "water_bottle", now, 3);
      handle(s, ana.id, `give beans to #${npc.id}`, ctx(now));
      handle(s, ana.id, `give water to #${npc.id}`, ctx(now));
      expect(s.get(npc.id), `day ${d}`).toBeDefined();
    }
    expect(npc.needs!.hunger).toBeLessThan(60);
  });

  it("say nothing out loud when it's only being decided what will come of it", () => {
    const s = area();
    const ana = player(s, "Ana");
    const r = applyGmEffects(s, ana, "(left bound) Ana has just tied up x", [{ type: "narrate", to: "actor", text: "They glare." }], T0, { quiet: true });
    expect(r.out.messages).toEqual([]);
  });

  it("asks the game master once what may come of it, but not about animals", () => {
    const s = area();
    const ana = player(s, "Ana");
    const { npc, out } = captive(s, ana);
    expect(out.host.find((h) => h.type === "gm")).toMatchObject({ beat: true, text: expect.stringContaining(`(left bound)`) });
    expect(out.host.find((h) => h.type === "gm")).toMatchObject({ text: expect.stringContaining(npc.id) });
    expect(captive(s, ana, "feral_dog").out.host.filter((h) => h.type === "gm")).toHaveLength(0);
  });

  const rescue = (id: string): GmSchedule => ({
    type: "schedule", hours: 6, note: "friends come looking", only_if: { target: id, state: "bound" },
    effects: [
      { type: "narrate", to: "room", text: "Two figures cut the ropes." },
      { type: "set_condition", target: id, condition: "bound", value: false },
      { type: "npc_opinion", npc: id, delta: -20, why: "left me tied to a post" },
      { type: "npc_leave", npc: id },
    ],
    aftermath: "Cut rope lies in the dirt, and boot prints lead away.",
  });

  it("are rescued in time when friends were due before hunger, though nobody was there to see", () => {
    const s = area();
    const ana = player(s, "Ana");
    const { npc } = captive(s, ana);
    const before = opinionOf(npc, ana, T0);
    expect(why(applyGmEffects(s, ana, "(left bound)", [rescue(npc.id)], T0, { quiet: true }))).toEqual([]);
    logout(s, ana.id, T0 + HOUR);
    const back = login(s, ana.id, T0 + 12 * DAY);
    // They walked out alive, by themselves, remembering who did it.
    expect(back.transfers.map((x) => x.entity)).toContain(npc.id);
    expect(npc.conditions?.bound).toBeUndefined();
    expect(npc.stats!.hp).toBeGreaterThan(0);
    expect(opinionOf(npc, ana, T0)).toBeLessThan(before);
    expect(said(back)).not.toContain("Two figures");
  });

  it("leave a trace of it for whoever comes within a few days", () => {
    const s = area();
    const ana = player(s, "Ana");
    const { npc } = captive(s, ana);
    applyGmEffects(s, ana, "x", [rescue(npc.id)], T0, { quiet: true });
    logout(s, ana.id, T0 + HOUR);
    const back = login(s, ana.id, T0 + 2 * DAY);
    expect(said(back)).toContain("Cut rope lies in the dirt");
  });

  it("are rescued on the admin's clock too", () => {
    const s = area();
    const ana = player(s, "Ana");
    const { npc } = captive(s, ana);
    applyGmEffects(s, ana, "x", [rescue(npc.id)], T0, { quiet: true });
    handle(s, ana.id, "@advance 12", { now: T0 + MINUTE, realNow: T0 + MINUTE, admin: { areaIds: [] } } as never);
    expect(npc.conditions?.bound).toBeUndefined();
    expect(s.gmPending).toHaveLength(0);
  });

  it("aren't rescued if they were already let go", () => {
    const s = area();
    const ana = player(s, "Ana");
    const { npc } = captive(s, ana);
    applyGmEffects(s, ana, "x", [rescue(npc.id)], T0, { quiet: true });
    handle(s, ana.id, `untie #${npc.id}`, ctx(T0 + HOUR));
    const later = tick(s, T0 + 7 * HOUR);
    expect(said(later)).not.toContain("Two figures");
    expect(Object.values(s.traces)).toHaveLength(0);
    expect(s.gmPending).toHaveLength(0);
  });
});

describe("narration", () => {
  it("makes a button of a way that really leads out, and of nothing else", () => {
    const s = area();
    const ana = player(s, "Ana");
    const tell = (text: string) => applyGmEffects(s, ana, "x", [{ type: "narrate", to: "actor", text }], T0).out.messages[0]!.text;
    expect(tell("Boot prints lead north, then fade.")).toContain("lead ⟦dir|north⟧,");
    expect(tell("A north wind cuts across to the north wall.")).not.toContain("⟦dir");
    expect(tell("The road leads southeast.")).not.toContain("⟦dir");
  });
});

describe("notes", () => {
  it("come back in the context, and show when someone looks", () => {
    const s = area();
    const ana = player(s, "Ana");
    const npc = s.spawn("scavenger", { area: s.area.id }, T0);
    applyGmEffects(s, ana, "x", [
      { type: "set_attr", target: npc.id, key: "promise", value: "will wait by the gate until dark" },
      { type: "set_attr", target: ana.id, key: "disguise", value: "raider colours", seen: "A strip of red cloth is tied round one arm." },
    ], T0);
    const c = gmContext(s, ana, "x", [], T0).context;
    expect(c.entities.find((e) => e.id === npc.id)!.notes).toEqual({ promise: "will wait by the gate until dark" });
    expect(c.actor.notes).toEqual({ disguise: "raider colours" });
    const bo = player(s, "Bo");
    expect(said(handle(s, bo.id, "look ana", ctx(T0)))).toContain("strip of red cloth");
    applyGmEffects(s, ana, "x", [{ type: "set_attr", target: ana.id, key: "disguise", value: "" }], T0);
    expect(said(handle(s, bo.id, "look ana", ctx(T0)))).not.toContain("red cloth");
    expect(gmContext(s, ana, "x", [], T0).context.actor.notes).toBeUndefined();
  });

  it("can't reach the engine's own marks, and the oldest drop off", () => {
    const s = area();
    const ana = player(s, "Ana");
    const r = applyGmEffects(s, ana, "x", ["tunable", "gm_seen", "spawned"].map((key) => ({ type: "set_attr" as const, target: ana.id, key, value: ana.id })), T0);
    expect(r.applied).toEqual([]);
    for (let i = 0; i < 9; i++) applyGmEffects(s, ana, "x", [{ type: "set_attr", target: ana.id, key: `k${i}`, value: "v" }], T0);
    expect(Object.keys(gmContext(s, ana, "x", [], T0).context.actor.notes!)).toEqual(["k3", "k4", "k5", "k6", "k7", "k8"]);
  });
});

describe("changes to a place", () => {
  it("are there for everyone, replaceable, undoable, capped, and fade", () => {
    const s = area();
    const ana = player(s, "Ana");
    const put = (key: string, text: string, days = 2) => applyGmEffects(s, ana, "paint", [{ type: "change_place", key, text, days }], T0);
    put("mural", "A white bird is painted across the shed.");
    const bo = player(s, "Bo");
    expect(said(handle(s, bo.id, "look", ctx(T0)))).toContain("A white bird");
    put("mural", "A black bird is painted across the shed.");
    const again = said(handle(s, bo.id, "look", ctx(T0)));
    expect(again).toContain("A black bird");
    expect(again).not.toContain("A white bird");
    expect(gmContext(s, bo, "x", [], T0).context.area.changes).toEqual(["A black bird is painted across the shed."]);
    // Saved with the area.
    const s2 = area();
    s2.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    expect(Object.keys(s2.traces)).toHaveLength(1);
    expect(why(put("mural", ""))).toEqual([]);
    expect(Object.keys(s.traces)).toHaveLength(0);
    for (let i = 0; i < 8; i++) put(`c${i}`, `Change number ${i}.`);
    expect(Object.keys(s.traces)).toHaveLength(s.config.gm.maxPlaceChanges);
    expect(said(handle(s, bo.id, "look", ctx(T0 + 3 * DAY)))).not.toContain("Change number");
  });

  it("can block a way with a weak barricade that isn't worth salvaging, never somewhere safe", () => {
    const s = area();
    const ana = player(s, "Ana");
    const dir = s.area.exits[0]!.dir;
    const block: GmEffect = { type: "block_way", dir, what: "a heap of fence posts" };
    expect(why(applyGmEffects(s, ana, "x", [block], T0))).toEqual([]);
    expect(said(handle(s, ana.id, "look", ctx(T0)))).toContain("heap of fence posts blocking the way");
    expect(why(applyGmEffects(s, ana, "x", [block], T0))[0]).toMatch(/already barricaded/);
    const planks = s.countOf(ana.id, "plank");
    handle(s, ana.id, "dismantle", ctx(T0));
    expect(s.countOf(ana.id, "plank")).toBe(planks);
    s.area = { ...s.area, safe: true };
    expect(why(applyGmEffects(s, ana, "x", [block], T0))).toHaveLength(1);
  });
});

describe("efforts", () => {
  const dig = (progress: number, name = "dig out the cellar"): GmEffort => ({
    type: "effort", name, total: 4, progress, look: "A pit gapes by the wall, half dug.",
    effects: [{ type: "build", op: "room", dir: "down", name: "The Dug-Out Cellar", desc: "A low cellar smelling of clay, its beams still sound." }],
  });

  it("take several goes, by anyone, cost energy, show half done, and pay off at the end", () => {
    const s = area();
    s.area = { ...s.area, exits: s.area.exits.filter((x) => x.dir !== "down") };
    const ana = player(s, "Ana");
    const bo = player(s, "Bo");
    const energy = ana.needs!.energy!;
    expect(applyGmEffects(s, ana, "dig", [dig(2)], T0).out.host).toHaveLength(0);
    expect(ana.needs!.energy).toBe(energy - s.config.gm.effortEnergy);
    expect(said(handle(s, bo.id, "look", ctx(T0)))).toContain("half dug");
    // Not twice in a row.
    expect(why(applyGmEffects(s, ana, "dig", [dig(2)], T0 + MINUTE))).toEqual(["worked on it too recently"]);
    expect(gmContext(s, ana, "x", [], T0 + MINUTE).context.area.efforts![0]).toMatchObject({ done: 2, total: 4, helped: ["Ana"], actor_must_rest: true });
    // Kept across a save.
    const saved = JSON.parse(JSON.stringify(s.meta()));
    s.efforts = {};
    s.loadMeta(saved);
    const done = applyGmEffects(s, bo, "dig", [{ ...dig(2), effects: [] }], T0 + MINUTE);
    expect(done.out.host[0]).toMatchObject({ type: "build", op: { op: "room", dir: "down", name: "The Dug-Out Cellar" } });
    expect(s.efforts).toEqual({});
    expect(said(handle(s, bo.id, "look", ctx(T0 + MINUTE)))).not.toContain("half dug");
  });

  it("leave something behind even when no result was named", () => {
    const s = area();
    const ana = player(s, "Ana");
    const bo = player(s, "Bo");
    const clear: GmEffort = { type: "effort", name: "clear the ditch", total: 2, progress: 1, effects: [] };
    applyGmEffects(s, ana, "x", [clear], T0);
    applyGmEffects(s, bo, "x", [clear], T0);
    expect(said(handle(s, bo.id, "look", ctx(T0)))).toContain("clear the ditch");
  });

  it("are limited per place, and need some strength left", () => {
    const s = area();
    const ana = player(s, "Ana");
    for (let i = 0; i < 5; i++) applyGmEffects(s, ana, "x", [dig(1, `job ${i}`)], T0);
    expect(Object.keys(s.efforts)).toHaveLength(s.config.gm.maxEfforts);
    ana.needs!.energy = 2;
    expect(why(applyGmEffects(s, ana, "x", [dig(1, "job 0")], T0 + HOUR))).toEqual(["too tired"]);
  });

  it("can sit inside a roll's branches, as a schedule can", () => {
    const s = area();
    const ana = player(s, "Ana");
    const both = [dig(1), { type: "schedule" as const, hours: 1, note: "dust draws eyes", effects: [{ type: "spawn_npc" as const, template: "rabbit" }] }];
    const r = applyGmEffects(s, ana, "dig", [{ type: "roll", ability: "str", dc: 10, success: both, failure: both }], T0);
    expect(r.applied.slice(1)).toEqual(["effort", "schedule"]);
  });
});

describe("people", () => {
  it("leave by ordinary ways, unless bound, owned or keeping a post", () => {
    const s = area();
    const ana = player(s, "Ana");
    const go = (e: Entity) => applyGmEffects(s, ana, "x", [{ type: "npc_leave", npc: e.id }], T0);
    const free = s.spawn("scavenger", { area: s.area.id }, T0);
    expect(go(free).out.transfers[0]!.entity).toBe(free.id);
    const tied = s.spawn("scavenger", { area: s.area.id }, T0);
    tied.conditions = { bound: true };
    expect(why(go(tied))).toEqual(["they can't walk"]);
    expect(why(go(s.spawn("old_tom", { area: s.area.id }, T0)))).toEqual(["they have a post to keep"]);
  });

  it("take on allowed statuses, and hear about small deeds now and then", () => {
    const s = area();
    const ana = player(s, "Ana");
    const deed: GmEffect = { type: "deed", kind: "kindness", text: "You buried the dead at the crossing.", size: 50 };
    const r = applyGmEffects(s, ana, "x", [
      { type: "status", target: ana.id, status: "heartened" }, { type: "status", target: ana.id, status: "well_fed" }, deed, deed,
    ], T0);
    expect(r.applied).toEqual(["status", "deed"]);
    expect(ana.statuses?.heartened).toBeDefined();
    expect(ana.player!.deeds!.at(-1)).toMatchObject({ kind: "kindness", text: "buried the dead at the crossing", delta: 6 });
    expect(why(applyGmEffects(s, ana, "x", [deed], T0 + HOUR))).toHaveLength(1);
  });

  it("a player walking in finds what happened while the place was empty", () => {
    const s = area();
    const ana = player(s, "Ana");
    applyGmEffects(s, ana, "x", [{ type: "schedule", hours: 3, note: "the lean shed falls", effects: [{ type: "narrate", to: "room", text: "The shed groans and folds." }], aftermath: "The old shed has fallen in on itself." }], T0);
    logout(s, ana.id, T0 + HOUR);
    const bo = newPlayer(s, "Bo", T0);
    bo.player!.online = true;
    bo.updatedAt = T0 + DAY;
    const out = arrive(s, bo.id, T0 + DAY);
    expect(said(out)).not.toContain("groans");
    expect(said(handle(s, bo.id, "look", ctx(T0 + DAY)))).toContain("fallen in on itself");
  });
});

describe("world plots", () => {
  it("are in the context, and improvised help counts once in a while, only where it's needed", () => {
    const [def, stage] = Object.values(PLOTS).flatMap((d) => Object.values(d.stages).map((st) => [d, st] as const))
      .find(([, st]) => st.text && st.next.some((n) => n.when.type === "aid"))!;
    const next = stage.next.find((n) => n.when.type === "aid")!.when as { track: string };
    const base = Object.keys(def.zones ? { [def.zones[0]!]: 1 } : { portland: 1 })[0]!;
    const s = area();
    s.area = { ...s.area, zone: base };
    s.worldFlags[stageFlag(def.id)] = stage.id;
    const ana = player(s, "Ana");
    expect(gmContext(s, ana, "x", [], T0).context.area).toMatchObject({ going_on: [stage.text], tracks: [next.track] });
    const help = (now: number, track = next.track) => applyGmEffects(s, ana, "haul sandbags", [{ type: "aid", track }], now);
    expect(help(T0).out.events.find((e) => e.type === "aid")).toMatchObject({ data: { track: next.track, points: 1, name: "ana" } });
    expect(why(help(T0 + HOUR))).toEqual(["helped too recently"]);
    expect(why(help(T0 + 3 * HOUR))).toEqual([]);
    expect(why(help(T0 + 6 * HOUR, "made_up"))[0]).toMatch(/nobody here needs help/);
    s.area = { ...s.area, zone: "elsewhere" };
    if (def.zones) expect(why(help(T0 + 9 * HOUR))[0]).toMatch(/nobody here needs help/);
  });
});
