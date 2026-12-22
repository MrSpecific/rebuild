/** Buttons send normal commands. Stable server IDs, not display names, identify items. */
export class PanelGate {
  constructor() { this.connected = false; this.fresh = false; this.busy = false; }
  connection(value) { if (!value || value !== this.connected) this.fresh = false; this.connected = value; }
  update() { this.fresh = true; this.busy = false; }
  pending() { this.busy = true; }
  blocked() { return !this.connected || !this.fresh || this.busy; }
  run(send, cmd, label) { if (this.blocked()) return false; this.busy = true; if (send(cmd, label) === false) { this.busy = false; return false; } return true; }
}
export function inventoryMatches(item, filter, query) {
  const selected = filter === "all" || filter === "equipped" && !!item.slot || filter === "loose" && !item.slot && item.location.name === "Loose items" || item.location.id === filter;
  return selected && `${item.name} ${item.slot || ""} ${item.location.name} ${item.tags.join(" ")}`.toLowerCase().includes(query.trim().toLowerCase());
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
const search = label => { const n = el("input"); n.type = "search"; n.placeholder = label; n.setAttribute("aria-label", label); return n; };

export function mountInventory(root, send) {
  const gate = new PanelGate(); let view, key = "", buttons = [];
  const head = el("div", null, "invhead"), tools = el("div", null, "item-tools"), query = search("Find an item"), filter = el("select");
  filter.setAttribute("aria-label", "Inventory location");
  const bulk = button("Stow loose items", () => execute("stow all", "Stow loose items"));
  const shop = button("Shop", () => view?.shop && execute(view.shop.cmd, `Shop with ${view.shop.name}`));
  const list = el("div", null, "inventory-list"), notice = el("p", "", "item-note"); notice.setAttribute("role", "status");
  tools.append(query, filter); root.replaceChildren(head, tools, bulk, shop, notice, list);
  function controls() { for (const b of buttons) b.disabled = gate.blocked(); bulk.disabled = gate.blocked(); shop.disabled = gate.blocked(); }
  function execute(cmd, label) { gate.run(send, cmd, label); controls(); }
  function render() {
    const open = new Set([...list.querySelectorAll("details[open]")].map(d => d.dataset.id));
    const scroll = root.scrollTop, focus = document.activeElement?.dataset?.focus;
    list.replaceChildren(); buttons = [];
    if (!view) return;
    const items = view.items.filter(i => inventoryMatches(i, filter.value, query.value));
    notice.textContent = items.length ? "" : view.items.length ? "No matching items." : "Your pack is empty.";
    const groups = new Map();
    for (const item of items) { const group = item.slot ? "equipped" : item.location.id; if (!groups.has(group)) groups.set(group, []); groups.get(group).push(item); }
    for (const [group, members] of groups) {
      list.append(el("h4", group === "equipped" ? "Equipped" : members[0].location.name, "inventory-group"));
      for (const item of members) {
        const card = el("article", null, "inventory-card"), details = el("details", null, "invitem"), summary = el("summary");
        details.dataset.id = item.id; details.open = open.has(item.id);
        summary.append(el("span", `${item.count > 1 ? `${item.count} × ` : ""}${item.name}`, "invname"));
        if (item.slot) summary.append(el("span", item.slot, "invtag"));
        details.append(summary);
        if (item.storage) card.append(el("p", `Storage ${item.storage.used}/${item.storage.capacity} weight`, "item-note"));
        details.append(el("p", [item.wear, `${item.weight} weight`, ...item.tags].filter(Boolean).join(" · "), "invinfo"));
        const primary = el("div", null, "invacts"), more = el("div", null, "invacts");
        for (const a of item.actions) {
          const b = button(a.label, () => execute(a.cmd, `${a.label} ${item.name}`)); b.title = a.cmd; b.dataset.focus = `${item.id}:${a.label}`;
          buttons.push(b);
          (/^(Eat|Drink|Wear|Wield|Take off|Put away|Stow|Retrieve|Open bag)$/.test(a.label) ? primary : more).append(b);
        }
        if (item.destinations.length) {
          const move = el("select"); move.setAttribute("aria-label", `Move ${item.name} to a bag`); move.dataset.focus = `${item.id}:move`;
          move.append(option("Move to…", "")); for (const d of item.destinations) move.append(option(d.label, d.cmd));
          move.addEventListener("change", () => { if (move.value) execute(move.value, `Move ${item.name}`); move.value = ""; });
          buttons.push(move); more.append(move);
        }
        details.append(more); card.prepend(details); card.append(primary); list.append(card);
      }
    }
    controls(); root.scrollTop = scroll;
    if (focus) [...list.querySelectorAll("[data-focus]")].find(n => n.dataset.focus === focus)?.focus({ preventScroll: true });
  }
  query.addEventListener("input", render); filter.addEventListener("change", render);
  return {
    update(p) {
      gate.update(); view = p;
      if (!p) { list.replaceChildren(); controls(); return; }
      head.textContent = `${p.money.map(m => m.text).join(" · ")} · ${p.weight}/${p.capacity} weight`;
      bulk.hidden = !p.items.some(i => i.actions.some(a => a.label === "Stow")); shop.hidden = !p.shop;
      const next = JSON.stringify(p.items);
      if (next !== key) {
        key = next; const selected = filter.value; filter.replaceChildren(option("Everything", "all"), option("Equipped", "equipped"), option("Loose items", "loose"));
        for (const i of p.items.filter(i => i.storage)) filter.append(option(i.name, i.id));
        filter.value = [...filter.options].some(o => o.value === selected) ? selected : "all"; render();
      } else controls();
      tools.hidden = p.items.length <= 8 && !query.value && filter.value === "all"; // nothing to sift through yet
    },
    pending() { gate.pending(); controls(); }, connection(v) { gate.connection(v); controls(); },
  };
}

export function mountShop(root, send) {
  const gate = new PanelGate(); let view, key = "", tab = "buy", buttons = [], payment = "", payout = "";
  const head = el("header"), title = el("b"), close = button("Close", () => execute("trade close", "Close shop")); head.append(title, close);
  const tools = el("div", null, "shop-tools"), tabs = el("div", null, "shop-tabs"), query = search("Find shop items");
  const tabButtons = ["buy", "sell", "cart"].map(value => { const b = button(value[0].toUpperCase() + value.slice(1), () => { tab = value; render(); }); tabs.append(b); return b; });
  const kind = el("select"); kind.setAttribute("aria-label", "Kind of goods");
  const find = el("div", null, "shop-find"); find.append(query, kind); tools.append(tabs, find);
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
    kind.hidden = tab !== "buy" || kind.options.length < 3;
    const matches = i => (tab !== "buy" || !kind.value || i.kind === kind.value) && i.name.toLowerCase().includes(query.value.trim().toLowerCase());
    const rows = [...(tab !== "sell" ? view.stock.filter(i => matches(i) && (tab !== "cart" || i.inCart)).map(i => ({ ...i, buying: true })) : []),
      ...(tab !== "buy" ? view.yours.filter(i => matches(i) && (tab !== "cart" || i.inCart)).map(i => ({ ...i, buying: false })) : [])];
    if (!rows.length) body.append(el("p", tab === "cart" ? "Your cart is empty." : "No matching items.", "item-note"));
    for (const item of rows) {
      const card = el("article", null, "shop-card" + (item.inCart ? " selected" : ""));
      card.append(el("strong", item.name), el("p", item.buying ? item.price : `${item.offer} per item`, "shop-price"));
      card.append(el("p", item.buying ? `${item.left} in stock${item.inCart ? ` · ${item.inCart} in cart` : ""}` : `${item.equipped ? "Equipped · " : ""}${item.count} owned${item.inCart ? " · Selling one" : ""}`, "item-note"));
      const actions = el("div", null, "shop-actions");
      const add = (label, cmd, disabled = false) => { const b = button(label, () => execute(cmd, `${label}: ${item.name}`)); b.dataset.unavailable = String(disabled); b.dataset.focus = `${item.id}:${label}`; buttons.push(b); actions.append(b); };
      if (item.buying) { add(item.inCart ? "Add one" : "Add", `trade buy #${item.id}`, item.inCart >= item.left); if (item.inCart) add("Remove", `trade remove #${item.id}`); }
      else add(item.inCart ? "Keep" : "Sell one", `trade ${item.inCart ? "remove" : "sell"} #${item.id}`);
      add("Inspect", `inspect ${item.buying ? item.name : `#${item.id}`}`);
      card.append(actions); body.append(card);
    }
    controls(); body.scrollTop = scroll;
    if (focus) [...body.querySelectorAll("[data-focus]")].find(n => n.dataset.focus === focus)?.focus({ preventScroll: true });
  }
  query.addEventListener("input", render); kind.addEventListener("change", render); pay.addEventListener("change", () => { payment = pay.value; controls(); }); receive.addEventListener("change", () => { payout = receive.value; controls(); });
  return {
    update(v) {
      gate.update(); const changedTrader = view?.npc !== v?.npc; view = v; root.hidden = !v;
      if (!v) { key = ""; return; }
      if (changedTrader) {
        payment = payout = ""; tab = "buy"; query.value = "";
        kind.replaceChildren(option("Everything", ""), ...[...new Set(v.stock.map(i => i.kind).filter(Boolean))].sort().map(k => option(k[0].toUpperCase() + k.slice(1), k)));
      }
      title.textContent = `Shop · ${v.with}`; wallet.textContent = `You have ${v.wallet}`;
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
