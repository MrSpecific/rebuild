import { afterEach, describe, expect, it, vi } from "vitest";
import { FishingControls, mountFishingControls } from "../public/fishing-controls.js";

class Node {
  constructor(tag = "") { this.tag = tag; this.children = []; this.events = {}; this.attributes = {}; this.dataset = {}; this.classList = { toggle() {} }; }
  set textContent(t) { this.text = String(t); this.children = []; }
  get textContent() { return (this.text ?? "") + this.children.map(c => c.textContent).join(""); }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(k, v) { this.attributes[k] = v; }
  addEventListener(k, fn) { this.events[k] = fn; }
  fire(k) { if (!this.disabled && !this.hidden) this.events[k]?.(); }
  focus() { document.activeElement = this; }
  all(tag) { return this.children.flatMap(c => [...(c.tag === tag ? [c] : []), ...c.all(tag)]); }
}
const action = (id, revision = 2) => ({ id, label: id, hint: `${id} hint`, enabled: true, command: `fish @cast-1:${revision} ${id}` });
const view = (extra = {}) => ({ area: "river", place: "Riverbank", open: true, serverNow: 100_000, stage: "hooked", session: "cast-1", revision: 2,
  gear: "a handline", water: "Moving water", conditions: "drizzle", note: "The fish turns.", cue: "Turning — work the line", tension: 45, progress: 24,
  waitMs: 0, actionWaitMs: 0, deadlineMs: 30_000, cooldownMs: 0, actions: [action("reel"), action("steady"), action("ease")], ...extra });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
function setup() {
  vi.useFakeTimers(); vi.setSystemTime(100_000);
  vi.stubGlobal("document", { createElement: tag => new Node(tag), activeElement: null });
  const root = new Node(), send = vi.fn(() => true), panel = mountFishingControls(root, send);
  panel.connection(true); panel.update(view());
  return { root, send, panel, button: id => root.all("button").find(b => b.dataset.action === id) };
}
describe("fishing controls", () => {
  it("offers waiting, empty retrieval and recasting without automatically advancing the cast", () => {
    const x = setup(); x.panel.update(view({ stage: "waiting", actions: [action("wait"), action("reel"), action("recast")] }));
    expect(x.root.textContent).toContain("You can rest while waiting");
    vi.advanceTimersByTime(50_000); x.panel.refresh(); expect(x.send).not.toHaveBeenCalled();
    x.button("recast").fire("click"); expect(x.send).toHaveBeenCalledWith("fish @cast-1:2 recast", "recast");
  });
  it("requires connection, fresh state, and acknowledgment; it sends exactly the server command", () => {
    const c = new FishingControls(); c.update(view());
    expect(c.command("reel")).toBeUndefined();
    c.connection(true); expect(c.command("reel")).toBeUndefined();
    c.update(view()); expect(c.command("reel")).toEqual({ line: "fish @cast-1:2 reel", label: "reel" });
    expect(c.command("reel")).toBeUndefined();
    c.connection(false); c.connection(true);
    expect(c.command("reel")).toBeUndefined();
    c.update(view({ revision: 3, actions: [action("reel", 3)] }));
    expect(c.command("reel")?.line).toBe("fish @cast-1:3 reel");
  });
  it("ignores late views and lower revisions, and won't invent unavailable actions", () => {
    const c = new FishingControls(); c.connection(true); c.update(view());
    c.update(view({ serverNow: 90_000, revision: 1 }));
    c.update(view({ serverNow: 100_000, revision: 1 }));
    expect(c.view.revision).toBe(2); expect(c.command("keep")).toBeUndefined();
    c.update(view({ blocked: "Deal with the fight" })); expect(c.command("reel")).toBeUndefined();
    expect(c.stop()?.line).toBe("fish @cast-1:2 stop");
  });
  it("uses relative timers despite clock skew, enabling moves after the delay without auto-sending", () => {
    const x = setup();
    x.panel.update(view({ serverNow: 900_000, actionWaitMs: 1000 }));
    expect(x.button("reel").disabled).toBe(true);
    vi.advanceTimersByTime(1000); x.panel.refresh();
    expect(x.button("reel").disabled).toBe(false); expect(x.send).not.toHaveBeenCalled();
    x.button("reel").fire("click"); x.button("reel").fire("click");
    expect(x.send).toHaveBeenCalledTimes(1);
  });
  it("renders labeled meters and text safely, and preserves action focus across status updates", () => {
    const x = setup(); x.button("reel").focus();
    x.panel.update(view({ note: "<img src=x onerror=bad()>" }));
    expect(x.root.textContent).toContain("<img src=x onerror=bad()>");
    expect(x.root.all("img")).toHaveLength(0);
    expect(x.root.all("meter").map(n => n.attributes["aria-label"])).toEqual(["Tension", "Landed"]);
    expect(x.root.all("strong").find(n => n.attributes.role === "status").attributes["aria-live"]).toBe("polite");
    expect(document.activeElement).toBe(x.button("reel"));
    x.panel.update(view({ stage: "landed", revision: 3, actions: [action("keep", 3), action("release", 3)], catch: { name: "a silvery river fish", lengthCm: 32 } }));
    expect(x.button("reel").hidden).toBe(true); expect(document.activeElement).toBe(x.button("keep"));
    expect(x.root.textContent).toContain("32 cm");
  });
  it("waits for a fresh status after a failed send and hides when away from the water", () => {
    const x = setup(); x.send.mockReturnValue(false); x.button("reel").fire("click");
    expect(x.button("reel").disabled).toBe(true);
    expect(x.root.textContent).toContain("Waiting for a fresh view");
    x.panel.update(view()); expect(x.button("reel").disabled).toBe(false);
    x.panel.update(undefined); expect(x.root.hidden).toBe(true);
  });
  it("never hooks, reels, or keeps automatically as timers count down", () => {
    const x = setup(); x.panel.update(view({ stage: "bite", actions: [action("hook")], deadlineMs: 25_000 }));
    expect(x.root.textContent).toContain("25s remaining");
    vi.advanceTimersByTime(26_000); x.panel.refresh();
    expect(x.root.textContent).toContain("0s remaining"); expect(x.send).not.toHaveBeenCalled();
    expect(x.button("hook").disabled).toBe(true);
    expect(x.root.all("button").find(b => b.textContent === "Put away").disabled).toBe(false);
  });
});
