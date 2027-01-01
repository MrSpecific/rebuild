/**
 * An item's details laid out to be read at a glance: what it's called, the numbers that matter, what's
 * been fitted to it, and the rest in short lines with a picture each. The page draws it (public/item-card.js).
 *
 * It's made from the same lines `inspect` says, so there's nothing in one that isn't in the other: each
 * line is either shown some better way (SHOWN), put with the fighting (FIGHT), or listed under Details.
 */
import { weaponDamage } from "./ballistics";
import { maxDurability } from "./interact";
import { modViews, modLines, type ModView } from "./gear-mods";
import { described, givenName, typeName } from "./item-names";
import { wareIcon } from "./listing";
import { plain as untag } from "./markup";
import { QUALITY, averageRoll, qualityRank } from "./quality";
import type { AreaState } from "./state";
import { loadedIn, weaponTraits } from "./tactics";
import type { Entity } from "./types";
import { conditionWord, upkeepLine } from "./upkeep";

type Tone = "good" | "bad" | "warn";
export interface Tile { icon: string; value: string; label: string; tone?: Tone | "dmg"; more?: string }
export interface CardLine { icon: string; text: string; tone?: Tone }
export interface ItemCard extends ItemTags {
  name: string; icon: string; desc: string;
  tiles: Tile[];
  sections: { title: string; lines: CardLine[] }[];
}
/** What a row shows beside a name: what it is, if it's called something else, its grade, and what's fitted. */
export interface ItemTags { type?: string; grade?: { label: string; rank: number }; mods?: ModView[] }

export function itemTags(e: Entity): ItemTags {
  const rank = qualityRank(e), mods = modViews(e);
  return { ...(givenName(e) ? { type: typeName(e) } : {}), ...(rank ? { grade: { label: QUALITY[e.quality!.tier].label, rank } } : {}), ...(mods.length ? { mods } : {}) };
}

const SHOWN = /^(?:Magazine|Weapon|Quality|Average base damage|Worn|Armor|Condition: well kept|Food|Catalog description)\b/;
const FIGHT: [RegExp, string, ((line: string) => string[])?][] = [
  [/^Ammunition: /, "ammo", (l) => [l.replace(/^Ammunition: /, "").replace(/; consumes 1 per shot\.$/, "").replace(/ \((\d+) carried\)/, ", $1 carried")]],
  [/^Two-handed weapon\./, "hands-two", () => ["Two-handed: no shield or second weapon with it"]],
  [/^One-handed weapon\./, "hand-one", () => ["One-handed"]],
  [/^Off-hand shield\./, "shield", () => ["Off-hand shield: not with a two-handed weapon"]],
  [/^Gunshot: /, "burst", (l) => l.replace(/^Gunshot: /, "").split(/(?<=\.) /).map((x) => x.replace(/^bypasses (\d+) ordinary armor soak; ballistic protection still applies\.$/, "Ignores $1 armor, but not ballistic protection")
    .replace(/^(\d+%) bleeding chance before armor, losing ([\d.]+) HP per minute until treated or clotted\.$/, "$1 chance of bleeding, $2 HP a minute"))],
  [/^Condition: /, "whetstone"],
  [/^Quick to reach/, "bolt"],
  [/^Mounts: /, "fit", (l) => [l.replace(/\.$/, "")]],
];
const DETAIL: [RegExp, string][] = [
  [/^(?:Insulation|Tailor padding)/, "shirt"], [/^(?:Healing|Medicine|Effects)/, "med"], [/^(?:Energy|Caffeinated)/, "bolt"], [/^Alcohol/, "wine"], [/^Contents|servings/, "food"], [/^Light/, "bulb"],
  [/^Trap/, "trap"], [/channel \d+, battery/, "radio"], [/^Can be used as/, "wrench"], [/^Written on it/, "pencil"], [/^You could make/, "hammer"], [/^You'd expect/, "coin"], [/^(?:Carrying gear|Only takes)/, "bag"], [/^It would take/, "users"],
];

/** `lines`: everything `inspect` says about it. `versus`: how it compares with what they have, if it does. */
export function itemCard(s: AreaState, me: Entity, e: Entity, lines: string[], than?: { verdict: string; line: string }): ItemCard {
  const versus = than && { ...than, line: untag(than.line) };
  const tiles: Tile[] = [], fight: CardLine[] = [], details: CardLine[] = [];
  const tile = (icon: string, value: string | number, label: string, tone?: Tile["tone"], more?: string) => { tiles.push({ icon, value: String(value), label, tone, more }); };
  const num = (n: number) => Math.round(n * 100) / 100;
  if (e.weapon) {
    const dice = weaponDamage(e.weapon), traits = weaponTraits(e.weapon, e);
    tile("burst", num(averageRoll(dice)), "damage", "dmg", dice);
    if (e.weapon.accuracy) tile("locate", `${e.weapon.accuracy > 0 ? "+" : ""}${e.weapon.accuracy}`, "to hit", e.weapon.accuracy > 0 ? "good" : "bad");
    if (traits.magazine && e.weapon.ammo && !e.id.startsWith("catalog:")) { const n = loadedIn(s, me, e, e.weapon); tile("ammo", `${n}/${traits.magazine}`, "loaded", n ? undefined : "bad"); }
    const styles = (e.weapon.styles ?? []).map((x) => (x === "unarmed" ? "punch" : x));
    if (styles.length) fight.push({ icon: "sword", text: `Can ${styles.join(styles.length > 2 ? ", " : " or ").replace(/, ([^,]*)$/, " or $1")}` });
  }
  if (e.armor?.soak) tile("shield", e.armor.soak, "protection");
  if (e.food?.nutrition) tile("food", e.food.nutrition, "hunger eased", "good");
  if (e.food?.water) tile("drop", Math.abs(e.food.water), e.food.water > 0 ? "thirst eased" : "thirst added", e.food.water > 0 ? "good" : "bad");
  if (e.container) tile("bag", e.container.capacity, "space");
  if (e.item) tile("weight", num(e.item.weight * (e.item.qty ?? 1)), "weight");
  const most = maxDurability(e);
  if (most) { const left = most - Number(e.attrs?.worn ?? 0); tile("wrench", `${left}/${most}`, "uses left", left <= most * 0.1 ? "bad" : left <= most * 0.35 ? "warn" : undefined); }
  if (upkeepLine(e) && !conditionWord(e)) tile("check", "Good", "condition", "good");

  const fitted = new Set(modLines(e).slice(-modViews(e).length || Infinity)), plain = lines.flatMap((l) => untag(l).split("\n")).map((l) => l.trim()).filter(Boolean);
  // The first line is its name, and sometimes how it is just now ("a lantern (lit)").
  const named = [described(e), e.name].find((x) => plain[0]?.toLowerCase().startsWith(x.toLowerCase()));
  if (named) { const now = plain.shift()!.slice(named.length).replace(/^[\s,:(]+|[).\s]+$/g, ""); if (now) plain.unshift(now[0]!.toUpperCase() + now.slice(1)); }
  if (versus) fight.unshift({ icon: versus.verdict === "better" ? "check" : versus.verdict === "worse" ? "down" : "fit", text: versus.line, tone: versus.verdict === "better" ? "good" : versus.verdict === "worse" ? "bad" : undefined });
  for (const l of plain) {
    if (l === e.desc || SHOWN.test(l) || fitted.has(l) || l === versus?.line) continue;
    const row = FIGHT.find(([is]) => is.test(l));
    if (row) fight.push(...(row[2]?.(l) ?? [l]).map((text) => ({ icon: /bleeding/.test(text) ? "drop" : /^Ignores/.test(text) ? "shield" : row[1], text, tone: row[1] === "whetstone" && /so it/.test(text) ? "warn" as const : undefined })));
    else details.push({ icon: DETAIL.find(([is]) => is.test(l))?.[1] ?? "note", text: l });
  }
  return {
    name: e.name, icon: wareIcon(e.template, e), desc: e.desc, ...itemTags(e), tiles,
    sections: [{ title: e.weapon || e.armor ? "In a fight" : "Compared with yours", lines: fight }, { title: "Details", lines: details }].filter((x) => x.lines.length),
  };
}
