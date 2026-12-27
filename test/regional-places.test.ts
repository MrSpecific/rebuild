import { beforeAll, describe, expect, it } from "vitest";
import { bearing, distanceM } from "../src/data/places";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import { endOfTrip, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { heardOf, overhear, placesNamed, setGazetteer } from "../src/engine/hearsay";
import { plain } from "../src/engine/markup";
import { serviceProviders } from "../src/engine/npc-services";
import { scripted } from "../src/engine/rng";
import { AreaState, Out } from "../src/engine/state";
import { ownTrip } from "../src/engine/trips";
import { checkAtlas, placeOf, placesIn } from "../src/world/atlas";
import { gazetteer } from "../src/world/known-as";
import { mapView } from "../src/world/map";
import { REGIONAL_AREAS, REGIONAL_PLACES, REGIONAL_WAYS } from "../src/world/regional-places";
import { allAreas, getArea, MISSING_REGIONAL_WAYS, ZONES } from "../src/world/world";

const NOW = 1008 * HOUR + 12 * HOUR;
beforeAll(() => { setWorldLookup(getArea); setGazetteer(() => gazetteer(getArea, ZONES)); });
function setup(id: string) {
  const s = new AreaState(structuredClone(getArea(id)!), withConfig(), scripted([20]));
  s.zones = ZONES;
  initArea(s, NOW);
  const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const e of s.contents(me.id)) s.remove(e.id);
  const act = (line: string) => handle(s, me.id, line, { now: NOW, realNow: NOW });
  const run = (line: string) => {
    const out = act(line);
    expect(out.host.some(h => h.type === "gm"), line).toBe(false);
    return plain(out.messages.map(m => m.text).join("\n"));
  };
  return { s, me, act, run, give: (id: string, qty = 1) => s.give(me, id, NOW, qty) };
}

describe("real places in sparse regions", () => {
  it("adds six distinct places to each of four regions, with no dropped connections", () => {
    expect(REGIONAL_AREAS).toHaveLength(24);
    expect(MISSING_REGIONAL_WAYS).toEqual([]);
    for (const [zone, count] of [["wa_cascades", 9], ["wa_kittitas", 10], ["or_yamhill", 10], ["bc_victoria", 11]] as const) {
      expect(REGIONAL_AREAS.filter(a => a.zone === zone)).toHaveLength(6);
      expect(placesIn(zone).length).toBeGreaterThanOrEqual(count);
      expect(checkAtlas(ZONES, getArea, { zonePrefix: zone }).issues).toEqual([]);
    }
    const cells = REGIONAL_AREAS.map(a => placeOf(a.id)!.grid!);
    expect(new Set(cells.map(c => `${c.x},${c.y}`)).size).toBe(24);
    for (const a of REGIONAL_AREAS) expect(placeOf(a.id)?.id).toBe(a.id);
  });

  it("keeps routes reciprocal, geographically oriented and charged equally both ways", () => {
    const compass: Record<string, number> = { north: 0, northeast: 45, east: 90, southeast: 135, south: 180, southwest: 225, west: 270, northwest: 315 };
    for (const w of REGIONAL_WAYS) {
      const a = getArea(w.a)!, b = getArea(w.b)!;
      const x = a.exits.find(x => x.to === b.id)!, back = b.exits.find(x => x.to === a.id)!;
      expect(x, `${a.id} -> ${b.id}`).toBeDefined();
      expect(back, `${b.id} -> ${a.id}`).toBeDefined();
      expect(back.overland).toEqual(x.overland);
      if (w.hours) expect(x.overland?.hours).toBe(w.hours);
      expect(new Set(a.exits.map(x => x.dir)).size).toBe(a.exits.length);
      if (distanceM(a.coords!, b.coords!) > 150) {
        const off = Math.abs(((bearing(a.coords!, b.coords!) - compass[x.dir]! + 540) % 360) - 180);
        expect(off, `${a.id} ${x.dir} -> ${b.id}`).toBeLessThan(70);
      }
    }
    for (const [a, b] of [["wa_snoqualmie_pass", "wa_roslyn"], ["wa_skykomish", "wa_stevens_pass"], ["or_dundee_hills", "or_mcminnville"], ["bc_inner_harbour", "bc_swartz_bay"]]) {
      expect(getArea(a!)!.exits.some(x => x.to === b), `${a} -> ${b}`).toBe(true);
    }
  });

  it("reaches every addition from its regional hub, with dead ends only where deliberate", () => {
    for (const a of REGIONAL_AREAS) {
      const hub = ZONES.find(z => z.id === a.zone)!.hub;
      const seen = new Set([hub]);
      for (const id of seen) for (const x of getArea(id)!.exits) {
        if (!x.hidden && !x.opensWhen && !x.fare && !x.requires && !x.needsPeople) seen.add(x.to);
      }
      expect(seen.has(a.id), a.id).toBe(true);
      const declaredEnd = REGIONAL_PLACES.find(p => p.id === a.id)!.deadEnd;
      expect(getArea(a.id)!.exits.length, a.id).toBeGreaterThanOrEqual(declaredEnd ? 1 : 2);
    }
  });

  it("adds map discoveries through exploration and grounded NPC mentions", () => {
    const { s, me } = setup("wa_snoqualmie_pass");
    const world = { get: getArea, zones: ZONES, all: allAreas };
    expect(mapView(world, me, s.area.id).nodes.some(n => n.id === "bc_fisgard")).toBe(false);
    const npc = s.here().find(e => e.template === "wa_pass_ranger")!;
    overhear(s, new Out().to(me.id, `${npc.name}: "Try Hyak, then Lake Easton."`));
    expect(heardOf(me)).toMatchObject({ wa_hyak: npc.name, wa_lake_easton: npc.name });
    expect(mapView(world, me, s.area.id).nodes.some(n => n.id === "wa_lake_easton" && n.how === "heard")).toBe(true);
    me.attrs!.visited = REGIONAL_AREAS.map(a => a.id);
    const visited = new Set(mapView(world, me, s.area.id).nodes.filter(n => !n.how).map(n => n.id));
    for (const a of REGIONAL_AREAS) expect(visited.has(a.id), a.id).toBe(true);
    for (const a of REGIONAL_AREAS) expect(placesNamed(a.name, "pacific_northwest").some(p => p.id === a.id), a.id).toBe(true);
  });

  it("uses recovery stops for an exhausted player on a new long route", () => {
    const { s, me } = setup("wa_south_cle_elum");
    for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
    Object.assign(me.needs!, { energy: 2, hunger: 0, thirst: 0 });
    const x = s.area.exits.find(x => x.to === "wa_thorp_mill")!;
    expect(handle(s, me.id, x.dir, { now: NOW, realNow: NOW, trips: "start" }).transfers).toEqual([]);
    const trip = ownTrip(s, me)!;
    expect(trip.longTravel).toBeDefined();
    expect(endOfTrip(s, me.id, { now: NOW, realNow: trip.until }).transfers).toContainEqual(expect.objectContaining({ entity: me.id, to: "wa_thorp_mill" }));
    expect(me.needs!.energy).toBe(s.config.trips.longTravel.arrivalEnergy);
  });
});

describe("regional stops have working activities", () => {
  it.each([["wa_hyak", "salvage_mechanic"], ["wa_lake_easton", "camp_cook"], ["wa_skykomish_depot", "itinerant_tailor"], ["wa_olmstead_place", "herbalist"], ["or_dayton_square", "camp_cook"], ["bc_beacon_hill", "herbalist"]])("offers the %s service", (id, template) => {
    const { s, me } = setup(id!);
    expect(serviceProviders(s, me, NOW).some(p => p.template === template)).toBe(true);
  });

  it("repairs Hyak's shared water supply and persists usable clean refills", () => {
    const g = setup("wa_hyak"), bottle = g.give("empty_plastic_bottle");
    expect(g.run("fill bottle from tank")).toContain("no water");
    g.run("repair tank");
    expect(g.s.scene.hyak_tank).toBeUndefined();
    g.give("duct_tape");
    expect(g.run("repair tank")).toContain("holds pressure");
    expect(g.s.countOf(g.me.id, "duct_tape")).toBe(0);
    g.s.loadMeta(JSON.parse(JSON.stringify(g.s.meta())));
    g.run("fill bottle from tank");
    expect(bottle.portions?.remaining).toBe(1);
    expect(bottle.attrs?.effects).toBeUndefined();
    g.give("duct_tape"); g.run("repair tank");
    expect(g.s.countOf(g.me.id, "duct_tape")).toBe(1);
  });

  it("keeps public supplies finite and shared between players", () => {
    const g = setup("wa_keechelus_shore");
    g.run("search bundle");
    g.run("collect all");
    expect(g.s.countOf(g.me.id, "bandage")).toBe(2);
    g.run("search bundle");
    expect(g.s.countOf(g.me.id, "bandage")).toBe(2);
    const other = newPlayer(g.s, "Bo", NOW); login(g.s, other.id, NOW);
    const before = g.s.countOf(other.id, "bandage");
    handle(g.s, other.id, "search bundle", { now: NOW, realNow: NOW });
    expect(g.s.countOf(other.id, "bandage")).toBe(before);
  });

  it("requires tools for the seed shelf and grants its reward only once", () => {
    const g = setup("wa_olmstead_place");
    g.give("fasteners");
    g.run("repair shelf");
    expect(g.s.scene.olmstead_shelf).toBeUndefined();
    expect(g.s.countOf(g.me.id, "fasteners")).toBe(1);
    g.give("claw_hammer");
    g.run("repair shelf");
    g.run("collect all");
    expect(g.s.scene.olmstead_shelf).toBe("fixed");
    expect(g.s.countOf(g.me.id, "pdx_seed_packet")).toBe(1);
    g.give("fasteners"); g.run("repair shelf");
    expect(g.s.countOf(g.me.id, "pdx_seed_packet")).toBe(1);
    expect(g.s.countOf(g.me.id, "fasteners")).toBe(1);
  });

  it("repairs the lighthouse signal only with all its materials", () => {
    const g = setup("bc_fisgard");
    g.give("wire"); g.run("repair lamp");
    expect(g.s.scene.fisgard_lamp).toBeUndefined();
    expect(g.s.countOf(g.me.id, "wire")).toBe(1);
    g.give("car_battery"); g.run("repair lamp");
    expect(g.s.scene.fisgard_lamp).toBe("lit");
    expect(g.s.countOf(g.me.id, "wire")).toBe(0);
    expect(g.s.countOf(g.me.id, "car_battery")).toBe(0);
    expect(g.run("look lamp")).toContain("steady light");
  });
});
