import { HOUR } from "./config";
import { environmentOf } from "./environment";
import type { AreaDef, Zone } from "./types";

// Weather, wildlife, and artificial light have their own descriptions. These lines
// describe the hour without assuming clear skies, a particular season, or activity.
const BUILT_LIGHT = {
  night: [
    "Night settles between the buildings. Beyond any light, doorways and windows are difficult to tell apart.",
    "It is night. The streets lose their smaller details, leaving corners and rooflines against the sky.",
    "Night draws the buildings into dark blocks. An unlit opening could be a doorway or a gap in the wall.",
    "The streets are in night darkness. What lies beyond the reach of a light is harder to judge.",
    "At night, the spaces between buildings are as indistinct as the buildings themselves.",
    "Night hides the far end of the street. Nearby walls offer more to go by than the view ahead.",
  ],
  dawn: [
    "Dawn light spreads between the buildings. Separate rooflines emerge from the dark.",
    "The sky is beginning to lighten. Walls and doorways slowly become distinct again.",
    "Dawn reaches the streets. The spaces beneath roofs and inside doorways still hold the night.",
    "The buildings regain their edges in the early light. There is more of the street to see with each passing minute.",
    "Day is breaking. The upper walls grow easier to see before the sheltered ground below them.",
    "Dawn brings depth back to the view: a nearby wall, a gap beyond it, another building farther off.",
  ],
  morning: [
    "Morning light fills the open streets. Recesses beneath roofs remain darker than the ground outside.",
    "It is morning. Edges and distances are easier to judge now that the streets have daylight.",
    "The buildings stand in morning light, with their sheltered sides still subdued.",
    "Morning has brought the street into view. Small details no longer disappear into the general shape of a wall.",
    "Daylight has reached the spaces between buildings. The deeper openings remain dark.",
    "The morning is well under way. Rooflines, corners, and open ground are distinct in the daylight.",
  ],
  afternoon: [
    "Afternoon light lies across the buildings. The open ground is easier to read than the recesses along it.",
    "It is afternoon. There is still daylight in the streets and across the gaps between buildings.",
    "The streets hold the afternoon light. Unlit interiors remain darker than the world outside.",
    "Daylight still defines the buildings clearly. The morning has passed, but evening is some way off.",
    "The buildings stand in the light of afternoon. Near walls and distant rooflines remain separate in the view.",
    "Afternoon continues over the streets. There is light enough to follow the ground ahead into the open.",
  ],
  evening: [
    "Evening light begins to fade between the buildings. Doorways are losing their detail.",
    "Dusk gathers along the streets. The upper edges of the buildings remain distinct a little longer.",
    "The day is drawing in. Sheltered corners darken before the open ground around them.",
    "Evening softens the outlines of the street. The farther buildings are becoming harder to separate.",
    "The light is going out of the gaps between buildings. Above them, the sky still holds the last of the day.",
    "Dusk is settling in. The street remains visible, but the small things along its edges are fading from view.",
  ],
} as const;

const OPEN_LIGHT = {
  night: [
    "Night settles over the land. Away from any light, the ground is harder to read than the skyline.",
    "It is night in the open country. Distance is difficult to judge beyond the reach of a light.",
    "The land has lost its smaller details to night. Nearby shapes blend into whatever lies behind them.",
    "Night leaves the horizon easier to follow than the ground underfoot. Unlit hollows are hard to make out.",
    "The open land lies in night darkness. A clear outline tells little about the ground beneath it.",
    "At night, the farther ground merges into a single dark stretch. Any light makes its own small boundary.",
  ],
  dawn: [
    "Dawn light spreads over the land. The horizon begins to separate from the sky.",
    "The sky is growing lighter. Near ground and far ground slowly become distinct again.",
    "Day is breaking across the open country. The low places are slower to emerge from the dark.",
    "Dawn brings the shape of the land back into view, one faint edge at a time.",
    "Early light reaches across the land. What was a single dark outline begins to show its uneven edges.",
    "The land is coming into view with the dawn. Details return first nearby, then farther out.",
  ],
  morning: [
    "Morning light lies over the open ground. The shapes of the land are easier to read now.",
    "It is morning in the open country. Daylight separates the near ground from the distance beyond it.",
    "The land stands in morning light. Changes in the ground no longer vanish into the night.",
    "Morning has opened the view. The ground ahead has edges and texture again.",
    "Daylight reaches over the land, leaving sheltered places more subdued than the open ground.",
    "The morning is well under way. Nearby details stand out against the broader shapes of the land.",
  ],
  afternoon: [
    "Afternoon light lies across the land. There is still daylight on the open ground ahead.",
    "It is afternoon in the open country. The shape of the ground remains clear where nothing shelters it.",
    "The land holds the afternoon light. Sheltered places are darker than the open stretches between them.",
    "The morning has passed. Daylight still gives the land its depth and separates one rise from the next.",
    "Afternoon continues over the open ground. The nearer details remain distinct from the distance behind them.",
    "The land is still in daylight, though the day is past its middle. Evening has yet to soften its outlines.",
  ],
  evening: [
    "Evening light fades across the land. The low places are losing their detail first.",
    "Dusk draws the farther ground together. Nearer shapes remain distinct for a little longer.",
    "The day is drawing in over the open country. The skyline is becoming easier to read than the land below it.",
    "Evening softens the edges of the land. Small changes in the ground are growing harder to see.",
    "The light is leaving the sheltered ground. The open sky still holds the last of the day.",
    "Dusk is settling over the land. The view is becoming a matter of outlines rather than details.",
  ],
} as const;

/** One shared 24-hour game clock. At the default 4× speed a day lasts six real hours. */
export function dayCycle(now: number, wild = false) {
  const hour = ((now / HOUR) % 24 + 24) % 24;
  const phase = hour < 5 ? "night" : hour < 8 ? "dawn" : hour < 17 ? "day" : hour < 20 ? "dusk" : "night";
  const part = phase === "day" ? hour < 12 ? "morning" : "afternoon" : phase === "dusk" ? "evening" : phase;
  const options = (wild ? OPEN_LIGHT : BUILT_LIGHT)[part];
  // Rotate at dawn, so a single night's wording survives midnight. Pure clock
  // selection keeps looks, arrivals, and phase announcements in agreement without
  // consuming gameplay randomness or needing saved narration state.
  const day = Math.floor((now - 5 * HOUR) / (24 * HOUR));
  const text = options[((day % options.length) + options.length) % options.length]!;
  return { hour, phase, part, text, dark: phase === "night" };
}

/** Out in the country, where "the streets" and "the ruins" would read oddly. */
export function wildHere(area: AreaDef, zones?: Zone[]): boolean {
  return environmentOf(area, zones?.find((z) => z.id === area.zone)).buildingDensity < 0.1;
}
