/**
 * How strong each faction is, for the whole world: one number (0..100) per faction, shared by every
 * player, kept on that faction's own plot (PlotDef.power) and moved by what people do.
 *
 * - Anything done for a faction adds to it: jobs, runs, shared efforts, shifts (`lend`). Anything
 *   done against it takes away, and so does killing its people.
 * - Places it holds and stories that went its way (PlotStage.holds) set the level it drifts to.
 * - A share of all help puts down roots, and stays.
 *
 * The plot's stages are what the faction is like at each strength, so everything a plot can do to
 * the world (story.ts) is open to them. Players never see the number: they see patrols, prices,
 * notices and what people say. This is not standing (factions.ts), which is what a faction thinks of
 * one player.
 */
import type { PlotDef, PlotState } from "./quests";
import { AreaState, Out } from "./state";
import type { Entity, GameEvent } from "./types";

const DAY = 24 * 3_600_000;

export const POWER = {
  /** Where a faction settles with nothing to its name. */
  base: 30,
  /** Points a game day it drifts toward the level it can keep up. */
  drift: 1.5,
  /** How much of any help stays for good, and the most that can. */
  roots: 0.3,
  rootsMax: 25,
  /** Strength for each point of standing a job earns, and each point of a shared effort's. */
  perStanding: 0.2,
  perAid: 0.5,
  /** A paid shift for them. */
  shift: 0.4,
  /** Losing one of its people to a player. */
  killed: -0.7,
  /** The most one player can add to or take from one faction in a game day. */
  perDay: 12,
};

export interface PowerState {
  n: number;
  at: number;
  rooted: number;
  /** What each player has moved it by today. */
  today?: { day: number; by: Record<string, number> };
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const round = (n: number) => Math.round(n * 1000) / 1000;

export const startPower = (now: number): PowerState => ({ n: POWER.base, at: now, rooted: 0 });

/** What each faction can count on from the way every story stands. */
export function backing(plots: Record<string, PlotDef>, states: Record<string, PlotState>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, def] of Object.entries(plots)) {
    for (const [f, n] of Object.entries(def.stages[states[id]?.stage ?? ""]?.holds ?? {})) out[f] = (out[f] ?? 0) + n;
  }
  return out;
}

/** Bring a faction's strength up to now. */
export function settle(p: PowerState, now: number, back: number): PowerState {
  const to = clamp(POWER.base + p.rooted + back, 0, 100), by = Math.max(0, now - p.at) / DAY * POWER.drift;
  return { ...p, n: round(p.n < to ? Math.min(to, p.n + by) : Math.max(to, p.n - by)), at: Math.max(now, p.at) };
}

/** One player's help or harm, up to what one person can do in a day. Returns what it came to. */
export function push(p: PowerState, name: string, points: number): { power: PowerState; came: number } {
  const day = Math.floor(p.at / DAY), by = p.today?.day === day ? p.today.by : {};
  const used = by[name] ?? 0, to = clamp(used + points, -POWER.perDay, POWER.perDay), came = round(to - used);
  return {
    came,
    power: { ...p, n: round(clamp(p.n + came, 0, 100)), rooted: round(clamp(p.rooted + came * POWER.roots, 0, POWER.rootsMax)), today: { day, by: { ...by, [name]: round(to) } } },
  };
}

/** What an event does to a faction's strength, and who did it. */
export function powerOf(ev: GameEvent | undefined, faction: string): { name: string; points: number } | undefined {
  if (ev?.type === "power") {
    const points = Number((ev.data?.by as Record<string, number> | undefined)?.[faction] ?? 0), name = String(ev.data?.name ?? "");
    return points && name ? { name, points } : undefined;
  }
  const credit = ev?.type === "death" && ev.data?.faction === faction ? (ev.data.credit as string[] | undefined) : undefined;
  return credit?.length ? { name: credit[0]!.replace(/^p:/, ""), points: POWER.killed } : undefined;
}

/** A player has done something for these factions, or against them: tell the world. */
export function lend(me: Entity, by: Record<string, number> | undefined, times: number, out: Out, now: number): void {
  const sums = Object.fromEntries(Object.entries(by ?? {}).map(([id, n]) => [id, round(n * times)] as const).filter(([, n]) => n));
  if (!me.player || !Object.keys(sums).length) return;
  out.event({ type: "power", at: now, actor: me.id, text: `${me.name} moved ${Object.keys(sums).join(", ")}`, data: { by: sums, name: me.name.toLowerCase() } });
}

/** How strong a faction is as an area sees it: 0 (hard up) to 3 (at its height). */
export const powerLevel = (s: AreaState, faction: string): number => Number(s.worldFlags[`power:${faction}`] ?? 1);
