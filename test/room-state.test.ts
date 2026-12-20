import { describe, expect, it } from "vitest";
import { describeRoom } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { AreaDef } from "../src/engine/types";
import { getArea } from "../src/world/world";

const NOW = 1008 * HOUR + 12 * HOUR;
function setup(id: string | AreaDef) {
  const s = new AreaState(typeof id === "string" ? getArea(id)! : id, withConfig(), scripted([20]));
  initArea(s, NOW);
  for (const e of s.here()) if (e.npc) s.remove(e.id);
  const a = newPlayer(s, "Ash", NOW); login(s, a.id, NOW);
  return { s, a, look: () => plain(describeRoom(s, a, NOW)), run: (line: string) => handle(s, a.id, line, { now: NOW, realNow: NOW }) };
}

describe("room descriptions follow puzzle state", () => {
  it.each([
    ["i_truck_wreck", "crowbar", "open trailer", "still padlocked shut", "trailer's doors hang open"],
    ["i_truck_wreck", "lockpick", "pick lock", "still padlocked shut", "trailer's doors hang open"],
    ["siding", "knife", "cut wire", "doors are wired shut", "doors hang open"],
    ["signal_box", "cooking_fat", "oil levers", "frozen in rust", "glisten with fresh grease"],
  ])("%s: %s updates the room for everyone and survives reloading", (id, tool, command, before, after) => {
    const { s, a, look, run } = setup(id!);
    expect(look()).toContain(before);
    s.give(a, tool!, NOW); run(command!);
    expect(look()).toContain(after);
    expect(look()).not.toContain(before);
    const other = newPlayer(s, "Bo", NOW);
    expect(plain(describeRoom(s, other, NOW))).toContain(after);
    expect(plain(describeRoom(s, other, NOW))).not.toContain(before);
    const loaded = setup(id!);
    loaded.s.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    expect(loaded.look()).toContain(after);
    expect(loaded.look()).not.toContain(before);
  });

  it("changes the levers and remote gate descriptions when the points are thrown", () => {
    const box = setup("signal_box"), yard = setup("rail_yard");
    expect(yard.look()).toContain("chained gate closes off");
    box.s.give(box.a, "cooking_fat", NOW); box.run("oil levers");
    const thrown = box.run("pull lever");
    expect(box.look()).toContain("points lever has been thrown");
    expect(box.look()).not.toContain("frozen in rust");
    const flag = thrown.host.find((h) => h.type === "flag");
    expect(flag).toMatchObject({ key: "railyard_points", value: true });
    yard.s.worldFlags.railyard_points = true;
    expect(yard.look()).toContain("gate to the east siding stands open");
    expect(yard.look()).not.toContain("chained gate closes off");
    const view = yard.run("look east").messages.map((m) => plain(m.text)).join("\n");
    expect(view).not.toContain("chained gate");
  });

  it("uses only the first matching scenery state, even when it has no room note", () => {
    const { s, look } = setup({
      id: "cache", name: "Cache", desc: "A crate beside the wall.", outdoor: false, region: "r", exits: [],
      scenery: [{ name: "the crate", keywords: ["crate"], desc: "A crate.", states: [
        { when: "supplies=taken", desc: "An empty crate." },
        { when: "crate=open", desc: "An open crate full of supplies.", note: "Supplies fill the open crate." },
      ] }],
    });
    s.scene.crate = "open";
    expect(look()).toContain("Supplies fill the open crate");
    s.scene.supplies = "taken";
    expect(look()).not.toContain("Supplies fill the open crate");
  });
});
