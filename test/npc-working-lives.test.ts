import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { ensureBackstory, generateBackstory, type Backstory } from "../src/engine/dialog";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { backgroundFor, NPC_BACKGROUNDS } from "../src/engine/npc-backgrounds";
import { WORKING_LIVES, WORK_MOMENTS } from "../src/engine/npc-working-lives";
import { remember } from "../src/engine/relationships";
import { AreaState } from "../src/engine/state";
import { answer, core, momentPoints, ownPoints } from "../src/engine/talk";
import { MOMENTS, OPENERS } from "../src/engine/talk-moments";
import { fits, LINES, moment, sceneLines } from "../src/engine/scenes";
import { firstPerson } from "../src/engine/voices";
import "../src/world/world";

const NOW = 400 * 24 * HOUR + 12 * HOUR;
const OCCUPATIONS = [
  ["st_water_carrier", "water_carrier"], ["st_sweep", "sweep"], ["st_letter_writer", "scribe"], ["st_messenger", "courier"],
  ["st_lamplighter", "lamplighter"], ["st_lot_gardener", "gardener"], ["st_book_peddler", "bookseller"], ["st_rat_catcher", "rat_catcher"],
  ["st_grave_digger", "gravedigger"], ["st_mapper", "mapper"], ["st_forager", "forager"], ["st_charcoal_burner", "charcoal_burner"],
  ["st_trapper", "trapper"], ["st_barber", "barber"], ["st_census_taker", "clerk"], ["st_rag_picker", "salvager"],
] as const;
function game(template: string) {
  const s = new AreaState({ id: "test", name: "Quiet yard", desc: "An open yard.", region: "test", outdoor: true, tags: ["lit"], exits: [] }, withConfig({ minds: { enabled: false } }));
  initArea(s, NOW);
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  const npc = s.spawn(template, { area: s.area.id }, NOW);
  const rel = remember(s, npc, p, NOW, "conversation", "met", 0); rel.opinion = 30;
  const run = (line: string) => handle(s, p.id, line, { now: NOW, realNow: NOW });
  return { s, p, npc, rel, run };
}

describe("connected occupational memories", () => {
  it.each(OCCUPATIONS)("gives %s a stable %s life and only follows up its disclosed memory", (template, id) => {
    const { s, p, npc, rel, run } = game(template);
    const profile = backgroundFor(npc, TEMPLATES[template])!;
    expect(profile.id).toBe(id);
    const story = npc.attrs!.backstory as Backstory;
    expect(story.generated?.profile).toBe(id);
    expect(profile.past).toContain(story.past[0]);
    const memory = profile.recollections!.find(m => m.event === story.past[1])!;
    expect(memory).toBeDefined();
    expect(core(npc, "loss")).not.toMatch(/end up here|at the start/);
    const memories = () => ownPoints(npc, p).filter(q => q.intent.startsWith("pt:memory:"));
    expect(memories()).toEqual([]);
    const before = JSON.stringify(story);
    const recalled = run(`ask #${npc.id} about what happened to you`);
    expect(recalled.messages.map(m => plain(m.text)).join("\n")).toContain(memory.event);
    expect(rel.talk!.told).toContain("loss");
    expect(memories().map(q => q.text)).toEqual(memory.followups.map(qa => qa[0]));
    expect(answer(s, p, npc, memories()[0]!)).toBe(memory.followups[0]![1]);
    const other = newPlayer(s, "Bo", NOW);
    expect(ownPoints(npc, other).filter(q => q.intent.startsWith("pt:memory:"))).toEqual([]);
    const loaded = JSON.parse(JSON.stringify(npc));
    expect(ensureBackstory(loaded)).toBe(false);
    expect(JSON.stringify(loaded.attrs.backstory)).toBe(before);
    expect(ownPoints(loaded, p).filter(q => q.intent.startsWith("pt:memory:")).map(q => q.text)).toEqual(memory.followups.map(qa => qa[0]));
  });

  it("varies memories between people, not between listeners or repeated questions", () => {
    const { npc } = game("st_messenger"), profile = NPC_BACKGROUNDS.find(p => p.id === "courier")!;
    const histories = new Set<string>();
    for (let n = 0; n < 80; n++) {
      const copy = structuredClone(npc); copy.id = `courier-${n}`;
      const story = generateBackstory(copy)!;
      histories.add(story.past[1]!);
      expect(generateBackstory(copy)).toEqual(story);
    }
    expect(histories).toEqual(new Set(profile.history));
  });

  it("doesn't invent a matching recollection for an edited biography", () => {
    const { npc, p, rel } = game("st_messenger");
    npc.attrs!.backstory = { summary: "A courier.", past: ["I used to teach.", "I moved here with my cousin."], wants: [], fears: [] };
    const before = structuredClone(npc.attrs!.backstory);
    rel.talk = { times: 5, last: NOW, told: ["story", "loss"] };
    expect(ensureBackstory(npc)).toBe(false);
    expect(npc.attrs!.backstory).toEqual(before);
    expect(ownPoints(npc, p).some(q => q.intent.startsWith("pt:memory:"))).toBe(false);
  });

  it("classifies a medic by the job title before incidental sailor aliases", () => {
    const { npc } = game("st_shore_medic");
    expect(backgroundFor(npc, TEMPLATES.st_shore_medic)?.id).toBe("medic");
    expect((npc.attrs!.backstory as Backstory).generated?.profile).toBe("medic");
  });

  it("keeps every added memory connected to complete, unique questions", () => {
    expect(new Set(WORKING_LIVES.map(p => p.id)).size).toBe(16);
    for (const profile of WORKING_LIVES) {
      expect(profile.recollections!.map(m => m.event)).toEqual(profile.history);
      for (const memory of profile.recollections!) {
        expect(firstPerson(memory.event)).toBe(memory.event);
        for (const qa of memory.followups) expect(qa.every(s => s.trim().length > 0)).toBe(true);
      }
      expect(new Set(profile.topics.map(t => t[0])).size).toBe(profile.topics.length);
    }
  });
});

describe("context-sensitive prose", () => {
  it.each(OCCUPATIONS)("grounds %s's work conversation in the weather", (template, id) => {
    const { s, p, npc } = game(template), context = WORK_MOMENTS[id]![0]!;
    s.weather = { condition: "rain", tempC: -1, windKph: 10 } as typeof s.weather;
    const works = () => momentPoints(s, p, npc, NOW).filter(q => q.intent.startsWith("pt:now:work:"));
    expect(works().map(q => q.text)).toEqual(context.ask);
    expect(context.says).toContain(answer(s, p, npc, works()[0]!));
    expect(momentPoints(s, p, npc, NOW).filter(q => q.intent.startsWith("pt:now:")).length).toBeLessThanOrEqual(2);
    s.weather!.condition = "clear"; s.weather!.tempC = 18;
    expect(works()).toEqual([]);
    s.weather!.condition = "rain"; s.weather!.tempC = -1; s.area.outdoor = false;
    expect(works()).toEqual([]);
  });

  it("requires actual firelight for hearth narration", () => {
    const { s } = game("st_letter_writer");
    s.area.outdoor = false; s.area.dark = true; s.area.tags = [];
    s.area.desc = "A cold hearth in a windowless room.";
    s.weather = { condition: "rain", tempC: 0, windKph: 10 } as typeof s.weather;
    const hearth = LINES.filter(l => l.has === "hearth");
    expect(hearth.filter(l => fits(moment(s, NOW), l.when))).toEqual([]);
    s.spawn("campfire", { area: s.area.id }, NOW);
    expect(moment(s, NOW).has("firelight")).toBe(true);
    expect(hearth.filter(l => fits(moment(s, NOW), l.when)).length).toBeGreaterThan(0);
  });

  it.each([
    "A customer brought their coat back. I was glad to see them.",
    "Someone lent me their gloves. I returned them the next day.",
    "The children brought their notebooks!",
  ])("doesn't turn another person's belongings into the speaker's: %s", line => expect(firstPerson(line)).toBe(line));

  it("turns only an old subjectless fragment into first person", () => {
    expect(firstPerson("Lost their keys. The neighbors helped them search.")).toBe("I lost my keys. The neighbors helped them search.");
    expect(firstPerson("Has a spare blanket")).toBe("I have a spare blanket.");
  });

  it.each(["fog", "snow", "clear"])("keeps outdoor %s small talk out of indoor conversations", condition => {
    const { s } = game("st_letter_writer");
    s.weather = { condition, tempC: 18, windKph: 0 } as typeof s.weather;
    s.area.outdoor = false;
    const available = MOMENTS.filter(q => fits(moment(s, NOW), q.when));
    expect(available.map(q => q.id)).not.toContain(condition === "clear" ? "fine" : condition);
    expect(OPENERS.filter(q => fits(moment(s, NOW), q.when)).flatMap(q => q.says)).not.toContain("Good day to be outside, isn't it?");
    s.area.outdoor = true;
    expect(MOMENTS.filter(q => fits(moment(s, NOW), q.when)).map(q => q.id)).toContain(condition === "clear" ? "fine" : condition);
  });

  it("describes empty gardens and porches without inventing watering, residents or lit lamps", () => {
    const { s, p } = game("st_letter_writer");
    s.area.name = "Empty house"; s.area.desc = "A porch beside raised beds. Chimneys, streetlamps and stalls of tarps.";
    s.weather = { condition: "clear", tempC: 16, windKph: 0 } as typeof s.weather;
    const lines: string[] = [];
    for (const hour of [5, 6, 7, 18, 19, 20, 23]) {
      const at = 400 * 24 * HOUR + hour * HOUR;
      for (let n = 0; n < 20; n++) {
        delete p.attrs!.sceneRead;
        s.area.id = `house-${n}`;
        lines.push(...sceneLines(s, p, at, false));
      }
    }
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.join(" ")).not.toMatch(/Somebody has been out|Somebody is sitting|Someone's lamp|first smoke|suppertime|go on not lighting/);
  });
});
