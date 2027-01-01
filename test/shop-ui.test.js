import { afterEach, describe, expect, it, vi } from "vitest";
import { mountShop, mountTrade } from "../public/item-panels.js";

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
  prepend(...nodes) { const had = this.children; this.children = []; this.append(...nodes); this.children.push(...had); }
  replaceChildren(...nodes) { this.text = ""; this.children = []; this.append(...nodes); }
  setAttribute(k, v) { this.attributes[k] = v; }
  addEventListener(k, fn) { this.events[k] = fn; }
  fire(k) { if (!this.disabled) this.events[k]?.({ preventDefault() {}, stopPropagation() {} }); }
  showModal() { this.open = true; }
  close() { this.open = false; }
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
  it("hides equipped sale items by default, saves the toggle, and keeps cart selections visible", () => {
    const x = setup();
    x.view.yours.push({ ...x.view.yours[0], id: "worn", name: "a worn pack", stack: "pack", equipped: true, count: 1, inCart: 0 });
    x.panel.update(x.view); x.button("Sell").fire("click");
    const cards = () => x.root.querySelectorAll(".tw-body")[0].textContent;
    const toggle = x.button("Show equipped");
    expect(toggle.hidden).toBe(false); expect(toggle.attributes["aria-pressed"]).toBe("false");
    expect(cards()).not.toContain("Worn pack"); expect(cards()).toContain("Rope");
    toggle.fire("click"); expect(x.send).toHaveBeenLastCalledWith("trade equipment show", "Show equipped items");
    expect(cards()).toContain("Worn pack"); // at once; the server only remembers it
    x.view.showEquipped = true; x.panel.update(x.view);
    expect(cards()).toContain("Worn pack"); expect(toggle.attributes["aria-pressed"]).toBe("true");
    toggle.fire("click"); expect(x.send).toHaveBeenLastCalledWith("trade equipment hide", "Hide equipped items");
    x.view.showEquipped = false; x.view.yours[1].inCart = 1; x.view.sellCount = 2; x.panel.update(x.view);
    expect(cards()).toContain("Worn pack"); expect(cards()).toContain("equipped");
    x.button("Check out").fire("click"); expect(cards()).toContain("Worn pack"); expect(toggle.hidden).toBe(true);
    x.panel.destroy();
    x.panel = mountShop(x.root, x.send); x.panel.connection(true); x.panel.update({ ...x.view, showEquipped: true });
    x.button("Sell").fire("click"); expect(x.button("Show equipped").attributes["aria-pressed"]).toBe("true");
    x.panel.destroy();
  });

  it("lines up behind pending quantity edits, and leaves things as they were when a toggle isn't sent", () => {
    const x = setup(); x.button("Sell").fire("click");
    const toggle = x.button("Show equipped");
    x.send.mockReturnValueOnce(false); toggle.fire("click");
    expect(toggle.attributes["aria-pressed"]).toBe("false"); expect(toggle.disabled).toBe(false);
    x.send.mockClear();
    x.root.querySelectorAll("button").find(b => b.attributes["aria-label"] === "One more a rope").fire("click");
    expect(toggle.disabled).toBe(false); toggle.fire("click");
    expect(toggle.attributes["aria-pressed"]).toBe("true"); expect(x.send).toHaveBeenCalledTimes(1);
    expect(x.send.mock.calls[0][0]).toMatch(/^trade quantity .* sell #rope-1 2$/);
    x.panel.destroy();
  });

  it("filters the player trade pack while keeping both sides of the deal visible", () => {
    const x = setup(); x.panel.destroy(); x.panel = mountTrade(x.root, x.send);
    const item = { id: "knife", name: "a knife", kind: "weapons", icon: "blade", count: 1, equipped: true, stack: { key: "knife", name: "a knife", note: "sharp" } };
    const view = { kind: "player", with: "Lee", mine: [item], theirs: [item], myMoney: [], theirMoney: [], wallet: [], pack: [{ ...item, id: "spare" }], kinds: [{ id: "weapons", icon: "blade" }] };
    x.panel.connection(true); x.panel.update(view);
    expect(x.root.querySelectorAll(".tw-body")[0].textContent).not.toContain("Knife");
    expect(x.root.querySelectorAll(".deal")[0].textContent).toContain("Knifeequipped");
    x.button("Show equipped").fire("click");
    expect(x.send).toHaveBeenLastCalledWith("trade equipment show", "Show equipped items");
    x.panel.update({ ...view, showEquipped: true });
    expect(x.root.querySelectorAll(".tw-body")[0].textContent).toContain("Knife");
    x.panel.destroy();
  });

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
  const priced = x => {
    x.view.scarcity = [0.7, 1.6]; x.view.stock[0].worth = [10, 0, 0, 0, 0];
    Object.assign(x.view.yours[0], { tpl: "rope", worth: [4, 0, 0, 0, 0] });
    x.view.money = [{ ...x.view.money[0], amounts: { ...x.view.money[0].amounts, rate: 1, npcFunds: 50 } }];
    x.panel.update(x.view); return x;
  };
  const more = x => x.root.querySelectorAll("button").find(b => b.attributes["aria-label"] === "One more a knife");
  const answered = (x, buy, inCart = 2) => ({ ...x.view, buyCount: inCart, quantityAck: { id: x.send.mock.calls[0][0].split(" ")[3] }, stock: [{ ...x.view.stock[0], inCart }],
    money: [{ ...x.view.money[0], buy: `$${buy}`, amounts: { ...x.view.money[0].amounts, buy } }] });
  it("keeps the totals in step with the taps, and sends a waiting Confirm once the quantities are in", () => {
    const x = priced(setup()); more(x).fire("click");
    expect(x.summary().textContent).toContain("Buying: $20Offering: $4You pay $16");
    x.button("Check out").fire("click"); x.button("Confirm").fire("click");
    expect(x.send).toHaveBeenCalledTimes(1); expect(x.send.mock.calls[0][0]).toMatch(/buy #knife-1 2$/);
    x.panel.reply("Updated your cart."); expect(x.root.querySelectorAll(".shop-said")[0].hidden).toBe(true);
    x.panel.update(answered(x, 20));
    expect(x.send).toHaveBeenLastCalledWith("trade confirm with usd for usd", "Confirm shop cart");
    x.panel.destroy();
  });
  it("doesn't confirm at a price that wasn't on screen", () => {
    const x = priced(setup()); more(x).fire("click"); x.button("Check out").fire("click"); x.button("Confirm").fire("click");
    x.panel.update(answered(x, 23));
    expect(x.send).toHaveBeenCalledTimes(1); expect(x.root.textContent).toContain("The price has changed");
    x.panel.destroy();
  });
  it("empties and closes at once, and isn't disturbed by what's sent from elsewhere", () => {
    const x = priced(setup()); more(x).fire("click"); x.panel.pending("drink water");
    expect(x.summary().textContent).toContain("You pay $16");
    x.button("Check out").fire("click"); x.button("Clear cart").fire("click");
    expect(x.root.querySelectorAll(".tw-body")[0].textContent).toContain("Your cart is empty");
    x.panel.update(answered(x, 20)); // the quantity already on its way lands first, and doesn't bring the cart back
    expect(x.root.querySelectorAll(".tw-body")[0].textContent).toContain("Your cart is empty");
    expect(x.send).toHaveBeenLastCalledWith("trade clear", "Clear shop cart");
    x.panel.update({ ...x.view, buyCount: 0, sellCount: 0, stock: [{ ...x.view.stock[0], inCart: 0 }], yours: [{ ...x.view.yours[0], inCart: 0 }] });
    x.root.querySelectorAll(".shop-close")[0].fire("click");
    expect(x.root.hidden).toBe(true); expect(x.send).toHaveBeenLastCalledWith("trade close", "Close shop");
    x.panel.destroy();
  });
  it("inspects the actual personal item instead of looking up a fabricated catalog entry", () => {
    const x = setup(), inspect = x.root.querySelectorAll("button").find(b => b.attributes["aria-label"] === "Inspect a knife");
    inspect.fire("click"); expect(x.send).toHaveBeenCalledWith("inspect #knife-1", "Inspect a knife");
    x.panel.destroy();
  });
});

describe("trading with another player", () => {
  const thing = id => ({ id, name: `a ${id}`, kind: "weapons", icon: "blade", count: 1, stack: { key: id, name: `a ${id}`, note: "" } });
  function table() {
    const x = setup(); x.panel.destroy(); let n = 0; x.send = vi.fn(() => ++n); x.panel = mountTrade(x.root, x.send);
    x.view = { kind: "player", id: "t1", rev: 1, with: "Lee", mine: [], theirs: [thing("rope")], myMoney: [], theirMoney: [], wallet: [], pack: [thing("knife"), thing("axe")], kinds: [{ id: "weapons", icon: "blade" }] };
    x.panel.connection(true); x.panel.update(x.view, 0);
    x.offer = id => x.root.querySelectorAll("button").find(b => b.attributes["aria-label"] === `Offer a ${id}`).fire("click");
    x.deal = () => x.root.querySelectorAll(".deal")[0].textContent;
    return x;
  }
  it("puts offers on the table and accepts at once, one after another, naming the offer it saw", () => {
    const x = table(); x.offer("knife"); x.offer("axe"); x.button("Accept").fire("click");
    expect(x.deal()).toContain("KnifeAxe"); expect(x.button("Accepted").disabled).toBe(true);
    expect(x.send.mock.calls.map(c => c[0])).toEqual(["trade offer #knife", "trade offer #axe", "trade accept @1"]);
    x.panel.reply("You put a knife on the table."); expect(x.root.querySelectorAll(".shop-said")[0].hidden).toBe(true);
    x.panel.update({ ...x.view, rev: 2, theirs: [] }, 1); // Lee took the rope back; the knife was refused
    expect(x.deal()).toContain("Axe"); expect(x.deal()).not.toContain("Knife"); expect(x.deal()).not.toContain("Rope");
    expect(x.button("Accept").disabled).toBe(true); // not until they've had a moment to see it
    x.panel.reply("Lee has just changed their offer. Look again before you accept.");
    expect(x.root.querySelectorAll(".shop-said")[0].textContent).toContain("Look again");
    x.panel.destroy();
  });
  it("looks closer only after what's on its way, so answers aren't mixed up", () => {
    const x = table(); x.offer("knife");
    x.root.querySelectorAll("button").find(b => b.attributes["aria-label"] === "Inspect a axe").fire("click");
    expect(x.send).toHaveBeenCalledTimes(1); x.panel.reply("You put a knife on the table.");
    x.panel.update({ ...x.view, mine: [thing("knife")], pack: [thing("axe")] }, 1);
    expect(x.send).toHaveBeenLastCalledWith("inspect #axe", "Inspect a axe"); x.panel.reply("A sharp axe.");
    expect(x.root.querySelectorAll(".trade-info-body")[0].textContent).toBe("A sharp axe.");
    x.panel.destroy();
  });
  it("closes at once when called off", () => {
    const x = table(); x.root.querySelectorAll(".shop-close")[0].fire("click");
    expect(x.root.hidden).toBe(true); x.panel.update(undefined, 1); expect(x.root.hidden).toBe(true);
    x.panel.destroy();
  });
});

describe("trade item details", () => {
  const inspect = x => x.root.querySelectorAll("button").find(b => b.attributes["aria-label"] === "Inspect a knife");
  const dialog = x => x.root.querySelectorAll("dialog")[0];
  const details = x => x.root.querySelectorAll(".trade-info-body")[0];
  it("keeps details open through updates and timers, then returns to the same cart", () => {
    const x = setup(); inspect(x).fire("click");
    expect(dialog(x).open).toBe(true);
    expect(details(x).textContent).toContain("closer look");
    expect(document.activeElement.attributes["aria-label"]).toBe("Close item details");
    x.panel.reply("A sturdy knife.\nGood for cutting rope."); x.panel.update(x.view);
    vi.advanceTimersByTime(120_000);
    expect(dialog(x).open).toBe(true);
    expect(details(x).textContent).toBe("A sturdy knife.\nGood for cutting rope.");
    expect(x.root.querySelectorAll(".shop-said")[0].hidden).toBe(true);
    x.button("Close").fire("click");
    expect(dialog(x).open).toBe(false); expect(document.activeElement).toBe(inspect(x));
    expect(x.summary().textContent).toContain("You pay $6");
    expect(x.send).toHaveBeenCalledTimes(1); // Closing details is not a trade command.
    x.panel.destroy();
  });
  it("lays out what the server sends: what it's called and is, its numbers, and what's been fitted", () => {
    const x = setup(); inspect(x).fire("click");
    x.panel.reply("Needle, a kitchen knife\nSharp.", { name: "Needle", icon: "knife", desc: "Sharp.", type: "kitchen knife", grade: { label: "Fine", rank: 1 },
      mods: [{ icon: "glove", label: "Leather round the grip", effects: [{ text: "+1 to hit", tone: "good" }, { text: "+0.1 weight", tone: "bad" }] }],
      tiles: [{ icon: "burst", value: "4.5", label: "damage", tone: "dmg", more: "1d6+1" }],
      sections: [{ title: "In a fight", lines: [{ icon: "drop", text: "30% chance of <b>bleeding</b>" }] }] });
    expect(x.root.querySelectorAll(".card-head")[0].textContent).toBe("Needlekitchen knifeFine");
    expect(details(x).querySelectorAll("h3").map(n => n.textContent)).toEqual(["Modifications", "In a fight"]);
    expect(details(x).querySelectorAll(".bad")[0].textContent).toBe("+0.1 weight");
    for (const said of ["4.5 1d6+1", "damage", "<b>bleeding</b>", "Sharp."]) expect(details(x).textContent).toContain(said);
    x.button("Close").fire("click"); x.panel.update(x.view); inspect(x).fire("click"); x.panel.reply("Only words this time.");
    expect(details(x).textContent).toBe("Only words this time.");
    x.panel.destroy();
  });
  it("shows a grade, what a named thing is, and a picture for each change on a row", () => {
    const x = setup(); Object.assign(x.view.stock[0], { type: "kitchen knife", grade: { label: "Fine", rank: 1 }, mods: [{ icon: "glove", label: "Leather grip", effects: [] }] });
    x.panel.update(x.view);
    for (const [c, said] of [[".item-type", "kitchen knife"], [".item-grade", "Fine"]]) expect(x.root.querySelectorAll(c)[0].textContent).toBe(said);
    expect(x.root.querySelectorAll(".item-mods")[0].attributes["aria-label"]).toBe("Modified: Leather grip");
    x.panel.destroy();
  });
  it("allows Escape while loading and never reopens for a late reply", () => {
    const x = setup(); inspect(x).fire("click"); dialog(x).fire("cancel");
    x.panel.reply("A late description"); x.panel.update(x.view);
    expect(dialog(x).open).toBe(false);
    expect(x.root.querySelectorAll(".shop-said")[0].hidden).toBe(true);
    inspect(x).fire("click"); x.panel.reply("The latest description");
    expect(details(x).textContent).toBe("The latest description");
    x.panel.destroy(); expect(dialog(x).open).toBe(false);
  });
  it("inspects catalog stock, preserves the modal through a rebuilt list, and closes with the shop", () => {
    const x = setup(); x.view.personal = false; x.panel.update(x.view);
    inspect(x).fire("click");
    expect(x.send).toHaveBeenLastCalledWith("inspect #catalog:knife-1", "Inspect a knife");
    x.panel.reply("A catalog knife");
    x.panel.update({ ...x.view, stock: [{ ...x.view.stock[0], left: 2 }] });
    expect(dialog(x).open).toBe(true);
    x.button("Close").fire("click"); expect(document.activeElement).toBe(inspect(x));
    inspect(x).fire("click"); x.panel.update(undefined);
    expect(dialog(x).open).toBe(false); x.panel.destroy();
  });
  it("handles rejected sends, interrupted loading, and a changed trading partner", () => {
    const x = setup(); x.send.mockReturnValueOnce(false); inspect(x).fire("click");
    expect(dialog(x).open).not.toBe(true);
    inspect(x).fire("click"); x.panel.connection(false);
    expect(details(x).textContent).toContain("Connection lost");
    x.button("Close").fire("click"); expect(dialog(x).open).toBe(false);
    x.panel.connection(true); x.panel.update(x.view); inspect(x).fire("click");
    x.panel.update({ ...x.view, npc: "sam", with: "Sam" });
    expect(dialog(x).open).toBe(false); x.panel.destroy();
  });
  it("uses the same closable details in player-to-player trades without changing offers", () => {
    const x = setup(); x.panel.destroy(); x.panel = mountTrade(x.root, x.send);
    const item = { id: "knife-1", name: "a knife", kind: "weapons", icon: "blade", count: 1, stack: { key: "knife", name: "a knife", note: "sharp" } };
    const view = { kind: "player", with: "Lee", mine: [], theirs: [], myMoney: [], theirMoney: [], wallet: [], pack: [item], kinds: [{ id: "weapons", icon: "blade" }] };
    x.panel.connection(true); x.panel.update(view); inspect(x).fire("click");
    x.panel.reply("A sharp knife"); x.panel.update(view);
    expect(dialog(x).open).toBe(true); expect(details(x).textContent).toBe("A sharp knife");
    x.button("Close").fire("click");
    expect(x.send).toHaveBeenCalledTimes(1);
    expect(x.send).toHaveBeenLastCalledWith("inspect #knife-1", "Inspect a knife");
    expect(x.root.querySelectorAll(".deal")[0].textContent).toContain("Nothing yet");
    x.panel.destroy();
  });
});
