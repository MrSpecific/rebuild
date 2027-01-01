/**
 * Doing the obvious to ordinary scenery. Most places are described with cars, windows, trees,
 * fountains, pianos and dumpsters that nobody wrote actions for; this gives each *kind* of thing
 * the behaviour you'd expect, everywhere it appears, including rooms the game master adds.
 *
 * - Kinds are recognised from the words in a scenery's name and the word the player used, so
 *   "drink from river" works at the seawall. Authored actions (types.ts: SceneryAction) always win.
 * - Results are traces (traces.ts): shared, saved with the area, and fading with time.
 * - Nothing here is advertised in menus or help. A refusal says what's in the way ("It's locked"),
 *   not what to type: players work out the rest.
 */
import { observes } from "./witnesses";
import { yourOwn } from "./item-names";
import { nookIn, shut } from "./shelter";
import { barrierOn } from "./building";
import { HOUR, MINUTE } from "./config";
import { BOOKS, borrowBook, discover } from "./discoveries";
import { addMark, bang, bringDown, drinkTap, leanOver, listenAt, openDock, payRespects, robOfferings, searchCart, searchChest, searchCounter, searchRack, searchStation, slideDown, swingOn, takeRecord, takeSign, walkRail, warmHands } from "./fixtures";
import { pastime } from "./pastimes";
import { takePerch } from "./perch";
import { heightOf, lookAbroad, canLookOut, sightRange } from "./vantage";
import { dayCycle } from "./daylight";
import { can } from "./capabilities";
import { hearthScenery, waterScenery } from "./place-features";
import { campfireHere, wetHere } from "./fire";
import { washAt } from "./hygiene-actions";
import { holds, actionsOf, fireHere, sceneryCookingHere, sceneryWater, exitOpen, lightHere, sceneEntrance, sceneKey, sceneVerb, shortName, toolsFor, wear } from "./interact";
import { offerLoot } from "./loot";
import { around, t as mk } from "./markup";
import { feel } from "./minds";
import { varyLine } from "./narration";
import { practice, skillBonus } from "./progression";
import { attitudeOf, regard, moralsOf } from "./relationships";
import { mod } from "./rng";
import { left, takeFromPool } from "./scavenge";
import { AreaState, Out, capitalize, isAlive, isAwake, matchTier } from "./state";
import { addStatus, removeStatus } from "./statuses";
import { canSee, reveal } from "./stealth";
import { leaveTrace, traceKey, traceOf, type Trace } from "./traces";
import { together } from "./together";
import type { Entity, HostRequest, Scenery, Skill } from "./types";
import { reactToNoise } from "./world-actions";

const DAY = 24 * HOUR;

export const AFFORDANCES = {
  smashDays: 7, searchedDays: 5, pickedHours: 24, strippedDays: 10,
  /** How many of something a tree, bed or coop gives before it needs time. */
  pickings: 4,
  coinDays: 60, wishHours: 24, musicHours: 3, luckHours: 24, readHours: 24, knockHours: 8, lanternHours: 8,
  climbEnergy: 4, workEnergy: 3, lightEnergy: 1,
};

type Kind = "vehicle" | "dumpster" | "water" | "fruit" | "garden" | "coop" | "hive" | "tree" | "glass" | "door" | "building"
  | "machine" | "instrument" | "hearth" | "lamp" | "statue" | "seat" | "books" | "bikes" | "works" | "wood" | "climbable"
  | "dock" | "rack" | "counter" | "tap" | "station" | "rails" | "ledge" | "chandelier" | "stairs" | "grave" | "offering" | "records" | "blaze" | "cart" | "chest" | "shelter" | "sign" | "marks";

/** First match wins for a verb, so the more particular kinds come first. */
const KINDS: [Kind, RegExp, RegExp?][] = [
  ["dock", /\bloading docks?\b/],
  ["rack", /\bclothes racks?\b/],
  ["counter", /\b(front|teller|reception) (counters?|desk)\b/],
  ["tap", /\bcopper (tanks?|kettles?)\b|^the bar\b/],
  ["station", /\bgas station\b/],
  ["rails", /\b(rails?|tracks)\b/, /\bracks|wall|coaster|seawall|parapet|sign/],
  ["ledge", /\b(parapets?|balcon(?:y|ies)|view|skybridge|seawall|railing|overlook|lookout|footbridges?|walkways?|viewpoint)\b/],
  ["chandelier", /\bchandeliers?\b/],
  ["stairs", /\b(staircase|banisters?|stairwell)\b/],
  ["offering", /\b(offerings|shrine)\b/],
  ["grave", /\b(graves?|headstones|tombs?|crypts?|memorial|shrine)\b/, /open graves/],
  ["records", /\brecord bins\b/],
  ["blaze", /\b(cookfires?|smoking drums|smokehouses?)\b|^the fire (?:fire|fireplace)\b/],
  ["cart", /\bfood carts?\b/],
  ["chest", /\b(tool chests?|parts tins)\b/],
  ["shelter", /\b(shelter|light-rail platform|dead train|freight car|passenger cars|relief cars|relief boxcar|stalled streetcar|semi-trailers?|trailers?|campers?|tents?|bandstand|overhang|cave|pavilion|sleeping hollow|pole barn|delivery van|jammed trucks)\b/, /\brails\b/],
  ["sign", /\bstreet (?:names|signs?)\b/],
  ["marks", /\bchalk marks\b/],
  ["vehicle", /\b(cars?|vans?|trucks?|semis?|semi-trailers|station wagon|bus|taxis?|jeeps?|wrecks?|traffic)\b/, /shelter|freight|passenger|street|stop|cart|coaster|ferris|traffic light|gondola|boxcar|tram|train/],
  ["dumpster", /\b(dumpsters?|bins?|trash|garbage|skips?)\b/, /record|apple|bruised|feed|market/],
  ["hive", /\b(hives?|beehives?)\b/],
  ["coop", /\b(chickens?|coop|hens|nest boxes|egg basket|eggs)\b/],
  ["water", /\b(water|waterfalls?|water falls|falls|cascades?|pools?|puddles?|ponds?|creek|streams?|rivers?|willamette|columbia|channel|lagoon|lakes?|slough|fountains?|rain barrels?|cistern|water tank)\b/, /copper|street/],
  ["fruit", /\b(apples?|apple trees?|figs?|fig tree|cherry|cherries|orchards?|hazelnuts?|pears?|plums?)\b/, /market|store|bins|stand|counter|shelves|jars/],
  ["garden", /\b(vegetables?|tomatoes|beans|corn|cabbages?|potatoes|raised beds|gardens?|pumpkins?)\b/, /market|store|bins|stand|pews|jars|shelves|sand|courtyard|church/],
  ["tree", /\b(trees?|maples?|elms?|firs?|cottonwoods|redwoods?|oaks?|willows)\b/],
  ["bikes", /\b(bikes?|bicycles?)\b/, /shop|counter/],
  ["instrument", /\b(piano|guitar|gramophone|organ|fiddle|drum kit)\b/],
  ["lamp", /\b(lanterns?|bottle-lanterns|candles?|lamps?)\b/, /antiques|rail\b/],
  ["hearth", /\b(fireplaces?|hearth|fire ?ring|fire ?pit|fire barrel|stove|brick oven|forge)\b/, /kitchen|treatment/],
  ["statue", /\b(statues?|bronze|sculptures?|portlandia|lions|bigfoot|gargoyles?)\b/, /bells?/],
  ["machine", /\b(ticket machine|vending machines?|arcade|pay booth|jukebox|drinks fridge|parking meters?)\b/],
  ["books", /\b(books?|bookshelves|library|rare books)\b/, /bank|ledger|accounts/],
  ["seat", /\b(sofas?|armchairs?|bench(?:es)?|seats?|beds?|bedrolls|bunks?|cots?|mattress(?:es)?|pews|chairs?|booths?|stools|cushions?|window seat)\b/, /raised|pay|garden|work|tool|court|record|stadium/],
  ["works", /\b(machinery|lathes?|generators?|cables?|wires?|elevators?|projectors?|traffic light|escalators?|engines?|engine hoists|transmitters|consoles|forklifts?|streetcar|turbines?|nozzles)\b/, /rails|tracks|bridge/],
  ["glass", /\b(windows?|glass|mirrors?|skylights?|showcases?|display cases?)\b/],
  ["door", /\b(doors?|gatehouses?)\b/, /elevator|vault/],
  ["climbable", /\b(fire escapes?|trailers?|barricades?|scaffold(?:ing)?|cranes?|billboard|water tower|jersey barriers?|shipping containers?)\b/],
  ["wood", /\b(pallets?|furniture|chairs?|tables?|desks?|cubicles|crates?|lumber|pews|bookshelves|shelving|partitions)\b/, /billiard|operating/],
  ["building", /\b(houses?|stores?|bungalows|hotels?|banks?|markets?|pubs?|churches|church|apartments?|lofts?|warehouses?|galler(?:y|ies)|theat(?:re|er)s?|condos?|towers?|shops?|garages?|offices?|mansion|storefronts|lobby|courtyard)\b/, /lift|sign|water/],
];

type Verb = "smash" | "kick" | "climb" | "drink" | "fill" | "wash" | "shake" | "pick" | "honk" | "siphon" | "strip" | "light" | "play"
  | "douse" | "knock" | "touch" | "read" | "sit" | "sleep" | "search" | "breakup" | "feed" | "pry"
  | "peer" | "listen" | "balance" | "swing" | "slide" | "unlock" | "pray" | "warm" | "lift" | "add";

const VERB_WORDS: Record<string, Verb[]> = {
  smash: ["smash", "breakup"], break: ["smash", "breakup"], shatter: ["smash"], bash: ["smash", "breakup"], hit: ["kick", "smash"], kick: ["kick", "smash"], thump: ["kick"], punch: ["kick"],
  climb: ["climb"], scale: ["climb"], scramble: ["climb"],
  drink: ["drink"], sip: ["drink"], fill: ["fill"],
  wash: ["wash"], bathe: ["wash"], swim: ["wash"], splash: ["wash"], wade: ["wash"], rinse: ["wash"],
  shake: ["shake", "kick"], rattle: ["shake", "kick"], pick: ["pick"], take: ["pick"], get: ["pick"], grab: ["pick"], gather: ["pick"], harvest: ["pick"], steal: ["pick"], unlock: ["unlock"], pluck: ["pick"],
  honk: ["honk"], beep: ["honk"], siphon: ["siphon"], drain: ["siphon"],
  strip: ["strip"], salvage: ["strip"], scavenge: ["strip", "search"], dismantle: ["strip", "breakup"], scrap: ["strip"],
  douse: ["douse"], snuff: ["douse"], extinguish: ["douse"],
  chop: ["breakup"], light: ["light"], ignite: ["light"], kindle: ["light"],
  play: ["play"], strum: ["play"], wind: ["play"],
  knock: ["knock"], rap: ["knock"],
  touch: ["touch"], pat: ["touch"], rub: ["touch"], pet: ["touch"], stroke: ["touch"], kiss: ["touch"],
  read: ["read"], browse: ["read"], sit: ["sit"], rest: ["sit"], lounge: ["sit"], sleep: ["sleep"], nap: ["sleep"], lie: ["sit"],
  search: ["search"], rummage: ["search"], check: ["search"], open: ["search", "knock"], loot: ["search"], ransack: ["search"], raid: ["search"],
  peer: ["peer"], gaze: ["peer"], lean: ["peer"], listen: ["listen"], eavesdrop: ["listen"], walk: ["balance"], balance: ["balance"], swing: ["swing"], slide: ["slide"],
  pray: ["pray"], mourn: ["pray"], honor: ["pray"], honour: ["pray"], warm: ["warm"], lift: ["lift"], raise: ["lift"], heave: ["lift"], pull: ["lift"], add: ["add"],
  feed: ["feed"], pry: ["pry"], prise: ["pry"], jimmy: ["pry"], force: ["pry"],
};

export interface Act { s: AreaState; me: Entity; sc: Scenery; key: string; the: string; kind: Kind; now: number; realNow: number; out: Out; tool?: Entity; word: string; run: Hooks["run"] }

export interface Hooks {
  /** Tied up, out cold, or in a fight: said instead. */
  blocked(): string | undefined;
  fighting(): boolean;
  /** Hand over to an ordinary command (rest, search). */
  run(line: string): Out;
}

const ACTS: Partial<Record<Kind, Partial<Record<Verb, (a: Act) => Out | undefined>>>> = {
  vehicle: { unlock: pickCarLock, smash: smashGlass, kick: kickCar, pry: openCar, search: searchCar, honk, siphon, climb, sit: sitDown, sleep: sleepIn, strip: stripWorks },
  dumpster: { search: searchDumpster, kick: rattleBins, climb: rattleBins },
  water: { drink, fill, wash, search: searchWater, pick: takeCoins },
  fruit: { pick: pickCrop, shake: shakeTree, climb },
  garden: { pick: pickCrop },
  coop: { pick: pickCrop, feed: feedBirds, search: pickCrop, touch: petHen },
  hive: { pick: takeHoney, search: takeHoney, kick: takeHoney, smash: takeHoney },
  tree: { climb, shake: shakeTree },
  bikes: { strip: stripBikes },
  instrument: { play },
  lamp: { light: lightLamp, douse: snuffLamp },
  hearth: { light: lightHearth, warm: warmHands },
  statue: { touch: touchStatue, climb },
  machine: { kick: kickMachine, shake: kickMachine, smash: kickMachine, search: kickMachine },
  books: { read: readBooks, pick: takeBook },
  seat: { sit: sitDown, sleep: sleepIn, search: searchCushions, breakup: breakUp },
  works: { strip: stripWorks },
  glass: { smash: smashGlass, kick: smashGlass, knock, peer: leanOver },
  door: { knock, kick: knock, listen: listenAt },
  climbable: { climb },
  wood: { breakup: breakUp },
  building: { knock, smash: smashGlass, kick: smashGlass },
  dock: { search: openDock, pry: openDock, lift: openDock, kick: (a) => tell(a, "It booms like a drum. Nobody comes."), climb },
  rack: { search: searchRack, pick: searchRack },
  counter: { search: searchCounter },
  tap: { drink: drinkTap, kick: bang, knock: bang },
  station: { search: searchStation, pry: searchStation, siphon: (a) => tell(a, "You feed the hose down and suck. Air, and a taste you'll have all day. The tanks are dry."), climb },
  rails: { listen: listenAt, balance: walkRail },
  ledge: { peer: leanOver },
  chandelier: { swing: swingOn, climb: swingOn, lift: (a) => bringDown(a), smash: (a) => bringDown(a), shake: (a) => tell(a, "It chimes, and lets down a little dust.") },
  stairs: { slide: slideDown },
  grave: { pray: payRespects, touch: payRespects },
  offering: { pick: robOfferings, search: robOfferings, pray: payRespects },
  records: { pick: takeRecord, search: takeRecord },
  blaze: { warm: warmHands, sit: warmHands },
  cart: { search: searchCart, pry: searchCart, knock, climb },
  chest: { search: searchChest, pry: searchChest },
  shelter: { climb: (a) => (/car|trailer|truck|van/.test(a.sc.name) ? climb(a) : undefined), sit: sitDown, sleep: sleepIn, listen: listenAt },
  sign: { pick: takeSign, pry: takeSign, strip: takeSign, climb },
  marks: { add: addMark },
};

/** Part of something bigger: "smash window" on a street with a house and a van, "honk horn". */
const PARTS: Record<string, Kind[]> = {
  window: ["glass", "building", "vehicle"], windows: ["glass", "building", "vehicle"], glass: ["glass", "vehicle", "building"], pane: ["glass", "building"],
  windshield: ["vehicle"], windscreen: ["vehicle"], horn: ["vehicle"], fuel: ["vehicle", "station"], gas: ["vehicle", "station"], diesel: ["vehicle"], tank: ["vehicle"], hood: ["vehicle"], trunk: ["vehicle"], glovebox: ["vehicle"],
  door: ["door", "building", "dock"], doors: ["door", "building", "dock"], coins: ["water"], cushions: ["seat"], fruit: ["fruit"], tree: ["tree", "fruit"], eggs: ["coop"], honey: ["hive"], music: ["instrument"], book: ["books"], fire: ["hearth"],
  sign: ["sign"], beer: ["tap"], brew: ["tap"], machine: ["machine"], wire: ["works"], wires: ["works"], parts: ["works", "vehicle"],
};

function kindsOf(sc: Scenery, query: string): Kind[] {
  const name = `${sc.name} ${sc.keywords[0] ?? ""}`.toLowerCase();
  // What the player called it counts first: the seawall is also "the river".
  const asked = KINDS.filter(([, re, not]) => re.test(query) && !not?.test(name)).map(([k]) => k);
  const plain = KINDS.filter(([, re, not]) => re.test(name) && !not?.test(name)).map(([k]) => k);
  return [...new Set<Kind>([...asked, ...(waterScenery(sc) ? ["water" as const] : []), ...(hearthScenery(sc) ? ["hearth" as const] : []), ...plain])];
}

function hash(text: string): number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}

/**
 * Try a line as something done to the scenery. Undefined means it isn't, and the ordinary
 * commands should have it.
 */
export function affordance(s: AreaState, me: Entity, line: string, now: number, realNow: number, hooks: Hooks): Out | undefined {
  const discovery = discover(s, me, line, now, realNow, hooks);
  if (discovery) return discovery;
  const passing = pastime(s, me, line, now, realNow, hooks);
  if (passing) return passing;
  const shared = together(s, me, line, now, realNow, hooks);
  if (shared) return shared;
  const words = line.trim().toLowerCase().replace(/[.!?]+$/, "")
    .replace(/^(?:put out|blow out|snuff out|turn off|switch off)\b/, "douse").replace(/^(?:turn on|switch on)\b/, "light")
    .replace(/^(?:look|peer|lean|gaze|stare) (?:out over|out from|out of|out|over|off|down from|down)\b/, "peer").replace(/^(?:put|press) (?:my |your |an )?ear (?:to|against|on)\b/, "listen")
    .replace(/^pay (?:my )?respects (?:to|at)\b/, "pray").replace(/^warm (?:my hands|my feet|up|myself)(?: (?:at|by|on|over|near|with))?\b/, "warm").replace(/^(?:tear|bring|pull|cut) down\b/, "smash")
    .replace(/^pick (?:the )?lock (?:on|of|to) (?:the )?/, "unlock ").replace(/^pick (?:the )?(.+?)(?:'s)? lock\b/, "unlock $1")
    .replace(/^add (?:a |one |another |my )?(?:mark|tally|line|stroke)(?: (?:to|on|with))?\b/, "add").split(/\s+/);
  const w = words[0]!;
  let rest = words.slice(1).join(" ");
  const plainLine = line.trim().toLowerCase().replace(/[.!?]+$/, "");
  const wish = /^(?:throw|toss|drop|flip|put|chuck)\s+(?:a |one |my )?(?:coins?|dollars?|bucks?|penny|bills?|money)\s+(?:in|into|at|to)\s+(?:the\s+)?(.+)$/.exec(words.join(" "));
  if (wish) {
    const sc = bestScenery(s, me, wish[1]!);
    if (!sc || !kindsOf(sc, wish[1]!).includes("water")) return undefined;
    return begin(s, me, hooks, () => tossCoin(act(s, me, sc, "water", now, realNow, wish[1]!, hooks)));
  }
  // "make a wish", "swim": the water goes without saying.
  const wet = /^(?:make a wish|wish|swim|bathe|have a (?:swim|wash)|go swimming|go for a swim)$/.test(words.join(" "))
    ? (s.area.scenery ?? []).filter((x) => !x.talk?.length && kindsOf(x, x.keywords.join(" ")).includes("water")).sort((x, y) => Number(dryBasin(s, x)) - Number(dryBasin(s, y)))[0] : undefined;
  if (wet) {
    const a = act(s, me, wet, "water", now, realNow, wet.keywords.join(" "), hooks);
    return begin(s, me, hooks, () => (/wish/.test(words.join(" ")) ? tossCoin(a) : wash(a)));
  }
  const into = /^(?:in|into|inside)\b/.test(rest);
  // "warm my hands", "pray": so does the fire, or the shrine.
  const bare = /^(?:pray|pay (?:my )?respects)$/.test(words.join(" ")) ? "pray" : /^warm(?: (?:(?:my |your )?(?:hands|feet)|up|myself))?$/.test(line.trim().toLowerCase()) ? "warm" : undefined;
  if (bare) {
    for (const x of s.area.scenery ?? []) {
      const k = x.talk?.length || authored(s, me, x, bare) ? undefined : kindsOf(x, "").find((n) => ACTS[n]?.[bare] && n !== "hearth");
      if (k) return begin(s, me, hooks, () => ACTS[k]![bare]!(act(s, me, x, k, now, realNow, "", hooks)) ?? new Out());
    }
  }
  // From somewhere high, looking out needs nothing to look over.
  if (/^(?:look|peer|gaze|stare) (?:out|over|across|down (?:at|on|over)|out (?:at|over|across|from)|over the edge|(?:out )?(?:at|over|across|into|to) (?:the )?(?:view|horizon|distance|city|streets|street|rooftops|edge|town|skyline))(?: here)?$/.test(plainLine)
    || /^(?:scan|watch|survey|study) (?:the )?(?:horizon|view|distance|city|streets|rooftops|skyline)$|^(?:enjoy|admire|take in) the view$|^look for (?:smoke|fires|raiders|enemies|trouble|landmarks)$/.test(plainLine)) {
    if (canLookOut(s.area) && (sightRange(s, me) > 0 || heightOf(s.area) > 0 && s.weather?.condition === "fog")) return begin(s, me, hooks, () => {
      const v = s.area.views;
      const out = new Out().to(me.id, s.weather?.condition === "fog" ? "Fog. It could be a mile down, or a foot." : v?.view ?? v?.around ?? varyLine(s, me, "vantage", ["You take your time, and look at all of it.", "You shade your eyes and go round the whole horizon, bit by bit."]));
      return out.room(`${me.name} looks out over the city.`, me.id).merge(lookAbroad(s, me, now));
    });
  }
  const verbs = into && /^(?:get|hop|jump|crawl)$/.test(w) ? VERB_WORDS.climb : Object.hasOwn(VERB_WORDS, w) ? VERB_WORDS[w] : undefined;
  if (!verbs || !rest) return undefined;
  let tool: Entity | undefined;
  const withM = /^(.+?)\s+(?:with|using)\s+(?:my |the |a )?(.+)$/.exec(rest);
  if (withM) {
    tool = s.find(withM[2]!, s.held(me.id));
    if (!tool) return undefined;
    rest = withM[1]!;
  }
  // "take coins from the fountain", "siphon fuel from van": the part, then the thing.
  const from = /^(?:some |the |a )?(\w+)\s+(?:from|out of|off|of|on|in)\s+(?:the |a )?(.+)$/.exec(rest);
  rest = rest.replace(/^(?:(?:at|by|along|across|on|in|inside|into|the|a|an|from|through|under|behind|up|down|some|over|open|of|to)\s+)+/, "").replace(/\s+(?:open|up|down)$/, "").trim();
  if (!rest) return undefined;
  const target = from ? from[2]! : rest;
  const part = from ? from[1]! : undefined;
  if (part && s.find(part, reachable(s, me)) && matchTier(s.find(part, reachable(s, me))!, part) >= 4 && !["water", "coins", "coin", "money", "dollars", "dollar"].includes(part)) return undefined;
  let sc = bestScenery(s, me, target);
  // "car window", "the van's horn": which one, then the part.
  const owner = /^(.+?)(?:'s?)?\s+(\S+)$/.exec(target);
  if (!sc && sc !== null && owner && Object.hasOwn(PARTS, owner[2]!)) sc = bestScenery(s, me, owner[1]!);
  const picks: [Scenery, Kind][] = [];
  if (sc === null) return undefined; // A real thing here goes by that name.
  if (sc) for (const k of kindsOf(sc, target)) picks.push([sc, k]);
  // "smash window", "knock on door": some part of whatever is here.
  const last = target.split(" ").pop()!;
  const partKinds = Object.hasOwn(PARTS, last) ? PARTS[last]! : [];
  if (!sc) for (const k of partKinds) for (const x of s.area.scenery ?? []) if (!x.talk?.length && kindsOf(x, "").includes(k)) picks.push([x, k]);
  for (const v of verbs) {
    for (const [x, k] of picks) {
      const does = ACTS[k]?.[v];
      if (!does || authored(s, me, x, w)) continue;
      if (v === "climb" && k !== "tree" && k !== "fruit" && k !== "vehicle" && k !== "dumpster" && k !== "statue" && s.area.exits.some((e) => e.dir === "up" || e.dir === "down")) return undefined;
      if (v === "pick" && k === "water" && !/coin|money|dollar/.test(`${part ?? ""} ${rest}`)) continue;
      if (v === "climb" && into && (k === "vehicle" || k === "dumpster")) return k === "vehicle" ? begin(s, me, hooks, () => sitDown(act(s, me, x, k, now, realNow, target, hooks)) ?? new Out().to(me.id, "You're already settled in.")) : hooks.run(`hide behind ${sceneKey(x)}`);
      if (v === "climb" && into && k === "shelter") return begin(s, me, hooks, () => sitDown(act(s, me, x, k, now, realNow, target, hooks)) ?? new Out().to(me.id, "You're already settled in."));
      if (v === "breakup" && /barricade/.test(target) && s.area.exits.some((e) => barrierOn(s, e))) return undefined;
      const a = act(s, me, x, k, now, realNow, part ?? target, hooks, tool);
      let declined = false;
      const out = begin(s, me, hooks, () => { const o = does(a); if (!o) declined = true; return o ?? new Out(); });
      if (!declined) return out;
    }
  }
  // Anything can be gone through, even if there's nothing special about it.
  if (sc && verbs[0] === "search" && w !== "open" && !authored(s, me, sc, w) && !sceneEntrance(s, me, sc) && !(sc.actions?.length || sc.talk?.length)) {
    return begin(s, me, hooks, () => {
      const out = new Out().to(me.id, `You go through ${sc.name.replace(/^(a|an) /, "the ")}.`);
      return out.merge(hooks.run("search around"));
    });
  }
  // Nothing special happens, but the thing is there and you did do it.
  if (w === "knock" && /^knock (?:on|at)\b/.test(words.join(" ")) && !sc) return new Out().to(me.id, "There's no door here to knock on.");
  if (!sc || authored(s, me, sc, w)) return undefined;
  if (verbs[0] === "touch") return begin(s, me, hooks, () => new Out().to(me.id, varyLine(s, me, "aff:touch", ["Rough and cold. It's really there, anyway.", "You rest a hand on it for a moment. Dust comes away on your fingers.", "It feels exactly like it looks."])));
  if (verbs[0] === "smash" && !/barricade/.test(target)) return begin(s, me, hooks, () => new Out().to(me.id, varyLine(s, me, "aff:sturdy", ["It's sturdier than you are.", "You give it your best. It doesn't notice.", "That accomplishes a sore hand."])));
  return undefined;
}

/** What discoveries.ts shares with this file. */
export const affordanceTools = {
  bestScenery, hash, authored, act, kinds: (sc: Scenery, q: string) => kindsOf(sc, q),
  isBikes: (sc: Scenery) => (kindsOf(sc, "").includes("bikes") || sc.name === "the bicycle shop") && !sc.talk?.length,
  isBooks: (sc: Scenery) => kindsOf(sc, "")[0] === "books" && !sc.talk?.length,
  /** Water in the scenery here that isn't a dry basin: safe to drink, or not. */
  waterHere(s: AreaState, query?: string): "clean" | "raw" | undefined {
    const q = query?.toLowerCase().replace(/^(?:the|a|an)\s+/, "");
    const sources = (s.area.scenery ?? []).filter(waterScenery);
    const matching = sources.filter(sc => !q || q === "water" || sc.keywords.some(k => k.toLowerCase() === q) || sc.name.toLowerCase().includes(q));
    const water = matching.map(sc => sceneryWater(s, sc, wetHere(s))).filter(Boolean);
    if (water.includes("clean")) return "clean";
    if (water.length) return "raw";
    // Legacy water-tagged rooms without a described source still support water access.
    // An explicit dry, locked or distant source must not be bypassed by the tag.
    return !sources.length && (!q || q === "water") && s.area.tags?.includes("water") ? "raw" : undefined;
  },
  isWater: (sc: Scenery, query: string) => kindsOf(sc, query)[0] === "water",
  /** Anyone who lives here sees it, and says so. */
  minded(s: AreaState, me: Entity, out: Out, what: string, now: number): boolean {
    return minded({ s, me, out, now } as Act, what, OBJECT);
  },
};

/** null: an entity here is the better match. */
function bestScenery(s: AreaState, me: Entity, q: string): Scenery | undefined | null {
  let best: Scenery | undefined, tier = 0;
  for (const sc of s.area.scenery ?? []) {
    const n = matchTier(sc, q);
    if (n > tier && n >= 2) { best = sc; tier = n; }
  }
  const e = s.find(q, reachable(s, me));
  if (e && matchTier(e, q) >= Math.max(2, tier)) return null;
  return best?.talk?.length ? null : best;
}

function reachable(s: AreaState, me: Entity): Entity[] {
  return [...s.here().filter((e) => e.id !== me.id && (e.kind !== "player" || e.player?.online) && canSee(s, me, e, s.now)), ...s.held(me.id)];
}

/** Does this scenery have its own action (or text) for that word? Then that's what happens. */
function authored(s: AreaState, me: Entity, sc: Scenery, w: string): boolean {
  const v = sceneVerb(w) ?? w;
  if (v === "read" && sc.read) return true;
  return !!(sc.actions ?? []).some((a) => a.verbs.some((x) => x === w || x === v || sceneVerb(x) === v)) || actionsOf(s, me, sc, v).length > 0;
}

function act(s: AreaState, me: Entity, sc: Scenery, kind: Kind, now: number, realNow: number, word: string, hooks: Hooks, tool?: Entity): Act {
  return { s, me, sc, key: sceneKey(sc), the: sc.name.replace(/^(a|an) /, "the "), kind, now, realNow, out: new Out(), tool, word, run: hooks.run };
}

function begin(s: AreaState, me: Entity, hooks: Hooks, go: () => Out): Out {
  const no = hooks.blocked() ?? (hooks.fighting() ? "Not now!" : undefined);
  if (no) return new Out().to(me.id, no);
  return go();
}

// ---------- Shared pieces ----------

export function tell(a: Act, text: string): Out { return a.out.to(a.me.id, text); }
export function room(a: Act, text: string): void { a.out.room(text, a.me.id); }
export function pickLine(a: Act, id: string, lines: string[]): string { return varyLine(a.s, a.me, `aff:${id}`, lines); }

/** Spend the effort, or say you can't. */
export function effort(a: Act, n: number): boolean {
  if ((a.me.needs?.energy ?? 100) < n) { tell(a, "You haven't the strength for that right now."); return false; }
  if (a.me.needs) a.me.needs.energy = Math.max(0, (a.me.needs.energy ?? 100) - n);
  if (a.me.conditions?.resting) delete a.me.conditions.resting;
  a.s.touch(a.me);
  reveal(a.s, a.me);
  return true;
}

export function did(a: Act, what: string): void {
  a.out.event({ type: "use", at: a.now, actor: a.me.id, text: `${a.me.name} ${what}`, data: { scenery: a.key, affordance: a.kind } });
}

export function trace(a: Act, what: string, hours: number, more: Partial<Trace> = {}): Trace {
  return leaveTrace(a.s, a.key, what, { at: a.now, until: a.now + hours * HOUR, by: a.me.name, ...more });
}
export const had = (a: Act, what: string) => traceOf(a.s, a.key, what, a.now);

export function check(a: Act, stat: "str" | "agi" | "wits" | "end", skill: Skill, dc: number): boolean {
  const ok = a.s.rng.die(20) + mod(a.me.stats?.[stat] ?? 10) + skillBonus(a.s, a.me, skill) + a.s.groupmatesHere(a.me).length >= dc;
  practice(a.s, a.me, skill, a.now, a.out, ok);
  return ok;
}

/** A knock or a cut. Never the end of anybody. */
export function hurt(a: Act, n: number): void {
  if (!a.me.stats) return;
  const lost = Math.min(n, Math.max(0, a.me.stats.hp - 1));
  a.me.stats.hp -= lost;
  a.s.touch(a.me);
  if (lost) a.out.to(a.me.id, mk("bad", `HP -${lost}.`));
}

export function noise(a: Act, kind: Extract<HostRequest, { type: "noise" }>["kind"], word: string): void {
  const areas = [...new Set(a.s.area.exits.map((x) => x.to))];
  const last = a.s.interactionClock.din;
  if (areas.length && (last === undefined || a.now - last >= MINUTE)) {
    a.s.interactionClock.din = a.now;
    a.out.host.push({ type: "noise", kind, from: a.s.area.id, areas });
  }
  a.out.merge(reactToNoise(a.s, a.me, a.now, a.realNow, word));
}

export function found(a: Act, items: [string, number][], title: string): void {
  const got = items.map(([id, qty]) => {
    const e = a.s.spawn(id, { area: a.s.area.id }, a.now);
    if (e.item?.qty !== undefined) e.item.qty = qty;
    return e;
  });
  offerLoot(a.s, a.me, got, a.out, title);
}

/** People who live here don't like their things being broken or taken. Returns true if someone minded. */
export function minded(a: Act, what: string, said: string[], delta = -8): boolean {
  const who = a.s.here().find((e) => e.npc && e.kind === "npc" && isAlive(e) && isAwake(e, a.now) && !e.conditions?.bound
    && ["peaceful", "honorable", "pragmatic"].includes(moralsOf(e)) && e.npc.temper !== "aggressive" && attitudeOf(e, a.me) !== "friendly" && observes(a.s, e, a.me, a.now));
  if (!who) return false;
  regard(a.s, who, a.me, `saw ${a.me.name} ${what}`, delta, a.now);
  a.out.room(`${capitalize(who.name)} ${varyLine(a.s, who, "minded", said)}`);
  return true;
}
export const OBJECT = ['looks up sharply. "That\'s not yours."', 'stares until you feel it. "We share here. We ask first."', 'shakes their head. "I saw that."'];

/** Looked-after places stay in one piece. */
export function keptUp(a: Act): boolean {
  if (!a.s.area.safe) return false;
  tell(a, pickLine(a, "safe", ["People look after this place. You think better of it.", "Too many eyes on you, and they all live here.", "You'd have to explain that to everyone here. You leave it be."]));
  return true;
}

export const dark = (a: Act) => { if (lightHere(a.s, a.now)) return false; tell(a, "You fumble about in the dark and give up."); return true; };

// ---------- Vehicles ----------

const CAR_LOOT: [string, number][][] = [
  [["dollars", 4]], [["matches", 1]], [["rag", 1], ["paper", 1]], [["water_bottle", 1]], [["pdx_transit_map", 1]], [["crackers", 1]], [["wool_scarf", 1]],
  [["duct_tape", 1]], [["pdx_tire_iron", 1]], [["rope", 1]], [["pdx_spark_plugs", 1]], [["sports_drink", 1]], [["flashlight", 1]], [["aspirin", 1]],
];
const locked = (a: Act) => !had(a, "smashed") && !had(a, "opened") && hash(`${a.s.area.id}:${a.key}:lock`) % 5 < 3;

function smashGlass(a: Act): Out {
  if (keptUp(a)) return a.out;
  const pane = a.kind === "vehicle" ? "side window" : "window";
  if (had(a, "smashed")) return tell(a, "There's no glass left in it to break.");
  if (!effort(a, AFFORDANCES.workEnergy)) return a.out;
  const tool = a.tool ?? toolsFor(a.s, a.me, "hammer")[0] ?? toolsFor(a.s, a.me, "pry")[0];
  if (tool) {
    tell(a, `You swing ${yourOwn(tool)} and the ${pane} goes in with a crash.`);
    wear(a.s, a.me, tool, a.out);
  } else {
    tell(a, `You put your elbow through the ${pane}. It goes, and takes some of you with it.`);
    hurt(a, 1 + a.s.rng.die(2));
  }
  room(a, `${a.me.name} smashes a ${pane}. Glass goes everywhere.`);
  trace(a, "smashed", AFFORDANCES.smashDays * 24, a.kind === "vehicle"
    ? { look: "A side window has been smashed in, and there's glass all over the seats.", note: "Broken safety glass glitters on the ground by one of the vehicles." }
    : { look: "A window has been broken recently. The edges are still sharp.", note: "Fresh broken glass crunches underfoot." });
  a.s.spawn("glass_shard", { area: a.s.area.id }, a.now);
  did(a, `smashed a ${pane} (${a.key})`);
  minded(a, "smash a window", ['shouts, "Hey! What\'s wrong with you?"', "flinches at the crash and backs away from you."], -10);
  if (a.kind === "vehicle" && hash(`${a.s.area.id}:${a.key}:alarm`) % 7 === 0 && !had(a, "battery")) {
    trace(a, "battery", 365 * 24);
    a.out.room(mk("warn", "Impossibly, after all these years, the car alarm goes off. It whoops and wails down the street until the battery dies."));
    noise(a, "alarm", "alarm");
  } else noise(a, "crash", "crash");
  return a.out;
}

function openCar(a: Act): Out {
  if (keptUp(a)) return a.out;
  if (!locked(a)) return searchCar(a);
  const tool = a.tool ?? toolsFor(a.s, a.me, "pry")[0] ?? toolsFor(a.s, a.me, "unlock")[0];
  if (!tool) return tell(a, "Not with your fingernails.");
  if (tool.template === "lockpick") return pickCarLock(a);
  if (!effort(a, AFFORDANCES.workEnergy)) return a.out;
  wear(a.s, a.me, tool, a.out);
  if (!check(a, "str", "crafting", 11)) return tell(a, "The door bends, groans, and stays shut.");
  trace(a, "opened", AFFORDANCES.smashDays * 24, { look: "One door has been jimmied and hangs a little open." });
  tell(a, "The lock gives with a dull pop. Hardly a sound.");
  room(a, `${a.me.name} works a car door open.`);
  did(a, `pried open ${a.key}`);
  return a.out;
}

/** Quietly, with picks: no broken glass and nothing bent. */
function pickCarLock(a: Act): Out {
  if (keptUp(a)) return a.out;
  if (!locked(a)) return tell(a, "It isn't locked.");
  const picks = a.tool ?? toolsFor(a.s, a.me, "unlock").find((x) => x.template === "lockpick");
  if (picks?.template !== "lockpick") return tell(a, "Not with your fingernails.");
  if (dark(a) || !effort(a, 2)) return a.out;
  wear(a.s, a.me, picks, a.out);
  if (!check(a, "agi", "lockpicking", 11)) return tell(a, pickLine(a, "car:pick", ["Three pins set. The fourth drops them all.", "The wrench slips. You start again from the beginning, later."]));
  trace(a, "opened", AFFORDANCES.smashDays * 24, { look: "One door isn't quite shut." });
  tell(a, "The last pin sets, and the lock turns over as if you had the key.");
  room(a, `${a.me.name} opens a car door.`);
  did(a, `picked the lock of ${a.key}`);
  return a.out;
}

function searchCar(a: Act): Out {
  if (dark(a)) return a.out;
  if (had(a, "searched")) return tell(a, pickLine(a, "car:done", ["Somebody has been through it already. Only crumbs and old receipts now.", "The glovebox hangs open, empty.", "Nothing left in it but the smell."]));
  if (locked(a)) return tell(a, pickLine(a, "car:locked", ["Locked. Through the grimy glass you can make out a shape on the back seat.", "You try the handles. Every door is locked.", "Locked up tight, whoever had the keys long gone."]));
  if (!effort(a, AFFORDANCES.workEnergy)) return a.out;
  trace(a, "searched", AFFORDANCES.searchedDays * 24, { look: "It's been gone through: seats up, glovebox hanging open." });
  room(a, `${a.me.name} goes through ${a.the}.`);
  did(a, `searched ${a.key}`);
  if (a.s.rng.next() < 0.25) return tell(a, "Under the seats, in the glovebox, behind the visor. Nothing. A child's drawing of a dog.");
  tell(a, pickLine(a, "car:found", ["You feel under the seats and come up with something.", "The glovebox sticks, then drops open.", "There, wedged down beside the handbrake."]));
  found(a, a.s.rng.pick(CAR_LOOT)!, `From ${a.the}`);
  return a.out;
}

function honk(a: Act): Out {
  if (locked(a)) return tell(a, "You can't reach the horn from out here.");
  if (had(a, "battery") || hash(`${a.s.area.id}:${a.key}:horn`) % 4 !== 0) return tell(a, "Click. The battery died years ago.");
  trace(a, "battery", 365 * 24);
  tell(a, "The horn BLARES, shockingly loud, then sinks to a groan and dies for good.");
  room(a, mk("warn", `${a.me.name} leans on a car horn. It blares across the whole neighbourhood, then dies.`));
  did(a, "sounded a car horn");
  noise(a, "horn", "horn");
  return a.out;
}

function siphon(a: Act): Out {
  const tube = a.tool ?? a.s.held(a.me.id).find((e) => e.template === "pdx_bike_tube" || e.template === "rubber_sheet");
  if (!tube || !["pdx_bike_tube", "rubber_sheet"].includes(tube.template ?? "")) return tell(a, "The tank's down there somewhere. You'd need a length of something hollow and bendy.");
  if (had(a, "siphoned")) return tell(a, "You get a mouthful of fumes. Dry.");
  if (!effort(a, AFFORDANCES.workEnergy)) return a.out;
  trace(a, "siphoned", 60 * 24, { look: "The fuel cap dangles on its strap." });
  room(a, `${a.me.name} crouches by a fuel tank with a length of tube.`);
  did(a, `siphoned ${a.key}`);
  if (!check(a, "wits", "survival", 11)) {
    tell(a, "You suck on the tube, get rust and a mouthful of old diesel, and lose the flow.");
    addStatus(a.s, a.me, "sick", a.now, a.out, { minutes: 40 });
    return a.out;
  }
  tell(a, "A long pull, a cough, and it runs. Old, brown, and it'll burn.");
  found(a, [["fuel_can", 1]], "Siphoned");
  return a.out;
}

function kickCar(a: Act): Out {
  tell(a, "You give it a boot. A hubcap falls off and rolls away in a long, slow, clattering circle.");
  room(a, `${a.me.name} kicks a car. A hubcap clatters off down the street.`);
  return a.out;
}

// ---------- Rummaging ----------

const BIN_LOOT: [string, number][][] = [
  [["rag", 1]], [["scrap", 2]], [["canned_food", 1]], [["wire", 1], ["scrap", 1]], [["glass_jar", 1]], [["paper", 2]], [["pdx_bike_tube", 1]], [["tarp", 1]], [["bone", 1]], [["canned_sardines", 1]],
];

function searchDumpster(a: Act): Out {
  if (dark(a)) return a.out;
  if (had(a, "searched")) return tell(a, "You've got to the bottom of it, or somebody has. Sludge.");
  if (!effort(a, AFFORDANCES.workEnergy)) return a.out;
  trace(a, "searched", 48, { look: "The top layer has been turned over by somebody looking for something." });
  room(a, `${a.me.name} goes head first into a dumpster.`);
  did(a, `searched ${a.key}`);
  const n = a.s.rng.next();
  if (n < 0.12 && a.s.here().filter((e) => e.npc && isAlive(e)).length < 6) {
    const what = a.s.rng.pick(["raccoon", "rat_swarm"])!;
    const npc = a.s.spawn(what, { area: a.s.area.id }, a.now);
    a.out.room(`The rubbish heaves, and ${npc.name} comes boiling out of it!`);
    return a.out;
  }
  if (n < 0.24) {
    tell(a, "Your hand closes on something soft that comes apart.");
    addStatus(a.s, a.me, "sick", a.now, a.out, { minutes: 30 });
    return a.out;
  }
  if (n < 0.4) return tell(a, "Rotten cardboard, and rotten what-was-in-the-cardboard.");
  tell(a, pickLine(a, "bin:found", ["Under the muck, something worth having.", "You hold your breath and dig. There."]));
  found(a, a.s.rng.pick(BIN_LOOT)!, `From ${a.the}`);
  return a.out;
}

function rattleBins(a: Act): Out {
  tell(a, "BONG. It rings like a bell, and something inside scuttles.");
  room(a, `${a.me.name} kicks a dumpster. BONG.`);
  noise(a, "crash", "noise");
  return a.out;
}

function searchCushions(a: Act): Out | undefined {
  if (!/sofa|armchair|cushion|seat|booth|bed|bunk|cot|mattress/.test(`${a.sc.name} ${a.word}`)) return undefined;
  if (had(a, "searched")) return tell(a, "Fluff. A button. More fluff.");
  if (!effort(a, AFFORDANCES.lightEnergy)) return a.out;
  trace(a, "searched", AFFORDANCES.searchedDays * 24);
  if (a.s.rng.next() < 0.45) return tell(a, "You run your hand down the back. Crumbs older than you'd like to think about.");
  tell(a, "Down the back, in the fluff, your fingers find something.");
  found(a, [a.s.rng.pick<[string, number]>([["dollars", 3], ["lighter", 1], ["marker", 1], ["matches", 1], ["dollars", 6]])!], `From ${a.the}`);
  return a.out;
}

// ---------- Water ----------

/** Old fountains are described as dry; only rain fills them. */
function dryBasin(s: AreaState, sc: Scenery): boolean {
  if (!/fountain/.test(`${sc.name} ${sc.keywords.join(" ")}`.toLowerCase()) || wetHere(s)) return false;
  return /\bdry\b/i.test(sc.desc) || /fountain[^.]*\bdry\b/i.test(s.area.desc);
}
function noWater(a: Act): boolean {
  if (sceneryWater(a.s, a.sc, wetHere(a.s))) return false;
  tell(a, "There is no accessible water here right now. The source may be dry, out of reach, or need repair.");
  return true;
}

const clean = (a: Act) => sceneryWater(a.s, a.sc, wetHere(a.s)) === "clean";

function drink(a: Act): Out {
  if (noWater(a)) return a.out;
  const n = a.me.needs;
  if (n && n.thirst < 3) return tell(a, "You're not thirsty.");
  if (n) n.thirst = Math.max(0, n.thirst - (clean(a) ? 35 : 25));
  a.s.touch(a.me);
  tell(a, clean(a) ? "You cup your hands and drink. Cold, and it tastes of roof." : pickLine(a, "drink", ["You kneel and drink. It tastes of mud and pennies.", "You skim off the leaves and drink. It's wet. That's the best you can say.", "You drink, and try not to look at it."]));
  room(a, `${a.me.name} kneels to drink.`);
  if (!clean(a) && a.s.rng.next() < 0.25) addStatus(a.s, a.me, "sick", a.now, a.out);
  did(a, `drank from ${a.key}`);
  return a.out;
}

function fill(a: Act): Out {
  if (noWater(a)) return a.out;
  if (left(a.s, "res:water", a.now) < 1) return tell(a, "You've stirred up so much silt it's more mud than water. Let it settle.");
  if (!effort(a, AFFORDANCES.lightEnergy)) return a.out;
  takeFromPool(a.s, "res:water", a.now);
  tell(a, clean(a) ? "You find an old bottle, rinse it, and fill it. Clear as anything." : "You fish an old bottle out of the weeds and fill it.");
  found(a, [[clean(a) ? "water_bottle" : "murky_water", 1]], "Filled");
  return a.out;
}

function wash(a: Act): Out {
  if (noWater(a)) return a.out;
  return washAt(a.s, a.me, "wash", { name: a.the, bath: false, swim: false, clean: clean(a), cold: false }, a.now, a.realNow);
}

function tossCoin(a: Act): Out {
  if (!/fountain|well|pool|pond|river|willamette/.test(`${a.sc.name} ${a.word}`)) return tell(a, "It sinks without a sound. That didn't feel like much of a wish.");
  if (!a.s.consume(a.me.id, "dollars", 1)) return tell(a, "You turn out your pockets. Not so much as a dollar to wish on.");
  const n = (had(a, "coins")?.n ?? 0) + 1;
  trace(a, "coins", AFFORDANCES.coinDays * 24, { n, look: n === 1 ? "A single dollar, folded small around a pebble, lies on the bottom." : `${n < 8 ? "A few" : "Dozens of"} dollars folded around pebbles lie on the bottom. Other people's wishes.` });
  tell(a, dryBasin(a.s, a.sc) ? "You fold a dollar around a pebble, think of something, and let it go. It clicks on the dry stone. That probably still counts." : "You fold a dollar around a pebble, think of something, and let it go. It winks once on the way down.");
  room(a, `${a.me.name} drops something into the water and stands there a moment.`);
  did(a, `made a wish at ${a.key}`);
  const last = a.me.attrs?.wishedAt as number | undefined;
  if (last === undefined || a.now - last >= AFFORDANCES.wishHours * HOUR) {
    (a.me.attrs ??= {}).wishedAt = a.now;
    addStatus(a.s, a.me, "lucky", a.now, a.out);
  }
  return a.out;
}

function takeCoins(a: Act): Out {
  const n = had(a, "coins")?.n ?? 0;
  if (!n) return tell(a, "You feel around on the bottom. Leaves.");
  delete a.s.traces[traceKey(a.key, "coins")];
  tell(a, "You roll up your sleeve and take back other people's wishes.");
  room(a, `${a.me.name} fishes the money out of the water.`);
  did(a, `took the wishes out of ${a.key}`);
  found(a, [["dollars", n]], "From the bottom");
  removeStatus(a.s, a.me, "lucky");
  addStatus(a.s, a.me, "unlucky", a.now, a.out);
  minded(a, "take the wishing money", OBJECT);
  return a.out;
}

function searchWater(a: Act): Out { return had(a, "coins") ? tell(a, "Something pale lies on the bottom, among the leaves. Folded bills, weighted down with pebbles.") : tell(a, dryBasin(a.s, a.sc) ? "Leaves, a bottle cap, more leaves." : "You peer in. Leaves, silt, your own face."); }

// ---------- Growing things ----------

function cropOf(a: Act): [string, string] {
  const t = `${a.word} ${a.sc.name} ${a.sc.keywords.join(" ")}`;
  if (a.kind === "coop") return ["egg", "egg"];
  if (/\bfigs?\b/.test(t)) return ["fig", "fig"];
  if (/hazelnut/.test(a.word)) return ["pdx_hazelnuts", "handful of hazelnuts"];
  if (/cherr/.test(t)) return ["cherries", "handful of cherries"];
  if (a.kind === "fruit") return ["apple", "apple"];
  if (/tomato/.test(t)) return ["tomato", "tomato"];
  if (/corn/.test(t)) return ["corn", "ear of corn"];
  return ["potato", "potato"];
}

function pickCrop(a: Act): Out {
  const n = had(a, "picked")?.n ?? 0;
  if (a.kind === "coop" && n >= 2) return tell(a, "You slide a hand under each warm, indignant hen. Nothing more today.");
  if (n >= AFFORDANCES.pickings) return tell(a, "What's left is green, or out of reach, or the birds have had it.");
  if (!effort(a, AFFORDANCES.lightEnergy)) return a.out;
  const [tpl, word] = cropOf(a);
  const picked = trace(a, "picked", AFFORDANCES.pickedHours, { n: n + 1 });
  if (picked.n! >= AFFORDANCES.pickings) picked.look = "It's been picked over lately.";
  tell(a, a.kind === "coop" ? "A hen glares at you, shifts, and pecks your wrist. The egg is still warm." : a.kind === "fruit" ? "You twist one off the branch." : "You kneel in the dirt and work one loose.");
  room(a, `${a.me.name} helps themselves to ${/^[aeiou]/.test(word) ? "an" : "a"} ${word}.`);
  did(a, `took ${word} from ${a.key}`);
  found(a, [[tpl, 1]], `From ${a.the}`);
  if (a.kind !== "fruit") minded(a, `take food from ${a.the}`, OBJECT, -5);
  return a.out;
}

function shakeTree(a: Act): Out {
  if (!effort(a, AFFORDANCES.workEnergy)) return a.out;
  room(a, `${a.me.name} shakes a tree.`);
  if (a.kind === "fruit") {
    const n = had(a, "picked")?.n ?? 0;
    if (n >= AFFORDANCES.pickings) return tell(a, "Leaves come down. A lot of leaves.");
    const got = Math.min(2, AFFORDANCES.pickings - n);
    trace(a, "picked", AFFORDANCES.pickedHours, { n: n + got });
    tell(a, "You throw your weight against the trunk. Thump. Thump-thump. One gets you on the ear.");
    found(a, [[cropOf(a)[0], 1], ...(got > 1 ? [[cropOf(a)[0], 1] as [string, number]] : [])], "Windfall");
    return a.out;
  }
  if (had(a, "shaken")) return tell(a, "A few more leaves let go. That's all it has for you.");
  trace(a, "shaken", 24);
  tell(a, "The branches thrash. Twigs and a dead limb come down around your head.");
  found(a, [["firewood", 1]], "Shaken down");
  return a.out;
}

function feedBirds(a: Act): Out {
  const food = a.tool ?? a.s.held(a.me.id).find((e) => ["grain", "crackers", "corn"].includes(e.template ?? ""));
  if (!food || !["grain", "crackers", "corn"].includes(food.template ?? "")) return tell(a, "They mob your boots, see that your hands are empty, and lose interest.");
  a.s.consume(a.me.id, food.template!, 1);
  delete a.s.traces[traceKey(a.key, "picked")];
  tell(a, "You scatter it and the whole yard comes running, wings out, like you're the best thing that ever happened.");
  room(a, `${a.me.name} feeds the chickens and vanishes in a storm of feathers.`);
  did(a, "fed the chickens");
  const keeper = a.s.here().find((e) => e.npc && isAwake(e, a.now) && ["peaceful", "honorable", "pragmatic"].includes(moralsOf(e)));
  if (keeper) regard(a.s, keeper, a.me, `saw ${a.me.name} feed the chickens`, 4, a.now);
  return a.out;
}

function petHen(a: Act): Out {
  room(a, `${a.me.name} crouches down among the hens.`);
  return tell(a, pickLine(a, "hen", ["She allows it, briefly, with one furious orange eye on you.", "Warm, and lighter than she looks. She mutters the whole time.", "They scatter, regroup, and come back to see if you've got anything."]));
}

function takeHoney(a: Act): Out {
  if (had(a, "robbed")) return tell(a, "The combs are bare, and the bees remember you.");
  if (!effort(a, AFFORDANCES.workEnergy)) return a.out;
  const smoked = fireHere(a.s) || a.s.held(a.me.id).some((e) => e.attrs?.lit);
  if (!smoked && !check(a, "agi", "survival", 17)) {
    tell(a, "You lift the lid. For one second it's only a hum.");
    room(a, `${a.me.name} opens a hive, thinks better of it, and runs in circles.`);
    hurt(a, 2 + a.s.rng.die(3));
    return a.out;
  }
  trace(a, "robbed", 5 * 24, { look: "One of the lids sits crooked, and the bees are in a mood." });
  tell(a, smoked ? "The smoke rolls over them and the hum drops to a mutter. You lift out a dripping comb." : "Slowly, slowly. You lift out a comb, and nobody seems to notice.");
  room(a, `${a.me.name} lifts a comb out of a hive.`);
  did(a, "took honey from the hive");
  found(a, [["pdx_honey", 1]], "From the hive");
  minded(a, "rob the hive", OBJECT);
  return a.out;
}

// ---------- Up high ----------

function climb(a: Act): Out {
  const big = a.kind === "tree" || a.kind === "fruit" || /escape|crane|tower|scaffold|billboard/.test(a.sc.name);
  if (!effort(a, big ? AFFORDANCES.climbEnergy : AFFORDANCES.workEnergy)) return a.out;
  const wet = wetHere(a.s);
  if (!check(a, "agi", "athletics", (big ? 11 : 6) + (wet ? 3 : 0))) {
    tell(a, wet ? "Halfway up, your boot skids on the wet and the ground comes back all at once." : "Halfway up, something you trusted lets go. You land badly.");
    room(a, `${a.me.name} falls off ${a.the}.`);
    if (big) hurt(a, a.s.rng.die(4));
    return a.out;
  }
  room(a, `${a.me.name} climbs up onto ${a.the} and looks around.`);
  const up = /crane|tower|billboard/.test(a.sc.name) ? 5 : big ? 3 : 1;
  if (a.s.area.outdoor) takePerch(a.s, a.me, a.the, up);
  did(a, `climbed ${a.key}`);
  if (a.s.area.outdoor && a.s.weather?.condition === "fog") return tell(a, "You climb up into the fog, and see fog.");
  tell(a, pickLine(a, "climb", ["You haul yourself up and take a long look round.", "Up you go. The wind's stronger here, and you can see a good way.", "You find a perch and get your breath back."]));
  const spots = a.s.area.exits.filter((x) => a.s.area.outdoor && x.dir !== "up" && x.dir !== "down" && x.dir !== "in");
  const known = ((a.me.attrs ??= {}).foundExits as string[] | undefined) ?? [];
  const hidden = big ? spots.find((x) => x.hidden && !known.includes(`${a.s.area.id}:${x.dir}`)) : undefined;
  if (hidden) {
    a.me.attrs!.foundExits = [...known, `${a.s.area.id}:${hidden.dir}`];
    a.s.touch(a.me);
    tell(a, around("good", `From here you can see a way ${mk("dir", hidden.dir)} that you'd never spot from the ground.`));
  }
  const open = spots.filter((x) => !x.hidden || x === hidden);
  // How far up that is depends on what you climbed, on top of where you already were.
  if (a.s.area.outdoor && open.length + spots.length + heightOf(a.s.area) > 0) a.out.merge(lookAbroad(a.s, a.me, a.now, up));
  return a.out;
}

/** What someone up high can make out here. From further off, or with a glass, it's more about who's worth avoiding. */
export function seenFromAfar(s: AreaState, now: number, how: { far?: boolean; glass?: boolean; faint?: boolean } = {}): string | undefined {
  if (s.fire && s.fire.until > now) return "smoke and flame";
  const flare = s.area.outdoor && [...s.entities.values()].some((e) => e.template === "road_flare" && e.attrs?.lit);
  if (flare && (how.faint || dayCycle(now).dark)) return "a hard red light";
  if (how.faint) return campfireHere(s) ? (dayCycle(now).dark ? "a point of firelight" : "a thread of smoke") : undefined;
  const here = s.here();
  // In the dark there's only what's lit.
  if (s.area.outdoor && dayCycle(now).dark && !s.area.tags?.includes("lit")) {
    if (campfireHere(s)) return "a point of firelight";
    return here.some((e) => e.kind === "player" && e.player?.online && !e.concealment && s.outOrWorn(e.id).some((i) => can(i, "light") && (i.attrs?.lit || i.lamp?.on))) ? "a light, moving" : undefined;
  }
  const out = s.area.outdoor ? here.filter((e) => (e.kind === "player" ? e.player?.online : e.kind === "npc") && isAlive(e) && !e.concealment) : [];
  const beasts = (e: Entity) => e.kind === "npc" && ["prey", "predator", "livestock"].includes(e.npc?.role ?? "");
  const people = out.filter((e) => !beasts(e));
  const animals = out.filter(beasts);
  const bits: string[] = [];
  if (people.length) {
    const n = people.length;
    const count = how.glass ? (n === 1 ? "one person" : `${n} people`) : n === 1 ? "someone moving about" : n < 4 ? "a few people" : "a crowd";
    const bad = people.filter((e) => e.kind === "npc" && e.npc?.temper === "aggressive").length;
    bits.push(bad && (how.far || how.glass) ? `${count}, ${how.glass ? "raiders by the look of them" : "with weapons out"}` : count);
  }
  if (animals.length) bits.push(how.glass ? animals.map((e) => e.name).slice(0, 3).join(" and ") : animals.length === 1 ? "an animal" : "animals");
  if (campfireHere(s)) bits.push("a thread of smoke");
  if (flare) bits.push("a hard red light");
  return bits.length ? bits.join("; ") : undefined;
}

/** What carries through a door or along a rail: anybody not taking care to be quiet. */
export function heardFromAfar(s: AreaState, now: number): string | undefined {
  const out = s.here().filter((e) => (e.kind === "player" ? e.player?.online : e.kind === "npc") && isAlive(e) && isAwake(e, now) && !e.concealment);
  const people = out.filter((e) => e.kind === "player" || !["prey", "predator", "livestock"].includes(e.npc?.role ?? "")).length;
  if (s.fire && s.fire.until > now) return "crackling";
  return people > 1 ? "voices" : people ? "footsteps" : out.length ? "something with claws" : undefined;
}

// ---------- Fire and light ----------

function lightHearth(a: Act): Out {
  if (a.sc.cookingWhen && !holds(a.s, a.me, a.sc.cookingWhen)) return tell(a, "That cooking facility isn't working yet. Check what needs repairing first.");
  if (sceneryCookingHere(a.s) || campfireHere(a.s) || a.s.here().some((e) => e.attrs?.fire)) return tell(a, "It's already burning.");
  const src = toolsFor(a.s, a.me, "ignite")[0];
  const wood = ["firewood", "plank"].find((id) => a.s.countOf(a.me.id, id) > 0);
  if (!wood) return tell(a, "Cold ashes, and nothing in it to burn.");
  if (!src && !fireHere(a.s)) return tell(a, "You lay the wood carefully, and then you look at it. You've nothing to start it with.");
  if (a.s.area.outdoor && wetHere(a.s) && a.s.rng.next() < 0.4) return tell(a, "It smokes, hisses and goes out in the wet.");
  a.s.consume(a.me.id, wood, 1);
  if (src) wear(a.s, a.me, src, a.out);
  const fire = a.s.spawn("campfire", { area: a.s.area.id }, a.now);
  fire.name = `a fire in ${a.the}`;
  fire.desc = `Somebody has lit ${a.the}, and it's drawing well.`;
  fire.decay = { stages: [{ name: fire.name, desc: fire.desc, hours: a.s.config.cooking.campfireHours }, { name: "a heap of smouldering ashes", desc: "The fire has burned down to ashes.", hours: 2 }], startedAt: a.now };
  tell(a, "It catches, sulks, then draws. Light climbs the walls around you.");
  room(a, `${a.me.name} gets a fire going in ${a.the}.`);
  did(a, `lit ${a.key}`);
  return a.out;
}

function lightLamp(a: Act): Out {
  if (had(a, "lit")) return tell(a, "Already lit.");
  const src = toolsFor(a.s, a.me, "ignite")[0];
  if (!src && !fireHere(a.s)) return tell(a, "You've nothing to light it with.");
  if (src) wear(a.s, a.me, src, a.out);
  const many = /s$/.test(a.key);
  trace(a, "lit", AFFORDANCES.lanternHours, { look: many ? "Lit, they push the dark back a good way." : "Lit, it pushes the dark back a good way.", note: `Somebody has lit ${a.the}.` });
  tell(a, many ? "One, then the next, then the next. The place changes colour." : "The flame stands up, and the place changes colour.");
  room(a, `${a.me.name} lights ${a.the}.`);
  did(a, `lit ${a.key}`);
  return a.out;
}

function snuffLamp(a: Act): Out | undefined {
  if (!had(a, "lit")) return undefined;
  delete a.s.traces[traceKey(a.key, "lit")];
  room(a, `${a.me.name} puts out ${a.the}.`);
  return tell(a, "You put it out, and the dark steps back in.");
}

// ---------- People and music ----------

function knock(a: Act): Out {
  room(a, `${a.me.name} knocks at ${a.the}.`);
  if (had(a, "knocked")) return tell(a, pickLine(a, "knock:again", ["You knock again. Whoever it is has decided you'll go away.", "Nothing. But you're fairly sure somebody is standing very still in there."]));
  trace(a, "knocked", AFFORDANCES.knockHours);
  const n = a.s.rng.next();
  if (a.s.area.safe || n < 0.35) return tell(a, pickLine(a, "knock", ["You knock. The sound goes a long way in and doesn't come back.", "Knock, knock. A curtain moves, or you think it does.", "Nobody. Then, far inside, a floorboard."]));
  if (n < 0.6) return tell(a, pickLine(a, "knock:voice", ['"Go AWAY," says the door.', '"We\'ve got a dog," says a voice. There\'s a pause. "Woof," says the same voice.', '"Is it raining?" asks somebody inside. You tell them. "Thought so," they say, and that\'s the end of it.', '"If you\'re Rust Gang, we already paid. If you\'re not, don\'t open your coat."']));
  if (n < 0.75) {
    const way = a.s.area.exits.find((x) => a.s.neighbourSafe[x.to] && !x.hidden);
    return tell(a, way ? `A slot opens at eye level. "Don't stay out here. Go ${mk("dir", way.dir)}, they'll see you right." It snaps shut.` : 'A slot opens at eye level. The eye looks you over. "Keep walking, friend. Nothing good stays on this corner after dark."');
  }
  if (n < 0.9 || (a.me.attrs?.doorGiftAt !== undefined && a.now - (a.me.attrs.doorGiftAt as number) < 3 * DAY)) return tell(a, "The door opens three inches on a chain. A child looks at you, very seriously, and closes it again.");
  (a.me.attrs ??= {}).doorGiftAt = a.now;
  tell(a, 'The door opens three inches on a chain. "You look terrible," says an old voice. Something is set down on the step.');
  found(a, [[a.s.rng.pick(["canned_soup", "apple", "bandage"])!, 1]], "On the step");
  return a.out;
}

function play(a: Act): Out {
  if (!effort(a, AFFORDANCES.lightEnergy)) return a.out;
  const machine = /gramophone/.test(a.sc.name);
  const good = machine || check(a, "agi", "hearing", 11);
  tell(a, machine ? "You wind it, lower the needle, and a dead woman sings about the moon." : good ? "Your hands remember more than you do. It comes out slow, and nearly right, and people would call it a song." : "You find four notes that go together and a great many that don't.");
  room(a, machine ? `${a.me.name} winds up the gramophone, and scratchy music fills the place.` : good ? `${a.me.name} plays ${a.the}. It's good. Everything stops for a while.` : `${a.me.name} does something regrettable to ${a.the}.`);
  did(a, `played ${a.key}`);
  if (!good || had(a, "played")) return a.out;
  trace(a, "played", AFFORDANCES.musicHours);
  for (const e of a.s.here()) {
    if (e.kind === "player" && e.player?.online && isAwake(e, a.now)) addStatus(a.s, e, "heartened", a.now, a.out);
    if (e.npc && isAwake(e, a.now) && isAlive(e) && moralsOf(e) !== "feral") {
      feel(a.s, e, 10, `heard ${a.me.name} play`, a.now);
      if (!e.attrs?.target) regard(a.s, e, a.me, `heard ${a.me.name} play`, 3, a.now);
    }
  }
  return a.out;
}

function touchStatue(a: Act): Out {
  tell(a, pickLine(a, "statue", ["Cold, and worn smooth where a thousand other hands have been.", "You pat it. It takes this with dignity.", "You touch it and feel silly, and then you feel a bit better."]));
  room(a, `${a.me.name} touches ${a.the}.`);
  const last = a.me.attrs?.luckAt as number | undefined;
  if (last !== undefined && a.now - last < AFFORDANCES.luckHours * HOUR) return a.out;
  (a.me.attrs ??= {}).luckAt = a.now;
  addStatus(a.s, a.me, "lucky", a.now, a.out);
  return a.out;
}

// ---------- Reading and sitting ----------

function readBooks(a: Act): Out {
  if (dark(a)) return a.out;
  const { skill, name, text } = BOOKS[(hash(`${a.s.area.id}:${a.me.name}`) + Math.floor(a.now / DAY)) % BOOKS.length]!;
  const last = a.me.attrs?.readAt as number | undefined;
  if (last !== undefined && a.now - last < AFFORDANCES.readHours * HOUR) return tell(a, pickLine(a, "read:again", ["You turn pages, but the words slide off. You've read enough for one day.", "A romance. Then a phone book. Then another romance."]));
  (a.me.attrs ??= {}).readAt = a.now;
  a.s.touch(a.me);
  tell(a, `You pull out ${name} and lose an hour to it. ${text}`);
  room(a, `${a.me.name} sits down with a book.`);
  practice(a.s, a.me, skill, a.now, a.out);
  did(a, "read a book");
  return a.out;
}

function takeBook(a: Act): Out {
  if (dark(a)) return a.out;
  did(a, "took a book");
  return a.out.merge(borrowBook(a.s, a.me, a.sc, a.now));
}

function sitDown(a: Act): Out | undefined {
  if (a.me.conditions?.resting) return undefined;
  return settleIn(a, "rest");
}

function sleepIn(a: Act): Out | undefined {
  return a.me.conditions?.resting === "sleep" ? undefined : settleIn(a, "sleep");
}

/** Lie or sit down in it: whoever's in the back of a van isn't out in the rain. */
function settleIn(a: Act, how: "rest" | "sleep"): Out {
  if (a.kind === "vehicle" && locked(a)) return tell(a, "The doors are locked.");
  const way = sceneEntrance(a.s, a.me, a.sc);
  if (way) return tell(a, exitOpen(a.s, way, a.me) ? `You'd have to go ${mk("dir", way.dir)} first.` : way.closedMsg ?? "It's shut.");
  if (a.kind === "shelter" && shut(a.sc)) return tell(a, "It's shut fast, and there's no getting in.");
  const nook = a.kind === "vehicle" || a.kind === "shelter" ? nookIn(a.sc, a.now) : undefined;
  if (nook) (a.me.attrs ??= {}).nook = nook;
  return new Out().merge(a.run(how));
}

// ---------- Machines and salvage ----------

function kickMachine(a: Act): Out {
  if (had(a, "kicked")) return tell(a, "It has nothing more to say to you.");
  if (!effort(a, AFFORDANCES.lightEnergy)) return a.out;
  room(a, `${a.me.name} argues with ${a.the}.`);
  const n = a.s.rng.next();
  if (n < 0.45) return tell(a, pickLine(a, "machine", ["Clunk. Something inside shifted. It did. You heard it.", "It hums for half a second, which is worse than nothing."]));
  if (n < 0.55) { tell(a, "It doesn't move at all. Your toes do."); hurt(a, 1); return a.out; }
  trace(a, "kicked", 14 * 24, { look: "Its front panel is dented and hangs open." });
  tell(a, "Clunk. Rattle. Clunk. The front swings open like it's sorry.");
  did(a, `beat ${a.key} open`);
  found(a, /ticket/.test(`${a.sc.name} ${a.word}`) ? [["dollars", 5], ["pdx_transit_map", 1]] : /fridge|vending/.test(a.sc.name) ? [["cola", 1], ["root_beer", 1]] : [["dollars", 6]], "Paid out");
  return a.out;
}

function stripWorks(a: Act): Out {
  if (keptUp(a)) return a.out;
  if (had(a, "stripped")) return tell(a, "Everything that would come off has come off.");
  const tool = a.tool ?? toolsFor(a.s, a.me, "pry")[0] ?? toolsFor(a.s, a.me, "hammer")[0] ?? toolsFor(a.s, a.me, "blade")[0];
  if (!tool) return tell(a, "Bolts, clips, seized screws. Your bare hands aren't going to do it.");
  if (!effort(a, AFFORDANCES.workEnergy * 2)) return a.out;
  wear(a.s, a.me, tool, a.out);
  if (!check(a, "wits", "mechanics", 10)) return tell(a, "You get one screw out. It was the only thing holding the panel you were holding.");
  trace(a, "stripped", AFFORDANCES.strippedDays * 24, { look: "It's been stripped: panels off, wires cut short." });
  tell(a, "Panels off, guts out. You sort the useful bits from the rest.");
  room(a, `${a.me.name} takes ${a.the} to pieces.`);
  did(a, `stripped ${a.key}`);
  found(a, [["scrap", 2], ["wire", 1], [a.s.rng.pick(["fasteners", "copper_coil", "battery_cells", "metal_plate"])!, 1]], "Salvaged");
  minded(a, `strip ${a.the}`, OBJECT);
  return a.out;
}

function stripBikes(a: Act): Out {
  if (keptUp(a)) return a.out;
  if (had(a, "stripped")) return tell(a, "Frames. Just frames.");
  if (!effort(a, AFFORDANCES.workEnergy)) return a.out;
  trace(a, "stripped", AFFORDANCES.strippedDays * 24, { look: "Somebody has had the tyres off a couple of them." });
  tell(a, "You work a tyre off its rim, and the tube slithers out after it, still good.");
  room(a, `${a.me.name} pulls a tyre off a bike.`);
  did(a, `stripped ${a.key}`);
  found(a, [["pdx_bike_tube", 1]], "From the bikes");
  minded(a, "strip a bike", OBJECT);
  return a.out;
}

function breakUp(a: Act): Out {
  if (keptUp(a)) return a.out;
  if (had(a, "broken")) return tell(a, "It's kindling already.");
  if (!effort(a, AFFORDANCES.workEnergy * 2)) return a.out;
  const tool = a.tool ?? toolsFor(a.s, a.me, "hammer")[0] ?? toolsFor(a.s, a.me, "blade")[0];
  if (tool) wear(a.s, a.me, tool, a.out);
  if (!check(a, "str", "crafting", tool ? 7 : 12)) return tell(a, "It creaks, and holds. They built things properly once.");
  trace(a, "broken", AFFORDANCES.strippedDays * 24, { look: "Part of it has been broken up for wood.", note: `Splinters and broken wood lie around ${a.the}.` });
  tell(a, "It goes with a crack you feel in your teeth.");
  room(a, `${a.me.name} breaks up ${a.the} for wood.`);
  did(a, `broke up ${a.key}`);
  found(a, [["firewood", 1], ["plank", 1], ["nails", 2]], "Broken up");
  minded(a, `break up ${a.the}`, OBJECT);
  noise(a, "crash", "noise");
  return a.out;
}
