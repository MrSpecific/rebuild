/** Conservative recognition of physical features. Directions, views and historical mentions aren't supplies. */
import type { AreaDef, Scenery } from "./types";

const WATER = /\b(water|waterfalls?|water falls|falls|cascades?|pools?|ponds?|creeks?|streams?|rivers?|willamette|columbia|lagoon|lakes?|slough|fountains?|rain barrels?|cistern|water tank|wells?|springs?)\b/i;
const VIEW = /\b(view|viewpoint|overlook|observation|windows?|rail|railing|balcony|platform|bridge|map|chart|sign|painting|mural|photograph|stepping stones|ladder)\b/i;
const REMOTE = /\b(out of reach|inaccessible|in the distance|far below|far off|distant|not a route into the water|cannot reach|can't reach|behind (?:a |the )?locked)\b/i;
const HEAT_SOURCE = "(?:cook ?fires?|camp ?fires?|cooking fires?|bonfires?|fireplaces?|hearths?|wood ?stoves?|stoves?|ranges?|brick ovens?|fire pits?|fire rings?|fire barrels?)";
const HEARTH = new RegExp(`\\b${HEAT_SOURCE}\\b`, "i");
const FLAME = `(?:${HEAT_SOURCE}|fires?|coals|embers)`;
const INACTIVE = "(?:cold|unlit|extinguished|burn(?:ed|t)[ -]out|broken|disconnected|abandoned|disused|derelict|stripped|empty)";
const COLD_HEARTH = new RegExp(`\\b${INACTIVE} (?:stone |iron |brick |cooking )?${FLAME}\\b|\\b(?:${FLAME}|it) (?:is |are |has |have |been |stands? |sits? |lies? |remains? )*(?:${INACTIVE}|out|gone out|died out|no longer burning)\\b`, "i");
const NO_HEAT = new RegExp(`\\b(?:no fuel|no power|out of fuel|cold ashes|no (?:camp ?fire|cook ?fire|fire)|not (?:lit|burning))\\b|\\b(?:remains of|ashes of|build|light) (?:a |an |the )?(?:small |new )?${FLAME}\\b`, "i");
const ACTIVE_HEAT = new RegExp(`\\b(?:lit|burning|hot|crackling|glowing|tended|working) (?:\\w+ ){0,2}${FLAME}\\b|\\b${FLAME}\\b[^.!?;]{0,35}\\b(?:burns?|burning|crackles?|glows?|smokes?|never goes out|always going)\\b`, "i");
const NONLOCAL = /\b(?:view|overlook|map|sign|painting|mural|photograph|used to|once stood|once burned|up the trail|below the|floor below|next door|across the)\b/i;
const DRY = /\b(dry|empty|drained|sealed|broken)\s+(?:\w+\s+){0,2}(?:well|spring|fountain|pool|pond|cistern|water tank|barrel|creek|stream)\b|\b(?:well|spring|fountain|pool|pond|cistern|water tank|barrel|creek|stream|waterfall)\b[^.!?;]{0,35}\b(?:dry|empty|drained|dried up|sealed|broken)\b|\b(?:no water|water (?:has )?(?:stopped|dried up))\b/i;

export function waterScenery(sc: Scenery): boolean {
  return !!sc.waterSource || !sc.talk?.length && WATER.test(`${sc.name} ${sc.keywords.join(" ")}`) && !/\bcopper\b/i.test(sc.name);
}

export function waterReachable(sc: Scenery, desc = sc.desc): boolean {
  if (sc.waterSource) return sc.waterSource.accessible !== false;
  return !VIEW.test(sc.name) && !REMOTE.test(desc);
}

export function dryWater(sc: Scenery, desc = sc.desc): boolean {
  return DRY.test(desc) || /^(?:dry|empty|drained)\b/i.test(desc.trim());
}

export function hearthScenery(sc: Scenery): boolean {
  return sc.cooking !== undefined || !!sc.cookingWhen || !sc.talk?.length && !VIEW.test(sc.name) && HEARTH.test(`${sc.name} ${sc.keywords.join(" ")} ${sc.desc}`);
}

/** A bare kitchen or cold stove is a facility to light, not proof of working heat. */
export function describedCooking(sc: Scenery, desc = sc.desc): boolean {
  if (sc.talk?.length || VIEW.test(sc.name) || REMOTE.test(desc)) return false;
  const identity = `${sc.name} ${sc.keywords.join(" ")}`;
  if (!HEARTH.test(`${identity} ${desc}`) && !/\bkitchen\b/i.test(sc.name)) return false;
  // A current cold/broken state must override an otherwise promising feature name.
  const stateOnly = !HEARTH.test(desc) && /^(?:cold|unlit|extinguished|burned out|burnt out|broken|disconnected)\b/i.test(desc.trim());
  if (COLD_HEARTH.test(desc) || NO_HEAT.test(desc) || stateOnly) return false;
  const sentences = desc.split(/(?<=[.!?;])\s+/);
  return sentences.some(sentence => {
    if (REMOTE.test(sentence) || NONLOCAL.test(sentence)) return false;
    const text = `${sc.name}. ${sentence}`;
    if (ACTIVE_HEAT.test(text) || /\b(?:(?:you|anyone) (?:can|could) cook (?:here|at)|working (?:stove|range|kitchen)|(?:communal|shared|field) kitchen)\b/i.test(text)) return true;
    // A campfire is already a fire; a fire pit or a campfire's ashes aren't.
    return /\b(?:camp ?fires?|cook ?fires?|bonfires?|cooking fires?)\b(?!['’]s|\s+(?:pit|ring|site|ashes|remains)\b)/i.test(HEARTH.test(desc) ? sentence : sc.name);
  });
}

/** Add a target only for an explicit local feature lacking authored scenery. Never read signs or exit descriptions. */
export function withDescriptionFeatures(area: AreaDef): AreaDef {
  const scenery = [...(area.scenery ?? [])];
  let changed = false;
  const sentences = area.desc.split(/(?<=[.!?])\s+/).filter(s => !REMOTE.test(s) && !NONLOCAL.test(s));
  if (!scenery.some(waterScenery)) {
    const desc = sentences.find(s => /\b(?:waterfall|water fall|stream|creek|spring)\b[^.!?;]{0,55}\b(?:flows?|pours?|runs?|trickles?|tumbles?|drops?|bubbles?)\b|\bwater\s+(?:flows|pours|runs|trickles)\b/i.test(s) && !DRY.test(s));
    if (desc) {
      const kind = /water ?fall/i.test(desc) ? "waterfall" : /creek/i.test(desc) ? "creek" : /spring/i.test(desc) ? "spring" : "stream";
      scenery.push({ name: `the ${kind}`, keywords: [kind, "water", ...(kind === "waterfall" ? ["falls", "water fall"] : [])], desc, waterSource: { quality: "raw" } });
      changed = true;
    }
  }
  if (!scenery.some(hearthScenery) && !area.tags?.includes("fire")) {
    const desc = !COLD_HEARTH.test(area.desc) && !NO_HEAT.test(area.desc)
      ? sentences.find(desc => describedCooking({ name: "the described feature", keywords: [], desc })) : undefined;
    if (desc) {
      scenery.push({ name: "the cooking hearth", keywords: ["hearth", "fire", "campfire", "camp fire", "cookfire", "kitchen", "cooking fire"], desc, cooking: true });
      changed = true;
    }
  }
  return changed ? { ...area, scenery } : area;
}
