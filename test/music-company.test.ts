import { describe, expect, it, vi } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { login, newPlayer } from "../src/engine/engine";
import { GEAR } from "../src/engine/gear-uses";
import { ensureMind } from "../src/engine/minds";
import { PLAYABLE_INSTRUMENTS, playInstrument } from "../src/engine/music";
import { joinMusic, musicCompanyChance } from "../src/engine/music-company";
import { opinionOf } from "../src/engine/relationships";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { getArea } from "../src/world/world";

const NOW = 1000 * HOUR;
function setup() {
  const s = new AreaState({ id: "spot", name: "A common room", desc: "Chairs around a table.", region: "r",
    outdoor: false, safe: true, musicSetting: "social", exits: [] }, withConfig(), mulberry32(5));
  const me = newPlayer(s, "Ana", NOW); login(s, me.id, NOW); s.give(me, "harmonica", NOW);
  const npc = s.spawn("survivor", { area: s.area.id }, NOW);
  npc.npc!.musicTaste = "enjoys";
  npc.npc!.persona = { version: 1, likes: [], dislikes: [], values: [], history: [] };
  npc.npc!.personality = { sociability: 0.9, aggression: 0 };
  const mind = ensureMind(s, npc, NOW); Object.assign(mind, { mood: 0, fear: 0, hunger: 20, boredom: 50 });
  return { s, me, npc, mind };
}
type Setup = ReturnType<typeof setup>;
const events = (out: ReturnType<typeof playInstrument>) => out.events.filter(e => e.data?.action === "join_music");
function willingTime(g: Setup, npc = g.npc, from = NOW): number {
  for (let i = 0; i < 200; i++) {
    const at = from + i * HOUR;
    if (joinMusic(g.s, npc, g.me, at, PLAYABLE_INSTRUMENTS)) return at;
  }
  throw new Error("No willing performance found");
}

describe("subtle NPC music participation", () => {
  it.each(Object.keys(PLAYABLE_INSTRUMENTS))("uses a personally carried %s without moving or duplicating it", id => {
    const g = setup(), item = g.s.give(g.npc, id, NOW);
    const at = willingTime(g), before = [...g.s.entities.keys()];
    const out = playInstrument(g.s, g.me, "harmonica", at, GEAR.tuneHours);
    expect(events(out)).toHaveLength(1);
    expect(events(out)[0]).toMatchObject({ actor: g.npc.id, target: g.me.id, data: { mode: "instrument", instrument: id } });
    expect(out.messages.filter(m => m.text === events(out)[0]!.text)).toHaveLength(1);
    expect(out.messages.map(m => m.text).join(" ")).not.toMatch(/\{player\}|\{instrument\}/);
    expect(g.s.get(item.id)?.loc.in).toBe(g.npc.id);
    expect([...g.s.entities.keys()]).toEqual(before);
    expect(g.mind.mood).toBe(8); // the ordinary listening benefit, not a second buff
    expect(g.mind.boredom).toBe(42);
    expect(g.mind.memories?.at(-1)?.text).toContain("joined in");
  });

  it("lets an NPC sing without an instrument, even if instruments are on sale or lying nearby", () => {
    const g = setup();
    g.npc.attrs = { ...g.npc.attrs, sells: ["banjo"], stock: { banjo: 3 } };
    g.s.spawn("fiddle", { area: g.s.area.id }, NOW);
    const at = willingTime(g);
    const out = playInstrument(g.s, g.me, "harmonica", at, GEAR.tuneHours);
    expect(events(out)[0]?.data?.mode).toBe("sing");
    expect(events(out)[0]?.text).toMatch(/sing|harmony|verse/);
    expect(g.npc.attrs.stock).toEqual({ banjo: 3 });
  });

  it("uses an accessible carried instrument but leaves closed bags and broken instruments alone", () => {
    const g = setup(), bag = g.s.give(g.npc, "belt_pouch", NOW);
    g.npc.equipment = { gear: { waist: bag.id } };
    const flute = g.s.spawn("tin_whistle", { in: bag.id }, NOW);
    bag.container!.closed = true;
    let at = willingTime(g);
    expect(joinMusic(g.s, g.npc, g.me, at, PLAYABLE_INSTRUMENTS)?.instrument).toBeUndefined();
    bag.container!.closed = false; at = willingTime(g);
    expect(joinMusic(g.s, g.npc, g.me, at, PLAYABLE_INSTRUMENTS)?.instrument?.id).toBe(flute.id);
    flute.durability = 0; at = willingTime(g);
    expect(joinMusic(g.s, g.npc, g.me, at, PLAYABLE_INSTRUMENTS)?.instrument).toBeUndefined();
  });

  it("makes joining occasional, more likely for sociable music lovers and in welcoming surroundings", () => {
    const g = setup();
    const chance = () => musicCompanyChance(g.s, g.npc, g.me, NOW, false);
    g.s.area.musicSetting = undefined; g.s.area.safe = false;
    const road = chance();
    g.s.area.safe = true; const shelter = chance();
    g.s.area.musicSetting = "social"; const hall = chance();
    expect(road).toBeLessThan(shelter); expect(shelter).toBeLessThan(hall);
    g.npc.npc!.personality!.sociability = 0.3; const reserved = chance();
    expect(reserved).toBeLessThan(hall);
    g.npc.npc!.persona = { version: 1, likes: ["music"], dislikes: [], values: [], history: [] };
    expect(chance()).toBeGreaterThan(reserved);
    const musicLover = chance();
    g.s.spawn("campfire", { area: g.s.area.id }, NOW, { attrs: { fire: true } });
    expect(chance()).toBeGreaterThan(musicLover);
    expect(chance()).toBeLessThanOrEqual(0.35);
    const rng = vi.spyOn(g.s.rng, "next");
    const joined = Array.from({ length: 200 }, (_, i) => joinMusic(g.s, g.npc, g.me, NOW + i * HOUR, PLAYABLE_INSTRUMENTS)).filter(Boolean);
    expect(joined.length).toBeGreaterThan(0); expect(joined.length).toBeLessThan(120);
    expect(rng).not.toHaveBeenCalled();
  });

  const blocked: [string, (g: Setup) => void][] = [
    ["a quiet room", g => { g.s.area.musicSetting = "quiet"; }],
    ["a nearby sleeper", g => { g.s.spawn("survivor", { area: "spot" }, NOW, { conditions: { resting: "sleep" } }); }],
    ["a hostile bystander", g => { g.s.spawn("raider", { area: "spot" }, NOW); }],
    ["a fight nearby", g => { g.s.spawn("survivor", { area: "spot" }, NOW, { attrs: { target: g.me.id } }); }],
    ["a spreading fire", g => { g.s.fire = { until: NOW + HOUR, level: 1, at: NOW }; }],
    ["an exposed storm", g => { g.s.area.outdoor = true; g.s.weather = { condition: "storm", tempC: 10, windKph: 50, source: "test" }; }],
    ["fear", g => { g.mind.fear = 40; }],
    ["hunger", g => { g.mind.hunger = 90; }],
    ["a bad mood", g => { g.mind.mood = -20; }],
    ["serious injury", g => { g.npc.stats!.hp = 1; }],
    ["being stunned", g => { g.npc.conditions = { stunnedUntil: NOW + HOUR }; }],
    ["being on patrol", g => { g.mind.goal = { kind: "patrol", since: NOW }; }],
    ["trading", g => { g.mind.goal = { kind: "trade", since: NOW }; }],
    ["standing guard", g => { g.npc.npc!.role = "guard"; }],
    ["being very withdrawn among strangers", g => { g.npc.npc!.personality!.sociability = 0.1; g.npc.npc!.baseOpinion = 0; }],
  ];
  it.each(blocked)("does not start an accompaniment during %s", (_label, change) => {
    const g = setup(); change(g);
    expect(musicCompanyChance(g.s, g.npc, g.me, NOW, false)).toBe(0);
    expect(events(playInstrument(g.s, g.me, "harmonica", NOW, GEAR.tuneHours))).toHaveLength(0);
  });

  it("lets a guard on a quiet break join, and a reserved NPC join a friend", () => {
    const g = setup();
    g.npc.npc!.role = "guard"; g.mind.goal = { kind: "rest", since: NOW };
    expect(musicCompanyChance(g.s, g.npc, g.me, NOW, false)).toBeGreaterThan(0);
    g.npc.npc!.role = "survivor"; g.npc.npc!.personality!.sociability = 0.1; g.npc.npc!.baseOpinion = 80;
    expect(musicCompanyChance(g.s, g.npc, g.me, NOW, false)).toBeGreaterThan(0);
    const at = willingTime(g);
    expect(joinMusic(g.s, g.npc, g.me, at, PLAYABLE_INSTRUMENTS)?.text).toMatch(/softly|quiet|under their breath/);
  });

  it.each(["quiet", "indifferent"] as const)("leaves a %s listener out even when they own an instrument", taste => {
    const g = setup();
    g.s.give(g.npc, "banjo", NOW);
    const at = willingTime(g);
    g.npc.npc!.musicTaste = taste; g.npc.npc!.baseOpinion = 0;
    expect(events(playInstrument(g.s, g.me, "harmonica", at, GEAR.tuneHours))).toHaveLength(0);
  });

  it("adds at most one participant and preserves the shared cooldown through a reload and another performer", () => {
    const g = setup();
    for (let i = 0; i < 8; i++) {
      const npc = g.s.spawn("survivor", { area: "spot" }, NOW);
      npc.npc!.musicTaste = "enjoys"; npc.npc!.personality = { sociability: 1 };
      ensureMind(g.s, npc, NOW).mood = 0;
    }
    const at = willingTime(g), before = opinionOf(g.npc, g.me, at);
    expect(events(playInstrument(g.s, g.me, "harmonica", at, GEAR.tuneHours))).toHaveLength(1);
    expect(opinionOf(g.npc, g.me, at)).toBe(before + 3);
    expect(events(playInstrument(g.s, g.me, "hand_drum", at + 1, GEAR.tuneHours))).toHaveLength(0);
    const loaded = new AreaState(g.s.area, g.s.config, mulberry32(20));
    for (const e of JSON.parse(JSON.stringify([...g.s.entities.values()])) as Entity[]) loaded.add(e);
    const other = newPlayer(loaded, "Bo", at); login(loaded, other.id, at);
    expect(events(playInstrument(loaded, other, "harmonica", at + 2, GEAR.tuneHours))).toHaveLength(0);
    expect(loaded.get(g.npc.id)!.npc!.mind!.boredom).toBe(42);
    const savedNpc = loaded.get(g.npc.id)!;
    const later = willingTime({ ...g, s: loaded, me: other, npc: savedNpc }, savedNpc, at + 2 + GEAR.tuneHours * HOUR);
    expect(events(playInstrument(loaded, other, "harmonica", later, GEAR.tuneHours))).toHaveLength(1);
    expect(savedNpc.npc!.mind!.boredom).toBe(34);
    expect(savedNpc.attrs!.musicHeardAt).toBe(later);
  });

  it("marks actual performance spaces and quiet rooms appropriately", () => {
    for (const id of ["pdx_music_hall", "camp_square"]) expect(getArea(id)?.musicSetting).toBe("social");
    for (const id of ["pdx_nw_clinic", "school_reading"]) expect(getArea(id)?.musicSetting).toBe("quiet");
  });
});
