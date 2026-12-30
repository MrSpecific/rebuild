import { HOUR } from "./config";
import { FACTIONS, standingOf } from "./factions";
import { lookupArea } from "./bookmarks";
import { Out, type AreaState } from "./state";
import { FACTION_POSTS, TERRITORY, learnReport, positionText, reportsOf, serviceRank, type IntelReport, type Position } from "./territory";
import type { AreaDef, Entity } from "./types";

export const positionKey = (area: string) => `presence:position:${area}`;
export const intelKey = (faction: string) => `presence:intel:${faction}`;
export function readIntel(flags: Record<string, string | number | boolean>, faction: string): Record<string, IntelReport> {
  try { return JSON.parse(String(flags[intelKey(faction)] ?? "{}")); } catch { return {}; }
}
export function positionsIn(flags: Record<string, string | number | boolean>): Position[] {
  return Object.entries(flags).flatMap(([key, value]) => {
    if (!key.startsWith("presence:position:")) return [];
    try { return [JSON.parse(String(value)) as Position]; } catch { return []; }
  });
}
/** Operations travel along ordinary, unguarded roads. Never bypass keys, ferries or story gates. */
export function operationalExit(x: AreaDef["exits"][number]): boolean {
  return !x.tide && !x.hidden && !x.opensWhen && !x.needsPeople && !x.requires && !x.fare && !x.guarded && !x.overland && !x.afloat && x.kind !== "boat";
}
export function roadRoute(from: string, to: string, get: (id: string) => AreaDef | undefined, max = 3): string[] | undefined {
  const queue: { at: string; route: string[] }[] = [{ at: from, route: [] }], seen = new Set([from]);
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i]!;
    if (at.at === to) return at.route;
    if (at.route.length >= max) continue;
    for (const x of get(at.at)?.exits ?? []) if (operationalExit(x) && !seen.has(x.to) && get(x.to)) { seen.add(x.to); queue.push({ at: x.to, route: [...at.route, x.to] }); }
  }
}
export function territoryCommand(s: AreaState, p: Entity, verb: string, args: string, now: number): Out {
  const out = new Out(), service = p.player?.serviceFaction, rank = serviceRank(p, now);
  if (verb === "faction") {
    if (args.trim() === "resign") { delete p.player!.serviceFaction; s.touch(p); return out.to(p.id, "You resign your faction service. Your recorded sightings remain in your notes."); }
    const asked = /^(?:enlist|join)\s+(.+)$/i.exec(args.trim())?.[1]?.toLowerCase();
    if (asked) {
      const faction = Object.values(FACTIONS).find(f => f.id === asked || f.name.toLowerCase() === asked || f.keywords.includes(asked));
      if (!faction) return out.to(p.id, "Which faction? Use its name or faction ID.");
      if (service && service !== faction.id) return out.to(p.id, "Resign your current faction service first.");
      if (s.territory?.controller !== faction.id || !FACTION_POSTS[s.area.id] || standingOf(p, faction.id, now) < 20) return out.to(p.id, "Enlist at one of their held bases or outposts once your standing reaches 20.");
      p.player!.serviceFaction = faction.id; s.touch(p);
      return out.to(p.id, `You enlist with ${faction.name}. Trusted scouts (standing 50) receive field intelligence; officers (70) can request deployments.`);
    }
    return out.to(p.id, service ? `Serving ${FACTIONS[service]?.name ?? service}: ${rank}. Field intelligence at standing 50; deployments at 70. 'intel' at a held post.` : "You aren't enlisted. 'faction enlist <name>' at a friendly held post, with standing 20 or higher.");
  }
  if (!service || rank === "outsider") return out.to(p.id, "Enlist with a faction and earn its trust before using its intelligence network.");
  if (!FACTION_POSTS[s.area.id] || s.territory?.controller !== service) return out.to(p.id, "Report to a held base or outpost of your faction for briefings and deployment requests.");
  if (verb === "intel") {
    if (args.trim() === "report") {
      const reports = Object.values(reportsOf(p)).filter(r => r.observerId === p.id && r.hops === 0 && now - r.at <= TERRITORY.staleHours * HOUR);
      for (const report of reports) out.host.push({ type: "faction-intel", faction: service, report });
      return out.to(p.id, reports.length ? `You submit ${reports.length} dated eyewitness report${reports.length === 1 ? "" : "s"}.` : "You have no recent firsthand sightings to submit. 'scout' locations along your route.");
    }
    if (rank !== "scout" && rank !== "officer") return out.to(p.id, "Field intelligence requires trusted-scout standing (50).");
    const reports = Object.values(readIntel(s.worldFlags, service)).sort((a, b) => b.at - a.at);
    for (const report of reports) learnReport(s, p, { ...report, source: "faction", via: FACTIONS[service]!.name, receivedAt: now }, out);
    out.to(p.id, reports.length ? `Field intelligence — dated reports, not a live border map:\n${reports.slice(0, 20).map(r => `${r.name}: ${positionText(r)}. ${Math.max(0, Math.floor((now - r.at) / HOUR))} hours old; witness ${r.observer}.`).join("\n")}` : "No field reports have reached this faction yet. Scouts and returning patrols bring them in; you can submit your own with 'intel report'.");
    if (rank === "officer") out.to(p.id, "Strategy: scout to verify reports, patrol a route, reinforce a position, or raid a nearby hostile position. Deployments use a limited reserve and real roads.");
    return out;
  }
  if (rank !== "officer") return out.to(p.id, "Deployment requests require officer standing (70).");
  const order = /^(scout|patrol|reinforce|raid)\s+(.+)$/i.exec(args.trim());
  if (!order) return out.to(p.id, "Use 'strategy scout|patrol|reinforce|raid <known location>'. One deployment per faction every six hours.");
  const known = new Set([...(p.attrs?.visited as string[] ?? []), ...Object.keys(p.attrs?.heard as Record<string, string> ?? {}), ...Object.keys(reportsOf(p))]);
  const needle = order[2]!.toLowerCase();
  const hits = [...known].filter(id => id.toLowerCase() === needle || lookupArea(id)?.name.toLowerCase() === needle);
  if (hits.length !== 1) return out.to(p.id, "Choose one known location by its full name or map room ID.");
  out.host.push({ type: "strategy", player: p.id, faction: service, target: hits[0]!, mode: order[1]!.toLowerCase() as "scout" | "patrol" | "reinforce" | "raid" });
  return out;
}
