import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_008 * HOUR + 12 * HOUR; // noon
function scene(cfg = withConfig()) {
  const s = new AreaState({ ...getArea("fields")!, spawns: [] }, cfg, mulberry32(7));
  s.zones = ZONES;
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const ana = newPlayer(s, "Ana", T0);
  login(s, ana.id, T0);
  const raider = s.spawn("raider", { area: s.area.id }, T0);
  raider.conditions = { unconsciousUntil: T0 + HOUR };
  for (const i of ["rope", "knife", "canned_food"]) s.give(ana, i, T0, 2);
  const run = (line: string) => {
    const o = handle(s, ana.id, line, { now: T0 + MINUTE, realNow: T0 + MINUTE });
    return { gm: o.host.find((h) => h.type === "gm"), text: o.messages.map((m) => plain(m.text)).join("\n"), o };
  };
  return { s, ana, raider, run };
}

describe("lines that say more than a command covers", () => {
  it.each([
    "dig out the old cellar", "dig a pit trap across the path", "dig a grave for the raider",
    "tie a rope across the path to trip people", "set fire to the grass", "build a raft from the planks",
    "build a scarecrow to frighten the deer", "clear the rubble from the road", "push the car across the road",
    "hide the body in the grass", "bury the body", "drag the raider to the river",
    "break the fence down", "use the rope to swing across the ditch", "pull down the old shed",
    "climb the tree and watch the road", "pray for the dead", "trick the raider into the water",
  ])("go to the game master: %s", (line) => {
    const { run, ana } = scene();
    const { gm, text } = run(line);
    expect(gm).toMatchObject({ type: "gm", player: "Ana", text: line, attempt: true });
    expect((gm as { fallback?: string }).fallback).toBeTruthy(); // the old refusal, if it can't answer
    expect(text).toBe("");
    expect(ana.attrs?.pending).toBeUndefined();
  });

  it.each([
    // Simple misses and typos cost nothing.
    "take lamp", "take the rusty lamp", "attack wolf", "attack the wolf with the knife", "give beans to Kit", "tie wolf",
    "talk to old tom", "look at the top of the old tower", "drop hammer", "put beans in the red crate", "take beans from crate",
    "talk to lost and found", "atack raider", "search for rope", "read sign", "go north", "climb ladder", "dig",
    // Rules stand, however it's put.
    "cook a feast for everyone",
  ])("stay with the engine: %s", (line) => {
    expect(scene().run(line).gm).toBeUndefined();
  });

  it("keeps the ordinary refusal when the game master is off", () => {
    const { run } = scene(withConfig({ gm: { enabled: false } } as never));
    const r = run("dig out the old cellar");
    expect(r.gm).toBeUndefined();
    expect(r.text).toMatch(/You're not sure what/);
  });
});

describe("captives in plain words", () => {
  it("can be tied to something, and it shows", () => {
    const { run, raider } = scene();
    expect(run("tie the raider to a tree").text).toMatch(/up tight to a tree with/);
    expect(raider.conditions).toMatchObject({ bound: true, boundTo: "a tree", boundBy: "Ana" });
    expect(run("look").text).toContain("tied to a tree");
    run("untie raider");
    expect(raider.conditions?.boundTo).toBeUndefined();
  });

  it.each(["feed the raider some beans", "feed beans to the raider"])("can be fed: %s", (line) => {
    const { run, raider } = scene();
    run("tie up the raider");
    delete raider.conditions!.unconsciousUntil;
    raider.needs = { hunger: 80, thirst: 10 };
    run(line);
    expect(raider.needs.hunger).toBeLessThan(50);
  });
});
