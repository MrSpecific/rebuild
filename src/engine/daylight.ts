import { HOUR } from "./config";
import { environmentOf } from "./environment";
import type { AreaDef, Zone } from "./types";

/** One shared 24-hour game clock. At the default 4× speed a day lasts six real hours. */
export function dayCycle(now: number, wild = false) {
  const hour = ((now / HOUR) % 24 + 24) % 24;
  const phase = hour < 5 ? "night" : hour < 8 ? "dawn" : hour < 17 ? "day" : hour < 20 ? "dusk" : "night";
  const part = phase === "day" ? hour < 12 ? "morning" : "afternoon" : phase === "dusk" ? "evening" : phase;
  const text = {
    night: "Night settles over the ruins. Unlit places are hard to see; sounds carry through the dark.",
    dawn: "Dawn light spreads over the ruins as the sky begins to brighten.",
    day: "Daylight fills the streets and exposes movement among the ruins.",
    dusk: "The sun sinks low. Long shadows gather between the buildings.",
  }[phase];
  const away = {
    night: "Night settles over the land. It's very dark away from any fire; sounds carry a long way.",
    dawn: "Dawn light creeps along the ridges as the sky begins to brighten.",
    day: "Daylight lies over the land, and anything moving out there shows.",
    dusk: "The sun sinks low. Long shadows reach out from the trees and the rocks.",
  }[phase];
  if (wild) return { hour, phase, part, text: away, dark: phase === "night" };
  return { hour, phase, part, text, dark: phase === "night" };
}

/** Out in the country, where "the streets" and "the ruins" would read oddly. */
export function wildHere(area: AreaDef, zones?: Zone[]): boolean {
  return environmentOf(area, zones?.find((z) => z.id === area.zone)).buildingDensity < 0.1;
}
