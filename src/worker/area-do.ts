import { rebalanceItemWeight } from "../engine/item-weights";
import { rebalanceBeverage, repairWaterName } from "../engine/beverage-balance";
import { QUALITY } from "../engine/quality";
import { ensurePersonalSupplies } from "../engine/npc-pockets";
import { withLocalOpportunities } from "../engine/local-opportunities";
import { deployGroup, type Deployment } from "../engine/territory-groups";
import { observeTerritory, reportsOf, serviceRank, unitOf } from "../engine/territory";
import { ensureBackstory } from "../engine/dialog";
import { ensureNpcIdentity } from "../engine/npc-identities";
// One Durable Object per area. It keeps the area's entities and event log in
// SQLite, holds the WebSockets of players standing here (hibernation-friendly),
// runs the engine on each command, and talks to neighbouring areas and the
// World object for anything that crosses area lines.

import { lookoutReport } from "../engine/vantage";
import { nextChase, sighted, sightedText, type Landed, type Shot, type Sighted } from "../engine/longshot";
import { applyCharacterNames, nameDirectory, plainName, updateEntityNames, updateNameFlags, type CharacterIdentity } from "../engine/character-names";
import { DurableObject } from "cloudflare:workers";
import { OpenMeteoWeather, proceduralHistory, proceduralWeather } from "../data/weather";
import { groundFrom, PRETEND, pretendSky, skyFlag, takeSky, type SkyHour } from "../engine/ground";
import { advance, arrive, endOfTrip, gmTurn, handle, initArea, login, logout, newPlayer, runNext, shotAt, shotBack, tick, welcome } from "../engine/engine";
import { campfireHere, smokeFrom, startAreaFire } from "../engine/fire";
import { commandWords, completionWords, exitsView, journeyWait, tradeView, pickerTargets, verbTargets, visitFriend } from "../engine/commands";
import { mapView, travelView, placeCard, type World } from "../world/map";
import { gazetteer } from "../world/known-as";
import { headingHint, headingOf, setWorldLookup } from "../engine/bookmarks";
import { guideHint, takeGuide } from "../engine/guide";
import { setGazetteer, toldFromAfar } from "../engine/hearsay";
import { personal } from "../engine/naming";
import { NullGameMaster, gmContext, type GameMaster } from "../engine/gm";
import { creditStory, dressed, regretStory } from "../engine/story";
import { gmCost } from "../engine/gm-prompt";
import { ClaudeGameMaster } from "./gm-claude";
import { t } from "../engine/markup";
import { isLongTrip, ownTrip, tripOf, onJourney } from "../engine/trips";
import { restOf, discoveredJourney, journeySceneDescription } from "../engine/journeys";
import { AreaState, Out, isAwake, minutesUntilWake } from "../engine/state";
import type { AreaDef, Direction, Entity, GameEvent, Outcome, RadioTransmission } from "../engine/types";
import { RADIO_BANDS, radioCommand, radiosHeld, receiveRadio } from "../engine/radio";
import { npcRadioReceivers, prepareRadioOperators } from "../engine/radio-encounters";
import type { RadioScan } from "../engine/radio-signals";
import { friendOverview, friendRadioProbe, friendRadioReception, type FriendOverviewResult } from "../engine/friend-overview";
import { heardFromAfar, seenFromAfar } from "../engine/affordances";
import { hearNoise } from "../engine/noise";
import { areaDistanceKm } from "../engine/environment";
import { ZONES, allAreas, buildsVersion, getArea, loadBuilds, neighbourNames } from "../world/world";
import { isBuildCommand, parseBuild } from "../world/build-commands";
import type { BuildOp } from "../world/builder";
import { PLACE_KINDS, placeOf } from "../world/atlas";
import { setPlaceInfo } from "../engine/bases";
import { asItIs, isGone, setBuildings } from "../engine/ruins";
import { allBuildings, buildingOf, buildingsBeside } from "../world/burnable";

// Routes to bookmarks need the whole map; bases need to know how big their place may grow.
setWorldLookup(getArea);
setGazetteer(() => gazetteer(getArea, ZONES), buildsVersion);
setBuildings(buildingOf, buildingsBeside, allBuildings);
setPlaceInfo((room) => {
  const place = placeOf(room);
  return place ? { rooms: place.rooms.length, maxRooms: PLACE_KINDS[place.kind].maxRooms, label: PLACE_KINDS[place.kind].label } : undefined;
});
import { validateWorld } from "../world/validate";
import { areaStub, gameNow, isAdmin, setup, worldStub, type Env, type ServerMsg } from "./shared";
import { TEMPLATES } from "../engine/content";
import { reloading } from "../engine/tactics";
import { strikeView } from "../engine/ways";
import { levelFor, readyIn } from "../engine/combat";
import { actionView } from "../engine/actions";
import { panelView } from "../engine/ui";
import { jot } from "../engine/journal";
import { fullJournal, jobsView } from "../engine/journal-view";
import type { FriendsNews } from "../engine/friends";

const BUILDS_REFRESH_MS = 30_000;
const EVENT_KEEP = 500;
/** Event types the game master is reminded of long after (SQL list). */
const MEMORABLE = "'gm', 'bind', 'free', 'death', 'starve', 'deal', 'fire'";
/** Keep the last 200 game master calls per area for review. */
const GM_LOG_TRIM = "DELETE FROM gm_log WHERE seq <= (SELECT MAX(seq) FROM gm_log) - 200";
const WEATHER_REFRESH_MS = 30 * 60_000;
const FLAGS_REFRESH_MS = 10 * 60_000;
const TRANSIT_GRACE_MS = 30_000;

let weatherSource: OpenMeteoWeather | undefined;

interface Attachment {
  name: string;
  token?: string;
}

export class AreaDO extends DurableObject<Env> {
  private sql: SqlStorage;
  private state?: AreaState;
  private weatherAt = 0;
  private flagsAt = 0;
  private characterNames: CharacterIdentity[] = [];
  private characterNamesRevision = -1;
  private gm: GameMaster = new NullGameMaster();
  private claude?: ClaudeGameMaster;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS entities (id TEXT PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS events (seq INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, type TEXT, actor TEXT, target TEXT, text TEXT, data TEXT);
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
      CREATE TABLE IF NOT EXISTS gm_log (seq INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, player TEXT, request TEXT, response TEXT, applied TEXT, usd REAL);
    `);
  }

  // ---------- Loading and saving ----------

  private async load(areaId?: string, temporary?: AreaDef): Promise<AreaState> {
    if (this.state) { await this.syncCharacterNames(); return this.state; }
    const cfg = setup(this.env);
    const stored = this.sql.exec<{ value: string }>("SELECT value FROM meta WHERE key = 'area'").toArray()[0]?.value;
    const id = stored ?? areaId;
    await this.syncBuilds(true);
    const savedStop = this.sql.exec<{ value: string }>("SELECT value FROM meta WHERE key = 'journeyDef'").toArray()[0]?.value;
    const stopDef = savedStop ? JSON.parse(savedStop) as AreaDef : temporary;
    const def = id ? getArea(id) ?? (id.startsWith("journey:") && stopDef?.id === id && stopDef.journeyStop ? stopDef : undefined) : undefined;
    if (!def) throw new Error(`Unknown area ${id}`);
    if (!stored) this.sql.exec("INSERT INTO meta VALUES ('area', ?)", def.id);
    if (def.journeyStop && !savedStop) this.sql.exec("INSERT INTO meta VALUES ('journeyDef', ?)", JSON.stringify(def));
    const s = new AreaState(def, cfg);
    s.sharedJourneyStops = true;
    s.partyBook = undefined; // parties live in the World object
    s.zones = ZONES;
    s.neighbourNames = neighbourNames(def);
    s.neighbourSafe = Object.fromEntries(def.exits.map((x) => [x.to, !!getArea(x.to)?.safe]));
    for (const r of this.sql.exec<{ data: string }>("SELECT data FROM entities")) {
      const e = JSON.parse(r.data) as Entity;
      s.entities.set(e.id, e);
      if (rebalanceItemWeight(e)) s.touch(e);
      if (rebalanceBeverage(e, QUALITY[e.quality?.tier ?? "common"].scale)) s.touch(e);
      if (repairWaterName(e)) s.touch(e);
      if (ensureBackstory(e)) s.touch(e);
      if (ensureNpcIdentity(e, e.template ? TEMPLATES[e.template] : undefined)) s.touch(e);
    }
    const meta = this.sql.exec<{ value: string }>("SELECT value FROM meta WHERE key = 'state'").toArray()[0]?.value;
    s.loadMeta(meta ? JSON.parse(meta) : undefined);
    for (const npc of [...s.entities.values()]) ensurePersonalSupplies(s, npc, gameNow(cfg));
    this.state = s;
    await this.refresh(true);
    await this.syncCharacterNames();
    initArea(s, gameNow(cfg));
    this.save();
    return s;
  }

  private async syncCharacterNames(): Promise<void> {
    const names = await worldStub(this.env).characterNames();
    // Concurrent RPC responses may arrive out of order after another rename.
    if (names.revision < this.characterNamesRevision) return;
    this.characterNamesRevision = names.revision;
    this.characterNames = names.identities;
    if (applyCharacterNames(this.state!, this.characterNames)) this.save();
  }

  /** The world's additions (places and rooms built while the game runs), by version. */
  private buildsAt = 0;
  private async syncBuilds(force = false): Promise<void> {
    const now = Date.now();
    if (!force && now - this.buildsAt < BUILDS_REFRESH_MS) return;
    this.buildsAt = now;
    try {
      const r = await worldStub(this.env).builds(buildsVersion());
      if (r.records && loadBuilds(r.records, r.version) && this.state) this.reloadDef();
    } catch (err) {
      console.warn("world builds unavailable", err);
    }
  }

  /** This room's definition changed (a new way out was built): pick it up. */
  private reloadDef(): void {
    const s = this.state!;
    const def = getArea(s.area.id);
    if (!def) return;
    s.area = this.asNow(def);
    s.neighbourNames = this.neighbours();
    s.neighbourSafe = Object.fromEntries(def.exits.map((x) => [x.to, !!getArea(x.to)?.safe]));
  }

  /** A room as world plots and fires have left it. */
  private asNow(def: AreaDef): AreaDef {
    const s = this.state!;
    return withLocalOpportunities(s, dressed(asItIs(def, s.worldFlags, gameNow(s.config)), s.worldFlags));
  }

  private neighbours(): Record<string, string> {
    const s = this.state!;
    return Object.fromEntries([...s.area.exits, ...(s.area.water ?? [])].flatMap((x) => { const n = getArea(x.to); return n ? [[x.to, asItIs(n, s.worldFlags, gameNow(s.config)).name]] : []; }));
  }

  /** Another area built something that touches this room: reload now. */
  async reloadWorld(areaId: string): Promise<void> {
    await this.load(areaId);
    await this.syncBuilds(true);
  }

  /** Weather and world flags, refreshed now and then. */
  private async refresh(force = false): Promise<void> {
    const s = this.state!;
    const now = Date.now();
    await this.syncBuilds(force);
    if (force || now - this.flagsAt > FLAGS_REFRESH_MS) {
      this.flagsAt = now;
      try {
        this.setFlags(await worldStub(this.env).flags(s.area.id));
      } catch (err) {
        console.warn("world flags unavailable", err);
      }
    }
    if (force || now - this.weatherAt > WEATHER_REFRESH_MS) {
      this.weatherAt = now;
      await this.newWeather(now);
    }
  }

  /** The sky as it is now, and what the last two weeks of it have left on the ground (src/engine/ground.ts). */
  private async newWeather(now: number): Promise<void> {
    const s = this.state!;
    let report: AreaState["weather"], hours: SkyHour[] | undefined;
    const pretend = pretendSky(s.worldFlags, s.area.region);
    if (pretend) {
      report = PRETEND[pretend.kind].report;
      hours = [...proceduralHistory(s.area.region, now), ...Array<SkyHour>(pretend.hours).fill(PRETEND[pretend.kind].hour)];
    } else if (this.env.WEATHER === "open-meteo" && s.area.coords) {
      weatherSource ??= new OpenMeteoWeather({ fetch: (u, i) => fetch(u, i) });
      ({ report, hours } = await weatherSource.sky(s.area.region, s.area.coords, now));
    } else {
      report = proceduralWeather(s.area.region, now);
      hours = proceduralHistory(s.area.region, now);
    }
    const hour = 3_600_000;
    s.rainHistory = hours?.length ? {
      start: gameNow(s.config, (Math.floor(now / hour) - hours.length + 1) * hour),
      step: hour * s.config.time.scale,
      wet: hours.map(h => h.mm > 0 && !h.snow && h.tempC > 0),
    } : undefined;
    const news = takeSky(s, report, hours && groundFrom(hours, s.config.ground));
    const socks = this.sockets();
    for (const m of news.messages) for (const p of s.onlinePlayers().filter(p => !onJourney(s, p))) for (const ws of socks.get(p.id) ?? []) this.send(ws, { type: "out", text: m.text });
  }

  /** New world flags: a world plot may have changed what's here (src/engine/story.ts). */
  private setFlags(flags: AreaState["worldFlags"]): void {
    updateNameFlags(flags, nameDirectory(this.characterNames));
    const s = this.state!;
    const sky = skyFlag(s.area.region);
    if (s.worldFlags[sky] !== flags[sky]) this.weatherAt = 0;
    s.worldFlags = flags;
    const def = getArea(s.area.id);
    if (!def) return;
    s.area = this.asNow(def);
    s.neighbourNames = this.neighbours();
  }

  private save(events: GameEvent[] = []): void {
    const s = this.state!;
    this.ctx.storage.transactionSync(() => {
      for (const id of s.dirty) {
        const e = s.entities.get(id);
        if (e) this.sql.exec("INSERT INTO entities VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data", id, JSON.stringify(e));
      }
      for (const id of s.removed) this.sql.exec("DELETE FROM entities WHERE id = ?", id);
      this.sql.exec("INSERT INTO meta VALUES ('state', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(s.meta()));
      for (const ev of events) {
        this.sql.exec(
          "INSERT INTO events (at, type, actor, target, text, data) VALUES (?, ?, ?, ?, ?, ?)",
          ev.at, ev.type, ev.actor ?? null, ev.target ?? null, ev.text, ev.data ? JSON.stringify(ev.data) : null,
        );
      }
      if (events.length) {
        // What people did here is kept far longer than who wandered through.
        this.sql.exec(`DELETE FROM events WHERE seq <= (SELECT MAX(seq) FROM events) - ? AND type NOT IN (${MEMORABLE})`, EVENT_KEEP);
        this.sql.exec("DELETE FROM events WHERE seq <= (SELECT MAX(seq) FROM events) - ?", EVENT_KEEP * 10);
      }
    });
    s.dirty.clear();
    s.removed.clear();
  }

  private recentEvents(n = 20): GameEvent[] {
    return this.sql.exec<{ at: number; type: string; actor: string | null; target: string | null; text: string }>(
      "SELECT at, type, actor, target, text FROM events WHERE type NOT IN ('goal', 'mood', 'login', 'logout') ORDER BY seq DESC LIMIT ?", n,
    ).toArray().reverse().map((r) => ({ at: r.at, type: r.type as GameEvent["type"], actor: r.actor ?? undefined, target: r.target ?? undefined, text: r.text }));
  }

  /** Older things that mattered here and have scrolled out of the recent events, oldest first. */
  private history(n = 8): GameEvent[] {
    const from = this.recentEvents()[0]?.at ?? Infinity;
    return this.sql.exec<{ at: number; type: string; text: string }>(
      `SELECT at, type, text FROM events WHERE type IN (${MEMORABLE}) AND at < ? ORDER BY seq DESC LIMIT ?`, Number.isFinite(from) ? from : 0, n,
    ).toArray().reverse().map((r) => ({ at: r.at, type: r.type as GameEvent["type"], text: r.text }));
  }

  // ---------- Sockets ----------

  disconnectAccount(name: string): void {
    for (const ws of this.sockets().get(`p:${name}`) ?? []) ws.close(4003, "Password changed. Please sign in again.");
  }

  private sockets(): Map<string, WebSocket[]> {
    const map = new Map<string, WebSocket[]>();
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() as Attachment | null;
      if (!a) continue;
      const id = `p:${a.name}`;
      map.set(id, [...(map.get(id) ?? []), ws]);
    }
    return map;
  }

  private send(ws: WebSocket, msg: ServerMsg): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Socket already closed.
    }
  }

  private sendStatus(playerId: string): void {
    const s = this.state!;
    const p = s.get(playerId);
    if (!p?.stats || !p.needs || !p.player) return;
    const msg: ServerMsg = {
      type: "status", name: p.name, hp: Math.round(p.stats.hp), maxHp: p.stats.maxHp, hunger: Math.round(p.needs.hunger),
      thirst: Math.round(p.needs.thirst), energy: Math.round(p.needs.energy ?? 100), area: s.area.name,
      zone: ZONES.find((z) => z.id === s.area.zone)?.name ?? "", level: levelFor(s, p.player.xp),
      downMinutes: minutesUntilWake(s, p, gameNow(s.config)),
      actions: actionView(s, p, gameNow(s.config)), exits: exitsView(s, p), longJourney: isLongTrip(tripOf(s, p)), travel: travelView(this.worldNow(), s, p, Date.now()), journeyStop: !!s.area.journeyStop,
      ...(() => {
        const r = readyIn(s, p, Date.now(), gameNow(s.config));
        return { readyInMs: r.ms, readyTotalMs: r.total, readyWhy: r.why === "recovering" && reloading(p) ? "reloading" : r.why, journeyMs: journeyWait(s, p, Date.now()), words: completionWords(s, p), ...this.newTargets(p), strike: strikeView(s, p, Date.now()), panel: panelView(s, p, gameNow(s.config), Date.now()), trade: tradeView(s, p, gameNow(s.config), Date.now()) };
      })(),
    };
    for (const ws of this.sockets().get(playerId) ?? []) this.send(ws, msg);
    this.sendJobs(p);
  }

  /** What each player was last offered to pick from. A stall's list alone can be 30 KB, and most of what happens changes none of it. */
  private targetsSent = new Map<string, string>();

  private newTargets(p: Entity): { targets?: ReturnType<typeof pickerTargets> } {
    const targets = pickerTargets(this.state!, p, gameNow(this.state!.config)), text = JSON.stringify(targets);
    if (this.targetsSent.get(p.id) === text) return {};
    this.targetsSent.set(p.id, text);
    return { targets };
  }

  /** What each player was last told of their jobs, so it's only sent when it changes. In memory: a repeat does no harm. */
  private jobsSent = new Map<string, string>();

  private sendJobs(p: Entity): void {
    const s = this.state!;
    const msg: ServerMsg = { type: "jobs", ...jobsView(s, p, gameNow(s.config)) };
    const text = JSON.stringify(msg);
    if (this.jobsSent.get(p.id) === text) return;
    this.jobsSent.set(p.id, text);
    for (const ws of this.sockets().get(p.id) ?? []) this.send(ws, msg);
  }

  /** Their journal, or how the world's stories stand round here: sent when the panel asks. */
  private async sendPages(ws: WebSocket, playerId: string, what: "journal" | "stories"): Promise<void> {
    const s = this.state!, p = s.get(playerId);
    if (!p) return;
    if (what === "journal") this.send(ws, { type: "journal", view: fullJournal(s, p) });
    else this.send(ws, { type: "stories", stories: await worldStub(this.env).stories(s.area.id, p.name) });
  }

  /** The world as fires have left it, for drawing maps from. */
  private worldNow(): World {
    const s = this.state!, now = gameNow(s.config);
    return { now, zones: ZONES, all: allAreas, get: (id) => { const a = getArea(id); return a && !isGone(s.worldFlags, id) ? asItIs(a, s.worldFlags, now) : undefined; } };
  }

  /** Everything a player knows of this part of the world, or another. Sent on connect (every move reconnects). */
  private sendMap(playerId: string, region?: string): void {
    const s = this.state!;
    const p = s.get(playerId);
    if (!p) return;
    const view = mapView(this.worldNow(), p, restOf(p)?.trip.area ?? s.area.journeyStop?.origin ?? s.area.id, region);
    for (const ws of this.sockets().get(playerId) ?? []) {
      this.send(ws, { type: "map", view });
      this.send(ws, { type: "hints", commands: commandWords(), verbs: verbTargets() });
    }
  }

  /** What a player knows of a place they've picked on their map. */
  private sendPlace(ws: WebSocket, playerId: string, id: string): void {
    const s = this.state!, p = s.get(playerId);
    const card = p && placeCard(this.worldNow(), p, s.area.id, id);
    if (card) this.send(ws, { type: "place", card });
  }

  /** Deliver an outcome: messages, then cross-area work, then save. */
  private async process(out: Outcome, actor?: string): Promise<void> {
    const s = this.state!;
    const socks = this.sockets();
    const touched = new Set<string>(actor ? [actor] : []);
    for (const p of s.onlinePlayers()) if (tripOf(s, p)) touched.add(p.id);
    const now = gameNow(s.config);
    for (const m of out.messages) {
      const ids = m.to === "room"
        ? s.onlinePlayers().filter(p => !onJourney(s, p)).map((p) => p.id).filter((id) => !m.except?.includes(id))
        : m.to;
      for (const id of ids) {
        const text = personal(s, id, m.text, now);
        for (const ws of socks.get(id) ?? []) this.send(ws, { type: "out", text, reply: id === actor || undefined });
        touched.add(id);
      }
    }
    this.save(out.events);

    // Moves to other areas.
    let transferFailed = false;
    const stops = new Map<string, AreaDef>();
    for (const t of out.transfers) {
      const e = s.get(t.entity);
      if (!e) continue;
      const bundle = s.extract(t.entity);
      const name = e.player ? e.id.slice(2) : undefined;
      try {
        if (t.journey?.area) {
          const proposed = t.to;
          let resolved = stops.get(proposed);
          if (!resolved) {
            resolved = t.journey.existing ? await worldStub(this.env).claimJourneyStop(proposed)
              : await worldStub(this.env).resolveJourneyStop(t.journey.area, t.journey.seed ?? proposed, t.journey.seen);
            if (!resolved) throw new Error("That roadside stop is no longer available");
            stops.set(proposed, resolved);
          }
          t.to = resolved.id; t.journey.area = resolved;
          const resting = restOf(bundle[0]!);
          if (resting) {
            resting.stop = resolved.id;
            if (resting.trip.journey) resting.trip.journey.seen = [...new Set([...(resting.trip.journey.seen ?? []), resolved.id])].slice(-12);
          }
        }
        await areaStub(this.env, t.to).receive(t.to, bundle, t.dir, t.how, t.by, t.asleep || !!e.player && !e.player.online, t.journey);
      } catch (err) {
        // Destination unavailable: put them back rather than lose them.
        console.error("transfer failed", err);
        const restored = s.receive(bundle, { resumeStay: true })!;
        const paused = restOf(restored);
        if (t.journey?.area && paused) {
          if (paused.leader === restored.id) { paused.trip.until = Date.now() + paused.remaining; restored.attrs!.trip = paused.trip; }
          delete restored.attrs!.journeyRest; s.touch(restored);
        }
        transferFailed = true;
        for (const ws of socks.get(t.entity) ?? []) this.send(ws, { type: "out", text: t.journey?.area ? "That stopping place is unavailable. Your journey continues." : "Something blocks your way. Try again in a moment." });
        continue;
      }
      if (name) {
        await worldStub(this.env).setLocation(name, t.to, !t.asleep && !!e.player?.online);
        for (const ws of socks.get(t.entity) ?? []) {
          this.send(ws, { type: "moved" });
          ws.close(4000, "moved");
        }
      }
      touched.delete(t.entity);
    }
    if (out.transfers.length) {
      this.save();
      for (const transfer of out.transfers) this.watchTrip(transfer.entity);
    }

    for (const r of out.host) await this.hostRequest(r, socks);
    if (transferFailed) {
      const correction = new Out(); observeTerritory(s, now, correction);
      await this.process(correction);
    }
    for (const id of touched) this.sendStatus(id);
    await this.schedule();
  }

  private async hostRequest(r: Outcome["host"][number], socks: Map<string, WebSocket[]>): Promise<void> {
    const s = this.state!;
    const world = worldStub(this.env);
    const reply = (name: string, text: string) => {
      const id = s.playerByName(name)?.id ?? `p:${plainName(name)}`;
      for (const ws of socks.get(id) ?? []) this.send(ws, { type: "out", text });
    };
    switch (r.type) {
      case "journey-discover": {
        let shared: { area: AreaDef; description: string } | undefined;
        try {
          const found = await world.findJourneyStop(r.origin, r.destination, r.fraction, r.seed, r.seen);
          if (found) shared = await areaStub(this.env, found.id).journeyScene(found.id);
        } catch (error) { console.warn("shared journey discovery unavailable", error); }
        const p = s.get(r.player);
        if (p) await this.process(discoveredJourney(s, p, r.seed, r.kind, Date.now(), shared?.area, shared?.description), p.id);
        break;
      }
      case "presence":
        await world.recordPresence(r.position);
        break;
      case "faction-intel":
        await world.recordFactionIntel(r.faction, r.report);
        s.worldFlags = await world.flags(s.area.id);
        break;
      case "strategy": {
        const p = s.get(r.player), now = gameNow(s.config);
        if (!p?.player?.online || p.player.serviceFaction !== r.faction || serviceRank(p, now) !== "officer" || s.territory?.controller !== r.faction) break;
        reply(p.name, await world.orderPresence(s.area.id, r.target, r.mode, reportsOf(p)[r.target] ?? null));
        break;
      }
      case "rename": {
        const player = s.get(r.player);
        if (!player?.player?.online) break;
        const before = player.name;
        const result = await world.renameCharacter(player.id, r.name);
        if (!result.ok) { reply(before, result.error ?? "Couldn't change your name. Try again."); break; }
        await this.syncCharacterNames();
        const out = new Out().to(player.id, `You are now known as ${result.name}. You can sign in with your new name or any previous name, using the same password.`)
          .room(`${before} is now known as ${result.name}.`, player.id);
        await this.process(out, player.id);
        this.sendStatus(player.id);
        break;
      }
      case "radio-scan": {
        const p = s.get(r.player), item = p && radiosHeld(s, p).find(e => e.id === r.item);
        if (!p?.player?.online || !item?.radio?.on || item.radio.charge <= 0) break;
        const band = item.radio.band;
        let result: RadioScan = { radio: item.id, band, at: r.at, signals: [] };
        try { result.signals = await world.scanRadio(s.area.id, band, item.radio.channels, s.weather, p.id); }
        catch { result.error = "Couldn't complete the channel sweep. Try scanning again."; }
        if (!radiosHeld(s, p).includes(item) || !item.radio.on || item.radio.band !== band || p.attrs?.radioScanAt !== r.at) break;
        (p.attrs ??= {}).radioScan = result; s.touch(p); this.save();
        reply(p.name, result.error ?? (result.signals.length
          ? `Recent ${RADIO_BANDS[band]} activity: ${result.signals.map(x => `channel ${x.channel} (${x.quality}, ${x.from})`).join("; ")}. Tune a channel to hear new traffic.`
          : `No receivable ${RADIO_BANDS[band]} transmissions in the last 10 minutes. Your channel is unchanged.`));
        break;
      }
      case "radio":
        await world.relayRadio(r.transmission);
        break;
      case "shout":
        await Promise.all(r.areas.map((a) => areaStub(this.env, a).hear(a, `You hear ${r.from} shout from nearby, "${r.text}"`)));
        break;
      case "tell":
        reply(r.from, await world.tell(r.from, r.to, r.text, r.places));
        break;
      case "map": {
        const p = s.onlinePlayers().find((x) => x.name === r.player);
        if (p) this.sendMap(p.id);
        break;
      }
      case "heading":
        await world.setHeading(r.player.slice(2), headingOf(s.get(r.player)) ?? null);
        break;
      case "guide":
        await this.friendsNews(r.player, await world.friendsOf(r.player.slice(2)));
        break;
      case "who":
        reply(r.player, await world.who(r.player));
        break;
      case "news":
        reply(r.player, await world.news(this.state!.area.id));
        break;
      case "down": {
        const p = s.get(r.player);
        if (!p?.player) break;
        const near = await world.partyDown(p.id.slice(2), s.area.id, s.area.journeyStop ? undefined : s.area.name);
        if (near && s.get(p.id) === p) { (p.attrs ??= {}).mateNear = true; s.touch(p); this.save(); }
        break;
      }
      case "party":
        await world.party(r.player, r.args);
        break;
      case "friend":
        this.answer(r.player, await world.friend(r.player.slice(2), r.args));
        break;
      case "friend-message": {
        let result: { ok: boolean; text: string };
        try { result = await world.messageFriend(r.player.slice(2), r.name, r.message); }
        catch { result = { ok: false, text: "Couldn't deliver your message. Your draft is kept; try again." }; }
        for (const ws of this.sockets().get(r.player) ?? []) this.send(ws, { type: "friend-message", name: r.name, mode: "message", message: r.message, ...result });
        this.answer(r.player, result.text);
        break;
      }
      case "friend-contact": {
        const p = s.get(r.player);
        if (!p?.player?.online) break;
        const probe = friendRadioProbe(s, p, gameNow(s.config), Date.now());
        let result: FriendOverviewResult;
        const sent = (ok: boolean, text: string) => {
          for (const ws of this.sockets().get(r.player) ?? []) this.send(ws, { type: "friend-message", name: r.name, mode: "radio", message: r.message!, ok, text });
        };
        try { result = await world.inspectFriend(r.player.slice(2), r.name, "tx" in probe ? probe.tx : undefined); }
        catch { result = { ok: false, error: "Couldn't reach their area. Try again in a moment." }; }
        if (result.ok && result.view.online && "error" in probe) result.view.radio = { available: false, reason: probe.error };
        for (const ws of this.sockets().get(r.player) ?? []) this.send(ws, { type: "friend-overview", name: r.name, result });
        if (!result.ok) { this.answer(r.player, result.error); if (r.message !== undefined) sent(false, result.error); break; }
        if (r.message !== undefined) {
          if (!result.view.radio.available || !("tx" in probe)) { this.answer(r.player, result.view.radio.reason); sent(false, result.view.radio.reason); break; }
          if (s.get(r.player) !== p || !p.player.online) break;
          const current = friendRadioProbe(s, p, gameNow(s.config), Date.now());
          if (JSON.stringify(current) !== JSON.stringify(probe)) { const text = "Your radio settings or condition changed. Check contact again."; this.answer(r.player, text); sent(false, text); break; }
          // This is a normal, audible broadcast. Reuse its limits, battery cost, cooldown and reveal.
          const out = radioCommand(s, p, `#${probe.item} say ${result.view.name}: ${r.message}`, gameNow(s.config), Date.now());
          const ok = out.host.some(h => h.type === "radio");
          // Charge and the local transmission are saved before distant delivery; don't invite a duplicate on relay failure.
          sent(ok, ok ? "Transmitted on the shared radio channel." : out.messages[0]?.text ?? "Unable to transmit.");
          await this.process(out, p.id);
        } else {
          const v = result.view;
          this.answer(r.player, [v.name + (v.online ? " — online" : " — offline, saved overview"), v.appearance, v.condition,
            `In hand: ${v.hands.join(", ") || "nothing"}.`, `Wearing: ${v.worn.join(", ") || "nothing"}.`,
            `Carrying: ${v.carrying.join(", ") || "nothing else"}.`, `Radio: ${v.radio.reason}`].join("\n"));
        }
        break;
      }
      case "visit": {
        const found = await world.findFriend(r.player.slice(2), r.to);
        if (!found.ok) { this.answer(r.player, found.stranger && r.miss ? r.miss : found.error); break; }
        this.setFlags(await world.flags(s.area.id)); // whose base they may be in
        const p = s.get(r.player);
        if (!p?.player || !p.player.online && !r.completedTrip) break;
        await this.process(visitFriend(s, p, found, { now: gameNow(s.config), realNow: Date.now(), trips: r.trips ?? "end", completedTrip: r.completedTrip }), p.id);
        break;
      }
      case "plot":
        this.ctx.waitUntil(world.plotEvent(r.event));
        break;
      case "fire":
        await Promise.all(r.areas.map((a) => areaStub(this.env, a).ignite(a, r.level, r.from, r.by, r.hops)));
        break;
      case "build": {
        const res = await world.build(r.op as unknown as BuildOp, r.by === "gm" ? `gm (${r.player})` : r.by);
        if (res.ok) {
          await this.syncBuilds(true);
          if (r.player) reply(r.player, `(The world grows: ${res.made}.)`);
        } else {
          console.log(`build refused: ${res.error}`);
          if (r.player && r.by !== "gm") reply(r.player, `(That couldn't be built after all: ${res.error})`);
        }
        break;
      }
      case "noise":
        await Promise.all(r.areas.map((a) => areaStub(this.env, a).noise(a, r.from, r.kind)));
        break;
      case "lookout": {
        const seen = await Promise.all(r.areas.map(async (a) => ({ dir: a.dir, far: a.far, near: a.near, what: await areaStub(this.env, a.id).seen(a.id, r.how, { far: !!a.far, glass: r.glass, faint: a.faint }) })));
        reply(r.player, lookoutReport(seen, r.how));
        const looker = r.mapped ? s.onlinePlayers().find((p) => p.name === r.player) : undefined;
        if (looker) this.sendMap(looker.id);
        break;
      }
      case "longshot": {
        const tried: Landed[] = [];
        for (const { id, shot } of r.areas) {
          tried.push(await areaStub(this.env, id).shotAt(id, shot));
          if (!tried.at(-1)!.miss || tried.at(-1)!.miss === "no") break;
        }
        await this.process(shotBack(s, r, tried, { now: gameNow(s.config), realNow: Date.now() }), r.player);
        break;
      }
      case "sights": {
        const seen = await Promise.all(r.areas.map(async (a) => ({ dir: a.dir, m: a.m, who: await areaStub(this.env, a.id).inSights(a.id, r.shooter) })));
        const text = sightedText(seen);
        if (text) for (const ws of socks.get(r.player) ?? []) this.send(ws, { type: "out", text });
        break;
      }
      case "flag":
        await world.setFlag(r.key, r.value);
        if (r.key.startsWith("ruin:") || r.key.startsWith("gutted:")) this.setFlags({ ...s.worldFlags, [r.key]: r.value });
        await Promise.all(r.areas.map((a) => areaStub(this.env, a).setFlag(a, r.key, r.value)));
        break;
      case "mail":
        if (r.action === "send") reply(r.from, await world.sendMail(r.from, r.to, r.subject, r.body));
        else if (r.action === "list") reply(r.player, await world.listMail(r.player));
        else if (r.action === "read") reply(r.player, await world.readMail(r.player, r.id ?? 0));
        else if (r.action === "delete") reply(r.player, await world.deleteMail(r.player, r.id ?? 0));
        break;
      case "gmstatus": {
        const b = await world.gmStatus();
        const key = this.env.ANTHROPIC_API_KEY ? "API key set" : "no API key, offline fallback only";
        reply(r.player, `Game master (${s.config.gm.model}, ${s.config.gm.enabled ? "on" : "off"}, ${key}): ${b.month} spent $${b.spentUsd.toFixed(3)} of $${b.capUsd}; ${b.calls} calls, ${b.overBudget} refused over budget.${b.trouble ? ` Last problem (${new Date(b.trouble.at).toISOString().slice(0, 16).replace("T", " ")} UTC): ${b.trouble.why}` : ""}`);
        break;
      }
      case "gm":
        // Don't hold up the command: the answer follows when the model replies.
        this.ctx.waitUntil(this.runGm(r.player, r.text, r.fallback, r.beat, r.attempt));
        break;
    }
  }

  /** Part of the answer to this player's own command. */
  private answer(playerId: string, text: string): void {
    for (const ws of this.sockets().get(playerId) ?? []) this.send(ws, { type: "out", text, reply: true });
  }

  // ---------- Game master ----------

  /**
   * Something the rules don't cover: ask the game master (Claude, when a key
   * is set and the month's budget allows; otherwise the offline fallback),
   * then validate and apply its effects like any other outcome.
   */
  private async runGm(player: string, text: string, fallbackLine?: string, beat = false, attempt = !fallbackLine): Promise<void> {
    const s = this.state!;
    const actor = s.playerByName(player);
    if (!actor) return;
    const cfg = s.config.gm;
    const tell = (raw: string) => {
      const line = personal(s, actor.id, raw, gameNow(s.config));
      for (const ws of this.sockets().get(actor.id) ?? []) this.send(ws, { type: "out", text: line, reply: true });
    };
    const key = this.env.ANTHROPIC_API_KEY;
    let gm: GameMaster = this.gm;
    let why = !cfg.enabled ? "disabled" : !key ? "no key" : undefined;
    // A world moment only happens when the model can set it; otherwise nothing at all.
    if (beat && why) return;
    if (!why && key) {
      const allow = await worldStub(this.env).gmAllow(beat ? `${player} (quiet)` : player);
      if (allow.ok) {
        gm = this.claude ??= new ClaudeGameMaster(cfg, key);
        // A question to someone is answered by them; anything else, the player is attempting.
        if (attempt && !beat) tell(t("note", "You give it a try..."));
      } else if (beat) {
        return;
      } else if (fallbackLine && !(attempt && allow.why === "cooldown")) {
        tell(fallbackLine);
        return;
      } else if (allow.why === "cooldown") {
        tell(`You're still sorting out the last thing. Give it ${allow.wait ?? cfg.cooldownSeconds} seconds.`);
        return;
      } else if (allow.why === "daily") {
        tell("You've improvised plenty for one day. The usual commands still work ('help').");
        return;
      } else why = allow.why;
    }
    if (why && fallbackLine) {
      tell(fallbackLine);
      return;
    }
    const res = await gm.decide(gmContext(s, actor, text, this.recentEvents(), gameNow(s.config), this.history()));
    let usd = 0;
    if (res.usage) {
      usd = gmCost(res.usage, cfg);
      const book = await worldStub(this.env).gmCharge(usd);
      console.log(`gm ${player}: $${usd.toFixed(5)} (${res.usage.inputTokens} in, ${res.usage.cacheReadTokens} cached, ${res.usage.outputTokens} out); ${book.month} $${book.spentUsd.toFixed(3)} of $${book.capUsd}`);
    }
    if (res.fallback ?? why) console.warn("gm fallback:", res.fallback ?? why);
    if (res.fallback && !why) await worldStub(this.env).gmTrouble(res.fallback);
    if (res.fallback && fallbackLine) {
      tell(fallbackLine);
      return;
    }
    if (res.fallback && beat) return;
    // The world may have moved on while the model thought: check everything against the state now.
    const me = s.playerByName(player);
    if (!me) return;
    const { out, applied, refused } = gmTurn(s, me, text, res.effects, { now: gameNow(s.config), realNow: Date.now() }, beat);
    if (refused.length) console.warn("gm effects refused", JSON.stringify(refused));
    this.sql.exec(
      "INSERT INTO gm_log (at, player, request, response, applied, usd) VALUES (?, ?, ?, ?, ?, ?)",
      Date.now(), player, text, JSON.stringify(res.effects).slice(0, 4000), JSON.stringify({ applied, refused, fallback: res.fallback ?? why }), usd,
    );
    this.sql.exec(GM_LOG_TRIM);
    await this.process(out, me.id);
  }

  /** Keep ticking while anyone is here; sleep (and cost nothing) when empty. */
  private radioRegistryKey = "";
  private radioRegistryAt = 0;
  private async schedule(): Promise<void> {
    const s = this.state!;
    if (s.area.journeyStop?.closed) { await this.ctx.storage.deleteAlarm(); return; }
    const emptyUntil = s.area.journeyStop ? await worldStub(this.env).registerJourneyStop(s.area, s.here().some(e => !!e.player)) : undefined;
    prepareRadioOperators(s);
    const receivers = npcRadioReceivers(s), key = JSON.stringify(receivers);
    if (key !== this.radioRegistryKey || Date.now() - this.radioRegistryAt > 60_000) {
      try {
        await worldStub(this.env).registerRadioReceivers(s.area.id, receivers);
        this.radioRegistryKey = key; this.radioRegistryAt = Date.now();
      } catch (error) { console.warn("radio receiver registration awaiting retry", error); }
    }
    if (s.dirty.size || s.removed.size) this.save();
    // A fire indoors carries on with nobody watching, only not as closely.
    const chase = nextChase(s, Date.now());
    let every = s.onlinePlayers().length > 0 ? s.config.time.tickMs
      : s.here().some(e => { const u = unitOf(e); return u && u.until < Number.MAX_SAFE_INTEGER && u.until > gameNow(s.config); }) ? 60_000
      : receivers.length ? 60_000
      : s.fire && !s.area.outdoor ? 60_000
      : !s.area.outdoor && !s.area.safe && buildingOf(s.area.id) && campfireHere(s) ? 5 * 60_000
      : undefined;
    // Somebody on their way to whoever shot at them keeps going with nobody here to see.
    if (chase !== undefined) every = Math.min(every ?? Infinity, Math.max(250, chase));
    const trips = s.here().flatMap(p => { const trip = ownTrip(s, p); return trip ? [trip] : []; });
    if (trips.length) every = Math.min(every ?? Infinity, s.config.time.tickMs, Math.max(1, Math.min(...trips.map(t => t.until)) - Date.now()));
    if (emptyUntil !== undefined) every = Math.min(every ?? Infinity, Math.max(1000, emptyUntil - Date.now()));
    const current = await this.ctx.storage.getAlarm();
    if (every && (!current || current > Date.now() + every)) await this.ctx.storage.setAlarm(Date.now() + every);
    if (!every && current) await this.ctx.storage.deleteAlarm();
  }

  // ---------- Entry points ----------

  /** Called by the world clock; reports still come from local witnesses. */
  async stepPresence(area: string): Promise<void> {
    const s = await this.load(area);
    await this.process(tick(s, gameNow(s.config), Date.now()));
  }

  async deployPresence(area: string, order: Deployment): Promise<boolean> {
    const s = await this.load(area), now = gameNow(s.config), out = new Out();
    observeTerritory(s, now, out);
    if (s.territory?.controller !== order.faction || s.territory.state !== "held") { await this.process(out); return false; }
    const deployed = deployGroup(s, order, now);
    observeTerritory(s, now, out);
    await this.process(out);
    return deployed;
  }

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get("Upgrade") !== "websocket") return new Response("Expected WebSocket", { status: 426 });
    const areaId = req.headers.get("X-Area") ?? undefined;
    const name = req.headers.get("X-Player")?.toLowerCase();
    const display = decodeURIComponent(req.headers.get("X-Display") ?? "") || name;
    if (!name || !display) return new Response("Missing player", { status: 400 });
    const s = await this.load(areaId);
    const now = gameNow(s.config);
    const id = `p:${name}`;

    this.jobsSent.delete(id);
    this.targetsSent.delete(id);
    // One connection per player: close older tabs.
    for (const ws of this.sockets().get(id) ?? []) ws.close(4001, "Connected elsewhere");

    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    this.ctx.acceptWebSocket(server, [name]);
    server.serializeAttachment({ name, token: req.headers.get("X-Session") || undefined } satisfies Attachment);

    let p = s.get(id);
    let out: Outcome;
    const arriving = !!p?.player?.online; // walked in from another area, rather than logging in
    if (!p) {
      p = newPlayer(s, display, now, name);
      updateEntityNames(p, this.characterNames);
      out = login(s, id, now, Date.now());
      out.messages.unshift({
        to: [id],
        text: `Welcome to Rebuild, ${display}. The world ended; what comes next is up to you, together.\n` +
          "Look around, talk to people, search for supplies. Type 'help' if you get stuck.",
      });
    } else if (p.player?.online) {
      // Arriving from another area: already announced, just show the room.
      // transitAt is still set while the room is described, so it leaves out a sky they've just read.
      out = handle(s, id, "look", { now, realNow: Date.now() });
      delete p.attrs?.transitAt;
      s.touch(p);
      const woke = !!p.attrs?.woke && isAwake(p, now) && !String(p.attrs.woke).startsWith("⟦");
      const w = welcome(s, id, now, Date.now());
      // What they came round to, before the room they came round in.
      out.messages.unshift(...w.messages.splice(0, woke ? 1 : 0));
      out.messages.push(...w.messages);
      out.events.push(...w.events);
      out.host.push(...w.host);
    } else {
      out = login(s, id, now, Date.now());
    }
    const bound = headingOf(p);
    await worldStub(this.env).setLocation(name, s.area.id, true, bound && bound.area !== s.area.id ? bound : null);
    // Party membership is kept by the world; refresh the copy on the player.
    try {
      const g = await worldStub(this.env).partyIdOf(name);
      if (p.player && (p.player.group ?? null) !== g) {
        if (g) p.player.group = g;
        else delete p.player.group;
        s.touch(p);
      }
    } catch (err) {
      console.warn("party lookup failed", err);
    }
    // Not worth failing to connect over.
    let news: FriendsNews | undefined;
    try {
      news = await worldStub(this.env).friendsOf(name);
    } catch (err) {
      console.warn("friends unavailable", err);
    }
    const theirs = arriving ? p.player?.guide?.heading : undefined;
    if (news) takeGuide(s, p, this.followed(p, news));
    // Navigating somewhere ('navigate', 'goto'), or following someone who is: the next step, after the room.
    const hint = headingHint(s, p) ?? guideHint(s, p, theirs);
    if (hint) out.messages.push({ to: [id], text: hint });
    const unread = await worldStub(this.env).unreadCount(name);
    if (unread && !arriving) out.messages.push({ to: [id], text: `You have ${unread} unread letter${unread === 1 ? "" : "s"}. ('${t("cmd", "mail")}')` });
    await this.process(out, id);
    this.sendMap(id);
    if (news) {
      this.sendFriends(server, news);
      if (!arriving) for (const n of news.asking) this.send(server, { type: "out", text: `${n} wants to be friends. ${t("cmd", `friend accept ${n}`)} or ${t("cmd", `friend decline ${n}`)}` });
    }
    if (isAdmin(this.env, name)) {
      this.send(server, {
        type: "admin",
        areas: allAreas().map((x) => ({ id: x.id, name: x.name, zone: x.zone ?? "" })),
        templates: Object.entries(TEMPLATES).map(([tid, t]) => ({ id: tid, kind: t.kind, name: t.name })),
      });
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const a = ws.deserializeAttachment() as Attachment | null;
    if (!a) return;
    if (!await worldStub(this.env).socketAuthorized(a.name, a.token)) { ws.close(4003, "Please sign in again."); return; }
    const s = await this.load();
    await this.refresh();
    let line = typeof message === "string" ? message : new TextDecoder().decode(message);
    try {
      const m = JSON.parse(line) as { type?: string; line?: string; id?: string; region?: string };
      // Turning their map over: nothing happens in the world.
      if (m?.type === "map") return this.sendMap(`p:${a.name}`, String(m.region ?? ""));
      if (m?.type === "journal" || m?.type === "stories") return await this.sendPages(ws, `p:${a.name}`, m.type);
      if (m?.type === "place") return this.sendPlace(ws, `p:${a.name}`, String(m.id ?? ""));
      if (m && typeof m === "object" && typeof m.line === "string") line = m.line;
    } catch {
      // Plain text is fine too (handy for an SSH bridge).
    }
    line = line.slice(0, /^(?:put|unpack) #/.test(line) ? 4000 : 500); // the pack panel names each thing it moves
    if (/^\s*(?:intel|strategy)\b/i.test(line)) this.setFlags(await worldStub(this.env).flags(s.area.id));
    const id = `p:${a.name}`;
    this.holdNext(id); // whatever they do now replaces a move still waiting its turn
    if (!s.get(id)) {
      this.send(ws, { type: "error", text: "You're not here. Reconnecting..." });
      ws.close(4002, "not here");
      return;
    }
    if (isAdmin(this.env, a.name) && isBuildCommand(line)) {
      for (const ws2 of this.sockets().get(id) ?? []) this.send(ws2, { type: "out", text: await this.buildCommand(line, a.name), reply: true });
      return;
    }
    const admin = isAdmin(this.env, a.name) ? { areaIds: allAreas().map((x) => x.id), check: () => validateWorld(allAreas(), ZONES) } : undefined;
    const out = handle(s, id, line, { now: gameNow(s.config), realNow: Date.now(), admin, trips: "start" });
    this.lineUp(out, id);
    for (const ev of out.events) if (ev.type === "admin") console.log(ev.text);
    await this.process(out, id);
    this.watchTrip(id);
  }

  /** Players on their way out of here, and when they'll be gone. In memory: the tick picks up any trip that lost its timer. */
  private underWay = new Map<string, { until: number; timer: ReturnType<typeof setTimeout>; with: string[] }>();

  private watchTrip(id: string): void {
    const s = this.state!;
    const trip = ownTrip(s, s.get(id)), had = this.underWay.get(id);
    if (had?.until === trip?.until) return;
    if (had) clearTimeout(had.timer);
    this.underWay.delete(id);
    const along = trip ? s.onlinePlayers().filter((p) => p.id !== id && tripOf(s, p) === trip).map((p) => p.id) : [];
    if (trip) {
      const timer = setTimeout(() => {
        this.underWay.delete(id);
        this.process(endOfTrip(s, id, { now: gameNow(s.config), realNow: Date.now() }), id).then(() => this.watchTrip(id)).catch((err) => console.error("trip failed", err));
      }, Math.max(0, trip.until - Date.now()));
      this.underWay.set(id, { until: trip.until, timer, with: along });
    }
    // Whoever's coming along sees the same bar, or sees it go.
    for (const p of new Set([...along, ...(had?.with ?? [])])) this.sendStatus(p);
  }

  /**
   * Moves made during recovery run by themselves when it's over. One per player, and only until
   * their next command. In memory only: it's a second or so, and a pending timer keeps us awake.
   */
  private upNext = new Map<string, ReturnType<typeof setTimeout>>();

  private holdNext(id: string): void {
    clearTimeout(this.upNext.get(id));
    this.upNext.delete(id);
  }

  private lineUp(out: Outcome, id: string): void {
    const next = out.host.find((r) => r.type === "next");
    if (!next || next.player !== id) return;
    this.holdNext(id);
    this.upNext.set(id, setTimeout(() => {
      this.upNext.delete(id);
      const s = this.state!;
      const done = runNext(s, next, { now: gameNow(s.config), realNow: Date.now() });
      this.lineUp(done, id);
      this.process(done, id).catch((err) => console.error("queued move failed", err));
    }, next.ms + 20));
  }

  /** '@build' and friends: checked and stored by the World object, for everyone. */
  private async buildCommand(line: string, by: string): Promise<string> {
    const s = this.state!;
    await this.syncBuilds(true);
    const cmd = parseBuild(line, s.area, ZONES, getArea);
    const world = worldStub(this.env);
    if (cmd.kind === "text") return cmd.text;
    if (cmd.kind === "log") {
      const lines = await world.buildLog();
      return lines.length ? lines.join("\n") : "Nothing has been built yet.";
    }
    if (cmd.kind === "unbuild") {
      const r = await world.unbuild(by, cmd.seq);
      await this.syncBuilds(true);
      return r.ok ? `Removed ${r.removed}.` : r.error ?? "Couldn't remove it.";
    }
    const r = await world.build(cmd.op, by);
    if (!r.ok) return r.error ?? "Couldn't build that.";
    await this.syncBuilds(true);
    // The other end of a new link lives in another area object: tell it now.
    if (r.op?.op === "link") await areaStub(this.env, r.op.to).reloadWorld(r.op.to);
    return `Built ${r.made}. Everyone can see it now.`;
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    await this.disconnected(ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.disconnected(ws);
  }

  private async disconnected(ws: WebSocket): Promise<void> {
    const a = ws.deserializeAttachment() as Attachment | null;
    if (!a) return;
    const s = await this.load();
    const id = `p:${a.name}`;
    const stillHere = (this.sockets().get(id) ?? []).some((x) => x !== ws && x.readyState === WebSocket.OPEN);
    if (stillHere || !s.get(id)) return;
    const out = logout(s, id, gameNow(s.config), Date.now());
    await worldStub(this.env).setLocation(a.name, s.area.id, false);
    await this.process(out);
  }

  async alarm(): Promise<void> {
    const s = await this.load();
    if (s.area.journeyStop?.closed) { await this.ctx.storage.deleteAlarm(); return; }
    if (s.area.journeyStop && !s.here().some(e => e.player)) {
      await worldStub(this.env).registerJourneyStop(s.area, false);
      const retired = await worldStub(this.env).retireJourneyStop(s.area.id);
      if (retired.retired && !s.here().some(e => e.player)) {
        s.area.journeyStop.closed = true;
        for (const e of [...s.entities.values()]) s.remove(e.id);
        this.sql.exec("UPDATE meta SET value = ? WHERE key = 'journeyDef'", JSON.stringify(s.area));
        this.save(); await this.ctx.storage.deleteAlarm(); return;
      }
    }
    await this.refresh();
    const now = gameNow(s.config);
    // Players who left for here but never connected (closed the tab mid-move).
    const socks = this.sockets();
    for (const p of s.onlinePlayers()) {
      const t = p.attrs?.transitAt as number | undefined;
      if (!socks.has(p.id) && (t === undefined || Date.now() - t > TRANSIT_GRACE_MS)) {
        const o = logout(s, p.id, now, Date.now());
        await worldStub(this.env).setLocation(p.name.toLowerCase(), s.area.id, false);
        await this.process(o);
      }
    }
    await this.process(tick(s, now, Date.now()));
    // Durable deadlines survive a disconnected socket or a hibernated object losing its JS timer.
    for (const p of s.here()) {
      const trip = ownTrip(s, p);
      if (trip && trip.until <= Date.now()) await this.process(endOfTrip(s, p.id, { now, realNow: Date.now() }), p.id);
      if (trip) this.watchTrip(p.id);
    }
  }

  // ---------- RPC from other areas and the world ----------

  /** Existing state only: discovery never respawns NPCs or refills searched supplies. */
  async journeyScene(areaId: string): Promise<{ area: AreaDef; description: string } | undefined> {
    const s = await this.load(areaId);
    s.now = gameNow(s.config);
    return s.area.journeyStop && !s.area.journeyStop.closed ? { area: s.area, description: journeySceneDescription(s) } : undefined;
  }

  /** A player or NPC arrives from another area. */
  async receive(areaId: string, bundle: Entity[], dir?: Direction, how?: "dragged" | "thrown" | "fallen" | "ridden" | "rescued", by?: string, asleep?: boolean, journey?: import("../engine/types").Transfer["journey"]): Promise<void> {
    const s = await this.load(areaId, journey?.area);
    if (s.area.journeyStop?.closed) throw new Error("This journey stop has been left behind.");
    if (s.area.journeyStop) await worldStub(this.env).registerJourneyStop(s.area, bundle.some(e => !!e.player) || s.here().some(e => !!e.player));
    const directory = nameDirectory(this.characterNames);
    for (const entity of bundle) updateEntityNames(entity, this.characterNames, directory);
    const root = s.receive(bundle);
    if (!root) return;
    if (root.player && !asleep) {
      root.player.online = true;
      (root.attrs ??= {}).transitAt = Date.now();
    }
    if (journey?.resume) {
      delete root.attrs?.journeyRest;
      delete root.attrs?.trip;
      if (root.id === journey.leader) (root.attrs ??= {}).trip = journey.resume;
      s.touch(root);
      await this.process(new Out()); this.watchTrip(root.id);
      return;
    }
    if (s.area.journeyStop?.kind === "ambush" && root.player) {
      for (const npc of s.here().filter(e => e.npc?.temper === "aggressive")) { (npc.attrs ??= {}).target = root.id; s.touch(npc); }
    }
    const sky = root.attrs?.skyRead;
    const out = arrive(s, root.id, gameNow(s.config), dir, how, by);
    // The arriving player sees the room on connect; don't send it twice, or count this sky as read.
    if (root.player && root.attrs) root.attrs.skyRead = sky;
    out.messages = out.messages.filter((m) => !(Array.isArray(m.to) && m.to.length === 1 && m.to[0] === root.id));
    await this.process(out);
  }

  /** Internal RPC, reached through the World's friendship/party authorization check. */
  async inspectFriend(areaId: string, account: string, probe?: RadioTransmission): Promise<FriendOverviewResult> {
    const s = await this.load(areaId), p = s.get(`p:${account}`);
    if (!p?.player || p.loc.area !== s.area.id) return { ok: false, error: "They have moved. Refresh their overview." };
    const now = gameNow(s.config), view = friendOverview(s, p, now);
    const origin = probe && (getArea(probe.origin) ?? await worldStub(this.env).journeyArea(probe.origin));
    if (probe && origin) view.radio = friendRadioReception(s, p, probe, origin, areaDistanceKm(origin, s.area, [...allAreas(), origin, s.area]) ?? Infinity, now);
    return { ok: true, view };
  }

  /** Deliver a line to named players here (tells, mail notices, world news). */
  async deliver(names: string[], text: string, told?: { by: string; rooms: string[] }, news?: string): Promise<void> {
    const s = await this.load();
    const socks = this.sockets();
    for (const n of names) for (const ws of socks.get(s.playerByName(n)?.id ?? `p:${plainName(n)}`) ?? []) this.send(ws, { type: "out", text });
    if (news) {
      for (const n of names) {
        const p = s.playerByName(n);
        if (p && jot(p, { at: gameNow(s.config), kind: "news", text: news, area: s.area.id })) s.touch(p);
      }
      this.save();
      for (const n of names) { const p = s.playerByName(n); if (p) this.sendJobs(p); }
    }
    if (told?.rooms.length) for (const n of names) {
      const p = s.playerByName(n);
      if (p?.player) await this.process(toldFromAfar(s, p, told.rooms, told.by));
    }
  }

  /** Someone's friends came, went or moved: send them the list as it is now. Accounts to views. */
  async friendsChanged(views: Record<string, FriendsNews>): Promise<void> {
    await this.load();
    const socks = this.sockets();
    for (const [account, news] of Object.entries(views)) {
      for (const ws of socks.get(`p:${account}`) ?? []) this.sendFriends(ws, news);
      await this.friendsNews(`p:${account}`, news);
    }
  }

  /** The panel's part of the news: where people are heading is for whoever follows them. */
  private sendFriends(ws: WebSocket, { whereabouts: _, ...view }: FriendsNews): void {
    this.send(ws, { type: "friends", view });
  }

  /** Where the friend or party member this player follows is and is heading. */
  private followed(p: Entity, news: FriendsNews): FriendsNews["whereabouts"][string] | undefined {
    return p.player?.following && !p.player.followingNpc ? news.whereabouts[p.player.following] : undefined;
  }

  private async friendsNews(playerId: string, news: FriendsNews): Promise<void> {
    const s = this.state!, p = s.get(playerId);
    if (!p?.player?.online) return;
    s.now = gameNow(s.config);
    const was = JSON.stringify(p.player.guide);
    const out = takeGuide(s, p, this.followed(p, news));
    const to = p.player.guide?.heading;
    // They've been told where it is, so it goes on their map.
    if (to && out.messages.length) out.merge(toldFromAfar(s, p, [to.area], p.player.following!));
    if (JSON.stringify(p.player.guide) === was) return;
    await this.process(out);
    this.sendStatus(p.id);
  }

  /** A player's party changed (the world says so): update the copy they carry. */
  async setGroup(areaId: string, name: string, group: string | null): Promise<void> {
    const s = await this.load(areaId);
    const p = s.playerByName(name);
    if (!p?.player) return;
    if (group) p.player.group = group;
    else delete p.player.group;
    s.touch(p);
    this.save();
    this.sendStatus(p.id);
  }

  /** Move a player who isn't connected to another area (joining their party at login). */
  async relocate(areaId: string, name: string, to: string): Promise<boolean> {
    const s = await this.load(areaId);
    const p = s.playerByName(name);
    const id = p?.id ?? `p:${plainName(name)}`;
    if (!p?.player || (this.sockets().get(id) ?? []).length) return false;
    const bundle = s.extract(id);
    this.save();
    try {
      await areaStub(this.env, to).receive(to, bundle);
    } catch (err) {
      console.error("relocate failed", err);
      s.receive(bundle, { resumeStay: true });
      this.save();
      return false;
    }
    return true;
  }

  /** A shout from a neighbouring area. */
  /** A world flag changed elsewhere (a puzzle next door): take it now rather than at the next refresh. */
  async setFlag(areaId: string, key: string, value: string | number | boolean): Promise<void> {
    const s = await this.load(areaId);
    this.setFlags({ ...s.worldFlags, [key]: value });
    // A building came down with this room in it: see to who and what was here.
    if (key.startsWith("ruin:")) await this.process(advance(s, gameNow(s.config)));
  }

  /** A world plot moved on: every flag, as it stands now. */
  async takeFlags(areaId: string, flags: AreaState["worldFlags"]): Promise<void> {
    await this.load(areaId);
    this.flagsAt = Date.now();
    this.setFlags(flags);
  }

  /** A player here (perhaps logged out) is thanked for their part in a world plot. */
  async credit(areaId: string, name: string, how: Parameters<typeof creditStory>[2]): Promise<void> {
    const s = await this.load(areaId);
    const p = s.playerByName(name);
    if (p?.player) await this.process(creditStory(s, p, how, gameNow(s.config)));
  }

  /** A player here (perhaps logged out) hears that something they'd helped to win is lost. */
  async regret(areaId: string, name: string, how: Parameters<typeof regretStory>[2]): Promise<void> {
    const s = await this.load(areaId);
    const p = s.playerByName(name);
    if (p?.player) await this.process(regretStory(s, p, how, gameNow(s.config)));
  }

  /** Fire next door: smoke on the wind (level 0), or sparks that set this place alight. */
  async ignite(areaId: string, level: number, from: string, by?: string, hops?: number): Promise<void> {
    const s = await this.load(areaId);
    const now = gameNow(s.config);
    if (level <= 0) {
      await this.process(smokeFrom(s, from, now));
      return;
    }
    await this.process(advance(s, now));
    await this.process(startAreaFire(s, now, level, by, hops));
  }

  /** What someone who has climbed up next door can make out here. */
  async seen(areaId: string, how?: "listen", sight: { far?: boolean; glass?: boolean; faint?: boolean } = {}): Promise<string | undefined> {
    const s = await this.load(areaId);
    s.now = gameNow(s.config);
    await this.refresh();
    return how === "listen" ? heardFromAfar(s, s.now) : seenFromAfar(s, s.now, sight);
  }

  /** Somebody up high with a weapon in their hands: who here could they shoot at? */
  async inSights(areaId: string, shooter: Entity): Promise<Sighted[]> {
    const s = await this.load(areaId);
    await this.refresh();
    return sighted(s, shooter, gameNow(s.config));
  }

  /** A shot comes in from another place. */
  async shotAt(areaId: string, shot: Shot): Promise<Landed> {
    const s = await this.load(areaId);
    await this.refresh();
    const { out, landed } = shotAt(s, shot, { now: gameNow(s.config), realNow: Date.now() });
    await this.process(out);
    return landed;
  }

  /** A loud noise next door: players hear it, animals bolt, and some raiders come looking. */
  async noise(areaId: string, from: string, kind: Parameters<typeof hearNoise>[3] = "gunshot"): Promise<void> {
    const s = await this.load(areaId);
    s.now = gameNow(s.config);
    await this.refresh();
    await this.process(hearNoise(s, from, s.now, kind));
  }

  async hear(areaId: string, text: string): Promise<void> {
    const s = await this.load(areaId);
    const socks = this.sockets();
    for (const p of s.onlinePlayers()) for (const ws of socks.get(p.id) ?? []) this.send(ws, { type: "out", text });
  }

  async hearRadio(areaId: string, transmission: RadioTransmission, allowNpcReply = true): Promise<void> {
    const origin = getArea(transmission.origin) ?? await worldStub(this.env).journeyArea(transmission.origin);
    if (!origin) return;
    const s = await this.load(areaId);
    const km = areaDistanceKm(origin, s.area, [...allAreas(), origin, s.area]);
    if (km === undefined) return;
    s.now = gameNow(s.config);
    await this.refresh();
    await this.process(receiveRadio(s, transmission, origin, km, allowNpcReply));
  }
}
