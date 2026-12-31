/**
 * Which way to go, marked on the direction buttons for as long as it holds:
 *
 * - `next`: the next step toward where you're navigating, or, when you aren't, toward where the
 *   friend or party member you follow is.
 * - `lead`: after whoever you follow. If they're here with you and you each have somewhere in mind,
 *   it's their next step; if you were left behind, it's the way to them.
 *
 * Friends and party are kept by the World object, so the host passes on where a followed one is and
 * where they're heading (`takeGuide`). Of an NPC or a stranger you only know the way you saw them go
 * (`seeOff`).
 */
import { describeRoute, headingOf, routeNow, stepLine, type Heading } from "./bookmarks";
import { t as mk } from "./markup";
import { AreaState, Out, isAwake } from "./state";
import { canSee } from "./stealth";
import type { Direction, Entity } from "./types";

/** Where a friend or party member is, and where they're navigating to. */
export interface Whereabouts { area: string; heading?: Heading }

export interface WayMark {
  dir: Direction;
  /** Only as far as this fork on the way (forks.ts). */
  fork?: string;
  /** The destination, when the mark is about one. */
  to?: string;
  /** Whose it is, when it isn't your own. */
  who?: string;
}

/** Where the player is heading, or else whoever they follow. */
export function destinationOf(me: Entity): { heading: Heading; who?: string } | undefined {
  const own = headingOf(me);
  if (own) return { heading: own };
  const theirs = me.player?.guide?.heading;
  return theirs && { heading: theirs, who: me.player!.following };
}

/** The one they follow, if they're here and up and about. */
function leaderHere(s: AreaState, me: Entity): boolean {
  const { following, followingNpc } = me.player ?? {};
  if (!following) return false;
  const leader = followingNpc ? s.get(followingNpc) : s.playerByName(following);
  return !!leader && leader.loc.area === s.area.id && (!leader.player || leader.player.online);
}

/** What to mark on the ways out of here. */
export function wayMarks(s: AreaState, me: Entity): { next?: WayMark; lead?: WayMark } {
  const p = me.player;
  if (!p) return {};
  const step = (to: string): Pick<WayMark, "dir" | "fork"> | undefined => {
    const x = to === s.area.id ? undefined : routeNow(s, me, to)?.[0];
    return x && { dir: x.dir, ...(x.exit.fork ? { fork: x.to } : {}) };
  };
  const goal = destinationOf(me);
  const ahead = goal && step(goal.heading.area);
  const next = ahead && { ...ahead, to: goal.heading.label, ...(goal.who ? { who: goal.who } : {}) };
  const who = p.following;
  if (!who) return { next };
  if (leaderHere(s, me)) {
    const theirs = p.guide?.heading;
    const dir = goal && !goal.who && theirs && theirs.area !== goal.heading.area ? step(theirs.area) : undefined;
    return { next, lead: dir && { ...dir, who, to: theirs!.label } };
  }
  const dir = (p.guide && step(p.guide.area)) ?? (p.lastSeen?.area === s.area.id ? { dir: p.lastSeen.dir } : undefined);
  return { next, lead: dir && { ...dir, who } };
}

/** People left behind note which way the one they follow went. */
export function seeOff(s: AreaState, out: Out): void {
  for (const move of out.transfers) {
    const gone = s.get(move.entity);
    if (!gone || !move.dir) continue;
    for (const p of s.onlinePlayers()) {
      const f = p.player!;
      const mine = f.followingNpc ? f.followingNpc === gone.id : !!gone.player && f.following === gone.name;
      if (!mine || !isAwake(p, s.now) || !canSee(s, p, gone, s.now) || out.transfers.some((t) => t.entity === p.id)) continue;
      f.lastSeen = { area: s.area.id, dir: move.dir };
      s.touch(p);
    }
  }
}

/**
 * The host's news of the friend or party member this player follows (undefined: they're offline, or
 * neither of those). Says so when they've picked somewhere new to go.
 */
export function takeGuide(s: AreaState, me: Entity, now: Whereabouts | undefined): Out {
  const out = new Out();
  const p = me.player;
  if (!p) return out;
  const was = p.guide;
  if (JSON.stringify(was) === JSON.stringify(now)) return out;
  if (now) p.guide = now;
  else delete p.guide;
  s.touch(me);
  const to = now?.heading;
  if (was?.heading?.area === to?.area) return out;
  out.host.push({ type: "map", player: me.name });
  if (!to || to.area === s.area.id) return out;
  const route = routeNow(s, me, to.area);
  return out.to(me.id, `${mk("player", p.following ?? "")} is heading for ${mk("item", to.label)}${route?.length ? `: ${describeRoute(route)}` : "."}`);
}

/** On arrival: the next step toward where the one you follow is heading. `was` is what they had in mind on the way here. */
export function guideHint(s: AreaState, me: Entity, was?: Heading): string | undefined {
  if (was?.area === s.area.id) return mk("good", `You've arrived at ${was.label}.`);
  const h = me.player?.guide?.heading;
  return h && h.area !== s.area.id ? stepLine(s, me, h, me.player!.following) : undefined;
}
