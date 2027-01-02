import { factionOf } from "./factions";
import { shortName } from "./naming";
import { attitudeOf } from "./relationships";
import { voiceInDark } from "./light";
import { canSee } from "./stealth";
import { targetMark, type TargetMark } from "./targets";
import { repeatApplicable } from "./commands";
import { recoveryActions } from "./recovery-actions";
import { capitalize, isAlive, isAwake, type AreaState, type Out } from "./state";
import type { Entity } from "./types";
import { isAnimal } from "./world-actions";

/** Stable identities, never ordinal names: losing one target must not select its neighbour. */
export function combatTargets(s: AreaState, me: Entity, now: number): Entity[] {
  return s.here().filter((e) => e.id !== me.id && !!e.stats && isAlive(e) && isAwake(e, now) && canSee(s, me, e, now)
    && (!s.area.safe || isAnimal(e))
    && (e.kind === "npc" ? e.npc?.owner !== me.name : e.kind === "player" && !!e.player?.online && !!e.player.pvp && !!me.player?.pvp && !(me.player.group && me.player.group === e.player.group)));
}

export interface ActionView {
  area: string;
  canAct: boolean;
  /** Replaces normal quick actions while asleep, downed or otherwise unable to act. */
  recovery?: { label: string; cmd: string }[];
  selected?: string;
  /** Those after you first, then others against you, then everyone else. No health for somebody you can't make out. */
  targets: ({ id: string; name: string; hp: number; maxHp: number; hostile: boolean; friendly?: boolean } & Partial<TargetMark>)[];
  repeat?: { line: string; label: string; combat: boolean; available: boolean; target?: string };
  recent?: NonNullable<ActionView["repeat"]>[];
}

/** Store only five distinct actions, scoped to the current area. Views validate them without mutating state. */
export function rememberRecent(s: AreaState, me: Entity): void {
  const p = me.player, action = p?.repeatAction;
  if (!p || !action || action.area !== s.area.id) return;
  if (p.recentActions?.[0]?.line === action.line && p.recentActions[0].area === action.area) return;
  p.recentActions = [{ ...action }, ...(p.recentActions ?? []).filter(a => a.area === s.area.id && a.line !== action.line)].slice(0, 5);
  s.touch(me);
}

const urgency = (t: ActionView["targets"][number]) =>
  (t.after === "you" ? 8 : 0) + (t.hostile ? 4 : 0) + ({ hostile: 2, unknown: 1, neutral: 1, friendly: 0 })[t.stance ?? "neutral"];

export function actionView(s: AreaState, me: Entity, now: number): ActionView {
  const recovery = recoveryActions(me, now);
  const targets = (recovery ? [] : combatTargets(s, me, now)).map((e) => {
    const mark = targetMark(s, me, e, now), unseen = mark.stance === "unknown";
    return {
      id: e.id, name: voiceInDark(s, me, e, now) ?? shortName(s, me, e, now), ...mark,
      hp: unseen ? 0 : Math.max(0, Math.round(e.stats!.hp)), maxHp: unseen ? 0 : e.stats!.maxHp,
      hostile: !unseen && (e.attrs?.target === me.id || (e.npc ? attitudeOf(e, me) === "hostile" : !!me.player?.recentAttackers?.some(a => a.id === e.id && a.area === s.area.id))),
      friendly: !unseen && !!e.npc && e.attrs?.target !== me.id && (attitudeOf(e, me) === "friendly"
        // Ordinary folk, farm animals and a faction's own soldiers on duty don't call for a fight bar.
        || (["trader", "survivor", "livestock"].includes(e.npc.role ?? "") || !!factionOf(e)) && attitudeOf(e, me) === "neutral"),
    };
  }).sort((a, b) => urgency(b) - urgency(a));
  const selected = me.player?.combatTarget;
  const repeat = me.player?.repeatAction;
  const canAct = recovery === undefined;
  const label = (a: { label: string; target?: string }) => {
    const t = s.get(a.target);
    return t ? a.label.replace(t.name, () => shortName(s, me, t, now)) : a.label;
  };
  return {
    area: s.area.id, canAct, recovery, targets,
    selected: canAct && selected?.area === s.area.id ? selected.id : undefined,
    repeat: canAct && repeat?.area === s.area.id ? { line: repeat.line, label: label(repeat), combat: !!repeat.target, target: repeat.target,
      available: canAct && repeatApplicable(s, me, repeat, now) } : undefined,
    recent: (me.player?.recentActions ?? (repeat ? [repeat] : []))
      .filter(a => canAct && repeatApplicable(s, me, a, now))
      .map(a => ({ line: a.line, label: label(a), combat: !!a.target, target: a.target, available: true })),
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
