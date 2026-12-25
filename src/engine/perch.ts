/** Up on something that isn't a room of its own: a tree, a crane, the roof of a car. It ends when they move, climb down or go for somebody. */
import { AreaState, Out } from "./state";
import type { AreaId, Entity } from "./types";

export interface Perch { area: AreaId; name: string; height: number }

export function perchOf(s: AreaState, e: Entity): Perch | undefined {
  const p = e.attrs?.perch as Perch | undefined;
  return p?.area === s.area.id ? p : undefined;
}
export function takePerch(s: AreaState, e: Entity, name: string, height: number): void {
  (e.attrs ??= {}).perch = { area: s.area.id, name, height } satisfies Perch;
  s.touch(e);
}
export function leavePerch(s: AreaState, e: Entity): void {
  if (e.attrs?.perch) { delete e.attrs.perch; s.touch(e); }
}

/** "Climb down", when it's the tree you're up and not the stairs. */
export function climbDown(s: AreaState, me: Entity, line: string): Out | undefined {
  const up = perchOf(s, me);
  if (!up || !/^(?:(?:climb|get|come|jump|hop|go)(?: back)? down|descend|dismount|down)(?: (?:from|off) .+)?[.!]?$/i.test(line.trim())) return undefined;
  leavePerch(s, me);
  return new Out().to(me.id, `You climb down from ${up.name}.`).room(`${me.name} climbs down from ${up.name}.`, me.id);
}
