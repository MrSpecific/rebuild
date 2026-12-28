/** Private, factual player history. Travels with the character; never inferred from chat. */
import { HOUR } from "./config";
import { isAlive, isAwake, type AreaState, type Out } from "./state";
import { onJourney } from "./trips";
import { mulberry32 } from "./rng";
import type { EncounterSubject } from "./encounters";
import type { Entity, GameEvent } from "./types";

export type ActivityKind = "hunting" | "killing" | "butchering" | "cooking" | "crafting" | "helping" | "trading" | "exploring";
export interface ActivityFact {
  id: string; at: number; area: string; place: string; kind: ActivityKind;
  text: string; subject?: EncounterSubject; template?: string;
  /** Identifying witnesses captured at the event, not inferred later from proximity. */
  witnesses?: string[];
}
export interface PlayerHistory {
  facts: ActivityFact[];
  seen: string[];
  total: number;
  checked: number;
  lastCheckReal?: number;
  lastBeatReal?: number;
  /** One event cannot produce an endless procession of bereaved relatives or job offers. */
  used: string[];
}
const LIMIT = 64, AGE = 30 * 24 * HOUR;
export const activityHistory = (p: Entity): PlayerHistory | undefined => p.player?.activity;
const clean = (text: string) => text.replace(/[⟦⟧]/g, "").slice(0, 240);

/** Only completed engine events count. Looking, chatting, misses and raw input don't. */
export function recordPlayerActivity(s: AreaState, events: readonly GameEvent[]): void {
  for (const e of events) {
    const p = s.get(e.type === "give" && e.data?.trade === "buy" ? e.target : e.actor);
    if (!p?.player || p.attrs?.afar || e.data?.gm || e.type === "gm") continue;
    const target = s.get(e.target), subject = e.data?.subject as EncounterSubject | undefined;
    let kind: ActivityKind | undefined;
    if (e.type === "death" && e.data?.cause === "killed" && subject && !subject.id.startsWith("p:")) kind = subject.animal ? "hunting" : "killing";
    else if (e.type === "craft") kind = e.data?.action === "butcher" || e.data?.action === "skin" ? "butchering" : target?.food ? "cooking" : "crafting";
    else if (e.type === "aid" || e.type === "free") kind = "helping";
    else if (e.type === "give" && e.data?.trade) kind = "trading";
    else if (e.type === "give" && target?.npc && !e.data?.wage) kind = "helping";
    else if (e.type === "enter" && !s.area.journeyStop) kind = "exploring";
    if (!kind) continue;
    const h = p.player.activity ??= { facts: [], seen: [], total: 0, checked: 0, used: [] };
    const id = `${s.area.id}:${e.type}:${e.at}:${e.actor}:${e.target ?? ""}:${String(e.data?.action ?? "")}`;
    if (h.seen.includes(id)) continue;
    // Returning through the same doorway doesn't manufacture exploration experience.
    if (kind === "exploring" && h.facts.some(f => f.kind === kind && f.area === s.area.id)) continue;
    h.seen = [...h.seen, id].slice(-128);
    h.facts = [...h.facts.filter(f => e.at - f.at <= AGE), {
      id, at: e.at, area: s.area.id, place: s.area.name, kind, text: clean(e.text),
      ...(subject ? { subject: structuredClone(subject) } : {}),
      ...(e.type === "death" ? { witnesses: Array.isArray(e.data?.witnesses) ? [...e.data.witnesses] as string[] : [] } : {}),
      ...(target?.template ? { template: target.template } : {}),
    }].slice(-LIMIT);
    h.total++;
    s.touch(p);
  }
}

export function activityContext(p: Entity, now: number) {
  const h = activityHistory(p), facts = h?.facts.filter(f => now - f.at <= AGE) ?? [];
  const counts = new Map<ActivityKind, number>();
  for (const f of facts) counts.set(f.kind, (counts.get(f.kind) ?? 0) + 1);
  return {
    patterns: [...counts].map(([kind, count]) => ({ kind, count })).sort((a, b) => b.count - a.count),
    recent: facts.slice(-12),
    /** Kept separate so a busy crafter's unresolved death doesn't vanish from context immediately. */
    leads: facts.filter(f => !h?.used.includes(f.id)).filter(f => f.kind === "killing" && f.witnesses?.length).slice(-3),
    used: h?.used ?? [],
  };
}

export function activityChance(p: Entity, now: number, base: number): number {
  const strongest = activityContext(p, now).patterns[0]?.count ?? 0;
  return Math.min(0.65, Math.max(0, base) + Math.max(0, strongest - 2) * 0.035);
}

/** A separate, reproducible draw so enabling story prompts never changes combat or loot rolls. */
export function activityDraw(p: Entity): number {
  let seed = 2166136261;
  for (const char of `personal:${p.id}:${activityHistory(p)?.total ?? 0}`) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  return mulberry32(seed).next();
}

/** Check once per batch of new deeds, never once per idle tick. All timers survive reconnects. */
export function considerPersonalMoment(s: AreaState, p: Entity, now: number, realNow: number, out: Out): void {
  const cfg = s.config.gm, h = activityHistory(p);
  if (!cfg.enabled || cfg.activityChance <= 0 || !h || h.total - h.checked < cfg.activityMinActions) return;
  if (!h.facts.some(f => now >= f.at && now - f.at <= AGE && !h.used.includes(f.id))) return;
  if (!p.player?.online || !isAlive(p) || !isAwake(p, now) || p.conditions?.bound || p.conditions?.resting || onJourney(s, p) || p.loc.area !== s.area.id) return;
  if (out.host.some(r => r.type === "gm") || out.transfers.length || s.here().some(e => isAlive(e) && e.attrs?.target === p.id) || p.attrs?.target) return;
  if (realNow - (h.lastCheckReal ?? -Infinity) < 2 * 60_000 || realNow - (h.lastBeatReal ?? -Infinity) < cfg.activityCooldownMinutes * 60_000) return;
  h.checked = h.total;
  h.lastCheckReal = realNow;
  s.touch(p);
  if (activityDraw(p) >= activityChance(p, now, cfg.activityChance)) return;
  h.lastBeatReal = realNow;
  out.host.push({ type: "gm", player: p.name, beat: true,
    text: "(personal moment) Consider one small follow-up to the actor's recorded activity. Use an unused factual event as the cause. Offer an optional opportunity or introduce a connected person; let the player respond. Empty effects are welcome if nothing fits." });
}
