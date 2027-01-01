/**
 * Changing weapons in a fight: how long until you can use the new one.
 *
 * Putting the old weapon away and getting the new one ready each take time, by how the weapon
 * handles (a knife is out at once, a bow needs an arrow on the string) and how practised you are
 * with that kind of weapon. A holster or sheath is quicker; digging through a pack is slower.
 * Outside a fight it costs nothing. All of it is tuned in config.combat.switching.
 *
 * The wait is `attrs.switching`, alongside the ordinary recovery after a swing (attrs.lastAttackAt).
 * Anything that takes a turn asks `recoveryLeft`, so typed commands and buttons wait alike.
 */
import { atHand, burdenOf, gearHolding, quickToReach } from "./carry";
import { itemTags, type ItemTags } from "./item-card";
import { TEMPLATES } from "./content";
import { modSum } from "./gear-mods";
import { wareIcon } from "./listing";
import { skillEdge } from "./progression";
import { stackKey } from "./stacks";
import { rowName } from "./portions";
import type { AreaState } from "./state";
import { loadedIn, opponents, rangeBetween, engaged, rangedKind, weaponTraits } from "./tactics";
import type { Entity, Handling, Skill, Weapon } from "./types";
import { conditionWord } from "./upkeep";
import { needAttackMultiplier } from "./need-pressure";

/** A weapon's data, with anything its template has gained since it was made. */
function specOf(item: Entity): Weapon {
  return { ...TEMPLATES[item.template ?? ""]?.weapon, ...item.weapon! };
}

export function handlingOf(s: AreaState, item: Entity): Handling {
  const w = specOf(item);
  if (w.ranged) {
    const kind = rangedKind(w, item);
    if (kind === "bow" || kind === "sling") return "bow";
    return kind === "rifle" || kind === "shotgun" || weaponTraits(w, item).twoHanded ? "longgun" : "sidearm";
  }
  if (weaponTraits(w, item).twoHanded) return "heavy";
  return (item.item?.weight ?? 0) <= s.config.combat.offhandMaxWeight ? "light" : "onehand";
}

/** The share of an unskilled fighter's time this one takes: practice with that kind of weapon. */
export function practised(s: AreaState, me: Entity, item: Entity): number {
  const w = specOf(item);
  const skill: Skill = !w.ranged ? "melee" : weaponTraits(w, item).draw ? "archery" : "marksmanship";
  const cfg = s.config.combat.switching;
  return Math.max(cfg.bestShare, 1 - cfg.cutPerSkill * skillEdge(s, me, skill));
}

export function stowMs(s: AreaState, me: Entity, item: Entity): number {
  return s.config.combat.switching.stowMs[handlingOf(s, item)] * practised(s, me, item);
}

/** `bag` is what it's coming out of, if anything. */
export function drawMs(s: AreaState, me: Entity, item: Entity, bag?: Entity): number {
  const cfg = s.config.combat.switching;
  const draw = cfg.drawMs[handlingOf(s, item)] * practised(s, me, item) * (1 - Math.min(0.6, modSum(item, "ready")));
  return bag && quickToReach(me, bag) ? draw * cfg.quickGearMult : draw + (bag ? cfg.digMs : 0);
}

/** From what's in your hands (if anything) to this one, in real ms. */
export function switchMs(s: AreaState, me: Entity, from: Entity | undefined, to: Entity | undefined, bag?: Entity): number {
  const ms = (from?.weapon ? stowMs(s, me, from) : 0) + (to?.weapon ? drawMs(s, me, to, bag) : 0);
  return Math.round(ms / 50) * 50;
}

/** Whether changing weapons costs time: someone's on you, or you're on them. */
export function fighting(s: AreaState, me: Entity, now: number): boolean {
  return opponents(s, me, now).some((o) => {
    if (o.attrs?.target === me.id || engaged(s, me, o, now)) return true;
    if (o.player?.combatTarget?.id === me.id && o.player.combatTarget.area === s.area.id) return true;
    const hitAt = (o.attrs?.hitBy as Record<string, number> | undefined)?.[me.id];
    return hitAt !== undefined && now - hitAt <= s.config.combat.assistWindowMs;
  });
}

interface Switching { until: number; total: number; to: string }

export const attackRecoveryMs = (s: AreaState, e: Entity) => Math.round(s.config.combat.attackCooldownMs * burdenOf(s, e).attackMultiplier * needAttackMultiplier(s, e));
const swingEnds = (s: AreaState, e: Entity) => ((e.attrs?.lastAttackAt as number | undefined) ?? 0) + attackRecoveryMs(s, e);

/** Real ms left of a weapon change, and which weapon it's to. */
export function switchingLeft(e: Entity, realNow: number): Switching & { ms: number } | undefined {
  const sw = e.attrs?.switching as Switching | undefined;
  return sw && sw.until > realNow ? { ...sw, ms: sw.until - realNow } : undefined;
}

/** Real ms until someone can make another move in a fight, after a swing or a change of weapon. */
export function recoveryLeft(s: AreaState, e: Entity, realNow: number): number {
  return Math.max(0, swingEnds(s, e) - realNow, switchingLeft(e, realNow)?.ms ?? 0);
}

/**
 * Start the wait. It follows whatever's left of the last swing. Changing your mind partway starts
 * over with the new choice and never comes out quicker; `then` adds to a change already under way.
 */
export function beginSwitch(s: AreaState, me: Entity, ms: number, to: string, realNow: number, then = false): void {
  if (ms <= 0) return;
  const under = switchingLeft(me, realNow)?.until ?? 0;
  const from = Math.max(realNow, swingEnds(s, me), then ? under : 0);
  const until = Math.max(from + ms, under);
  (me.attrs ??= {}).switching = { until, total: until - realNow, to } satisfies Switching;
  s.touch(me);
}

/** A weapon you could have in your hand, for the client's quick menu. */
export interface WeaponChoice extends ItemTags {
  id: string;
  name: string;
  icon: string;
  cmd: string;
  held?: boolean;
  offhand?: boolean;
  /** "5/8" rounds ready, or how many arrows. */
  ammo?: string;
  empty?: boolean;
  condition?: string;
  /** It's in the bottom of a bag, not on a belt or loose. */
  packed?: boolean;
  /** Can't be used well from where you are: melee at a distance. */
  outOfReach?: boolean;
  /** Real ms to change to it now (0 outside a fight). */
  ms: number;
}

/** Every different weapon at hand, in a steady order so nothing moves under a thumb. */
export function weaponChoices(s: AreaState, me: Entity, now: number): WeaponChoice[] {
  const held = s.get(me.equipment?.weapon);
  const inHand = held?.weapon && held.loc.in === me.id ? held : undefined;
  const fight = fighting(s, me, now);
  const target = opponents(s, me, now).find((o) => o.id === me.player?.combatTarget?.id) ?? opponents(s, me, now)[0];
  const far = !!target && rangeBetween(s, me, target, now) !== "close";
  const best = new Map<string, { item: Entity; ms: number }>();
  for (const item of atHand(s, me)) {
    if (!item.weapon) continue;
    const ms = item === inHand || !fight ? 0 : switchMs(s, me, inHand, item, gearHolding(s, me, item));
    // One row for copies: the one in your hand, else the quickest to reach.
    const key = item.id === me.equipment?.offhand ? item.id : stackKey(item);
    const other = best.get(key);
    if (!other || item === inHand || (other.item !== inHand && ms < other.ms)) best.set(key, { item, ms });
  }
  return [...best.values()].map(({ item, ms }): WeaponChoice => {
    const w = specOf(item);
    const mag = weaponTraits(w, item).magazine;
    const rounds = w.ammo ? s.countOf(me.id, w.ammo) : undefined;
    const bag = gearHolding(s, me, item);
    return {
      id: item.id, ...itemTags(item), name: rowName(item).replace(/^(a|an|the|some) /i, ""), icon: wareIcon(item.template, item), cmd: `wield #${item.id}`, ms,
      held: item === inHand || undefined,
      offhand: item.id === me.equipment?.offhand || undefined,
      ammo: rounds === undefined ? undefined : mag ? `${loadedIn(s, me, item, w)}/${mag}` : String(rounds),
      empty: rounds === 0 || undefined,
      condition: conditionWord(item) || undefined,
      packed: (bag && !bag.wearable?.quick) || undefined,
      outOfReach: (far && !w.ranged) || undefined,
    };
  }).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}
