import { coldProtection, gearBonus, wornGear } from "./carry";
import { HOUR } from "./config";
import { campfireHere } from "./fire";
import { placeOf } from "./shelter";
import type { AreaState, Out } from "./state";
import { hasStatus } from "./statuses";
import type { Entity } from "./types";

/** Shared by stationary simulation, travel, and the recovery display. */
export function weatherExposure(s: AreaState, e: Entity, now: number, travelling = false) {
  const neutral = { energyDrain: 0, coldDamage: 0, hungerMult: 1, thirstMult: 1 };
  const w = s.weather, cfg = s.config.weather;
  const cover = travelling ? "open" : placeOf(s, e).cover;
  if (!w || cover === "inside") return neutral;
  const insulation = coldProtection(s, e);
  const waterproof = wornGear(s, e).some(i => i.attrs?.waterproof || i.template === "rain_poncho");
  const raining = cover === "open" && ["rain", "drizzle", "storm"].includes(w.condition) && !waterproof;
  const wet = raining || hasStatus(e, "wet", now);
  const warmed = hasStatus(e, "warm", now) || !travelling && !!campfireHere(s);
  const windChill = Math.min(8, Math.max(0, w.windKph - 10) / 10);
  const air = cover === "open" ? w.feelsLikeC ?? w.tempC - (w.tempC < 10 ? windChill : 0) : w.tempC;
  const bedding = !travelling && e.conditions?.resting ? Math.min(3, Math.max(0, ...s.held(e.id).map(i => Number(i.attrs?.warmth ?? 0)))) : 0;
  const felt = air + insulation * 20 + bedding * 3 - (wet ? 5 : 0);
  const cold = warmed ? 0 : Math.min(3, Math.max(0, cfg.coldBelowC - felt) / 10);
  const heat = Math.max(w.tempC, w.feelsLikeC ?? w.tempC);
  const shade = Math.min(0.9, gearBonus(s, e, "shade"));
  return {
    energyDrain: cold * cfg.coldEnergyPerHour + (raining ? cfg.rainEnergyPerHour : 0),
    coldDamage: cold * cfg.coldDamagePerHour,
    hungerMult: !warmed && air <= cfg.coldBelowC ? 1 + (cfg.coldHungerMult - 1) * (1 - insulation) : 1,
    thirstMult: heat >= cfg.hotAboveC ? 1 + (cfg.hotThirstMult - 1) * (1 - shade) * Math.min(2, 1 + (heat - cfg.hotAboveC) / 15) : 1,
  };
}

export function coldInjury(s: AreaState, e: Entity, hours: number, coldDamage: number): boolean {
  return coldDamage > 0 && (e.conditions?.coldExposure?.hours ?? 0) + hours > s.config.weather.coldGraceMinutes / 60;
}

/** Gradual, persistent exposure. Recovery is possible; cold alone never takes the last HP. */
export function advanceCold(s: AreaState, e: Entity, now: number, hours: number, out: Out, travelling = false): void {
  if (!e.player || !e.stats || e.stats.hp <= 0 || hours <= 0) return;
  const { coldDamage } = weatherExposure(s, e, now, travelling);
  const exposure = e.conditions?.coldExposure;
  if (!coldDamage) {
    if (exposure) {
      exposure.hours = Math.max(0, exposure.hours - hours * 2);
      if (!exposure.hours) delete e.conditions!.coldExposure;
    }
    return;
  }
  const cold = (e.conditions ??= {}).coldExposure ??= { hours: 0 };
  const before = cold.hours, grace = s.config.weather.coldGraceMinutes / 60;
  cold.hours = Math.min(24, before + hours);
  const hurtHours = Math.max(0, before + hours - grace) - Math.max(0, before - grace);
  if (hurtHours > 0) {
    const hp = e.stats.hp + (e.stats.hpCarry ?? 0);
    const next = Math.max(Math.min(1, hp), hp - hurtHours * coldDamage);
    e.stats.hp = Math.floor(next);
    e.stats.hpCarry = next - e.stats.hp;
  }
  if (e.player.online && (cold.noticedAt === undefined || now - cold.noticedAt >= HOUR)) {
    out.to(e.id, hurtHours > 0
      ? "The cold is hurting you now. Find shelter or a fire, get dry, or put on warmer layers."
      : "You're losing warmth faster than your clothes can hold it. Shelter, a fire, or another layer would help.");
    cold.noticedAt = now;
  }
}
