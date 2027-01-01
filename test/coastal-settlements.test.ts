import { describe, expect, it } from "vitest";
import { withConfig } from "../src/engine/config";
import { endOfTrip, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { journeyProblem, visitFriend } from "../src/engine/commands";
import { routeNow, findRoute, setWorldLookup } from "../src/engine/bookmarks";
import { TEMPLATES } from "../src/engine/content";
import { CHARACTERS } from "../src/engine/characters";
import { AreaState } from "../src/engine/state";
import { mulberry32 } from "../src/engine/rng";
import { plain } from "../src/engine/markup";
import { ROCK_SETTLEMENTS } from "../src/world/coast/settlements";
import { SOUTH_AREAS } from "../src/world/coast/south";
import { getArea, ZONES } from "../src/world/world";
import { TIDE_STATIONS } from "../src/data/tides";

setWorldLookup(getArea);

const NOW = Date.UTC(2026, 11, 30, 12);
function setup(id = "or_seal_rock", height = 2) {
  const s = new AreaState(getArea(id)!, withConfig({ time: { scale: 1 } }), mulberry32(15));
  s.zones = ZONES; s.now = NOW;
  s.neighbourNames = Object.fromEntries(s.area.exits.map(x => [x.to, getArea(x.to)!.name]));
  initArea(s, NOW);
  const p = newPlayer(s, "Coastwalker", NOW);
  login(s, p.id, NOW);
  s.tides = { station: s.area.tide!.station, fetchedAt: NOW, points: Array.from({ length: 481 }, (_, i) => ({ at: NOW + i * 360_000, metres: height })) };
  const run = (command: string) => handle(s, p.id, command, { now: NOW, realNow: NOW });
  return { s, p, run };
}
const text = (out: { messages: { text: string }[] }) => out.messages.map(m => plain(m.text)).join("\n");

describe("the coast through Brookings", () => {
  it("connects every new place to the existing world, with regional tide references", () => {
    for (const a of SOUTH_AREAS) {
      expect(findRoute("pdx_pioneer_square", a.id), a.id).toBeDefined();
      expect(findRoute(a.id, "or_astoria_waterfront"), a.id).toBeDefined();
      expect(TIDE_STATIONS[a.tide!.station], a.id).toBeDefined();
    }
    expect(findRoute("or_dunes", "or_crissey_field")!.length).toBeGreaterThan(5);
  });

  it("gives every rock community only tidal foot access and boat access, in both directions", () => {
    for (const r of ROCK_SETTLEMENTS) {
      const island = getArea(r.id)!;
      expect(island.tide?.isolated, r.id).toBe(true);
      expect(island.exits.filter(x => x.kind !== "boat").every(x => !!x.tide), r.id).toBe(true);
      expect(island.exits.some(x => x.kind === "boat" && !x.tide && !x.fare && !x.requires), r.id).toBe(true);
      expect(island.water?.some(x => x.afloat), r.id).toBe(true);
      const shore = getArea(r.shore)!;
      expect(shore.exits.find(x => x.to === r.id)?.tide).toEqual(island.exits.find(x => x.to === r.shore)?.tide);
      expect(island.scenery?.some(sc => sc.cooking), r.id).toBe(true);
      expect(island.scenery?.some(sc => sc.waterSource?.quality === "clean"), r.id).toBe(true);
      expect(CHARACTERS[r.npc]?.voice, r.id).toBeTruthy();
      for (const item of TEMPLATES[r.npc]!.inventory ?? []) expect(TEMPLATES[item], `${r.npc}: ${item}`).toBeDefined();
    }
  });

  it("shows the closed crossing and routes walkers through the communal boat", () => {
    const { s, p, run } = setup();
    const crossing = s.area.exits.find(x => x.to === "or_seal_shelf")!;
    const denied = run(crossing.dir);
    expect(text(denied)).toContain("tide cuts off");
    expect(denied.transfers).toHaveLength(0);
    expect(text(run("look"))).toContain("tide covers crossing");
    const route = routeNow(s, p, "or_seal_shelf")!;
    expect(route.map(x => x.to)).toEqual(["or_seal_shelf_landing", "or_seal_shelf"]);
    expect(route[1]!.exit.kind).toBe("boat");
    expect(text(run("read tide board"))).toContain("covered");
    expect(text(run("tides"))).toContain("covered");
  });

  it("allows the exposed crossing, and the ferry at high water without buying a boat", () => {
    const low = setup("or_seal_rock", 0.1), foot = low.s.area.exits.find(x => x.to === "or_seal_shelf")!;
    expect(low.run(foot.dir).transfers.some(t => t.to === "or_seal_shelf")).toBe(true);
    const high = setup("or_seal_shelf_landing"), boat = high.s.area.exits.find(x => x.to === "or_seal_shelf")!;
    expect(high.run(boat.dir).transfers.some(t => t.to === "or_seal_shelf")).toBe(true);
  });

  it("rechecks the crossing on arrival if the forecast changes during the walk", () => {
    const { s, p } = setup("or_seal_rock", 0.1);
    const foot = s.area.exits.find(x => x.to === "or_seal_shelf")!;
    handle(s, p.id, foot.dir, { now: NOW, realNow: NOW, trips: "start" });
    s.tides!.points.forEach(point => point.metres = 2);
    const end = endOfTrip(s, p.id, { now: NOW + 60_000, realNow: NOW + 60_000 });
    expect(end.transfers).toHaveLength(0);
    expect(text(end)).toContain("tide cuts off");
  });

  it("does not let direct friend travel bypass the island crossing", () => {
    const mainland = setup();
    expect(text(visitFriend(mainland.s, mainland.p, { name: "Friend", area: "or_seal_shelf", place: "Seal Shelf" }, { now: NOW, realNow: NOW }))).toContain("tidal site");
    const island = setup("or_seal_shelf");
    expect(journeyProblem(island.s, island.p, NOW, NOW)).toContain("Reach the mainland");
  });

  it("answers tide questions with the actual crossing state, then changes with it", () => {
    const { s, run } = setup("or_seal_shelf");
    expect(text(run("ask Jo about tides"))).toContain("The foot crossing is under water");
    s.tides!.points.forEach(p => p.metres = 0.1);
    expect(text(run("ask Jo about tides"))).toContain("You can cross on foot for now");
  });

  it("does not refill shared salvage when the tide turns or the area loads again", () => {
    const { s, p } = setup("or_seal_shelf");
    const trunk = s.here().find(e => e.template === "or_salvage_trunk")!;
    const goods = [...s.entities.values()].filter(e => e.loc.in === trunk.id);
    expect(goods).toHaveLength(3);
    for (const item of goods) { item.loc = { in: p.id }; s.touch(item); }
    s.tides!.points.forEach(point => point.metres = 0.1);
    initArea(s, NOW + 60_000);
    expect([...s.entities.values()].filter(e => e.loc.in === trunk.id)).toHaveLength(0);
    expect(s.here().filter(e => e.template === "or_salvage_trunk")).toHaveLength(1);
  });
});
