// The menu under your name in the top bar: friends, a new username, appearance, logging out.
import { popMenu } from "./pop-menu.js";

/**
 * @param button the button with your name on it
 * @param pop    what opens under it: a list of choices and, in its place, the username form
 * @param opts   friends(): open the Friends panel. rename(name): ask for it; false if it couldn't be sent.
 */
export function mountUserMenu(button, pop, { friends, rename }) {
  const list = pop.querySelector("[role=menu]"), form = pop.querySelector("form");
  const field = form.querySelector("input"), save = form.querySelector("[type=submit]"), said = form.querySelector("[role=status]");
  const who = pop.querySelector(".who"), name = button.querySelector(".lbl");
  let mine = "", wanted = false, asking = 0;
  const menu = popMenu(button, pop, { canOpen: () => { show(false); return true; } });

  function show(renaming) {
    list.hidden = renaming;
    form.hidden = !renaming;
    waiting(false);
    said.textContent = "";
  }
  function waiting(on) {
    wanted = on;
    save.disabled = on;
    clearTimeout(asking);
    if (on) asking = setTimeout(() => { waiting(false); said.textContent = "No answer yet. Try again in a moment."; }, 10_000);
  }

  pop.querySelector("[data-id=friends]").addEventListener("click", () => { menu.close(false); friends(); });
  pop.querySelector("[data-id=rename]").addEventListener("click", () => { show(true); field.value = mine; field.focus(); field.select(); });
  pop.querySelector("[data-id=theme]").addEventListener("click", () => menu.close(true));
  form.querySelector("[type=button]").addEventListener("click", () => { show(false); list.querySelector("[data-id=rename]").focus(); });
  // The arrow keys, Home and End belong to the text here, not to the menu.
  // Tab moves between the box and its buttons, where popMenu would close on it.
  form.addEventListener("keydown", (e) => { if (e.key !== "Escape") e.stopPropagation(); });
  form.addEventListener("focusout", (e) => { if (e.relatedTarget && !pop.contains(e.relatedTarget)) menu.close(false); });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const next = field.value.trim();
    if (wanted) return;
    if (!next) { said.textContent = "Type a new username."; return; }
    if (next === mine) { menu.close(true); return; }
    if (rename(next)) { said.textContent = ""; waiting(true); }
    else said.textContent = "Not connected right now. Try again in a moment.";
  });

  return {
    /** Your name and level, from each status. A new name means the change went through. */
    you(now, level) {
      const changed = mine && mine !== now;
      mine = now;
      name.textContent = now;
      button.title = `${now}: friends, username, appearance, log out`;
      button.setAttribute("aria-label", `Your menu (${now})`);
      who.textContent = `${now} · level ${level}`;
      if (changed && wanted) { waiting(false); menu.close(true); }
    },
    /** What the game said to your last command: while a name is being asked for, that's why not. */
    reply(text) {
      if (!wanted || /^You are now known as /.test(text)) return;
      waiting(false);
      said.textContent = text;
      field.focus();
    },
    /** How many friends are online, and how many people have asked to be one. */
    friends({ online, asking: waitingOn }) {
      pop.querySelector(".fcount").textContent = [online ? `${online} online` : "", waitingOn ? `${waitingOn} new` : ""].filter(Boolean).join(" · ");
      button.classList.toggle("asked", !!waitingOn);
    },
  };
}
