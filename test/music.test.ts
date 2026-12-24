import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, login, newPlayer } from "../src/engine/engine";
import { GEAR } from "../src/engine/gear-uses";
import { ensureMind } from "../src/engine/minds";
import { HARMONICA_LINES, musicTaste, playHarmonica } from "../src/engine/music";
import { opinionOf } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity, NpcBrain } from "../src/engine/types";

const NOW = 1_000 * HOUR;
function setup(taste: NpcBrain["musicTaste"] = "enjoys") {
  const s = new AreaState({ id: "spot", name: "Spot", desc: "A spot.", tags: ["lit"], outdoor: true, region: "pdx",
    exits: [{ dir: "north", to: "next" }], scenery: [] }, withConfig(), scripted([20]));
  const me = newPlayer(s, "Ana", NOW);
  login(s, me.id, NOW);
  s.give(me, "harmonica", NOW);
  const npc = s.spawn("survivor", { area: "spot" }, NOW);
  npc.npc!.musicTaste = taste;
  npc.npc!.roams = true;
  const mind = ensureMind(s, npc, NOW);
  mind.mood = 0;
  const play = (at = NOW, performer = me) => playHarmonica(s, performer, at, GEAR.tuneHours);
  return { s, me, npc, mind, play };
}

describe("harmonica performances", () => {
  it("keeps player and room descriptions paired, with varied text even during cooldown", () => {
    const g = setup();
    const heard: string[] = [];
    for (let i = 0; i < 20; i++) {
      const out = handle(g.s, g.me.id, i % 2 ? "play a tune on the harmonica" : "use harmonica", { now: NOW + i, realNow: NOW + i });
      const self = out.messages.find((m) => m.to !== "room" && HARMONICA_LINES.some(([line]) => line === m.text))!;
      expect(self).toBeDefined();
      const pair = HARMONICA_LINES.find(([line]) => line === self.text)!;
      expect(out.messages.some((m) => m.to === "room" && m.text === pair[1].replace("{name}", "Ana") && m.except?.includes(g.me.id))).toBe(true);
      expect(heard.slice(-3)).not.toContain(self.text);
      heard.push(self.text);
    }
    expect(new Set(heard).size).toBeGreaterThanOrEqual(8);
  });

  it("improves an appreciative listener's mood and regard once per cooldown", () => {
    const g = setup();
    const before = opinionOf(g.npc, g.me, NOW);
    g.play();
    expect(g.mind.mood).toBe(8);
    expect(opinionOf(g.npc, g.me, NOW)).toBe(before + 3);
    const other = newPlayer(g.s, "Bo", NOW);
    login(g.s, other.id, NOW);
    g.play(NOW + 1, other);
    g.play(NOW + 2);
    expect(g.mind.mood).toBe(8);
    expect(g.mind.relationships?.[other.id]).toBeUndefined();
    g.play(NOW + GEAR.tuneHours * HOUR);
    expect(g.mind.mood).toBe(16);
  });

  it("lets an indifferent listener carry on without awarding regard", () => {
    const g = setup("indifferent");
    const out = g.play();
    expect(g.mind.mood).toBe(0);
    expect(g.mind.relationships).toBeUndefined();
    expect(out.transfers).toHaveLength(0);
    expect(out.messages.some((m) => m.text.startsWith(g.npc.name.replace(/^./, (c) => c.toUpperCase())))).toBe(true);
  });

  it("lets friendship warm an indifferent response and a bad mood change an appreciative one", () => {
    const friendly = setup("indifferent");
    friendly.npc.npc!.baseOpinion = 80;
    friendly.play();
    expect(friendly.mind.mood).toBe(8);
    const troubled = setup("enjoys");
    troubled.mind.mood = -50;
    troubled.play();
    expect(troubled.mind.mood).toBe(-53);
    expect(troubled.mind.relationships).toBeUndefined();
  });

  it("moves a quiet-seeking wanderer normally, preserving home and population bookkeeping", () => {
    const g = setup("quiet");
    g.npc.npc!.spawnedBy = "spot:survivor";
    const out = g.play();
    expect(out.transfers).toEqual([{ entity: g.npc.id, to: "next", dir: "north" }]);
    expect(out.events.some((e) => e.type === "leave" && e.actor === g.npc.id)).toBe(true);
    expect(g.mind.trail).toEqual(["spot"]);
    expect(g.mind.home).toBe("spot");
    expect(g.s.away[g.npc.id]?.key).toBe("spot:survivor");
    expect(g.mind.mood).toBe(-3);
  });

  it.each(["stationary", "owned", "following", "patrol", "promise", "held goal", "recent arrival", "roam limit"])("keeps a %s listener in place", (reason) => {
    const g = setup("quiet");
    if (reason === "stationary") g.npc.npc!.roams = false;
    if (reason === "owned") g.npc.npc!.owner = g.me.name;
    if (reason === "following") g.mind.goal = { kind: "follow", target: g.me.id, since: NOW };
    if (reason === "patrol") g.mind.goal = { kind: "patrol", since: NOW };
    if (reason === "held goal") g.mind.goal = { kind: "rest", since: NOW, until: NOW + HOUR, by: "gm" };
    if (reason === "recent arrival") g.mind.movedAt = NOW;
    if (reason === "roam limit") g.mind.trail = ["a", "b", "c"];
    if (reason === "promise") g.mind.deals = [{ id: "promise", player: g.me.id, playerName: g.me.name,
      kind: "promise", text: "bring wood", at: NOW, due: NOW + HOUR, area: "spot" }];
    const out = g.play();
    expect(out.transfers).toHaveLength(0);
    expect(g.mind.mood).toBe(-3);
    expect(out.messages.some((m) => /leaves north|quieter spot|distance between/.test(m.text))).toBe(false);
  });

  it.each(["barricaded", "hidden", "locked", "no exits"])("does not send listeners through a %s way out", (kind) => {
    const g = setup("quiet");
    if (kind === "barricaded") g.s.worldFlags["barricade:next>spot"] = JSON.stringify({ by: "Someone", hp: 30, max: 30 });
    if (kind === "hidden") g.s.area.exits[0]!.hidden = { dc: 10 };
    if (kind === "locked") g.s.area.exits[0]!.requires = "key";
    if (kind === "no exits") g.s.area.exits = [];
    expect(g.play().transfers).toHaveLength(0);
    expect(g.mind.mood).toBe(-3);
  });

  it.each(["animal", "bound", "asleep", "unconscious", "dead", "hostile", "attacking", "attacked", "fleeing"])("does not distract a listener who is %s", (kind) => {
    const g = setup();
    if (kind === "animal") g.npc.npc!.role = "prey";
    if (kind === "bound") g.npc.conditions = { bound: true };
    if (kind === "asleep") g.npc.conditions = { resting: "sleep" };
    if (kind === "unconscious") g.npc.conditions = { unconsciousUntil: NOW + HOUR };
    if (kind === "dead") g.npc.conditions = { dead: true };
    if (kind === "hostile") g.npc.npc!.baseOpinion = -100;
    if (kind === "attacking") (g.npc.attrs ??= {}).target = "someone";
    if (kind === "attacked") (g.s.spawn("raider", { area: "spot" }, NOW).attrs ??= {}).target = g.npc.id;
    if (kind === "fleeing") g.mind.goal = { kind: "flee", since: NOW };
    expect(g.play().transfers).toHaveLength(0);
    expect(g.mind.mood).toBe(0);
    expect(g.npc.attrs?.musicHeardAt).toBeUndefined();
  });

  it("preserves taste, narration history and effect cooldowns through entity serialization", () => {
    const g = setup();
    g.play();
    for (const entity of [g.me, g.npc]) g.s.entities.set(entity.id, JSON.parse(JSON.stringify(entity)) as Entity);
    const savedMe = g.s.entities.get(g.me.id)!;
    const savedNpc = g.s.entities.get(g.npc.id)!;
    playHarmonica(g.s, savedMe, NOW + 1, GEAR.tuneHours);
    expect(savedNpc.npc!.mind!.mood).toBe(8);
    expect(savedMe.narration!["gear:harmonica"]!.count).toBe(2);
    const bo = newPlayer(g.s, "Bo", NOW);
    g.play(NOW + 2, bo);
    expect(savedNpc.npc!.mind!.mood).toBe(8);
    delete savedNpc.npc!.musicTaste;
    expect(musicTaste(JSON.parse(JSON.stringify(savedNpc)))).toBe(musicTaste(savedNpc));
    const tastes = new Set(Array.from({ length: 50 }, (_, i) => musicTaste({ ...savedNpc, id: `listener-${i}` })));
    expect(tastes).toEqual(new Set(["enjoys", "indifferent", "quiet"]));
  });
});
