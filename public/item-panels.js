/** Buttons send normal commands. Stable server IDs, not display names, identify items. */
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
  return selected && `${item.name} ${item.slot || ""} ${item.location.name} ${item.kind || ""} ${item.tags.join(" ")}`.toLowerCase().includes(query.trim().toLowerCase());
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
    if (!parts.has(key)) parts.set(key, { ...item, count: 0, weight: 0 });
    const part = parts.get(key); part.count += item.count; part.weight += item.weight;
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
/** What you'd sell, with copies that fetch the same price on one row. */
export function stackSales(yours) {
  const rows = new Map();
  for (const item of yours) {
    const key = JSON.stringify([item.stack, item.offer, item.equipped]), row = rows.get(key);
    if (row) { row.copies.push(item); row.count += item.count; row.inCart += Number(item.inCart); }
    else rows.set(key, { ...item, copies: [item], inCart: Number(item.inCart) });
  }
  return [...rows.values()];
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

/** What sits on the row itself: the one thing it's for, and getting it in or out of a bag. */
export function mainActions(actions) {
  const own = actions.find(a => !/^(Inspect|Drop|Value|Look inside|Refill|Stow|Retrieve|Open bag|Sharpen|Clean|Wax)$/.test(a.label));
  return actions.filter(a => a === own || /^(Stow|Retrieve|Open bag)$/.test(a.label));
}

export function mountInventory(root, send) {
  const gate = new PanelGate(); let view, key = "", buttons = [], kind = "all";
  const head = el("div", null, "invhead"), tools = el("div", null, "item-tools"), query = search("Find an item"), order = el("select");
  order.setAttribute("aria-label", "Order of items"); order.append(option("By kind", "kind"), option("By place", "place"), option("By name", "name"), option("Heaviest first", "weight"));
  const kinds = kindPicker("Kinds of item", id => { kind = kind === id ? "all" : id; render(); });
  const bulk = button("Stow loose items", () => execute("stow all", "Stow loose items"));
  const shop = button("Shop", () => view?.shop && execute(view.shop.cmd, `Shop with ${view.shop.name}`));
  const list = el("div", null, "inventory-list"), notice = el("p", "", "item-note"); notice.setAttribute("role", "status");
  tools.append(query, order); const errands = el("div", null, "inv-errands"); errands.append(bulk, shop);
  root.replaceChildren(head, errands, kinds.root, tools, notice, list);
  function controls() { for (const b of buttons) b.disabled = gate.blocked(); bulk.disabled = gate.blocked(); shop.disabled = gate.blocked(); }
  function execute(cmd, label) { gate.run(send, cmd, label); controls(); }
  function render() {
    const open = new Set([...list.querySelectorAll("details[open]")].map(d => d.dataset.id));
    const scroll = root.scrollTop, focus = document.activeElement?.dataset?.focus;
    list.replaceChildren(); buttons = [];
    if (!view) return;
    const worn = view.items.filter(i => i.slot).length;
    if (kind !== "all" && !(kind === "equipped" ? worn : view.kinds.some(k => k.id === kind))) kind = "all"; // the last of them is gone
    kinds.show([{ id: "all", icon: "pack", count: view.items.length }, ...(worn ? [{ id: "equipped", icon: "person", count: worn }] : []), ...view.kinds], kind);
    const items = stackCopies(view.items.filter(i => inventoryMatches(i, "all", query.value, kind)), order.value === "place" ? i => i.location.id : undefined);
    notice.textContent = items.length ? "" : view.items.length ? "No matching items." : "Your pack is empty.";
    const groups = [], places = new Map();
    if (order.value === "place") {
      for (const item of items) { const at = item.slot ? "equipped" : item.location.name; places.set(at, [...(places.get(at) ?? []), item]); }
      for (const [at, members] of places) groups.push([at, members, at === "equipped" ? "person" : at === "Loose items" ? "pack" : "bag"]);
    } else if (kind !== "all" || order.value !== "kind") groups.push(["", items]);
    else {
      groups.push(["equipped", items.filter(i => i.slot), "person"]);
      for (const k of view.kinds) groups.push([k.id, items.filter(i => !i.slot && i.kind === k.id), k.icon]);
    }
    if (order.value === "name") items.sort((a, b) => a.name.replace(/^(a|an|the|some) /, "").localeCompare(b.name.replace(/^(a|an|the|some) /, "")));
    if (order.value === "weight") items.sort((a, b) => b.weight - a.weight);
    for (const [group, members, art] of groups) {
      if (!members.length) continue;
      if (group) list.append(kindHeading(group, art));
      for (const item of members) {
        const card = el("article", null, "inventory-card"), details = el("details", null, "invitem"), summary = el("summary");
        const rowId = item.slot ? item.id : item.stack.key; // stays the same row when the front copy is used up
        details.dataset.id = rowId; details.open = open.has(rowId);
        const name = el("span", item.count > 1 ? `${item.count} × ${item.name.replace(/^(a|an|the|some) /, "")}` : item.name, "invname");
        summary.append(icon(item.icon), name);
        if (item.slot) summary.append(el("span", item.slot, "invtag"));
        const at = item.slot || order.value === "place" ? "" : whereabouts(item);
        if (at) { const where = el("span", null, "invwhere"); where.append(icon("bag"), at); name.append(where); }
        if (item.storage) { const room = el("span", `${item.storage.used}/${item.storage.capacity}`, "invroom"); room.title = "Weight stored"; summary.append(room); }
        details.append(summary);
        const primary = el("div", null, "invacts"), main = mainActions(item.actions), parts = stackParts(item);
        const act = (from, a, id) => {
          const b = button(a.label, () => execute(a.cmd, `${a.label} ${from.name}`)); b.title = a.cmd; b.dataset.focus = `${id}:${a.label}`;
          buttons.push(b); return b;
        };
        // The row's own buttons use the copy at the front of the stack.
        for (const a of main) primary.append(act(item, a, rowId));
        if (parts.length > 1) card.classList.add("split"); // opened up, each part has its own buttons
        for (const part of parts) {
          const about = parts.length > 1
            ? [`${part.count} ${part.location.name === "Loose items" ? "loose" : `in ${part.location.name}`}`, part.stack.note]
            : [...new Set([item.copies.length > 1 ? part.stack.note : item.wear, `${Math.round(item.weight * 100) / 100} weight`, ...item.tags])];
          const more = el("div", null, "invacts");
          for (const a of part.actions) if (parts.length > 1 || !main.includes(a)) more.append(act(part, a, part.id));
          if (part.destinations.length) {
            const move = el("select"); move.setAttribute("aria-label", `Move ${part.name} to a bag`); move.dataset.focus = `${part.id}:move`;
            move.append(option("Move to…", "")); for (const d of part.destinations) move.append(option(d.label, d.cmd));
            move.addEventListener("change", () => { if (move.value) execute(move.value, `Move ${part.name}`); move.value = ""; });
            buttons.push(move); more.append(move);
          }
          details.append(el("p", about.filter(Boolean).join(" · "), "invinfo"), more);
        }
        card.prepend(details); card.append(primary); list.append(card);
      }
    }
    controls(); root.scrollTop = scroll;
    if (focus) [...list.querySelectorAll("[data-focus]")].find(n => n.dataset.focus === focus)?.focus({ preventScroll: true });
  }
  query.addEventListener("input", render); order.addEventListener("change", render);
  return {
    update(p) {
      gate.update(); view = p;
      if (!p) { list.replaceChildren(); controls(); return; }
      head.textContent = `${p.money.map(m => m.text).join(" · ")} · ${p.weight}/${p.capacity} weight`;
      bulk.hidden = !p.items.some(i => i.actions.some(a => a.label === "Stow")); shop.hidden = !p.shop;
      const next = JSON.stringify(p.items);
      if (next !== key) {
        key = next; render();
      } else controls();
      tools.hidden = p.items.length <= 10 && !query.value && order.value === "kind"; // nothing to sift through yet
    },
    pending() { gate.pending(); controls(); }, connection(v) { gate.connection(v); controls(); },
  };
}

export function mountShop(root, send) {
  const gate = new PanelGate(); let view, key = "", tab = "buy", buttons = [], kind = "all", payment = "", payout = "";
  const head = el("header"), heading = el("b"), close = button("Close", () => execute("trade close", "Close shop")); head.append(heading, close);
  const tools = el("div", null, "shop-tools"), tabs = el("div", null, "shop-tabs"), query = search("Find shop items");
  const tabButtons = ["buy", "sell", "cart"].map(value => { const b = button(title(value), () => { tab = value; render(); }); tabs.append(b); return b; });
  const kinds = kindPicker("Kinds of goods", id => { kind = kind === id ? "all" : id; body.scrollTop = 0; render(); });
  const find = el("div", null, "shop-find"); find.append(query); tools.append(tabs, find, kinds.root);
  const body = el("div", null, "tw-body"), foot = el("footer"), wallet = el("p", "", "item-note"), totals = el("p", "", "item-note");
  const payLabel = el("label", "Pay with"), pay = el("select"), receiveLabel = el("label", "Receive in"), receive = el("select");
  payLabel.append(pay); receiveLabel.append(receive);
  const confirm = button("Confirm cart", () => { const cmd = checkoutCommand(view, payment, payout); if (cmd) execute(cmd, "Confirm shop cart"); }, "go");
  const clear = button("Clear cart", () => execute("trade clear", "Clear shop cart"));
  foot.append(wallet, payLabel, receiveLabel, totals, confirm, clear); root.replaceChildren(head, tools, body, foot);
  function execute(cmd, label) { gate.run(send, cmd, label); controls(); }
  function controls() {
    for (const b of buttons) b.disabled = gate.blocked() || b.dataset.unavailable === "true";
    close.disabled = gate.blocked(); clear.disabled = gate.blocked() || !view || !view.buyCount && !view.sellCount;
    confirm.disabled = gate.blocked() || !checkoutCommand(view, payment, payout);
    const buy = view?.money.find(m => m.id === payment), sale = view?.money.find(m => m.id === payout);
    totals.textContent = [view?.buyCount ? payment === "auto" ? "Payment may combine currencies." : buy ? `Estimated cost: ${buy.buy}.` : "Choose how to pay." : "", view?.sellCount ? sale ? `Estimated proceeds: ${sale.sell}.` : "Choose how to receive payment." : ""].filter(Boolean).join(" ");
  }
  function render() {
    const scroll = body.scrollTop, focus = document.activeElement?.dataset?.focus; body.replaceChildren(); buttons = [];
    if (!view) return;
    tabButtons.forEach((b, i) => { b.setAttribute("aria-pressed", String(["buy", "sell", "cart"][i] === tab)); b.textContent = i === 2 ? `Cart (${view.buyCount + view.sellCount})` : i === 0 ? "Buy" : "Sell"; });
    const offered = tab === "buy" ? view.stock : tab === "sell" ? view.yours : [];
    const present = view.kinds.map(k => ({ ...k, count: offered.filter(i => i.kind === k.id).length })).filter(k => k.count);
    const only = present.some(k => k.id === kind) ? kind : "all"; // this side of the counter may have none
    kinds.show([{ id: "all", icon: "box", count: offered.length }, ...present], only);
    const matches = i => (only === "all" || i.kind === only) && i.name.toLowerCase().includes(query.value.trim().toLowerCase());
    const rows = [...(tab !== "sell" ? view.stock.filter(i => matches(i) && (tab !== "cart" || i.inCart)).map(i => ({ ...i, buying: true })) : []),
      ...(tab !== "buy" ? stackSales(view.yours).filter(i => matches(i) && (tab !== "cart" || i.inCart)).map(i => ({ ...i, buying: false })) : [])];
    if (!rows.length) body.append(el("p", tab === "cart" ? "Your cart is empty." : "No matching items.", "item-note"));
    const rank = i => view.kinds.findIndex(k => k.id === i.kind);
    if (tab !== "cart") rows.sort((a, b) => rank(a) - rank(b));
    let last = "";
    for (const item of rows) {
      if (tab !== "cart" && only === "all" && present.length > 1 && item.kind !== last) { last = item.kind; body.append(kindHeading(last, view.kinds[rank(item)]?.icon)); }
      const card = el("article", null, "shop-card" + (item.inCart ? " selected" : ""));
      const name = el("strong"); name.append(icon(item.icon), item.name);
      card.append(name, el("p", item.buying ? item.price : `${item.offer} per item`, "shop-price"));
      card.append(el("p", item.buying ? `${item.left} in stock${item.inCart ? ` · ${item.inCart} in cart` : ""}` : `${item.equipped ? "Equipped · " : ""}${item.count} owned${item.inCart ? ` · Selling ${item.inCart}` : ""}`, "item-note"));
      const actions = el("div", null, "shop-actions");
      const add = (label, cmd, disabled = false) => { const b = button(label, () => execute(cmd, `${label}: ${item.name}`)); b.dataset.unavailable = String(disabled); b.dataset.focus = `${item.id}:${label}`; buttons.push(b); actions.append(b); };
      if (item.buying) { add(item.inCart ? "Add one" : "Add", `trade buy #${item.id}`, item.inCart >= item.left); if (item.inCart) add("Remove", `trade remove #${item.id}`); }
      else {
        const next = item.copies.find(i => !i.inCart), back = item.copies.findLast(i => i.inCart);
        if (next) add(item.inCart ? "Sell another" : "Sell one", `trade sell #${next.id}`);
        if (back) add("Keep", `trade remove #${back.id}`);
      }
      add("Inspect", `inspect ${item.buying ? item.name : `#${item.id}`}`);
      card.append(actions); body.append(card);
    }
    controls(); body.scrollTop = scroll;
    if (focus) [...body.querySelectorAll("[data-focus]")].find(n => n.dataset.focus === focus)?.focus({ preventScroll: true });
  }
  query.addEventListener("input", render); pay.addEventListener("change", () => { payment = pay.value; controls(); }); receive.addEventListener("change", () => { payout = receive.value; controls(); });
  return {
    update(v) {
      gate.update(); const changedTrader = view?.npc !== v?.npc; view = v; root.hidden = !v;
      if (!v) { key = ""; return; }
      if (changedTrader) {
        payment = payout = ""; tab = "buy"; query.value = ""; kind = "all";
      }
      heading.textContent = `Shop · ${v.with}`; wallet.textContent = `You have ${v.wallet}`;
      if (v.money.length === 1) payment = payout = v.money[0].id;
      if (payment !== "auto" && !v.money.some(m => m.id === payment)) payment = "";
      if (!v.money.some(m => m.id === payout)) payout = "";
      pay.replaceChildren(option("Choose payment…", ""), ...v.money.map(m => option(`${m.name} (${m.have})`, m.id)), option("Automatic / mixed", "auto")); pay.value = payment;
      receive.replaceChildren(option("Choose currency…", ""), ...v.money.map(m => option(m.name, m.id))); receive.value = payout;
      payLabel.hidden = !v.buyCount; receiveLabel.hidden = !v.sellCount;
      const next = JSON.stringify(v); if (next !== key || changedTrader) { key = next; render(); } else controls();
    }, pending() { gate.pending(); controls(); }, connection(v) { gate.connection(v); controls(); },
  };
}
