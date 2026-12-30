// Idle and away time. A player who stops typing, or logs out, slowly gets their breath back:
// energy returns quickly, HP a little faster than on your feet, and hunger and thirst creep up at a fraction of
// the normal rate, never far enough to matter (config.idle).

import { HOUR, MINUTE } from "./config";
import { t } from "./markup";
import { addHp, isAlive, isAwake, type AreaState } from "./state";
import { healingStopped } from "./statuses";
import { duelling, engaged } from "./tactics";
import type { Entity } from "./types";
import { tripOf } from "./trips";
import { pauseNeedPressure } from "./need-pressure";
import { pauseFitness } from "./fitness";
import { healRate, idleEnergyRate } from "./recovery";

/** Quiet commands still count as attention, but let the player catch their breath. */
export function recordActivity(s: AreaState, p: Entity, now: number, quiet = false): void {
  if (!p.player) return;
  p.player.activeAt = now;
  if (quiet) p.player.quietAt = now;
  else delete p.player.quietAt;
  s.touch(p);
}

function busy(s: AreaState, p: Entity, now: number): boolean {
  return !!tripOf(s, p) || !!p.attrs?.searching || s.here().some(e => e.id !== p.id && isAlive(e) && isAwake(e, now) && !e.conditions?.bound
    && (e.npc && e.attrs?.target === p.id || duelling(s, p, e, now) || engaged(s, p, e, now)));
}

/** The game time this connected player went idle, or undefined if they're active (or being fought). */
export function idleSince(s: AreaState, p: Entity, now: number): number | undefined {
  const active = p.player?.activeAt;
  if (!p.player?.online || active === undefined) return undefined;
  const from = active + s.config.idle.afterMinutes * MINUTE;
  if (now <= from) return undefined;
  return busy(s, p, now) ? undefined : from;
}

/** Energy-only recovery; talking and sorting gear do not grant the other benefits of being away. */
export function passiveEnergySince(s: AreaState, p: Entity, now: number): number | undefined {
  if (!p.player?.online || busy(s, p, now)) return undefined;
  const idle = idleSince(s, p, now), quiet = p.player.quietAt;
  if (quiet === undefined || quiet > now) return idle;
  return idle === undefined ? quiet : Math.min(quiet, idle);
}

/** Hunger or thirst after some idle hours: a slow rise that stops at the cap (and never lowers what's there). */
export function idleNeed(s: AreaState, value: number, perHour: number, hours: number): number {
  const { needsMult, needsCap } = s.config.idle;
  return Math.max(value, Math.min(needsCap, value + perHour * needsMult * hours));
}

/** Bring a logged-out player up to `now`: rest for the body, a little hunger and thirst, nothing else. */
export function advanceAway(s: AreaState, p: Entity, now: number): void {
  const start = p.updatedAt;
  const hours = (now - start) / HOUR;
  if (hours <= 0) return;
  p.updatedAt = now;
  pauseFitness(p, now - start);
  const cold = p.conditions?.coldExposure;
  if (cold) {
    cold.hours = Math.max(0, cold.hours - hours * 2);
    if (!cold.hours) delete p.conditions!.coldExposure;
  }
  s.touch(p);
  if (!p.needs || !p.stats || !isAlive(p)) return;
  const cfg = s.config;
  const fed = p.needs.hunger < 100 && p.needs.thirst < 100;
  p.needs.hunger = idleNeed(s, p.needs.hunger, cfg.needs.hungerPerHour, hours);
  p.needs.thirst = idleNeed(s, p.needs.thirst, cfg.needs.thirstPerHour, hours);
  p.needs.energy = Math.min(100, (p.needs.energy ?? 100) + idleEnergyRate(s, p, start) * hours);
  if (fed && p.stats.hp > 0 && !healingStopped(p, start)) addHp(p, healRate(s, p, start, true) * hours);
  pauseNeedPressure(s, p, now);
}

/** What the time away did, for the login message. Clears the record. */
export function awaySummary(s: AreaState, p: Entity): string | undefined {
  const was = p.player?.away;
  if (!was) return undefined;
  delete p.player!.away;
  s.touch(p);
  const energy = Math.round((p.needs?.energy ?? 100) - was.energy);
  const hp = Math.round((p.stats?.hp ?? 0) - was.hp);
  const gains = [energy >= 5 ? `+${energy} energy` : "", hp >= 1 ? `+${hp} HP` : ""].filter(Boolean);
  return gains.length ? t("good", `You rested while you were away: ${gains.join(", ")}.`) : undefined;
}
