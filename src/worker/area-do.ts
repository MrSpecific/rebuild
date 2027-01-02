import { NoaaTides, TIDE_REFRESH_MS } from "../data/tides";
import { repairBonesWeight } from "../engine/corpse-weights";
import { CHARACTER_RECOVERIES } from "./character-recoveries";
import { adminCursor, type AdminEvent } from "./admin-data";
import { pronounLine } from "../engine/pronouns";
import { recoveredProgress } from "../engine/character-recovery";
import { rebalanceItemWeight } from "../engine/item-weights";
import { rebalanceBeverage, repairWaterName } from "../engine/beverage-balance";
import { refreshGroundedMaterial } from "../engine/grounded-materials";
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
import { WEATHER_REFRESH_MS, OpenMeteoWeather, proceduralHistory, proceduralWeather } from "../data/weather";
import { groundFrom, PRETEND, pretendSky, skyFlag, takeSky, type SkyHour } from "../engine/ground";
import { advance, arrive, autoTurn, endOfTrip, gmTurn, handle, initArea, login, logout, newPlayer, runNext, shotAt, shotBack, tick, welcome } from "../engine/engine";
import { campfireHere, smokeFrom, startAreaFire } from "../engine/fire";
import { holdAim } from "../engine/aiming";
import { still } from "../engine/suggest";
import { commandWords, completionWords, exitsView, journeyWait, tradeView, pickerTargets, verbTargets, visitFriend } from "../engine/commands";
import { mapView, travelView, placeCard, type World } from "../world/map";
import { gazetteer } from "../world/known-as";
import { headingHint, headingOf, setWorldLookup } from "../engine/bookmarks";
import { withForks } from "../engine/forks";
import { guideHint, takeGuide } from "../engine/guide";
import { setGazetteer, toldFromAfar } from "../engine/hearsay";
import { personal } from "../engine/naming";
import { NullGameMaster, gmContext, type GameMaster } from "../engine/gm";
import { creditStory, dressed, regretStory } from "../engine/story";
import { gmCost } from "../engine/gm-prompt";
import { ClaudeGameMaster } from "./gm-claude";
import { t, plain } from "../engine/markup";
import { autoOn, autoView, autoWait } from "../engine/auto-travel";
import { isLongTrip, ownTrip, tripOf, onJourney, type Trip } from "../engine/trips";
import { restOf, discoveredJourney, journeySceneDescription } from "../engine/journeys";
import { AreaState, Out, isAwake, minutesUntilWake } from "../engine/state";
import type { AreaDef, Direction, Entity, GameEvent, Outcome, RadioTransmission } from "../engine/types";
import type { ItemCard } from "../engine/item-card";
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
import { steady } from "./steady";
import { areaStub, gameNow, isAdmin, setup, worldStub, type Env, type ServerMsg } from "./shared";
import { TEMPLATES } from "../engine/content";
import { reloading } from "../engine/tactics";
import { strikeView } from "../engine/ways";
import { levelFor, readyIn } from "../engine/combat";
import { keepLevel } from "../engine/progression";
import { actionView } from "../engine/actions";
import { panelView } from "../engine/ui";
import { nextStrike } from "../engine/fishing";
import { jot } from "../engine/journal";
import { fullJournal, jobsView } from "../engine/journal-view";
import type { FriendsNews } from "../engine/friends";

const BUILDS_REFRESH_MS = 30_000;
const EVENT_KEEP = 500;
/** Event types the game master is reminded of long after (SQL list). */
const MEMORABLE = "'gm', 'bind', 'free', 'death', 'starve', 'deal', 'fire'";
/** Keep the last 200 game master calls per area for review. */
const GM_LOG_TRIM = "DELETE FROM gm_log WHERE seq <= (SELECT MAX(seq) FROM gm_log) - 200";
const FLAGS_REFRESH_MS = 10 * 60_000;
const TRANSIT_GRACE_MS = 30_000;
/** Someone whose connection drops has this long to come back before anybody is told they've gone. */
const DROP_GRACE_MS = 30_000;
/** Close codes that mean they've left on purpose (logged out, or a password reset), rather than been cut off. */
const LEFT = new Set([1000, 1005, 4003]);
/** Lines kept for each player here, to catch their page up after a drop. */
const KEPT_LINES = 60;
/** How long a place getting ready waits for its weather. */
const SKY_WAIT_MS = 800;
/** Small changes (who somebody's watching, how long a lamp has burned) are written down together this often, not with every blow. */
const SMALL_CHANGES_MS = 30_000;
/** More things than this on them, and what there is to pick from is sent after the status, at most this often. */
const HEAVY_PACK = 150, TARGETS_WAIT_MS = 400;
/** A page can take this long to notice its connection has died, when nobody has told us. */
const UNNOTICED_MS = 40_000;
/** An empty place with a radio on in it looks up this often. Calls that reach it wake it at once. */
const RADIO_WATCH_MS = 5 * 60_000;
/** What they do next instead of a move that's waiting its turn. Anything else can be done while it waits. */
const CALLS_OFF = /^\s*(?:stop|cancel|wait|rest|sleep|sit|lie|aim|target clear|flee|run|hide|sneak|yield|surrender)\b/i;

let tideSource: NoaaTides | undefined;
let weatherSource: OpenMeteoWeather | undefined;

/** How long a sign-in is trusted before it's looked at again (behind the command, not in front of it). A password reset closes its sockets at once. */
const SIGN_IN_FRESH_MS = 10_000;
const NAMES_REFRESH_MS = 30_000;
/** A room shown over the old connection needn't be shown again if the new one is here by now. */
const SHOWN_MS = 20_000;
/** Load the next place this long before a journey gets there, so nobody waits for it. */
const WARM_MS = 1500;
/** Work for other objects that changes nothing the player who caused it has on screen. */
const FAR_AWAY = new Set<Outcome["host"][number]["type"]>(["presence", "shout", "radio", "tell", "heading", "who", "news", "plot", "fire", "noise", "next", "mail", "gmstatus", "gm", "sights"]);

interface Attachment {
  name: string;
  token?: string;
  /** Their page can be shown the next room before it reconnects there. */
  ahead?: boolean;
  /** Which page this is (new each time it's loaded), and which of its connections. */
  page?: string;
  attempt?: number;
}

type StatusMsg = Extract<ServerMsg, { type: "status" }>;
/** What someone sees on coming in, sent down the connection they still have to the last place. */
export interface RoomView { lines: string[]; status?: StatusMsg }

/**
 * The number their page gave the last command of theirs that was run. It's saved with what the command did and goes with them
 * from place to place, so a command sent again because its answer was lost is never done twice.
 */
interface LastCommand { page: string; n: number }
const lastCommand = (p: Entity | undefined) => p?.attrs?.lastCommand as LastCommand | undefined;

/** Everything about it but what can be lost for half a minute if the object stops: each time it's read, the rest catches up from `updatedAt`. */
function whatMatters(e: Entity): string {
  const { updatedAt: _, narration: _n, needPressure: _p, ...rest } = e as Entity & { narration?: unknown; needPressure?: unknown };
  if (rest.lamp) rest.lamp = { ...rest.lamp, charge: 0, updatedAt: 0 };
  if (rest.npc) rest.npc = { ...rest.npc, mind: undefined };
  if (rest.npc && rest.attrs) rest.attrs = { ...rest.attrs, seenBlows: undefined, territoryIntel: undefined, encounters: undefined };
  return JSON.stringify(rest);
}

export class AreaDO extends DurableObject<Env> {
  private sql: SqlStorage;
  private state?: AreaState;
  private weatherAt = 0;
  private tideAt = 0;
  private flagsAt = 0;
  private characterNames: CharacterIdentity[] = [];
  private characterNamesRevision = -1;
  private gm: GameMaster = new NullGameMaster();
  private claude?: ClaudeGameMaster;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    // Pages ping so an idle connection isn't closed on them. The runtime answers; the object isn't woken or billed.
    if (typeof WebSocketRequestResponsePair !== "undefined") ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS entities (id TEXT PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS character_checkpoints (seq INTEGER PRIMARY KEY AUTOINCREMENT, player TEXT NOT NULL, at INTEGER NOT NULL, reason TEXT NOT NULL, bundle TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS character_checkpoints_player ON character_checkpoints(player, seq);
      CREATE TABLE IF NOT EXISTS character_departures (player TEXT PRIMARY KEY, destination TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS events (seq INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, type TEXT, actor TEXT, target TEXT, text TEXT, data TEXT, recorded_at INTEGER);
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
      CREATE TABLE IF NOT EXISTS gm_log (seq INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, player TEXT, request TEXT, response TEXT, applied TEXT, usd REAL);
    `);
    if (!this.sql.exec<{ name: string }>("PRAGMA table_info(events)").toArray().some(c => c.name === "recorded_at")) this.sql.exec("ALTER TABLE events ADD COLUMN recorded_at INTEGER");
  }

  // ---------- Loading and saving ----------

  /** One load at a time: whoever arrives while the place is being got ready waits for the same one. */
  private loading?: Promise<AreaState>;

  private async load(areaId?: string, temporary?: AreaDef): Promise<AreaState> {
    if (this.loading) return this.loading;
    if (this.state) {
      if (Date.now() - this.namesAt > NAMES_REFRESH_MS) this.later("names", this.syncCharacterNames());
      return this.state;
    }
    this.loading = this.wake(areaId, temporary);
    try { return await this.loading; } finally { this.loading = undefined; }
  }

  private async wake(areaId?: string, temporary?: AreaDef): Promise<AreaState> {
    const cfg = setup(this.env);
    const stored = this.sql.exec<{ value: string }>("SELECT value FROM meta WHERE key = 'area'").toArray()[0]?.value;
    const id = stored ?? areaId;
    // All the World has to say, asked for at once.
    const [, flags, names] = await Promise.all([
      this.syncBuilds(true),
      id ? steady(() => worldStub(this.env).flags(id)).catch((err) => { console.warn("world flags unavailable", err); return undefined; }) : undefined,
      steady(() => worldStub(this.env).characterNames()),
    ]);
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
      if (keepLevel(cfg, e)) s.touch(e);
      if (repairBonesWeight(e)) s.touch(e);
      if (rebalanceItemWeight(e)) s.touch(e);
      if (rebalanceBeverage(e, QUALITY[e.quality?.tier ?? "common"].scale)) s.touch(e);
      if (repairWaterName(e)) s.touch(e);
      if (refreshGroundedMaterial(e)) s.touch(e);
      if (ensureBackstory(e)) s.touch(e);
      if (ensureNpcIdentity(e, e.template ? TEMPLATES[e.template] : undefined)) s.touch(e);
    }
    const meta = this.sql.exec<{ value: string }>("SELECT value FROM meta WHERE key = 'state'").toArray()[0]?.value;
    s.loadMeta(meta ? JSON.parse(meta) : undefined);
    for (const npc of [...s.entities.values()]) ensurePersonalSupplies(s, npc, gameNow(cfg));
    this.state = s;
    for (const recovery of CHARACTER_RECOVERIES) {
      const p = s.get(recovery.before.id);
      if (!p) continue;
      const restored = recoveredProgress(s, p, recovery);
      if (!restored) continue;
      // Old copies may remain after a failed historical handoff; repair only the authoritative one.
      if (!(await worldStub(this.env).characterEntry(p.id.slice(2), s.area.id)).allowed) continue;
      try {
        this.ctx.storage.transactionSync(() => {
          this.checkpoint(p, `before-recovery:${recovery.id}`);
          s.entities.set(p.id, restored); s.touch(restored);
          this.save();
        });
      } catch (error) {
        s.entities.set(p.id, p); s.touch(p);
        throw error;
      }
      console.log("character progress recovered", { player: p.id, recovery: recovery.id, xp: restored.player?.xp });
    }
    this.flagsAt = this.weatherAt = this.namesAt = Date.now();
    this.takeNames(names); // first: the flags have names in them too
    if (flags) this.setFlags(flags);
    // Somebody is waiting to come in. A slow forecast follows them.
    const sky = Promise.all([this.newWeather(Date.now()), this.newTides(Date.now())]);
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([sky, new Promise((done) => { timer = setTimeout(done, SKY_WAIT_MS); })]).finally(() => clearTimeout(timer));
    this.later("weather", sky);
    initArea(s, gameNow(cfg));
    this.save();
    return s;
  }

  /** Carry on without waiting for this; if it fails, say so in the logs. */
  private later(what: string, work: Promise<unknown>): void {
    this.ctx.waitUntil(work.catch((err) => console.warn(`${what} failed`, err)));
  }

  private namesAt = 0;
  private async syncCharacterNames(): Promise<void> {
    this.namesAt = Date.now();
    this.takeNames(await worldStub(this.env).characterNames());
  }

  private takeNames(names: { revision: number; identities: CharacterIdentity[] }): void {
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
    return Object.fromEntries([...withForks(s.area.exits), ...(s.area.water ?? [])].flatMap((x) => { const n = getArea(x.to); return n ? [[x.to, asItIs(n, s.worldFlags, gameNow(s.config)).name]] : []; }));
  }

  /** Another area built something that touches this room: reload now. */
  async reloadWorld(areaId: string): Promise<void> {
    await this.load(areaId);
    await this.syncBuilds(true);
  }

  /** Weather and world flags, refreshed now and then. */
  private async refresh(): Promise<void> {
    const s = this.state!;
    const now = Date.now();
    await this.syncBuilds();
    if (now - this.flagsAt > FLAGS_REFRESH_MS) {
      this.flagsAt = now;
      try {
        this.setFlags(await worldStub(this.env).flags(s.area.id));
      } catch (err) {
        console.warn("world flags unavailable", err);
      }
    }
    if (now - this.tideAt >= TIDE_REFRESH_MS) await this.newTides(now);
    if (now - this.weatherAt > WEATHER_REFRESH_MS) {
      this.weatherAt = now;
      await this.newWeather(now);
    }
  }

  /** The sky as it is now, and what the last two weeks of it have left on the ground (src/engine/ground.ts). */
  private async newTides(now: number): Promise<void> {
    this.tideAt = now;
    const s = this.state!;
    if (!s.area.tide || this.env.TIDES !== "noaa") return;
    tideSource ??= new NoaaTides((u, i) => fetch(u, i));
    s.tides = await tideSource.table(s.area.tide.station, now);
  }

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
      start: gameNow(s.config, (Math.floor((report.fetchedAt ?? now) / hour) - hours.length + 1) * hour),
      step: hour * s.config.time.scale,
      wet: hours.map(h => h.mm > 0 && !h.snow && h.tempC > 0),
    } : undefined;
    const was = s.weather?.condition;
    const news = takeSky(s, report, hours && groundFrom(hours, s.config.ground));
    const socks = this.sockets();
    for (const m of news.messages) for (const p of s.onlinePlayers().filter(p => !onJourney(s, p) && (m.to === "room" ? !m.except?.includes(p.id) : m.to.includes(p.id)))) this.line(p.id, m.text, socks.get(p.id));
    // The sky in the top bar turns with it, for anyone standing still too.
    if (was && was !== report.condition && s.area.outdoor) for (const p of s.onlinePlayers()) this.sendStatus(p.id);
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

  /** What was last written of each thing here, leaving out the small changes, and since when those have waited. */
  private written = new Map<string, string>();
  private small = new Map<string, number>();

  private save(events: GameEvent[] = []): void {
    const s = this.state!;
    try { this.ctx.storage.transactionSync(() => {
      const now = Date.now(), all = !s.onlinePlayers().length;
      const write = (id: string, e: Entity) => this.sql.exec("INSERT INTO entities VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data", id, JSON.stringify(e));
      for (const id of s.dirty) {
        const e = s.entities.get(id);
        if (!e) continue;
        // Most of what changes in a fight is who has noticed what. Each write counts against the day's allowance, so those wait.
        const matters = whatMatters(e);
        if (!all && this.written.get(id) === matters) { if (!this.small.has(id)) this.small.set(id, now); continue; }
        this.written.set(id, matters);
        this.small.delete(id);
        write(id, e);
      }
      for (const [id, since] of this.small) if (all || now - since >= SMALL_CHANGES_MS) {
        this.small.delete(id);
        const e = s.entities.get(id);
        if (e) write(id, e);
      }
      for (const id of s.removed) { this.written.delete(id); this.small.delete(id); this.sql.exec("DELETE FROM entities WHERE id = ?", id); }
      this.sql.exec("INSERT INTO meta VALUES ('state', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(s.meta()));
      for (const ev of events) {
        this.sql.exec(
          "INSERT INTO events (at, type, actor, target, text, data, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
          ev.at, ev.type, ev.actor ?? null, ev.target ?? null, ev.text, ev.data ? JSON.stringify(ev.data) : null, now,
        );
      }
      if (events.length) {
        // What people did here is kept far longer than who wandered through.
        this.sql.exec(`DELETE FROM events WHERE seq <= (SELECT MAX(seq) FROM events) - ? AND type NOT IN (${MEMORABLE})`, EVENT_KEEP);
        this.sql.exec("DELETE FROM events WHERE seq <= (SELECT MAX(seq) FROM events) - ?", EVENT_KEEP * 10);
      }
    }); } catch (err) { this.written.clear(); throw err; } // not written after all
    s.dirty.clear();
    s.removed.clear();
  }

  /** Preserve the full character and inventory before a cross-object handoff or recovery. */
  private checkpoint(p: Entity, reason: string): void {
    if (!p.player) return;
    const bundle = JSON.stringify(this.state!.tree(p.id));
    this.ctx.storage.transactionSync(() => {
      this.sql.exec("INSERT INTO character_checkpoints (player, at, reason, bundle) VALUES (?, ?, ?, ?)", p.id, Date.now(), reason, bundle);
      this.sql.exec("DELETE FROM character_checkpoints WHERE player = ? AND seq NOT IN (SELECT seq FROM character_checkpoints WHERE player = ? ORDER BY seq DESC LIMIT 8)", p.id, p.id);
    });
  }

  private recentEvents(n = 20): GameEvent[] {
    return this.sql.exec<{ at: number; type: string; actor: string | null; target: string | null; text: string }>(
      "SELECT at, type, actor, target, text FROM events WHERE type NOT IN ('goal', 'mood', 'login', 'logout', 'connection') ORDER BY seq DESC LIMIT ?", n,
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

  private revokedSockets = new WeakSet<WebSocket>();
  disconnectAccount(name: string, reason = "Password changed. Please sign in again."): void {
    for (const ws of this.sockets().get(`p:${name}`) ?? []) {
      this.revokedSockets.add(ws);
      this.signedIn.delete(ws);
      ws.close(4003, reason);
    }
  }

  /** Internal RPC only. The World checks the admin session before requesting these projections. No simulation ticks. */
  adminCharacter(account: string) {
    const id = `p:${account}`;
    const saved = <T>(query: string, ...bindings: string[]): T[] => this.sql.exec<{ data: string }>(query, ...bindings).toArray().map(r => JSON.parse(r.data) as T);
    const p = this.state ? this.state.get(id) : saved<Entity>("SELECT data FROM entities WHERE id = ?", id)[0];
    if (!p?.player || !p.loc.area) return null;
    let held: Entity[] = [];
    if (this.state) {
      const pending = [id], seen = new Set<string>();
      while (pending.length && held.length < 500) {
        const owner = pending.shift()!;
        if (seen.has(owner)) continue;
        seen.add(owner);
        for (const e of this.state.contents(owner)) { held.push(e); pending.push(e.id); if (held.length >= 500) break; }
      }
    } else held = saved<Entity>(`WITH RECURSIVE held(id, data) AS (
      SELECT id, data FROM entities WHERE json_extract(data, '$.loc.in') = ?
      UNION ALL SELECT e.id, e.data FROM entities e JOIN held h ON json_extract(e.data, '$.loc.in') = h.id
      ) SELECT data FROM held LIMIT 500`, id);
    const eq = p.equipment ?? {}, equipped = new Set([eq.weapon, eq.offhand, eq.armor, ...Object.values(eq.gear ?? {})]);
    const names = new Map(held.map(e => [e.id, e.name])), config = setup(this.env);
    return {
      name: p.name, appearance: p.desc, pronouns: pronounLine(p), level: levelFor({ config }, p.player.xp), xp: p.player.xp,
      connected: (this.sockets().get(id) ?? []).some(ws => ws.readyState === 1),
      lastActive: p.player.activeAt === undefined ? null : p.player.activeAt / config.time.scale,
      stats: p.stats ? { hp: p.stats.hp, maxHp: p.stats.maxHp, str: p.stats.str, agi: p.stats.agi, end: p.stats.end, wits: p.stats.wits } : null,
      needs: p.needs ? { hunger: p.needs.hunger, thirst: p.needs.thirst, energy: p.needs.energy ?? 100 } : null,
      state: p.conditions?.dead ? "Dead" : p.conditions?.unconsciousUntil && p.conditions.unconsciousUntil > gameNow(config) ? "Unconscious" : p.conditions?.resting ?? "Awake",
      skills: Object.entries(p.skills ?? {}).map(([name, skill]) => ({ name, xp: skill.xp })),
      inventory: held.filter(e => e.kind === "item").map(e => ({ name: e.name, quantity: e.item?.qty ?? 1, weight: e.item?.weight ?? 0,
        equipped: equipped.has(e.id), container: e.loc.in === id ? null : names.get(e.loc.in ?? "") ?? "Container" })),
      inventoryLimited: held.length >= 500,
    };
  }
  adminEvents(after = 0, account = "") {
    after = adminCursor(after);
    const actor = account ? `p:${account}` : "";
    const rows = this.sql.exec<AdminEvent & Record<string, SqlStorageValue>>(`SELECT seq AS id, recorded_at AS at, type, actor, target, text FROM events
      WHERE seq > ? AND (? = '' OR actor = ? OR target = ?) AND (actor LIKE 'p:%' OR target LIKE 'p:%')
      ORDER BY seq ${after ? "ASC" : "DESC"} LIMIT 26`, after, actor, actor, actor).toArray();
    const events = rows.slice(0, 25).map(e => ({ ...e, text: plain(e.text) }));
    if (!after) events.reverse();
    return { events, cursor: events.at(-1)?.id ?? after, more: !!after && rows.length > 25 };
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

  /**
   * The last lines each player here was sent, numbered, so a page that lost its connection can be given
   * the ones it missed. In memory: numbers start from the clock, so they still go up after a restart.
   */
  private kept = new Map<string, { n: number; lines: { n: number; text: string; reply?: boolean; card?: ItemCard }[] }>();

  /** A line of text for a player, wherever they're connected. */
  private line(id: string, text: string, socks: WebSocket[] = [], reply?: boolean, card?: ItemCard): void {
    let kept = this.kept.get(id);
    if (!kept && this.state?.get(id)?.player?.online) this.kept.set(id, kept = { n: Date.now(), lines: [] });
    const n = kept && ++kept.n;
    if (kept && kept.lines.push({ n: kept.n, text, reply, card }) > KEPT_LINES) kept.lines.shift();
    for (const ws of socks) this.send(ws, { type: "out", text, reply, card, n });
  }

  private sendStatus(playerId: string): void {
    const p = this.state!.get(playerId), socks = this.sockets().get(playerId);
    if (!p || !socks) return; // nobody to tell, so nothing counts as sent
    const msg = this.statusOf(p);
    if (!msg) return;
    for (const ws of socks) this.send(ws, msg);
    this.sendJobs(p);
  }

  private statusOf(p: Entity): StatusMsg | undefined {
    const s = this.state!;
    if (!p.stats || !p.needs || !p.player) return;
    return {
      type: "status", did: lastCommand(p)?.n ?? 0, name: p.name, hp: Math.round(p.stats.hp), maxHp: p.stats.maxHp, hunger: Math.round(p.needs.hunger),
      thirst: Math.round(p.needs.thirst), energy: Math.round(p.needs.energy ?? 100), area: s.area.name,
      zone: ZONES.find((z) => z.id === s.area.zone)?.name ?? "", level: levelFor(s, p.player.xp),
      downMinutes: minutesUntilWake(s, p, gameNow(s.config)),
      actions: actionView(s, p, gameNow(s.config)), exits: exitsView(s, p), longJourney: isLongTrip(tripOf(s, p)), travel: travelView(this.worldNow(), s, p, Date.now()), journeyStop: !!s.area.journeyStop, auto: autoView(s, p, gameNow(s.config)),
      ...(() => {
        const r = readyIn(s, p, Date.now(), gameNow(s.config));
        return { readyInMs: r.ms, readyTotalMs: r.total, readyWhy: r.why === "recovering" && reloading(p) ? "reloading" : r.why, journeyMs: journeyWait(s, p, Date.now()), ...this.newWords(p), ...this.newTargets(p), strike: strikeView(s, p, Date.now()), panel: panelView(still(s), p, gameNow(s.config), Date.now()), trade: tradeView(s, p, gameNow(s.config), Date.now()) };
      })(),
    };
  }

  /** What each player was last offered to pick from. A stall's list alone can be 30 KB, and most of what happens changes none of it. */
  private targetsSent = new Map<string, string>();

  /** Players with a heavy pack whose list is on its way: working it out takes longer than all the rest, so it follows once things are quiet for a moment. */
  private targetsDue = new Set<string>();

  private newTargets(p: Entity, later = true): { targets?: ReturnType<typeof pickerTargets> } {
    if (later && this.state!.held(p.id).length > HEAVY_PACK) {
      if (this.targetsDue.has(p.id)) return {};
      this.targetsDue.add(p.id);
      setTimeout(() => {
        this.targetsDue.delete(p.id);
        const now = this.state?.get(p.id), socks = this.sockets().get(p.id);
        if (!now || !socks) return;
        try {
          const { targets } = this.newTargets(now, false);
          if (targets) for (const ws of socks) this.send(ws, { type: "targets", targets });
        } catch (err) { console.error("targets failed", err); }
      }, TARGETS_WAIT_MS);
      return {};
    }
    const targets = pickerTargets(this.state!, p, gameNow(this.state!.config)), text = JSON.stringify(targets);
    if (this.targetsSent.get(p.id) === text) return {};
    this.targetsSent.set(p.id, text);
    return { targets };
  }

  /** The words Tab completes for each player: about half of every update, and rarely any different. */
  private wordsSent = new Map<string, string>();

  private newWords(p: Entity): { words?: string[] } {
    const words = completionWords(this.state!, p), text = words.join("\n");
    if (this.wordsSent.get(p.id) === text) return {};
    this.wordsSent.set(p.id, text);
    return { words };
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
  private sendMap(playerId: string, region?: string, hints = true): void {
    const s = this.state!;
    const p = s.get(playerId);
    if (!p) return;
    const view = mapView(this.worldNow(), p, restOf(p)?.trip.area ?? s.area.journeyStop?.origin ?? s.area.id, region);
    for (const ws of this.sockets().get(playerId) ?? []) {
      this.send(ws, { type: "map", view });
      if (hints) this.send(ws, { type: "hints", commands: commandWords(), verbs: verbTargets() });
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
        this.line(id, text, socks.get(id), id === actor || undefined, m.card);
        if (!socks.has(id)) this.missed.get(id)?.push(text);
        touched.add(id);
      }
    }
    this.save(out.events);
    // Before anything that waits on another object: a shot heard next door shouldn't hold up the shooter's buttons.
    const leaving = new Set(out.transfers.map((t) => t.entity));
    for (const id of touched) if (!leaving.has(id)) this.sendStatus(id);

    // Moves to other areas.
    let transferFailed = false;
    const stops = new Map<string, AreaDef>();
    for (const t of out.transfers) {
      const e = s.get(t.entity);
      if (!e) continue;
      this.checkpoint(e, `departure:${t.to}`);
      const bundle = s.extract(t.entity);
      // What they send meanwhile waits to see whether they've gone.
      let settled = () => {};
      if (e.player) this.departing.set(t.entity, new Promise((done) => { settled = done; }));
      const done = () => { this.departing.delete(t.entity); settled(); };
      const name = e.player ? e.id.slice(2) : undefined;
      let view: RoomView | undefined;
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
        const mine = socks.get(t.entity) ?? [];
        const ahead = mine.length > 0 && mine.every((ws) => (ws.deserializeAttachment() as Attachment | null)?.ahead);
        view = await areaStub(this.env, t.to).receive(t.to, bundle, t.dir, t.how, t.by, t.asleep || !!e.player && !e.player.online, t.journey,
          { ahead, names: { revision: this.characterNamesRevision, identities: this.characterNames } });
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
        this.line(t.entity, t.journey?.area ? "That stopping place is unavailable. Your journey continues." : "Something blocks your way. Try again in a moment.", socks.get(t.entity));
        this.save();
        done();
        this.sendStatus(t.entity);
        continue;
      }
      this.kept.delete(t.entity);
      if (name) {
        // The destination has committed. Keep a forwarding record even if updating World fails.
        this.sql.exec("INSERT INTO character_departures VALUES (?, ?, ?) ON CONFLICT(player) DO UPDATE SET destination = excluded.destination, at = excluded.at", e.id, t.to, Date.now());
        this.save();
        // If the World can't be told now, the forwarding record above puts it right when they connect.
        try { await steady(() => worldStub(this.env).setLocation(name, t.to, !t.asleep && !!e.player?.online, undefined, s.area.id)); }
        catch (err) { console.error("location not updated", err); }
        for (const ws of this.sockets().get(t.entity) ?? []) {
          if (view) this.send(ws, { type: "room", ...view });
          this.send(ws, { type: "moved" });
          ws.close(4000, "moved");
        }
      } else if (view) {
        for (const ws of socks.get(t.entity) ?? []) this.send(ws, { type: "room", ...view });
      }
      done();
      touched.delete(t.entity);
    }
    if (out.transfers.length) {
      this.save();
      for (const transfer of out.transfers) this.watchTrip(transfer.entity);
    }

    for (const r of out.host) {
      // One that fails mustn't take the rest, or the next tick, with it.
      try { await this.hostRequest(r, socks); }
      catch (err) {
        console.error(`host request ${r.type} failed`, err);
        if (actor && !FAR_AWAY.has(r.type)) this.line(actor, "That didn't come off. Try again in a moment.", socks.get(actor), true);
      }
    }
    if (transferFailed) {
      const correction = new Out(); observeTerritory(s, now, correction);
      await this.process(correction);
    }
    if (out.transfers.length || out.host.some((r) => !FAR_AWAY.has(r.type))) for (const id of touched) this.sendStatus(id);
    await this.schedule();
  }

  /** Players handed to another place, which hasn't said yet whether it has them. */
  private departing = new Map<string, Promise<void>>();

  /** Lines for people who've been shown this room but aren't connected to it yet. */
  private missed = new Map<string, string[]>();

  private async hostRequest(r: Outcome["host"][number], socks: Map<string, WebSocket[]>): Promise<void> {
    const s = this.state!;
    const world = worldStub(this.env);
    const reply = (name: string, text: string, answer?: true) => {
      const id = s.playerByName(name)?.id ?? `p:${plainName(name)}`;
      this.line(id, text, socks.get(id), answer);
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
        if (!result.ok) { reply(before, result.error ?? "Couldn't change your name. Try again.", true); break; }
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
        if (text) this.line(r.player, text, socks.get(r.player));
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
    this.line(playerId, text, this.sockets().get(playerId), true);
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
      this.line(actor.id, line, this.sockets().get(actor.id), true);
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
      : receivers.length ? (s.here().some((e) => e.attrs?.radioReply) ? 60_000 : RADIO_WATCH_MS)
      : s.fire && !s.area.outdoor ? 60_000
      : !s.area.outdoor && !s.area.safe && buildingOf(s.area.id) && campfireHere(s) ? 5 * 60_000
      : undefined;
    // Somebody on their way to whoever shot at them keeps going with nobody here to see.
    if (chase !== undefined) every = Math.min(every ?? Infinity, Math.max(250, chase));
    // A strike comes when it's due, not at the next tick after it.
    const strike = nextStrike(s, Date.now());
    if (strike !== undefined) every = Math.min(every ?? Infinity, Math.max(250, strike));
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
    if (!s.get(id)) {
      const departed = this.sql.exec<{ destination: string }>("SELECT destination FROM character_departures WHERE player = ?", id).toArray()[0];
      if (departed && await areaStub(this.env, departed.destination).hasCharacter(departed.destination, id)) {
        await worldStub(this.env).setLocation(name, departed.destination, false, undefined, s.area.id);
        return new Response("Your character has moved. Please reconnect.", { status: 409 });
      }
    }
    const entry = await steady(() => worldStub(this.env).characterEntry(name, s.area.id));
    // A session can have been routed here just before a transfer changed its location.
    // Never replace a missing veteran with a starting character (or accept an old local copy).
    if (!entry.allowed || !s.get(id) && !entry.create) {
      console.warn("character entry deferred", { player: id, area: s.area.id, routedHere: entry.allowed, present: !!s.get(id) });
      return new Response("Your character is moving or its saved state needs recovery. Please reconnect; no character was reset.", { status: 409, headers: { "Retry-After": "2" } });
    }
    let p = s.get(id);
    const created = !p;
    if (!p) {
      p = newPlayer(s, display, now, name);
      updateEntityNames(p, this.characterNames);
      this.save();
    }
    if (entry.create) await worldStub(this.env).characterCreated(name);
    if (s.get(id) !== p) return new Response("Your character has moved. Please reconnect.", { status: 409 });
    const arriving = !!p?.player?.online; // walked in from another area, rather than logging in
    // Their page says it has been shown this room already, and we remember showing it.
    const query = new URL(req.url).searchParams, page = query.get("page")?.slice(0, 40) || undefined, attempt = Number(query.get("try")) || 0;
    // Two tries by the same page can get here in the wrong order. The one it has given up on mustn't close the one it's using.
    if (page && (this.sockets().get(id) ?? []).some((ws) => { const o = ws.deserializeAttachment() as Attachment | null; return o?.page === page && (o.attempt ?? 0) > attempt; })) {
      return new Response("A newer connection has taken over.", { status: 409 });
    }
    const shown = Number(p?.attrs?.shownAt ?? 0);
    const seen = arriving && query.has("moved") && Date.now() - shown < SHOWN_MS;
    // The same page, back after losing its connection: it only needs what it missed.
    const back = arriving && p?.attrs?.transitAt === undefined && query.has("back");
    if (arriving && p.attrs?.transitAt === undefined) holdAim(s, p, Number(p.attrs?.droppedAt ?? Date.now() - UNNOTICED_MS), Date.now());
    const trouble = query.get("trouble")?.replace(/[^\w ,.:-]/g, "").slice(0, 160);
    if (trouble) console.warn("connection trouble", { player: id, area: s.area.id, trouble });
    const missed = this.missed.get(id) ?? [];
    this.missed.delete(id);
    this.jobsSent.delete(id);
    // Another page counts its commands from the start. The same one goes on from where it was, wherever that was.
    if (page ? lastCommand(p)?.page !== page : !back) (p.attrs ??= {}).lastCommand = { page: page ?? "", n: 0 } satisfies LastCommand;
    if (!seen) { this.targetsSent.delete(id); this.wordsSent.delete(id); }
    // One connection per player: close older tabs.
    for (const ws of this.sockets().get(id) ?? []) {
      if (page && (ws.deserializeAttachment() as Attachment | null)?.page === page) ws.close(4006, "Replaced");
      else ws.close(4001, "Connected elsewhere");
    }

    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    this.ctx.acceptWebSocket(server, [name]);
    const token = req.headers.get("X-Session") || undefined;
    server.serializeAttachment({ name, token, ahead: query.has("ahead") || undefined, page, attempt: page ? attempt : undefined } satisfies Attachment);
    // Loading an area can take time. Register first so a concurrent ban can close this
    // socket, then recheck access before sending gameplay or scheduling any actions.
    try {
      if (!await this.checkSignIn(server, { name, token }) || this.revokedSockets.has(server)) return new Response(null, { status: 101, webSocket: client });
    } catch {
      this.revokedSockets.add(server);
      server.close(1011, "Could not verify your session. Please reconnect.");
      return new Response(null, { status: 101, webSocket: client });
    }

    let out: Outcome;
    if (back) {
      const upTo = Number(query.get("back")) || 0;
      for (const { n, text, reply, card } of this.kept.get(id)?.lines ?? []) if (n > upTo) this.send(server, { type: "out", text, reply, card, n });
      out = new Out();
    } else if (created) {
      out = login(s, id, now, Date.now());
      out.messages.unshift({
        to: [id],
        text: `Welcome to Rebuild, ${display}. The world ended; what comes next is up to you, together.\n` +
          "Look around, talk to people, search for supplies. Type 'help' if you get stuck.",
      });
    } else if (seen) {
      out = new Out();
      out.messages.push(...missed.map((text) => ({ to: [id], text })));
    } else if (arriving) out = this.comeIn(p, now);
    else out = login(s, id, now, Date.now());
    if (p.attrs) { delete p.attrs.transitAt; delete p.attrs.shownAt; delete p.attrs.droppedAt; }
    if (trouble) out.events.push({ type: "connection", at: now, actor: id, text: `${p.name} got back in after connection trouble: ${trouble}` });
    s.touch(p);
    // They see where they are now. What the World knows follows; it isn't worth keeping them at the door for, or failing to connect over.
    this.later("arrival", this.process(out, id));
    this.autoGo(id);
    this.sendMap(id, undefined, !seen && !back);
    this.later("settling in", this.settleIn(server, p, name, arriving, back));
    // A third of a megabyte: once a page, not once a step.
    if (isAdmin(this.env, name) && !query.has("admin")) {
      this.send(server, {
        type: "admin",
        areas: allAreas().map((x) => ({ id: x.id, name: x.name, zone: x.zone ?? "" })),
        templates: Object.entries(TEMPLATES).map(([tid, t]) => ({ id: tid, kind: t.kind, name: t.name })),
      });
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  /** Walked in from another area: already announced, just show the room. */
  private comeIn(p: Entity, now: number): Outcome {
    const s = this.state!;
    // transitAt is still set while the room is described, so it leaves out a sky they've just read.
    const out = handle(s, p.id, "look", { now, realNow: Date.now() });
    const transit = p.attrs?.transitAt;
    delete p.attrs?.transitAt;
    s.touch(p);
    const woke = !!p.attrs?.woke && isAwake(p, now) && !String(p.attrs.woke).startsWith("⟦");
    const w = welcome(s, p.id, now, Date.now());
    if (transit !== undefined) (p.attrs ??= {}).transitAt = transit; // until they connect
    // What they came round to, before the room they came round in.
    out.messages.unshift(...w.messages.splice(0, woke ? 1 : 0));
    out.messages.push(...w.messages);
    out.events.push(...w.events);
    out.host.push(...w.host);
    return out;
  }

  /** The World's part of coming in: where they are, their party, friends and letters, and the next step of the way they're going. */
  private async settleIn(ws: WebSocket, p: Entity, name: string, arriving: boolean, back: boolean): Promise<void> {
    const s = this.state!, bound = headingOf(p);
    const { group, news, unread } = await worldStub(this.env).cameIn(name, s.area.id, bound && bound.area !== s.area.id ? bound : null);
    if (s.get(p.id) !== p || !p.player) return; // gone again already
    s.now = gameNow(s.config);
    if ((p.player.group ?? null) !== group) {
      if (group) p.player.group = group;
      else delete p.player.group;
    }
    const theirs = arriving ? p.player.guide?.heading : undefined;
    const out = new Out().merge(takeGuide(s, p, this.followed(p, news)));
    // Navigating somewhere ('navigate', 'goto'), or following someone who is: the next step, after the room.
    const hint = back ? undefined : headingHint(s, p) ?? guideHint(s, p, theirs);
    if (hint) out.to(p.id, hint);
    if (unread && !arriving) out.to(p.id, `You have ${unread} unread letter${unread === 1 ? "" : "s"}. ('${t("cmd", "mail")}')`);
    s.touch(p);
    await this.process(out, p.id);
    this.sendFriends(ws, news);
    if (!arriving) for (const n of news.asking) this.line(p.id, `${n} wants to be friends. ${t("cmd", `friend accept ${n}`)} or ${t("cmd", `friend decline ${n}`)}`, [ws]);
  }

  /** When each connection's sign-in was last looked at. In memory: after a sleep it's checked before anything else. */
  private signedIn = new WeakMap<WebSocket, number>();

  private async checkSignIn(ws: WebSocket, a: Attachment): Promise<boolean> {
    const last = this.signedIn.get(ws);
    this.signedIn.set(ws, Date.now());
    let ok: boolean;
    try {
      ok = await steady(() => worldStub(this.env).socketAuthorized(a.name, a.token));
    } catch (err) {
      // Couldn't ask: that's neither yes nor no.
      if (last === undefined) this.signedIn.delete(ws);
      else this.signedIn.set(ws, last);
      throw err;
    }
    if (!ok) { this.revokedSockets.add(ws); this.signedIn.delete(ws); ws.close(4003, "Please sign in again."); }
    return ok;
  }

  /** What each player has sent, one thing at a time and in order, however long the first takes to get ready. */
  private inbox = new Map<string, Promise<unknown>>();

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const a = ws.deserializeAttachment() as Attachment | null;
    if (!a) return;
    const id = `p:${a.name}`;
    // Only as far as its being done. What it stirs up elsewhere doesn't hold up the next.
    const turn = (this.inbox.get(id) ?? Promise.resolve()).then(() => this.take(ws, a, id, message));
    const quiet = turn.catch(() => {});
    this.inbox.set(id, quiet);
    try { await (await turn)?.rest; }
    catch (err) {
      console.error("message failed", err);
      this.send(ws, { type: "error", text: "The world didn't answer. Try that again." });
    } finally { if (this.inbox.get(id) === quiet) this.inbox.delete(id); }
  }

  private async take(ws: WebSocket, a: Attachment, id: string, message: string | ArrayBuffer): Promise<{ rest: Promise<unknown> } | undefined> {
    if (this.revokedSockets.has(ws)) return;
    // Commands mustn't wait on the World object: what was known a few seconds ago will do, while it's looked at again.
    const checked = this.signedIn.get(ws);
    if (checked === undefined) { if (!await this.checkSignIn(ws, a)) return; }
    else if (Date.now() - checked > SIGN_IN_FRESH_MS) this.later("sign-in check", this.checkSignIn(ws, a));
    const s = await this.load();
    if (this.revokedSockets.has(ws)) return;
    this.later("refresh", this.refresh());
    let line = typeof message === "string" ? message : new TextDecoder().decode(message), n: number | undefined;
    try {
      const m = JSON.parse(line) as { type?: string; line?: string; n?: number; id?: string; region?: string };
      // Turning their map over: nothing happens in the world.
      if (m?.type === "map") return void this.sendMap(id, String(m.region ?? ""));
      if (m?.type === "journal" || m?.type === "stories") return { rest: this.sendPages(ws, id, m.type) };
      if (m?.type === "place") return void this.sendPlace(ws, id, String(m.id ?? ""));
      if (m && typeof m === "object" && typeof m.line === "string") {
        line = m.line;
        if (typeof m.n === "number") n = m.n;
      }
    } catch {
      // Plain text is fine too (handy for an SSH bridge).
    }
    line = line.slice(0, /^(?:put|unpack) #/.test(line) ? 4000 : 500); // the pack panel names each thing it moves
    if (/^\s*(?:intel|strategy)\b/i.test(line)) this.setFlags(await steady(() => worldStub(this.env).flags(s.area.id)));
    const going = this.departing.get(id);
    if (going) await going;
    if (this.revokedSockets.has(ws)) return;
    const p = s.get(id);
    if (!p) {
      // Gone next door: their page sends again there whatever it has had no answer to.
      if (!going) ws.close(4002, "not here");
      return;
    }
    if (n !== undefined) {
      const last = lastCommand(p);
      if (a.page && last && last.page !== a.page) return; // from a page that another has taken over from
      if (a.page && last && n <= last.n) return void this.sendStatus(id); // done already: it was the answer that got lost
      (p.attrs ??= {}).lastCommand = { page: a.page ?? "", n } satisfies LastCommand;
      s.touch(p);
    }
    if (isAdmin(this.env, a.name) && isBuildCommand(line)) {
      return { rest: this.buildCommand(line, a.name).catch((err) => { console.error("build command failed", err); return "That couldn't be built just now."; }).then((text) => { this.line(id, text, this.sockets().get(id), true); this.sendStatus(id); }) };
    }
    const admin = isAdmin(this.env, a.name) ? { areaIds: allAreas().map((x) => x.id), check: () => validateWorld(allAreas(), ZONES) } : undefined;
    const struck = p.attrs?.lastAttackAt;
    let out: Outcome;
    try { out = handle(s, id, line, { now: gameNow(s.config), realNow: Date.now(), admin, trips: "start" }); }
    catch (err) {
      console.error("command failed", line, err);
      out = new Out().to(id, "Something went wrong with that, and it may not have worked.");
    }
    // A move that's waiting its turn goes on waiting through a drink or a word. Another blow, or going somewhere, takes its place.
    if (CALLS_OFF.test(line) || p.attrs?.lastAttackAt !== struck || tripOf(s, p) || out.transfers.some((t) => t.entity === id)) this.holdNext(id);
    this.lineUp(out, id);
    for (const ev of out.events) if (ev.type === "admin") console.log(ev.text);
    this.watchTrip(id); // the clock is running, whatever else has to be asked
    this.autoGo(id);
    return { rest: this.process(out, id).then(() => this.watchTrip(id)) };
  }

  /** Ready for somebody on their way here: loaded, with today's weather. */
  async warm(areaId: string): Promise<void> {
    await this.load(areaId);
    await this.refresh();
  }

  private warmNext(trip: Trip): void {
    const to = trip.destination;
    if (to && to !== this.state!.area.id && getArea(to)) this.later("warming", areaStub(this.env, to).warm(to));
  }

  /** Players on their way out of here, and when they'll be gone. In memory: the tick picks up any trip that lost its timer. */
  private underWay = new Map<string, { until: number; timer: ReturnType<typeof setTimeout>; warm?: ReturnType<typeof setTimeout>; with: string[] }>();

  private watchTrip(id: string): void {
    const s = this.state!;
    const trip = ownTrip(s, s.get(id)), had = this.underWay.get(id);
    if (had?.until === trip?.until) return;
    if (had) { clearTimeout(had.timer); clearTimeout(had.warm); }
    this.underWay.delete(id);
    const along = trip ? s.onlinePlayers().filter((p) => p.id !== id && tripOf(s, p) === trip).map((p) => p.id) : [];
    if (trip) {
      const timer = setTimeout(() => {
        this.underWay.delete(id);
        this.process(endOfTrip(s, id, { now: gameNow(s.config), realNow: Date.now() }), id).then(() => { this.watchTrip(id); this.autoGo(id); }).catch((err) => console.error("trip failed", err));
      }, Math.max(0, trip.until - Date.now()));
      const early = trip.until - Date.now() - WARM_MS;
      const warm = early > 0 ? setTimeout(() => this.warmNext(trip), early) : undefined;
      if (!warm) this.warmNext(trip);
      this.underWay.set(id, { until: trip.until, timer, warm, with: along });
    }
    // Whoever's coming along sees the same bar, or sees it go.
    for (const p of new Set([...along, ...(had?.with ?? [])])) this.sendStatus(p);
  }

  /** When people travelling by itself (auto-travel.ts) do the next thing. In memory: connecting and the tick both set it going again. */
  private autos = new Map<string, ReturnType<typeof setTimeout>>();

  private autoGo(id: string, wait?: number): void {
    const s = this.state!, p = s.get(id);
    if (!p || this.autos.has(id) || !autoOn(p) || !p.player?.online || tripOf(s, p) || !this.sockets().has(id)) return;
    this.autos.set(id, setTimeout(() => {
      this.autos.delete(id);
      const ctx = { now: gameNow(s.config), realNow: Date.now() };
      if (!s.get(id) || !this.sockets().has(id)) return;
      const { out, again } = autoTurn(s, id, ctx);
      this.watchTrip(id);
      this.process(out, id).then(() => { this.watchTrip(id); if (again !== undefined) this.autoGo(id, again); }).catch((err) => console.error("auto travel failed", err));
    }, wait ?? autoWait(s, p)));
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

  async webSocketClose(ws: WebSocket, code: number): Promise<void> {
    await this.disconnected(ws, LEFT.has(code));
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.disconnected(ws, false);
  }

  private async disconnected(ws: WebSocket, left: boolean): Promise<void> {
    const a = ws.deserializeAttachment() as Attachment | null;
    if (!a) return;
    const s = await this.load();
    const id = `p:${a.name}`;
    const stillHere = (this.sockets().get(id) ?? []).some((x) => x !== ws && x.readyState === WebSocket.OPEN);
    const p = s.get(id);
    if (stillHere || !p) return;
    this.later("connection activity", Promise.resolve().then(() => worldStub(this.env).connectionChanged(a.name, s.area.id, false)));
    if (left) await this.leave(p);
    else if (p.player?.online && p.attrs?.transitAt === undefined) await this.dropped(p); // in transit: an old connection from the last time they were here
  }

  /** Cut off, perhaps for a second. They're still here until the alarm finds they've been gone too long. */
  private async dropped(p: Entity): Promise<void> {
    if (p.attrs?.droppedAt !== undefined) return;
    (p.attrs ??= {}).droppedAt = Date.now();
    this.state!.touch(p);
    await this.schedule();
  }

  /** Gone: say so, and let them rest until they're back. */
  private async leave(p: Entity): Promise<void> {
    const s = this.state!;
    this.missed.delete(p.id);
    this.kept.delete(p.id);
    delete p.attrs?.droppedAt;
    const out = logout(s, p.id, gameNow(s.config), Date.now());
    await worldStub(this.env).setLocation(p.id.slice(2), s.area.id, false, undefined, s.area.id);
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
    this.later("refresh", this.refresh()); // the weather report mustn't hold up a fight
    const now = gameNow(s.config);
    try { await this.beatOnce(s, now); }
    finally { await this.schedule(); } // whatever went wrong, there's a next time
  }

  private async beatOnce(s: AreaState, now: number): Promise<void> {
    // Players who left for here but never connected (closed the tab mid-move), or were cut off and haven't come back.
    const socks = this.sockets();
    for (const p of s.onlinePlayers()) {
      if (socks.has(p.id)) continue;
      const transit = p.attrs?.transitAt as number | undefined, since = transit ?? p.attrs?.droppedAt as number | undefined;
      if (since === undefined) await this.dropped(p); // a restart takes the connections with it and tells nobody
      else if (Date.now() - since > (transit === undefined ? DROP_GRACE_MS : TRANSIT_GRACE_MS)) await this.leave(p);
    }
    await this.process(tick(s, now, Date.now()));
    // Durable deadlines survive a disconnected socket or a hibernated object losing its JS timer.
    for (const p of s.here()) {
      const trip = ownTrip(s, p);
      if (trip && trip.until <= Date.now()) await this.process(endOfTrip(s, p.id, { now, realNow: Date.now() }), p.id);
      if (trip) this.watchTrip(p.id);
      this.autoGo(p.id);
    }
  }

  // ---------- RPC from other areas and the world ----------

  /** Existing state only: discovery never respawns NPCs or refills searched supplies. */
  async journeyScene(areaId: string): Promise<{ area: AreaDef; description: string } | undefined> {
    const s = await this.load(areaId);
    s.now = gameNow(s.config);
    return s.area.journeyStop && !s.area.journeyStop.closed ? { area: s.area, description: journeySceneDescription(s) } : undefined;
  }

  /** Read-only presence check used to repair a stale login route after a committed handoff. */
  async hasCharacter(area: string, id: string): Promise<boolean> {
    return !!(await this.load(area)).get(id)?.player;
  }

  /** Load an offline character's area and acknowledge only a durably applied recovery. */
  async characterRecoveryApplied(area: string, id: string, recovery: string): Promise<boolean> {
    await this.load(area);
    const row = this.sql.exec<{ data: string }>("SELECT data FROM entities WHERE id = ?", id).toArray()[0];
    const markers = row && (JSON.parse(row.data) as Entity).attrs?.progressRecoveries;
    return Array.isArray(markers) && markers.includes(recovery);
  }

  /** A player or NPC arrives from another area. */
  async receive(areaId: string, bundle: Entity[], dir?: Direction, how?: "dragged" | "thrown" | "fallen" | "ridden" | "rescued", by?: string, asleep?: boolean, journey?: import("../engine/types").Transfer["journey"], from: { ahead?: boolean; names?: { revision: number; identities: CharacterIdentity[] } } = {}): Promise<RoomView | undefined> {
    const s = await this.load(areaId, journey?.area);
    // Whoever they are now is known where they came from; we may have been asleep.
    if (from.names) this.takeNames(from.names);
    else await this.syncCharacterNames();
    if (s.area.journeyStop?.closed) throw new Error("This journey stop has been left behind.");
    if (s.area.journeyStop) await worldStub(this.env).registerJourneyStop(s.area, bundle.some(e => !!e.player) || s.here().some(e => !!e.player));
    const directory = nameDirectory(this.characterNames);
    for (const entity of bundle) updateEntityNames(entity, this.characterNames, directory);
    const existing = bundle[0]?.player && s.get(bundle[0].id);
    if (existing) {
      this.checkpoint(existing, "arrival-conflict");
      console.error("refused to overwrite existing character", { player: existing.id, area: s.area.id });
      throw new Error("A character with this account is already saved here; refusing to overwrite it.");
    }
    const root = s.receive(bundle);
    if (!root) return;
    if (root.player) this.sql.exec("DELETE FROM character_departures WHERE player = ?", root.id);
    delete root.attrs?.droppedAt;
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
    this.save(); // they're ours from here on: if that can't be kept, they go back
    if (!from.ahead || !root.player || asleep) {
      // Once committed, a failed secondary notification must not tell the source to restore a duplicate.
      try { await this.process(out); } catch (error) { console.error("post-arrival processing failed", error); }
      return;
    }
    // Their page is waiting: show them in now. What this stirs up elsewhere goes on behind them.
    this.later("arrival", this.process(out));
    const lines: string[] = [];
    this.missed.set(root.id, lines);
    this.later("arrival", this.process(this.comeIn(root, gameNow(s.config))));
    this.kept.delete(root.id); // on their screen already, not something to catch up on
    (root.attrs ??= {}).shownAt = Date.now();
    s.touch(root);
    this.targetsSent.delete(root.id);
    this.wordsSent.delete(root.id);
    return { lines: lines.splice(0), status: this.statusOf(root) };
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
    for (const n of names) {
      const id = s.playerByName(n)?.id ?? `p:${plainName(n)}`;
      this.line(id, text, socks.get(id));
    }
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
    this.checkpoint(p, `relocate:${to}`);
    const bundle = s.extract(id);
    try {
      await areaStub(this.env, to).receive(to, bundle);
    } catch (err) {
      console.error("relocate failed", err);
      s.receive(bundle, { resumeStay: true });
      this.save();
      return false;
    }
    this.sql.exec("INSERT INTO character_departures VALUES (?, ?, ?) ON CONFLICT(player) DO UPDATE SET destination = excluded.destination, at = excluded.at", id, to, Date.now());
    this.save();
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
    for (const p of s.onlinePlayers()) this.line(p.id, text, socks.get(p.id));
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
