import { describe, expect, it } from "vitest";
import { actionView } from "../src/engine/actions";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { FAMILIAR_FOR, personal, shortName } from "../src/engine/naming";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 20 * HOUR; // daylight

function setup() {
  const s = new AreaState(getArea("fields")!, withConfig(), scripted([10]));
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const me = newPlayer(s, "Ana", T0);
  login(s, me.id, T0);
  /** Someone with exactly these looks. */
  const add = (template: string, looks: string[], given?: string): Entity => {
    const e = s.spawn(template, { area: s.area.id }, T0);
    const title = `a ${looks.join(", ")} ${template}`;
    e.name = given ?? title;
    e.attrs = { ...e.attrs, looks };
    if (given) e.attrs.title = `${given}, ${title}`; else delete e.attrs.title;
    e.keywords = [template, ...looks, ...(given ? [given.toLowerCase()] : [])];
    return e;
  };
  const read = (text: string, now = T0, who = me.id) => personal(s, who, text, now);
  const run = (line: string) => handle(s, me.id, line, { now: T0, realNow: T0 }).messages
    .filter((m) => m.to !== "room" && m.to.includes(me.id)).map((m) => plain(read(m.text))).join("\n");
  return { s, me, add, read, run };
}

describe("what people are called", () => {
  it("describes someone once, then just says who", () => {
    const { add, read } = setup();
    const r = add("raider", ["gaunt", "bald"]);
    expect(read(`A gaunt, bald raider swings at you. You hit ${r.name}.`)).toBe("A gaunt, bald raider swings at you. You hit the raider.");
    expect(read("A gaunt, bald raider's knife clatters down.")).toBe("The raider's knife clatters down.");
  });

  it("uses only the word that tells two apart, while there are two", () => {
    const { s, me, add, read } = setup();
    const a = add("raider", ["tall", "scarred"]), b = add("raider", ["tall", "bald"]);
    read(`${a.name} ${b.name}`);
    expect(read(`${a.name} and ${b.name}`)).toBe("the scarred raider and the bald raider");
    s.remove(b.id);
    expect(read(a.name)).toBe("the raider");
    expect(read("A tall, bald raider is gone.")).toBe("The bald raider is gone.");
    expect(shortName(s, me, a, T0)).toBe("the raider");
  });

  it("leaves lookalikes nobody could tell apart as they are", () => {
    const { add, read } = setup();
    add("raider", ["tall", "bald"]); add("raider", ["tall", "bald"]);
    read("a tall, bald raider");
    expect(read("a tall, bald raider")).toBe("a tall, bald raider");
  });

  it("keeps the full description when you look", () => {
    const { add, run, read } = setup();
    add("drifter", ["short", "wary"]);
    read("a short, wary drifter");
    expect(run("look")).toContain("A short, wary drifter");
    expect(run("look at drifter")).toContain("A short, wary drifter");
    expect(run("talk to drifter")).toMatch(/^The drifter turns to you\.\nThe drifter \(/);
  });

  it("each player is introduced for themselves, and it fades", () => {
    const { s, add, read } = setup();
    const bo = newPlayer(s, "Bo", T0);
    login(s, bo.id, T0);
    const r = add("raider", ["gaunt", "bald"]);
    read(r.name);
    expect(read(r.name)).toBe("the raider");
    expect(read(r.name, T0, bo.id)).toBe(r.name);
    expect(read(r.name, T0 + FAMILIAR_FOR + 1)).toBe(r.name);
  });

  it("people with names go by them", () => {
    const { s, add, read } = setup();
    add("survivor", ["short", "weary"], "Harper");
    expect(read("Harper, a short, weary survivor, looks up.")).toBe("Harper, a short, weary survivor, looks up.");
    expect(read("Harper, a short, weary survivor, looks up.")).toBe("Harper looks up.");
    s.spawn("mara", { area: s.area.id }, T0);
    read("Mara the pump-keeper");
    expect(read("Mara the pump-keeper nods.")).toBe("Mara nods.");
  });

  it("your own animals are yours", () => {
    const { s, add, read } = setup();
    const bo = newPlayer(s, "Bo", T0);
    login(s, bo.id, T0);
    const hen = add("feral_chicken", ["plump"]);
    hen.name = "Ana's plump chicken"; hen.npc!.owner = "Ana";
    expect(read("You tell Ana's plump chicken to stay. Ana's plump chicken settles.")).toBe("You tell your chicken to stay. Your chicken settles.");
    read(hen.name, T0, bo.id);
    expect(read("You pet Ana's plump chicken.", T0, bo.id)).toBe("You pet Ana's chicken.");
  });

  it("the names on screen work as commands", () => {
    const { s, me, add, run } = setup();
    add("raider", ["tall", "scarred"]);
    const b = add("raider", ["tall", "bald"]);
    expect(actionView(s, me, T0).targets.map((t) => t.name).sort()).toEqual(["the bald raider", "the scarred raider"]);
    run("attack the bald raider");
    expect(me.player!.combatTarget!.id).toBe(b.id);
    expect(actionView(s, me, T0).repeat!.label).toBe("Attack the bald raider");
  });
});
