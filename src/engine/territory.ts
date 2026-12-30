/** Actual positions and dated eyewitness reports. A report is never synthesized from dialogue text. */
import { HOUR, MINUTE } from "./config";
import { onJourney } from "./trips";
import { FACTIONS, factionOf, standingOf } from "./factions";
import { canSee } from "./stealth";
import { lightHere } from "./interact";
import { isAlive, isAwake, Out, type AreaState } from "./state";
import type { Entity } from "./types";

export const TERRITORY = { vacuumHours: 6, staleHours: 12, maxReports: 120, maxNpcReports: 12, maxHops: 3, exchangeMinutes: 30, orderHours: 6 };
export interface FactionPost { faction: string; kind: "base" | "outpost"; templates: string[] }
export const FACTION_POSTS: Record<string, FactionPost> = {};
export interface Force { faction: string; count: number; role: "garrison" | "patrol" | "scout" | "raiders"; aggressive?: boolean }
export interface Position {
  area: string; name: string; at: number; revision: number;
  state: "held" | "contested" | "passing" | "cleared";
  controller?: string; base?: boolean; forces: Force[]; vacantUntil?: number;
}
export interface IntelReport extends Position {
  /** Kept through every retelling; receivedAt is not a fresh sighting. */
  observer: string; observerId: string; receivedAt: number; via: string; hops: number;
  source: "seen" | "scouted" | "rumor" | "faction";
  /** The player who brought it in, if one did (tip-offs.ts). Whoever's told goes to look there first. */
  tip?: string;
}
export interface PresenceUnit { operation: string; faction: string; role: Force["role"]; route: string[]; nextAt: number; until: number; home: string }
export const unitOf = (e: Entity): PresenceUnit | undefined => e.attrs?.presenceUnit as PresenceUnit | undefined;
export const factionName = (id: string): string => FACTIONS[id]?.name ?? (id === "unaffiliated" ? "unaffiliated raiders" : id);
export function forceFaction(e: Entity): string | undefined {
  if (!e.npc || e.npc.owner || !["guard", "raider"].includes(e.npc.role ?? "") && !unitOf(e)) return;
  return unitOf(e)?.faction ?? factionOf(e)?.id ?? (e.npc.role === "raider" ? "unaffiliated" : undefined);
}
const capable = (e: Entity, now: number) => isAlive(e) && isAwake(e, now) && !e.conditions?.bound;
export function forcesHere(s: AreaState, now: number, excluded = new Set<string>(), viewer?: Entity): Force[] {
  const groups = new Map<string, Force>();
  for (const e of s.here()) {
    const faction = forceFaction(e);
    if (!faction || !capable(e, now) || excluded.has(e.id) || viewer && e !== viewer && !canSee(s, viewer, e, now)) continue;
    const role = unitOf(e)?.role ?? (FACTION_POSTS[s.area.id]?.faction === faction ? "garrison" : "raiders");
    const key = `${faction}:${role}`, force = groups.get(key) ?? { faction, role, count: 0 };
    force.count++; if (e.npc?.temper === "aggressive") force.aggressive = true; groups.set(key, force);
  }
  return [...groups.values()].sort((a, b) => a.faction.localeCompare(b.faction) || a.role.localeCompare(b.role));
}
export function positionFor(s: AreaState, forces: Force[], now: number, surveyed = false): Position | undefined {
  const before = s.territory, base = FACTION_POSTS[s.area.id];
  if (!forces.length && !before && !surveyed) return;
  const holding = forces.filter(f => f.role === "garrison" || f.role === "raiders" && f.count >= 2);
  const incumbent = holding.find(f => f.faction === before?.controller);
  const claimant = incumbent ?? holding.find(f => f.faction === base?.faction) ?? holding.slice().sort((a, b) => b.count - a.count)[0];
  const opposed = claimant && forces.some(f => f.faction !== claimant.faction && hostileFactions(f.faction, claimant.faction) && f.role !== "scout");
  const state = claimant ? opposed ? "contested" : "held" : forces.length ? "passing" : "cleared";
  return { area: s.area.id, name: s.area.name, at: now, revision: (before?.revision ?? 0) + 1, state,
    ...(claimant ? { controller: claimant.faction } : {}), ...(base ? { base: true } : {}), forces,
    ...(!claimant && before?.controller ? { vacantUntil: now + TERRITORY.vacuumHours * HOUR } : before?.vacantUntil && !claimant ? { vacantUntil: before.vacantUntil } : {}) };
}
export function hostileFactions(a: string, b: string): boolean {
  return a !== b && (a === "unaffiliated" || b === "unaffiliated" || (FACTIONS[a]?.ties[b] ?? FACTIONS[b]?.ties[a] ?? 0) <= -0.4);
}
const signature = (p: Position) => JSON.stringify([p.state, p.controller, p.base, p.forces, p.vacantUntil]);
export const reportsOf = (e: Entity): Record<string, IntelReport> => (e.attrs?.territoryIntel as Record<string, IntelReport> | undefined) ?? {};
export function rememberReport(s: AreaState, e: Entity, incoming: IntelReport): boolean {
  const previous = reportsOf(e)[incoming.area];
  if (previous && (previous.at > incoming.at || previous.at === incoming.at && (previous.revision > incoming.revision || previous.revision === incoming.revision && (previous.hops <= incoming.hops || previous.source === "scouted")))) return false;
  const all = { ...reportsOf(e), [incoming.area]: structuredClone(incoming) };
  (e.attrs ??= {}).territoryIntel = Object.fromEntries(Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, e.player ? TERRITORY.maxReports : TERRITORY.maxNpcReports));
  s.touch(e); return true;
}
export function learnReport(s: AreaState, p: Entity, report: IntelReport, out: Out): boolean {
  if (!rememberReport(s, p, report)) return false;
  // The report itself names a real place; map discovery needs no guess from prose.
  const heard = ((p.attrs ??= {}).heard as Record<string, string> | undefined) ?? {};
  if (!((p.attrs!.visited as string[] | undefined) ?? []).includes(report.area)) p.attrs!.heard = { ...heard, [report.area]: report.via };
  if (!out.host.some(h => h.type === "map" && h.player === p.name)) out.host.push({ type: "map", player: p.name });
  return true;
}
/** Reconcile after combat/movement, and let only witnesses retain their own observation. */
export function observeTerritory(s: AreaState, now: number, out: Out, scout?: Entity): void {
  if (s.area.journeyStop) return;
  const excluded = new Set(out.transfers.map(t => t.entity));
  const forces = forcesHere(s, now, excluded), next = positionFor(s, forces, now, !!scout);
  if (!next) return;
  const changed = !s.territory || signature(s.territory) !== signature(next);
  if (changed || now - s.territory!.at >= 30 * MINUTE) {
    s.territory = next;
    out.host.push({ type: "presence", position: next });
  }
  if (!lightHere(s, now)) return;
  for (const observer of s.here().filter(e => (e.player?.online || e.npc && (["raider", "survivor", "trader", "guard"].includes(e.npc.role ?? "") || e.npc.talk?.length)) && capable(e, now) && !e.attrs?.afar && !onJourney(s, e) && !excluded.has(e.id))) {
    const visible = forcesHere(s, now, excluded, observer);
    // Unseen forces must not leak through an "all clear" or controller label.
    if (!visible.length && forces.length) continue;
    if (!visible.length && !reportsOf(observer)[s.area.id] && !scout) continue;
    const local = positionFor(s, visible, now)!;
    const prior = reportsOf(observer)[s.area.id];
    if (observer !== scout && prior && signature(prior) === signature(local) && now - prior.at < 10 * MINUTE) continue;
    const report: IntelReport = { ...local, revision: s.territory!.revision, observer: observer.name, observerId: observer.id,
      source: observer === scout ? "scouted" : "seen", hops: 0, receivedAt: now, via: observer.name };
    if (observer.player) {
      if (learnReport(s, observer, report, out) && (changed || observer === scout)) out.to(observer.id, `Map updated: ${positionText(report)} at ${s.area.name}.`);
    } else rememberReport(s, observer, report);
  }
}
export function positionText(p: Position): string {
  if (p.state === "cleared") return "the position was cleared; no armed group was seen holding it";
  const groups = p.forces.map(f => `${f.count} ${f.role === "scout" ? "scout" : f.role === "patrol" ? "patrol member" : "fighter"}${f.count === 1 ? "" : "s"} from ${factionName(f.faction)}`).join("; ");
  return p.controller ? `${factionName(p.controller)} ${p.state === "contested" ? "hold a contested position" : p.base ? "hold a base" : "hold the position"}${groups ? ` (${groups})` : ""}` : `passing forces (${groups})`;
}
export function reportLine(report: IntelReport, speaker: Entity, now: number): string {
  const hours = Math.max(0, Math.floor((now - report.at) / HOUR));
  const when = hours ? `${hours} hour${hours === 1 ? "" : "s"} ago` : "less than an hour ago";
  const source = report.observerId === speaker.id ? "I saw this" : `${report.observer} saw this; the report reached me through ${report.via}`;
  return `At ${report.name}, ${positionText(report)}. ${source} ${when}.${hours >= TERRITORY.staleHours ? " It needs checking again." : ""}`;
}
export function shareReport(s: AreaState, from: Entity, to: Entity, report: IntelReport, now: number, out: Out): boolean {
  if (report.hops >= TERRITORY.maxHops) return false;
  const copy: IntelReport = { ...report, source: "rumor", hops: report.hops + 1, via: from.name, receivedAt: now };
  return to.player ? learnReport(s, to, copy, out) : rememberReport(s, to, copy);
}
export function serviceRank(p: Entity, now: number): "outsider" | "member" | "scout" | "officer" {
  const faction = p.player?.serviceFaction;
  if (!faction || !FACTIONS[faction]) return "outsider";
  const n = standingOf(p, faction, now);
  return n >= 70 ? "officer" : n >= 50 ? "scout" : n >= 20 ? "member" : "outsider";
}
export interface MapIntel { state: Position["state"]; label: string; disposition: "hostile" | "friendly" | "neutral" | "clear"; source: string; ageHours: number; stale: boolean; report: string }
export function mapIntel(p: Entity, rooms: string[], now: number): MapIntel | undefined {
  // A cleared room cannot erase a warning about another room in the same map place.
  const report = rooms.flatMap(id => reportsOf(p)[id] ?? []).sort((a, b) => Number(a.state === "cleared") - Number(b.state === "cleared") || b.at - a.at || b.revision - a.revision)[0];
  if (!report) return;
  const n = report.controller ? standingOf(p, report.controller, now) : 0;
  const hostile = report.forces.some(f => f.faction === "unaffiliated" || f.aggressive && standingOf(p, f.faction, now) < 20 || standingOf(p, f.faction, now) <= (FACTIONS[f.faction]?.strikesAt ?? -50));
  const ageHours = Math.max(0, Math.floor((now - report.at) / HOUR));
  return { state: report.state, label: report.controller ? `${factionName(report.controller)} ${report.base ? "base" : "position"}` : report.state === "cleared" ? "Cleared position" : "Passing forces",
    disposition: report.state === "cleared" ? "clear" : hostile ? "hostile" : n >= 20 ? "friendly" : "neutral",
    source: report.source === "seen" || report.source === "scouted" ? `Your ${report.source === "scouted" ? "scouting" : "sighting"}` : `${report.source === "faction" ? "Faction report" : "Heard"} via ${report.via}; witnessed by ${report.observer}`,
    ageHours, stale: ageHours >= TERRITORY.staleHours, report: `${report.name}: ${positionText(report)}` };
}
