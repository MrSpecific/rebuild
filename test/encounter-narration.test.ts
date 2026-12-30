import { describe, expect, it, vi } from "vitest";
import { kill, knockOut } from "../src/engine/combat";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { discuss } from "../src/engine/dialog";
import { encounterLines, encounterOpening, encounterPoint, encountersOf, recordEncounters, reactToEncounters } from "../src/engine/encounters";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { ensureMind } from "../src/engine/minds";
import { npcConversation } from "../src/engine/npc-conversations";
import { scripted } from "../src/engine/rng";
import { markNotes, recordMarks } from "../src/engine/scenes";
import { AreaState, Out } from "../src/engine/state";
import { baseSurface, surfaceScene } from "../src/engine/surfaces";
import { momentPoints } from "../src/engine/talk";
import type { AreaDef, Entity, GameEvent } from "../src/engine/types";

const NOW = 400 * 24 * HOUR + 12 * HOUR;
function setup(area: Partial<AreaDef> = {}) {
  const s = new AreaState({ id: "meadow", name: "Elk Meadow", desc: "Long grass beside the woods.", region: "r", outdoor: true, tags: ["lit"], exits: [], ...area },
    withConfig({ minds: { enabled: false } }), scripted([20]));
  s.weather = { condition: "clear", tempC: 10, windKph: 3, source: "procedural" };
  s.ground = { snowCm: 0, wetMm: 0, ice: false, stream: 0, river: 0, snowChange: 0, dryDays: 3 };
  initArea(s, NOW);
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  let count = 0;
  const npc = (template = "survivor") => {
    const n = s.spawn(template, { area: s.area.id }, NOW, { id: `witness-${count++}` });
    ensureMind(s, n, NOW);
    return n;
  };
  const a = npc(), b = npc();
  const slay = (target: Entity, at = NOW, killer = p, before: GameEvent[] = []) => {
    const out = kill(s, target, at, killer);
    recordEncounters(s, [...before, ...out.events], at);
    recordMarks(s, out.events, out);
    return out;
  };
  const run = (line: string, at = NOW) => handle(s, p.id, line, { now: at, realNow: at });
  return { s, p, a, b, npc, slay, run };
}
const blow = (actor: Entity, target: Entity, hit = true): GameEvent => ({ type: hit ? "attack" : "miss", at: NOW, actor: actor.id, target: target.id, text: "A combat action." });
const text = (out: Out) => out.messages.map(m => m.text).join("\n");

describe("first-hand encounter memories", () => {
  it("distinguishes a participant from an observer and a fierce animal from an unresisting one", () => {
    const { s, p, a, b, npc, slay } = setup();
    const elk = npc("elk");
    (elk.attrs ??= {}).hitBy = { [a.id]: NOW, [p.id]: NOW };
    // All these events can be emitted in one tick, after the elk entity has been removed.
    slay(elk, NOW, p, [blow(a, elk), blow(elk, a)]);
    const assisted = encountersOf(a, NOW)[0]!, watched = encountersOf(b, NOW)[0]!;
    expect(assisted).toMatchObject({ participated: true, foughtBack: true, hurt: true, subject: { name: elk.name, animal: true } });
    expect(watched).toMatchObject({ participated: false, foughtBack: true, hurt: false });
    expect(encounterLines(a, assisted, p).join(" ")).toMatch(/receiving end|blow on me/);
    expect(encounterLines(b, watched, p).join(" ")).toContain("I watched it happen");
    // Nobody names the place they're standing in.
    expect(encounterLines(a, assisted, p).join(" ")).not.toContain("Elk Meadow");
    expect(encounterLines({ ...a, loc: { area: "elsewhere" } }, assisted, p).join(" ")).toContain("Elk Meadow");
    const deer = npc("deer"); slay(deer, NOW + MINUTE);
    const quiet = encountersOf(a, NOW + MINUTE).at(-1)!;
    expect(quiet.foughtBack).toBe(false);
    expect(encounterLines(a, quiet, p).join(" ")).not.toMatch(/fierce|had some fight|fought back|alongside/);
    expect(encounterPoint(s, a, p, NOW + MINUTE)?.intent).toContain(quiet.id);
  });

  it("does not confuse XP party credit or joining a side with actually attacking", () => {
    const { s, p, a, b, npc, slay } = setup();
    const friend = newPlayer(s, "Bo", NOW); login(s, friend.id, NOW);
    p.player!.group = friend.player!.group = "hunting-party";
    const raider = npc("raider");
    a.npc!.mind!.stand = { as: "join", with: p.id, against: raider.id, at: NOW, since: NOW, blames: raider.id };
    const out = slay(raider);
    expect(out.events.find(e => e.type === "death")?.data?.credit).toContain(friend.id);
    expect(encountersOf(a, NOW)[0]!.participated).toBe(false);
    expect(encountersOf(b, NOW)[0]!.players).not.toContain(friend.id);
  });

  it("records an NPC saving a player without inventing the player's participation", () => {
    const { p, a, npc, slay } = setup();
    const raider = npc("raider");
    slay(raider, NOW, a, [blow(raider, p)]);
    const memory = encountersOf(a, NOW)[0]!;
    expect(memory.players).toContain(p.id);
    expect(memory.foughtWith).not.toContain(p.id);
    const said = encounterLines(a, memory, p).join(" ");
    expect(said).not.toContain("alongside you");
    expect(said).not.toContain(a.name);
    expect(said).toMatch(/I stopped|I finished/);
  });

  it.each(["sleeping", "unconscious", "absent", "concealed", "dark"])("does not grant a first-hand account to a %s witness", reason => {
    const { s, p, a, npc, slay } = setup();
    if (reason === "sleeping") (a.conditions ??= {}).resting = "sleep";
    if (reason === "unconscious") (a.conditions ??= {}).unconsciousUntil = NOW + HOUR;
    if (reason === "absent") a.loc.area = "elsewhere";
    if (reason === "concealed") p.concealment = { area: s.area.id, mode: "hiding", until: NOW + HOUR, score: 30, observers: {} };
    if (reason === "dark") { s.area.tags = []; s.area.dark = true; s.area.outdoor = false; }
    slay(npc("deer"));
    expect(encountersOf(a, NOW)).toEqual([]);
  });

  it("does not celebrate a faction ally's death or thank a player for killing a peaceful bystander", () => {
    const { p, a, npc, slay } = setup();
    (a.attrs ??= {}).faction = "rust_gang";
    slay(npc("raider"));
    expect(encounterLines(a, encountersOf(a, NOW)[0]!, p).join(" ")).toMatch(/one of ours|not going to cheer/);
    delete a.attrs.faction;
    slay(npc(), NOW + MINUTE);
    expect(encounterLines(a, encountersOf(a, NOW + MINUTE).at(-1)!, p).join(" ")).not.toContain("Good thing");
  });

  it("persists bounded memories, deduplicates event replay and expires old accounts", () => {
    const { s, a, npc, slay } = setup();
    const out = slay(npc("deer"));
    recordEncounters(s, out.events, NOW);
    expect(encountersOf(a, NOW)).toHaveLength(1);
    for (let i = 1; i < 12; i++) slay(npc("deer"), NOW + i * MINUTE);
    expect(encountersOf(a, NOW + 12 * MINUTE)).toHaveLength(8);
    const loaded = JSON.parse(JSON.stringify(a));
    expect(encountersOf(loaded, NOW + 12 * MINUTE)).toEqual(encountersOf(a, NOW + 12 * MINUTE));
    expect(encountersOf(loaded, NOW + 49 * HOUR)).toEqual([]);
  });

  it("describes nonlethal battles without reporting a death", () => {
    const { s, p, a, npc } = setup();
    const raider = npc("raider");
    const out = knockOut(s, raider, NOW, p);
    recordEncounters(s, out.events, NOW);
    const memory = encountersOf(a, NOW)[0]!;
    expect(memory.kind).toBe("knockout");
    const said = encounterLines(a, memory, p).join(" ");
    expect(said).toMatch(/knocked.*out|unconscious/);
    expect(said).not.toMatch(/dead|killed|die\./);
    expect(s.get(raider.id)).toBe(raider);
  });

  it("uses actual commands to produce a hunt, butcher yields, marks and a specific conversation option", () => {
    const { s, p, a, npc, run } = setup();
    const deer = npc("deer"); deer.stats!.hp = 1;
    const hunted = run(`hunt #${deer.id}`);
    expect(hunted.events.some(e => e.type === "death")).toBe(true);
    expect(encountersOf(a, NOW)).toHaveLength(1);
    const carved = run("butcher deer", NOW + MINUTE);
    const event = carved.events.find(e => e.type === "craft")!;
    expect(event.data?.yielded).toMatchObject({ raw_meat: 3 });
    const memory = encountersOf(a, NOW + MINUTE).at(-1)!;
    expect(memory).toMatchObject({ kind: "butcher", meat: 3, fresh: true, subject: { name: deer.name } });
    expect(s.get(event.target)).toBeUndefined(); // Still recorded after the consumed carcass is removed.
    const point = momentPoints(s, p, a, NOW + MINUTE).find(x => x.intent.includes(memory.id))!;
    expect(point.text).toContain("butchered");
    expect(point.says.join(" ")).toMatch(/3 pieces of meat|got meat out/);
    expect(text(discuss(s, p, a, "butchering", undefined, NOW + MINUTE))).toContain(deer.name.replace(/^a /, "the "));
    expect(encounterOpening(s, a, p, NOW + MINUTE)).not.toContain("butchered");
    expect(markNotes(s, NOW + MINUTE).join(" ")).toContain("grass");
    expect(markNotes(s, NOW + MINUTE).join(" ")).toContain("carcass was butchered");
  });

  it("keeps remembered weather and place factual after the witness moves", () => {
    const { s, p, a, npc, slay } = setup();
    s.weather!.condition = "snow"; s.ground!.snowCm = 8;
    slay(npc("deer"));
    s.area.name = "Main Street"; a.loc = { area: "elsewhere" }; s.weather!.condition = "clear"; s.ground!.snowCm = 0;
    const said = encounterLines(a, encountersOf(a, NOW)[0]!, p).join(" ");
    expect(said).toContain("Elk Meadow"); expect(said).not.toContain("Main Street");
    expect(encountersOf(a, NOW)[0]!.surface.snow).toBe(true);
  });

  it("lets NPCs discuss a real event once, without making a newcomer pretend to have witnessed it", () => {
    const { s, a, npc, slay } = setup();
    const deer = npc("deer"); slay(deer);
    const newcomer = npc();
    const first = npcConversation(s, a, newcomer, NOW, NOW)!;
    expect(first).toContain(deer.name.replace(/^a /, "the "));
    expect(first).toMatch(/That was here\? I must have missed it|I hadn't heard about that/);
    expect(encountersOf(newcomer, NOW)).toEqual([]);
    expect(npcConversation(s, a, newcomer, NOW, NOW + 5 * MINUTE)).toBeUndefined();
  });

  it("optional reactions respect room pacing and do not repeat or spend gameplay randomness", () => {
    const { s, p, a, npc, slay, run } = setup();
    run("look");
    // Several genuine events make at least one participant pass the deterministic comment chance.
    for (let i = 0; i < 8; i++) { const deer = npc("deer"); (deer.attrs ??= {}).hitBy = { [a.id]: NOW }; slay(deer, NOW + i); }
    s.config.minds.enabled = true;
    const random = [vi.spyOn(s.rng, "next"), vi.spyOn(s.rng, "die"), vi.spyOn(s.rng, "pick")];
    s.ambient = [{ at: NOW + 600_000, key: "test", text: "Something else just happened." }];
    const quiet = new Out(); reactToEncounters(s, NOW + 10, NOW + 605_000, quiet);
    expect(quiet.messages).toEqual([]);
    const spoken = new Out(); reactToEncounters(s, NOW + 10, NOW + 780_000, spoken);
    expect(spoken.messages).toHaveLength(1);
    expect(spoken.messages[0]!.text).toContain(p.name);
    const immediately = new Out(); reactToEncounters(s, NOW + 10, NOW + 780_001, immediately);
    expect(immediately.messages).toEqual([]);
    for (const call of random) expect(call).not.toHaveBeenCalled();
  });
});

describe("surface-aware aftermath", () => {
  it.each([
    ["Elk Meadow", "Long grass.", "grass"], ["Unknown Clearing", "A clearing.", "ground"],
    ["Trail", "Packed dirt.", "dirt"], ["Old Quarry", "Gravel everywhere.", "gravel"],
    ["Pine Woods", "Trees.", "leaves"], ["North Beach", "The sea.", "sand"],
    ["Main Street", "The road.", "pavement"], ["Boardwalk", "The shore.", "boards"],
  ])("describes blood on the actual surface of %s", (name, desc, surface) => {
    const { s, npc, slay } = setup({ name, desc });
    expect(baseSurface(s.area)).toBe(surface);
    slay(npc("deer"));
    const notes = markNotes(s, NOW);
    expect(notes.join(" ")).toContain(surface === "leaves" ? "fallen leaves" : surface);
    if (surface !== "pavement") expect(notes.join(" ")).not.toContain("pavement");
    expect(markNotes(s, NOW)).toEqual(notes);
  });

  it("honors an explicit surface and does not put outdoor weather under a roof", () => {
    const { s } = setup({ surface: "stone", within: "under a pavilion" });
    s.weather!.condition = "snow"; s.ground!.snowCm = 10;
    expect(surfaceScene(s)).toMatchObject({ base: "stone", snow: false, wet: false, on: "on the stone" });
    s.area.outdoor = false; delete s.area.surface; s.area.desc = "A wooden floor.";
    expect(baseSurface(s.area)).toBe("boards");
  });

  it("distinguishes blood on existing snow from blood buried by later snowfall", () => {
    const { s, npc, slay } = setup();
    s.ground!.snowCm = 10; s.weather!.tempC = -4;
    slay(npc("elk"));
    expect(markNotes(s, NOW).join(" ")).toMatch(/blood|bloody/i);
    expect(markNotes(s, NOW + 3 * HOUR).join(" ")).not.toContain("under the snow");
    s.ground!.snowCm = 14;
    expect(markNotes(s, NOW + 3 * HOUR).join(" ")).toContain("under the snow");
    s.ground!.snowCm = 0;
    expect(markNotes(s, NOW + 4 * HOUR).join(" ")).toContain("grass");
  });

  it("describes wet soil as mud, and never turns many animal kills into a human battle", () => {
    const { s, npc, slay } = setup({ surface: "dirt" });
    s.weather!.condition = "rain"; s.ground!.wetMm = 5;
    for (let i = 0; i < 5; i++) slay(npc("deer"));
    expect(markNotes(s, NOW).join(" ")).toContain("mud");
    expect(s.traces["scene:blood"]!.blood!.people).toBe(0);
    s.weather!.condition = "clear"; s.ground!.wetMm = 0;
    expect(markNotes(s, NOW + 13 * HOUR).join(" ")).not.toContain("people have fought");
  });
});
