/**
 * The weapon button on the fight bar, and the list it opens: every weapon at hand, rounds left,
 * and how long the change will hold you up. The server works out the wait; this only shows it.
 */
export function mountWeapons(button, menu, { icon, pick }) {
  let list = [], blocked = true, key = "";
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const isOpen = () => !menu.hidden;
  const rows = () => [...menu.children];

  function open() {
    if (blocked || !list.length) return;
    menu.hidden = false;
    button.setAttribute("aria-expanded", "true");
    (rows().find((r) => r.getAttribute("aria-checked") === "true") ?? rows()[0])?.focus({ preventScroll: true });
  }
  function close(refocus) {
    if (!isOpen()) return;
    const inside = menu.contains(document.activeElement);
    menu.hidden = true;
    button.setAttribute("aria-expanded", "false");
    if (refocus && inside) button.focus({ preventScroll: true });
  }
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

    const focused = menu.contains(document.activeElement) ? document.activeElement.dataset.id : undefined;
    menu.replaceChildren(...list.map((w) => {
      const row = make("button", "wpn");
      row.type = "button";
      row.dataset.id = w.id;
      row.setAttribute("role", "menuitemradio");
      row.setAttribute("aria-checked", String(!!w.held));
      const text = make("span", "wname", w.name);
      const notes = [w.offhand ? "off hand" : "", w.condition, w.packed ? "in your pack" : "", w.outOfReach ? "too far off" : ""].filter(Boolean);
      if (notes.length) text.append(make("small", "", notes.join(" · ")));
      row.append(icon(w.icon), text);
      if (w.ammo) row.append(make("span", w.empty ? "rounds low" : "rounds", w.ammo));
      row.append(w.held ? icon("check") : make("span", "wait", w.ms ? `${(w.ms / 1000).toFixed(1)}s` : ""));
      row.addEventListener("click", () => choose(w.id));
      return row;
    }));
    if (focused) (rows().find((r) => r.dataset.id === focused) ?? rows()[0])?.focus({ preventScroll: true });
  }

  button.addEventListener("click", () => (isOpen() ? close(true) : open()));
  document.addEventListener("pointerdown", (e) => { if (isOpen() && !menu.contains(e.target) && !button.contains(e.target)) close(false); });
  document.addEventListener("keydown", (e) => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === "KeyW" && button.offsetParent) {
      e.preventDefault();
      if (isOpen()) close(true); else open();
    }
  });
  menu.addEventListener("keydown", (e) => {
    const all = rows(), at = all.indexOf(document.activeElement);
    if (e.key === "Escape") close(true);
    else if (e.key === "ArrowDown") all[(at + 1) % all.length]?.focus();
    else if (e.key === "ArrowUp") all[(at - 1 + all.length) % all.length]?.focus();
    else if (e.key === "Home") all[0]?.focus();
    else if (e.key === "End") all.at(-1)?.focus();
    else if (e.key === "Tab") { close(false); return; }
    else return;
    e.preventDefault();
    e.stopPropagation();
  });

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
