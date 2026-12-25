/** A small travel interruption after drinking while already hydrated; no stat effects. */
import { MINUTE } from "./config";
import { isAlive, isAwake, Out, type AreaState } from "./state";
import type { Entity } from "./types";

export const URINATION_REMINDER = "You need to urinate. Take a moment here: type 'urinate' or 'pee' before continuing.";

/** Repeated drinks neither postpone the reminder nor queue extra bathroom breaks. */
export function recordExtraDrink(s: AreaState, player: Entity, thirstBefore: number, now: number): void {
  if (!player.player || player.player.urination || thirstBefore > s.config.needs.urinationThirstBelow) return;
  player.player.urination = { dueAt: now + s.config.needs.urinationDelayMinutes * MINUTE };
  s.touch(player);
}

export function needsUrination(player: Entity, now: number): boolean {
  const dueAt = player.player?.urination?.dueAt;
  return dueAt !== undefined && now >= dueAt && isAlive(player);
}

export function noticeUrination(s: AreaState, player: Entity, now: number, out: Out): void {
  if (!needsUrination(player, now) || !player.player?.online || !isAwake(player, now) || player.player.urination!.notified) return;
  player.player.urination!.notified = true;
  s.touch(player);
  out.to(player.id, URINATION_REMINDER);
}

/** One quiet action, with no additional cooldown, cost, public announcement or penalty. */
export function urinate(s: AreaState, player: Entity, now: number): Out {
  const out = new Out();
  if (!needsUrination(player, now)) return out.to(player.id, "You don't need to urinate right now.");
  delete player.player!.urination;
  if (player.attrs?.searching) delete player.attrs.searching;
  s.touch(player);
  return out.to(player.id, "You stop for a moment to relieve yourself. You're ready to move on.");
}
