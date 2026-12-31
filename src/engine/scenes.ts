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
import { SIGHTS } from "../world/sights";
import { TEMPLATES } from "./content";
import { dayCycle } from "./daylight";
import { lightNow, moonlit } from "./light";
import { coverOf, underground } from "./shelter";
import { tideHeight } from "./tides";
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
  if (a.outdoor && coverOf(a) === "open") out.add("open");
  // Where the tide is followed, the flats are only there to look at when it's out.
  if (a.tide && tideHeight(s, a.tide.station) > 1.2) out.add("hightide");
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
const conditionTerms = new Map<string, (string | string[])[]>();
export function fits(m: Set<string>, when: string): boolean {
  let terms = conditionTerms.get(when);
  if (!terms) {
    terms = when.split(" ").map(word => word[0] === "!" ? word.slice(1) : word.split("|"));
    // Cache syntax, never weather-dependent answers. Bound custom/generated conditions too.
    if (conditionTerms.size >= 2048) conditionTerms.delete(conditionTerms.keys().next().value!);
    conditionTerms.set(when, terms);
  }
  for (const term of terms) {
    if (typeof term === "string") { if (m.has(term)) return false; }
    else if (!term.some(word => m.has(word))) return false;
  }
  return true;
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
  // Views, and other things the weather takes away.
  { was: /Mount Hood stands right over it, huge and white\./, now: [["fog|hard|snow", "Mount Hood is right over it, somewhere behind the weather."], ["night", "Mount Hood stands right over it, a paler piece of the dark."]] },
  { was: /Mount Hood stands right over the end of the street\./, now: [["fog|hard|snow", "Mount Hood ought to be standing right over the end of the street, but there's only cloud."]] },
  { was: /Mount Baker hangs white over the end of every street in Bellingham that points the right way\./, now: [["fog|wet|snow", "On a better day, Mount Baker hangs white over the end of every street in Bellingham that points the right way."]] },
  { was: /with Mount Rainier filling the gap at its mouth\./, now: [["fog|wet|snow", "with the gap at its mouth full of cloud where Mount Rainier should be."]] },
  { was: /The Elkhorn Mountains stand up white to the west\./, now: [["fog|hard|snow", "The Elkhorn Mountains are to the west, behind the cloud."], ["night", "The Elkhorn Mountains are to the west, a jagged edge to the stars."]] },
  { was: /and the mountains stand straight up behind the town\./, now: [["fog|hard|snow", "and the mountains go straight up behind the town into the cloud."]] },
  { was: /The marsh spreads out silver to every horizon\./, now: [["fog", "The marsh spreads out on every side and goes off into the fog."], ["night", "The marsh spreads out black to every horizon."], ["lying", "The marsh spreads out white to every horizon."]] },
  { was: /From up here you can see the whole of Echo, the Umatilla River bending past its west side, and I-84's grey ribbon to the north\./, now: [["fog", "On a clear day you can see the whole of Echo from up here. Today it's the nearest roofs, and fog."]] },
  { was: /You can see down the highway both ways until it bends\./, now: [["fog", "You'd be able to see down the highway both ways, if it weren't for the fog."]] },
  { was: /From up here the valley is mostly treetops, with one line of water and one thread of smoke\./, now: [["fog", "From up here the valley is full of fog, with the tallest treetops standing out of it."], ["night", "From up here the valley is one dark shape, with a thread of smoke going up against the sky."]] },
  { was: /Pike Place Market is crowded again: stalls of fish, bread, apples, flowers and everything else fill the arcades/, now: [["night", "Pike Place Market has packed up until morning, and there's nothing in the arcades but bare stalls,"]] },
  { was: /and the whole coast south to Cannon Beach is laid out beyond them\./, now: [["fog", "and beyond them the coast goes off south into fog."], ["night", "and beyond them the coast goes off south, black, with a thin white edge to it."]] },
  { was: /The ridge looks straight into the crater of Mount St\. Helens, five miles off\./, now: [["fog|hard|snow", "The ridge looks straight into the crater of Mount St. Helens, five miles off, when there's no cloud in the way."]] },
  { was: /The mountain's open side is a vast grey amphitheatre with a lava dome steaming inside it\./, now: [["fog|hard|snow", "All you can make out is grey slope, going down into grey."], ["night", "At night it's a great black gap with a little steam rising out of it."]] },
  { was: /Seattle lies at your feet, five hundred and twenty feet down, and the wind whistles through the safety bars\./, now: [["fog", "Seattle is somewhere at your feet, five hundred and twenty feet down in the fog, and the wind whistles through the safety bars."]] },
  { was: /Beyond the city are the Sound, the Olympics, Rainier, the Cascades and the lakes\./, now: [["fog|hard|snow", "There ought to be mountains on every side. There's cloud."], ["night", "Beyond the city the Sound is a paler dark, and the mountains are only where the stars stop."]] },
  { was: /Smoke rises from a thousand chimneys\. You can see who's moving and who isn't\./, now: [["fog", "A few of the taller roofs show, and go again."], ["night", "There are lights down there, small ones, a long way apart."]] },
  { was: /From the deck you can see down every street in the old city\./, now: [["fog", "From the deck you can see the next two roofs, and then fog."]] },
  { was: /The whole south Sound spreads out below: the inlets, the islands, the smoke of Olympia, and on a clear day the Olympics white to the north-west and Rainier huge to the east\./, now: [["fog", "The whole south Sound is down there, under the fog."], ["night", "The whole south Sound spreads out below, black water and blacker islands, with the lamps of Olympia along one edge."]] },
  { was: /There's a mountain in the tarn, upside down\./, now: [["fog|wet|snow|windy", "On a still, clear day there's a mountain in the tarn, upside down."], ["lying|ice", "The tarn's under snow."], ["night", "There are pieces of sky in the tarn, and a black shape that must be a mountain."]] },
  { was: /From here you can see into Canada, and down every valley to the sea\./, now: [["fog|hard|snow", "You're in the cloud, or it's in you."], ["night", "Down the valleys you can see a light or two. One of them's in Canada."]] },
  { was: /The town and the river are spread out below\./, now: [["fog", "The town and the river are below, somewhere in the fog."], ["night", "The town's few lights are below, and then the wide dark of the river."]] },
  { was: /The whole river mouth is below you: the bar, the jetties, the ocean going on and on\./, now: [["fog", "The river mouth is below you, and all of it's fog."], ["night", "The river mouth is below you in the dark, with the bar showing white where it breaks."]] },
  { was: /On a clear day you can see the bar breaking white, Saddle Mountain, Mount St\. Helens, and every boat on the river\./, now: [["night", "By day you can see as far as Mount St. Helens. Now it's the lights of the town, and the river going by without any."]] },
  { was: /From this bald, grassy top you can see the whole coast from Tillamook Head to Cape Meares, with Nehalem Bay a silver curve in the middle of it\. The sea is sixteen hundred feet down\./, now: [["fog", "The summit is bald rock and grass, and the sea is sixteen hundred feet down, under the fog. You can hear it."], ["night", "The coast goes off either way from this bald top, a pale line of surf in the dark, sixteen hundred feet down."]] },
  { was: /The coast runs off north and south, a hundred and fifty feet below the lantern gallery\./, now: [["fog", "The lantern gallery is a hundred and fifty feet up, and there's nothing to see from it but fog."], ["night", "The surf makes a white line north and south, a hundred and fifty feet below the lantern gallery."]] },
  { was: /Newport's bridge arches to the south, and on a clear day the whales' blows are everywhere\./, now: [["fog", "The sea's down there, breathing."], ["night", "A few lights to the south are Newport."]] },
  { was: /The whole valley spreads out round you: the river, the farms, the Cascades with Mount Jefferson and Hood standing white, and the Coast Range dark in the west\./, now: [["fog", "The whole valley's round you, and full to the brim with fog."], ["night", "The whole valley's dark round you, with farm lights scattered over it, and the mountains no more than an edge."]] },
  { was: /Above you the mountain's summit; below, the whole of Oregon's Cascades marching south, Jefferson, the Sisters, all of them white\./, now: [["fog|hard|snow", "Above you is cloud, and below you is cloud, and the snow is the same color as both."], ["night", "Above you the summit blocks out the stars. Below, the Cascades go off south, one pale shape after another."]] },
  { was: /with the Olympics white across the water\./, now: [["fog|hard|snow", "with cloud where the Olympics should be."], ["night", "with the Olympics a black edge across the water."]] },
  { was: /The harbour mouth is far below, the mountains are ahead and the city's behind\./, now: [["fog", "The deck goes off into fog in front of you, and behind you, and the harbour mouth is a long way down in it."], ["night", "The harbour mouth is far below and black, the mountains are ahead, and the city's lights are behind."]] },
  { was: /looking out across the strait to Canada\./, now: [["fog", "looking out into the fog on the strait."]] },
  { was: /with Portland's towers small across the water\./, now: [["fog", "with fog where Portland should be."], ["night", "with Portland across the water, a few lights in a lot of tall dark."]] },
  { was: /you can see the Space Needle\./, now: [["fog", "you can see fog, where the Space Needle should be."]] },
  { was: /and the view across the lake to the city is the best in town\./, now: [["fog", "and on any other day the view across the lake is the best in town."], ["night", "and across the lake the city's towers stand up black."]] },
  { was: /The Gorge spreads out east, cliffs and falls and the river shining\./, now: [["fog", "The Gorge goes off east into the fog, with one dark cliff standing out of it."], ["night", "The Gorge spreads out east, black cliffs and a paler river."]] },
  { was: /and the whole western Gorge laid out east\./, now: [["fog", "and the western Gorge full of fog to the east."]] },
  { was: /You can see the river through the grated deck of the toll bridge from Hood River, all the way across to the Washington side\./, now: [["night", "You can hear the river through the grated deck of the toll bridge from Hood River, all the way across to the Washington side."]] },
  { was: /Spray beads along the viewing rail/, now: [["cold", "Spray freezes along the viewing rail"]] },
  { was: /Wheel ruts hold black water beneath overhanging branches\./, now: [["ice", "Wheel ruts hold black ice beneath overhanging branches."], ["lying", "Wheel ruts show as two long dips in the snow beneath overhanging branches."], ["parched", "Wheel ruts have dried to cracked mud beneath overhanging branches."]] },
  { was: /Light falls between missing roof boards/, now: [["night", "The night sky shows between missing roof boards, and what light there is falls"]] },
  { was: /the lake catches brief strips of sunlight between the trees/, now: [["night", "the lake lies black between the trees"], ["cloudy|fog|wet|snow", "the lake lies grey between the trees"]] },
  { was: /Fish break the surface beneath it, and small bird prints mark the mud\./, now: [["ice", "The water beneath it has iced over at the edge, and small bird prints are frozen into the mud."], ["lying", "Small bird prints cross the snow beneath it."]] },
  { was: /The view goes back down over the whole plateau, brown and gold to the Columbia\./, now: [["fog", "The view goes back down over the plateau as far as the fog lets it."], ["lying", "The view goes back down over the whole plateau, white to the Columbia."], ["night", "The view goes back down over the whole plateau, dark to the Columbia."]] },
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
  trees: /\b(trees(?! stand up to their necks)|firs|maples|cottonwoods|forest(?! of clamps| and the sea)|woods|elms|oaks)\b/i,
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
  // Beyond the city: water, weather and country.
  surf: /\b((?<!forest and )surf\b(?! shop)|sea stacks?|breakers|with the sea on one side|ocean fills|waves exploding|(?:crescent|exposed) beach|beach (?:backed by|of small coves|scattered with rocks)|(?:rocky|raised|inshore rock) shelf|inshore (?:outcrop|rock ridge)|outcrop near|rattle in the waves)/i,
  sand: /\b(dunes?|(?:miles|mountains) of (?:flat |square )?sand|sand spit|(?:sandy|flat|wide|wild|long) beach\b(?! down)|beach of (?:red|round|driftwood))/i,
  boats: /\b((?<!in a sheltered )marina|moored|fishboats|(?:fishing|charter) boats|fishing fleet|sailboats|crabbers|boats (?:tied|in rows|that row)|(?:working|narrow|small) harbour|barges moored)\b/i,
  tide: /\b(tideflats|salt marsh|oyster beds|clammers)\b/i,
  planks: /\b(boardwalk|jetty where|planks (?:laid|on)|long (?:wooden pier|wharf)|the timber quay)\b/i,
  creek: /\b((?<!small |above the |dammed a )creek\b(?! lie| canyon)|narrow canal|into the canal|Clear-looking water|weir|(?<!up the )(?!Hood |Umatilla |Willamette |Day )[A-Z][a-z]+ River\b(?! (?:road|valley|Valley)))/,
  falls: /\b(ribbon of water|white water|a falls (?:that|drops)|the upper falls crashing|waterfalls along|rushing water|river dropping|waterfall splitting)\b/i,
  fields: /\b(wheat is planted|wheat hills|hay (?:and berries|fields)|pastures|farmland|farm country|melon fields|tulip fields|fields of (?:bulbs|hops)|lavender|dairy farms|hop fields|hops climb)\b/i,
  orchard: /\b((?<!Hollow's |to the )orchards|fruit trees|apple trees|pear trees)\b/i,
  vines: /\b((?<!valley's )vineyards|rows of vines)\b/i,
  sage: /\b(sage|sagebrush|dry canyon|brown cliffs|brown hills|bare bluff|wheat hills)\b/i,
  cliffs: /\b((?<!walk under )cliffs?|basalt|canyon(?! for ships| road))\b/,
  mountain: /\b((?<!climbs to )Mount (?:Hood|Rainier|Baker|Si)(?! Highway)|Olympics rise|laid out in front of you|Elkhorn Mountains|mountains? (?:stand|rise|rising|straight)|mountain's (?:shoulder|skirts|glaciers|open side)|the peak framed)/,
  highway: /\b((?<!drops to )US \d+|I-\d+\b(?!'s)|Highway \d+\w?|four lanes|freeway(?! is))\b/,
  silos: /\b(silos|grain elevator|grain terminal)\b/i,
  turbines: /\bwind turbines\b/i,
  lawn: /\b(lawns?|playing fields|meadows?|ball field|grassy (?:park|slope|summit|point|plateau))\b/i,
  conifers: /\b(pines|spruce(?! stumps| goose)|hemlock|firs|cedars|old-growth|cedar crowd)\b/i,
  reeds: /\breeds\b/i,
  ruts: /\b(rutted|wheel ruts|cart lane|wagon ruts)\b/i,
  mainstreet: /\b[Mm]ain street\b/,
  steel: /\b(steel (?:arch|truss|cantilever)|suspension bridge|steel toll bridge|cranes|catwalk sways|rusted legs|refineries)\b/i,
  sky: /./,
  corridor: /\b(corridor|hallway|stairwell)\b/i,
} satisfies Record<string, RegExp>;

interface Line { has: keyof typeof HAS; when: string; text: string; own?: true }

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
  { has: "chimney", when: "out dusk !fog", text: "The chimney stacks are becoming silhouettes against the evening sky." },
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

  // Beyond the city.
  { has: "highway", when: "out day cloudy", text: "The road is the same grey as the sky it runs into." },
  { has: "highway", when: "out night bright !moon", text: "There are no headlights in either direction, only stars." },
  { has: "creek", when: "out day cloudy", text: "The water slides by without a glint on it." },
  { has: "creek", when: "out night moon", text: "The moon shows where the water runs quick and where it's smooth." },
  { has: "fields", when: "out day cloudy", text: "Under this sky the fields are all one dull color." },
  { has: "fields", when: "out night moon", text: "The fields are grey under the moon, and the fence lines black." },
  { has: "orchard", when: "out day cloudy", text: "With no sun, there's no telling one side of the rows from the other." },
  { has: "orchard", when: "out night moon !lying", text: "The moon lays the shadow of each row across the next." },
  { has: "conifers", when: "out day cloudy", text: "The evergreens look nearly black against the cloud." },
  { has: "conifers", when: "out night moon", text: "Moonlight gets a little way in among the trunks and gives up." },
  { has: "cliffs", when: "out day cloudy", text: "The rock looks flat in this light, with no shadows to show its shape." },
  { has: "cliffs", when: "out night moon", text: "One face of the rock is pale in the moonlight. The rest might not be there." },
  { has: "sand", when: "out day cloudy !lying", text: "The sand is dull and close-packed, and takes a clean print." },
  { has: "sand", when: "out night moon !lying", text: "The sand is pale enough in the moonlight to walk by." },
  { has: "boats", when: "out day cloudy", text: "The water round the hulls is flat and grey." },
  { has: "boats", when: "out night moon", text: "The moon picks out the wet parts of the hulls." },
  { has: "mainstreet", when: "out day cloudy", text: "The main street is all one shade, both sides of it." },
  { has: "mainstreet", when: "out night moon", text: "One side of the main street has the moon, and the other has the shadows." },
  { has: "lawn", when: "out day cloudy !lying", text: "The green of the grass is stronger under the cloud." },
  { has: "lawn", when: "out night moon !lying", text: "The open ground is grey under the moon, with a black edge." },
  { has: "sage", when: "out day cloudy", text: "The cloud has flattened the hills into a single brown line." },
  { has: "steel", when: "out day cloudy", text: "The steelwork is a darker grey against a lighter one." },
  { has: "steel", when: "out night moon", text: "The moon has put a thin bright edge on the steelwork." },
  { has: "planks", when: "out day cloudy !wet", text: "The planks are the same silver-grey as the sky." },
  { has: "tide", when: "out night moon !hightide", text: "The moon finds every wet place on the flats." },
  { has: "surf", when: "out dawn !fog !hard", text: "The breakers show white before anything else does." },
  { has: "surf", when: "out day bright", text: "Sunlight comes through each wave for a moment, green, before it breaks." },
  { has: "surf", when: "out day cloudy", text: "The sea and the sky are the same grey, with one hard line between them." },
  { has: "surf", when: "out dusk clear", text: "The wash at the edge of the sea holds the color of the sky after the rest has lost it." },
  { has: "surf", when: "out fog", text: "You can hear the waves a good way before you can see them." },
  { has: "surf", when: "out windy !fog", text: "Spray blows back off the top of every wave." },
  { has: "surf", when: "out storm", text: "The waves are breaking a long way out, one on top of another." },
  { has: "surf", when: "out rain", text: "Rain and spray come in together, and only one of them is salt." },
  { has: "surf", when: "out night moon !fog", text: "The moon shows each wave as it breaks, and nothing in between." },
  { has: "surf", when: "out dark", text: "The surf is louder in the dark. You can hear the whole length of it." },
  { has: "surf", when: "out dark still", text: "Between waves there's a long hiss as the water goes back." },
  { has: "sand", when: "out windy dry !lying", text: "Dry sand runs along the ground in thin streams, ankle high." },
  { has: "sand", when: "out dawn !wet !lying", text: "The low light picks out every ripple in the sand." },
  { has: "sand", when: "out wet !lying", text: "The rain has pocked the sand and darkened it." },
  { has: "sand", when: "out lying", text: "Snow covers the sand down to the reach of the water, and stops in a line." },
  { has: "sand", when: "out heatwave", text: "The sand is too hot to put a hand on." },
  { has: "sand", when: "out dusk clear !lying", text: "Every footprint in the sand has filled with shadow." },
  { has: "sand", when: "out dark dry !lying", text: "The sand gives underfoot, and you can't see how far down the next step is." },
  { has: "sand", when: "out ice cold !lying", text: "The top of the sand has frozen into a crust that breaks as you step." },
  { has: "boats", when: "out windy", text: "Loose lines slap against the hulls, all out of time." },
  { has: "boats", when: "out still day", text: "The boats sit on their own reflections." },
  { has: "boats", when: "out dawn !hard", text: "The decks are dark with dew." },
  { has: "boats", when: "out fog", text: "The nearest hulls are plain enough. The rest are only shapes, and then not even that." },
  { has: "boats", when: "out hard", text: "Rain drums on the hulls and runs off the decks in strings." },
  { has: "boats", when: "out lying", text: "Snow has rounded off the decks and the coils of rope." },
  { has: "boats", when: "out dusk clear", text: "The boats are black against what's left of the light." },
  { has: "boats", when: "out dark", text: "Hulls creak against their lines somewhere in the dark." },
  { has: "boats", when: "out ice cold", text: "The mooring lines are stiff and white with frost." },
  { has: "tide", when: "out day cloudy !hightide", text: "The mud and the sky are the same dull silver." },
  { has: "tide", when: "out dawn !hard !fog !hightide", text: "The flats shine at first light, cut up by small dark channels." },
  { has: "tide", when: "out day bright mild !hightide", text: "The sun has brought up the smell of mud and salt." },
  { has: "tide", when: "out fog !hightide", text: "Past the first few yards of shore there's only fog, and the smell of salt." },
  { has: "tide", when: "out dark still !hightide", text: "Small wet clicks come from the mud, all along the shore." },
  { has: "tide", when: "out cold ice !hightide", text: "There's a skin of ice on the shallowest pools, and none on the salt water." },
  { has: "planks", when: "out wet", text: "The planks are dark and slick, and shine along the grain." },
  { has: "planks", when: "out ice", text: "Frost has whitened the planks, except where feet have crossed." },
  { has: "planks", when: "out lying", text: "Snow lies along each plank, with a dark line at every gap." },
  { has: "planks", when: "out day bright", text: "Stripes of light come through the gaps in the planks, and lie on whatever's below." },
  { has: "planks", when: "out parched", text: "The planks have dried and shrunk, and some of the nails stand proud." },
  { has: "planks", when: "out dark", text: "The planks knock hollow under your feet." },
  { has: "creek", when: "out hard", text: "The water is running faster than usual, and has turned the color of milky tea." },
  { has: "creek", when: "out ice cold", text: "Ice has grown out from both banks and left a dark strip down the middle." },
  { has: "creek", when: "out dawn !hard", text: "A little mist follows the water and goes no wider than the banks." },
  { has: "creek", when: "out day bright", text: "Broken sunlight moves over the bottom, close to the bank." },
  { has: "creek", when: "out parched", text: "The water has dropped, and left a pale band along the banks where it used to be." },
  { has: "creek", when: "out lying", text: "The water runs black between white banks." },
  { has: "creek", when: "out dusk", text: "The water keeps a little light after the banks have gone dark." },
  { has: "creek", when: "out dark", text: "You can hear the water better than you could by day." },
  { has: "falls", when: "out windy", text: "The wind pulls the falling water sideways, and lets it go again." },
  { has: "falls", when: "out day bright", text: "A short piece of rainbow hangs in the spray, and moves when you do." },
  { has: "falls", when: "out cold ice|lying", text: "Ice has built up in columns on either side of the falling water." },
  { has: "falls", when: "out hard", text: "The water is coming down brown, and twice as loud." },
  { has: "falls", when: "out fog", text: "The water seems to fall out of nothing at all." },
  { has: "falls", when: "out dawn|dusk", text: "The falling water is the brightest thing in sight." },
  { has: "falls", when: "out dark", text: "You can feel the spray and the noise of the water, and see neither." },
  { has: "fields", when: "out dawn !hard !fog", text: "Mist lies in the low parts of the fields, flat as a sheet." },
  { has: "fields", when: "out windy !lying", text: "The wind crosses the fields in long moving bands." },
  { has: "fields", when: "out lying", text: "The fields are blank. Only the fence lines show which is whose." },
  { has: "fields", when: "out hard", text: "Water stands in the furrows." },
  { has: "fields", when: "out heatwave", text: "The air shakes above the fields, and the far side seems to float." },
  { has: "fields", when: "out dusk clear", text: "The light goes last from the far edge of the fields." },
  { has: "fields", when: "out parched", text: "Dust hangs over the field tracks and takes its time settling." },
  { has: "fields", when: "out dark still", text: "The fields are quiet enough to hear a gate move." },
  { has: "fields", when: "out ice", text: "Frost has whitened the field edges, and the furrows ring underfoot." },
  { has: "orchard", when: "out dawn !hard", text: "The rows of trees show one at a time as the light gets to them." },
  { has: "orchard", when: "out windy", text: "The fruit trees all move together, row by row." },
  { has: "orchard", when: "out lying", text: "Every branch in the orchard rows has a white line drawn along the top." },
  { has: "orchard", when: "out ice cold", text: "The twigs are glazed with ice, and click when the air moves." },
  { has: "orchard", when: "out day bright !lying", text: "The shade under the fruit trees falls in even rows, like the trees." },
  { has: "orchard", when: "out wet", text: "Water runs down the trunks and leaves them black." },
  { has: "orchard", when: "out dusk", text: "It's already dark between the rows, though not above them." },
  { has: "orchard", when: "out dark", text: "You can tell the rows by feel: a trunk, six paces, a trunk." },
  { has: "vines", when: "out lying", text: "Only the posts and the top wire of the vine rows show above the snow." },
  { has: "vines", when: "out dusk clear", text: "The vine rows throw long stripes of shadow downhill." },
  { has: "vines", when: "out day bright", text: "The rows of vines run together with distance, and look combed." },
  { has: "vines", when: "out fog", text: "Three rows of vines are clear, two are faint, and then there's fog." },
  { has: "vines", when: "out windy", text: "The trellis wires hum." },
  { has: "sage", when: "out wet", text: "The rain has brought out the smell of sage, sharp and clean." },
  { has: "sage", when: "out day bright mild", text: "The light is hard and the shadows have edges." },
  { has: "sage", when: "out windy", text: "Grit comes along on the wind, and gets between your teeth." },
  { has: "sage", when: "out dusk clear", text: "The hills go from brown to violet, and then lose their edges." },
  { has: "sage", when: "out dawn clear", text: "The first sun lights every dry fold in the hills." },
  { has: "sage", when: "out heatwave", text: "Heat comes up from the ground as well as down from the sky." },
  { has: "sage", when: "out lying", text: "Dry stems stand up through the snow, each with a small hollow melted round it." },
  { has: "sage", when: "out night clear !fog", text: "The stars go all the way down to the hills." },
  { has: "sage", when: "out dark still", text: "It's so quiet that you can hear your own coat move." },
  { has: "cliffs", when: "out wet", text: "Water has found its way down the rock face in dark streaks." },
  { has: "cliffs", when: "out day bright mild", text: "The rock gives back the sun's heat as you come near it." },
  { has: "cliffs", when: "out fog", text: "The rock goes up into the fog, and there's no telling how far." },
  { has: "cliffs", when: "out dusk clear", text: "The top of the rock is still lit. The bottom has been in shadow for an hour." },
  { has: "cliffs", when: "out dawn clear", text: "Sunlight is working its way down the rock face, a ledge at a time." },
  { has: "cliffs", when: "out lying", text: "Snow has settled on every ledge and left the steep rock bare." },
  { has: "cliffs", when: "out ice cold", text: "Icicles hang along the seams in the rock." },
  { has: "cliffs", when: "out dark", text: "Now and then a small stone comes down somewhere, and takes its time landing." },
  { has: "cliffs", when: "out windy", text: "The wind changes note as it goes round the rock." },
  { has: "mountain", when: "out dawn clear", text: "The high snow has turned pink. Nothing down here has any color yet." },
  { has: "mountain", when: "out dusk clear", text: "The high ground keeps the sun after everywhere else has lost it." },
  { has: "mountain", when: "out rain|drizzle|fog", text: "The cloud has come right down onto the lower slopes." },
  { has: "mountain", when: "out day cloudy", text: "Cloud has cut the mountains off halfway up." },
  { has: "mountain", when: "out day clear", text: "The high slopes are so sharp in this light that they look closer than they are." },
  { has: "mountain", when: "out night moon", text: "The snow up high shows faintly under the moon." },
  { has: "mountain", when: "out storm|snow", text: "The weather is coming down off the high ground in long grey curtains." },
  { has: "highway", when: "out heatwave", text: "Heat shakes above the road, so that the far end of it looks wet." },
  { has: "highway", when: "out hard", text: "Water runs in the worn tracks of the old lanes." },
  { has: "highway", when: "out lying", text: "Under the snow you can only tell the road by how flat it is." },
  { has: "highway", when: "out dawn clear", text: "The low sun comes straight along the road." },
  { has: "highway", when: "out fog", text: "The road goes about a stone's throw in each direction, and then it's only fog." },
  { has: "highway", when: "out windy", text: "The wind has nothing to stop it along the road, and doesn't stop." },
  { has: "highway", when: "out dusk", text: "The painted lines are the last thing on the road to go dark." },
  { has: "highway", when: "out ice", text: "The road has a grey shine on it. That's ice." },
  { has: "highway", when: "out night moon", text: "The road is a pale strip in the moonlight." },
  { has: "highway", when: "out dark still", text: "Nothing is moving on the road, near or far. You'd hear it." },
  { has: "silos", when: "out windy", text: "Wind booms in the empty tops of the grain silos." },
  { has: "silos", when: "out dusk clear", text: "The grain towers catch the last sun, well above everything else." },
  { has: "silos", when: "out dawn clear", text: "The shadow of the grain towers reaches right out of town." },
  { has: "silos", when: "out fog", text: "The tops of the grain towers are lost in the fog." },
  { has: "turbines", when: "out windy", text: "The turbines stand still in all this wind, and moan a little." },
  { has: "turbines", when: "out dusk clear", text: "The turbine blades are black against the evening sky." },
  { has: "turbines", when: "out fog", text: "The fog has taken the turbines off at the knees." },
  { has: "lawn", when: "out dawn !wet !lying !ice", text: "The grass is grey with dew, and your footprints show dark across it." },
  { has: "lawn", when: "out ice !lying", text: "The grass is white with frost, and crunches." },
  { has: "lawn", when: "out hard !lying", text: "Water squeezes up out of the grass around your boots." },
  { has: "lawn", when: "out lying", text: "Snow has made one smooth sheet of the open ground." },
  { has: "lawn", when: "out parched !lying", text: "The grass has gone the color of straw." },
  { has: "lawn", when: "out dusk clear !lying", text: "Long shadows lie right across the grass." },
  { has: "lawn", when: "out dark !lying !hard", text: "The grass is soft underfoot, and hides the sound of your steps." },
  { has: "conifers", when: "out still mild dry", text: "It smells of resin under the trees." },
  { has: "conifers", when: "out windy", text: "The wind makes a long low sound in the needles, like water." },
  { has: "conifers", when: "out lying", text: "Snow has bent the lower branches of the evergreens to the ground." },
  { has: "conifers", when: "out wet", text: "The needles hold on to the rain and let it go a drop at a time." },
  { has: "conifers", when: "out day bright", text: "It's half dark under the evergreens, even with the sun out." },
  { has: "conifers", when: "out dark !hard", text: "Under the evergreens it's darker than the rest of the night." },
  { has: "reeds", when: "out windy", text: "The reeds hiss and bow, and straighten up behind the gust." },
  { has: "reeds", when: "out still !hard", text: "Not one reed is moving." },
  { has: "reeds", when: "out ice|lying cold", text: "The reeds stand stiff and pale, with ice around their feet." },
  { has: "reeds", when: "out dawn !hard", text: "The tops of the reeds stand clear of the mist, with nothing under them." },
  { has: "reeds", when: "out dark", text: "The reeds rub together, and it sounds like whispering until you listen." },
  { has: "ruts", when: "out hard", text: "The ruts are running like two small streams." },
  { has: "ruts", when: "out ice", text: "The ruts have frozen hard, and turn your ankles." },
  { has: "ruts", when: "out parched", text: "The ruts are baked as hard as brick, with dust on top." },
  { has: "ruts", when: "out lying", text: "Snow has filled the ruts level." },
  { has: "ruts", when: "out puddles dry", text: "Water stands in the ruts, with sky in it." },
  { has: "mainstreet", when: "out dawn !hard !fog", text: "The sun has reached one side of the main street, and not the other." },
  { has: "mainstreet", when: "out dusk", text: "The main street is darker than the sky at the end of it." },
  { has: "mainstreet", when: "out windy dry", text: "Dust and paper go by down the main street." },
  { has: "mainstreet", when: "out fog", text: "You can only see from one end of the main street to about the middle." },
  { has: "mainstreet", when: "out lying", text: "The snow on the main street has been walked into a narrow grey path." },
  { has: "mainstreet", when: "out hard", text: "Rain has cleared the middle of the main street." },
  { has: "steel", when: "out windy", text: "The wind finds a note in the steelwork, and holds it." },
  { has: "steel", when: "out heatwave", text: "The steel ticks as it swells in the heat." },
  { has: "steel", when: "out ice", text: "Frost has furred the cold side of the steel." },
  { has: "steel", when: "out dusk clear", text: "The steelwork stands black against the light." },
  { has: "steel", when: "out wet", text: "Rust-colored water drips from the steel." },
  { has: "sky", when: "out open dawn clear", text: "There's a band of light along the east, and the last stars are going out." },
  { has: "sky", when: "out open dawn cloudy", text: "The day comes up grey, with no one moment when it starts." },
  { has: "sky", when: "out open day clear mild", text: "There are a few high streaks of cloud, and they aren't going anywhere." },
  { has: "sky", when: "out open day clear cold", text: "The sun is out, with no warmth in it." },
  { has: "sky", when: "out open day cloudy windy", text: "Cloud goes over fast and low." },
  { has: "sky", when: "out open day cloudy still", text: "The cloud hasn't moved in hours." },
  { has: "sky", when: "out open dusk clear", text: "Your shadow is three times as long as you are." },
  { has: "sky", when: "out open dusk cloudy", text: "The light goes without any color in it." },
  { has: "sky", when: "out open night clear !moon", text: "With no moon, the Milky Way is a smear from one side of the sky to the other." },
  { has: "sky", when: "out open night moon", text: "The moon is bright enough to give you a shadow." },
  { has: "sky", when: "out open cold still", text: "Your breath hangs in front of you." },
  { has: "sky", when: "out open puddles dry", text: "The rain has gone, and left everything smelling of wet earth." },
  { has: "sky", when: "out open parched windy", text: "Every gust picks up dust." },
  { has: "sky", when: "out open heatwave", text: "Even the shade is hot." },
  { has: "sky", when: "out open drizzle still", text: "The drizzle hardly falls. It just hangs there and gets into everything." },
];

const said = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); h ^= h >>> 15; return (Math.imul(h, 2246822507) ^ (h >>> 13)) >>> 0; };

/** Someone else's camp or house has people in it; a wreck doesn't. */
const LIVED_IN = /\b(Somebody|Someone|Coats|People have pushed|suppertime|pulling a blanket)\b/;

/** Every line that's true here now, in this place's own order. */
function linesHere(s: AreaState, now: number): Line[] {
  const m = moment(s, now), a = s.area;
  // Only what the place itself says: the names of scenery can belong to something shut away.
  // Nor what it says about next door ("KOIN Tower plaza is just northwest.").
  const text = `${a.name}. ${a.desc}`.split(/(?<=[.!?])\s+/).filter((x) => !NEXT_DOOR.test(x)).join(" ").replace(/\bthe next street\b/gi, "");
  const empty = !!a.tags?.some((t) => t === "ruin" || t === "dangerous");
  const key = `${a.id}:${Math.floor(now / DAY)}:${dayCycle(now).phase}`;
  return LINES.filter((l) => fits(m, l.when) && m.has("dark") === / dark\b/.test(` ${l.when}`) && HAS[l.has].test(text) && !(empty && LIVED_IN.test(l.text)))
    .sort((x, y) => said(`${key}:${x.text}`) - said(`${key}:${y.text}`));
}

/** The lines written for this one place (see world/sights.ts), as opposed to for its kind. */
function ownLines(s: AreaState, now: number): Line[] {
  const own = SIGHTS[s.area.id];
  if (!own) return [];
  const m = moment(s, now), key = `${s.area.id}:${Math.floor(now / DAY)}:${dayCycle(now).phase}`;
  // Fog takes the view away, and most lines about an hour are about a view.
  const hidden = (when: string) => m.has("fog") && /^(dawn|day|dusk|night)\b/.test(when) && !/\bfog\b/.test(when);
  return own.filter(([when]) => fits(m, when) && !hidden(when) && m.has("dark") === / dark\b/.test(` ${when}`))
    .map(([when, text]) => ({ has: "any" as const, when, text, own: true as const }))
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
  const fresh = [...ownLines(s, now), ...linesHere(s, now)].filter((l) => !read[id(l)] || read[id(l)]!.area === s.area.id);
  // What they read when they came in is still so.
  // The sky is over everywhere, so it only gets a word where the place has nothing of its own to say.
  // What was written for this place alone comes before what's true of any place like it.
  const rank = (l: Line) => (l.own ? 0 : l.has === "sky" ? 2 : 1);
  fresh.sort((x, y) => Number(!!read[id(y)]) - Number(!!read[id(x)]) || rank(x) - rank(y));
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
