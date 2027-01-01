/**
 * What an item is called. `name` is what every line of text uses, and it's kept short: what the
 * thing is and its colour ("a green .30-06 ridge rifle"). Its grade and what's been fitted to it
 * are shown beside it as labels and icons, or listed when it's looked at, never in the name.
 *
 * Somebody can give one thing a name of its own. Then `name` is that ("Sally"), attrs.called marks
 * it, and attrs.plain keeps what it is. Nothing about how a thing works may be read from a given
 * name: ask `plainName`, or a pistol called Shotgun is one.
 */
import { TEMPLATES } from "./content";
import { FIREARM_SHORT } from "./firearms";
import type { Entity } from "./types";

type Named = Pick<Entity, "name"> & Partial<Pick<Entity, "template" | "attrs">>;

const ARTICLE = /^(?:an?|the|some)\s+/i;
const GRADE = /^((?:an?|the|some) (?:(?:pair|length|coil) of )?)(?:fine|superior|exceptional|superb|legendary) /i;
export const bareName = (name: string) => name.replace(ARTICLE, "");

/** Gear you'd choose between, and so worth telling apart by more than its name. */
export const isGear = (i: Pick<Entity, "weapon" | "armor" | "wearable" | "lamp" | "radio">) => !!(i.weapon || i.armor || i.wearable || i.lamp || i.radio);

/** The name somebody gave it, if they did. */
export const givenName = (e: Named | undefined): string | undefined => e?.attrs?.called as string | undefined;

/** What it is, whatever it's called: "a green .30-06 ridge rifle". */
export const plainName = (e: Named): string => (e.attrs?.plain as string | undefined) ?? e.name;

export function setPlain(e: Entity, name: string): void {
  if (givenName(e)) e.attrs!.plain = name; else e.name = name;
}

/** What goes under a given name: ".30-06 ridge rifle". */
export const typeName = (e: Named): string => bareName((e.attrs?.plainName as string | undefined) ?? plainName(e));

/** The shortest that still says what it is, for the middle of a fight: "ridge rifle". */
export function shortType(e: Named): string {
  const set = FIREARM_SHORT[e.template ?? ""];
  if (set && !e.attrs?.was) return set;
  return typeName(e).replace(/ \(.*\)$/, "").replace(/^(?:length|pair|piece|coil) of /i, "").split(/ (?:with|of|made|for|from) /)[0]!
    .replace(/^\.?\d[\w.]*(?:-gauge|mm)? (?=\S)/, "");
}

/** "Sally" of "Sally, Queen of the Hill". */
export const calledShort = (e: Named): string | undefined => givenName(e)?.split(",")[0];

/** For anyone who mightn't know: "Sally, the ridge rifle". Anything else is as it stands. */
export function introduce(e: Named): string {
  const called = givenName(e);
  return called ? `${called}${called.includes(",") ? "" : `, the ${shortType(e)}`}` : e.name;
}

/** For a closer look: "Sally, a green .30-06 ridge rifle". */
export function described(e: Named): string {
  const called = givenName(e);
  return !called ? e.name : called.includes(",") ? `${called} (${plainName(e)})` : `${called}, ${plainName(e)}`;
}

/** With its grade, where there's nothing beside it to show one: "a fine green .30-06 ridge rifle". */
export function inFull(e: Named & Pick<Entity, "quality" | "weapon" | "armor" | "wearable" | "lamp" | "radio">): string {
  const tier = e.quality?.tier;
  if (givenName(e) || !tier || tier === "common" || !isGear(e) || !/^(?:an?|some) /i.test(e.name)) return introduce(e);
  return `${/^some/i.test(e.name) ? "some" : tier === "exceptional" ? "an" : "a"} ${tier} ${bareName(e.name)}`;
}

/** "your ridge rifle", or "Sally". */
export const yours = (e: Named): string => calledShort(e) ?? `your ${shortType(e)}`;

/** The same at full length, for outside a fight: "your green .30-06 ridge rifle". */
export const yourOwn = (e: Named): string => givenName(e) ?? `your ${bareName(e.name).replace(/^(?:length|coil|roll|handful|stick|sheet|box|can|lump|bunch) of /, "")}`;

/** Commas come straight out of names people type, so "Sally, the ridge rifle" can be said as such. */
export function cleanGiven(name: string): string {
  return name.replace(/[^\p{L}\p{N}', .&-]/gu, "").replace(/\s+/g, " ").replace(/ ,/g, ",").replace(/^[ ,.'-]+|[ ,.-]+$/g, "").trim().slice(0, 40).trim();
}

/** Call it this from now on, or, with nothing, by what it is again. Says what it ended up as. */
export function giveName(e: Entity, name: string): string | undefined {
  const plain = plainName(e), at = (e.attrs ??= {});
  let called = cleanGiven(name);
  // "Sally, the ridge rifle" is Sally; the rest is said for her.
  const [head, tail] = called.split(/, the /i);
  if (head && tail && tail.toLowerCase().split(" ").every((w) => plain.toLowerCase().split(" ").includes(w))) called = head;
  if (!called) { delete at.called; delete at.plain; e.name = plain; return undefined; }
  called = called[0]!.toUpperCase() + called.slice(1);
  at.called = called; at.plain = plain; e.name = called;
  return called;
}

/** Things saved when names still carried grades and everything fitted, or a given name had replaced the thing's own. */
export function tidySavedName(e: Entity, recolor: (e: Entity) => void): void {
  if (e.kind !== "item" || !e.attrs && !e.quality) return;
  const at = e.attrs, gear = isGear(e), old = at?.givenName as string | undefined;
  const ungraded = (n: string) => (gear && e.quality && !GRADE.test(TEMPLATES[e.template ?? ""]?.name ?? "") ? n.replace(GRADE, "$1").replace(/^an? (?=(.))/i, (_, c: string) => (/[aeiou]/i.test(c) ? "an " : "a ")) : n);
  if (at && old !== undefined) {
    delete at.givenName; delete at.plainName;
    if (ARTICLE.test(e.name) && e.name !== old && !/^The /.test(e.name)) at.was = old; // described afresh, not named
    else {
      const own = new Set([...(TEMPLATES[e.template ?? ""]?.keywords ?? []), ...old.toLowerCase().split(/[^a-z0-9'-]+/)]);
      const given = new Set(e.name.toLowerCase().split(/[^a-z0-9'-]+/));
      e.keywords = e.keywords.filter((k, n) => n === 0 || own.has(k) || !given.has(k));
      at.called = e.name; at.plain = ungraded(old);
    }
  }
  if (!ARTICLE.test(plainName(e))) return;
  if (typeof at?.plainName === "string") { setPlain(e, ungraded(at.plainName)); delete at.plainName; }
  else setPlain(e, ungraded(plainName(e)));
  if (at?.mods) recolor(e);
}
