/**
 * Fitness: how well somebody's body does the work of recovering. 0 to 100; everybody starts at
 * `config.fitness.base`, where it changes nothing, and it never goes below that.
 *
 * - Getting about builds it slowly, up to a point. Exercise (exercise.ts) builds it quickly, and further.
 * - Hours in the world without exertion wear it away. Time logged out doesn't count, nor a long time idle.
 * - The fitter you are, the faster energy and HP come back, and the more energy there is in a meal.
 */
import { HOUR } from "./config";
import { t } from "./markup";
import type { AreaState, Out } from "./state";
import { stacksOf } from "./statuses";
import type { Entity, PlayerProps } from "./types";

export const fitnessOf = (s: AreaState, p: Entity): number => p.player?.fitness?.level ?? s.config.fitness.base;

function record(s: AreaState, p: Entity, now: number): NonNullable<PlayerProps["fitness"]> {
  const { base } = s.config.fitness;
  return (p.player!.fitness ??= { level: base, exertedAt: now, told: base });
}

/** 0 at the starting point, 1 at the very top. */
function shape(s: AreaState, p: Entity): number {
  const { base } = s.config.fitness;
  return Math.max(0, (fitnessOf(s, p) - base) / (100 - base));
}

/** Times the usual rate that energy comes back. */
export const energyVigor = (s: AreaState, p: Entity, now: number): number =>
  (1 + shape(s, p) * s.config.fitness.energyBonus) * (1 + stacksOf(p, "nourished", now) * s.config.diet.energyBonus);
/** Times the usual rate that wounds heal. */
export const healingVigor = (s: AreaState, p: Entity, now: number): number =>
  p.player ? (1 + shape(s, p) * s.config.fitness.healBonus) * (1 + stacksOf(p, "nourished", now) * s.config.diet.healBonus) : 1;
/** Times the energy in a meal: what a good metabolism makes of it. */
export const metabolism = (s: AreaState, p: Entity): number => 1 + shape(s, p) * s.config.fitness.foodBonus;

/** Say so when it's changed enough to notice, and not again for going back and forth over the line. */
function notice(s: AreaState, p: Entity, out: Out | undefined): void {
  const f = p.player!.fitness!, step = Math.floor(f.level / 10) * 10;
  if (step > f.told) {
    f.told = step;
    out?.to(p.id, t("good", step >= 80 ? "You feel as if you could run all day." : step >= 50 ? "You're in better shape than you've been in years." : "You're getting fitter. Everything's a little easier."));
  } else if (f.level < f.told - 5) {
    f.told = Math.max(s.config.fitness.base, step);
    out?.to(p.id, "You've been sitting about too much lately. You're not as fit as you were.");
  }
}

/** Build fitness by `gain` (what it's worth at the starting point), less and less toward `most`. */
export function train(s: AreaState, p: Entity, gain: number, most: number, now: number, out?: Out): void {
  if (!p.player) return;
  const f = record(s, p, now), { base } = s.config.fitness;
  f.exertedAt = Math.max(f.exertedAt, now);
  if (f.level < most) f.level = Math.min(most, f.level + gain * (most - f.level) / (most - base));
  notice(s, p, out);
  s.touch(p);
}

/** Energy spent on getting about keeps you in shape. */
export function exert(s: AreaState, p: Entity, energy: number, now: number, out?: Out): void {
  if (energy > 0) train(s, p, energy * s.config.fitness.perEnergy, s.config.fitness.activeMost, now, out);
}

/** Time in the world, from `start` to `now`: it fades if they've not exerted themselves for a while. */
export function advanceFitness(s: AreaState, p: Entity, start: number, now: number, out: Out): void {
  if (!p.player) return;
  const f = record(s, p, start), c = s.config.fitness;
  const from = Math.max(start, f.exertedAt + c.fadeAfterHours * HOUR);
  const to = Math.min(now, (p.player.activeAt ?? start) + c.fadeIdleHours * HOUR);
  if (to <= from || f.level <= c.base) return;
  f.level = Math.max(c.base, f.level - (to - from) / HOUR * c.fadePerHour);
  notice(s, p, out);
}

/** Time away stands still for it. */
export function pauseFitness(p: Entity, ms: number): void {
  if (p.player?.fitness) p.player.fitness.exertedAt += ms;
}
