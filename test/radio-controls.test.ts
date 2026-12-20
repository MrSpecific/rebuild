import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { pickerTargets, verbTargets } from "../src/engine/commands";
import { radioView } from "../src/engine/radio";
import { AreaState } from "../src/engine/state";
// @ts-expect-error browser module
import { RadioControls } from "../public/radio-controls.js";
// @ts-expect-error browser module
import { pickerFor, complete } from "../public/complete.js";

const NOW = 1000 * HOUR;
function setup() {
  const s = new AreaState({ id: "test", name: "Test", desc: "Quiet.", region: "r", outdoor: false, tags: ["lit"], exits: [] }, withConfig({ minds: { enabled: false } }));
  initArea(s, NOW); const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  const run = (line: string) => handle(s, me.id, line, { now: NOW, realNow: NOW });
  return { s, me, run };
}

describe("radio controls and suggestions", () => {
  it("projects accessible sets without changing world state or choosing among multiple radios", () => {
    const { s, me, run } = setup();
    const first = s.give(me, "frs_radio", NOW), second = s.give(me, "weather_radio", NOW);
    const bag = s.give(me, "backpack", NOW); const packed = s.spawn("gmrs_radio", { in: bag.id }, NOW);
    expect(radioView(s, me, NOW)).toMatchObject({ selected: undefined, sets: [{ id: first.id }, { id: second.id }] });
    run("wear backpack"); expect(radioView(s, me, NOW)!.sets.map(r => r.id)).toContain(packed.id);
    run(`radio #${first.id}`); s.dirty.clear();
    const before = JSON.stringify([...s.entities.values()]); radioView(s, me, NOW);
    expect(JSON.stringify([...s.entities.values()])).toBe(before); expect(s.dirty.size).toBe(0);
    s.remove(first.id); expect(radioView(s, me, NOW)!.selected).toBeUndefined();
  });

  it("addresses the exact set on every action, including duplicate names and stale selection", () => {
    const { s, me, run } = setup(); const first = s.give(me, "frs_radio", NOW), second = s.give(me, "frs_radio", NOW);
    run(`radio #${first.id}`);
    run(`radio #${second.id} tune channel 3`); run(`radio #${second.id} on`);
    const sent = run(`radio #${second.id} say testing second set`);
    expect(sent.host.some(h => h.type === "radio" && h.transmission.channel === 3)).toBe(true);
    expect(first.radio).toMatchObject({ channel: 1, on: false, charge: 100 });
    expect(second.radio).toMatchObject({ channel: 3, on: true, charge: 99 });
    expect(me.attrs!.selectedRadio).toBe(first.id);
    s.remove(second.id); const missing = run(`radio #${second.id} tune 5`);
    expect(missing.host).toEqual([]); expect(first.radio!.channel).toBe(1);
  });

  it("offers only the selected set's channels and capabilities, leaving free-form messages alone", () => {
    const { s, me, run } = setup(); const frs = s.give(me, "frs_radio", NOW); const weather = s.give(me, "weather_radio", NOW);
    const options = (line: string) => pickerFor(line, verbTargets(), pickerTargets(s, me, NOW))?.options ?? [];
    expect(options("radio tune ")).toEqual([]);
    run(`radio #${frs.id}`);
    for (const line of ["radio tune ", "radio tune channel ", "radio tune to channel ", "radio tune to the channel "]) expect(options(line)).toHaveLength(22);
    expect(options("radio ").map((o: { fill: string }) => o.fill)).toContain("on");
    expect(options("radio ").map((o: { fill: string }) => o.fill)).not.toContain("off");
    run(`radio #${weather.id}`);
    expect(options("radio tune channel ")).toHaveLength(7); expect(options("radio tune 8")).toEqual([]);
    expect(options("radio power ")).toEqual([]);
    expect(options("radio ").map((o: { fill: string }) => o.fill)).not.toContain("power high");
    for (const line of ["radio say water", "transmit water", "radio tune channel 99", "radio power "]) {
      expect(options(line)).toEqual([]); expect(complete(line, null, ["radio"], ["water", "weather radio"], verbTargets())).toBeNull();
    }
  });

  it("blocks double taps, stale reconnects, invalid settings and sends only eligible transmissions", () => {
    const { s, me, run } = setup(); const radio = s.give(me, "gmrs_radio", NOW);
    const c = new RadioControls(); c.connection(true); c.update(radioView(s, me, NOW));
    expect(c.command("say", "hello", NOW)).toBeUndefined();
    const on = c.command("on", "", NOW); expect(on.line).toBe(`radio #${radio.id} on`);
    expect(c.command("on", "", NOW)).toBeUndefined(); run(on.line); c.update(radioView(s, me, NOW));
    expect(c.command("tune", 23, NOW)).toBeUndefined();
    const tx = c.command("say", " hello ", NOW); expect(tx.line).toBe(`radio #${radio.id} say hello`);
    run(tx.line); c.update(radioView(s, me, NOW));
    expect(c.command("say", "again", NOW)).toBeUndefined();
    expect(c.command("say", "x".repeat(281), NOW + 4000)).toBeUndefined();
    c.connection(false); c.connection(true); expect(c.command("off", "", NOW + 4000)).toBeUndefined();
    c.update(radioView(s, me, NOW)); expect(c.command("off", "", NOW + 4000).line).toBe(`radio #${radio.id} off`);
  });

  it("hides transmit capabilities on weather sets and respects low charge and missing batteries", () => {
    const { s, me } = setup(); const radio = s.give(me, "weather_radio", NOW); radio.radio!.on = true;
    const c = new RadioControls(); c.connection(true); c.update(radioView(s, me, NOW));
    expect(c.command("say", "hello", NOW)).toBeUndefined(); expect(c.command("power", "high", NOW)).toBeUndefined();
    expect(c.command("battery", "", NOW)).toBeUndefined(); expect(c.command("listen", "", NOW).line).toContain("listen");
    s.remove(radio.id); const tx = s.give(me, "gmrs_radio", NOW); delete me.attrs!.selectedRadio; tx.radio!.on = true; tx.radio!.charge = 2;
    c.update(radioView(s, me, NOW)); expect(c.command("say", "hello", NOW)).toBeUndefined();
    s.give(me, "radio_battery", NOW); c.update(radioView(s, me, NOW)); expect(c.command("battery", "", NOW).line).toContain("battery");
  });
});
