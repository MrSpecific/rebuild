/**
 * Getting hold of somebody: `grapple` to grab them, again to squeeze until they go limp.
 *
 * Whoever's held can't leave, fights badly and spends their turns trying to get loose. It takes longer
 * to put out somebody in good health, and a hold from behind, on someone who never noticed, is already
 * half the job. Somebody held can also be tied up. Tuned in config.combat.grapple.
 *
 * The hold is the `held` status, with `attrs.heldBy` on the one held saying who has them.
 */
import { isStunned, knockOut, queueNext } from "./combat";
import { MINUTE } from "./config";
import { onHurt } from "./minds";
import { practice, skillBonus } from "./progression";
import { onAssault } from "./relationships";
import { mod } from "./rng";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { addStatus, hasStatus, removeStatus, statusMod } from "./statuses";
import { concealed, detect, quietTakedown, reveal, startle } from "./stealth";
import { engaged, rangeBetween, setRange } from "./tactics";
import type { Entity } from "./types";

interface Hold { id: string; squeezed: number }

/** Who has hold of this one, if they still do. */
export function holderOf(s: AreaState, e: Entity, now: number): Entity | undefined {
  const h = e.attrs?.heldBy as Hold | undefined;
  if (!h || !hasStatus(e, "held", now)) return undefined;
  const by = s.get(h.id);
  return by && by.loc.area === s.area.id && e.loc.area === s.area.id && isAlive(by) && isAwake(by, now) && !by.conditions?.bound && !isStunned(by, now) ? by : undefined;
}
export const holding = (s: AreaState, me: Entity, now: number): Entity | undefined => s.here().find((e) => holderOf(s, e, now)?.id === me.id);

export function letGo(s: AreaState, e: Entity): void {
  if (e.attrs?.heldBy) delete e.attrs.heldBy;
  removeStatus(s, e, "held");
  s.touch(e);
}

const might = (s: AreaState, e: Entity, now: number) => Math.max(mod(e.stats?.str ?? 10), mod(e.stats?.agi ?? 10)) + statusMod(e, "attack", now);
const bulk = (s: AreaState, e: Entity) => (Number(e.attrs?.weight ?? 0) > 120 ? s.config.combat.grapple.big : 0);
/** How many times they have to be squeezed before they go under. */
export const breath = (s: AreaState, e: Entity) => Math.min(s.config.combat.grapple.most, 1 + Math.ceil(Math.max(0, e.stats?.hp ?? 0) / s.config.combat.grapple.hpEach));

/** Try to get or tighten a grip: a roll against how strong and how big they are. */
export function grip(s: AreaState, me: Entity, t: Entity, now: number, bonus = 0): boolean {
  return s.rng.die(20) + might(s, me, now) + skillBonus(s, me, "melee") + bonus
    >= s.config.combat.grapple.dc + Math.max(mod(t.stats?.str ?? 10), mod(t.stats?.agi ?? 10)) + skillBonus(s, t, "athletics") + bulk(s, t);
}

/** The caller has checked that they may fight this one. `aimed` is how steady they'd got first (aiming.ts). */
export function grapple(s: AreaState, me: Entity, t: Entity, now: number, realNow: number, aimed: number): Out {
  const out = new Out(), cfg = s.config.combat.grapple, name = t.name;
  const mine = holderOf(s, t, now)?.id === me.id;
  const surprise = !mine && concealed(s, me, now) && !detect(s, t, me, now, out);
  // They have to be within reach.
  if (!mine && !surprise && engaged(s, me, t, now) && rangeBetween(s, me, t, now) !== "close") {
    setRange(s, me, t, "close", now);
    reveal(s, me);
    return out.to(me.id, `You close in on ${name}, reaching for a grip.`).to(t.id, `${capitalize(me.name)} closes in on you!`).room(`${capitalize(me.name)} closes in on ${name}.`, me.id, t.id);
  }
  setRange(s, me, t, "close", now);
  for (const other of s.here()) if (other.id !== t.id && holderOf(s, other, now)?.id === me.id) letGo(s, other);
  const got = grip(s, me, t, now, (surprise ? cfg.surprise : 0) + (mine ? cfg.held : 0) + Math.round(s.config.combat.aim.hit * aimed));
  practice(s, me, "melee", now, out, got);
  let under = false;
  if (got) {
    const h = mine ? t.attrs!.heldBy as Hold : (t.attrs ??= {}).heldBy = { id: me.id, squeezed: surprise ? cfg.surpriseSqueeze : 0 } satisfies Hold;
    addStatus(s, t, "held", now, undefined, { quiet: true });
    if (mine) h.squeezed++;
    under = h.squeezed >= breath(s, t);
    if (under) out.to(me.id, `You keep up the pressure until ${name} goes limp.`);
    else if (mine) out.to(me.id, `You tighten your grip on ${name}, who fights for air.`).to(t.id, `${capitalize(me.name)}'s grip tightens. You can't get a breath!`).room(`${capitalize(me.name)} tightens their grip on ${name}.`, me.id, t.id);
    else out.to(me.id, surprise ? `You come up behind ${name} and lock an arm around them before they know you're there.` : `You get your arms around ${name} and hold on.`)
      .to(t.id, `${capitalize(me.name)} has hold of you!`).room(`${capitalize(me.name)} gets hold of ${name}.`, me.id, t.id);
  } else {
    if (mine) letGo(s, t);
    out.to(me.id, mine ? `${capitalize(name)} twists out of your grip.` : `You make a grab for ${name} and come away with nothing.`)
      .to(t.id, mine ? `You twist free of ${me.name}!` : `${capitalize(me.name)} makes a grab for you and misses.`)
      .room(`${capitalize(me.name)} ${mine ? "loses their grip on" : "makes a grab for"} ${name}.`, me.id, t.id);
  }
  const hitBy = ((t.attrs ??= {}).hitBy ??= {}) as Record<string, number>;
  hitBy[me.id] = now;
  if (t.kind === "npc") onHurt(s, t, me, now);
  if (under) {
    // Nobody the wiser, if they were never seen.
    if (concealed(s, me, now) && !quietTakedown(s, me, t, now, out)) reveal(s, me);
    letGo(s, t);
    out.merge(knockOut(s, t, now, me));
  } else {
    if (got && (surprise || mine) && concealed(s, me, now)) startle(me, t);
    else reveal(s, me);
    out.event({ type: "miss", at: now, actor: me.id, target: t.id, text: `${me.name} grappled with ${name}`, data: { style: "grapple" } });
  }
  out.merge(onAssault(s, t, me, now));
  if (t.player) me.player!.hostileUntil = now + s.config.pvp.hostileMinutes * MINUTE;
  s.touch(t); s.touch(me);
  return out;
}

/** Try to get loose. */
function wriggle(s: AreaState, e: Entity, by: Entity, now: number): Out {
  const out = new Out(), cfg = s.config.combat.grapple;
  const free = s.rng.die(20) + might(s, e, now) + skillBonus(s, e, "athletics") + bulk(s, e)
    >= cfg.escape + Math.max(mod(by.stats?.str ?? 10), mod(by.stats?.agi ?? 10)) + skillBonus(s, by, "melee");
  if (free) {
    letGo(s, e);
    reveal(s, by);
    return out.to(e.id, `You tear yourself free of ${by.name}!`).to(by.id, `${capitalize(e.name)} breaks out of your grip!`).room(`${capitalize(e.name)} breaks free of ${by.name}.`, e.id, by.id);
  }
  return out.to(e.id, `You strain against ${by.name}'s grip, and it holds.`).to(by.id, `${capitalize(e.name)} strains against your grip.`).room(`${capitalize(e.name)} struggles in ${by.name}'s grip.`, e.id, by.id);
}

/** An NPC somebody has hold of does nothing else with its turn. Undefined if nobody has. */
export function heldTurn(s: AreaState, npc: Entity, now: number, realNow: number): Out | undefined {
  const by = holderOf(s, npc, now);
  if (!by) { if (npc.attrs?.heldBy) letGo(s, npc); return undefined; }
  const last = npc.attrs?.lastAttackAt as number | undefined;
  if (last !== undefined && realNow >= last && realNow - last < s.config.combat.npcAttackCooldownMs) return new Out();
  (npc.attrs ??= {}).lastAttackAt = realNow;
  npc.attrs.target = by.id;
  s.touch(npc);
  return wriggle(s, npc, by, now);
}

export function struggle(s: AreaState, me: Entity, now: number, realNow: number): Out {
  const by = holderOf(s, me, now);
  if (!by) { letGo(s, me); return new Out().to(me.id, "Nobody has hold of you."); }
  const busy = queueNext(s, me, realNow, "struggle", "try to break free");
  if (busy) return busy;
  (me.attrs ??= {}).lastAttackAt = realNow;
  s.touch(me);
  return wriggle(s, me, by, now);
}
