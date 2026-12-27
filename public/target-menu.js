/**
 * Who you could go for: the target button on the fight bar and the list it opens. What somebody is
 * shows as an icon, and whose side they're on as the frame round it: a diamond against you, a circle with
 * you, a square for neither, broken for somebody you can't make out. The colour only backs up the shape.
 * The server works out all of it; this only shows it.
 */
import { make, popMenu } from "./pop-menu.js";

const STANCES = { hostile: "hostile", neutral: "neutral", friendly: "friendly", unknown: "unknown" };
/** How hurt somebody looks, as the server words it, for a bar. */
const HEALTH = { unhurt: 100, hurt: 70, "badly hurt": 40, "barely standing": 15 };
export const healthOf = (t) => (t.maxHp ? Math.max(0, Math.min(100, Math.round((100 * t.hp) / t.maxHp))) : HEALTH[t.health]);
/** An older server only says who's hostile. */
export const stanceOf = (t) => STANCES[t.stance] ?? (t.hostile ? "hostile" : t.friendly ? "friendly" : "neutral");

/** "after you", "going for the raider" */
export const intent = (t) => (!t.after ? "" : t.after === "you" ? "after you" : `going for ${t.after}`);

/** The framed icon for one of them. */
export function markFor(t, icon) {
  const e = make("span", `mark ${stanceOf(t)}`);
  e.setAttribute("aria-hidden", "true");
  e.append(icon(t.icon ?? "person"));
  return e;
}
export function healthBar(t) {
  const left = healthOf(t);
  if (left === undefined) return undefined;
  const e = make("span", "hurt");
  e.setAttribute("aria-hidden", "true");
  e.append(make("i"));
  e.firstChild.style.width = `${left}%`;
  return e;
}

/** Names as they're shown: no "the", and numbered when two are the same. */
export function labels(targets) {
  const seen = new Map();
  return targets.map((t) => {
    const n = (seen.get(t.name) || 0) + 1;
    seen.set(t.name, n);
    return t.name.replace(/^the /, "") + (targets.filter((o) => o.name === t.name).length > 1 ? ` (${n})` : "");
  });
}

export function mountTargets(button, menu, { icon, pick }) {
  let list = [], selected = "", blocked = true, key = "";
  const { close, fill } = popMenu(button, menu, { shortcut: "KeyT", canOpen: () => !blocked && list.length > 0 });

  function choose(id) {
    close(true);
    if (id !== selected && !blocked) pick(id);
  }

  function row(id, t, name) {
    const r = make("button", "tgt");
    r.type = "button";
    r.dataset.id = id;
    r.setAttribute("role", "menuitemradio");
    r.setAttribute("aria-checked", String(id === selected));
    r.addEventListener("click", () => choose(id));
    if (!t) { r.append(make("span", "wname", name)); return r; }
    const text = make("span", "wname", name);
    const notes = [t.range, t.health && t.health !== "unhurt" ? t.health : "", t.cover ? `behind ${t.cover}` : "", intent(t)].filter(Boolean);
    if (notes.length) text.append(make("small", "", notes.join(" · ")));
    const bar = healthOf(t) < 100 && healthBar(t);
    if (bar) text.append(bar);
    r.append(markFor(t, icon), text, make("span", `side ${stanceOf(t)}`, stanceOf(t)));
    return r;
  }

  function draw() {
    const names = labels(list), at = list.findIndex((t) => t.id === selected), t = list[at];
    if (!list.length) close(false);
    button.replaceChildren(...(t ? [markFor(t, icon), make("span", "wname", names[at])] : [icon("locate"), make("span", "wname", "Choose a target")]));
    if (t) {
      if (t.range) button.firstChild.nextSibling.append(make("small", "", ` ${t.range}`));
      const bar = healthOf(t) < 100 && healthBar(t);
      if (bar) button.append(bar);
    }
    button.title = "Choose a target (Alt+T)";
    button.setAttribute("aria-label", t ? `Target: ${[names[at], stanceOf(t), t.range, t.health, intent(t)].filter(Boolean).join(", ")}` : "Choose a target");
    fill([...list.map((x, i) => row(x.id, x, names[i])), ...(t ? [row("", undefined, "No target")] : [])]);
  }

  return {
    update(targets = [], chosen = "") {
      const next = JSON.stringify([targets, chosen]);
      if (next === key) return;
      key = next;
      list = targets; selected = chosen;
      draw();
    },
    blocked(now) { blocked = now; button.disabled = now || !list.length; },
    close: () => close(false),
  };
}
