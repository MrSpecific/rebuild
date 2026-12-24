import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { exitsView } from "../src/engine/commands";
import { setWorldLookup } from "../src/engine/bookmarks";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { around, plain, t } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { ZONES, getArea, neighbourNames } from "../src/world/world";

setWorldLookup(getArea);
const T0 = 1_000 * HOUR;

function setup(id: string) {
  const def = getArea(id)!;
  const s = new AreaState(def, withConfig(), mulberry32(3));
  s.zones = ZONES;
  s.neighbourNames = neighbourNames(def);
  initArea(s, T0);
  const a = newPlayer(s, "Ana", T0);
  login(s, a.id, T0);
  const run = (line: string) => handle(s, a.id, line, { now: T0, realNow: T0 }).messages.filter((m) => Array.isArray(m.to) && m.to.includes(a.id)).map((m) => m.text).join("\n");
  return { s, a, run };
}

describe("ways to go are buttons", () => {
  const north = "⟦dir|north⟧";

  it.each(["look", "exits", "go", "go northeast", "go to nowhere", "leave"])("'%s' offers each way out", (line) => {
    expect(setup("camp_square").run(line)).toContain(north);
  });

  it.each([["sneak", "sneak north"], ["rush", "rush north"], ["regions", "travel riverside"]])("'%s' offers '%s'", (line, button) => {
    expect(setup("camp_square").run(line)).toContain(`⟦dir|${button}⟧`);
  });

  it("'travel nowhere' offers regions, once the world says it isn't a friend's name", () => {
    const { s, a } = setup("camp_square");
    expect(handle(s, a.id, "travel nowhere", { now: T0, realNow: T0 }).host).toContainEqual(expect.objectContaining({ type: "visit", to: "nowhere", miss: expect.stringContaining("⟦dir|travel riverside⟧") }));
  });

  it("asks which way to drag or build with buttons that finish the job", () => {
    const { s, run } = setup("main_street");
    s.spawn("firewood", { area: s.area.id }, T0);
    expect(run("drag firewood")).toContain(`⟦dir|drag firewood ${s.area.exits.find((x) => !x.hidden)!.dir}⟧`);
    expect(run("build barricade")).toMatch(/⟦dir\|build barricade \w+⟧/);
  });

  it("routes and bookmarks offer the first step", () => {
    const { a, run } = setup("camp_square");
    a.attrs!.visited = ["camp_square", "chapel", "pump_yard", "main_street"];
    a.attrs!.bookmarks = [{ name: "street", area: "main_street", label: "Main Street", zone: "oldtown" }];
    expect(run("route street")).toContain("1 step: ⟦dir|east⟧");
    expect(run("bookmarks")).toContain("⟦dir|east⟧");
  });

  it("lists known ways for the bar, without giving hidden ones away", () => {
    const def = [...["camp_square", "main_street", "camp_bunker"]].map((id) => getArea(id)!);
    for (const d of def) {
      const { s, a } = setup(d.id);
      expect(exitsView(s, a).map((x) => x.dir)).toEqual(d.exits.filter((x) => !x.hidden).map((x) => x.dir));
    }
    const { s, a } = setup("camp_square");
    expect(exitsView(s, a).find((x) => x.dir === "north")!.to).toBeTruthy();
  });

  it("marks the way you came, by where it leads and not by its compass point", () => {
    const { s, a } = setup("camp_square");
    expect(exitsView(s, a).some((x) => x.back)).toBe(false);
    const from = getArea("camp_square")!.exits.find((x) => !x.hidden && x.dir !== "south")!;
    const arrivesFrom = (area: string) => { const bundle = s.extract(a.id); bundle[0]!.loc = { area }; bundle[0]!.attrs = { ...bundle[0]!.attrs, backDir: "south" }; return s.receive(bundle)!; };
    expect(exitsView(s, arrivesFrom(from.to)).filter((x) => x.back).map((x) => x.dir)).toEqual([from.dir]);
    expect(exitsView(s, arrivesFrom("somewhere_far_off")).some((x) => x.back)).toBe(false);
  });

  it("keeps a button whole inside coloured text", () => {
    const text = around("sys", `next, ${t("dir", "east")} to town`);
    expect(text).toBe("⟦sys|next, ⟧⟦dir|east⟧⟦sys| to town⟧");
    expect(plain(text)).toBe("next, east to town");
  });
});
