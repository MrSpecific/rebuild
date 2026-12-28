import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { initArea, login, newPlayer } from "../src/engine/engine";
import { ensureMind, setGoal, think } from "../src/engine/minds";
import { ambientAction } from "../src/engine/narration";
import { NPC_EXCHANGES, npcConversation } from "../src/engine/npc-conversations";
import { remember } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState, capitalize } from "../src/engine/state";
import { getArea } from "../src/world/world";

const NOW = 1012 * HOUR;
function setup(area = "pump_yard", first = "who_mavis_chen", second = "mara") {
  const s = new AreaState({ ...getArea(area)!, tags: [...getArea(area)!.tags ?? [], "lit"] },
    withConfig({ minds: { thinkEveryMs: 0, idleChatter: 1 } }), scripted([1]));
  initArea(s, NOW);
  for (const e of s.here()) if (e.npc) s.remove(e.id);
  const a = s.spawn(first, { area: s.area.id }, NOW), b = s.spawn(second, { area: s.area.id }, NOW);
  ensureMind(s, a, NOW); ensureMind(s, b, NOW);
  const player = newPlayer(s, "Ana", NOW); login(s, player.id, NOW);
  // Login greetings should not obscure a unit test of the next ambient exchange.
  s.ambient = []; delete a.npc!.mind!.ambientAt; delete b.npc!.mind!.ambientAt;
  return { s, a, b, player };
}

describe("NPC conversations with relevant replies", () => {
  it.each(NPC_EXCHANGES)("can stage $id with its actual speakers and location", exchange => {
    const { s, a, b } = setup(exchange.areas[0], exchange.a, exchange.b);
    expect(TEMPLATES[exchange.a]).toBeTruthy(); expect(TEMPLATES[exchange.b]).toBeTruthy();
    for (const area of exchange.areas) expect(getArea(area)).toBeTruthy();
    const line = npcConversation(s, a, b, NOW, NOW)!;
    const available = NPC_EXCHANGES.filter(x => x.areas.includes(s.area.id)
      && (x.a === exchange.a && x.b === exchange.b || x.a === exchange.b && x.b === exchange.a));
    const rendered = available.map(x => {
      const first = x.a === a.template ? a : b, second = first === a ? b : a;
      return x.lines.filter((part): part is string => !!part)
        .map((part, i) => `${capitalize((i % 2 ? second : first).name)}: "${part}"`).join("\n");
    });
    expect(rendered).toContain(line);
    expect(line).toContain(`${capitalize(a.name)}: "`); expect(line).toContain(`${capitalize(b.name)}: "`);
    expect(a.npc!.mind!.ambientAt).toBe(NOW); expect(b.npc!.mind!.ambientAt).toBe(NOW);
  });

  it("uses the real exchange during normal NPC thinking and records both participants", () => {
    const { s, a, b } = setup();
    setGoal(s, a, "socialize", NOW, { hours: 1 });
    const out = think(s, a, NOW, NOW);
    expect(out.messages.map(m => m.text).join("\n")).toContain(`${b.name}: "`);
    expect(out.events.some(e => e.type === "emote" && e.target === b.id)).toBe(true);
    expect(a.npc!.mind!.relationships?.[b.id]).toBeDefined();
    expect(b.npc!.mind!.relationships?.[a.id]).toBeDefined();
  });

  it("stays quiet when the pair has nothing grounded to discuss, and uses actual weather when relevant", () => {
    const { s, a, b } = setup("school_reading", "survivor", "survivor");
    s.weather = undefined;
    expect(npcConversation(s, a, b, NOW, NOW)).toBeUndefined();
    s.area.outdoor = true;
    s.weather = { condition: "rain", tempC: 12, windKph: 10, source: "procedural" };
    expect(npcConversation(s, a, b, NOW, NOW)).toContain("Is the rain easing?");
  });

  it("discusses actual hunger with a reply that reflects whether the listener is hungry too", () => {
    const { s, a, b } = setup("school_reading", "survivor", "survivor");
    s.weather = undefined;
    a.npc!.mind!.hunger = 80; b.npc!.mind!.hunger = 80;
    const line = npcConversation(s, a, b, NOW, NOW)!;
    expect(line).toContain("until I've eaten");
    expect(line).toContain("Me too. Let's worry about a meal first.");
    expect(npcConversation(s, b, a, NOW, NOW + 5_000)).toBeUndefined();
  });

  it("notices either participant's wounds and does not describe snow falling through a roof", () => {
    const { s, a, b } = setup("school_reading", "survivor", "survivor");
    s.area.outdoor = true; s.area.within = "under a roof";
    s.weather = { condition: "snow", tempC: -2, windKph: 0, source: "procedural" };
    expect(npcConversation(s, a, b, NOW, NOW)).toBeUndefined();
    a.stats!.hp = 1;
    const line = npcConversation(s, a, b, NOW, NOW)!;
    expect(line).toContain(`${capitalize(b.name)}: "You look hurt.`);
    expect(line).toContain(`${capitalize(a.name)}: "Yes. Just don't crowd me`);
    expect(line).not.toContain("snow");
  });

  it.each(["hostile_listener", "bound", "hurt_fear", "fighting", "elsewhere", "talking"])("does not recruit an unavailable listener: %s", reason => {
    const { s, a, b, player } = setup();
    if (reason === "hostile_listener") remember(s, b, a, NOW, "conversation", "leave me alone", -100);
    if (reason === "bound") (b.conditions ??= {}).bound = true;
    if (reason === "hurt_fear") b.npc!.mind!.fear = 60;
    if (reason === "fighting") (b.attrs ??= {}).target = player.id;
    if (reason === "elsewhere") b.loc.area = "school_yard";
    if (reason === "talking") (player.attrs ??= {}).dialog = { char: "mara", node: "hello", with: b.id, area: s.area.id, at: NOW };
    expect(npcConversation(s, a, b, NOW, NOW)).toBeUndefined();
    expect(s.ambient).toEqual([]);
  });
});

describe("room-wide ambient repetition", () => {
  it("suppresses the same action across differently named NPCs and different targets", () => {
    const { s, a, b, player } = setup();
    expect(ambientAction(s, a, ["nods to {other}"], NOW, b)).toBeTruthy();
    expect(ambientAction(s, b, ["nods to {other}"], NOW + 5_000, player)).toBeUndefined();
    expect(ambientAction(s, b, ["checks the gate"], NOW + 5_000)).toContain("checks the gate");
  });

  it("doesn't replay a paired exchange in reverse and persists suppression after reload", () => {
    const { s, a, b } = setup();
    const first = npcConversation(s, a, b, NOW, NOW)!;
    expect(npcConversation(s, b, a, NOW, NOW + 5_000)).toBeUndefined();
    const next = npcConversation(s, b, a, NOW, NOW + 45_000)!;
    expect(next).toBeTruthy(); expect(next).not.toBe(first);
    const loaded = new AreaState(s.area, s.config, scripted([1]));
    loaded.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    const aa = loaded.add(JSON.parse(JSON.stringify(a))), bb = loaded.add(JSON.parse(JSON.stringify(b)));
    expect(npcConversation(loaded, aa, bb, NOW, NOW + 90_000)).toBeUndefined();
    expect(npcConversation(loaded, aa, bb, NOW, NOW + 120_000)).toBe(first);
  });

  it("remembers more than eight lines in a busy room and suppresses quoted speech across templates", () => {
    const { s, a, b } = setup();
    const original = "says, \"The gate needs checking again before dark.\"";
    expect(ambientAction(s, a, [original], NOW)).toBeTruthy();
    for (let i = 1; i <= 10; i++) {
      const npc = s.spawn("survivor", { area: s.area.id }, NOW); ensureMind(s, npc, NOW);
      expect(ambientAction(s, npc, [`checks basket ${i}`], NOW + i * 5_000)).toBeTruthy();
    }
    expect(s.ambient.length).toBeGreaterThan(8);
    expect(ambientAction(s, b, ["remarks, \"The gate needs checking again before dark.\""], NOW + 55_000)).toBeUndefined();
  });
});
