/** What an item is beside its name, and its details laid out. The server says what goes in (src/engine/item-card.ts). */
import { icon, listName } from "./item-panels.js";

const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
const sentence = effects => effects.map(e => e.text).join(", ");

/** What it is, if it's called something else, its grade, and a picture for each thing fitted to it. */
export function itemTags(item) {
  const out = [];
  if (item.type) out.push(el("span", item.type, "item-type"));
  if (item.grade) out.push(el("span", item.grade.label, `item-grade g${item.grade.rank}`));
  if (item.mods?.length) {
    const row = el("span", null, "item-mods"), all = item.mods.map(m => `${m.label}${m.effects.length ? ` (${sentence(m.effects)})` : ""}`);
    row.setAttribute("role", "img"); row.setAttribute("aria-label", `Modified: ${all.join("; ")}`); row.title = all.join("\n");
    row.append(...item.mods.map(m => icon(m.icon))); out.push(row);
  }
  return out;
}

/** The title of a details window: its picture, its name, and what it is. */
export function cardTitle(item) {
  const text = el("div", null, "card-title"), under = el("small"), tags = itemTags({ ...item, mods: undefined });
  text.append(el("b", listName(item.name)));
  if (tags.length) { under.append(...tags); text.append(under); }
  return [icon(item.icon, "card-icon"), text];
}

const section = (title, ...rows) => { const s = el("section"); if (title) s.append(el("h3", title)); s.append(...rows); return s; };

export function drawCard(card) {
  const out = [];
  if (card.tiles.length) {
    const tiles = el("dl", null, "card-tiles");
    for (const t of card.tiles) {
      const box = el("div", null, t.tone ?? null), value = el("dd", t.value);
      if (t.more) value.append(" ", el("small", t.more));
      const label = el("dt"); label.append(icon(t.icon), el("span", t.label));
      box.append(label, value); tiles.append(box);
    }
    out.push(section("", tiles));
  }
  if (card.mods?.length) out.push(section("Modifications", ...card.mods.map(m => {
    const row = el("div", null, "card-mod"), text = el("div"), does = el("small");
    for (const e of m.effects) does.append(el("span", e.text, e.tone));
    if (!m.effects.length) does.append(el("span", "looks only"));
    if (m.note) does.append(el("span", m.note));
    text.append(el("span", m.label), does); row.append(icon(m.icon), text);
    return row;
  })));
  for (const s of card.sections) out.push(section(s.title, ...s.lines.map(l => { const row = el("div", null, `card-line ${l.tone ?? ""}`.trim()); row.append(icon(l.icon), el("span", l.text)); return row; })));
  if (card.desc) out.push(section("", el("p", card.desc)));
  return out;
}
