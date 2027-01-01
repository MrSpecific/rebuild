import { varyLine } from "./narration";
import { fishingWater } from "./fishing-habitat";
import type { AreaState } from "./state";
import type { TackleKind } from "./tackle-catalog";
import type { Entity } from "./types";

type Phase = "cast" | "wait" | "bite" | "hook" | "reel" | "steady" | "ease" | "empty";
/** Where a float and a hook would be the wrong words. */
const FLY: Partial<Record<Phase, string[]>> = {
  cast: ["The line unrolls behind you, then ahead, and the fly comes down last.", "Two false casts to find the distance, and you let the fly settle.", "You lay the line out in a long loop. The fly lands a moment after it."],
  wait: ["The fly drifts through untouched. You lift it off and lay it down again.", "Something rises to look, and sinks back.", "You mend the line and let the fly drift a little longer."],
  bite: ["The fly vanishes in a ring of water. Set the hook!", "A quick swirl under the fly, and the line starts to move. A strike!", "A nose breaks the surface and the fly is gone. Lift!"],
  empty: ["You strip the line in and catch the fly out of the air.", "You draw the line back in loose coils. The fly comes last, dripping."],
};
const SPEAR: Record<Phase, string[]> = {
  cast: ["You wade in to the knee and wait for the silt to settle.", "You step into the shallows and hold the spear just clear of the water.", "You ease in, one foot and then the other, until the cold stops mattering."],
  wait: ["A shadow slides past, too deep to reach.", "Small fish flick round your ankles. Nothing worth the effort.", "You shift your grip without moving your feet, and keep watching."],
  bite: ["A long shape noses in beside your foot, and stops. Strike!", "There: a dark back, holding still right under the point. Strike!", "Something broad drifts into reach and turns side on. Strike!"],
  hook: ["You drive down hard. The shaft kicks in your hands.", "The point goes home, and the water boils.", "A short, straight thrust, and there's weight on the end of it."],
  reel: ["You lever the spear up, and the fish with it.", "You walk it a step toward the bank.", "You lift, and feel it fight the barbs."],
  steady: ["You lean on the shaft and hold it against the bottom.", "You keep your weight on it and wait.", "You hold it there while the silt clears."],
  ease: ["You let the shaft give a little.", "You ease your weight off and let it turn.", "You loosen your grip and go with it a moment."],
  empty: ["You wade out, wringing the cold from your feet.", "You back out of the water, spear dry above the tines."],
};

/** Flavor uses narration memory, never the dice that decide bites and catches. */
export function fishingProse(s: AreaState, p: Entity, phase: Phase, deep = false, kind: TackleKind = "line"): string {
  const water = fishingWater(s.area), moving = water === "river", coastal = water === "coast", floats = kind !== "fly" && kind !== "spear";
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
  let line = varyLine(s, p, `fishing:${phase}`, (kind === "spear" ? SPEAR[phase] : kind === "fly" ? FLY[phase] : undefined) ?? options[phase]);
  if ((phase === "cast" || phase === "wait") && s.area.outdoor) {
    const w = s.weather;
    const detail = w?.condition === "fog" ? ["Mist hides the water farther out.", ...(floats ? ["The float comes and goes in the mist."] : ["Mist drifts between you and the far bank."])]
      : w && /rain|drizzle|storm/.test(w.condition) ? [floats ? "Rain stipples the surface around the float." : "Rain stipples the surface.", "Drops patter on the water as you watch."]
      : w && /snow/.test(w.condition) ? ["Snowflakes disappear on the water.", "Wet flakes settle on your hands."]
      : w && w.windKph >= 15 ? [kind === "spear" ? "The wind roughs up the surface, and the bottom comes and goes." : "The wind puts a bow in the loose line.", floats ? "Wind-driven ripples make the float harder to read." : "Wind-driven ripples make the water harder to read."] : [];
    if (detail.length) line += ` ${varyLine(s, p, "fishing:weather", detail)}`;
  }
  return line;
}
