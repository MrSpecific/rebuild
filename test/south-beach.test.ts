import { beforeAll, describe, expect, it } from "vitest";
import { bearing, distanceM } from "../src/data/places";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { gmContext } from "../src/engine/gm";
import { heardOf, setGazetteer } from "../src/engine/hearsay";
import { plain } from "../src/engine/markup";
import { serviceProviders, servicesOf } from "../src/engine/npc-services";
import { personalConversation, personalOptions } from "../src/engine/personal-dialog";
import { questLog } from "../src/engine/quests";
import { remember } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { checkAtlas, placeOf } from "../src/world/atlas";
import { gazetteer } from "../src/world/known-as";
import { mapView } from "../src/world/map";
import { withPeople } from "../src/world/people";
import { SOUTH_BEACH_PEOPLE } from "../src/world/people/south-beach";
import { SOUTH_BEACH_AREAS, SOUTH_BEACH_WAYS } from "../src/world/south-beach";
import { allAreas, getArea, MISSING_PEOPLE, MISSING_SOUTH_BEACH_WAYS, ZONES } from "../src/world/world";

const NOW = 1008 * HOUR + 12 * HOUR;
beforeAll(() => { setWorldLookup(getArea); setGazetteer(() => gazetteer(getArea, ZONES)); });
function setup(id: string) {
  const s = new AreaState(structuredClone(getArea(id)!), withConfig({ minds: { enabled: false } }), scripted([20]));
  s.zones = ZONES; initArea(s, NOW);
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  for (const item of s.contents(p.id)) s.remove(item.id);
  const run = (command: string) => {
    const out = handle(s, p.id, command, { now: NOW, realNow: NOW });
    expect(out.host.some(h => h.type === "gm"), command).toBe(false);
    return plain(out.messages.map(m => m.text).join("\n"));
  };
  const choose = (output: string, label: string) => {
    const line = output.split("\n").find(l => /^\s*\d+\)/.test(l) && l.includes(label));
    expect(line, output).toBeDefined();
    return run(/^\s*(\d+)\)/.exec(line!)![1]!);
  };
  return { s, p, run, choose, give: (id: string, qty = 1) => s.give(p, id, NOW, qty) };
}

describe("South Beach and Willapa additions", () => {
  it("connects every real place to the regional hub without losing or reversing existing routes", () => {
    expect(MISSING_SOUTH_BEACH_WAYS).toEqual([]);
    expect(MISSING_PEOPLE).toEqual([]);
    expect(checkAtlas(ZONES, getArea, { zonePrefix: "wa_grays_harbor" }).issues).toEqual([]);
    const reachable = new Set(["wa_aberdeen"]);
    for (const id of reachable) for (const x of getArea(id)!.exits) if (!x.hidden && !x.requires && !x.fare) reachable.add(x.to);
    const dirs: Record<string, number> = { north: 0, northeast: 45, east: 90, southeast: 135, south: 180, southwest: 225, west: 270, northwest: 315 };
    for (const area of SOUTH_BEACH_AREAS) {
      expect(reachable.has(area.id), area.id).toBe(true);
      expect(getArea(area.id)!.exits.length, area.id).toBeGreaterThanOrEqual(2);
      expect(placeOf(area.id)?.id).toBe(area.id);
    }
    for (const way of SOUTH_BEACH_WAYS) {
      const a = getArea(way.a)!, b = getArea(way.b)!;
      const out = a.exits.find(x => x.to === b.id)!, back = b.exits.find(x => x.to === a.id)!;
      expect(out, `${way.a} -> ${way.b}`).toBeDefined(); expect(back).toBeDefined();
      expect(back.overland).toEqual(out.overland);
      expect(out.overland?.hours).toBe(way.hours);
      expect(way.hours! * 4500).toBeGreaterThan(distanceM(a.coords!, b.coords!));
      expect(Math.abs(((bearing(a.coords!, b.coords!) - dirs[out.dir]! + 540) % 360) - 180), `${way.a} ${out.dir}`).toBeLessThan(70);
      expect(new Set(a.exits.map(x => x.dir)).size).toBe(a.exits.length);
    }
    for (const [a, b] of [["wa_westport_harbor", "wa_raymond"], ["wa_raymond", "wa_long_beach"], ["wa_aberdeen", "wa_westport_harbor"]]) {
      expect(getArea(a!)!.exits.some(x => x.to === b)).toBe(true);
    }
    expect(getArea("wa_tokeland_marina")!.exits.some(x => x.to === "wa_bay_center")).toBe(false);
  });

  it.each(SOUTH_BEACH_PEOPLE)("places $name with real inventory and appends the spawn after existing residents", person => {
    const g = setup(person.at);
    const npc = g.s.here().find(e => e.template === person.id)!;
    expect(npc).toBeDefined();
    for (const id of person.carries ?? []) { expect(TEMPLATES[id]).toBeDefined(); expect(g.s.countOf(npc.id, id), id).toBeGreaterThan(0); }
    const existing = [{ template: "survivor", max: 1, respawnMinutes: 60 }];
    const rooms = new Map([[person.at, { ...getArea(person.at)!, spawns: structuredClone(existing) }]]);
    withPeople(rooms);
    expect(rooms.get(person.at)!.spawns![0]).toEqual(existing[0]);
    expect(rooms.get(person.at)!.spawns!.filter(x => x.template === person.id)).toHaveLength(1);
  });

  it.each(SOUTH_BEACH_PEOPLE)("keeps $name's retreat private, then reveals a reachable map destination", person => {
    const g = setup(person.at), topic = person.personal!.find(t => t.place)!;
    const npc = g.s.here().find(e => e.template === person.id)!;
    const rel = remember(g.s, npc, g.p, NOW, "conversation", "met", 0); rel.opinion = 0;
    expect(personalOptions(g.s, g.p, npc, NOW).some(x => x.intent === `personal:${topic.id}`)).toBe(false);
    expect(JSON.stringify(gmContext(g.s, g.p, "hello", [], NOW))).not.toContain(topic.opening);
    const blocked = personalConversation(g.s, g.p, npc, `personal:${topic.id}`, NOW);
    expect(blocked.messages.map(m => m.text).join(" ")).not.toContain(topic.opening);
    rel.opinion = 20;
    g.run(`talk #${npc.id}`);
    expect(g.run(topic.question)).toContain(topic.opening);
    expect(heardOf(g.p)[topic.place!]).toBeTruthy();
    const node = mapView({ get: getArea, zones: ZONES, all: allAreas }, g.p, person.at).nodes.find(n => n.id === topic.place);
    expect(node?.how).toBe("heard");
  });

  it("offers both cooking and equipment work from the named Grayland residents", () => {
    const g = setup("wa_grayland_beach");
    const providers = serviceProviders(g.s, g.p, NOW);
    expect(servicesOf(providers.find(n => n.template === "who_mina_solis")!)).toEqual(["cook"]);
    expect(servicesOf(providers.find(n => n.template === "who_cal_danner")!)).toEqual(["repair", "reinforce"]);
    expect(g.run("services mina")).toContain("Prepare a meal");
    expect(g.run("services cal")).toContain("Repair equipment");
  });

  it.each(SOUTH_BEACH_PEOPLE.filter(p => p.errand))("completes $name's errand through dialogue, consuming materials and rewarding only once", person => {
    const g = setup(person.at), job = person.errand!, npc = g.s.here().find(n => n.template === person.id)!;
    let output = g.choose(g.run(`talk #${npc.id}`), job.ask);
    g.choose(output, "I'll do it.");
    expect(questLog(g.p)[job.id]).toBeDefined();
    for (const o of job.objectives) if (o.type === "collect") g.give(o.template, o.count);
    output = g.choose(g.run(`talk #${npc.id}`), job.handIn);
    expect(output).toContain(job.complete);
    expect(questLog(g.p)[job.id]!.done).toBe(true);
    for (const o of job.objectives) if (o.type === "collect") expect(g.s.countOf(g.p.id, o.template)).toBe(0);
    for (const id of job.rewards.items!) expect(g.s.countOf(g.p.id, id)).toBe(1);
    g.run(job.handIn);
    for (const id of job.rewards.items!) expect(g.s.countOf(g.p.id, id)).toBe(1);
  });

  it("keeps the aid box shared and finite after a reload", () => {
    const g = setup("wa_twin_harbors");
    g.run("open box"); g.run("collect all");
    expect(g.s.countOf(g.p.id, "bandage")).toBe(2);
    g.s.loadMeta(JSON.parse(JSON.stringify(g.s.meta())));
    const other = newPlayer(g.s, "Bo", NOW); login(g.s, other.id, NOW);
    const before = g.s.countOf(other.id, "bandage");
    handle(g.s, other.id, "open box", { now: NOW, realNow: NOW });
    handle(g.s, other.id, "collect all", { now: NOW, realNow: NOW });
    expect(g.s.countOf(other.id, "bandage")).toBe(before);
    expect(g.run("look box")).toContain("empty");
  });

  it("requires materials for both repairs and preserves completed work", () => {
    const g = setup("wa_grayland_beach");
    g.run("repair rack"); expect(g.s.scene.grayland_rack).toBeUndefined();
    g.give("rope"); g.run("repair rack"); expect(g.s.scene.grayland_rack).toBe("lashed");
    expect(g.s.countOf(g.p.id, "rope")).toBe(0);
    g.s.loadMeta(JSON.parse(JSON.stringify(g.s.meta())));
    g.give("rope"); g.run("repair rack"); expect(g.s.countOf(g.p.id, "rope")).toBe(1);
    const b = setup("wa_bruceport_park");
    b.give("fasteners"); b.run("repair shelf"); expect(b.s.scene.bruceport_shelf).toBeUndefined();
    b.give("claw_hammer"); b.run("repair shelf"); b.run("collect all");
    expect(b.s.scene.bruceport_shelf).toBe("fixed"); expect(b.s.countOf(b.p.id, "rag")).toBe(2);
    expect(b.s.countOf(b.p.id, "fasteners")).toBe(0);
  });
});
