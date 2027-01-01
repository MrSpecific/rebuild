import { make, popMenu } from "./pop-menu.js";

/**
 * The weapon button on the fight bar, and the list it opens: every weapon at hand, rounds left,
 * and how long the change will hold you up. The server works out the wait; this only shows it.
 */
export function mountWeapons(button, menu, { icon, pick }) {
  let list = [], blocked = true, key = "";
  const { close, fill } = popMenu(button, menu, { shortcut: "KeyW", canOpen: () => !blocked && list.length > 0 });

  function choose(id) {
    const w = list.find((x) => x.id === id);
    close(true);
    if (w && !w.held && !blocked) pick(w);
  }

  function draw() {
    const held = list.find((w) => w.held);
    button.hidden = !list.length;
    if (!list.length) close(false);
    button.replaceChildren(icon(held?.icon ?? "sword"));
    if (held?.ammo) button.append(make("small", held.empty ? "low" : "", held.ammo));
    button.title = held ? `${held.name}: change weapon (Alt+W)` : "Choose a weapon (Alt+W)";
    button.setAttribute("aria-label", held ? `Change weapon, holding ${held.name}${held.ammo ? `, ${held.ammo}` : ""}` : "Choose a weapon");
    button.classList.toggle("none", !held);

    fill(list.map((w) => {
      const row = make("button", "wpn");
      row.type = "button";
      row.dataset.id = w.id;
      row.setAttribute("role", "menuitemradio");
      row.setAttribute("aria-checked", String(!!w.held));
      const text = make("span", "wname", w.name);
      if (w.type) text.append(make("small", "", w.type));
      const notes = [w.grade?.label, w.offhand ? "off hand" : "", w.condition, w.packed ? "in your pack" : "", w.outOfReach ? "too far off" : ""].filter(Boolean);
      if (notes.length) text.append(make("small", "", notes.join(" · ")));
      row.append(icon(w.icon), text);
      if (w.ammo) row.append(make("span", w.empty ? "rounds low" : "rounds", w.ammo));
      row.append(w.held ? icon("check") : make("span", "wait", w.ms ? `${(w.ms / 1000).toFixed(1)}s` : ""));
      row.addEventListener("click", () => choose(w.id));
      return row;
    }));
  }

  return {
    update(weapons = []) {
      const next = JSON.stringify(weapons);
      if (next === key) return;
      key = next;
      list = weapons;
      draw();
    },
    blocked(now) { blocked = now; button.disabled = now; },
    close: () => close(false),
  };
}
