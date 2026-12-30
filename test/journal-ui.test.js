import { afterEach, expect, it, vi } from "vitest";
import { mountJournal } from "../public/journal.js";

// Exercise the real card event handlers with a small DOM adapter, as in the shop panel tests.
class Node {
  constructor(tag = "") { this.tag = tag; this.children = []; this.events = {}; this.dataset = {}; this.attributes = {}; }
  set textContent(text) { this.text = text; this.children = []; }
  get textContent() { return (this.text ?? "") + this.children.map(c => c.textContent).join(""); }
  get childNodes() { return this.children; }
  append(...nodes) { for (const item of nodes) { const n = typeof item === "object" ? item : new Node(); if (n !== item) n.textContent = item; this.children.push(n); } }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  setAttribute(k, v) { this.attributes[k] = v; }
  addEventListener(k, fn) { this.events[k] = fn; }
  contains(n) { return this === n || this.children.some(c => c.contains(n)); }
  querySelector(selector) { return this.querySelectorAll(selector)[0]; }
  querySelectorAll(selector) { return this.children.flatMap(c => [...(c.tag === selector ? [c] : []), ...c.querySelectorAll(selector)]); }
}
afterEach(() => vi.unstubAllGlobals());

it("journal cards star the exact mission, reflect server updates, and request abandonment without confirming it", () => {
  vi.stubGlobal("document", { createElement: tag => new Node(tag), createElementNS: (_, tag) => new Node(tag), activeElement: null });
  vi.stubGlobal("localStorage", { getItem: () => null, setItem() {} });
  vi.stubGlobal("IntersectionObserver", class { observe() {} });
  const root = new Node(), run = vi.fn(), panel = mountJournal(root, { run, ask: () => true });
  const mission = { id: "trade_wine", title: "Wine <&> goods", kind: "job", goals: [], abandon: "abandon trade_wine" };
  panel.jobs({ jobs: [mission], pages: "1" });
  const buttons = () => root.querySelectorAll("button");
  let star = buttons().find(b => b.className === "jr-star");
  expect(star.attributes["aria-pressed"]).toBe("false"); star.events.click();
  expect(run).toHaveBeenLastCalledWith("focus trade_wine", "focus on Wine <&> goods");
  expect(star.attributes["aria-pressed"]).toBe("false"); // Wait for authoritative state.
  panel.jobs({ jobs: [{ ...mission, starred: true }], pages: "1" });
  star = buttons().find(b => b.className === "jr-star");
  expect(star.attributes["aria-pressed"]).toBe("true"); star.events.click();
  expect(run).toHaveBeenLastCalledWith("unfocus trade_wine", "unstar Wine <&> goods");
  buttons().find(b => b.className === "jr-abandon").events.click();
  expect(run).toHaveBeenLastCalledWith("abandon trade_wine", "abandon Wine <&> goods");
  panel.jobs({ jobs: [{ ...mission, abandon: undefined }], pages: "1" });
  expect(buttons().some(b => b.className === "jr-abandon")).toBe(false);
  panel.jobs({ jobs: [], pages: "2" });
  expect(root.textContent).toContain("Nobody's waiting on you.");
});
