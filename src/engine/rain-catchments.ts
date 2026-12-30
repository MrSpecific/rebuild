import { HOUR } from "./config";
import { roofed } from "./shelter";
import type { AreaState } from "./state";
import type { Entity } from "./types";

export const CATCHMENTS: Record<string, { holds: number; perHour: number }> = {
  rain_barrel: { holds: 12, perHour: 1.5 },
  tarp_catchment: { holds: 6, perHour: 0.75 },
};
export const isCatchment = (e: Entity) => !!CATCHMENTS[e.template ?? ""];
export const catchmentsHere = (s: AreaState) => s.here().filter(isCatchment);
export const catchmentWords = /^(?:(?:the|a|rain|tarp)\s+)*(?:barrel|catchment|collector)$/;

/** Intersect the time left unattended with the host's weather history, including dry spells. */
export function rainHours(s: AreaState, from: number, now: number): number {
  if (roofed(s) || now <= from) return 0;
  const wetNow = (s.weather?.tempC ?? 1) > 0 && ["drizzle", "rain", "storm"].includes(s.weather?.condition ?? "");
  const history = s.rainHistory;
  if (!history) return wetNow ? Math.min(12, (now - from) / HOUR) : 0;
  let wet = 0;
  for (let i = 0; i < history.wet.length; i++) {
    if (!history.wet[i]) continue;
    const start = history.start + i * history.step;
    wet += Math.max(0, Math.min(now, start + history.step) - Math.max(from, start));
  }
  const end = history.start + history.wet.length * history.step;
  if (wetNow) wet += Math.min(12 * HOUR, Math.max(0, now - Math.max(from, end)));
  return wet / HOUR;
}
