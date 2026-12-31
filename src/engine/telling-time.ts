/**
 * What time somebody can tell it is: roughly, from the light, or exactly with a timepiece that they can
 * read where they are. Anything that tells a player the time goes through here.
 */
import { can } from "./capabilities";
import { HOUR } from "./config";
import { TEMPLATES } from "./content";
import { dayCycle } from "./daylight";
import { lightNow } from "./light";
import type { AreaState } from "./state";
import type { Reading } from "./timepieces";
import type { Entity } from "./types";

/** "late afternoon": as near as anybody gets without a clock. */
export function roughTime(now: number): string {
  const { hour } = dayCycle(now);
  const until: [number, string][] = [[3, "the middle of the night"], [5, "the small hours"], [6.5, "first light"], [8, "early morning"], [11, "morning"], [13, "around midday"],
    [15, "early afternoon"], [17, "late afternoon"], [18.5, "early evening"], [20, "dusk"], [22, "not long after dark"], [24, "late at night"]];
  return until.find(([end]) => hour < end)![1];
}

export const clockTime = (hour: number): string => {
  const minutes = Math.floor(hour * 60 + 1e-6) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
};

const attr = (e: Entity, key: string) => e.attrs?.[key] ?? (e.template ? TEMPLATES[e.template]?.attrs?.[key] : undefined);
export const readingOf = (e: Entity): Reading | undefined => (can(e, "clock") ? (attr(e, "reading") as Reading | undefined) ?? "carried" : undefined);

/** Why this timepiece can't be read just now, if it can't. */
export function unreadable(s: AreaState, me: Entity, e: Entity, now: number): string | undefined {
  const how = readingOf(e), mine = e.loc.in === me.id;
  if (how === "worn" && Object.values(me.equipment?.gear ?? {}).every((id) => id !== e.id)) return "It isn't on your wrist.";
  if (!mine && (how !== "carried" || e.loc.in)) return "It's no use where it is.";
  if (how === "sun") {
    if (!s.area.outdoor) return "There's no sun to read it by in here.";
    if (dayCycle(now).dark) return "It isn't much of a clock at night.";
    return s.weather && !["clear", "heatwave"].includes(s.weather.condition) ? "There's no shadow to read." : undefined;
  }
  return attr(e, "glows") || !lightNow(s, now).pitch ? undefined : "It's too dark to see the hands.";
}

export interface Timepiece {
  /** "your digital wristwatch", "the steam clock". */
  by: string;
  /** Only good to the nearest quarter of an hour. */
  rough?: true;
}

/** What tells this person the time where they are: on them, then in the room, then the sun. */
export function timepieceOf(s: AreaState, me: Entity, now: number): Timepiece | undefined {
  const on = s.held(me.id).filter((e) => e.loc.in === me.id), here = s.here().filter((e) => e.kind === "item");
  const works = [...on, ...here].filter((e) => readingOf(e) && !unreadable(s, me, e, now));
  const best = works.find((e) => readingOf(e) === "worn") ?? works.find((e) => readingOf(e) === "carried");
  if (best) return { by: said(me, best) };
  if (s.area.clock && !lightNow(s, now).pitch) return { by: s.area.clock };
  return works[0] && { by: said(me, works[0]), rough: true };
}
const said = (me: Entity, e: Entity) => e.name.replace(/^(?:an?|the)\s+/i, e.loc.in === me.id ? "your " : "the ");

/** "18:15 by your digital wristwatch", if they have any way of knowing. */
export function exactTime(s: AreaState, me: Entity, now: number, piece = timepieceOf(s, me, now)): string | undefined {
  if (!piece) return undefined;
  const { hour } = dayCycle(now);
  return piece.rough ? `about ${clockTime(Math.round(hour * 4) / 4)} by ${piece.by}` : `${clockTime(hour)} by ${piece.by}`;
}

/** "It's late afternoon.", or "It's late afternoon, 16:20 by your digital wristwatch." */
export function sayTime(s: AreaState, me: Entity, now: number): string {
  const exact = exactTime(s, me, now);
  return `It's ${roughTime(now)}${exact ? `, ${exact}` : ""}.`;
}

export const dayNumber = (now: number): number => Math.floor(now / (24 * HOUR)) % 1000;
