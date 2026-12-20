import { attitudeOf } from "./relationships";
import { canSee } from "./stealth";
import { capitalize, isAlive, isAwake, type AreaState, type Out } from "./state";
import type { Entity } from "./types";

/** Stable identities, never ordinal names: losing one target must not select its neighbour. */
export function combatTargets(s: AreaState, me: Entity, now: number): Entity[] {
  if (s.area.safe) return [];
  return s.here().filter((e) => e.id !== me.id && !!e.stats && isAlive(e) && isAwake(e, now) && canSee(s, me, e, now)
    && (e.kind === "npc" ? e.npc?.owner !== me.name : e.kind === "player" && !!e.player?.online && !!e.player.pvp && !!me.player?.pvp && !(me.player.group && me.player.group === e.player.group)));
}

export interface ActionView {
  area: string;
  canAct: boolean;
  selected?: string;
  targets: { id: string; name: string; hp: number; maxHp: number; hostile: boolean; friendly?: boolean }[];
  repeat?: { line: string; label: string; combat: boolean; available: boolean; target?: string };
}

export function actionView(s: AreaState, me: Entity, now: number): ActionView {
  const targets = combatTargets(s, me, now).map((e) => ({
    id: e.id, name: e.name, hp: Math.max(0, Math.round(e.stats!.hp)), maxHp: e.stats!.maxHp,
    hostile: e.attrs?.target === me.id || (e.npc ? attitudeOf(e, me) === "hostile" : !!me.player?.recentAttackers?.some(a => a.id === e.id && a.area === s.area.id)),
    friendly: !!e.npc && attitudeOf(e, me) === "friendly" && e.attrs?.target !== me.id,
  })).sort((a, b) => Number(b.hostile) - Number(a.hostile));
  const selected = me.player?.combatTarget;
  const repeat = me.player?.repeatAction;
  const canAct = isAlive(me) && isAwake(me, now) && !me.conditions?.bound;
  return {
    area: s.area.id, canAct, targets,
    selected: selected?.area === s.area.id ? selected.id : undefined,
    repeat: repeat?.area === s.area.id ? { line: repeat.line, label: repeat.label, combat: !!repeat.target, target: repeat.target,
      available: canAct && (!repeat.target || targets.some((e) => e.id === repeat.target)) } : undefined,
  };
}

/** A death may change selection, never execute another attack or reset a cooldown. */
export function retargetAfterDeath(s: AreaState, deadId: string, now: number, out: Out): void {
  for (const me of s.onlinePlayers()) {
    const p = me.player!;
    if (p.combatTarget?.area !== s.area.id || p.combatTarget.id !== deadId) continue;
    const available = combatTargets(s, me, now).filter(e => e.id !== deadId && !e.conditions?.bound
      && (!e.npc || attitudeOf(e, me) !== "friendly" || e.attrs?.target === me.id));
    const next = (p.recentAttackers ?? []).filter(a => a.area === s.area.id)
      .map(a => available.find(e => e.id === a.id)).find((e): e is Entity => !!e);
    if (!next) continue;
    p.combatTarget = { id: next.id, area: s.area.id };
    if (p.repeatAction?.area === s.area.id && p.repeatAction.target === deadId) {
      const verb = p.repeatAction.line.split(/\s+/)[0]!;
      p.repeatAction = { line: `${verb} #${next.id}`, label: `${capitalize(verb)} ${next.name}`, area: s.area.id, target: next.id };
    }
    s.touch(me);
    out.to(me.id, `Target switched to ${next.name}, the most recent attacker still available.`);
  }
}
