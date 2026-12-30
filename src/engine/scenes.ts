import { rainHours } from "./rain-catchments";
/**
 * How a place reads just now. The hand-written description stays as it is in the world data; what
 * people read is that, adjusted (docs/SCENES.md):
 *
 * - `asItReads` rewords the parts that aren't true at this hour or in this weather: nobody reads on
 *   the library steps at midnight, and the awnings don't drip in a dry week.
 * - `sceneLines` adds a sentence about something the place really has (glass, awnings, a river, a tin
 *   roof) in this light and this weather. Everyone there reads the same one; walking on, nobody
 *   reads the same one twice in a while.
 * - `recordMarks` and `markNotes` are what people did there: blood, casings, a broken door, a name
 *   scratched up for somebody. They're saved with the area, age, and are washed off or snowed under.
 *
 * All of it works without the game master. After something people would remember, it's asked for one
 * sentence of its own (`aftermath`), which then stands in for ours.
 */
import { HOUR } from "./config";
import { TEMPLATES } from "./content";
import { dayCycle } from "./daylight";
import { lightNow, moonlit } from "./light";
import { coverOf, underground } from "./shelter";
import type { AreaState, Out } from "./state";
import { leaveTrace, traceKey, type Trace } from "./traces";
import type { Entity, GameEvent } from "./types";
import type { GmEffect } from "./gm";
import { surfaceScene, prosePick } from "./surfaces";

import { weatherTexture, weatherWind } from "./weather-details";

const DAY = 24 * HOUR;

// ---------- The moment, in words ----------

/** Everything about now that a line can ask for. */
export function moment(s: AreaState, now: number): Set<string> {
  const a = s.area, w = s.weather, g = s.ground, light = lightNow(s, now), phase = dayCycle(now).phase;
  const out = new Set<string>([phase, a.outdoor ? "out" : "in", light.level === "dark" ? "dark" : "seen"]);
  for (const tag of ["roof", "water"]) if (a.tags?.includes(tag)) out.add(tag);
  if (/\b(roof|top deck)\b/i.test(a.name)) out.add("roof");
  // What you see by, when it isn't the sky: "made" by anyone, "carried" by somebody here.
  if (light.from && light.from !== "sun" && light.from !== "moon" && light.from !== "lightning") out.add("made");
  if (light.from === "fire") out.add("firelight");
  if (light.from === "carried") out.add("carried");
  // None of the sky gets down here, by eye or ear.
  if (underground(a)) return out;
  if (light.glazing === "skylit") out.add("skylit");
  if (light.glazing === "skylit" || light.glazing === "windows") out.add("glazed");
  if (w) {
    const falling = ["drizzle", "rain", "storm"].includes(w.condition);
    if (w.condition === "clear" || w.condition === "heatwave") out.add("bright");
    if (phase === "night" && w.condition === "clear" && moonlit(now) >= 0.4) out.add("moon");
    if (weatherWind(w) >= 30) out.add("windy");
    if (weatherWind(w) < 10) out.add("still");
    if (w.tempC <= 2) out.add("cold");
    if (w.tempC >= 12) out.add("mild");
    // Under a bridge the rain is somebody else's: what falls, and what it leaves, says nothing about here.
    if (coverOf(a) === "covered" && (falling || w.condition === "snow")) return out;
    out.add(w.condition);
    if (falling) out.add("wet");
    if (w.condition === "rain" || w.condition === "storm") out.add("hard");
    if (!falling && w.condition !== "snow") out.add("dry");
  }
  if (g && coverOf(a) !== "covered") {
    if (g.snowCm >= 3) out.add("lying");
    else if (g.ice) out.add("ice");
    else if (g.wetMm >= 2) out.add("puddles");
    if (g.dryDays >= 2 && g.wetMm < 1 && g.snowCm < 1) out.add("parched");
  }
  return out;
}

/** "night|dusk clear !lying": every word has to hold; | is either, ! is not. */
export function fits(m: Set<string>, when: string): boolean {
  return when.split(" ").every((w) => (w[0] === "!" ? !m.has(w.slice(1)) : w.split("|").some((x) => m.has(x))));
}

// ---------- Rewording what isn't so ----------

/** Weather belongs to this terrain; selection stays stable and never consumes gameplay randomness. */
export function weatherProse(s: AreaState): string {
  const condition = s.weather?.condition;
  if (!condition) return "";
  const ordinary: Record<string, string> = {
    clear: "The sky is clear", cloudy: "Grey clouds hang low", fog: "Fog limits the view",
    drizzle: "A thin drizzle falls", rain: "Rain comes down steadily", storm: "A storm howls overhead",
    snow: "Snow drifts down", heatwave: "The heat is oppressive",
  };
  const texture = s.weather && weatherTexture(s.weather);
  if (texture) {
    if (coverOf(s.area) === "covered") return `${texture}, beyond the shelter`;
    if (s.area.outdoor && ["rain", "snow", "drizzle"].includes(condition) && lightNow(s, s.now).level !== "dark") {
      return `${texture} over ${surfaceScene(s).noun}`;
    }
    return texture;
  }
  if (coverOf(s.area) === "covered") {
    const under: Record<string, string> = {
      drizzle: "A thin drizzle falls, out past the edge of the roof", rain: "Rain comes down hard, out past the edge of the roof",
      storm: "A storm howls beyond the shelter", snow: "Snow drifts down, out past the edge of the roof",
    };
    return under[condition] ?? ordinary[condition] ?? "The weather is strange";
  }
  if (!s.area.outdoor) return ordinary[condition] ?? "The weather is strange";
  const surface = surfaceScene(s), words = `${s.area.name} ${s.area.desc}`;
  const trees = HAS.trees.test(words) || !!s.area.tags?.includes("forest");
  const pick = (lines: readonly string[]) => prosePick(`${s.area.id}:${condition}:${surface.noun}`, lines);
  if (lightNow(s, s.now).level === "dark") {
    if (condition === "rain") return trees ? "Rain rustles through the trees in the dark" : "Rain patters around you in the dark";
    if (condition === "snow") return "Snow brushes cold against you in the dark";
    if (condition === "fog") return "The fog feels damp and close in the dark";
  }
  if (condition === "rain") {
    if (surface.snow) return pick(["Rain dimples the fallen snow", "Rain patters onto the snow underfoot"]);
    const rain: Record<typeof surface.base, string[]> = {
      grass: ["Rain swishes through the grass", "Rain beads on the grass and shakes free"],
      leaves: ["Rain patters through the fallen leaves", "Rain ticks against the leaves underfoot"],
      dirt: ["Rain stipples the mud", "Rain gathers in the hollows of the muddy ground"],
      sand: ["Rain darkens the sand", "Rain speckles the sand underfoot"],
      gravel: ["Rain rattles against the gravel", "Rain patters over the loose stones"],
      stone: ["Rain splashes against the stone", "Rain runs over the uneven stone"],
      boards: ["Rain drums on the boards", "Rain taps the boards and runs between them"],
      pavement: ["Rain hisses against the pavement", "Rain splashes across the pavement"],
      floor: ["Rain comes down steadily"], ground: ["Rain patters over the ground", "Rain falls in a steady wash"],
    };
    return pick(rain[surface.base]);
  }
  if (condition === "fog") return trees ? pick(["Fog softens the outlines of the trees", "The farther trunks fade into fog"])
    : surface.base === "pavement" ? "Fog hides the farther stretch of pavement" : "Fog closes off the distance";
  if (condition === "snow") return trees ? "Snow drifts between the trees" : surface.snow ? "More snow settles over the white ground" : `Snow drifts down toward ${surface.noun}`;
  if (condition === "heatwave") return trees ? "The air feels heavy with heat among the trees" : "Heat presses down over the open ground";
  return ordinary[condition] ?? "The weather is strange";
}

interface Swap { was: RegExp; now: [when: string, text: string][] }

/** Phrases of the world's descriptions that depend on the hour or the weather. The first that fits is used. */
export const SWAPS: Swap[] = [
  { was: /A crow watches from a wire\./, now: [["night", "A crow is asleep on a wire, head tucked away."], ["storm", "A crow clings to a wire that won't hold still."], ["snow|lying", "A crow watches from a wire, very black against all this white."]] },
  { was: /Pigeons crowd a ledge overhead\./, now: [["night", "Pigeons sleep shoulder to shoulder on a ledge overhead."], ["wet|snow", "Pigeons crowd a ledge overhead, puffed up and out of the wet."]] },
  { was: /Rain drips from every awning\./, now: [["wet"], ["lying", "Snow rests along the edges of the awnings."], ["ice|cold", "The awnings hang stiff in the cold."], ["puddles", "The rain has stopped, but every awning is still dripping."], ["dry|snow", "The awnings hang faded and dry."]].map(([w, t]) => [w!, t ?? "Rain drips from every awning."]) },
  { was: /A storm drain gurgles at the curb\./, now: [["hard", "A storm drain at the curb can't keep up, and water stands around it."], ["ice|lying", "A storm drain at the curb is choked with ice."], ["parched", "A storm drain at the curb is dry, and full of leaves."]] },
  { was: /puddles that never dry/, now: [["lying", "trampled snow gone grey"], ["ice", "puddles frozen the color of milk"], ["hard", "puddles jumping with rain"]] },
  { was: /puddles in every low spot/, now: [["lying", "snow drifted into every low spot"], ["ice", "ice in every low spot"], ["hard", "water sheeting toward the drains"], ["parched", "a tidemark in every low spot where the puddles were"]] },
  { was: /Tar paper and rain puddles\./, now: [["lying", "Tar paper under snow."], ["ice", "Tar paper and ice."], ["parched", "Tar paper, dry and cracking."]] },
  { was: /people reading on its steps/, now: [["night", "its steps empty at this hour"], ["wet|snow", "its steps empty in this weather, and people reading just inside the door"]] },
  { was: /Columns and wide steps, people reading on them\./, now: [["night", "Columns and wide steps, nobody on them at this hour."], ["wet|snow", "Columns and wide steps, the readers all crowded in under the porch."]] },
  { was: /its gutters a small creek when it rains/, now: [["hard", "its gutters a small creek in this rain"]] },
  { was: /old furniture showrooms full of rain/, now: [["lying|snow", "old furniture showrooms full of blown snow"], ["parched", "old furniture showrooms open to the weather"]] },
  { was: /lathes left out in the rain/, now: [["lying", "lathes humped with snow"]] },
  { was: /wind whistling through\./, now: [["still", "quiet for once, with no wind to whistle through."]] },
  { was: /The wind comes straight through\./, now: [["still", "There's nothing here to stop the wind, when there is one."]] },
  { was: /Wind sings in a broken pane\./, now: [["windy", "Wind shrieks in a broken pane."], ["still", "A curtain hangs dead still in a broken pane."]] },
  { was: /Bees work the flowers\./, now: [["night", "The flowers have closed up for the night."], ["wet|snow|cold", "There isn't a bee to be seen in this."]] },
  { was: /glass on two sides, rain blowing in\./, now: [["wet"], ["snow", "glass on two sides, snow blowing in."], ["dry", "glass on two sides, the floor stained where the rain blows in."]].map(([w, t]) => [w!, t ?? "glass on two sides, rain blowing in."]) },
  { was: /Light comes in grey from the windows\./, now: [["night", "The windows are black."], ["dusk", "The last of the light comes in from the windows."], ["day clear", "Light comes in from the windows in long dusty bars."]] },
  { was: /Daylight comes in grey through the high windows\./, now: [["night", "The high windows are black."], ["day clear", "Sun comes down in shafts through the high windows."]] },
  { was: /Daylight comes grey through the high windows onto long reading tables\./, now: [["night", "The high windows are black above long reading tables."], ["day clear", "Sun comes through the high windows in shafts, onto long reading tables."]] },
  { was: /Shafts of daylight catch dust above the saw beds\./, now: [["night", "Dust hangs above the saw beds."]] },
  { was: /Rain ticks on a repaired roof\./, now: [["wet"], ["snow|lying", "Snow lies on a repaired roof, and hushes everything under it."], ["dry", "The roof has been repaired, plank by plank."]].map(([w, t]) => [w!, t ?? "Rain ticks on a repaired roof."]) },
  { was: /East, a grey smudge of daylight; west, the station\./, now: [["night", "East, the way out, no lighter than the rest of it; west, the station."]] },
  { was: /There are readers at the teller windows/, now: [["night", "There's nobody at the teller windows at this hour"]] },
  { was: /people read at the counters/, now: [["night", "the counters are bare at this hour"]] },
  { was: /and swallows in and out of them\./, now: [["night", "and swallows asleep along the cable trays."], ["cold", "and last summer's swallows' nests along the cable trays."]] },
  { was: /with sparrows going through them/, now: [["night", "with sparrows roosting in what's left, all the way"]] },
  { was: /and there's washing on most of them\./, now: [["hard", "and the washing on them is getting a second rinse."], ["lying|ice", "and the washing on them has frozen as stiff as doors."]] },
  { was: /has hay drying on its railings\./, now: [["wet", "has hay on its railings, forgotten and getting wetter."], ["lying|snow", "has snow on its railings, on top of somebody's hay."]] },
  { was: /has cats along its walls, one to a gatepost\./, now: [["wet|snow", "has no cats on its walls just now, only dry patches the shape of them."]] },
  { was: /People garden here in the mornings and argue about slugs\./, now: [["dawn", "People are out already with buckets, arguing about slugs."], ["lying", "The beds are under snow, and nobody has argued about slugs in days."]] },
];

/** The place's own description, with anything that isn't true just now reworded. */
export function asItReads(s: AreaState, now: number, desc = s.area.desc): string {
  const m = moment(s, now);
  let out = desc;
  for (const x of SWAPS) {
    if (!x.was.test(out)) continue;
    const pick = x.now.find(([when]) => fits(m, when));
    if (pick) out = out.replace(x.was, () => pick[1]);
  }
  return out;
}

// ---------- A line about something that's here ----------

/** Things places have, by the words they're described with. */
export const HAS = {
  glass: /\b(glass (?:tower|condo|front|on two|walls?|bus)|windows)\b/i,
  tall: /\b(glass condo tower|bank tower|office blocks|office tower|high-?rise|skyscraper)\b/i,
  street: /\b(street|avenue|boulevard|alley|sidewalks?|pavement|crosswalk)\b/i,
  shopfront: /\b(shop ?fronts?|storefronts?|shop windows?|store's window|store window|little shops)\b/i,
  awning: /\bawnings?\b/i,
  shelter: /\bbus shelters?\b/i,
  cars: /(?<!passenger |scrap )\bcars (?!long\b)/i,
  rails: /\b(rails (?:still in|north|down|run|are bright)|streetcar rails|streetcar\'s other rail|light-rail (?:rails|east-west)|westbound rails|sits on the rails)/i,
  brick: /\bbrick/i,
  neon: /\bneon\b/i,
  lamps: /\bstreetlamps?\b/i,
  trees: /\b(trees|firs|maples|cottonwoods|forest|woods|elms|oaks)\b/i,
  grass: /\b(long grass|waist-high grass|gone to meadow|meadow and marsh|grassy (?:park|clearing)|the lawn has)\b/i,
  garden: /\b(raised beds|garden plots|vegetable patch|gone to garden|all garden|tends the beds|garden in buckets|curbs edged with herbs|gardens now)\b/i,
  river: /\b(Willamette|Columbia River|the river|riverbank)\b/i,
  pond: /\b(ponds?|slough|marsh|wetland|lake)\b/i,
  bridge: /\b(bridge (?:deck|over)|drawbridge|truss bridge|walkway)\b/i,
  gutters: /\b(gutters?|curbs?|storm drain)\b/i,
  chimney: /\b(chimneys?|stovepipes?)\b/i,
  tarps: /\b(tents|under tarps|stalls of tarps)\b/i,
  metal: /\b(corrugated-steel|steel shed|sheet metal|shipping containers|boxcars?|canopy|steel awnings)\b/i,
  porch: /\bporch(?:es)?\b/i,
  dumpster: /\bdumpsters?\b/i,
  window: /\b(windows?|panes?|skylights?)\b/i,
  leaks: /\b(leaks?|come in through the ceiling|soft with damp|broken (?:pane|roof)|holes? in the (?:roof|ceiling))\b/i,
  hearth: /\b(a fire going|woodstove|stove|hearth|fireplace)\b/i,
  any: /./,
  corridor: /\b(corridor|hallway|stairwell)\b/i,
} satisfies Record<string, RegExp>;

interface Line { has: keyof typeof HAS; when: string; text: string }

/** Only ever about something the place has, in light and weather that are really there. */
export const LINES: Line[] = [
  // Out of doors, by the light.
  { has: "tall", when: "out dawn !fog !hard", text: "The highest windows have caught the sun. Down here it's still blue." },
  { has: "tall", when: "out dusk clear", text: "One row of windows after another goes orange, and then out." },
  { has: "glass", when: "out day bright", text: "Sun comes off the glass in hard white squares and lies on the opposite wall." },
  { has: "glass", when: "out night carried", text: "Your light comes back at you from a dozen black windows." },
  { has: "shopfront", when: "out dusk", text: "The shop windows darken as the light leaves their fronts." },
  { has: "shopfront", when: "out day bright", text: "The sun gets as far as the first shelf in the shop windows, and stops." },
  { has: "awning", when: "out day bright", text: "Strips of shade lie along the sidewalk under the awnings." },
  { has: "cars", when: "out dawn !wet", text: "Dew has beaded on the roofs of the dead cars." },
  { has: "cars", when: "out heatwave", text: "Heat shimmers above the roofs of the parked cars." },
  { has: "cars", when: "out night carried", text: "Your light slides along the dead cars, and every windshield looks occupied for a second." },
  { has: "rails", when: "out dusk clear", text: "The rails hold on to the light after the street has lost it." },
  { has: "rails", when: "out dawn clear", text: "The rails are two pink lines going off into the grey." },
  { has: "brick", when: "out dusk clear", text: "The brick has soaked up the day, and gives a little of it back as you pass." },
  { has: "brick", when: "out dawn !wet", text: "It's cold along the brick, where the sun won't reach for hours." },
  { has: "neon", when: "out dusk", text: "It's the hour the neon would have come on." },
  { has: "lamps", when: "out dusk", text: "The streetlamp posts stand out against the fading sky." },
  { has: "trees", when: "out dawn !hard", text: "Birds are going off in the trees, all at once and all different." },
  { has: "trees", when: "out dusk !hard", text: "It's already night under the trees." },
  { has: "trees", when: "out day bright !lying", text: "Light comes down through the branches in coins." },
  { has: "trees", when: "out night carried", text: "Your light makes a small room among the trunks, with a great deal of dark outside it." },
  { has: "grass", when: "out dawn !wet !lying", text: "The low light catches the tips of the grass." },
  { has: "grass", when: "out dusk mild !wet", text: "Crickets start up in the grass, stop as you pass, and start again behind you." },
  { has: "garden", when: "out dawn !hard !lying", text: "In the low light, the edges of the garden beds are easier to make out." },
  { has: "river", when: "out dawn !hard", text: "Mist stands on the river, about as high as a person." },
  { has: "river", when: "out dusk clear", text: "The river has gone copper from one bank to the other." },
  { has: "river", when: "out day bright", text: "The river throws back so much sun it's hard to look at." },
  { has: "river", when: "out night water", text: "The river is a dark strip beneath the night sky." },
  { has: "river", when: "out dark water", text: "Off to one side you can hear the river going by." },
  { has: "pond", when: "out dusk !hard mild", text: "Frogs have started, one side answering the other." },
  { has: "pond", when: "out dawn !hard", text: "Steam comes off the water in slow rags." },
  { has: "chimney", when: "out dawn !hard", text: "The chimney stacks stand above the roofs in the early light." },
  { has: "chimney", when: "out dusk", text: "The chimney stacks are becoming silhouettes against the evening sky." },
  { has: "tarps", when: "out night seen", text: "The canvas looks opaque in the dim light; you cannot make out what is behind it." },
  { has: "porch", when: "out dusk !hard", text: "The porch is in shadow now, its outer edge catching the last light." },
  { has: "street", when: "out dawn !hard", text: "The early light reaches the street before the recesses between the buildings." },
  { has: "street", when: "out dawn clear", text: "The light comes in low along the street and gives every pebble a shadow." },
  { has: "street", when: "out day bright !lying", text: "One side of the street is in sun and the other in shade, with a line down the middle you could trip on." },
  { has: "street", when: "out day cloudy", text: "Under this sky everything is the same grey, and looks closer than it is." },
  { has: "street", when: "out dusk clear", text: "Shadows have crossed the street and started up the walls on the far side." },
  { has: "street", when: "out dusk cloudy", text: "The color is going out of things, reds first." },
  { has: "street", when: "out night carried !fog", text: "Your light reaches as far as the opposite curb and gives up." },
  { has: "street", when: "out night moon", text: "The moon has whitewashed one side of the street and left the other out." },
  { has: "any", when: "out roof dawn clear", text: "Up here the sun has already arrived. The streets are still waiting for it." },
  { has: "any", when: "out roof day bright mild", text: "The roof is warm underfoot, wherever the sun gets to it." },
  { has: "any", when: "out roof dusk clear", text: "Lamps are coming on below, a few to a neighborhood." },
  { has: "any", when: "out roof night clear", text: "There are more stars than there used to be, right down to the rooftops." },
  // Out of doors, in the weather.
  { has: "street", when: "out hard", text: "Water runs down the middle of the street, looking for a way under it." },
  { has: "street", when: "out drizzle", text: "It's hardly rain. It just hangs there, and gets into everything." },
  { has: "street", when: "out fog", text: "The next corner has gone. So has the one behind you." },
  { has: "street", when: "out lying", text: "The snow has taken the curbs away, and it's all one white floor from wall to wall." },
  { has: "street", when: "out snow", text: "The flakes come down past the walls, slow, then sideways, then slow." },
  { has: "street", when: "out windy dry", text: "Grit and paper go by at ankle height, all in the same direction." },
  { has: "street", when: "out dry puddles", text: "The pavement is still dark from the rain, and drying from the crown out." },
  { has: "street", when: "out storm", text: "A sheet of something goes over, flapping, and doesn't come down where you can see." },
  { has: "any", when: "out roof hard", text: "The rain has nothing to land on but the roof and you." },
  { has: "any", when: "out roof fog", text: "The other roofs stick up out of the fog like stepping stones." },
  { has: "any", when: "out roof windy", text: "The wind gets under your coat and tries to have a conversation about the edge." },
  { has: "any", when: "out roof lying", text: "The snow up here is clean, all the way to the edge." },
  { has: "glass", when: "out wet !night", text: "Rain runs down the glass and makes the whole street look like it's sliding." },
  { has: "tall", when: "out fog", text: "Above the third row of windows there's no building, only fog." },
  { has: "tall", when: "out windy", text: "Something loose is banging, a long way up." },
  { has: "shopfront", when: "out hard", text: "Rain splashes up against the shop doors." },
  { has: "awning", when: "out wet", text: "Under the awnings there's a dry strip exactly one person wide." },
  { has: "awning", when: "out windy", text: "What's left of the awnings cracks and snaps." },
  { has: "shelter", when: "out wet", text: "The bus shelter is the driest place in sight. It's loud in there." },
  { has: "cars", when: "out hard", text: "Rain drums on the dead cars, each one a slightly different note." },
  { has: "cars", when: "out lying", text: "Snow softens the outlines of the cars." },
  { has: "cars", when: "out fog", text: "The cars come up out of the fog one at a time, as if they were arriving." },
  { has: "rails", when: "out wet", text: "Water runs along the rails and drips off the end of every joint." },
  { has: "rails", when: "out lying", text: "The rails have vanished. There are just two long dents in the snow." },
  { has: "brick", when: "out wet", text: "The brick has gone dark red with wet." },
  { has: "brick", when: "out lying", text: "Every ledge and course of the brick has its own thin line of snow." },
  { has: "neon", when: "out wet", text: "Rain has got into the neon tubes and stands in them, level." },
  { has: "lamps", when: "out lying", text: "Each streetlamp is wearing a hat." },
  { has: "trees", when: "out wet", text: "It's raining twice under the trees: once from the sky, and once, later, from the leaves." },
  { has: "trees", when: "out windy", text: "The trees are all leaning the same way and roaring." },
  { has: "trees", when: "out lying", text: "Now and then a branch lets go of its snow, and springs up." },
  { has: "trees", when: "out fog", text: "The trunks go back and back into the fog, each one paler." },
  { has: "grass", when: "out hard", text: "The grass lies flat under the rain." },
  { has: "grass", when: "out windy dry", text: "Wind goes over the grass in long strokes." },
  { has: "garden", when: "out wet", text: "The beds are drinking it in. You can smell the soil." },
  { has: "garden", when: "out lying", text: "Sticks and string stand up out of the snow, marking where the beds are." },
  { has: "river", when: "out hard", text: "The rain has roughened the river until there's no telling which way it's going." },
  { has: "river", when: "out fog", text: "There's no far bank today." },
  { has: "river", when: "out windy", text: "The wind has put whitecaps on the river." },
  { has: "pond", when: "out drizzle|rain", text: "The water is all rings, opening into each other." },
  { has: "pond", when: "out ice|lying cold", text: "A rim of ice has formed around the edge of the water." },
  { has: "bridge", when: "out windy", text: "The bridge hums. You can feel it in your teeth." },
  { has: "bridge", when: "out fog", text: "The bridge goes out into the fog and doesn't seem to come down anywhere." },
  { has: "gutters", when: "out hard", text: "The gutters are carrying leaves, bottle caps and one small shoe." },
  { has: "gutters", when: "out dry puddles", text: "The rain has gone, and left a clean stripe of grit along the curb." },
  { has: "chimney", when: "out snow|lying", text: "There are black rings in the snow on the roofs, around each chimney that's in use." },
  { has: "tarps", when: "out hard", text: "Water gathers in the sagging canvas and spills from its lower edges." },
  { has: "tarps", when: "out windy", text: "The canvas fills and empties like something breathing." },
  { has: "metal", when: "out wet", text: "The rain makes a racket on the sheet metal." },
  { has: "metal", when: "out day heatwave", text: "The metal creaks as it swells." },
  { has: "dumpster", when: "out hard", text: "Rain rings on the dumpster lids." },
  { has: "dumpster", when: "out heatwave", text: "The heat has not been kind to the dumpsters." },
  { has: "brick", when: "out clear puddles day", text: "The walls steam a little where the sun has found the wet." },
  { has: "cars", when: "out dry puddles", text: "Rainwater slops about in the footwells of the cars." },
  { has: "glass", when: "out dry puddles !night", text: "The puddles are full of upside-down windows." },
  { has: "river", when: "out night moon !fog", text: "The moon has laid a broken white road across the river." },
  { has: "glass", when: "out night moon", text: "The moon is in every window on one side of the street." },
  { has: "rails", when: "out night moon", text: "The rails shine a little, under the moon." },
  // In the dark there's only what can be heard, smelled and felt.
  { has: "street", when: "out dark hard", text: "Water is running somewhere close, along a gutter and down a drain." },
  { has: "street", when: "out dark windy", text: "Something light goes scraping along the street, stops, and goes on." },
  { has: "street", when: "out dark still !wet", text: "It's quiet enough to hear a dog, a long way off, and another one answer." },
  { has: "street", when: "out dark lying", text: "The snow gives back what little light there is. It's a shade less black underfoot." },
  { has: "trees", when: "out dark windy", text: "The trees are loud, and you can't see one of them." },
  { has: "trees", when: "out dark still", text: "Something small is going about its business in the leaves." },
  { has: "trees", when: "out dark wet", text: "Drops come down off branches you can't see, big and cold." },
  { has: "cars", when: "out dark hard", text: "Rain drums on car roofs, off in the dark on both sides." },
  { has: "metal", when: "dark wet", text: "Rain rattles on metal overhead." },
  { has: "chimney", when: "out dark cold windy", text: "Wind whistles around the chimney tops in the dark." },
  { has: "leaks", when: "in dark hard", text: "Water drips in the dark, always in the same place." },
  { has: "corridor", when: "in dark windy", text: "A draft comes along the floor from somewhere, and a door taps, and taps." },
  // Indoors, by what the windows and the roof let through.
  { has: "any", when: "in skylit day bright", text: "Sun pours down through the glass overhead and moves across the floor with the hours." },
  { has: "any", when: "in skylit dusk clear", text: "The glass overhead has gone from gold to a deep clear blue." },
  { has: "any", when: "in skylit night moon", text: "Moonlight comes down through the glass overhead and lies on everything like dust." },
  { has: "any", when: "in skylit wet", text: "Rain is loud on the glass overhead." },
  { has: "any", when: "in skylit lying", text: "Snow lies on the glass overhead, and the light comes through it blue." },
  { has: "window", when: "in glazed day bright", text: "Sun falls through the windows and lies on the floor in the shape of them." },
  { has: "window", when: "in glazed dawn", text: "The windows are just starting to be lighter than the walls." },
  { has: "window", when: "in glazed dusk", text: "The light from the windows has drawn back almost to the sills." },
  { has: "window", when: "in glazed night made", text: "The windows show nothing but the room, and you in it." },
  { has: "window", when: "in glazed fog !night", text: "There might be nothing at all outside the windows. They're plain white." },
  { has: "window", when: "in glazed wet !night", text: "Rain crawls down the windows, and its shadow crawls down the wall." },
  { has: "window", when: "in glazed snow !night", text: "Snow is going past the windows without a sound." },
  { has: "window", when: "in glazed lying dry !night", text: "Light comes up off the snow outside and gets into corners that never see any." },
  { has: "window", when: "in glazed windy", text: "The windows shift in their frames with each gust." },
  { has: "leaks", when: "in hard", text: "Water is coming in, drop by drop, always in the same place." },
  { has: "leaks", when: "in puddles dry", text: "The rain has stopped outside. In here it'll be dripping till tomorrow." },
  { has: "metal", when: "in wet", text: "The rain on the roof is loud enough that you'd have to raise your voice." },
  { has: "metal", when: "in heatwave", text: "It's like an oven under this roof." },
  { has: "hearth", when: "in cold firelight", text: "The firelight shifts across the room in warm patches." },
  { has: "hearth", when: "in wet firelight", text: "The fire crackles beneath the sound of rain outside." },
  { has: "corridor", when: "in windy", text: "A draft comes along the floor, and a door somewhere taps, and taps." },
  { has: "corridor", when: "in storm", text: "The storm sounds a long way off in here, like an argument in another flat." },
  // Further variations use the same material, weather, and visibility checks.
  { has: "glass", when: "out day cloudy", text: "The glass reflects a flat grey sky, with little depth behind it." },
  { has: "glass", when: "out day bright", text: "A bright reflection on the glass shifts as you move past." },
  { has: "glass", when: "out dusk clear", text: "The glass holds a little color from the sky after the walls have darkened." },
  { has: "glass", when: "out wet !night", text: "Thin trails of water cross the reflections in the glass." },
  { has: "glass", when: "out night carried", text: "Your light catches the nearest glass, leaving everything behind it dark." },
  { has: "glass", when: "out night moon", text: "Moonlight catches on the glass in pale, uneven patches." },
  { has: "tall", when: "out dawn cloudy", text: "The upper windows are pale rectangles against the morning sky." },
  { has: "tall", when: "out fog", text: "The building grows less distinct above each row of windows." },
  { has: "street", when: "out day cloudy !lying", text: "With no strong shadows, the cracks in the pavement are easy to overlook." },
  { has: "street", when: "out dusk clear", text: "The last light reaches across the pavement in narrow strips." },
  { has: "street", when: "out drizzle", text: "Fine drops speckle the pavement, slowly joining into darker patches." },
  { has: "street", when: "out hard", text: "Rain breaks into small splashes all along the street." },
  { has: "street", when: "out fog", text: "The street is clear nearby, then loses its edges in the fog." },
  { has: "street", when: "out dry puddles day", text: "Shallow water remains in the low spots, between drying stretches of pavement." },
  { has: "street", when: "out dark hard", text: "Rain patters on the pavement beyond what you can see." },
  { has: "street", when: "out dark windy", text: "The gusts rise and fall along the street, making quieter sounds hard to place." },
  { has: "trees", when: "out dawn cloudy", text: "The trees are coming into view from the branches down, their lower trunks still dim." },
  { has: "trees", when: "out day bright !lying", text: "Small patches of sunlight break through the branches onto the ground." },
  { has: "trees", when: "out dusk", text: "The gaps between the trees are darkening faster than the sky above them." },
  { has: "trees", when: "out fog", text: "Near trunks look dark against the fog; farther ones are only faint outlines." },
  { has: "trees", when: "out wet", text: "Water gathers at the ends of branches before falling in heavy drops." },
  { has: "trees", when: "out windy", text: "The branches bend with each gust, then ease back as it passes." },
  { has: "trees", when: "out dark windy", text: "You can hear the wind moving through the trees before the next gust reaches you." },
  { has: "trees", when: "out dark wet", text: "Drops from the trees strike the ground at irregular intervals." },
  { has: "grass", when: "out windy !lying", text: "The tops of the grass lean over in waves as the gusts pass." },
  { has: "grass", when: "out wet !lying", text: "Water clings to the grass and falls where the stems bend." },
  { has: "grass", when: "out day bright !lying", text: "Light catches the tips of the grass while the ground beneath stays shaded." },
  { has: "grass", when: "out dark windy dry !lying", text: "The grass makes a dry brushing sound as the wind moves through it." },
  { has: "garden", when: "out rain !lying", text: "Raindrops darken the exposed soil between the plants." },
  { has: "garden", when: "out day cloudy !lying", text: "The garden's greens look subdued under the grey sky." },
  { has: "garden", when: "out dusk !lying", text: "Individual plants are becoming harder to separate in the fading light." },
  { has: "garden", when: "out snow", text: "Snow catches on the plants before covering the soil between them." },
  { has: "river", when: "out day cloudy", text: "The river reflects the grey sky in broken patches." },
  { has: "river", when: "out dusk clear", text: "A narrow band of evening color lies across the moving water." },
  { has: "river", when: "out rain", text: "Raindrops stipple the river, breaking up its reflections." },
  { has: "river", when: "out fog", text: "The river disappears into fog beyond the nearest stretch of water." },
  { has: "river", when: "out night moon", text: "Moonlight breaks into short silver streaks on the river." },
  { has: "river", when: "out dark water", text: "Water moves along the riverbank with a low, uneven wash." },
  { has: "pond", when: "out day cloudy mild", text: "Patches of open water reflect the sky more clearly than the ground around them." },
  { has: "pond", when: "out drizzle mild", text: "Small rings spread across the open water and overlap." },
  { has: "pond", when: "out fog mild", text: "The nearest water is visible, but the far edge blends into the fog." },
  { has: "pond", when: "out dusk clear mild", text: "The water stays pale as the ground around it loses the light." },
  { has: "awning", when: "out wet", text: "Drops collect along the awning's edge before spilling over." },
  { has: "awning", when: "out windy", text: "A loose edge of the awning flutters, then pulls tight in the gusts." },
  { has: "awning", when: "out day bright", text: "The awning's shadow makes a sharp boundary on the ground." },
  { has: "awning", when: "out dark wet", text: "Rain taps the awning, with a heavier patter where it runs off." },
  { has: "brick", when: "out wet !lying", text: "Water darkens the brick more than the mortar between it." },
  { has: "brick", when: "out day bright !lying", text: "The uneven brickwork casts tiny shadows along its edges." },
  { has: "brick", when: "out dusk cloudy", text: "The brick is losing its color, leaving the joints as faint lines." },
  { has: "brick", when: "out snow", text: "Snow catches on the projecting edges of the brickwork." },
  { has: "metal", when: "out rain", text: "Rain rattles against the metal, changing pitch as the wind shifts." },
  { has: "metal", when: "out day bright", text: "The metal throws back bright glints at its sharper angles." },
  { has: "metal", when: "in wet", text: "Individual drops merge into a steady patter against the metal outside." },
  { has: "metal", when: "out dark hard", text: "You can hear the metal surfaces in the dark by the sharp rattle of rain on them." },
  { has: "window", when: "in glazed dawn", text: "Pale light at the windows is beginning to pick out the nearby walls." },
  { has: "window", when: "in glazed day cloudy", text: "The windows admit an even grey light, strongest close to the glass." },
  { has: "window", when: "in glazed dusk", text: "The room is growing dim from the corners toward the windows." },
  { has: "window", when: "in glazed night made", text: "Reflections of the lit room lie over the dark windowpanes." },
  { has: "window", when: "in glazed rain !night", text: "Drops gather on the panes, then run together in crooked lines." },
  { has: "window", when: "in glazed snow !night", text: "Flakes pass close to the glass, briefly sharp against the softer view outside." },
  { has: "corridor", when: "in seen !windy", text: "The corridor carries the sound of your footsteps farther than you expect." },
  { has: "corridor", when: "in windy", text: "A draft runs low along the corridor, stronger near the openings." },
  { has: "corridor", when: "in dark windy", text: "You feel the draft along the corridor without being able to see where it enters." },
  { has: "corridor", when: "in storm", text: "The storm is muffled here, rising and falling beyond the corridor." },
  { has: "leaks", when: "in hard", text: "You can hear a steady drip beneath the heavier sound of rain." },
  { has: "leaks", when: "in dark hard", text: "The same few drops keep sounding from somewhere in the dark room." },
  { has: "porch", when: "out day bright", text: "The porch's edges stand out sharply in the daylight." },
  { has: "porch", when: "out dusk", text: "The back of the porch has grown dim while its outer edge still holds some light." },
  { has: "rails", when: "out day bright !lying", text: "A thin gleam follows the upper edges of the rails." },
  { has: "rails", when: "out wet !lying", text: "Water beads along the rails and settles into their joints." },
  { has: "rails", when: "out fog !lying", text: "The rails run straight into the fog until their lines become impossible to follow." },
  { has: "rails", when: "out night carried !lying", text: "Your light picks out a short length of rail, bright on top and dark along the sides." },
];

const said = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); h ^= h >>> 15; return (Math.imul(h, 2246822507) ^ (h >>> 13)) >>> 0; };

/** Someone else's camp or house has people in it; a wreck doesn't. */
const LIVED_IN = /\b(Somebody|Someone|Coats|People have pushed|suppertime|pulling a blanket)\b/;

/** Every line that's true here now, in this place's own order. */
function linesHere(s: AreaState, now: number): Line[] {
  const m = moment(s, now), a = s.area;
  // Only what the place itself says: the names of scenery can belong to something shut away.
  // Nor what it says about next door ("KOIN Tower plaza is just northwest.").
  const text = `${a.name}. ${a.desc}`.split(/(?<=[.!?])\s+/).filter((x) => !NEXT_DOOR.test(x)).join(" ");
  const empty = !!a.tags?.some((t) => t === "ruin" || t === "dangerous");
  const key = `${a.id}:${Math.floor(now / DAY)}:${dayCycle(now).phase}`;
  return LINES.filter((l) => fits(m, l.when) && m.has("dark") === / dark\b/.test(` ${l.when}`) && HAS[l.has].test(text) && !(empty && LIVED_IN.test(l.text)))
    .sort((x, y) => said(`${key}:${x.text}`) - said(`${key}:${y.text}`));
}

const NEXT_DOOR = /\bjust (?:north|south|east|west)|^(?:North|South|East|West)\w*,/;

interface Read { at: number; area: string }

/**
 * What to add to the description for this person. Walking through, at most one line, not everywhere,
 * and never one they've read lately somewhere else; stopping to look, up to two.
 */
export function sceneLines(s: AreaState, me: Entity, now: number, arriving: boolean): string[] {
  const cfg = s.config.scenes;
  const read = { ...(me.attrs?.sceneRead as Record<string, Read> | undefined) };
  for (const [k, r] of Object.entries(read)) if (now - r.at > cfg.repeatHours * HOUR || r.at > now) delete read[k];
  const id = (l: Line) => said(l.text).toString(36);
  const fresh = linesHere(s, now).filter((l) => !read[id(l)] || read[id(l)]!.area === s.area.id);
  // What they read when they came in is still so.
  fresh.sort((x, y) => Number(!!read[id(y)]) - Number(!!read[id(x)]));
  const quiet = arriving && said(`${s.area.id}:${Math.floor(now / (6 * HOUR))}`) % 100 >= cfg.passingChance * 100;
  const out: Line[] = [];
  for (const l of quiet ? [] : fresh) if (out.length < (arriving ? 1 : 2) && !out.some((x) => x.has === l.has && l.has !== "any")) out.push(l);
  for (const l of out) read[id(l)] = { at: now, area: s.area.id };
  if (Object.keys(read).length) (me.attrs ??= {}).sceneRead = read;
  else if (me.attrs) delete me.attrs.sceneRead;
  return out.sort((x, y) => said(x.text) - said(y.text)).map((l) => l.text);
}

// ---------- What happened here ----------

const PLACE = "scene";
type MarkKind = "blood" | "casings" | "broken" | "name";
const KINDS: MarkKind[] = ["blood", "casings", "broken", "name"];
const markOf = (s: AreaState, kind: MarkKind, now: number): Trace | undefined => { const t = s.traces[traceKey(PLACE, kind)]; return t && t.until > now ? t : undefined; };

function mark(s: AreaState, kind: MarkKind, at: number, days: number, more: Partial<Trace> = {}): Trace {
  const before = markOf(s, kind, at);
  // Where people look after a place, they clean up.
  const until = at + (s.area.safe ? Math.min(days, s.config.scenes.safeDays) : days) * DAY;
  return leaveTrace(s, PLACE, kind, { at, until: Math.max(until, before?.until ?? 0), n: (before?.n ?? 0) + 1, ...more });
}

/** Something that throws brass about: not a bow. */
const isGun = (template: string) => /^ammo_/.test(TEMPLATES[template]?.weapon?.ammo ?? "");

/** Keep what matters from the things that just happened. */
export function recordMarks(s: AreaState, events: readonly GameEvent[], out: Out): void {
  const cfg = s.config.scenes;
  for (const ev of events) {
    if (ev.type === "death" && ev.data?.cause === "killed") {
      const corpse = typeof ev.data.corpse === "string" ? s.get(ev.data.corpse) : undefined;
      const animal = corpse?.name.startsWith("the carcass") ?? false;
      const previous = markOf(s, "blood", ev.at);
      const people = (previous?.blood?.people ?? previous?.n ?? 0) + (animal ? 0 : 1);
      mark(s, "blood", ev.at, s.area.outdoor ? cfg.bloodDays : cfg.bloodDaysIndoors, {
        blood: { activity: "fight", people, snowCm: surfaceScene(s).snow ? s.ground!.snowCm : 0 },
      });
      if (animal) continue; // Many hunted animals still aren't a battle between people.
      // People the world was written with. A raider who happened to be called something gets no stone.
      const who = /^(?!The |A |An )([A-Z].*?)(?: the | of |,|$)/.exec(TEMPLATES[ev.data.template as string]?.name ?? "")?.[1];
      if (who) {
        mark(s, "name", ev.at, cfg.nameDays, { who });
        aftermath(s, ev, "name", `${who} was killed here`, out);
      } else if (people >= cfg.battleDeaths) aftermath(s, ev, "blood", `${people} people have died here in the last few days`, out);
    } else if (ev.type === "craft" && ["butcher", "skin"].includes(String(ev.data?.action)) && ev.data?.fresh) {
      const before = markOf(s, "blood", ev.at);
      mark(s, "blood", ev.at, s.area.outdoor ? cfg.bloodDays : cfg.bloodDaysIndoors, { blood: {
        activity: ev.data.action as "butcher" | "skin", subject: String(ev.data.subjectName),
        people: before?.blood?.people ?? before?.n ?? 0, snowCm: surfaceScene(s).snow ? s.ground!.snowCm : 0,
      } });
    } else if (ev.type === "knockout") mark(s, "blood", ev.at, 1, { blood: { activity: "knockout", people: markOf(s, "blood", ev.at)?.blood?.people ?? 0, snowCm: surfaceScene(s).snow ? s.ground!.snowCm : 0 } });
    else if (ev.type === "attack") {
      if (typeof ev.data?.weapon === "string" && isGun(ev.data.weapon)) mark(s, "casings", ev.at, cfg.casingDays);
      const broke = /^.+ broke .+'s (door|barricade)$/.exec(ev.text)?.[1];
      if (broke) mark(s, "broken", ev.at, cfg.brokenDays, { who: broke });
    } else if (ev.type === "fire" && / burned down\b/.test(ev.text)) aftermath(s, ev, "fire", ev.text, out);
  }
}

const gmKey = (kind: string) => `aftermath_${kind}`;
/** The game master has said it better. */
const told = (s: AreaState, kind: string, now: number) => Object.entries(s.traces).some(([k, t]) => k.endsWith(`:gm_${gmKey(kind)}`) && t.until > now);

function markText(s: AreaState, kind: MarkKind, t: Trace, now: number, m: Set<string>): string | undefined {
  const hours = (now - t.at) / HOUR, out = !!s.area.outdoor, wild = !!s.area.tags?.includes("wild");
  const surface = surfaceScene(s), ground = surface.noun;
  const covered = surface.snow && hours > 2 && ((s.ground?.snowCm ?? 0) > (t.blood?.snowCm ?? 0) + 2 || m.has("snow"));
  if (kind === "name") {
    // Not while the body's still warm, and not if they're standing right here.
    if (hours < 6 || s.here().some((e) => e.kind !== "item" && e.name.startsWith(t.who!))) return undefined;
    return wild ? `Somebody has piled up a few stones, and scratched ${t.who!.toUpperCase()} into the top one.` : `Somebody has scratched ${t.who!.toUpperCase()} into the ${out ? "wall" : "doorframe"}, and a line under it.`;
  }
  if (covered) return kind === "blood" && hours < DAY / HOUR ? "There's something dark under the snow, in one place." : undefined;
  if (kind === "blood") {
    const seed = `${s.area.id}:${t.at}:${hours < 2 ? "fresh" : hours < 24 ? "dry" : "old"}:${surface.noun}`;
    const washed = (t.weathering?.rainHours ?? 0) + rainHours(s, t.weathering?.at ?? t.at, now);
    if (surface.exposed && washed > 0.5) return washed < 6
      ? m.has("wet") ? `Rain is thinning the blood ${surface.on}, ${prosePick(seed, ["softening its edges", "breaking the stain into faint streaks", "washing the red away"])}.` : `Rain has washed the blood ${surface.on} into faint streaks.` : undefined;
    if (surface.snow) return prosePick(seed, [
      `Fresh blood stands out against ${ground}${t.blood?.activity === "butcher" ? ", where a carcass was dressed" : ""}.`,
      `The snow is ${t.blood?.activity === "fight" || t.blood?.activity === "butcher" ? "trampled and bloody" : "spotted with blood"}${hours >= 2 ? "; the red has darkened" : ""}.`,
      `Blood has soaked into ${ground}, ${hours < 2 ? "bright around the disturbed patches" : (s.weather?.tempC ?? 1) <= 0 ? "leaving dark, frozen patches" : "leaving dark patches in the thawing snow"}.`,
    ]).replace(/^Fresh blood/, hours >= 2 ? "Dark blood" : "Fresh blood");
    if ((t.blood?.people ?? t.n ?? 1) >= s.config.scenes.battleDeaths) return hours < 12 ? `There's blood in several patches ${surface.on}.` : `${capital(ground)} is stained dark in several places. A lot of people have fought here.`;
    const work = t.blood?.activity === "butcher" ? " A carcass was butchered here." : t.blood?.activity === "skin" ? "An animal was skinned here." : "";
    return (hours < 2 ? prosePick(seed, [`There's fresh blood ${surface.on}.`, `Fresh blood marks ${ground}, still bright at the edges.`, `A fresh bloodstain spreads ${surface.on}.`])
      : hours < 24 ? prosePick(seed, [`Blood has dried brown ${surface.on}.`, `Smears of blood have dried brown ${surface.on}.`])
      : `There's an old dark stain ${surface.on}.`) + (work ? ` ${work.trim()}` : "");
  }
  if (kind === "casings") return (t.n ?? 1) < 3 ? undefined : (t.n ?? 1) < 12 ? `A few spent casings lie ${surface.on}.` : `Dozens of spent casings are scattered ${surface.on}.`;
  return hours < 48 ? `The splintered remains of a ${t.who} lie where they fell.` : `Somebody has kicked what's left of a ${t.who} into a heap${out ? " off to one side" : " against the wall"}.`;
}
const capital = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

/** What people did here, as it looks by now. */
export function markNotes(s: AreaState, now: number): string[] {
  const m = moment(s, now);
  return KINDS.flatMap((k) => { const t = markOf(s, k, now); const text = t && !told(s, k, now) ? markText(s, k, t, now, m) : undefined; return text ? [text] : []; });
}

// ---------- One line from the game master ----------

const REQUEST = /^\(aftermath:(\w+)\)/;

/** Something people would remember: ask for a sentence, if somebody's here and nobody asked lately. */
function aftermath(s: AreaState, ev: GameEvent, kind: string, what: string, out: Out): void {
  const cfg = s.config.scenes, key = traceKey(PLACE, "asked");
  if (!s.config.gm.enabled || (s.traces[key]?.until ?? 0) > ev.at) return;
  const actor = (ev.actor ? s.get(ev.actor) : undefined)?.player ? s.get(ev.actor!)! : s.onlinePlayers()[0];
  if (!actor?.player?.online) return;
  leaveTrace(s, PLACE, "asked", { at: ev.at, until: ev.at + cfg.askDays * DAY });
  const surface = surfaceScene(s);
  out.host.push({ type: "gm", player: actor.name, beat: true, text: `(aftermath:${kind}) ${what}. Write the one sentence this leaves in the place's description. The visible surface is ${surface.noun}; ${surface.exposed ? `weather: ${s.weather?.condition ?? "unknown"}` : "sheltered from falling rain and snow"}. Use only these events and the place's established features.` });
}

/** An answer to that request may only change how the place looks, once, and not for ever. */
export function aftermathOnly(s: AreaState, request: string, effects: GmEffect[]): GmEffect[] {
  const kind = REQUEST.exec(request)?.[1];
  if (!kind || !Array.isArray(effects)) return effects;
  const fx = effects.find((e) => e?.type === "change_place" && typeof e.text === "string" && e.text.trim());
  return fx?.type === "change_place" ? [{ type: "change_place", key: gmKey(kind), text: fx.text, days: Math.min(s.config.scenes.aftermathDays, fx.days || s.config.scenes.aftermathDays) }] : [];
}

/** Rain removes exposed blood permanently, rather than merely hiding it while the sky is wet. */
export function weatherMarks(s: AreaState, now: number): void {
  const t = markOf(s, "blood", now);
  if (!t || !surfaceScene(s).exposed) return;
  const from = t.weathering?.at ?? t.at;
  if (now <= from) return;
  const washed = (t.weathering?.rainHours ?? 0) + rainHours(s, from, now);
  t.weathering = { at: now, rainHours: washed };
  if (washed >= 6) t.until = Math.min(t.until, now);
}
