/**
 * How light it is, and what from.
 *
 * Everything starts with the sky: the sun, or the moon by its phase, less whatever cloud is in
 * front of it. Each room then lets in some share of that (`glazing`): all of it outdoors, most of it
 * under a skylight or behind a wall of glass, a little through ordinary windows, none in a cellar.
 * So a mall is easy to get about in on a clear night with a good moon, and black under cloud or at
 * the new moon; an ordinary room is black most nights. Fires, lamps and people who live there make
 * their own light. Numbers are in `config.light`.
 */
import { headlights } from "./transport";
import { can } from "./capabilities";
import { HOUR } from "./config";
import { dayCycle } from "./daylight";
import { fireHere } from "./interact";
import { underground } from "./shelter";
import { type AreaState, isAlive, isAwake } from "./state";
import { litTrace } from "./traces";
import type { AreaDef, Entity } from "./types";

const ANIMALS = ["prey", "predator", "livestock"];

/** How a room is lit from outside. */
export type Glazing = "open" | "skylit" | "windows" | "few" | "none";
export type LightLevel = "clear" | "dim" | "dark";
export type LightSource = "sun" | "moon" | "fire" | "lamp" | "carried" | "lightning";

export interface Light {
  level: LightLevel;
  /** What you're seeing by. Unset in the dark. */
  from?: LightSource;
  /** Shut in with no light at all: you can't see your own hands. Never true out of doors. */
  pitch: boolean;
  /** What the sky alone gives here, 0 to 1. */
  sky: number;
  glazing: Glazing;
}

const SKYLIT = /\b(skylights?|atrium|glass (?:hall|roof|cab|pyramid)|glass on (?:two|three|four|all|every) sides?|walls? of glass|glass walls|floor-to-ceiling windows|sloping blue glass|greenhouse|conservatory|rotunda|shopping mall|louvres on four sides)\b/i;
const FEW = /\b(cellar|basement|crypt|bunker|vault|tunnels?|boxcar|trailer|warehouse|steel shed|boiler room|stairwell|corridor|hallway|aisles|auditorium|movie palace|half-dark|dim|dimness|parking garage|garages|stockroom|stacks|projection booth|service alcove|engine bays?)\b/i;

/** How much of the sky gets in, from what the room says about itself unless `AreaDef.light` says. */
export function glazingOf(a: AreaDef): Glazing {
  if (a.dark) return "none";
  if (a.light) return a.light;
  if (a.outdoor) return "open";
  const text = `${a.name}. ${a.desc}`;
  if (underground(a)) return "few";
  return SKYLIT.test(text) ? "skylit" : FEW.test(text) ? "few" : "windows";
}

// ---------- The sky ----------

/** The moon goes round in 29.5 game days. 0 is new, 0.5 full. */
export const moonPhase = (now: number): number => ((now / (24 * HOUR) + 17) / 29.53) % 1;
/** How much of its face is lit, 0 to 1. */
export const moonlit = (now: number): number => (1 - Math.cos(2 * Math.PI * moonPhase(now))) / 2;

export function moonText(now: number): string {
  const p = moonPhase(now);
  return p < 0.04 || p > 0.96 ? "There's no moon tonight." : p < 0.2 ? "A thin new moon hangs low." : p < 0.3 ? "Half a moon is up." : p < 0.46 ? "The moon is most of the way to full."
    : p < 0.54 ? "The moon is full." : p < 0.7 ? "The moon is a little past full." : p < 0.8 ? "Half a moon is up, on the wane." : "An old thin moon is up.";
}

/** Light from the sky, 0 to 1: a clear noon is 1, a clear full moon about a third. */
export function skyLight(s: AreaState, now: number): number {
  const cfg = s.config.light, cycle = dayCycle(now), w = s.weather;
  const category = w ? cfg.cloud[w.condition] ?? 1 : 1;
  const cloud = w?.cloudCoverPct === undefined ? category : Math.min(
    ["clear", "cloudy", "heatwave"].includes(w.condition) ? 1 : category,
    1 - Math.max(0, Math.min(100, w.cloudCoverPct)) / 100 * (1 - (cfg.cloud.cloudy ?? 0.3)),
  );
  if (!cycle.dark) return (cycle.phase === "day" ? 1 : cfg.twilight) * (0.5 + cloud / 2);
  return (cfg.stars + cfg.moon * moonlit(now)) * cloud;
}

// ---------- The room ----------

/** Rooms where a lamp or a fire is always going, by their tags or by what they say. */
const KEPT = /\b(lanterns|battery lamps|under a lamp|candles (?:in|on)|bodies and candles|fire going|forge glows|ring of chairs around a fire pit|wood ?stove|a stove, bedrolls|it's hot as summer|open again|people (?:sit|come here|live here|read here)|someone's home|control room with banks of dials|keeps a fire)\b/i;

export function keptLit(a: AreaDef): boolean {
  if (a.dark && !a.tags?.includes("lit") && !a.tags?.includes("fire")) return false;
  return !!a.tags?.some((t) => t === "lit" || t === "fire") || !a.outdoor && (!!a.safe || KEPT.test(a.desc));
}

export function lightNow(s: AreaState, now = s.now): Light {
  const cfg = s.config.light, a = s.area, glazing = glazingOf(a), cycle = dayCycle(now);
  const sky = skyLight(s, now) * cfg.glazing[glazing];
  if (s.weather?.condition === "storm" && (s.interactionClock["weather:flashUntil"] ?? 0) > now && cfg.glazing[glazing] > 0) {
    return { level: "clear", from: "lightning", pitch: false, sky: Math.max(sky, cfg.clear), glazing };
  }
  // However grim the weather, daytime is daytime for anywhere with a window.
  const natural: LightLevel = sky >= cfg.clear ? "clear" : sky >= cfg.dim || !cycle.dark && glazing !== "none" ? "dim" : "dark";
  const made = natural === "clear" && !cycle.dark ? undefined : madeLight(s, now);
  if (made && natural !== "clear") return { level: "clear", from: made, pitch: false, sky, glazing };
  if (natural === "dark") return { level: "dark", pitch: !a.outdoor || !!a.dark, sky, glazing };
  return { level: natural, from: cycle.dark ? "moon" : "sun", pitch: false, sky, glazing };
}

/** Light somebody made. */
function madeLight(s: AreaState, now: number): LightSource | undefined {
  const a = s.area, here = s.here();
  if (fireHere(s)) return "fire";
  if (keptLit(a) || litTrace(s, now)) return "lamp";
  if (here.some((i) => i.kind === "item" && can(i, "light"))) return "lamp";
  if (here.some((p) => p.kind === "player" && p.player?.online && s.outOrWorn(p.id).some((i) => can(i, "light")))) return "carried";
  if (headlights(s)) return "carried";
  // People who mean no harm don't sit about in the dark. The ones who do mean harm might.
  if (!a.outdoor && !a.dark && here.some((e) => e.npc && !ANIMALS.includes(e.npc.role ?? "") && e.npc.temper !== "aggressive" && isAlive(e) && isAwake(e, now) && !e.conditions?.bound && !e.concealment)) return "lamp";
  return undefined;
}

/** Whether carrying a light gives somebody away: it's dark but for that. */
export function darkOtherwise(s: AreaState, now: number): boolean {
  const l = lightNow(s, now);
  return l.level === "dark" || l.from === "carried";
}

/** What the sky is doing, from in here. */
export function skyFrom(s: AreaState, now: number, line: string): string | undefined {
  const l = lightNow(s, now);
  if (l.glazing === "skylit") return `Up through the glass: ${line}`;
  if (l.glazing === "windows") return `Out of the window: ${line}`;
  return undefined;
}

// ---------- In the pitch dark ----------

/** Somebody you can place in the pitch dark: friends, whoever you came to blows with, your own animals. */
export function knownInDark(s: AreaState, me: Entity, e: Entity): boolean {
  return s.groupmatesHere(me).some((p) => p.id === e.id) || e.npc?.owner === me.name || e.attrs?.target === me.id || me.attrs?.target === e.id || (me.attrs?.dialog as { with?: string } | undefined)?.with === e.id;
}

/** What to call somebody you can only hear. Undefined when you know who it is. */
export function voiceInDark(s: AreaState, me: Entity, e: Entity, now: number): string | undefined {
  if (!lightNow(s, now).pitch || knownInDark(s, me, e)) return undefined;
  return e.kind === "player" || !ANIMALS.includes(e.npc?.role ?? "") ? "somebody" : "something";
}
