import { describe, expect, it } from "vitest";
import { TEMPLATES } from "../src/engine/content";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { arrive, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { setWorldLookup } from "../src/engine/bookmarks";
import { journeyTurns, makeJourneyStop, resumeJourney, stopJourney, wayVisitors } from "../src/engine/journeys";
import { plain } from "../src/engine/markup";
import { mulberry32, scripted } from "../src/engine/rng";
import { pastime } from "../src/engine/routines";
import { fishingWater } from "../src/engine/fishing";
import { AreaState } from "../src/engine/state";
import { ownTrip, startTrip } from "../src/engine/trips";
import type { AreaDef } from "../src/engine/types";
import { LEAVINGS, PLACES, buildWayside, countryAlong, placesFor, planPause, planWayside, sightWayside } from "../src/engine/waysides";
import { INTERACT_WORDS, PERSON_WORDS, validateWorld } from "../src/world/validate";
import { ZONES, allAreas, getArea } from "../src/world/world";

setWorldLookup(getArea);
// Midday, so there's light to work by.
const NOW = 1000 * HOUR;
const KINDS = ["shelter", "natural", "friendly"] as const;
const state = (def: AreaDef, dice = scripted([20])) => { const s = new AreaState(def, withConfig({ minds: { enabled: false } }), dice); s.zones = ZONES; return s; };
const roads = allAreas().flatMap(a => a.exits.filter(x => x.overland && x.kind !== "boat").map(x => ({ from: a, exit: x, to: getArea(x.to)! })));
const words = (o: { messages: { text: string }[] }) => plain(o.messages.map(m => m.text).join("\n"));

describe("places along the way", () => {
  it("finds several believable places on every road there is", () => {
    const seen = new Map<string, number>();
    for (const { from, exit, to } of roads) for (const at of [0.3, 0.7]) {
      const c = countryAlong(state(from), to, at, exit.kind === "trail");
      for (const kind of ["shelter", "natural"] as const) {
        const ids = placesFor(c, kind);
        expect(ids.length, `${from.id} > ${to.id} ${kind}`).toBeGreaterThanOrEqual(1);
        for (const id of ids) seen.set(id, (seen.get(id) ?? 0) + 1);
      }
      expect(placesFor(c, "any").length, `${from.id} > ${to.id}`).toBeGreaterThanOrEqual(5);
    }
    expect(Object.keys(PLACES).filter(id => !seen.has(id)), "places no road can ever have").toEqual([]);
  });

  it("describes only what's there, in the words that find it, out of real things", () => {
    const issues = new Set<string>(), rooms = new Set<string>(), left = new Set<string>(), defs: { def: AreaDef; place: string }[] = [];
    for (const [n, { from, exit, to }] of roads.entries()) for (const kind of KINDS) {
      const s = state(from), seed = `${from.id}:${to.id}:${kind}:${n}`, c = countryAlong(s, to, n % 2 ? 0.3 : 0.7, exit.kind === "trail");
      const plan = planWayside(s, c, kind, seed), room = buildWayside(plan, c, seed, from);
      const def = { ...room, id: seed, outdoor: true, region: from.region, exits: [] } as AreaDef;
      defs.push({ def, place: plan.place });
      const keys = def.scenery!.flatMap(sc => sc.keywords);
      if (new Set(keys).size !== keys.length) issues.add(`${plan.place}: two things answer to one word (${keys.join(", ")})`);
      for (const id of [...def.finds!.easy!, ...def.finds!.medium!, ...def.finds!.hard!, ...Object.values(def.finds!.resources!).flat()]) if (TEMPLATES[id]?.kind !== "item") issues.add(`${plan.place}: finds unknown ${id}`);
      for (const sc of def.scenery!) for (const [id, l] of Object.entries(LEAVINGS)) if (l.make((_, xs) => xs[0]!).name === sc.name) left.add(id);
      rooms.add(`${def.name}|${def.desc}|${def.scenery!.map(sc => sc.name)}`);
    }
    // The world's own checks, all at once, less the ones about ways in and out: a stop has none.
    const place = new Map(defs.map(d => [d.def.id, d.place]));
    for (const i of validateWorld(defs.map(d => d.def), [])) {
      if (/reached from any region|could be stuck/.test(i)) continue;
      const id = [...place.keys()].find(k => i.startsWith(`${k}: `));
      if (id) issues.add(`${place.get(id)}: ${i.slice(id.length + 2)}`);
    }
    expect([...issues]).toEqual([]);
    expect(rooms.size).toBeGreaterThan(1000);
    expect(Object.keys(LEAVINGS).filter(id => !left.has(id))).toEqual([]);
  }, 30_000);

  it("writes every opening and closing line so it stands on its own", () => {
    for (const [id, place] of Object.entries(PLACES)) {
      expect(place.desc[0].length, id).toBe(place.look.length);
      for (const line of place.desc.flat()) expect(line, id).toMatch(/^[A-Z].*[."]$/);
      // Seen from the route, so nobody and nothing to use is promised that a stop might not have.
      for (const look of place.look) for (const w of [...PERSON_WORDS, ...INTERACT_WORDS]) expect(look, id).not.toMatch(new RegExp(`\\b${w}\\b`));
    }
  });

  it("lets every one of its things be worked, once", () => {
    const pick = <T,>(_: string, xs: readonly T[]) => xs[0]!;
    const all = [...Object.entries(PLACES).flatMap(([id, p]) => p.scenery.map(sc => [id, sc] as const)), ...Object.entries(LEAVINGS).map(([id, l]) => [id, l.make(pick)] as const)];
    for (const [id, sc] of all) for (const act of sc.actions ?? []) {
      const s = state({ id: "x", name: "A stop", desc: "A stop.", outdoor: true, region: "r", light: "open", exits: [], scenery: [structuredClone(sc)] } as AreaDef);
      initArea(s, NOW); const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW, NOW); s.give(p, "crowbar", NOW);
      const cmd = `${act.verbs[0]} ${sc.keywords[0]}`;
      const first = words(handle(s, p.id, cmd, { now: NOW, realNow: NOW }));
      expect(first, `${id}: ${cmd}`).toContain(act.text);
      const again = words(handle(s, p.id, cmd, { now: NOW, realNow: NOW + 5000 }));
      expect(again, `${id}: ${cmd} again`).not.toContain(act.text);
    }
  });

  it("gives nothing away on an unlucky pause", () => {
    for (const { from, exit, to } of roads) {
      const s = state(from), c = countryAlong(s, to, 0.5, exit.kind === "trail");
      const room = buildWayside(planWayside(s, c, "rest", from.id + to.id), c, from.id, from, true);
      expect(room.scenery.some(sc => sc.actions?.length)).toBe(false);
      expect([...room.finds!.easy!, ...room.finds!.medium!, ...room.finds!.hard!]).toEqual([]);
      expect(room.fixtures ?? room.spawns).toBeUndefined();
    }
  });

  it("tells them what's there before they stop, and less of it in the dark", () => {
    const plan = { place: "creek", look: "a creek with a gravel bank", company: { kind: "animal", template: "black_bear" } } as const;
    expect(sightWayside(plan, "natural", "s", "clear")).toMatch(/creek.*A black bear got there first/);
    expect(sightWayside(plan, "natural", "s", "dark")).toMatch(/It's dark.*creek.*Something is moving/);
    expect(sightWayside({ ...plan, company: { kind: "none" } }, "hostile", "s", "clear")).toContain("with a weapon");
  });
});

describe("coming upon them", () => {
  const setup = (ms: number, seed = "s", rng = scripted([20])) => {
    const s = state({ id: "camp_square", name: "A grassy road", desc: "Grass borders the route.", surface: "grass", outdoor: true, region: "r", exits: [{ dir: "north", to: "pump_yard", kind: "road", overland: { hours: 1 } }] }, rng);
    initArea(s, NOW); const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW, NOW);
    startTrip(s, p, { kind: "way", dir: "north", verb: "go" }, ms, NOW, { destination: "pump_yard", progress: { long: ms >= 45_000, fraction: 0, people: {} } });
    const trip = ownTrip(s, p)!;
    trip.journey = { seed, stops: 0, nextDetail: NOW + 10 * HOUR, encounterAt: NOW + ms * 0.4, checked: false };
    return { s, p, trip };
  };
  const ride = (ms: number, seed: string) => {
    const h = setup(ms, seed), told: string[] = [];
    let ambushed = false;
    for (let at = 0; at < ms && ownTrip(h.s, h.p); at += 1000) {
      const o = journeyTurns(h.s, NOW + at);
      if (o.transfers.length) { ambushed = true; break; }
      const t = words(o); if (t.includes("journey stop")) told.push(h.trip.journey!.offer!.plan!.place);
    }
    return { told, ambushed };
  };

  it("happens on an hour's road, more than once on a long one, and never robs anybody on a short one", () => {
    const seeds = Array.from({ length: 200 }, (_, i) => `ride${i}`);
    const short = seeds.map(x => ride(30_000, x)), long = seeds.map(x => ride(240_000, x));
    expect(short.filter(r => r.told.length === 1).length).toBeGreaterThan(80);
    expect(short.every(r => r.told.length <= 1 && !r.ambushed)).toBe(true);
    expect(seeds.every(x => !ride(20_000, x).told.length)).toBe(true);
    expect(long.some(r => r.told.length >= 3)).toBe(true);
    expect(long.every(r => r.told.length <= 4)).toBe(true);
    // The same sort of place doesn't come round twice in a row.
    for (const r of long) expect(new Set(r.told).size).toBe(r.told.length);
  });

  it("finds the place they were told of, with whoever was seen there", () => {
    let hurt = 0, pairs = 0, beasts = 0;
    for (let i = 0; i < 400; i++) {
      const h = setup(100_000, `told${i}`, mulberry32(i));
      journeyTurns(h.s, NOW + 40_000);
      const offer = ownTrip(h.s, h.p)?.journey?.offer;
      if (!offer?.plan) continue;
      const area = stopJourney(h.s, h.p, NOW + 45_000).transfers[0]?.journey?.area;
      if (!area) { expect(offer.kind).toBe("hostile"); continue; }
      expect(area.journeyStop).toMatchObject({ wayside: offer.plan.place, look: expect.stringMatching(offer.plan.look.replace("{way}", "(road|trail)")), kind: offer.kind });
      const there = state(area, mulberry32(i)); initArea(there, NOW);
      const npcs = there.here().filter(e => e.npc), company = offer.plan.company;
      if (offer.kind === "hostile") { expect(npcs.length).toBeGreaterThan(0); continue; }
      expect(npcs.map(e => e.template).sort()).toEqual(company.kind === "people" ? [...company.templates].sort() : company.kind === "animal" ? [company.template] : []);
      if (company.kind === "animal") beasts++;
      if (company.kind === "people" && company.hurt) { hurt++; expect(npcs[0]!.stats!.hp).toBeLessThan(npcs[0]!.stats!.maxHp * 0.75); }
      if (npcs.length === 2) pairs++;
      const p = there.receive(h.s.extract(h.p.id))!; const first = words(arrive(there, p.id, NOW)), look = words(handle(there, p.id, "look", { now: NOW, realNow: NOW }));
      // Walking in says what the place is, and there are no ways out to list.
      expect(first).toContain(area.desc.split(/(?<=\.) /)[0]!);
      expect(look).toContain(area.name);
      expect(first + look).not.toContain("Exits:");
    }
    expect(Math.min(hurt, pairs, beasts)).toBeGreaterThan(0);
  });

  it("doesn't set up shop at the roadside", () => {
    const s = state({ id: "journey:x:1", name: "A stop", desc: "A stop.", outdoor: true, region: "r", exits: [], fixtures: ["st_barber"], journeyStop: { origin: "camp_square", destination: "pump_yard", kind: "friendly" } } as AreaDef);
    initArea(s, NOW);
    const barber = s.here().find(e => e.npc)!;
    for (let h = 0; h < 24; h++) expect(pastime(s, barber, NOW + h * HOUR) ?? "").not.toMatch(/hair|shav|waiting/);
  });

  it("builds the same stop however often it's asked", () => {
    const h = setup(100_000), plan = planWayside(h.s, countryAlong(h.s, getArea("pump_yard"), 0.5), "shelter", "same");
    expect(makeJourneyStop(h.s, h.p, h.trip, "shelter", plan)).toEqual(makeJourneyStop(h.s, h.p, h.trip, "shelter", plan));
  });
});

describe("pulling over with nothing in sight", () => {
  it("suits the country on every road, whatever it turns up", () => {
    const tally: Record<string, number> = {}, issues = new Set<string>(), defs: { def: AreaDef; place: string }[] = [];
    let n = 0;
    for (const { from, exit, to } of roads) for (let i = 0; i < 3; i++) {
      n++;
      const s = state(from), c = countryAlong(s, to, 0.3, exit.kind === "trail"), seed = `${from.id}:${to.id}:pause:${i}`;
      const water = !!from.tags?.includes("water"), plan = planPause(s, c, seed, [], { water, robbers: ["raider"] });
      const room = buildWayside(plan, c, seed, from, !plan.luck), def = { ...room, id: seed, outdoor: true, region: from.region, exits: [] } as AreaDef;
      tally[plan.luck ?? "nothing"] = (tally[plan.luck ?? "nothing"] ?? 0) + 1;
      tally[plan.visitor?.kind ?? "nobody"] = (tally[plan.visitor?.kind ?? "nobody"] ?? 0) + 1;
      if (!PLACES[plan.place]!.where.some(g => c.ground.has(g))) issues.add(`${plan.place} doesn't belong at ${from.id}`);
      if (plan.luck === "fish") {
        if (!fishingWater(def)) issues.add(`${plan.place}: can't fish there`);
        if (!water && (c.ground.has("dry") || c.ground.has("town"))) issues.add(`${from.id}: a pond with no water near`);
      }
      if (plan.luck === "forage" && !room.scenery.some(sc => Object.values(LEAVINGS).some(l => l.grows && l.make((_, xs) => xs[0]!).name === sc.name))) issues.add(`${plan.place} (${[...c.ground]}): nothing growing`);
      if (plan.luck === "forage" && !room.finds!.resources!.plants?.length) issues.add(`${plan.place}: nothing to forage for`);
      if (plan.luck === "supplies" && ![...room.finds!.easy!, ...room.finds!.medium!].length) issues.add(`${plan.place}: nothing to search for`);
      defs.push({ def, place: plan.place });
    }
    const place = new Map(defs.map(d => [d.def.id, d.place]));
    for (const i of validateWorld(defs.map(d => d.def), [])) {
      if (/reached from any region|could be stuck/.test(i)) continue;
      const id = [...place.keys()].find(k => i.startsWith(`${k}: `));
      if (id) issues.add(`${place.get(id)}: ${i.slice(id.length + 2)}`);
    }
    expect([...issues]).toEqual([]);
    // Often nothing, usually nobody, and trouble only now and then.
    expect(tally.nothing! / n).toBeGreaterThan(0.25); expect(tally.nothing! / n).toBeLessThan(0.5);
    for (const k of ["supplies", "forage", "fish"]) expect(tally[k]! / n, k).toBeGreaterThan(0.08);
    for (const k of ["traveller", "animal", "robbers"]) expect(tally[k]! / n, k).toBeGreaterThan(0.02);
    expect(tally.nobody!).toBeGreaterThan(n * 0.4); expect(tally.robbers! / n).toBeLessThan(0.12);
  }, 30_000);

  it("offers no greens under snow and no fishing through ice", () => {
    const found = new Set<string | undefined>();
    for (let i = 0; i < 200; i++) {
      const s = state(getArea("camp_square")!), c = { ...countryAlong(s, undefined, 0), ground: new Set(["woods"] as const), snow: true, ice: true };
      found.add(planPause(s, c, `cold${i}`, [], { water: true, robbers: [] }).luck);
    }
    expect(found).toEqual(new Set([undefined, "supplies"]));
  });

  const road = (seed: string) => {
    const s = state({ id: "camp_square", name: "A grassy road", desc: "Grass borders the route.", surface: "grass", outdoor: true, region: "r", exits: [{ dir: "north", to: "pump_yard", kind: "road", overland: { hours: 1 } }] });
    initArea(s, NOW); const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW, NOW);
    startTrip(s, p, { kind: "way", dir: "north", verb: "go" }, 100_000, NOW, { destination: "pump_yard", progress: { long: true, fraction: 0, people: {} } });
    ownTrip(s, p)!.journey = { seed, stops: 0, nextDetail: NOW + 10 * HOUR, encounterAt: NOW + 10 * HOUR, checked: true };
    return { s, p };
  };

  it("can't be farmed by stopping again and again, whoever leads", () => {
    let lucky = 0;
    for (let i = 0; i < 60; i++) {
      const { s, p } = road(`farm${i}`);
      const area = stopJourney(s, p, NOW + 20_000).transfers[0]!.journey!.area!;
      if (area.finds!.easy!.length) lucky++;
      const there = state(area); initArea(there, NOW); const q = there.receive(s.extract(p.id))!;
      const t = resumeJourney(there, q, NOW + 25_000).transfers[0]!;
      const back = s.receive(there.extract(q.id))!; back.attrs!.trip = t.journey!.resume; delete back.attrs!.journeyRest;
      const again = stopJourney(s, back, NOW + 40_000).transfers[0]!.journey!.area!;
      expect(again.finds!.easy).toEqual([]);
      expect(again.scenery!.some(sc => sc.actions?.length)).toBe(false);
      expect(again.journeyStop!.visitor).toBeUndefined();
    }
    expect(lucky).toBeGreaterThan(20);
  });

  const camp = (visitor: object) => {
    const s = state({ id: "journey:v:1", name: "A stop", desc: "A stop.", outdoor: true, region: "r", exits: [], journeyStop: { origin: "camp_square", destination: "pump_yard", kind: "rest", visitor } } as unknown as AreaDef);
    initArea(s, NOW); const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW, NOW); p.player!.activeAt = NOW + HOUR;
    return { s, p, people: () => s.here().filter(e => e.npc) };
  };

  it("lets a traveller stop by, once, and go on again", () => {
    const h = camp({ kind: "traveller", templates: ["survivor"], after: 2 });
    expect(wayVisitors(h.s, NOW).messages).toEqual([]);
    expect(wayVisitors(h.s, NOW + MINUTE).messages).toEqual([]);
    expect(words(wayVisitors(h.s, NOW + 2 * MINUTE))).toMatch(/comes along the (?:road|trail), sees you, and stops/);
    expect(h.people()).toHaveLength(1);
    expect(words(wayVisitors(h.s, NOW + 5 * MINUTE))).toBe("");
    expect(words(wayVisitors(h.s, NOW + 30 * MINUTE))).toMatch(/goes on along the (?:road|trail)/);
    expect(h.people()).toHaveLength(0);
    expect(wayVisitors(h.s, NOW + 60 * MINUTE).messages).toEqual([]);
  });

  it("doesn't walk off in the middle of a conversation", () => {
    const h = camp({ kind: "traveller", templates: ["survivor"], after: 0 });
    wayVisitors(h.s, NOW); const npc = h.people()[0]!;
    handle(h.s, h.p.id, `talk #${npc.id}`, { now: NOW + 25 * MINUTE, realNow: NOW });
    wayVisitors(h.s, NOW + 26 * MINUTE); expect(h.people()).toHaveLength(1);
    wayVisitors(h.s, NOW + 40 * MINUTE); expect(h.people()).toHaveLength(0);
  });

  it("warns of robbers before they arrive, in time to leave", () => {
    const h = camp({ kind: "robbers", templates: ["raider", "raider"], after: 1 });
    wayVisitors(h.s, NOW);
    expect(words(wayVisitors(h.s, NOW + MINUTE))).toMatch(/weapon/); expect(h.people()).toHaveLength(0);
    expect(wayVisitors(h.s, NOW + 1.5 * MINUTE).messages).toEqual([]);
    expect(words(wayVisitors(h.s, NOW + 2 * MINUTE))).toMatch(/come at you/);
    expect(h.people().map(e => e.attrs!.target)).toEqual([h.p.id, h.p.id]);
  });

  it("leaves people alone who are asleep, offline or away", () => {
    for (const how of ["sleep", "offline", "idle"]) {
      const h = camp({ kind: "robbers", templates: ["raider"], after: 0 });
      if (how === "sleep") h.p.conditions = { ...h.p.conditions, resting: "sleep" };
      if (how === "offline") h.p.player!.online = false;
      if (how === "idle") h.p.player!.activeAt = NOW - 5 * HOUR;
      for (let m = 0; m < 10; m++) expect(wayVisitors(h.s, NOW + m * MINUTE).messages, how).toEqual([]);
      expect(h.people(), how).toHaveLength(0);
    }
  });

  it("brings animals, with a warning only if they're dangerous", () => {
    const h = camp({ kind: "animal", templates: ["coyote"], after: 0 });
    expect(words(wayVisitors(h.s, NOW))).toMatch(/circling|growl/);
    expect(words(wayVisitors(h.s, NOW + MINUTE))).toMatch(/coyote comes straight at you/i);
    const tame = camp({ kind: "animal", templates: ["deer"], after: 0 });
    expect(words(wayVisitors(tame.s, NOW))).toMatch(/deer wanders into view/i);
  });
});
