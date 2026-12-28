import { afterEach, describe, expect, it, vi } from "vitest";
import { mountShop } from "../public/item-panels.js";

class Node {
  constructor(tag = "") {
    this.tag = tag; this.children = []; this.events = {}; this.attributes = {}; this.dataset = {}; this.value = ""; this.validity = { valid: true };
    this.classList = {
      contains: c => (this.className ?? "").split(" ").includes(c),
      add: c => { if (!this.classList.contains(c)) this.className = `${this.className ?? ""} ${c}`.trim(); },
      remove: c => { this.className = (this.className ?? "").split(" ").filter(x => x !== c).join(" "); },
      toggle: (c, force) => { const add = force ?? !this.classList.contains(c); this.classList[add ? "add" : "remove"](c); return add; },
    };
  }
  set textContent(t) { this.text = String(t); this.children = []; }
  get textContent() { return (this.text ?? "") + this.children.map(c => c.textContent).join(""); }
  append(...nodes) { for (const item of nodes) { const n = typeof item === "object" ? item : new Node(); if (n !== item) n.textContent = item; this.children.push(n); } }
  replaceChildren(...nodes) { this.text = ""; this.children = []; this.append(...nodes); }
  setAttribute(k, v) { this.attributes[k] = v; }
  addEventListener(k, fn) { this.events[k] = fn; }
  fire(k) { if (!this.disabled) this.events[k]?.({ preventDefault() {} }); }
  contains(n) { return this === n || this.children.some(c => c.contains(n)); }
  querySelectorAll(selector) {
    const matches = n => selector.startsWith(".") ? n.classList.contains(selector.slice(1)) : selector === "[data-focus]" ? !!n.dataset.focus : n.tag === selector;
    return this.children.flatMap(c => [...(matches(c) ? [c] : []), ...c.querySelectorAll(selector)]);
  }
  focus() { document.activeElement = this; }
  blur() { document.activeElement = null; this.fire("blur"); }
}
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
function setup() {
  vi.useFakeTimers(); vi.setSystemTime(100_000);
  vi.stubGlobal("document", { createElement: tag => new Node(tag), createElementNS: (_, tag) => new Node(tag), activeElement: null });
  const root = new Node(), send = vi.fn(() => true), panel = mountShop(root, send);
  const view = { kind: "npc", personal: true, npc: "fen", with: "Fen", wallet: "$20", purse: "$5", quantityLimit: 1000, buyCount: 1, sellCount: 1,
    money: [{ id: "usd", name: "dollars", symbol: "$", buy: "$10", sell: "$4", have: "$20", amounts: { buy: 10, sell: 4, have: 20, npcCanCoverNet: true, npcCanCoverSales: true } },
      { id: "scrap", name: "scrap", buy: "2 scrap", sell: "1 scrap", have: "5 scrap", amounts: { buy: 2, sell: 1, have: 5, npcCanCoverNet: true, npcCanCoverSales: true } }],
    kinds: [{ id: "weapons", icon: "blade" }, { id: "tools", icon: "wrench" }],
    stock: [{ id: "knife-1", name: "a knife", kind: "weapons", icon: "blade", price: "$10", left: 3, inCart: 1 }],
    yours: [{ id: "rope-1", name: "a rope", stack: "rope", kind: "tools", icon: "wrench", offer: "$4", count: 3, inCart: 1 }] };
  panel.connection(true); panel.update(view);
  const button = text => root.querySelectorAll("button").find(b => b.textContent === text);
  const summary = () => root.querySelectorAll(".shop-balance")[0];
  return { root, panel, send, view, button, summary };
}
describe("trade window balance", () => {
  it("labels the exact reduced payout and sends it only after an explicit acceptance", () => {
    const x = setup();
    x.view.buyCount = 0; x.view.sellCount = 1; x.view.stock[0].inCart = 0;
    Object.assign(x.view.money[0], { buy: "$0", sell: "$25" });
    Object.assign(x.view.money[0].amounts, { buy: 0, sell: 25, npcFunds: 5, npcCanCoverNet: false });
    x.panel.update(x.view); x.button("Check out").fire("click");
    x.button("$25").fire("click"); // Receiving currency is an explicit choice.
    const accept = x.button("Accept $5 instead of $25");
    expect(accept.hidden).toBe(false); expect(x.send).not.toHaveBeenCalled();
    expect(x.root.textContent).toContain("You give up $20");
    accept.fire("click");
    expect(x.send).toHaveBeenLastCalledWith("trade confirm for usd less 5", expect.any(String));
    x.panel.destroy();
  });

  it("offers an explicit skill approach and percentage without confirming the purchase", () => {
    const x = setup(); x.view.negotiationReady = true; x.panel.update(x.view);
    x.button("Check out").fire("click");
    const selectors = x.root.querySelectorAll(".shop-negotiation")[0].querySelectorAll("select");
    selectors[0].value = "persuade"; selectors[1].value = "15";
    x.button("Make offer").fire("click");
    expect(x.send).toHaveBeenLastCalledWith("trade negotiate persuade 15", expect.any(String));
    x.view.negotiationReady = false; x.view.discount = 15; x.panel.update(x.view);
    expect(x.button("Make offer").disabled).toBe(true);
    expect(x.root.textContent).toContain("15% off these purchases");
    x.panel.destroy();
  });
  it("shows the balance on Buy and Sell without opening checkout, and compares currencies", () => {
    const x = setup();
    expect(x.root.querySelectorAll(".shop-finish")[0].hidden).toBe(true);
    expect(x.summary().textContent).toContain("Buying: $10Offering: $4You pay $6");
    x.button("Sell").fire("click"); expect(x.summary().textContent).toContain("You pay $6");
    const currency = x.summary().querySelectorAll("select")[0]; currency.value = "scrap"; currency.fire("change");
    expect(x.summary().textContent).toContain("You pay 1 scrap");
    x.button("Check out").fire("click"); x.button("Confirm").fire("click");
    expect(x.send).toHaveBeenLastCalledWith("trade confirm with scrap for scrap", expect.any(String));
    x.panel.destroy();
  });
  it("shows an updating state while debounced edits wait and then refreshes the balance", () => {
    const x = setup(), plus = x.root.querySelectorAll("button").find(b => b.attributes["aria-label"] === "One more a knife");
    plus.fire("click"); expect(x.summary().textContent).toContain("Updating balance");
    expect(x.send).not.toHaveBeenCalled(); vi.advanceTimersByTime(250);
    const command = x.send.mock.calls[0][0], ack = command.split(" ")[3];
    expect(command).toMatch(/trade quantity #fen .* buy #knife-1 2/);
    x.panel.update({ ...x.view, buyCount: 2, quantityAck: { id: ack }, stock: [{ ...x.view.stock[0], inCart: 2 }],
      money: [{ ...x.view.money[0], buy: "$20", amounts: { ...x.view.money[0].amounts, buy: 20 } }] });
    expect(x.summary().textContent).toContain("You pay $16"); expect(x.summary().textContent).not.toContain("Updating");
    x.panel.destroy();
  });
  it("inspects the actual personal item instead of looking up a fabricated catalog entry", () => {
    const x = setup(), inspect = x.root.querySelectorAll("button").find(b => b.attributes["aria-label"] === "Inspect a knife");
    inspect.fire("click"); expect(x.send).toHaveBeenCalledWith("inspect #knife-1", "Inspect a knife");
    x.panel.destroy();
  });
});
