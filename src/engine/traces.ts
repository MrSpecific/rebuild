/**
 * Traces: what people have done to a place that isn't an item, a writing or an authored puzzle.
 * A smashed windscreen, coins in a fountain, a lit lantern, a tree picked bare. Everyone sees them,
 * they're saved with the area, and they fade on their own (someone sweeps up; the apples grow back).
 */
import type { AreaState } from "./state";
import type { Entity } from "./types";

export interface Trace {
  at: number;
  /** Game time it stops being true. */
  until: number;
  /** How many: coins in the water, apples taken. */
  n?: number;
  by?: string;
  /** Added when you look at the scenery itself. */
  look?: string;
  /** Added to the room's description. */
  note?: string;
  /** Things left here: a letter in the box, whatever fell down the shaft. Kept whole, so they come back as they were. */
  items?: Entity[];
  /** Who or what it was about, for the marks scenes.ts keeps. */
  who?: string;
  /** Observed source and surface conditions when blood was deposited. */
  blood?: { activity: "fight" | "butcher" | "skin" | "knockout"; subject?: string; people: number; snowCm: number };
  /** Rain exposure already applied to an outdoor stain. */
  weathering?: { at: number; rainHours: number };
  /** What each person added, for things several people make: a mural, a pot of stew, a heave. */
  parts?: Part[];
}

export interface Part { what: string; by: string; at: number; food?: { nutrition: number; water: number; energy: number } }

const MAX_TRACES = 80;

export function traceKey(scenery: string, what: string): string {
  return `${scenery}:${what}`;
}

export function traceOf(s: AreaState, scenery: string, what: string, now = s.now): Trace | undefined {
  const t = s.traces[traceKey(scenery, what)];
  return t && t.until > now ? t : undefined;
}

export function leaveTrace(s: AreaState, scenery: string, what: string, trace: Trace): Trace {
  for (const [k, t] of Object.entries(s.traces)) if (t.until <= trace.at) delete s.traces[k];
  const keys = Object.keys(s.traces);
  // Full up: the soonest to fade goes, but not things people left for each other.
  const rank = (k: string) => (s.traces[k]!.items?.length ? Infinity : s.traces[k]!.until);
  if (keys.length >= MAX_TRACES) delete s.traces[keys.sort((a, b) => rank(a) - rank(b) || s.traces[a]!.until - s.traces[b]!.until)[0]!];
  return (s.traces[traceKey(scenery, what)] = trace);
}

/** Lines to add when someone looks at this scenery. */
export function traceLooks(s: AreaState, scenery: string, now = s.now): string[] {
  return Object.entries(s.traces).filter(([k, t]) => k.startsWith(`${scenery}:`) && t.until > now && t.look).map(([, t]) => t.look!);
}

/** Lines for the room's description. */
export function traceNotes(s: AreaState, now = s.now): string[] {
  return [...new Set(Object.values(s.traces).filter((t) => t.until > now && t.note).map((t) => t.note!))];
}

/** A lantern or some candles somebody lit. */
export function litTrace(s: AreaState, now = s.now): boolean {
  return Object.entries(s.traces).some(([k, t]) => k.endsWith(":lit") && t.until > now);
}
