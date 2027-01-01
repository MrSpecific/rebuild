// Walking in tells you the conditions, the ways on and who's there; `look` tells you the rest.
import { describe, expect, it } from "vitest";
import { firstSentence } from "../src/engine/arrival";
import { describeRoom, weatherLine } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { arrive, handle, initArea, newPlayer } from "../src/engine/engine";
import { plain, t } from "../src/engine/markup";
import { rememberConversation } from "../src/engine/relationships";
import { AreaState } from "../src/engine/state";
import { leaveTrace } from "../src/engine/traces";
import type { AreaDef } from "../src/engine/types";
import "../src/world/world"; // the animals out there

const NOON = 400 * 24 * HOUR + 12 * HOUR;
const DRY = { snowCm: 0, wetMm: 0, ice: false, stream: 0, river: 0, snowChange: 0, dryDays: 3 };

function place(area: Partial<AreaDef> = {}) {
  const s = new AreaState({ id: "x", name: "Mill Yard", desc: "A yard under the St. Johns Bridge, walled in brick. A cart rots in one corner.", region: "r", outdoor: true, tags: ["lit"], exits: [{ dir: "north", to: "y" }], ...area },
    withConfig({ minds: { enabled: false } }));
  s.weather = { condition: "clear", tempC: 9, windKph: 15 } as any;
  s.ground = { ...DRY };
  initArea(s, NOON);
  const me = newPlayer(s, "Ash", NOON);
  me.player!.online = true;
  const walkIn = (now = NOON) => plain(arrive(s, me.id, now, "south").messages.filter((m) => Array.isArray(m.to) && m.to.includes(me.id)).map((m) => m.text).join("\n"));
  const look = () => plain(describeRoom(s, me, NOON));
  const named = (template: string, name: string, title: string) => Object.assign(s.spawn(template, { area: "x" }, NOON), {}, { name, attrs: { title: `${name}, ${title}`, looks: ["tall"] } });
  return { s, me, walkIn, look, named };
}
const who = (text: string) => text.split("\n").filter((l) => / (?:is|are) here/.test(l));

describe("the place", () => {
  it("is a sentence the first time, its name after that, and all of it on a look", () => {
    const { walkIn, look } = place();
    const first = walkIn();
    expect(first).toContain("A yard under the St. Johns Bridge, walled in brick.");
    expect(first).not.toContain("A cart rots");
    expect(walkIn()).not.toContain("walled in brick");
    expect(look()).toContain("walled in brick. A cart rots in one corner.");
  });

  it("stops at the end of the sentence, not at an abbreviation", () => {
    expect(firstSentence("Martin Luther King Jr. Boulevard runs north. Trees line it.")).toBe("Martin Luther King Jr. Boulevard runs north.");
    expect(firstSentence("One thing only.")).toBe("One thing only.");
  });

  it("tells the weather when it has changed, and leaves old marks for a look", () => {
    const { s, walkIn, look } = place();
    leaveTrace(s, "birds", "fed", { at: NOON, until: NOON + HOUR, note: "The crows are strutting about." });
    expect(walkIn()).toContain("The sky's clear");
    expect(walkIn()).not.toContain("The sky's clear");
    s.weather = { ...s.weather!, condition: "rain" };
    const rain = weatherLine(s);
    expect(rain).toMatch(/^(?:Rain|It's raining)/);
    expect(walkIn()).toContain(rain);
    const again = walkIn();
    expect(again).not.toContain(rain);
    expect(again).not.toContain("strutting");
    expect(look()).toContain(rain);
    expect(look()).toContain("strutting");
  });

  it("says fire, smoke and flood every time", () => {
    const { s, walkIn } = place({ exits: [{ dir: "north", to: "y", water: { kind: "river" } } as any] });
    s.ground = { ...DRY, river: 1.2 };
    s.fire = { level: 2, until: NOON + HOUR, at: NOON, spread: 0, peak: 2, hops: 0 } as any;
    leaveTrace(s, "smoke", "the mill", { at: NOON, until: NOON + HOUR, note: "Smoke is coming from the mill." });
    for (let i = 0; i < 2; i++) {
      const text = walkIn();
      expect(text).toContain("Fire is burning through here");
      expect(text).toContain("Smoke is coming from the mill.");
      expect(text).toContain("The river is in flood");
    }
  });
});

describe("who's here", () => {
  it("sums up small animals, and strangers by what they are", () => {
    const { s, walkIn, look, named } = place();
    for (let i = 0; i < 2; i++) s.spawn("rabbit", { area: "x" }, NOON);
    s.spawn("feral_chicken", { area: "x" }, NOON);
    named("scavenger", "Ione", "a tall scavenger");
    expect(who(walkIn())).toEqual(["A scavenger named Ione and a few small animals are here."]);
    expect(who(look()).length).toBeGreaterThan(2);
  });

  it("calls people you know by name, and counts the rest", () => {
    const { s, me, walkIn, named } = place();
    const charlie = named("survivor", "Charlie", "a tall survivor");
    rememberConversation(s, charlie, me, NOON);
    named("survivor", "Kit", "a tall survivor"); named("survivor", "Wren", "a tall survivor");
    expect(who(walkIn())).toEqual(["Charlie and two survivors are here."]);
    named("scavenger", "Remy", "a tall scavenger"); named("scavenger", "Dell", "a tall scavenger");
    expect(who(walkIn())).toEqual(["Charlie and four other people are here."]);
  });

  it("never folds in anyone hostile, or hides that somebody is hurt", () => {
    const { s, walkIn, named } = place();
    const raider = s.spawn("raider", { area: "x" }, NOON);
    raider.name = "a tall, bald raider"; delete raider.attrs!.title;
    const kit = named("survivor", "Kit", "a tall survivor");
    kit.stats!.hp = 1;
    named("survivor", "Wren", "a tall survivor");
    expect(who(walkIn())).toEqual(["A tall, bald raider is here.", "A survivor named Kit (badly hurt) and a survivor named Wren are here."]);
  });

  it("doesn't count animals as people, and names the ones that bite", () => {
    const { s, walkIn } = place();
    for (const x of ["black_bear", "raccoon", "raccoon", "rabbit"]) s.spawn(x, { area: "x" }, NOON);
    const line = who(walkIn()).join(" ");
    expect(line).toContain("black bear");
    expect(line).not.toContain("people");
  });

  it("keeps a heap of things on the ground short", () => {
    const { s, walkIn, look } = place();
    for (const x of ["knife", "rag", "bandage", "canned_food", "water_bottle"]) s.spawn(x, { area: "x" }, NOON);
    expect(walkIn()).toMatch(/On the ground: .+, .+ and 3 other things\./);
    expect(look()).not.toContain("other things");
  });
});

it("a typed look is always the whole room, and nothing is left tagged wrongly", () => {
  const { s, me, walkIn } = place();
  walkIn();
  const text = handle(s, me.id, "look", { now: NOON, realNow: NOON }).messages.map((m) => m.text).join("\n");
  expect(text).toContain(t("title", "Mill Yard"));
  expect(plain(text)).toContain("A cart rots");
});
