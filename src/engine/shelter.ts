/**
 * What's inside, what's outside, and what's in between: the one place that decides, for sleeping,
 * weather, fire and the game master alike.
 *
 * - A room is "inside" (walls and a roof: a building, a trailer, a cellar), "covered" (a roof but
 *   no walls: under a bridge, a belvedere) or "open". `AreaDef.within` gives the words for it
 *   ("under the bridge"); on an outdoor room it also says there's a roof (src/world/enclosures.ts).
 * - A person can be better off than the room they're in: asleep in the freight car on an open
 *   street, they're inside it. That's their `nook`, and it lasts as long as they stay put.
 */
import { shelterHere } from "./building";
import { campfireHere } from "./fire";
import type { AreaState } from "./state";
import type { AreaDef, Entity, Scenery } from "./types";

export type Cover = "inside" | "covered" | "open";

export interface Place {
  cover: Cover;
  /** "inside the freight car", "under the bridge", "indoors", "out in the open". Reads after "You're". */
  where: string;
  /** The rest of the room is outdoors, and only this spot isn't. */
  spot?: boolean;
}

/** A spot of somebody's own, within the room. */
export interface Nook { cover: "inside" | "covered"; where: string; at: number }

const the = (name: string) => name.replace(/^(?:a|an) /, "the ");

/** What the room itself is. */
export function coverOf(a: AreaDef): Cover {
  return !a.outdoor ? "inside" : a.within ? "covered" : "open";
}

/** The spot this person has crawled into, for as long as they're lying in it. */
export function nookOf(e: Entity | undefined): Nook | undefined {
  return e?.conditions?.resting ? e.attrs?.nook as Nook | undefined : undefined;
}

/** Where somebody is: their own spot first, then whatever's been put up here, then the room. */
export function placeOf(s: AreaState, who?: Entity): Place {
  const a = s.area, nook = nookOf(who), cover = coverOf(a);
  if (cover === "inside") return { cover, where: a.within ?? (underground(a) ? "underground" : "indoors") };
  if (nook) return { cover: nook.cover, where: nook.where, spot: true };
  const here = s.here();
  const building = here.find(e => (e.construction?.rooms ?? 0) > 0);
  if (building) return { cover: who?.conditions?.resting ? "inside" : "covered", where: `${who?.conditions?.resting ? "inside" : "under the roof of"} ${the(building.name)}`, spot: true };
  // One tent keeps the rain off everybody camped here, but you're only in it when you lie down.
  if (who?.conditions?.resting && here.some((e) => e.template === "pitched_tent")) return { cover: "inside", where: "inside the tent", spot: true };
  if (cover === "covered") return { cover, where: a.within! };
  if (here.some((e) => e.template === "lean_to")) return { cover: "covered", where: "under the lean-to", spot: true };
  if (here.some((e) => e.template === "pitched_tent")) return { cover: "covered", where: "by the tent", spot: true };
  if (shelterHere(s)) return { cover: "covered", where: "under cover", spot: true };
  return { cover, where: "out in the open" };
}

/** Rain and snow can't fall on the room itself. */
export const roofed = (s: AreaState): boolean => coverOf(s.area) !== "open";

/** Good enough to rest properly: a roof of some kind, safe ground, or a fire. */
export function sheltered(s: AreaState, who?: Entity): boolean {
  return placeOf(s, who).cover !== "open" || !!s.area.safe || !!campfireHere(s);
}

export function underground(a: AreaDef): boolean {
  return a.environment?.terrain === "underground";
}

// ---------- Scenery you can get into ----------

const ENTER = /\b(freight cars?|box ?cars?|passenger cars|relief cars|dead train|stalled streetcar|semi-trailers?|trailers?|campers?|rvs?|tents?|cave|cars?|vans?|trucks?|semis?|station wagon|bus|taxis?|jeeps?|traffic|wrecks?|sheds?|barn|cabin|hut|jam)\b/i;
const UNDER = /\b(shelter|overhang|awnings?|pavilion|bandstand|platform|pole barn|porch(?:es)?|hollow|canopy|gazebo|blind)\b/i;

/** Where lying down in this piece of scenery puts you, if it has a roof at all. */
export function nookIn(sc: Scenery, at: number): Nook | undefined {
  const text = `${sc.name} ${sc.keywords[0] ?? ""}`;
  if (UNDER.test(text)) return { cover: "covered", where: `${/platform|porch/i.test(text) ? "on" : /hollow|blind|shelter/i.test(text) ? "in" : "under"} ${the(sc.name)}`, at };
  if (!ENTER.test(text)) return undefined;
  // "the semi-trailers" is a row of them; you're in one.
  const many = /\b(semi-trailers|trailers|passenger cars|relief cars|cars|vans|trucks|semis|taxis|jeeps|wrecks|tents|sheds|jammed trucks|campers)$/i.exec(sc.name);
  return { cover: "inside", where: `inside ${/traffic/.test(sc.name) ? "a car in the traffic" : many ? `one of ${the(sc.name)}` : the(sc.name)}`, at };
}

/** A dry place in the open to lie down in without being told: never someone's car, or their tent. */
export function dryNook(s: AreaState, at: number): Nook | undefined {
  if (coverOf(s.area) !== "open" || s.area.safe || placeOf(s).cover !== "open") return undefined;
  const sc = (s.area.scenery ?? []).find((x) => !x.talk?.length && !x.entrance && !shut(x) && /\b(freight car|bus shelter|shelter|overhang|cave|sleeping hollow|pavilion|bandstand|semi-trailers|dead train)\b/i.test(x.name));
  return sc && nookIn(sc, at);
}

/** Nailed, wired or rusted shut, by its own account. */
export const shut = (sc: Scenery): boolean => /\b(?:twisted|rusted|welded|nailed|wired|chained) shut\b/i.test(sc.desc);
