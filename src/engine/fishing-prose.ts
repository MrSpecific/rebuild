import { varyLine } from "./narration";
import { fishingWater } from "./fishing-habitat";
import type { AreaState } from "./state";
import type { Entity } from "./types";

/** Flavor uses narration memory, never the dice that decide bites and catches. */
export function fishingProse(s: AreaState, p: Entity, phase: "cast" | "wait" | "bite" | "hook" | "reel" | "steady" | "ease" | "empty", deep = false): string {
  const water = fishingWater(s.area), moving = water === "river", coastal = water === "coast";
  const options = {
    cast: deep ? ["You send the line well out and let it settle.", "The float lands beyond the near shallows. You take up the loose line.", "You cast farther out, then let the line find its depth."]
      : ["The float settles nearby. Small rings spread out and fade.", "You lower the line into the near water and take up the slack.", "A short cast drops the hook close by. You settle in to watch."],
    wait: ["Nothing has taken the hook yet. You leave the line out.", "A faint twitch travels along the line, then fades. No strike yet.", "The float rides quietly. You keep watching instead of drawing it in.",
      moving ? "The current carries the float a little farther. You guide it back into the drift." : coastal ? "The swell lifts the line and sets it down again. No fish has taken it." : "Small ripples pass the float without pulling it under."],
    bite: ["The float dips twice, then pulls under. Set the hook!", "A sharp tug runs up the line. The float slides sideways, then disappears.", "The line draws tight with a sudden, living pull. A strike!"],
    hook: ["You lift firmly and feel the hook take. Something pulls back.", "The line comes alive under your hand as you set the hook.", "You take up the slack and lift. The fish answers with a hard pull."],
    reel: ["You recover a little line, feeling every kick through it.", "You draw the fish closer, then pause against its pull.", "Another length of wet line comes back to you."],
    steady: ["You hold a steady pressure and wait out the pull.", "You follow the fish's movement without giving it much line.", "You keep your hands steady as the line quivers."],
    ease: ["You yield a little line and feel the strain soften.", "You let the fish run a short distance without losing contact.", "A little line slips out under careful pressure."],
    empty: ["You draw the empty hook back in. The water settles behind it.", "You gather the line. Nothing follows the hook out of the water.", "You bring the float and hook back to hand, ready for another cast."],
  };
  let line = varyLine(s, p, `fishing:${phase}`, options[phase]);
  if ((phase === "cast" || phase === "wait") && s.area.outdoor) {
    const w = s.weather;
    const detail = w?.condition === "fog" ? ["Mist hides the water farther out.", "The float comes and goes in the mist."]
      : w && /rain|drizzle|storm/.test(w.condition) ? ["Rain stipples the surface around the float.", "Drops patter on the water as you watch the line."]
      : w && /snow/.test(w.condition) ? ["Snowflakes disappear on the water.", "Wet flakes settle on your hands."]
      : w && w.windKph >= 15 ? ["The wind puts a bow in the loose line.", "Wind-driven ripples make the float harder to read."] : [];
    if (detail.length) line += ` ${varyLine(s, p, "fishing:weather", detail)}`;
  }
  return line;
}
