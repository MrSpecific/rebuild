/** Buttons send normal commands. Stable server IDs, not display names, identify items. */
import { ShopQuantities, stackSales } from "./shop-quantities.js";
import { reducedPayout, tradeBalance } from "./trade-balance.js";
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

/** What sits on the row itself: the one thing it's for, and getting it in or out of a bag. */
export function mainActions(actions) {
  const own = actions.find(a => !/^(Inspect|Drop|Value|Look inside|Refill|Stow|Retrieve|Open bag|Sharpen|Clean|Wax)$/.test(a.label));
  return actions.filter(a => a === own || /^(Stow|Retrieve|Open bag)$/.test(a.label));
}

export function mountInventory(root, send) {
  const gate = new PanelGate(); let view, key = "", buttons = [], kind = "all";
  const small = window.matchMedia("(max-width: 800px), (max-width: 950px) and (max-height: 500px)");
  const head = el("div", null, "invhead"), tools = el("div", null, "item-tools"), query = search("Find an item"), order = el("select");
  order.setAttribute("aria-label", "Order of items"); order.append(option("By kind", "kind"), option("By place", "place"), option("By name", "name"), option("Heaviest first", "weight"));
  const kinds = kindPicker("Kinds of item", id => { kind = kind === id ? "all" : id; render(); });
  const summary = el("span", null, "invsum"), finder = button("", () => { // on a phone, finding and sorting wait behind this
    const open = tools.classList.toggle("open"); finder.setAttribute("aria-expanded", String(open));
    if (open) query.focus(); else if (query.value || order.value !== "kind") { query.value = ""; order.value = "kind"; render(); }
  }, "invfind");
  finder.append(icon("search")); finder.setAttribute("aria-label", "Find and sort"); finder.setAttribute("aria-expanded", "false");
  const bulk = button("Stow loose items", () => execute("stow all", "Stow loose items"));
  const shop = button("Shop", () => view?.shop && execute(view.shop.cmd, `Shop with ${view.shop.name}`));
  const list = el("div", null, "inventory-list"), notice = el("p", "", "item-note"); notice.setAttribute("role", "status");
  tools.append(query, order, bulk); head.append(summary, shop, finder);
  root.replaceChildren(head, tools, kinds.root, notice, list);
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
        const card = el("article", null, "inventory-card"), details = el("details", null, "invitem"), line = el("summary");
        const rowId = item.slot ? item.id : item.stack.key; // stays the same row when the front copy is used up
        details.dataset.id = rowId; details.open = open.has(rowId);
        const main = mainActions(item.actions), parts = stackParts(item), bagged = !item.slot && order.value !== "place" ? whereabouts(item) : "";
        const name = el("span", null, "invname"), note = parts.length > 1 ? "" : item.stack.note.replace(/^full; /, "");
        name.append(listName(item.storage ? item.name : item.stack.name));
        if (item.count > 1) name.append(" ", el("b", `×${item.count}`));
        // One quiet line under the name: where it's worn, what's in it, what's left of it, which bag.
        const under = el("small", null, "invunder");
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
        line.append(icon(item.icon), name); details.append(line);
        const primary = el("div", null, "invacts quick-acts");
        const act = (from, a, id) => {
          const b = button(a.label, () => execute(a.cmd, `${a.label} ${from.name}`)); b.dataset.focus = `${id}:${a.label}`;
          buttons.push(b); return b;
        };
        // The row's own buttons use the copy at the front of the stack; opened up, they join the rest below.
        for (const a of main) { const b = act(item, a, rowId); if (main.length > 1 && /^(Stow|Retrieve|Open bag)$/.test(a.label)) b.classList.add("spare"); primary.append(b); }
        for (const part of parts) {
          const about = parts.length > 1
            ? [`${part.count} ${part.location.name === "Loose items" ? "loose" : `in ${part.location.name}`}`, part.stack.note]
            : rowFacts(item, note);
          const more = el("div", null, "invacts"), own = mainActions(part.actions);
          for (const a of [...own, ...part.actions.filter(a => !own.includes(a))]) more.append(act(part, a, part.id));
          // With a single bag to go to, Stow says it all.
          if (part.destinations.length > 1 || part.destinations.length && !part.actions.some(a => a.label === "Stow")) {
            const move = el("select"); move.setAttribute("aria-label", `Move ${part.name} to a bag`); move.dataset.focus = `${part.id}:move`;
            move.append(option("Move to…", "")); for (const d of part.destinations) move.append(option(listName(d.label), d.cmd));
            move.addEventListener("change", () => { if (move.value) execute(move.value, `Move ${part.name}`); move.value = ""; });
            buttons.push(move); more.append(move);
          }
          if (part.vs && (part === parts[0] || part.vs.line !== parts[0].vs?.line)) details.append(el("p", part.vs.line, `invinfo vs-line ${part.vs.verdict}`));
          details.append(el("p", about.filter(Boolean).join(" · "), "invinfo"), more);
        }
        // On a phone one row is open at a time, and all of it is in view.
        line.addEventListener("click", () => {
          if (!small.matches || details.open) return;
          for (const d of list.querySelectorAll("details[open]")) d.open = false;
          requestAnimationFrame(() => card.scrollIntoView({ block: "nearest" }));
        });
        card.prepend(details); card.append(primary); list.append(card);
      }
    }
    controls(); root.scrollTop = scroll;
    if (focus) [...list.querySelectorAll("[data-focus]")].find(n => n.dataset.focus === focus)?.focus({ preventScroll: true });
  }
  query.addEventListener("input", () => { if (query.value) kind = "all"; render(); }); order.addEventListener("change", render); // look everywhere for it
  return {
    update(p) {
      gate.update(); view = p;
      if (!p) { list.replaceChildren(); controls(); return; }
      summary.textContent = `${p.money.map(m => m.text).join(" · ")} · ${p.weight}/${p.capacity} weight`;
      summary.title = p.burden || "Comfortable carrying capacity";
      summary.classList.toggle("t-warn", !!p.burden);
      bulk.hidden = !p.items.some(i => i.actions.some(a => a.label === "Stow")); shop.hidden = !p.shop;
      const next = JSON.stringify(p.items);
      if (next !== key) {
        key = next; render();
      } else controls();
      const few = p.items.length <= 10 && !query.value && order.value === "kind"; // nothing to sift through yet
      query.hidden = order.hidden = few; tools.hidden = few && bulk.hidden; finder.hidden = tools.hidden;
    },
    pending() { gate.pending(); controls(); }, connection(v) { gate.connection(v); controls(); },
  };
}

export function mountShop(root, send) {
  const gate = new PanelGate(); let view, key = "", tab = "buy", buttons = [], quantityControls = [], editingQuantity = false, kind = "all", payment = "", payout = "", previewCurrency = "", telling = false, noteTimer;
  const quantities = new ShopQuantities({ send: (cmd, label) => gate.run(send, cmd, label), ready: () => !gate.blocked(),
    changed: () => editingQuantity ? controls() : render(), error: text => tell(text) });
  const head = el("header"), heading = el("b"), wallet = el("small", null, "shop-wallet"), titles = el("div", null, "shop-title");
  const close = button("", () => execute("trade close", "Close shop"), "shop-close"); close.append(icon("plus")); close.setAttribute("aria-label", "Close shop");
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
  const find = el("div", null, "shop-find"); find.append(query); tools.append(tabs, find, kinds.root);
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
  const confirm = button("Confirm", () => { const cmd = checkoutCommand(view, payment, payout); if (cmd) { telling = true; execute(cmd, "Confirm shop cart"); } }, "go");
  const acceptLess = button("Accept reduced payout", () => {
    const offer = reducedPayout(view, payment, payout), cmd = checkoutCommand(view, payment, payout);
    if (offer && cmd) { telling = true; execute(`${cmd} less ${offer.amount}`, offer.label); }
  });
  const concession = el("small");
  const negotiate = el("div", null, "shop-negotiation"), approach = el("select"), percent = el("select");
  approach.setAttribute("aria-label", "Negotiation approach"); percent.setAttribute("aria-label", "Requested discount");
  approach.append(option("Barter", "barter"), option("Persuade", "persuade"), option("Intimidate", "intimidate"));
  approach.value = "barter";
  percent.append(...[5, 10, 15, 20, 25, 30].map(n => option(`${n}% off`, String(n)))); percent.value = "10";
  const ask = button("Make offer", () => { telling = true; execute(`trade negotiate ${approach.value} ${percent.value}`, "Negotiate this cart"); });
  const terms = el("small");
  negotiate.append(approach, percent, ask, terms);
  const clear = button("Clear cart", () => execute("trade clear", "Clear shop cart")), finish = el("div", null, "shop-finish"); finish.append(clear, confirm);
  finish.append(acceptLess, concession);
  foot.append(balanceBox, bar, paying.box, getting.box, negotiate, finish); root.replaceChildren(head, tools, body, said, foot); said.hidden = true;
  function tell(text) {
    clearTimeout(noteTimer); said.textContent = text; said.hidden = !text;
    if (text) noteTimer = setTimeout(() => { said.hidden = true; }, 4000 + 40 * text.length);
  }
  function execute(cmd, label) { if (quantities.pending()) return; tell(""); gate.run(send, cmd, label); controls(); }
  function pay() {
    const m = view.money;
    if (payment === payout && m.some(x => x.id === payment)) previewCurrency = payment;
    if (!m.some(x => x.id === previewCurrency)) previewCurrency = m[0]?.id ?? "";
    const separate = payment === "auto" || payment && payout && payment !== payout;
    compare.replaceChildren(...(separate ? [option("Separate payments", "")] : []), ...m.map(x => option(`In ${x.name}`, x.id)));
    compare.value = separate ? "" : previewCurrency; compare.hidden = m.length < 2;
    paying.show([...m.map(x => [x.id, x.buy]), ...(m.length > 1 ? [["auto", "A mix"]] : [])], payment);
    getting.show(m.map(x => [x.id, x.sell]), payout);
  }
  function controls() {
    const pending = quantities.pending(), counts = quantities.counts();
    const canEdit = gate.connected && gate.fresh && (!gate.busy || !!quantities.flight);
    for (const b of buttons) b.disabled = gate.blocked() || pending || b.dataset.unavailable === "true";
    for (const { node, row, step } of quantityControls) node.disabled = !canEdit
      || step < 0 && quantities.value(row) <= 0 || step > 0 && quantities.value(row) >= quantities.limit(row);
    const invalid = quantityControls.some(({ node, step }) => !step && (!node.value || !node.validity.valid));
    const any = !!view && !!(counts.buy || counts.sell || pending);
    const quote = tradeBalance(view, payment, payout, pending, previewCurrency);
    balanceBox.hidden = !any || !quote;
    if (quote) {
      buyingValue.textContent = `Buying: ${quote.buying}`; offeringValue.textContent = `Offering: ${quote.offering}`;
      balanceValue.textContent = quote.balance; balanceDetail.textContent = quote.detail;
      balanceWarning.textContent = quote.warning; balanceWarning.hidden = !quote.warning;
      balanceBox.classList.toggle("short", !!quote.warning); balanceBox.setAttribute("aria-busy", String(pending));
    }
    close.disabled = gate.blocked() || pending; clear.disabled = gate.blocked() || pending || !any;
    confirm.disabled = gate.blocked() || pending || invalid || !checkoutCommand(view, payment, payout);
    confirm.textContent = pending ? "Updating…" : "Confirm";
    const reduction = pending ? undefined : reducedPayout(view, payment, payout);
    acceptLess.hidden = !reduction; concession.hidden = !reduction;
    if (reduction) { acceptLess.textContent = reduction.label; concession.textContent = reduction.detail; }
    acceptLess.disabled = gate.blocked() || pending || invalid || !reduction;
    negotiate.hidden = tab !== "cart" || !counts.buy;
    ask.disabled = gate.blocked() || pending || invalid || view?.negotiationReady === false;
    approach.disabled = percent.disabled = ask.disabled;
    terms.textContent = view?.discount ? `${view.discount}% off these purchases. Changing items ends the offer.`
      : view?.negotiationReady === false ? "They've considered your offer. You can try again in a game hour."
      : "Larger discounts are harder to win. Intimidation can hurt your relationship.";
    foot.hidden = !any; bar.hidden = tab === "cart"; finish.hidden = tab !== "cart";
    paying.box.hidden = pending || tab !== "cart" || !view?.buyCount; getting.box.hidden = pending || tab !== "cart" || !view?.sellCount;
    sum.textContent = [counts.buy ? `Buying ${counts.buy}` : "", counts.sell ? `${counts.buy ? "selling" : "Selling"} ${counts.sell}` : ""].filter(Boolean).join(", ") + (pending ? " · Updating…" : "");
    tabButtons[2].textContent = `Cart (${counts.buy + counts.sell})`;
  }
  function render() {
    const scroll = body.scrollTop, focused = document.activeElement, focus = focused?.dataset?.focus;
    const typed = focused?.classList.contains("shop-quantity") && (!focused.value || !focused.validity.valid) ? focused.value : undefined;
    body.replaceChildren(); buttons = []; quantityControls = [];
    if (!view) return;
    tabButtons.forEach((b, i) => { b.setAttribute("aria-pressed", String(["buy", "sell", "cart"][i] === tab)); b.textContent = i === 2 ? `Cart (${view.buyCount + view.sellCount})` : i === 0 ? "Buy" : "Sell"; });
    const offered = tab === "buy" ? view.stock : tab === "sell" ? view.yours : [];
    const present = view.kinds.map(k => ({ ...k, count: offered.filter(i => i.kind === k.id).length })).filter(k => k.count);
    const only = present.some(k => k.id === kind) ? kind : "all"; // this side of the counter may have none
    kinds.show([{ id: "all", icon: "box", count: offered.length }, ...present], only);
    const wanted = tab === "cart" ? "" : query.value.trim().toLowerCase();
    const matches = i => (only === "all" || i.kind === only) && i.name.toLowerCase().includes(wanted);
    const rows = quantities.rows().filter(i => (tab === "cart" || (tab === "buy") === i.buying)
      && matches(i) && (tab !== "cart" || quantities.value(i)));
    if (!rows.length) body.append(el("p", tab === "cart" ? "Your cart is empty." : "No matching items.", "item-note"));
    const rank = i => view.kinds.findIndex(k => k.id === i.kind);
    if (tab !== "cart") rows.sort((a, b) => rank(a) - rank(b));
    if (view.personal) body.append(el("p", tab === "sell"
      ? `They have ${view.purse} to trade with. Only items they could use are listed; their money and needs limit what they can buy.`
      : "These are belongings they can spare for you. Essentials, personal keepsakes and gear in use stay with them.", "item-note"));
    else if (tab === "sell" && view.purse) body.append(el("p", `They have ${view.purse} to spend, and pay best for ${view.wants}.`, "item-note"));
    let last = "";
    const group = (name, art) => { if (name !== last) { last = name; body.append(kindHeading(name, art)); } };
    for (const item of rows) {
      if (tab === "cart") group(item.buying ? "buying" : "selling", item.buying ? "bag" : "coin");
      else if (only === "all" && present.length > 1) group(item.kind, view.kinds[rank(item)]?.icon);
      const count = quantities.value(item);
      const card = el("article", null, "shop-card" + (count ? " selected" : ""));
      const about = button("", () => { telling = true; execute(`inspect #${item.buying && !view.personal ? "catalog:" : ""}${item.id}`, `Inspect ${item.name}`); }, "shop-item");
      about.setAttribute("aria-label", `Inspect ${item.name}${item.handling ? `. ${item.handling.description}` : ""}${item.vs ? `. ${item.vs.line}` : ""}`); about.dataset.focus = `${item.id}:Inspect`; buttons.push(about);
      const dear = !item.buying && item.tooMuch && item.inCart < item.count;
      const name = el("span", listName(item.name)), under = el("small");
      under.append(el("span", item.buying ? item.price : item.offer, "shop-price"), el("span", item.buying ? `${item.left} ${view.personal ? "to spare" : "left"}`
        : `${dear ? "more than they can spend" : item.equipped ? "equipped" : view.personal ? `could use up to ${item.count}` : `you have ${item.count}`}`));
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
  return {
    update(v) {
      const wasPending = quantities.pending();
      gate.update(); const changedTrader = view?.npc !== v?.npc; view = v; quantities.update(v); root.hidden = !v;
      if (!v) { key = ""; return; }
      if (changedTrader) {
        payment = payout = previewCurrency = ""; tab = "buy"; query.value = ""; kind = "all"; tell("");
        tools.classList.remove("open"); finder.setAttribute("aria-expanded", "false");
      }
      heading.textContent = `${v.personal ? "Trade" : "Shop"} · ${v.with}`; wallet.textContent = `You have ${v.wallet}`;
      if (v.money.length === 1) payment = payout = v.money[0].id;
      if (payment !== "auto" && !v.money.some(m => m.id === payment)) payment = "";
      if (!v.money.some(m => m.id === payout)) payout = "";
      if (tab === "cart" && !v.buyCount && !v.sellCount && !quantities.pending()) tab = "buy"; // all done, or cleared
      const next = JSON.stringify(v); if (next !== key || changedTrader || wasPending || quantities.pending()) { key = next; render(); } else controls();
    },
    /** The answer to 'inspect' or a checkout, which is written behind this window. */
    reply(text) { if (telling) { telling = false; tell(text); } },
    pending() { if (!quantities.sending) quantities.cancel(); gate.pending(); controls(); },
    connection(v) { if (!v) quantities.cancel(); gate.connection(v); controls(); },
    destroy() { quantities.cancel(); clearTimeout(noteTimer); },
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
  const gate = new PanelGate(); let view, key = "", buttons = [], kind = "all", telling = false, noteTimer, settled = 0, settleTimer;
  const amounts = new Map(), fresh = new Set();
  const head = el("header"), titles = el("div", null, "shop-title"), heading = el("b"); titles.append(heading);
  const close = button("", () => execute("trade cancel", "Call off the trade"), "shop-close"); close.append(icon("plus")); close.setAttribute("aria-label", "Call off the trade");
  const query = search("Find something"), finder = button("", () => {
    const open = tools.classList.toggle("open"); finder.setAttribute("aria-expanded", String(open));
    if (open) query.focus(); else if (query.value) { query.value = ""; render(); }
  }, "shop-search");
  finder.append(icon("search")); finder.setAttribute("aria-label", "Find something"); finder.setAttribute("aria-expanded", "false"); head.append(titles, finder, close);
  const deal = el("div", null, "deal"), mine = el("div"), theirs = el("div"); deal.append(mine, theirs);
  const kinds = kindPicker("Kinds of item", id => { kind = kind === id ? "all" : id; body.scrollTop = 0; render(); });
  const tools = el("div", null, "shop-tools"), find = el("div", null, "shop-find"); find.append(query); tools.append(find, kinds.root);
  const body = el("div", null, "tw-body"), said = button("", () => tell(""), "shop-said"), foot = el("footer"), bar = el("div", null, "shop-bar"), state = el("span");
  state.setAttribute("role", "status");
  const accept = button("Accept", () => { telling = true; execute("trade accept", "Accept the trade"); }, "go"); bar.append(state, accept); foot.append(bar);
  root.replaceChildren(head, deal, tools, body, said, foot); said.hidden = true;
  function tell(text) {
    clearTimeout(noteTimer); said.textContent = text; said.hidden = !text;
    if (text) noteTimer = setTimeout(() => { said.hidden = true; }, 4000 + 40 * text.length);
  }
  function execute(cmd, label) { tell(""); gate.run(send, cmd, label); controls(); }
  function controls() {
    for (const b of buttons) b.disabled = gate.blocked();
    close.disabled = gate.blocked();
    const any = !!view && !!(view.mine.length || view.theirs.length || view.myMoney.length || view.theirMoney.length);
    // Their side has only just changed: a tap meant for the old offer shouldn't take the new one.
    accept.disabled = gate.blocked() || !any || view.youAccepted || Date.now() < settled;
    accept.textContent = view?.youAccepted ? "Accepted" : "Accept";
    state.textContent = !any ? "" : view.youAccepted ? `Waiting for ${view.with}` : view.theyAccepted ? `${view.with} accepts` : "";
  }
  /** One side of the table. Your own things go back with a tap. */
  function side(box, label, things, money, agreed, own) {
    const title = el("h4", label); if (agreed) title.prepend(icon("check"));
    box.className = agreed ? "agreed" : ""; box.replaceChildren(title);
    const line = (art, name, note, cmd, isNew, says, vs, handling) => {
      const row = cmd ? button("", () => execute(cmd, says), "deal-thing") : el("div", null, "deal-thing");
      const text = el("span", name); if (note) text.append(el("small", note)); if (vs) { const small = el("small"); small.append(mark(vs)); text.append(small); }
      if (handling) { const small = el("small"); small.append(handlingBadge(handling)); text.append(small); }
      row.append(icon(art), text);
      if (cmd) { row.append(icon("plus", "off")); row.setAttribute("aria-label", `${says}${handling ? `. ${handling.description}` : ""}`); buttons.push(row); }
      if (isNew) row.classList.add("new");
      box.append(row);
    };
    for (const m of money) line("coin", m.text, "", own ? `trade remove ${m.name}` : "", !own && fresh.has(m.text), `Take back ${m.text}`);
    const rows = new Map();
    for (const i of things) { const k = `${i.stack.key}|${i.stack.note}`; rows.set(k, [...(rows.get(k) ?? []), i]); }
    for (const of of rows.values()) {
      const n = total(of, i => i.count), last = of.at(-1), name = listName(last.stack.name);
      line(last.icon, n > 1 ? `${name} ×${n}` : name, sparing(last.stack.note), own ? `trade remove #${last.id}` : "", !own && of.some(i => fresh.has(i.id)), `Take back ${last.name}`, own ? undefined : last.vs, last.handling);
    }
    if (!things.length && !money.length) box.append(el("p", "Nothing yet", "item-note"));
  }
  function render() {
    const scroll = body.scrollTop, at = document.activeElement, focus = at?.dataset?.focus, caret = at?.tagName === "INPUT"; body.replaceChildren(); buttons = [];
    if (!view) return;
    side(mine, "You give", view.mine, view.myMoney, view.youAccepted, true);
    side(theirs, `${view.with} gives`, view.theirs, view.theirMoney, view.theyAccepted, false);
    const present = view.kinds.map(k => ({ ...k, count: view.pack.filter(i => i.kind === k.id).length })).filter(k => k.count);
    if (view.wallet.length) present.unshift({ id: "money", icon: "coin" });
    const only = present.some(k => k.id === kind) ? kind : "all";
    kinds.show([{ id: "all", icon: "pack", count: view.pack.length }, ...present], only);
    const wanted = query.value.trim().toLowerCase();
    const group = (name, art) => { if (only === "all") body.append(kindHeading(name, art)); };
    const purse = view.wallet.filter(w => (only === "all" || only === "money") && w.name.includes(wanted));
    if (purse.length) group("money", "coin");
    for (const w of purse) {
      const card = el("article", null, "shop-card"), about = el("div", null, "shop-item"), name = el("span", title(w.name)), actions = el("div", null, "shop-actions");
      name.append(el("small", `you have ${w.have}`)); about.append(icon("coin"), name);
      const amount = el("input"); amount.type = "text"; amount.inputMode = "numeric"; amount.enterKeyHint = "done"; amount.placeholder = "0"; amount.value = amounts.get(w.id) ?? "";
      amount.setAttribute("aria-label", `How many ${w.name}`); amount.dataset.focus = `${w.id}:amount`;
      const offer = () => { const n = Math.min(w.have, Number(amounts.get(w.id) || 0)); if (n > 0 && !gate.blocked()) { amounts.delete(w.id); amount.value = ""; execute(`trade offer ${n} ${w.name}`, `Offer ${n} ${w.name}`); } };
      amount.addEventListener("input", () => { amount.value = amount.value.replace(/\D/g, ""); if (Number(amount.value) > w.have) amount.value = String(w.have); amounts.set(w.id, amount.value); });
      amount.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); offer(); amount.blur(); } });
      const b = button("Offer", offer); b.setAttribute("aria-label", `Offer ${w.name}`); b.dataset.focus = `${w.id}:Offer`; buttons.push(b);
      actions.append(amount, b); card.append(about, actions); body.append(card);
    }
    const rows = new Map();
    for (const i of view.pack) {
      if (only !== "all" && i.kind !== only || !i.name.toLowerCase().includes(wanted)) continue;
      const k = i.equipped ? i.id : `${i.stack.key}|${i.stack.note}`; rows.set(k, [...(rows.get(k) ?? []), i]);
    }
    let last = "";
    for (const [id, copies] of rows) {
      const item = copies[0], n = total(copies, i => i.count);
      if (item.kind !== last) { last = item.kind; group(last, view.kinds.find(k => k.id === last)?.icon); }
      const card = el("article", null, "shop-card");
      const about = button("", () => { telling = true; execute(`inspect #${item.id}`, `Inspect ${item.name}`); }, "shop-item");
      about.setAttribute("aria-label", `Inspect ${item.name}${item.handling ? `. ${item.handling.description}` : ""}${item.vs ? `. ${item.vs.line}` : ""}`); about.dataset.focus = `${id}:Inspect`; buttons.push(about);
      const name = el("span", listName(item.stack.name)); if (n > 1) name.append(" ", el("b", `×${n}`));
      const note = [item.equipped ? "equipped" : "", sparing(item.stack.note)].filter(Boolean).join(" · "); if (note || item.vs || item.handling) { const small = el("small", note); if (item.handling) small.append(handlingBadge(item.handling)); if (item.vs) small.append(mark(item.vs)); name.append(small); }
      about.append(icon(item.icon), name);
      const actions = el("div", null, "shop-actions"), b = button("Offer", () => execute(`trade offer #${item.id}`, `Offer ${item.name}`));
      b.setAttribute("aria-label", `Offer ${item.name}`); b.dataset.focus = `${id}:Offer`; buttons.push(b); actions.append(b);
      card.append(about, actions); body.append(card);
    }
    if (!purse.length && !rows.size) body.append(el("p", view.pack.length ? "No matching items." : "You have nothing else to offer.", "item-note"));
    controls(); body.scrollTop = scroll;
    if (focus) { const n = [...body.querySelectorAll("[data-focus]")].find(n => n.dataset.focus === focus); n?.focus({ preventScroll: true }); if (caret) n?.setSelectionRange(n.value.length, n.value.length); }
  }
  query.addEventListener("input", () => { if (query.value) kind = "all"; render(); });
  return {
    update(v) {
      gate.update(); const before = view?.with === v?.with ? view : undefined; view = v; root.hidden = !v; root.classList.toggle("swap", !!v);
      if (!v) { key = ""; return; }
      if (!before) { query.value = ""; kind = "all"; amounts.clear(); tell(""); body.scrollTop = 0; tools.classList.remove("open"); finder.setAttribute("aria-expanded", "false"); }
      const next = JSON.stringify(v); if (next === key) { controls(); return; }
      key = next; fresh.clear();
      if (before && JSON.stringify([before.theirs, before.theirMoney]) !== JSON.stringify([v.theirs, v.theirMoney])) {
        for (const i of added(before.theirs, v.theirs)) fresh.add(i.id);
        for (const m of added(before.theirMoney.map(m => ({ id: m.text })), v.theirMoney.map(m => ({ id: m.text })))) fresh.add(m.id);
        settled = Date.now() + SETTLE_MS; clearTimeout(settleTimer); settleTimer = setTimeout(controls, SETTLE_MS + 20);
      }
      heading.textContent = `Trading with ${v.with}`; render();
    },
    /** The answer to 'inspect', or why a deal fell through. */
    reply(text) { if (telling) { telling = false; if (!/^You accept\b/.test(text)) tell(text); } },
    pending() { gate.pending(); controls(); }, connection(v) { gate.connection(v); controls(); },
  };
}
