/** Small, persistent groups use ordinary NPC movement and combat, not map-only tokens. */
import { HOUR, MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { FACTION_POSTS, forceFaction, hostileFactions, reportsOf, unitOf, type Force, type PresenceUnit } from "./territory";
import { isAlive, isAwake, Out, type AreaState } from "./state";
import { moveNpc } from "./minds";
import { canSee } from "./stealth";
import { npcTurn } from "./combat";
import { fighting } from "./battles";
import { operationalExit } from "./territory-orders";
import type { Entity } from "./types";

export function establishPost(s: AreaState, now: number): void {
  const post = FACTION_POSTS[s.area.id];
  if (!post || s.presenceOps.includes("founded")) return;
  s.presenceOps.push("founded");
  const present = s.here().filter(e => forceFaction(e) === post.faction && isAlive(e)).length;
  for (let i = present; i < 2; i++) {
    const template = post.templates[i % post.templates.length];
    if (template && TEMPLATES[template]) s.spawn(template, { area: s.area.id }, now);
  }
  for (const e of s.here().filter(e => forceFaction(e) === post.faction && !unitOf(e))) {
    (e.attrs ??= {}).presenceUnit = { operation: `post:${s.area.id}`, faction: post.faction, role: "garrison", route: [], nextAt: Number.MAX_SAFE_INTEGER, until: Number.MAX_SAFE_INTEGER, home: s.area.id } satisfies PresenceUnit;
    s.touch(e);
  }
}
export interface Deployment { id: string; faction: string; home: string; route: string[]; role: Force["role"]; templates: string[]; at: number }
export function deployGroup(s: AreaState, order: Deployment, now: number): boolean {
  if (s.presenceOps.includes(order.id)) return true;
  if (order.home !== s.area.id || !order.templates.length || order.templates.some(t => !TEMPLATES[t])) return false;
  s.presenceOps = ["founded", ...[...s.presenceOps.filter(id => id !== "founded"), order.id].slice(-39)];
  for (const template of order.templates.slice(0, 3)) {
    const npc = s.spawn(template, { area: s.area.id }, now);
    (npc.attrs ??= {}).presenceUnit = { operation: order.id, faction: order.faction, role: order.role, route: [...order.route], nextAt: now + 2 * MINUTE, until: now + 8 * HOUR, home: order.home } satisfies PresenceUnit;
    npc.attrs.faction = order.faction;
  }
  return true;
}
/** Prevent civilian wandering from pulling a patrol apart. Handles combat even without a player nearby. */
export function presenceTurns(s: AreaState, now: number, realNow: number): Out {
  const out = new Out(), moved = new Set<string>();
  for (const npc of s.here()) {
    const unit = unitOf(npc), faction = forceFaction(npc);
    if (!faction || fighting(npc) || !isAlive(npc) || !isAwake(npc, now) || npc.conditions?.bound) continue;
    const foe = s.here().find(e => e.id !== npc.id && !fighting(e) && !s.get(e.attrs?.target as string)?.player && forceFaction(e) && hostileFactions(faction, forceFaction(e)!) && isAlive(e) && isAwake(e, now) && !e.conditions?.bound && canSee(s, npc, e, now));
    if (foe && !s.get(npc.attrs?.target as string)?.player && unit?.role !== "scout" && !s.area.safe) {
      (npc.attrs ??= {}).target = foe.id; s.touch(npc);
      out.merge(npcTurn(s, npc, now, realNow)); continue;
    }
    if (!unit || moved.has(unit.operation)) continue;
    const group = s.here().filter(e => unitOf(e)?.operation === unit.operation && isAlive(e) && isAwake(e, now) && !e.conditions?.bound);
    // Consume a leg only after arrival. A failed host transfer leaves a retryable itinerary.
    for (const e of group) if (unitOf(e)!.route[0] === s.area.id) { unitOf(e)!.route.shift(); s.touch(e); }
    if (group.some(e => e.attrs?.target && s.get(e.attrs.target as string)?.player?.online)) continue;
    if (now >= unit.until) {
      for (const e of group) { s.extract(e.id); out.room(`${e.name} finishes the deployment and heads home.`); }
      moved.add(unit.operation); continue;
    }
    if (now < unit.nextAt) continue;
    const next = unit.route[0];
    if (!next) {
      if (s.area.id === unit.home) {
        for (const e of group) for (const report of Object.values(reportsOf(e))) out.host.push({ type: "faction-intel", faction, report });
        for (const e of group) s.extract(e.id);
      } else {
        // A raiding or defensive deployment digs in; scouts/patrols must have a return route.
        for (const e of group) { unitOf(e)!.role = "garrison"; unitOf(e)!.nextAt = unit.until; s.touch(e); }
      }
      moved.add(unit.operation); continue;
    }
    const exit = s.area.exits.find(x => x.to === next && operationalExit(x));
    if (!exit) { unit.nextAt = now + 10 * MINUTE; s.touch(npc); continue; }
    // Only consume the route for a member whose movement was accepted.
    const moves = group.map(e => ({ e, result: moveNpc(s, e, exit, now, unit.role === "scout" ? "scouts ahead" : "moves with the patrol") }));
    for (const { e, result } of moves) {
      if (result.transfers.some(t => t.entity === e.id)) { unitOf(e)!.nextAt = now + 10 * MINUTE; s.touch(e); }
      out.merge(result);
    }
    moved.add(unit.operation);
  }
  return out;
}
