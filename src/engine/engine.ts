import { advanceLightning } from "./weather-events";
import { noticeAnimals } from "./tip-offs";
import { burdenNote, burdenOf } from "./carry";
import { cancelCompression } from "./bleeding";
import { dropAim, keepsAim } from "./aiming";
import { heldTurn } from "./grappling";
import { noticeUrination } from "./urination";
// Public engine API used by hosts (the Area Durable Object, tests, a future
// local server). All functions are synchronous and deterministic given the
// AreaState's RNG.

import { firstView } from "./vantage";
import { beyond } from "./beyond";
import { CURRENCIES } from "./currencies";
import { onArrive, think } from "./minds";
import { greetArrival } from "./gossip";
import { followUp, forgetPromises } from "./deals";
import { applyGmEffects, catchUp, type GmApplied, type GmEffect } from "./gm";
import { considerPersonalMoment, recordPlayerActivity } from "./gm-history";
import { reckon } from "./captives";
import { HOUR } from "./config";
import { npcTurn } from "./combat";
import { arrive as arriveRaw, describeRoom, finishSearches, finishTrip, runCommand, type Ctx } from "./commands";
import { escorts } from "./escorts";
import { PLOTS, plotsCareAbout, questProgress, reconcileQuestProgress } from "./quests";
import { advance, onWildlifeKilled } from "./sim";
import { advanceAway, awaySummary } from "./idle";
import { recordAmbientActivity } from "./narration";
import { rememberRecent, retargetAfterDeath } from "./actions";
import { lootItems, offerLoot } from "./loot";
import { radioEncounters } from "./radio-encounters";
import { recordWildlifeSign, wildlifeTurn } from "./wildlife";
import { notePvp } from "./bases";
import { noticeLosses } from "./theft";
import { overhear, placeAt } from "./hearsay";
import { seeOff } from "./guide";
import { jot } from "./journal";
import { commonName } from "./naming";
import { recordMarks } from "./scenes";
import { advanceFishing } from "./fishing";
import { recordEncounters, reactToEncounters } from "./encounters";
import { bystanders, settleDown } from "./bystanders";
import { battleSwings } from "./squads";
import { battleSigns } from "./battle-signs";
import { battleNews, runBattle, stumble } from "./battles";
import { observeTerritory } from "./territory";
import { establishPost, presenceTurns } from "./territory-groups";
import { exchangeReports } from "./territory-talk";
import { manhunt, moveOn } from "./factions";
import { kinApproach, kinEvents, kinHunt, kinWaits } from "./kin";
import { scoreArrives } from "./scores";
import { checkRuns, settleRuns, stopsRunOut } from "./runs";
import { settle, shiftOf } from "./shifts";
import { autoOn, autoStep, lookRound, nearer, pauseAuto, pauseForTrouble } from "./auto-travel";
import { staysPut, advanceTrips, endTrip, keepsWalking, tripOf, onJourney } from "./trips";
import { canJourneyStop, journeyTurns, prepareJourneyStop, wayVisitors } from "./journeys";
import { pauseNeedPressure, updateNeedPressure } from "./need-pressure";
import { canSee, noteSneakEnds, sneaking, stopSneaking } from "./stealth";
import { broughtIn, draggedIn, foundAtLogin, isDown, rescues, wokeTo } from "./rescue";
import { sellOn, thiefTurns } from "./thieves";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { chaseArrives, chasing, noneThere, onTheWay, shotLanded, takeShot, type Landed, type LongshotRequest, type Shot } from "./longshot";
import { plainName } from "./character-names";
import { XP_CURVE } from "./progression";
import type { Direction, Entity, Outcome } from "./types";

export { AreaState } from "./state";
export type { Ctx } from "./commands";

/** Remember that a player has been to this area (drives their map). */
export function markVisited(state: AreaState, p: Entity | undefined): void {
  if (!p?.player) return;
  const attrs = (p.attrs ??= {});
  // A stop goes on no map and in no journal, but they've still never seen it before.
  if (state.area.journeyStop) { attrs.newHere = state.area.id; state.touch(p); return; }
  const visited = ((attrs.visited as string[] | undefined) ??= []);
  delete attrs.newHere;
  if (!visited.includes(state.area.id)) {
    attrs.newHere = state.area.id; // read once, by the room they're about to be shown
    lookRound(state, p);
    // Another room of somewhere they know, or one more street corner, isn't worth a line.
    const place = placeAt(state.area.id);
    if (!place?.minor && !place?.rooms.some((r) => visited.includes(r))) {
      jot(p, { at: state.now, kind: "place", text: place?.name ?? state.area.name, area: state.area.id, ref: place?.id ?? state.area.id });
    }
    visited.push(state.area.id);
    state.touch(p);
  }
}

export function visitedAreas(p: Entity | undefined): string[] {
  return (p?.attrs?.visited as string[] | undefined) ?? [];
}

/** Players really here, not just standing in for a shot from somewhere else (longshot.ts). */
const present = (state: AreaState) => state.onlinePlayers().filter((p) => !p.attrs?.afar);

/** Quest progress, wildlife bookkeeping and plot forwarding for whatever just happened. */
function postprocess(state: AreaState, out: Out, realNow?: number, personalMoments = true): Out {
  if (realNow !== undefined) advanceFishing(state, state.now, realNow, out);
  if (personalMoments) recordPlayerActivity(state, out.events);
  for (const p of present(state)) updateNeedPressure(state, p, state.now, out);
  recordEncounters(state, out.events, state.now);
  // Whoever saw a fight decides what to do about it.
  if (realNow !== undefined) out.merge(bystanders(state, out.events, state.now, realNow, out));
  // And whoever's losing it.
  if (realNow !== undefined) out.merge(battleSwings(state, out.events, state.now, realNow, out));
  if (realNow !== undefined) battleSigns(state, out, state.now);
  out.merge(kinEvents(state, out.events, state.now));
  out.merge(battleNews(state, out.events, state.now));
  observeTerritory(state, state.now, out);
  noticeAnimals(state, state.now);
  for (const event of out.events) if (event.type === "death" && event.target) {
    retargetAfterDeath(state, event.target, event.at, out);
    const actor = event.actor ? state.get(event.actor) : undefined;
    const corpse = typeof event.data?.corpse === "string" ? state.get(event.data.corpse) : undefined;
    if (actor?.player && !actor.attrs?.afar && corpse && actor.loc.area === state.area.id) offerLoot(state, actor, lootItems(state, corpse), out, `From ${corpse.name}`);
  }
  recordMarks(state, out.events, out);
  for (const ev of out.events) {
    const p = ev.type === "knockout" ? state.get(ev.target) : undefined;
    const by = state.get(ev.actor);
    if (p?.player) {
      jot(p, { at: ev.at, kind: "self", text: by && by !== p ? `Knocked out by ${!canSee(state, p, by, state.now) ? "somebody you never saw" : by.player ? by.name : commonName(by)}` : "Knocked out", area: state.area.id });
      state.touch(p);
    }
  }
  for (const ev of out.events) {
    if ((ev.type === "death" || ev.type === "starve") && ev.data?.spawnedBy) {
      onWildlifeKilled(state, ev.data.spawnedBy as string);
    }
    for (const p of state.onlinePlayers()) {
      if (ev.type === "death" && ev.target) forgetPromises(state, p, ev.target);
      const lines = questProgress(state.quests, p, ev, state.area.id);
      if (lines.length) {
        state.touch(p);
        out.to(p.id, lines.join("\n"));
      }
    }
    if (plotsCareAbout(PLOTS, ev)) out.host.push({ type: "plot", event: ev });
  }
  for (const p of present(state)) {
    rememberRecent(state, p);
    const restored = reconcileQuestProgress(state.quests, p, state.area.id, state.worldFlags, state.now);
    if (restored.length) { state.touch(p); out.to(p.id, restored.join("\n")); }
  }
  out.merge(pauseForTrouble(state, state.now));
  escorts(state, out, state.now);
  noteSneakEnds(state, out);
  seeOff(state, out);
  if (realNow !== undefined) reactToEncounters(state, state.now, realNow, out);
  if (personalMoments && realNow !== undefined) for (const p of present(state)) considerPersonalMoment(state, p, state.now, realNow, out);
  const heard = overhear(state, out);
  const travelling = state.onlinePlayers().filter(p => onJourney(state, p)).map(p => p.id);
  for (const message of heard.messages) if (message.to === "room") message.except = [...new Set([...(message.except ?? []), ...travelling])];
  return heard;
}

/** First load of an area: place its fixtures and initial spawns. Safe to call every load. */
export function initArea(state: AreaState, now: number): void {
  if (state.initialized) { establishPost(state, now); return; }
  for (const t of state.area.fixtures ?? []) state.spawn(t, { area: state.area.id }, now);
  prepareJourneyStop(state);
  state.initialized = true;
  advance(state, now);
  establishPost(state, now);
}

export function newPlayer(state: AreaState, name: string, now: number, account = plainName(name)): Entity {
  const cfg = state.config;
  const end = 12;
  const hp = cfg.health.baseHp + (end - 10) * cfg.health.hpPerEnd;
  const p = state.add({
    id: `p:${account}`,
    kind: "player",
    name,
    keywords: [...new Set([name.toLowerCase(), plainName(name)])],
    desc: `${name}, a survivor with a road-worn look.`,
    loc: { area: state.area.id },
    updatedAt: now,
    stats: { hp, maxHp: hp, str: 12, agi: 12, end, wits: 12 },
    needs: { hunger: 10, thirst: 10, energy: 100 },
    conditions: {},
    equipment: {},
    player: { online: false, pvp: false, xp: 0, xpCurve: XP_CURVE, home: state.area.id },
    attrs: {},
  });
  // A generous starting kit.
  state.give(p, "canned_food", now);
  state.give(p, "water_bottle", now, 2);
  state.give(p, "bandage", now);
  state.give(p, "led_flashlight", now);
  for (const [id, n] of Object.entries(state.config.money.start)) {
    const c = CURRENCIES[id];
    if (c && n > 0) state.give(p, c.template, now, n);
  }
  const knife = state.give(p, "knife", now);
  p.equipment = { weapon: knife.id };
  return p;
}

export function login(state: AreaState, playerId: string, now: number, realNow: number = now): Outcome {
  const out = new Out();
  state.now = now;
  const p = state.get(playerId);
  if (!p?.player) return out;
  p.player.online = true;
  markVisited(state, p);
  // Settle the time away (gentle rest), then the normal clock runs again.
  advanceTrips(state, realNow);
  if (state.config.needs.pauseWhileOffline && !tripOf(state, p)) advanceAway(state, p, now);
  p.updatedAt = now;
  pauseNeedPressure(state, p, now);
  p.player.activeAt = now;
  delete p.player.quietAt;
  state.touch(p);
  out.merge(catchUp(state, now));
  foundAtLogin(state, p, now, out);
  out.merge(reckon(state, p, now));
  out.room(`${p.name} appears, shaking off the dust of the road.`, p.id);
  out.to(p.id, describeRoom(state, p, now));
  noticeUrination(state, p, now, out);
  updateNeedPressure(state, p, now, out);
  const rested = awaySummary(state, p);
  if (rested) out.to(p.id, rested);
  notePvp(state, p, out);
  out.merge(welcome(state, p.id, now, realNow));
  out.event({ type: "login", at: now, actor: p.id, text: `${p.name} connected` });
  const restored = reconcileQuestProgress(state.quests, p, state.area.id, state.worldFlags, state.now);
  if (restored.length) out.to(p.id, restored.join("\n"));
  out.merge(settleRuns(state, p, now));
  advanceFishing(state, now, realNow, out);
  return out;
}

export function logout(state: AreaState, playerId: string, now: number, realNow = now): Outcome {
  const out = new Out();
  const p = state.get(playerId);
  if (!p?.player) return out;
  // Settle needs up to now, then freeze them.
  advanceTrips(state, realNow);
  out.merge(catchUp(state, now));
  cancelCompression(state, p, undefined, now);
  p.player.online = false;
  pauseNeedPressure(state, p, now);
  if (sneaking(p)) stopSneaking(state, p);
  if (staysPut(tripOf(state, p))) endTrip(state, p);
  pauseAuto(state, p);
  const travelling = !!tripOf(state, p);
  if (!travelling) p.player.away = { at: now, hp: p.stats?.hp ?? 0, energy: p.needs?.energy ?? 100 };
  state.touch(p);
  out.room(travelling ? `${p.name} continues along the road.` : `${p.name} beds down somewhere out of sight.`, p.id);
  out.event({ type: "logout", at: now, actor: p.id, text: `${p.name} disconnected` });
  return out;
}

/** Run one line of input from a player. */
export function handle(state: AreaState, playerId: string, line: string, ctx: Ctx): Outcome {
  advanceTrips(state, ctx.realNow);
  const out = catchUp(state, ctx.now);
  advanceFishing(state, ctx.now, ctx.realNow, out);
  const me = state.get(playerId);
  if (!me) return out;
  // Menu selections have the same travel rules as the command they represent.
  const menu = me.attrs?.menu as { options: string[] } | undefined;
  const effectiveLine = /^\s*\d+\.?\s*$/.test(line) ? menu?.options[parseInt(line, 10) - 1] ?? line : line;
  if (canJourneyStop(tripOf(state, me)) && !keepsWalking(effectiveLine) && !/^\s*(?:stop|cancel|journey|resume|continue journey|travel|visit|go|walk|rush|sneak|north|south|east|west|northeast|northwest|southeast|southwest|n|s|e|w|ne|nw|se|sw)\b/i.test(effectiveLine)) {
    return postprocess(state, out.to(me.id, "You are still on the route. Use 'stop' to explore or do that at a journey stop."), ctx.realNow);
  }
  // Recover missed arrivals and old saves before dialogue evaluates quest-ready choices.
  const restored = reconcileQuestProgress(state.quests, me, state.area.id, state.worldFlags, state.now);
  if (restored.length) { state.touch(me); out.to(me.id, restored.join("\n")); }
  const loads = state.onlinePlayers().map(p => ({ p, tier: burdenOf(state, p).tier }));
  const asked = !!me.attrs?.pending;
  const trip = me.attrs?.trip, aim = me.attrs?.aim, auto = autoOn(me) ? me.attrs!.auto : undefined;
  out.merge(beyond(state, me, line, runCommand(state, me, line, ctx), asked, ctx.now));
  if (aim && me.attrs?.aim === aim && !keepsAim(line)) dropAim(state, me);
  // Still the trip they were on before this (setting off always makes a new one): most things mean stopping to do them.
  if (trip && me.attrs?.trip === trip && !keepsWalking(effectiveLine)) endTrip(state, me);
  // Doing something else on the way is a reason to wait for them, unless it was a new place to go.
  if (auto && me.attrs?.auto === auto && !keepsWalking(effectiveLine)) out.merge(pauseAuto(state, me, ""));
  for (const { p, tier } of loads) {
    const after = burdenOf(state, p).tier;
    if (after !== tier) out.to(p.id, after ? burdenNote(state, p) : "Your load is comfortable again. You can move and attack at your normal speed.");
  }
  if (!state.initialized) initArea(state, ctx.now); // after an admin @reset
  return postprocess(state, out, ctx.realNow);
}

/** The game master has answered: carry out what it decided, with the actor's own commands to hand. */
export function gmTurn(state: AreaState, me: Entity, request: string, effects: GmEffect[], ctx: Ctx, quiet = false): GmApplied {
  const run = (line: string) => runCommand(state, me, line, { now: ctx.now, realNow: ctx.realNow });
  const r = applyGmEffects(state, me, request, effects, ctx.now, { quiet, run });
  if (!quiet) recordPlayerActivity(state, r.out.events);
  r.out = postprocess(state, r.out, ctx.realNow, false);
  return r;
}

/** A move queued during recovery comes due. Dropped quietly if the fight has moved on without it. */
export function runNext(state: AreaState, next: { player: string; line: string; target?: string }, ctx: Ctx): Outcome {
  const me = state.get(next.player);
  const target = next.target === undefined ? undefined : state.get(next.target);
  const gone = next.target !== undefined && (!target || !isAlive(target) || target.loc.area !== state.area.id);
  if (!me?.player?.online || !isAlive(me) || !isAwake(me, ctx.now) || gone) return new Out();
  return handle(state, next.player, next.line, ctx);
}

/** A player who set off a moment ago gets where they were going (trips.ts). */
export function endOfTrip(state: AreaState, playerId: string, ctx: Ctx): Outcome {
  advanceTrips(state, ctx.realNow);
  const out = catchUp(state, ctx.now);
  const me = state.get(playerId);
  if (!me?.player) return out;
  return postprocess(state, out.merge(finishTrip(state, me, ctx.now, ctx.realNow)), ctx.realNow);
}

/** The next thing somebody travelling by itself does (auto-travel.ts), and when to ask again. */
export function autoTurn(state: AreaState, playerId: string, ctx: Ctx): { out: Outcome; again?: number } {
  advanceTrips(state, ctx.realNow);
  const before = catchUp(state, ctx.now), me = state.get(playerId);
  if (!me?.player) return { out: before };
  const { out, again } = autoStep(state, me, ctx.now, (line) => runCommand(state, me, line, { ...ctx, trips: "start" }));
  return { out: postprocess(state, before.merge(out), ctx.realNow), again };
}

/** Periodic tick while players are present: simulation plus NPC turns. */
/**
 * A player has just come into the room (logged in, or arrived from next door): people who know
 * them react, somewhere high shows itself off, and an area left empty a long time may get a game master scene.
 */
export function welcome(state: AreaState, id: string, now: number, realNow: number = now): Outcome {
  const out = new Out();
  const p = state.get(id);
  if (!p?.player) return out;
  const woke = wokeTo(state, p);
  if (woke) out.to(p.id, woke);
  if (onJourney(state, p) || isDown(p, now)) return out;
  recordAmbientActivity(state, p, realNow);
  for (const o of state.onlinePlayers()) if (o.id !== p.id) {
    if (jot(p, { at: now, kind: "person", text: o.name, player: o.name, area: state.area.id, ref: o.id })) state.touch(p);
    if (jot(o, { at: now, kind: "person", text: p.name, player: p.name, area: state.area.id, ref: p.id })) state.touch(o);
  }
  sellOn(state, now);
  out.merge(firstView(state, p, now));
  out.merge(kinApproach(state, p, now));
  out.merge(greetArrival(state, p, now));
  const cfg = state.config.gm;
  const last = state.lastOccupiedAt;
  const alone = !state.onlinePlayers().some((o) => o.id !== p.id);
  if (cfg.enabled && cfg.beatChance > 0 && last !== undefined && alone && now - last >= cfg.beatEmptyHours * HOUR && state.rng.next() < cfg.beatChance) {
    const hours = Math.round((now - last) / HOUR);
    out.host.push({ type: "gm", player: p.name, text: `(world moment) ${p.name} arrives at ${state.area.name}, empty of people for ${hours} hours. Set a small scene: what changed, who or what is here, or a hint of something to do.`, beat: true });
  }
  state.lastOccupiedAt = now;
  return overhear(state, out);
}

export function tick(state: AreaState, now: number, realNow: number = now): Outcome {
  advanceTrips(state, realNow);
  const out = catchUp(state, now);
  advanceLightning(state, now, out);
  out.merge(presenceTurns(state, now, realNow));
  observeTerritory(state, now, out);
  noticeAnimals(state, now);
  out.merge(exchangeReports(state, now, realNow));
  out.merge(radioEncounters(state, now));
  if (state.onlinePlayers().length) state.lastOccupiedAt = now;
  out.merge(onTheWay(state, now, realNow));
  advanceFishing(state, now, realNow, out);
  if (!state.onlinePlayers().length) return postprocess(state, out);
  // People who are owed something speak up when it's due.
  for (const npc of state.here()) {
    if (!npc.npc?.mind?.deals?.length) continue;
    for (const p of state.onlinePlayers()) if (isAwake(p, now) && !onJourney(state, p)) out.merge(followUp(state, npc, p, now));
  }
  out.merge(wayVisitors(state, now)).merge(kinWaits(state, now)).merge(moveOn(state, now)).merge(runBattle(state, now));
  out.merge(stopsRunOut(state, now));
  out.merge(thiefTurns(state, now));
  out.merge(noticeLosses(state, now));
  out.merge(finishSearches(state, now, realNow));
  // With someone downed here, hostiles that have nobody awake to fight tend to wander off.
  const downed = state.onlinePlayers().some((p) => !isAwake(p, now) && isAlive(p));
  if (downed) {
    const awakeTargets = new Set(state.onlinePlayers().filter((p) => isAwake(p, now)).map((p) => p.id));
    for (const npc of state.here()) {
      if (npc.kind !== "npc" || npc.npc?.temper !== "aggressive" || !isAwake(npc, now) || npc.conditions?.bound || npc.npc.owner) continue;
      if (awakeTargets.has(npc.attrs?.target as string)) continue;
      if (state.rng.next() >= state.config.knockout.hostilesLeaveChance) continue;
      out.room(`${capitalize(npc.name)} loses interest and slinks away.`);
      out.event({ type: "despawn", at: now, target: npc.id, text: `${npc.name} wandered off` });
      state.remove(npc.id);
    }
  }
  rescues(state, now, out);
  for (const npc of state.here().filter((e) => e.kind === "npc" && isAlive(e))) {
    if (!state.entities.has(npc.id) || npc.loc.area !== state.area.id) continue;
    if (out.transfers.some(t => t.entity === npc.id) || chasing(npc)) continue;
    const caught = heldTurn(state, npc, now, realNow);
    if (caught) { out.merge(caught); continue; }
    const animalTurn = wildlifeTurn(state, npc, now, realNow);
    if (animalTurn) { out.merge(animalTurn); continue; }
    const thought = think(state, npc, now, realNow);
    out.merge(thought);
    if (thought.transfers.some((t) => t.entity === npc.id)) continue;
    if (!state.entities.has(npc.id)) continue;
    out.merge(npcTurn(state, npc, now, realNow));
  }
  out.merge(settleDown(state, now));
  // Filter departure-room messages before a stop clears its travellers' trip records.
  const processed = postprocess(state, out, realNow);
  return processed.merge(journeyTurns(state, realNow));
}

/** After the host places a transferred entity in this area. */
export function arrive(state: AreaState, id: string, now: number, fromDir?: Direction, how?: "dragged" | "thrown" | "fallen" | "ridden" | "rescued", by?: string): Outcome {
  const out = catchUp(state, now);
  markVisited(state, state.get(id));
  nearer(state, state.get(id));
  const who = state.get(id);
  // Out cold, somebody else's doing: nobody stops them, hunts them or hands them the news.
  if (who?.player && (how === "rescued" || (how === "dragged" && isDown(who, now)))) {
    endTrip(state, who);
    delete who.player.lootOffer;
    if (who.attrs?.perch) delete who.attrs.perch;
    out.merge(how === "rescued" ? broughtIn(state, who, now) : arriveRaw(state, id, now, fromDir, how, by).merge(draggedIn(state, who, by, now)));
    if (shiftOf(who) && shiftOf(who)!.area !== state.area.id) out.merge(settle(state, who, now));
    return postprocess(state, out);
  }
  if (who?.player) out.merge(reckon(state, who, now)).merge(manhunt(state, who, now)).merge(kinHunt(state, who, now)).merge(scoreArrives(state, who, now));
  const battle = who?.player ? stumble(state, who, now) : undefined;
  if (who?.player?.lootOffer) delete who.player.lootOffer; // finds you walked away from are just things on the ground
  endTrip(state, who);
  if (who?.attrs?.perch) delete who.attrs.perch;
  if (who?.kind === "npc") { onArrive(state, who); recordWildlifeSign(state, who, now, "arriving", fromDir); }
  out.merge(arriveRaw(state, id, now, fromDir, how, by));
  if (battle) out.merge(battle);
  if (who?.kind === "npc") out.merge(chaseArrives(state, who, now));
  if (who?.player) out.merge(settleRuns(state, who, now)).merge(checkRuns(state, who, now));
  // Walked out on a shift: what they'd done still counts.
  if (who?.player && shiftOf(who) && shiftOf(who)!.area !== state.area.id) out.merge(settle(state, who, now));
  return postprocess(state, out);
}

/** A shot comes in from another place. What's said and done here, and what the shooter gets back. */
export function shotAt(state: AreaState, shot: Shot, ctx: Ctx): { out: Outcome; landed: Landed } {
  const before = catchUp(state, ctx.now);
  const { out, landed } = takeShot(state, shot, ctx.now, ctx.realNow, (o) => postprocess(state, o, ctx.realNow));
  return { out: before.merge(out), landed };
}

/** What became of a shot somebody here took into another place, or of each place it was tried in. */
export function shotBack(state: AreaState, request: LongshotRequest, tried: Landed[], ctx: Ctx): Outcome {
  const me = state.get(request.player), last = tried.at(-1);
  if (!me?.player || !last) return new Out();
  if (last.miss) return noneThere(state, me, request.areas, tried);
  const { id, shot } = request.areas[tried.length - 1]!;
  return postprocess(state, shotLanded(state, me, id, shot, last, ctx.now, ctx.realNow), ctx.realNow);
}

export { describeRoom, advance };
