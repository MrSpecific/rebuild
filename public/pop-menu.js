/** A button on the fight bar and the list it opens over the text: opening, closing, arrow keys and focus. */
export const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

export function popMenu(button, menu, { shortcut, canOpen }) {
  const isOpen = () => !menu.hidden;
  const rows = () => [...menu.querySelectorAll("button")];
  const chosen = () => rows().find((r) => r.getAttribute("aria-checked") === "true") ?? rows()[0];

  function open() {
    if (!canOpen()) return;
    menu.hidden = false;
    button.setAttribute("aria-expanded", "true");
    chosen()?.focus({ preventScroll: true });
    chosen()?.scrollIntoView({ block: "nearest" });
  }
  function close(refocus) {
    if (!isOpen()) return;
    const inside = menu.contains(document.activeElement);
    menu.hidden = true;
    button.setAttribute("aria-expanded", "false");
    if (refocus && inside) button.focus({ preventScroll: true });
  }
  /** Swap the rows (each with a data-id) without losing the place of someone in the middle of choosing. */
  function fill(items) {
    const focused = menu.contains(document.activeElement) ? document.activeElement.dataset.id : undefined;
    const top = menu.scrollTop;
    menu.replaceChildren(...items);
    menu.scrollTop = top;
    if (focused !== undefined) (rows().find((r) => r.dataset.id === focused) ?? rows()[0])?.focus({ preventScroll: true });
  }

  button.addEventListener("click", () => (isOpen() ? close(true) : open()));
  document.addEventListener("pointerdown", (e) => { if (isOpen() && !menu.contains(e.target) && !button.contains(e.target)) close(false); });
  document.addEventListener("keydown", (e) => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === shortcut && button.offsetParent) {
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
  return { close, fill };
}
