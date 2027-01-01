import { cardTitle, drawCard } from "./item-card.js";

/** A closer look stays open until dismissed, without changing the trade underneath. */
export function mountTradeInfo(root, execute) {
  const dialog = document.createElement("dialog"), header = document.createElement("header");
  const title = document.createElement("div"), close = document.createElement("button"), body = document.createElement("div");
  dialog.className = "trade-info";
  dialog.setAttribute("aria-label", "Item details");
  title.className = "card-head";
  body.className = "trade-info-body"; body.tabIndex = 0; body.setAttribute("aria-live", "polite");
  close.type = "button"; close.textContent = "Close"; close.setAttribute("aria-label", "Close item details");
  header.append(title, close); dialog.append(header, body); root.append(dialog);
  let awaiting = false, focusKey;
  function dismiss(restore = true) {
    if (!dialog.open) return;
    dialog.close();
    if (restore && !root.hidden) {
      const source = [...root.querySelectorAll("[data-focus]")].find(n => n.dataset.focus === focusKey && !n.disabled);
      if (source) source.focus({ preventScroll: true });
      else { root.tabIndex = -1; root.focus({ preventScroll: true }); }
    }
  }
  close.addEventListener("click", () => dismiss());
  dialog.addEventListener("cancel", event => { event.preventDefault(); dismiss(); });
  // Keep game shortcuts and the mobile sheet's Escape handler behind the modal.
  dialog.addEventListener("keydown", event => event.stopPropagation());
  return {
    open(item, command, source) {
      focusKey = source.dataset.focus;
      title.replaceChildren(...cardTitle(item)); dialog.setAttribute("aria-label", `Item details: ${item.name}`);
      body.classList.remove("laid-out"); body.textContent = "Taking a closer look…"; body.setAttribute("aria-busy", "true"); body.scrollTop = 0;
      awaiting = true;
      if (!execute(command, `Inspect ${item.name}`)) { awaiting = false; return; }
      dialog.showModal(); close.focus({ preventScroll: true });
    },
    /** `card` is the same laid out, when the server sends it. */
    reply(text, card) {
      if (!awaiting) return false;
      awaiting = false; body.setAttribute("aria-busy", "false");
      // A late reply must not reopen a dismissed modal or turn into a toast.
      if (!dialog.open) return true;
      if (card) { title.replaceChildren(...cardTitle(card)); body.replaceChildren(...drawCard(card)); body.classList.add("laid-out"); }
      else body.textContent = text;
      return true;
    },
    connection(up) {
      if (!up && awaiting) {
        awaiting = false; body.setAttribute("aria-busy", "false");
        body.classList.remove("laid-out"); body.textContent = "Connection lost. Close these details and try again when you're reconnected.";
      }
    },
    reset() { awaiting = false; dismiss(false); },
  };
}
