/** How fast energy and health come back, for the simulation (sim.ts, idle.ts) and the progress rings (ui.ts). */
import { energyVigor, healingVigor } from "./fitness";
import { hygieneHealing } from "./hygiene";
import { meditationRate } from "./meditation";
import { placeOf } from "./shelter";
import type { AreaState } from "./state";
import type { Entity } from "./types";

/** Energy per game hour: gained while resting, sleeping or meditating, lost otherwise. `byFire`: beside a controlled fire. */
export function energyRate(s: AreaState, p: Entity, now: number, byFire: boolean): number {
  const ec = s.config.energy, mode = p.conditions?.resting;
  if (!mode) return -ec.drainPerHour;
  const fire = byFire ? ec.fireRestPerHour : 0;
  if (mode === "meditate") return meditationRate(s, p) * energyVigor(s, p, now) + fire;
  // A roof, a safe camp, or a fire to sleep by. Bedding or a warm cloak helps a little, most of all sleeping rough.
  const dry = byFire || placeOf(s, p).cover !== "open" || !!s.area.safe;
  const warmth = Math.min(3, Math.max(0, ...s.held(p.id).map((i) => typeof i.attrs?.warmth === "number" ? i.attrs.warmth : 0)));
  return (mode === "sleep" ? ec.sleepPerHour : ec.restPerHour) * (dry ? ec.shelterMult : 1) * (1 + warmth * (dry ? 0.05 : 0.1)) * energyVigor(s, p, now) + fire;
}

/** The same while idle, away, or doing something quiet. */
export const idleEnergyRate = (s: AreaState, p: Entity, now: number): number => s.config.idle.energyPerHour * energyVigor(s, p, now);

/** HP per game hour, with nothing stopping it. `idle`: they've stopped typing, or gone. */
export function healRate(s: AreaState, e: Entity, now: number, idle = false): number {
  const { health, energy } = s.config, mode = e.conditions?.resting;
  if (!e.player) return health.npcRegenPerHour * hygieneHealing(e);
  const base = mode === "sleep" ? health.regenPerHour + energy.sleepHealPerHour
    : mode ? health.regenPerHour + energy.restHealPerHour
    : idle ? Math.max(health.regenPerHour, s.config.idle.healPerHour) : health.regenPerHour;
  return base * hygieneHealing(e) * healingVigor(s, e, now);
}
