import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { initArea, login, newPlayer, tick } from "../src/engine/engine";
import { observeTerritory, reportsOf } from "../src/engine/territory";
import { prepareRadioOperators, radioEncounters, RADIO_ENCOUNTERS } from "../src/engine/radio-encounters";
import { receiveRadio, radiosHeld } from "../src/engine/radio";
import { onAssault } from "../src/engine/relationships";
import { AreaState, Out } from "../src/engine/state";
import type { RadioTransmission } from "../src/engine/types";

const NOW = 1000 * HOUR;
function setup(id = "camp") {
  const s = new AreaState({ id, name: "River Camp", desc: "Quiet.", region: "r", outdoor: true, safe: true, tags: ["lit"], exits: [], environment: { terrain: "plains", treeCover: 0, buildingDensity: 0, elevationM: 0 } }, withConfig({ minds: { enabled: false } }));
  initArea(s, NOW); const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW); s.now = NOW;
  const npc = s.spawn("scavenger", { area: s.area.id }, NOW); prepareRadioOperators(s);
  const tx: RadioTransmission = { from: me.name, sender: me.id, origin: "nearby", band: "personal", channel: 1, rangeKm: 10, text: "Any traders around?" };
  const hear = (data = tx, distance = 1) => receiveRadio(s, data, { ...s.area, id: "nearby" }, distance);
  return { s, me, npc, tx, hear };
}
const transmissions = (out: Out) => out.host.flatMap(h => h.type === "radio" ? [h.transmission] : []);

describe("live NPC radio encounters", () => {
  it("conducts an NPC check-in and acknowledgement with no players, then stops", () => {
    const source = setup(), target = setup("remote"); source.me.player!.online = target.me.player!.online = false;
    const call = transmissions(radioEncounters(source.s, NOW))[0]!;
    expect(call.intent).toBe("check-in");
    receiveRadio(target.s, call, source.s.area, 0.5);
    expect(target.npc.attrs?.radioReply).toMatchObject({ npc: true, sender: source.npc.id });
    const response = tick(target.s, NOW + MINUTE, NOW + MINUTE).host.find(h => h.type === "radio");
    expect(response).toMatchObject({ transmission: { intent: "reply", replyTo: source.npc.id } });
    if (response?.type !== "radio") throw new Error("Missing NPC reply");
    receiveRadio(source.s, response.transmission, target.s.area, 0.5);
    expect(source.npc.attrs?.radioReply).toBeUndefined();
    expect(transmissions(radioEncounters(source.s, NOW + MINUTE))).toEqual([]);
  });

  it("does not make NPCs call each other over the radio while standing together", () => {
    const { s, npc } = setup();
    const other = s.spawn("mara", { area: s.area.id }, NOW); prepareRadioOperators(s);
    const call = transmissions(radioEncounters(s, NOW))[0]!;
    expect(call.intent).toBe("check-in");
    expect(npc.attrs?.radioReply).toBeUndefined(); expect(other.attrs?.radioReply).toBeUndefined();
  });

  it("broadcasts a witnessed hostile position and passes its original date through a clear radio link", () => {
    const source = setup(), target = setup("remote"); source.npc.attrs!.faction = "continuity";
    source.s.spawn("raider", { area: source.s.area.id }, NOW); source.s.spawn("raider", { area: source.s.area.id }, NOW);
    observeTerritory(source.s, NOW, new Out());
    const report = reportsOf(source.npc).camp!;
    const call = transmissions(radioEncounters(source.s, NOW))[0]!;
    expect(call).toMatchObject({ intent: "report", report: { observerId: source.npc.id, at: NOW } });
    target.s.now = NOW + MINUTE;
    receiveRadio(target.s, call, source.s.area, 0.5);
    expect(reportsOf(target.npc).camp).toMatchObject({ at: report.at, observerId: report.observerId, hops: 1 });
    expect(transmissions(radioEncounters(target.s, NOW + MINUTE))[0]?.text).toMatch(/copied your report about|Heard you, |Got that about /);
    expect(transmissions(radioEncounters(source.s, NOW + 30 * MINUTE))[0]?.intent).not.toBe("report");
  });

  it("does not smuggle full reports through static or let rival factions answer each other's checks", () => {
    const source = setup(), target = setup("remote");
    source.npc.attrs!.faction = "continuity"; target.npc.attrs!.faction = "rust_gang";
    source.s.spawn("raider", { area: "camp" }, NOW); source.s.spawn("raider", { area: "camp" }, NOW); observeTerritory(source.s, NOW, new Out());
    const call = transmissions(radioEncounters(source.s, NOW))[0]!;
    receiveRadio(target.s, call, source.s.area, call.rangeKm * 0.7);
    expect(reportsOf(target.npc)).toEqual({}); expect(target.npc.attrs?.radioReply).toBeUndefined();
  });
  it("equips an operator once, broadcasts actual locations, spends battery and suppresses repeats", () => {
    const { s, npc } = setup(); const radio = radiosHeld(s, npc)[0]!;
    const first = transmissions(radioEncounters(s, NOW)); expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({ npc: true, origin: "camp", channel: 1 }); expect(first[0]!.text).toContain("River Camp");
    expect(radio.radio!.charge).toBe(97); expect(transmissions(radioEncounters(s, NOW + MINUTE))).toEqual([]);
    const later = NOW + RADIO_ENCOUNTERS.broadcastInterval; s.now = later;
    const second = transmissions(radioEncounters(s, later)); expect(second[0]!.text).not.toBe(first[0]!.text);
    s.remove(radio.id); prepareRadioOperators(s); expect(radiosHeld(s, npc)).toEqual([]);
  });

  it("queues replies for the next tick, remembers players and never replies to NPC traffic", () => {
    const { s, me, npc, tx, hear } = setup(); npc.npc!.baseOpinion = 30;
    expect(hear().host).toEqual([]); expect(npc.attrs!.radioReply).toBeDefined();
    const out = radioEncounters(s, NOW); const reply = transmissions(out)[0]!;
    expect(reply.text).toContain("Ash"); expect(reply.text).toContain("River Camp");
    expect(npc.npc!.mind!.relationships![me.id]!.memories.at(-1)!.kind).toBe("conversation");
    hear(reply, 0); expect(npc.attrs!.radioReply).toBeUndefined();
    hear(tx); expect(npc.attrs!.radioReply).toBeUndefined();
    expect(transmissions(radioEncounters(s, NOW + MINUTE))).toEqual([]);
  });

  it("uses grudges for hostile replies without giving away the NPC's location", () => {
    const { s, me, npc, hear } = setup(); onAssault(s, npc, me, NOW); delete npc.attrs!.target;
    hear(); const reply = transmissions(radioEncounters(s, NOW))[0]!;
    expect(reply.text).toMatch(/Stay off|Nothing for you/); expect(reply.text).not.toContain("River Camp");
    expect(npc.npc!.mind!.relationships![me.id]!.opinion).toBeLessThan(0);
  });

  it("requires matching, accessible, powered radios and a signal that actually reaches the NPC", () => {
    const { s, npc, hear, tx } = setup(); const radio = radiosHeld(s, npc)[0]!;
    hear(tx, 100); expect(npc.attrs!.radioReply).toBeUndefined();
    hear({ ...tx, channel: 2 }); expect(npc.attrs!.radioReply).toBeUndefined();
    radio.radio!.on = false; hear(); expect(npc.attrs!.radioReply).toBeUndefined();
    radio.radio!.on = true; radio.radio!.charge = 0; hear(); expect(npc.attrs!.radioReply).toBeUndefined();
    radio.radio!.charge = 100; npc.conditions = { unconsciousUntil: NOW + HOUR }; hear(); expect(npc.attrs!.radioReply).toBeUndefined();
    npc.conditions = {}; const bag = s.give(npc, "backpack", NOW); radio.loc = { in: bag.id }; hear(); expect(npc.attrs!.radioReply).toBeUndefined();
  });

  it("lets static and weather affect what is heard and whether replies can be triggered", () => {
    const { s, npc, hear, tx } = setup();
    hear({ ...tx, text: "Please trade with me" }, 7);
    expect((npc.attrs!.radioReply as { text: string }).text).toBe("Please … with me");
    expect(transmissions(radioEncounters(s, NOW))[0]!.text).toMatch(/Who am I|What do you need/);
    s.now += RADIO_ENCOUNTERS.replyInterval;
    s.weather = { condition: "storm", tempC: 5, windKph: 50, source: "test" };
    hear(tx, 7); expect(npc.attrs!.radioReply).toBeUndefined();
  });

  it("sends distress calls only for actual injuries and drops expired pending replies", () => {
    const { s, npc, hear } = setup(); npc.stats!.hp = npc.stats!.maxHp / 4;
    expect(transmissions(radioEncounters(s, NOW))[0]!.text).toMatch(/Mayday|medical help/);
    s.now += RADIO_ENCOUNTERS.replyInterval; hear();
    npc.attrs = JSON.parse(JSON.stringify(npc.attrs));
    s.now += RADIO_ENCOUNTERS.replyExpiry + 1;
    expect(transmissions(radioEncounters(s, s.now))).toEqual([]); expect(npc.attrs!.radioReply).toBeUndefined();
  });
});
