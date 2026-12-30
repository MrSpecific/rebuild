/** Reports travel with actual people. Retelling preserves the witness, time and revision. */
import { MINUTE } from "./config";
import { onJourney } from "./trips";
import { factionOf } from "./factions";
import { ambientLines } from "./narration";
import { animalWarning } from "./tip-offs";
import { attitudeOf } from "./relationships";
import { isAlive, isAwake, Out, type AreaState } from "./state";
import { canSee } from "./stealth";
import { FACTION_POSTS, TERRITORY, hostileFactions, reportLine, reportsOf, shareReport, type IntelReport } from "./territory";
import type { Entity } from "./types";

export const reportToTell = (npc: Entity, listener: Entity, now: number): IntelReport | undefined => reportsToTell(npc, listener, now)[0];
/** What one of them knows that the other doesn't, or has only heard an older version of. */
export function reportsToTell(npc: Entity, listener: Entity, now: number): IntelReport[] {
  return Object.values(reportsOf(npc)).filter(r => r.hops < TERRITORY.maxHops && now - r.at <= 3 * 24 * 3_600_000)
    .filter(r => { const prior = reportsOf(listener)[r.area]; return !prior || prior.at < r.at || prior.at === r.at && prior.revision < r.revision; })
    .sort((a, b) => b.at - a.at);
}
export function territoryAnswer(s: AreaState, p: Entity, npc: Entity, now: number): Out {
  const out = new Out();
  if (attitudeOf(npc, p, now) === "hostile") return out.to(p.id, `${npc.name} won't share reports with you.`);
  const report = reportToTell(npc, p, now) ?? Object.values(reportsOf(npc)).sort((a, b) => b.at - a.at)[0];
  const animals = report && reportToTell(npc, p, now) ? undefined : animalWarning(npc, p, now);
  if (animals) return out.to(p.id, `${npc.name} says, "${animals}"`);
  if (!report) return out.to(p.id, `${npc.name} says, "I haven't seen anything I can give you a reliable report on."`);
  out.to(p.id, `${npc.name} says, "${reportLine(report, npc, now)}"`);
  shareReport(s, npc, p, report, now, out);
  return out;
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
    if (!shareReport(s, speaker, listener, report, now, out)) continue;
    s.interactionClock.presenceRumor = now;
    const line = ambientLines(s, [speaker, listener], [{ key: `presence:${report.area}:${report.revision}`, text: `${speaker.name} tells ${listener.name}, "${reportLine(report, speaker, now)}"` }], realNow);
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
