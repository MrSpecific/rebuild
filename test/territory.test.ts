import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { CHARACTERS } from "../src/engine/characters";
import { choose, showNode, type DialogState } from "../src/engine/dialog";
import { askPerson, choicesFor } from "../src/engine/conversation";
import { handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { mulberry32 } from "../src/engine/rng";
import { AreaState, Out } from "../src/engine/state";
import { FACTION_POSTS, forcesHere, mapIntel, observeTerritory, rememberReport, reportsOf, shareReport, unitOf, type IntelReport, type PresenceUnit } from "../src/engine/territory";
import { exchangeReports, reportToTell, territoryAnswer } from "../src/engine/territory-talk";
import { deployGroup, presenceTurns } from "../src/engine/territory-groups";
import { planDeployment } from "../src/engine/territory-director";
import { roadRoute, territoryCommand } from "../src/engine/territory-orders";
import { mapView, placeCard } from "../src/world/map";
import { allAreas, getArea, ZONES } from "../src/world/world";
import type { AreaDef, Entity } from "../src/engine/types";

const NOW = 1020 * HOUR;
const text = (out: Out | ReturnType<typeof handle>) => out.messages.map(m => m.text).join("\n");
function room(id = "field", exits: AreaDef["exits"] = []) {
  const s = new AreaState({ id, name: id, region: "r", desc: "A clearing.", outdoor: true, tags: ["lit"], exits }, withConfig(), mulberry32(7));
  initArea(s, NOW);
  return s;
}
function player(s: AreaState) { const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW); return p; }
function fighter(s: AreaState, faction = "rust_gang", role: PresenceUnit["role"] = "raiders") {
  const e = s.spawn("raider", { area: s.area.id }, NOW);
  (e.attrs ??= {}).faction = faction;
  e.attrs.presenceUnit = { operation: `test:${faction}`, faction, role, home: "home", route: [], until: NOW + 8 * HOUR, nextAt: NOW + HOUR } satisfies PresenceUnit;
  return e;
}
function see(s: AreaState, at = NOW, scout?: Entity) { const out = new Out(); observeTerritory(s, at, out, scout); return out; }

describe("actual positions and player knowledge", () => {
  it("marks held raiders, keeps the report after fleeing, and updates after clearing", () => {
    const s = room(), p = player(s), a = fighter(s), b = fighter(s);
    see(s);
    expect(s.territory).toMatchObject({ controller: "rust_gang", state: "held" });
    expect(mapIntel(p, [s.area.id], NOW)?.disposition).toBe("hostile");
    const away = room("away"), traveller = away.receive(s.extract(p.id))!;
    s.remove(a.id); s.remove(b.id); see(s, NOW + MINUTE);
    expect(reportsOf(traveller).field?.state).toBe("held");
    const back = s.receive(away.extract(p.id))!; see(s, NOW + 2 * MINUTE);
    expect(reportsOf(back).field).toMatchObject({ state: "cleared", observerId: p.id });
    expect(s.territory!.vacantUntil).toBe(NOW + 6 * HOUR + MINUTE);
  });

  it("distinguishes passing scouts and patrols from ownership", () => {
    const s = room(); fighter(s, "canada", "scout"); fighter(s, "canada", "patrol"); see(s);
    expect(s.territory).toMatchObject({ state: "passing" });
    expect(s.territory?.controller).toBeUndefined();
  });

  it("does not expose concealed forces or call a concealed position clear", () => {
    const s = room(), p = player(s), a = fighter(s), b = fighter(s);
    for (const e of [a, b]) e.concealment = { mode: "hiding", area: s.area.id, until: NOW + HOUR, score: 99, observers: {} };
    see(s, NOW, p);
    expect(s.territory?.state).toBe("held");
    expect(reportsOf(p)).toEqual({});
    delete a.concealment; see(s, NOW + MINUTE, p);
    expect(reportsOf(p).field?.forces[0]?.count).toBe(1);
    expect(reportsOf(p).field?.controller).toBeUndefined();
  });

  it("scouts an empty location and saves positions and memories across reload", () => {
    const s = room(), p = player(s);
    expect(text(handle(s, p.id, "scout", { now: NOW, realNow: NOW }))).toContain("Map updated");
    const loaded = room(); loaded.loadMeta(s.meta());
    loaded.receive(s.extract(p.id));
    expect(loaded.territory?.state).toBe("cleared");
    expect(reportsOf(loaded.get(p.id)!).field?.source).toBe("scouted");
  });

  it("does not erase a different room's warning when one room is cleared", () => {
    const s = room(), p = player(s); fighter(s); fighter(s); see(s);
    const report = reportsOf(p).field!;
    rememberReport(s, p, { ...report, area: "other", name: "Other room", state: "cleared", forces: [], controller: undefined, at: NOW + HOUR });
    expect(mapIntel(p, ["field", "other"], NOW + 13 * HOUR)).toMatchObject({ state: "held", stale: true });
  });

  it("delays armed respawns after a clearing", () => {
    const s = room(), p = player(s); s.area.spawns = [{ template: "raider", max: 2, respawnMinutes: 1 }];
    const a = fighter(s), b = fighter(s); see(s); s.remove(a.id); s.remove(b.id); see(s, NOW + MINUTE);
    tick(s, NOW + HOUR, NOW + HOUR);
    expect(forcesHere(s, NOW + HOUR)).toHaveLength(0);
    expect(reportsOf(p).field?.state).toBe("cleared");
  });
});

describe("rumors are carried encounters", () => {
  it("offers real reports in authored menus and removes the option once learned", () => {
    const field = room(), character = Object.values(CHARACTERS).find(c => c.appliesTo.templates?.some(t => TEMPLATES[t]))!;
    const witness = field.spawn(character.appliesTo.templates!.find(t => TEMPLATES[t])!, { area: field.area.id }, NOW);
    witness.npc!.temper = "passive";
    fighter(field); fighter(field); see(field);
    const s = room("market"), npc = s.receive(field.extract(witness.id))!, p = player(s);
    showNode(s, p, character, npc, character.start);
    const dialog = p.attrs!.dialog as DialogState;
    const index = dialog.extras!.findIndex(x => x.intent === "ask:field reports");
    expect(index).toBeGreaterThanOrEqual(0);
    expect(text(choose(s, p, CHARACTERS, dialog.options!.length + index + 1, NOW))).toContain("field");
    expect(reportsOf(p).field!.observerId).toBe(npc.id);
    expect((p.attrs!.dialog as DialogState).extras?.some(x => x.intent === "ask:field reports")).not.toBe(true);
  });

  it("answers a natural patrol question with a real report and refreshes general choices", () => {
    const field = room(), npc = field.spawn("survivor", { area: field.area.id }, NOW);
    fighter(field); fighter(field); see(field);
    const s = room("market"), witness = s.receive(field.extract(npc.id))!, p = player(s);
    expect(choicesFor(s, p, witness, NOW).some(c => c.intent === "ask:field reports")).toBe(true);
    const answer = askPerson(s, p, witness, "Have you seen any patrols nearby?", NOW + HOUR);
    expect("run" in answer).toBe(false);
    expect(reportsOf(p).field!.at).toBe(NOW);
    expect((p.attrs!.dialog as DialogState).choices?.some(c => c.intent === "ask:field reports")).not.toBe(true);
  });
  it("has no report or invented threat when nobody saw anything", () => {
    const s = room(), p = player(s), npc = s.spawn("survivor", { area: s.area.id }, NOW);
    expect(reportToTell(npc, p, NOW)).toBeUndefined();
    expect(text(territoryAnswer(s, p, npc, NOW))).toContain("haven't seen");
    expect(reportsOf(p)).toEqual({});
  });

  it("carries a sighting to another room and passes it on without refreshing its age", () => {
    const s = room(), witness = s.spawn("survivor", { area: s.area.id }, NOW);
    fighter(s); fighter(s); see(s);
    const original = reportsOf(witness).field!;
    const next = room("market"), moved = next.receive(s.extract(witness.id))!, p = player(next);
    const listener = next.spawn("survivor", { area: next.area.id }, NOW);
    exchangeReports(next, NOW + HOUR, NOW + HOUR);
    expect(reportsOf(listener).field).toMatchObject({ observerId: witness.id, at: original.at, revision: original.revision, hops: 1 });
    // A second conversation goes through the listener, preserving the first observer.
    delete p.attrs!.territoryIntel;
    const answer = territoryAnswer(next, p, listener, NOW + 2 * HOUR);
    expect(text(answer)).toContain("a couple of hours ago");
    expect(reportsOf(p).field).toMatchObject({ observerId: witness.id, at: original.at, hops: 2, source: "rumor" });
    expect(p.attrs!.heard).toMatchObject({ field: listener.name });
    expect(reportToTell(listener, p, NOW + 3 * HOUR)).toBeUndefined();
    expect(reportsOf(moved).field!.at).toBe(original.at);
  });

  it("never overwrites fresh clearance with an older rumor, even with a larger revision", () => {
    const s = room(), p = player(s), witness = s.spawn("survivor", { area: s.area.id }, NOW);
    const a = fighter(s), b = fighter(s); see(s);
    const old = structuredClone(reportsOf(witness).field!);
    s.remove(a.id); s.remove(b.id); see(s, NOW + HOUR);
    expect(shareReport(s, witness, p, { ...old, revision: 999 }, NOW + 3 * HOUR, new Out())).toBe(false);
    expect(reportsOf(p).field!.state).toBe("cleared");
  });

  it("bounds retelling and does not let animals carry human reports", () => {
    const s = room(), p = player(s), animal = s.spawn("feral_dog", { area: s.area.id }, NOW);
    fighter(s); fighter(s); see(s);
    expect(reportsOf(animal)).toEqual({});
    const r = { ...reportsOf(p).field!, hops: 3 };
    expect(shareReport(s, p, animal, r, NOW + HOUR, new Out())).toBe(false);
  });

  it("maps reported places, with provenance and age, but never reads world truth", () => {
    const s = room(), p = player(s); fighter(s); fighter(s); see(s);
    const report: IntelReport = { ...reportsOf(p).field!, area: "pdx_rose_quarter", name: "The Rose Quarter", source: "rumor", via: "Mara", observer: "Witness", observerId: "npc:witness" };
    rememberReport(s, p, report); p.attrs!.heard = { pdx_rose_quarter: "Mara" }; p.attrs!.visited = ["camp_square"];
    const world = { get: getArea, all: allAreas, zones: ZONES, now: NOW + 13 * HOUR };
    const view = mapView(world, p, "camp_square", "pacific_northwest");
    const node = view.nodes.find(n => n.intel);
    expect(node?.intel).toMatchObject({ source: "Heard via Mara; witnessed by Witness", ageHours: 13, stale: true });
    expect(placeCard(world, p, "camp_square", node!.id)?.intel).toEqual(node!.intel);
    delete p.attrs!.territoryIntel;
    expect(mapView(world, p, "camp_square", "pacific_northwest").nodes.some(n => n.intel)).toBe(false);
  });
});

describe("real deployments and faction service", () => {
  it("keeps a failed move retryable and expires a battle garrison without players", () => {
    const s = room("home", [{ dir: "east", to: "field" }]);
    deployGroup(s, { id: "retry", home: "home", faction: "canada", role: "scout", route: ["field", "home"], templates: ["can_sailor"], at: NOW }, NOW);
    const first = presenceTurns(s, NOW + 3 * MINUTE, NOW + 3 * MINUTE);
    const unit = s.get(first.transfers[0]!.entity)!;
    expect(unitOf(unit)!.route).toEqual(["field", "home"]);
    // The host restores a failed transfer to its source, with its equipment and itinerary.
    const restored = s.receive(s.extract(unit.id))!;
    expect(presenceTurns(s, NOW + 14 * MINUTE, NOW + 14 * MINUTE).transfers[0]?.to).toBe("field");
    restored.attrs!.battle = { over: "won", until: NOW + HOUR };
    unitOf(restored)!.until = NOW + HOUR;
    presenceTurns(s, NOW + 2 * HOUR, NOW + 2 * HOUR);
    expect(s.get(restored.id)).toBeUndefined();
  });
  it("registers real posts and templates", () => {
    for (const [id, post] of Object.entries(FACTION_POSTS)) { expect(getArea(id), id).toBeDefined(); for (const template of post.templates) expect(TEMPLATES[template], template).toBeDefined(); }
  });

  it("moves a persistent scout with its memories and delivers intel only on return", () => {
    const home = room("home", [{ dir: "east", to: "field" }]), field = room("field", [{ dir: "west", to: "home" }]);
    const order = { id: "trip", home: "home", faction: "canada", role: "scout" as const, route: ["field", "home"], templates: ["can_sailor"], at: NOW };
    expect(deployGroup(home, order, NOW)).toBe(true); expect(deployGroup(home, order, NOW)).toBe(true);
    expect(home.here().filter(e => unitOf(e))).toHaveLength(1);
    const depart = presenceTurns(home, NOW + 3 * MINUTE, NOW + 3 * MINUTE);
    expect(depart.transfers).toHaveLength(1);
    const scout = field.receive(home.extract(depart.transfers[0]!.entity))!;
    fighter(field); fighter(field); see(field, NOW + 4 * MINUTE);
    expect(reportsOf(scout).field?.controller).toBe("rust_gang");
    const back = presenceTurns(field, NOW + 14 * MINUTE, NOW + 14 * MINUTE);
    expect(back.transfers.some(t => t.entity === scout.id)).toBe(true);
    home.receive(field.extract(scout.id));
    const report = presenceTurns(home, NOW + 25 * MINUTE, NOW + 25 * MINUTE);
    expect(report.host.some(h => h.type === "faction-intel" && h.report.area === "field" && h.report.at === NOW + 4 * MINUTE)).toBe(true);
    expect(home.get(scout.id)).toBeUndefined();
  });

  it("requires actual roads and respects locks, reserves, sanctuaries and a fresh vacuum", () => {
    const home = "pdx_guard_gate", neighbor = "target";
    const areas: Record<string, AreaDef> = {
      [home]: { id: home, name: home, region: "r", outdoor: true, desc: "", exits: [{ dir: "east", to: neighbor }] },
      [neighbor]: { id: neighbor, name: neighbor, region: "r", outdoor: true, desc: "", exits: [{ dir: "west", to: home }] },
    };
    const position = { area: home, name: home, state: "held" as const, controller: "continuity", forces: [], at: NOW, revision: 1 };
    const plan = (mode: "scout" | "reinforce", flags = {}, extra: typeof position[] = []) => planDeployment(home, neighbor, mode, [position, ...extra], id => areas[id], NOW, flags);
    expect(plan("scout")).toMatchObject({ route: [neighbor, home], role: "scout" });
    expect(planDeployment(home, neighbor, "scout", [{ ...position, controller: "canada" }], id => areas[id], NOW, {})).toMatchObject({ faction: "canada", templates: ["can_sailor"] });
    expect(plan("scout", { "presence:reserve:continuity": NOW + HOUR })).toMatch(/reserve/);
    expect(plan("reinforce", { [`base:room:${neighbor}`]: "owner" })).toMatch(/player base/);
    areas[neighbor]!.safe = true; expect(plan("reinforce")).toMatch(/sanctuary/); delete areas[neighbor]!.safe;
    expect(planDeployment(home, neighbor, "reinforce", [position, { ...position, area: neighbor, controller: undefined, state: "cleared", vacantUntil: NOW + HOUR }], id => areas[id], NOW, {})).toMatch(/just cleared/);
    areas[home]!.exits[0]!.requires = "key";
    expect(roadRoute(home, neighbor, id => areas[id])).toBeUndefined();
  });

  it("gates enlistment, briefings and strategy by current standing and held post", () => {
    const s = new AreaState(getArea("pdx_guard_gate")!, withConfig(), mulberry32(7)); initArea(s, NOW);
    const p = player(s); see(s);
    expect(text(territoryCommand(s, p, "faction", "enlist continuity", NOW))).toContain("standing reaches 20");
    p.player!.standing = { continuity: { n: 20, at: NOW } };
    territoryCommand(s, p, "faction", "enlist continuity", NOW);
    expect(p.player!.serviceFaction).toBe("continuity");
    expect(text(territoryCommand(s, p, "intel", "", NOW))).toContain("requires trusted-scout");
    p.player!.standing.continuity!.n = 50;
    expect(text(territoryCommand(s, p, "intel", "", NOW))).toContain("No field reports");
    expect(text(territoryCommand(s, p, "strategy", "scout camp_square", NOW))).toContain("officer standing");
    p.player!.standing.continuity!.n = 70;
    p.attrs!.heard = { camp_square: "Witness" };
    expect(territoryCommand(s, p, "strategy", "scout camp_square", NOW).host).toContainEqual(expect.objectContaining({ type: "strategy", target: "camp_square" }));
    s.territory!.controller = "rust_gang";
    expect(text(territoryCommand(s, p, "intel", "", NOW))).toContain("held base");
  });
});
