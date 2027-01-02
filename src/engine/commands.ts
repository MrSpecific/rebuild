import { tideLine, tideReport, tideShut } from "./tides";
import { itemCard, itemTags, type ItemTags } from "./item-card";
import { described, yourOwn, introduce, inFull } from "./item-names";
import { plainly } from "./naming";
import { freshCorpse } from "./corpse-weather";
import { dig, bury, fillHole, diggingProblem, earthSites } from "./earthworks";
import { burnCorpse, dumpCorpse } from "./corpse-disposal";
import { constructionCommand, constructionInput, constructionPlans, constructionSites, buildingWorkProblem } from "./construction";
import { appreciateConcession, cartKey, cartDiscount, negotiateCart, settlement, spareTradeMoney } from "./trade-terms";
import { npcBearing } from "./npc-context";
import { battleFoe, inBattle } from "./battles";
import { autoOf, autoOn, pauseAuto, startAuto } from "./auto-travel";
import { canJourneyStop, journeyLook, restOf, resumeJourney, stopJourney, turnBack, turnOff, passFork } from "./journeys";
import { findFork, forkExit, viaFork } from "./forks";
import { needMoveMultiplier, strenuousNeedProblem } from "./need-pressure";
import { preserve, preservationNote } from "./preservation";
import { PRESERVATION_RECIPES } from "./preservation-catalog";
import { cookingFireHere } from "./interact";
import { asBaiting, baitInfo, baitOf, tackleBonus, tackleKind, tackleOf } from "./tackle";
import { activeFishing, catchFor, fishingBlocked, fishingCommand, fishingPressure, giveCaughtFish, noteFishTaken, spendBait } from "./fishing";
import { cookingFish, fishCookingQuery, fishOrigins, nameFishMeal } from "./fish-cooking";
import { timberLeft } from "./woodcutting";
import { weaponDamage } from "./ballistics";
import { BOTTLE_RECOVERY_CHANCE } from "./plastic-bottles";
import { cancelCompression, compressWound } from "./bleeding";
import { needsUrination, recordExtraDrink, urinate, URINATION_REMINDER } from "./urination";
import { recordActivity } from "./idle";
import { YIELDS, batchMissing, isBatch, makeBatch } from "./materials";
import { modLines, modifyGear, modsOf } from "./gear-mods";
import { itemHandling, type ItemHandling } from "./item-handling";
import { isShopkeeper, canTrade, willTrade } from "./trade-access";
import { personalTradeCommand, personalTradeView } from "./personal-trade";
import { cookingYield } from "./cooking-yield";
// Command parser and handlers. Every command is deterministic and needs no LLM.
// Anything the parser doesn't know goes to the game master hook (HostRequest "gm").

import { conditions } from "./conditions";
import { CHARACTER_NAME_HELP, characterNameProblem, joinNames, normalizeCharacterName } from "./character-names";
import { agree, parsePronouns, personText, pronoun, pronounLine, pronounsOf } from "./pronouns";
import { identityAppearance } from "./npc-identities";
import { npcServiceCommand, serviceHint, serviceProviders, serviceCompletions } from "./npc-services";
import { scatterWildlife, trackWildlife, wildlifeDetails, wildlifeProfile, wildlifeSlots, wildlifeTrackOptions } from "./wildlife";
import { lampDetails, switchLamp, refillLamp, setFieldTrap, disarmFieldTrap } from "./portable-gear";
import { replyToSay } from "./gossip";
import { placesToTell, shareMap } from "./hearsay";
import { bookmarkCommands, changingCourse, findPlace, headingOf, lookupArea } from "./bookmarks";
import { wayMarks, type WayMark } from "./guide";
import { freeCraft } from "./freecraft";
import { recoveryLeft } from "./switching";
import { duelling, loadedIn, opponents, rangeBetween, tacticsCommands, weaponTraits } from "./tactics";
import { maintain, upkeepLine } from "./upkeep";
import { aFew, firstSentence, whoIsHere, type Present } from "./arrival";
import { showMenu, pickFromMenu, closeMenu } from "./menus";
import { RESOURCES, doSearch, resourceFromWords, scarcityNote, searchMenu, type SearchOpts } from "./scavenge";
import { SCENE_VERBS, sceneAttemptBlocked, sceneActionLabel, actionComplete, actionsOf, closedExit, doAction, exitOpen, holds, lightHere, lookScenery, needText, readScenery, sceneEntrance, sceneKey, sceneMenuOptions, sceneVerb, sceneryVerbsHere, shortName, toolsFor, wearText, maxDurability, toolQuality, wear } from "./interact";
import { CURRENCIES, PRIMARY, accepted, amountFor, balance, choosePayment, currencyFromWord, paidText, currencyOfTemplate, fmt, pay, payoutCurrency, priceText, receive, splitCurrency, walletShort, worthHere } from "./currencies";
import { HOUR, MINUTE } from "./config";
import { aim, aimOf, inHand, useAim } from "./aiming";
import { grapple, grip, holderOf, holding, letGo, struggle } from "./grappling";
import { blockedWays, pushPast } from "./squads";
import { drillOf, threatOf } from "./threat";
import { attack, defenseOf, grantXp, isStunned, levelFor, npcTurn, queueNext } from "./combat";
import { COOKING_RECIPES, COOKS, LOOT, RECIPES, TEMPLATES, type CookingRecipe, type Recipe } from "./content";
import { packOrder, stackKey, stackName, stackedNames } from "./stacks";
import { WARE_KINDS, kindNamed, recipeBook, wareIcon, wareKind, wareList } from "./listing";
import { SOCIALS, social } from "./socials";
import { applyQuality, qualityDetails, qualityRank } from "./quality";
import { foodEnergy, OVEREATING_CHANCE } from "./nutrition";
import { eatenWell } from "./diet";
import { asExercise, exercise, finishExercise } from "./exercise";
import { exert, metabolism } from "./fitness";
import { meditate } from "./meditation";
import { improveMade, practice, skillBonus, skillPower, skillsText, skillEdge, xpForLevel } from "./progression";
import { calm, demand, threaten } from "./coercion";
import { haggle, mannerOf, traded } from "./haggle";
import { hack } from "./hacking";
import { FIRST_AID, diagnose, tended } from "./firstaid";
import { compareTwo, comparer, markOf, wareEntity, type Mark } from "./compare";
import { itemNotes, placeNotes, sizeUp } from "./inspecting";
import { describeSelf, lookAtSelf, needsWords } from "./self";
import { beginConcealment, canSee, checkObservers, concealed, detect, reveal, sneakIn, sneaking, stealthReady, stopSneaking } from "./stealth";
import { dayCycle, wildHere } from "./daylight";
import { dayNumber, sayTime } from "./telling-time";
import { knownInDark, lightNow, moonText, skyFrom, voiceInDark } from "./light";
import { coverOf, dryNook, placeOf, sheltered, underground, type Nook } from "./shelter";
import { guardAt, shuns } from "./factions";
import { attitudeOf, heldAgainst, onAssault, receiveGift, refusingGifts, relationship, relationshipLine, rememberConversation } from "./relationships";
import { freed, kinTalk } from "./kin";
import { openScores, scoreTalk } from "./scores";
import { combatTargets } from "./actions";
import { callForHelp, hiding } from "./bystanders";
import { searchableNpc, lootItems, offerLoot, offeredItem, releasePickup, respectPlayerItem } from "./loot";
import { recordAmbientActivity, varyLine } from "./narration";
import { remark, reputationReport } from "./word";
import { lootedPerson, distract, makeAmends, pickPocket, recognised, regained, shoplift } from "./theft";
import { boughtBack, catchEye, confront, knownThief, ownGoods } from "./thieves";
import { affordance } from "./affordances";
import { hygieneAction } from "./hygiene-actions";
import { observeTerritory } from "./territory";
import { territoryCommand } from "./territory-orders";
import { changeHygiene, hygieneDescription } from "./hygiene";
import { useGear } from "./gear-uses";
import { nearestSafe } from "./rescue";
import { recordDeed } from "./reputation";
import { boatWays, convoy, dismount, isRide, leaveBehind, pace, rideDetails, kindOfRide, rideHours, rideLines, rideOf, ridesHere, ridersOf, ridesIn, ridingWork, rollOut, setOffTrek, setOffWith, transport, trekWith, type Trek } from "./transport";
import { finishTask, pick as pickWay, settle, shiftOf, work as workShift, workAt, workNotices } from "./shifts";
import { staysPut, endTrip, ownTrip, tripOf, isLongTrip, roadMs, startTrip, stepMs, planLongTravel, realTravelTime, returning, travelWork, type Trip, type LongTravel } from "./trips";
import { BIKES, bikeStep, ridesTo, soundBike } from "./bikes";
import { forecastLine, windBearing } from "./weather-details";
import { asItReads, markNotes, sceneLines, tellsHour, weatherProse } from "./scenes";
import { prosePick } from "./surfaces";
import { traceNotes } from "./traces";
import { askFate, feedCaptive, feedingWords, tieUp, tiedTo, untie } from "./captives";
import { seenNotes } from "./lasting";
import { isAnimal, observeArea, petAnimal, reactToShout } from "./world-actions";
import { pastime } from "./routines";
import { radioCommand, radioStatus, radiosHeld, selectedRadio } from "./radio";
import { environmentText } from "./environment";
import { DISTILLATIONS, FERMENTATIONS } from "./apothecary-catalog";
import { distill, ferment, fermentationDetails, productionRecipes } from "./brewing";
import { BREWS } from "./refreshments";
import { consumeIngredients, consumePortions, displayItem, rowName, ingredientCount, portionCount, portionText } from "./portions";
import { runAdmin } from "./admin";
import { CHARACTERS } from "./characters";
import { characterFor, discuss, handIn, hasFlag, showNode, topicIsBusiness, type CharacterDef, type DialogState } from "./dialog";
import { aloud, askPerson, chooseReply, hear, meaningOf, partnerOf, talkWith } from "./conversation";
import { owedNow, promisesOf, qtyName } from "./deals";
import { opportunities, personalJobLines } from "./gm-opportunities";
import { jot } from "./journal";
import { journalText } from "./journal-view";
import { changePurse, covers, purseOf, purseText, usualPurse, wantsText } from "./trader-tastes";
import { onBought, onSold, priceAt, priceFor, pricing, restock, settleWares, stockOf, worthOf, type Worth } from "./economy";
import { onDisplay, stockNews } from "./trader-stock";
import { CAPABILITIES, can, findWith, qualityOf, isCapability, needMessage, usesLine } from "./capabilities";
import { feel, moodWord, onHurt, setGoal } from "./minds";
import { around, clean, commandLink, person, t as mk, type Tag } from "./markup";
import { listName } from "./variety";
import { partyCommand } from "./parties";
import { HELP_TOPICS, entryWords, findEntry, findTopic, helpEntry, helpOverview, helpTopic } from "./help";
import { allCarried, bagContents, picksFrom, moveItems, sortBags } from "./bags";
import { SLOT_NAMES, burdenOf, burdenNote, atHand, gearFor, gearHolding, gearRefuses, isWorn, wornGear, shieldOf, quickToReach } from "./carry";
import { STATUSES, addStatus, blockedBy, curesOf, endByCommand, hasStatus, removeStatus, statusMod, statusView } from "./statuses";
import { aimAt, parseAim } from "./longshot";
import { climbDown } from "./perch";
import { PHRASES, STYLE_VERBS, VERBS, canonicalize, normalizeTarget } from "./synonyms";
import { canOffer, questLog, questStatus } from "./quests";
import { zoneOf } from "./reputation";
import { questHeld, takeQuest } from "./missions";
import { missionControl } from "./mission-controls";
import { tradeMissionCommand } from "./trade-missions";
import { courier, deliver, giveCargo, isCargo, openCargo, runTimes } from "./runs";
import { setOut, storyGift } from "./story";
import { mod, roll } from "./rng";
import { barrierOn, bash, dismantle, isStructure, mayPass, placeStructure, reinforce, stationHere, structureLines, structuresHere, structureProblem } from "./building";
import { baseCommand, baseHere, basePass, cacheHiddenFrom, claimStash, forceStash, notePvp, stashLine, stashLock, unclaimStash } from "./bases";
import { floodShut, floodText, flooded, floodLine, footing, groundLine } from "./ground";
import { burnArea, burnItem, campfireHere, createCampfire, douse, fireNote, lightTorch, warmUp, restingFireHours, restingFireIntervals } from "./fire";
import { bundleWood, stokeFire, usableWood } from "./woodcraft";
import { answerGift, giftFor, offerGift, playerTrade, playerTradeView, tradeOf, type TradeView } from "./trade";
import { carveText, fadeWritings, readWritings, scrubCmd, signCmd, takeDownSign, writeCmd, writingNote } from "./writing";
import { AreaState, Out, capitalize, fuzzyWord, matchTier, downedHelp, isAlive, isAwake, isBody, minutesUntilWake, newId, stackLabels } from "./state";
import type { Direction, Entity, Exit, Scenery, RememberedAction } from "./types";

export interface Ctx {
  /** Game time. */
  now: number;
  /** Real time (for real-time cooldowns like fast travel and attack spam). */
  realNow: number;
  /** Set only for admins: enables @ commands. */
  admin?: { areaIds: string[]; check?: () => string[] };
  /** "start": getting anywhere takes a moment, so set off now. "end": they've been on their way, and arrive. Unset: go at once. */
  trips?: "start" | "end";
  /** Server-only proof of the wait already completed, including any planned recovery stops. */
  completedTrip?: Trip;
}

type Handler = (s: AreaState, me: Entity, args: string, ctx: Ctx, verb: string) => Out;

export const DIRS: Record<string, Direction> = {
  n: "north", north: "north", s: "south", south: "south", e: "east", east: "east", w: "west", west: "west",
  ne: "northeast", northeast: "northeast", nw: "northwest", northwest: "northwest",
  se: "southeast", southeast: "southeast", sw: "southwest", southwest: "southwest",
  u: "up", up: "up", d: "down", down: "down", in: "in", out: "out",
};

export const OPPOSITE: Record<Direction, Direction> = {
  north: "south", south: "north", east: "west", west: "east",
  northeast: "southwest", southwest: "northeast", northwest: "southeast", southeast: "northwest",
  up: "down", down: "up", in: "out", out: "in",
};

const say = (text: string, to: Entity) => new Out().to(to.id, text);

/** How long (real ms) a follow-up question waits for its answer. */
const ASK_TTL_MS = 120_000;

/**
 * Ask a follow-up question. The player's next line answers it ("Bandage whom?" → "Ash"),
 * unless it is clearly another command. 'cancel' drops it.
 */
function ask(me: Entity, verb: string, question: string, tried = "", options: (string | { label: string; cmd: string })[] = []): Out {
  (me.attrs ??= {}).pending = { verb, at: 0 }; // stamped with real time by runCommand
  const miss = tried.trim() ? `You don't see "${tried.trim()}" here. ` : "";
  const choices = [...new Set(options)].slice(0, 9);
  if (choices.length) return new Out().to(me.id, showMenu(me, { title: `${miss}${question}`, options: choices.map((c) => (typeof c === "string" ? { label: c, cmd: `${verb} ${c}` } : c)), hint: "" }));
  return new Out().to(me.id, `${miss}${question}`);
}

/** Names of the candidates, for "who's here" hints on a miss. */
function namesOf(list: Entity[]): string[] {
  // "Rook, a gaunt survivor" is just "Rook" in a list; "a tall, cheerful scavenger" stays whole.
  return list.map((e) => (e.kind === "npc" ? listName(e).replace(/^([A-Z][^,]*),.*$/, "$1") : e.name));
}

/** Scenery the area describes (the ferryman, the nets) that matches a query. */
export function findScenery(s: AreaState, query: string, people = false): Scenery | undefined {
  let best: Scenery | undefined;
  let bestTier = 0;
  for (const sc of s.area.scenery ?? []) {
    if (people && !sc.talk?.length) continue;
    const tier = matchTier(sc, query);
    if (tier > bestTier) { best = sc; bestTier = tier; }
  }
  return best;
}

const SELF = new Set(["me", "myself", "self", "yourself", "my wounds", "my wound", "my injuries", "wounds"]);

/** "my wounds", "me", "myself" → self; "Ash's wounds" → "Ash". */
function targetWords(args: string): { self: boolean; q: string } {
  let q = args.trim().toLowerCase().replace(/[.!?]+$/, "");
  if (!q || SELF.has(q)) return { self: true, q: "" };
  q = q.replace(/'s?\b/g, "").replace(/\b(wounds?|injur(y|ies)|cuts?|up)\b/g, "").replace(/\s+/g, " ").trim();
  if (!q || SELF.has(q) || q === "my") return { self: true, q: "" };
  return { self: false, q };
}

/** A body: nobody means to pick it up along with everything else. */
export const isRemains = (e: Entity): boolean => isBody(e);

/** Things a player can see in the room (not themselves). */
export function visible(s: AreaState, me: Entity): Entity[] {
  return s.here().filter((e) => e.id !== me.id && (e.kind !== "player" || e.player?.online) && canSee(s, me, e, s.now) && !cacheHiddenFrom(s, me, e));
}

/** Shut in with no light: what's here has to give itself away. */
const pitchDark = (s: AreaState, now = s.now) => lightNow(s, now).pitch;

/** What you could name if asked: everything in sight, or in the pitch dark only what's fixed in place and whoever you know is there. */
export function apparent(s: AreaState, me: Entity): Entity[] {
  const list = visible(s, me);
  return pitchDark(s) ? list.filter((e) => (e.kind === "item" ? !!e.fixed && !isRemains(e) : knownInDark(s, me, e))) : list;
}

/** What you can use right now: what you hold, plus what's in your bags and belts. */
export function carriedBy(s: AreaState, me: Entity): Entity[] {
  return atHand(s, me);
}

/** "Orin's red chicken" as Orin reads it. */
function nameFor(e: Entity, me: Entity): string {
  return e.npc?.owner === me.name ? listName(e).replace(`${me.name}'s `, "your ") : listName(e);
}

function describeEntityState(s: AreaState, e: Entity, now: number, brief = false): string {
  const bits: string[] = [];
  if (e.conditions?.dead) bits.push("dead");
  else if (!isAwake(e, now)) bits.push("unconscious");
  if (e.conditions?.bound) bits.push(e.conditions.boundTo ? `tied to ${e.conditions.boundTo}` : "tied up");
  if (e.npc?.owner && !e.name.startsWith(`${e.npc.owner}'s `)) bits.push(`belongs to ${e.npc.owner}`);
  if (e.stats && isAlive(e) && isAwake(e, now)) {
    const pct = e.stats.hp / e.stats.maxHp;
    if (pct < 0.35) bits.push("badly hurt");
    else if (pct < 0.75) bits.push("wounded");
  }
  if (!brief && e.kind === "player" && e.player?.group) bits.push(partyLabel(e.player.group));
  return bits.length ? ` (${bits.join(", ")})` : "";
}

export function describeRoom(s: AreaState, me: Entity, now: number, arriving = me.attrs?.transitAt !== undefined): string {
  const road = journeyLook(s, me); if (road) return road;
  if (arriving) return describeArrival(s, me, now);
  const a = s.area;
  const sky = skyLines(s, me, now);
  const lit = lightHere(s, now), pitch = !lit && pitchDark(s, now);
  const look = lit ? asItReads(s, now) : pitch ? "It's dark in here, and you can't see your own hands. You could find your way out by feel, and that's all." : "It's dark. You can see which ways you could go, and not much else. A light would help.";
  const scene = sceneLines(s, me, now, false);
  const lines = [mk("title", a.name), mk("desc", [look, ...scene].join(" "))];
  // The dark has been said already, and so has the evening if it's in the windows.
  if (sky.light && lit && !tellsHour(s, scene)) lines.push(sky.light);
  if (lit) {
    for (const sc of a.scenery ?? []) {
      const note = sc.states?.find((st) => holds(s, me, st.when))?.note;
      if (note) lines.push(mk("desc", note));
    }
    for (const note of [...traceNotes(s, now), ...markNotes(s, now)]) lines.push(mk("desc", note));
    const burning = fireNote(s, now);
    if (burning) lines.push(burning.startsWith("⟦") ? burning : mk("desc", burning));
    const written = writingNote(s);
    if (written) lines.push(mk("desc", written));
  } else for (const note of traceNotes(s, now)) if (note.startsWith("Smoke is coming")) lines.push(mk("desc", note)); // no light needed for that
  if (sky.weather) lines.push(mk("weather", sky.weather));
  if (sky.ground) lines.push(mk("weather", sky.ground));
  if (!a.journeyStop) lines.push(exitsLine(s, me));
  const things = pitch ? apparent(s, me) : visible(s, me);
  // Whoever's in or on something is told of along with it.
  const seated = (e: Entity) => !pitch && !!rideOf(s, e);
  const people = things.filter((e) => e.kind === "player" && !seated(e));
  const npcs = things.filter((e) => e.kind === "npc" && !isRide(e) && !seated(e));
  const items = things.filter((e) => e.kind === "item" && !isStructure(e) && !isRide(e));
  if (lit) for (const l of structureLines(s, me)) lines.push(around("desc", l));
  const npcLines = new Map<string, { kind: Tag; n: number; doing?: string; talk?: string }>();
  for (const n of npcs) {
    const label = npcLabel(s, n, me, now);
    const prev = npcLines.get(label);
    const talks = wouldTalk(n, me, now);
    // Several alike share a line, so a click has to ask which.
    if (prev) { prev.n++; if (talks || prev.talk !== undefined) prev.talk = ""; }
    else npcLines.set(label, { kind: disposition(n, me), n: 1, talk: talks ? n.id : undefined, doing: lit ? pastime(s, n, now) : undefined });
  }
  for (const [label, { kind, n, doing, talk }] of npcLines) lines.push(`${person(kind, label, talk)} ${n > 1 ? `is here (x${n})` : `is here${doing ? `, ${doing}` : ""}`}.`);
  for (const p of people) lines.push(`${mk("player", p.name)} is here${describeEntityState(s, p, now)}.`);
  if (pitch) lines.push(...unseen(s, me, things));
  if (!pitch) lines.push(...rideLines(s, me));
  if (items.length) {
    lines.push(`On the ground: ${stackLabels(items.map((i) => itemLabel(i) + (i.container?.closed ? " (closed)" : ""))).map((l) => mk("item", l)).join(", ")}.`);
  }
  const props = lit ? setOut(s) : [];
  if (props.length) lines.push(`Also here: ${props.map((x) => mk("thing", x)).join(", ")}.`);
  if (lit && !shiftOf(me)) lines.push(...workNotices(a));
  if (lit && s.timber.cuts) lines.push("Somebody's cut partway through a small dead tree. It wouldn't take much to finish.");
  else if (lit && timberLeft(s)) lines.push(prosePick(`${a.id}:timber`, ["A few of the smaller trees are dead. An axe would bring one down.", "There are dead trees in among the live ones, thin enough to take an axe to.", "One or two small trees here are dead, and would do for timber if you had an axe."]));
  else if (lit && s.timber.felled) lines.push("The dead trees have all been cut. There are only the stumps.");
  if (a.safe) lines.push(mk("safe", "(Safe ground.)"));
  return lines.join("\n");
}

/** The light, the weather and the ground out here, as this player reads them. Walking, only what isn't as they last read it. */
function skyLines(s: AreaState, me: Entity, now: number, arriving = false): { light?: string; weather?: string; ground?: string } {
  if (!s.area.outdoor) return {};
  const cycle = dayCycle(now, wildHere(s.area, s.zones), s.area.id), light = cycle.text, ground = [groundLine(s), tideLine(s)].filter(Boolean).join(" ") || undefined;
  // How the light is put changes from place to place; only a new part of the day is news.
  const sky: Record<string, string> = { light: cycle.part, ...(s.weather ? { weather: s.weather.condition } : {}), ...(ground ? { ground } : {}) };
  const read = arriving ? (me.attrs?.skyRead as Record<string, string> | undefined) : undefined;
  const fresh = (what: string) => sky[what] !== undefined && read?.[what] !== sky[what];
  (me.attrs ??= {}).skyRead = sky;
  return { light: fresh("light") ? light : undefined, weather: fresh("weather") ? weatherLine(s) : undefined, ground: fresh("ground") ? ground : undefined };
}

function exitsLine(s: AreaState, me: Entity): string {
  const exits = knownExits(s, me).map((x) => {
    const where = s.neighbourNames[x.to];
    const notes = exitNotes(s, me, x);
    return `${mk("dir", x.dir)}${where ? ` (${where})` : ""}${notes.length ? ` [${notes}]` : ""}${(x.forks ?? []).map((f) => `, ${mk("dir", `${x.dir} to ${f.name}`)} [${roadNote(s, me, forkExit(x, f))}, for ${f.sign}]`).join("")}`;
  });
  return `${mk("exits", "Exits:")} ${exits.length ? exits.join(", ") : "none"}`;
}

/**
 * Walking in: the conditions, the ways on, and who's here in a line. What the place looks like is a
 * sentence the first time and `look` after that. Whatever could hurt them is told in full, every time.
 */
function describeArrival(s: AreaState, me: Entity, now: number): string {
  const a = s.area, lit = lightHere(s, now), pitch = !lit && pitchDark(s, now), first = me.attrs?.newHere === a.id;
  const lines = [mk("title", a.name)];
  if (!lit) lines.push(mk("desc", pitch ? "It's dark in here, and you can't see your own hands." : "It's too dark to make out much."));
  else if (first) {
    lines.push(mk("desc", firstSentence(asItReads(s, now))));
    // Something here can be worked on. After this they know about it.
    for (const sc of a.scenery ?? []) {
      const note = sc.states?.find((st) => holds(s, me, st.when))?.note;
      if (note) lines.push(mk("desc", note));
    }
  }
  const burning = fireNote(s, now);
  if (burning?.startsWith("⟦")) lines.push(burning);
  for (const note of traceNotes(s, now)) if (note.startsWith("Smoke is coming")) lines.push(mk("desc", note));
  const sky = skyLines(s, me, now, true), flood = floodLine(s);
  if (sky.light && lit) lines.push(sky.light);
  if (sky.weather) lines.push(mk("weather", sky.weather));
  if (sky.ground ?? flood) lines.push(mk("weather", (sky.ground ?? flood)!));
  if (!sky.light && !sky.weather && !sky.ground) for (const l of sceneLines(s, me, now, true)) lines.push(mk("desc", l));
  if (!a.journeyStop) lines.push(exitsLine(s, me));

  const things = pitch ? apparent(s, me) : visible(s, me);
  const seated = (e: Entity) => !pitch && !!rideOf(s, e);
  const threats = new Map<string, { n: number; talk?: string }>(), others: Present[] = [];
  for (const e of things) {
    if (e.kind === "item" || isRide(e) || seated(e)) continue;
    const kind = e.kind === "player" ? "player" : disposition(e, me);
    if (kind === "hostile") {
      const l = npcLabel(s, e, me, now), was = threats.get(l), talks = wouldTalk(e, me, now);
      threats.set(l, was ? { n: was.n + 1, talk: talks || was.talk !== undefined ? "" : undefined } : { n: 1, talk: talks ? e.id : undefined });
    } else others.push({ e, kind, state: describeEntityState(s, e, now, true), talks: wouldTalk(e, me, now) });
  }
  for (const [label, { n, talk }] of threats) lines.push(`${person("hostile", label, talk)} is here${n > 1 ? ` (x${n})` : ""}.`);
  const who = whoIsHere(s, me, others, now);
  if (who) lines.push(who);
  if (pitch) lines.push(...unseen(s, me, things));

  const rides = pitch ? [] : ridesHere(s), idle = rides.filter((r) => !ridersOf(s, r).length);
  if (rides.length > idle.length) lines.push(...rideLines(s, me, rides.filter((r) => !idle.includes(r))));
  const standing = lit ? structuresHere(s).filter((e) => !cacheHiddenFrom(s, me, e)).map((e) => {
    const caught = e.template === "snare" ? s.contents(e.id)[0] : undefined;
    return caught ? `${e.name} with ${caught.name} in it` : e.name;
  }) : [];
  const about = [...(lit ? setOut(s) : []), ...stackLabels([...idle.map((r) => r.name), ...standing])];
  if (about.length) lines.push(`Also here: ${aFew(about, (x) => x.replace(/^(.+?)( with .+)?$/, (_, what: string, caught = "") => mk("thing", what) + caught))}.`);
  const items = things.filter((e) => e.kind === "item" && !isStructure(e) && !isRide(e));
  if (items.length) lines.push(`On the ground: ${aFew(stackLabels(items.map(itemLabel)), (x) => mk("item", x))}.`);
  if (lit && s.timber.cuts) lines.push("Somebody's cut partway through a small dead tree. It wouldn't take much to finish.");
  else if (lit && timberLeft(s)) lines.push(prosePick(`${a.id}:timber`, ["A few of the smaller trees are dead. An axe would bring one down.", "There are dead trees in among the live ones, thin enough to take an axe to.", "One or two small trees here are dead, and would do for timber if you had an axe."]));
  else if (lit && s.timber.felled) lines.push("The dead trees have all been cut. There are only the stumps.");
  if (a.safe) lines.push(mk("safe", "(Safe ground.)"));
  return lines.join("\n");
}

/** "Sledge, a burly raider (wounded)" */
function npcLabel(s: AreaState, n: Entity, me: Entity, now: number): string {
  const name = nameFor(n, me);
  return `${capitalize(name)}${/^[A-Z][^,]*, /.test(name) ? "," : ""}${describeEntityState(s, n, now)}`;
}

/** Whoever else is breathing in here, in the pitch dark. */
function unseen(s: AreaState, me: Entity, known: Entity[]): string[] {
  const others = visible(s, me).filter((e) => e.kind !== "item" && isAlive(e) && !known.includes(e));
  if (!others.length) return [];
  return [others.some((e) => e.kind === "player" || isPerson(e)) ? "Somebody is in here with you. You can hear them breathing." : "Something is moving about in here."];
}

/** Someone who's had enough of you. One who turned on you unprovoked can still be talked down. */
function wontTalk(n: Entity, me: Entity, now: number): boolean {
  const unprovoked = n.npc?.temper === "aggressive" && relationship(n, me)?.lastAttackedAt === undefined;
  return refusingGifts(n, me, now) && !unprovoked;
}

/** Would 'talk' get an answer? Their name is a way to start when they're listed. */
function wouldTalk(n: Entity, me: Entity, now: number): boolean {
  return n.kind === "npc" && isPerson(n) && isAwake(n, now) && isAlive(n) && !hiding(n) && !wontTalk(n, me, now);
}

/** How an NPC reads to this player: hostile (red), friendly (green) or neutral. */
function disposition(n: Entity, me: Entity): Tag {
  if (!isAlive(n)) return "npc";
  const attitude = attitudeOf(n, me);
  if (attitude === "hostile") return n.conditions?.bound ? "npc" : "hostile";
  if (attitude === "friendly") return "friendly";
  return "npc";
}

export function itemLabel(i: Entity): string {
  const q = i.item?.qty;
  const mods = modsOf(i).filter((m) => m.slot !== "color").length;
  return `${q !== undefined && q !== 1 ? `${q} ` : ""}${displayItem(i)}${mods ? ` (${mods} ${mods === 1 ? "mod" : "mods"})` : ""}`;
}

export function weatherLine(s: AreaState): string {
  const w = s.weather;
  if (!w) return "";
  const feels = w.feelsLikeC !== undefined && Math.abs(w.feelsLikeC - w.tempC) >= 3 ? `, feels like ${tempText(w.feelsLikeC)}` : "";
  const bearing = w.windDirectionDeg !== undefined && w.windKph >= 3 ? ` from ${windBearing(w.windDirectionDeg)}` : "";
  const gusts = w.gustKph !== undefined && w.gustKph >= w.windKph + 10 ? `, gusting ${Math.round(w.gustKph * 0.621)} mph` : "";
  const visibility = w.visibilityM !== undefined && w.visibilityM < 1000 ? `, visibility about ${Math.max(10, Math.round(w.visibilityM / 10) * 10)} m` : "";
  return `${weatherProse(s)}. (${tempText(w.tempC)}${feels}, wind ${Math.round(w.windKph * 0.621)} mph${bearing}${gusts}${visibility})`;
}

/** "28°F (-2°C)" */
export function tempText(c: number): string {
  return `${Math.round(c * 1.8 + 32)}°F (${Math.round(c)}°C)`;
}

/** A party id ("ana-s-party") as people say it ("Ana's party"). */
function partyLabel(id: string): string {
  return capitalize(id.replace(/-s-/g, "'s ").replace(/-/g, " "));
}

/** Something hostile is actually attacking this player (prey you're chasing doesn't count). */
export function inFight(s: AreaState, me: Entity, now: number): boolean {
  return s.here().some((e) => e.player?.online && isAwake(e, now) && !e.conditions?.bound && duelling(s, e, me, now) || e.npc && e.attrs?.target === me.id && isAwake(e, now) && !e.conditions?.bound &&
    isAlive(e) && e.npc.temper !== "passive" && e.npc.role !== "prey" && e.npc.role !== "livestock");
}

export function canAct(s: AreaState, me: Entity, now: number): string | undefined {
  if (!isAwake(me, now)) return downedHelp(s, me, now);
  if (me.conditions?.bound) return "You're tied up!";
  return undefined;
}

// ---------- Movement ----------

/** Exits this player knows about: hidden ones only once found. */
export function knownExits(s: AreaState, me: Entity): Exit[] {
  const found = (me.attrs?.foundExits as string[] | undefined) ?? [];
  const byLand = s.area.exits.filter((x) => !x.hidden || found.includes(`${s.area.id}:${x.dir}`));
  // From a boat it's the water that has ways out; what the bank offers is what's left of the compass.
  const byWater = boatWays(s, me);
  return byWater.length ? [...byWater, ...byLand.filter((x) => !byWater.some((w) => w.dir === x.dir || w.to === x.to))] : byLand;
}

/** Exits shown as "north (The Old Bridge)". */
function exitList(s: AreaState, me?: Entity): string {
  return (me ? knownExits(s, me) : s.area.exits.filter((x) => !x.hidden))
    .map((x) => `${mk("dir", x.dir)}${s.neighbourNames[x.to] ? ` (${s.neighbourNames[x.to]})` : ""}`).join(", ") || "none";
}

/** The ways out as buttons that do something particular that way: "sneak north", "drag crate north". */
function waysTo(s: AreaState, me: Entity, command: string): string {
  return knownExits(s, me).map((x) => mk("dir", `${command} ${x.dir}`)).join(" ") || "There's no way out of here.";
}

/** How far a long road is: "7h on foot". */
function roadNote(s: AreaState, me: Entity, x: Exit): string {
  const riding = rideHours(s, me, x);
  return !x.overland ? "" : riding ? `${shortHours(riding.hours)} by ${riding.noun}` : `${x.overland.hours < 0.95 ? x.overland.hours : Math.round(x.overland.hours * 2) / 2}h ${x.kind === "boat" ? "by boat" : "on foot"}`;
}

/** What the player should know about a way out before taking it. */
function exitNotes(s: AreaState, me: Entity, x: Exit): string {
  const long = x.overland && longWay(s, me, x);
  return [
    tideShut(s, x) ? "tide covers crossing" : x.tide ? "low-tide crossing" : floodShut(s, x) ? "flooded" : x.opensWhen && !exitOpen(s, x, me) ? "shut" : flooded(s, x) ? "under water" : "",
    x.needsPeople ? `needs ${x.needsPeople} people` : "",
    x.requires ? `needs ${isCapability(x.requires) ? CAPABILITIES[x.requires].label : TEMPLATES[x.requires]?.name ?? x.requires}` : "",
    x.fare ? `fare ${x.fare.qty} ${x.fare.template}` : "",
    roadNote(s, me, x),
    long ? `recovery stops · about ${realTravelTime(wayMs(s, me, x, "go") + long.extraMs)} real time` : "",
    guardAt(s, me, x, s.now) ? "guarded" : "",
    blockedExits(s, me, s.now)[x.dir] ? "blocked" : "",
    x.kind === "climb" ? "climb" : x.kind === "boat" && !x.overland && !x.afloat ? "ferry" : "",
    barrierOn(s, x) ? (barrierOn(s, x)!.b.door ? (mayPass(s, me, barrierOn(s, x)!.b) ? "door" : "locked door") : mayPass(s, me, barrierOn(s, x)!.b) ? "your barricade" : "barricaded") : "",
  ].filter(Boolean).join(", ");
}

/** The ways out of here, for the client's direction buttons. */
export interface ExitView { dir: Direction; to?: string; note?: string; back?: true;
  /** The next step to where they're navigating, and the way after whoever they follow (guide.ts). */
  next?: Omit<WayMark, "dir">; lead?: Omit<WayMark, "dir">;
  /** Junctions along it where they can turn off, and what to send to go only that far. */
  forks?: { name: string; sign: string; cmd: string; note: string; next?: Omit<WayMark, "dir">; lead?: Omit<WayMark, "dir"> }[];
  /** An enemy standing in it. */
  held?: { by: string; odds: number } }
export function exitsView(s: AreaState, me: Entity): ExitView[] {
  const back = wayBack(s, me);
  // The way to somewhere is worked out over land.
  const marks = boatWays(s, me).length ? {} : wayMarks(s, me);
  const mark = (key: "next" | "lead", dir: Direction, at?: string) => {
    const { dir: way, fork, ...about } = marks[key] ?? {};
    return way === dir && fork === at ? { [key]: about } : {};
  };
  const held = blockedExits(s, me, s.now);
  return knownExits(s, me).map((x) => ({ ...(held[x.dir] ? { held: { ...held[x.dir]!, by: plainly(held[x.dir]!.by) } } : {}), dir: x.dir, to: s.neighbourNames[x.to], note: exitNotes(s, me, x) || undefined, ...(x === back || back?.fork && x.dir === back.dir ? { back: true as const } : {}), ...mark("next", x.dir), ...mark("lead", x.dir),
    ...(x.forks ? { forks: x.forks.map((f) => ({ name: f.name, sign: f.sign, cmd: `${x.dir} to ${f.name}`, note: roadNote(s, me, forkExit(x, f)), ...mark("next", x.dir, f.to), ...mark("lead", x.dir, f.to) })) } : {}) }));
}

/** The exit that leads where you just were, if one does: ways don't always run straight, and some only run one way. */
function wayBack(s: AreaState, me: Entity): Exit | undefined {
  const from = me.attrs?.cameFrom, dir = me.attrs?.backDir;
  const ways = knownExits(s, me).flatMap((x) => viaFork(x, String(from)) ?? x).filter((x) => (from ? x.to === from : x.dir === dir));
  return ways.find((x) => x.dir === dir) ?? ways[0];
}

const EXIT_VERB: Record<NonNullable<Exit["kind"]>, [string, string]> = {
  road: ["set off", "sets off"], trail: ["follow the trail", "follows the trail"], door: ["go through the door", "goes through the door"],
  gate: ["go through the gate", "goes through the gate"], climb: ["climb", "climbs"], boat: ["take the ferry", "takes the ferry"],
  overland: ["set off on the long road", "sets off on the long road"],
};

/** "You climb up, by the hatch.", but not "You go through the door out, out to the runways." */
function wayLine(x: Exit): string {
  const leads = !!x.desc && (x.desc.startsWith(`${x.dir} `) || /^(?:north|south|east|west|out|in|up|down)(?:east|west)? /.test(x.desc));
  return `You ${EXIT_VERB[x.kind!][0]} ${leads ? "" : x.dir}${x.desc ? `${leads ? "" : ", "}${x.desc}` : ""}.`;
}

/**
 * Which exit a movement command means. Understands directions, the names of where exits lead
 * ("go to River Landing", "enter Barge Hall"), and context words: leave/exit/outside → out (or the
 * only exit), enter/inside → in, climb → up (or down), back → the way you came.
 */
export function resolveExit(s: AreaState, me: Entity, args: string, verb: string): Exit | string {
  const exits = knownExits(s, me);
  const q = args.trim().toLowerCase().replace(/^(to|towards?|into|through|the|back to)\s+/g, "").replace(/^the\s+/, "").trim();
  const byDir = (d: Direction | undefined) => (d ? exits.find((x) => x.dir === d) : undefined);
  const named = (text: string) => {
    if (!text) return undefined;
    const words = text.split(/\s+/);
    return exits.find((x) => {
      const n = (s.neighbourNames[x.to] ?? x.to.replace(/_/g, " ")).toLowerCase();
      return n === text || words.every((w) => n.includes(w) || fuzzyWord(w, n.split(/\W+/)));
    });
  };
  if (q) {
    if (["outside", "out", "away"].includes(q)) return byDir("out") ?? (exits.length === 1 ? exits[0]! : `There's no way out from here; try ${exitList(s, me)}.`);
    if (["inside", "in"].includes(q)) return byDir("in") ?? `There's no way in here. Exits: ${exitList(s, me)}.`;
    if (q === "back") return wayBack(s, me) ?? "You're not sure which way is back.";
    // "south to Harrisburg Turning": as far as a fork in that road, or wherever it goes.
    const toward = /^(\S+)\s+(?:to|as far as|for)\s+(.+)$/.exec(q), road = toward ? byDir(DIRS[toward[1]!]) : undefined;
    if (road) {
      const f = findFork(road, toward![2]!), end = (s.neighbourNames[road.to] ?? "").toLowerCase();
      return f ? forkExit(road, f) : toward![2]!.split(/\s+/).every((w) => end.includes(w)) ? road : `The way ${road.dir} doesn't go to "${toward![2]}".`;
    }
    const d = byDir(DIRS[q]);
    if (d) return d;
    if (DIRS[q]) return `You can't go ${DIRS[q]} from here. Exits: ${exitList(s, me)}.`;
    const fork = exits.flatMap((x) => { const f = findFork(x, q); return f ? [forkExit(x, f)] : []; })[0];
    return named(q) ?? fork ?? (verb === "climb" && !q.includes(" ") ? `There's no ${q} here to climb.` : `You don't see a way to "${q}". Exits: ${exitList(s, me)}.`);
  }
  switch (verb) {
    case "leave": case "exit": case "outside":
      return byDir("out") ?? (exits.length === 1 ? exits[0]! : `Leave which way? Exits: ${exitList(s, me)}.`);
    case "enter": case "inside":
      return byDir("in") ?? `There's nothing to go into here. Exits: ${exitList(s, me)}.`;
    case "climb": case "ascend":
      return byDir("up") ?? (verb === "climb" ? byDir("down") : undefined) ?? "There's nothing to climb here.";
    case "descend":
      return byDir("down") ?? "There's no way down here.";
    case "back": case "return":
      return wayBack(s, me) ?? "You're not sure which way is back.";
  }
  return `Go where? Exits: ${exitList(s, me)}.`;
}

const move: Handler = (s, me, args, ctx, verb) => {
  if (verb === "rush" && !ctx.completedTrip) {
    const strain = strenuousNeedProblem(s, me); if (strain) return say(strain, me);
  }
  const already = ownTrip(s, me);
  if (already?.goal.kind === "way" && already.until > ctx.realNow && (DIRS[args] ?? args) === already.goal.dir && verb === already.goal.verb) {
    if (already.goal.fork) {
      const out = passFork(s, me, ctx.realNow);
      // Too tired to: they keep going as they were.
      if (me.attrs?.trip === already) me.attrs!.trip = { ...already };
      return out;
    }
    startTrip(s, me, already.goal, already.total, ctx.realNow);
    return new Out();
  }
  if (!travelPaid(me, ctx) && needsUrination(me, ctx.now)) return say(URINATION_REMINDER, me);
  const tactical = TACTICS.intercept(verb, s, me, args, ctx);
  if (tactical) return tactical;
  const { now } = ctx;
  // Once you're sneaking, any ordinary way of going is a quiet one. In a fight there's no time for that.
  const quietly = verb === "sneak" || (sneaking(me) && verb !== "rush" && !inFight(s, me, now));
  if (verb === "sneak" && inFight(s, me, now)) return say("They are watching you too closely to sneak away. Hide successfully first, or flee.", me);
  if (verb === "sneak" && !sneaking(me) && !stealthReady(s, me, now)) return say("Give yourself a moment before trying to sneak again.", me);
  const found = resolveExit(s, me, args, verb);
  if (typeof found === "string") {
    if (!args.trim() && verb === "go") return ask(me, "go", found);
    return say(found, me);
  }
  const exit = found;
  const dir = exit.dir;
  const down = blockedBy(me, "move", now);
  if (down) return say(`You can't go anywhere while ${down.name}. ${down.endedBy?.length ? `('${down.endedBy[0]}' first)` : ""}`.trim(), me);
  if (!exitOpen(s, exit, me)) return closedExit(s, me, exit);
  const bar = barrierOn(s, exit);
  if (bar && !mayPass(s, me, bar.b)) {
    if (inFight(s, me, now)) return say(`${bar.b.door ? "A locked door" : "A barricade"} blocks the way ${dir}. No time to break it down now!`, me);
    return bash(s, me, exit, bar, now);
  }
  const going = setOffWith(s, me, exit, quietly);
  if (going.no) return say(going.no, me);
  if (me.attrs?.searching) {
    delete me.attrs.searching;
    s.touch(me);
  }
  if (exit.requires) {
    // Any carried item with the capability will do (a rope or a knotted sheet to climb).
    const tool = toolsFor(s, me, exit.requires)[0];
    if (!tool) return say(needText(s, me, exit.requires, `get through ${exit.desc ?? `the way ${dir}`}`), me);
  }
  const fareDue = exit.fare && !(exit.fare.waivedBy && hasFlag(me, exit.fare.waivedBy)) ? exit.fare : undefined;
  // A fare in money can be paid in any money taken here, at local rates.
  const fareMoney = fareDue ? currencyOfTemplate(fareDue.template) : undefined;
  const farePay = fareDue && fareMoney ? choosePayment(s, me, fareDue.qty * fareMoney.rate, now) : undefined;
  if (farePay && "error" in farePay) return say(`The fare: ${farePay.error}`, me);
  if (fareDue && !fareMoney && s.countOf(me.id, fareDue.template) < fareDue.qty) {
    return say(`The fare is ${fareDue.qty} ${TEMPLATES[fareDue.template]?.name ?? fareDue.template}, and you don't have it.`, me);
  }
  const recovering = !!exit.overland && recoveryCompleted(s, me, wayEnergy(s, me, exit), ctx);
  const proposed = exit.overland && !travelPaid(me, ctx) ? longWay(s, me, exit) : undefined;
  const long = proposed && Object.entries(proposed.recoveries).some(([id, r]) => (!ctx.completedTrip || id === me.id) && !recoveryCompleted(s, s.get(id)!, r.cost, ctx)) ? proposed : undefined;
  if ((long || recovering || exit.overland && ctx.completedTrip?.longTravel) && inFight(s, me, now)) return say("You can't take recovery stops in the middle of a fight. Get clear before setting off on that long road.", me);
  const tired = travelPaid(me, ctx) || going.ride && going.ride.attrs?.ride !== "canoe" && going.ride.attrs?.ride !== "rowboat" ? undefined : travelBlock(s, me, !!exit.overland);
  if (tired) return say(tired, me);
  const extra = verb === "haul" ? s.config.energy.perMove + (s.area.outdoor ? s.config.energy.outdoorExtra : 0) : quietly ? s.config.stealth.sneakEnergy : verb === "rush" ? s.config.stealth.rushEnergy : 0;
  const moveCost = stepEnergy(s, me, exit) + roadHours(s, me, exit) * s.config.overland.energyPerHour;
  if (!travelPaid(me, ctx) && extra && (me.needs?.energy ?? 100) < extra + moveCost + s.config.energy.minToMove) return say(quietly && verb !== "sneak" ? "You're too tired to go on sneaking. Rest, or stop sneaking." : `You need more energy to ${verb} that way.`, me);
  // Anyone who'd be turned back finds out now, not at the end of a walk.
  // Somebody standing in the way is dealt with here, before a step of it is taken. Getting by unseen is another matter: they only stop who they see.
  const shoved = ctx.trips === "end" || going.ride ? undefined : pushPast(s, me, exit, now, knownExits(s, me), wayBack(s, me), verb === "rush");
  if (shoved) {
    const wait = queueNext(s, me, ctx.realNow, `${verb} ${dir}`, `make for the way ${dir}`);
    if (wait) return wait;
    (me.attrs ??= {}).lastAttackAt = ctx.realNow;
    reveal(s, me);
    if (shoved.failed) return heldUp(s, me, shoved.by, dir, ctx);
  }
  const turnedBack = !!shoved || !!(exit.guarded && guardAt(s, me, exit, now)) || !!exit.needsPeople && s.groupmatesHere(me).length + 1 < exit.needsPeople;
  const ms = (ctx.trips === "start" || long) && !turnedBack && (!inFight(s, me, now) || travelLoad(s, me) > 1) ? wayMs(s, me, exit, quietly && verb !== "haul" ? "sneak" : verb) + (long?.extraMs ?? 0) : 0;
  if (ms) {
    const people = [...new Set([me, ...followersOf(s, me), ...(going.ride ? ridersOf(s, going.ride) : [])])]
      .filter(p => p.player?.online && isAwake(p, now) && !p.conditions?.bound);
    const progress: NonNullable<Trip["progress"]> = { long: !!exit.overland, fraction: 0, people: Object.fromEntries(people.map(p => {
      const h = exit.kind === "boat" && !carrying(s, p, exit) ? exit.overland?.hours ?? 0 : roadHours(s, p, exit);
      return [p.id, { energy: long?.recoveries[p.id] ? (p.needs?.energy ?? 100) - long.arrivalEnergy : wayEnergy(s, p, exit) + (p === me ? extra : 0),
        hunger: s.config.overland.hungerPerHour * h, thirst: s.config.overland.thirstPerHour * h }];
    })) };
    const work: NonNullable<Trip["work"]> = {};
    for (const p of people) {
      const ride = carrying(s, p, exit);
      if (ride && !quietly) work[p.id] = ridingWork(s, ride, p, ride === going.ride ? me.id : String(ride.attrs?.driver ?? p.id));
      else if (exit.kind === "boat" && !exit.afloat) work[p.id] = "riding";
    }
    const { fresh } = startTrip(s, me, { kind: "way", dir, verb, ...(exit.fork ? { fork: exit.to } : {}) }, ms, ctx.realNow, { destination: exit.to, progress, work, ...(long ? { longTravel: long } : {}) });
    if (fresh && long) return say(`${wayLine(exit)} ${longTravelNotice(long, ms)}`, me);
    return fresh && startsRoad(exit) ? say(wayLine(exit), me) : new Out();
  }
  if (exit.guarded) {
    // Going quietly is one way past people who'd turn you back.
    const quiet = new Out();
    if (quietly) { beginConcealment(s, me, "sneaking", now); checkObservers(s, me, now, quiet); }
    const guard = guardAt(s, me, exit, now);
    if (guard) {
      reveal(s, me);
      return quiet.to(me.id, exit.guarded.refusal.replace(/\{guard\}/g, (_, at: number, all: string) => (/(^|[.!?]"? )$/.test(all.slice(0, at)) ? capitalize(guard.name) : guard.name)));
    }
  }
  const out = new Out();
  if (shoved) out.to(me.id, `You get past ${shoved.by.name}.`).room(`${me.name} gets past ${shoved.by.name}.`, me.id);
  if (exit.needsPeople) {
    const helpers = s.groupmatesHere(me);
    if (helpers.length + 1 < exit.needsPeople) {
      return say(`The way ${dir} is blocked. It needs ${exit.needsPeople} people in your group working together.`, me);
    }
    out.room(`${me.name} and ${helpers.map((h) => h.name).join(" and ")} heave the way ${dir} open.`);
  }
  cancelCompression(s, me, out, now);
  if (extra && !travelPaid(me, ctx)) spendEnergy(s, me, extra, out);
  if (quietly && sneaking(me)) {
    // Whoever has noticed already sees them go; whoever is where they're going looks when they get there (arrive).
  } else if (quietly) {
    beginConcealment(s, me, "sneaking", now);
    checkObservers(s, me, now, out);
    out.to(me.id, `You sneak ${dir}, moving carefully.`);
  } else {
    reveal(s, me);
    if (verb === "rush") { addStatus(s, me, "exposed", now, out); out.to(me.id, `You rush ${dir}, making no attempt to stay quiet.`); }
  }
  if (!going.ride) leaveBehind(s, me, now, out);
  // Followers use their own visibility, not the leader's stealth result.
  const followers = followersOf(s, me).filter((p) => isAwake(p, now) && !p.conditions?.bound && (p.kind !== "player" || p.player?.online || travelPaid(p, ctx)));
  const { rides, behind } = convoy(s, me, going.ride, exit, followers, out);
  const party = [...new Set([me, ...followers, ...rides.flatMap((r) => ridersOf(s, r))])].filter((p) => !behind.has(p.id) && (p.kind === "player" || !p.attrs?.riding));
  // What they're riding goes first, so it's there to be sitting in when they arrive.
  for (const r of rides) rollOut(s, r, exit, now, out);
  for (const p of party) {
    if (rides.includes(rideOf(s, p)!)) {
      rideAlong(s, p, exit, now, out, p === me && quietly, ctx);
      continue;
    }
    if (p !== me && p.kind === "npc") {
      // An animal at your heel.
      out.room(`${capitalize(p.name)} follows ${me.name} ${dir}.`, ...party.map((x) => x.id));
      out.transfers.push({ entity: p.id, to: exit.to, dir });
      continue;
    }
    const recovered = recoveryCompleted(s, p, wayEnergy(s, p, exit), ctx);
    if (p !== me && (blockedBy(p, "move", now) || !travelPaid(p, ctx) && (travelBlock(s, p, recovered) || exit.overland && !recovered && (p.needs?.energy ?? 100) < wayEnergy(s, p, exit) + s.config.energy.minToMove))) {
      out.to(p.id, `You can't keep up with ${me.name} right now.`);
      continue;
    }
    if (p !== me && exit.fare && !(exit.fare.waivedBy && hasFlag(p, exit.fare.waivedBy))) {
      out.to(p.id, `${me.name} boards, but you'd need your own fare. You stay behind.`);
      continue;
    }
    if (p !== me) {
      cancelCompression(s, p, out, now);
      // Somebody sneaking along behind goes on sneaking, if they can keep it up.
      if (sneaking(p) && verb !== "rush" && (p.needs?.energy ?? 100) >= s.config.stealth.sneakEnergy + s.config.energy.minToMove) { if (!travelPaid(p, ctx)) spendEnergy(s, p, s.config.stealth.sneakEnergy, out); }
      else reveal(s, p);
      leaveBehind(s, p, now, out);
    }
    // A long road starts with setting out, and then how long it took. (With a fare, paying comes first.)
    const setsOut = startsRoad(exit) && p === me;
    if (setsOut && ctx.trips !== "end") out.to(me.id, wayLine(exit));
    if (!travelPaid(p, ctx)) spendEnergy(s, p, stepEnergy(s, p, exit), out);
    if (flooded(s, exit)) {
      out.to(p.id, `There's no other way back, so you go through it: chest-deep, holding on to anything that's holding on. ${capitalize(exit.water!.name)} lets go of you on the far side.`);
      if (p.statuses?.warm) delete p.statuses.warm;
    }
    if (exit.overland && p.needs) {
      const o = s.config.overland;
      // Afloat, the boat does the work: a third of the tiredness of walking it.
      const afloat = exit.kind === "boat";
      const h = afloat ? exit.overland.hours : roadHours(s, p, exit);
      const tired = Math.round(o.energyPerHour * h / (afloat ? 3 : 1));
      if (!travelPaid(p, ctx)) {
        p.needs.hunger = Math.min(100, p.needs.hunger + o.hungerPerHour * h);
        p.needs.thirst = Math.min(100, p.needs.thirst + o.thirstPerHour * h);
      }
      const how = afloat ? `The trip takes about ${hoursText(h)}.` : `You ${ridesTo(s, p, exit) ? "ride" : "walk"} for about ${hoursText(h)}.`;
      out.to(p.id, mk("sys", `${how} (Energy -${tired}, and you're hungrier and thirstier.)`));
      if (!travelPaid(p, ctx)) spendEnergy(s, p, tired, out);
    }
    arriveTired(s, p, wayEnergy(s, p, exit), ctx, out);
    if (farePay && !("error" in farePay) && p === me) {
      pay(s, me, farePay);
      out.to(me.id, `You pay the fare: ${paidText(farePay.parts)}.`);
    } else if (fareDue && p === me) {
      s.consume(me.id, fareDue.template, fareDue.qty);
      out.to(me.id, `You pay the fare: ${fareDue.qty} ${TEMPLATES[fareDue.template]?.name ?? fareDue.template}.`);
    } else if (exit.fare && p === me) {
      out.to(me.id, exit.kind === "boat" ? exit.overland ? "You're waved aboard for free." : "The ferryman waves you aboard for free." : "You're waved through for free.");
    }
    if (p !== me) out.to(p.id, `You follow ${me.name} ${dir}.`);
    const load = verb === "haul" && p === me ? s.get(me.attrs?.hauling as string | undefined) : undefined;
    out.room(load ? `${p.name} drags ${load.name} away ${dir}.` : exit.kind ? `${p.name} ${EXIT_VERB[exit.kind][1]} ${dir}.` : `${p.name} ${ridesTo(s, p, exit) ? "rides off" : "leaves"} ${dir}.`, ...(load ? [load.id] : []), ...party.map((x) => x.id), ...s.onlinePlayers().filter((x) => !canSee(s, x, p, now)).map((x) => x.id));
    if (exit.kind && p === me && !setsOut) out.to(me.id, wayLine(exit));
    bikeStep(s, p, exit, now, out);
    if (exit.hidden && p.kind === "player") learnWayBack(s, p, exit);
    out.transfers.push({ entity: p.id, to: exit.to, dir });
    out.event({ type: "leave", at: now, actor: p.id, text: `${p.name} left ${dir}`, data: { to: exit.to } });
    practice(s, p, "athletics", now, out);
  }
  return out;
};

/** Who's standing in which of the ways out of here, and the chance of getting past them (squads.ts). */
export function blockedExits(s: AreaState, me: Entity, now: number): ReturnType<typeof blockedWays> {
  return blockedWays(s, me, now, knownExits(s, me), wayBack(s, me));
}

/** A way out with nobody standing in it: the way they came, if that's one. */
export function wayOutOf(s: AreaState, me: Entity): Direction | undefined {
  const held = blockedExits(s, me, s.now), back = wayBack(s, me);
  const clear = knownExits(s, me).filter((x) => !held[x.dir] && !x.needsPeople && !x.requires && !x.fare && exitOpen(s, x, me) && !floodShut(s, x) && !barrierOn(s, x));
  return (clear.find((x) => x === back) ?? clear[0])?.dir;
}

/** They got in the way, and it cost a moment. */
function heldUp(s: AreaState, me: Entity, by: Entity, dir: string, ctx: Ctx): Out {
  const out = say(mk("bad", `You make for the way ${dir}, but ${by.name} gets in front of you.`), me).room(`${me.name} makes for the way ${dir}, but ${by.name} gets in front of them.`, me.id);
  practice(s, me, "athletics", ctx.now, out, false);
  for (const n of s.here()) if (n.attrs?.target === me.id) out.merge(npcTurn(s, n, ctx.now, ctx.realNow));
  return out;
}

/** Somebody going this way in or on something: what it costs them, which isn't much. */
function rideAlong(s: AreaState, p: Entity, exit: Exit, now: number, out: Out, quietly = false, ctx?: Ctx): void {
  if (!quietly) reveal(s, p);
  let tired = stepEnergy(s, p, exit);
  if (exit.overland && p.needs) {
    const o = s.config.overland, h = roadHours(s, p, exit);
    const cost = o.energyPerHour * exit.overland.hours * pace(s, rideOf(s, p)!).effort;
    if (!travelPaid(p, ctx)) {
      p.needs.hunger = Math.min(100, p.needs.hunger + o.hungerPerHour * h);
      p.needs.thirst = Math.min(100, p.needs.thirst + o.thirstPerHour * h);
    }
    out.to(p.id, mk("sys", `It takes about ${hoursText(h)}.${Math.round(cost) ? ` (Energy -${Math.round(cost)}.)` : ""}`));
    tired += cost;
  }
  if (!travelPaid(p, ctx)) spendEnergy(s, p, tired, out);
  if (ctx) arriveTired(s, p, tired, ctx, out);
  if (exit.hidden) learnWayBack(s, p, exit);
  out.transfers.push({ entity: p.id, to: exit.to, dir: exit.dir });
  out.event({ type: "leave", at: now, actor: p.id, text: `${p.name} left ${exit.dir}`, data: { to: exit.to } });
}

/** What one step costs, on foot or by bike. */
export function stepEnergy(s: AreaState, p: Entity, x: Exit): number {
  const ride = carrying(s, p, x);
  if (ride) return (s.config.energy.perMove + s.config.energy.outdoorExtra) * pace(s, ride).effort;
  return (s.config.energy.perMove + (s.area.outdoor ? s.config.energy.outdoorExtra : 0)) * (ridesTo(s, p, x) ? BIKES.effort : 1) * footing(s) + (flooded(s, x) ? s.config.ground.fordEnergy : 0);
}
/** Hours on a long road, on foot or by bike. */
export function roadHours(s: AreaState, p: Entity, x: Exit): number {
  const ride = carrying(s, p, x);
  if (ride) return x.overland ? x.overland.hours * pace(s, ride).hours : 0;
  return (x.overland?.hours ?? 0) * (ridesTo(s, p, x) ? BIKES.hours : 1);
}

/** Match the actual energy bill, including boats and human-powered rides. */
export function wayEnergy(s: AreaState, p: Entity, x: Exit): number {
  if (!x.overland) return stepEnergy(s, p, x);
  const ride = carrying(s, p, x), o = s.config.overland;
  const road = ride ? o.energyPerHour * x.overland.hours * pace(s, ride).effort
    : Math.round(o.energyPerHour * (x.kind === "boat" ? x.overland.hours / 3 : roadHours(s, p, x)));
  return stepEnergy(s, p, x) + road;
}

function longWay(s: AreaState, me: Entity, x: Exit): LongTravel | undefined {
  const ride = rideOf(s, me), people = [...new Set([me, ...followersOf(s, me), ...(ride ? ridersOf(s, ride) : [])])];
  return planLongTravel(s.config, people.filter(p => p.player?.online && p.loc.area === s.area.id && isAwake(p, s.now) && !p.conditions?.bound)
    .map(p => ({ id: p.id, energy: p.needs?.energy ?? 100, cost: wayEnergy(s, p, x) })), travelLoad(s, me));
}

function recoveryCompleted(s: AreaState, p: Entity, cost: number, ctx: Ctx): boolean {
  const trip = ctx.completedTrip, saved = trip?.longTravel?.recoveries[p.id];
  return !!saved && trip!.area === s.area.id && trip!.until <= ctx.realNow && cost <= saved.cost + 0.01;
}

/** New trips pay their saved budget along the road; legacy saves still pay on arrival. */
function travelPaid(p: Entity, ctx?: Ctx): boolean {
  return !!ctx?.completedTrip?.progress?.people[p.id] && ctx.completedTrip.progress.fraction >= 1;
}

function arriveTired(s: AreaState, p: Entity, cost: number, ctx: Ctx, out: Out): void {
  if (!p.needs || !recoveryCompleted(s, p, cost, ctx)) return;
  if (!travelPaid(p, ctx)) p.needs.energy = ctx.completedTrip!.longTravel!.arrivalEnergy;
  s.touch(p);
  const energy = p.needs.energy ?? 100;
  out.to(p.id, energy <= ctx.completedTrip!.longTravel!.arrivalEnergy + 0.01
    ? `The recovery stops get you there, but you arrive exhausted (${Math.round(energy)} energy). Find somewhere to rest.`
    : `The recovery stops and your provisions get you there with ${Math.round(energy)} energy.`);
}

function longTravelNotice(plan: LongTravel, total: number): string {
  return `You'll take recovery stops along the way: about ${realTravelTime(total)} of real time. Anyone needing those stops will arrive exhausted (about ${plan.arrivalEnergy} energy). Bring food and water. You can 'stop' to cancel.`;
}

/** A long road that's told as it's begun. */
const startsRoad = (x: Exit): boolean => !!x.overland && !!x.kind && !x.fare;

/** A party travels at the pace of its slowest member, including load and unmet needs. */
function travelLoad(s: AreaState, me: Entity): number {
  const ride = rideOf(s, me);
  const party = [me, ...followersOf(s, me), ...(ride ? ridersOf(s, ride) : [])];
  return Math.max(1, ...party.filter(p => p === me || p.player?.online && isAwake(p, s.now) && !p.conditions?.bound)
    .map(p => burdenOf(s, p).moveMultiplier * needMoveMultiplier(s, p)));
}

/** Real ms this way takes them. Excess weight also makes short indoor moves take time. */
function wayMs(s: AreaState, p: Entity, x: Exit, verb: string): number {
  const cfg = s.config.trips, load = travelLoad(s, p);
  if (x.overland) return Math.round(roadMs(cfg, roadHours(s, p, x), verb) * load);
  if ((!s.area.outdoor || !lookupArea(x.to)?.outdoor) && load === 1) return 0;
  if (x.kind === "boat") return Math.round(cfg.crossingMs * load);
  const ride = carrying(s, p, x);
  return Math.round(stepMs(cfg, ride ? pace(s, ride).hours : ridesTo(s, p, x) ? BIKES.hours : 1, verb) * load);
}

/** What they're in or on, if it's going their way. */
function carrying(s: AreaState, p: Entity, x: Exit): Entity | undefined {
  return rideHours(s, p, { ...x, overland: x.overland ?? { hours: 0 } }) ? rideOf(s, p) : undefined;
}

const shortHours = (h: number) => (h < 0.95 ? `${Math.max(5, Math.round(h * 12) * 5)}min` : `${Math.round(h * 2) / 2}h`);
const hoursText = (h: number): string => h !== 0.5 && h < 0.95 ? `${Math.max(5, Math.round(h * 12) * 5)} minutes` : h !== Math.round(h * 2) / 2 ? hoursText(Math.round(h * 2) / 2) : h === 0.5 ? "half an hour" : h === 1 ? "an hour" : `${h} hours`;

/** Why this player can't walk on right now (needs a stop), or undefined. */
export function travelBlock(s: AreaState, p: Entity, recoveryStops = false): string | undefined {
  if (needsUrination(p, s.now)) return URINATION_REMINDER;
  const n = p.needs;
  if (!n || p.kind !== "player") return undefined;
  const e = s.config.energy;
  if (!recoveryStops && (n.energy ?? 100) < e.minToMove) return "You're exhausted. You need to 'rest' or 'sleep' before you can go on.";
  // Hunger and thirst slow movement, but must never trap someone away from supplies.
  return undefined;
}

export function spendEnergy(s: AreaState, p: Entity, amount: number, out: Out): void {
  const n = p.needs;
  if (!n || p.kind !== "player") return;
  if (amount > 0) recordActivity(s, p, s.now);
  const before = n.energy ?? 100;
  n.energy = Math.max(0, before - amount);
  exert(s, p, amount, s.now, out);
  if (p.conditions?.resting) delete p.conditions.resting;
  s.touch(p);
}

/** Called by the host after a player (or NPC) has been placed in this area. */
export function arrive(s: AreaState, id: string, now: number, fromDir?: Direction, how?: "dragged" | "thrown" | "fallen" | "ridden" | "rescued", by?: string): Out {
  const out = new Out();
  const e = s.get(id);
  if (!e) return out;
  // Whoever's driving says so.
  if (how === "ridden") return out;
  if (how || !sneakIn(s, e, now, out)) reveal(s, e);
  const from = !fromDir ? "" : OPPOSITE[fromDir] === "up" ? " from above" : OPPOSITE[fromDir] === "down" ? " from below" : ` from the ${OPPOSITE[fromDir]}`;
  if (how === "fallen") {
    // Down with the floor they were on. Things land without comment: there's enough to look at.
    if (e.kind !== "item" && isAlive(e) && !(e.kind === "player" && !e.player?.online)) out.room(`${capitalize(e.name)} comes down with the floor from upstairs.`, e.id);
    return out;
  }
  if (how === "thrown") {
    out.room(`${capitalize(e.name)} comes flying in${from} and clatters to the ground.`);
    return out;
  }
  if (how === "dragged") {
    out.room(`${capitalize(by ?? "someone")} drags ${e.name} in${from}.`, by ? s.playerByName(by)?.id : undefined, e.id);
    return out;
  }
  const ridden = ridesIn(s, e, from);
  if (ridden) out.room(ridden, e.id);
  else if (ridden === undefined) out.room(fromDir && OPPOSITE[fromDir] !== "in" && OPPOSITE[fromDir] !== "out" ? `${e.name} arrives${from}.` : `${e.name} arrives.`, e.id, ...s.onlinePlayers().filter((x) => !canSee(s, x, e, now)).map((x) => x.id));
  out.event({ type: "enter", at: now, actor: e.id, text: `${e.name} arrived${from}` });
  if (e.kind === "player") {
    if (fromDir) {
      (e.attrs ??= {}).backDir = OPPOSITE[fromDir];
      s.touch(e);
    }
    out.to(e.id, describeRoom(s, e, now, true));
  }
  return out;
}

/** Whoever takes a hidden way knows it, and knows the way back along it from the far end. */
function learnWayBack(s: AreaState, p: Entity, exit: Exit): void {
  const found = ((p.attrs ??= {}).foundExits as string[] | undefined) ?? [];
  const back = lookupArea(exit.to)?.exits.find((x) => x.to === s.area.id && x.hidden);
  const keys = [`${s.area.id}:${exit.dir}`, ...(back ? [`${exit.to}:${back.dir}`] : [])].filter((k) => !found.includes(k));
  if (!keys.length) return;
  p.attrs.foundExits = [...found, ...keys];
  s.touch(p);
}

const flee: Handler = (s, me, _a, ctx) => {
  const down = blockedBy(me, "flee", ctx.now);
  if (down) return say(`You can't run while ${down.name}! ${down.endedBy?.length ? `'${down.endedBy[0]}' first.` : ""}`.trim(), me);
  if (s.area.journeyStop && restOf(me)) {
    const load = burdenOf(s, me).moveMultiplier;
    if (ctx.trips === "start" && load > 1) {
      const { fresh } = startTrip(s, me, { kind: "flee" }, Math.round(s.config.trips.stepMs * load), ctx.realNow);
      return fresh ? say("You struggle to get moving under your load...", me) : new Out();
    }
    if (s.rng.die(20) + mod(me.stats?.agi ?? 10) + skillBonus(s, me, "athletics") < s.config.combat.fleeDc) {
      const out = say("You try to regain the route, but cannot shake your pursuers yet!", me);
      for (const npc of s.here()) if (npc.attrs?.target === me.id) out.merge(npcTurn(s, npc, ctx.now, ctx.realNow));
      return out;
    }
    return resumeJourney(s, me, ctx.realNow, true);
  }
  const mounted = rideOf(s, me);
  const exits = (mounted ? knownExits(s, me) : s.area.exits).filter((x) => !x.needsPeople && !tideShut(s, x) && !floodShut(s, x));
  const byRide = mounted ? exits.filter((x) => exitOpen(s, x, me) && !barrierOn(s, x) && setOffWith(s, me, x).ride) : [];
  // Running, you go where they aren't. There's always somewhere.
  const held = byRide.length ? {} : blockedExits(s, me, ctx.now), clear = exits.filter((x) => !held[x.dir]);
  const exit = s.rng.pick(byRide.length ? byRide : clear.length ? clear : exits);
  if (!exit) return say("There's nowhere to run!", me);
  const load = burdenOf(s, me).moveMultiplier;
  if (ctx.trips === "start" && load > 1) {
    const { fresh } = startTrip(s, me, { kind: "flee" }, Math.round(s.config.trips.stepMs * load), ctx.realNow);
    return fresh ? say("You struggle to get moving under your load...", me) : new Out();
  }
  const d20 = s.rng.die(20);
  reveal(s, me);
  if (d20 + mod(me.stats?.agi ?? 10) + skillBonus(s, me, "athletics") + (byRide.length ? kindOfRide(mounted!).flee : s.area.outdoor && soundBike(s, me) ? BIKES.fleeBonus : 0) < s.config.combat.fleeDc) {
    const out = say("You try to flee but can't get away!", me).room(`${me.name} tries to run, but stumbles.`, me.id);
    practice(s, me, "athletics", ctx.now, out, false);
    for (const n of s.here()) if (n.attrs?.target === me.id) out.merge(npcTurn(s, n, ctx.now, ctx.realNow));
    return out;
  }
  const out = say(`You flee ${exit.dir}!`, me).room(`${me.name} flees ${exit.dir}!`, me.id);
  practice(s, me, "athletics", ctx.now, out);
  if (byRide.length) {
    mounted!.attrs!.driver = me.id;
    const aboard = ridersOf(s, mounted!).filter((p) => p !== me && p.kind === "player");
    rollOut(s, mounted!, exit, ctx.now, out);
    for (const p of aboard) out.transfers.push({ entity: p.id, to: exit.to, dir: exit.dir });
  } else {
    dismount(s, me, ctx.now);
    bikeStep(s, me, exit, ctx.now, out);
  }
  out.transfers.push({ entity: me.id, to: exit.to, dir: exit.dir });
  out.event({ type: "leave", at: ctx.now, actor: me.id, text: `${me.name} fled ${exit.dir}` });
  return out;
};

const regions: Handler = (s, me) => {
  const lines = ["Regions of the world:"];
  for (const z of s.zones) lines.push(`  ${z.id === s.area.zone ? `${z.name}  <- you are here` : mk("dir", `travel ${z.name.toLowerCase()}`)}\n      ${z.desc}`);
  return say(lines.join("\n"), me);
};

/** Real ms until this player can make another long journey ('travel', 'visit'). */
export function journeyWait(s: AreaState, me: Entity, realNow: number): number {
  const last = me.player?.lastTravelAt;
  return last === undefined ? 0 : Math.max(0, last + s.config.travel.cooldownMinutes * MINUTE - realNow);
}

/** Why they can't set off on a long journey now, if they can't. */
export function journeyProblem(s: AreaState, me: Entity, now: number, realNow: number, effort = 1): string | undefined {
  if (s.area.tide?.isolated) return "Reach the mainland by the low-tide crossing or boat before setting off on a long journey.";
  if (needsUrination(me, now)) return URINATION_REMINDER;
  const wait = journeyWait(s, me, realNow);
  if (wait > 0) return `You're still worn out from your last long journey. You can fast travel again in ${Math.ceil(wait / MINUTE)} minute(s).`;
  if (s.config.travel.blockedInCombat && inFight(s, me, now)) return "You can't set off on a long journey in the middle of a fight!";
  return undefined;
}

const settingOff = (s: AreaState, to: string, toward: string): string =>
  `You shoulder your pack and set off for ${toward}. ${zoneOf(to) === s.area.zone ? "It isn't far, but it takes a while." : "Hours of road pass in a blur..."}`;

/** Start a long journey that will take a moment. Riding, the ride has its own words for it on arrival. */
function startJourney(s: AreaState, me: Entity, goal: { kind: "travel" | "visit"; to: string }, to: string, toward: string, realNow: number, trek?: Trek): Out {
  const cfg = s.config.trips;
  const long = journeyRecovery(s, me, trek);
  const ms = Math.max(cfg.leastMs, Math.round(cfg.journeyMs * (trek ? pace(s, trek.ride).hours : 1) * travelLoad(s, me))) + (long?.extraMs ?? 0);
  const share = trek ? Math.max(0.4, trek.effort) : 1;
  const progress: NonNullable<Trip["progress"]> = { long: true, fraction: 0, people: { [me.id]: {
    energy: long ? (me.needs?.energy ?? 100) - long.arrivalEnergy : s.config.energy.travelCost * (trek?.effort ?? 1),
    hunger: s.config.energy.travelHunger * share, thirst: s.config.energy.travelHunger * share,
  } } };
  const work = trek ? Object.fromEntries([me, ...ridersOf(s, trek.ride)].map(p => [p.id, ridingWork(s, trek.ride, p, me.id)])) : {};
  const { fresh } = startTrip(s, me, goal, ms, realNow, { destination: to, progress, work, ...(long ? { longTravel: long } : {}) });
  if (fresh && long) return say(`${settingOff(s, to, toward)} ${longTravelNotice(long, ms)}`, me);
  return fresh && !trek ? say(settingOff(s, to, toward), me) : new Out();
}

function journeyRecovery(s: AreaState, me: Entity, trek?: Trek): LongTravel | undefined {
  return planLongTravel(s.config, [{ id: me.id, energy: me.needs?.energy ?? 100, cost: s.config.energy.travelCost * (trek?.effort ?? 1) }], travelLoad(s, me));
}

/** Set off on a long journey, and pay for it. */
function setOff(s: AreaState, me: Entity, to: string, toward: string, { now, realNow, trips, completedTrip }: Ctx, trek?: Trek): Out {
  const ec = s.config.energy;
  const n = me.needs!;
  // Sitting down for it is easier, and you're ready to go again sooner.
  const share = trek ? Math.max(0.4, trek.effort) : 1;
  reveal(s, me); // Nobody creeps the whole way.
  const paid = travelPaid(me, { now, realNow, completedTrip });
  if (!paid) {
    n.hunger = Math.min(100, n.hunger + ec.travelHunger * share);
    n.thirst = Math.min(100, n.thirst + ec.travelHunger * share);
  }
  me.player!.lastTravelAt = realNow - (trek ? (1 - trek.wait) * s.config.travel.cooldownMinutes * MINUTE : 0);
  s.touch(me);
  const out = new Out();
  if (trek) {
    setOffTrek(s, me, trek, to, toward, now, out);
    if (!paid) spendEnergy(s, me, ec.travelCost * trek.effort, out);
    arriveTired(s, me, ec.travelCost * trek.effort, { now, realNow, trips, completedTrip }, out);
    out.transfers.push({ entity: me.id, to });
    return out;
  }
  leaveBehind(s, me, now, out);
  if (trips !== "end") out.to(me.id, settingOff(s, to, toward));
  if (!paid) spendEnergy(s, me, ec.travelCost, out);
  arriveTired(s, me, ec.travelCost, { now, realNow, trips, completedTrip }, out);
  out.transfers.push({ entity: me.id, to });
  return out;
}

const travel: Handler = (s, me, args, ctx) => {
  const { now, realNow } = ctx;
  const q = args.trim().toLowerCase();
  if (!q) return regions(s, me, "", { now, realNow }, "regions");
  const zone = s.zones.find((z) => z.id === q || z.name.toLowerCase() === q) ?? s.zones.find((z) => z.name.toLowerCase().includes(q));
  if (changingCourse(s, me)) return COMMANDS.navigate!(s, me, zone?.hub ?? args, ctx, "navigate");
  if (!zone) {
    // Not a region, but maybe somewhere you've been: set off for it on foot.
    const route = autoTravel(s, me, args, { now, realNow }, "auto");
    if (!route.messages.some((m) => m.text.startsWith("You don't know anywhere called"))) return route;
    const miss = `No region by that name.\n${s.zones.filter((z) => z.id !== s.area.zone).map((z) => `  ${mk("dir", `travel ${z.name.toLowerCase()}`)}`).join("\n")}`;
    // Or a friend: only the World object knows.
    const name = q.replace(/^to\s+/, "");
    if (characterNameProblem(name)) return say(miss, me);
    const out = new Out();
    out.host.push({ type: "visit", player: me.id, to: name, miss, trips: ctx.trips === "start" ? "start" : undefined });
    return out;
  }
  if (zone.id === s.area.zone && zone.hub === s.area.id) return say("You're already there.", me);
  const { trek, no } = trekWith(s, me, zone.hub);
  const problem = no ?? (travelPaid(me, ctx) ? undefined : journeyProblem(s, me, now, realNow, trek?.effort));
  if (problem) return say(problem, me);
  if (ctx.completedTrip?.destination && ctx.completedTrip.destination !== zone.hub) return say("The destination changed while you were travelling. Choose your route again.", me);
  if (ctx.trips === "start" || !travelPaid(me, ctx) && journeyRecovery(s, me, trek) && !recoveryCompleted(s, me, s.config.energy.travelCost * (trek?.effort ?? 1), ctx)) return startJourney(s, me, { kind: "travel", to: zone.id }, zone.hub, zone.name, realNow, trek);
  const out = setOff(s, me, zone.hub, zone.name, ctx, trek);
  out.room(`${me.name} sets off on a long journey toward ${zone.name}.`, me.id);
  out.event({ type: "leave", at: now, actor: me.id, text: `${me.name} fast-travelled to ${zone.name}`, data: { to: zone.hub, travel: true } });
  return out;
};

/** They've been on their way long enough: get there, by the same rules as setting off. */
export function finishTrip(s: AreaState, me: Entity, now: number, realNow: number): Out {
  const trip = ownTrip(s, me);
  if (trip && realNow < trip.until) return new Out();
  const returningWith = trip && returning(trip) ? s.here().filter(p => tripOf(s, p) === trip) : [];
  endTrip(s, me);
  if (returningWith.length) {
    const out = new Out();
    for (const p of returningWith) { s.touch(p); out.to(p.id, `You arrive back at ${s.area.name}.`); }
    out.host.push({ type: "heading", player: me.id });
    return out;
  }
  if (!trip || canAct(s, me, now)) return new Out();
  const ctx: Ctx = { now, realNow, trips: "end", completedTrip: trip };
  const { goal } = trip;
  if (goal.kind === "shift") return notNow(s, me, now) ? new Out() : finishTask(s, me, goal.way, now, goal.task);
  if (goal.kind === "exercise") return notNow(s, me, now) ? new Out() : finishExercise(s, me, goal.id, now);
  if (goal.kind === "flee") return flee(s, me, "", ctx, "flee");
  if (goal.kind === "way") {
    const road = knownExits(s, me).find(x => x.dir === goal.dir);
    if (trip.destination && (goal.fork ? viaFork(road, goal.fork) : road)?.to !== trip.destination) return say("The way changed while you were travelling. Choose your route again.", me);
    if (goal.verb === "haul") {
      const t = s.get(me.attrs?.hauling as string | undefined);
      delete me.attrs?.hauling;
      if (!t || t.loc.area !== s.area.id) return new Out();
      return isAwake(t, now) ? say(`${t.name} is awake. You let go.`, me) : haul(s, me, t, goal.dir, ctx);
    }
    return move(s, me, goal.fork ? `${goal.dir} to ${goal.fork}` : goal.dir, ctx, goal.verb);
  }
  return goal.kind === "travel" ? travel(s, me, goal.to, ctx, "travel") : visit(s, me, goal.to, ctx, "visit");
}

// ---------- Friends ----------

const friend: Handler = (_s, me, args) => {
  const out = new Out();
  const inspect = /^inspect\s+(.+)$/i.exec(args.trim());
  const radio = /^radio\s+([^:]+):\s*(.+)$/is.exec(args.trim());
  const message = /^message\s+([^:]+):\s*(.+)$/is.exec(args.trim());
  if (message) {
    out.host.push({ type: "friend-message", player: me.id, name: message[1]!.trim(), message: message[2]!.trim() });
    return out;
  }
  if (inspect || radio) {
    out.host.push({ type: "friend-contact", player: me.id, name: (inspect?.[1] ?? radio![1]!).trim(), ...(radio ? { message: radio[2]!.trim() } : {}) });
    return out;
  }
  if (/^(inspect|radio|message)(?:\s|$)/i.test(args.trim())) return out.to(me.id, "Use 'friend inspect <name>', 'friend message <name>: <message>', or 'friend radio <name>: <message>'.");
  out.host.push({ type: "friend", player: me.id, args: args.trim() });
  return out;
};

const visit: Handler = (s, me, args, ctx) => {
  const to = args.trim().replace(/^(?:to|with)\s+/i, "");
  if (!to) return friend(s, me, "", ctx, "friends");
  const out = new Out();
  out.host.push({ type: "visit", player: me.id, to, trips: ctx.trips === "start" ? "start" : undefined, ...(ctx.completedTrip ? { completedTrip: ctx.completedTrip } : {}) });
  return out;
};

/** The World says where a friend is: go to them, by the same rules as any long journey. */
export function visitFriend(s: AreaState, me: Entity, them: { name: string; area: string; place: string }, ctx: Ctx): Out {
  const { now, realNow } = ctx;
  if (lookupArea(them.area)?.tide?.isolated && them.area !== s.area.id) return say("Your friend is at a tidal site. Travel to the mainland landing, then use the low-tide crossing or a boat.", me);
  if (them.area === s.area.id) return say(`${them.name} is right here.`, me);
  const { trek, no } = trekWith(s, me, them.area);
  const problem = canAct(s, me, now) ?? no ?? (travelPaid(me, ctx) ? undefined : journeyProblem(s, me, now, realNow, trek?.effort));
  if (problem) return say(problem, me);
  if (ctx.completedTrip?.destination && ctx.completedTrip.destination !== them.area) return say(`${them.name} moved while you were travelling. Check their location and start a new journey.`, me);
  const base = baseHere(s, them.area);
  if (base && !basePass(s, me, base.id)) return say(`${them.name} is inside ${base.owner}'s base, and you'd need to be let in.`, me);
  const toward = `${them.place}, to find ${them.name}`;
  if (ctx.trips === "start" || !travelPaid(me, ctx) && journeyRecovery(s, me, trek) && !recoveryCompleted(s, me, s.config.energy.travelCost * (trek?.effort ?? 1), ctx)) return startJourney(s, me, { kind: "visit", to: them.name }, them.area, toward, realNow, trek);
  const out = setOff(s, me, them.area, toward, ctx, trek);
  // Where they're going is between friends: the room only sees them leave.
  out.room(`${me.name} sets off on a long journey.`, me.id);
  out.event({ type: "leave", at: now, actor: me.id, text: `${me.name} set off on a long journey`, data: { to: them.area, travel: true } });
  return out;
}

// ---------- Perception ----------

const LOOK_PREP = /^(?:at|over|across|around|about|through|out(?:\s+(?:of|over|at))?|on|onto|toward|towards|to|up\s+at|down\s+at|down\s+into|into|under|behind|beyond|past)\s+/;
const LOOK_DIR_WORDS: Record<string, Direction> = {
  n: "north", s: "south", e: "east", w: "west", ne: "northeast", nw: "northwest", se: "southeast", sw: "southwest",
  north: "north", south: "south", east: "east", west: "west", northeast: "northeast", northwest: "northwest",
  southeast: "southeast", southwest: "southwest", up: "up", u: "up", down: "down", d: "down", upward: "up", downward: "down",
  inside: "in", in: "in", outside: "out", out: "out",
};

/** Something the room's description mentions and nothing more is written about: what it says of it. */
function mentioned(s: AreaState, what: string, now: number): string | undefined {
  const words = what.replace(/^(the|a|an) /, "");
  if (words.length < 3) return undefined;
  const named = new RegExp(`\\b${words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(s|es)?\\b`, "i");
  return asItReads(s, now).match(/[^.!?]+[.!?]+["']?/g)?.map((x) => x.trim()).find((x) => named.test(x));
}

/** What there is to look at here, for a miss: things, scenery, views and ways out. */
function lookables(s: AreaState, me: Entity): string {
  const parts = [
    ...namesOf(apparent(s, me)),
    ...(pitchDark(s) ? [] : s.area.scenery ?? []).map((x) => x.name.replace(/^(a|an) /, "the ")),
    ...(pitchDark(s) ? [] : Object.keys(s.area.views ?? {})).filter((k) => !LOOK_DIR_WORDS[k]).map((k) => `the ${k}`),
  ];
  const dirs = knownExits(s, me).map((x) => x.dir);
  return mk("sys", `You can look at: ${[...new Set(parts), ...dirs].join(", ")}.`);
}

/** "look north", "look down": the view that way, and where the way leads. */
function lookDir(s: AreaState, me: Entity, d: Direction): string {
  const v = s.area.views ?? {};
  const x = knownExits(s, me).find((e) => e.dir === d);
  const where = x ? s.neighbourNames[x.to] : undefined;
  const lines: string[] = [];
  const view = pitchDark(s) ? undefined : v[d] ?? (where ? v[where.toLowerCase()] ?? v[where.toLowerCase().replace(/^the /, "")] : undefined);
  if (view) lines.push(view);
  if (x) lines.push(`${mk("dir", capitalize(d))}: ${where ?? "somewhere"}${x.desc ? `, ${x.desc}` : ""}.${floodShut(s, x) ? ` ${floodText(s, x)}` : x.opensWhen && !exitOpen(s, x, me) ? ` ${x.closedMsg ?? "It's shut."}` : ""}`);
  if (!lines.length) {
    if (d === "up") return lookUp(s, me, s.now);
    if (d === "down") return lookGround(s, me);
    return `Nothing much that way. Ways out: ${exitList(s, me)}.`;
  }
  return lines.join("\n");
}

/** The sky, or whatever's in the way of it. */
function lookUp(s: AreaState, me: Entity, now: number): string {
  const p = placeOf(s, me), night = dayCycle(now).dark;
  const sky = [s.weather ? weatherLine(s) : "Grey sky.", night && (!s.weather || ["clear", "cloudy"].includes(s.weather.condition)) ? moonText(now) : ""].filter(Boolean).join(" ");
  if (p.cover === "open" || p.cover === "covered" && !p.spot || p.where === "by the tent") return sky;
  if (p.spot) return `You're ${p.where}. ${p.cover === "inside" ? "There's a roof a few feet over your face." : "What you can see of the sky is past the edge of it."}`;
  return skyFrom(s, now, sky) ?? (lightHere(s, now) ? `You're ${p.where}. A ceiling, and nothing of the sky.` : `You're ${p.where}. It's as dark up as it is down.`);
}

function lookGround(s: AreaState, me: Entity): string {
  if (pitchDark(s)) return "There's a floor. You're standing on it.";
  const items = visible(s, me).filter((e) => e.kind === "item");
  const v = s.area.views?.ground;
  return [groundLine(s) ?? v ?? (s.area.outdoor ? "Cracked ground, weeds and grit." : "A floor that hasn't seen a broom in years."),
    items.length ? `On the ground: ${stackLabels(items.map(itemLabel)).join(", ")}.` : ""].filter(Boolean).join("\n");
}

/** A named view ("the view", "the rail yard", "the river") if this area describes one. */
function findView(s: AreaState, q: string): string | undefined {
  const v = s.area.views ?? {};
  const want = q.toLowerCase().replace(/^(the|a|an)\s+/, "").trim();
  if (!want) return undefined;
  for (const [k, text] of Object.entries(v)) {
    if (LOOK_DIR_WORDS[k]) continue;
    if (k === want || want.includes(k) || k.includes(want)) return text;
  }
  if (["view", "vista", "horizon", "scenery", "landscape", "panorama", "distance"].includes(want)) return v.view ?? v.around;
  // A neighbouring place by name: "look over the rail yard" from the signal box.
  for (const x of s.area.exits) {
    const n = (s.neighbourNames[x.to] ?? "").toLowerCase().replace(/^the /, "");
    if (n && (n === want || want.includes(n))) return v[x.dir] ?? `${capitalize(x.dir)} lies ${s.neighbourNames[x.to]}.`;
  }
  return undefined;
}

const look: Handler = (s, me, args, ctx) => {
  const { now } = ctx;
  let a = args.trim().toLowerCase().replace(/[.!?]+$/, "");
  // "look around", "look about", "look here": the room.
  if (!a || /^(around|about|here|room|area|place|round)$/.test(a)) return say(describeRoom(s, me, now), me);
  // "look for X" is searching for it.
  const lf = /^for\s+(.+)$/.exec(a);
  if (lf) return search(s, me, `for ${lf[1]}`, ctx, "search");
  const m = /^(?:in|inside|into)\s+(.+)$/.exec(a);
  if (m) {
    const c = s.find(m[1]!, [...carriedBy(s, me), ...visible(s, me)]);
    const sc = findScenery(s, m[1]!);
    if (sc && (!c || matchTier(sc, m[1]!) > matchTier(c, m[1]!))) return lookScenery(s, me, sc);
    if (c) {
      if (!c.container && c.kind !== "npc") return say(`You can't look inside ${c.name}.`, me);
      if (c.container?.closed) return say(`${capitalize(c.name)} is closed. 'open ${c.keywords[0]}' first.`, me);
      if (c.container) return say(bagContents(s, me, c, itemLabel), me);
      const inside = s.contents(c.id);
      return say(inside.length ? `${capitalize(c.name)} contains: ${inside.map(itemLabel).join(", ")}.` : `${capitalize(c.name)} is empty.`, me);
    }
  }
  // Directions: "look north", "look down", "look up at the sky".
  const bare = a.replace(LOOK_PREP, "");
  if (LOOK_DIR_WORDS[a]) return say(lookDir(s, me, LOOK_DIR_WORDS[a]!), me);
  if (/^(sky|clouds?|weather|heavens|stars|sun|moon)$/.test(bare)) {
    return say(lookUp(s, me, now), me);
  }
  if (/^(snow|ice|puddles?|mud|flood|floodwater|high water)$/.test(bare) && groundLine(s) && !s.find(bare, [...visible(s, me), ...carriedBy(s, me)]) && !findScenery(s, bare)) return say(groundLine(s)!, me);
  if (/^(ground|floor|dirt|earth|feet|my feet)$/.test(bare)) return say(lookGround(s, me), me);
  if (/^(me|myself|self)$/.test(bare)) return say(lookAtSelf(s, me, now), me);
  // What's in your own hands you know by feel, even in the dark.
  const felt = !!s.find(bare, carriedBy(s, me)) && !s.find(bare, visible(s, me)) && !findScenery(s, bare);
  if (pitchDark(s) && !felt) return say("It's too dark to see anything at all.", me);
  if (!lightHere(s) && !felt) return say(`It's too dark to make out much. A light would help.\n${lookables(s, me)}`, me);
  const t = s.find(bare, [...visible(s, me), ...carriedBy(s, me)]) ?? s.find(a, [...visible(s, me), ...carriedBy(s, me)]);
  const sc = findScenery(s, bare);
  if (sc && (!t || matchTier(sc, bare) > matchTier(t, bare))) return lookScenery(s, me, sc);
  const seen = t?.npc ? catchEye(s, me, t, now) : undefined;
  if (seen) return look(s, me, args, ctx, "look").merge(seen);
  if (!t) {
    const view = findView(s, bare);
    if (view) return say(view, me);
    // "look out", "look over" with nothing named: the general view.
    if (/^(over|out|across|around)$/.test(a) && (s.area.views?.view || s.area.views?.around)) return say(s.area.views.view ?? s.area.views.around!, me);
    const told = mentioned(s, bare, now);
    if (told) return say(told, me);
    return say(`You don't see "${bare}" here.\n${lookables(s, me)}`, me);
  }
  const lines = [`${capitalize(described(t))}${describeEntityState(s, t, now)}`, personText(t, t.desc), identityAppearance(t),
    t.player || t.npc?.identity ? pronounLine(t) : ""];
  const bearing = npcBearing(s, t, me, now);
  if (bearing) lines.push(personText(t, bearing));
  if (t.player) lines.push(hygieneDescription(t));
  if (isRide(t)) return say([...lines, rideDetails(s, me, t).join(" ")].join("\n"), me);
  if (t.kind !== "item" && s.contents(t.id).length && t.equipment) {
    const w = s.get(t.equipment.weapon);
    const ar = s.get(t.equipment.armor);
    if (w) lines.push(`Wielding ${introduce(w)}.`);
    const off = s.get(t.equipment.offhand);
    if (off && off.loc.in === t.id) lines.push(`In the other hand: ${introduce(off)}.`);
    if (ar) lines.push(`Wearing ${introduce(ar)}.`);
  }
  if (t.container && stashLine(t, me)) lines.push(stashLine(t, me));
  if (t.weapon) {
    const w = { ...TEMPLATES[t.template ?? ""]?.weapon, ...t.weapon };
    const tr = weaponTraits(w, t);
    if (tr.magazine && w.ammo) lines.push(`Magazine: ${loadedIn(s, me, t, w)}/${tr.magazine} ready.`);
    lines.push(`Weapon: ${weaponDamage(w)} damage${w.ranged ? ", ranged" : ""}${tr.twoHanded ? ", two-handed" : ", one-handed"}${w.styles?.length ? `; can ${w.styles.map((x) => (x === "unarmed" ? "punch" : x)).join(", ")}` : ""}.`);
    if (w.ammo) lines.push(ammunitionLine(s, me, w.ammo));
    const kept = upkeepLine(t);
    if (kept) lines.push(kept);
  }
  if (t.kind === "item") {
    const handling = itemHandling(t);
    if (handling) lines.push(handling.description);
    lines.push(...qualityDetails(t), ...modLines(t));
    if (t.radio) lines.push(radioStatus(t));
    if (t.lamp) lines.push(lampDetails(t));
    if (t.attrs?.serviceReinforced) lines.push("Tailor padding: +1 insulation" + (t.armor ? ", +1 damage absorption" : "") + ". Already reinforced; cannot be repeated.");
    if (t.attrs?.insulation) lines.push(`Insulation: ${t.attrs.insulation}; reduces cold exposure, fatigue, and extra hunger while worn.`);
    if (t.trap) lines.push(`Trap: ${t.trap.armed ? "armed here" : "packed; deploy with set"}.`);
    if (t.template === "fermentation_crock") lines.push(fermentationDetails(t, now));
    const preserved = preservationNote(t, now);
    if (preserved) lines.push(preserved);
    if (t.portions) lines.push(`Contents: ${portionText(t)}. Each use consumes one serving. Weight: ${t.item?.weight.toFixed(2) ?? "0"}.`);
    const uses = usesLine(t);
    if (uses) lines.push(mk("sys", uses));
    const w = wearText(t);
    if (w) lines.push(mk("sys", `Worn: ${w}.`));
    if (t.attrs?.text) lines.push(`Written on it: "${t.attrs.text}"`);
  }
  lines.push(...seenNotes(t));
  if (t.npc) lines.push(relationshipLine(t, me), serviceHint(t), wildlifeDetails(t, now));
  if (t.stats && t.kind !== "item" && isAlive(t) && (!isAwake(t, now) || t.conditions?.resting || t.conditions?.bound || t.conditions?.bleeding || t.stats.hp < t.stats.maxHp || hasStatus(t, "knocked_down", now))) {
    lines.push(`You can offer help: ${commandLink(`aid #${t.id}`, `help ${t.name}`)}.`);
  }
  if (searchableNpc(t, now)) lines.push(`You can search their belongings: ${commandLink(`search #${t.id}`, `search ${t.name}`)}. Taking them counts as theft.`);
  if (t.armor) lines.push(`Armor: absorbs ${t.armor.soak} damage per hit.`);
  if (t.item?.liftPeople) lines.push(`It would take ${t.item.liftPeople} people to carry.`);
  return say(lines.filter(Boolean).join("\n"), me);
};

const inventory: Handler = (s, me, args) => {
  const items = s.contents(me.id);
  if (!items.length) return say("You're carrying nothing.", me);
  const eq = me.equipment ?? {};
  // 'inventory weapons', 'inventory knife': just those, wherever they are.
  const asked = args.trim().toLowerCase();
  if (asked && asked !== "all") {
    const kind = kindNamed(asked);
    const everything = s.held(me.id).filter((i) => i.kind === "item" && !currencyOfTemplate(i.template));
    const hits = everything.filter((i) => (kind ? wareKind(i.template, i) === kind.id : matchTier(i, asked) > 0));
    if (!hits.length) return say(kind ? `You have nothing like that: no ${kind.id === "other" ? "odds and ends" : kind.id}.` : `You aren't carrying any "${asked}".`, me);
    if (hits.length === 1 && hits[0]!.container && !hits[0]!.container.closed) return say(bagContents(s, me, hits[0]!, itemLabel), me);
    const where = (i: Entity) => (i.loc.in !== me.id ? ` (in ${s.get(i.loc.in!)!.name})` : i.id === eq.weapon ? " (wielded)" : i.id === eq.offhand ? " (off hand)" : i.id === eq.armor || isWorn(me, i) ? " (worn)" : "");
    return say([mk("head", kind ? capitalize(kind.id) : `Matching "${asked}"`), ...stackedNames(hits, itemLabel, where).map((l) => `  ${l}`)].join("\n"), me);
  }
  const gear = wornGear(s, me);
  const loose = items.filter((i) => !isWorn(me, i));
  const use = (i: Entity) => (i.id === eq.weapon ? " (wielded)" : i.id === eq.offhand ? " (off hand)" : i.id === eq.armor ? " (worn)" : "");
  const kinds = WARE_KINDS.map((k) => ({ id: k.id as string, of: loose.filter((i) => !currencyOfTemplate(i.template) && wareKind(i.template, i) === k.id) }));
  const rows = [{ id: "money", of: loose.filter((i) => currencyOfTemplate(i.template)) }, ...kinds].filter((k) => k.of.length);
  const width = Math.max(0, ...rows.map((k) => k.id.length));
  const lines = rows.map((k) => `  ${mk("sys", capitalize(k.id))}${" ".repeat(width - k.id.length)}  ${stackedNames(k.of, itemLabel, use).join(", ")}`);
  const gearLines = gear.flatMap((g) => {
    const inside = s.contents(g.id);
    if (!g.container) return [`  ${capitalize(g.name)} ${SLOT_NAMES[g.wearable!.slot]} (worn${g.attrs?.insulation ? `; insulation ${g.attrs.insulation}` : ""})`];
    const head = `  ${capitalize(g.name)} ${SLOT_NAMES[g.wearable!.slot]} (+${g.wearable!.carry} carry; ${s.carried(g.id).toFixed(1)}/${g.container?.capacity ?? 0} inside${g.wearable!.quick ? ", quick to reach" : ""}):`;
    return [head, ...(inside.length ? stackedNames(inside, itemLabel).map((l) => `      ${l}`) : ["      (empty)"])];
  });
  // A bag you carry without wearing it holds things too.
  const bagLines = loose.filter((b) => b.container && s.contents(b.id).length).flatMap((b) => b.container!.closed ? [`  ${capitalize(b.name)} (closed)`]
    : [`  ${capitalize(b.name)} (not worn; ${s.carried(b.id).toFixed(1)}/${b.container!.capacity} inside):`, ...stackedNames(s.contents(b.id), itemLabel).map((l) => `      ${l}`)]);
  const w = s.carried(me.id).toFixed(1);
  return say(`You are carrying (${w}/${s.capacity(me)} weight):\n${[...lines, ...gearLines, ...bagLines, burdenNote(s, me)].filter(Boolean).join("\n")}`, me);
};

function statusLine(s: AreaState, me: Entity, now: number): string {
  const chips = statusView(s, me, now);
  if (!chips.length) return "";
  const kind: Record<string, Tag> = { buff: "good", debuff: "bad", status: "note" };
  return `Affecting you: ${chips.map((c) => mk(kind[c.kind] ?? "note", c.name + (c.stacks ? ` x${c.stacks}` : ""))).join(", ")}`;
}

const effects: Handler = (s, me, _a, { now }) => {
  const chips = statusView(s, me, now);
  if (!chips.length) return say("Nothing out of the ordinary is affecting you.", me);
  const kind: Record<string, Tag> = { buff: "good", debuff: "bad", status: "note" };
  const time = (sec?: number) => (sec === undefined ? "" : sec >= 90 ? ` (about ${Math.round(sec / 60)} min)` : ` (${sec}s)`);
  return say([mk("head", "Affecting you"), ...chips.map((c) => `  ${mk(kind[c.kind] ?? "note", c.name + (c.stacks ? ` x${c.stacks}` : ""))}${time(c.secondsLeft)}: ${c.note}`)].join("\n"), me);
};

const score: Handler = (s, me, _a, { now }) => {
  const st = me.stats!;
  const p = me.player!;
  return say([
    `${me.name}, level ${levelFor(s, p.xp)} (${xpForLevel(s.config, levelFor(s, p.xp) + 1) - p.xp} XP to the next). ${pronounLine(me)} ${describeSelf(s, me)}`,
    `HP ${Math.round(st.hp)}/${st.maxHp}   ${needsWords(s, me)}`,
    concealed(s, me, now) ? `You are ${me.concealment!.mode}; detection is checked separately by each observer.` : "",
    statusLine(s, me, now),
    !isAwake(me, now) ? `UNCONSCIOUS: you'll come to in about ${minutesUntilWake(s, me, now)} minute(s), or sooner if someone revives you.` : "",
    `Party: ${p.group ? partyLabel(p.group) : "none"}   Following: ${p.following ?? "nobody"}   PvP: ${p.pvp ? "ON" : "off"}`,
  ].filter(Boolean).join("\n"), me);
};

const reputation: Handler = (s, me, _args, { now }) => say(reputationReport(s, me, now), me);
const skills: Handler = (s, me) => say(skillsText(s, me), me);

function ammunitionLine(s: AreaState, me: Entity, ammo: string): string {
  return `Ammunition: ${TEMPLATES[ammo]?.name ?? ammo} (${s.countOf(me.id, ammo)} carried); consumes 1 per shot.`;
}

/** More than a look: yourself, a place, a way out, or anyone and anything here ('inspecting.ts'). */
const inspect: Handler = (s, me, args, ctx) => {
  const q = args.trim().replace(/^(?:is|are)\s+/i, "").replace(/[?!\.]+$/, "").replace(/^(?:the|a|an)\s+/i, "").trim();
  if (!q) return say("Inspect what? Try 'what is cetirizine?' or 'inspect knife'.", me);
  const low = q.toLowerCase();
  if (SELF.has(low) || low === me.name.toLowerCase()) return say(lookAtSelf(s, me, ctx.now), me);
  if (/^(?:here|around|room|place|area|this place|this room|surroundings|my surroundings)$/.test(low)) {
    return say(placeNotes(s, me, ctx.now, knownExits(s, me).map((x) => mk("dir", x.dir))), me);
  }
  if (DIRS[low]) return say(lookDir(s, me, DIRS[low]!), me);
  if (/^(?:sky|clouds?|weather|stars|sun|moon|ground|floor|view|horizon)$/.test(low) && !s.find(low, visible(s, me)) && !findScenery(s, low)) return look(s, me, low, ctx, "look");
  const nearby = s.find(q, [...carriedBy(s, me), ...visible(s, me)]);
  // The pack panel names a thing by its id.
  const meant = !!nearby && (q.startsWith("#") || matchTier(nearby, q) >= 3);
  if (nearby?.lamp && meant && carriedBy(s, me).includes(nearby) && !lightHere(s, ctx.now)) return say(`${capitalize(nearby.name)}\n${lampDetails(nearby)}`, me);
  if (meant) {
    const out = look(s, me, q, ctx, "look");
    if (!lightHere(s, ctx.now)) return nearby.kind === "item" && carriedBy(s, me).includes(nearby) ? withCard(s, me, nearby, out) : out;
    const more = nearby.kind === "item" ? itemNotes(s, me, nearby, ctx.now) : sizeUp(s, me, nearby, ctx.now);
    if (more.length) out.to(me.id, more.join(nearby.kind === "item" ? "\n" : " "));
    return nearby.kind === "item" ? withCard(s, me, nearby, out) : out;
  }
  const scene = findScenery(s, q);
  if (scene && matchTier(scene, q) >= 3) return lookScenery(s, me, scene);
  // The shop names what's for sale by its catalog id, so you never get told about your own instead.
  const hits = Object.entries(TEMPLATES).filter(([, item]) => item.kind === "item")
    .map(([id, item]) => ({ id, item, rank: q === `#catalog:${id}` ? 9 : matchTier(item, q) })).filter((x) => x.rank > 0).sort((a, b) => b.rank - a.rank);
  const best = hits[0];
  if (!best) {
    const view = pitchDark(s) ? undefined : findView(s, q);
    if (view) return say(view, me);
    const near = scene ?? undefined;
    if (near) return lookScenery(s, me, near);
    return say(`I don't have an item description for "${q}". Try a specific item name, or 'help'.`, me);
  }
  const tied = hits.filter((x) => x.rank === best.rank);
  if (best.rank < 3 || tied.length > 1) return say(`Which item? ${tied.slice(0, 10).map((x) => x.item.name).join(", ")}. Try 'inspect <full name>'.`, me);
  const item = { ...structuredClone(best.item), id: `catalog:${best.id}`, template: best.id, loc: { area: s.area.id }, updatedAt: ctx.now } as Entity;
  const action = item.lamp ? `light ${item.keywords[0]}` : item.trap ? `set ${item.keywords[0]}` : item.radio ? `radio ${item.keywords[0]}` : item.medicine ? `use ${item.keywords[0]}` : BREWS.find((r) => r.ingredient === best.id) ? `brew ${BREWS.find((r) => r.ingredient === best.id)!.id}`
    : item.food ? `${can(item, "drink") ? "drink" : "eat"} ${item.keywords[0]}` : item.weapon ? `wield ${item.keywords[0]}` : item.armor || item.wearable ? `wear ${item.keywords[0]}` : undefined;
  return withCard(s, me, item, say([capitalize(item.name), item.desc, itemHandling(item)?.description, ...qualityDetails(item), item.weapon?.ammo ? ammunitionLine(s, me, item.weapon.ammo) : "", item.radio ? radioStatus(item) : "", item.lamp ? lampDetails(item) : "", item.attrs?.insulation ? `Insulation: ${item.attrs.insulation}; reduces cold exposure, fatigue, and extra hunger while worn.` : "", item.portions ? `A full package contains ${item.portions.total} game servings.` : "", action ? `Use: '${action}'.` : "", ...itemNotes(s, me, item, ctx.now), "Catalog description; found items may have different quality or contents."].filter(Boolean).join("\n"), me));
};

/** The same details laid out, for the page to draw. They go with the first message, which is the one its window waits for. */
function withCard(s: AreaState, me: Entity, item: Entity, out: Out): Out {
  const mine = out.messages.filter((m) => Array.isArray(m.to) && m.to.includes(me.id));
  if (mine[0]) mine[0].card = itemCard(s, me, item, mine.map((m) => m.text), comparer(s, me)(item));
  return out;
}

/** 'compare hatchet with knife', or just 'compare hatchet' against what you have. */
const compare: Handler = (s, me, args) => {
  const [first, second] = args.trim().split(/\s+(?:with|to|and|against|versus|vs\.?|or)\s+/i).map((x) => x.replace(/^(?:the|my|your)\s+/i, "").trim());
  const offered = (me.player?.lootOffer?.choices ?? []).map((c) => offeredItem(s, me, c)).filter((e): e is Entity => !!e);
  const trader = traderHere(s, me), wares = ((trader?.attrs?.sells ?? []) as string[]).map((id) => wareEntity(s, id));
  const near = [...offered, ...visible(s, me)].filter((e) => e.kind === "item"), mine = carriedBy(s, me);
  if (!first) return ask(me, "compare", "Compare what?", args, namesOf([...mine, ...offered].filter((e) => e.weapon || e.armor || e.wearable)));
  // Alone, it's likely the new thing you're asking about; next to another, the second is likely yours.
  const a = s.find(first, near) ?? s.find(first, mine) ?? s.find(first, wares);
  if (!a) return say(`You don't see "${first}" here to compare.`, me);
  if (!second) {
    const v = comparer(s, me)(a);
    return say(v ? `${capitalize(a.name)}: ${v.line.replace(/^./, (c) => c.toLowerCase())}` : isWorn(me, a) || Object.values(me.equipment ?? {}).includes(a.id) ? `You're using ${a.name} now. Compare it with what?` : `You have nothing like ${a.name}.`, me);
  }
  const others = (list: Entity[]) => list.filter((e) => e.id !== a.id);
  const b = s.find(second, others(mine)) ?? s.find(second, others(near)) ?? s.find(second, others(wares));
  if (!b) return say(`You don't see "${second}" here to compare.`, me);
  const v = compareTwo(s, me, a, b);
  return say(v ? `${capitalize(a.name)}: ${v.line.replace(/^./, (c) => c.toLowerCase())}` : `${capitalize(a.name)} and ${b.name} aren't for the same thing.`, me);
};

const hide: Handler = (s, me, args, ctx, verb) => {
  const { now } = ctx;
  if (verb === "hide" && args.trim() && (/\s+(?:in|into|inside)\s+/.test(args) || s.find(args.trim(), carriedBy(s, me)))) return stash(s, me, args, ctx, "stash");
  if (verb === "unhide" && sneaking(me)) return unsneak(s, me, "", {} as Ctx, "unsneak");
  if (verb === "unhide") { const was = !!me.concealment; reveal(s, me); return say(was ? "You step out of concealment." : "You aren't hiding.", me); }
  if (!stealthReady(s, me, now)) return say("Give yourself a moment before trying to hide again.", me);
  if (blockedBy(me, "move", now)) return say("You can't get into cover while your movement is restricted.", me);
  const q = args.trim().replace(/^(?:behind|among|in|under)\s+(?:the\s+)?/i, "");
  if (q && !findScenery(s, q)) return say(`You don't see "${q}" to hide behind. Try 'hide' to use the available cover.`, me);
  if ((me.needs?.energy ?? 100) < s.config.stealth.hideEnergy) return say("You're too exhausted to find cover. Rest first.", me);
  const out = new Out();
  spendEnergy(s, me, s.config.stealth.hideEnergy, out);
  beginConcealment(s, me, "hiding", now);
  out.to(me.id, "You lower yourself into cover and try to stay still.");
  checkObservers(s, me, now, out);
  return out;
};

/** 'sneak' alone: go quietly from now on. With a way to go, one quiet move. */
const sneak: Handler = (s, me, args, ctx) => {
  if (args.trim() && !/^(?:around|about|quietly)$/i.test(args.trim())) return move(s, me, args, ctx, "sneak");
  const { now } = ctx, ride = rideOf(s, me);
  if (sneaking(me)) return say("You're already sneaking.", me);
  if (inFight(s, me, now)) return say("They are watching you too closely. Hide successfully first, or flee.", me);
  if (blockedBy(me, "move", now)) return say("You can't sneak anywhere while your movement is restricted.", me);
  if (ride && kindOfRide(ride).power !== "arms") return say(`There's no sneaking anywhere ${kindOfRide(ride).at} ${shortName(ride).replace(/^(?!the )/, "the ")}.`, me);
  // Already keeping low after a quiet move: carry on.
  if (concealed(s, me, now) && me.concealment!.mode === "sneaking") {
    me.concealment!.steady = true;
    s.touch(me);
    return say("You stay low, and go on sneaking.", me);
  }
  if (!stealthReady(s, me, now)) return say("Give yourself a moment before trying to sneak again.", me);
  if ((me.needs?.energy ?? 100) < s.config.stealth.sneakEnergy) return say("You're too exhausted to sneak. Rest first.", me);
  const out = say("You start sneaking.", me);
  spendEnergy(s, me, s.config.stealth.sneakEnergy, out);
  beginConcealment(s, me, "sneaking", now, true);
  checkObservers(s, me, now, out);
  return out;
};

const unsneak: Handler = (s, me) => {
  if (me.concealment?.mode !== "sneaking") return say("You aren't sneaking.", me);
  stopSneaking(s, me);
  return say("You stop sneaking.", me);
};

const rush: Handler = (s, me, args, ctx) => {
  const strain = strenuousNeedProblem(s, me); if (strain) return say(strain, me);
  if (!args.trim()) return say(`Rush whom, or which way?\n${waysTo(s, me, "rush")}`, me);
  if (typeof resolveExit(s, me, args, "go") !== "string") return move(s, me, args, ctx, "rush");
  return attackCmd(s, me, args, ctx, "rush");
};

const scan: Handler = (s, me, _args, { now }, verb) => {
  const out = new Out();
  const hidden = s.here().filter((e) => e.id !== me.id && !!e.stats && concealed(s, e, now) && (e.kind !== "player" || e.player?.online));
  const found = hidden.filter((e) => detect(s, me, e, now, out, verb === "listen" ? "hearing" : "perception"));
  out.to(me.id, found.length ? `You locate ${found.map((e) => e.name).join(", ")}.` : verb === "listen" ? "You pause and listen, but can't locate any concealed movement." : "You scan the available cover, but can't pick out anyone concealed there.");
  return out;
};

const observe: Handler = (s, me, args, ctx) => {
  if (args.trim() && !/^(around|here|carefully|the surroundings|surroundings|the area|area|the room|room)$/i.test(args.trim())) return look(s, me, args, ctx, "look");
  if (inFight(s, me, ctx.now)) return say("You can't watch the surroundings calmly while something is attacking you.", me);
  return observeArea(s, me, ctx.now, ctx.realNow);
};

const pet: Handler = (s, me, args, { now, realNow }) => {
  const q = args.trim(), nearby = visible(s, me);
  if (!q) return ask(me, "pet", "Pet which animal?", q, namesOf(nearby.filter(isAnimal)));
  const animal = q.startsWith("#") ? nearby.find(e => e.id === q.slice(1)) : s.find(q, nearby);
  if (!animal) return say(`You don't see "${q}" here to pet.`, me);
  return petAnimal(s, me, animal, now, realNow);
};

// ---------- Resting and exploring ----------

const rest: Handler = (s, me, _a, { now }, verb) => {
  if (inFight(s, me, now)) return say("Not while something is trying to kill you!", me);
  const mode = verb === "sleep" ? "sleep" : "rest";
  reveal(s, me);
  if (me.conditions?.resting === mode) return say(mode === "sleep" ? "You're already asleep. Type 'wake' to get up." : "You're already resting. Type 'stand' when you're ready.", me);
  // Somewhere to crawl into: named just now ("sleep in the trailer"), or the obvious dry place here.
  const attrs = (me.attrs ??= {}), asked = attrs.nook as Nook | undefined;
  const moved = !me.conditions?.resting;
  if (moved && asked?.at !== now) delete attrs.nook;
  if (moved && !attrs.nook && mode === "sleep") { const dry = dryNook(s, now); if (dry) attrs.nook = dry; }
  if (mode === "sleep") cancelCompression(s, me, undefined, now);
  me.conditions = { ...me.conditions, resting: mode };
  s.touch(me);
  const fireside = restingFireHours(restingFireIntervals(s), now, now + 1) > 0 ? " The fire's warmth helps you recover energy faster." : "";
  const spot = moved ? placeOf(s, me) : undefined;
  if (spot?.spot && (attrs.nook || spot.cover === "inside")) {
    const where = spot.where.replace(/^inside /, "into "), get = spot.cover === "inside" ? "climb" : "get";
    const line = mode === "sleep" ? `You ${get} ${where}${spot.cover === "inside" ? ", find somewhere to stretch out," : ", out of the weather,"} and go to sleep.` : `You ${get} ${where} and sit down.`;
    return new Out().to(me.id, line + fireside).room(`${me.name} ${get}s ${where} and ${mode === "sleep" ? "goes to sleep" : "sits down"}.`, me.id);
  }
  const note = fireside || (sheltered(s, me) ? "" : " (Out here in the open, you won't rest as well as under a roof.)");
  return new Out()
    .to(me.id, mode === "sleep" ? `${varyLine(s, me, "sleep", ["You curl up and drift off to sleep.", "You settle in and let sleep take you.", "You lie down and close your eyes."])}${note}` : `${varyLine(s, me, "rest", ["You sit down to rest.", "You settle down and give your legs a break.", "You sit and ease the weight off your feet."])}${note}`)
    .room(mode === "sleep" ? `${me.name} lies down and falls asleep.` : `${me.name} sits down to rest.`, me.id);
};

/** Nearby bodies, including the unconscious, but never an inventory item or someone out of sight. */
function aidPeople(s: AreaState, me: Entity): Entity[] {
  return apparent(s, me).filter(e => (e.kind === "npc" || e.kind === "player") && !!e.stats);
}

const wake: Handler = (s, me, args, ctx, verb) => {
  const { now } = ctx, tw = targetWords(args);
  if (!tw.self) {
    const t = s.find(tw.q, aidPeople(s, me));
    if (!t) return ask(me, "wake", "Wake whom?", args);
    if (!isAlive(t)) return say(`${capitalize(t.name)} is dead. You can't wake ${pronoun(t, "object")}.`, me);
    if (!isAwake(t, now)) return revive(s, me, `#${t.id}`, ctx, "revive");
    if (t.npc && t.attrs?.target === me.id && !t.conditions?.bound) return say(`${capitalize(t.name)} won't let you get that close.`, me);
    const sleeping = t.conditions?.resting === "sleep";
    const fallen = hasStatus(t, "knocked_down", now);
    if (!t.conditions?.resting && !fallen) return say(`${capitalize(t.name)} is awake already.`, me);
    if (!sleeping && (t.conditions?.bound || hasStatus(t, "held", now))) return say(`Free ${t.name} before helping ${pronoun(t, "object")} up.`, me);
    cancelCompression(s, me, undefined, now);
    reveal(s, me);
    const out = new Out();
    if (t.conditions) delete t.conditions.resting;
    // Waking a sleeper doesn't undo restraints or other combat conditions.
    if (fallen && !sleeping) endByCommand(s, t, "stand", now, out);
    s.touch(t);
    return out.to(me.id, sleeping ? `You gently wake ${t.name}.` : `You help ${t.name} back to ${pronoun(t, "determiner")} feet.`)
      .to(t.id, sleeping ? `${me.name} gently wakes you.` : `${me.name} helps you back to your feet.`)
      .room(sleeping ? `${me.name} wakes ${t.name}.` : `${me.name} helps ${t.name} up.`, me.id, t.id);
  }
  if (hasStatus(me, "knocked_down", now)) {
    const out = new Out();
    endByCommand(s, me, "stand", now, out);
    return out.room(`${me.name} gets back up.`, me.id);
  }
  if (!me.conditions?.resting) return say(verb === "stand" ? "You're already on your feet." : "You're already up.", me);
  const was = me.conditions.resting;
  delete me.conditions.resting;
  s.touch(me);
  return new Out().to(me.id, was === "sleep" ? "You wake and stretch." : was === "meditate" ? "You open your eyes and get up." : "You get back on your feet.")
    .room(was === "sleep" ? `${me.name} wakes up.` : `${me.name} stands up.`, me.id);
};

/** Offer useful care without guessing which treatment the player meant. */
const aid: Handler = (s, me, args, ctx) => {
  const tw = targetWords(args);
  const t = tw.self && args.trim() ? me : s.find(tw.q, aidPeople(s, me));
  if (!t) return ask(me, "aid", "Help whom?", args, aidPeople(s, me).filter(isAlive).map(e => ({ label: e.name, cmd: `aid #${e.id}` })));
  if (!isAlive(t)) return say(`${capitalize(t.name)} is dead. You can't help ${pronoun(t, "object")} recover.`, me);
  if (/\bup\b/i.test(args)) {
    if (tripOf(s, me)) return say("Stop travelling before helping someone up.", me);
    return wake(s, me, t.id === me.id ? "me" : `#${t.id}`, ctx, "wake");
  }
  const target = t.id === me.id ? "me" : `#${t.id}`;
  const approachable = !(t.npc && t.attrs?.target === me.id && isAwake(t, ctx.now) && !t.conditions?.bound);
  const options = [{ label: `Check ${t.id === me.id ? "your" : `${t.name}'s`} condition`, cmd: `diagnose ${target}` }];
  if (approachable && (!isAwake(t, ctx.now) || t.conditions?.resting === "sleep" ||
      (t.conditions?.resting || hasStatus(t, "knocked_down", ctx.now)) && !t.conditions?.bound && !hasStatus(t, "held", ctx.now))) {
    options.push({ label: !isAwake(t, ctx.now) || t.conditions?.resting === "sleep" ? `Wake ${t.name}` : `Help ${t.name} up`, cmd: `wake ${target}` });
  }
  if (approachable && (t.stats!.hp < t.stats!.maxHp || t.conditions?.bleeding)) options.push({ label: `Tend ${t.name}'s wounds`, cmd: `bandage ${target}` });
  if (t.conditions?.bound || holderOf(s, t, ctx.now)?.id === me.id) options.push({ label: `Free ${t.name}`, cmd: `free ${target}` });
  return new Out().to(me.id, showMenu(me, { title: `Help ${t.id === me.id ? "yourself" : t.name}`, options }));
};

const CAREFUL_WORDS = /\b(carefully|thoroughly|properly|everywhere|long|slowly|hard|methodically|careful|thorough)\b/g;
const QUICK_WORDS = /\b(around|about|here|area|the area|quick|quickly|briefly|room|place|this place)\b/g;

/** Turn "for a lighter", "for wood", "firewood" into a search target. */
function searchTarget(q: string): SearchOpts["target"] | undefined {
  const t = q.replace(/^for\s+/, "").replace(/^(some|any|a|an|the)\s+/, "").trim();
  if (!t) return undefined;
  const r = resourceFromWords(t);
  if (r) return { kind: "resource", id: r };
  const best = Object.entries(TEMPLATES)
    .filter(([, tp]) => tp.kind === "item" && !tp.fixed)
    .map(([id, tp]) => ({ id, tier: matchTier(tp, t) }))
    .filter((x) => x.tier >= 2)
    .sort((x, y) => y.tier - x.tier)[0];
  return best ? { kind: "item", id: best.id } : undefined;
}

function earthworkGate(s: AreaState, me: Entity, now: number): string | undefined {
  return canAct(s, me, now) ?? (onRoad(s, me) ? "Stop travelling before working with the ground or moving a body." : inFight(s, me, now) ? "Get clear of the fight first." : !lightHere(s, now) ? "You need enough light to see what you're doing." : undefined);
}
const digCmd: Handler = (s, me, args, ctx, verb) => {
  const why = earthworkGate(s, me, ctx.now);
  return why ? say(why, me) : dig(s, me, verb === "exhume" ? `up ${args}` : args, ctx.now, ctx.realNow);
};
const buryCmd: Handler = (s, me, args, ctx) => {
  const why = earthworkGate(s, me, ctx.now);
  return why ? say(why, me) : bury(s, me, args, ctx.now, visible(s, me));
};
const dumpCmd: Handler = (s, me, args, ctx) => {
  const why = earthworkGate(s, me, ctx.now); if (why) return say(why, me);
  const match = /^(.*?)\s+(?:in|into)\s+(?:the\s+)?(river|lake|sea|ocean|water)$/i.exec(args.trim());
  const body = s.find(match?.[1] ?? args.trim(), [...carriedBy(s, me), ...visible(s, me)].filter(e => isBody(e) && !e.fixed));
  return body ? dumpCorpse(s, me, body, ctx.now, match?.[2]?.toLowerCase()) : say("Dump which corpse into the water? Try 'dump corpse in river' or 'dump carcass in lake'.", me);
};

const search: Handler = (s, me, args, ctx) => {
  const { now, realNow } = ctx;
  let a = args.trim().toLowerCase().replace(/[.!?]+$/, "");
  // "search for food" (which arrives as "search food") is a search for food, not a search of somebody
  // who only half answers to "food", like a food seller: a person must be named outright.
  const personOrBox = a && !/^for\s/.test(a) && s.find(a, visible(s, me));
  if (personOrBox && (personOrBox.container || (personOrBox.kind === "npc" || personOrBox.kind === "player") && (a.startsWith("#") || matchTier(personOrBox, a) >= 4))) return loot(s, me, args, ctx, "loot");
  if (inFight(s, me, now)) return say("Not now!", me);
  const busy = me.attrs?.searching as { until: number } | undefined;
  if (busy) return say(`You're in the middle of a careful search (about ${Math.max(1, Math.ceil((busy.until - realNow) / 1000))} seconds left). 'stop' to give up.`, me);
  if (!a) return new Out().to(me.id, showMenu(me, { title: `Search ${s.area.name} how?${scarcityNote(s, now) ? ` ${mk("sys", scarcityNote(s, now))}` : ""}`, options: [...visible(s, me).filter(e => searchableNpc(e, now)).slice(0, 3).map(e => ({ label: `Search ${e.name}’s belongings`, cmd: `search #${e.id}` })), ...searchMenu(s)], hint: "Or 'search for' something." }));
  const careful = CAREFUL_WORDS.test(a);
  CAREFUL_WORDS.lastIndex = 0;
  const chop = a.startsWith("chop:");
  a = a.replace(/^chop:/, "").replace(CAREFUL_WORDS, "").replace(QUICK_WORDS, "").replace(/\s+/g, " ").trim();
  let target: SearchOpts["target"];
  if (a) {
    target = searchTarget(a);
    if (!target) return say(`You're not sure what "${a.replace(/^for\s+/, "")}" would look like. Try 'search for wood', 'search for water', or just 'search'.`, me);
  }
  const cfg = s.config.explore;
  const out = new Out();
  spendEnergy(s, me, cfg.energyCost * (careful ? 2 : 1), out);
  // Any search might turn up a hidden way.
  const help = s.groupmatesHere(me).length;
  const foundExits = ((me.attrs!.foundExits as string[] | undefined) ??= []);
  const d20 = s.rng.die(20);
  for (const x of s.area.exits) {
    const key = `${s.area.id}:${x.dir}`;
    if (!x.hidden || foundExits.includes(key) || d20 + mod(me.stats?.wits ?? 10) + help + (careful ? 5 : 0) < x.hidden.dc) continue;
    foundExits.push(key);
    s.touch(me);
    out.to(me.id, around("good", `You find a hidden way ${mk("dir", x.dir)}${x.desc ? `: ${x.desc}` : ""}!`));
    out.event({ type: "take", at: now, actor: me.id, text: `${me.name} found a hidden way ${x.dir}` });
  }
  if (careful) {
    const ms = cfg.carefulSeconds * 1000;
    (me.attrs ??= {}).searching = { until: realNow + ms, total: ms, target, chop };
    s.touch(me);
    out.room(`${me.name} starts going through the place inch by inch.`, me.id);
    return out.to(me.id, `You settle in for a careful search${target ? ` for ${target.kind === "resource" ? RESOURCES[target.id]!.label : TEMPLATES[target.id]!.name}` : ""}. It'll take about ${cfg.carefulSeconds} seconds.`);
  }
  out.room(chop ? `${me.name} chops and gathers wood.` : `${me.name} rummages through the debris.`, me.id);
  out.merge(doSearch(s, me, { target, chop }, now));
  return out;
};

/** Careful searches that have run their time (or been interrupted). Called from the area tick. */
export function finishSearches(s: AreaState, now: number, realNow: number): Out {
  const out = new Out();
  for (const p of s.onlinePlayers()) {
    const st = p.attrs?.searching as { until: number; target?: SearchOpts["target"]; chop?: boolean } | undefined;
    if (!st) continue;
    if (inFight(s, p, now) || !isAwake(p, now)) {
      delete p.attrs!.searching;
      s.touch(p);
      out.to(p.id, mk("warn", "Your search is interrupted!"));
      continue;
    }
    if (st.until > realNow) continue;
    delete p.attrs!.searching;
    s.touch(p);
    out.merge(doSearch(s, p, { target: st.target, careful: true, chop: st.chop }, now));
  }
  return out;
}

/** "auto <place>": go there without being told each step (auto-travel.ts). Alone, for wherever they're heading, or to go on after a pause. */
const autoTravel: Handler = (s, me, args, ctx) => {
  const { now, realNow } = ctx, to = args.trim().replace(/^(to|towards?)\s+/i, "");
  if (/^(stop|off|cancel|pause)$/i.test(to)) return pause(s, me, "", ctx, "pause");
  if (inFight(s, me, now)) return say("Get clear of the fight first.", me);
  if (changingCourse(s, me) && ownTrip(s, me) !== tripOf(s, me)) return say("Ask whoever is leading or driving this journey to change destination.", me);
  let out = new Out();
  if (to) {
    if (s.area.journeyStop) return say("This is a temporary stop. Use 'journey resume' to rejoin your saved route first.", me);
    const was = me.attrs?.heading;
    out = COMMANDS.navigate!(s, me, to, ctx, "navigate");
    if (me.attrs?.heading === was) return out;
  } else if (!headingOf(me)) return say("Travel where? 'auto <place>', or pick a place on the map.", me);
  else if (autoOn(me)) return say(`You're on your way to ${headingOf(me)!.label}.`, me);
  else if (restOf(me)) return resumeJourney(s, me, realNow);
  else out.to(me.id, mk("sys", `You set off for ${headingOf(me)!.label}.`));
  // Somebody else has been choosing the way.
  if (me.player?.following) out.merge(COMMANDS.unfollow!(s, me, "", ctx, "unfollow"));
  startAuto(s, me);
  return out;
};

const pause: Handler = (s, me, _a, { realNow }) => {
  if (!autoOn(me)) return say("You aren't on your way anywhere.", me);
  const out = pauseAuto(s, me, "");
  if (canJourneyStop(tripOf(s, me))) return out.merge(stopJourney(s, me, realNow));
  endTrip(s, me);
  return out;
};

/** "stop": give up a careful search (or rest). */
const stop: Handler = (s, me, _a, { now, realNow }) => {
  const pressure = new Out();
  if (cancelCompression(s, me, pressure)) return pressure;
  if (me.attrs?.searching) {
    delete me.attrs.searching;
    s.touch(me);
    return say("You give up the search.", me);
  }
  if (autoOn(me)) return pause(s, me, "", { now, realNow }, "pause");
  if (canJourneyStop(tripOf(s, me))) return stopJourney(s, me, realNow);
  if (endTrip(s, me)) return say("You stop.", me);
  if (shiftOf(me)?.area === s.area.id) return settle(s, me, now);
  if (me.conditions?.resting) return COMMANDS.wake!(s, me, "", { now: 0, realNow: 0 } as Ctx, "wake");
  if (sneaking(me)) return unsneak(s, me, "", {} as Ctx, "unsneak");
  return say("You aren't doing anything to stop.", me);
};

/** Loose firewood gathering; explicit tree and log work is handled by woodcutting.ts. */
const chop: Handler = (s, me, args, ctx, verb) => {
  const a = args.trim().toLowerCase().replace(/^(down|up)\s+/, "");
  const r = a ? resourceFromWords(a) : "wood";
  // "cut the dog", "hack at the raider": that's an attack.
  if (r !== "wood" && STYLE_VERBS[verb]) return attackCmd(s, me, args, ctx, verb);
  if (r !== "wood") return say(`You can't chop "${args.trim()}". To gather firewood: 'chop wood'.`, me);
  reveal(s, me);
  return search(s, me, `chop:for wood${/carefully|thoroughly/.test(a) ? " carefully" : ""}`, ctx, "search");
};

/** 'hack' at something that isn't a machine (hacking.ts). */
const chopWithAnything: Handler = (s, me, args, ctx, verb) => chop(s, me, args, ctx, verb);

/** "find water", "gather wood", "forage": search for something. */
const find: Handler = (s, me, args, ctx, verb) => {
  const a = args.trim();
  if (!a) return search(s, me, verb === "forage" ? "for plants" : "", ctx, "search");
  return search(s, me, `for ${a.replace(/^for\s+/i, "")}`, ctx, "search");
};

// ---------- Handling objects ----------

const drag: Handler = (s, me, args, ctx, verb) => {
  const { now } = ctx;
  const away = /^(.+?)\s+(?:in)?to\s+(?:safety|(?:somewhere|a|some)\s+safe(?:\s+place)?)$/i.exec(args.trim());
  if (away) args = away[1]!;
  const words = args.trim().split(/\s+/);
  const last = (words[words.length - 1] ?? "").toLowerCase();
  const dir = DIRS[last];
  const what = (dir ? words.slice(0, -1) : words).join(" ").replace(/\b(to|toward|towards)$/i, "").trim();
  if (!what) return ask(me, verb === "drag" ? "drag" : verb, `${capitalize(verb)} what?`);
  const t = s.find(what, visible(s, me));
  if (!t) return say(`You don't see "${what}" here.`, me);
  if (t.kind === "player") return haul(s, me, t, away ? "safety" : dir, ctx);
  const movableNpc = t.kind === "npc" && (!isAwake(t, now) || t.conditions?.bound || !isAlive(t));
  if (t.kind === "npc" && !movableNpc) return say(`${capitalize(t.name)} won't let you push them around.`, me);
  if (t.fixed) return say(`${capitalize(t.name)} won't budge.`, me);
  if (!dir) {
    if (verb === "drag") return ask(me, `drag ${what}`, `Drag it which way?\n${waysTo(s, me, `drag ${what}`)}`);
    return new Out().to(me.id, `You ${verb} ${t.name} a little way across the ground.`).room(`${me.name} ${verb}s ${t.name} around.`, me.id);
  }
  const exit = s.area.exits.find((x) => x.dir === dir);
  if (!exit) return say("You can't go that way.", me);
  const tired = travelBlock(s, me);
  if (tired) return say(tired, me);
  const helpers = s.groupmatesHere(me);
  if (exit.needsPeople && helpers.length + 1 < exit.needsPeople) return say(`The way ${dir} is blocked. It needs ${exit.needsPeople} people in your group.`, me);
  const weight = (t.item?.weight ?? Number(t.attrs?.weight ?? (t.stats?.maxHp ?? 10) * 3)) + s.carried(t.id);
  const limit = s.capacity(me) * 2 * (1 + helpers.length);
  if (weight > limit) return say(`${capitalize(t.name)} is too heavy to drag${helpers.length ? "" : " alone. Get your group to help"}.`, me);
  const out = new Out();
  spendEnergy(s, me, (s.config.energy.perMove + (s.area.outdoor ? s.config.energy.outdoorExtra : 0)) * 2, out);
  out.to(me.id, `You drag ${t.name} ${dir}.`);
  out.room(`${me.name} drags ${t.name} away ${dir}.`, me.id);
  out.transfers.push({ entity: t.id, to: exit.to, dir, how: "dragged", by: me.name });
  out.transfers.push({ entity: me.id, to: exit.to, dir });
  out.event({ type: "leave", at: now, actor: me.id, target: t.id, text: `${me.name} dragged ${t.name} ${dir}`, data: { to: exit.to } });
  return out;
};

/** Get a player who's out cold away from here: the same as walking, with more to carry. */
function haul(s: AreaState, me: Entity, t: Entity, way: Direction | "safety" | undefined, ctx: Ctx): Out {
  const { now } = ctx;
  if (t.id === me.id) return say("You're already coming with you.", me);
  if (isAwake(t, now)) return say(`${t.name} can walk. Ask them to 'follow' you.`, me);
  if ((me.player?.hostileUntil ?? 0) > now && !(me.player!.group && me.player!.group === t.player?.group)) return say(`After what you've been up to, nobody's going to let you drag ${t.name} off.`, me);
  if (inFight(s, me, now) && blockedBy(me, "flee", now)) return say("You can't get hold of them like this.", me);
  let dir = way === "safety" ? undefined : way;
  if (way === "safety") {
    if (s.area.safe) return say("You're both somewhere safe already.", me);
    dir = nearestSafe(s, me, now)?.first?.dir;
    if (!dir) return say("You can't think of anywhere safe to go from here.", me);
  }
  if (!dir) return ask(me, `drag ${t.name}`, `Drag ${t.name} which way?\n${s.area.safe ? "" : `${mk("cmd", `drag ${t.name} to safety`)} `}${waysTo(s, me, `drag ${t.name}`)}`);
  (me.attrs ??= {}).hauling = t.id;
  const fresh = ownTrip(s, me)?.until;
  const out = move(s, me, dir, ctx, "haul");
  const trip = ownTrip(s, me);
  const went = out.transfers.find((x) => x.entity === me.id);
  if (!went) {
    if (trip?.goal.kind === "way" && trip.goal.verb === "haul") {
      if (trip.until !== fresh) {
        out.to(me.id, `You get ${t.name} under the arms and start dragging.`).to(t.id, `${me.name} gets you under the arms and starts dragging.`)
          .room(`${me.name} gets ${t.name} under the arms and starts dragging.`, me.id, t.id);
      }
    } else delete me.attrs.hauling;
    return out;
  }
  delete me.attrs.hauling;
  dismount(s, t, now);
  endTrip(s, t);
  s.touch(t);
  // After whoever has hold of them, so they're there to be seen doing it.
  out.transfers.push({ entity: t.id, to: went.to, dir, how: "dragged", by: me.name });
  if (lookupArea(went.to)?.safe) {
    const saved = me.attrs.savedAt as number | undefined;
    if (saved !== undefined && now - saved < FIRST_AID.thanksHours * HOUR) return out;
    me.attrs.savedAt = now;
    out.merge(grantXp(s, me, s.config.knockout.rescue.dragXp, " for getting a friend to safety"));
    recordDeed(s, me, "kindness", `dragged ${t.name} to safety`, FIRST_AID.deed, now);
  } else me.attrs.woke = mk("cmd", `drag ${t.name} to safety`);
  return out;
}

const throwCmd: Handler = (s, me, args, ctx) => {
  const { now, realNow } = ctx;
  const m = /^(.+?)(?:\s+(?:at|to|towards?|into)\s+(.+))?$/i.exec(args.trim());
  if (!m || !m[1]) return ask(me, "throw", "Throw what?");
  let what = m[1];
  let at = m[2]?.trim();
  // "throw knife north"
  const tail = what.split(/\s+/);
  if (!at && tail.length > 1 && DIRS[tail[tail.length - 1]!.toLowerCase()]) {
    at = tail.pop()!;
    what = tail.join(" ");
  }
  const item = s.find(what, carriedBy(s, me));
  if (!item) return say("You aren't carrying that.", me);
  if ((item.item?.weight ?? 0) > s.capacity(me) / 3) return say(`${capitalize(item.name)} is too heavy to throw.`, me);
  const out = new Out();
  // Throwing something at somebody is an attack, and may be a surprise; anything else gives you away.
  const mark = at && !DIRS[at.toLowerCase()] ? s.find(at, visible(s, me).filter((e) => e.kind !== "item")) : undefined;
  if (!mark) reveal(s, me);
  s.unequipIfNeeded(me.id, item.id);
  const dir = at ? DIRS[at.toLowerCase()] : undefined;
  if (dir) {
    const exit = s.area.exits.find((x) => x.dir === dir);
    if (!exit || exit.needsPeople) {
      item.loc = { area: s.area.id };
      respectPlayerItem(s, me, item);
      s.touch(item);
      return out.to(me.id, `You throw ${item.name} ${dir}, but it bounces back and lands at your feet.`).room(`${me.name} throws ${item.name}, which bounces back.`, me.id);
    }
    item.loc = { area: s.area.id };
    out.to(me.id, `You hurl ${item.name} ${dir}.`).room(`${me.name} hurls ${item.name} ${dir}.`, me.id);
    out.transfers.push({ entity: item.id, to: exit.to, dir, how: "thrown" });
    return out;
  }
  const steady = mark ? recoveryLeft(s, me, realNow) > 0 ? 0 : useAim(s, me, { target: mark.id, by: item.id }, realNow) : 0;
  item.loc = { area: s.area.id };
  item.updatedAt = now;
  respectPlayerItem(s, me, item);
  s.touch(item);
  if (!at) return out.to(me.id, `You toss ${item.name} aside.`).room(`${me.name} tosses ${item.name} aside.`, me.id);
  const t = mark;
  if (!t) return out.to(me.id, `You throw ${item.name} at nothing in particular. It lands nearby.`);
  const block = pvpBlock(s, me, t);
  if (block) {
    item.loc = { in: me.id };
    return say(block, me);
  }
  const busy = queueNext(s, me, realNow, `throw #${item.id} at #${t.id}`, `throw ${item.name} at ${t.name}`, t);
  if (busy) {
    item.loc = { in: me.id };
    return busy;
  }
  (me.attrs ??= {}).lastAttackAt = realNow;
  out.merge(attack(s, me, t, now, { thrown: item, aim: steady }));
  me.player!.combatTarget = { id: t.id, area: s.area.id };
  if (s.entities.has(t.id) && isAlive(t) && isAwake(t, now) && !t.conditions?.bound && t.kind === "npc") {
    if (t.npc?.skittish && !holderOf(s, t, now) && s.rng.next() < s.config.hunting.preyBoltChance) {
      if (wildlifeProfile(t)) out.merge(scatterWildlife(s, t, now, realNow, me));
      else { out.room(`${capitalize(t.name)} bolts and vanishes into the ruins.`); s.remove(t.id); }
    } else if (!t.npc?.skittish) out.merge(npcTurn(s, t, now, realNow));
  }
  return out;
};

const openClose: Handler = (s, me, args, _ctx, verb) => {
  const tactical = TACTICS.intercept(verb, s, me, args, _ctx);
  if (tactical) return tactical;
  const opening = verb === "open" || verb === "unlock";
  const c = s.find(args.trim(), [...visible(s, me), ...carriedBy(s, me)]);
  if (!args.trim()) return ask(me, verb, `${capitalize(verb)} what?`);
  if (c && opening && isCargo(c)) return c.loc.area && c.attrs!.runner !== me.name ? say("It's got somebody's name on it, and it isn't yours.", me) : openCargo(s, me, c, _ctx.now);
  if (!c) return say(`You don't see "${args.trim()}" here.`, me);
  if (!c.container) return say(`You can't ${verb} ${c.name}.`, me);
  if (c.excavation) {
    if (opening) return say(stashLock(c, me) ?? "This hole is already open.", me);
    const why = earthworkGate(s, me, _ctx.now);
    return why ? say(why, me) : fillHole(s, me, `#${c.id}`);
  }
  if (stashLock(c, me)) return say(stashLock(c, me)!, me);
  if (!!c.container.closed === !opening) return say(`${capitalize(c.name)} is already ${opening ? "open" : "closed"}.`, me);
  c.container.closed = !opening;
  s.touch(c);
  const inside = opening ? s.contents(c.id) : [];
  const peek = opening ? (inside.length ? ` Inside: ${stackLabels(inside.map(itemLabel)).join(", ")}.` : " It's empty.") : "";
  return new Out().to(me.id, `You ${verb} ${c.name}.${peek}`).room(`${me.name} ${opening ? "opens" : "closes"} ${c.name}.`, me.id);
};

// ---------- Hunting, butchering, cooking, fishing ----------

const ANIMAL_ROLES = new Set(["prey", "predator", "livestock"]);

function hasBlade(s: AreaState, me: Entity): Entity | undefined {
  return findWith(carriedBy(s, me), "blade", me.equipment?.weapon);
}

export function hasFire(s: AreaState): boolean {
  // A fire is a state, not a capability: a burnt-out campfire keeps its template but loses attrs.fire.
  return cookingFireHere(s);
}

const onRoad = (s: AreaState, me: Entity) => { const trip = tripOf(s, me); return !!trip && !staysPut(trip); };
/** Brief roadside cooking uses fuel and ignition carried with you, never the departure area's fire. */
export function cookingHeat(s: AreaState, me: Entity): boolean {
  return onRoad(s, me) ? isLongTrip(tripOf(s, me)) && s.countOf(me.id, "firewood") > 0 && !!findWith(carriedBy(s, me), "ignite") : hasFire(s);
}
export const lightMeal = (recipe: CookingRecipe): boolean => recipe.uses.length <= 4 && recipe.servings <= 3;
export const lightCraft = (recipe: Recipe): boolean => !recipe.place && !recipe.fire && !recipe.station && (recipe.people ?? 1) <= 1
  && recipe.uses.length <= 6 && (TEMPLATES[recipe.makes]?.item?.weight ?? Infinity) <= 1 && !isBatch(recipe.makes);
/** Seated work can use both hands, but still needs to fit in a lap and use no fixed facilities. */
export const passengerCraft = (recipe: Recipe): boolean => !recipe.place && !recipe.fire && !recipe.station && (recipe.people ?? 1) <= 1
  && recipe.uses.length <= 8 && (TEMPLATES[recipe.makes]?.item?.weight ?? Infinity) <= 2;
export function travelCraftAllowed(s: AreaState, me: Entity, recipe: Recipe): boolean {
  if (!onRoad(s, me)) return true;
  const work = travelWork(s, me);
  return work === "riding" ? passengerCraft(recipe) : work === "walking" && isLongTrip(tripOf(s, me)) && lightCraft(recipe);
}
/** Fire, water collection and a simple food trap remain recovery options even when weakened. */
export const strenuousCraft = (recipe: Recipe): boolean => !lightCraft(recipe) && !TEMPLATES[recipe.makes]?.food && !["campfire", "rain_barrel", "snare"].includes(recipe.makes);

const hunt: Handler = (s, me, args, ctx, verb) => {
  const { now } = ctx;
  if (inFight(s, me, now)) return say("You're a little busy being hunted yourself!", me);
  const q = args.trim().toLowerCase();
  const animals = visible(s, me).filter((e) => e.npc && ANIMAL_ROLES.has(e.npc.role ?? "") && isAlive(e) && !e.npc.owner);
  // Keep after the animal you're already chasing, if it's still here.
  const chasing = animals.find((a) => a.attrs?.hitBy && (a.attrs.hitBy as Record<string, number>)[me.id] !== undefined);
  let t = q ? (chasing && s.find(q, [chasing]) ? chasing : s.find(q, animals)) : chasing ?? animals.find((a) => a.npc?.role === "prey") ?? animals[0];
  const out = new Out();
  if (!t) {
    // Nothing in sight: follow tracks.
    if (s.area.safe) return say("There's no game in sight here. Look for tracks outside the settlement.", me);
    const wild = (s.area.spawns ?? [])
      .map((sp, i) => ({ sp, i }))
      .filter(({ sp }) => sp.wildlife && (!q || TEMPLATES[sp.template]!.keywords.some((k) => k.startsWith(q))));
    if (!wild.length) {
      return say(q ? `There's no sign of any ${q} around here.` : "There's no game to hunt here. Try open country: fields, riverbanks, old bridges.", me);
    }
    spendEnergy(s, me, s.config.hunting.energyCost, out);
    const live = wild.filter(({ i, sp }) => Math.floor(s.populations[i] ?? sp.wildlife!.capacity) >= 1);
    if (!live.length) {
      return out.to(me.id, "You find old tracks, but this area has been hunted out. Give it a few days and the animals will come back.");
    }
    const available = live.filter(({ i }) => wildlifeSlots(s, i, now) > 0);
    if (!available.length) return out.to(me.id, "You find signs, but the animals are out of reach or already nearby. Try 'tracks', 'scan', or following a trail to another area.");
    const help = s.groupmatesHere(me).length;
    if (s.rng.die(20) + mod(me.stats?.wits ?? 10) + skillBonus(s, me, "survival") + help + Math.max(0, ...carriedBy(s, me).map((i) => Number(i.attrs?.huntBonus ?? 0))) + conditions(s, now).track < s.config.hunting.trackDc) {
      practice(s, me, "survival", now, out, false);
      return out.to(me.id, `You follow tracks for a while${help ? " with your group" : ""}, but lose them. Try again.`);
    }
    const pick = s.rng.pick(available)!;
    t = s.spawn(pick.sp.template, { area: s.area.id }, now);
    t.npc!.spawnedBy = `${s.area.id}:${pick.i}`;
    beginConcealment(s, me, "sneaking", now);
    const noticed = detect(s, t, me, now, out);
    if (!noticed) (me.attrs ??= {}).stalking = t.id;
    if (me.player) me.player.combatTarget = { id: t.id, area: s.area.id }; // ready to aim at
    practice(s, me, "survival", now, out);
    practice(s, me, "stealth", now, out, !noticed);
    s.touch(me);
    out.room(`${me.name} creeps off through the undergrowth.`, me.id);
    return out.to(me.id, `You pick up a trail and creep up on ${t.name}. ${noticed ? "It notices your approach." : "It hasn't noticed you."}`);
  }
  // Something in sight: strike (from cover, if it hasn't noticed you yet).
  if (verb === "stalk") {
    if (!stealthReady(s, me, now)) return say("Give yourself a moment before stalking again.", me);
    if ((me.needs?.energy ?? 100) < s.config.hunting.energyCost) return say("You're too exhausted to stalk anything.", me);
    spendEnergy(s, me, s.config.hunting.energyCost, out);
    beginConcealment(s, me, "sneaking", now);
    checkObservers(s, me, now, out);
    if (!canSee(s, t, me, now)) (me.attrs ??= {}).stalking = t.id;
    if (me.player) me.player.combatTarget = { id: t.id, area: s.area.id };
    return out.to(me.id, `You approach ${t.name} cautiously. Take ${mk("cmd", "aim")}, or ${mk("cmd", `attack ${t.keywords[0]}`)} when you're ready.`);
  }
  return attackEntity(s, me, t, ctx, "hunt");
};

const tracks: Handler = (s, me, args, { now }) => trackWildlife(s, me, args, now);

/** Yield-bearing remains, including authored bodies without decay metadata. Shared with the picker. */
export function carvingTargets(s: AreaState, me: Entity): Entity[] {
  return visible(s, me).filter(e => e.kind === "item" && e.attrs?.yields && Object.keys(e.attrs.yields as object).length);
}

const carve: Handler = (s, me, args, { now }, verb) => {
  const v = verb === "skin" ? "skin" : "butcher";
  const pool = carvingTargets(s, me);
  const t = args.trim() ? s.find(args.trim(), pool) : pool[0];
  if (!t) {
    if (!pool.length) return say(`There's nothing here to ${v}.`, me);
    return ask(me, v, `${capitalize(v)} what?`, args);
  }
  const blade = hasBlade(s, me);
  if (!blade) return say(needMessage("blade", `${v} anything`), me);
  const y = t.attrs!.yields as Record<string, number>;
  const fresh = freshCorpse(s, t, now);
  const kinds = v === "skin" ? ["hide", "feather"] : Object.keys(y);
  const helpers = s.groupmatesHere(me);
  const got: string[] = [];
  const yielded: Record<string, number> = {};
  let spoiled = false;
  for (const k of kinds) {
    let n = y[k];
    if (!n || !TEMPLATES[k]) continue;
    delete y[k];
    if (k === "raw_meat" && s.config.hunting.meatOnlyWhenFresh && !fresh) {
      spoiled = true;
      continue;
    }
    if (k === "raw_meat" && helpers.length) n += 1; // Working together, less goes to waste.
    s.give(me, k, now, n);
    yielded[k] = n;
    got.push(`${n > 1 ? `${n} x ` : ""}${TEMPLATES[k]!.name}`);
  }
  s.touch(t);
  const out = new Out();
  if (!got.length) {
    out.to(me.id, spoiled ? `The meat on ${t.name} has gone bad. The hide and bones are still good.` : `There's nothing left on ${t.name} to ${v}.`);
    offerLoot(s, me, lootItems(s, t), out, `From ${t.name}`);
    return out;
  }
  out.to(me.id, `You ${v} ${t.name} with ${blade.name}${helpers.length ? ", your group lending a hand" : ""} and get: ${got.join(", ")}.${spoiled ? " (The meat had gone bad.)" : ""}`);
  out.room(`${me.name} ${v === "skin" ? "skins" : "butchers"} ${t.name}.`, me.id);
  changeHygiene(s, me, 5, 25);
  practice(s, me, "survival", now, out);
  const subjectName = String(t.attrs?.wasName ?? t.name.replace(/^the (?:carcass|corpse) of /, ""));
  out.event({ type: "craft", at: now, actor: me.id, target: t.id, text: `${me.name} ${v === "skin" ? "skinned" : "butchered"} ${t.name}`,
    data: { action: v, fresh, yielded, subjectName, subject: { id: t.id, name: subjectName, animal: true, aggressive: false },
      participants: [me, ...helpers].map(p => ({ id: p.id, name: p.name, player: !!p.player })) } });
  const leftovers = lootItems(s, t);
  if (!Object.keys(y).length) {
    for (const c of s.contents(t.id)) {
      c.loc = { area: s.area.id };
      s.touch(c);
    }
    s.remove(t.id);
    out.to(me.id, "Nothing useful is left of it.");
  }
  offerLoot(s, me, leftovers, out, `From ${t.name}`);
  return out;
};

export function mealIngredients(s: AreaState, me: Entity, recipe: CookingRecipe, accept?: (item: Entity) => boolean) {
  const needs = new Map<string, number>();
  for (const id of recipe.uses) needs.set(id, (needs.get(id) ?? 0) + 1);
  return [...needs].map(([id, qty]) => ({ id, qty, have: ingredientCount(s, me, id, accept) }));
}

function ingredientName(id: string, qty: number): string {
  return `${qty} × ${TEMPLATES[id]!.name.replace(/^(a|an|the) /, "")}`;
}

/** Ingredient lists name a meal without requiring the player to know its recipe name. */
function mealFromIngredients(q: string): { matches: CookingRecipe[]; problem?: string; named?: { ids: string[]; qty: number }[] } | undefined {
  if (!/(?:,|\+|&|\band\b|\bwith\b)/.test(q)) return undefined;
  const parts = q.split(/\s*(?:,|\+|&|\band\b|\bwith\b)\s*/).filter(Boolean);
  if (parts.length < 2) return { matches: [], problem: "Name at least two ingredients, like 'cook beans and potatoes'." };
  const numbers: Record<string, number> = { one: 1, two: 2, three: 3, four: 4 };
  const ingredients: { ids: string[]; qty: number }[] = [];
  for (const part of parts) {
    const count = /^(\d+|one|two|three|four)\s+(.+)$/.exec(part);
    const qty = count ? numbers[count[1]!] ?? Number(count[1]) : 1;
    const name = count ? count[2]! : part;
    // Compare all item templates so explicit qualifiers like 'murky water' or 'grilled fish'
    // cannot be silently dropped to make an incompatible ingredient fit a recipe.
    // Unqualified fish means the fresh catch; prepared fish needs its preparation named.
    const ranked = Object.entries(TEMPLATES).filter(([id, t]) => t.kind === "item" && (name !== "fish" || id === "fish"))
      .map(([id, t]) => ({ id, tier: matchTier(t, name) })).filter((m) => m.tier >= 3);
    const best = Math.max(...ranked.map((m) => m.tier));
    if (!ranked.length || !Number.isInteger(qty) || qty < 1) {
      return { matches: [], problem: `I don't recognise "${part}" as a cooking ingredient.` };
    }
    ingredients.push({ ids: ranked.filter((m) => m.tier === best).map((m) => m.id), qty });
  }
  const matches = COOKING_RECIPES.filter((r) => {
    // Assign every named ingredient to a distinct part of the recipe. This also handles
    // repeated ingredients and broad names without counting the same unit twice.
    const remaining = new Map<string, number>();
    for (const id of r.uses) remaining.set(id, (remaining.get(id) ?? 0) + 1);
    const fits = (index: number): boolean => {
      const ingredient = ingredients[index];
      if (!ingredient) return true;
      for (const id of ingredient.ids) {
        const have = remaining.get(id) ?? 0;
        if (have < ingredient.qty) continue;
        remaining.set(id, have - ingredient.qty);
        const matched = fits(index + 1);
        remaining.set(id, have);
        if (matched) return true;
      }
      return false;
    };
    return fits(0);
  });
  return { matches, named: ingredients };
}

function cookingRecipes(s: AreaState, me: Entity, filter = ""): string {
  const bare = (id: string, qty: number) => `${qty > 1 ? `${qty}× ` : ""}${TEMPLATES[id]!.name.replace(/^(a|an|the) /, "")}`;
  const words = filter.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const selected = COOKING_RECIPES.filter(r => {
    if (onRoad(s, me) && !lightMeal(r)) return false;
    const text = [r.id.replace(/_/g, " "), ...r.keywords, r.desc, ...r.uses.flatMap(id => [TEMPLATES[id]!.name, ...TEMPLATES[id]!.keywords])].join(" ").toLowerCase();
    return words.every(word => text.includes(word));
  });
  const lines = selected.map((r) => {
    const ingredients = mealIngredients(s, me, r);
    const ready = ingredients.every((i) => i.have >= i.qty);
    const parts = ingredients.map((i) => i.have >= i.qty ? mk("good", `✓ ${bare(i.id, i.qty)}`) : bare(i.id, i.qty));
    const meal = TEMPLATES[r.makes]!, food = meal.food!;
    const signed = (n: number) => `${n >= 0 ? "+" : ""}${n}`;
    const effects = ((meal.attrs?.effects ?? []) as { status: string }[]).map(e => STATUSES[e.status]).filter(e => !!e)
      .map(e => `${e.name} (${e.minutes} minutes): ${e.note}`);
    return { ready, text: `  ${mk("cmd", `cook ${r.keywords[0]}`)} (${cookingYield(r)}): ${parts.join(", ")}\n    Per serving: ${food.nutrition} food, ${signed(food.water)} water, ${signed(food.energy ?? 0)} energy.${effects.length ? ` ${effects.join(" ")}` : ""}` };
  });
  const block = (title: string, list: { text: string }[]) => list.length ? [mk("head", title), ...list.map((l) => l.text)] : [];
  return [...block("You can cook now", lines.filter((l) => l.ready)), ...block(lines.some((l) => l.ready) ? "You also know" : "Meals you know", lines.filter((l) => !l.ready)),
    ...(lines.length ? [] : ["No meals match that filter."]),
    `Filter by meal, ingredient or benefit: '${mk("cmd", "cook recipes meat")}' or '${mk("cmd", "cook recipes trail fuel")}'.`,
    `To dry raw meat into jerky, use '${mk("cmd", "cook jerky")}' at a drying rack with salt. For all timed batches: '${mk("cmd", "preserve recipes")}'.`,
    ...(onRoad(s, me) ? ["On a long journey, simple meals use carried ingredients, one firewood per batch and an ignition tool. Larger meals and preservation need a proper stop."] : hasFire(s) ? [] : ["You need a fire to cook on."])].join("\n");
}

/** "cook rabbit" with the whole rabbit lying there. */
function rawBody(s: AreaState, me: Entity, q: string): string | undefined {
  const body = q ? s.find(q, [...carriedBy(s, me), ...visible(s, me)].filter((e) => e.kind === "item" && e.attrs?.yields)) : undefined;
  return body && `${capitalize(body.name)} needs butchering first.`;
}

/** Level at which a cook stops needing recipes. */
const IMPROVISE_AT = 2;

/** 'cook beans and jerky' with no recipe for it: a practised cook makes a stew of whatever there is. */
function improvise(s: AreaState, me: Entity, named: { ids: string[]; qty: number }[], now: number, accept?: (item: Entity) => boolean): Out | undefined {
  if (skillPower(s, me, "cooking") < IMPROVISE_AT || named.length < 2) return undefined;
  const needs = named.map(({ ids, qty }) => ({ id: ids.find((id) => ingredientCount(s, me, id, accept) >= qty) ?? ids[0]!, qty }));
  if (new Set(needs.map((n) => n.id)).size < needs.length) return undefined;
  const edible = (id: string) => { const f = TEMPLATES[id]!.food; return (!!f && f.nutrition > 0 && !f.drink && !f.alcohol) || !!COOKS[id]; };
  if (!needs.every((n) => edible(n.id))) return undefined;
  const short = needs.filter((n) => ingredientCount(s, me, n.id, accept) < n.qty);
  if (short.length) return say(`You could make something of that, but you still need: ${short.map((n) => ingredientName(n.id, n.qty - ingredientCount(s, me, n.id))).join("; ")}.`, me);
  const count = needs.reduce((n, x) => n + x.qty, 0), servings = Math.min(6, count);
  const sum = (k: "nutrition" | "water" | "energy") => needs.reduce((n, x) => n + x.qty * Number((TEMPLATES[COOKS[x.id] ?? x.id]!.food as unknown as Record<string, number> | undefined)?.[k] ?? 0), 0);
  // Nothing dangerous cooks out: a bad mushroom is still a bad mushroom.
  const bad = needs.filter((n) => !COOKS[n.id]).flatMap((n) => (TEMPLATES[n.id]!.attrs?.effects as { status: string; chance: number }[] | undefined) ?? []);
  const sourceFish = cookingFish(s, me, needs, accept);
  consumeIngredients(s, me, needs, accept);
  const what = needs.slice(0, 2).map((n) => TEMPLATES[n.id]!.keywords[0]!.replace(/s$/, "")).join(" and ");
  let meal!: Entity;
  for (let i = 0; i < servings; i++) {
    meal = s.give(me, "improvised_stew", now);
    meal.name = `a bowl of ${what} stew`;
    meal.food = { nutrition: Math.round(sum("nutrition") / servings * 1.1), water: 10 + Math.round(sum("water") / servings), energy: Math.round(sum("energy") / servings * 1.1) };
    if (bad.length) (meal.attrs ??= {}).effects = bad;
    improveMade(s, me, meal, "cooking");
    nameFishMeal(s, meal, sourceFish);
  }
  const out = new Out();
  practice(s, me, "cooking", now, out);
  return out.to(me.id, `There's no recipe for it. You make it up as you go, tasting, and end up with ${servings} bowls of ${what} stew.`)
    .room(`${me.name} makes something up out of ${what}, and it smells better than it should.`, me.id)
    .event({ type: "craft", at: now, actor: me.id, target: meal.id, text: `${me.name} cooked ${servings} servings of ${what} stew` });
}

const cook: Handler = (s, me, args, ctx) => {
  const { now } = ctx;
  const q = args.trim().toLowerCase().replace(/[.!?]+$/, "").replace(/^(a|an|the)\s+/, "");
  const menu = /^(?:recipes|list|menu|help)(?:\s+(.*))?$/.exec(q);
  if (menu) return say(cookingRecipes(s, me, fishCookingQuery(menu[1] ?? "").query), me);
  const road = onRoad(s, me);
  if (road && !isLongTrip(tripOf(s, me))) return say("Wait until you arrive to cook on a short trip. You're still on your way.", me);
  if (road && ["jerky", "dried jerky", "dried game jerky"].includes(q)) return say("Drying jerky needs a stationary rack. Your journey continues; 'stop' first to preserve food.", me);
  if (["jerky", "dried jerky", "dried game jerky"].includes(q)) return preserveCmd(s, me, "dried jerky", ctx, "preserve");
  if (!cookingHeat(s, me)) {
    return say(road ? "Roadside cooking needs carried firewood and an ignition tool. Your journey continues." : "You need a fire to cook on.", me);
  }
  const selection = fishCookingQuery(q), recipeQuery = selection.query;
  let recipe = COOKING_RECIPES.find((r) => r.id === recipeQuery.replace(/\s+/g, "_") || r.keywords.includes(recipeQuery) || TEMPLATES[r.makes]!.name.replace(/^(a|an|the) /, "") === recipeQuery);
  const combination = recipe ? undefined : mealFromIngredients(recipeQuery);
  if (combination) {
    if (combination.problem) return say(`${combination.problem} Try '${mk("cmd", "cook recipes")}'. No ingredients used.`, me);
    const made = combination.matches.length || road ? undefined : improvise(s, me, combination.named ?? [], now, selection.accept);
    if (made) return made;
    if (!combination.matches.length) return say(`You don't know a meal using that combination. Try '${mk("cmd", "cook recipes")}' for ingredients that go together. No ingredients used.`, me);
    if (combination.matches.length > 1) return say(`Those ingredients could make more than one meal. Choose ${combination.matches.map((r) => `'cook ${r.keywords[0]}'`).join(" or ")}. No ingredients used.`, me);
    recipe = combination.matches[0];
  }
  if (recipe) {
    if (road && !lightMeal(recipe)) return say("That meal needs a proper cooking stop. Simple meals with up to four ingredients work along a long journey; 'cook recipes' lists them.", me);
    const ingredients = mealIngredients(s, me, recipe, selection.accept);
    const missing = ingredients.filter((i) => i.have < i.qty);
    if (missing.length) return say(`To cook ${selection.accept ? q : recipe.keywords[0]}, you still need: ${missing.map((i) => `${ingredientName(i.id, i.qty - i.have)} (have ${i.have}/${i.qty})`).join("; ")}.${selection.accept ? " The named fish must be among your ingredients." : ""} No ingredients used.`, me);
    // Check the whole batch before consuming anything. Use held ingredients before shared ground supplies.
    const sourceFish = cookingFish(s, me, ingredients, selection.accept);
    consumeIngredients(s, me, ingredients, selection.accept);
    if (road) s.consume(me.id, "firewood", 1);
    let meal!: Entity;
    // A good cook stretches it now and then.
    const extra = skillPower(s, me, "cooking") > 0 && s.rng.next() < skillEdge(s, me, "cooking") * 0.05 ? 1 : 0;
    const servings = recipe.servings + extra;
    for (let n = 0; n < servings; n++) { meal = s.give(me, recipe.makes, now); improveMade(s, me, meal, "cooking"); nameFishMeal(s, meal, sourceFish); }
    const dish = sourceFish?.species.length ? meal.name.replace(/^(?:a|an|the) (?:(?:serving|bowl|plate|cup) of )?/, "") : recipe.keywords[0];
    const out = new Out();
    practice(s, me, "cooking", now, out);
    return out.to(me.id, `You cook ${dish} over the fire and pack ${cookingYield(recipe, servings)} to eat or share.${extra ? " You got one more out of it than anyone had a right to." : ""} ${varyLine(s, me, "cooking", ["You portion it out carefully.", "You let it cool a little before packing it away.", "You make sure every last bit goes into a serving.", "You tidy the cooking spot before moving on."])}` +
      (combination ? ` Ingredients used: ${ingredients.map((i) => ingredientName(i.id, i.qty)).join(", ")}.` : ""))
      .room(`${me.name} cooks ${dish}; the smell drifts across the fire.`, me.id)
      .event({ type: "craft", at: now, actor: me.id, target: meal.id, text: `${me.name} cooked ${cookingYield(recipe, servings)} of ${dish}` });
  }
  // Raw food in your pack, or lying right here (butchered on the ground).
  const raw = [...carriedBy(s, me), ...(road ? [] : s.here().filter((e) => e.kind === "item" && !e.fixed))].filter((i) => i.template && COOKS[i.template] && (!selection.accept || selection.accept(i)));
  if (!raw.length) return say(rawBody(s, me, q) ?? `You have nothing raw to cook. Meals are in ${mk("cmd", "cook recipes")}.`, me);
  const items = q === "all" || q === "everything" ? raw : [recipeQuery === "grilled fish" ? raw.find(i => i.template === "fish") : q ? s.find(q, raw) : raw[0]].filter((x): x is Entity => !!x);
  if (!items.length) return say(rawBody(s, me, q) ?? `You don't have that to cook. Meals are in ${mk("cmd", "cook recipes")}.`, me);
  if (road) s.consume(me.id, "firewood", 1);
  const out = new Out();
  const made: string[] = [];
  for (const i of items) {
    const sourceFish = fishOrigins([i]);
    const to = COOKS[i.template!]!;
    const onGround = i.loc.area === s.area.id;
    if (!onGround) s.consumeItem(me.id, i);
    else if ((i.item?.qty ?? 1) > 1) { i.item!.qty! -= 1; s.touch(i); } else s.remove(i.id);
    const cooked = s.give(me, to, now);
    if (i.quality) { applyQuality(cooked, i.quality.tier, i.quality.level, "cooking"); s.touch(cooked); }
    improveMade(s, me, cooked, "cooking");
    nameFishMeal(s, cooked, sourceFish);
    made.push(cooked.name);
  }
  out.to(me.id, `You cook over the fire and end up with ${made.join(", ")}. ${varyLine(s, me, "cooking", ["It smells wonderful.", "You turn it away from the heat and let it cool.", "You check that it's cooked through before packing it away.", "You take a moment to enjoy the smell of a cooked meal."])}`);
  out.room(`The smell of cooking drifts over from ${me.name}'s fire.`, me.id);
  practice(s, me, "cooking", now, out);
  return out;
};

const preserveCmd: Handler = (s, me, args, ctx) => preserve(s, me, `preserve ${args.trim().toLowerCase().replace(/[.!?]+$/, "")}`, ctx.now, {
  blocked: () => canAct(s, me, ctx.now), fighting: () => inFight(s, me, ctx.now), run: line => runCommand(s, me, line, ctx),
})!;

const distillCmd: Handler = (s, me, args, { now }) => distill(s, me, args.trim().toLowerCase().replace(/[.!?]+$/, ""), now, hasFire(s));

const brew: Handler = (s, me, args, { now }) => {
  const q = args.trim().toLowerCase().replace(/[.!?]+$/, "");
  if (!q || ["recipes", "list", "help"].includes(q)) return say(
    "Brewing: at a fire, use one ingredient serving and one bottle of filtered water to make two cups.\n" +
    BREWS.map((r) => `  brew ${r.id}: ${ingredientCount(s, me, r.ingredient)} ingredient servings available`).join("\n") +
    `\nFiltered water: ${ingredientCount(s, me, "water_bottle")}. Ingredients can be carried, in worn bags, or loose here.\n\n${productionRecipes(s, me)}\nFor still recipes: distill recipes.`, me);
  const batch = ferment(s, me, q, now);
  if (batch) return batch;
  const candidates = BREWS.filter((r) => r.id === q || r.ingredient === q.replace(/\s+/g, "_") || (q === "coffee" && r.id.includes("coffee")) || (q === "tea" && r.id.includes("tea")));
  if (!candidates.length) return say(`You don't know how to brew that. Try '${mk("cmd", "brew recipes")}'.`, me);
  const ready = candidates.filter((r) => ingredientCount(s, me, r.ingredient) > 0);
  if (q === "tea" && ready.length > 1) return say(`Choose ${ready.map((r) => `'brew ${r.id}'`).join(" or ")}. Nothing used.`, me);
  const recipe = ready[0] ?? candidates[0]!;
  if (!hasFire(s)) return say(`You need a fire to brew. Use a camp's cookfire or '${mk("cmd", "build fire")}'.`, me);
  const needs = [{ id: recipe.ingredient, qty: 1 }, { id: "water_bottle", qty: 1 }];
  const missing = needs.filter((n) => ingredientCount(s, me, n.id) < n.qty);
  if (missing.length) return say(`To brew ${recipe.id}, you need ${missing.map((n) => ingredientName(n.id, n.qty)).join(" and ")}. No ingredients used.`, me);
  consumeIngredients(s, me, needs);
  let made!: Entity;
  for (let n = 0; n < 2; n++) { made = s.give(me, recipe.makes, now); improveMade(s, me, made, "cooking"); }
  const out = new Out();
  practice(s, me, "cooking", now, out);
  return out.to(me.id, `${recipe.text} You make two cups (${made.keywords[0]}).`)
    .room(`${me.name} brews ${recipe.id} at the fire.`, me.id)
    .event({ type: "craft", at: now, actor: me.id, target: made.id, text: `${me.name} brewed two cups of ${recipe.id}` });
};

const fish: Handler = (s, me, args, ctx) => {
  const { now } = ctx;
  if (args.trim()) return fishingCommand(s, me, args, now, ctx.realNow);
  if (activeFishing(me)) return fishingCommand(s, me, "status", now, ctx.realNow);
  const blocked = fishingBlocked(s, me, now);
  if (blocked) return say(blocked, me);
  if (inFight(s, me, now)) return say("Not now!", me);
  const cfg = s.config.fishing;
  const fished = ((me.attrs ??= {}).fished as Record<string, number> | undefined) ?? {};
  me.attrs.fished = fished;
  const last = fished[s.area.id];
  if (last !== undefined && now - last < cfg.cooldownMinutes * MINUTE) return say("The fish here have gone quiet. Give it a little while.", me);
  fished[s.area.id] = now;
  const out = new Out();
  const seated = me.conditions?.resting === "rest";
  spendEnergy(s, me, cfg.energyCost, out);
  if (seated) (me.conditions ??= {}).resting = "rest";
  // A spear's no use to somebody who can't see the fish: bare hands, then, for what that's worth.
  const chosen = tackleOf(s, me), line = chosen && tackleKind(chosen) === "spear" && !lightHere(s, now) ? undefined : chosen;
  const kind = line && tackleKind(line), bait = baitOf(s, me, kind);
  out.room(kind === "spear" ? `${me.name} wades in with a spear.` : `${me.name} casts a line into the water.`, me.id);
  const die = s.rng.die(20), caught = die + mod(me.stats?.wits ?? 10) + skillBonus(s, me, "survival") + tackleBonus(s, line, bait, "near", now) + conditions(s, now).fish - Math.floor(fishingPressure(s, now)) - ((s.ground?.stream ?? 0) >= 1 ? 4 : 0) >= cfg.dc;
  if (!caught) {
    practice(s, me, "survival", now, out, false);
    out.to(me.id, `You fish for a while, but nothing ${kind === "spear" ? "comes in reach" : "bites"}.${line ? "" : ` (A fishing line would help: '${mk("cmd", "craft line")}'.)`}`);
    if (kind && die === 1) spendBait(s, me, kind, out, true, `Your ${kind === "fly" ? "fly" : "lure"} catches on the bottom and stays there.`);
    return out;
  }
  const f = giveCaughtFish(s, me, catchFor(s, "near"), now);
  noteFishTaken(s, now);
  practice(s, me, "survival", now, out);
  out.event({ type: "take", at: now, actor: me.id, target: f.id, text: `${me.name} caught a fish` });
  out.to(me.id, kind === "spear" ? `One strike, and you lift out ${f.name}.` : `Something tugs! You haul in ${f.name}.`);
  if (kind) spendBait(s, me, kind, out);
  return out;
};

const loot: Handler = (s, me, args, ctx) => {
  // Plain 'loot' goes to a body that still has something on it.
  const bodies = args.trim() ? [] : visible(s, me).filter((e) => (isRemains(e) || searchableNpc(e, ctx.now)) && lootItems(s, e).length)
    .sort((a, b) => Number(isRemains(b)) - Number(isRemains(a)));
  const source = bodies[0] ?? s.find(args.trim() || "corpse", [...visible(s, me), ...carriedBy(s, me)]);
  if (!source) return say("You don't see that here.", me);
  if (source.container?.closed) return say(`${capitalize(source.name)} is closed. Open it first.`, me);
  if (source.container && stashLock(source, me)) return say(stashLock(source, me)!, me);
  if (source.kind === "player") return say("You can't search another player's belongings this way.", me);
  if (source.kind === "npc" && !searchableNpc(source, ctx.now)) return say(`${capitalize(source.name)} is awake and won't let you search their belongings.`, me);
  if (!source.container && !searchableNpc(source, ctx.now)) return say("You can't loot that.", me);
  const items = lootItems(s, source);
  if (!items.length) return say(`There's nothing to take from ${source.name}.`, me);
  const out = new Out(); offerLoot(s, me, items, out, searchableNpc(source, ctx.now) ? `Belongings of ${source.name} — taking them counts as theft` : `From ${source.name}`); return out;
};

const use: Handler = (s, me, args, ctx) => {
  const i = s.find(args.trim(), carriedBy(s, me));
  if (!i) return args.trim() ? say("You aren't carrying that.", me) : ask(me, "use", "Use what?");
  if (i.lamp) return switchLamp(s, me, i, !i.lamp.on, ctx.now);
  if (i.trap || i.template === "snare_kit") return setFieldTrap(s, me, args.trim(), ctx.now, ctx.realNow);
  if (i.wearable) return wield(s, me, args, ctx, "wear");
  if (i.radio) return radioCommand(s, me, `#${i.id}`, ctx.now, ctx.realNow);
  if (i.medicine) return useMedicine(s, me, i, ctx.now);
  if (can(i, "medical")) return bandageWith(s, me, "", ctx, i);
  if (i.food) return eat(s, me, args, ctx, i.food.drink || !i.food.nutrition ? "drink" : "eat");
  if (i.weapon) return wield(s, me, args, ctx, "wield");
  if (i.armor) return wield(s, me, args, ctx, "wear");
  if (baitInfo(i)) return fish(s, me, `bait #${i.id}`, ctx, "fish");
  if (can(i, "fishing")) return fish(s, me, "", ctx, "fish");
  if (i.template === "firewood") return craft(s, me, "fire", ctx, "craft");
  return say(`You're not sure how to use ${i.name}. Try '${commandLink(`look #${i.id}`, `look ${i.keywords[0] ?? i.name}`)}' or '${mk("cmd", "recipes")}'.`, me);
};

// ---------- Communication ----------

const radio: Handler = (s, me, args, ctx) => radioCommand(s, me, args, ctx.now, ctx.realNow);
const transmit: Handler = (s, me, args, ctx) => radioCommand(s, me, `say ${args}`, ctx.now, ctx.realNow);
const terrain: Handler = (s, me) => say(environmentText(s.area, s.zones.find(z => z.id === s.area.zone)), me);
const fill: Handler = (s, me, args, ctx) => {
  if (s.find(args.replace(/^in\s+/i, ""), earthSites(s, me))) {
    const why = earthworkGate(s, me, ctx.now);
    return why ? say(why, me) : fillHole(s, me, args);
  }
  return useGear(s, me, `fill ${args}`, ctx.now, ctx.realNow, {
  blocked: () => canAct(s, me, ctx.now), fighting: () => inFight(s, me, ctx.now), run: line => runCommand(s, me, line, ctx),
}) ?? say(args.trim() ? "You don't have a refillable bottle or canteen by that name." : "Fill which container? Try 'fill water bottles' or 'fill canteen'.", me);
};
const refill: Handler = (s, me, args, { now }) => {
  const item = s.find(args.trim(), carriedBy(s, me));
  if (!item) return say("Refill which light or lighter? Carry it and the matching fuel or battery first.", me);
  if (item.lamp) return refillLamp(s, me, item, now);
  const fuel = item.attrs?.refillWith;
  if (typeof fuel !== "string" || !item.durability) return say(`You can't refill ${item.name}.`, me);
  if (!Number(item.attrs?.worn ?? 0)) return say(`${capitalize(item.name)} is already full.`, me);
  if (!s.countOf(me.id, fuel)) return say(`You need ${TEMPLATES[fuel]?.name ?? fuel} to refill it.`, me);
  s.consume(me.id, fuel, 1); item.attrs!.worn = 0; s.touch(item);
  return new Out().to(me.id, `You refill ${item.name}.`)
    .event({ type: "use", at: now, actor: me.id, target: item.id, text: `${me.name} refilled ${item.name}` });
};

const sayCmd: Handler = (s, me, args, ctx) => {
  const { now } = ctx;
  const text = args.trim();
  if (!text) return ask(me, "say", "Say what?");
  const out = new Out()
    .to(me.id, `You say, ${mk("say", `"${text}"`)}`)
    .room(`${mk("player", me.name)} says, ${mk("say", `"${text}"`)}`, me.id)
    .event({ type: "say", at: now, actor: me.id, text: `${me.name} said "${text}"` });
  const answer = hear(s, me, text, now, true);
  if (!answer) return out.merge(replyToSay(s, me, text, now));
  return out.merge("run" in answer ? runCommand(s, me, answer.run, ctx) : aloud(answer, me));
};

const emote: Handler = (s, me, args, { now }) => {
  const text = args.trim();
  if (!text) return ask(me, "emote", "Emote what? e.g. 'waves'");
  const line = `${me.name} ${text}`;
  return new Out().to(me.id, line).room(line, me.id).event({ type: "emote", at: now, actor: me.id, text: line });
};

const whisper: Handler = (s, me, args) => {
  const m = /^(\S+)\s+(.+)$/.exec(args.trim());
  if (!m) return say("Whisper to whom? 'whisper <name> <message>'", me);
  const t = s.playerByName(m[1]!);
  if (!t || !t.player?.online) return say("They aren't here.", me);
  return new Out()
    .to(me.id, `You whisper to ${t.name}, ${mk("tell", `"${m[2]}"`)}`)
    .to(t.id, `${mk("player", me.name)} whispers to you, ${mk("tell", `"${m[2]}"`)}`)
    .room(`${me.name} whispers something to ${t.name}.`, me.id, t.id);
};

const shout: Handler = (s, me, args, { now, realNow }) => {
  const text = args.trim();
  const out = new Out().to(me.id, text ? `You shout, ${mk("say", `"${text}"`)}` : "You let out a loud shout.")
    .room(text ? `${mk("player", me.name)} shouts, ${mk("say", `"${text}"`)}` : `${mk("player", me.name)} lets out a loud shout.`, me.id);
  out.host.push({ type: "shout", from: me.name, text: text || "Hey!", areas: s.area.exits.map((x) => x.to) });
  if (/\bhelp\b/i.test(text)) out.merge(callForHelp(s, me, now, realNow));
  out.merge(reactToShout(s, me, now, realNow));
  return out;
};

const tell: Handler = (s, me, args, ctx) => {
  const m = /^(\S+)\s+(.+)$/.exec(args.trim());
  if (!m) return say("Tell whom? 'tell <name> <message>' (works anywhere, if they're online; otherwise use 'mail')", me);
  // Someone standing right here who isn't a player: just talk to them.
  const npc = s.playerByName(m[1]!) ? undefined : s.find(m[1]!, visible(s, me).filter((e) => e.npc && isPerson(e)));
  if (npc) return sayCmd(s, me, `${m[2]!}, ${npc.keywords[0]}`, ctx, "say");
  const out = new Out();
  out.host.push({ type: "tell", from: me.name, to: m[1]!, text: m[2]!, places: placesToTell(s, me, m[2]!) });
  return out;
};

const mail: Handler = (s, me, args) => {
  const out = new Out();
  const a = args.trim();
  // The World knows everyone's names, so it splits "Old Bear" from the subject.
  const send = /^send\s+(\S+)\s+(.+)$/i.exec(a);
  if (send) {
    const [subject, ...rest] = send[2]!.split(":");
    const body = rest.join(":").trim() || subject!.trim();
    out.host.push({ type: "mail", action: "send", from: me.name, to: send[1]!, subject: subject!.trim().slice(0, 80), body: body.slice(0, 2000) });
    return out;
  }
  const read = /^read\s+(\d+)$/i.exec(a);
  if (read) {
    out.host.push({ type: "mail", action: "read", player: me.name, id: Number(read[1]) });
    return out;
  }
  const del = /^(?:delete|del)\s+(\d+)$/i.exec(a);
  if (del) {
    out.host.push({ type: "mail", action: "delete", player: me.name, id: Number(del[1]) });
    return out;
  }
  if (!a || a === "list" || a === "inbox") {
    out.host.push({ type: "mail", action: "list", player: me.name });
    return out;
  }
  return say("Mail: 'mail' (inbox), 'mail read <n>', 'mail send <name> <subject>: <message>', 'mail delete <n>'.", me);
};

// ---------- Items ----------

function takeOne(s: AreaState, me: Entity, item: Entity, from: Entity | undefined, out: Out, now: number, taken?: string[]): boolean {
  if (item.fixed) {
    out.to(me.id, `${capitalize(item.name)} won't budge.`);
    return false;
  }
  if (item.kind !== "item") {
    out.to(me.id, `You can't pick up ${item.name}.`);
    return false;
  }
  if (from?.container && stashLock(from, me)) {
    out.to(me.id, stashLock(from, me)!);
    return false;
  }
  if (from?.kind === "npc" && (!searchableNpc(from, now) || from.loc.area !== s.area.id || !canSee(s, me, from, now) || item.loc.in !== from.id)) {
    out.to(me.id, "They are no longer available to search. Their belongings stay with them.");
    return false;
  }
  const need = item.item?.liftPeople ?? 1;
  let helpers: Entity[] = [];
  if (need > 1) {
    helpers = s.groupmatesHere(me);
    if (helpers.length + 1 < need) {
      out.to(me.id, `${capitalize(item.name)} is too heavy. You need ${need} people in your group here to carry it.`);
      return false;
    }
  }
  if (from?.equipment) s.unequipIfNeeded(from.id, item.id);
  if (from?.kind === "npc") lootedPerson(s, me, from, item, now, out);
  releasePickup(s, item.id);
  const offer = me.player?.lootOffer;
  if (offer?.choices.some((c) => c.id === item.id)) offer.taken = true;
  // Merge stackables.
  const stack = from?.kind !== "npc" && !item.attrs?.stolen && item.item?.qty !== undefined ? s.contents(me.id).find((c) => c.template === item.template && c.id !== item.id && !c.attrs?.stolen) : undefined;
  if (stack?.item && item.item) {
    stack.item.qty = (stack.item.qty ?? 1) + (item.item.qty ?? 1);
    s.touch(stack);
    s.remove(item.id);
  } else {
    item.loc = { in: me.id };
    s.touch(item);
    regained(s, me, item);
  }
  const fromText = from ? ` from ${from.name}` : "";
  if (taken) {
    taken.push(`${itemLabel(item)}${helpers.length ? ` (with ${helpers.map((h) => h.name).join(" and ")}'s help)` : ""}`);
  } else if (helpers.length) {
    out.to(me.id, `With ${helpers.map((h) => h.name).join(" and ")}'s help, you haul up ${item.name}${fromText}.`);
    out.room(`${me.name} and ${helpers.map((h) => h.name).join(" and ")} haul up ${item.name}.`, me.id);
  } else {
    out.to(me.id, `You take ${itemLabel(item)}${fromText}.`);
    out.room(`${me.name} takes ${itemLabel(item)}${fromText}.`, me.id);
  }
  if (!out.events.some(e => e.type === "take" && e.target === item.id && e.data?.theft)) out.event({ type: "take", at: now, actor: me.id, target: item.id, text: `${me.name} took ${item.name}${fromText}` });
  return true;
}

const take: Handler = (s, me, args, ctx, verb) => {
  const tactical = TACTICS.intercept(verb ?? "take", s, me, args, ctx);
  if (tactical) return tactical;
  if (me.player?.lootOffer?.area === s.area.id && /^(all|none)$/i.test(args.trim())
    && (args.trim().toLowerCase() === "none" || me.player.lootOffer.choices.some(c => offeredItem(s, me, c)))) {
    // 'take all' means the finds you're choosing from and whatever else is lying here.
    const offered = new Set(me.player.lootOffer.choices.map((c) => c.id));
    const out = collect(s, me, args, ctx, "collect");
    if (args.trim().toLowerCase() === "all") for (const i of apparent(s, me).filter((e) => e.kind === "item" && !e.fixed && !isRemains(e) && !offered.has(e.id))) takeOne(s, me, i, undefined, out, ctx.now);
    return out;
  }
  const { now } = ctx;
  const m = /^(.+?)\s+from\s+(.+)$/.exec(args.trim());
  const what = (m ? m[1]! : args).trim();
  if (!what) {
    const items = apparent(s, me).filter(e => e.kind === "item" && !e.fixed);
    if (!items.length && pitchDark(s)) return say("You pat about on the floor. It's too dark to know what you'd be picking up.", me);
    if (!items.length) return say("There's nothing here to take.", me);
    const out = new Out(); offerLoot(s, me, items, out); return out;
  }
  const out = new Out();
  let from: Entity | undefined;
  let pool: Entity[];
  if (m) {
    from = s.find(m[2]!, [...visible(s, me), ...carriedBy(s, me)]);
    if (!from) return say("You don't see that here.", me);
    if (!from.container && !(from.kind === "npc" && (!isAwake(from, now) || from.conditions?.bound))) {
      return say(`You can't take things from ${from.name}.`, me);
    }
    if (from.container?.closed) return say(`${capitalize(from.name)} is closed. 'open ${from.keywords[0]}' first.`, me);
    pool = s.contents(from.id);
    // Your own bag: anything from one thing to a handful, and nothing more to carry.
    const mine = from.loc.in === me.id && from.container && what !== "all" ? picksFrom(s, what, pool) : [];
    if (mine.length) return moveItems(s, me, mine, undefined, now, itemLabel);
  } else {
    pool = visible(s, me).filter((e) => e.kind === "item");
  }
  // "take planks" with several planks about means all of them; "take nails" is one handful.
  const plural = /[^s]s$/.test(what) && !/\s/.test(what) ? what.slice(0, -1) : "";
  const several = plural && pool.some((e) => e.keywords.includes(plural)) && !pool.some((e) => e.keywords.includes(what) || e.name.toLowerCase().split(/\s+/).includes(what));
  const allOf = /^all\s+(.+)$/.exec(several ? `all ${plural}` : what);
  if (what === "all" && !m && pitchDark(s)) return say("You pat about on the floor. It's too dark to know what you'd be picking up.", me);
  if (what === "all" || allOf) {
    const items = (allOf ? s.findAll(allOf[1]!, pool) : pool).filter((e) => e.kind === "item" && !e.fixed && (allOf || !isRemains(e)));
    if (!items.length) return say("There's nothing to take.", me);
    const taken = items.length > 1 ? [] as string[] : undefined;
    for (const i of items) takeOne(s, me, i, from, out, now, taken);
    if (taken?.length) return new Out()
      .to(me.id, `${from ? `From ${from.name}, you find and take:` : "You take:"}\n${stackLabels(taken).map((label) => `- ${label}`).join("\n")}`)
      .room(`${me.name} takes ${stackLabels(taken).join(", ")}${from ? ` from ${from.name}` : ""}.`, me.id)
      .merge(out);
    return out;
  }
  const item = s.find(what, pool);
  if (!item) {
    const sc = !from ? findScenery(s, what) : undefined;
    if (sc) return say(`${capitalize(sc.name)} isn't something you can take.`, me);
    // "gather wood", "get water": nothing lying here, so go and look for some.
    if (!from && resourceFromWords(what)) return search(s, me, `for ${what}`, ctx, "search");
    const opts = !from && pitchDark(s) ? [] : namesOf(pool.filter((e) => e.kind === "item" && !e.fixed));
    return say(`You don't see "${what}"${from ? ` in ${from.name}` : " here"}.${opts.length ? `\n${mk("sys", `You could take: ${stackLabels(opts).join(", ")}.`)}` : ""}`, me);
  }
  takeOne(s, me, item, from, out, now);
  return out;
};

/** 'steal from raider', 'steal knife from raider', 'pickpocket raider'; at a stall, 'steal rope'. Loose things are just taken. */
const steal: Handler = (s, me, args, ctx, verb) => {
  const a = args.trim().replace(/[.!?]+$/, "");
  const people = visible(s, me).filter((e) => e.kind !== "item");
  const m = /^(?:(.+?)\s+)?(?:from|off)\s+(.+)$/i.exec(a) ?? /^(.+?)'s?\s+(.+)$/i.exec(a);
  const owned = !!m && !/\b(?:from|off)\s/i.test(a);
  const what = ((m ? (owned ? m[2] : m[1]) : "") ?? "").replace(/^(?:the|a|an|some|something|anything|his|her|their)\b\s*/i, "").replace(/^(?:pockets?|pack|bag)$/i, "");
  const who = m ? (owned ? m[1]! : m[2]!) : a;
  const mark = who ? s.find(who, people) : undefined;
  const trader = (mark && isShopkeeper(mark) ? mark : undefined) ?? traderHere(s, me, true, a) ?? people.find((e) => e.npc?.role === "trader" && Array.isArray(e.attrs?.sells) && isAlive(e) && isAwake(e, ctx.now));
  if (mark && (m || matchTier(mark, who) >= 3 || verb === "pickpocket")) {
    if (searchableNpc(mark, ctx.now)) return what ? take(s, me, `${what} from #${mark.id}`, ctx, "take") : loot(s, me, `#${mark.id}`, ctx, "loot");
    const ware = what && mark === trader && !s.find(what, s.contents(mark.id)) ? wareOf(mark, what) : undefined;
    return ware ? shoplift(s, me, mark, ware, ctx.now) : pickPocket(s, me, mark, what, ctx.now);
  }
  if (m) {
    const box = s.find(who, visible(s, me).filter((e) => e.kind === "item"));
    if (box) return take(s, me, `${what || "all"} from ${who}`, ctx, "take");
    const sc = findScenery(s, who);
    return say(sc?.talk?.length ? `${capitalize(sc.name)} never quite looks away.` : `You don't see "${who}" here.`, me);
  }
  if (!a || verb === "pickpocket") return ask(me, "steal from", "Steal from whom?", a, namesOf(people.filter((e) => e.kind === "npc" && isAlive(e) && isPerson(e))));
  const loose = s.find(a, visible(s, me).filter((e) => e.kind === "item" && !e.fixed));
  const ware = trader && (!loose || matchTier(loose, a) < 3) ? wareOf(trader, a.replace(/^(?:the|a|an|some)\s+/i, "")) : undefined;
  return ware ? shoplift(s, me, trader!, ware, ctx.now) : take(s, me, a, ctx, "take");
};

/** 'accuse stranger': have it out with whoever took something of yours. */
const accuse: Handler = (s, me, args, { now }) => {
  const people = visible(s, me).filter((e) => e.kind === "npc" && isPerson(e) && isAlive(e));
  const who = s.find(args.trim().replace(/\s+(?:of|about|over)\s+.*$/i, ""), people);
  if (!who) return ask(me, "accuse", "Accuse whom?", args, namesOf(people));
  if (!isAwake(who, now)) return say(`${capitalize(who.name)} isn't in a state to answer.`, me);
  return confront(s, me, who, now);
};

const distractCmd: Handler = (s, me, args, { now }) => {
  const people = visible(s, me).filter((e) => e.kind === "npc" && isAlive(e));
  const mark = s.find(args, people);
  if (!mark) return ask(me, "distract", "Distract whom?", args, namesOf(people.filter(isPerson)));
  return distract(s, me, mark, now);
};

/** Stable batch and item IDs prevent an old tap from taking a new or similarly named item. */
const collect: Handler = (s, me, args, ctx) => {
  const token = /^@(\S+)\s+(.*)$/.exec(args.trim());
  const q = (token ? token[2]! : args).trim().toLowerCase();
  // Preserve the old 'collect wood' synonym alongside numbered pickup choices.
  if (!token && q && !/^(all|none|done|[\d,\s]+)$/.test(q)) return take(s, me, args, ctx, "take");
  const offer = me.player?.lootOffer;
  if (!token && (!offer || offer.area !== s.area.id)) return say("There's nothing waiting to be picked up.", me);
  if (!offer || offer.area !== s.area.id || token && token[1] !== offer.id) return say("Those pickup choices are no longer available. Search or loot again to see what's here.", me);
  if (q === "none" || q === "done") {
    delete me.player!.lootOffer; s.touch(me);
    return say(offer.taken ? "You leave the rest." : "You leave the remaining items where they are.", me);
  }
  const choices = q === "all" ? offer.choices : q.split(/[\s,]+/).map(part => token ? offer.choices.find(c => c.id === part) : offer.choices[Number(part) - 1]);
  if (!choices.length || choices.some(c => !c)) return say("Choose item numbers, like 'collect 1, 3', or 'collect all' / 'collect none'.", me);
  const out = new Out(), groups = new Map<string, { source?: Entity; taken: string[] }>();
  for (const choice of new Set(choices)) {
    const item = offeredItem(s, me, choice!);
    if (!item) { if (q !== "all") out.to(me.id, "One of those items is no longer available."); continue; }
    const source = choice!.from ? s.get(choice!.from) : undefined;
    const group = groups.get(source?.id ?? "") ?? { source, taken: [] };
    groups.set(source?.id ?? "", group);
    if (takeOne(s, me, item, source, out, ctx.now, group.taken)) {
      reveal(s, me);
    }
  }
  for (const { source, taken } of groups.values()) if (taken.length) {
    out.to(me.id, `${source ? `From ${source.name}, you find and take:` : "You take:"}\n${stackLabels(taken).map(name => `- ${name}`).join("\n")}`);
    out.room(`${me.name} takes ${stackLabels(taken).join(", ")}${source ? ` from ${source.name}` : ""}.`, me.id);
  }
  // Keep original numbering and deadlines; failed pickups can be retried with helpers.
  if (!offer.choices.some(c => offeredItem(s, me, c))) delete me.player!.lootOffer;
  s.touch(me);
  return out;
};

const drop: Handler = (s, me, args, { now }) => {
  const what = args.trim();
  if (!what) return ask(me, "drop", "Drop what?");
  const allOf = /^all\s+(.+)$/.exec(what);
  const named = what === "all" ? carriedBy(s, me)
    : allOf ? s.findAll(allOf[1]!, carriedBy(s, me))
    : [s.find(what, carriedBy(s, me))].filter((x): x is Entity => !!x);
  // A bag put down keeps what's in it.
  const within = (i: Entity): boolean => { const bag = gearHolding(s, me, i); return !!bag && (named.includes(bag) || within(bag)); };
  const items = named.filter((i) => !within(i));
  if (!items.length) return say("You aren't carrying that.", me);
  const out = new Out();
  for (const i of items) {
    s.unequipIfNeeded(me.id, i.id);
    i.loc = { area: s.area.id };
    i.updatedAt = now;
    respectPlayerItem(s, me, i);
    s.touch(i);
    out.event({ type: "drop", at: now, actor: me.id, target: i.id, text: `${me.name} dropped ${i.name}` });
  }
  const dropped = stackLabels(items.map(itemLabel)).join(", ");
  return out.to(me.id, `You drop ${dropped}.`).room(`${me.name} drops ${dropped}.`, me.id);
};

/** Store supplies using the same ownership, capacity and worn-item checks as ordinary put. */
const stash: Handler = (s, me, args, ctx) => {
  if (/\s+(?:in|into|inside)\s+/.test(args)) return put(s, me, args, ctx, "put");
  if (!args.trim()) return say("Stash which item? Use 'stash <item>' or 'stash <item> in <container>'.", me);
  const caches = visible(s, me).filter(e => (e.attrs?.cache || e.template === "lockbox") && !stashLock(e, me));
  if (!caches.length) return say("You don't have a cache or lockbox here. Build one first, or name another container: 'stash <item> in <container>'.", me);
  if (caches.length > 1) return say("You have more than one stash here. Name the one you want: 'stash <item> in <container>'.", me);
  return put(s, me, `${args} in #${caches[0]!.id}`, ctx, "put");
};

const put: Handler = (s, me, args, ctx) => {
  const { now } = ctx;
  const fuel = /^(.+?)\s+(?:on|onto|in|into)\s+(?:the\s+)?(?:fire|campfire|flames)$/i.exec(args.trim());
  if (fuel && campfireHere(s)) return burnCmd(s, me, fuel[1]!, ctx, "burn");
  const m = /^(.+?)\s+(?:in|into|inside)\s+(.+)$/.exec(args.trim());
  if (!m) return say("Put what where? 'put <item> in <container>'", me);
  const c = s.find(m[2]!, [...carriedBy(s, me), ...visible(s, me)]);
  if (!c) return say(`You don't see "${m[2]!.replace(/^(?:the|a|an|my)\s+/i, "")}" here to put things in.`, me);
  if (!c.container) return say(`You can't put things in ${c.name}.`, me);
  if (c.loc.in && c.loc.in !== me.id && gearHolding(s, me, c)) return say(`${capitalize(c.name)} is inside your gear; take it out first.`, me);
  if (c.container.closed) return say(`${capitalize(c.name)} is closed. 'open ${c.keywords[0]}' first.`, me);
  if (stashLock(c, me)) return say(stashLock(c, me)!, me);
  const inUse = [me.equipment?.weapon, me.equipment?.offhand, me.equipment?.armor];
  const picks = m[1] === "all"
    ? s.contents(me.id).filter((i) => i.kind === "item" && i.id !== c.id && !isWorn(me, i) && !gearRefuses(c, i) && !inUse.includes(i.id)).map((item) => ({ item, qty: item.item?.qty ?? 1 }))
    : picksFrom(s, m[1]!, allCarried(s, me).filter((i) => i.id !== c.id));
  if (!picks.length) return say(m[1] === "all" ? `Nothing else of yours fits in ${c.name}.` : "You aren't carrying that.", me);
  return moveItems(s, me, picks, c, now, itemLabel);
};

/** Pack something into the gear you're wearing: the most fitting bag with room. */
const stow: Handler = (s, me, args, { now }) => {
  if (!wornGear(s, me).length) return say("You aren't wearing anything to stow things in. 'wear' a backpack, satchel or belt.", me);
  const a = args.trim();
  if (!a) return ask(me, "stow", "Stow what?", args, namesOf(s.contents(me.id).filter((i) => !isWorn(me, i))));
  const loose = s.contents(me.id).filter((i) => !isWorn(me, i) && i.id !== me.equipment?.weapon && i.id !== me.equipment?.offhand && i.id !== me.equipment?.armor && (a !== "all" || !currencyOfTemplate(i.template)));
  const items = a === "all" || a === "everything" ? loose : [s.find(a, loose)].filter((x): x is Entity => !!x);
  if (!items.length) return say(a === "all" ? "Everything's already packed (or in use)." : "You aren't holding that (loose).", me);
  const out = new Out();
  const packed: string[] = [];
  for (const i of items) {
    const g = gearFor(s, me, i);
    if (!g) { out.to(me.id, `No room for ${itemLabel(i)} in your gear.`); continue; }
    i.loc = { in: g.id };
    s.touch(i);
    packed.push(`${itemLabel(i)} in ${g.name}`);
    out.event({ type: "put", at: now, actor: me.id, target: i.id, text: `${me.name} stowed ${i.name} in ${g.name}` });
  }
  if (packed.length) out.to(me.id, `You stow ${packed.join(", ")}.`);
  return out;
};

const PRONOUN = /^(?:him|her|them|it)$/i;
type Recipient = { npc?: Entity; scenery?: Scenery };

/** Who's meant by a name, or by "them" when you're talking to someone. */
function recipient(s: AreaState, me: Entity, name: string, now: number): Recipient | undefined {
  if (PRONOUN.test(name.trim())) {
    const partner = partnerOf(s, me, now);
    if (partner?.npc) return { npc: partner.npc };
    const talking = partner && s.area.scenery?.find((x) => x.keywords[0] === partner.state.with.slice(8));
    if (talking) return { scenery: talking };
    const others = visible(s, me).filter((e) => e.kind === "npc" || e.kind === "player");
    const people = others.filter((e) => e.kind === "player" || isPerson(e));
    const only = people.length === 1 ? people[0] : others.length === 1 ? others[0] : undefined;
    return only && { npc: only };
  }
  const npc = s.find(name, visible(s, me).filter((e) => e.kind !== "item"));
  if (npc) return { npc };
  const w = normalizeTarget(name);
  const scenery = s.area.scenery?.find((x) => x.talk?.length && x.keywords.some((k) => k.toLowerCase() === w));
  return scenery && { scenery };
}

/** "firewood to Emil", "Emil the firewood", or just "firewood" when it's plain who it's for. */
function giftWords(s: AreaState, me: Entity, args: string, now: number): { what: string; who?: Recipient } | undefined {
  const m = /^(.+?)\s+to\s+(.+)$/i.exec(args.trim());
  if (m) return { what: m[1]!, who: recipient(s, me, m[2]!, now) };
  const words = args.trim().split(/\s+/);
  let named: { what: string; who: Recipient } | undefined;
  for (let n = words.length - 1; n > 0; n--) {
    const who = recipient(s, me, words.slice(0, n).join(" "), now);
    if (!who) continue;
    const what = words.slice(n).join(" ");
    named = { what, who };
    if (s.find(what.replace(/^\d+\s+/, ""), carriedBy(s, me))) return named;
  }
  const i = s.find(args.trim().replace(/^\d+\s+/, ""), carriedBy(s, me));
  if (!i) return named;
  const partner = partnerOf(s, me, now);
  if (partner) return { what: args.trim(), who: recipient(s, me, "them", now) };
  const waiting = visible(s, me).filter((e) => e.npc && owedNow(s, e, me).some((x) => x.items.includes(i)));
  return waiting.length === 1 ? { what: args.trim(), who: { npc: waiting[0] } } : named;
}

const give: Handler = (s, me, args, { now, realNow }) => {
  const gift = giftWords(s, me, args, now);
  if (!gift) return say("Give what to whom? 'give <item> to <name>'", me);
  if (!gift.who) return say("They aren't here.", me);
  let qty: number | undefined;
  let what = gift.what;
  const q = /^(\d+)\s+(.+)$/.exec(what);
  if (q) {
    qty = Number(q[1]);
    what = q[2]!;
  }
  const i = s.find(what, carriedBy(s, me));
  if (!i) return say("You aren't carrying that.", me);
  if (gift.who.scenery) {
    const person = gift.who.scenery;
    return handIn(s, me, CHARACTERS, person, i.template ?? "", now) ?? say(`${capitalize(person.name)} shakes their head and won't take it.`, me);
  }
  const t = gift.who.npc!;
  if (!isAlive(t) || !isAwake(t, now)) return say(`${capitalize(t.name)} isn't able to accept a gift.`, me);
  // Several loose things of a kind count together, like a stack would.
  const more = qty !== undefined && qty > (i.item?.qty ?? 1) && i.item?.qty === undefined && t.kind === "npc"
    ? carriedBy(s, me).filter((e) => e !== i && e.template === i.template && e.item?.qty === undefined).slice(0, qty - 1) : [];
  if (qty !== undefined && (!Number.isInteger(qty) || qty < 1 || qty > (i.item?.qty ?? 1) + more.length)) return say("Choose a positive quantity you actually carry in that stack.", me);
  if (t.npc && !(t.conditions?.bound && i.food) && refusingGifts(t, me, now)) return say(`${capitalize(t.name)} won't take anything from you. Not after what you did.`, me);
  const run = giveCargo(s, me, t, i, now);
  if (run) return run;
  // Something they asked you for goes toward the job.
  const job = t.npc && i.template ? handIn(s, me, CHARACTERS, t, i.template, now) : undefined;
  if (job) return job;
  // Feeding an animal you could tame is 'tame'.
  if (t.npc?.tameWith && i.template === t.npc.tameWith) return tame(s, me, t.keywords[0]!, { now, realNow: 0 }, "tame");
  // Another player gets to say yes or no.
  if (t.kind === "player" && t !== me) {
    if (qty !== undefined && (i.item?.qty ?? 1) < qty) return say("You don't have that many.", me);
    return offerGift(s, me, t, i, qty, realNow);
  }
  const amends = makeAmends(s, me, t, i, qty ?? i.item?.qty ?? 1, now);
  s.unequipIfNeeded(me.id, i.id);
  if (qty !== undefined && i.item?.qty !== undefined && qty < i.item.qty) {
    const portion = structuredClone(i);
    portion.id = newId("i"); portion.loc = { in: t.id }; portion.item!.qty = qty; portion.updatedAt = now;
    if (!s.consumeItem(me.id, i, qty)) return say("You don't have that many.", me);
    s.add(portion);
  } else for (const e of [i, ...more]) {
    s.unequipIfNeeded(me.id, e.id);
    e.loc = { in: t.id };
    s.touch(e);
  }
  const given = more.length + (qty !== undefined && !more.length ? qty : i.item?.qty ?? 1);
  const label = more.length ? qtyName(i.template!, given) : qty && i.item?.qty !== undefined ? `${qty} ${i.name}` : itemLabel(i);
  return new Out()
    .to(me.id, `You give ${label} to ${t.name}.`)
    .to(t.id, `${me.name} gives you ${label}.`)
    .room(`${me.name} gives ${label} to ${t.name}.`, me.id, t.id)
    .event({ type: "give", at: now, actor: me.id, target: t.id, text: `${me.name} gave ${label} to ${t.name}` })
    .merge(amends)
    .merge(receiveGift(s, t, me, i, now, given))
    .merge(giftMood(s, me, t, i, now))
    .merge(storyGift(s, me, t, i, given, now))
    .merge(feedCaptive(s, t, i, me));
};

/** NPCs warm to gifts, food most of all. */
function giftMood(s: AreaState, me: Entity, t: Entity, i: Entity, now: number): Out {
  const out = new Out();
  if (t.kind !== "npc" || !t.npc) return out;
  feel(s, t, s.config.minds.moodGift * (i.food ? 1.5 : 1), `given ${i.name} by ${me.name}`, now);
  if (i.food && t.npc.mind) t.npc.mind.hunger = Math.max(0, t.npc.mind.hunger - 50);
  return out.to(me.id, `${capitalize(t.name)} seems ${moodWord(t.npc.mind!.mood)} about that.`);
}

const wieldBase: Handler = (s, me, args, { now, realNow }, verb) => {
  const i = s.find(args.trim(), carriedBy(s, me));
  if (!i) return say("You aren't carrying that.", me);
  if (i.wearable && !(i.weapon && verb === "wield")) return wearGear(s, me, i, now);
  const slot = i.weapon && verb !== "wear" ? "weapon" : i.armor ? "armor" : undefined;
  let dug = "";
  if (slot) {
    // Out of a bag and into your hands. From a pack, in a fight, that takes a moment.
    const bag = gearHolding(s, me, i);
    if (bag) {
      i.loc = { in: me.id };
      s.touch(i);
      if (!quickToReach(me, bag) && inFight(s, me, now)) {
        // Armor costs the turn; a weapon's wait is worked out in switching.ts.
        if (slot === "armor") {
          (me.attrs ??= {}).lastAttackAt = realNow;
          s.touch(me);
        }
        dug = `You dig ${i.name} out of ${bag.name}. `;
      }
    }
  }
  if (!slot && verb !== "wear" && i.kind === "item" && !i.wearable && !i.food && (i.item?.weight ?? 0) >= 0.3 && !currencyOfTemplate(i.template ?? "")) {
    // Anything with some heft will do in a pinch: an improvised weapon, until it falls apart.
    const wt = i.item?.weight ?? 1;
    if (wt >= 3 && shieldOf(s, me)) return say("Remove your shield before using that as a two-handed weapon.", me);
    const tg = (i.attrs?.tags as string[] | undefined) ?? [];
    const sharp = tg.some((x) => x.startsWith("blade"));
    i.weapon = { damage: wt < 1 ? "1d3" : wt < 3 ? "1d4+1" : wt < 6 ? "1d6" : "1d6+1", accuracy: wt >= 6 ? -1 : 0, styles: sharp ? ["slash", "stab"] : ["bash"] };
    (i.attrs ??= {}).improvised = true;
    s.touch(i);
    me.equipment = { ...me.equipment, weapon: i.id };
    s.touch(me);
    return new Out().to(me.id, `You heft ${i.name} as a makeshift weapon (${i.weapon.damage}${sharp ? ", sharp" : ""}). It won't last long.`)
      .room(`${me.name} grabs ${i.name} to fight with.`, me.id);
  }
  if (!slot) return say(`You can't ${verb} ${i.name}.`, me);
  me.equipment = { ...me.equipment, [slot]: i.id };
  s.touch(me);
  const v = slot === "weapon" ? "wield" : "put on";
  return new Out().to(me.id, `${dug}You ${v} ${i.name}.`).room(`${me.name} ${slot === "weapon" ? "wields" : "puts on"} ${i.name}.`, me.id)
    .event({ type: "equip", at: now, actor: me.id, target: i.id, text: `${me.name} equipped ${i.name}` });
};

// Off-hand, switching costs and "prev weapon" live in tactics.ts; it calls back into the plain wield/unequip.
const wield: Handler = (s, me, args, ctx, verb) => TACTICS.wield(s, me, args, ctx, verb);
const unequip: Handler = (s, me, args, ctx, verb) => TACTICS.unwield(s, me, args, ctx, verb);

/** Put on a backpack, belt or holster: one per body slot. */
function wearGear(s: AreaState, me: Entity, i: Entity, now: number): Out {
  const slot = i.wearable!.slot;
  if (slot === "shield") {
    const main = s.get(me.equipment?.weapon), off = s.get(me.equipment?.offhand);
    if (off?.loc.in === me.id || (main?.loc.in === me.id && main.weapon && weaponTraits(main.weapon, main).twoHanded)) return say("A shield needs your off hand free. Put away your off-hand or two-handed weapon first.", me);
  }
  if (isWorn(me, i)) return say(`You're already wearing ${i.name}.`, me);
  const cur = me.equipment?.gear?.[slot] ? s.get(me.equipment.gear[slot]) : undefined;
  if (cur && cur.loc.in === me.id) return say(`You're already wearing ${cur.name} ${SLOT_NAMES[slot]}. 'remove ${cur.keywords[0]}' first.`, me);
  i.loc = { in: me.id };
  me.equipment = { ...me.equipment, gear: { ...me.equipment?.gear, [slot]: i.id } };
  s.touch(i);
  s.touch(me);
  const w = i.wearable!;
  if (!i.container) return new Out().to(me.id, `You put on ${i.name} ${SLOT_NAMES[slot]}.${i.attrs?.insulation ? ` Insulation: ${i.attrs.insulation}.` : ""}`)
    .room(`${me.name} puts on ${i.name}.`, me.id).event({ type: "equip", at: now, actor: me.id, target: i.id, text: `${me.name} put on ${i.name}` });
  return new Out().to(me.id, `You put on ${i.name} ${SLOT_NAMES[slot]}. (+${w.carry} carrying capacity, now ${s.capacity(me)}${w.holds ? `; it takes ${w.holdsLabel ?? "certain things"}` : ""}.)`)
    .room(`${me.name} puts on ${i.name}.`, me.id)
    .event({ type: "equip", at: now, actor: me.id, target: i.id, text: `${me.name} put on ${i.name}` });
}

const unequipBase: Handler = (s, me, args) => {
  const i = s.find(args.trim(), carriedBy(s, me));
  if (i && isWorn(me, i)) {
    s.unequipIfNeeded(me.id, i.id);
    return new Out().to(me.id, `You take off ${i.name} and carry it.`);
  }
  if (!i || (me.equipment?.weapon !== i.id && me.equipment?.offhand !== i.id && me.equipment?.armor !== i.id)) return say("You aren't using that.", me);
  s.unequipIfNeeded(me.id, i.id);
  return new Out().to(me.id, `You stop using ${i.name}.`);
};

const compress: Handler = (s, me, args, { now }) => {
  if (!targetWords(args).self) return say("Use 'compress' to hold pressure on your own wound, or 'bandage <name>' to help someone else.", me);
  return compressWound(s, me, now);
};

const urinateCmd: Handler = (s, me, _args, { now }) => urinate(s, me, now);

function useMedicine(s: AreaState, me: Entity, item: Entity, now: number): Out {
  const medicine = item.medicine!;
  if (!portionCount(item)) return say(`${capitalize(item.name)} is empty.`, me);
  const cures = (medicine.cures ?? []).filter(id => hasStatus(me, id, now));
  if (hasStatus(me, medicine.effect, now) && !cures.length && !medicine.energy) return say("That medicine's game effect is already active. You save the remaining supplies.", me);
  consumePortions(s, item);
  const out = new Out().to(me.id, `You use one serving from ${item.name}.${item.portions && s.get(item.id) ? ` ${portionText(item)}.` : ""}`)
    .event({ type: "use", at: now, actor: me.id, target: item.id, text: `${me.name} used ${item.name}` });
  for (const id of cures) removeStatus(s, me, id, out);
  if (medicine.energy && me.needs) {
    const before = me.needs.energy ?? 100;
    me.needs.energy = Math.min(100, before + medicine.energy);
    s.touch(me);
    if (me.needs.energy > before) out.to(me.id, `Energy +${Math.round((me.needs.energy - before) * 10) / 10}.`);
  }
  if (medicine.effect === "caffeinated" && hasStatus(me, "caffeinated", now)) addStatus(s, me, "jitters", now, out);
  addStatus(s, me, medicine.effect, now, out);
  if (medicine.sideEffect) addStatus(s, me, medicine.sideEffect, now, out);
  return out;
}

const eat: Handler = (s, me, args, ctx, verb) => {
  const { now } = ctx;
  if (!args.trim()) {
    // Just 'eat': the one thing you have, or a choice.
    const have = packOrder(carriedBy(s, me).filter((x) => x.food && !x.medicine && portionCount(x) && (wareKind(x.template, x) === "food") === (verb !== "drink")));
    const names = [...new Set(have.map(stackName))];
    if (names.length === 1) return eat(s, me, `#${have[0]!.id}`, ctx, verb);
    if (names.length) return ask(me, verb ?? "eat", `${capitalize(verb ?? "eat")} what?`, "", names);
    return say(`You have nothing to ${verb ?? "eat"}.`, me);
  }
  const i = s.find(args.trim(), carriedBy(s, me));
  if (!i) return say(`You don't have that to ${verb}.`, me);
  if (i.medicine) return verb === "drink" ? say("Use that medicine with 'use <name>'.", me) : useMedicine(s, me, i, now);
  if (!portionCount(i)) return say(`${capitalize(i.name)} is empty.`, me);
  const cures = curesOf(i, me, now);
  if (!i.food && cures.length) {
    // Chewing herbs for what ails you.
    s.consumeItem(me.id, i);
    const out = new Out().to(me.id, `You chew ${i.name}. Bitter, but it helps.`).room(`${me.name} chews ${i.name}.`, me.id);
    for (const c of cures) removeStatus(s, me, c, out);
    return out;
  }
  if (!i.food) return say(`You can't ${verb} ${i.name}.${BREWS.some((r) => r.ingredient === i.template) ? " Try 'brew recipes'." : ""}`, me);
  const n = me.needs!;
  const hungerBefore = n.hunger;
  const thirstBefore = n.thirst;
  const energyBefore = n.energy ?? 100;
  // A fit body gets more out of a meal; a stimulant's the same for everybody.
  const energy = Math.round(foodEnergy(i) * (i.food.nutrition > 0 && !i.food.caffeine && !i.food.alcohol ? metabolism(s, me) : 1));
  const overate = !i.food.drink && i.food.nutrition > 0 && hungerBefore <= s.config.statusRules.wellFedBelow && s.rng.next() < OVEREATING_CHANCE;
  n.hunger = Math.max(0, n.hunger - i.food.nutrition);
  n.thirst = Math.max(0, Math.min(100, n.thirst - i.food.water));
  n.energy = Math.max(0, Math.min(100, energyBefore + (overate ? -Math.max(5, Math.ceil(energy / 2)) : energy)));
  const energyChange = Math.round((n.energy - energyBefore) * 10) / 10;
  const energyText = overate ? ` You were already full; overeating leaves you sluggish. Energy -${-energyChange}.`
    : energy && energyChange > 0 ? ` Energy +${energyChange}${n.energy === 100 ? " (fully restored)" : ""}.` : "";
  const thirstRestored = Math.round((thirstBefore - n.thirst) * 10) / 10;
  const waterText = thirstRestored > 0 && (i.food.drink || verb === "drink") ? ` Thirst -${thirstRestored}${n.thirst === 0 ? " (quenched)" : ""}.` : "";
  s.touch(me);
  // Read before the last mouthful: an emptied canteen forgets what was in it.
  const effects = (i.attrs?.effects as { status: string; chance?: number }[] | undefined) ?? [];
  const serving = structuredClone(i);
  consumePortions(s, i);
  if (["drinks", "alcohol"].includes(wareKind(serving.template, serving))) recordExtraDrink(s, me, thirstBefore, now);
  const v = serving.food!.drink || verb === "drink" ? "drink" : "eat";
  const finish = varyLine(s, me, v, v === "drink"
    ? ["You take a few steady swallows.", "You finish with a last careful sip.", "You pause a moment after drinking.", "You swallow and take a breath."]
    : ["You take your time over the last mouthful.", "You finish eating and brush your hands clean.", "You eat steadily, wasting nothing.", "You pause between mouthfuls to look around."]);
  const out = new Out().to(me.id, `You ${v} ${serving.portions ? "one serving from " : ""}${serving.name}. ${finish}${i.portions && s.get(i.id) ? ` ${portionText(i)}.` : ""}${waterText}${energyText}`).room(`${me.name} ${v}s ${serving.portions ? "from " : ""}${serving.name}.`, me.id)
    .event({ type: v === "drink" ? "drink" : "eat", at: now, actor: me.id, text: `${me.name} consumed ${serving.name}` });
  if (serving.food!.healing && me.stats) {
    const before = me.stats.hp;
    me.stats.hp = Math.min(me.stats.maxHp, before + serving.food!.healing);
    if (me.stats.hp > before) out.to(me.id, `HP +${me.stats.hp - before}.`);
  }
  for (const fx of effects) {
    if (s.rng.next() < (fx.chance ?? 1)) addStatus(s, me, fx.status, now, out);
  }
  if (serving.food!.caffeine) {
    if (hasStatus(me, "caffeinated", now)) addStatus(s, me, "jitters", now, out);
    addStatus(s, me, "caffeinated", now, out);
  }
  for (let n = 0; n < (serving.food!.alcohol ?? 0); n++) addStatus(s, me, "tipsy", now, n === 0 ? out : undefined);
  for (const c of cures) removeStatus(s, me, c, out);
  eatenWell(s, me, serving, now, out);
  // A real meal (not a nibble) that leaves you full.
  if (serving.food!.nutrition >= 15 && n.hunger <= s.config.statusRules.wellFedBelow && hungerBefore > n.hunger && !hasStatus(me, "sick", now)) {
    addStatus(s, me, "well_fed", now, hasStatus(me, "well_fed", now) ? undefined : out);
  }
  if (["water_bottle", "murky_water"].includes(serving.template ?? "") && !serving.attrs?.plasticBottle && (!serving.portions || serving.portions.remaining === 1)
    && s.rng.next() < BOTTLE_RECOVERY_CHANCE) {
    const bottle = s.give(me, "empty_plastic_bottle", now);
    out.to(me.id, `The bottle and cap are still usable. You keep an empty plastic bottle; refill it, or ${commandLink(`drop #${bottle.id}`, `drop ${bottle.name}`)}.`);
  } else if (serving.attrs?.plasticBottle && !portionCount(i)) {
    out.to(me.id, "You screw the cap back onto the empty plastic bottle. It's ready to refill.");
  }
  return out;
};

// ---------- Combat ----------

function pvpBlock(s: AreaState, me: Entity, t: Entity): string | undefined {
  if (s.area.safe && !isAnimal(t)) return "This is a safe place. No fighting here.";
  if (t.kind !== "player") return undefined;
  if (!me.player?.pvp) return "You haven't opted into PvP. Type 'pvp on' if you really want to fight other players.";
  if (!t.player?.pvp) return `${t.name} hasn't opted into PvP.`;
  if (me.player.group && me.player.group === t.player.group) return `${agree(t, "is", "are")} in your group!`;
  return undefined;
}

const attackCmd: Handler = (s, me, args, ctx, verb) => {
  const { now, realNow } = ctx;
  // Aimed with something other than what's in hand: they mean to throw it.
  const ready = aimOf(s, me, realNow);
  if (ready?.target && ready.by && ready.by !== inHand(s, me) && !STYLE_VERBS[verb] && !["rush", "subdue", "knock"].includes(verb)
    && (!args.trim() || args.trim() === `#${ready.target}` || s.find(args.trim(), visible(s, me))?.id === ready.target)) return throwCmd(s, me, `#${ready.by} at #${ready.target}`, ctx, "throw");
  if (STYLE_VERBS[verb] === "shoot" && !carriedBy(s, me).some((i) => i.weapon?.ranged)) return say("You have nothing to shoot with.", me);
  const foes = visible(s, me).filter((e) => e.kind !== "item");
  const q = args.trim();
  const remembered = me.player?.combatTarget;
  const exact = q.startsWith("#") ? q.slice(1) : !q && remembered?.area === s.area.id ? remembered.id : undefined;
  let t = exact ? combatTargets(s, me, now).find((e) => e.id === exact) : s.find(q, foes);
  // Somebody in another place, that a shot from here would reach.
  const aim = parseAim(q), shoots = STYLE_VERBS[verb] === "shoot";
  if (shoots ? aim.dir ? aim.last || !t : !t && !exact && (q || !combatTargets(s, me, now).length)
    : aim.last && !STYLE_VERBS[verb] && verb !== "rush" && s.get(me.equipment?.weapon)?.weapon?.ranged) {
    const shot = aimAt(s, me, args, ctx, verb);
    if (shot === "reload") return runCommand(s, me, "reload", ctx);
    if (shot) return shot;
  }
  // You can swing at a noise.
  if (!t && pitchDark(s, now) && /^(?:it|them|(?:the )?(?:some(?:one|body|thing)|noise|sound|breathing|dark))$/i.test(q)) t = foes.find((e) => isAlive(e) && !knownInDark(s, me, e));
  // A bare 'attack' whose target is gone (or none chosen yet) turns on whoever is after you.
  if (!t && !q && remembered?.id !== "") {
    const threats = combatTargets(s, me, now).filter((e) => (e.kind === "npc" || duelling(s, e, me, now)) && !e.conditions?.bound);
    t = threats.find((e) => e.attrs?.target === me.id) ?? threats.find((e) => e.kind === "player") ?? threats.find((e) => e.kind === "npc" && attitudeOf(e, me) === "hostile");
  }
  if (!exact && (t || !q)) t = battleFoe(s, me, t, now);
  if (!t) {
    if (!q && !foes.some((e) => e.kind === "npc" && isAlive(e))) return say("There's nobody here to fight.", me);
    if (exact) return say("That target is no longer available. Choose another.", me);
    const sc = args.trim() ? findScenery(s, args) : undefined;
    if (sc) return say(`${capitalize(sc.name)} is just part of the scenery here; leave them be.`, me);
    return ask(me, verb, `${capitalize(verb === "k" || verb === "hit" ? "attack" : verb)} whom?`, args, [...new Set(foes.filter((e) => e.kind === "npc" && isAlive(e)).map((e) => voiceInDark(s, me, e, now) ?? namesOf([e])[0]!))]);
  }
  return attackEntity(s, me, t, ctx, verb);
};

const targetCmd: Handler = (s, me, args, { now }) => {
  const q = args.trim();
  if (["clear", "none", "off"].includes(q.toLowerCase())) {
    if (me.player) me.player.combatTarget = { id: "", area: s.area.id };
    s.touch(me);
    return say("Combat target cleared.", me);
  }
  const options = combatTargets(s, me, now);
  if (!q) {
    const current = options.find((e) => e.id === me.player?.combatTarget?.id);
    return say(`${current ? `Target: ${current.name}.` : "No available combat target selected."}`, me);
  }
  const target = q.startsWith("#") ? options.find((e) => e.id === q.slice(1)) : s.find(q, options);
  if (!target) return say("That target is not available here. Choose a visible enemy.", me);
  me.player!.combatTarget = { id: target.id, area: s.area.id };
  s.touch(me);
  return say(`You target ${target.name}.`, me);
};

const again: Handler = (s, me, _args, ctx) => {
  const action = me.player?.repeatAction;
  if (!action || action.area !== s.area.id) return say("No action to repeat here yet. Try an action first, then 'again'.", me);
  if (action.target && !combatTargets(s, me, ctx.now).some((e) => e.id === action.target)) return say("Your last target is no longer available. Choose another target before attacking again.", me);
  return runCommand(s, me, action.line, ctx);
};

/** Attack a specific entity (attack commands and hunting both end up here). */
function attackEntity(s: AreaState, me: Entity, t: Entity, ctx: Ctx, verb: string): Out {
  const { now, realNow } = ctx;
  if (!isAlive(t)) return say("They're already dead.", me);
  if (t.npc?.owner === me.name) return say("That's your own animal!", me);
  const block = pvpBlock(s, me, t);
  if (block) return say(block, me);
  if (t.kind === "npc" && t.npc?.role === "trader" && !t.attrs?.target) {
    // Attacking a trader is allowed but costs: other traders will hear of it (future reputation).
  }
  if (isStunned(me, now)) return say("You're still reeling and can't fight back yet.", me);
  const move = verb === "hunt" ? "attack" : verb;
  const busy = queueNext(s, me, realNow, `${move} #${t.id}`, `${["k", "hit", "kill", "fight"].includes(move) ? "attack" : move === "knock" ? "subdue" : move} ${t.name}`, t);
  if (busy) return busy;
  const rushing = verb === "rush";
  if (rushing && (me.needs?.energy ?? 100) < s.config.stealth.rushEnergy) return say("You're too exhausted to rush. Rest first.", me);
  me.player!.combatTarget = { id: t.id, area: s.area.id };
  (me.attrs ??= {}).lastAttackAt = realNow;
  if (me.conditions?.resting) delete me.conditions.resting;
  const subdue = verb === "subdue" || verb === "knock";
  // Striking from cover only works on something that hasn't noticed you yet.
  const stalked = me.attrs.stalking === t.id && concealed(s, me, now) && !canSee(s, t, me, now);
  delete me.attrs.stalking;
  const held = s.get(inHand(s, me));
  // Up close, a gun knocks people out with its butt.
  const style = STYLE_VERBS[verb] ?? (subdue && held?.weapon?.ranged && rangeBetween(s, me, t, now) === "close" ? "bash" : undefined);
  const steady = useAim(s, me, { target: t.id, by: style === "unarmed" ? "" : held?.id ?? "" }, realNow);
  const out = new Out();
  if (rushing) {
    reveal(s, me);
    spendEnergy(s, me, s.config.stealth.rushEnergy, out);
    addStatus(s, me, "exposed", now, out);
    out.to(me.id, `You rush ${t.name} (+${2 + skillBonus(s, me, "athletics")} attack).`);
  }
  out.merge(attack(s, me, t, now, { subdue, style, aim: steady, bonus: rushing ? 2 + skillBonus(s, me, "athletics") : 0 }));
  const repeatVerb = verb === "hunt" ? "attack" : verb;
  me.player!.repeatAction = { line: `${repeatVerb} #${t.id}`, label: `${capitalize(repeatVerb)} ${t.name}`, area: s.area.id, target: t.id };
  s.touch(me);
  if (rushing) practice(s, me, "athletics", now, out);
  if (t.kind === "player") {
    me.player!.hostileUntil = now + s.config.pvp.hostileMinutes * MINUTE;
    s.touch(me);
  }
  // The target reacts if it can.
  if (s.entities.has(t.id) && isAlive(t) && isAwake(t, now) && !t.conditions?.bound && t.kind === "npc") {
    if (t.npc?.skittish && !stalked && !holderOf(s, t, now) && s.rng.next() < s.config.hunting.preyBoltChance) {
      if (wildlifeProfile(t)) out.merge(scatterWildlife(s, t, now, realNow, me));
      else {
        out.room(`${capitalize(t.name)} bolts and vanishes into the ruins.`);
        out.event({ type: "despawn", at: now, target: t.id, text: `${t.name} escaped` });
        s.remove(t.id);
      }
    } else if (!t.npc?.skittish) {
      out.merge(npcTurn(s, t, now, realNow));
    }
  }
  // Anybody else good enough at this doesn't wait to be asked.
  for (const e of s.here()) {
    if (e === t || e.kind !== "npc" || e.attrs?.target !== me.id || !isAlive(e) || !isAwake(e, now) || e.conditions?.bound || inBattle(e) || threatOf(e) < 3 && drillOf(e) < 2) continue;
    if (!out.transfers.some((x) => x.entity === e.id)) out.merge(npcTurn(s, e, now, realNow));
  }
  return out;
}

const stance: Handler = (s, me, args) => {
  const want = args.trim().toLowerCase();
  const names = Object.keys(s.config.combat.stances);
  const cur = (me.attrs?.stance as string | undefined) ?? "normal";
  if (!want) return say(`You're fighting in a ${cur} stance. Options: ${names.join(", ")}.`, me);
  const pick = names.find((n) => n.startsWith(want));
  if (!pick) return say(`Stances: ${names.join(", ")}.`, me);
  (me.attrs ??= {}).stance = pick;
  s.touch(me);
  const st = s.config.combat.stances[pick as keyof typeof s.config.combat.stances];
  const fmt = (n: number) => (n >= 0 ? `+${n}` : String(n));
  return say(`You shift into a ${pick} stance (attack ${fmt(st.attack)}, defense ${fmt(st.defense)}).`, me);
};

/** Get hold of somebody, or tighten the hold you have. */
const grappleCmd: Handler = (s, me, args, ctx, verb) => {
  const { now, realNow } = ctx, targets = combatTargets(s, me, now), q = args.trim().replace(/^(?:with|onto|on|hold of)\s+/i, "");
  const t = q ? s.find(q, visible(s, me).filter((e) => e.kind !== "item" && e.id !== me.id)) : holding(s, me, now) ?? targets.find((e) => e.id === me.player?.combatTarget?.id) ?? targets.find((e) => e.attrs?.target === me.id);
  if (!t) return ask(me, verb, `${capitalize(verb)} whom?`, args, namesOf(targets));
  if (!t.stats || !isAlive(t)) return say("They're already dead.", me);
  if (!isAwake(t, now) || t.conditions?.bound) return say(`${capitalize(t.name)} isn't going anywhere.`, me);
  if (t.npc?.owner === me.name) return say("That's your own animal!", me);
  if (t.template === "rat_swarm") return say("There's nothing to get hold of. It's all rats.", me);
  const block = pvpBlock(s, me, t);
  if (block) return say(block, me);
  if (isStunned(me, now)) return say("You're still reeling.", me);
  if (blockedBy(me, "move", now)) return say(`You can't get hold of anyone while you're ${blockedBy(me, "move", now)!.name}.`, me);
  const busy = queueNext(s, me, realNow, `grapple #${t.id}`, `grapple ${t.name}`, t);
  if (busy) return busy;
  const steady = useAim(s, me, { target: t.id, by: inHand(s, me) }, realNow);
  (me.attrs ??= {}).lastAttackAt = realNow;
  delete me.attrs.stalking;
  me.player!.combatTarget = { id: t.id, area: s.area.id };
  me.player!.repeatAction = { line: `grapple #${t.id}`, label: `Grapple ${t.name}`, area: s.area.id, target: t.id };
  if (me.conditions?.resting) delete me.conditions.resting;
  const out = grapple(s, me, t, now, realNow, steady);
  // What's got loose, or was never caught, doesn't stay for more.
  if (s.entities.has(t.id) && isAwake(t, now) && !holderOf(s, t, now) && t.kind === "npc" && canSee(s, t, me, now)) {
    if (!t.npc?.skittish) out.merge(npcTurn(s, t, now, realNow));
    else if (wildlifeProfile(t) && s.rng.next() < s.config.hunting.preyBoltChance) out.merge(scatterWildlife(s, t, now, realNow, me));
  }
  return out;
};

const bind: Handler = (s, me, args, { now, realNow }) => {
  const [who, post] = tiedTo(args);
  const t = s.find(who, visible(s, me).filter((e) => e.kind !== "item"));
  if (!t) return ask(me, "tie", "Tie up whom?", args);
  if (t.conditions?.bound) return say(`${capitalize(t.name)} is already tied up.`, me);
  const mine = holderOf(s, t, now)?.id === me.id;
  if (isAwake(t, now) && isAlive(t) && !mine) return say(`${capitalize(t.name)} won't hold still for that. Knock them out or get hold of them first.`, me);
  if (!isAlive(t)) return say("There's no point tying up a corpse.", me);
  if (t.kind === "player" && !me.player?.pvp) return say("You haven't opted into PvP.", me);
  const rope = findWith(carriedBy(s, me), "binding");
  if (!rope) return say(needMessage("binding", "tie anyone up"), me);
  if (mine) {
    // They don't make it easy.
    const busy = queueNext(s, me, realNow, `tie #${t.id}`, `tie up ${t.name}`, t);
    if (busy) return busy;
    (me.attrs ??= {}).lastAttackAt = realNow;
    s.touch(me);
    if (!grip(s, me, t, now, s.config.combat.grapple.held)) return new Out().to(me.id, `You fumble with ${rope.name} while ${t.name} fights you. You still have hold of them.`).room(`${me.name} tries to tie up ${t.name}, who's having none of it.`, me.id);
    letGo(s, t);
    reveal(s, me);
  }
  s.remove(rope.id);
  tieUp(s, t, me.name, now, post);
  const at = post ? ` to ${post}` : "";
  const out = new Out()
    .to(me.id, `You tie ${t.name} up tight${at} with ${rope.name}.`)
    .room(`${me.name} ties ${t.name} up${at} with ${rope.name}.`, me.id)
    .event({ type: "bind", at: now, actor: me.id, target: t.id, text: `${me.name} tied up ${t.name}${at} with rope; they are left bound here` });
  askFate(s, t, me, now, out);
  return out;
};

const free: Handler = (s, me, args, { now }) => {
  const caught = holding(s, me, now);
  if (caught && (!args.trim() || s.find(args.trim(), [caught]))) {
    letGo(s, caught);
    return new Out().to(me.id, `You let go of ${caught.name}.`).to(caught.id, `${capitalize(me.name)} lets go of you.`).room(`${me.name} lets go of ${caught.name}.`, me.id, caught.id);
  }
  const t = s.find(args.trim(), visible(s, me).filter((e) => e.kind !== "item"));
  if (!t?.conditions?.bound) return say("Nobody like that is tied up here.", me);
  const by = t.conditions.boundBy;
  untie(s, t);
  s.give(me, "rope", now);
  const out = new Out().to(me.id, `You untie ${t.name} and coil up the rope.`).room(`${me.name} unties ${t.name}.`, me.id)
    .event({ type: "free", at: now, actor: me.id, target: t.id, text: `${me.name} freed ${t.name}` });
  if (t.attrs?.target === me.id) delete t.attrs.target;
  return out.merge(freed(s, me, t, by, now));
};

const bandage: Handler = (s, me, args, ctx) => bandageWith(s, me, args, ctx);

function bandageWith(s: AreaState, me: Entity, args: string, { now }: Ctx, selected?: Entity): Out {
  const tw = targetWords(args);
  const target = tw.self ? me : s.find(tw.q, aidPeople(s, me));
  if (!target?.stats) return ask(me, "bandage", "Bandage whom? (yourself, or someone here)", args);
  if (!isAlive(target)) return say(`${capitalize(target.name)} is dead. Bandaging won't bring ${pronoun(target, "object")} back.`, me);
  if (target.npc && target.attrs?.target === me.id && isAwake(target, now) && !target.conditions?.bound) return say(`${capitalize(target.name)} won't let you get that close.`, me);
  let b = selected ?? findWith(carriedBy(s, me).sort((a, b) => qualityRank(b) - qualityRank(a)), "medical");
  const lying = b ? undefined : s.here().find((e) => e.kind === "item" && !e.fixed && can(e, "medical"));
  if (lying) {
    lying.loc = { in: me.id };
    s.touch(lying);
    b = lying;
  }
  if (!b) return say(`${needMessage("medical", "bandage wounds")} Two rags make a bandage: '${mk("cmd", "craft bandage")}'.`, me);
  if (b.portions) consumePortions(s, b);
  else s.consumeItem(me.id, b);
  const injured = target.stats.hp < target.stats.maxHp || !!target.conditions?.bleeding;
  let heal = roll(s.rng, String(b.attrs?.heals ?? "2d4+2")) + skillPower(s, me, "medicine");
  const helping = target.id !== me.id;
  if (helping) heal = Math.round(heal * 1.5); // Patching someone else up works better.
  heal = Math.min(heal, target.stats.maxHp - target.stats.hp);
  target.stats.hp = Math.min(target.stats.maxHp, target.stats.hp + heal);
  const stoppedBleeding = !!target.conditions?.bleeding;
  if (target.conditions?.bleeding) delete target.conditions.bleeding;
  s.touch(target);
  const out = new Out();
  if (helping) {
    out.to(me.id, `You bandage ${target.name}'s wounds (${mk("heal", `+${heal} HP`)}).`).to(target.id, `${me.name} bandages your wounds (${mk("heal", `+${heal} HP`)}).`)
      .room(`${me.name} bandages ${target.name}.`, me.id, target.id);
    if (target.kind === "player" && injured) out.merge(grantXp(s, me, 3, " for helping"));
  } else {
    out.to(me.id, `You bandage yourself (${mk("heal", `+${heal} HP`)}).`).room(`${me.name} bandages their wounds.`, me.id);
  }
  if (injured) practice(s, me, "medicine", now, out);
  // Natural healing is slow; a clean dressing hurries it along.
  if (injured && target.stats.hp < target.stats.maxHp) addStatus(s, target, "dressed", now, undefined, { quiet: true });
  if (stoppedBleeding) out.to(target.id, mk("good", "The bleeding stops."));
  for (const c of curesOf(b, target, now)) removeStatus(s, target, c, out);
  tended(s, me, target, injured, now, out);
  return out;
}

/** Sweep someone's legs: down they go (or you do). Works on people and animals; big things are harder. */
const trip: Handler = (s, me, args, { now, realNow }) => {
  const foes = visible(s, me).filter((e) => e.kind !== "item" && e.id !== me.id);
  const t = s.find(args.trim(), foes);
  if (!t) return ask(me, "trip", "Trip whom?", args, namesOf(foes.filter((e) => e.kind === "npc" && isAlive(e))));
  if (!isAlive(t)) return say("They're already dead.", me);
  if (!isAwake(t, now) || hasStatus(t, "knocked_down", now)) return say(`${capitalize(t.name)} is already on the ground.`, me);
  if (t.npc?.owner === me.name) return say("That's your own animal!", me);
  const block = pvpBlock(s, me, t);
  if (block) return say(block, me);
  if (isStunned(me, now)) return say("You're still reeling.", me);
  if (hasStatus(me, "knocked_down", now)) return say("Hard to trip anyone from the ground. 'stand' first.", me);
  const busy = queueNext(s, me, realNow, `trip #${t.id}`, `trip ${t.name}`, t);
  if (busy) return busy;
  (me.attrs ??= {}).lastAttackAt = realNow;
  if (me.conditions?.resting) delete me.conditions.resting;
  const big = Number(t.attrs?.weight ?? 0) > 120 ? 3 : 0;
  const r = s.rng.die(20) + mod(me.stats?.agi ?? 10) + statusMod(me, "attack", now);
  const dc = s.config.statusRules.tripDc + mod(t.stats?.agi ?? 10) + big;
  const tName = t.name;
  const out = new Out();
  if (r >= dc) {
    out.to(me.id, `You hook a foot behind ${tName} and sweep.`);
    addStatus(s, t, "knocked_down", now, out);
  } else if (r >= dc - 4) {
    out.to(me.id, `You catch ${tName}'s leg; they stagger but stay up.`);
    addStatus(s, t, "off_balance", now, out);
  } else {
    out.to(me.id, `${capitalize(tName)} steps out of the way.`).room(`${me.name} tries to trip ${tName} and misses.`, me.id, t.id);
    out.to(t.id, `${me.name} tries to trip you. You step clear.`);
    addStatus(s, me, "off_balance", now, out);
  }
  if (t.kind === "npc") {
    out.merge(onAssault(s, t, me, now));
    onHurt(s, t, me, now);
    out.event({ type: "miss", at: now, actor: me.id, target: t.id, text: `${me.name} went for ${t.name}'s legs`, data: { style: "trip" } });
    s.touch(t);
  } else if (t.kind === "player") {
    me.player!.hostileUntil = now + s.config.pvp.hostileMinutes * MINUTE;
  }
  return out;
};

/** A pep talk for someone else here: a short buff. Rewards sticking together. */
const encourage: Handler = (s, me, args, { now }) => {
  const others = s.here().filter((e) => e.kind === "player" && e.id !== me.id && e.player?.online && isAlive(e));
  const t = args.trim() ? s.find(args.trim(), others) : others.length === 1 ? others[0] : undefined;
  if (!t) {
    if (!others.length) return say("There's nobody here to encourage.", me);
    return ask(me, "encourage", "Encourage whom?", args, namesOf(others));
  }
  const last = me.attrs?.encouragedAt as number | undefined;
  const cd = s.config.statusRules.encourageCooldownMinutes * MINUTE;
  if (last !== undefined && now - last < cd && now >= last) return say("You gave a pep talk just a little while ago. Words wear thin; give it some time.", me);
  (me.attrs ??= {}).encouragedAt = now;
  s.touch(me);
  const out = new Out().to(me.id, `You clap ${t.name} on the shoulder: you've got their back.`)
    .to(t.id, `${me.name} claps you on the shoulder.`).room(`${me.name} gives ${t.name} a few words of encouragement.`, me.id, t.id);
  addStatus(s, t, "encouraged", now, out);
  return out;
};

const revive: Handler = (s, me, args, { now }) => {
  const t = s.find(targetWords(args).q, aidPeople(s, me));
  if (!t) return ask(me, "revive", "Revive whom?", args);
  if (!isAlive(t)) return say(`${capitalize(t.name)} is dead. You can't revive ${pronoun(t, "object")}.`, me);
  if (isAwake(t, now)) return say(`${t.name} is awake already.`, me);
  cancelCompression(s, me, undefined, now);
  reveal(s, me);
  delete t.conditions!.unconsciousUntil;
  delete t.conditions!.resting;
  t.stats!.hp = Math.max(t.stats!.hp, Math.ceil(t.stats!.maxHp * Math.min(1, s.config.knockout.reviveFraction + skillEdge(s, me, "medicine") * FIRST_AID.revivePerLevel)));
  s.touch(t);
  const learned = new Out();
  practice(s, me, "medicine", now, learned);
  return learned
    .to(me.id, `You help ${t.name} back to consciousness.`)
    .to(t.id, `${me.name} brings you back to consciousness.`)
    .room(`${me.name} revives ${t.name}.`, me.id, t.id)
    .merge(grantXp(s, me, 5, " for saving a friend"))
    .event({ type: "wake", at: now, actor: me.id, target: t.id, text: `${me.name} revived ${t.name}` });
};

const pvp: Handler = (s, me, args, { now }) => {
  const a = args.trim().toLowerCase();
  const p = me.player!;
  if (a === "on") {
    p.pvp = true;
    s.touch(me);
    const noted = new Out();
    notePvp(s, me, noted);
    return noted.to(me.id, "PvP is ON. Other PvP players can attack you, and you them. Be careful out there.")
      .room(`${me.name} looks ready for trouble.`, me.id).event({ type: "pvp", at: now, actor: me.id, text: `${me.name} turned PvP on` });
  }
  if (a === "off") {
    if ((p.hostileUntil ?? 0) > now) return say("You attacked someone recently; you can't turn PvP off yet.", me);
    p.pvp = false;
    s.touch(me);
    const noted = new Out();
    notePvp(s, me, noted);
    return noted.to(me.id, "PvP is off. Other players can't attack you.");
  }
  return say(`PvP is ${p.pvp ? "ON" : "off"}. Use 'pvp on' or 'pvp off'.`, me);
};

// ---------- Groups ----------

/**
 * Parties ('party' or 'group'): persistent, across areas. Offline the area runs the rules itself;
 * deployed, the World object does (see parties.ts).
 */
const group: Handler = (s, me, args, { now }) => {
  if (!s.partyBook) {
    const o = new Out();
    o.host.push({ type: "party", player: me.name, args: args.trim() });
    return o;
  }
  const res = partyCommand(s.partyBook, me.name, args, Date.now(), {
    account: (n) => s.playerByName(n)?.name,
    online: (n) => !!s.playerByName(n)?.player?.online,
  });
  const out = new Out();
  for (const n of res.notes) for (const name of n.to) {
    const p = s.playerByName(name);
    if (p?.player?.online) out.to(p.id, n.text);
  }
  for (const [name, g] of Object.entries(res.groups)) {
    const p = s.playerByName(name);
    if (!p?.player) continue;
    if (g) p.player.group = g;
    else { delete p.player.group; }
    s.touch(p);
    out.event({ type: "group", at: now, actor: p.id, text: `${p.name} ${g ? `joined party ${g}` : "left their party"}` });
  }
  return out;
};

const psay: Handler = (s, me, args, ctx) => group(s, me, `say ${args}`, ctx, "party");


// ---------- Following ----------
// Follow a player or an NPC and you move when they do. Followers can be shaken off ('lose'),
// and 'nofollow on' turns away anyone outside your party. Tamed animals 'heel' and 'stay'.

/** Players (here) following this one, and animals told to heel. */
export function followersOf(s: AreaState, leader: Entity): Entity[] {
  return s.here().filter((e) => e.id !== leader.id && (
    (e.kind === "player" && (leader.kind === "player" ? e.player?.following === leader.name && !e.player?.followingNpc : e.player?.followingNpc === leader.id)) ||
    (e.kind === "npc" && e.npc?.mind?.goal?.kind === "follow" && e.npc.mind.goal.target === leader.id)));
}

function stopFollowing(s: AreaState, me: Entity, out: Out): string | undefined {
  const was = me.player?.following;
  if (!was) return undefined;
  delete me.player!.following;
  delete me.player!.followingNpc;
  // Their destination comes off your map with them.
  if (me.player!.guide?.heading) out.host.push({ type: "map", player: me.name });
  delete me.player!.guide;
  delete me.player!.lastSeen;
  s.touch(me);
  return was;
}

function followStatus(s: AreaState, me: Entity): string {
  const f = me.player?.following;
  const mine = followersOf(s, me);
  return [
    f ? `You're following ${f}.` : "You're not following anyone.",
    mine.length ? `Following you: ${mine.map((e) => e.name).join(", ")}.` : "Nobody is following you.",
    me.player?.noFollow ? "You're turning away followers outside your party." : "",
  ].filter(Boolean).join("\n");
}

const follow: Handler = (s, me, args) => {
  const a = args.trim().toLowerCase().replace(/^(after|behind)\s+/, "");
  const p = me.player!;
  if (!a) return say(followStatus(s, me), me);
  if (["none", "stop", "nobody", "no one", "off", "noone"].includes(a)) return unfollow(s, me, "", { now: 0, realNow: 0 }, "unfollow");
  if (a === "me" || a === "myself") return say("You're already right behind yourself.", me);
  const cands = s.here().filter((e) => e.id !== me.id && (e.kind === "player" ? !!e.player?.online : e.kind === "npc" && isAlive(e)));
  const t = s.find(a, cands);
  if (!t) return ask(me, "follow", "Follow whom?", args, namesOf(cands));
  const max = s.config.follow.maxFollowers;
  const out = new Out();
  if (t.kind === "player") {
    // No loops: Ana follows Bo follows Ana.
    for (let cur: Entity | undefined = t, i = 0; cur && i < 20; i++) {
      const next = cur.player?.following;
      if (!next) break;
      if (next === me.name) return say(`${t.name} is ${cur === t ? "" : "(in a roundabout way) "}following you. One of you has to lead.`, me);
      cur = s.playerByName(next);
    }
    if (t.player?.noFollow && (!p.group || p.group !== t.player.group)) return say(`${t.name} doesn't want company right now.`, me);
    if (followersOf(s, t).length >= max) return say(`${t.name} already has a crowd behind ${pronoun(t, "object")}.`, me);
    stopFollowing(s, me, out);
    p.following = t.name;
    s.touch(me);
    out.host.push({ type: "guide", player: me.id });
    return out.to(me.id, `You start following ${t.name}.`)
      .to(t.id, `${me.name} starts following you.`)
      .room(`${me.name} falls in behind ${t.name}.`, me.id, t.id);
  }
  // NPCs: they have a say.
  const name = capitalize(t.name);
  if (t.npc?.owner === me.name) return say(`${name} is yours. 'heel ${t.keywords[0]}' to have it follow you, 'stay ${t.keywords[0]}' to leave it.`, me);
  if (!isAwake(t, 0) || t.conditions?.bound) return say(`${name} isn't going anywhere.`, me);
  if (t.attrs?.target === me.id) return say(`${name} is busy trying to kill you.`, me);
  if (["prey", "livestock"].includes(t.npc?.role ?? "")) return say(`${name} bolts as soon as you get close.`, me);
  if (t.npc?.temper === "aggressive" || (t.npc?.mind?.mood ?? 0) <= -25) {
    return out.to(me.id, `${name} rounds on you: "Stop dogging me." You'd better not push it.`).room(`${name} glares at ${me.name}.`, me.id);
  }
  stopFollowing(s, me, out);
  p.following = t.name;
  p.followingNpc = t.id;
  s.touch(me);
  const settled = ["trader", "guard"].includes(t.npc?.role ?? "");
  return out.to(me.id, `You fall in behind ${t.name}.${settled ? ` (${name} doesn't look like going anywhere soon.)` : ""}`)
    .room(`${me.name} falls in behind ${t.name}.`, me.id);
};

const unfollow: Handler = (s, me) => {
  const out = new Out();
  const was = stopFollowing(s, me, out);
  if (!was) return say("You're not following anyone.", me);
  out.to(me.id, `You stop following ${was}.`);
  const t = s.playerByName(was);
  if (t?.player?.online) out.to(t.id, `${me.name} stops following you.`);
  return out;
};

/** Shake off a follower (or all of them). Always works: it's your say who tags along. */
const lose: Handler = (s, me, args) => {
  const a = args.trim().toLowerCase().replace(/^(off\s+)?/, "");
  const mine = followersOf(s, me);
  if (!mine.length) return say("Nobody is following you.", me);
  const targets = !a || a === "all" || a === "everyone" || a === "followers" ? mine : [s.find(a, mine)].filter((e): e is Entity => !!e);
  if (!targets.length) return ask(me, "lose", "Lose whom?", args, namesOf(mine));
  const out = new Out();
  for (const f of targets) {
    if (f.kind === "player") {
      stopFollowing(s, f, out);
      out.to(f.id, `${me.name} waves you off. You stop following ${pronoun(me, "object")}.`);
    } else {
      setGoal(s, f, "idle", 0, { by: "player" });
    }
    out.to(me.id, f.kind === "player" ? `You tell ${f.name} to stop following you.` : `You shoo ${f.name} away.`);
  }
  out.room(`${me.name} shakes off ${targets.map((f) => f.name).join(" and ")}.`, me.id, ...targets.map((f) => f.id));
  return out;
};

const followers: Handler = (s, me) => say(followStatus(s, me), me);

const nofollow: Handler = (s, me, args) => {
  const a = args.trim().toLowerCase();
  const p = me.player!;
  p.noFollow = a === "off" ? false : a === "on" ? true : !p.noFollow;
  s.touch(me);
  if (!p.noFollow) return say("Anyone can follow you again.", me);
  const out = say("You'll turn away followers who aren't in your party.", me);
  for (const f of followersOf(s, me)) {
    if (f.kind !== "player" || (p.group && f.player?.group === p.group)) continue;
    stopFollowing(s, f, out);
    out.to(f.id, `${me.name} doesn't want company. You stop following ${pronoun(me, "object")}.`);
    out.to(me.id, `${f.name} stops following you.`);
  }
  return out;
};

/** Your tamed animal follows you ('heel'), or stays put ('stay'). */
const heel: Handler = (s, me, args, { now }, verb) => {
  const mine = s.here().filter((e) => e.kind === "npc" && e.npc?.owner === me.name && isAlive(e));
  if (!mine.length) return say("You have no animals here.", me);
  const t = args.trim() ? s.find(args.trim(), mine) : mine.length === 1 ? mine[0] : undefined;
  if (!t) return ask(me, verb, `${capitalize(verb)} which one?`, args, namesOf(mine));
  if (verb === "stay") {
    setGoal(s, t, "idle", now, { by: "player" });
    return say(`You tell ${t.name} to stay. It settles down.`, me);
  }
  setGoal(s, t, "follow", now, { target: me.id, hours: 24 * 365, by: "player" });
  return new Out().to(me.id, `${capitalize(t.name)} trots to your side. It'll follow you now.`).room(`${capitalize(t.name)} falls in at ${me.name}'s heel.`, me.id);
};

/** 'claim crate [for me | for party]' locks a stash; 'claim base' / 'claim here' claims this room as a base (bases.ts). */
const claim: Handler = (s, me, args, { now }) => {
  const a = args.trim();
  const base = /^(?:(?:this\s+)?(?:base|place|room|here|spot))(?:\s+(.*))?$/i.exec(a);
  if (base) return baseCommand(s, me, `claim ${base[1] ?? ""}`, now);
  const m = /^(.*?)(?:\s+for\s+(.+))?$/i.exec(a)!;
  const c = s.find(m[1]!.trim() || "locker", visible(s, me));
  if (!c?.container || !c.fixed) return say("There's nothing like that to claim here. ('claim base' to claim this room as your base.)", me);
  return claimStash(s, me, c, m[2] ?? "", now);
};

const unclaim: Handler = (s, me, args) => {
  const c = s.find(args.trim() || "crate", visible(s, me));
  if (!c?.container || !c.fixed) return say("There's nothing like that here.", me);
  return unclaimStash(s, me, c);
};

/** 'force crate': pry a locked stash open. */
const force: Handler = (s, me, args, { now }) => {
  const c = s.find(args.trim().replace(/^open\s+/i, "") || "crate", visible(s, me));
  if (!c?.container) return say(args.trim() ? `You don't see "${args.trim()}" here.` : "Force what open?", me);
  return forceStash(s, me, c, now, inFight(s, me, now));
};

const base: Handler = (s, me, args, { now }) => baseCommand(s, me, args, now);

// ---------- NPCs: talking, quests, trading, taming ----------

const talk: Handler = (s, me, args, ctx) => {
  const { now } = ctx;
  const people = visible(s, me).filter((e) => e.kind === "npc");
  const question = /^(.*?)\babout(?:\s+(.*))?$/i.exec(args.trim())
    ?? /^(\S+?)\s+((?:who|what|where|why|how|when|if|for)\b.*)$/i.exec(args.trim());
  let target = (question ? question[1]! : args).trim().replace(/^(?:to|with)\s+/i, "");
  const topic = question ? question[2]?.trim().replace(/[.!?]+$/, "") ?? "" : undefined;
  if (!target && topic !== undefined) {
    const current = me.attrs?.dialog as DialogState | undefined;
    if (current?.area === s.area.id) target = current.with.startsWith("scenery:") ? current.with.slice(8) : s.get(current.with)?.name ?? "";
  }
  const t = s.find(target, people);
  // A name clicked further up the page, after they left.
  if (!t && target.startsWith("#")) return say("They aren't here any more.", me);
  const sc = target ? findScenery(s, target, true) : undefined;
  if (!t || (sc && matchTier(sc, target) > matchTier(t, target))) {
    if (sc) {
      const c = characterFor(CHARACTERS, sc);
      if (topic !== undefined) return carryOn(s, me, discuss(s, me, sc, topic, c), c, undefined);
      if (c) {
        if (jot(me, { at: now, kind: "person", text: c.name, more: sc.desc, area: s.area.id, ref: `scenery:${c.id}` })) s.touch(me);
        return showNode(s, me, c, undefined, c.start);
      }
      delete (me.attrs ??= {}).dialog;
      s.touch(me);
      return say(`${capitalize(sc.name)} says: ${varyLine(s, me, `talk:${s.area.id}:${sc.name}`, sc.talk ?? [])}`, me);
    }
    const awake = people.filter((p) => isPerson(p) && isAwake(p, now) && isAlive(p)), names = namesOf(awake);
    // By id, since two people can share a name. Those two are told apart by their looks.
    const talkable = [
      ...awake.map((p, i) => ({ label: names.indexOf(names[i]!) === names.lastIndexOf(names[i]!) ? names[i]! : listName(p), cmd: `talk #${p.id}` })),
      ...(s.area.scenery ?? []).filter((x) => x.talk?.length).map((x) => ({ label: x.name, cmd: `talk ${x.name}` })),
    ];
    if (!target && talkable.length === 1) return talk(s, me, talkable[0]!.cmd.slice(5), ctx, "talk");
    return ask(me, "talk", talkable.length ? "Talk to whom?" : "There's nobody here to talk to.", target, talkable);
  }
  if (!isAwake(t, now) || !isAlive(t)) return say(`${capitalize(t.name)} isn't in a state to talk.`, me);
  if (!isPerson(t)) {
    delete (me.attrs ??= {}).dialog;
    s.touch(me);
    return say(t.npc?.owner === me.name
      ? `${capitalize(t.name)} perks up at your voice. Try 'heel ${t.keywords[0]}' or 'stay ${t.keywords[0]}'.`
      : `${capitalize(t.name)} ${t.npc?.role === "predator" ? "watches you warily" : "pauses to listen"}, but can't answer in words.`, me);
  }
  if (hiding(t)) return say(`${capitalize(t.name)} shakes ${pronoun(t, "determiner")} head at you, and stays down.`, me);
  if (knownThief(s, me, t)) return confront(s, me, t, now);
  const seen = catchEye(s, me, t, now);
  if (seen) return seen;
  if (wontTalk(t, me, now)) return say(`${capitalize(t.name)} isn't going to talk to you. Not after that.`, me);
  const character = characterFor(CHARACTERS, t);
  const family = topic === undefined ? kinTalk(s, me, t, now) ?? scoreTalk(s, me, t, now) : undefined;
  if (family) return family;
  if (topic && /^(services|service)$/i.test(topic)) return npcServiceCommand(s, me, `#${t.id}`, ctx, true);
  if (character && topic !== undefined && ["home", "family", "occupation"].includes(meaningOf(topic) ?? "")) {
    const current = me.attrs?.dialog as DialogState | undefined;
    if (current?.with !== t.id || current.char !== character.id) showNode(s, me, character, t, character.start, true);
    const answer = askPerson(s, me, t, topic, now);
    return "run" in answer ? runCommand(s, me, answer.run, ctx) : answer;
  }
  if (topic !== undefined && !character && !topicIsBusiness(topic)) {
    const answer = askPerson(s, me, t, topic, now);
    return "run" in answer ? runCommand(s, me, answer.run, ctx) : answer;
  }
  if (!character && topic === undefined) return talkWith(s, me, t, now);
  rememberConversation(s, t, me, now);
  if (topic !== undefined) return carryOn(s, me, discuss(s, me, t, topic, character, now), character, t);
  if (character) {
    if (t.npc?.mind) feel(s, t, s.config.minds.moodChat, `talked with ${me.name}`, now);
    const heard = remark(s, t, me, now);
    const talk = showNode(s, me, character, t, character.start);
    return heard ? talk.prepend(me.id, `${capitalize(t.name)}: "${heard}"`) : talk;
  }
  return new Out();
};

/** After a question in the middle of an authored conversation, the replies are still there to pick. */
function carryOn(s: AreaState, me: Entity, out: Out, c: CharacterDef | undefined, npc: Entity | undefined): Out {
  const state = me.attrs?.dialog as DialogState | undefined;
  return c && state?.char === c.id && !out.host.length ? out.merge(showNode(s, me, c, npc, state.node, true)) : out;
}

const accept: Handler = (s, me, _a, { now, realNow }) => {
  if (giftFor(s, me, realNow)) return answerGift(s, me, true, realNow, now);
  const id = me.attrs?.offered as string | undefined;
  const def = id ? s.quests[id] : undefined;
  if (!def) {
    // No job on offer: maybe a party invite.
    return group(s, me, "accept", { now, realNow: 0 }, "party");
  }
  const log = questLog(me);
  delete me.attrs!.offered;
  s.touch(me);
  if (log[def.id] && !canOffer(def, me, s.worldFlags)) return say(log[def.id]!.done ? `You've already completed ${def.title}.` : `You're already working on ${def.title}.\n${questStatus(def, log[def.id]!, questHeld(s, me, def)).join("\n")}`, me);
  if (!canOffer(def, me, s.worldFlags)) return say(`${def.title} isn't available yet.`, me);
  return takeQuest(s, me, def);
};

const quests: Handler = (s, me, args, { now }) => {
  const control = /^(abandon|focus|unfocus|star|unstar)\s*(.*)$/i.exec(args.trim());
  if (control) return missionControl(s, me, control[1] === "star" ? "focus" : control[1] === "unstar" ? "unfocus" : control[1]!, control[2]!, now);
  const log = questLog(me);
  const lines: string[] = [], done: string[] = [], abandoned: string[] = [];
  const focused = new Set((me.attrs?.focusedJobs as string[] | undefined) ?? []);
  for (const [id, prog] of Object.entries(log).sort(([a], [b]) => Number(focused.has(b)) - Number(focused.has(a)))) {
    const def = s.quests[id];
    if (!def) continue;
    if (prog.abandoned) { abandoned.push(def.title); continue; }
    if (prog.done) {
      done.push(prog.failed ? `${def.title} (lost)` : def.title);
      continue;
    }
    const status = questStatus(def, prog, questHeld(s, me, def));
    if (focused.has(id)) status[0] = `★ ${status[0]}`;
    lines.push(...status);
    const { due, late } = runTimes(prog, now);
    if (due || late) lines.push(late ? "It's late." : `It's wanted ${due}.`);
  }
  lines.push(...openScores(me, now).map((x) => `${x.title}. ${x.about} ${x.back}`), ...promisesOf(me, now), ...personalJobLines(me, now));
  if (!lines.length) lines.push("You have no jobs on. People you meet may have work.");
  if (done.length) lines.push(`[done] ${done.join(", ")}`);
  if (abandoned.length) lines.push(`[abandoned] ${abandoned.join(", ")}`);
  return say(lines.join("\n"), me);
};

/** Where they've been, who they've met and what they've done, newest first. */
const diary: Handler = (s, me) => say(journalText(s, me), me);

/** Every stall here that would serve them. */
export const stallsHere = (s: AreaState, me: Entity): Entity[] => visible(s, me).filter((e) => isShopkeeper(e) && canTrade(s, e, me, s.now));

/**
 * Whoever here would trade with them: whoever they last dealt with, if there's a choice. Naming a ware (`ware`)
 * tries the other stalls when that one hasn't got it.
 * `settle` false: only asking, so their wares are left as they are.
 */
export function traderHere(s: AreaState, me: Entity, settle = true, ware = ""): Entity | undefined {
  const stalls = stallsHere(s, me);
  let t = stalls.find((e) => e.id === me.attrs?.stall) ?? stalls[0];
  if (t && ware && stalls.length > 1) {
    const has = (e: Entity) => { const id = wareFor(s, e, ware); return !!id && stockOf(s, e, id) >= 1; };
    if (!has(t)) t = stalls.find(has) ?? t;
  }
  if (t && settle) settleWares(s, t);
  return t;
}

/** The stall they're at, so "list" and "buy" go on meaning the same one. */
function standAt(s: AreaState, me: Entity, t: Entity): void {
  if (me.attrs?.stall === t.id) return;
  (me.attrs ??= {}).stall = t.id;
  s.touch(me);
}

/** What to call a stall when there are several: what's sold there and who by. */
function stallName(t: Entity, named = true): string {
  const trade = (t.attrs?.stall as string | undefined) ?? (t.template === "scavenger" ? "Salvage" : TEMPLATES[t.template ?? ""]?.name.replace(/^(?:a|an|the)(?: traveling| itinerant)? /, ""));
  const who = t.name.replace(/^(?:a|an|the) /i, "");
  // Somebody who hasn't said their name is only what they look like, which is no help on a sign.
  if (!named && trade) return capitalize(trade);
  return !trade || trade === t.name || TEMPLATES[t.template ?? ""]?.name === t.name || who.includes(" ") ? capitalize(trade ?? who) : `${capitalize(trade)} (${who})`;
}

/** The other stalls here, each a tap away. */
const otherStalls = (s: AreaState, me: Entity, t: Entity): string =>
  stallsHere(s, me).filter((e) => e.id !== t.id).map((e) => commandLink(`list #${e.id}`, stallName(e))).join(", ");

/** What a trader has or would normally have. */
const displayOf = (s: AreaState, t: Entity, now = s.now): string[] => onDisplay(s, t, (id) => stockOf(s, t, id), now);

function noTrade(s: AreaState, me: Entity): Out {
  const wronged = visible(s, me).find((e) => e.npc?.role === "trader" && isAwake(e) && isAlive(e) && heldAgainst(e, me, s.now) !== undefined);
  const cold = visible(s, me).find((e) => e.npc?.role === "trader" && isAwake(e) && isAlive(e) && shuns(e, me, s.now));
  const down = visible(s, me).find((e) => e.npc?.role === "trader" && hiding(e));
  if (down) return say(`${capitalize(down.name)} isn't putting ${pronoun(down, "determiner")} head up to sell you anything. Not until this is over.`, me);
  if (cold && !wronged) return say(`${capitalize(cold.name)} looks through you. Your money's no good here.`, me);
  return say(wronged ? `${capitalize(wronged.name)} won't deal with a thief.` : "There's nobody here to trade with.", me);
}

const services: Handler = (s, me, args, ctx, verb) => npcServiceCommand(s, me, args, ctx, verb === "services");

const list: Handler = (s, me, args, { now, realNow }) => {
  const named = args.trim() ? s.find(args.trim(), visible(s, me).filter(e => !!e.npc)) : undefined;
  if (named && isShopkeeper(named) && canTrade(s, named, me, now) && (args.trim().startsWith("#") || matchTier(named, args) >= 3)) standAt(s, me, named);
  if (named && !isShopkeeper(named)) return canTrade(s, named, me, now) ? openCart(s, me, named, now, realNow) : say(`${capitalize(named.name)} isn't willing to trade with you right now.`, me);
  const active = cartOf(s, me);
  if (!args.trim() && active && !isShopkeeper(active.t)) return personalTradeCommand(s, me, active.t, active.cart, "show", "", now);
  const t = traderHere(s, me);
  if (t && !tradeOf(s, me) && (me.attrs?.cart as NpcCart | undefined)?.npc !== t.id) {
    (me.attrs ??= {}).cart = laidAside(s, me, t); s.touch(me);
  }
  if (!t) return noTrade(s, me);
  restock(s, t, now);
  // "trade with tom" arrives here as 'list tom': the trader's own name isn't something to look for.
  const asked = args.trim() && !args.trim().startsWith("#") && matchTier(t, args) < 3 ? args : "";
  const { body, miss } = wareList(displayOf(s, t, now).map((id) => (
    { id, name: TEMPLATES[id]!.name, price: priceText(s, priceFor(s, t, id, "buy", undefined, me), now, t), left: Math.floor(stockOf(s, t, id)) })), asked);
  const m = t.npc?.mind;
  const moodNote = m ? ` ${capitalize(t.name)} seems ${moodWord(m.mood)}${m.mood > 30 ? ", and generous" : m.mood < -30 ? ", and prices show it" : ""}.` : "";
  const takes = accepted(s, t).map(([id]) => CURRENCIES[id]!.plural).join(", ");
  const light = purseOf(s, t, now) < usualPurse(s, t) * 0.4 ? " Their cash tin looks light." : "";
  const { fresh, short } = stockNews(s, t, (id) => stockOf(s, t, id), now), names = (ids: string[]) => ids.map((id) => TEMPLATES[id]!.name).join(", ");
  const news = [fresh.length ? `Just in: ${names(fresh)}.` : "", short.length ? `Out of: ${names(short)}.` : ""].filter(Boolean).join(" ");
  const others = otherStalls(s, me, t);
  const known = ownGoods(s, me, t, now).map((g) => `  ${mk("item", g.taken.name)}, ${priceText(s, g.price, now, t)}`);
  const yours = known.length ? `And from under the counter, without a word, something you know:\n${known.join("\n")}` : "";
  return say([`${miss ? `No "${miss}" for sale. ` : ""}${capitalize(t.name)} offers:`, body, yours, news, `Takes ${takes}. You have ${mk("item", walletShort(s, me))}. Pays best for ${wantsText(t)}.${light}${moodNote}`, others ? `Also selling here: ${others}.` : "", serviceHint(t)].filter(Boolean).join("\n"), me);
};

/** Wares matching what was typed, best match tier first (6 exact … 1 typo). */
function waresMatching(t: Entity, q: string, among = t.attrs!.sells as string[]): { id: string; tier: number }[] {
  return among
    .map((id) => ({ id, tier: matchTier(TEMPLATES[id]!, q) }))
    .filter((x) => x.tier > 0)
    .sort((a, b) => b.tier - a.tier);
}

/** A ware only on a clear match (a whole word or better, and only one best). */
function wareOf(t: Entity, q: string, among?: string[]): string | undefined {
  if (q.startsWith("#")) return (t.attrs!.sells as string[]).find((id) => id === q.slice(1));
  const hits = waresMatching(t, q, among);
  if (!hits.length || hits[0]!.tier < 3) return undefined;
  if (hits.length > 1 && hits[1]!.tier === hits[0]!.tier) return undefined;
  return hits[0]!.id;
}

/** As wareOf, but a word that fits several of their wares means the one they have today. */
const wareFor = (s: AreaState, t: Entity, q: string): string | undefined =>
  wareOf(t, q) ?? wareOf(t, q, (t.attrs!.sells as string[]).filter((id) => stockOf(s, t, id) >= 1));

/**
 * When a ware isn't a clear match: "Did you mean...?" with a menu of the near misses (or the whole
 * list when nothing is close). Nothing is bought or sold on a guess.
 */
function wareMiss(s: AreaState, me: Entity, t: Entity, q: string, verb: string, now: number, currency?: string): Out {
  const has = (t.attrs!.sells as string[]).filter((id) => stockOf(s, t, id) >= 1), hits = waresMatching(t, q, has);
  const pool = hits.length ? hits.map((h) => h.id) : has;
  const opts = pool.slice(0, 8).map((id) => ({ label: `${TEMPLATES[id]!.name} (${priceText(s, priceFor(s, t, id, "buy", undefined, me), now, t)})`, cmd: `${verb} #${id}${currency ? ` with ${currency}` : ""}` }));
  const head = !q ? `${capitalize(t.name)} has for sale:` : hits.length
    ? `${capitalize(t.name)} doesn't have "${q}" as such. Did you mean:`
    : `${capitalize(t.name)} doesn't sell "${q}". For sale:`;
  return new Out().to(me.id, showMenu(me, { title: head, options: opts }));
}

/** Total paid, per currency, for a message: "$30 and 2 scrap". */
function spentText(spent: Record<string, number>): string {
  return Object.entries(spent).filter(([, n]) => n > 0).map(([id, n]) => fmt(id, n)).join(" and ");
}

/** Ask before exchanging anything. Menu commands recheck stock, prices and funds when picked. */
function tradeMoneyMenu(s: AreaState, me: Entity, trader: Entity, now: number, command: string, title: string, values: number[], side: "pay" | "get" = "pay"): Out {
  const options = accepted(s, trader).map(([id]) => {
    const amount = values.reduce((sum, value) => sum + amountFor(s, value, id, now, side, trader), 0);
    const have = balance(s, me, id);
    return {
      label: side === "pay" ? `Pay ${fmt(id, amount)} (you have ${fmt(id, have)}${have < amount ? "; not enough" : ""})` : `Receive ${fmt(id, amount)}`,
      cmd: `${command} ${command.startsWith("sell ") ? "for" : "with"} ${id}`,
    };
  });
  if (side === "pay") options.push({ label: `Automatic payment (may combine ${accepted(s, trader).map(([id]) => CURRENCIES[id]!.plural).join(", ")})`, cmd: `${command} with auto` });
  options.push({ label: "Cancel", cmd: "cancel" });
  return new Out().to(me.id, showMenu(me, { title, options, hint: "" }));
}

/** Quote each available unit at its changing stock price, without changing the real trader. */
function purchasePrices(s: AreaState, me: Entity, trader: Entity, id: string, qty: number): number[] {
  const quote = { ...trader, attrs: { ...trader.attrs, stock: { ...(trader.attrs?.stock as Record<string, number> | undefined) } } };
  const prices: number[] = [];
  for (let n = 0; n < qty && stockOf(s, quote, id) >= 1; n++) {
    prices.push(priceFor(s, quote, id, "buy", undefined, me));
    quote.attrs.stock[id] = Math.round((stockOf(s, quote, id) - 1) * 100) / 100;
  }
  return prices;
}

/** Keep a selected inventory instance stable across the next menu (including item grades). */
function tradeItem(s: AreaState, me: Entity, query: string): Entity | undefined {
  const items = carriedBy(s, me).filter((x) => !currencyOfTemplate(x.template));
  return query.startsWith("#") ? items.find((i) => i.id === query.slice(1)) : s.find(query, items);
}

/** The ware in '3 apples with scrap', for finding the stall that has it. */
const wantedWare = (args: string): string => splitCurrency(args, "with").rest.replace(/^\d+\s+/, "");

const buy: Handler = (s, me, args, { now }) => {
  const t = traderHere(s, me, true, wantedWare(args));
  if (!t) return noTrade(s, me);
  restock(s, t, now); standAt(s, me, t);
  const { rest, currency } = splitCurrency(args, "with");
  // Your own things, bought back from a fence.
  const own = ownGoods(s, me, t, now).find((g) => matchTier(TEMPLATES[g.taken.template]!, rest) >= 3);
  if (own) {
    const p = choosePayment(s, me, own.price, now, t, currency);
    if ("error" in p) return say(`${capitalize(own.taken.name)}: ${p.error}`, me);
    pay(s, me, p);
    boughtBack(s, me, own, now);
    changePurse(s, t, own.price, now);
    return new Out().to(me.id, `You buy back ${own.taken.name} for ${spentText(Object.fromEntries(p.parts.map((x) => [x.id, x.amount])))}. ${capitalize(t.name)} doesn't ask how you lost it.`).room(`${me.name} trades with ${t.name}.`, me.id);
  }
  // Calibers such as '12 gauge shells' can start with a number, too.
  const namedWare = wareFor(s, t, rest);
  const m = namedWare ? null : /^(\d+)\s+(.+)$/.exec(rest);
  const qty = m ? Math.min(20, Number(m[1])) : 1;
  if (qty < 1) return say("Buy at least one item.", me);
  const id = namedWare ?? wareFor(s, t, m ? m[2]! : rest);
  if (!id && (m ? m[2]! : rest).startsWith("#")) return say("That item is no longer offered here.", me);
  if (!id) return wareMiss(s, me, t, m ? m[2]! : rest, m ? `buy ${qty}` : "buy", now, currency);
  if (stockOf(s, t, id) < 1) return say(`${capitalize(t.name)} is out of ${TEMPLATES[id]!.name}.`, me);
  if (!currency && accepted(s, t).length > 1) {
    const prices = purchasePrices(s, me, t, id, qty);
    return tradeMoneyMenu(s, me, t, now, `buy ${prices.length} #${id}`, `Buy ${prices.length > 1 ? `${prices.length} x ` : ""}${TEMPLATES[id]!.name}: how will you pay?${qty > 1 ? " Prices include stock changes; you buy only as many as your chosen money covers." : ""}`, prices);
  }
  const out = new Out();
  let bought = 0;
  const spent: Record<string, number> = {};
  for (let k = 0; k < qty; k++) {
    if (stockOf(s, t, id) < 1) { out.to(me.id, `${capitalize(t.name)} is out of ${TEMPLATES[id]!.name}.`); break; }
    const price = priceFor(s, t, id, "buy", undefined, me);
    const p = choosePayment(s, me, price, now, t, currency);
    if ("error" in p) {
      out.to(me.id, `${bought ? "That's all you can afford. " : ""}${capitalize(TEMPLATES[id]!.name)}: ${p.error}`);
      break;
    }
    pay(s, me, p);
    s.give(me, id, now);
    onBought(s, t, id);
    changePurse(s, t, price, now);
    bought++;
    for (const x of p.parts) spent[x.id] = (spent[x.id] ?? 0) + x.amount;
  }
  if (!bought) return out;
  traded(s, me, (TEMPLATES[id]!.item?.value ?? 0) * bought, now, out);
  const paid = spentText(spent);
  out.to(me.id, `You buy ${bought > 1 ? `${bought} x ` : ""}${TEMPLATES[id]!.name} for ${paid}.`).room(`${me.name} trades with ${t.name}.`, me.id);
  out.event({ type: "give", at: now, actor: t.id, target: me.id, text: `${me.name} bought ${bought} ${id} from ${t.name} for ${paid}`, data: { trade: "buy", template: id, qty: bought, spent } });
  return out;
};

/** What you could sell: not money, and nothing with things still in it. */
export function sellable(s: AreaState, me: Entity): Entity[] {
  return carriedBy(s, me).filter((i) => i.item && !currencyOfTemplate(i.template) && !s.contents(i.id).length && !isCargo(i));
}

/** Quote each copy as the trader's stock fills up, without changing the real trader. */
function salePrices(s: AreaState, me: Entity, trader: Entity, lot: Entity[]): number[] {
  const quote = { ...trader, attrs: { ...trader.attrs, stock: { ...(trader.attrs?.stock as Record<string, number> | undefined) } } };
  return lot.map((x) => {
    const price = priceFor(s, quote, x.template ?? "", "sell", x, me);
    onSold(s, quote, x.template ?? "");
    return price;
  });
}

/** How many of these, in order, the trader has the money for. */
function affordable(s: AreaState, trader: Entity, prices: number[], now: number): number {
  let sum = 0;
  const n = prices.findIndex((p) => !covers(s, trader, sum += p, now));
  return n < 0 ? prices.length : n;
}

/** The trader can't pay that much. */
function cantPay(s: AreaState, me: Entity, t: Entity, now: number): string {
  return `${capitalize(t.name)} ${personText(t, varyLine(s, me, "trader-short", ["counts what's in the tin, and shakes {their} head.", "turns the thing over, wants it, and puts it back in your hands.", "blows out {their} cheeks. \"Not today. Not with what I've got.\""]))} ${agree(t, "has", "have")} ${purseText(s, t, now)} to spend.`;
}

/** A bare 'sell': the loose things in your pack, with what you'd get for one. */
function sellMenu(s: AreaState, me: Entity, t: Entity, now: number): Out {
  const e = me.equipment;
  const stacks = new Map<string, { item: Entity; n: number }>();
  for (const i of packOrder(sellable(s, me).filter((x) => !isWorn(me, x) && ![e?.weapon, e?.armor, e?.offhand].includes(x.id)))) {
    const had = stacks.get(stackKey(i));
    if (had) had.n += i.item!.qty ?? 1; else stacks.set(stackKey(i), { item: i, n: i.item!.qty ?? 1 });
  }
  if (!stacks.size) return say("You have nothing loose to sell.", me);
  const options = [...stacks.values()].slice(0, 9).map(({ item, n }) => ({
    label: `${item.name}${n > 1 ? ` (you have ${n})` : ""}, ${priceText(s, priceFor(s, t, item.template ?? "", "sell", item, me), now, t, "get")}`, cmd: `sell #${item.id}`,
  }));
  return new Out().to(me.id, showMenu(me, { title: "Sell what?", options }));
}

const sell: Handler = (s, me, args, { now }) => {
  const t = traderHere(s, me);
  if (!t) return noTrade(s, me);
  restock(s, t, now);
  const { rest: asked, currency } = splitCurrency(args, "for");
  // Nothing named: offer what you have, one row per stack.
  if (!asked.trim() || /^(?:all|everything|stuff|things|something|anything)$/i.test(asked.trim())) return sellMenu(s, me, t, now);
  // "sell 2 water", "sell all rags": that many copies of the same thing. A name can start with a number too.
  const many = tradeItem(s, me, asked) ? null : /^(?:x\s*)?(\d+|all)(?:\s*x)?\s+(?:of\s+)?(.+)$/i.exec(asked);
  const rest = many ? many[2]! : asked;
  const i = tradeItem(s, me, rest) ?? (many ? tradeItem(s, me, rest.replace(/s$/i, "")) : undefined);
  if (!i?.item) {
    if (rest.startsWith("#")) return say("The item you selected is no longer in your inventory.", me);
    if (currencyOfTemplate(s.find(rest, carriedBy(s, me))?.template)) return say("That's money. To change it, 'exchange <n> <money> for <money>'.", me);
    return say(`You aren't carrying "${rest}".`, me);
  }
  if (isCargo(i)) return say(`${capitalize(shortName(i))} isn't yours to sell. It's got somebody's name on it.`, me);
  if (s.contents(i.id).length) return say("Empty it first.", me);
  const known = recognised(s, me, t, i, now);
  if (known) return known;
  // A weak match ("sell fish" finding a fishing line): check before selling.
  if (matchTier(i, rest) < 3 && !/^\d+\./.test(rest) && !rest.startsWith("#")) {
    const offer = priceText(s, priceFor(s, t, i.template ?? "", "sell", i, me), now, t, "get");
    return new Out().to(me.id, showMenu(me, { title: `Did you mean ${inFull(i)}? ${capitalize(t.name)} would give ${offer}.`, options: [{ label: `Sell ${inFull(i)}`, cmd: `sell #${i.id}${currency ? ` for ${currency}` : ""}` }], hint: "" }));
  }
  const want = !many ? 1 : many[1]!.toLowerCase() === "all" ? Infinity : Math.max(1, Number(many[1]));
  const lot = sellable(s, me).filter((x) => x === i || stackKey(x) === stackKey(i)).sort((a, b) => Number(b === i) - Number(a === i))
    .flatMap((x) => Array.from({ length: x.item!.qty ?? 1 }, () => x)).slice(0, Math.min(want, 20));
  if (!lot.length) lot.push(i);
  const can = affordable(s, t, salePrices(s, me, t, lot), now), short = can < lot.length;
  if (!can) return say(cantPay(s, me, t, now), me);
  lot.length = can;
  const what = lot.length > 1 ? stackLabels(lot.map(inFull)).join(", ") : inFull(i);
  if (!currency && accepted(s, t).length > 1) return tradeMoneyMenu(s, me, t, now, `sell ${lot.length > 1 ? `${lot.length} ` : ""}#${i.id}`, `Sell ${what}${short ? ` (as many as ${t.name} can pay for)` : ""}: which payment would you like?`, salePrices(s, me, t, lot), "get");
  if (currency && !accepted(s, t).some(([id]) => id === currency)) return say(`${capitalize(t.name)} doesn't deal in ${CURRENCIES[currency]!.plural}.`, me);
  const cur = payoutCurrency(s, t, currency);
  let got = 0;
  for (const x of lot) {
    const price = priceFor(s, t, x.template ?? "", "sell", x, me);
    got += amountFor(s, price, cur, now, "get", t);
    changePurse(s, t, -price, now);
    s.unequipIfNeeded(me.id, x.id);
    s.consumeItem(me.id, x);
    onSold(s, t, x.template ?? "");
  }
  receive(s, me, cur, got, now);
  const sold = new Out();
  traded(s, me, lot.reduce((n, x) => n + (x.item?.value ?? 0), 0), now, sold);
  return sold.to(me.id, `You sell ${what} for ${fmt(cur, got)}.${short ? ` That's all ${t.name} can pay for.` : ""}`).room(`${me.name} trades with ${t.name}.`, me.id)
    .event({ type: "give", at: now, actor: me.id, target: t.id, text: `${me.name} sold ${what} to ${t.name} for ${fmt(cur, got)}`, data: { trade: "sell", template: i.template, currency: cur, amount: got } });
};

/** What a trader here would pay for something you carry (or what it's worth in general). */
const appraise: Handler = (s, me, args, { now }) => {
  const i = s.find(args.trim(), carriedBy(s, me));
  if (!i?.item) return ask(me, "value", "Value what?", args, namesOf(carriedBy(s, me)));
  const c = currencyOfTemplate(i.template);
  if (c) {
    const w = worthHere(s, c.id, now) * (i.item.qty ?? 1);
    return say(w ? `${capitalize(fmt(c.id, i.item.qty ?? 1))} is worth about ${priceText(s, w, now, undefined, "get")} here today.` : `Nobody here takes ${c.plural}.`, me);
  }
  const t = traderHere(s, me);
  if (t) restock(s, t, now);
  const v = priceFor(s, t, i.template ?? "", "sell", i, me);
  return say(t ? `${capitalize(t.name)} would give you ${priceText(s, v, now, t, "get")} for ${inFull(i)}${covers(s, t, v, now) ? "" : `, if ${pronoun(t, "subject")} had it. ${agree(t, "has", "have")} ${purseText(s, t, now)} to spend`}.` : `${capitalize(i.name)} is worth about ${priceText(s, v, now, undefined, "get")} to a trader here.`, me);
};

/** Swap something of yours for something of theirs, settling the difference in money. */
const barter: Handler = (s, me, args, { now }) => {
  const t = traderHere(s, me, true, wantedWare(/ for (.+)$/i.exec(args)?.[1] ?? ""));
  if (!t) return say("There's nobody here to barter with.", me);
  const { rest, currency } = splitCurrency(args, "with");
  const m = /^(.+?)\s+for\s+(.+)$/i.exec(rest);
  if (!m) return say("Barter how? 'barter <your item> for <their item> [with scrap]'", me);
  restock(s, t, now);
  const mine = tradeItem(s, me, m[1]!);
  if (isCargo(mine)) return say(`${capitalize(shortName(mine!))} isn't yours to trade. It's got somebody's name on it.`, me);
  if (!mine?.item && m[1]!.startsWith("#")) return say("The item you selected is no longer in your inventory.", me);
  if (!mine?.item) return say(`You aren't carrying "${m[1]}".`, me);
  if (s.contents(mine.id).length) return say("Empty it first.", me);
  const id = wareFor(s, t, m[2]!);
  if (!id && m[2]!.startsWith("#")) return say("That item is no longer offered here.", me);
  if (!id) return wareMiss(s, me, t, m[2]!, `barter #${mine.id} for`, now, currency);
  if (stockOf(s, t, id) < 1) return say(`${capitalize(t.name)} is out of ${TEMPLATES[id]!.name}.`, me);
  const give = priceFor(s, t, mine.template ?? "", "sell", mine, me);
  const want = priceFor(s, t, id, "buy", undefined, me);
  if (give > want && !covers(s, t, give - want, now)) return say(`${capitalize(t.name)} can't make the change. ${agree(t, "has", "have")} ${purseText(s, t, now)} to spend.`, me);
  if (!currency && accepted(s, t).length > 1 && (want > give || give - want >= 0.5)) {
    return tradeMoneyMenu(s, me, t, now, `barter #${mine.id} for #${id}`, `Trade ${mine.name} for ${TEMPLATES[id]!.name}: ${want > give ? "how will you pay the difference?" : "how would you like your change?"}`, [Math.abs(want - give)], want > give ? "pay" : "get");
  }
  if (currency && currency !== "auto" && !accepted(s, t).some(([id]) => id === currency)) return say(`${capitalize(t.name)} doesn't deal in ${CURRENCIES[currency]!.plural}.`, me);
  let extra = "";
  if (want > give) {
    const p = choosePayment(s, me, want - give, now, t, currency);
    if ("error" in p) return say(`${capitalize(t.name)} values your ${mine.name.replace(/^(a|an|the)\s+/, "")} below ${TEMPLATES[id]!.name}. On top: ${p.error}`, me);
    pay(s, me, p);
    extra = ` plus ${paidText(p.parts)}`;
  } else if (give - want >= 0.5) {
    const cur = payoutCurrency(s, t, currency);
    const change = amountFor(s, give - want, cur, now, "get", t);
    receive(s, me, cur, change, now);
    extra = ` and get ${fmt(cur, change)} back`;
  }
  s.unequipIfNeeded(me.id, mine.id);
  s.consumeItem(me.id, mine);
  s.give(me, id, now);
  onSold(s, t, mine.template ?? "");
  onBought(s, t, id);
  if (want > give || give - want >= 0.5) changePurse(s, t, want - give, now);
  const done = new Out();
  traded(s, me, mine.item.value ?? 0, now, done);
  return done
    .to(me.id, `You trade ${mine.name} for ${TEMPLATES[id]!.name}${extra}.`)
    .room(`${me.name} barters with ${t.name}.`, me.id)
    .event({ type: "give", at: now, actor: me.id, target: t.id, text: `${me.name} bartered ${mine.name} for ${TEMPLATES[id]!.name}` });
};

/** Change one currency for another with a trader, who keeps a cut. "exchange 10 scrap for dollars" */
const exchange: Handler = (s, me, args, { now }) => {
  const t = traderHere(s, me);
  if (!t) return say("There's nobody here to change money with.", me);
  const m = /^(\d+|all)?\s*(\S+)\s+(?:for|to|into)\s+(\S+)$/i.exec(args.trim().replace(/^\$(\d+)/, "$1 dollars"));
  const from = m ? currencyFromWord(m[2]!) : undefined;
  const to = m ? currencyFromWord(m[3]!) : undefined;
  if (!m || !from || !to) return say(`Exchange how? 'exchange 10 scrap for dollars' (money: ${Object.values(CURRENCIES).map((c) => c.plural).join(", ")}).`, me);
  if (from.id === to.id) return say("That's the same money.", me);
  const have = balance(s, me, from.id);
  const n = m[1] && m[1] !== "all" ? Number(m[1]) : have;
  if (n <= 0 || have < n) return say(`You have ${fmt(from.id, have)}.`, me);
  const wFrom = worthHere(s, from.id, now, t);
  const wTo = worthHere(s, to.id, now, t);
  if (!wFrom || !wTo) return say(`${capitalize(t.name)} won't deal in ${!wFrom ? from.plural : to.plural}.`, me);
  const got = Math.floor((n * wFrom * (1 - s.config.money.exchangeSpread)) / wTo);
  if (got < 1) return say(`${capitalize(fmt(from.id, n))} isn't enough to get a single ${to.name}.`, me);
  if (!covers(s, t, got * wTo, now)) return say(`${capitalize(t.name)} hasn't got that much to change. ${agree(t, "has", "have")} ${purseText(s, t, now)}.`, me);
  s.consume(me.id, from.template, n);
  receive(s, me, to.id, got, now);
  changePurse(s, t, n * wFrom - got * wTo, now);
  return new Out().to(me.id, `${capitalize(t.name)} takes ${fmt(from.id, n)} and counts out ${fmt(to.id, got)}.`).room(`${me.name} changes money with ${t.name}.`, me.id);
};

/** Paid work, where there's any going (shifts.ts). */
const notNow = (s: AreaState, me: Entity, now: number) => canAct(s, me, now) ?? (me.conditions?.resting === "sleep" ? "You're asleep." : inFight(s, me, now) ? "Not now!" : undefined);
const work: Handler = (s, me, args, ctx) => workShift(s, me, args, ctx, notNow(s, me, ctx.now));
const shift: Handler = (s, me, args, ctx) => pickWay(s, me, args, ctx, notNow(s, me, ctx.now));

const exitsCmd: Handler = (s, me) => say(`Exits: ${exitList(s, me)}.`, me);

const leaveGame: Handler = (_s, me) => say("The world remembers everything as you go. Log out whenever you like; you'll rest while you're away.", me);

const mapCmd: Handler = (s, me) =>
  say(`The map panel shows the places you know. From ${s.area.name}: ${exitList(s, me)}.`, me);

const wallet: Handler = (s, me, _a, { now }) => {
  const ok = accepted(s);
  const rows = Object.values(CURRENCIES).filter((c) => balance(s, me, c.id) > 0 || ok.some(([id]) => id === c.id)).map((c) => {
    const n = balance(s, me, c.id);
    const w = worthHere(s, c.id, now);
    const usd = w && c.id !== PRIMARY ? ` (about ${fmt(PRIMARY, Math.floor((n * w) / (worthHere(s, PRIMARY, now) || CURRENCIES[PRIMARY]!.rate)))} here)` : "";
    return `  ${fmt(c.id, n).padEnd(16)}${w ? usd : " (not taken here)"}`.trimEnd();
  });
  const takes = ok.map(([id, trust]) => `${CURRENCIES[id]!.plural}${trust < 0.95 ? " (at a discount)" : trust > 1.05 ? " (prized)" : ""}`).join(", ");
  return say(`Your money:\n${rows.join("\n")}\nAround here they take ${takes}. Earn more with 'work' at a camp, quests, or selling.`, me);
};

const tame: Handler = (s, me, args, ctx) => {
  const { now } = ctx;
  const t = s.find(args.trim(), visible(s, me).filter((e) => e.kind === "npc"));
  // A "red chicken" is the chicken, not chicken for the red-haired stranger.
  const held = t?.npc?.tameWith ? undefined : feedingWords(s, me, args);
  if (held) return give(s, me, held, ctx, "give");
  if (!t?.npc?.tameWith) return say("You can't tame that.", me);
  if (t.npc.owner) return say(t.npc.owner === me.name ? `${capitalize(t.name)} is already yours.` : `${capitalize(t.name)} already belongs to ${t.npc.owner}.`, me);
  const food = TEMPLATES[t.npc.tameWith]!;
  if (!s.countOf(me.id, t.npc.tameWith)) return say(`${capitalize(t.name)} eyes you warily. Maybe if you had ${food.name}...`, me);
  const out = new Out();
  // A practised hand sometimes doesn't need the food at all.
  if (s.rng.next() >= skillEdge(s, me, "animals") * 0.05) s.consume(me.id, t.npc.tameWith, 1);
  practice(s, me, "animals", now, out);
  t.npc.owner = me.name;
  t.npc.skittish = false;
  if (t.npc.produces) t.npc.produces.lastAt = now;
  t.name = `${me.name}'s ${t.name.replace(/^(a|an)\s+/, "").replace(/^scrawny /, "")}`;
  s.touch(t);
  return out.to(me.id, `You scatter ${food.name}. It pecks happily and decides you're alright. It's yours now.`)
    .room(`${me.name} tames ${t.name}.`, me.id)
    .event({ type: "group", at: now, actor: me.id, target: t.id, text: `${me.name} tamed ${t.name}` });
};

// ---------- Crafting ----------

function craftingRecipes(s: AreaState, me: Entity, args: string): string {
  const work = travelWork(s, me), moving = onRoad(s, me);
  if (moving && work === "steering") return "Your hands are needed for driving or rowing. Crafting can wait until you arrive or make a stop.";
  if (moving && work === "walking" && !isLongTrip(tripOf(s, me))) return "Wait until you arrive to craft on a short trip. You're still on your way.";
  const book = recipeBook(r => missingFor(s, me, r, true), /^(all|medicine|medicines|remedies)$/i.test(args.trim()),
    r => travelCraftAllowed(s, me, r) && (!/^(medicine|medicines|remedies)$/i.test(args.trim()) || r.skill === "medicine"));
  return moving && work === "riding" ? `You can work from your seat with carried supplies: try 'craft arrows', 'craft cordage', or sharpen, clean and wax your gear. Fire, workstations and larger projects need a proper stop.\n${book}` : book;
}

const recipes: Handler = (s, me, args) => say(
  /^(cooking|cook|food|meals)(?:\s|$)/i.test(args.trim()) ? cookingRecipes(s, me, args.trim().replace(/^(cooking|cook|food|meals)\s*/i, "")) :
  /^(brewing|brew)$/i.test(args.trim()) ? productionRecipes(s, me) :
  /^(distillation|distill)$/i.test(args.trim()) ? productionRecipes(s, me, true) :
  craftingRecipes(s, me, args),
  me,
);

/** Materials that do the job of another in recipes (a plank burns as well as firewood). */
const STAND_INS: Record<string, string[]> = {
  firewood: ["plank"], rag: ["fabric_patch"], paracord: ["rope"], leather_strip: ["cord_length"], sewing_thread: ["cord_length"], rope: ["paracord"],
  wire: ["copper_coil"], nails: ["fasteners"], fasteners: ["nails"], metal_plate: ["street_sign"], rubber_sheet: ["pdx_bike_tube"],
  willow_rods: ["reed_bundle"], reed_bundle: ["willow_rods"],
};
const materialKinds = (t: string): string[] => [t, ...(STAND_INS[t] ?? [])];

/** Loose things of a template lying here (not fixed, not inside anything). */
function groundCount(s: AreaState, t: string): number {
  return s.here().filter((e) => e.kind === "item" && e.template === t && !e.fixed).reduce((n, e) => n + (e.item?.qty ?? 1), 0);
}

function takeFromGround(s: AreaState, t: string, n: number): void {
  for (const e of s.here().filter((x) => x.kind === "item" && x.template === t && !x.fixed)) {
    if (n <= 0) return;
    const q = e.item?.qty ?? 1;
    if (q > n) { e.item!.qty = q - n; s.touch(e); return; }
    s.remove(e.id);
    n -= q;
  }
}

/** " ('find wood' turns it up)" or " ('craft rope')": where a missing material comes from. */
function whereToGet(t: string): string {
  const res = Object.entries(RESOURCES).find(([, r]) => r.finds.some((f) => f.template === t));
  if (res) return ` ('${mk("cmd", `find ${res[1].words[0]}`)}' turns it up)`;
  const rec = RECIPES.find((x) => x.makes === t);
  if (rec) return ` ('${mk("cmd", `craft ${rec.keywords[0]}`)}')`;
  return "";
}

/** "fire", "hide pouch", "a rag satchel", "pouch": exact id, then keyword, then the thing's name. */
export function findRecipe(raw: string) {
  const q = raw.replace(/^(?:a|an|the|some)\s+/, "").trim();
  if (!q) return undefined;
  const id = q.replace(/\s+/g, "_");
  return RECIPES.find((x) => x.id === id || x.makes === id)
    ?? RECIPES.find((x) => x.keywords.some((k) => k === q))
    ?? RECIPES.find((x) => (TEMPLATES[x.makes]?.name ?? "").toLowerCase().replace(/^(a|an|the|some) /, "") === q)
    ?? RECIPES.find((x) => x.keywords.some((k) => k.startsWith(q)))
    ?? RECIPES.find((x) => { const words = q.split(/\s+/); return words.every((w) => x.keywords.includes(w) || (TEMPLATES[x.makes]?.name ?? "").toLowerCase().includes(w)); });
}

/** What a recipe still lacks here: materials, tools, a workbench, hands. Brief leaves out where to find things. */
export function missingFor(s: AreaState, me: Entity, r: Recipe, brief = false): string[] {
  const missing: string[] = [];
  if (isBatch(r.makes)) return batchMissing(s, me, r.makes);
  const need: Record<string, number> = {};
  for (const u of r.uses) need[u] = (need[u] ?? 0) + 1;
  for (const [t, n] of Object.entries(need)) {
    const have = r.portions ? ingredientCount(s, me, t) : materialKinds(t).reduce((sum, k) => sum + s.countOf(me.id, k) + (onRoad(s, me) ? 0 : groundCount(s, k)), 0);
    if (have < n) missing.push(`${n > 1 ? `${n}× ` : ""}${TEMPLATES[t]!.name.replace(n > 1 ? /^(a|an) /i : /^$/, "")}${n > 1 || have ? ` (you have ${have})` : ""}${brief ? "" : whereToGet(t)}`);
  }
  for (const t of r.tools ?? []) {
    if (isCapability(t)) {
      if (!findWith(carriedBy(s, me), t)) {
        const lying = !onRoad(s, me) && s.here().find((e) => e.kind === "item" && !e.fixed && can(e, t));
        missing.push(`${CAPABILITIES[t].label} (kept)${lying ? `: ${brief ? lying.name : commandLink(`take #${lying.id}`, lying.name)} is right here` : ""}`);
      }
    } else if (s.countOf(me.id, t) < 1) missing.push(`${TEMPLATES[t]!.name} (kept)${!onRoad(s, me) && groundCount(s, t) ? ` (one is on the ground here)` : ""}`);
  }
  if (r.fire && !hasFire(s)) missing.push(brief ? "a fire" : commandLink("build fire", "a fire"));
  if (brief && r.station && !stationHere(s, r.station)) missing.push(TEMPLATES[r.station]?.name ?? r.station);
  if (brief && (r.people ?? 1) > s.groupmatesHere(me).length + 1) missing.push(`${r.people} people`);
  return missing;
}

const craft: Handler = (s, me, args, { now, realNow }, verb) => {
  if (constructionInput(args.trim())) {
    if (!/^(?:plans|projects|status)(?:\s|$)/i.test(args.trim())) {
      const why = earthworkGate(s, me, now); if (why) return say(why, me);
    }
    return constructionCommand(s, me, args, now, realNow);
  }
  if (onRoad(s, me)) {
    const work = travelWork(s, me);
    if (work === "steering") return say("Your hands are needed for driving or rowing. Wait until you arrive, or stop somewhere suitable, before crafting. Your journey continues.", me);
    if (work !== "riding" && !isLongTrip(tripOf(s, me))) return say("Wait until you arrive to craft on a short trip. You're still on your way.", me);
    if (!args.trim() || /^(recipes|list|help)$/i.test(args.trim())) return say(craftingRecipes(s, me, ""), me);
    if (work === "riding") {
      const batch = makeBatch(s, me, args, now);
      if (batch) return batch;
    }
    const recipe = findRecipe(args.trim().toLowerCase());
    if (!recipe || !travelCraftAllowed(s, me, recipe)) return say(work === "riding"
      ? "Keep to work that fits in your lap: arrows, cordage and small handcrafts, or sharpen, clean and wax your gear. Larger work, fire and workstations need a proper stop. Your journey continues."
      : "Only small handcrafts work during a long journey: no structures, workstations or fire. Your journey continues; 'stop' for larger work.", me);
  }
  const batch = makeBatch(s, me, args, now);
  if (batch) return batch;
  const q = args.trim().toLowerCase();
  let r = findRecipe(q);
  // "barricade north", "barricade across the east way"
  let dir: Direction | undefined;
  if (!r) {
    const m = /^(.+?)\s+(?:(?:on|across|at|over|to|blocking)\s+)?(?:the\s+)?([a-z]+)(?:\s+(?:way|exit|door|side))?$/.exec(q);
    if (m && DIRS[m[2]!]) {
      r = findRecipe(m[1]!);
      dir = DIRS[m[2]!];
    }
  }
  const strain = strenuousNeedProblem(s, me);
  if (strain && q && !/^(recipes|list|help)$/.test(q) && (!r || strenuousCraft(r))) return say(strain, me);
  if (!q || !r) {
    // Nothing in the recipe book: try making it freeform ("craft animal hide blanket").
    const free = q ? freeCraft(s, me, args.trim(), now) : undefined;
    if (free) {
      if (free.made) {
        improveMade(s, me, free.made, "crafting");
        practice(s, me, "crafting", now, free.out);
      }
      return free.out;
    }
    if (q) return say(`You don't know how to ${verb === "build" ? "build" : "make"} ${/^(?:a|an|the|some|my)\s/.test(q) || /s$/.test(q) ? q : `${/^[aeiou]/.test(q) ? "an" : "a"} ${q}`}.`, me);
    if (verb === "build") return say(`${constructionPlans()}\n\n${recipeBook((x) => missingFor(s, me, x, true), false, (x) => !!x.place)}`, me);
    return recipes(s, me, "", { now, realNow: 0 }, "recipes");
  }
  if (r.station && !stationHere(s, r.station)) {
    return say(`You need ${TEMPLATES[r.station]?.name ?? r.station} here to make that${whereToGet(r.station)}.`, me);
  }
  const problem = structureProblem(s, r.makes, dir, me);
  if (problem) return say(problem, me);
  const helpers = s.groupmatesHere(me);
  if ((r.people ?? 1) > helpers.length + 1) return say(`That takes ${r.people} people in your group working together.`, me);
  const need: Record<string, number> = {};
  for (const u of r.uses) need[u] = (need[u] ?? 0) + 1;
  // Materials count from your hands, any bag you have on you, and loose on the ground right here.
  const missing = missingFor(s, me, r);
  if (missing.length) return say(`To make ${TEMPLATES[r.makes]?.name ?? r.keywords[0]} you need: ${missing.join("; ")}.`, me);
  if (r.portions) consumeIngredients(s, me, Object.entries(need).map(([id, qty]) => ({ id, qty })));
  else for (const [t, total] of Object.entries(need)) {
    let n = total;
    for (const k of materialKinds(t)) {
      const fromPack = Math.min(n, s.countOf(me.id, k));
      if (fromPack) s.consume(me.id, k, fromPack);
      n -= fromPack;
    }
    for (const k of materialKinds(t)) {
      const fromGround = Math.min(n, groundCount(s, k));
      if (fromGround) takeFromGround(s, k, fromGround);
      n -= fromGround;
    }
  }
  let made: Entity;
  const placed = new Out();
  if (TEMPLATES[r.makes]?.attrs?.structure) {
    made = placeStructure(s, me, r.makes, dir, now, placed);
  } else if (r.place) {
    made = r.makes === "campfire" ? createCampfire(s, now) : s.spawn(r.makes, { area: s.area.id }, now);
  } else {
    made = s.give(me, r.makes, now, YIELDS[r.id]);
  }
  improveMade(s, me, made, "crafting");
  const out = placed;
  practice(s, me, r.skill ?? (made.attrs?.structure ? "building" : "crafting"), now, out);
  if (r.people && r.people > 1) {
    const names = helpers.slice(0, r.people - 1).map((h) => h.name).join(" and ");
    out.to(me.id, `Working with ${names}, you make ${made.name}.`).room(`${me.name} and ${names} work together and make ${made.name}.`, me.id);
    for (const h of helpers.slice(0, r.people - 1)) out.merge(grantXp(s, h, 5, " for helping craft"));
  } else {
    out.to(me.id, `You make ${YIELDS[r.id] ? `${YIELDS[r.id]} ` : ""}${made.name}.`).room(`${me.name} makes ${made.name}.`, me.id);
  }
  out.event({ type: "craft", at: now, actor: me.id, target: made.id, text: `${me.name} crafted ${made.name}` });
  return out;
};

// ---------- World ----------

const tides: Handler = (s, me) => say(tideReport(s), me);

/** The time as they can tell it, and outdoors how the light is. Doesn't name the part of the day twice. */
function hourLine(s: AreaState, me: Entity, now: number, outside: boolean): string {
  const light = dayCycle(now, wildHere(s.area, s.zones), s.area.id).text.replace(/^It's (?:night|morning|afternoon|past noon)\b[^.]*\.\s*/, "");
  return `${sayTime(s, me, now)}${outside && light ? ` ${light}` : ""}`;
}

// The weather provider is credited in 'credits'.
const weather: Handler = (s, me, _a, { now, realNow }) => {
  const at = placeOf(s, me), hour = hourLine(s, me, now, at.cover !== "inside");
  if (at.cover === "inside") {
    const loud = s.weather && { rain: "Rain is drumming on something overhead.", storm: "There's a storm going on out there. You can feel it in the walls.", drizzle: "It might be raining. It's hard to be sure.", snow: "It's very quiet outside." }[s.weather.condition as string];
    const seen = at.spot || !s.weather ? undefined : skyFrom(s, now, weatherLine(s));
    return say(`${hour}\n${seen ?? `You're ${at.where}. ${lightNow(s, now).glazing === "none" || underground(s.area) ? "The weather could be doing anything." : loud ?? "Nothing much to hear from outside."}`}`, me);
  }
  if (!s.weather) return say(`${hour}\nHard to tell what the sky is doing.`, me);
  const forecast = forecastLine(s.weather, realNow);
  return say([hour, [weatherLine(s), groundLine(s)].filter(Boolean).join(" "), forecast].filter(Boolean).join("\n"), me);
};

const time: Handler = (s, me, _a, { now }) =>
  say(`${hourLine(s, me, now, placeOf(s, me).cover !== "inside")} It's day ${dayNumber(now)} after the Collapse. (Game time runs ${s.config.time.scale}x real time; a day lasts ${24 / s.config.time.scale} real hours.)`, me);

const credits: Handler = (s, me) => say([
  "Rebuild: a game of exploring and rebuilding, together.",
  "Real-world weather: Weather data by Open-Meteo.com (CC BY 4.0).",
  "Coastal tide predictions: NOAA CO-OPS. Settlements and crossing thresholds are fictional game features.",
  "Real-world places: © OpenStreetMap contributors (ODbL).",
].join("\n"), me);

/** help, help <topic>, help <command>: topics in help.ts, other words for each command from the tables. */
function helpCmd(me: Entity, args: string): Out {
  const q = args.trim().toLowerCase().replace(/^(on|for|with|about)\s+/, "");
  if (!q) return say(helpOverview(), me);
  const tp = findTopic(q);
  if (tp) return say(helpTopic(tp), me);
  const word = q.split(/\s+/)[0]!;
  const canon = (VERBS[word] ?? sceneVerb(word) ?? word).split(/\s+/)[0]!;
  const hit = findEntry(word) ?? findEntry(canon) ?? (COMMANDS[canon] ? HELP_TOPICS.flatMap((x) => x.entries.map((e) => ({ e, tp: x }))).find(({ e }) => entryWords(e).some((w) => COMMANDS[w] === COMMANDS[canon])) : undefined);
  if (hit) {
    const h = COMMANDS[entryWords(hit.e)[0]!] ?? COMMANDS[canon];
    const own = new Set(entryWords(hit.e));
    const also = [...new Set([
      ...Object.keys(COMMANDS).filter((k) => h && COMMANDS[k] === h && !own.has(k) && /^[a-z]/.test(k)),
      ...Object.entries(VERBS).filter(([, v]) => own.has(v.split(/\s+/)[0]!) || (h && COMMANDS[v.split(/\s+/)[0]!] === h)).map(([k]) => k).filter((k) => !own.has(k)),
    ])].slice(0, 14);
    return say(helpEntry(hit.e, hit.tp, also), me);
  }
  // Nearest topics and commands.
  const words = [...HELP_TOPICS.map((x) => x.id), ...HELP_TOPICS.flatMap((x) => x.entries.flatMap(entryWords))];
  const near = [...new Set(words)].map((w) => ({ w, d: editDistance(word, w) })).filter((x) => x.d <= Math.max(1, Math.floor(word.length / 3))).sort((a, b) => a.d - b.d).slice(0, 4);
  if (near.length) return new Out().to(me.id, showMenu(me, { title: `No help on "${q}". Did you mean:`, options: near.map((n) => ({ label: `help ${n.w}`, cmd: `help ${n.w}` })) }));
  return say(`No help on "${q}".\n${helpOverview()}`, me);
}

// ---------- Fire ----------

const AREA_WORDS = /^(?:area|the area|place|the place|here|everything|it all|it down|down|building|the building|this place|the whole place|town)$/i;

/** 'light torch', 'light fire' (builds a campfire), 'light plank'. */
const lightCmd: Handler = (s, me, args, ctx, verb) => {
  const q = args.trim().replace(/^(?:the|my|a|an|up)\s+/i, "");
  if (!q || /^(?:a\s+)?(?:fire|campfire|bonfire|cookfire)$/i.test(q)) {
    if (!q) {
      const torch = carriedBy(s, me).find((e) => e.attrs?.torch && !e.attrs.lit);
      if (torch) return lightTorch(s, me, torch, ctx.now);
    }
    if (campfireHere(s)) return say("The fire's already burning.", me);
    return craft(s, me, "fire", ctx, verb);
  }
  if (AREA_WORDS.test(q)) return burnArea(s, me, ctx.now, ctx.realNow);
  const it = s.find(q, [...carriedBy(s, me), ...s.here().filter((e) => e.kind === "item")]);
  if (!it) return say(`You don't have "${q}" to light.`, me);
  if (it.lamp) return switchLamp(s, me, it, true, ctx.now);
  if (!it.attrs?.torch && can(it, "light")) return say(`${capitalize(shortName(it))} is already going. It only wants a crank now and then.`, me);
  return it.attrs?.torch ? lightTorch(s, me, it, ctx.now) : burnItem(s, me, it, ctx.now);
};

/** 'burn plank', 'burn the corpse', 'burn area' / 'set fire to the place'. */
const burnCmd: Handler = (s, me, args, ctx) => {
  const q = args.trim().replace(/^(?:to\s+)?(?:the|my|a|an)\s+/i, "").replace(/^to\s+/i, "");
  if (!q) return say("Burn what? 'burn <thing>' (feeds a campfire, or burns it up), or 'burn area' to set the place alight.", me);
  if (AREA_WORDS.test(q) || q.toLowerCase() === s.area.name.toLowerCase()) return burnArea(s, me, ctx.now, ctx.realNow);
  const it = s.find(q, [...carriedBy(s, me), ...visible(s, me).filter((e) => e.kind === "item")]);
  if (!it) return say(`You don't see "${q}" to burn.`, me);
  if (isBody(it)) {
    const why = earthworkGate(s, me, ctx.now);
    return why ? say(why, me) : burnCorpse(s, me, it, ctx.now);
  }
  if (it.excavation) return say("The burial site is earth. Dig it up before doing anything with its contents.", me);
  if (it.disposal) return say("The funeral pyre is already burning down.", me);
  return burnItem(s, me, it, ctx.now);
};

const douseCmd: Handler = (s, me, args, ctx) => {
  const item = args.trim() ? s.find(args.trim(), [...carriedBy(s, me), ...s.here().filter(i => i.kind === "item")]) : undefined;
  return item?.lamp ? switchLamp(s, me, item, false, ctx.now) : douse(s, me, args, ctx.now);
};
const setTrap: Handler = (s, me, args, ctx) => setFieldTrap(s, me, args.trim(), ctx.now, ctx.realNow);
const disarmTrap: Handler = (s, me, args) => disarmFieldTrap(s, me, args.trim());
const warmCmd: Handler = (s, me, _a, ctx) => warmUp(s, me, ctx.now);

/** Wood in your pack or loose within sight; other people's belongings stay theirs. */
export function campWood(s: AreaState, me: Entity): Entity[] {
  return usableWood(s, me, [...carriedBy(s, me), ...visible(s, me).filter(e => e.loc.area === s.area.id)]);
}
const stokeCmd: Handler = (s, me, args, ctx) => {
  if (inFight(s, me, ctx.now)) return say("Get clear of the fight before tending the fire.", me);
  if (onRoad(s, me)) return say("Stop your journey before tending a campfire.", me);
  return stokeFire(s, me, campWood(s, me), args, ctx.now);
};
const bundleCmd: Handler = (s, me, args, ctx) => {
  if (inFight(s, me, ctx.now)) return say("Get clear of the fight before bundling wood.", me);
  if (onRoad(s, me)) return say("Stop your journey before bundling wood.", me);
  return bundleWood(s, me, campWood(s, me), args, ctx.now);
};

// ---------- Building ----------

const dismantleCmd: Handler = (s, me, args, ctx) => {
  const structures = structuresHere(s);
  const target = args.trim() ? s.find(args, structures) : structures.length === 1 ? structures[0] : undefined;
  if (target?.construction) { const why = earthworkGate(s, me, ctx.now); if (why) return say(why, me); }
  return dismantle(s, me, args, ctx.now);
};

/** 'break barricade [north]': bash at a barricade without trying to walk through. */
const breakCmd: Handler = (s, me, args, ctx) => {
  const words = args.trim().toLowerCase().split(/\s+/).filter((w) => w && !["the", "down", "through", "barricade", "barrier", "way"].includes(w));
  const dir = words.map((w) => DIRS[w]).find(Boolean);
  const blocked = (s.area.exits ?? []).filter((x) => barrierOn(s, x) && (!dir || x.dir === dir));
  if (!blocked.length) return say(dir ? `There's no barricade ${dir}.` : "There's no barricade here to break.", me);
  if (blocked.length > 1 && !dir) return say(`Which one? ${blocked.map((x) => mk("dir", `break barricade ${x.dir}`)).join(" ")}`, me);
  const exit = blocked[0]!;
  return bash(s, me, exit, barrierOn(s, exit)!, ctx.now);
};

/** 'reinforce barricade [north]': another plank across it. */
const reinforceCmd: Handler = (s, me, args, ctx) => {
  if (inFight(s, me, ctx.now)) return say("Not now!", me);
  const dir = args.trim().toLowerCase().split(/\s+/).map((w) => DIRS[w]).find(Boolean);
  const up = (s.area.exits ?? []).filter((x) => barrierOn(s, x) && (!dir || x.dir === dir));
  if (!up.length) return say(dir ? `There's nothing across the way ${dir}.` : "There's no barricade here to work on.", me);
  if (up.length > 1) return say(`Which one? ${up.map((x) => mk("dir", `reinforce barricade ${x.dir}`)).join(" ")}`, me);
  return reinforce(s, me, up[0]!, barrierOn(s, up[0]!)!, ctx.now);
};

// ---------- People ----------

/** Someone here by name, or the only one it could be. */
function someoneHere(s: AreaState, me: Entity, q: string, now: number): Entity | undefined {
  const here = visible(s, me).filter((e) => e.kind !== "item" && isAlive(e));
  if (q) return s.find(q, here);
  const after = here.filter((e) => e.attrs?.target === me.id);
  const people = after.length ? after : here.filter((e) => e.npc && isPerson(e) && isAwake(e, now));
  return people.length === 1 ? people[0] : undefined;
}

const threatenCmd: Handler = (s, me, args, { now }, verb) => {
  const want = demand(args);
  if (want.want === "any" && ["extort", "mug", "rob"].includes(verb)) want.want = "money";
  const t = someoneHere(s, me, want.who, now);
  if (!t) return ask(me, "threaten", "Threaten whom?", want.who, namesOf(visible(s, me).filter((e) => e.npc && isPerson(e))));
  return threaten(s, me, t, want, now, inFight(s, me, now));
};

const calmCmd: Handler = (s, me, args, ctx, verb) => {
  const q = args.trim().replace(/^down\s+/i, "").replace(/\s+down$/i, "");
  if (/\b(price|prices|discount|cheaper|deal)\b/i.test(q)) return haggleCmd(s, me, "", ctx, "haggle");
  const who = q.replace(/\s+(?:to|into|not to)\s+.+$/i, "");
  const t = someoneHere(s, me, who, ctx.now);
  if (!t) return ask(me, "calm", verb === "persuade" ? "Persuade whom?" : "Calm whom?", who, namesOf(visible(s, me).filter((e) => e.npc && isPerson(e))));
  if (t.kind === "player") return say("Tell them yourself.", me);
  return isAnimal(t) ? petAnimal(s, me, t, ctx.now, ctx.realNow) : calm(s, me, t, ctx.now);
};

const haggleCmd: Handler = (s, me, args, { now }) => {
  const t = traderHere(s, me);
  const { manner, who: named } = mannerOf(args);
  const who = named ? someoneHere(s, me, named, now) : undefined;
  if (who?.npc && who.npc.role !== "trader") return say(`${capitalize(who.name)} isn't selling anything.`, me);
  if (!t) return noTrade(s, me);
  return inFight(s, me, now) ? say("Not now!", me) : haggle(s, me, t, now, manner);
};

const diagnoseCmd: Handler = (s, me, args, { now }) => {
  const tw = targetWords(args);
  const t = tw.self ? me : s.find(tw.q, visible(s, me).filter((e) => e.kind !== "item"));
  if (!t) return ask(me, "diagnose", "Look over whom?", args);
  if (t !== me && !lightHere(s, now)) return say("It's too dark to see what's wrong with anyone.", me);
  return say(diagnose(s, me, t, now), me);
};

// ---------- Repair ----------

/** 'repair pipe': duct tape, nails or wire patch worn gear up; at a workbench, good as new. */
const repairCmd: Handler = (s, me, args, ctx) => {
  if (/^(?:the |my |our )?(?:barricade|door)\b/i.test(args.trim()) && !s.find(args.trim(), carriedBy(s, me))) return reinforceCmd(s, me, args, ctx, "reinforce");
  const q = args.trim().replace(/^(?:my|the)\s+/i, "").split(/\s+with\s+/i)[0]!;
  const worn = carriedBy(s, me).filter((e) => ((e.attrs?.worn as number | undefined) ?? 0) > 0 && maxDurability(e));
  const it = q ? s.find(q, carriedBy(s, me)) : worn[0];
  if (!it) return say(q ? `You aren't carrying "${q}".` : "Nothing you carry needs fixing.", me);
  const max = maxDurability(it);
  const used = (it.attrs?.worn as number | undefined) ?? 0;
  if (!max || used <= 0) return say(`${capitalize(shortName(it))} doesn't need fixing.`, me);
  const fix = toolsFor(s, me, "repair").filter((x) => x !== it).sort((a, b) => toolQuality(b, "repair") - toolQuality(a, "repair"))[0];
  if (!fix) return say(needText(s, me, "repair", `fix ${shortName(it)}`), me);
  const bench = s.here().some((e) => e.template === "workbench");
  const back = bench ? used : Math.min(used, Math.ceil(max * 0.15 * toolQuality(fix, "repair") * (1 + skillEdge(s, me, "mechanics") * 0.08)));
  it.attrs!.worn = used - back;
  s.touch(it);
  const out = new Out();
  if ((fix.item?.qty ?? 1) > 1 || maxDurability(fix)) wear(s, me, fix, out);
  else s.consume(me.id, fix.template!, 1) || s.remove(fix.id);
  practice(s, me, "mechanics", ctx.now, out);
  return out.to(me.id, `You patch up ${shortName(it)} with ${shortName(fix)}${bench ? " at the workbench. Good as new" : ""}. (${wearText(it)})`)
    .room(`${me.name} repairs ${it.name}.`, me.id);
};

// ---------- Trade window ----------

export interface NpcCart { negotiated?: { key: string; percent: number; until: number }; npc: string; buy: Record<string, number>; /** One entry per selected unit, including stack units. */ sell: string[]; quantityAck?: { id: string; error?: string } }
const TRADE_SUBS = new Set(["negotiate", "quantity", "buy", "sell", "offer", "add", "put", "remove", "withdraw", "back", "takeback", "accept", "ok", "deal", "confirm", "cancel", "close", "stop", "decline", "clear", "show", "view"]);

function cartOf(s: AreaState, me: Entity): { cart: NpcCart; t: Entity } | undefined {
  const cart = me.attrs?.cart as NpcCart | undefined;
  if (!cart) return undefined;
  const t = s.get(cart.npc);
  if (!t || t.loc.area !== s.area.id || !isAlive(t) || !isAwake(t)) {
    delete me.attrs!.cart;
    s.touch(me);
    return undefined;
  }
  return { cart, t };
}

/** The window the client draws for trading with a trader. */
export interface NpcTradeView {
  kind: "npc";
  showEquipped: boolean;
  personal?: boolean;
  discount?: number;
  negotiationReady?: boolean;
  with: string;
  npc: string;
  quantityLimit: number;
  quantityAck?: { id: string; error?: string };
  /** The least and the most a shelf's fullness multiplies a price by. */
  scarcity: number[];
  money: { id: string; name: string; symbol?: string; have: string; buy: string; sell: string;
    amounts?: { buy: number; sell: number; have: number; npcCanCoverNet: boolean; npcCanCoverSales?: boolean; npcFunds?: number; npcBudget?: number; rate?: number } }[];
  buyCount: number;
  sellCount: number;
  kinds: { id: string; icon: string }[];
  stock: (ItemTags & { id: string; name: string; kind: string; icon: string; handling?: ItemHandling; price: string; /** What the price is made of (economy.ts). */ worth: Worth; left: number; inCart: number; vs?: Mark })[];
  yours: (ItemTags & { id: string; tpl?: string; worth: Worth; stack: string; name: string; kind: string; icon: string; handling?: ItemHandling; offer: string; /** More than the trader could pay, with what's in the cart. */ tooMuch: boolean; inCart: number; equipped: boolean; count: number; vs?: Mark })[];
  total: string;
  wallet: string;
  takes: string;
  /** What the trader has to spend, and what they pay best for. */
  purse: string;
  wants: string;
  /** Every stall here, when there's more than one. */
  stalls?: { name: string; cmd: string; open: boolean }[];
  /** What came in today, and what they've run out of. */
  fresh?: string;
  short?: string;
}

export function tradeView(s: AreaState, me: Entity, now: number, realNow: number): NpcTradeView | TradeView | undefined {
  const c = cartOf(s, me);
  if (!c) return playerTradeView(s, me, realNow);
  const { cart, t } = c;
  if (!isShopkeeper(t)) return personalTradeView(s, me, t, cart, now);
  const discount = cartDiscount(cart, now);
  const against = comparer(s, me), shown = displayOf(s, t, now);
  const stock = [...shown, ...Object.keys(cart.buy).filter((id) => !shown.includes(id) && TEMPLATES[id])].map((id) => ({ id, name: TEMPLATES[id]!.name, kind: wareKind(id), icon: wareIcon(id), handling: itemHandling({ ...TEMPLATES[id]!, template: id }), ...((p) => ({ price: priceText(s, priceAt(s, p), now, t), worth: worthOf(p) }))(pricing(s, t, id, "buy", undefined, me)), left: Math.floor(stockOf(s, t, id)), inCart: cart.buy[id] ?? 0, vs: markOf(against(wareEntity(s, id))) }));
  const room = purseOf(s, t, now) + cartBuys(s, me, t, cart) - cartSales(s, me, t, cart).reduce((n, x) => n + x.price, 0) + 0.05;
  const yours = packOrder(carriedBy(s, me).filter((i) => i.item && !currencyOfTemplate(i.template) && !s.contents(i.id).length))
    .map((i) => ({ i, p: pricing(s, t, i.template ?? "", "sell", i, me) }))
    .map(({ i, p }) => ({ i, p, price: priceAt(s, p) }))
    .map(({ i, p, price }) => ({ id: i.id, tpl: i.template, worth: worthOf(p), stack: stackKey(i), name: `${(i.item?.qty ?? 1) !== 1 ? `${i.item!.qty} ` : ""}${rowName(i)}`, ...itemTags(i), kind: wareKind(i.template, i), icon: wareIcon(i.template, i), handling: itemHandling(i), offer: priceText(s, price, now, t, "get"), tooMuch: price > room, inCart: cart.sell.filter(id => id === i.id).length,
      equipped: isWorn(me, i) || [me.equipment?.weapon, me.equipment?.armor, me.equipment?.offhand].includes(i.id), count: i.item?.qty ?? 1, vs: markOf(against(i)) }));
  const money = accepted(s, t).map(([id]) => {
    const buy = Object.entries(cart.buy).reduce((sum, [tpl, qty]) => sum + purchasePrices(s, me, t, tpl, qty).reduce((n, v) => n + amountFor(s, v * (1 - discount), id, now, "pay", t), 0), 0);
    const sales = cartSales(s, me, t, cart), sell = sales.reduce((sum, x) => sum + amountFor(s, x.price, id, now, "get", t), 0);
    return { id, name: CURRENCIES[id]!.plural, symbol: CURRENCIES[id]!.symbol, have: fmt(id, balance(s, me, id)), buy: fmt(id, buy), sell: fmt(id, sell),
      amounts: { buy, sell, have: balance(s, me, id), npcFunds: spareTradeMoney(s, t, me, id, now), npcBudget: purseOf(s, t, now), rate: worthHere(s, id, now, t), npcCanCoverNet: sell - buy <= spareTradeMoney(s, t, me, id, now) } };
  });
  const stalls = stallsHere(s, me), news = stockNews(s, t, (id) => stockOf(s, t, id), now);
  // The heading says whose it is, so a tab only does when two sell the same.
  const trades = stalls.map((e) => stallName(e, false)), tab = (e: Entity, i: number) => trades.indexOf(trades[i]!) === trades.lastIndexOf(trades[i]!) ? trades[i]! : stallName(e);
  const said = (ids: string[]) => ids.map((id) => TEMPLATES[id]!.name.replace(/^(?:a|an|the|some) /, "")).join(", ") || undefined;
  return { kind: "npc", showEquipped: me.attrs?.tradeShowEquipped === true, ...(stalls.length > 1 ? { stalls: stalls.map((e, i) => ({ name: tab(e, i), cmd: `trade #${e.id}`, open: e.id === t.id })) } : {}), fresh: said(news.fresh), short: said(news.short), discount: discount * 100, negotiationReady: relationship(t, me)?.negotiatedAt === undefined || now - relationship(t, me)!.negotiatedAt! >= HOUR, with: t.name, npc: t.id, quantityLimit: s.config.trade.quantityLimit, quantityAck: cart.quantityAck, scarcity: s.config.trade.scarcityRange, money, buyCount: Object.values(cart.buy).reduce((a, b) => a + b, 0), sellCount: cart.sell.length,
    kinds: WARE_KINDS.map(({ id, icon }) => ({ id, icon })), stock, yours, total: cartTotal(s, me, cart, t, now), wallet: walletShort(s, me), takes: accepted(s, t).map(([id]) => CURRENCIES[id]!.plural).join(", "), purse: purseText(s, t, now), wants: wantsText(t) };
}

/** What's in the cart to sell, with what each would fetch as the trader's stock fills up. */
function cartSales(s: AreaState, me: Entity, t: Entity, cart: NpcCart): { item: Entity; price: number }[] {
  const items = cart.sell.map((id) => s.get(id)).filter((x): x is Entity => !!x);
  const prices = salePrices(s, me, t, items);
  return items.map((item, n) => ({ item, price: prices[n]! }));
}
/** What everything in the cart to buy comes to. */
function cartBuys(s: AreaState, me: Entity, t: Entity, cart: NpcCart): number {
  return Object.entries(cart.buy).reduce((n, [id, k]) => n + purchasePrices(s, me, t, id, k).reduce((a, b) => a + b, 0), 0);
}

function cartTotal(s: AreaState, me: Entity, cart: NpcCart, t: Entity, now: number): string {
  const payV = cartBuys(s, me, t, cart) * (1 - cartDiscount(cart, now));
  const getV = cartSales(s, me, t, cart).reduce((n, x) => n + x.price, 0);
  if (!payV && !getV) return "Nothing chosen yet.";
  const parts = [payV ? `you pay ${priceText(s, payV, now, t)}` : "", getV ? `you get ${priceText(s, getV, now, t, "get")}` : ""].filter(Boolean);
  return capitalize(parts.join(", ")) + ".";
}

const tradeCmd: Handler = (s, me, args, ctx, verb) => {
  const { now, realNow } = ctx;
  const words = args.trim().split(/\s+/).filter(Boolean);
  const sub = (words[0] ?? "").toLowerCase();
  const rest = words.slice(1).join(" ");
  if (sub === "equipment") {
    if (!/^(show|hide)$/i.test(rest)) return say("Use 'trade equipment show' or 'trade equipment hide'.", me);
    const show = rest.toLowerCase() === "show";
    (me.attrs ??= {}).tradeShowEquipped = show;
    s.touch(me);
    return say(show ? "Equipped items are shown when choosing trade items." : "Equipped items are hidden unless already selected for trade.", me);
  }
  const c = cartOf(s, me);
  if (sub && !TRADE_SUBS.has(sub)) {
    // 'trade Bo' or 'trade trader'
    const who = s.find(args.trim(), visible(s, me).filter((e) => e.kind !== "item"));
    if (!who) return say(`There's nobody called "${args.trim()}" here to trade with.`, me);
    if (who.kind === "player") return playerTrade(s, me, "", "", realNow, who);
    if (!canTrade(s, who, me, now) || hiding(who)) return say(`${capitalize(who.name)} isn't willing to trade with you right now.`, me);
    return openCart(s, me, who, now, realNow);
  }
  if (c) return cartCommand(s, me, c.cart, c.t, sub, rest, ctx, verb);
  if (sub === "quantity") return say("Open the shop again before changing quantities.", me);
  if (tradeOf(s, me)) return playerTrade(s, me, sub, rest, realNow);
  const t = traderHere(s, me);
  if (t) {
    const opened = openCart(s, me, t, now, realNow);
    return sub && sub !== "show" && sub !== "view" ? cartCommand(s, me, cartOf(s, me)!.cart, t, sub, rest, ctx, verb) : opened;
  }
  // A request from someone here? Open it.
  const asked = Object.values(s.trades).find((x) => x.b.toLowerCase() === me.name.toLowerCase());
  if (asked) return playerTrade(s, me, "", "", realNow, s.playerByName(asked.a));
  const willing = visible(s, me).filter(npc => canTrade(s, npc, me, now) && !hiding(npc));
  if (willing.length === 1) return openCart(s, me, willing[0]!, now, realNow);
  if (willing.length) return say(`Who would you like to trade with? ${willing.map(npc => commandLink(`trade #${npc.id}`, `trade with ${npc.name}`)).join(", ")}`, me);
  return say("Trade with whom? 'trade <name>' for another player, or 'trade' where there's a trader.", me);
};

/** Going from stall to stall keeps what was picked at each, until they shut the shop window or walk away. */
function laidAside(s: AreaState, me: Entity, t: Entity): NpcCart {
  const old = me.attrs?.cart as NpcCart | undefined, picked = (c: NpcCart) => c.sell.length || Object.keys(c.buy).length;
  const here = new Set(stallsHere(s, me).map((e) => e.id));
  const aside = [...((me.attrs?.carts as NpcCart[] | undefined) ?? []).filter((c) => c.npc !== old?.npc), ...(old && picked(old) ? [old] : [])].filter((c) => here.has(c.npc));
  const mine = aside.find((c) => c.npc === t.id), rest = aside.filter((c) => c !== mine);
  if (rest.length) (me.attrs ??= {}).carts = rest; else if (me.attrs?.carts) delete me.attrs.carts;
  return mine && old?.npc !== t.id ? mine : { npc: t.id, buy: {}, sell: [] };
}

function openCart(s: AreaState, me: Entity, t: Entity, now: number, realNow: number): Out {
  if (tradeOf(s, me)) return say("Finish your trade with the other player first ('trade cancel').", me);
  if (isShopkeeper(t)) { restock(s, t, now); standAt(s, me, t); }
  (me.attrs ??= {}).cart = laidAside(s, me, t);
  s.touch(me);
  void realNow;
  if (!isShopkeeper(t)) return personalTradeCommand(s, me, t, me.attrs!.cart as NpcCart, "show", "", now);
  return say(`You open a trade with ${t.name}. Pick what to buy and sell, then confirm.`, me);
}

function cartCommand(s: AreaState, me: Entity, cart: NpcCart, t: Entity, sub: string, rest: string, ctx: Ctx, verb: string): Out {
  const { now } = ctx;
  if (sub === "negotiate") return negotiateCart(s, me, t, cart, rest, now);
  if (!isShopkeeper(t)) return personalTradeCommand(s, me, t, cart, sub, rest, now);
  const done = (text: string) => { if (cart.negotiated && cart.negotiated.key !== cartKey(cart)) delete cart.negotiated; s.touch(me); return say(`${text}\n${cartTotal(s, me, cart, t, now)}`, me); };
  if (sub === "quantity") {
    // Absolute quantities make coalesced/repeated requests safe. The trader and acknowledgement
    // keep an old response or a delayed edit from changing a different shopping session.
    const match = /^#(\S+) ([a-zA-Z0-9-]{1,64}) (buy|sell) #(\S+) (\d+)$/.exec(rest);
    if (!match || match[1] !== t.id) return say("That quantity edit no longer belongs to this shop.", me);
    const [, , request, side, id, amount] = match;
    cart.quantityAck = { id: request! }; s.touch(me);
    const fail = (error: string) => { cart.quantityAck!.error = error; return say(error, me); };
    const quantity = Number(amount);
    if (!Number.isSafeInteger(quantity) || quantity > s.config.trade.quantityLimit) return fail(`Choose a quantity from 0 to ${s.config.trade.quantityLimit}.`);
    if (!canTrade(s, t, me, now)) return fail(`${capitalize(t.name)} isn't trading with you right now.`);
    if (side === "buy") {
      if (!(t.attrs!.sells as string[]).includes(id!) || !TEMPLATES[id!]) return fail("That item is no longer for sale.");
      const left = Math.max(0, Math.floor(stockOf(s, t, id!)));
      if (quantity > left) return fail(`Only ${left} remain. Choose a smaller quantity.`);
      if (quantity) cart.buy[id!] = quantity; else delete cart.buy[id!];
    } else {
      const view = tradeView(s, me, now, ctx.realNow) as NpcTradeView;
      const anchor = view.yours.find(i => i.id === id);
      if (!anchor) return fail("That item has moved or is no longer available to sell.");
      const copies = view.yours.filter(i => i.stack === anchor.stack && i.offer === anchor.offer && i.equipped === anchor.equipped);
      if (quantity > copies.reduce((n, i) => n + i.count, 0)) return fail("You don't have that many available to sell.");
      const ids = new Set(copies.map(i => i.id)), previous = cart.sell;
      // Keep the chosen instances first when reducing a group, and never mix grades or equipped gear.
      copies.sort((a, b) => Number(b.inCart > 0) - Number(a.inCart > 0));
      let remaining = quantity;
      const chosen = copies.flatMap(i => { const n = Math.min(remaining, i.count); remaining -= n; return Array<string>(n).fill(i.id); });
      cart.sell = [...previous.filter(id => !ids.has(id)), ...chosen];

    }
    return done("Updated your cart.");
  }
  if (sub === "close" || sub === "cancel" || sub === "stop") {
    delete me.attrs!.cart; delete me.attrs!.carts;
    s.touch(me);
    return say(`You finish trading with ${t.name}.`, me);
  }
  if (sub === "clear") { cart.buy = {}; cart.sell = []; delete cart.negotiated; return done("You clear your choices."); }
  if (sub === "buy") {
    const m = /^(\d+)\s+(.+)$/.exec(rest) ?? /^(.+?)\s+(\d+)$/.exec(rest)?.slice(0, 3).reverse() as RegExpExecArray | undefined;
    const n = m ? Math.max(1, Math.min(20, Number(m[1]))) : 1;
    const q = m ? m[2]! : rest;
    const id = wareFor(s, t, q);
    if (!id) return wareMiss(s, me, t, q, "trade buy", now);
    const left = Math.floor(stockOf(s, t, id)) - (cart.buy[id] ?? 0);
    if (left < 1) return done(`${capitalize(t.name)} has no more ${TEMPLATES[id]!.name}.`);
    const k = Math.min(n, left);
    cart.buy[id] = (cart.buy[id] ?? 0) + k;
    return done(`Added ${k > 1 ? `${k} x ` : ""}${TEMPLATES[id]!.name}.`);
  }
  if (sub === "sell" || sub === "offer" || sub === "add" || sub === "put") {
    const pool = carriedBy(s, me).filter((x) => x.item && !currencyOfTemplate(x.template) && !cart.sell.includes(x.id));
    const i = s.find(rest, pool);
    if (!i) {
      if (sub !== "sell" && wareOf(t, rest)) return cartCommand(s, me, cart, t, "buy", rest, ctx, verb);
      return say(`You aren't carrying "${rest}" to sell.`, me);
    }
    if (s.contents(i.id).length) return say("Empty it first.", me);
    cart.sell.push(i.id);
    return done(`You'll sell ${i.name}.`);
  }
  if (sub === "remove" || sub === "withdraw" || sub === "back" || sub === "takeback") {
    const id = wareOf(t, rest);
    if (id && cart.buy[id]) { delete cart.buy[id]; return done(`You won't buy ${TEMPLATES[id]!.name}.`); }
    const i = s.find(rest, cart.sell.map((x) => s.get(x)).filter((x): x is Entity => !!x));
    if (i) { cart.sell = cart.sell.filter((x) => x !== i.id); return done(`You'll keep ${i.name}.`); }
    return say("That isn't in this trade.", me);
  }
  if (sub === "confirm" || sub === "accept" || sub === "ok" || sub === "deal") {
    const lessMatch = /\s+less (\d+)$/.exec(rest);
    const acceptLess = lessMatch ? Number(lessMatch[1]) : undefined;
    if (lessMatch) rest = rest.slice(0, lessMatch.index);
    const match = /^(?:with\s+(\S+))?(?:\s*for\s+(\S+))?$/.exec(rest.trim());
    if (!match) return say("Use 'trade confirm with <currency> for <currency>'.", me);
    const payment = match[1] === "auto" ? "auto" : match[1] ? currencyFromWord(match[1])?.id : undefined;
    const payout = match[2] ? currencyFromWord(match[2])?.id : undefined;
    const currencies = accepted(s, t).map(([id]) => id);
    if (match[1] && (!payment || payment !== "auto" && !currencies.includes(payment)) || match[2] && (!payout || !currencies.includes(payout))) return say("Choose one of this trader's accepted currencies.", me);
    if (currencies.length > 1 && (Object.keys(cart.buy).length && !payment || cart.sell.length && !payout)) {
      const buying = Object.keys(cart.buy).length && !payment;
      const options = currencies.map(id => ({ label: `${buying ? "Pay in" : "Receive"} ${CURRENCIES[id]!.plural}`,
        cmd: `trade confirm${buying ? ` with ${id}` : payment ? ` with ${payment}` : ""}${buying ? payout ? ` for ${payout}` : "" : ` for ${id}`}` }));
      if (buying) options.push({ label: "Automatic payment (may combine currencies)", cmd: `trade confirm with auto${payout ? ` for ${payout}` : ""}` });
      return new Out().to(me.id, showMenu(me, { title: buying ? "Choose how to pay for your cart:" : "Choose payment for your sales:", options }));
    }
    // A saved cart is an intention, not permission to sell a moved or newly filled container.
    for (const id of new Set(cart.sell)) {
      const item = s.get(id);
      if (!item || !s.held(me.id).includes(item) || s.contents(id).length) return say("An item selected for sale has moved or is no longer empty. Clear or update your cart first.", me);
      if (cart.sell.filter(x => x === id).length > (item.item?.qty ?? 1)) return say("You no longer have the selected quantity. Update your cart first.", me);
    }
    if (!cart.sell.length && !Object.keys(cart.buy).length) return say("Nothing to trade yet. Pick something to buy or sell first.", me);
    if (!willTrade(t, me, now)) return say(`${t.name} isn't willing to trade with you right now.`, me);
    const discount = cartDiscount(cart, now), cur = payoutCurrency(s, t, payout);
    const sales = cartSales(s, me, t, cart);
    const quoted = Object.entries(cart.buy).map(([id, n]) => ({ id, n, prices: purchasePrices(s, me, t, id, n).map(v => v * (1 - discount)) }));
    if (quoted.some(q => !Number.isSafeInteger(q.n) || q.n < 1 || q.prices.length !== q.n || !(t.attrs!.sells as string[]).includes(q.id))) return say("Stock has changed. Update your cart before confirming; you keep everything.", me);
    const plan = settlement(s, me, t, quoted.flatMap(q => q.prices), sales.map(x => x.price), payment ?? cur, cur, now, acceptLess);
    if (plan.error || !plan.transfers) {
      if (plan.short !== undefined) return new Out().to(me.id, showMenu(me, { title: plan.error!, options: [{ label: `Accept ${fmt(cur, plan.short)} and give up the unpaid balance`, cmd: `trade confirm with ${payment ?? cur} for ${cur} less ${plan.short}` }] }));
      return say(plan.error!, me);
    }
    const out = new Out(), sold = new Map<string, { names: string[]; got: number }>();
    let worth = 0;
    for (const { item, price } of sales) {
      const row = sold.get(item.name) ?? { names: [], got: 0 };
      row.names.push(item.name); row.got += amountFor(s, price, cur, now, "get", t); sold.set(item.name, row);
      worth += item.item?.value ?? 0;
      s.unequipIfNeeded(me.id, item.id); s.consumeItem(me.id, item); onSold(s, t, item.template ?? "");
    }
    for (const q of quoted) for (let i = 0; i < q.n; i++) { s.give(me, q.id, now); onBought(s, t, q.id); worth += TEMPLATES[q.id]!.item?.value ?? 0; }
    let valueChange = 0;
    for (const [id, n] of plan.transfers) {
      if (n > 0) pay(s, me, { parts: [{ id, amount: n }] });
      else if (n < 0) receive(s, me, id, -n, now);
      valueChange += n * worthHere(s, id, now, t);
    }
    changePurse(s, t, valueChange, now);
    const lines = plan.forgone ? [`You accept ${fmt(cur, Math.max(0, -(plan.transfers.get(cur) ?? 0)))} for the balance and give up ${priceText(s, plan.forgone, now, t, "get")}.`]
      : [...sold.values()].map(x => `Sold ${stackLabels(x.names).join(", ")} for ${fmt(cur, x.got)}.`);
    for (const q of quoted) lines.push(`Bought ${q.n > 1 ? `${q.n} x ` : ""}${TEMPLATES[q.id]!.name} for ${payment === "auto" ? "the agreed automatic payment" : fmt(payment ?? cur, q.prices.reduce((n, v) => n + amountFor(s, v, payment ?? cur, now, "pay", t), 0))}.`);
    cart.buy = {}; cart.sell = []; delete cart.negotiated; delete me.attrs?.menu; s.touch(me);
    out.to(me.id, `${lines.join("\n")}\nYou have ${mk("item", walletShort(s, me))}.`).room(`${me.name} trades with ${t.name}.`, me.id);
    traded(s, me, worth, now, out);
    appreciateConcession(s, me, t, plan.forgone, now, out);
    out.event({ type: "give", at: now, actor: me.id, target: t.id, text: `${me.name} traded with ${t.name}`, data: { trade: "window" } });
    return out;
  }
  return say(`Trading with ${t.name}. ${cartTotal(s, me, cart, t, now)}`, me);
}

const declineCmd: Handler = (s, me, args, ctx) => {
  if (giftFor(s, me, ctx.realNow)) return answerGift(s, me, false, ctx.realNow, ctx.now);
  if (tradeOf(s, me)) return playerTrade(s, me, "decline", "", ctx.realNow);
  return group(s, me, `decline ${args}`.trim(), ctx, "party");
};

// ---------- Writing ----------

const writeHandler: Handler = (s, me, args, ctx, verb) => {
  fadeWritings(s, ctx.realNow);
  const a = args.trim();
  if (/^(?:a\s+)?sign\b/i.test(a)) return signCmd(s, me, a, ctx.now);
  return writeCmd(s, me, a, ctx.now, ctx.realNow, verb);
};

/** 'carve deer' butchers a carcass here; 'carve STAY OUT into the door' carves words. */
const carveOrWords: Handler = (s, me, args, ctx, verb) => {
  const a = args.trim();
  const pool = carvingTargets(s, me);
  const words = /\s(?:into|onto|on|in)\s/i.test(a) || (!!a && !s.find(a, pool));
  if (!a && !pool.length) return say("Carve what? 'carve <words> into <thing>' to leave your mark, or 'carve <carcass>' to butcher a kill.", me);
  if (words) return carveText(s, me, a, ctx.realNow);
  return carve(s, me, args, ctx, verb);
};

const signHandler: Handler = (s, me, args, ctx) => {
  if (/^(?:down|off|remove)\b/i.test(args.trim())) return takeDownSign(s, me);
  return signCmd(s, me, args, ctx.now);
};

const takedown: Handler = (s, me, args, ctx) => {
  if (/\bsign\b/i.test(args) || (!args.trim() && s.here().some((e) => e.template === "sign"))) return takeDownSign(s, me);
  if (s.find(args.trim() || "structure", s.here().filter(isStructure)) || !args.trim()) return dismantle(s, me, args, ctx.now);
  return say("Take down what? ('take down sign' for a sign you put up.)", me);
};

const scrub: Handler = (s, me, args, ctx) => {
  fadeWritings(s, ctx.realNow);
  return scrubCmd(s, me, args);
};

export const WRITING_WORDS = /^(?:writing|writings|graffiti|walls?|carvings?|scrawls?|scrawling|tags?|messages)$/i;

const readCmd: Handler = (s, me, args, ctx) => {
  fadeWritings(s, ctx.realNow);
  const a = args.trim().replace(/^(?:the|a|an|my)\s+/i, "");
  if (!a || WRITING_WORDS.test(a)) {
    const texts = [...carriedBy(s, me), ...visible(s, me)].filter((e) => e.attrs?.text);
    if (!a && texts.length && !s.writings.length) return readCmd(s, me, texts[0]!.keywords[0]!, ctx, "read");
    return say(readWritings(s), me);
  }
  const it = s.find(a, [...carriedBy(s, me), ...visible(s, me)]);
  if (!it) return say(`You don't see "${a}" to read.${s.writings.length ? " ('read writing' for what's on the walls.)" : ""}`, me);
  if (!it.attrs?.text) return say(`There's nothing written on ${shortName(it)}.`, me);
  const by = it.attrs.by ? ` ${mk("note", `(${it.attrs.by})`)}` : "";
  return say(`${capitalize(shortName(it))} reads: "${it.attrs.text}"${by}`, me);
};

/** 'sharpen knife', 'clean pistol', 'wax bow', 'maintain rifle' (upkeep.ts). */
const maintainCmd: Handler = (s, me, args, ctx, verb) => {
  if (onRoad(s, me) && travelWork(s, me) !== "riding") return say("You need your hands for the journey. Wait until you arrive or make a stop to tend your gear. You're still on your way.", me);
  return maintain(s, me, args, verb, opponents(s, me, ctx.now).length > 0);
};

const TACTICS = tacticsCommands({ wield: (s, me, a, c, v) => wieldBase(s, me, a, c as Ctx, v), unwield: (s, me, a, c, v) => unequipBase(s, me, a, c as Ctx, v) });

const renameCharacter: Handler = (s, me, args) => {
  const name = args.trim();
  if (!name) return say(`Your name is ${me.name}. Use 'rename <new name>' to change it. ${CHARACTER_NAME_HELP}. Your progress and possessions stay with you.`, me);
  const problem = characterNameProblem(name);
  if (problem) return say(problem, me);
  const display = normalizeCharacterName(name);
  if (display === me.name) return say(`You're already called ${me.name}.`, me);
  const other = s.playerByName(display);
  if (other && other.id !== me.id) return say("That name is already taken.", me);
  const out = new Out();
  out.host.push({ type: "rename", player: me.id, name: display });
  return out;
};

const setPronouns: Handler = (s, me, args) => {
  if (!args.trim()) {
    s.touch(me);
    return say(showMenu(me, { title: `Your pronouns: ${pronounsOf(me).label}. You can change these whenever you like.`,
      options: ["they/them", "she/her", "he/him", "she/they", "he/they", "xe/xem", "ze/hir", "it/its", "name"].map(p => ({ label: p === "name" ? "Use my name" : p, cmd: `pronouns ${p}` })),
      hint: "Or type 'pronouns <set>'. For mixed sets, narration uses the first set. Custom: pronouns custom <subject> <object> <their> <theirs> <self> <singular|plural>." }), me);
  }
  const choice = parsePronouns(args);
  if (!choice) return say("Use 'pronouns' to choose, or e.g. 'pronouns she/her'. Custom sets need five short word forms and 'singular' or 'plural' for verb agreement: pronouns custom ey em eir eirs emself plural.", me);
  me.pronouns = choice;
  s.touch(me);
  return say(`Your pronouns are now ${choice.label}.`, me);
};

/** 'deliver', and the 'courier ...' that the replies about carrying things stand for (runs.ts). */
const errand: Handler = (s, me, args, ctx, verb) =>
  verb === "courier" ? courier(s, me, args, ctx.now) : args.trim() ? give(s, me, args, ctx, "give") : deliver(s, me, ctx.now);

export const COMMANDS: Record<string, Handler> = {
  dig: digCmd, exhume: digCmd, bury: buryCmd, dump: dumpCmd,
  rename: renameCharacter,
  pronouns: setPronouns,
  quit: leaveGame, logout: leaveGame, save: leaveGame,
  look: look, l: look, examine: look, x: look, exa: look,
  go: move, walk: move, flee,
  again, repeat: again, target: targetCmd,
  sneak, creep: sneak, unsneak, rush, sprint: rush, hide, stash, unhide: hide, scan, listen: scan,
  reputation, rep: reputation, skills, compare, inspect, what: inspect, whatis: inspect,
  observe, watch: observe, pet, pat: pet, stroke: pet,
  leave: move, exit: move, enter: move, climb: move, ascend: move, descend: move, back: move, return: move, outside: move, inside: move,
  regions, travel, visit, friend, friends: friend,
  inventory, inv: inventory, i: inventory, score, stats: score, sc: score,
  say: sayCmd, "'": sayCmd, emote, ":": emote, me: emote, whisper, shout, yell: shout, tell, mail,
  radio, transmit, terrain, environment: terrain, fill, refill,
  get: take, take, pick: take, steal, pickpocket: steal, accuse, confront: accuse, distract: distractCmd,
  threaten: threatenCmd, intimidate: threatenCmd, coerce: threatenCmd, menace: threatenCmd, extort: threatenCmd, mug: threatenCmd, rob: threatenCmd,
  calm: calmCmd, persuade: calmCmd, reassure: calmCmd, haggle: haggleCmd, negotiate: haggleCmd, bargain: haggleCmd,
  diagnose: diagnoseCmd, triage: diagnoseCmd, reinforce: reinforceCmd, strengthen: reinforceCmd, collect, drop, put, give,
  stow, pack: stow,
  wield, wear: wield, equip: wield, hold: wield, remove: unequip, unwield: unequip,
  eat, drink: eat,
  urinate: urinateCmd, pee: urinateCmd,
  compress, pressure: compress,
  ...Object.fromEntries(Object.keys(STYLE_VERBS).map((v) => [v, attackCmd])),
  stance: stance,
  aim: (s, me, args, ctx) => aim(s, me, args, ctx),
  grapple: grappleCmd, wrestle: grappleCmd, tackle: grappleCmd, choke: grappleCmd, strangle: grappleCmd, throttle: grappleCmd,
  struggle: (s, me, _a, { now, realNow }) => struggle(s, me, now, realNow),
  attack: attackCmd, kill: attackCmd, hit: attackCmd, k: attackCmd, subdue: attackCmd, knock: attackCmd,
  tie: bind, bind, untie: free, free, bandage, revive, aid, pvp,
  group, party: group, psay, follow, unfollow, lose, ditch: lose, shake: lose, dismiss: lose, followers, nofollow,
  heel, come: heel, stay: heel, claim, unclaim, force, base, bases: base,
  deliver: errand, courier: errand,
  opportunities: (s, me, args, { now }) => opportunities(s, me, args, now),
  talk, ask: talk, accept, quests, quest: quests, journal: diary, diary, missions: quests, mission: quests, tasks: quests,
  tradejob: (s, me, args, { now }) => tradeMissionCommand(s, me, args, now),
  abandon: (s, me, args, { now }) => missionControl(s, me, "abandon", args, now),
  focus: (s, me, args, { now }) => missionControl(s, me, "focus", args, now),
  unfocus: (s, me, args, { now }) => missionControl(s, me, "unfocus", args, now),
  list, wares: list, shop: list, buy, purchase: buy, sell, trade: tradeCmd, deal: tradeCmd, decline: declineCmd, refuse: declineCmd, tame,
  value: appraise, appraise: appraise, price: appraise, barter, swap: barter, work, job: work, jobs: work, shift,
  map: mapCmd, sharemap: (s, me, args) => shareMap(s, me, args), exits: exitsCmd, wallet, money: wallet, exchange, change: exchange, balance: wallet, scrap: wallet,
  craft, make: craft, recipes,
  weather, tides, tide: tides, time, credits,
  rest, sit: rest, sleep: rest, wake, stand: wake, get_up: wake,
  meditate: (s, me, _a, { now }) => meditate(s, me, now, inFight(s, me, now)),
  exercise: (s, me, args, ctx) => exercise(s, me, args, ctx, notNow(s, me, ctx.now)),
  effects, buffs: effects, debuffs: effects, conditions: effects, statuses: effects,
  trip, sweep: trip, encourage, cheer: encourage, rally: encourage,
  search, explore: search, scavenge: search, forage: find, find, hunt_for: find, locate: find, seek: find,
  chop, cut: chop, fell: chop, split: chop, hack: chopWithAnything, saw: chop, stop, cancel: stop,
  auto: autoTravel, autotravel: autoTravel, pause,
  hunt, track: tracks, tracks, stalk: hunt,
  skin: carve, butcher: carve, carve: carveOrWords, gut: carve, dress: carve,
  write: writeHandler, scribble: writeHandler, graffiti: writeHandler, spray: writeHandler, paint: writeHandler, scrawl: writeHandler, daub: writeHandler,
  services, service: services,
  repair: repairCmd, fix: repairCmd, mend: repairCmd, patch: repairCmd,
  dismantle: dismantleCmd, deconstruct: dismantleCmd, unbuild: dismantleCmd, break: breakCmd,
  sign: signHandler, takedown, scrub, erase: scrub, read: readCmd,
  cook, roast: cook, grill: cook, brew, distill: distillCmd, preserve: preserveCmd, preservation: preserveCmd,
  fish, angle: fish,
  loot, use,
  drag, haul: drag, push: drag, pull: drag, shove: drag, move: drag, nudge: drag,
  throw: throwCmd, toss: throwCmd, hurl: throwCmd, chuck: throwCmd, lob: throwCmd,
  open: openClose, close: openClose, shut: openClose,
  set: setTrap, deploy: setTrap, disarm: disarmTrap,
  build: craft, light: lightCmd, ignite: lightCmd, kindle: lightCmd,
  burn: burnCmd, torch: burnCmd, douse: douseCmd, extinguish: douseCmd, snuff: douseCmd, quench: douseCmd, warm: warmCmd,
  stoke: stokeCmd, bundle: bundleCmd,
  // Bookmarks and routes back to them (bookmarks.ts). Also wraps "go" so "go to <bookmark>" works.
  ...bookmarkCommands(move, resolveExit),
  // Range, cover, reloading, switching and dual-wielding (tactics.ts).
  ...TACTICS.commands,
  // Weapon upkeep (upkeep.ts).
  maintain: maintainCmd, sharpen: maintainCmd, hone: maintainCmd, whet: maintainCmd, clean: maintainCmd, wax: maintainCmd,
};

// Player input is looked up in these tables: a typed "constructor" must not find Object's.
for (const table of [COMMANDS, DIRS, VERBS, PHRASES]) Object.setPrototypeOf(table, null);

// ---------- What to suggest ----------
// What each command can be used on here and now is worked out in suggest.ts.
export { pickerTargets, verbTargets, type PickOption, type TargetKind } from "./suggest";

/** Commands that act on something you hold, and pick it up first when it's lying here. */
const TAKES_FIRST = new Set<Handler>([wield, unequip, eat, throwCmd, put, give, use, sell, appraise, barter, repairCmd]);

export function isPerson(e: Entity): boolean {
  return ["raider", "survivor", "trader", "guard"].includes(e.npc?.role ?? "") || !!e.npc?.talk?.length;
}

/** Verbs that only make sense on scenery: answer them here even when nothing matches. */
const STRONG_SCENE_VERBS = new Set(["read", "pull", "turn", "oil", "pry", "repair", "ring", "unlock", "wind"]);

/**
 * Actions on scenery: "read logbooks", "oil levers", "pull lever", "pry boxcar with pipe",
 * "use pipe on boxcar". Returns undefined to let the ordinary commands have a go.
 */
function tryScenery(s: AreaState, me: Entity, line: string, ctx: Ctx): Out | undefined {
  const words = line.trim().split(/\s+/);
  const w = words[0]!.toLowerCase();
  let rest = words.slice(1).join(" ").replace(/[.!?]+$/, "");
  // "use X on Y", "apply X to Y", "put oil on levers"
  const useOn = /^(?:use|apply|try)$/.test(w) ? /^(.+?)\s+(?:on|to|with|against|in)\s+(?:the\s+)?(.+)$/i.exec(rest) : null;
  let withWord: string | undefined;
  let verb: string | undefined;
  if (useOn) {
    withWord = useOn[1];
    rest = useOn[2]!;
  } else {
    // A synonym the game knows ("yank" for pull), or a verb some scenery here asks for itself
    // ("scoop grease", "cut wire", "pick lock"): those only count when they hit that scenery.
    verb = sceneVerb(w) ?? (sceneryVerbsHere(s).includes(w) && !/^pick up\b/i.test(line.trim()) ? w : undefined);
    if (!verb) return undefined;
    const wm = /^(.+?)\s+(?:with|using)\s+(?:my\s+|the\s+)?(.+)$/i.exec(rest);
    if (wm) { rest = wm[1]!; withWord = wm[2]; }
  }
  rest = rest.replace(/^(?:(?:at|on|in|inside|into|the|from|through|under|underneath|beneath|behind|among|open)\s+)+/i, "").replace(/\s+(?:open|up|down)$/i, "").trim();
  if (verb === "read" && (WRITING_WORDS.test(rest) || (!rest && !(s.area.scenery ?? []).some((x) => x.read)))) return undefined;
  const withItem = withWord ? s.find(withWord, carriedBy(s, me)) : undefined;
  if (withWord && !withItem) return say(`You aren't carrying "${withWord}".`, me);
  if (verb !== "read") {
    const blocked = canAct(s, me, ctx.now);
    if (blocked) return say(blocked, me);
  }
  const scenery = s.area.scenery ?? [];
  // No target: offer what that verb works on here.
  if (!rest) {
    if (!verb || !STRONG_SCENE_VERBS.has(verb)) return undefined;
    const opts = scenery.flatMap((sc) => (verb === "read" ? (sc.read ? [sc] : []) : actionsOf(s, me, sc, verb).length ? [sc] : []))
      .map((sc) => ({ label: `${capitalize(w)} ${sc.name.replace(/^(a|an) /, "the ")}`, cmd: `${w} ${sceneKey(sc)}` }));
    if (!opts.length) return verb === "repair" ? undefined : say(`There's nothing here to ${w}.`, me);
    return new Out().to(me.id, showMenu(me, { title: `${capitalize(w)} what?`, options: opts }));
  }
  if (/^(?:all|everything)$/i.test(rest)) return undefined; // not "the f-all-en shelves"
  if (verb === "search" && /^(?:around|about|here|carefully|thoroughly|quickly)$/i.test(rest)) return undefined; // nor the round window
  const sc = findScenery(s, rest);
  if (!sc) {
    // A real thing here by that name: let the item commands handle it (open a locker, push a crate).
    if (s.find(rest, [...visible(s, me), ...carriedBy(s, me)])) return undefined;
    if (!verb || !STRONG_SCENE_VERBS.has(verb)) return undefined;
    const opts = scenery.filter((x) => (verb === "read" ? !!x.read : actionsOf(s, me, x, verb).length > 0))
      .map((x) => ({ label: `${capitalize(w)} ${x.name.replace(/^(a|an) /, "the ")}`, cmd: `${w} ${sceneKey(x)}` }));
    if (!opts.length) return say(`You don't see "${rest}" to ${w} here.\n${lookables(s, me)}`, me);
    return new Out().to(me.id, showMenu(me, { title: `You don't see "${rest}" here. Did you mean:`, options: opts }));
  }
  const the = sc.name.replace(/^(a|an) /, "the ");
  // The thing's own word for it wins: you can skim oil without reading it.
  if (verb === "read" && w !== "read" && sc.actions?.some((x) => x.verbs.includes(w))) {
    verb = w;
    const blocked = canAct(s, me, ctx.now);
    if (blocked) return say(blocked, me);
  }
  if (verb === "read") return readScenery(s, me, sc, ctx.now);
  // "use pipe on boxcar": the action whose need that item meets.
  let acts = verb ? actionsOf(s, me, sc, verb) : (sc.actions ?? []).map((a, i) => ({ a, i })).filter(({ a }) => (holds(s, me, a.when) || actionComplete(s, a)) && !!a.needs && !!withItem && toolsFor(s, me, a.needs.item).includes(withItem));
  if (verb && withItem) {
    const fits = acts.filter(({ a }) => a.needs && toolsFor(s, me, a.needs.item).includes(withItem));
    if (fits.length) acts = fits;
  }
  const ready = acts.filter(({ a }) => holds(s, me, a.when));
  if (!acts.length) {
    const entrance = verb === "search" ? sceneEntrance(s, me, sc) : undefined;
    if (entrance) return exitOpen(s, entrance, me) ? lookScenery(s, me, sc) : closedExit(s, me, entrance);
    const opts = sceneMenuOptions(s, me, sc);
    const cant = withItem ? `${capitalize(yourOwn(withItem))} won't help with ${the}.` : `You can't ${w} ${the}.`;
    if (!opts.length) return say(cant, me);
    return new Out().to(me.id, showMenu(me, { title: `${cant} You could:`, options: opts }));
  }
  if (!ready.length) return doAction(s, me, sc, acts[0]!.a, acts[0]!.i, ctx.now, withItem);
  if (ready.length === 1) return doAction(s, me, sc, ready[0]!.a, ready[0]!.i, ctx.now, withItem);
  return new Out().to(me.id, showMenu(me, {
    title: `${capitalize(w)} ${the} how?`,
    options: ready.map(({ a }) => ({ label: sceneActionLabel(a), cmd: `${a.verbs[0]} ${sceneKey(sc)}` })),
  }));
}

/**
 * "eat beans" with the beans on the ground in front of you: pick them up first, then eat.
 * Only for commands that act on something you carry (not drop), and only for loose things here.
 */
function pickUpFirst(s: AreaState, me: Entity, h: Handler, verb: string, args: string, ctx: Ctx): Out | undefined {
  if (onRoad(s, me)) return undefined;
  if (!TAKES_FIRST.has(h) || !args.trim()) return undefined;
  const phrase = args.trim().split(/\s+(?:in|into|to|at|on|onto|with|for|from)\s+/i)[0]!.replace(/^(?:the|my|a|an|some)\s+/i, "");
  if (!phrase || /^(all|everything)$/i.test(phrase) || /^\d+$/.test(phrase)) return undefined;
  const mine = carriedBy(s, me);
  if (s.find(phrase, mine)) return undefined;
  const loose = s.here().filter((e) => e.kind === "item" && !e.fixed && !e.container);
  const it = s.find(phrase, loose);
  if (!it) return undefined;
  const out = take(s, me, it.keywords[0] ?? phrase, ctx, "take");
  return s.find(phrase, carriedBy(s, me)) ? out : undefined;
}

// These commands keep the player attentive while allowing energy recovery between inputs.
const QUIET_HANDLERS = new Set([
  "look", "inspect", "inventory", "score", "compare", "terrain", "map", "exits", "wallet",
  "reputation", "skills", "quests", "journal", "recipes", "weather", "tides", "tide", "time", "credits", "effects", "focus", "unfocus", "abandon",
  "list", "value", "buy", "sell", "trade", "barter", "exchange", "give", "put", "drop", "stow",
  "get", "collect", "loot", "wield", "remove", "talk", "say", "emote", "whisper", "tell", "mail",
  "group", "psay", "friend", "followers", "read", "courier", "deliver", "opportunities", "pronouns", "rest", "meditate", "wake", "aid", "stop",
  "open", "close", "eat", "urinate", "pee", "compress", "pressure", "haggle", "calm", "radio", "transmit",
].map(verb => COMMANDS[verb]).filter(Boolean));

const FREE_WHEN_DOWN = new Set(["pronouns", "shout", "yell", "look", "l", "score", "stats", "sc", "skills", "reputation", "rep", "inspect", "compare", "what", "whatis", "inventory", "inv", "i", "help", "say", "'", "who", "quests", "journal", "focus", "unfocus", "abandon", "mail", "tell", "time", "weather", "credits", "news", "regions", "friend", "friends"]);
const REVEALING_HANDLERS = new Set(["service", "say", "shout", "emote", "whisper", "talk", "ask", "cook", "brew", "distill", "craft", "build", "work", "shift", "exercise", "search", "find", "get", "take", "drop", "give", "buy", "sell", "eat", "drink", "use", "bandage", "drag", "trip", "skin", "fish", "dismantle", "open", "light", "set", "disarm",
  "accuse", "calm", "haggle", "trade", "barter", "accept", "heel", "tame", "pet", "tie", "free", "revive", "force", "reinforce", "repair", "break", "write", "sign", "takedown", "scrub", "burn", "stoke", "bundle", "encourage", "dig", "bury", "dump", "fill"].map((verb) => COMMANDS[verb]).filter(Boolean));
const REPEATABLE_HANDLERS = new Set(["search", "find", "observe", "chop", "cook", "brew", "craft", "fish", "get", "drop", "eat", "drink", "use", "bandage", "work", "exercise", "dig"].map((verb) => COMMANDS[verb]));

/** Read-only prerequisites for shortcuts. Never execute a command or roll dice to build a view. */
export function repeatApplicable(s: AreaState, me: Entity, action: RememberedAction, now: number): boolean {
  if (action.area !== s.area.id) return false;
  const buildingWork = /^(?:build|craft) work\s+(.+)$/i.exec(action.line);
  if (buildingWork) {
    const site = s.find(buildingWork[1]!, constructionSites(s));
    return !!site && !earthworkGate(s, me, now) && !buildingWorkProblem(s, me, site);
  }
  if (action.target) return combatTargets(s, me, now).some(e => e.id === action.target);
  if (action.scenery) {
    const sc = s.area.scenery?.find(sc => sceneKey(sc) === action.scenery!.key);
    const a = sc?.actions?.[action.scenery.action];
    if (!sc || !a || sc.instance !== action.scenery.instance || !holds(s, me, a.when) || sceneAttemptBlocked(s, me, sc, a, now)) return false;
    if (a.once) {
      const key = `${sc.instance ?? sceneKey(sc)}:${action.scenery.action}`;
      const book = a.once === "area" ? s.sceneDone : me.attrs?.sceneDone as Record<string, number> | undefined;
      const last = book?.[`${s.area.id}:${key}`] ?? book?.[key];
      if (last !== undefined && (!a.every || now - last < a.every * HOUR)) return false;
    }
    const explicit = /^(?:use|apply|try)\s+(.+?)\s+(?:on|to|with|against|in)\s+/i.exec(action.line)?.[1]
      ?? /\s+(?:with|using)\s+(?:my\s+|the\s+)?(.+?)[.!?]*$/i.exec(action.line)?.[1];
    const tool = explicit ? s.find(explicit, carriedBy(s, me)) : undefined;
    if (explicit && !tool) return false;
    return !a.needs || (tool ? toolsFor(s, me, a.needs.item).includes(tool) : toolsFor(s, me, a.needs.item).length > 0);
  }
  const input = canonicalize(action.line, v => !!COMMANDS[v] || !!DIRS[v]);
  const [verb = "", ...words] = input.split(/\s+/);
  const h = COMMANDS[verb.toLowerCase()];
  let q = words.join(" ").trim();
  if (verb === "pick" && q.startsWith("up ")) q = q.slice(3);
  const held = carriedBy(s, me), here = visible(s, me);
  const matches = (query: string, pool: Entity[]) => query === "all" ? pool : /^all\s+/.test(query)
    ? s.findAll(query.slice(4), pool) : [s.find(query, pool)].filter((e): e is Entity => !!e);
  const canTake = (e: Entity) => e.kind === "item" && !e.fixed
    && (e.item?.liftPeople ?? 1) <= s.groupmatesHere(me).length + 1;
  const pickup = (query: string): boolean => {
    const m = /^(.+?)\s+from\s+(.+)$/.exec(query);
    let pool = here.filter(e => e.kind === "item");
    if (m) {
      const from = s.find(m[2]!, [...here, ...held]);
      if (!from || (!from.container && !(from.kind === "npc" && (!isAwake(from, now) || from.conditions?.bound)))) return false;
      if (from.container?.closed || from.container && stashLock(from, me)) return false;
      pool = s.contents(from.id);
    }
    return matches(m ? m[1]! : query, pool).some(canTake);
  };
  if (h === take) return !!q && pickup(q);
  if (h === drop) return !!q && matches(q, held).length > 0;
  if (h === search && s.find(q, here)?.container) return pickup(`all from ${q}`);
  if (h === search || h === find || h === chop) {
    if (h === chop) return !q || resourceFromWords(q.replace(/\b(down|up)\b/g, "").trim()) === "wood";
    q = q.toLowerCase().replace(/[.!?]+$/, "").replace(/^chop:/, "").replace(CAREFUL_WORDS, "").replace(QUICK_WORDS, "").replace(/\s+/g, " ").trim();
    return !q || !!searchTarget(q);
  }
  const injured = (e: Entity | undefined) => !!e?.stats && isAlive(e) && (e.stats.hp < e.stats.maxHp || !!e.conditions?.bleeding);
  if (h === bandage) {
    const target = targetWords(q);
    return injured(target.self ? me : s.find(target.q, here.filter(e => e.kind !== "item")))
      && [...held, ...here.filter(e => !e.fixed)].some(e => can(e, "medical"));
  }
  if (h === setTrap) {
    const item = s.find(q, held.filter(e => e.trap || e.template === "snare_kit"));
    if (item?.template === "snare_kit") return !!s.area.outdoor && !s.here().some(e => e.template === "snare" && e.attrs?.by === me.name);
    return !!item?.trap && !s.area.safe && (me.needs?.energy ?? 100) >= 5 && !s.here().some(e => e.trap?.armed && e.trap.owner === me.id);
  }
  if (h === disarmTrap) return !!s.find(q, s.here().filter(e => e.trap?.armed && e.trap.owner === me.id));
  if (h === lightCmd || h === douseCmd) {
    const item = s.find(q, [...held, ...here]);
    if (item?.lamp) return h === lightCmd ? !item.lamp.on && item.lamp.charge > 0 : item.lamp.on;
  }
  if (h === refill) {
    const item = s.find(q, held);
    if (item?.lamp) return item.lamp.charge < 100 && !(item.lamp.flame && item.lamp.on) && s.countOf(me.id, item.lamp.refill) > 0;
  }
  if (h === eat || h === use) {
    const item = s.find(q, held) ?? s.find(q, here.filter(e => !e.container && canTake(e)));
    if (!item || portionCount(item) <= 0) return false;
    if (item.medicine) return verb !== "drink";
    if (item.food) return true;
    if (h === eat) return curesOf(item, me, now).length > 0;
    if (can(item, "medical")) return injured(me);
    if (item.radio) return true;
    if (item.lamp) return item.lamp.on || item.lamp.charge > 0;
    if (item.wearable) return !isWorn(me, item);
    if (item.trap || item.template === "snare_kit") return repeatApplicable(s, me, { ...action, line: `set ${q}` }, now);
    if (item.weapon || item.armor) return !Object.values(me.equipment ?? {}).includes(item.id);
    if (baitInfo(item)) return false;
    if (can(item, "fishing")) return !!s.area.tags?.includes("water");
    if (item.template !== "firewood") return false;
    return repeatApplicable(s, me, { ...action, line: "craft fire" }, now);
  }
  if (h === cook) {
    if (!hasFire(s)) return false;
    q = q.toLowerCase().replace(/[.!?]+$/, "").replace(/^(a|an|the)\s+/, "");
    let recipe = COOKING_RECIPES.find(r => r.id === q.replace(/\s+/g, "_") || r.keywords.includes(q) || TEMPLATES[r.makes]!.name.replace(/^(a|an|the) /, "") === q);
    const combination = recipe ? undefined : mealFromIngredients(q);
    if (combination) {
      if (combination.problem || combination.matches.length !== 1) return false;
      recipe = combination.matches[0];
    }
    if (recipe) return mealIngredients(s, me, recipe).every(i => i.have >= i.qty);
    const raw = [...held, ...s.here().filter(e => e.kind === "item" && !e.fixed)].filter(e => e.template && COOKS[e.template]);
    return !q || q === "everything" ? raw.length > 0 : matches(q, raw).length > 0;
  }
  if (h === brew) {
    q = q.toLowerCase().replace(/[.!?]+$/, "");
    const ready = BREWS.filter(r => (r.id === q || r.ingredient === q.replace(/\s+/g, "_") || q === "coffee" && r.id.includes("coffee") || q === "tea" && r.id.includes("tea")) && ingredientCount(s, me, r.ingredient) > 0);
    return hasFire(s) && ingredientCount(s, me, "water_bottle") > 0 && ready.length > 0 && !(q === "tea" && ready.length > 1);
  }
  if (h === craft) {
    q = q.toLowerCase();
    let recipe = findRecipe(q), dir: Direction | undefined;
    if (!recipe) {
      const m = /^(.+?)\s+(?:(?:on|across|at|over|to|blocking)\s+)?(?:the\s+)?([a-z]+)(?:\s+(?:way|exit|door|side))?$/.exec(q);
      if (m && DIRS[m[2]!]) { recipe = findRecipe(m[1]!); dir = DIRS[m[2]!]; }
    }
    if (!recipe || structureProblem(s, recipe.makes, dir, me) || (recipe.people ?? 1) > s.groupmatesHere(me).length + 1) return false;
    if (strenuousNeedProblem(s, me) && strenuousCraft(recipe)) return false;
    if (recipe.station && !stationHere(s, recipe.station)) return false;
    return missingFor(s, me, recipe).length === 0;
  }
  if (h === fish) return !!s.area.tags?.includes("water");
  if (h === digCmd) return !earthworkGate(s, me, now) && !diggingProblem(s, me);
  if (h === COMMANDS.exercise) return !strenuousNeedProblem(s, me);
  if (h === work) return !strenuousNeedProblem(s, me) && !shiftOf(me) && workAt(s.area).length > 0;
  return h === COMMANDS.observe;
}

/** Run one line of player input. */
export function runCommand(s: AreaState, me: Entity, line: string, ctx: Ctx): Out {
  let input = clean(line).trim();
  if (!input) return new Out();
  if (/^(?:turn (?:back|around)|journey (?:back|turn back))$/i.test(input)) {
    const blocked = canAct(s, me, ctx.now); if (blocked) return say(blocked, me);
    if (restOf(me) && inFight(s, me, ctx.now)) return say("Get clear of the fight first, or 'flee' to escape onto the route.", me);
    const out = turnBack(s, me, ctx.realNow);
    if (returning(ownTrip(s, me))) out.host.push({ type: "heading", player: me.id });
    return out;
  }
  if (/^(?:turn off|carry on)$/i.test(input) && tripOf(s, me)?.goal.kind === "way") {
    return canAct(s, me, ctx.now) ? say(canAct(s, me, ctx.now)!, me) : /^turn/i.test(input) ? turnOff(s, me, ctx.realNow) : passFork(s, me, ctx.realNow);
  }
  if (/^(?:journey(?:\s.*)?|resume|continue journey)$/i.test(input)) {
    const blocked = canAct(s, me, ctx.now); if (blocked) return say(blocked, me);
    const action = input.toLowerCase().replace(/^journey\s*/, "");
    if (["resume", "continue journey"].includes(action)) {
      if (!restOf(me) && autoOf(me)) return autoTravel(s, me, "", ctx, "auto");
      if (inFight(s, me, ctx.now)) return say("Get clear of the fight first, or 'flee' to try to escape onto the route.", me);
      return resumeJourney(s, me, ctx.realNow);
    }
    if (action === "stop") return stopJourney(s, me, ctx.realNow);
    if (action === "pass") {
      const trip = ownTrip(s, me);
      if (!trip?.journey?.offer) return say("There is nothing to pass by right now.", me);
      delete trip.journey.offer; s.touch(me); return say("You keep your distance and continue along the route.", me);
    }
    return say(journeyLook(s, me) ?? (restOf(me) ? "Your journey is paused. Explore, rest, or use 'journey resume' to continue." : "You are not on a journey."), me);
  }
  const buildingFire = /^build\s+(?:(?:a|the)\s+)?(?:fire|campfire|bonfire)\s*[.!?]?$/i.test(input);
  if (s.area.journeyStop && !buildingFire && /^(?:travel|visit|go|walk|rush|sneak|navigate|goto|bookmark|base|build)\b/i.test(input)) return say("This is a temporary stop. You can 'build fire' and rest here. Use 'journey resume' to rejoin your saved route, or 'flee' to escape danger.", me);
  recordAmbientActivity(s, me, ctx.realNow);
  recordActivity(s, me, ctx.now);
  if ((me.attrs?.menu || me.attrs?.serviceQuote) && /^(cancel|nevermind|never mind|nvm)$/i.test(input)) {
    recordActivity(s, me, ctx.now, true);
    closeMenu(me);
    delete me.attrs!.serviceQuote;
    s.touch(me);
    return say("Okay, never mind.", me);
  }
  // A menu stays open only until the next command that isn't a pick from it.
  if (me.attrs?.menu && !/^\d+\.?$/.test(input)) closeMenu(me);
  if (me.attrs?.serviceQuote && !/^(?:\d+\.?|service\s+confirm\s+\S+(?:\s+.*)?)$/i.test(input)) {
    delete me.attrs.serviceQuote;
    s.touch(me);
  }
  // In a conversation, a number picks an answer.
  if (me.attrs?.dialog) {
    const m = /^(?:say\s+|choose\s+|answer\s+)?(\d+)\.?$/i.exec(input);
    const n = m ? Number(m[1]) : /^(bye|goodbye|farewell|leave conversation)$/i.test(input) ? 0 : undefined;
    if (n !== undefined) {
      recordActivity(s, me, ctx.now, true);
      const picked = chooseReply(s, me, n, ctx.now);
      if (!("run" in picked)) return picked;
      recordActivity(s, me, ctx.now);
      input = picked.run;
    }
  } else if (me.attrs?.menu && /^\d+\.?$/.test(input)) {
    // A number picks from the menu last shown.
    const cmd = pickFromMenu(me, Number(input.replace(".", "")));
    if (!cmd) return say("That's not one of the options.", me);
    if (cmd === "cancel") { delete me.attrs!.serviceQuote; s.touch(me); return say("Okay, never mind.", me); }
    input = cmd;
  } else if (!me.attrs?.pending && /^(?:\d+\.?|bye|goodbye|farewell)$/i.test(input)) {
    const people = [...namesOf(s.here().filter((e) => e.npc && e.id !== me.id && isPerson(e))), ...(s.area.scenery ?? []).filter((x) => x.talk?.length).map((x) => x.name)];
    return new Out().to(me.id, `You're not talking to anyone.${people.length ? ` Try "talk to ${people[0]}".` : ""}`);
  }
  const pending = me.attrs?.pending as { verb: string; at: number } | undefined;
  if (pending) {
    delete me.attrs!.pending;
    s.touch(me);
    const lower = input.toLowerCase();
    if (["cancel", "nevermind", "never mind", "nvm", "stop", "abort"].includes(lower)) return say("Okay, never mind.", me);
    const first = lower.split(/\s+/)[0]!;
    const isCommand = !!COMMANDS[first] || !!DIRS[first] || ["help", "?", "commands", "who", "news"].includes(first) || (Object.hasOwn(SOCIALS, first) && lower === first) || /^['":@]/.test(input);
    const fresh = ctx.realNow - pending.at < ASK_TTL_MS;
    // An answer, not a new command (self words like "me" always count as an answer).
    if (fresh && (!isCommand || SELF.has(lower))) input = `${pending.verb} ${input}`;
  }
  input = joinNames(input, s.here().filter((e) => e.kind === "player").map((e) => e.name));
  input = asExercise(input) ?? asBaiting(s, me, input) ?? input;
  // Plain questions and answers go to whoever you're talking to.
  const heard = canAct(s, me, ctx.now) ? undefined : hear(s, me, input, ctx.now);
  if (heard && !("run" in heard)) { recordActivity(s, me, ctx.now, true); reveal(s, me); return heard; }
  if (heard) input = heard.run;
  if (input.startsWith("@")) {
    if (!ctx.admin) return say("You don't have admin powers.", me);
    return runAdmin(s, me, input, { now: ctx.now, areaIds: ctx.admin.areaIds, check: ctx.admin.check });
  }
  // Shortcuts: 'hello -> say hello, :waves -> emote waves
  if (input.startsWith("'") || input.startsWith('"')) input = `say ${input.slice(1)}`;
  else if (input.startsWith(":")) input = `emote ${input.slice(1)}`;
  if (me.player?.lootOffer && /^done[.!?]*$/i.test(input)) input = "collect none";
  const pickupChoice = /^collect(?:\s+(?:@\S+|all|none|done|\d)[\s\S]*)?$/i.test(input)
    || !!me.player?.lootOffer && /^(?:take|get)\s+(?:all|none)$/i.test(input);
  // An action by the name it's offered under: "sit down and take names".
  const label = input.toLowerCase().replace(/[.!?]+$/, "");
  for (const sc of label.includes(" ") ? s.area.scenery ?? [] : []) {
    const act = actionsOf(s, me, sc).find(({ a }) => a.label.toLowerCase() === label);
    if (act) { input = `${act.a.verbs[0]} ${sceneKey(sc)}`; break; }
  }
  // Ordinary scenery does what you'd expect (affordances.ts); authored actions come first there.
  if (/^(look|l|examine|x|read|talk|ask|say|whisper)\b/i.test(input)) recordActivity(s, me, ctx.now, true);
  const hooks = {
    blocked: () => canAct(s, me, ctx.now), fighting: () => inFight(s, me, ctx.now), run: (l: string) => runCommand(s, me, l, ctx),
  };
  // Excavation commands must not be swallowed by incidental scenery such as a cellar "hole".
  const earthworkInput = /^dig(?:\s+(?:(?:new\s+)?(?:a\s+|the\s+)?(?:hole|grave|sand|ground|earth|soil)|up\s+.+|#\S+))?$/i.test(input)
    || /^(?:build|craft|make)\s+/i.test(input) && constructionInput(input.replace(/^(?:build|craft|make)\s+/i, ""))
    || /^(?:exhume|dump)\b/i.test(input)
    || /^bury\s+/i.test(input) && !findScenery(s, input.replace(/^bury\s+/i, ""))
    || /^fill\s+/i.test(input) && !!s.find(input.replace(/^fill\s+(?:in\s+)?/i, ""), earthSites(s, me));
  const care = pickupChoice ? undefined : hygieneAction(s, me, input, ctx.now, ctx.realNow, hooks.fighting());
  if (care) return care;
  const does = pickupChoice || earthworkInput ? undefined : climbDown(s, me, input) ?? transport(s, me, input, ctx.now, ctx.realNow, hooks) ?? hack(s, me, input, ctx.now, ctx.realNow, hooks) ?? useGear(s, me, input, ctx.now, ctx.realNow, hooks) ?? modifyGear(s, me, input, ctx.now, hooks) ?? affordance(s, me, input, ctx.now, ctx.realNow, hooks);
  if (does) {
    // Up on a horse or behind a wheel there's no creeping about.
    const ride = sneaking(me) ? rideOf(s, me) : undefined;
    if (ride && kindOfRide(ride).power !== "arms") reveal(s, me);
    return does;
  }
  const scene = pickupChoice || earthworkInput || /^(inspect|what|whatis)\b/i.test(input) ? undefined : tryScenery(s, me, input, ctx);
  if (scene) {
    if (!/^(look|l|examine|x|read)\b/i.test(input)) {
      reveal(s, me);
      const event = scene.events.find(event => event.data?.scenery);
      if (event && !me.attrs?.pending) {
        me.player!.repeatAction = { line: input, label: input, area: s.area.id,
          scenery: { key: String(event.data!.scenery), action: Number(event.data!.actionIndex),
            ...(typeof event.data!.instance === "string" ? { instance: event.data!.instance } : {}) } };
        s.touch(me);
      }
    }
    return scene;
  }
  input = canonicalize(input, (v) => !!COMMANDS[v] || !!DIRS[v] || ["help", "?", "commands", "who", "news", "wait", "z"].includes(v));
  const sp = input.indexOf(" ");
  let verb = (sp < 0 ? input : input.slice(0, sp)).toLowerCase();
  let args = sp < 0 ? "" : input.slice(sp + 1);
  // Documentation keeps its existing topics. A named person opens contextual care instead.
  if (verb === "help" && args.trim() && !findTopic(args.trim()) && !findEntry(args.trim())) {
    const tw = targetWords(args);
    if (tw.self || s.find(tw.q, aidPeople(s, me))) verb = "aid";
  }
  if (verb === "pick" && args.startsWith("up ")) args = args.slice(3);
  if (verb === "knock" && args.startsWith("out ")) args = args.slice(4);

  if (["wait", "wake", "stand", "z"].includes(verb) && !isAwake(me, ctx.now) && isAlive(me)) return say(downedHelp(s, me, ctx.now), me);
  if (["wait", "z", "help", "?", "commands", "who", "news", "faction", "factions", "standing"].includes(verb)) recordActivity(s, me, ctx.now, true);
  if (verb === "wait" || verb === "z") return say(varyLine(s, me, "wait", ["You wait a moment.", "You wait, watching what happens around you.", "You pause and listen.", "You let a little time pass.", "You stay where you are and take stock."]), me);
  const dismissPickup = verb === "collect" && /^(?:@\S+\s+)?(?:none|done)$/i.test(args.trim());
  if (!FREE_WHEN_DOWN.has(verb) && !dismissPickup) {
    const blocked = canAct(s, me, ctx.now);
    if (blocked) return say(blocked, me);
  }
  if (/^(factions?|standing)$/.test(verb) && !args) return reputation(s, me, "", ctx, "reputation");
  if (verb === "scout") {
    if (inFight(s, me, ctx.now)) return say("Get clear of the fight before taking a careful field report.", me);
    if (!lightHere(s, ctx.now)) return say("You need enough light to scout this position.", me);
    const out = new Out(); observeTerritory(s, ctx.now, out, me);
    return out.messages.length ? out : out.to(me.id, "You check the approaches. No armed faction group is visible here.");
  }
  if (verb === "intel" || verb === "strategy" || verb === "faction" && /^(enlist|join|rank|resign)\b/i.test(args)) return territoryCommand(s, me, verb, args, ctx.now);
  if (verb === "help" || verb === "?" || verb === "commands") return helpCmd(me, args);
  if (verb === "who") return new Out().merge({ messages: [], events: [], transfers: [], host: [{ type: "who", player: me.name }] });
  if (verb === "news") return new Out().merge({ messages: [], events: [], transfers: [], host: [{ type: "news", player: me.name }] });
  if (DIRS[verb] && verb !== "in" && verb !== "out" || ((verb === "in" || verb === "out") && !args)) return move(s, me, /^(?:to|as far as|for)\s/i.test(args) ? `${verb} ${args}` : verb, ctx, "go");
  const sorted = sortBags(s, me, verb, args, ctx.now, itemLabel);
  if (sorted) { recordActivity(s, me, ctx.now, true); return sorted; }
  const h = COMMANDS[verb];
  if (h) {
    if (!QUIET_HANDLERS.has(h)) cancelCompression(s, me, undefined, ctx.now);
    recordActivity(s, me, ctx.now, QUIET_HANDLERS.has(h));
    if (REVEALING_HANDLERS.has(h)) {
      reveal(s, me);
      // You can't hold a conversation and keep your mind on your breath.
      if (me.conditions?.resting === "meditate") { me.conditions.resting = "rest"; s.touch(me); }
    }
    const picked = pickUpFirst(s, me, h, verb, args, ctx);
    const previousRepeat = me.player?.repeatAction;
    // Resolve before consumption removes an item or turns its bottle into an empty vessel.
    const repeatLabel = input.replace(/#([\w:-]+)/g, (ref, id: string) => s.get(id)?.name ?? ref)
      .replace(/\b\w+_\w+\b/g, id => TEMPLATES[id]?.name ?? id);
    const out = h(s, me, args, ctx, verb);
    // Remember resolved menu commands, never raw menu numbers or informational recipe lists.
    if (REPEATABLE_HANDLERS.has(h) && me.player?.repeatAction === previousRepeat && !me.attrs?.pending && !me.attrs?.menu && !/^(recipes|list|help)$/i.test(args.trim())) {
      me.player!.repeatAction = { line: input, label: repeatLabel, area: s.area.id };
      s.touch(me);
    }
    if (picked) out.messages.unshift(...picked.messages);
    const p = me.attrs?.pending as { at: number } | undefined;
    if (p && p.at === 0) {
      p.at = ctx.realNow;
      s.touch(me);
    }
    return out;
  }
  const gesture = social(s, me, verb, args, visible(s, me).filter((e) => e.kind !== "item"), ctx.now);
  if (gesture) { reveal(s, me); return gesture; }
  // A likely typo of a real command?
  const near = Object.hasOwn(SOCIALS, verb) ? undefined : closestCommand(verb);
  if (near) return say(`I don't know '${verb}'. Did you mean '${mk("cmd", args ? `${near} ${args}` : near)}'?`, me);
  // Not a built-in action: the game master decides.
  const out = new Out();
  out.host.push({ type: "gm", player: me.name, text: input });
  return out;
}

function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[a.length]![b.length]!;
}

/** A known command one or two typos away, for "did you mean". */
export function closestCommand(verb: string): string | undefined {
  if (verb.length < 4) return undefined;
  let best: string | undefined;
  let bestD = verb.length >= 6 ? 2 : 1;
  for (const c of [...Object.keys(COMMANDS), ...Object.keys(VERBS), ...Object.keys(PHRASES).map((p) => p.split(" ")[0]!), "help", "who", "news"]) {
    if (c.length < 3) continue;
    const dd = editDistance(verb, c);
    // Two slips and a different start is another word altogether ("juggle", "haggle").
    if (dd > 1 && !verb.slice(0, 2).includes(c[0]!)) continue;
    if (dd <= bestD && dd > 0 && (best === undefined || dd < editDistance(verb, best))) best = c;
  }
  return best;
}

const SKIP_WORDS = new Set(["a", "an", "the", "of", "some", "your", "with", "and"]);

/** Words Tab can complete for this player: names and keywords of what's here and what they carry. */
export function completionWords(s: AreaState, me: Entity): string[] {
  const words = new Set<string>();
  for (const e of [...visible(s, me), ...carriedBy(s, me), ...(s.area.scenery ?? [])]) {
    for (const k of e.keywords) words.add(k.toLowerCase());
    for (const w of e.name.toLowerCase().replace(/[^a-z' -]/g, " ").split(/\s+/)) {
      if (w.length > 2 && !SKIP_WORDS.has(w) && !w.includes("'")) words.add(w);
    }
  }
  for (const p of s.onlinePlayers()) if (p.id !== me.id) words.add(p.name.toLowerCase());
  for (const r of COOKING_RECIPES) for (const word of r.keywords) words.add(word);
  for (const recipe of [...BREWS, ...FERMENTATIONS, ...DISTILLATIONS, ...PRESERVATION_RECIPES]) words.add(recipe.id);
  const trader = traderHere(s, me);
  for (const id of (trader?.attrs?.sells as string[] | undefined) ?? []) for (const word of TEMPLATES[id]?.keywords ?? []) words.add(word);
  return [...words].sort();
}

/** Command words Tab can complete at the start of a line. */
export function commandWords(): string[] {
  return [...new Set([...Object.keys(COMMANDS), ...Object.keys(DIRS), "journey", "turn back", "resume", "scout", "intel", "strategy", "faction", "help", "who", "news", "dye", "redye", "repaint", "ride", "drive", "row", "board", "mount", "dismount", "wash", "rinse", "bathe", "swim", "dry", "haircut", "shave"])].filter((w) => w.length > 1).sort();
}
