import { make, popMenu } from "./pop-menu.js";

/**
 * The arrow on the attack button, and the list it opens: slash or stab, throw it, get hold of them,
 * knock them out. Choosing one only sets what the button does; the button does it. Each kind of
 * weapon remembers its own.
 */
export function mountWays(button, menu, { icon, pick }) {
  let ways = [], chosen = "", key = "", blocked = true;
  const { close, fill } = popMenu(button, menu, { shortcut: "KeyS", canOpen: () => !blocked && ways.length > 1 });
  return {
    update(next = [], id) {
      const now = JSON.stringify([next, id]);
      if (now === key) return;
      key = now; ways = next; chosen = id;
      button.hidden = ways.length < 2;
      if (button.hidden) close(false);
      fill(ways.map((w) => {
        const row = make("button", "way");
        row.type = "button";
        row.dataset.id = w.id;
        row.setAttribute("role", "menuitemradio");
        row.setAttribute("aria-checked", String(w.id === chosen));
        const text = make("span", "wname", w.label);
        if (w.note) text.append(make("small", "", w.note));
        row.append(icon(w.icon), text);
        if (w.id === chosen) row.append(icon("check"));
        row.addEventListener("click", () => { close(true); pick(w.id); });
        return row;
      }));
    },
    blocked(now) { blocked = now; button.disabled = now; },
    close: () => close(false),
  };
}
