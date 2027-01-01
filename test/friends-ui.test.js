import { afterEach, describe, expect, it, vi } from "vitest";
import { mountFriends } from "../public/friends.js";

// Small DOM adapter for the panel's actual event handlers; no browser-specific layout assumptions.
class Node {
  constructor(tag = "") { this.tag = tag; this.children = []; this.events = {}; this.attributes = {}; this.value = ""; this.hidden = false; this.disabled = false; }
  set textContent(text) { this.text = text; for (const c of this.children) c.parent = null; this.children = []; }
  get textContent() { return (this.text ?? "") + this.children.map(c => c.textContent).join(""); }
  get childNodes() { return this.children; }
  append(...nodes) { for (const n of nodes) { if (n.parent) n.parent.children = n.parent.children.filter(c => c !== n); n.parent = this; this.children.push(n); } }
  prepend(n) { n.parent = this; this.children.unshift(n); }
  setAttribute(k, v) { this.attributes[k] = v; }
  addEventListener(k, fn) { this.events[k] = fn; }
  fire(k) { if (k !== "click" || !this.disabled) this.events[k]?.({ preventDefault() {} }); }
  contains(n) { return this === n || this.children.some(c => c.contains(n)); }
  querySelectorAll(tag) { return this.children.flatMap(c => [...(c.tag === tag ? [c] : []), ...c.querySelectorAll(tag)]); }
  focus() { document.activeElement = this; }
  setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; }
}
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
function setup() {
  vi.useFakeTimers();
  vi.stubGlobal("document", { createElement: tag => new Node(tag), createElementNS: (_, tag) => new Node(tag), createTextNode: text => { const n = new Node(); n.textContent = text; return n; }, activeElement: null });
  const box = new Node(), run = vi.fn(() => true), panel = mountFriends(box, run, { leaving() {} });
  const update = (online = true) => panel.update({ people: [{ name: "Bo", online, here: online }], asking: [], asked: [] });
  update(); panel.connection(true);
  const button = label => box.querySelectorAll("button").find(b => b.textContent === label);
  const open = () => box.querySelectorAll("button").find(b => b.className === "frwho").fire("click");
  const result = { ok: true, view: { name: "Bo", online: true, appearance: "A tall survivor <script>alert(1)</script>", condition: "They're unhurt.", hands: ["a knife"], worn: ["a backpack"], carrying: ["12 arrows"], radio: { available: true, reason: "FRS/GMRS channel 1. Others listening can hear you." } } };
  const overview = () => panel.overview("Bo", structuredClone(result));
  const textarea = () => box.querySelectorAll("textarea")[0];
  const type = text => { textarea().value = text; textarea().fire("input"); };
  const submit = () => box.querySelectorAll("form").find(f => f.className === "frcompose").fire("submit");
  return { box, panel, run, update, button, open, overview, textarea, type, submit };
}

describe("friend panel", () => {
  it("shows confirmed party invitations in collapsed rows and disables repeat invites", () => {
    const x = setup(); x.open();
    x.button("Invite to party").fire("click");
    expect(x.run).toHaveBeenLastCalledWith("party invite Bo");
    x.panel.update({ people: [{ name: "Bo", online: true, partyInvite: { by: "Cy", expiresAt: Date.now() + 86_400_000 } }], asking: [], asked: [] });
    const pending = x.button("Party invite pending");
    expect(pending.disabled).toBe(true);
    expect(pending.title).toContain("Cy invited Bo");
    x.run.mockClear(); pending.fire("click"); expect(x.run).not.toHaveBeenCalled();
    x.open(); expect(x.box.textContent).toContain("party invite pending");
    x.panel.connection(false); x.panel.connection(true); x.open();
    expect(x.button("Party invite pending").disabled).toBe(true);
    x.update(); expect(x.button("Invite to party").disabled).toBe(false);
    x.panel.update({ people: [{ name: "Bo", online: true, party: true }], asking: [], asked: [] });
    expect(x.button("Invite to party")).toBeUndefined();
    expect(x.box.textContent).not.toContain("invite pending");
  });

  it("expires invitations while idle without requiring another server update", () => {
    const x = setup(); x.open();
    x.panel.update({ people: [{ name: "Bo", online: false, partyInvite: { by: "Ana", expiresAt: Date.now() + 5_000 } }], asking: [], asked: [] });
    expect(x.button("Party invite pending").disabled).toBe(true);
    vi.advanceTimersByTime(15_000);
    expect(x.button("Party invite pending")).toBeUndefined();
    expect(x.button("Invite to party").disabled).toBe(false);
    x.panel.connection(false);
    expect(x.button("Invite to party").disabled).toBe(true);
  });

  it("opens an overview, renders player text literally, and enables radio only after a successful check", () => {
    const x = setup(); x.open();
    expect(x.run).toHaveBeenCalledWith("friend inspect Bo"); expect(x.button("Radio").disabled).toBe(true);
    x.overview(); expect(x.button("Radio").disabled).toBe(false);
    expect(x.textarea().parent.parent.parent.className).toBe("fr on");
    expect(x.box.textContent).toContain("<script>alert(1)</script>"); expect(x.box.querySelectorAll("script")).toEqual([]);
    expect(x.box.textContent).toContain("In hand: a knife"); expect(x.box.textContent).toContain("Carrying: 12 arrows");
    x.update(false); expect(x.button("Radio").disabled).toBe(true); expect(x.button("Leave message")).toBeDefined();
  });

  it("preserves a draft and focus across periodic/presence updates and clears only a matching successful send", () => {
    const x = setup(); x.open(); x.overview(); x.button("Message").fire("click");
    x.type("Meet me at the landing."); const input = x.textarea();
    vi.advanceTimersByTime(60_000); x.update(false);
    expect(x.textarea()).toBe(input); expect(document.activeElement).toBe(input); expect(input.value).toBe("Meet me at the landing.");
    x.submit(); expect(x.run).toHaveBeenLastCalledWith("friend message Bo: Meet me at the landing.");
    x.panel.sent({ name: "Bo", mode: "message", message: input.value, ok: false, text: "Try again." });
    expect(input.value).toBe("Meet me at the landing."); expect(x.box.textContent).toContain("Try again.");
    x.submit(); x.panel.sent({ name: "Cy", mode: "message", message: input.value, ok: true, text: "Wrong response" });
    expect(input.value).toBe("Meet me at the landing.");
    x.panel.sent({ name: "Bo", mode: "message", message: input.value, ok: true, text: "Your note is on its way." });
    expect(input.value).toBe(""); expect(x.box.textContent).toContain("Your note is on its way.");
  });

  it("keeps new text typed during an in-flight send and makes radio's shared-channel behavior clear", () => {
    const x = setup(); x.open(); x.overview(); x.button("Radio").fire("click");
    expect(x.box.textContent).toContain("shared channel"); expect(x.textarea().maxLength).toBe(276);
    x.type("Hello Bo"); x.submit(); expect(x.run).toHaveBeenLastCalledWith("friend radio Bo: Hello Bo");
    x.type("Bring water too"); x.panel.sent({ name: "Bo", mode: "radio", message: "Hello Bo", ok: true, text: "Transmitted." });
    expect(x.textarea().value).toBe("Bring water too");
    x.open(); x.open(); x.overview(); x.button("Radio").fire("click");
    expect(x.textarea().value).toBe("Bring water too");
  });

  it("disables sending on disconnect, retains the draft, and discards late overviews after friendship ends", () => {
    const x = setup(); x.open(); x.overview(); x.button("Message").fire("click"); x.type("Hello");
    x.panel.connection(false); expect(x.button("Send message").disabled).toBe(true); expect(x.textarea().value).toBe("Hello");
    x.panel.update({ people: [], asking: [], asked: [] }); x.overview();
    expect(x.box.textContent).not.toContain("A tall survivor");
  });
});
