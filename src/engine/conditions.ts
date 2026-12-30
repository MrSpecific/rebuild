/**
 * What the hour and the weather do to a person's chances: how far you can see, how well you can
 * hear, what the ground gives away, and how all that bears on searching, hiding, sneaking,
 * tracking, shooting and fishing. Every number is in `config.conditions`, added to a d20.
 *
 * Nothing here is explained to players as numbers. They get a reason in the words of the place
 * when it mattered ("The snow hides most of the ground."), and can work out the rest.
 */
import { weatherWind } from "./weather-details";
import { dayCycle } from "./daylight";
import { can } from "./capabilities";
import { darkOtherwise, lightNow } from "./light";
import { roofed } from "./shelter";
import type { AreaState } from "./state";
import type { Entity } from "./types";

export interface Conditions {
  /** Added to anyone's roll to see somebody hidden, and to hear them. */
  sight: number;
  sound: number;
  /** Added to a search, reading tracks, a shot, and a cast. */
  search: number;
  track: number;
  shot: number;
  fish: number;
  /** What stands in the way of looking, and what covers somebody hiding: the strongest reason of each. */
  why?: string;
  cover?: string;
}

type Effect = Partial<Record<"sight" | "sound" | "search" | "track" | "shot" | "fish", number>>;

const WHY: Record<string, { why?: string; cover?: string }> = {
  dark: { why: "It's too dark to see what you're doing.", cover: "The dark does most of the work for you." },
  pitch: { why: "You're working by touch, and touch isn't telling you much.", cover: "Nobody could find you in this without falling over you." },
  fog: { why: "The fog keeps closing in over whatever you're looking at.", cover: "The fog shuts behind you like a door." },
  rain: { why: "The rain keeps getting in your eyes.", cover: "The rain covers any sound you make." },
  storm: { why: "You can hardly stand up in this, let alone look for things.", cover: "Nobody could hear you over this storm." },
  snow: { why: "Fresh snow settles on everything as you look.", cover: "The falling snow blurs you out." },
  lying: { why: "The snow hides most of the ground." },
  deep: { why: "Whatever's here is under deep snow." },
  twilight: { cover: "The light's going, and you go with it." },
  poorVisibility: { why: "The murk makes it hard to pick out a target.", cover: "The poor visibility hides your outline." },
  denseFog: { why: "The dense fog swallows everything a short way ahead.", cover: "The fog swallows your outline." },
  ice: { why: "The ice makes it hard to keep your footing." },
  wind: { cover: "The wind takes any sound you make." },
};

/** What's going on here that bears on eyes and ears, by the names used in `config.conditions`. */
export function conditionsNow(s: AreaState, now: number): string[] {
  const out: string[] = [];
  const cycle = dayCycle(now), w = s.weather, g = s.ground;
  const light = lightNow(s, now);
  if (light.level === "dark") out.push(light.pitch ? "pitch" : "dark");
  if (light.level === "dim" && (cycle.dark || !s.area.outdoor)) out.push("dim");
  if (!s.area.outdoor) {
    if (w && (w.condition === "storm" || w.condition === "rain")) out.push("roofRain");
    return out;
  }
  if (cycle.dark) { out.push("quiet"); if (light.from && light.from !== "moon" && light.from !== "lightning") out.push("lamplight"); }
  else if (cycle.phase !== "day") out.push("twilight");
  else if (!w || w.condition === "clear" || w.condition === "heatwave") out.push("bright");
  if (w?.condition === "fog" && w.visibilityM !== undefined && w.visibilityM < 200) out.push("denseFog");
  else if (w?.condition !== "fog" && w?.visibilityM !== undefined && w.visibilityM < 500) out.push("poorVisibility");
  if (roofed(s)) {
    // Under a bridge you hear it and can't see through it, but nothing lands on you or your tracks.
    if (w?.condition === "fog") out.push("fog");
    if (w && (w.condition === "storm" || w.condition === "rain")) out.push("roofRain");
    return out;
  }
  if (w && w.condition in WHY || w?.condition === "drizzle") out.push(w!.condition);
  if (w && weatherWind(w) >= 35 && w.condition !== "storm") out.push("wind");
  if (g?.ice) out.push("ice");
  if (g && g.snowCm >= s.config.ground.deepSnowCm) out.push("deep");
  else if (g && g.snowCm >= 3) out.push("lying");
  else if (g && g.wetMm >= 4 && !g.ice) out.push("mud");
  return out;
}

export function conditions(s: AreaState, now: number): Conditions {
  const out: Conditions = { sight: 0, sound: 0, search: 0, track: 0, shot: 0, fish: 0 };
  let worst = -1, best = -2;
  for (const id of conditionsNow(s, now)) {
    const e: Effect = s.config.conditions[id] ?? {};
    for (const k of ["sight", "sound", "search", "track", "shot", "fish"] as const) out[k] += e[k] ?? 0;
    if ((e.search ?? 0) < worst && WHY[id]?.why) { worst = e.search!; out.why = WHY[id]!.why; }
    const hides = Math.min(e.sight ?? 0, e.sound ?? 0);
    if (hides < best && WHY[id]?.cover) { best = hides; out.cover = WHY[id]!.cover; }
  }
  // Bad is bad: a storm on a snowy night isn't three times as bad.
  out.search = Math.max(-6, out.search);
  out.sight = Math.max(-8, out.sight);
  return out;
}

/** How easily this person is seen and heard while hidden: the conditions, plus what they give away themselves. */
export function exposure(s: AreaState, who: Entity, mode: "hiding" | "sneaking", now: number): { sight: number; sound: number } {
  const c = conditions(s, now), cfg = s.config.conditions;
  const out = { sight: c.sight, sound: c.sound };
  const now2 = conditionsNow(s, now);
  // Snow squeaks underfoot and keeps your footprints; bright day shows anything that moves.
  if (mode === "sneaking") for (const id of now2) { const e = cfg[`${id}Moving`]; out.sight += e?.sight ?? 0; out.sound += e?.sound ?? 0; }
  // Carrying a light in the dark is no way to hide.
  if (darkOtherwise(s, now) && s.outOrWorn(who.id).some((i) => can(i, "light"))) out.sight += cfg.ownLight?.sight ?? 0;
  return out;
}
