/**
 * Taking your time over a blow or a shot.
 *
 * `aim` starts it and it builds over a couple of real seconds, sooner with practice. Striking early
 * gets a share of the bonus to hit; waiting until it's steady also makes the damage surer, a telling
 * hit likelier and cover less use. All of it counts for more against somebody who hasn't noticed you.
 * Tuned in config.combat.aim. Quick shots still win when they're easy ones: what aiming costs is time.
 *
 * It's kept in `attrs.aim` and is spent by the next attack. Getting hurt spoils it, and so does doing
 * anything else (`keepsAim`). Nothing needs a timer: how steady it is comes from when it started.
 */
import { combatTargets } from "./actions";
import { yours } from "./item-names";
import { isStunned } from "./combat";
import { atHand } from "./carry";
import { unaware } from "./incoming";
import { voiceInDark } from "./light";
import { parseAim, reachable } from "./longshot";
import { canSee } from "./stealth";
import { AreaState, Out, capitalize } from "./state";
import { handlingOf, practised, recoveryLeft } from "./switching";
import { loadedIn, reloadGun, weaponTraits } from "./tactics";
import { keepsWalking } from "./trips";
import type { Direction, Entity } from "./types";
import { scatterWildlife, wildlifeProfile } from "./wildlife";
import { isAnimal } from "./world-actions";

export interface Aim {
  area: string;
  /** Who at, or which way when it's into another place. */
  target?: string;
  dir?: Direction;
  /** The weapon, or the thing about to be thrown. Empty for bare hands. */
  by: string;
  /** Real time it began to settle, and how long that takes. */
  from: number;
  ms: number;
  /** Real time it's good until, when that's been put back (`holdAim`). */
  until?: number;
}

/** What's in their hands, or "" for fists. */
export const inHand = (s: AreaState, e: Entity): string => {
  const w = s.get(e.equipment?.weapon);
  return w?.weapon && w.loc.in === e.id ? w.id : "";
};

const goodUntil = (s: AreaState, a: Aim): number => Math.max(a.until ?? 0, a.from + a.ms + s.config.combat.aim.holdMs);

/** They're back after losing their connection: an aim that stood when it went is as good as new, however long they were gone. */
export function holdAim(s: AreaState, e: Entity, since: number, realNow: number): void {
  const a = e.attrs?.aim as Aim | undefined;
  if (!a || !aimOf(s, e, since)) return;
  a.until = Math.max(goodUntil(s, a), realNow + s.config.combat.aim.holdMs);
  s.touch(e);
}

/** The aim they have now, if it still stands. */
export function aimOf(s: AreaState, e: Entity, realNow: number): Aim | undefined {
  const a = e.attrs?.aim as Aim | undefined;
  if (!a || a.area !== s.area.id || realNow > goodUntil(s, a)) return undefined;
  if (a.by && s.get(a.by)?.loc.in !== e.id && !atHand(s, e).some((i) => i.id === a.by)) return undefined;
  if (a.target && s.get(a.target)?.loc.area !== s.area.id) return undefined;
  return a;
}

export function dropAim(s: AreaState, e: Entity): boolean {
  if (!e.attrs?.aim) return false;
  delete e.attrs.aim;
  s.touch(e);
  return true;
}

/** Spend it on an attack: how steady it had got (0 to 1), or 0 if it was meant for something else. */
export function useAim(s: AreaState, e: Entity, at: { target?: string; dir?: Direction; by: string }, realNow: number): number {
  const a = aimOf(s, e, realNow);
  dropAim(s, e);
  if (!a || a.by !== at.by || (at.dir ? a.dir !== at.dir : a.target !== at.target)) return 0;
  return Math.max(0, Math.min(1, (realNow - a.from) / a.ms));
}

/** Being hurt puts them off. */
export function spoilAim(s: AreaState, e: Entity, out: Out): void {
  if (dropAim(s, e)) out.to(e.id, "It throws off your aim.");
}

/** What can be done without losing it: looking, talking, and what the aim is for. */
const FOR_IT = /^\s*(?:aim|take aim|target|attack|shoot|fire|snipe|throw|stab|slash|bash|club|punch|kick|subdue|knock|grapple|again|repeat)\b/i;
export const keepsAim = (line: string): boolean => FOR_IT.test(line) || keepsWalking(line);

/** Real ms for somebody to steady themselves with this. */
export function aimMs(s: AreaState, e: Entity, item: Entity | undefined): number {
  const cfg = s.config.combat.aim;
  const ms = item?.weapon ? cfg.ms[handlingOf(s, item)] * Math.max(cfg.bestShare, practised(s, e, item)) : cfg.ms.light;
  return Math.round(ms / 50) * 50;
}

/** `aim [at] <who>`, `aim <thing> at <who>` to throw it, `aim [at who] north`, or just `aim`. */
export function aim(s: AreaState, me: Entity, args: string, { now, realNow }: { now: number; realNow: number }): Out {
  const say = (text: string) => new Out().to(me.id, text);
  let q = args.trim().replace(/\b(?:carefully|slowly|properly)\b/gi, "").replace(/\s+/g, " ").trim();
  if (/^(?:off|down|none|lower|stop|cancel)$/i.test(q)) return say(dropAim(s, me) ? "You ease off." : "You aren't aiming at anything.");
  if (isStunned(me, now)) return say("You're still reeling.");
  let item = s.get(inHand(s, me)), thrown = false;
  const swap = /^(.+?)\s+at\s+(.+)$/i.exec(q);
  if (swap && !/^at$/i.test(swap[1]!)) {
    const thing = s.find(swap[1]!, atHand(s, me));
    if (!thing) return say("You aren't carrying that.");
    q = swap[2]!;
    thrown = thing.id !== item?.id;
    item = thing;
  }
  q = q.replace(/^at\s+/i, "");
  const { who, dir } = parseAim(q);
  const targets = combatTargets(s, me, now);
  const chosen = targets.find((e) => e.id === me.player?.combatTarget?.id);
  const t = q.startsWith("#") ? targets.find((e) => e.id === q.slice(1))
    : q ? s.find(q, targets) : chosen ?? targets.find((e) => e.attrs?.target === me.id) ?? (targets.length === 1 ? targets[0] : undefined);
  // Down a street or off a roof, into the next place.
  const far = !t && dir && item?.weapon?.ranged && !thrown ? reachable(s, me).some((x) => x.dir === dir) : false;
  if (s.area.safe && !far && (!t || !isAnimal(t))) return say("This is a safe place. No fighting here.");
  if (!t && dir && !far) return say("You've no clear shot that way.");
  if (!t && !far) return say(q ? "You can't see anybody like that to aim at." : targets.length ? "Aim at whom?" : "There's nobody here to aim at.");
  const at: Pick<Aim, "area" | "by" | "target" | "dir"> = { area: s.area.id, by: item?.id ?? "", ...(t ? { target: t.id } : { dir: dir! }) };
  const had = aimOf(s, me, realNow);
  if (had && had.by === at.by && had.target === at.target && had.dir === at.dir) return say(realNow >= had.from + had.ms ? "You're as steady as you'll get." : "You're already taking aim.");

  const out = new Out(), name = item ? yours(item) : "your fists";
  // Nothing in it: that comes first.
  const w = item?.weapon;
  if (item && w?.ranged && w.ammo && !thrown) {
    if (!s.countOf(me.id, w.ammo)) return say(`You've nothing left to load ${name} with.`);
    const size = weaponTraits(w, item).magazine;
    if (size && !loadedIn(s, me, item, w)) {
      const from = realNow + recoveryLeft(s, me, realNow);
      reloadGun(s, me, item, w);
      (me.attrs ??= {}).lastAttackAt = from;
      me.attrs.reloadedAt = from;
      out.to(me.id, `You reload ${name} (${loadedIn(s, me, item, w)}/${size}).`);
    }
  }
  (me.attrs ??= {}).aim = { ...at, from: realNow + recoveryLeft(s, me, realNow), ms: aimMs(s, me, item) } satisfies Aim;
  if (t && me.player) me.player.combatTarget = { id: t.id, area: s.area.id };
  if (me.conditions?.resting) delete me.conditions.resting;
  s.touch(me);
  const it = t ? voiceInDark(s, me, t, now) ?? t.name : `whatever's to the ${dir}`;
  const kind = w?.ranged && !thrown ? "shoot" : thrown || !item ? (item ? "throw" : "fists") : "swing";
  out.to(me.id, {
    shoot: `You bring ${name} to bear on ${it} and let your breathing slow.`,
    throw: `You weigh ${name} in your hand and pick your spot on ${it}.`,
    swing: `You shift your grip on ${name} and wait for your moment with ${it}.`,
    fists: `You set your feet and wait for your moment with ${it}.`,
  }[kind]);
  // Nobody who hasn't noticed them learns of it now.
  const blind = unaware(s, me, now).map((p) => p.id);
  if (t?.player && !blind.includes(t.id) && canSee(s, t, me, now)) out.to(t.id, `${capitalize(me.name)} is taking careful aim at you!`);
  out.room(`${capitalize(me.name)} takes careful aim${t ? ` at ${voiceInDark(s, me, t, now) ?? t.name}` : ""}.`, me.id, ...(t ? [t.id] : []), ...blind);
  // An animal that can see it coming may not wait to find out. If it can't get away, the aim's still good.
  if (t?.npc?.skittish && wildlifeProfile(t) && canSee(s, t, me, now) && s.rng.next() < s.config.combat.aim.spook) {
    out.to(me.id, `${capitalize(t.name)} catches the movement.`);
    const away = scatterWildlife(s, t, now, realNow, me);
    if (away.transfers.length) dropAim(s, me);
    out.merge(away);
  }
  return out;
}

/** For the client: who it's on and how long it has to go. */
export interface AimView { target?: string; dir?: Direction; ms: number; total: number; holdMs: number }
export function aimView(s: AreaState, me: Entity, realNow: number): AimView | undefined {
  const a = aimOf(s, me, realNow);
  if (!a) return undefined;
  const ends = a.from + a.ms;
  return { target: a.target, dir: a.dir, ms: Math.max(0, ends - realNow), total: a.ms, holdMs: Math.max(0, goodUntil(s, a) - realNow) };
}
