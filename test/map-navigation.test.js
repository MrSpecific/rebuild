import { afterEach, describe, expect, it, vi } from "vitest";
import { mountMapNavigation } from "../public/map-navigation.js";

class Node {
  constructor(tag = "section") { this.tag = tag; this.children = []; this.events = {}; this.attributes = {}; this.textContent = ""; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(key, value) { this.attributes[key] = value; }
  addEventListener(key, fn) { this.events[key] = fn; }
  click() { if (!this.disabled) this.events.click?.(); }
}
afterEach(() => vi.unstubAllGlobals());
function setup() {
  vi.stubGlobal("document", { createElement: tag => new Node(tag) });
  const root = new Node(), run = vi.fn(() => true), changed = vi.fn();
  const panel = mountMapNavigation(root, run, changed);
  const [destination, detail, actions] = root.children, [next, stop] = actions.children;
  const status = { actions: { canAct: true }, exits: [{ dir: "north", to: "The bridge", note: "low-tide crossing", next: { to: "Seal Shelf" } }] };
  panel.connection(true); panel.update(status);
  return { root, panel, run, changed, status, destination, detail, next, stop };
}

describe("navigation from the map", () => {
  it("uses the server's marked step and explains the next stop and destination", () => {
    const x = setup();
    expect(x.root.hidden).toBe(false);
    expect(x.destination.textContent).toBe("Heading for Seal Shelf");
    expect(x.detail.textContent).toBe("Next: The bridge · low-tide crossing");
    expect(x.next.textContent).toBe("Next stop · north");
    x.next.click(); x.next.click(); x.stop.click();
    expect(x.run.mock.calls).toEqual([["north"]]);
    expect(x.next.disabled).toBe(true);
  });

  it("waits for the command's status and changes direction after arrival", () => {
    const x = setup();
    x.next.click();
    x.panel.update(x.status, false);
    expect(x.next.disabled).toBe(true);
    x.panel.invalidate();
    x.panel.connection(true);
    expect(x.next.disabled).toBe(true);
    x.panel.update({ ...x.status, exits: [{ dir: "west", to: "The landing", next: { to: "Seal Shelf" } }] });
    x.next.click();
    expect(x.run.mock.calls).toEqual([["north"], ["west"]]);
  });

  it("keeps the next step disabled during travel, even at zero remaining time until arrival is confirmed", () => {
    const x = setup(), travel = { destination: { name: "The bridge" }, remainingMs: 0, paused: false };
    x.panel.update({ ...x.status, travel });
    expect(x.next.textContent).toBe("Travelling…");
    x.next.click(); expect(x.run).not.toHaveBeenCalled();
    expect(x.stop.textContent).toBe("Stop");
    x.stop.click(); expect(x.run).toHaveBeenCalledWith("stop");
    x.panel.update({ ...x.status, travel: { ...travel, paused: true }, journeyStop: true });
    expect(x.next.textContent).toBe("Resume journey");
    x.next.click(); expect(x.run).toHaveBeenLastCalledWith("journey resume");
  });

  it("does not replay a stale direction after disconnection", () => {
    const x = setup();
    x.panel.connection(false); x.next.click();
    expect(x.detail.textContent).toBe("Reconnecting…");
    x.panel.connection(true); x.next.click();
    expect(x.run).not.toHaveBeenCalled();
    expect(x.detail.textContent).toBe("Updating your position…");
    x.panel.update(x.status); x.next.click();
    expect(x.run).toHaveBeenCalledTimes(1);
  });

  it("clears controls when a route finishes or is cancelled, including within the same map place", () => {
    const x = setup();
    x.stop.click(); expect(x.run).toHaveBeenCalledWith("navigate stop");
    x.panel.update({ ...x.status, exits: [{ dir: "south", to: "The bridge" }] });
    expect(x.root.hidden).toBe(true);
    expect(x.next.disabled).toBe(true);
  });

  it.each([
    { actions: { canAct: false } },
    { actions: { canAct: true, recovery: [] } },
    { panel: { fight: { foes: [{ id: "raider" }] } } },
  ])("does not offer forward travel while action is blocked: %j", blocked => {
    const x = setup(); x.panel.update({ ...x.status, ...blocked });
    expect(x.next.disabled).toBe(true);
    x.next.click(); expect(x.run).not.toHaveBeenCalled();
  });

  it("recovers from rejected sends and server errors without retrying on its own", () => {
    const x = setup(); x.run.mockReturnValueOnce(false);
    x.next.click(); expect(x.next.disabled).toBe(false);
    x.next.click(); expect(x.next.disabled).toBe(true);
    x.panel.failed(); expect(x.next.disabled).toBe(false);
    expect(x.run).toHaveBeenCalledTimes(2);
  });

  it("guards Turn back with the same pending state as the next-step buttons", () => {
    const x = setup();
    x.panel.send("turn back"); x.panel.send("turn back");
    expect(x.run).toHaveBeenCalledTimes(1);
    expect(x.changed).toHaveBeenLastCalledWith({ canSend: false });
    x.panel.update(x.status);
    expect(x.changed).toHaveBeenLastCalledWith({ canSend: true });
  });

  it("sets off, pauses and resumes a trip that takes its own steps", () => {
    const x = setup(), auto = x.root.children[2].children[2], going = { to: "Seal Shelf", on: true, note: "9 moves to go" };
    expect(auto.textContent).toBe("Travel there");
    auto.click(); expect(x.run).toHaveBeenLastCalledWith("auto");
    x.panel.update({ ...x.status, auto: going });
    expect([auto.textContent, x.next.hidden, x.detail.textContent]).toEqual(["Pause", true, "9 moves to go"]);
    auto.click(); expect(x.run).toHaveBeenLastCalledWith("pause");
    x.panel.update({ ...x.status, auto: { ...going, on: false } });
    expect([auto.textContent, x.next.hidden]).toEqual(["Resume", false]);
    auto.click(); expect(x.run).toHaveBeenLastCalledWith("resume");
    x.panel.update({ ...x.status, auto: going });
    x.stop.click(); expect(x.run).toHaveBeenLastCalledWith("navigate stop");
  });

  it("doesn't offer to follow somebody else's destination alone", () => {
    const x = setup();
    x.panel.update({ ...x.status, exits: [{ dir: "north", next: { to: "Seal Shelf", who: "Bo" } }] });
    expect(x.root.children[2].children[2].hidden).toBe(true);
  });
});
