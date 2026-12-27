import { icon, mark, handlingBadge } from "./item-panels.js";
/** Selection is local; the server owns item identity, location and pickup. */
export class LootSelection {
  constructor() { this.view = undefined; this.selected = new Set(); this.connected = false; this.fresh = false; this.busy = false; }
  connection(connected) { if (this.connected !== connected || !connected) this.fresh = false; this.connected = connected; }
  update(view) {
    this.view = view;
    this.selected = new Set([...this.selected].filter(id => view?.items.some(item => item.id === id)));
    this.fresh = true; this.busy = false;
  }
  toggle(id, selected) {
    if (!this.view?.items.some(item => item.id === id)) return;
    if (selected) this.selected.add(id); else this.selected.delete(id);
  }
  blocked(mode) { return !this.connected || !this.fresh || this.busy || !this.view || mode !== "none" && !this.view.canTake; }
  /** Once something is taken, there's nothing left to refuse: you're done. */
  leaveLabel() { return this.view?.taken ? "Done" : "Take none"; }
  command(mode) {
    if (this.blocked(mode) || !["all", "none", "selected"].includes(mode)) return;
    const ids = this.view.items.filter(item => this.selected.has(item.id)).map(item => item.id);
    if (mode === "selected" && !ids.length) return;
    this.busy = true;
    return { line: `collect @${this.view.id} ${mode === "selected" ? ids.join(" ") : mode}`,
      label: mode === "all" ? "Take all offered items" : mode === "none" ? this.leaveLabel() : `Take ${ids.length} selected item${ids.length === 1 ? "" : "s"}` };
  }
}

export function mountLootPicker(root, send) {
  const state = new LootSelection();
  let key = "", buttons = [], checks = [], summary;
  const renderControls = () => {
    const blocked = state.blocked();
    for (const check of checks) check.disabled = blocked;
    for (const [button, mode] of buttons) button.disabled = state.blocked(mode) || mode === "selected" && !state.selected.size;
    if (summary) {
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
        text.append(name); if (item.handling) { const hands = document.createElement("small"); hands.append(handlingBadge(item.handling)); text.append(hands); } if (item.vs) { const vs = document.createElement("small"); vs.append(mark(item.vs)); text.append(vs); } text.append(detail); label.append(...(lone ? [] : [check]), icon(item.icon), text); list.append(label);
      }
      root.append(list);
      summary = undefined;
      if (!lone) { summary = document.createElement("p"); summary.setAttribute("aria-live", "polite"); root.append(summary); }
      const actions = document.createElement("div"); actions.className = "loot-actions";
      for (const [mode, title] of [...(lone ? [["all", "Take"]] : [["selected", "Take selected"], ["all", "Take all"]]), ["none", state.leaveLabel()]]) {
        const button = document.createElement("button"); button.type = "button"; button.textContent = title;
        button.addEventListener("click", () => {
          const action = state.command(mode); renderControls();
          if (action && !send(action.line, action.label)) { state.busy = false; renderControls(); }
        });
        actions.append(button); buttons.push([button, mode]);
      }
      root.append(actions);
      if (focusedId) checks.find(check => check.value === focusedId)?.focus({ preventScroll: true });
    }
    renderControls();
  };
  return {
    update(view) { state.update(view); render(); },
    connection(connected) { state.connection(connected); renderControls(); },
    pending() { state.busy = true; renderControls(); },
  };
}
