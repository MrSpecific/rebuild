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
    "It is night in the streets. Beyond the reach of a light, depth and distance are uncertain.",
    "At night, the spaces between buildings are as indistinct as the buildings themselves.",
    "Night hides the far end of the street. Nearby walls offer more to go by than the view ahead.",
    "The buildings are dark shapes against the night sky. Unlit windows reveal little of what is inside.",
    "Night has blurred the street's edges. A doorway is easier to miss without a light.",
    "At night, an unlit wall can seem to close off a gap that was obvious by day.",
    "The street recedes into darkness. Away from any light, familiar corners are harder to recognize.",
  ],
  dawn: [
    "Dawn light spreads between the buildings. Separate rooflines emerge from the dark.",
    "The sky is beginning to lighten. Walls and doorways slowly become distinct again.",
    "Dawn reaches the streets. The spaces beneath roofs and inside doorways still hold the night.",
    "The buildings regain their edges in the early light. There is more of the street to see with each passing minute.",
    "Day is breaking. The upper walls grow easier to see before the sheltered ground below them.",
    "Dawn brings depth back to the view: a nearby wall, a gap beyond it, another building farther off.",
    "Pale light reaches the upper walls. The street below is only beginning to emerge.",
    "The sky brightens above the buildings, outlining the gaps between their roofs.",
    "With dawn, blank walls begin to show their texture again.",
    "The first light picks out the street's edges. Doorways still look deeper than they did by day.",
  ],
  morning: [
    "Morning light fills the open streets. Recesses beneath roofs remain darker than the ground outside.",
    "It is morning. Edges and distances are easier to judge now that the streets have daylight.",
    "The buildings stand in morning light, with their sheltered sides still subdued.",
    "Morning has brought the street into view. Small details no longer disappear into the general shape of a wall.",
    "Daylight has reached the spaces between buildings. The deeper openings remain dark.",
    "The morning is well under way. Rooflines, corners, and open ground are distinct in the daylight.",
    "Morning light reaches into the open spaces between buildings. Under the roofs, it falls away quickly.",
    "In the morning light, the street is full of small details that went unnoticed in the dark.",
    "The street is in daylight again. Doorways have edges now, rather than simply patches of dark.",
    "Morning brings the walls and roofs back into proportion. The gaps between them are easier to judge.",
  ],
  afternoon: [
    "Afternoon light lies across the buildings. The open ground is easier to read than the recesses along it.",
    "It is afternoon. There is still daylight in the streets and across the gaps between buildings.",
    "The streets hold the afternoon light. Unlit interiors remain darker than the world outside.",
    "Daylight still defines the buildings clearly. The morning has passed, but evening is some way off.",
    "The buildings stand in the light of afternoon. Near walls and distant rooflines remain separate in the view.",
    "The streets are still light this afternoon, though little reaches the deeper recesses.",
    "It is afternoon. Details on the outer walls remain visible well back from the street.",
    "Afternoon daylight reaches the open fronts of buildings, then fades into their interiors.",
    "The street is still in daylight. Under the roof edges, the view is more subdued.",
    "Afternoon light leaves the open street easy to follow, while the deepest doorways remain dim.",
  ],
  evening: [
    "Evening light begins to fade between the buildings. Doorways are losing their detail.",
    "Dusk gathers along the streets. The upper edges of the buildings remain distinct a little longer.",
    "The day is drawing in. Sheltered corners darken before the open ground around them.",
    "Evening softens the outlines of the street. The farther buildings are becoming harder to separate.",
    "The light is going out of the gaps between buildings. Above them, the sky still holds the last of the day.",
    "Dusk is settling in. The street remains visible, but the small things along its edges are fading from view.",
    "The street is losing its color as evening comes on. Light lingers in the sky above the roofs.",
    "Dusk has reached the lower walls. The gaps beneath the roofs are darkening.",
    "As the daylight fades, individual windows begin to merge into the fronts of buildings.",
    "There is still light in the open street, but the sheltered corners are slipping into dusk.",
  ],
} as const;

const OPEN_LIGHT = {
  night: [
    "Night settles over the land. Away from any light, the ground is harder to read than the skyline.",
    "It is night in the open country. Distance is difficult to judge beyond the reach of a light.",
    "The land has lost its smaller details to night. Nearby shapes blend into whatever lies behind them.",
    "Night leaves the horizon easier to follow than the ground underfoot. Unlit hollows are hard to make out.",
    "At night, a clear outline against the sky tells little about the ground beneath it.",
    "At night, the farther ground merges into a single dark stretch. Any light makes its own small boundary.",
    "The horizon is a faint boundary in the night. Below it, the land offers few details without a light.",
    "In the unlit ground ahead, a slight dip can look much deeper than it is.",
    "Night obscures the small changes underfoot. It takes a light to make some of them out.",
    "Beyond the reach of any light, separate stretches of ground merge into the dark.",
  ],
  dawn: [
    "Dawn light spreads over the land. The horizon begins to separate from the sky.",
    "The sky is growing lighter. Near ground and far ground slowly become distinct again.",
    "Day is breaking across the open country. The low places are slower to emerge from the dark.",
    "Dawn brings the shape of the land back into view, one faint edge at a time.",
    "Early light reaches across the land. What was a single dark outline begins to show its uneven edges.",
    "The land is coming into view with the dawn. Details return first nearby, then farther out.",
    "A little light has returned to the sky. The ground is only beginning to catch up.",
    "Dawn picks out the higher ground while the hollows remain dim.",
    "The horizon becomes clearer as the sky brightens. Nearby ground begins to show its texture.",
    "The early light reveals small dips and rises that were lost in the dark.",
  ],
  morning: [
    "Morning light lies over the open ground. The shapes of the land are easier to read now.",
    "It is morning in the open country. Daylight separates the near ground from the distance beyond it.",
    "The land stands in morning light. Changes in the ground no longer vanish into the night.",
    "In the morning light, uneven ground is easier to spot before you reach it.",
    "Daylight reaches over the land, leaving sheltered places more subdued than the open ground.",
    "The morning is well under way. Nearby details stand out against the broader shapes of the land.",
    "Morning light brings out the uneven surface of the ground, including the small dips easy to miss at night.",
    "In the morning light, nearby textures stand out against the softer shapes farther away.",
    "The land is in daylight again. Open stretches are easier to judge than the sheltered ground around them.",
    "Morning leaves enough light to follow the contours of the ground ahead.",
  ],
  afternoon: [
    "Afternoon light lies across the land. There is still daylight on the open ground ahead.",
    "It is afternoon in the open country. The shape of the ground remains clear where nothing shelters it.",
    "The land holds the afternoon light. Sheltered places are darker than the open stretches between them.",
    "The morning has passed. Daylight still gives the land its depth and separates one rise from the next.",
    "The afternoon light still picks out nearby ground, with less detail farther away.",
    "The land is still in daylight, though the day is past its middle. Evening has yet to soften its outlines.",
    "It is afternoon. The open ground remains in daylight, with deeper shade wherever it is sheltered.",
    "Afternoon light shows the changes in the ground before they reach your feet.",
    "The land is still clear in the afternoon light. Evening has yet to blur the edges of the view.",
    "In the afternoon light, nearby ground has a texture that the farther stretches have lost.",
  ],
  evening: [
    "Evening light fades across the land. The low places are losing their detail first.",
    "Dusk draws the farther ground together. Nearer shapes remain distinct for a little longer.",
    "The day is drawing in over the open country. The skyline is becoming easier to read than the land below it.",
    "Evening softens the edges of the land. Small changes in the ground are growing harder to see.",
    "The light is leaving the sheltered ground. The open sky still holds the last of the day.",
    "Dusk is settling over the land. The view is becoming a matter of outlines rather than details.",
    "As evening falls, the hollows become dark patches before the higher ground loses its light.",
    "The fading light leaves broad shapes where there were smaller details a little while ago.",
    "Dusk is making the ground harder to judge. The horizon remains clear a little longer.",
    "The last daylight holds above the land. Below it, sheltered places are already dim.",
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
