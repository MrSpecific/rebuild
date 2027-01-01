import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { finishTrip } from "../src/engine/commands";
import { ownTrip } from "../src/engine/trips";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { radioLink, radioRange, receiveRadio, RADIO_COOLDOWN_MS } from "../src/engine/radio";
import { TEMPLATES } from "../src/engine/content";
import { applyQuality } from "../src/engine/quality";
import { AreaState } from "../src/engine/state";
import { beginConcealment, canSee } from "../src/engine/stealth";
import { plain } from "../src/engine/markup";
import type { AreaDef, Entity, Outcome, RadioTransmission } from "../src/engine/types";

const NOW = 1008 * HOUR + 12 * HOUR;
const area = (id: string, extra: Partial<AreaDef> = {}): AreaDef => ({ id, name: id, desc: "Open ground.", outdoor: true, region: "r", safe: true, tags: ["lit"], exits: [], environment: { treeCover: 0, buildingDensity: 0, elevationM: 0 }, ...extra });
const text = (out: Outcome, who?: Entity) => out.messages.filter(m => !who || Array.isArray(m.to) && m.to.includes(who.id)).map(m => plain(m.text)).join("\n");
function setup(id = "a", extra: Partial<AreaDef> = {}) {
  const s = new AreaState(area(id, extra), withConfig()); initArea(s, NOW);
  const player = (name: string) => {
    const p = newPlayer(s, name, NOW); login(s, p.id, NOW);
    for (const item of s.contents(p.id)) s.remove(item.id);
    p.equipment = {}; return p;
  };
  const me = player(`Ash${id}`);
  const run = (line: string, time = NOW) => handle(s, me.id, line, { now: NOW, realNow: time });
  return { s, me, run, player };
}
function transmission(out: Outcome): RadioTransmission {
  const request = out.host.find(r => r.type === "radio");
  expect(request?.type).toBe("radio");
  if (request?.type !== "radio") throw new Error("No radio transmission");
  return request.transmission;
}

describe("incoming radio calls while sneaking", () => {
  function listening() {
    const h = setup(), radio = h.s.give(h.me, "frs_radio", NOW);
    radio.radio!.on = true;
    const tx: RadioTransmission = { sender: "p:remote", from: "Nora", origin: "remote", band: "personal", channel: 1, text: "The road is clear", rangeKm: 10 };
    const sneak = (steady = true) => beginConcealment(h.s, h.me, "sneaking", NOW, steady);
    const hear = (km = 0) => receiveRadio(h.s, tx, area("remote"), km);
    return { ...h, radio, tx, sneak, hear };
  }

  it.each(["p:remote", "npc:operator"])("a call from %s reveals the listener and reports the reason once", sender => {
    const { s, me, player, tx, sneak, hear, run } = listening(), observer = player("Bo");
    tx.sender = sender;
    tx.npc = sender.startsWith("npc:");
    s.give(me, "gmrs_radio", NOW).radio!.on = true;
    sneak(); me.attrs!.stalking = "a deer"; s.dirty.clear();
    expect(canSee(s, observer, me, NOW)).toBe(false);
    const out = hear();
    expect(text(out, me)).toContain("The road is clear");
    expect(text(out, me).match(/no longer sneaking/g)).toHaveLength(1);
    expect(me.concealment).toBeUndefined(); expect(me.attrs!.stalking).toBeUndefined();
    expect(canSee(s, observer, me, NOW)).toBe(true); expect(s.dirty.has(me.id)).toBe(true);
    expect(me.attrs!.sneakEnded).toBeUndefined();
    expect(text(hear(), me)).not.toContain("no longer sneaking");
    expect(text(run("look"), me)).not.toContain("no longer sneaking");
  });

  it("also breaks a single quiet move on a scratchy incoming signal", () => {
    const { me, sneak, hear } = listening(); sneak(false);
    const out = hear(7);
    expect(text(out, me)).toContain("broken by static");
    expect(text(out, me)).toContain("no longer sneaking");
    expect(me.concealment).toBeUndefined();
  });

  it("keeps reception private only while the headset is actually worn, alongside headgear", () => {
    const { s, me, run, sneak, hear } = listening();
    const headset = s.give(me, "radio_headset", NOW), hat = s.give(me, "wool_beanie", NOW);
    run("wear beanie"); run("wear headset");
    expect(me.equipment!.gear).toMatchObject({ head: hat.id, ears: headset.id });
    sneak(); const before = structuredClone(me.concealment);
    const out = hear();
    expect(text(out, me)).toContain("The road is clear");
    expect(text(out, me)).not.toContain("no longer sneaking");
    expect(me.concealment).toEqual(before);
    run("remove headset"); sneak();
    expect(text(hear(), me)).toContain("no longer sneaking");
  });

  it.each(["carried", "packed", "dropped", "wrong slot"])("a %s headset does not silence the radio", placement => {
    const { s, me, sneak, hear } = listening(), headset = s.give(me, "radio_headset", NOW);
    if (placement !== "carried") me.equipment = { gear: { [placement === "wrong slot" ? "head" : "ears"]: headset.id } };
    if (placement === "packed") headset.loc = { in: s.give(me, "backpack", NOW).id };
    if (placement === "dropped") headset.loc = { area: s.area.id };
    sneak(); expect(text(hear(), me)).toContain("no longer sneaking");
    expect(me.concealment).toBeUndefined();
  });

  it.each(["off", "flat", "other channel", "other band", "packed radio", "out of range", "own call"])("does not interrupt sneaking for %s", reason => {
    const { s, me, radio, tx, sneak, hear } = listening();
    if (reason === "off") radio.radio!.on = false;
    if (reason === "flat") radio.radio!.charge = 0;
    if (reason === "other channel") radio.radio!.channel = 2;
    if (reason === "other band") radio.radio!.band = "cb";
    if (reason === "packed radio") radio.loc = { in: s.give(me, "backpack", NOW).id };
    if (reason === "own call") tx.sender = me.id;
    sneak(); const before = structuredClone(me.concealment);
    expect(text(hear(reason === "out of range" ? 100 : 0), me)).toBe("");
    expect(me.concealment).toEqual(before);
  });

  it("hears a radio in worn carrying gear, and transmitting still reveals a headset wearer", () => {
    const { s, me, radio, run, sneak, hear } = listening(), bag = s.give(me, "backpack", NOW);
    run("wear backpack"); radio.loc = { in: bag.id };
    sneak(); expect(text(hear(), me)).toContain("no longer sneaking");
    s.give(me, "radio_headset", NOW); run("wear headset"); sneak();
    const out = run("radio say Coming through");
    expect(transmission(out).text).toBe("Coming through");
    expect(me.concealment).toBeUndefined();
  });

  it.each([false, true])("preserves travel progress and respects the headset during a quiet approach (headset: %s)", headset => {
    const { s, me, run, hear } = listening();
    s.area.exits = [{ dir: "north", to: "next", kind: "road", overland: { hours: 1 } }];
    if (headset) { s.give(me, "radio_headset", NOW); run("wear headset"); }
    handle(s, me.id, "sneak north", { now: NOW, realNow: NOW, trips: "start" });
    const trip = ownTrip(s, me)!;
    expect(trip).toBeDefined(); const until = trip.until;
    hear();
    expect(ownTrip(s, me)).toBe(trip);
    expect(trip.until).toBe(until);
    expect(trip.goal).toMatchObject({ verb: headset ? "sneak" : "go" });
    const arrival = finishTrip(s, me, NOW, until);
    expect(arrival.transfers).toContainEqual(expect.objectContaining({ entity: me.id, to: "next" }));
    expect(!!me.concealment).toBe(headset);
  });
});

describe("radio operation", () => {
  it("describes real switch and tuning changes without making an unpowered speaker sound", () => {
    const { s, me, run } = setup(); const item = s.give(me, "gmrs_radio", NOW);
    expect(text(run("radio tune 4"))).toContain("silent set");
    expect(text(run("radio tune 4"))).toBe("Already tuned to FRS/GMRS channel 4.");
    expect(text(run("radio power low"))).toContain("You toggle to low power mode (1.25 W).");
    expect(text(run("radio power low"))).toBe("Already in low power mode (1.25 W).");
    expect(text(run("radio on"))).toMatch(/crackle|hiss|static/);
    expect(text(run("radio on"))).toContain("already on");
    const descriptions = [5, 6, 7].map(ch => text(run(`radio tune ${ch}`)).split("Tuned to")[0]);
    expect(new Set(descriptions).size).toBe(3);
    expect(item.radio).toMatchObject({ channel: 7, charge: 100, on: true, powerW: 1.25 });
    expect(text(run("radio off"))).toContain("The speaker falls quiet.");
    expect(text(run("radio tune 8"))).not.toMatch(/crackle|hiss|static/);
    item.radio!.charge = 0;
    expect(text(run("radio on"))).toContain("battery is flat");
    expect(text(run("radio listen"))).not.toMatch(/crackle|hiss|static/);
    s.give(me, "radio_battery", NOW);
    expect(text(run("radio battery"))).toContain("click the cover shut. The set is still off.");
    expect(item.radio).toMatchObject({ charge: 100, on: false });
  });

  it("adds quiet listening and sweep narration without inventing traffic or spending charge", () => {
    const { s, me, run } = setup(); const item = s.give(me, "frs_radio", NOW); run("radio on");
    expect(text(run("radio listen"))).toContain("Listening on FRS/GMRS channel 1.");
    expect(me.attrs?.radioInbox).toBeUndefined();
    const scan = run("radio scan");
    expect(text(scan)).toContain("Brief bursts of static");
    expect(scan.host).toEqual([{ type: "radio-scan", player: me.id, item: item.id, at: NOW }]);
    expect(text(run("radio scan"))).not.toContain("bursts of static");
    expect(item.radio).toMatchObject({ charge: 100, channel: 1 });
    item.radio!.charge = 1;
    const last = run("radio say Heading home");
    expect(text(last)).toContain("You press the talk switch");
    expect(text(last)).toContain("The radio falls silent as the battery runs flat.");
    expect(transmission(last).text).toBe("Heading home");
    expect(text(run("radio say Anyone there"))).not.toContain("press the talk switch");
  });

  it("selects, powers, tunes and transmits between compatible FRS/GMRS sets", () => {
    const { s, me, player, run } = setup();
    const tx = s.give(me, "frs_radio", NOW), listener = player("Bo"), rx = s.give(listener, "gmrs_radio", NOW);
    rx.radio!.on = true; rx.radio!.channel = 4;
    expect(text(run("use frs"))).toContain("FRS/GMRS");
    expect(text(run("transmit hello"))).toContain("Switch on");
    run("radio on"); run("radio tune channel 4"); beginConcealment(s, me, "hiding", NOW);
    const out = run("radio say meet at the bridge");
    expect(text(out, listener)).toContain('[FRS/GMRS 4] Asha: "meet at the bridge"');
    expect(transmission(out)).toMatchObject({ sender: me.id, origin: "a", band: "personal", channel: 4 });
    expect(tx.radio!.charge).toBe(99); expect(me.concealment).toBeUndefined();
    expect(TEMPLATES.frs_radio!.radio).toMatchObject({ on: false, channel: 1, charge: 100 });
  });

  it("accepts natural channel phrasing and retains strict channel limits", () => {
    const { s, me, run } = setup(); const item = s.give(me, "frs_radio", NOW);
    for (const command of ["radio tune 3", "radio tune channel 3", "radio tune to channel 3", "radio tune to 3", "RADIO TUNE TO THE CHANNEL 3", "radio tune ch. 3", "radio tune channel #3."]) {
      item.radio!.channel = 1;
      expect(text(run(command)), command).toContain("Tuned to FRS/GMRS channel 3.");
      expect(item.radio).toMatchObject({ channel: 3, charge: 100 });
    }
    for (const command of ["radio tune channel 0", "radio tune channel 23", "radio tune channel -1", "radio tune channel 1.5", "radio tune channel", "radio tune channel 3 junk"]) {
      expect(text(run(command)), command).toContain("Choose a channel from 1 to 22");
      expect(item.radio).toMatchObject({ channel: 3, charge: 100 });
    }
  });

  it("delivers once per listener and respects channels, bands, power, accessibility and sleep", () => {
    const { s, me, player, run } = setup(); s.give(me, "gmrs_radio", NOW); run("radio on");
    const listener = player("Bo"), one = s.give(listener, "frs_radio", NOW), two = s.give(listener, "gmrs_radio", NOW);
    one.radio!.on = two.radio!.on = true;
    const tx = transmission(run("transmit supplies arriving"));
    expect(receiveRadio(s, tx, s.area, 0).messages).toHaveLength(1);
    two.radio!.on = false;
    one.radio!.channel = 2; expect(receiveRadio(s, tx, s.area, 0).messages).toHaveLength(0);
    one.radio!.channel = 1; one.radio!.band = "amateur_vhf"; expect(receiveRadio(s, tx, s.area, 0).messages).toHaveLength(0);
    one.radio!.band = "personal"; one.radio!.charge = 0; expect(receiveRadio(s, tx, s.area, 0).messages).toHaveLength(0);
    one.radio!.charge = 100;
    const bag = s.give(listener, "backpack", NOW); one.loc = { in: bag.id };
    expect(receiveRadio(s, tx, s.area, 0).messages).toHaveLength(0);
    listener.equipment = { gear: { back: bag.id } };
    expect(receiveRadio(s, tx, s.area, 0).messages).toHaveLength(1);
    listener.conditions = { resting: "sleep" }; expect(receiveRadio(s, tx, s.area, 0).messages).toHaveLength(0);
    listener.conditions = {}; listener.player!.online = false; expect(receiveRadio(s, tx, s.area, 0).messages).toHaveLength(0);
  });

  it("checks power and charge before sending, throttles attempts, and consumes one replacement battery", () => {
    const { s, me, run } = setup(); const radio = s.give(me, "gmrs_radio", NOW);
    run("radio on"); radio.radio!.charge = 2;
    expect(run("radio say high power").host).toEqual([]); expect(radio.radio!.charge).toBe(2);
    run("radio power low"); const low = radioRange(radio);
    const out = run("radio say low power"); expect(transmission(out).rangeKm).toBe(low); expect(radio.radio!.charge).toBe(1);
    expect(run("transmit again").host).toEqual([]); expect(radio.radio!.charge).toBe(1);
    run("transmit again", NOW + RADIO_COOLDOWN_MS); expect(radio.radio).toMatchObject({ charge: 0, on: false });
    expect(text(run("radio on"))).toContain("flat");
    s.give(me, "radio_battery", NOW, 2); run("radio battery");
    expect(radio.radio!.charge).toBe(100); expect(s.countOf(me.id, "radio_battery")).toBe(1);
    run("radio battery"); expect(s.countOf(me.id, "radio_battery")).toBe(1);
    run("radio power high"); expect(radioRange(radio)).toBeGreaterThan(low);
  });

  it("rejects invalid settings and receive-only transmissions without spending charge", () => {
    const { s, me, run } = setup(); const item = s.give(me, "weather_radio", NOW);
    s.weather = { condition: "rain", tempC: 8, windKph: 25, source: "test" };
    run("radio on"); expect(text(run("radio listen"))).toContain("rain, 46°F (8°C)");
    for (const line of ["radio tune 0", "radio tune 8", "radio tune 1.5", "radio tune NaN", "radio power enormous", "transmit hello"]) {
      expect(run(line).host).toEqual([]);
    }
    expect(item.radio).toMatchObject({ channel: 1, charge: 100 });
  });

  it("keeps radio settings and selection on reload and does not substitute a lost set", () => {
    const { s, me, run } = setup(); const first = s.give(me, "frs_radio", NOW); s.give(me, "gmrs_radio", NOW);
    expect(run("radio say hello").host).toEqual([]);
    run("radio frs"); run("radio on"); run("radio tune 3"); run("transmit test");
    const loaded = new AreaState(s.area, s.config); loaded.loadMeta(s.meta());
    for (const e of s.entities.values()) loaded.entities.set(e.id, structuredClone(e));
    expect(text(handle(loaded, me.id, "radio status", { now: NOW, realNow: NOW }))).toContain("channel 3, battery 99%");
    expect(handle(loaded, me.id, "transmit repeat", { now: NOW, realNow: NOW }).host).toEqual([]);
    s.remove(first.id); expect(run("transmit test", NOW + RADIO_COOLDOWN_MS).host).toEqual([]);
    expect(text(run("radio"))).toContain("Choose a radio");
  });

  it("delivers to another area through the pure receiver using its local environment", () => {
    const a = setup("a"), b = setup("b");
    a.s.give(a.me, "gmrs_radio", NOW); const rx = b.s.give(b.me, "frs_radio", NOW); rx.radio!.on = true;
    a.run("radio on"); const tx = transmission(a.run("transmit camp is safe"));
    expect(text(receiveRadio(b.s, tx, a.s.area, 0.5), b.me)).toContain("camp is safe");
    expect(receiveRadio(b.s, tx, a.s.area, 100).messages).toEqual([]);
    b.s.area.environment = { terrain: "underground", building: { kind: "bunker", material: "concrete", condition: "intact", floors: 1 } };
    expect(receiveRadio(b.s, tx, a.s.area, 2).messages).toEqual([]);
  });
});

describe("radio signal model", () => {
  const tx: RadioTransmission = { from: "Ash", sender: "p:ash", origin: "a", band: "personal", channel: 1, rangeKm: 10, text: "Bring food and clean water" };
  it("boosts existing radios at both power settings without changing battery use or receive-only sets", () => {
    const { s, me } = setup(), item = s.give(me, "frs_radio", NOW), r = item.radio!;
    const charge = r.charge;
    r.powerW = r.maxPowerW;
    const high = radioRange(item);
    expect(high).toBeCloseTo(1.25 * r.rangePerWattKm * Math.sqrt(r.maxPowerW));
    r.powerW = r.maxPowerW / 4;
    expect(radioRange(item)).toBeCloseTo(high / 2);
    expect(r.charge).toBe(charge);
    r.maxPowerW = 0;
    expect(radioRange(item)).toBe(0);
  });

  it("makes higher ground and upper floors useful symmetrically, without an unlimited or plateau bonus", () => {
    const low = area("low"), high = area("high", { environment: { elevationM: 900, treeCover: 0, buildingDensity: 0 } });
    const flat = radioLink(tx, low, low, 14);
    expect(flat.quality).toBe("lost");
    expect(radioLink(tx, high, low, 14).quality).not.toBe("lost");
    expect(radioLink(tx, high, low, 14)).toEqual(radioLink(tx, low, high, 14));
    expect(radioLink(tx, high, high, 14)).toEqual(flat);
    const roof = area("roof", { environment: { elevationM: 0, heightAboveGroundM: 100, treeCover: 0, buildingDensity: 0 } });
    expect(radioLink(tx, low, roof, 14).quality).not.toBe("lost");
    const absurd = area("absurd", { environment: { elevationM: 1e9, heightAboveGroundM: 1e9, treeCover: 0, buildingDensity: 0 } });
    expect(radioLink(tx, low, absurd, 14).rangeKm).toBe(25);
    high.environment!.terrain = "underground";
    expect(radioLink(tx, high, low, 14).quality).toBe("lost");
    expect(radioLink({ ...tx, rangeKm: NaN }, low, low, 0).quality).toBe("lost");
  });
  it("loses strength with distance, buildings, forests, hills and storms; fog alone is not a wall", () => {
    const a = area("a"), b = area("b"), clear = radioLink(tx, a, b, 2);
    expect(radioLink(tx, a, b, 5).strength).toBeLessThan(clear.strength);
    for (const environment of [
      { treeCover: 0.95 }, { buildingDensity: 0.95 }, { terrain: "hills" as const },
      { building: { kind: "industrial" as const, material: "metal" as const, condition: "intact" as const, floors: 2 } },
    ]) expect(radioLink(tx, a, area("b", { environment }), 2).strength).toBeLessThan(clear.strength);
    expect(radioLink(tx, a, b, 2, { condition: "storm", tempC: 10, windKph: 50, source: "test" }).strength).toBeLessThan(clear.strength);
    expect(radioLink(tx, a, b, 2, { condition: "fog", tempC: 10, windKph: 0, source: "test" }).strength).toBe(clear.strength);
    expect(radioLink(tx, area("a", { environment: { elevationM: 300, treeCover: 0, buildingDensity: 0 } }), b, 2).rangeKm).toBeGreaterThan(clear.rangeKm);
    expect(radioLink(tx, a, b, NaN).quality).toBe("lost");
  });

  it("garbles marginal signals, suppresses lost signals, and improves radio grades only once", () => {
    const { s, me } = setup("b"); const item = s.give(me, "frs_radio", NOW); item.radio!.on = true;
    const marginal = receiveRadio(s, tx, area("a"), 7);
    expect(text(marginal)).toContain("broken by static"); expect(text(marginal)).not.toContain(tx.text);
    expect(receiveRadio(s, tx, area("a"), 9.5).messages).toEqual([]);
    const base = radioRange(item); applyQuality(item, "superb", 30, "search");
    expect(radioRange(item)).toBeGreaterThan(base); const once = radioRange(item);
    applyQuality(item, "legendary", 40, "search"); expect(radioRange(item)).toBe(once);
    expect(TEMPLATES.frs_radio!.radio!.rangePerWattKm).toBe(3);
  });
});
