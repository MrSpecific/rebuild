import { afterEach, describe, expect, it, vi } from "vitest";
import { channelFrequency, mountRadioControls } from "../public/radio-controls.js";

class Node {
  constructor(tag = "") { this.tag = tag; this.children = []; this.events = {}; this.attributes = {}; this.dataset = {}; this.value = ""; this.classes = new Set(); this.style = {}; this.classList = { toggle: (c, on) => { this.classes[on ? "add" : "delete"](c); } }; }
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
  const button = label => root.querySelectorAll("button").find(b => b.textContent === label || b.attributes["aria-label"] === label);
  const input = label => root.querySelectorAll("input").find(n => n.attributes["aria-label"] === label);
  const scan = { radio: "radio-1", band: "personal", at: 100_001, signals: [{ channel: 3, quality: "clear", strength: 75, at: 99_000, from: "Mara", text: "At the pump yard. <script>alert(1)</script>" }] };
  return { root, send, panel, view, scan, button, input };
}

describe("radio panel interactions", () => {
  it("coalesces rapid taps and keeps the latest channel through slow or unrelated updates", () => {
    const x = setup(), channel = x.input("Channel"), message = x.input("Radio message");
    x.send.mockImplementation(() => { x.panel.pending(); return true; });
    message.value = "At the bridge"; message.fire("input");
    for (let i = 0; i < 9; i++) { x.button("+").fire("click"); vi.advanceTimersByTime(30); }
    expect(channel.value).toBe("10"); expect(x.send).not.toHaveBeenCalled();
    expect(x.button("Talk").disabled).toBe(true);
    vi.advanceTimersByTime(150);
    expect(x.send).toHaveBeenLastCalledWith("radio #radio-1 tune 10", expect.any(String));
    for (let i = 0; i < 3; i++) x.button("+").fire("click");
    expect(channel.value).toBe("13"); expect(channel.disabled).toBe(false);
    x.panel.update(x.view); x.panel.refresh(); vi.advanceTimersByTime(1500);
    expect(channel.value).toBe("13"); expect(x.send).toHaveBeenCalledTimes(1);
    x.root.querySelectorAll("form")[0].fire("submit"); expect(x.send).toHaveBeenCalledTimes(1);
    x.panel.update({ ...x.view, sets: [{ ...x.view.sets[0], channel: 10 }] }); vi.advanceTimersByTime(0);
    expect(x.send).toHaveBeenLastCalledWith("radio #radio-1 tune 13", expect.any(String));
    expect(channel.value).toBe("13"); expect(x.button("Talk").disabled).toBe(true);
    x.panel.update({ ...x.view, sets: [{ ...x.view.sets[0], channel: 13 }] });
    expect(x.button("Talk").disabled).toBe(false); expect(message.value).toBe("At the bridge");
    expect(message.placeholder).toBe("Message on channel 13…"); expect(vi.getTimerCount()).toBe(0);
    x.root.querySelectorAll("form")[0].fire("submit");
    expect(x.send).toHaveBeenLastCalledWith("radio #radio-1 say At the bridge", expect.any(String));
  });

  it("wraps at either end and avoids sending cancelled intermediate selections", () => {
    const x = setup(), channel = x.input("Channel");
    x.button("−").fire("click"); expect(channel.value).toBe("22");
    x.button("+").fire("click"); expect(channel.value).toBe("1");
    vi.advanceTimersByTime(200); expect(x.send).not.toHaveBeenCalled();
    const weather = { ...x.view, sets: [{ ...x.view.sets[0], channels: 7, canTransmit: false, band: "weather" }] };
    x.panel.update(weather); channel.focus();
    channel.fire("keydown", { key: "ArrowDown" }); expect(channel.value).toBe("7");
    vi.advanceTimersByTime(150); expect(x.send).toHaveBeenLastCalledWith("radio #radio-1 tune 7", expect.any(String));
    channel.fire("keydown", { key: "ArrowUp" }); expect(channel.value).toBe("1");
    vi.advanceTimersByTime(150); expect(x.send).toHaveBeenCalledTimes(1);
    x.panel.update({ ...weather, sets: [{ ...weather.sets[0], channel: 7 }] }); vi.advanceTimersByTime(0);
    expect(x.send).toHaveBeenLastCalledWith("radio #radio-1 tune 1", expect.any(String));
    x.panel.update(weather); expect(channel.value).toBe("1"); expect(vi.getTimerCount()).toBe(0);
  });

  it.each(["disconnect", "pending", "selection", "removed", "cannotAct"])("discards queued channel changes on %s", interruption => {
    for (const inFlight of [false, true]) {
      const x = setup(); x.button("+").fire("click");
      if (inFlight) { vi.advanceTimersByTime(150); x.button("+").fire("click"); }
      if (interruption === "disconnect") { x.panel.connection(false); x.panel.connection(true); }
      if (interruption === "pending") x.panel.pending();
      if (interruption === "selection") x.panel.update({ ...x.view, selected: "other", sets: [{ ...x.view.sets[0], id: "other", channel: 5 }] });
      if (interruption === "removed") x.panel.update({ ...x.view, sets: [] });
      if (interruption === "cannotAct") x.panel.update({ ...x.view, canAct: false });
      vi.advanceTimersByTime(20_000); x.panel.update(x.view); vi.advanceTimersByTime(1000);
      expect(x.send).toHaveBeenCalledTimes(inFlight ? 1 : 0);
      expect(x.input("Channel").value).toBe("1"); expect(vi.getTimerCount()).toBe(0);
    }
  });

  it("returns to the confirmed channel after failed sends or timeouts without replaying changes", () => {
    const x = setup(); x.send.mockReturnValueOnce(false);
    x.button("+").fire("click"); vi.advanceTimersByTime(150);
    expect(x.input("Channel").value).toBe("1"); expect(x.button("+").disabled).toBe(false);
    x.button("+").fire("click"); vi.advanceTimersByTime(150); x.button("+").fire("click");
    vi.advanceTimersByTime(10_000);
    expect(x.root.textContent).toContain("Couldn't confirm the channel");
    expect(x.input("Channel").value).toBe("1"); expect(x.button("+").disabled).toBe(true);
    x.panel.update({ ...x.view, sets: [{ ...x.view.sets[0], channel: 2 }] }); vi.advanceTimersByTime(1000);
    expect(x.input("Channel").value).toBe("2"); expect(x.button("+").disabled).toBe(false);
    expect(x.send).toHaveBeenCalledTimes(2); expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps transmission ahead of folded traffic, preserving drafts and the chosen disclosure state", () => {
    const x = setup(), shell = x.root.children[0], form = x.root.querySelectorAll("form")[0];
    const traffic = x.root.querySelectorAll("details")[0], message = x.input("Radio message");
    expect(traffic.open).toBeFalsy();
    expect(shell.children.indexOf(form)).toBeLessThan(shell.children.indexOf(traffic));
    message.value = "At the bridge"; message.focus(); message.fire("input");
    const inbox = Array.from({ length: 20 }, (_, n) => ({ channel: 1, from: `Scout ${n}`, text: "The route is clear.", at: 99_000, quality: "clear" }));
    x.panel.update({ ...x.view, scan: x.scan, inbox });
    expect(traffic.open).toBeFalsy(); expect(traffic.children[0].textContent).toContain("1 channel · 20 received");
    expect(message.value).toBe("At the bridge"); expect(document.activeElement).toBe(message);
    traffic.open = true; x.panel.refresh(); x.panel.update({ ...x.view, scan: x.scan, inbox });
    expect(traffic.open).toBe(true); expect(message.value).toBe("At the bridge");
    form.fire("submit"); expect(x.send).toHaveBeenLastCalledWith("radio #radio-1 say At the bridge", expect.any(String));
  });

  it("visually sweeps every channel, wraps, and returns to the starting channel on silence", () => {
    const x = setup(), channel = x.input("Channel");
    const view = { ...x.view, sets: [{ ...x.view.sets[0], channel: 20 }] };
    x.panel.update(view);
    // The real command dispatcher marks every panel pending synchronously.
    x.send.mockImplementation(() => { x.panel.pending(); return true; });
    x.button("Scan channels").fire("click");
    x.panel.update({ ...view, scan: { ...x.scan, signals: [] } });
    const visited = [];
    for (let i = 0; i < 22; i++) { vi.advanceTimersByTime(80); visited.push(Number(channel.value)); x.panel.refresh(); }
    expect(visited).toEqual([21, 22, ...Array.from({ length: 20 }, (_, i) => i + 1)]);
    expect(channel.value).toBe("20"); expect(channel.disabled).toBe(false);
    expect(x.send).toHaveBeenCalledTimes(1); expect(vi.getTimerCount()).toBe(0);
  });

  it("waits for delayed results and chooses the next real signal in wrapping channel order", () => {
    const x = setup(), view = { ...x.view, sets: [{ ...x.view.sets[0], channel: 20 }] };
    x.panel.update(view); x.button("Scan channels").fire("click");
    vi.advanceTimersByTime(3000);
    expect(x.input("Channel").value).toBe("20"); expect(x.input("Channel").disabled).toBe(true);
    const signals = [3, 20, 22, 21].map(channel => ({ ...x.scan.signals[0], channel }));
    x.panel.update({ ...view, scan: { ...x.scan, signals } });
    expect(x.send).toHaveBeenLastCalledWith("radio #radio-1 tune 21", expect.any(String));
    x.panel.update({ ...view, sets: [{ ...view.sets[0], channel: 21 }], scan: { ...x.scan, signals } });
    expect(x.send).toHaveBeenCalledTimes(2); expect(vi.getTimerCount()).toBe(0);
  });

  it("does not retune for failed results, timeouts, other radios or interrupted sweeps", () => {
    for (const interruption of ["error", "timeout", "disconnect", "pending", "selection", "off", "retune"]) {
      const x = setup(); x.button("Scan channels").fire("click"); vi.advanceTimersByTime(80);
      if (interruption === "error") x.panel.update({ ...x.view, scan: { ...x.scan, error: "Unavailable" } });
      if (interruption === "timeout") vi.advanceTimersByTime(12_000);
      if (interruption === "disconnect") x.panel.connection(false);
      if (interruption === "pending") x.panel.pending();
      if (interruption === "selection") x.panel.update({ ...x.view, selected: "other", sets: [{ ...x.view.sets[0], id: "other" }] });
      if (interruption === "off") x.panel.update({ ...x.view, sets: [{ ...x.view.sets[0], on: false }] });
      if (interruption === "retune") x.panel.update({ ...x.view, sets: [{ ...x.view.sets[0], channel: 9 }] });
      vi.advanceTimersByTime(2000);
      x.panel.update({ ...x.view, scan: x.scan }); vi.advanceTimersByTime(12_000);
      expect(x.send, interruption).toHaveBeenCalledTimes(1); expect(vi.getTimerCount()).toBe(0);
    }
  });

  it("ignores old or mismatched scan results and respects reduced motion", () => {
    const x = setup(); vi.stubGlobal("matchMedia", () => ({ matches: true }));
    x.panel.update({ ...x.view, scan: x.scan }); x.button("Scan channels").fire("click");
    x.panel.update({ ...x.view, scan: x.scan }); vi.advanceTimersByTime(80);
    expect(x.input("Channel").value).toBe("1");
    x.panel.update({ ...x.view, scan: { ...x.scan, radio: "other", at: 100_002 } });
    vi.advanceTimersByTime(2000); expect(x.send).toHaveBeenCalledTimes(1);
    x.panel.update({ ...x.view, scan: { ...x.scan, at: 100_002 } });
    expect(x.send).toHaveBeenLastCalledWith("radio #radio-1 tune 3", expect.any(String));
  });

  it("shows scan progress, renders real results safely and tunes the exact set", () => {
    const x = setup(); x.button("Scan channels").fire("click");
    expect(x.send).toHaveBeenCalledWith("radio #radio-1 scan", expect.any(String));
    expect(x.button("Scan channels").disabled).toBe(true);
    x.panel.update({ ...x.view }); expect(x.button("Scan channels").disabled).toBe(true);
    x.panel.update({ ...x.view, scan: x.scan });
    const signal = x.root.querySelectorAll("button").find(b => b.dataset.channel === "3");
    expect(signal.textContent).toContain("Mara"); expect(signal.textContent).toContain("<script>");
    expect(x.root.querySelectorAll("script")).toEqual([]);
    expect(signal.disabled).toBe(true);
    vi.advanceTimersByTime(22 * 80);
    expect(x.send).toHaveBeenLastCalledWith("radio #radio-1 tune 3", expect.any(String));
    x.panel.update({ ...x.view, scan: x.scan, sets: [{ ...x.view.sets[0], channel: 3 }] });
    expect(x.input("Channel").value).toBe("3");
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
    expect(x.button("−").disabled).toBe(false);
    x.button("+").fire("click");
    expect(channel.value).toBe("2");
    x.button("+").fire("click"); expect(channel.value).toBe("3");
    expect(x.send).not.toHaveBeenCalled(); vi.advanceTimersByTime(150);
    expect(x.send).toHaveBeenLastCalledWith("radio #radio-1 tune 3", expect.any(String));
    expect(x.send).toHaveBeenCalledTimes(1);
    x.panel.update({ ...x.view, sets: [{ ...x.view.sets[0], channel: 3 }] });
    channel.focus(); channel.value = "22"; channel.fire("keydown", { key: "Enter" });
    expect(x.send).toHaveBeenLastCalledWith("radio #radio-1 tune 22", expect.any(String));
    x.panel.update({ ...x.view, sets: [{ ...x.view.sets[0], channel: 22 }] });
    expect(x.button("+").disabled).toBe(false);
    channel.fire("keydown", { key: "ArrowDown" });
    expect(channel.value).toBe("21"); vi.advanceTimersByTime(150);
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
    expect(channel.value).toBe("6"); vi.advanceTimersByTime(150);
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
    expect(x.button("Low").disabled).toBe(true); expect(x.button("+").disabled).toBe(false);
    x.panel.connection(false); x.panel.connection(true);
    channel.value = "3"; channel.fire("change"); expect(x.send).not.toHaveBeenCalled();
    x.panel.update(view); channel.value = "3"; channel.fire("change");
    expect(x.send).toHaveBeenLastCalledWith("radio #weather-2 tune 3", expect.any(String));
    x.panel.update(undefined);
    expect(() => x.button("+").fire("click")).not.toThrow();
  });

  const rootHas = (x, name) => x.root.classes.has(name);
  const byClass = (x, tag, cls) => x.root.querySelectorAll(tag).find(n => n.className === cls);

  it("turns the knob a click at a time with the keys, the wheel or a finger, and wraps", () => {
    const x = setup(), knob = byClass(x, "div", "radio-knob"), channel = x.input("Channel");
    knob.getBoundingClientRect = () => ({ left: 0, top: 0, width: 60, height: 60 }); knob.setPointerCapture = () => {};
    knob.fire("keydown", { key: "ArrowRight" }); expect(channel.value).toBe("2");
    knob.fire("wheel", { deltaY: 90, deltaMode: 0 }); expect(channel.value).toBe("22");
    knob.fire("pointerdown", { button: 0, pointerId: 1, clientX: 60, clientY: 30 });
    for (const deg of [10, 20, 30, 40]) knob.fire("pointermove", { clientX: 30 + 30 * Math.cos(deg * Math.PI / 180), clientY: 30 + 30 * Math.sin(deg * Math.PI / 180) });
    knob.fire("pointerup"); expect(channel.value).toBe("2");
    knob.fire("pointermove", { clientX: 30, clientY: 0 }); expect(channel.value).toBe("2");
    expect(x.send).not.toHaveBeenCalled(); vi.advanceTimersByTime(150);
    expect(x.send).toHaveBeenCalledTimes(1); expect(x.send).toHaveBeenLastCalledWith("radio #radio-1 tune 2", expect.any(String));
    x.panel.connection(false); knob.fire("keydown", { key: "ArrowRight" }); expect(channel.value).toBe("1");
  });

  it("lights up only for a call that really arrives on the channel you're on", () => {
    const x = setup(), call = { channel: 1, from: "Mara", text: "At the pump yard.", at: 100_500, quality: "clear", strength: 60 };
    const ticker = byClass(x, "p", "radio-ticker"), lit = () => byClass(x, "div", "radio-meter").children.filter(b => b.classes.has("lit")).length;
    expect(rootHas(x, "radio-is-hearing")).toBe(false); expect(lit()).toBe(0);
    x.panel.update({ ...x.view, inbox: [{ ...call, channel: 5 }] }); expect(rootHas(x, "radio-is-hearing")).toBe(false);
    x.panel.update({ ...x.view, inbox: [{ ...call, at: 100_600 }] });
    expect(rootHas(x, "radio-is-hearing")).toBe(true); expect(lit()).toBe(5); expect(ticker.textContent).toContain("At the pump yard.");
    vi.advanceTimersByTime(6001); x.panel.update({ ...x.view, inbox: [{ ...call, at: 100_600 }] });
    expect(rootHas(x, "radio-is-hearing")).toBe(false); expect(lit()).toBe(0);
    // Old messages on a set you've just picked up aren't new calls.
    const y = setup(); y.panel.update({ ...y.view, selected: "cb", sets: [{ ...y.view.sets[0], id: "cb", band: "CB" }], inbox: [call] });
    expect(rootHas(y, "radio-is-hearing")).toBe(false);
  });

  it("shows sending on the set that sent, and nothing on the glass of a set that's off", () => {
    const x = setup(); x.panel.update({ ...x.view, readyAt: 103_000 });
    expect(rootHas(x, "radio-is-sending")).toBe(true);
    x.panel.update({ ...x.view, readyAt: 103_000, selected: "b", sets: [{ ...x.view.sets[0], id: "b" }] }); expect(rootHas(x, "radio-is-sending")).toBe(false);
    x.panel.update({ ...x.view, sets: [{ ...x.view.sets[0], on: false }], scan: x.scan });
    expect(byClass(x, "p", "radio-ticker").textContent).toBe(""); expect(rootHas(x, "radio-is-on")).toBe(false);
    x.panel.update({ ...x.view, sets: [{ ...x.view.sets[0], on: false, charge: 0 }] }); expect(byClass(x, "p", "radio-ticker").textContent).toBe("Battery flat");
  });

  it("tunes from the dial, leaning towards a channel somebody was heard on", () => {
    const x = setup(), dial = byClass(x, "div", "radio-dial"); dial.getBoundingClientRect = () => ({ left: 0, width: 220 });
    x.panel.update({ ...x.view, scan: x.scan }); dial.fire("click", { clientX: 36 });
    expect(x.send).toHaveBeenLastCalledWith("radio #radio-1 tune 3", expect.any(String));
    x.panel.update({ ...x.view, scan: x.scan, sets: [{ ...x.view.sets[0], channel: 3 }] }); dial.fire("click", { clientX: 155 });
    expect(x.send).toHaveBeenLastCalledWith("radio #radio-1 tune 16", expect.any(String));
  });

  it("gives real frequencies where a band has them", () => {
    expect([1, 7, 8, 14, 15, 22].map(ch => channelFrequency("FRS/GMRS", ch))).toEqual(["462.5625", "462.7125", "467.5625", "467.7125", "462.5500", "462.7250"]);
    expect([1, 19, 23, 40].map(ch => channelFrequency("CB", ch))).toEqual(["26.965", "27.185", "27.255", "27.405"]);
    expect(channelFrequency("weather", 1)).toBe("162.550"); expect(channelFrequency("ham VHF", 4)).toBe("M-04");
  });
});
