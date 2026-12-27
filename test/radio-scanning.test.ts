import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { radioView, receiveRadio } from "../src/engine/radio";
import { RADIO_SCAN_WINDOW_MS, scanSignals } from "../src/engine/radio-signals";
import { AreaState } from "../src/engine/state";
import type { AreaDef, RadioTransmission } from "../src/engine/types";

const NOW = 1000 * HOUR;
const area = (id: string, lon: number): AreaDef => ({ id, name: id, desc: "Open ground", region: "r", outdoor: true, tags: ["lit"], coords: { lat: 45, lon }, environment: { terrain: "plains", treeCover: 0, buildingDensity: 0, elevationM: 0 }, exits: [] });
const origin = area("origin", -122), destination = area("receiver", -122.01), far = area("far", -125);
const tx: RadioTransmission = { from: "Mara", sender: "npc:mara", origin: origin.id, band: "personal", channel: 3, rangeKm: 10, text: "Checking in from the pump yard." };
const scan = (activity: { tx: RadioTransmission; at: number }[], weather?: AreaState["weather"]) => scanSignals(activity, destination, "personal", 22, weather, NOW, [origin, destination, far], "p:ana");

describe("channel scanning", () => {
  it("finds actual traffic across channels, with readable signal strength and age", () => {
    const result = scan([{ tx, at: NOW - 1000 }, { tx: { ...tx, channel: 8, from: "Sentry" }, at: NOW - 2000 }]);
    expect(result.map(r => r.channel)).toEqual([3, 8]);
    expect(result[0]).toMatchObject({ from: "Mara", text: tx.text, at: NOW - 1000, quality: "clear" });
    expect(result[0]!.strength).toBeGreaterThan(0);
    expect(result[0]).not.toHaveProperty("origin");
  });

  it("never invents activity or reveals out-of-range, expired, incompatible or own transmissions", () => {
    expect(scan([])).toEqual([]);
    const unheard = [{ ...tx, origin: "missing" }, { ...tx, origin: "far" }, { ...tx, band: "cb" as const }, { ...tx, channel: 23 }, { ...tx, sender: "p:ana" }].map(tx => ({ tx, at: NOW }));
    expect(scan([...unheard, { tx, at: NOW - RADIO_SCAN_WINDOW_MS - 1 }, { tx, at: NOW + 1 }])).toEqual([]);
  });

  it("keeps the most recent receivable call per channel and applies terrain and static", () => {
    const weak = { ...tx, rangeKm: 1.1, text: "Bring clean water to camp" };
    const result = scan([{ tx, at: NOW - 1000 }, { tx: weak, at: NOW }]);
    expect(result).toHaveLength(1); expect(result[0]!.quality).toBe("scratchy"); expect(result[0]!.text).toContain("…");
    const storm = { condition: "storm" as const, tempC: 5, windKph: 50, source: "test" };
    expect(scan([{ tx: weak, at: NOW }], storm)).toEqual([]);
  });

  it("requests a host sweep for the exact set, without retuning or spending its battery", () => {
    const s = new AreaState(destination, withConfig()); initArea(s, NOW);
    const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW); const r = s.give(p, "gmrs_radio", NOW); r.radio!.on = true; r.radio!.channel = 8;
    const out = handle(s, p.id, `radio #${r.id} scan`, { now: NOW, realNow: NOW });
    expect(out.host).toContainEqual({ type: "radio-scan", player: p.id, item: r.id, at: NOW });
    expect(r.radio).toMatchObject({ channel: 8, charge: 100 });
    expect(handle(s, p.id, "radio scan", { now: NOW, realNow: NOW + 1 }).host.some(h => h.type === "radio-scan")).toBe(false);
    p.attrs!.radioScan = { radio: r.id, band: "personal", at: NOW, signals: scan([{ tx, at: NOW }]) };
    expect(radioView(s, p, NOW)?.scan?.signals[0]?.channel).toBe(3);
    s.remove(r.id); const weather = s.give(p, "weather_radio", NOW); weather.radio!.on = true;
    expect(radioView(s, p, NOW)?.scan).toBeUndefined();
    expect(handle(s, p.id, `radio #${weather.id} scan`, { now: NOW, realNow: NOW + 4000 }).host.some(h => h.type === "radio-scan")).toBe(false);
  });

  it("logs only traffic actually received on a powered matching set", () => {
    const s = new AreaState(destination, withConfig()); initArea(s, NOW);
    const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW); const r = s.give(p, "gmrs_radio", NOW); r.radio!.on = true;
    receiveRadio(s, tx, origin, 0.5); expect(radioView(s, p, NOW)?.inbox).toEqual([]);
    r.radio!.channel = 3; receiveRadio(s, tx, origin, 0.5);
    expect(radioView(s, p, NOW)?.inbox).toHaveLength(1);
    const answer = handle(s, p.id, "radio listen", { now: NOW, realNow: Date.now() });
    expect(answer.messages.map(m => m.text).join()).toContain(tx.text);
  });
});
