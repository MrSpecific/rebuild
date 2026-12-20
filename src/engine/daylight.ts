import { HOUR } from "./config";

/** One shared 24-hour game clock. At the default 4× speed a day lasts six real hours. */
export function dayCycle(now: number) {
  const hour = ((now / HOUR) % 24 + 24) % 24;
  const phase = hour < 5 ? "night" : hour < 8 ? "dawn" : hour < 17 ? "day" : hour < 20 ? "dusk" : "night";
  const part = phase === "day" ? hour < 12 ? "morning" : "afternoon" : phase === "dusk" ? "evening" : phase;
  const text = {
    night: "Night settles over the ruins. Unlit places are hard to see; sounds carry through the dark.",
    dawn: "Dawn light spreads over the ruins as the sky begins to brighten.",
    day: "Daylight fills the streets and exposes movement among the ruins.",
    dusk: "The sun sinks low. Long shadows gather between the buildings.",
  }[phase];
  return { hour, phase, part, text, dark: phase === "night" };
}
