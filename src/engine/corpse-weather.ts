import { HOUR } from "./config";
import { isBody, type AreaState } from "./state";
import type { Entity } from "./types";

/** Biological age never runs backwards when a body freezes or thaws. */
export function corpseAgeHours(s: AreaState, body: Entity, now: number): number {
  const d = body.decay;
  if (!d) return 0;
  const at = d.agedAt ?? Math.max(d.startedAt, body.updatedAt);
  const previous = d.agedHours ?? Math.max(0, (at - d.startedAt) / HOUR);
  const temp = s.area.outdoor ? s.weather?.tempC : undefined;
  const rate = temp === undefined ? 1 : temp <= 0 ? 0.15 : temp < 8 ? 0.4 : temp >= 30 ? 1.5 : 1;
  return previous + Math.max(0, now - at) / HOUR * rate;
}

export function freshCorpse(s: AreaState, body: Entity, now: number): boolean {
  return !body.decay || (isBody(body) ? corpseAgeHours(s, body, now) : (now - body.decay.startedAt) / HOUR) < s.config.decay.corpseFreshHours;
}
