/** Attribution requires an awake observer who can actually identify the actor at the time. */
import { TEMPLATES } from "./content";
import { lightNow } from "./light";
import { isAlive, isAwake, type AreaState } from "./state";
import { canSee } from "./stealth";
import type { Entity } from "./types";

export function observes(s: AreaState, observer: Entity, actor: Entity, now: number, target?: Entity): boolean {
  return observer.id !== actor.id && observer.loc.area === s.area.id && actor.loc.area === s.area.id
    && !observer.attrs?.afar && (!actor.attrs?.afar || !!actor.concealment?.observers[observer.id]?.detected) && isAlive(observer) && (observer.stats?.hp ?? 1) > 0
    && isAwake(observer, now) && observer.conditions?.resting !== "sleep"
    && (observer.kind !== "player" || !!observer.player?.online)
    && lightNow(s, now).level !== "dark" && canSee(s, observer, actor, now)
    && (!target || target.loc.area === s.area.id && canSee(s, observer, target, now));
}

/** Animals cannot carry an identified account to people. The victim is not an independent witness. */
export function witnessesOf(s: AreaState, actor: Entity, now: number, victim?: Entity): Entity[] {
  return s.here().filter(w => w.id !== victim?.id
    && (w.kind === "player" || w.kind === "npc" && !!w.npc
      && !["prey", "predator", "livestock"].includes(w.npc.role ?? "")
      && (w.npc.moralCode ?? TEMPLATES[w.template ?? ""]?.npc?.moralCode) !== "feral")
    && observes(s, w, actor, now, victim));
}
