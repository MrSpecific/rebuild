/** Deployment plans use real roads and recorded positions; reports are never created here. */
import { HOUR } from "./config";
import { FACTION_POSTS, TERRITORY, hostileFactions, type IntelReport, type Position } from "./territory";
import { roadRoute } from "./territory-orders";
import type { Deployment } from "./territory-groups";
import type { AreaDef } from "./types";

export type OperationMode = "scout" | "patrol" | "reinforce" | "raid";
export function planDeployment(home: string, target: string, mode: OperationMode, positions: Position[], get: (id: string) => AreaDef | undefined, now: number, flags: Record<string, string | number | boolean>): Deployment | string {
  const source = positions.find(p => p.area === home), there = positions.find(p => p.area === target);
  // A captured post draws reserves from its current holder, not its original owners.
  const post = FACTION_POSTS[home] && Object.values(FACTION_POSTS).find(p => p.faction === source?.controller);
  if (!post || source?.state !== "held") return "The post cannot spare a group while it is lost or contested.";
  if (home === target || !get(target)) return "Choose another nearby location.";
  if (Number(flags[`presence:reserve:${post.faction}`] ?? 0) > now) return "The faction's reserve is already committed. Try again after six hours.";
  const route = roadRoute(home, target, get);
  if (!route?.length) return "There is no ordinary road route within three moves.";
  if (mode === "raid" || mode === "reinforce") {
    if (get(target)?.safe || flags[`base:room:${target}`]) return "Deployments cannot occupy a sanctuary or a player base.";
    if (there?.vacantUntil && there.vacantUntil > now) return "The position was only just cleared. The reserve needs time before it can occupy it.";
    if (mode === "raid" && (!there?.controller || !hostileFactions(post.faction, there.controller))) return "There is no recorded hostile position there to raid. Send scouts first.";
    if (mode === "reinforce" && there?.controller && there.controller !== post.faction) return "That position is held by another faction.";
  }
  if (mode === "scout" || mode === "patrol") {
    const back = roadRoute(target, home, get);
    if (!back) return "There is no return route for that patrol.";
    route.push(...back);
  }
  return { id: `${home}:${mode}:${now}`, faction: post.faction, home, route,
    role: mode === "scout" ? "scout" : mode === "raid" ? "raiders" : "patrol",
    templates: Array.from({ length: mode === "scout" ? 1 : 2 }, (_, i) => post.templates[i % post.templates.length]!), at: now };
}
/**
 * Where a faction goes because somebody told them to look: the newest word a player brought in about a place
 * they can reach and come back from. Their own scouts' report is newer than the tip, and settles it.
 */
export function tippedPlace(home: string, intel: Record<string, IntelReport>, get: (id: string) => AreaDef | undefined, now: number): string | undefined {
  return Object.values(intel).filter((r) => r.tip && r.area !== home && r.state !== "cleared" && now - r.at <= TERRITORY.staleHours * HOUR
    && roadRoute(home, r.area, get)?.length && roadRoute(r.area, home, get)?.length).sort((a, b) => b.at - a.at)[0]?.area;
}
export function reserveUntil(now: number): number { return now + TERRITORY.orderHours * HOUR; }
