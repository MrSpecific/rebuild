import { HOUR } from "./config";
import { environmentOf } from "./environment";
import { prosePick } from "./surfaces";
import type { AreaDef, Zone } from "./types";

// Said aloud by somebody standing there, not measured: one plain thought, two at most. They're read more
// often than anything else in the game, so nothing here is worth a second look. They hold in any weather
// and any season, and never mention people, animals or lamps; those have lines of their own.
const BUILT_LIGHT = {
  night: [
    "It's dark between the buildings.",
    "You can tell the buildings from the sky, and not much more than that.",
    "The doorways have all gone black.",
    "The far end of the street is gone until morning.",
    "One dark wall runs into the next.",
    "It's night, and the corners are the darkest part of it.",
    "The streets are dark, and seem longer for it.",
    "Every gap between the buildings looks like a way through, at night.",
    "At night you find your way by the walls.",
    "Night has the streets to itself.",
  ],
  dawn: [
    "It's getting light. You can tell one building from the next again.",
    "It's early, and the streets are still more grey than anything.",
    "The sky is lighter than the streets, but they're catching up.",
    "It's getting light. The rooflines show first, and the doorways last.",
    "It's just light enough to see where you're putting your feet.",
    "The night's nearly done, though you wouldn't know it in the doorways.",
    "Morning is on its way down the walls.",
    "The dark is thinning out between the buildings.",
    "You can see what color things are again, just about.",
    "It isn't day yet, but the streets have stopped being black.",
  ],
  morning: [
    "It's morning, and there's light in all but the deepest doorways.",
    "The day's well started.",
    "It's full daylight by now, even down the alleys.",
    "Morning has got as far as the open doorways, and a few steps in.",
    "It's morning. Whatever the night was hiding is only a wall again.",
    "The streets look shorter in the morning than they did last night.",
    "It's light enough now to see how dirty the windows are.",
    "It's morning, and there's a lot of day left.",
    "The morning's getting on.",
    "Daylight has got into the corners.",
  ],
  afternoon: [
    "It's afternoon, with a few hours of light left.",
    "The day's past its middle.",
    "It's the long, slow part of the afternoon.",
    "There's still plenty of light in the street.",
    "The best of the day's light has been and gone, but there's enough.",
    "You've got a while yet before dark.",
    "It's light out, and will be for a few hours.",
    "The afternoon's wearing on.",
    "It's afternoon, and the doorways look darker than the street.",
    "Half the day's gone. The streets are still light.",
  ],
  evening: [
    "It's getting dark, and the doorways are getting there first.",
    "The light's going.",
    "There's more light in the sky now than in the street.",
    "It'll be dark before long.",
    "The day's nearly over. The corners have gone already.",
    "The windows are turning black, the low ones first.",
    "It's about time to be finding a lamp.",
    "The walls are going grey and running together.",
    "You can still see, but you have to look twice.",
    "What's left of the day is up above the rooftops.",
  ],
} as const;

const OPEN_LIGHT = {
  night: [
    "It's dark out here, and there's a lot of it.",
    "You can tell the ground from the sky, and not much else.",
    "Everything more than a few steps off is the same black.",
    "The ground's hard to see. You feel for it with your feet.",
    "Nothing out here will have an edge to it until morning.",
    "You hear more than you see, at night out here.",
    "The night comes right down to the ground.",
    "A dip and a rise look just the same in the dark.",
    "At night, every rock and stump looks like somebody.",
    "It's night, and the country seems to have got bigger.",
  ],
  dawn: [
    "It's getting light.",
    "The land is coming back, the near parts first.",
    "The sky has gone grey. The ground hasn't yet.",
    "You can see where you're putting your feet again.",
    "The high ground is light already. The low ground's still waiting.",
    "There's just enough light to walk by.",
    "It's early yet, and everything's one color.",
    "The dark is lifting slowly, from the top down.",
    "It isn't day yet, but it isn't night either.",
    "The dark shapes are turning back into ordinary things.",
  ],
  morning: [
    "It's morning, with most of the day ahead.",
    "It's full daylight.",
    "The day's properly under way.",
    "It's morning, and there's good light to walk by.",
    "The morning's getting on, out here.",
    "By daylight the country doesn't look half so big.",
    "It's light enough to see the dips in the ground before you're in them.",
    "The morning has got down into the hollows.",
    "It's light, and will be for hours.",
    "Whatever looked like somebody in the night is a rock again.",
  ],
  afternoon: [
    "It's afternoon, with hours of light left.",
    "The day's over the hump.",
    "The afternoon goes by slowly out here.",
    "There's plenty of light yet.",
    "It's the long part of the afternoon.",
    "There's time to get somewhere before dark, if it isn't far.",
    "The middle of the day has come and gone.",
    "It's a good while yet till dark.",
    "It's past noon, and the light's still good.",
    "The afternoon's wearing on, and the low places look it.",
  ],
  evening: [
    "The light's on its way out.",
    "The hollows are dark already.",
    "It won't be light much longer.",
    "The ground's going dark faster than the sky.",
    "The far things have gone. The near things are going.",
    "It's late in the day to be starting anywhere.",
    "The colors have gone, and the shapes are next.",
    "You can still see to walk, but not for much longer.",
    "The day's nearly done.",
    "The sky has the last of the light, and isn't sharing it.",
  ],
} as const;

/** One shared 24-hour game clock. At the default 4× speed a day lasts six real hours. */
export function dayCycle(now: number, wild = false, place = "") {
  const hour = ((now / HOUR) % 24 + 24) % 24;
  const phase = hour < 5 ? "night" : hour < 8 ? "dawn" : hour < 17 ? "day" : hour < 20 ? "dusk" : "night";
  const part = phase === "day" ? hour < 12 ? "morning" : "afternoon" : phase === "dusk" ? "evening" : phase;
  const options = (wild ? OPEN_LIGHT : BUILT_LIGHT)[part];
  // Rotate at dawn, so a single night's wording survives midnight. Going by the clock
  // and the place alone keeps looks, arrivals, and phase announcements in agreement
  // without consuming gameplay randomness or needing saved narration state, and two
  // streets on the same evening don't have to put it the same way.
  const day = Math.floor((now - 5 * HOUR) / (24 * HOUR));
  const turn = day + (place ? prosePick(place, options.map((_, i) => i)) : 0);
  const text = options[((turn % options.length) + options.length) % options.length]!;
  return { hour, phase, part, text, dark: phase === "night" };
}

/** Out in the country, where "the streets" and "the ruins" would read oddly. */
export function wildHere(area: AreaDef, zones?: Zone[]): boolean {
  return environmentOf(area, zones?.find((z) => z.id === area.zone)).buildingDensity < 0.1;
}
