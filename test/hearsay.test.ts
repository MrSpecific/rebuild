import { beforeAll, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { heardOf, overhear, placesNamed, setGazetteer, toldFromAfar } from "../src/engine/hearsay";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState, Out } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { allPlaces } from "../src/world/atlas";
import { gazetteer, KNOWN_AS } from "../src/world/known-as";
import { getArea, ZONES } from "../src/world/world";

const T0 = 1_000 * HOUR + 12 * HOUR;
const PNW = "pacific_northwest";
beforeAll(() => { setWorldLookup(getArea); setGazetteer(() => gazetteer(getArea, ZONES)); });

function setup(area = "pdx_pioneer_square") {
  const s = new AreaState(getArea(area)!, withConfig(), mulberry32(3));
  s.zones = ZONES;
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const join = (name: string) => { const p = newPlayer(s, name, T0); login(s, p.id, T0); return p; };
  const npc = s.spawn("survivor", { area: s.area.id }, T0);
  const run = (p: Entity, line: string) => handle(s, p.id, line, { now: T0, realNow: T0 });
  const to = (o: { messages: Out["messages"] }, p: Entity) => o.messages.filter((m) => m.to !== "room" && m.to.includes(p.id)).map((m) => plain(m.text)).join("\n");
  return { s, join, npc, run, to, ana: join("Ana") };
}
const names = (text: string, loose = false) => placesNamed(text, PNW, loose).map((p) => p.name);

describe("places in what people say", () => {
  it("are found by their full names and what people call them", () => {
    expect(names("Try the Oregon Zoo, or Powell's City of Books if you read.")).toEqual(["The Oregon Zoo", "Powell's City of Books"]);
    expect(names("I got it at Powell's.")).toEqual(["Powell's City of Books"]);
    expect(names("Meet me at NW 10th & Johnson.")).toHaveLength(1);
    expect(names("St Johns Bridge, over the river")).toEqual(["The St. Johns Bridge"]);
  });

  it("need their capitals, except from players, and belong to this part of the world", () => {
    expect(names("the overlook is a hollywood sort of place")).toEqual([]);
    expect(names("is powell's open", true)).toEqual(["Powell's City of Books"]);
    expect(names("I grew up near Camp Square")).toEqual([]);
  });

  it("every nickname belongs to a real room, and to one place only", () => {
    for (const [id, aka] of Object.entries(KNOWN_AS)) {
      expect(getArea(id), id).toBeDefined();
      const region = ZONES.find((z) => z.id === getArea(id)!.zone)!.region!;
      for (const n of aka) expect(placesNamed(n, region).map((p) => p.rooms.includes(id)), `${id}: ${n}`).toEqual([true]);
    }
    expect(allPlaces().length).toBeGreaterThan(900);
  });
});

describe("hearing about a place", () => {
  it("from somebody who lives here puts it on the map, with who said so", () => {
    const { s, ana, npc, to } = setup();
    const out = overhear(s, new Out().to(ana.id, `${npc.name}: "There's food at the Oregon Zoo, if you can stand the smell."`));
    expect(heardOf(ana).pdx_zoo).toBe(npc.name);
    expect(to(out, ana)).toContain("You mark The Oregon Zoo on your map.");
    expect(out.host).toContainEqual({ type: "map", player: "Ana" });
    // Once is enough.
    const again = overhear(s, new Out().to(ana.id, `${npc.name}: "The Oregon Zoo, I said."`));
    expect(again.messages).toHaveLength(1);
  });

  it("asking the way counts", () => {
    const { ana, npc, run } = setup();
    run(ana, `ask ${npc.keywords[0]} about places nearby`);
    expect(Object.keys(heardOf(ana)).length).toBeGreaterThan(1);
  });

  it("isn't reading it in a description, or saying it yourself", () => {
    const { s, ana, npc, run } = setup();
    s.remove(npc.id);
    overhear(s, new Out().to(ana.id, "A sign points to the Oregon Zoo.").to(ana.id, 'The sign reads "OREGON ZOO, Pittock Mansion".'));
    run(ana, "say who wants to see the Pittock Mansion?");
    expect(heardOf(ana)).toEqual({});
  });

  it("from another player only works if they know the place", () => {
    const { s, ana, join, run, to } = setup();
    const bo = join("Bo");
    run(bo, "say there's a castle at the witch's castle");
    expect(heardOf(ana)).toEqual({});
    bo.attrs!.visited = [...(bo.attrs!.visited as string[]), "pdx_witch_castle"];
    const out = run(bo, "say there's a ruin, the witch's castle");
    expect(heardOf(ana)).toEqual({ pdx_witch_castle: "Bo" });
    expect(heardOf(bo)).toEqual({});
    expect(to(out, ana)).toContain("You mark The Witch's Castle on your map.");
    // Not once she's been there herself.
    ana.attrs!.heard = {};
    ana.attrs!.visited = ["pdx_witch_castle"];
    expect(toldFromAfar(s, ana, ["pdx_witch_castle"], "Bo").messages).toEqual([]);
  });

  it("of one you've only gone past says who told you, without calling it new", () => {
    const { s, ana, npc, to } = setup();
    const out = overhear(s, new Out().to(ana.id, `${npc.name}: "Powell's has everything."`));
    expect(heardOf(ana)).toEqual({ pdx_powells: npc.name });
    expect(to(out, ana)).not.toContain("You mark");
  });

  it("travels with a tell", () => {
    const { ana, run } = setup();
    ana.attrs!.spotted = ["pdx_powells"];
    expect(run(ana, "tell Bo come to powell's, not the oregon zoo").host.find((h) => h.type === "tell")).toMatchObject({ places: ["pdx_powells"] });
  });

  it("means you can head there", () => {
    const { ana, run, to } = setup();
    ana.attrs!.heard = { pdx_powells: "Iris" };
    expect(to(run(ana, "navigate to powell's"), ana)).toContain("Heading for Powell's City of Books");
    expect(to(run(ana, "bookmark books at pdx_powells"), ana)).toContain("Bookmarked");
  });
});

describe("sharing a map", () => {
  it("gives them the places you've been or seen, not every street corner", () => {
    const { ana, join, run, to } = setup();
    const bo = join("Bo");
    ana.attrs!.visited = ["pdx_pioneer_square", "pdx_powells", "pdx_x_w_10th_johnson", "camp_square"];
    ana.attrs!.spotted = ["pdx_zoo"];
    ana.attrs!.heard = { pdx_pittock: "Iris" };
    const out = run(ana, "share my map with bo");
    expect(heardOf(bo)).toEqual({ pdx_powells: "Ana", pdx_zoo: "Ana" });
    expect(to(out, ana)).toBe("You show Bo your map.");
    expect(to(out, bo)).toContain("Ana shows you their map.");
  });

  it("can be just the one place, and needs somebody there", () => {
    const { ana, join, run, to } = setup();
    ana.attrs!.visited = ["pdx_powells"];
    expect(to(run(ana, "share map at pdx_powells"), ana)).toContain("nobody here");
    const bo = join("Bo");
    run(ana, "share map at pdx_powells");
    expect(heardOf(bo)).toEqual({ pdx_powells: "Ana" });
    expect(to(run(ana, "share map at pdx_zoo"), ana)).toContain("nothing on your map");
  });
});
