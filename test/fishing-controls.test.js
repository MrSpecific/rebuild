import { afterEach, describe, expect, it, vi } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { initArea, login, newPlayer } from "../src/engine/engine";
import { fishingCommand, fishingSession, fishingView } from "../src/engine/fishing";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { getArea } from "../src/world/world";
import { FishingControls, mountFishingControls, play } from "../public/fishing-controls.js";

class Node {
  constructor(tag = "") { this.tag = tag; this.children = []; this.events = {}; this.attributes = {}; this.dataset = {}; this.classList = { toggle() {} }; this.style = { setProperty() {} }; }
  set textContent(t) { this.text = String(t); this.children = []; }
  get textContent() { return (this.text ?? "") + this.children.map(c => c.textContent).join(""); }
  append(...nodes) { this.children = [...this.children.filter(c => !nodes.includes(c)), ...nodes]; }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(k, v) { this.attributes[k] = v; }
  addEventListener(k, fn) { this.events[k] = fn; }
  fire(k, e) { if (!this.disabled && !this.hidden) this.events[k]?.(e); }
  focus() { document.activeElement = this; }
  scrollIntoView() {}
  contains(n) { return n === this || this.children.some(c => c.contains?.(n)); }
  querySelectorAll(tag) { return this.all(tag); }
  getAttribute(k) { return this.attributes[k] ?? null; }
  all(tag) { return this.children.flatMap(c => [...(c.tag === tag ? [c] : []), ...c.all(tag)]); }
}
const action = (id, revision = 2) => ({ id, label: id, hint: `${id} hint`, enabled: true, command: `fish @cast-1:${revision} ${id}` });
const flat = (n) => ({ running: n, turning: n, tiring: n });
const fight = (extra = {}) => ({ pull: "turning", ahead: ["running", "tiring", "turning", "running"], cues: { running: "Running", turning: "Turning", tiring: "Tiring" },
  moves: { reel: { progress: 24, tension: { running: 26, turning: 14, tiring: 6 } }, steady: { progress: 11, tension: { running: 9, turning: -6, tiring: -10 } }, ease: { progress: -6, tension: flat(-25) } },
  beatMs: 700, limitMs: 90_000, actions: ["reel", "steady", "ease"].map(id => ({ id, label: id, hint: id })), ...extra });
const view = (extra = {}) => ({ area: "river", place: "Riverbank", open: true, serverNow: 100_000, stage: "hooked", session: "cast-1", revision: 2,
  gear: "a handline", habitat: "river", water: "Moving water", conditions: "drizzle", note: "The fish turns.", cue: "Turning", tension: 45, progress: 24,
  waitMs: 0, actionWaitMs: 0, deadlineMs: 30_000, cooldownMs: 0, actions: [action("reel"), action("steady"), action("ease")], fight: fight(), ...extra });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
function setup(first = view()) {
  vi.useFakeTimers(); vi.setSystemTime(100_000);
  vi.stubGlobal("document", { createElement: tag => new Node(tag), activeElement: null, addEventListener() {} });
  let n = 0;
  const root = new Node(), send = vi.fn(() => ++n), panel = mountFishingControls(root, send);
  panel.connection(true); panel.update(first, 0);
  const meter = name => Number(root.all("div").find(d => d.attributes["aria-label"] === name).attributes["aria-valuenow"]);
  return { root, send, panel, meter, lines: () => send.mock.calls.map(c => c[0]), button: id => root.all("button").find(b => b.dataset.action === id),
    wait: ms => { for (let i = 0; i < ms; i += 50) { vi.advanceTimersByTime(50); panel.refresh(); } } };
}
describe("fishing controls", () => {
  it("shows a fight move at once and sends it quietly, without waiting for the server", () => {
    const x = setup(); x.button("reel").fire("click");
    expect(x.meter("Tension")).toBe(59); expect(x.meter("Line in")).toBe(48);
    expect(x.root.textContent).toContain("Running"); expect(x.button("reel").disabled).toBe(false);
    expect(x.send).toHaveBeenCalledWith("fish @cast-1:2 reel", "reel", true);
    x.wait(700); x.button("ease").fire("click");
    expect(x.lines()).toEqual(["fish @cast-1:2 reel", "fish @cast-1:3 ease"]); expect(x.meter("Tension")).toBe(34);
  });
  it("lines up a press made during the pause, and never makes more than one move a beat", () => {
    const x = setup(); x.button("reel").fire("click"); x.button("steady").fire("click"); x.button("ease").fire("click");
    expect(x.send).toHaveBeenCalledTimes(1);
    x.wait(700); expect(x.lines()).toEqual(["fish @cast-1:2 reel", "fish @cast-1:3 ease"]);
    x.wait(2000); expect(x.send).toHaveBeenCalledTimes(2);
  });
  it("keeps going while a button is held, and stops when it's let go", () => {
    const x = setup(); x.button("steady").fire("pointerdown", { button: 0 }); x.wait(1400);
    expect(x.send).toHaveBeenCalledTimes(3);
    x.button("steady").fire("pointerup"); x.button("steady").fire("click", { detail: 1 }); x.wait(2000);
    expect(x.send).toHaveBeenCalledTimes(3);
  });
  it("keeps unanswered moves on top of a late answer, and takes the server's word where they differ", () => {
    const x = setup(); x.button("reel").fire("click"); x.wait(700); x.button("steady").fire("click"); // 45 > 59 > 68
    x.panel.update(view({ serverNow: 100_100, revision: 3, tension: 59, progress: 48, cue: "Running", fight: fight({ pull: "running", ahead: ["tiring", "turning"] }) }), 1);
    expect(x.meter("Tension")).toBe(68);
    x.panel.update(view({ serverNow: 100_200, revision: 3, tension: 50, progress: 40 }), 2);
    expect(x.meter("Tension")).toBe(50); expect(x.meter("Line in")).toBe(40);
  });
  it("sets the hook at once from what came with the bite", () => {
    const x = setup(view({ stage: "bite", tension: 35, progress: 0, actions: [action("hook")] }));
    x.button("hook").fire("click");
    expect(x.button("hook").hidden).toBe(true); expect(x.button("reel").disabled).toBe(false); expect(x.meter("Tension")).toBe(35);
    x.wait(300); x.button("reel").fire("click");
    expect(x.lines()).toEqual(["fish @cast-1:2 hook", "fish @cast-1:3 reel"]);
  });
  it("leaves how it ends to the server: no catch to keep until it says so, and no stray tap on Keep", () => {
    const x = setup(view({ progress: 80 })); x.button("reel").fire("click");
    expect(x.root.textContent).toContain("Landed!"); expect(x.button("keep")).toBeUndefined(); expect(x.button("reel").disabled).toBe(true);
    x.panel.update(view({ serverNow: 100_100, stage: "landed", revision: 3, fight: undefined, actions: [action("keep", 3), action("release", 3)], catch: { name: "a silvery river fish", lengthCm: 32 } }), 1);
    expect(x.root.textContent).toContain("silvery river fish · 32 cm");
    x.button("keep").fire("click"); expect(x.send).toHaveBeenCalledTimes(1);
    x.wait(500); x.button("keep").fire("click"); expect(x.send).toHaveBeenLastCalledWith("fish @cast-1:3 keep", "keep", false);
    x.button("keep").fire("click"); expect(x.send).toHaveBeenCalledTimes(2);
  });
  it("offers retrieval and recasting while waiting, and does nothing by itself", () => {
    const x = setup(view({ stage: "waiting", fight: undefined, actions: [action("wait"), action("reel"), action("recast")] }));
    x.wait(20_000); expect(x.send).not.toHaveBeenCalled(); expect(x.button("wait")).toBeUndefined();
    x.button("recast").fire("click"); expect(x.send).toHaveBeenCalledWith("fish @cast-1:2 recast", "recast", false);
    expect(x.root.textContent).toContain("Casting");
  });
  it("requires a connection and a fresh view", () => {
    const c = new FishingControls(); c.update(view()); expect(c.press("reel")).toBeUndefined();
    c.connection(true); expect(c.press("reel")).toBeUndefined();
    c.update(view()); expect(c.press("reel")?.line).toBe("fish @cast-1:2 reel");
    c.connection(false); c.connection(true); expect(c.press("reel")).toBeUndefined();
  });
  it("ignores late views and lower revisions, and won't invent unavailable actions", () => {
    const c = new FishingControls(); c.connection(true); c.update(view());
    c.update(view({ serverNow: 90_000, revision: 1 })); c.update(view({ revision: 1 }));
    expect(c.view.revision).toBe(2); expect(c.press("keep")).toBeUndefined();
    c.update(view({ blocked: "Deal with the fight" })); expect(c.press("reel")).toBeUndefined();
    expect(c.stop()?.line).toBe("fish @cast-1:2 stop");
  });
  it("renders labeled meters and text safely, and moves focus on when a button goes", () => {
    const x = setup(); x.button("reel").focus();
    expect(x.root.all("div").filter(n => n.attributes.role === "meter").map(n => n.attributes["aria-label"])).toEqual(["Tension", "Line in"]);
    expect(x.root.all("strong").find(n => n.attributes.role === "status").attributes["aria-live"]).toBe("polite");
    x.panel.update(view({ stage: "landed", revision: 3, note: "<img src=x onerror=bad()>", actions: [action("keep", 3), action("release", 3)] }), 0);
    expect(x.root.textContent).toContain("<img src=x"); expect(x.root.all("img")).toHaveLength(0);
    expect(document.activeElement).toBe(x.button("keep"));
  });
  it("waits for a fresh status after a failed send and hides when away from the water", () => {
    const x = setup(); x.send.mockReturnValue(false); x.button("reel").fire("click");
    expect(x.meter("Tension")).toBe(45); expect(x.button("reel").disabled).toBe(true);
    x.panel.update(view()); expect(x.button("reel").disabled).toBe(false);
    x.panel.update(undefined); expect(x.root.hidden).toBe(true);
  });
  it("lets you cast again as soon as the water has settled, without being told", () => {
    const x = setup(view({ stage: "done", fight: undefined, cooldownMs: 5000, cooling: true, blocked: "The fish have gone quiet.", actions: [{ ...action("near"), enabled: false, command: "fish cast near @river" }] }));
    expect(x.button("near").disabled).toBe(true); x.wait(6000);
    expect(x.button("near").disabled).toBe(false); expect(x.root.textContent).not.toContain("gone quiet");
    x.button("near").fire("click"); expect(x.lines()).toEqual(["fish cast near @river"]);
  });
  it("puts the line away at once", () => {
    const x = setup(); x.root.all("button").find(b => b.textContent === "Put away").fire("click");
    expect(x.root.hidden).toBe(true); expect(x.send).toHaveBeenCalledTimes(1);
  });
  const kit = () => ({ gear: [{ id: "g1", name: "a fishing rod", icon: "rod", suits: 1, on: true }, { id: "g2", name: "a fish spear", icon: "spear", suits: 0 }], bait: [{ id: "worms", name: "earthworms", icon: "worm", qty: 6, suits: 1 }] });
  const ready = (extra = {}) => view({ stage: "ready", session: undefined, revision: 0, fight: undefined, actions: [], kit: kit(), ...extra });

  it("shows another choice of gear or bait at once, and quietly tells the server", () => {
    const c = new FishingControls(); c.connection(true); c.update(ready(), 0, 1000);
    const bait = c.pick("bait", "worms", 1100); expect(bait).toMatchObject({ line: "fish @kit bait worms", quiet: true }); bait.sent(5);
    expect(c.view.kit.bait[0].on).toBe(true); expect(c.canPick()).toBe(false);
    c.update(ready({ serverNow: 100_500, kit: { ...kit(), bait: [{ ...kit().bait[0], on: true }] } }), 5, 1300); expect(c.canPick()).toBe(true);
    expect(c.pick("gear", "g2", 1400).line).toBe("fish @kit with #g2"); expect(c.view.kit.gear.map(x => !!x.on)).toEqual([false, true]);
  });

  it("only changes them between casts, and not for something that isn't there or is already picked", () => {
    const c = new FishingControls(); c.connection(true); c.update(view({ kit: kit() }), 0, 1000); expect(c.pick("gear", "g2", 1100)).toBeUndefined();
    const d = new FishingControls(); d.connection(true); d.update(ready(), 0, 1000);
    for (const [what, id] of [["gear", "g1"], ["gear", "gone"], ["bait", ""]]) expect(d.pick(what, id, 1100)).toBeUndefined();
  });

  it("never sets the hook by itself, and won't after the time is up", () => {
    const x = setup(view({ stage: "bite", actions: [action("hook")], deadlineMs: 25_000 }));
    expect(x.root.textContent).toContain("25s"); x.wait(26_000);
    expect(x.send).not.toHaveBeenCalled(); expect(x.button("hook").disabled).toBe(true);
  });
});

describe("the page's own account of a fight", () => {
  it("is the same as the engine's, move for move, however the fight goes", () => {
    const NOW = 1020 * HOUR, ends = new Set();
    for (let seed = 1; seed <= 40; seed++) {
      const s = new AreaState(structuredClone(getArea("rb_quay")), withConfig(), mulberry32(seed)); initArea(s, NOW);
      const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW, 1000); s.give(p, "bank_handline", NOW); s.config.fishing.dc = -99;
      for (const e of s.here()) if (e.npc) s.remove(e.id);
      fishingCommand(s, p, `cast ${seed % 2 ? "near" : "deep"}`, NOW, 1000);
      let now = fishingSession(p).biteAt; fishingCommand(s, p, "status", NOW, now);
      let mine = fishingView(s, p, NOW, now); expect(mine.stage).toBe("bite");
      const page = () => ({ stage: mine.stage, tension: mine.tension, progress: mine.progress, revision: mine.revision, pull: mine.fight?.pull });
      for (let i = 0; i < 30 && ["bite", "hooked"].includes(mine.stage); i++) {
        const id = mine.stage === "bite" ? "hook" : seed % 5 === 0 ? "reel" : seed % 5 === 1 ? "ease" : mine.tension > 55 ? "ease" : mine.tension < 30 ? "reel" : "steady";
        const out = fishingCommand(s, p, `@${mine.session}:${mine.revision} ${id}`, NOW, now += 700);
        mine = play(mine, { id, at: now }); const theirs = fishingView(s, p, NOW, now);
        expect(page().stage).toBe(theirs.stage); expect(mine.tension).toBe(theirs.tension); expect(mine.progress).toBe(Math.min(100, theirs.progress));
        if (theirs.stage === "hooked") { expect(page()).toEqual({ stage: "hooked", tension: theirs.tension, progress: theirs.progress, revision: theirs.revision, pull: theirs.fight.pull }); expect(out.messages.filter(m => m.to !== "room")).toHaveLength(0); }
        if (i % 6 === 5) mine = theirs; // a page hears back long before it runs out of what it was told
      }
      ends.add(mine.stage);
    }
    expect([...ends].sort()).toEqual(["done", "landed"]);
  });
});
