/** Buttons send normal commands. Stable server IDs, not display names, identify items. */
import { ShopQuantities, stackSales } from "./shop-quantities.js";
import { actionIcon } from "./action-icons.js";
import { itemTags } from "./item-card.js";
import { cartTotals, reducedPayout, tradeBalance } from "./trade-balance.js";
import { betweenPresses } from "./instant.js";
import { PackGuesses } from "./pack-guess.js";
import { TradeGuesses } from "./trade-guess.js";
import { mountTradeInfo } from "./trade-info.js";
export { stackSales } from "./shop-quantities.js";
export class PanelGate {
  constructor() { this.connected = false; this.fresh = false; this.busy = false; }
  connection(value) { if (!value || value !== this.connected) this.fresh = false; this.connected = value; }
  update() { this.fresh = true; this.busy = false; }
  pending() { this.busy = true; }
  blocked() { return !this.connected || !this.fresh || this.busy; }
  run(send, cmd, label) { if (this.blocked()) return false; this.busy = true; if (send(cmd, label) === false) { this.busy = false; return false; } return true; }
}
export function inventoryMatches(item, filter, query, kind = "all") {
  if (kind !== "all" && (kind === "equipped" ? !item.slot : item.kind !== kind)) return false;
  const selected = filter === "all" || filter === "equipped" && !!item.slot || filter === "loose" && !item.slot && item.location.name === "Loose items" || item.location.id === filter;
  return selected && `${item.name} ${item.slot || ""} ${item.location.name} ${item.kind || ""} ${item.ammo || ""} ${item.tags.join(" ")}`.toLowerCase().includes(query.trim().toLowerCase());
}
const total = (items, of) => items.reduce((n, i) => n + of(i), 0);
/** One row per thing, however many copies and wherever they are. What you wear or wield keeps its own row. */
export function stackCopies(items, apart = () => "") {
  const rows = new Map();
  for (const item of items) {
    const key = item.slot ? item.id : `${item.stack.key}|${apart(item)}`;
    if (!rows.has(key)) rows.set(key, []);
    rows.get(key).push(item);
  }
  return [...rows.values()].map(copies => ({ ...copies[0], copies, count: total(copies, i => i.count), weight: total(copies, i => i.weight),
    name: copies.length > 1 ? copies[0].stack.name : copies[0].name }));
}
/** A stack split into copies there's nothing to tell between: the opened one, the two in your backpack. */
export function stackParts(row) {
  const parts = new Map();
  for (const item of row.copies) {
    const key = JSON.stringify([item.stack.note, item.location.id]);
    if (!parts.has(key)) parts.set(key, { ...item, copies: [], count: 0, weight: 0 });
    const part = parts.get(key); part.copies.push(item); part.count += item.count; part.weight += item.weight;
  }
  return [...parts.values()];
}
/** Where a row's things are, when that isn't simply loose in your pack. */
export function whereabouts(row) {
  const bagged = row.copies.filter(i => i.location.name !== "Loose items");
  if (!bagged.length) return "";
  const names = [...new Set(bagged.map(i => i.location.name.replace(/^(a|an|the|some) /, "")))];
  const where = names.length > 1 ? "bags" : names[0];
  return bagged.length === row.copies.length ? where : `${total(bagged, i => i.count)} in ${where}`;
}
const isLoose = item => item.location.name === "Loose items";
/** Where these could go: every bag that takes any of them, and out of their bags. `room` is whether one of them would go in now. */
export function placesFor(items, all) {
  const free = items.filter(i => i.movable), places = [];
  const bagged = free.filter(i => !isLoose(i));
  if (bagged.length) places.push({ id: "loose", name: "Loose", takes: bagged, room: true });
  for (const bag of all.filter(i => i.storage)) {
    const takes = free.filter(i => i.fits.includes(bag.id));
    if (takes.length) places.push({ id: bag.id, name: listName(bag.name), free: bag.storage.free, takes, room: takes.some(i => i.weight / i.count <= bag.storage.free + 1e-9) });
  }
  return places;
}
/** The first `n` of a stack's copies, as [id, how many]. */
export function movePicks(place, n = Infinity) {
  const picks = [];
  for (const item of place.takes) {
    if (n <= 0) break;
    picks.push([item.id, Math.min(n, item.count)]); n -= item.count;
  }
  return picks;
}
/** The same as a command: "#id" for all of one and "#id:3" for some of it. */
export function moveCommand(place, n = Infinity) {
  const ids = movePicks(place, n).map(([id, count]) => (count >= place.takes.find(i => i.id === id).count ? `#${id}` : `#${id}:${count}`));
  return place.id === "loose" ? `unpack ${ids.join(",")}` : `put ${ids.join(",")} in #${place.id}`;
}
/** A name as a list shows it: "a wool beanie" is "Wool beanie". */
export function listName(name) {
  const bare = name.replace(/^(a|an|the|some) /i, "");
  return bare[0].toUpperCase() + bare.slice(1);
}
/** What's worth reading about a row once it's open: not that it's as good as new, nor the same thing twice. */
export function rowFacts(item, shown = "") {
  const wear = /^(\d+)\/(\d+) /.exec(item.wear ?? "");
  const tags = item.tags.filter((t, n, all) => !shown.includes(t) && !all.some((other, m) => m !== n && (other.endsWith(` ${t}`) || other === t && m < n)));
  return [wear && wear[1] !== wear[2] && !shown.includes("uses left") ? item.wear : "", `${Math.round(item.weight * 100) / 100} weight`, ...tags].filter(Boolean);
}
export function checkoutCommand(view, payment, payout) {
  if (!view || !view.buyCount && !view.sellCount) return;
  const valid = id => view.money.some(m => m.id === id);
  if (view.buyCount && payment !== "auto" && !valid(payment) || view.sellCount && !valid(payout)) return;
  return `trade confirm${view.buyCount ? ` with ${payment}` : ""}${view.sellCount ? ` for ${payout}` : ""}`;
}
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
const button = (label, click, cls) => { const b = el("button", label, cls); b.type = "button"; b.addEventListener("click", click); return b; };
const option = (text, value) => { const o = el("option", text); o.value = value; return o; };
const SVG = "http://www.w3.org/2000/svg";
export function icon(name, cls = "") {
  const svg = document.createElementNS(SVG, "svg"), use = document.createElementNS(SVG, "use");
  svg.setAttribute("class", `i ${cls}`.trim()); svg.setAttribute("aria-hidden", "true"); use.setAttribute("href", `#i-${name || "box"}`); svg.append(use);
  return svg;
}
/** A visible hand count, with the full restriction available to screen readers and on hover. */
export function handlingBadge(handling) {
  const badge = el("span", null, "item-handling");
  badge.title = handling.description; badge.setAttribute("aria-label", handling.description);
  badge.append(icon(handling.icon), el("span", handling.label));
  return badge;
}
/** Better or worse than what you have: an arrow and the difference that matters most. The whole of it is read out, and in the opened row. */
export function mark(vs) {
  const node = el("span", null, `vs ${vs.verdict}`), sign = el("span", { better: "▲", worse: "▼", mixed: "◆", same: "=" }[vs.verdict]);
  sign.setAttribute("aria-hidden", "true"); node.append(sign, ` ${vs.text || "same as yours"}`); node.title = vs.line;
  node.append(el("span", `. ${vs.line}`, "vs-more"));
  return node;
}
const title = word => word[0].toUpperCase() + word.slice(1);
/** A row of kinds to pick from: icon, name and how many. */
function kindPicker(label, pick) {
  const root = el("div", null, "kinds"); root.setAttribute("role", "group"); root.setAttribute("aria-label", label);
  let key = "";
  return { root, show(kinds, chosen) {
    root.hidden = kinds.length < 3; // "All" and one kind is no choice
    const next = JSON.stringify(kinds);
    if (next !== key) {
      const focus = root.contains(document.activeElement) && document.activeElement.dataset.kind;
      key = next;
      root.replaceChildren(...kinds.map(k => {
        const b = button("", () => pick(k.id), "kind"); b.dataset.kind = k.id;
        b.append(icon(k.icon), el("span", title(k.id))); if (k.count != null) b.append(el("small", String(k.count)));
        return b;
      }));
      if (focus) [...root.children].find(b => b.dataset.kind === focus)?.focus({ preventScroll: true });
    }
    for (const b of root.children) b.setAttribute("aria-pressed", String(b.dataset.kind === chosen));
  } };
}
const kindHeading = (kind, name) => { const h = el("h4", null, "inventory-group"); h.append(icon(name), title(kind)); return h; };
const search = label => { const n = el("input"); n.type = "search"; n.placeholder = label; n.setAttribute("aria-label", label); return n; };

/** Saved with the character; selected items always remain visible for review. */
function equippedToggle(execute) {
  let shown = false;
  const node = button("Show equipped", () => execute(`trade equipment ${shown ? "hide" : "show"}`, `${shown ? "Hide" : "Show"} equipped items`), "shop-equipped");
  node.title = "Include worn and wielded items. Items already selected for trade stay visible.";
  return { node, update(value) { shown = !!value; node.setAttribute("aria-pressed", String(shown)); } };
}

/** What sits on the row itself: the one thing it's for. */
export function mainActions(actions) {
  const own = actions.find(a => !/^(Inspect|Drop|Value|Look inside|Refill|Stow|Retrieve|Open bag|Sharpen|Clean|Wax)$/.test(a.label));
  return actions.filter(a => a === own || a.label === "Open bag");
}

export function mountInventory(root, send) {
  const gate = new PanelGate(), guesses = new PackGuesses(); let view, giveUp, key = "", buttons = [], kind = "all";
  let place = "all";              // the bag you're looking in, "loose", or everything
  let picking = false, into = ""; // choosing several things, and the bag they're meant for when you began there
  let dragging, stale = false, pressed = ""; // the button last pressed, by its place in the list
  const picked = new Map();       // id -> how many, of what you've chosen to move
  const small = window.matchMedia("(max-width: 800px), (max-width: 950px) and (max-height: 500px)");
  const mouse = window.matchMedia("(hover: hover) and (pointer: fine)");
  const head = el("div", null, "invhead"), tools = el("div", null, "item-tools"), query = search("Find an item"), order = el("select");
  order.setAttribute("aria-label", "Order of items"); order.append(option("By kind", "kind"), option("By place", "place"), option("By name", "name"), option("Heaviest first", "weight"));
  const kinds = kindPicker("Kinds of item", id => { kind = kind === id ? "all" : id; render(); });
  const places = el("div", null, "places"); places.setAttribute("role", "group"); places.setAttribute("aria-label", "Bags");
  const summary = el("span", null, "invsum"), finder = button("", () => { // on a phone, finding and sorting wait behind this
    const open = tools.classList.toggle("open"); finder.setAttribute("aria-expanded", String(open));
    if (open) query.focus(); else if (query.value || order.value !== "kind") { query.value = ""; order.value = "kind"; render(); }
  }, "invfind");
  finder.append(icon("search")); finder.setAttribute("aria-label", "Find and sort"); finder.setAttribute("aria-expanded", "false");
  const bulk = button("Stow loose", () => execute("stow all", "Stow loose items", { busy: "stow" })); bulk.title = "Pack loose items into what you're wearing";
  const shop = button("Shop", () => view?.shop && execute(view.shop.cmd, `Shop with ${view.shop.name}`, { busy: "shop" }));
  const select = button("Select", () => { const on = !picking; unpick(); picking = on; render(); });
  const list = el("div", null, "inventory-list"), notice = el("p", "", "item-note"); notice.setAttribute("role", "status");
  // The bar that says what's chosen, how many of it, and where it can go.
  const bar = el("div", null, "movebar"), chosen = el("b"), amount = el("div", null, "moveqty"), goes = el("div", null, "movegoes"), barHead = el("div", null, "movehead");
  const howMany = el("input"); howMany.type = "number"; howMany.min = "1"; howMany.inputMode = "numeric"; howMany.setAttribute("aria-label", "How many to move");
  const step = by => setAmount(total([...picked.values()], n => n) + by);
  const fewer = button("−", () => step(-1)), more = button("+", () => step(1)); fewer.setAttribute("aria-label", "One fewer"); more.setAttribute("aria-label", "One more");
  howMany.addEventListener("input", () => { if (howMany.value) setAmount(Number(howMany.value), true); });
  howMany.addEventListener("change", () => drawBar());
  const cancel = button("", () => { unpick(); render(); }, "movecancel"); cancel.append(icon("plus")); cancel.setAttribute("aria-label", "Stop moving things");
  amount.append(fewer, howMany, more); barHead.append(chosen, amount, cancel); bar.append(barHead, goes); bar.hidden = true;
  bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "Move to");
  let source = []; // the copies a single row's amount is counted from
  tools.append(query, order, bulk); head.append(summary, shop, select, finder);
  const inBag = el("div");
  root.replaceChildren(head, tools, places, kinds.root, inBag, notice, list, bar);
  const info = mountTradeInfo(root, (cmd, label) => execute(cmd, label));
  /** What scrolls: the panel itself in the phone's sheet, what holds it beside the text. */
  const scroller = () => { let n = root; while (n.parentElement && !/auto|scroll/.test(getComputedStyle(n).overflowY)) n = n.parentElement; return n; };
  bulk.dataset.on = "stow"; shop.dataset.on = "shop";
  function controls() {
    for (const b of [...buttons, bulk, shop]) {
      b.disabled = gate.blocked() || b.dataset.full === "true";
      const going = !!b.dataset.on && guesses.busy(b.dataset.on) && (!b.dataset.pressed || b.dataset.pressed === pressed);
      b.classList.toggle("going", going); b.setAttribute("aria-busy", String(going));
    }
  }
  /**
   * Send it, and draw what's certain to follow. `about` says what (see PackGuesses). A thing whose outcome isn't
   * certain keeps its row to itself until the answer comes, so a second tap doesn't use up another.
   */
  function execute(cmd, label, about) {
    if (gate.blocked() || about?.busy && guesses.busy(about.busy)) return false;
    const guess = about && guesses.add({ ...about }), sent = send(cmd, label);
    if (sent === false) { if (guess) guesses.forget(guess); return false; }
    if (guess) guess.n = sent;
    clearTimeout(giveUp); giveUp = setTimeout(() => { if (guesses.unanswered.tooLate()) refresh(render); }, guesses.unanswered.giveUpMs + 50);
    refresh(render);
    return true;
  }
  const items = () => view?.items ?? [];
  const bagHere = () => items().find(i => i.storage && i.id === place);
  function unpick() { picked.clear(); source = []; picking = false; into = ""; }
  function show(id) { unpick(); place = id; kind = "all"; query.value = ""; render(); scroller().scrollTop = 0; places.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "center" }); }
  /** Choose a row to move. On its own it can be split; among several, each goes whole. */
  function pick(copies) {
    const free = copies.filter(i => i.movable), on = free.every(i => picked.has(i.id));
    if (!picking) picked.clear();
    for (const i of free) if (picking && on) picked.delete(i.id); else picked.set(i.id, i.count);
    source = picking ? [] : free;
    render();
  }
  function setAmount(n, typing = false) {
    n = Math.max(1, Math.min(Math.floor(n) || 1, total(source, i => i.count)));
    picked.clear();
    for (const i of source) { if (n <= 0) break; picked.set(i.id, Math.min(n, i.count)); n -= i.count; }
    drawBar(typing);
  }
  /** Send things off to a bag, or loose. */
  function move(copies, id, n) {
    const to = placesFor(copies, items()).find(p => p.id === id);
    if (!to?.room) return;
    const count = Math.min(n ?? Infinity, total(to.takes, i => i.count));
    const what = new Set(to.takes.map(i => i.stack.key)).size === 1 ? `${count > 1 ? `${count} × ` : ""}${listName(to.takes[0].stack.name)}` : `${to.takes.length} things`;
    const keep = picking && !into;
    if (gate.blocked()) return;
    unpick(); picking = keep;
    execute(moveCommand(to, n), id === "loose" ? `Take out ${what}` : `Put ${what} in ${to.name}`, { move: { picks: movePicks(to, n), to: id } });
  }
  const chosenItems = () => items().filter(i => picked.has(i.id));
  function drawBar(typing = false) {
    const things = chosenItems(), n = total(things, i => picked.get(i.id)), all = total(source, i => i.count);
    buttons = buttons.filter(b => !goes.contains(b));
    bar.hidden = !picking && !things.length;
    const keys = new Set(things.map(i => i.stack.key));
    chosen.textContent = !things.length ? into ? "Choose what to put in" : "Choose things to move" : keys.size === 1 ? `${listName(things[0].stack.name)}${n > 1 && !source.length ? ` ×${n}` : ""}` : `${keys.size} things`;
    amount.hidden = !source.length || all < 2;
    if (!typing) howMany.value = String(n);
    howMany.max = String(all); fewer.disabled = n <= 1; more.disabled = n >= all;
    const to = placesFor(things, items()).filter(p => !into || p.id === into);
    goes.replaceChildren(...to.map(p => {
      const b = button(p.name, () => move(source.length ? source : chosenItems(), p.id, source.length ? n : undefined)), part = !source.length && p.takes.length < things.length;
      if (p.free != null) b.append(el("small", !p.room ? "no room" : part ? `takes ${p.takes.length} of ${things.length}` : `${Math.round(p.free * 10) / 10} free`));
      b.dataset.full = String(!p.room); b.dataset.focus = `to:${p.id}`; buttons.push(b); return b;
    }));
    if (things.length && !to.length) goes.append(el("p", "None of your bags take this.", "item-note"));
    controls();
  }
  /** Somewhere to drop what's being dragged. */
  function dropSpot(node, id) {
    const open = () => dragging && placesFor(dragging, items()).some(p => p.id === id && p.room);
    node.addEventListener("dragover", e => { if (open()) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; node.classList.add("over"); } });
    node.addEventListener("dragleave", e => { if (!node.contains(e.relatedTarget)) node.classList.remove("over"); });
    node.addEventListener("drop", e => { node.classList.remove("over"); if (!open()) return; e.preventDefault(); const things = dragging; dragging = undefined; root.classList.remove("dragging"); move(things, id); });
  }
  const meter = storage => { const m = el("span", null, "bagmeter"), fill = el("span"); fill.style.width = `${Math.min(100, storage.used / storage.capacity * 100)}%`; if (storage.used > storage.capacity * .9) m.classList.add("full"); m.append(fill); return m; };
  function drawPlaces() {
    const bags = items().filter(i => i.storage);
    places.hidden = !bags.length; select.hidden = !bags.length;
    select.setAttribute("aria-pressed", String(picking)); select.textContent = picking ? "Done" : "Select";
    // "Backpack" will do, unless you have two.
    const last = b => listName(b.name).split(" ").at(-1), short = b => (b.name.includes("#") || bags.some(o => o !== b && last(o) === last(b)) ? listName(b.name) : title(last(b)));
    const holding = test => total(items().filter(test), i => i.count);
    const tile = (id, art, name, count, bag) => {
      const b = button("", () => show(id), "place");
      b.append(icon(art), el("span", name), el("small", String(count)));
      if (bag) { b.append(meter(bag.storage)); b.title = `${listName(bag.name)}: ${bag.storage.closed ? "closed" : `${bag.storage.used} of ${bag.storage.capacity} full`}`; }
      b.dataset.focus = `place:${id}`; b.setAttribute("aria-pressed", String(place === id)); if (id !== "all") dropSpot(b, id);
      return b;
    };
    places.replaceChildren(tile("all", "pack", "All", holding(() => true)), tile("loose", "hand-one", "Loose", holding(i => isLoose(i) && !i.slot)),
      ...bags.map(b => tile(b.id, b.icon, short(b), holding(i => i.location.id === b.id), b)));
  }
  /** Above a bag's contents: what it is, how full, and what you'd do with all of it. */
  function bagHead(bag) {
    const box = el("div", null, "baghead"), acts = el("div", null, "invacts"), inside = items().filter(i => i.location.id === bag.id && i.movable);
    const add = (label, click, focus) => { const b = button(label, click); b.dataset.focus = `bag:${focus}`; buttons.push(b); acts.append(b); };
    const title = el("h4", listName(bag.name));
    const facts = [bag.slot && !/^(Weapon|Offhand)$/.test(bag.slot) ? `worn, ${bag.slot}` : "not worn", `${bag.storage.used} of ${bag.storage.capacity} full`, bag.storage.takes && `only ${bag.storage.takes}`].filter(Boolean).join(" · ");
    if (bag.storage.closed) add("Open bag", () => execute(`open #${bag.id}`, `Open ${bag.name}`, { busy: bag.id }), "open");
    else {
      if (items().some(i => i.fits.includes(bag.id))) add("Add things", () => { unpick(); into = bag.id; picking = true; render(); scroller().scrollTop = 0; }, "add");
      if (inside.length) add("Empty it", () => move(inside, "loose"), "empty");
    }
    for (const a of bag.actions) if (/^(Wear|Take off)$/.test(a.label)) add(a.label, () => execute(a.cmd, `${a.label} ${bag.name}`, { busy: bag.id }), "wear");
    box.append(title, el("p", facts, "invinfo"), meter(bag.storage), acts);
    return box;
  }
  function render() {
    if (dragging) { stale = true; return; } // redrawing would drop what's in hand
    const open = new Set([...list.querySelectorAll("details[open]")].map(d => d.dataset.id));
    const view0 = scroller(), scroll = view0.scrollTop, along = places.scrollLeft, focus = document.activeElement?.dataset?.focus;
    list.replaceChildren(); inBag.replaceChildren(); buttons = [];
    if (!view) { places.replaceChildren(); bar.hidden = true; return; }
    const mine = view.items;
    if (place !== "all" && !mine.some(i => i.storage && (place === "loose" || i.id === place))) place = "all"; // the bag is gone
    if (into && !mine.some(i => i.id === into)) unpick();
    for (const [id, n] of picked) { const i = mine.find(i => i.id === id); if (!i?.movable) picked.delete(id); else if (n > i.count) picked.set(id, i.count); }
    source = source.map(i => mine.find(m => m.id === i.id)).filter(i => i?.movable);
    drawPlaces(); places.scrollLeft = along;
    const everywhere = place === "all" || !!query.value || !!into, bag = !everywhere && bagHere();
    const worn = mine.filter(i => i.slot).length;
    if (kind !== "all" && !(kind === "equipped" ? worn : view.kinds.some(k => k.id === kind))) kind = "all"; // the last of them is gone
    if (everywhere && !into) kinds.show([{ id: "all", icon: "pack", count: mine.length }, ...(worn ? [{ id: "equipped", icon: "person", count: worn }] : []), ...view.kinds], kind);
    else kinds.root.hidden = true;
    const shown = mine.filter(i => into ? i.fits.includes(into) && inventoryMatches(i, "all", query.value) : inventoryMatches(i, everywhere ? "all" : place, query.value, everywhere ? kind : "all"));
    const rows = stackCopies(shown, order.value === "place" || into ? i => i.location.id : undefined);
    notice.textContent = rows.length ? "" : into ? "Nothing else you have goes in there." : bag ? bag.storage.closed ? "It's closed." : "Nothing in it." : mine.length ? "No matching items." : "Your pack is empty.";
    inBag.replaceChildren(...(bag ? [bagHead(bag)] : []));
    const groups = [], at = new Map();
    if (order.value === "place" && everywhere) {
      for (const item of rows) { const where = item.slot ? "equipped" : item.location.name; at.set(where, [...(at.get(where) ?? []), item]); }
      for (const [where, members] of at) groups.push([where, members, where === "equipped" ? "person" : where === "Loose items" ? "pack" : "bag"]);
    } else if (!everywhere || kind !== "all" || order.value !== "kind") groups.push(["", rows]);
    else {
      groups.push(["equipped", rows.filter(i => i.slot), "person"]);
      for (const k of view.kinds) groups.push([k.id, rows.filter(i => !i.slot && i.kind === k.id), k.icon]);
    }
    if (order.value === "name") rows.sort((a, b) => a.name.replace(/^(a|an|the|some) /, "").localeCompare(b.name.replace(/^(a|an|the|some) /, "")));
    if (order.value === "weight") rows.sort((a, b) => b.weight - a.weight);
    for (const [group, members, art] of groups) {
      if (!members.length) continue;
      if (group) list.append(kindHeading(group, art));
      for (const item of members) list.append(row(item, open, everywhere));
    }
    drawBar(); view0.scrollTop = scroll;
    if (focus) [...root.querySelectorAll("[data-focus]")].find(n => n.dataset.focus === focus)?.focus({ preventScroll: true });
  }
  function row(item, open, everywhere) {
    const card = el("article", null, "inventory-card"), line = el(picking ? "button" : "summary");
    const rowId = item.slot ? item.id : item.stack.key; // stays the same row when the front copy is used up
    const main = mainActions(item.actions), parts = stackParts(item), bagged = !item.slot && everywhere && order.value !== "place" ? whereabouts(item) : "";
    const name = el("span", null, "invname"), note = parts.length > 1 ? "" : item.stack.note.replace(/^full; /, "");
    name.append(listName(item.storage ? item.name : item.stack.name));
    if (item.count > 1) name.append(" ", el("b", `×${item.count}`));
    // One quiet line under the name: where it's worn, what's in it, what's left of it, which bag.
    const under = el("small", null, "invunder");
    under.append(...itemTags(item));
    if (item.handling) under.append(handlingBadge(item.handling));
    if (item.damage) {
      const damage = el("span", `${item.damage.average} avg/${item.damage.per}`, "invtag");
      damage.title = `${item.damage.dice} base damage per ${item.damage.per}, including quality and weapon modifications; before character bonuses, armor and critical hits.`;
      under.append(damage);
    }
    if (item.ammo) under.append(el("span", `Ammo: ${item.ammo}`));
    if (item.slot) under.append(el("span", item.slot, "invtag"));
    if (item.storage) under.append(el("span", `${item.storage.used}/${item.storage.capacity} inside`));
    if (note) under.append(el("span", note));
    if (item.vs) under.append(mark(item.vs));
    if (/\(burning\)$/.test(item.name)) under.append(el("span", "burning"));
    if (bagged) { const where = el("span", null, "invwhere"); where.append(icon("bag"), bagged); under.append(where); }
    if (under.childNodes.length) name.append(under);
    const movable = item.copies.filter(i => i.movable), goesSomewhere = placesFor(movable, items()).length > 0, on = movable.length > 0 && movable.every(i => picked.has(i.id));
    card.classList.toggle("picked", on);
    if (item.storage) dropSpot(card, item.id);
    if (mouse.matches && goesSomewhere) {
      card.draggable = true;
      card.addEventListener("dragstart", e => {
        if (gate.blocked()) return e.preventDefault();
        dragging = on ? chosenItems() : movable; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", item.name);
        root.classList.add("dragging");
        for (const t of places.children) t.classList.toggle("shut", !placesFor(dragging, items()).some(p => `place:${p.id}` === t.dataset.focus && p.room));
      });
      card.addEventListener("dragend", () => { dragging = undefined; root.classList.remove("dragging"); for (const t of places.children) t.classList.remove("shut", "over"); if (stale) { stale = false; render(); } });
    }
    if (picking) { // choosing: the whole row is one button
      line.type = "button"; line.className = "pickrow"; line.dataset.focus = `pick:${rowId}`; line.setAttribute("aria-pressed", String(on)); line.disabled = !goesSomewhere;
      line.append(icon(on ? "check" : item.icon), name); line.addEventListener("click", () => pick(item.copies)); card.append(line);
      return card;
    }
    const details = el("details", null, "invitem");
    details.dataset.id = rowId; details.open = open.has(rowId);
    line.append(icon(item.icon), name); details.append(line);
    const primary = el("div", null, "invacts quick-acts");
    const act = (from, a, id) => {
      const drops = a.cmd === `drop #${from.id}`, looks = a.label === "Inspect";
      const b = button(a.label, () => { if (looks) { info.open(from, a.cmd, b); return; } pressed = `${id}:${a.label}`; execute(a.cmd, `${a.label} ${from.name}`, drops ? { drop: from.id } : { busy: from.id }); });
      b.dataset.focus = `${id}:${a.label}`; b.dataset.pressed = b.dataset.focus; if (!looks) b.dataset.on = from.id;
      buttons.push(b); return b;
    };
    /** One tap when there's a single place for it, or else the bar to choose from. */
    const mover = (from, id, chooses = false) => {
      const to = placesFor(from.copies, items()); if (!to.length) return;
      const direct = !chooses && to.length === 1 && to[0].room;
      const b = button(!direct ? "Move" : to[0].id === "loose" ? "Take out" : "Stow", () => (direct ? move(from.copies, to[0].id) : pick(from.copies)));
      if (direct && to[0].id !== "loose") b.title = `Put in ${to[0].name}`;
      b.dataset.focus = `${id}:move`; buttons.push(b); return b;
    };
    // The row's own buttons use the copy at the front of the stack; opened up, they join the rest below.
    // Sorting through a bag, moving comes first; otherwise it's what the thing is for.
    if (item.storage) { const b = button("Look in", () => show(item.id)); b.dataset.focus = `${rowId}:look`; primary.append(b); }
    else {
      const moves = mover(item, rowId), acts = main.map(a => act(item, a, rowId));
      const spare = everywhere ? moves : acts[0];
      if (moves && acts.length) spare.classList.add("spare");
      primary.append(...acts, ...(moves ? [moves] : []));
    }
    for (const part of parts) {
      const about = parts.length > 1
        ? [`${part.count} ${isLoose(part) ? "loose" : `in ${part.location.name}`}`, part.stack.note]
        : rowFacts(item, `${note} ${item.grade?.label ?? ""}`);
      const more = el("div", null, "invacts"), own = mainActions(part.actions);
      const pictured = (b, name) => { if (b && name) b.prepend(icon(name)); return b; };
      const moves = mover(part, part.id, part.count > 1);
      if (moves) pictured(moves, moves.textContent === "Take out" ? "take-out" : "stow");
      for (const a of [...own, ...part.actions.filter(a => !own.includes(a) && !/^(Stow|Retrieve|Look inside)$/.test(a.label))]) more.append(pictured(act(part, a, part.id), actionIcon(a.cmd, a.label)));
      if (part.storage) { const b = button("Look in", () => show(part.id)); b.dataset.focus = `${part.id}:look`; more.prepend(pictured(b, "pack")); }
      if (moves) more.insertBefore(moves, more.children[own.length] ?? null);
      if (part.vs && (part === parts[0] || part.vs.line !== parts[0].vs?.line)) details.append(el("p", part.vs.line, `invinfo vs-line ${part.vs.verdict}`));
      details.append(el("p", about.filter(Boolean).join(" · "), "invinfo"), more);
    }
    // On a phone one row is open at a time, and all of it is in view.
    line.addEventListener("click", () => {
      if (!small.matches || details.open) return;
      for (const d of list.querySelectorAll("details[open]")) d.open = false;
      requestAnimationFrame(() => card.scrollIntoView({ block: "nearest" }));
    });
    if (on) card.classList.add("picked");
    card.append(details, primary);
    return card;
  }
  query.addEventListener("input", () => { if (query.value) kind = "all"; render(); }); order.addEventListener("change", render); // look everywhere for it
  /** The pack with what's been pressed already done, and the parts above the list that go with it. */
  function refresh(draw) {
    const p = view = guesses.view;
    if (!p) { unpick(); render(); controls(); return; }
    summary.textContent = `${p.money.map(m => m.text).join(" · ")} · ${p.weight}/${p.capacity} weight`;
    summary.title = p.burden || "Comfortable carrying capacity";
    summary.classList.toggle("t-warn", !!p.burden);
    bulk.hidden = !p.items.some(i => i.location.name === "Loose items" && i.actions.some(a => a.label === "Stow")); shop.hidden = !p.shop;
    const next = JSON.stringify(p.items);
    if (next !== key || draw === render) { key = next; draw(); } else controls();
    const few = p.items.length <= 10 && !query.value && order.value === "kind"; // nothing to sift through yet
    query.hidden = order.hidden = few; tools.hidden = few && bulk.hidden; finder.hidden = tools.hidden;
  }
  const redraw = betweenPresses(root, render);
  return {
    /** `did` is the number of the last command of ours the server had dealt with. */
    update(p, did) { gate.update(); guesses.update(p, did); refresh(redraw); },
    /** The answer to a closer look goes in its window. */
    reply(text, card) { return info.reply(text, card); },
    connection(v) { info.connection(v); gate.connection(v); if (!v) { guesses.clear(); if (view) refresh(render); } controls(); },
  };
}

export function mountShop(root, send) {
  const gate = new PanelGate(); let view, key = "", tab = "buy", buttons = [], quantityControls = [], editingQuantity = false, next, closing = false, equipped, kind = "all", payment = "", payout = "", previewCurrency = "", telling = false, noteTimer;
  const quantities = new ShopQuantities({ send: (cmd, label) => gate.run(send, cmd, label), ready: () => !gate.blocked(),
    changed: () => { if (editingQuantity) { pay(); controls(); } else render(); }, error: text => { if (next?.terms) { next = undefined; telling = false; } tell(text); } });
  const head = el("header"), heading = el("b"), wallet = el("small", null, "shop-wallet"), titles = el("div", null, "shop-title");
  const close = button("", () => shut(), "shop-close"); close.append(icon("plus")); close.setAttribute("aria-label", "Close shop");
  titles.append(heading, wallet); head.append(titles, close);
  const tools = el("div", null, "shop-tools"), tabs = el("div", null, "shop-tabs"), query = search("Find something");
  const go = value => { tab = value; tell(""); body.scrollTop = 0; render(); };
  const tabButtons = ["buy", "sell", "cart"].map(value => { const b = button(title(value), () => go(value)); tabs.append(b); return b; });
  const finder = button("", () => {
    const open = tools.classList.toggle("open"); finder.setAttribute("aria-expanded", String(open));
    if (open) query.focus(); else if (query.value) { query.value = ""; render(); }
  }, "shop-search");
  finder.append(icon("search")); finder.setAttribute("aria-label", "Find something"); finder.setAttribute("aria-expanded", "false"); tabs.append(finder);
  const kinds = kindPicker("Kinds of goods", id => { kind = kind === id ? "all" : id; body.scrollTop = 0; render(); });
  const stalls = el("div", null, "shop-stalls"); stalls.setAttribute("role", "group"); stalls.setAttribute("aria-label", "Stalls here"); stalls.hidden = true;
  const showStalls = list => { stalls.hidden = !list; stalls.replaceChildren(...(list ?? []).map(x => { const b = button(x.name, () => { if (x.open || !execute(x.cmd, `Go to ${x.name}`)) return; for (const o of stalls.children) o.setAttribute("aria-pressed", String(o === b)); }); b.setAttribute("aria-pressed", String(x.open)); return b; }));
    stalls.children[(list ?? []).findIndex(x => x.open)]?.scrollIntoView?.({ inline: "nearest", block: "nearest" }); };
  const equipment = equippedToggle((cmd, label) => { if (execute(cmd, label)) { equipped = cmd.endsWith("show"); render(); } });
  const showEquipped = () => equipped ?? !!view.showEquipped;
  const find = el("div", null, "shop-find"); find.append(query); tools.append(tabs, equipment.node, find, kinds.root);
  const body = el("div", null, "tw-body"), said = button("", () => tell(""), "shop-said"), foot = el("footer"), bar = el("div", null, "shop-bar"), sum = el("span");
  const toCart = button("Check out", () => { quantities.flush(); go("cart"); }, "go"); bar.append(sum, toCart);
  const balanceBox = el("div", null, "shop-balance"), balanceHead = el("div", null, "shop-balance-head"), compare = el("select");
  compare.setAttribute("aria-label", "Compare and settle trade in currency");
  balanceHead.append(el("b", "Trade balance"), compare);
  const balanceFigures = el("div", null, "shop-balance-figures"), buyingValue = el("span"), offeringValue = el("span");
  balanceFigures.append(buyingValue, offeringValue);
  const balanceResult = el("div", null, "shop-balance-result"), balanceValue = el("strong"), balanceDetail = el("small"), balanceWarning = el("small", null, "t-warn");
  balanceResult.setAttribute("aria-live", "polite"); balanceResult.setAttribute("aria-atomic", "true");
  balanceResult.append(balanceValue, balanceDetail, balanceWarning); balanceBox.append(balanceHead, balanceFigures, balanceResult);
  compare.addEventListener("change", () => { if (compare.value) { previewCurrency = payment = payout = compare.value; pay(); controls(); } });
  // One tap picks the money, and each choice says what it comes to.
  const choice = (label, pick) => { const box = el("div", null, "shop-money"), row = el("div"); box.setAttribute("role", "group"); box.setAttribute("aria-label", label); box.append(el("span", label), row);
    return { box, show(options, chosen) { row.replaceChildren(...options.map(([id, text]) => { const b = button(text, () => { pick(id); pay(); controls(); }); b.setAttribute("aria-pressed", String(id === chosen)); return b; })); } }; };
  const paying = choice("Pay with", id => { payment = id; }), getting = choice("Get paid in", id => { payout = id; });
  const confirm = button("Confirm", () => { const cmd = checkoutCommand(quoted(), payment, payout); if (cmd) settle(cmd, "Confirm shop cart"); }, "go");
  const acceptLess = button("Accept reduced payout", () => {
    const now = quoted(), offer = reducedPayout(now, payment, payout), cmd = checkoutCommand(now, payment, payout);
    if (offer && cmd) settle(`${cmd} less ${offer.amount}`, offer.label);
  });
  const concession = el("small");
  const negotiate = el("div", null, "shop-negotiation"), approach = el("select"), percent = el("select");
  approach.setAttribute("aria-label", "Negotiation approach"); percent.setAttribute("aria-label", "Requested discount");
  approach.append(option("Barter", "barter"), option("Persuade", "persuade"), option("Intimidate", "intimidate"));
  approach.value = "barter";
  percent.append(...[5, 10, 15, 20, 25, 30].map(n => option(`${n}% off`, String(n)))); percent.value = "10";
  const ask = button("Make offer", () => settle(`trade negotiate ${approach.value} ${percent.value}`, "Negotiate this cart"));
  const terms = el("small");
  negotiate.append(approach, percent, ask, terms);
  const clear = button("Clear cart", () => { quantities.empty(); execute("trade clear", "Clear shop cart"); render(); }), finish = el("div", null, "shop-finish"); finish.append(clear, confirm);
  finish.append(acceptLess, concession);
  foot.append(balanceBox, bar, paying.box, getting.box, negotiate, finish); root.replaceChildren(head, stalls, tools, body, said, foot); said.hidden = true;
  const info = mountTradeInfo(root, execute);
  function tell(text) {
    clearTimeout(noteTimer); said.textContent = text; said.hidden = !text;
    if (text) noteTimer = setTimeout(() => { said.hidden = true; }, 4000 + 40 * text.length);
  }
  /** The view with the quantities as they stand on screen, or undefined when the totals can only come from the server. */
  function quoted() { return quantities.pending() || quantities.emptied ? cartTotals(view, quantities.rows(), row => quantities.value(row)) : view; }
  const sums = v => JSON.stringify(v?.money.map(m => [m.id, m.buy, m.sell]));
  /** Do it once the quantities are settled, which is at once if nothing's waiting. The last press counts. */
  function execute(cmd, label, terms) {
    if (gate.blocked() && !quantities.flight) return false;
    tell("");
    if (quantities.pending()) { next = { cmd, label, terms }; quantities.flush(); controls(); return true; }
    const sent = gate.run(send, cmd, label); controls(); return sent;
  }
  /** Agreeing to a price only counts for the price that was on screen. */
  function settle(cmd, label) { telling = true; execute(cmd, label, sums(quoted())); }
  function afterwards() {
    if (!next || quantities.pending()) return;
    const { cmd, label, terms } = next; next = undefined;
    if (terms && terms !== sums(view)) { telling = false; tell("The price has changed. Check it, then try again."); return; }
    execute(cmd, label);
  }
  function shut() {
    if (!gate.connected || !gate.fresh) return;
    quantities.cancel(); next = undefined;
    if (send("trade close", "Close shop") === false) return;
    closing = true; info.reset(); root.hidden = true;
  }
  function pay() {
    const m = (quoted() ?? view).money;
    if (payment === payout && m.some(x => x.id === payment)) previewCurrency = payment;
    if (!m.some(x => x.id === previewCurrency)) previewCurrency = m[0]?.id ?? "";
    const separate = payment === "auto" || payment && payout && payment !== payout;
    compare.replaceChildren(...(separate ? [option("Separate payments", "")] : []), ...m.map(x => option(`In ${x.name}`, x.id)));
    compare.value = separate ? "" : previewCurrency; compare.hidden = m.length < 2;
    paying.show([...m.map(x => [x.id, x.buy]), ...(m.length > 1 ? [["auto", "A mix"]] : [])], payment);
    getting.show(m.map(x => [x.id, x.sell]), payout);
  }
  function controls() {
    const pending = quantities.pending(), counts = quantities.counts(), now = quoted(), unsure = !now;
    // Quantities on their way hold nothing up: what's pressed next goes after them.
    const stuck = gate.blocked() && !quantities.flight;
    root.classList.toggle("waiting", gate.busy);
    equipment.node.disabled = stuck;
    const canEdit = gate.connected && gate.fresh && (!gate.busy || !!quantities.flight);
    for (const b of buttons) b.disabled = stuck || b.dataset.unavailable === "true";
    for (const { node, row, step } of quantityControls) {
      const spent = step < 0 && quantities.value(row) <= 0 || step > 0 && quantities.value(row) >= quantities.limit(row);
      node.dataset.unavailable = String(spent); node.disabled = !canEdit || spent;
    }
    const invalid = quantityControls.some(({ node, step }) => !step && (!node.value || !node.validity.valid));
    const any = !!view && !!(counts.buy || counts.sell || pending);
    const quote = tradeBalance(now ?? view, payment, payout, unsure, previewCurrency);
    balanceBox.hidden = !any || !quote;
    if (quote) {
      buyingValue.textContent = `Buying: ${quote.buying}`; offeringValue.textContent = `Offering: ${quote.offering}`;
      balanceValue.textContent = quote.balance; balanceDetail.textContent = quote.detail;
      balanceWarning.textContent = quote.warning; balanceWarning.hidden = !quote.warning;
      balanceBox.classList.toggle("short", !!quote.warning); balanceBox.setAttribute("aria-busy", String(unsure));
    }
    close.disabled = !gate.connected || !gate.fresh; clear.disabled = stuck || !any;
    const cant = unsure || invalid || !checkoutCommand(now, payment, payout);
    confirm.dataset.unavailable = String(cant); confirm.disabled = stuck || cant;
    confirm.classList.toggle("going", telling && (!!next || gate.busy));
    const reduction = unsure ? undefined : reducedPayout(now, payment, payout);
    acceptLess.hidden = !reduction; concession.hidden = !reduction;
    if (reduction) { acceptLess.textContent = reduction.label; concession.textContent = reduction.detail; }
    acceptLess.disabled = stuck || invalid || !reduction;
    negotiate.hidden = tab !== "cart" || !counts.buy;
    ask.disabled = stuck || unsure || invalid || view?.negotiationReady === false;
    approach.disabled = percent.disabled = ask.disabled;
    terms.textContent = (now ?? view)?.discount ? `${view.discount}% off these purchases. Changing items ends the offer.`
      : view?.negotiationReady === false ? "They've considered your offer. You can try again in an hour."
      : "Larger discounts are harder to win. Intimidation can hurt your relationship.";
    foot.hidden = !any; bar.hidden = tab === "cart"; finish.hidden = tab !== "cart";
    paying.box.hidden = tab !== "cart" || !counts.buy; getting.box.hidden = tab !== "cart" || !counts.sell;
    sum.textContent = [counts.buy ? `Buying ${counts.buy}` : "", counts.sell ? `${counts.buy ? "selling" : "Selling"} ${counts.sell}` : ""].filter(Boolean).join(", ") + (unsure ? " · Updating…" : "");
    tabButtons[2].textContent = `Cart (${counts.buy + counts.sell})`;
  }
  function render() {
    const scroll = body.scrollTop, focused = document.activeElement, focus = focused?.dataset?.focus;
    const typed = focused?.classList.contains("shop-quantity") && (!focused.value || !focused.validity.valid) ? focused.value : undefined;
    body.replaceChildren(); buttons = []; quantityControls = [];
    if (!view) return;
    equipment.update(showEquipped()); equipment.node.hidden = tab !== "sell";
    tabButtons.forEach((b, i) => { b.setAttribute("aria-pressed", String(["buy", "sell", "cart"][i] === tab)); b.textContent = i === 0 ? "Buy" : "Sell"; });
    const available = i => i.buying || !i.equipped || showEquipped() || quantities.value(i) > 0;
    const offered = tab === "buy" ? view.stock : tab === "sell" ? quantities.rows().filter(i => !i.buying && available(i)) : [];
    const present = view.kinds.map(k => ({ ...k, count: offered.filter(i => i.kind === k.id).length })).filter(k => k.count);
    const only = present.some(k => k.id === kind) ? kind : "all"; // this side of the counter may have none
    kinds.show([{ id: "all", icon: "box", count: offered.length }, ...present], only);
    const wanted = tab === "cart" ? "" : query.value.trim().toLowerCase();
    const matches = i => (only === "all" || i.kind === only) && i.name.toLowerCase().includes(wanted);
    const rows = quantities.rows().filter(i => (tab === "cart" || (tab === "buy") === i.buying)
      && available(i) && matches(i) && (tab !== "cart" || quantities.value(i)));
    if (!rows.length) body.append(el("p", tab === "cart" ? "Your cart is empty." : "No matching items.", "item-note"));
    const rank = i => view.kinds.findIndex(k => k.id === i.kind);
    if (tab !== "cart") rows.sort((a, b) => rank(a) - rank(b));
    if (view.personal) body.append(el("p", tab === "sell"
      ? `They have ${view.purse} to trade with. Only items they could use are listed; their money and needs limit what they can buy.`
      : "These are belongings they can spare for you. Essentials, personal keepsakes and gear in use stay with them.", "item-note"));
    else if (tab === "sell" && view.purse) body.append(el("p", `They have ${view.purse} to spend, and pay best for ${view.wants}.${view.short ? ` Out of ${view.short}.` : ""}`, "item-note"));
    else if (tab === "buy" && view.fresh && only === "all" && !wanted) body.append(el("p", `Just in: ${view.fresh}.`, "item-note"));
    let last = "";
    const group = (name, art) => { if (name !== last) { last = name; body.append(kindHeading(name, art)); } };
    for (const item of rows) {
      if (tab === "cart") group(item.buying ? "buying" : "selling", item.buying ? "bag" : "coin");
      else if (only === "all" && present.length > 1) group(item.kind, view.kinds[rank(item)]?.icon);
      const count = quantities.value(item);
      const card = el("article", null, "shop-card" + (count ? " selected" : ""));
      const about = button("", () => info.open(item, `inspect #${item.buying && !view.personal ? "catalog:" : ""}${item.id}`, about), "shop-item");
      about.setAttribute("aria-label", `Inspect ${item.name}${item.handling ? `. ${item.handling.description}` : ""}${item.vs ? `. ${item.vs.line}` : ""}`); about.dataset.focus = `${item.id}:Inspect`; buttons.push(about);
      const dear = !item.buying && item.tooMuch && item.inCart < item.count;
      const name = el("span", listName(item.name)), under = el("small");
      under.append(el("span", item.buying ? item.price : item.offer, "shop-price"), el("span", item.buying ? `${item.left} ${view.personal ? "to spare" : "left"}`
        : [item.equipped ? "equipped" : "", dear ? "more than they can spend" : view.personal ? `could use up to ${item.count}` : `you have ${item.count}`].filter(Boolean).join(" · ")));
      under.append(...itemTags(item));
      if (item.handling) under.append(handlingBadge(item.handling));
      if (item.vs) under.append(mark(item.vs));
      name.append(under); about.append(icon(item.icon), name);
      const actions = el("div", null, "shop-actions");
      const change = (label, step) => {
        const b = button(label, () => { tell(""); quantities.set(item, quantities.value(item) + step); });
        b.setAttribute("aria-label", `${step < 0 ? "One fewer" : "One more"} ${item.name}`);
        b.dataset.focus = `${item.buying}:${item.id}:${step}`;
        quantityControls.push({ node: b, row: item, step }); actions.append(b);
      };
      change("−", -1);
      const amount = el("input", null, "shop-quantity");
      amount.type = "number"; amount.inputMode = "numeric"; amount.min = "0"; amount.max = String(quantities.limit(item)); amount.step = "1"; amount.required = true;
      amount.value = String(count); amount.dataset.focus = `${item.buying}:${item.id}:quantity`;
      amount.setAttribute("aria-label", `${item.buying ? "Buy" : "Sell"} quantity for ${item.name}`);
      amount.addEventListener("input", () => {
        const value = Number(amount.value);
        if (amount.value && Number.isSafeInteger(value) && value >= 0) {
          tell(""); editingQuantity = true; quantities.set(item, value); editingQuantity = false;
          amount.value = String(quantities.value(item)); card.classList.toggle("selected", quantities.value(item) > 0);
        }
        controls();
      });
      amount.addEventListener("blur", () => { amount.value = String(quantities.value(item)); controls(); });
      amount.addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); amount.blur(); quantities.flush(); } });
      quantityControls.push({ node: amount, row: item, step: 0 }); actions.append(amount);
      change("+", 1);
      card.append(about, actions); body.append(card);
    }
    pay(); controls(); body.scrollTop = scroll;
    if (focus) {
      const restored = [...body.querySelectorAll("[data-focus]")].find(n => n.dataset.focus === focus);
      if (restored) { if (typed !== undefined) restored.value = typed; restored.focus({ preventScroll: true }); }
    }
    controls();
  }
  query.addEventListener("input", () => { if (query.value) { kind = "all"; if (tab === "cart") tab = "buy"; } render(); });
  const redraw = betweenPresses(root, render);
  return {
    update(v) {
      const wasPending = quantities.pending() || quantities.emptied;
      gate.update(); const changedTrader = view?.npc !== v?.npc; view = v; quantities.update(v); root.hidden = !v; closing = false; if (!next) equipped = undefined;
      if (!v || changedTrader) { info.reset(); telling = false; next = undefined; }
      if (!v) { key = ""; return; }
      if (changedTrader) {
        payment = payout = previewCurrency = ""; tab = "buy"; query.value = ""; kind = "all"; tell("");
        tools.classList.remove("open"); finder.setAttribute("aria-expanded", "false");
      }
      heading.textContent = `${v.personal ? "Trade" : "Shop"} · ${v.with}`; wallet.textContent = `You have ${v.wallet}`; showStalls(v.stalls);
      if (v.money.length === 1) payment = payout = v.money[0].id;
      if (payment !== "auto" && !v.money.some(m => m.id === payment)) payment = "";
      if (!v.money.some(m => m.id === payout)) payout = "";
      if (tab === "cart" && !v.buyCount && !v.sellCount && !quantities.pending()) tab = "buy"; // all done, or cleared
      const now = JSON.stringify(v); if (now !== key || changedTrader || wasPending || quantities.pending()) { key = now; redraw(); } else controls();
      afterwards();
    },
    /** Item details stay in their modal; checkout feedback stays with the cart. */
    reply(text, card) { if (next || info.reply(text, card)) return; if (telling) { telling = false; tell(text); } }, // with something lined up, this answers a quantity
    /** Something was sent from elsewhere. Only another trade command makes these choices out of date. */
    pending(line) { if (quantities.sending || !/^(?:trade|buy|sell|shop)\b/i.test(line ?? "")) return; if (!gate.busy && !closing) quantities.cancel(); gate.pending(); controls(); },
    connection(v) { info.connection(v); if (!v) { quantities.cancel(); next = undefined; } gate.connection(v); if (closing && !v) { closing = false; root.hidden = !view; } controls(); },
    destroy() { info.reset(); quantities.cancel(); clearTimeout(noteTimer); },
  };
}


/** What's on one side of the table that wasn't a moment ago. */
export function added(before, now) {
  const had = new Set(before.map(i => i.id));
  return now.filter(i => !had.has(i.id));
}
const sparing = note => note.replace(/^full; \d+\/\d+ \w+( · )?/, ""); // full goes without saying
const SETTLE_MS = 1500;
/** A trade with another player: what each of you gives, then your pack to add from. */
export function mountTrade(root, send) {
  const gate = new PanelGate(), guesses = new TradeGuesses(); let view, base, next, giveUp, key = "", buttons = [], kind = "all", telling = false, noteTimer, settled = 0, settleTimer;
  const amounts = new Map(), fresh = new Set();
  const head = el("header"), titles = el("div", null, "shop-title"), heading = el("b"); titles.append(heading);
  const close = button("", () => execute("trade cancel", "Call off the trade", { cancel: true }), "shop-close"); close.append(icon("plus")); close.setAttribute("aria-label", "Call off the trade");
  const query = search("Find something"), finder = button("", () => {
    const open = tools.classList.toggle("open"); finder.setAttribute("aria-expanded", String(open));
    if (open) query.focus(); else if (query.value) { query.value = ""; render(); }
  }, "shop-search");
  finder.append(icon("search")); finder.setAttribute("aria-label", "Find something"); finder.setAttribute("aria-expanded", "false"); head.append(titles, finder, close);
  const deal = el("div", null, "deal"), mine = el("div"), theirs = el("div"); deal.append(mine, theirs);
  const kinds = kindPicker("Kinds of item", id => { kind = kind === id ? "all" : id; body.scrollTop = 0; render(); });
  const equipment = equippedToggle((cmd, label) => execute(cmd, label, { show: cmd.endsWith("show") }));
  const tools = el("div", null, "shop-tools"), find = el("div", null, "shop-find"); find.append(query); tools.append(equipment.node, find, kinds.root);
  const body = el("div", null, "tw-body"), said = button("", () => tell(""), "shop-said"), foot = el("footer"), bar = el("div", null, "shop-bar"), state = el("span");
  state.setAttribute("role", "status");
  const accept = button("Accept", () => execute(`trade accept @${view.rev}`, "Accept the trade", { accept: view.rev }), "go"); bar.append(state, accept); foot.append(bar);
  root.replaceChildren(head, deal, tools, body, said, foot); said.hidden = true;
  const info = mountTradeInfo(root, look);
  function tell(text) {
    clearTimeout(noteTimer); said.textContent = text; said.hidden = !text;
    if (text) noteTimer = setTimeout(() => { said.hidden = true; }, 4000 + 40 * text.length);
  }
  /** Send it, with `step` (trade-guess.js) on the table at once. */
  function execute(cmd, label, step) {
    if (gate.blocked()) return false;
    tell("");
    const guess = guesses.add(step), sent = send(cmd, label);
    if (sent === false) { guesses.forget(guess); return false; }
    guess.n = sent; telling = true;
    clearTimeout(giveUp); giveUp = setTimeout(() => { if (guesses.unanswered.tooLate()) refresh(render); }, guesses.unanswered.giveUpMs + 50);
    refresh(render);
    return true;
  }
  /** A closer look waits for what's already on its way, so the answer to that isn't taken for the description. */
  function look(cmd, label) {
    if (gate.blocked()) return false;
    if (guesses.waiting) { next = { cmd, label }; return true; }
    return send(cmd, label) !== false;
  }
  function controls() {
    for (const b of buttons) b.disabled = gate.blocked();
    equipment.node.disabled = gate.blocked();
    close.disabled = gate.blocked();
    const any = !!view && !!(view.mine.length || view.theirs.length || view.myMoney.length || view.theirMoney.length);
    // Their side has only just changed: a tap meant for the old offer shouldn't take the new one.
    const cant = !any || view.youAccepted || Date.now() < settled;
    accept.dataset.unavailable = String(cant); accept.disabled = gate.blocked() || cant;
    accept.textContent = view?.youAccepted ? "Accepted" : "Accept";
    state.textContent = !any ? "" : view.youAccepted ? `Waiting for ${view.with}` : view.theyAccepted ? `${view.with} accepts` : "";
  }
  /** One side of the table. Your own things go back with a tap. */
  function side(box, label, things, money, agreed, own) {
    const title = el("h4", label); if (agreed) title.prepend(icon("check"));
    box.className = agreed ? "agreed" : ""; box.replaceChildren(title);
    const line = (art, name, note, cmd, isNew, says, vs, handling, step) => {
      const row = cmd ? button("", () => execute(cmd, says, step), "deal-thing") : el("div", null, "deal-thing");
      const text = el("span", name); if (note) text.append(el("small", note)); if (vs) { const small = el("small"); small.append(mark(vs)); text.append(small); }
      if (handling) { const small = el("small"); small.append(handlingBadge(handling)); text.append(small); }
      row.append(icon(art), text);
      if (cmd) { row.append(icon("plus", "off")); row.setAttribute("aria-label", `${says}${handling ? `. ${handling.description}` : ""}`); buttons.push(row); }
      if (isNew) row.classList.add("new");
      box.append(row);
    };
    for (const m of money) line("coin", m.text, "", own ? `trade remove ${m.name}` : "", !own && fresh.has(m.text), `Take back ${m.text}`, undefined, undefined, { unpay: m.id });
    const rows = new Map();
    for (const i of things) { const k = `${i.stack.key}|${i.stack.note}|${!!i.equipped}`; rows.set(k, [...(rows.get(k) ?? []), i]); }
    for (const of of rows.values()) {
      const n = total(of, i => i.count), last = of.at(-1), name = listName(last.stack.name);
      line(last.icon, n > 1 ? `${name} ×${n}` : name, [last.equipped ? "equipped" : "", sparing(last.stack.note)].filter(Boolean).join(" · "), own ? `trade remove #${last.id}` : "", !own && of.some(i => fresh.has(i.id)), `Take back ${last.name}`, own ? undefined : last.vs, last.handling, { back: last.id });
    }
    if (!things.length && !money.length) box.append(el("p", "Nothing yet", "item-note"));
  }
  function render() {
    const scroll = body.scrollTop, at = document.activeElement, focus = at?.dataset?.focus, caret = at?.tagName === "INPUT"; body.replaceChildren(); buttons = [];
    if (!view) return;
    side(mine, "You give", view.mine, view.myMoney, view.youAccepted, true);
    side(theirs, `${view.with} gives`, view.theirs, view.theirMoney, view.theyAccepted, false);
    equipment.update(view.showEquipped);
    const pack = view.pack.filter(i => !i.equipped || view.showEquipped);
    const present = view.kinds.map(k => ({ ...k, count: pack.filter(i => i.kind === k.id).length })).filter(k => k.count);
    if (view.wallet.length) present.unshift({ id: "money", icon: "coin" });
    const only = present.some(k => k.id === kind) ? kind : "all";
    kinds.show([{ id: "all", icon: "pack", count: pack.length }, ...present], only);
    const wanted = query.value.trim().toLowerCase();
    const group = (name, art) => { if (only === "all") body.append(kindHeading(name, art)); };
    const purse = view.wallet.filter(w => (only === "all" || only === "money") && w.name.includes(wanted));
    if (purse.length) group("money", "coin");
    for (const w of purse) {
      const card = el("article", null, "shop-card"), about = el("div", null, "shop-item"), name = el("span", title(w.name)), actions = el("div", null, "shop-actions");
      name.append(el("small", `you have ${w.have}`)); about.append(icon("coin"), name);
      const amount = el("input"); amount.type = "text"; amount.inputMode = "numeric"; amount.enterKeyHint = "done"; amount.placeholder = "0"; amount.value = amounts.get(w.id) ?? "";
      amount.setAttribute("aria-label", `How many ${w.name}`); amount.dataset.focus = `${w.id}:amount`;
      const offer = () => { const n = Math.min(w.have, Number(amounts.get(w.id) || 0)); if (n > 0 && !gate.blocked()) { amounts.delete(w.id); amount.value = ""; execute(`trade offer ${n} ${w.name}`, `Offer ${n} ${w.name}`, { pay: [w.id, n] }); } };
      amount.addEventListener("input", () => { amount.value = amount.value.replace(/\D/g, ""); if (Number(amount.value) > w.have) amount.value = String(w.have); amounts.set(w.id, amount.value); });
      amount.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); offer(); amount.blur(); } });
      const b = button("Offer", offer); b.setAttribute("aria-label", `Offer ${w.name}`); b.dataset.focus = `${w.id}:Offer`; buttons.push(b);
      actions.append(amount, b); card.append(about, actions); body.append(card);
    }
    const rows = new Map();
    for (const i of pack) {
      if (only !== "all" && i.kind !== only || !i.name.toLowerCase().includes(wanted)) continue;
      const k = i.equipped ? i.id : `${i.stack.key}|${i.stack.note}`; rows.set(k, [...(rows.get(k) ?? []), i]);
    }
    let last = "";
    for (const [id, copies] of rows) {
      const item = copies[0], n = total(copies, i => i.count);
      if (item.kind !== last) { last = item.kind; group(last, view.kinds.find(k => k.id === last)?.icon); }
      const card = el("article", null, "shop-card");
      const about = button("", () => info.open(item, `inspect #${item.id}`, about), "shop-item");
      about.setAttribute("aria-label", `Inspect ${item.name}${item.handling ? `. ${item.handling.description}` : ""}${item.vs ? `. ${item.vs.line}` : ""}`); about.dataset.focus = `${id}:Inspect`; buttons.push(about);
      const name = el("span", listName(item.stack.name)); if (n > 1) name.append(" ", el("b", `×${n}`));
      const note = [item.equipped ? "equipped" : "", sparing(item.stack.note)].filter(Boolean).join(" · "); if (note || item.vs || item.handling || item.type || item.grade || item.mods) { const small = el("small"); small.append(...itemTags(item)); if (note) small.append(el("span", note)); if (item.handling) small.append(handlingBadge(item.handling)); if (item.vs) small.append(mark(item.vs)); name.append(small); }
      about.append(icon(item.icon), name);
      const actions = el("div", null, "shop-actions"), b = button("Offer", () => execute(`trade offer #${item.id}`, `Offer ${item.name}`, { offer: item.id }));
      b.setAttribute("aria-label", `Offer ${item.name}`); b.dataset.focus = `${id}:Offer`; buttons.push(b); actions.append(b);
      card.append(about, actions); body.append(card);
    }
    if (!purse.length && !rows.size) body.append(el("p", view.pack.length ? "No matching items." : "You have nothing else to offer.", "item-note"));
    controls(); body.scrollTop = scroll;
    if (focus) { const n = [...body.querySelectorAll("[data-focus]")].find(n => n.dataset.focus === focus); n?.focus({ preventScroll: true }); if (caret) n?.setSelectionRange(n.value.length, n.value.length); }
  }
  query.addEventListener("input", () => { if (query.value) kind = "all"; render(); });
  /** The table with your own presses on it. */
  function refresh(draw) {
    view = guesses.view; root.hidden = !view; root.classList.toggle("swap", !!view);
    if (!view) { key = ""; info.reset(); next = undefined; return; }
    const now = JSON.stringify(view); if (now === key) { controls(); return; }
    key = now; draw();
  }
  const redraw = betweenPresses(root, render);
  return {
    /** `did` is the number of the last command of ours the server had dealt with. */
    update(v, did) {
      gate.update(); const before = v && base?.id === v.id ? base : undefined; base = v; guesses.update(v, did);
      if (!v || !before) { info.reset(); telling = false; next = undefined; fresh.clear(); settled = 0; }
      if (v && !before) { query.value = ""; kind = "all"; amounts.clear(); tell(""); body.scrollTop = 0; tools.classList.remove("open"); finder.setAttribute("aria-expanded", "false"); }
      if (before && JSON.stringify([before.theirs, before.theirMoney]) !== JSON.stringify([v.theirs, v.theirMoney])) {
        fresh.clear();
        for (const i of added(before.theirs, v.theirs)) fresh.add(i.id);
        for (const m of added(before.theirMoney.map(m => ({ id: m.text })), v.theirMoney.map(m => ({ id: m.text })))) fresh.add(m.id);
        settled = Date.now() + SETTLE_MS; clearTimeout(settleTimer); settleTimer = setTimeout(controls, SETTLE_MS + 20);
      }
      if (v) heading.textContent = `Trading with ${v.with}`;
      refresh(redraw);
      if (guesses.waiting) return;
      telling = false;
      if (next) { const { cmd, label } = next; next = undefined; send(cmd, label); }
    },
    /** Item details stay in their modal. At the table, only what didn't go as drawn needs saying. */
    reply(text, card) {
      if (!next && info.reply(text, card)) return;
      if (telling && !/^You (?:accept|offer|put|take back|take your|call off)\b|^Equipped items\b/.test(text)) tell(text);
    },
    pending() {}, // nothing sent from elsewhere holds the table up
    connection(v) { info.connection(v); gate.connection(v); if (!v) { guesses.clear(); next = undefined; if (base) refresh(render); } controls(); },
    destroy() { info.reset(); clearTimeout(noteTimer); clearTimeout(settleTimer); clearTimeout(giveUp); },
  };
}
