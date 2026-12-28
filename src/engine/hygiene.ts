/** Gameplay balance, not a medical simulation. Old saves start clean with ordinary-length hair. */
import type { AreaState } from "./state";
import type { Entity, Hygiene } from "./types";
import { agree, contractedBe, pronoun } from "./pronouns";

export const HYGIENE = { dirtPerActiveHour: 2, searchDirt: 5, grimyAt: 70, hairMmPerHour: 0.02, actionCooldownMs: 15_000 };
export function hygieneOf(e: Entity): Hygiene { return e.hygiene ?? { dirt: 0, blood: 0, hairMm: 80 }; }
export function changeHygiene(s: AreaState, e: Entity, dirt = 0, blood = 0): void {
  if (!e.player) return;
  const h = e.hygiene ??= { ...hygieneOf(e) };
  h.dirt = Math.max(0, Math.min(100, h.dirt + dirt));
  h.blood = Math.max(0, Math.min(100, h.blood + blood));
  s.touch(e);
}
export function advanceHygiene(s: AreaState, e: Entity, activeHours: number): void {
  if (!e.player?.online || activeHours <= 0) return;
  changeHygiene(s, e, e.conditions?.resting ? 0 : HYGIENE.dirtPerActiveHour * activeHours);
  e.hygiene!.hairMm = Math.min(600, e.hygiene!.hairMm + HYGIENE.hairMmPerHour * activeHours);
}
export function hygieneHealing(e: Entity): number { return hygieneOf(e).dirt >= HYGIENE.grimyAt ? 0.75 : 1; }
export function hairWords(e: Entity): string {
  const mm = hygieneOf(e).hairMm;
  return mm < 2 ? "a shaved head" : mm < 15 ? "closely cropped hair" : mm < 60 ? "short hair" : mm < 150 ? "medium-length hair" : mm < 300 ? "long hair" : "very long hair";
}
export function hygieneDescription(e: Entity, self = false, now = e.updatedAt): string {
  if (!e.player) return "";
  const h = hygieneOf(e), be = self ? "You're" : contractedBe(e);
  const grime = h.dirt >= 70 ? "thick with grime" : h.dirt >= 25 ? "dirty" : h.dirt >= 5 ? "a little dusty" : "clean";
  return `${be} ${grime}${h.blood >= 50 ? " and heavily bloodstained" : h.blood >= 10 ? " and bloodstained" : h.blood > 0 ? " with a few blood spots" : ""}. ${self ? "You have" : agree(e, "has", "have")} ${hairWords(e)}.${(e.statuses?.wet?.until ?? 0) > now ? ` ${self ? "Your" : pronoun(e, "determiner", true)} clothes are soaked.` : ""}${(e.statuses?.chilled?.until ?? 0) > now ? ` ${be} shivering.` : ""}`;
}
export function hygieneChips(e: Entity): { id: string; name: string; kind: "status" | "debuff"; note: string }[] {
  if (!e.player) return [];
  const h = hygieneOf(e), chips: ReturnType<typeof hygieneChips> = [];
  if (h.dirt >= 25) chips.push({ id: "dirty", name: h.dirt >= 70 ? "grimy" : "dirty", kind: h.dirt >= 70 ? "debuff" : "status", note: h.dirt >= 70 ? "Heavy grime reduces natural and sleep healing by 25%. Wash or bathe; soap cleans more thoroughly." : "Dust and dirt cling to you. Wash or bathe to clean up." });
  if (h.blood >= 10) chips.push({ id: "bloody", name: "bloodstained", kind: "status", note: "Visible blood on your skin and clothes. Washing removes stains, but does not stop bleeding." });
  return chips;
}
