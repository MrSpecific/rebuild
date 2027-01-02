import type { StrikeView } from "../engine/ways";
import type { AreaDO } from "./area-do";
import type { WorldDO } from "./world-do";
import { DEFAULT_CONFIG, withConfig, type GameConfig } from "../engine/config";
import { initializeWorld, setZoneCoords } from "../world/world";
import type { MapView, PlaceCard } from "../world/map";
import type { PanelView } from "../engine/ui";
import type { JobsView, JournalView, StoryView } from "../engine/journal-view";
import type { ActionView } from "../engine/actions";
import type { ExitView, NpcTradeView } from "../engine/commands";
import type { TradeView } from "../engine/trade";
import type { FriendsView } from "../engine/friends";
import type { FriendOverviewResult } from "../engine/friend-overview";
import type { EmailConfig } from "./email";

export interface Env extends EmailConfig {
  AREA: DurableObjectNamespace<AreaDO>;
  WORLD: DurableObjectNamespace<WorldDO>;
  ASSETS: Fetcher;
  WEATHER?: string;
  TIDES?: string;
  OLDTOWN_COORDS?: string;
  RIVERSIDE_COORDS?: string;
  CONFIG_JSON?: string;
  /** Comma-separated account names with admin powers. Empty = no admins. */
  ADMINS?: string;
  /** Secret: Anthropic API key for the game master. Unset = offline fallback. How to set it: README, "Game master key and budget". */
  ANTHROPIC_API_KEY?: string;
}

export function isAdmin(env: Env, name: string): boolean {
  return (env.ADMINS ?? "").split(",").map((n) => n.trim().toLowerCase()).filter(Boolean).includes(name.toLowerCase());
}

let configured = false;
let config: GameConfig = DEFAULT_CONFIG;

/** Apply env settings once per isolate. */
export function setup(env: Env): GameConfig {
  initializeWorld();
  if (configured) return config;
  configured = true;
  for (const [zone, v] of [["oldtown", env.OLDTOWN_COORDS], ["riverside", env.RIVERSIDE_COORDS]] as const) {
    const m = v ? /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(v) : null;
    if (m) setZoneCoords(zone, Number(m[1]), Number(m[2]));
  }
  if (env.CONFIG_JSON) {
    try {
      config = withConfig(JSON.parse(env.CONFIG_JSON));
    } catch {
      console.warn("CONFIG_JSON is not valid JSON; using defaults");
    }
  }
  return config;
}

/** Game time: real time sped up by config.time.scale. */
export function gameNow(cfg: GameConfig, realMs = Date.now()): number {
  return Math.floor(realMs * cfg.time.scale);
}

export function worldStub(env: Env) {
  return env.WORLD.get(env.WORLD.idFromName("world"));
}

export function areaStub(env: Env, areaId: string) {
  return env.AREA.get(env.AREA.idFromName(areaId));
}

/** Messages the server sends over the WebSocket. */
export type ServerMsg =
  /** reply: part of the answer to this player's own command (else something that happened). */
  | { type: "out"; text: string; reply?: boolean; /** An item's details, for the page to lay out. */ card?: import("../engine/item-card").ItemCard; /** Goes up with every line: a page that lost its connection says the last it had (?back=), and gets the rest. */ n?: number }
  | { type: "targets"; /** What there is to pick from, when it takes too long to work out to keep a status waiting. */ targets: Record<string, { label: string; fill: string; then?: string }[]> }
  | { type: "status"; /** The last of this page's commands that has been carried out here, by the number it gave it. */ did: number; name: string; hp: number; maxHp: number; hunger: number; thirst: number; energy: number; area: string; zone: string; level: number; downMinutes: number; readyInMs: number; readyTotalMs: number; readyWhy: string; longJourney?: boolean; travel?: import("../world/map").TravelView; journeyStop?: boolean; /** Travelling by itself, or paused. */ auto?: import("../engine/auto-travel").AutoView; /** Until they can make another long journey. */ journeyMs: number; /** Left out, like the targets, when they are the same as last time. */ words?: string[]; /** Left out when they're the same as last time. */ targets?: Record<string, { label: string; fill: string; then?: string }[]>; strike: StrikeView; panel: PanelView; actions: ActionView; exits: ExitView[]; trade?: NpcTradeView | TradeView }
  | { type: "map"; view: MapView }
  /** Their friends and party, whenever one of them comes, goes or moves. */
  | { type: "friends"; view: FriendsView }
  | { type: "friend-overview"; name: string; result: FriendOverviewResult }
  | { type: "friend-message"; name: string; mode: "message" | "radio"; message: string; ok: boolean; text: string }
  /** What they know of one place on it, when they ask ({ type: "place", id }). */
  | { type: "place"; card: PlaceCard }
  | { type: "hints"; commands: string[]; verbs: Record<string, string> }
  | { type: "admin"; areas: { id: string; name: string; zone: string }[]; templates: { id: string; kind: string; name: string }[] }
  /** Jobs, promises and debts they have on, whenever that changes. */
  | ({ type: "jobs" } & JobsView)
  /** Asked for by the Journal panel ({ type: "journal" }, { type: "stories" }). */
  | { type: "journal"; view: JournalView }
  | { type: "stories"; stories: StoryView[] }
  /** The next room, ahead of "moved": only for pages that connect with ?ahead, which then say ?moved and aren't told twice. */
  | { type: "room"; lines: string[]; status?: Extract<ServerMsg, { type: "status" }> }
  | { type: "moved" }
  | { type: "error"; text: string };
