import { betweenPresses, Unanswered } from "./instant.js";
import { itemTags } from "./item-card.js";
import { icon, mark, handlingBadge } from "./item-panels.js";
/**
 * Selection is local; the server owns item identity, location and pickup. What's taken leaves the list on the
 * press, and comes back if the server says it couldn't be picked up.
 */
export class LootSelection {
  constructor() { this.offer = undefined; this.selected = new Set(); this.connected = false; this.fresh = false; this.taking = new Unanswered(); }
  connection(connected) {
    if (this.connected !== connected || !connected) this.fresh = false;
    if (!connected) this.taking.clear();
    this.connected = connected;
  }
  update(offer, did) {
    this.offer = offer; this.taking.heard(did); this.fresh = true;
    this.keep();
  }
  keep() { this.selected = new Set([...this.selected].filter(id => this.view?.items.some(item => item.id === id))); }
  /** What's on offer, less what's already on its way into the pack. */
  get view() {
    const offer = this.offer, mine = offer ? this.taking.list.filter(t => t.offer === offer.id) : [];
    if (!mine.length) return offer;
    if (mine.some(t => t.leave)) return;
    const taken = offer.items.filter(i => mine.some(t => t.ids.has(i.id))), items = offer.items.filter(i => !taken.includes(i));
    if (!items.length) return;
    return { ...offer, items, taken: offer.taken || taken.length > 0, weight: Math.round((offer.weight + taken.reduce((n, i) => n + i.weight, 0)) * 10) / 10 };
  }
  toggle(id, selected) {
    if (!this.view?.items.some(item => item.id === id)) return;
    if (selected) this.selected.add(id); else this.selected.delete(id);
  }
  blocked(mode) { return !this.connected || !this.fresh || !this.view || mode !== "none" && !this.view.canTake; }
  /** Once something is taken, there's nothing left to refuse: you're done. */
  leaveLabel() { return this.view?.taken ? "Done" : "Take none"; }
  /** The command to send, and the `guess` drawn until it's answered: give that its number, or forget it if it wasn't sent. */
  command(mode) {
    const view = this.view;
    if (this.blocked(mode) || !["all", "none", "selected"].includes(mode)) return;
    const chosen = mode === "selected" ? view.items.filter(item => this.selected.has(item.id)) : view.items;
    if (mode === "selected" && !chosen.length) return;
    const label = mode === "all" ? "Take all offered items" : mode === "none" ? this.leaveLabel() : `Take ${chosen.length} selected item${chosen.length === 1 ? "" : "s"}`;
    // What takes several people to lift may well stay where it is.
    const guess = this.taking.add({ offer: view.id, leave: mode === "none", ids: new Set(chosen.filter(i => !i.lift).map(i => i.id)) });
    this.keep();
    return { line: `collect @${view.id} ${mode === "selected" ? chosen.map(i => i.id).join(" ") : mode}`, label, guess };
  }
  forget(guess) { this.taking.list = this.taking.list.filter(t => t !== guess); }
}

export function mountLootPicker(root, send) {
  const state = new LootSelection();
  let key = "", buttons = [], checks = [], summary, giveUp;
  const renderControls = () => {
    const blocked = state.blocked();
    for (const check of checks) check.disabled = blocked;
    for (const [button, mode] of buttons) button.disabled = state.blocked(mode) || mode === "selected" && !state.selected.size;
    if (summary && state.view) {
      const weight = state.view.items.filter(i => state.selected.has(i.id)).reduce((n, i) => n + i.weight, 0);
      summary.textContent = `${state.selected.size} selected · ${Math.round(weight * 10) / 10} weight`;
    }
  };
  const render = () => {
    const view = state.view;
    root.hidden = !view?.items.length;
    if (root.hidden) { key = ""; root.replaceChildren(); buttons = []; checks = []; summary = undefined; return; }
    const nextKey = JSON.stringify(view);
    if (nextKey !== key) {
      const focusedId = checks.find(check => check === document.activeElement)?.value;
      key = nextKey; root.replaceChildren(); buttons = []; checks = [];
      const heading = document.createElement("h2"); heading.id = "lootTitle"; heading.textContent = view.title; root.append(heading);
      const capacity = document.createElement("p"); capacity.textContent = `Carrying ${view.weight} / ${view.capacity} comfortable weight; extra weight slows movement and attacks.`; if (view.items.length > 1) root.append(capacity);
      const lone = view.items.length === 1; // one thing: take it or leave it, nothing to tick
      const list = document.createElement("div"); list.className = "loot-items";
      for (const item of view.items) {
        const label = document.createElement("label"); label.className = "loot-item";
        const check = document.createElement("input"); check.type = "checkbox"; check.value = item.id; check.checked = state.selected.has(item.id);
        check.addEventListener("change", () => { state.toggle(item.id, check.checked); renderControls(); });
        checks.push(check);
        const text = document.createElement("span"), name = document.createElement("strong"), detail = document.createElement("small");
        name.textContent = item.name.replace(/^(a|an|the|some) /i, "").replace(/^./, c => c.toUpperCase());
        detail.textContent = `${item.source === "On the ground" ? "" : `${item.source} · `}${item.weight} weight · ${item.description}`;
        text.append(name); const tags = itemTags(item); if (tags.length) { const row = document.createElement("small"); row.className = "item-tags"; row.append(...tags); text.append(row); } if (item.handling) { const hands = document.createElement("small"); hands.append(handlingBadge(item.handling)); text.append(hands); } if (item.vs) { const vs = document.createElement("small"); vs.append(mark(item.vs)); text.append(vs); } text.append(detail); label.append(...(lone ? [] : [check]), icon(item.icon), text); list.append(label);
      }
      root.append(list);
      summary = undefined;
      if (!lone) { summary = document.createElement("p"); summary.setAttribute("aria-live", "polite"); root.append(summary); }
      const actions = document.createElement("div"); actions.className = "loot-actions";
      for (const [mode, title] of [...(lone ? [["all", "Take"]] : [["selected", "Take selected"], ["all", "Take all"]]), ["none", state.leaveLabel()]]) {
        const button = document.createElement("button"); button.type = "button"; button.append(...(mode === "none" ? [] : [icon(mode === "all" ? "stow" : "check", "sm")]), title);
        button.addEventListener("click", () => {
          const action = state.command(mode);
          if (!action) return;
          const sent = send(action.line, action.label);
          if (!sent) state.forget(action.guess); else action.guess.n = sent;
          render();
          clearTimeout(giveUp); giveUp = setTimeout(() => { if (state.taking.tooLate()) render(); }, state.taking.giveUpMs + 50);
        });
        actions.append(button); buttons.push([button, mode]);
      }
      root.append(actions);
      if (focusedId) checks.find(check => check.value === focusedId)?.focus({ preventScroll: true });
    }
    renderControls();
  };
  const redraw = betweenPresses(root, render);
  return {
    /** `did` is the number of the last command of ours the server had dealt with. */
    update(offer, did) { state.update(offer, did); redraw(); },
    connection(connected) { state.connection(connected); renderControls(); },
  };
}
