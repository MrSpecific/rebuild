/** Reports travel with actual people. Retelling preserves the witness, time and revision. */
import { MINUTE } from "./config";
import { onJourney } from "./trips";
import { factionOf } from "./factions";
import { ambientLines } from "./narration";
import { animalWarning } from "./tip-offs";
import { attitudeOf } from "./relationships";
import { capitalize, isAlive, isAwake, Out, type AreaState } from "./state";
import { canSee } from "./stealth";
import { nothingNew, overheard, tellSighting } from "./sightings";
import { FACTION_POSTS, TERRITORY, hostileFactions, reportsOf, shareReport, type IntelReport } from "./territory";
import type { Entity } from "./types";

export const reportToTell = (npc: Entity, listener: Entity, now: number): IntelReport | undefined => reportsToTell(npc, listener, now)[0];
/** What one of them knows that the other doesn't, or has only heard an older version of. */
export function reportsToTell(npc: Entity, listener: Entity, now: number): IntelReport[] {
  return Object.values(reportsOf(npc)).filter(r => r.hops < TERRITORY.maxHops && now - r.at <= 3 * 24 * 3_600_000)
    .filter(r => { const prior = reportsOf(listener)[r.area]; return !prior || prior.at < r.at || prior.at === r.at && prior.revision < r.revision; })
    .sort((a, b) => b.at - a.at);
}
/** Is there anything they could tell this player about who's out there that the player doesn't know? */
export const hasWord = (npc: Entity, p: Entity, now: number): boolean => !!reportToTell(npc, p, now) || !!animalWarning(npc, p, now);

/** What they say about who's out there, and the report it came from when it's news to the player. */
export function wordOf(s: AreaState, p: Entity, npc: Entity, now: number, out: Out): { line: string; report?: IntelReport } {
  const report = reportToTell(npc, p, now);
  if (!report) return { line: animalWarning(npc, p, now) ?? nothingNew(s, npc, p, Object.values(reportsOf(npc)).sort((a, b) => b.at - a.at)[0]) };
  const line = tellSighting(s, npc, p, report, now);
  shareReport(s, npc, p, report, now, out);
  return { line, report };
}
export function territoryAnswer(s: AreaState, p: Entity, npc: Entity, now: number): Out {
  const out = new Out();
  if (attitudeOf(npc, p, now) === "hostile") return out.to(p.id, `${capitalize(npc.name)} won't share reports with you.`);
  const { line } = wordOf(s, p, npc, now, out);
  return out.to(p.id, `${capitalize(npc.name)} says, "${line}"`);
}
export function exchangeReports(s: AreaState, now: number, realNow: number): Out {
  const out = new Out();
  if (now - (s.interactionClock.presenceRumor ?? -Infinity) < TERRITORY.exchangeMinutes * MINUTE) return out;
  const people = s.here().filter(e => e.npc && !e.npc.owner && (["raider", "survivor", "trader", "guard"].includes(e.npc.role ?? "") || e.npc.talk?.length) && isAlive(e) && isAwake(e, now) && !e.conditions?.bound && !e.attrs?.target);
  for (const speaker of people) for (const listener of people) {
    const a = factionOf(speaker)?.id, b = factionOf(listener)?.id;
    if (speaker === listener || !canSee(s, speaker, listener, now) || speaker.attrs?.target === listener.id || attitudeOf(speaker, listener, now) === "hostile" && !(a && a === b)) continue;
    if (a && b && hostileFactions(a, b)) continue;
    const report = reportToTell(speaker, listener, now);
    if (!report) continue;
    const before = reportsOf(listener)[report.area];
    if (!shareReport(s, speaker, listener, report, now, out)) continue;
    s.interactionClock.presenceRumor = now;
    const line = ambientLines(s, [speaker, listener], [{ key: `presence:${report.area}:${report.revision}`, text: overheard(s, speaker, listener, report, before, now) }], realNow);
    if (line) {
      out.room(line);
      for (const player of s.onlinePlayers()) if (isAwake(player, now) && !onJourney(s, player)) shareReport(s, speaker, player, report, now, out);
    }
    // Reports reaching a friendly post enter that faction's briefings. No remote omniscience.
    const faction = factionOf(listener)?.id;
    if (faction && FACTION_POSTS[s.area.id] && s.territory?.controller === faction) out.host.push({ type: "faction-intel", faction, report: { ...reportsOf(listener)[report.area]!, via: listener.name, source: "faction" } });
    return out;
  }
  return out;
}
