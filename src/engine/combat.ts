import { witnessesOf } from "./witnesses";
import { yours } from "./item-names";
import { BONES_NAME } from "./corpse-weights";
import { staysPut, tripOf, onJourney } from "./trips";
import { company, downedChoices } from "./rescue";
import { pronoun } from "./pronouns";
import { firearmBalance, weaponDamage } from "./ballistics";
import { advanceBleeding, cancelCompression } from "./bleeding";
import { changeHygiene } from "./hygiene";
// Tabletop-style combat: d20 + modifiers against defense, dice for damage,
// armor soaks. Teamwork matters: allies who recently hit the same target give
// an assist bonus, and everyone who helped shares XP and quest credit.

import { roofed } from "./shelter";
import { conditions } from "./conditions";
import { grantXp, practice, skillBonus, skillEdge } from "./progression";
import { canSee, concealed, detect, quietTakedown, reveal, startle } from "./stealth";
export { grantXp, levelFor } from "./progression";
import { wear } from "./interact";
import { meleeOf, modSum, silenced, spendMods } from "./gear-mods";
import { careKind, jamChance, soil, upkeepAccuracy, upkeepDamage } from "./upkeep";
import { CURRENCIES, fmt } from "./currencies";
import { TEMPLATES } from "./content";
import { wornGear, shieldOf } from "./carry";
import { gradeDiscovery, lootProgress, playerLevel } from "./quality";
import { triggerFieldTrap } from "./portable-gear";
import { discoverPortions } from "./portions";
import { fleeThreat, onDeath, onHurt, profileOf } from "./minds";
import { defends, wants, factionOf } from "./factions";
import { battleBlow, battleTurn, inBattle } from "./battles";
import { calledTarget, isPerson, paceOf, spoilIntent, squadTurn, squareUp, SQUADS } from "./squads";
import { drillOf, threatOf } from "./threat";
import { isAnimal } from "./world-actions";
import { workCooldown, type WorkCooldown } from "./work-cooldowns";
import { SOCIAL_RULES, attitudeOf, moralsOf, onAssault, onKilled, relationship, responseOf } from "./relationships";
import { beat, t } from "./markup";
import { armorNote, closeInLine, deathLine, fadingLine, hitLine, knockoutLine, missLine, parryLine, turnLine, type Blow } from "./fight-lines";
import { varyLine } from "./narration";
import { deadKeywords, deadName } from "./variety";
import { addStatus, hasStatus, removeStatus, statusMod } from "./statuses";
import { MINUTE } from "./config";
import { mod, roll } from "./rng";
import { attackRecoveryMs, recoveryLeft, switchingLeft } from "./switching";
import { heardLoading, hitUnseen, knowsOfShot, missedUnseen, nearMiss, seenFromBeside, unaware } from "./incoming";
import { leavePerch, perchOf } from "./perch";
import { coverHere, coverOf, dropSpent, enterCover, engaged, fireRound, gunshot, leaveCover, loadedIn, offhandOf, profileFor, rangeBetween, reloadGun, setRange, weaponTraits } from "./tactics";
import { spoilAim } from "./aiming";
import { heldTurn } from "./grappling";
import { AreaState, Out, capitalize, downedHelp, isAlive, isAwake } from "./state";
import type { AttackStyle, DamageType, Entity, Weapon } from "./types";

export interface AttackOptions {
  /** Pull punches: knock out instead of killing. */
  subdue?: boolean;
  /** Extra attack bonus (a stalked first shot when hunting). */
  bonus?: number;
  /** Throwing an item instead of using the wielded weapon. */
  thrown?: Entity;
  /** How the attacker wants to attack (from the verb: stab, slash, bash, shoot, punch). */
  style?: AttackStyle;
  /** The extra strike with the off-hand weapon (dual-wielding). */
  offhand?: boolean;
  /** A blow with everything behind it: hits harder, and may stagger. */
  heavy?: boolean;
  /** How steady they'd got before striking, 0 to 1 (aiming.ts). */
  aim?: number;
  /** Shooting from another place (longshot.ts), with the attacker only standing in here. */
  afar?: { bonus: number; seen: boolean; surprise: boolean };
}

const STYLE_TYPE: Record<AttackStyle, DamageType> = {
  stab: "pierce", slash: "slash", bash: "blunt", shoot: "ballistic", unarmed: "blunt", throw: "blunt",
};

const YOU_VERB: Record<AttackStyle, string> = { stab: "stab", slash: "slash", bash: "bash", shoot: "shoot", throw: "hit", unarmed: "punch" };
/** For the record of what happened, not for reading (fight-lines.ts). */
const THEY_VERB: Record<AttackStyle, string> = { stab: "stabs", slash: "slashes", bash: "bashes", shoot: "shoots", throw: "hits", unarmed: "punches" };

interface Wielded {
  w: Weapon;
  name: string;
  item?: Entity;
  /** Natural attack verb for animals (bites, nips). */
  natural?: string;
}

export function weaponOf(state: AreaState, e: Entity, offhand = false): Wielded {
  const item = state.get(offhand ? e.equipment?.offhand : e.equipment?.weapon);
  // Template first, so items made before a template gained a field (like styles) still get it.
  if (item?.weapon && item.loc.in === e.id) return { w: { ...TEMPLATES[item.template ?? ""]?.weapon, ...item.weapon, styles: item.weapon.styles ?? TEMPLATES[item.template ?? ""]?.weapon?.styles }, name: item.name, item };
  if (e.npc?.attack) return { w: e.npc.attack, name: "", natural: e.npc.attack.verb };
  return { w: { damage: state.config.combat.unarmed, styles: ["unarmed"] }, name: "" };
}

/** Pick the attack style: what the player asked for if the weapon allows it, else the weapon's default. */
export function resolveStyle(w: Weapon, requested?: AttackStyle): { style: AttackStyle; fellBack: boolean } {
  const styles = w.styles?.length ? w.styles : [w.ranged ? "shoot" : "bash"] as AttackStyle[];
  if (!requested) return { style: styles[0]!, fellBack: false };
  if (requested === "unarmed") return { style: "unarmed", fellBack: false };
  if (styles.includes(requested)) return { style: requested, fellBack: false };
  return { style: styles[0]!, fellBack: true };
}

function armorOf(state: AreaState, e: Entity, active = true, damageType?: DamageType): { soak: number; bulk: number; resist: Partial<Record<DamageType, number>>; armor?: Entity; blocker?: Entity; pieces: Entity[] } {
  const body = state.get(e.equipment?.armor);
  const armor = body?.armor && !body.wearable && body.loc.in === e.id ? body : undefined;
  const main = state.get(e.equipment?.weapon);
  const shield = active && damageType !== "ballistic" && !offhandOf(state, e) && !(main?.loc.in === e.id && main.weapon && weaponTraits(main.weapon, main).twoHanded) ? shieldOf(state, e) : undefined;
  const extra = wornGear(state, e).filter(g => g.armor && (g.wearable?.slot !== "shield" || g.id === shield?.id));
  const pieces = [...new Map([...(armor ? [armor] : []), ...extra].map(g => [g.id, g])).values()];
  for (const piece of pieces) {
    const tpl = TEMPLATES[piece.template ?? ""]?.armor;
    if (tpl && (!piece.armor!.kind || !piece.armor!.resist)) piece.armor = { ...tpl, ...piece.armor!, kind: piece.armor!.kind ?? tpl.kind, resist: piece.armor!.resist ?? tpl.resist };
  }
  const resist: Partial<Record<DamageType, number>> = {};
  for (const type of ["slash", "pierce", "blunt", "ballistic"] as DamageType[]) {
    resist[type] = (armor?.armor?.resist?.[type] ?? 0) + Math.min(2, extra.reduce((n, g) => n + (g.armor?.resist?.[type] ?? 0), 0));
  }
  return {
    armor, pieces, resist, blocker: shield ?? (armor?.armor?.kind === "hard" ? armor : undefined),
    soak: (armor?.armor?.soak ?? 0) + Math.min(2, extra.reduce((n, g) => n + (g.armor?.soak ?? 0), 0)),
    bulk: pieces.reduce((n, g) => n + (g.armor?.bulk ?? 0), 0),
  };
}

function stanceOf(state: AreaState, e: Entity) {
  const st = (e.attrs?.stance as "defensive" | "normal" | "aggressive" | undefined) ?? "normal";
  return state.config.combat.stances[st] ?? state.config.combat.stances.normal;
}

function guarding(state: AreaState, e: Entity, now: number): boolean {
  const reaction = e.npc?.mind?.reaction;
  return !!reaction && ["guard", "flee"].includes(reaction.kind) && reaction.until > now && state.get(reaction.target)?.loc.area === state.area.id;
}

export function defenseOf(state: AreaState, e: Entity, now: number): number {
  if (!isAwake(e, now) || e.conditions?.bound) return 0;
  return state.config.combat.baseDefense + mod(e.stats?.agi ?? 10) + skillBonus(state, e, "athletics") - armorOf(state, e).bulk + stanceOf(state, e).defense + statusMod(e, "defense", now) + (guarding(state, e, now) ? 3 : 0) + (training(e)?.defense ?? 0);
}

/** What practice at this has made of an enemy, over what their build and their weapon give them. Fighters in a battle are evenly matched. */
function training(e: Entity): { attack: number; damage: number; defense: number } | undefined {
  return e.kind === "npc" && !inBattle(e) && isPerson(e) ? SQUADS.training[threatOf(e) - 1] : undefined;
}

/** Allies (not the attacker) who hit this target within the assist window. */
function assistersOf(state: AreaState, target: Entity, attacker: Entity, now: number): Entity[] {
  const hitBy = (target.attrs?.hitBy as Record<string, number> | undefined) ?? {};
  return Object.entries(hitBy)
    .filter(([id, at]) => id !== attacker.id && now - at <= state.config.combat.assistWindowMs)
    .map(([id]) => state.get(id))
    .filter((e): e is Entity => !!e && e.loc.area === state.area.id && isAwake(e, now));
}

function needsPenalty(state: AreaState, e: Entity): number {
  const n = e.needs;
  if (!n || e.kind !== "player") return 0;
  let p = n.hunger >= state.config.needs.warnAt || n.thirst >= state.config.needs.warnAt ? state.config.needs.hungryPenalty : 0;
  if ((n.energy ?? 100) < state.config.energy.warnAt) p += state.config.energy.tiredPenalty;
  return p;
}

/** Current real-time cooldown for the web UI; work pacing does not block unrelated actions. */
export function readyIn(state: AreaState, e: Entity, realNow: number, gameNow: number): { ms: number; total: number; why: "" | "recovering" | "switching" | "stunned" | "searching" | "travelling" | "working" | WorkCooldown["why"] } {
  const cc = state.config.combat;
  const trip = tripOf(state, e);
  if (trip && trip.until > realNow) return { ms: trip.until - realNow, total: trip.total, why: staysPut(trip) ? "working" : "travelling" };
  const searching = e.attrs?.searching as { until: number; total: number } | undefined;
  if (searching && searching.until > realNow) return { ms: searching.until - realNow, total: searching.total, why: "searching" };
  const last = (e.attrs?.lastAttackAt as number | undefined) ?? 0;
  const recovery = attackRecoveryMs(state, e);
  const swing = Math.max(0, recovery - (realNow - last));
  const stun = Math.max(0, ((e.conditions?.stunnedUntil ?? 0) - gameNow) / state.config.time.scale);
  const change = switchingLeft(e, realNow);
  if (stun > Math.max(swing, change?.ms ?? 0)) return { ms: Math.ceil(stun), total: Math.max(Math.ceil(stun), cc.stunSeconds * 1000), why: "stunned" };
  if (change && change.ms >= swing) return { ms: change.ms, total: change.total, why: "switching" };
  if (swing > 0) return { ms: swing, total: recovery, why: "recovering" };
  // Combat recovery takes priority; digging/building only pace another stroke of that work.
  return workCooldown(e, realNow) ?? { ms: 0, total: 0, why: "" };
}

/** A move made before the last one is finished waits its turn (the host runs it when they've recovered). Undefined if they're ready now. */
export function queueNext(state: AreaState, me: Entity, realNow: number, line: string, doing: string, target?: Entity): Out | undefined {
  const wait = recoveryLeft(state, me, realNow);
  if (wait <= 0) return undefined;
  const change = switchingLeft(me, realNow);
  const next = change && change.ms >= wait ? state.get(change.to) : undefined, readying = next && yours(next);
  const out = new Out().to(me.id, `You're still ${readying ? `getting ${readying} ready` : "recovering"} (${(wait / 1000).toFixed(1)}s), then you'll ${doing}.`);
  out.host.push({ type: "next", player: me.id, line, ms: wait, target: target?.id });
  return out;
}

export function isStunned(e: Entity, now: number): boolean {
  return (e.conditions?.stunnedUntil ?? 0) > now;
}

export function attack(state: AreaState, attacker: Entity, target: Entity, now: number, opts: AttackOptions = {}): Out {
  const out = new Out();
  cancelCompression(state, attacker, out, now);
  // Striking gives you away, unless it was done quietly enough (below).
  let unseen = false;
  let blind: Entity[] = [];
  // What the bang does to everyone near is told after the shot itself.
  const bang = new Out();
  // And what anybody learned from it, after that.
  const learnt = new Out();
  const finish = () => {
    out.merge(bang);
    out.merge(learnt);
    // They've no idea who it was, or their answer has to wait until they get there.
    if (opts.afar) return opts.afar.seen ? out.merge(onAssault(state, target, attacker, now)) : out;
    if (!unseen) reveal(state, attacker);
    // Now they know who.
    const spot = blind.filter((p) => isAwake(p, now) && canSee(state, p, attacker, now)).map((p) => p.id);
    if (spot.length) out.to(spot, t("bad", `That's when you see ${attacker.name}, up out of hiding with ${style === "throw" ? "one arm still out from the throw" : `${wName || "weapon"} still raised`}.`));
    out.merge(onAssault(state, target, attacker, now));
    // Dual-wielding: a second, weaker strike with the off-hand weapon.
    if (!unseen && !opts.offhand && !opts.thrown && attacker.equipment?.offhand && isAlive(target) && state.get(target.id) && target.loc.area === state.area.id) {
      const off = offhandOf(state, attacker);
      if (off) out.merge(attack(state, attacker, target, now, { offhand: true, subdue: opts.subdue }));
    }
    return out;
  };
  const cfg = state.config;
  const cc = cfg.combat;
  const stats = attacker.stats!;
  let { w, name: wName, item, natural } = weaponOf(state, attacker, !!opts.offhand);
  let style: AttackStyle;
  if (opts.thrown) {
    const t = opts.thrown;
    w = { damage: t.weapon?.damage ?? `1d2+${Math.floor((t.item?.weight ?? 0) / 3)}`, accuracy: t.weapon?.accuracy };
    wName = t.name;
    item = t;
    natural = undefined;
    style = "throw";
  } else if (opts.style === "unarmed" && !natural) {
    w = { damage: cc.unarmed, styles: ["unarmed"] };
    wName = "";
    item = undefined;
    style = "unarmed";
  } else {
    const r = resolveStyle(w, opts.style);
    style = r.style;
    if (r.fellBack && opts.style && wName) {
      out.to(attacker.id, `You can't ${opts.style} with ${item ? yours(item) : wName}, so you ${YOU_VERB[style]} instead.`);
    }
  }
  // Striking with a firearm does not deal its ammunition's damage.
  let dmgExpr = w.ranged && style === "bash" ? cc.unarmed : (w.ranged && style === "stab" && meleeOf(item)) || (style === "shoot" ? weaponDamage(w) : w.damage);
  let ranged = style === "shoot" || style === "throw";
  // To knock somebody out you use the flat of it, or the handle.
  const stunning = !!opts.subdue && attacker.kind === "player" && !ranged;
  if (stunning && (style === "stab" || style === "slash")) style = "bash";

  const traits = weaponTraits(w, item);
  let shotFired = false;
  if (style === "shoot" && w.ammo && item && state.rng.next() < jamChance(item) && (loadedIn(state, attacker, item, w) > 0 || !traits.magazine)) {
    // A fouled gun jams: clearing it is the turn, and no round is spent.
    out.to(attacker.id, t("bad", `${capitalize(yours(item))} jams! You work the action to clear it.`));
    const heard = unaware(state, attacker, now).map((p) => p.id);
    out.room(`${capitalize(attacker.name)}'s gun jams.`, attacker.id, ...heard);
    if (heard.length) out.to(heard, heardLoading(true, w, item));
    soil(state, item);
    return out;
  }
  if (style === "shoot" && w.ammo) {
    if (item && traits.magazine) {
      // A magazine gun: shoot what's loaded; when it runs dry, reloading is this turn.
      if (fireRound(state, attacker, item, w)) shotFired = true;
      else if (reloadGun(state, attacker, item, w) > 0) {
        if (attacker.player) attacker.attrs!.reloadedAt = attacker.attrs!.lastAttackAt;
        out.to(attacker.id, `*Click.* Empty. You reload ${yours(item)} (${loadedIn(state, attacker, item, w)}/${traits.magazine}).`);
        const heard = unaware(state, attacker, now).map((p) => p.id);
        out.room(`${capitalize(attacker.name)} reloads.`, attacker.id, ...heard);
        if (heard.length) out.to(heard, heardLoading(false, w, item));
        return out;
      }
    } else if (state.consume(attacker.id, w.ammo, 1)) shotFired = true;
    if (!shotFired) {
      out.to(attacker.id, `*Click.* ${capitalize(item ? yours(item) : wName)} is empty, so you swing it like a club.`);
      dmgExpr = cc.unarmed;
      ranged = false;
      style = "bash";
    }
  }
  const firearm = shotFired && style === "shoot" ? firearmBalance(w) : undefined;
  const dtype: DamageType = style === "throw" ? (opts.thrown?.attrs?.blade ? "pierce" : "blunt") : STYLE_TYPE[style];
  const sm = cc.styles[style] ?? { accuracy: 0, armorPen: 0, bleedChance: 0, stunChance: 0 };

  // Range: melee has to close in first; an opening shot at someone not already on you starts near.
  const fighting = target.attrs?.target === attacker.id || attacker.attrs?.target === target.id || engaged(state, attacker, target, now);
  if (!opts.afar && ranged && !fighting && isAwake(target, now) && !target.conditions?.bound) setRange(state, attacker, target, "near", now);
  const band = opts.afar ? "far" : rangeBetween(state, attacker, target, now);
  const hidden = !opts.offhand && concealed(state, attacker, now);
  // The last moment they have to notice: a check they've made just now stands (detect).
  const surprise = opts.afar ? (opts.afar.surprise ? cfg.stealth.surpriseBonus : 0) : hidden && !(attacker.kind === "player" ? detect(state, target, attacker, now, out) : canSee(state, target, attacker, now)) ? cfg.stealth.surpriseBonus : 0;
  if (!ranged && surprise) setRange(state, attacker, target, "close", now);
  else if (!ranged && band !== "close" && isAwake(target, now)) {
    const left = leaveCover(state, attacker);
    leavePerch(state, attacker);
    const up = perchOf(state, target);
    setRange(state, attacker, target, "close", now);
    if (target.kind === "npc" && attacker.kind === "player") (target.attrs ??= {}).target ??= attacker.id;
    const said = up || left ? undefined : closeInLine(state, attacker, target);
    out.to(attacker.id, said?.attacker ?? `You ${left ? `break from ${left} and ` : ""}${up ? `climb up ${up.name} after` : "close in on"} ${target.name}.`);
    out.to(target.id, t("bad", said?.target ?? `${capitalize(attacker.name)} ${up ? `comes up ${up.name} after` : "charges"} you!`) + beat("warn"));
    out.room(said?.room ?? `${capitalize(attacker.name)} ${up ? `climbs up ${up.name} after` : "closes in on"} ${target.name}.`, attacker.id, target.id);
    return out;
  }
  if (!ranged) leaveCover(state, attacker);
  else if (!opts.afar) setRange(state, attacker, target, band, now);
  const reach = profileFor(w, style, item)[band];
  if (reach === undefined) {
    out.to(attacker.id, `${target.name} is too far off for that.`);
    return out;
  }
  const rangeMod = ranged ? reach : 0;
  const tCover = ranged && band !== "close" ? coverOf(state, target) : undefined;
  const quiet = shotFired && silenced(item);
  if (shotFired && item) { soil(state, item); spendMods(state, attacker, item, out, true); }
  if (shotFired && traits.loud && !opts.afar) bang.merge(gunshot(state, attacker, now, (npc) => fleeThreat(state, npc, now, now)));
  if (shotFired && traits.recover > 0 && state.rng.next() < traits.recover) dropSpent(state, w.ammo!, now, attacker, target);
  if (opts.thrown?.loc.area === state.area.id) {
    (opts.thrown.attrs ??= {}).projectileTarget = target.id;
    state.touch(opts.thrown);
  }

  const assisters = assistersOf(state, target, attacker, now);
  // Working together is a skill: a crowd of robbers gets nothing out of there being a crowd of them (squads.ts).
  const assist = Math.min(cc.assistCap, assisters.length * (attacker.kind === "npc" && target.kind === "player" && !inBattle(attacker) ? SQUADS.assist[drillOf(attacker)]! : cc.assistBonus));
  // You can't hit what you can hardly see, unless it's right in front of you.
  let rangedPenalty = ranged && band !== "close" ? -conditions(state, now).shot : 0;
  if (ranged && !roofed(state) && state.weather?.condition === "storm") rangedPenalty += cfg.weather.stormRangedPenalty;

  const skill = !ranged ? "melee" : traits.draw ? "archery" : "marksmanship";
  const d20 = state.rng.die(20);
  const aimed = Math.round((surprise ? cc.aim.unaware : cc.aim.hit) * (opts.aim ?? 0));
  const trained = target.kind === "player" ? training(attacker) : undefined;
  const attackMod = aimed + (trained?.attack ?? 0) + mod(ranged ? stats.agi : stats.str) + (w.accuracy ?? 0) + sm.accuracy + assist + (opts.bonus ?? 0) + (opts.afar?.bonus ?? 0)
    + skillBonus(state, attacker, skill) + surprise
    + stanceOf(state, attacker).attack + statusMod(attacker, "attack", now) - needsPenalty(state, attacker) - rangedPenalty
    + rangeMod + (style === "shoot" ? upkeepAccuracy(item) : 0) - (opts.offhand ? Math.max(1, cc.offhandPenalty - (skillBonus(state, attacker, "melee") >= 2 ? 1 : 0)) : 0);
  const steady = (opts.aim ?? 0) >= 1;
  const def = defenseOf(state, target, now) + Math.ceil((tCover?.defense ?? 0) * (steady ? cc.aim.cover : 1));
  const helpless = def === 0;
  const hit = helpless || d20 === 20 || (d20 !== 1 && d20 + attackMod >= def);
  // Players here who can't see who's shooting are told what the shot does, not who fired it.
  blind = shotFired || style === "throw" ? unaware(state, attacker, now) : [];
  const knows = blind.includes(target) ? knowsOfShot(state, target, attacker, now) : "who";
  const besides = blind.filter((p) => p.id !== target.id).map((p) => p.id);
  if ((shotFired || style === "throw") && target.player) (target.attrs ??= {}).shotAt = now;
  if (surprise) out.to(attacker.id, `You strike from concealment (+${surprise}).`);
  if (isAwake(target, now) && !target.conditions?.bound && target.npc?.owner !== attacker.name) {
    practice(state, attacker, skill, now, learnt, hit);
    practice(state, target, "athletics", now, learnt, !hit);
  }

  if (target.conditions?.resting) {
    delete target.conditions.resting;
    out.to(target.id, "You're jolted awake!");
  }
  // Nobody goes on creeping about with somebody swinging at them.
  if (target.concealment?.mode === "sneaking") reveal(state, target);
  // Remember who hit whom, for assist bonuses and shared credit.
  const attrs = (target.attrs ??= {});
  const hitBy = ((attrs.hitBy as Record<string, number> | undefined) ??= {});
  hitBy[attacker.id] = now;
  if (target.player) target.player.recentAttackers = [
    { id: attacker.id, area: state.area.id, at: now },
    ...(target.player.recentAttackers ?? []).filter(e => e.id !== attacker.id),
  ].slice(0, 8);
  state.touch(target);

  const tName = target.name;
  const teamNote = (assist ? ` (teamwork +${assist})` : "") + (aimed ? ` (aimed +${aimed})` : "");
  const theyV = natural && !opts.style ? natural : THEY_VERB[style];
  const blow: Blow = { attacker, target, style, weapon: w, name: wName, item, natural: opts.style && !isAnimal(attacker) ? undefined : natural };

  if (!hit) {
    const how = ranged ? "goes wide" : `${tName} dodges`;
    const said = missLine(state, blow, { fumble: d20 === 1, short: def - d20 - attackMod, cover: tCover?.name });
    out.to(attacker.id, `${t("miss", `${said.attacker}.${teamNote}`)}${beat("miss")}`);
    out.to(target.id, `${t("miss", knows !== "who" ? missedUnseen(state, target, knows, w, item, tCover?.name)
      : `${said.target}.${shotFired && target.player && !tCover ? ` ${nearMiss(state, target, w, item)}` : ""}`)}${beat("dodge")}`);
    out.room(`${said.room}.`, attacker.id, target.id, ...besides);
    if (besides.length) out.to(besides, seenFromBeside(state, tName, false, w, item));
    out.event({ type: "miss", at: now, actor: attacker.id, target: target.id, text: `${attacker.name} missed ${tName} (${how})`, data: { style } });
    return finish();
  }

  // Defender reactions against melee: parry with a weapon, block with hard armor.
  const melee = !ranged;
  const tWeapon = state.get(target.equipment?.weapon);
  const tArmor = armorOf(state, target, !helpless, dtype);
  if (melee && !helpless && !surprise && d20 !== 20 && tWeapon?.weapon && !tWeapon.weapon.ranged && tWeapon.loc.in === target.id && !offhandOf(state, target)) {
    const parry = cc.parryChance + (guarding(state, target, now) ? 0.25 : 0) + stanceOf(state, target).parry + modSum(tWeapon, "parry") + mod(target.stats?.agi ?? 10) * 0.02;
    if (state.rng.next() < parry) {
      wear(state, target, tWeapon, out);
      const said = parryLine(state, blow, tWeapon);
      out.to(attacker.id, `${said.attacker}.${beat("miss")}`);
      out.to(target.id, `${said.target}!${beat("dodge")}`);
      out.room(`${said.room}.`, attacker.id, target.id);
      out.event({ type: "miss", at: now, actor: attacker.id, target: target.id, text: `${tName} parried ${attacker.name}`, data: { parry: true } });
      return finish();
    }
  }

  const crit = d20 >= (steady ? (surprise ? cc.aim.critUnaware : cc.aim.crit) : 20);
  // A blow placed with care does the better of two rolls.
  let dmg = (steady ? Math.max(roll(state.rng, dmgExpr), roll(state.rng, dmgExpr)) : roll(state.rng, dmgExpr)) + (opts.offhand ? 0 : ranged ? (style === "shoot" && traits.draw ? Math.max(0, mod(stats.str)) : 0) : mod(stats.str));
  if (crit) dmg += roll(state.rng, dmgExpr);
  if (opts.heavy) dmg += roll(state.rng, dmgExpr);
  dmg += trained?.damage ?? 0;
  if (surprise && attacker.kind === "player") for (let i = 0; i < cfg.stealth.surpriseDice; i++) dmg += roll(state.rng, dmgExpr);
  if (!ranged && item && !natural) dmg += upkeepDamage(item);
  const resist = tArmor.resist[dtype] ?? 0;
  const unarmoredDamage = Math.max(1, dmg);
  let soak = firearm ? Math.max(0, Math.max(0, tArmor.soak - firearm.armorPen) + resist)
    : Math.max(0, tArmor.soak + resist - sm.armorPen);
  if (dtype === "slash" && !tArmor.armor) dmg += cc.slashVsUnarmored;
  let blocked = false;
  if (melee && !helpless && !surprise && tArmor.blocker && state.rng.next() < cc.blockChance) {
    soak += cc.blockReduction;
    blocked = true;
  }
  dmg = Math.max(1, dmg - soak);
  const ts = target.stats!;
  const before = ts.hp;
  ts.hp -= dmg;
  cancelCompression(state, target, out, now);
  state.touch(target);
  if (target.kind === "npc") onHurt(state, target, attacker, now);
  spoilAim(state, target, out);
  if (target.kind === "npc") spoilIntent(state, target, out);

  const critText = crit ? t("crit", " A critical hit!") : "";
  // Worth knowing when it's their gear that's stopping you.
  const gear = blocked ? tArmor.blocker : soak > 0 && soak * 2 >= unarmoredDamage ? tArmor.armor ?? tArmor.pieces[0] : undefined;
  const gearNote = gear ? ` (${armorNote(state, blow, gear.name, blocked)})` : "";
  const said = hitLine(state, blow, { dmg, crit, helpless });
  const fading = (view: "attacker" | "target") => { const line = fadingLine(state, blow, before, view); return line && ` ${line}`; };
  out.to(attacker.id, `${said.attacker}: ${t("good", `${dmg} damage`)}.${critText}${gearNote}${teamNote}${attacker.kind === "player" ? fading("attacker") : ""}${beat("hit")}`);
  const hurt = t("dmg", `${dmg} damage`);
  out.to(target.id, `${knows !== "who" ? hitUnseen(state, target, knows, hurt, w, item) : `${said.target}: ${hurt}!`}${critText}${gearNote} (${Math.max(0, Math.round(ts.hp))}/${ts.maxHp} hp)${target.kind === "player" ? fading("target") : ""}${beat("hurt")}`);
  out.room(`${said.room}.${critText}`, attacker.id, target.id, ...besides);
  if (besides.length) out.to(besides, seenFromBeside(state, tName, true, w, item));
  out.event({
    type: "attack", at: now, actor: attacker.id, target: target.id,
    text: `${attacker.name} ${theyV} ${tName} for ${dmg}`, data: { dmg, weapon: item?.template, style, type: dtype },
  });

  // Gear wears with use: the weapon that landed the blow, and armor that took some of it.
  if (item && !natural && item.loc.in === attacker.id) {
    if (!ranged && careKind(item) === "blade") soil(state, item);
    wear(state, attacker, item, out);
  }
  // Spikes, weights and poison do their work where the weapon lands.
  const fitted = (what: "bleed" | "stun" | "poison") => (style === "throw" || (style === "shoot") !== !!w.ranged ? 0 : modSum(item, what));
  if (dtype !== "blunt") {
    changeHygiene(state, target, 0, Math.min(30, dmg * 3));
    if (!ranged) changeHygiene(state, attacker, 0, Math.min(15, dmg));
  }
  const bleedChance = (firearm ? firearm.bleedChance * Math.min(1, dmg / unarmoredDamage) : sm.bleedChance) + fitted("bleed"), modStun = fitted("stun"), poison = Math.min(1, fitted("poison") + (w.poisonChance ?? 0));
  if (item && !natural) spendMods(state, attacker, item, out);
  if (soak > 0) for (const piece of tArmor.pieces) {
    if ((piece.armor?.soak ?? 0) + (piece.armor?.resist?.[dtype] ?? 0) > 0 || (blocked && piece.id === tArmor.blocker?.id)) wear(state, target, piece, out);
  }

  if (poison > 0 && (ts.hp > 0 || target.kind === "player" || opts.subdue) && state.rng.next() < poison) addStatus(state, target, "poisoned", now, out);

  // A gunshot can leave a serious wound even when the impact knocks a player out.
  const canBleed = ts.hp > 0 || (!!firearm && (target.kind === "player" || opts.subdue));
  if (canBleed && bleedChance > 0 && state.rng.next() < bleedChance) {
    const rate = firearm?.bleedPerMinute ?? cc.bleedPerMinute;
    advanceBleeding(state, target, target.updatedAt, now, out);
    const wound = target.conditions?.bleeding;
    if (!wound) {
      target.conditions = { ...target.conditions, bleeding: { since: now, until: now + cc.bleedMinutes * MINUTE, perMinute: rate } };
      out.to(target.id, t("bad", firearm ? "The shot leaves you bleeding! Use a bandage or 'compress' to hold pressure." : "You're bleeding! Use a bandage or 'compress' to hold pressure."));
      out.room(`${capitalize(tName)} is bleeding.`, target.id);
    } else if (firearm && rate > wound.perMinute) {
      wound.perMinute = rate;
      wound.until = Math.max(wound.until, now + cc.bleedMinutes * MINUTE);
      out.to(target.id, t("bad", "The gunshot worsens your bleeding. You need to tend the wound."));
    }
    state.touch(target);
  }

  // One good knock can do it, whatever they have left.
  const ko = cc.knockOut;
  const wentUnder = stunning && melee && !opts.offhand && ts.hp > 0 && isAwake(target, now) && state.rng.next() < Math.min(1, ko.toughHp / ts.maxHp)
    * (ko.base + ko.hurt * (1 - ts.hp / ts.maxHp) + (surprise ? ko.unaware : 0) + (steady ? ko.aimed : 0) + (crit ? ko.crit : 0) + ko.perSkill * skillEdge(state, attacker, "melee"));
  if (surprise && attacker.kind === "player" && !opts.afar) {
    unseen = quiet || (melee && (ts.hp <= 0 || wentUnder) && quietTakedown(state, attacker, target, now, out));
    if (unseen) startle(attacker, target);
    else reveal(state, attacker);
  }
  if (ts.hp <= 0 || wentUnder) {
    if (target.kind === "player" || opts.subdue || onlyStunned(state, target, attacker, dtype, helpless)) out.merge(knockOut(state, target, now, attacker, "blow"));
    else out.merge(kill(state, target, now, attacker));
    return finish();
  }

  const stunChance = sm.stunChance + modStun + (opts.heavy ? SQUADS.heavyStun : 0) + (crit && dtype === "blunt" ? 1 : 0);
  if (stunChance > 0 && state.rng.next() < stunChance) {
    const secs = cc.stunSeconds * (crit && dtype === "blunt" ? 2 : 1);
    target.conditions = { ...target.conditions, stunnedUntil: now + secs * 1000 * cfg.time.scale };
    const kd = crit && dtype === "blunt";
    if (kd) addStatus(state, target, "knocked_down", now, out);
    else {
      out.to(target.id, t("bad", "You're dazed!"));
      out.room(`${capitalize(tName)} staggers, dazed.`, target.id);
    }
  }
  return finish();
}

function encounterFacts(state: AreaState, target: Entity, now: number, by?: Entity) {
  // Actual attackers, unlike XP credit which can also include nearby party members.
  const attackers = new Set([...(by ? [by.id] : []), ...Object.entries((target.attrs?.hitBy as Record<string, number> | undefined) ?? {})
    .filter(([, at]) => now >= at && now - at <= state.config.combat.assistWindowMs).map(([id]) => id)]);
  const participants = [...attackers].flatMap(id => { const e = state.get(id); return e ? [{ id, name: e.name, player: !!e.player }] : []; });
  const subject = { id: target.id, name: target.name, animal: ["prey", "predator", "livestock"].includes(target.npc?.role ?? ""),
    aggressive: target.npc?.temper === "aggressive", faction: factionOf(target)?.id, owner: target.npc?.owner };
  return { subject, participants };
}

/** What would have killed them only puts them out, now and then: a club more often than a blade. Somebody already down isn't so lucky. */
function onlyStunned(state: AreaState, target: Entity, by: Entity, type: DamageType, helpless: boolean): boolean {
  if (helpless || !by.player || !isPerson(target)) return false;
  const c = state.config.knockout.insteadOfDeath;
  return state.rng.next() < (type === "blunt" ? c.blunt : type === "ballistic" ? c.shot : c.other);
}

export function knockOut(state: AreaState, target: Entity, now: number, by?: Entity, cause: "blow" | "bleeding" = "blow"): Out {
  const out = new Out();
  const cfg = state.config.knockout;
  const minutes = target.kind === "player" ? cfg.playerMinutes : cfg.npcMinutes;
  target.stats!.hp = Math.max(0, target.stats!.hp);
  target.conditions = { ...target.conditions, unconsciousUntil: now + minutes * MINUTE };
  if (target.attrs) for (const k of ["target", "downAlone", "mateNear", "rescue", "intent", "leaving"]) delete target.attrs[k];
  delete target.concealment;
  leavePerch(state, target);
  if (target.attrs) { delete target.attrs.aim; delete target.attrs.heldBy; }
  if (target.statuses) delete target.statuses.held;
  state.touch(target);
  const tName = capitalize(target.name);
  if (target.kind === "player") {
    out.to(target.id, `You collapse, the world going grey.\n${downedHelp(state, target, now)}`);
    const awake = company(state, target, now).map((p) => p.id);
    out.room(`${tName} collapses, unconscious!`, target.id, ...awake);
    if (awake.length) out.to(awake, `${tName} collapses, unconscious! ${downedChoices(target)}`);
    if (target.player?.group) out.host.push({ type: "down", player: target.id });
    const lose = state.config.money.loseWhenDowned;
    for (const c of lose > 0 ? Object.values(CURRENCIES) : []) {
      const n = Math.floor(state.countOf(target.id, c.template) * lose);
      if (n <= 0) continue;
      state.consume(target.id, c.template, n);
      state.spawn(c.template, { area: state.area.id }, now).item!.qty = n;
      out.room(`${fmt(c.id, n)} spills from ${target.name}'s pockets.`);
    }
  } else {
    out.room(knockoutLine(state, target, by, cause) + beat("down"));
  }
  // Beaten is beaten: it counts as much as a killing, once.
  const credit = target.kind === "npc" ? creditFor(state, target, now, by) : [], before = !!target.attrs?.beaten;
  if (credit.length) {
    rollLoot(state, target, target, credit);
    defeatXp(state, target, credit, 1, out);
    (target.attrs ??= {}).beaten = true;
  }
  out.event({ type: "knockout", at: now, actor: by?.id, target: target.id, text: `${by?.name ?? "Something"} knocked out ${target.name}`,
    data: { ...encounterFacts(state, target, now, by), ...(target.kind === "npc" ? { template: target.template, faction: target.attrs?.faction, credit: credit.map((c) => c.id), ...(before ? { beaten: true } : {}) } : {}) } });
  // Aggressors forget a downed player.
  for (const e of state.here()) {
    if (e.attrs?.target === target.id) {
      delete e.attrs.target;
      state.touch(e);
    }
  }
  return out;
}

/** An NPC dies: leaves a corpse holding its belongings, and everyone who helped gets credit. */
export function kill(state: AreaState, target: Entity, now: number, by?: Entity, cause = "killed"): Out {
  const out = new Out();
  if (!state.get(target.id)) return out;
  const cfg = state.config;
  const credit = creditFor(state, target, now, by);
  const { subject, participants } = encounterFacts(state, target, now, by);
  const witnesses = by ? witnessesOf(state, by, now, target).map(w => w.id) : [];
  if (target.kind === "npc" && by && cause === "killed") onKilled(state, target, by, now);
  if (target.kind === "npc") onDeath(state, target, now);
  const corpse = makeCorpse(state, target, now);
  if (cause === "killed") rollLoot(state, target, corpse, credit);
  out.room(cause === "starved" ? `${capitalize(target.name)} has died.` : (by && cause === "killed" ? deathLine(state, target, by) : `${capitalize(target.name)} dies.`) + beat("down"));

  defeatXp(state, target, credit, 1, out);
  out.event({
    type: "death", at: now, actor: by?.id, target: target.id,
    text: `${target.name} ${cause}${by ? ` by ${by.name}` : ""}; corpse left`,
    data: {
      template: target.template, faction: target.attrs?.faction, cause, spawnedBy: target.npc?.spawnedBy,
      corpse: corpse.id, credit: credit.map((c) => c.id), subject, participants, witnesses, ...(target.attrs?.beaten ? { beaten: true } : {}),
    },
  });
  return out;
}

/** Something extra on them, rolled once however they went down, using pre-reward levels. The shared body has the same for everyone. */
function rollLoot(state: AreaState, target: Entity, into: Entity, credit: Entity[]): void {
  const loot = target.npc?.loot ?? TEMPLATES[target.template ?? ""]?.npc?.loot, cfg = state.config;
  if (target.kind !== "npc" || target.npc?.owner || !loot?.length || !credit.length || target.attrs?.beaten) return;
  const level = Math.floor(credit.reduce((sum, p) => sum + playerLevel(state, p), 0) / credit.length);
  const progress = lootProgress(level, cfg.loot);
  // People with nothing have nothing; people who are good at this have done well out of it.
  const chance = (cfg.loot.enemyChanceStart + (cfg.loot.enemyChanceEnd - cfg.loot.enemyChanceStart) * progress) * cfg.loot.byThreat[threatOf(target) - 1]!;
  if (state.rng.next() >= chance) return;
  const found = state.give(into, state.rng.pick(loot)!, state.now);
  gradeDiscovery(state, found, level, "enemy");
  discoverPortions(state, found);
}

/** XP for beating somebody: `share` of what they're worth, less whatever has been had for them already. */
export function defeatXp(state: AreaState, target: Entity, credit: Entity[], share: number, out: Out, forWhat = ""): void {
  const had = (target.attrs?.xpHad as number | undefined) ?? 0, cfg = state.config;
  if (had >= share || !credit.length) return;
  const xp = (target.stats?.maxHp ?? 5) * cfg.xp.perHp * (["prey", "predator", "livestock"].includes(target.npc?.role ?? "") ? 1 : cfg.xp.byThreat[threatOf(target) - 1]!) * (share - had);
  (target.attrs ??= {}).xpHad = share;
  state.touch(target);
  for (const p of credit) {
    if (!p.player) continue;
    const others = credit.filter((c) => c.id !== p.id && c.kind === "player").length;
    const notes = [forWhat && `for ${forWhat}`, others && `(group bonus x${others})`].filter(Boolean).join(" ");
    out.merge(grantXp(state, p, Math.round(xp * (1 + cfg.xp.groupBonusPerMember * others)), notes ? ` ${notes}` : ""));
  }
}

/** Killer, everyone who hit the target recently, and the killer's group members present. */
export function creditFor(state: AreaState, target: Entity, now: number, by?: Entity): Entity[] {
  const ids = new Set<string>();
  if (by) ids.add(by.id);
  const hitBy = (target.attrs?.hitBy as Record<string, number> | undefined) ?? {};
  for (const [id, at] of Object.entries(hitBy)) if (now - at <= state.config.combat.assistWindowMs) ids.add(id);
  for (const id of [...ids]) {
    const e = state.get(id);
    if (e) for (const m of state.groupmatesHere(e)) ids.add(m.id);
  }
  return [...ids].map((id) => state.get(id)).filter((e): e is Entity => !!e && e.kind === "player" && isAlive(e));
}

export function makeCorpse(state: AreaState, dead: Entity, now: number): Entity {
  const d = state.config.decay;
  const who = deadName(dead);
  const base = who.replace(/^(a|an|the)\s+/i, "");
  const animal = ["prey", "predator", "livestock"].includes(dead.npc?.role ?? "");
  const body = animal ? "carcass" : "corpse";
  const corpse = state.add({
    id: `c${dead.id}`,
    kind: "item",
    name: `the ${body} of ${who}`,
    keywords: [body, "corpse", "body", ...deadKeywords(dead)],
    desc: animal
      ? `The carcass of ${who}. You could 'skin' or 'butcher' it with a blade.`
      : `The body of ${who}. Search it with 'look in corpse', or 'loot corpse'.`,
    loc: dead.loc.area ? { area: dead.loc.area } : { area: state.area.id },
    updatedAt: now,
    // Carryable if you're strong enough; heavier bodies can be dragged.
    item: { weight: Number(dead.attrs?.weight ?? Math.max(2, (dead.stats?.maxHp ?? 10) * 3)), value: 0 },
    container: { capacity: 100 },
    decay: {
      startedAt: now,
      stages: [
        { name: `the ${body} of ${who}`, desc: animal ? `The carcass of ${who}, still fresh. 'skin' or 'butcher' it.` : `The body of ${who}, still fresh.`, hours: d.corpseFreshHours },
        { name: `the rotting ${body} of ${who}`, desc: `What's left of ${base} is bloated and buzzing with flies.`, hours: d.corpseRottingHours },
        { name: BONES_NAME, desc: `Picked-clean bones. Once, ${who}.`, hours: d.corpseBonesHours },
      ],
    },
    attrs: {
      was: dead.template, wasName: dead.name, wasId: dead.id,
      ...(dead.attrs?.yields ? { yields: { ...(dead.attrs.yields as Record<string, number>) } } : {}),
    },
  });
  for (const c of state.contents(dead.id)) {
    c.loc = { in: corpse.id };
    state.touch(c);
  }
  state.remove(dead.id);
  return corpse;
}

/** Still out for whoever attacked them. Players are remembered; between themselves, people let it drop once the dust settles. */
function grudge(npc: Entity, other: Entity, now: number): boolean {
  const at = relationship(npc, other)?.lastAttackedAt;
  return at !== undefined && (other.kind === "player" || now - at < SOCIAL_RULES.reactionTime);
}

/** An NPC's turn: fight whoever it is angry at, or (if aggressive) pick a victim. */
export function npcTurn(state: AreaState, npc: Entity, now: number, realNow: number = now): Out {
  const out = new Out();
  if ((state.area.safe && !isAnimal(npc)) || !npc.npc || !isAwake(npc, now) || npc.conditions?.bound || !isAlive(npc)) return out;
  if (isStunned(npc, now)) return out;
  const caught = heldTurn(state, npc, now, realNow);
  if (caught) return out.merge(caught);
  const cfg = state.config;
  const talkReaction = npc.npc.mind?.reaction;
  if (talkReaction?.fromTalk) {
    if (talkReaction.until <= now) {
      if (npc.attrs?.target === talkReaction.target) delete npc.attrs.target;
      delete npc.npc.mind!.reaction;
      state.touch(npc);
    } else if (!talkReaction.ready && npc.attrs?.target === talkReaction.target) {
      // The spoken warning must leave a full normal combat interval to react.
      talkReaction.ready = true;
      (npc.attrs ??= {}).lastAttackAt = realNow;
      state.touch(npc);
      return out;
    }
  }
  if (hasStatus(npc, "knocked_down", now)) {
    // Getting up takes their turn.
    const last = npc.attrs?.lastAttackAt as number | undefined;
    if (last !== undefined && realNow - last < paceOf(state, npc) && realNow >= last) return out;
    removeStatus(state, npc, "knocked_down");
    (npc.attrs ??= {}).lastAttackAt = realNow;
    out.room(`${capitalize(npc.name)} scrambles back to ${pronoun(npc, "determiner")} feet.`);
    return out;
  }
  // NPCs pace themselves, so fights give players time to react, flee or call friends.
  const last = npc.attrs?.lastAttackAt as number | undefined;
  if (last !== undefined && realNow - last < paceOf(state, npc) && realNow >= last) return out;
  const sparesHelpless = responseOf(npc) !== "lethal";
  const valid = (p: Entity | undefined): p is Entity =>
    !!p && p.id !== npc.id && !!p.stats && p.loc.area === state.area.id && isAlive(p) && !onJourney(state, p) &&
    (!state.area.safe || grudge(npc, p, now)) &&
    (!sparesHelpless || !p.conditions?.bound) &&
    (p.kind === "player" ? !!p.player?.online && (isAwake(p, now) || (!sparesHelpless && !cfg.knockout.npcsSpareDowned)) : isAwake(p, now)) && detect(state, npc, p, now, out);

  let target = state.get(npc.attrs?.target as string | undefined);
  if (!valid(target)) {
    if (npc.attrs?.target) { delete npc.attrs.target; state.touch(npc); }
    target = undefined;
  }
  // In the middle of a battle: whoever's on the other side, or keeping their head down.
  const battle = battleTurn(state, npc, target, now, valid);
  if (battle && "out" in battle) {
    (npc.attrs ??= {}).lastAttackAt = realNow;
    state.touch(npc);
    return battle.out;
  }
  if (battle) target = battle.foe;
  // Trained people go for whoever their leader is going for.
  const called = target?.player && !npc.attrs?.leaving ? calledTarget(state, npc, now) : undefined;
  if (called && called !== target && valid(called)) target = called;
  if (!target) {
    const remembered = state.here().filter((p) => grudge(npc, p, now) && attitudeOf(npc, p) === "hostile" && (relationship(npc, p)?.truceUntil ?? 0) <= now && valid(p));
    target = remembered[0];
    if (!target && npc.npc.temper === "aggressive" && !npc.npc.mind?.stand) { // One already content to watch stays out of it for now.
      const players = state.onlinePlayers().filter((p) => attitudeOf(npc, p) !== "friendly" && (relationship(npc, p)?.truceUntil ?? 0) <= now && valid(p) && isAwake(p, now));
      // Mood matters: a cheerful raider might let you pass; a furious one won't.
      const mood = npc.npc.mind?.mood ?? 0;
      const need = cfg.combat.npcAggroRoll + (mood > 40 ? 4 : mood < -40 ? -3 : 0);
      if (players.length && state.rng.die(20) + Math.min(0, conditions(state, now).sight) / 2 >= need) target = state.rng.pick(players);
    }
  }
  // Factions: their fighters go for people they want, and stand by people they trust.
  if (!target && npc.npc.temper !== "aggressive") {
    const wanted = state.onlinePlayers().filter((p) => wants(npc, p, now) && (relationship(npc, p)?.truceUntil ?? 0) <= now && valid(p) && isAwake(p, now));
    if (wanted.length && state.rng.die(20) >= cfg.combat.npcAggroRoll) target = state.rng.pick(wanted);
  }
  if (!target) {
    const stand = defends(state, npc, now);
    if (stand && valid(stand.foe)) {
      target = stand.foe;
      out.room(`${capitalize(npc.name)} steps in beside ${stand.friend.name}.`, stand.friend.id);
      out.to(stand.friend.id, `${capitalize(npc.name)} steps in beside you.`);
    }
  }
  if (!target) return out;
  (npc.attrs ??= {}).lastAttackAt = realNow;
  const fresh = npc.attrs.target !== target.id && target.kind === "player";
  npc.attrs.target = target.id;
  state.touch(npc);
  const reaction = npc.npc.mind?.reaction;
  const response = battle ? "lethal" : reaction?.target === target.id && reaction.until > now ? reaction.kind : relationship(npc, target)?.lastAttackedAt !== undefined ? responseOf(npc) : moralsOf(npc) === "honorable" ? "retaliate" : "lethal";
  // A robber who gets hit back doesn't run at the first bruise; how much they'll take depends on how brave they are.
  const holds = response === "flee" && npc.npc.temper === "aggressive" && target.kind === "player" && npc.stats!.hp / npc.stats!.maxHp > 0.85 - profileOf(npc).personality.bravery * 0.5;
  if ((response === "flee" && !holds) || response === "guard") {
    if (npc.npc.mind && !reaction?.fromTalk) npc.npc.mind.reaction = { target: target.id, kind: response, until: now + SOCIAL_RULES.reactionTime };
    if (response === "flee") return out.merge(fleeThreat(state, npc, now, realNow));
    out.room(`${capitalize(npc.name)} ${varyLine(state, npc, "guard-response", [
      `keeps a defensive guard against ${target.name}, without striking back`,
      `keeps ${pronoun(npc, "determiner")} guard raised and tells ${target.name} to stop`,
      `steps back from ${target.name}, ready to parry`,
    ])}.`);
    return out;
  }
  if (fresh) {
    // A warning before the first blow.
    if (concealed(state, npc, now) && !canSee(state, target, npc, now)) {
      out.to(target.id, "You hear movement in nearby cover. Something is preparing to attack!");
      return out;
    }
    const said = turnLine(state, npc, target);
    out.to(target.id, t("bad", said.target) + beat("warn"));
    out.room(said.room, target.id);
    squareUp(state, npc, target, now, out);
    return out;
  }
  const mine = weaponOf(state, npc);
  // Out of rounds: put the gun away and fight with whatever else they carry.
  if (mine.item && mine.w.ranged && mine.w.ammo && state.countOf(npc.id, mine.w.ammo) === 0) {
    const club = state.contents(npc.id).find((x) => x.weapon && !x.weapon.ranged);
    if (club) {
      npc.equipment = { ...npc.equipment, weapon: club.id };
      state.touch(npc);
      out.room(`${capitalize(npc.name)} gives up on the empty gun and comes on with ${club.name}.`);
      return out;
    }
  }
  const move = battle ? undefined : squadTurn(state, npc, target, now, realNow);
  if (move?.out) return out.merge(move.out);
  // Shooters look for cover when they're being shot at from a distance.
  if (mine.w.ranged && !coverOf(state, npc) && rangeBetween(state, npc, target, now) !== "close" && !battle && !move?.blow?.aim && state.rng.next() < 0.35) {
    const spot = coverHere(state);
    if (spot) {
      enterCover(state, npc, spot);
      out.room(`${capitalize(npc.name)} ducks behind ${spot.name}.`);
      return out;
    }
  }
  const trapped = triggerFieldTrap(state, npc, target, rangeBetween(state, npc, target, now) === "close", now);
  if (trapped) return out.merge(trapped);
  // Among themselves people mostly stop at knocking each other down, and even the worst stop short with anyone the place would miss.
  const missed = target.npc?.role === "trader" || !/^(?:an?|some) /i.test(TEMPLATES[target.template ?? ""]?.name ?? target.name);
  const spares = target.kind === "npc" && moralsOf(target) !== "feral" && (moralsOf(npc) !== "ruthless" || missed);
  // Somebody who meant to rob you fights with what they brought. Somebody defending themselves only wants you to stop.
  const stopsYou = response === "retaliate" && !(npc.npc.temper === "aggressive" && target.kind === "player");
  out.merge(attack(state, npc, target, now, stopsYou ? { subdue: true, style: "unarmed" } : { ...move?.blow, subdue: spares, ...battleBlow(state, npc, target, moralsOf(npc)) }));
  move?.after?.(out);
  return out;
}
