// Names in the list of who's here carry who they are, so a click can start a conversation.
import { describe, expect, it } from "vitest";
import { describeRoom } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { arrive, handle, initArea, newPlayer } from "../src/engine/engine";
import { person, plain, segments } from "../src/engine/markup";
import { AreaState } from "../src/engine/state";
import "../src/world/world";

const NOON = 400 * 24 * HOUR + 12 * HOUR;

function yard() {
  const s = new AreaState({ id: "x", name: "Mill Yard", desc: "A yard.", region: "r", outdoor: true, tags: ["lit"], exits: [{ dir: "north", to: "y" }] },
    withConfig({ minds: { enabled: false } }));
  initArea(s, NOON);
  const me = newPlayer(s, "Ash", NOON);
  me.player!.online = true;
  const mine = (out: { messages: { to: unknown; text: string }[] }) => out.messages.filter((m) => Array.isArray(m.to) && m.to.includes(me.id)).map((m) => m.text).join("\n");
  const walkIn = () => mine(arrive(s, me.id, NOON, "south"));
  const look = () => describeRoom(s, me, NOON, false);
  const run = (line: string) => mine(handle(s, me.id, line, { now: NOON, realNow: NOON }));
  const named = (template: string, name: string, title: string) => Object.assign(s.spawn(template, { area: "x" }, NOON), { name, attrs: { title: `${name}, ${title}`, looks: ["tall"] } });
  return { s, me, walkIn, look, run, named };
}
/** The ids on the names in a text, "" for a group. */
const ids = (text: string) => [...text.matchAll(/⟦[a-z]+#([^|]*)\|/g)].map((m) => m[1]);

describe("names you can click", () => {
  it("say who they are, walking in and on a look, and read the same as before", () => {
    const { walkIn, look, run, named } = yard();
    const ione = named("scavenger", "Ione", "a tall scavenger");
    for (const text of [walkIn(), look()]) {
      expect(ids(text)).toEqual([ione.id]);
      expect(plain(text)).toMatch(/Ione.* is here/);
      expect(plain(text)).not.toContain("#");
    }
    expect(run(`talk #${ione.id}`)).toMatch(/⟦(opt|asked)\|1\)/);
  });

  it("leave out animals, the unconscious and anyone who won't talk to you", () => {
    const { s, me, walkIn, look, named } = yard();
    s.spawn("rabbit", { area: "x" }, NOON);
    const out = named("survivor", "Kit", "a tall survivor");
    (out.conditions ??= {}).unconsciousUntil = NOON + HOUR;
    const angry = named("survivor", "Wren", "a tall survivor");
    angry.attrs!.target = me.id;
    for (const text of [walkIn(), look()]) expect(ids(text)).toEqual([]);
  });

  it("reach the right one of two people with one name", () => {
    const { s, me, look, run, named } = yard();
    named("survivor", "Kit", "a tall survivor");
    const second = named("scavenger", "Kit", "a tall scavenger");
    expect(ids(look())).toContain(second.id);
    run(`talk #${second.id}`);
    expect((me.attrs!.dialog as { with: string }).with).toBe(second.id);
    delete me.attrs!.dialog;
    // Asked which, both are offered, and the second is the second.
    expect(run("talk").match(/⟦opt\|/g)).toHaveLength(2);
    run("2");
    expect((me.attrs!.dialog as { with: string }).with).toBe(second.id);
    expect(s.get(second.id)).toBeDefined();
  });

  it("ask which of a group", () => {
    const { walkIn, run, named } = yard();
    named("survivor", "Kit", "a tall survivor"); named("survivor", "Wren", "a tall survivor");
    const text = walkIn();
    expect(text).toContain("#|Two survivors⟧ are here.");
    expect(plain(run("talk"))).toMatch(/Talk to whom\?[\s\S]*Kit[\s\S]*Wren/);
  });

  it("say so once they've gone", () => {
    expect(yard().run("talk #n123")).toBe("They aren't here any more.");
  });

  it("strip and split like any other tag", () => {
    const text = `${person("npc", "Ione", "n1")} and ${person("npc", "two others", "")}`;
    expect(plain(text)).toBe("Ione and two others");
    expect(segments(text)[0]).toEqual({ kind: "npc", text: "Ione" });
    expect(person("npc", "a rabbit", undefined)).toBe("⟦npc|a rabbit⟧");
  });
});
