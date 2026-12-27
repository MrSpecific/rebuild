import { afterEach, describe, expect, it, vi } from "vitest";
import { mountRadioControls } from "../public/radio-controls.js";

class Node {
  constructor(tag = "") { this.tag = tag; this.children = []; this.events = {}; this.attributes = {}; this.dataset = {}; this.value = ""; this.classList = { toggle() {} }; }
  set textContent(text) { this.text = text; this.children = []; }
  get textContent() { return (this.text ?? "") + this.children.map(c => c.textContent).join(""); }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.text = ""; this.children = [...nodes]; }
  setAttribute(k, v) { this.attributes[k] = v; }
  addEventListener(k, fn) { this.events[k] = fn; }
  fire(k, detail = {}) { if (!this.disabled) this.events[k]?.({ preventDefault() {}, ...detail }); }
  querySelectorAll(tag) { return this.children.flatMap(c => [...(c.tag === tag ? [c] : []), ...c.querySelectorAll(tag)]); }
  focus() { document.activeElement = this; }
  blur() { document.activeElement = null; }
}
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
function setup() {
  vi.useFakeTimers(); vi.setSystemTime(100_000);
  vi.stubGlobal("document", { createElement: tag => new Node(tag), activeElement: null });
  vi.stubGlobal("localStorage", { getItem: () => "1", setItem() {} });
  const root = new Node(), opener = new Node("button"), send = vi.fn(() => true), panel = mountRadioControls(root, send, opener);
  const view = { selected: "radio-1", canAct: true, readyAt: 0, sets: [{ id: "radio-1", name: "a field radio", band: "FRS/GMRS", channel: 1, channels: 22, on: true, charge: 75, power: "high", watts: 5, rangeKm: 6.7, canTransmit: true, canReplaceBattery: false }] };
  panel.connection(true); panel.update(view);
  const button = label => root.querySelectorAll("button").find(b => b.textContent === label);
  const input = label => root.querySelectorAll("input").find(n => n.attributes["aria-label"] === label);
  const scan = { radio: "radio-1", band: "personal", at: 100_001, signals: [{ channel: 3, quality: "clear", strength: 75, at: 99_000, from: "Mara", text: "At the pump yard. <script>alert(1)</script>" }] };
  return { root, send, panel, view, scan, button, input };
}

describe("radio panel interactions", () => {
  it("shows scan progress, renders real results safely and tunes the exact set", () => {
    const x = setup(); x.button("Scan channels").fire("click");
    expect(x.send).toHaveBeenCalledWith("radio #radio-1 scan", expect.any(String));
    expect(x.button("Scanning…").disabled).toBe(true);
    x.panel.update({ ...x.view }); expect(x.button("Scanning…").disabled).toBe(true);
    x.panel.update({ ...x.view, scan: x.scan });
    const signal = x.root.querySelectorAll("button").find(b => b.dataset.channel === "3");
    expect(signal.textContent).toContain("Mara"); expect(signal.textContent).toContain("<script>");
    expect(x.root.querySelectorAll("script")).toEqual([]);
    signal.fire("click"); expect(x.send).toHaveBeenLastCalledWith("radio #radio-1 tune 3", expect.any(String));
  });

  it("shows empty and failed sweeps, and retains drafts until a successful transmission", () => {
    const x = setup(), input = x.input("Radio message");
    input.value = "Meet me at the bridge"; input.focus(); input.fire("input");
    x.panel.update({ ...x.view, scan: { ...x.scan, signals: [] } }); expect(x.root.textContent).toContain("No recent signals");
    expect(input.value).toBe("Meet me at the bridge"); expect(document.activeElement).toBe(input);
    x.panel.update({ ...x.view, scan: { ...x.scan, error: "Couldn't complete the channel sweep." } });
    expect(x.root.textContent).toContain("Couldn't complete");
    x.root.querySelectorAll("form")[0].fire("submit");
    x.panel.update(x.view); expect(input.value).toBe("Meet me at the bridge");
    x.panel.update({ ...x.view, readyAt: 103_000 }); expect(input.value).toBe("");
  });

  it("blocks stale taps and resets an interrupted scan on disconnect or power-off", () => {
    const x = setup(); x.button("Scan channels").fire("click");
    x.panel.connection(false); expect(x.button("Scan channels").disabled).toBe(true);
    x.panel.connection(true); expect(x.button("Scan channels").disabled).toBe(true);
    x.panel.update({ ...x.view, sets: x.view.sets.map(r => ({ ...r, on: false })) });
    expect(x.button("Scan channels").disabled).toBe(true); expect(x.button("Power on").disabled).toBe(false);
  });

  it("keeps the draft and clears pending state when sending fails locally", () => {
    const x = setup(); x.send.mockReturnValue(false); x.button("Scan channels").fire("click");
    expect(x.button("Scan channels").disabled).toBe(false);
    const input = x.input("Radio message"); input.value = "Hello"; input.fire("input"); x.root.querySelectorAll("form")[0].fire("submit");
    expect(input.value).toBe("Hello");
  });

  it("tunes from the readout with step buttons or direct entry, without settings dropdowns", () => {
    const x = setup(), channel = x.input("Channel");
    expect(x.root.querySelectorAll("select").map(n => n.attributes["aria-label"])).toEqual(["Radio"]);
    expect(channel.value).toBe("1"); expect(channel.max).toBe("22");
    expect(x.button("−").disabled).toBe(true);
    x.button("+").fire("click");
    expect(x.send).toHaveBeenLastCalledWith("radio #radio-1 tune 2", expect.any(String));
    x.button("+").fire("click"); expect(x.send).toHaveBeenCalledTimes(1);
    // Only an acknowledged status changes the actual readout.
    expect(channel.value).toBe("1");
    x.panel.update({ ...x.view, sets: [{ ...x.view.sets[0], channel: 2 }] });
    expect(channel.value).toBe("2");
    channel.focus(); channel.value = "22"; channel.fire("keydown", { key: "Enter" });
    expect(x.send).toHaveBeenLastCalledWith("radio #radio-1 tune 22", expect.any(String));
    x.panel.update({ ...x.view, sets: [{ ...x.view.sets[0], channel: 22 }] });
    expect(x.button("+").disabled).toBe(true);
    channel.fire("keydown", { key: "ArrowDown" });
    expect(x.send).toHaveBeenLastCalledWith("radio #radio-1 tune 21", expect.any(String));
  });

  it("validates typed channels, preserves edits on refresh, and lets Escape cancel", () => {
    const x = setup(), channel = x.input("Channel");
    channel.focus(); channel.value = "17";
    x.panel.update({ ...x.view }); expect(channel.value).toBe("17");
    for (const value of ["", "0", "23", "1.5", "1e1"]) {
      channel.value = value; channel.fire("change");
      expect(x.send).not.toHaveBeenCalled(); expect(channel.attributes["aria-invalid"]).toBe("true");
      expect(x.root.textContent).toContain("Choose a whole channel from 1 to 22.");
    }
    channel.fire("keydown", { key: "Escape" });
    expect(channel.value).toBe("1"); expect(channel.attributes["aria-invalid"]).toBe("false");
    channel.value = "5"; channel.fire("keydown", { key: "ArrowUp" });
    expect(x.send).toHaveBeenLastCalledWith("radio #radio-1 tune 6", expect.any(String));
  });

  it("switches transmit power in place and ignores the already selected mode", () => {
    const x = setup();
    expect(x.button("High").attributes["aria-pressed"]).toBe("true");
    x.button("High").fire("click"); expect(x.send).not.toHaveBeenCalled();
    x.button("Low").fire("click");
    expect(x.send).toHaveBeenCalledWith("radio #radio-1 power low", expect.any(String));
    expect(x.button("High").disabled).toBe(true);
    expect(x.button("High").attributes["aria-pressed"]).toBe("true");
    x.panel.update({ ...x.view, sets: [{ ...x.view.sets[0], power: "low", watts: 1.25 }] });
    expect(x.button("Low").attributes["aria-pressed"]).toBe("true");
    expect(x.button("High").attributes["aria-pressed"]).toBe("false");
  });

  it("resets channel edits for a different set and respects receive-only and disconnected states", () => {
    const x = setup(), channel = x.input("Channel"); channel.focus(); channel.value = "21";
    const weather = { ...x.view.sets[0], id: "weather-2", band: "weather", channel: 7, channels: 7, canTransmit: false };
    const view = { ...x.view, selected: weather.id, sets: [weather] };
    x.panel.update(view); expect(channel.value).toBe("7"); expect(channel.max).toBe("7");
    expect(x.root.querySelectorAll("div").find(n => n.className === "radio-power-field").hidden).toBe(true);
    expect(x.button("Low").disabled).toBe(true); expect(x.button("+").disabled).toBe(true);
    x.panel.connection(false); x.panel.connection(true);
    channel.value = "3"; channel.fire("change"); expect(x.send).not.toHaveBeenCalled();
    x.panel.update(view); channel.value = "3"; channel.fire("change");
    expect(x.send).toHaveBeenLastCalledWith("radio #weather-2 tune 3", expect.any(String));
    x.panel.update(undefined);
    expect(() => x.button("+").fire("click")).not.toThrow();
  });
});
