// Tabletop-style combat: d20 + modifiers against defense, dice for damage,
// armor soaks. Teamwork matters: allies who recently hit the same target give
// an assist bonus, and everyone who helped shares XP and quest credit.

import { MINUTE } from "./config";
import { mod, roll } from "./rng";
import { AreaState, Out, capitalize, downedHelp, isAlive, isAwake } from "./state";
import type { Entity, Weapon } from "./types";

export interface AttackOptions {
  /** Pull punches: knock out instead of killing. */
  subdue?: boolean;
  /** Extra attack bonus (a stalked first shot when hunting). */
  bonus?: number;
}

function weaponOf(state: AreaState, e: Entity): { w: Weapon; name: string; verb: string; item?: Entity } {
  const item = state.get(e.equipment?.weapon);
  if (item?.weapon && item.loc.in === e.id) {
    return { w: item.weapon, name: item.name, verb: item.weapon.ranged ? "shoots" : "hits", item };
  }
  if (e.npc?.attack) return { w: e.npc.attack, name: "", verb: e.npc.attack.verb };
  return { w: { damage: state.config.combat.unarmed }, name: "", verb: "punches" };
}

function armorOf(state: AreaState, e: Entity): { soak: number; bulk: number } {
  const a = state.get(e.equipment?.armor);
  return a?.armor && a.loc.in === e.id ? { soak: a.armor.soak, bulk: a.armor.bulk ?? 0 } : { soak: 0, bulk: 0 };
}

export function defenseOf(state: AreaState, e: Entity, now: number): number {
  if (!isAwake(e, now) || e.conditions?.bound) return 0;
  return state.config.combat.baseDefense + mod(e.stats?.agi ?? 10) - armorOf(state, e).bulk;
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

export function attack(state: AreaState, attacker: Entity, target: Entity, now: number, opts: AttackOptions = {}): Out {
  const out = new Out();
  const cfg = state.config;
  const stats = attacker.stats!;
  const { w, name: wName, verb, item } = weaponOf(state, attacker);
  let dmgExpr = w.damage;
  let ranged = !!w.ranged;

  if (ranged && w.ammo) {
    if (!state.consume(attacker.id, w.ammo, 1)) {
      out.to(attacker.id, `*Click.* ${capitalize(wName)} is empty, so you swing it like a club.`);
      dmgExpr = cfg.combat.unarmed;
      ranged = false;
    }
  }

  const assisters = assistersOf(state, target, attacker, now);
  const assist = Math.min(cfg.combat.assistCap, assisters.length * cfg.combat.assistBonus);
  let rangedPenalty = 0;
  if (ranged && state.area.outdoor && state.weather?.condition === "storm") rangedPenalty = cfg.weather.stormRangedPenalty;

  const d20 = state.rng.die(20);
  const attackMod = mod(ranged ? stats.agi : stats.str) + (w.accuracy ?? 0) + assist + (opts.bonus ?? 0) - needsPenalty(state, attacker) - rangedPenalty;
  const def = defenseOf(state, target, now);
  const helpless = def === 0;
  const hit = helpless || d20 === 20 || (d20 !== 1 && d20 + attackMod >= def);

  if (target.conditions?.resting) {
    delete target.conditions.resting;
    out.to(target.id, "You're jolted awake!");
  }
  // Remember who hit whom, for assist bonuses and shared credit.
  const attrs = (target.attrs ??= {});
  const hitBy = ((attrs.hitBy as Record<string, number> | undefined) ??= {});
  hitBy[attacker.id] = now;
  if (target.kind === "npc") attrs.target = attacker.id;
  state.touch(target);

  const tName = target.name;
  const aName = capitalize(attacker.name);
  const withW = wName ? ` with ${wName}` : "";
  const teamNote = assist ? ` (teamwork +${assist})` : "";

  if (!hit) {
    out.to(attacker.id, `You swing at ${tName}${withW} and miss.${teamNote}`);
    out.to(target.id, `${aName} attacks you${withW} and misses.`);
    out.room(`${aName} attacks ${tName}${withW} and misses.`, attacker.id, target.id);
    out.event({ type: "miss", at: now, actor: attacker.id, target: target.id, text: `${attacker.name} missed ${tName}` });
    return out;
  }

  const crit = d20 === 20;
  let dmg = roll(state.rng, dmgExpr) + (ranged ? 0 : mod(stats.str));
  if (crit) dmg += roll(state.rng, dmgExpr);
  dmg = Math.max(1, dmg - armorOf(state, target).soak);
  const ts = target.stats!;
  ts.hp -= dmg;
  state.touch(target);

  const critText = crit ? " A critical hit!" : "";
  const youVerb = verb === "hits" ? "hit" : verb === "shoots" ? "shoot" : verb.replace(/s$/, "").replace(/ at$/, "");
  out.to(attacker.id, `You ${youVerb} ${tName}${withW} for ${dmg} damage.${critText}${teamNote}`);
  out.to(target.id, `${aName} ${verb} you${withW} for ${dmg} damage!${critText} (${Math.max(0, Math.round(ts.hp))}/${ts.maxHp} hp)`);
  out.room(`${aName} ${verb} ${tName}${withW}.${critText}`, attacker.id, target.id);
  out.event({
    type: "attack", at: now, actor: attacker.id, target: target.id,
    text: `${attacker.name} hit ${tName} for ${dmg}`, data: { dmg, weapon: item?.template },
  });

  if (ts.hp <= 0) {
    if (target.kind === "player" || opts.subdue || helpless === false && target.conditions?.bound) {
      out.merge(knockOut(state, target, now, attacker));
    } else if (target.kind === "npc" && opts.subdue === undefined && !isAwake(target, now)) {
      out.merge(kill(state, target, now, attacker));
    } else {
      out.merge(kill(state, target, now, attacker));
    }
  }
  return out;
}

export function knockOut(state: AreaState, target: Entity, now: number, by?: Entity): Out {
  const out = new Out();
  const cfg = state.config.knockout;
  const minutes = target.kind === "player" ? cfg.playerMinutes : cfg.npcMinutes;
  target.stats!.hp = Math.max(0, target.stats!.hp);
  target.conditions = { ...target.conditions, unconsciousUntil: now + minutes * MINUTE };
  if (target.attrs) delete target.attrs.target;
  state.touch(target);
  const tName = capitalize(target.name);
  if (target.kind === "player") {
    out.to(target.id, `You collapse, the world going grey.\n${downedHelp(state, target, now)}`);
    out.room(`${tName} collapses, unconscious!`, target.id);
  } else {
    out.room(`${tName} slumps to the ground, unconscious.`);
  }
  out.event({ type: "knockout", at: now, actor: by?.id, target: target.id, text: `${by?.name ?? "Something"} knocked out ${target.name}` });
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
  const cfg = state.config;
  const credit = creditFor(state, target, now, by);
  const corpse = makeCorpse(state, target, now);
  out.room(cause === "starved" ? `${capitalize(target.name)} has died.` : `${capitalize(target.name)} dies.`);

  const xp = Math.round((target.stats?.maxHp ?? 5) * cfg.xp.perHp);
  for (const p of credit) {
    if (!p.player) continue;
    const others = credit.filter((c) => c.id !== p.id && c.kind === "player").length;
    const gain = Math.round(xp * (1 + cfg.xp.groupBonusPerMember * others));
    out.merge(grantXp(state, p, gain, others ? ` (group bonus x${others})` : ""));
  }
  out.event({
    type: "death", at: now, actor: by?.id, target: target.id,
    text: `${target.name} ${cause}${by ? ` by ${by.name}` : ""}; corpse left`,
    data: {
      template: target.template, faction: target.attrs?.faction, cause, spawnedBy: target.npc?.spawnedBy,
      corpse: corpse.id, credit: credit.map((c) => c.id),
    },
  });
  return out;
}

export function levelFor(state: AreaState, xp: number): number {
  return 1 + Math.floor(xp / state.config.xp.perLevel);
}

/** Give XP; levelling up raises max HP and heals fully (generous, old-school). */
export function grantXp(state: AreaState, p: Entity, gain: number, note = ""): Out {
  const out = new Out();
  if (!p.player || gain <= 0) return out;
  const before = levelFor(state, p.player.xp);
  p.player.xp += gain;
  const after = levelFor(state, p.player.xp);
  out.to(p.id, `You gain ${gain} XP${note}.`);
  if (after > before && p.stats) {
    p.stats.maxHp += 4 * (after - before);
    p.stats.hp = p.stats.maxHp;
    out.to(p.id, `*** You reach level ${after}! You feel tougher (max HP ${p.stats.maxHp}). ***`);
    out.room(`${capitalize(p.name)} looks more confident. (Level ${after})`, p.id);
  }
  state.touch(p);
  return out;
}

/** Killer, everyone who hit the target recently, and the killer's group members present. */
function creditFor(state: AreaState, target: Entity, now: number, by?: Entity): Entity[] {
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
  const base = dead.name.replace(/^(a|an|the)\s+/i, "");
  const animal = ["prey", "predator", "livestock"].includes(dead.npc?.role ?? "");
  const body = animal ? "carcass" : "corpse";
  const corpse = state.add({
    id: `c${dead.id}`,
    kind: "item",
    name: `the ${body} of ${dead.name}`,
    keywords: [body, "corpse", "body", ...dead.keywords],
    desc: animal
      ? `The carcass of ${dead.name}. You could 'skin' or 'butcher' it with a blade.`
      : `The body of ${dead.name}. Search it with 'look in corpse', or 'loot corpse'.`,
    loc: dead.loc.area ? { area: dead.loc.area } : { area: state.area.id },
    updatedAt: now,
    item: { weight: 60, value: 0 },
    container: { capacity: 100 },
    fixed: true,
    decay: {
      startedAt: now,
      stages: [
        { name: `the ${body} of ${dead.name}`, desc: animal ? `The carcass of ${dead.name}, still fresh. 'skin' or 'butcher' it.` : `The body of ${dead.name}, still fresh.`, hours: d.corpseFreshHours },
        { name: `the rotting ${body} of ${dead.name}`, desc: `What's left of ${base} is bloated and buzzing with flies.`, hours: d.corpseRottingHours },
        { name: `a pile of bones`, desc: `Picked-clean bones. Once, ${dead.name}.`, hours: d.corpseBonesHours },
      ],
    },
    attrs: {
      was: dead.template, wasName: dead.name,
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

/** An NPC's turn: fight whoever it is angry at, or (if aggressive) pick a victim. */
export function npcTurn(state: AreaState, npc: Entity, now: number, realNow: number = now): Out {
  const out = new Out();
  if (!npc.npc || !isAwake(npc, now) || npc.conditions?.bound || !isAlive(npc)) return out;
  const cfg = state.config;
  // NPCs pace themselves, so fights give players time to react, flee or call friends.
  const last = npc.attrs?.lastAttackAt as number | undefined;
  if (last !== undefined && realNow - last < cfg.combat.npcAttackCooldownMs && realNow >= last) return out;
  const valid = (p: Entity | undefined): p is Entity =>
    !!p && p.loc.area === state.area.id && isAlive(p) &&
    (p.kind !== "player" || (!!p.player?.online && (isAwake(p, now) || !cfg.knockout.npcsSpareDowned)));

  let target = state.get(npc.attrs?.target as string | undefined);
  if (!valid(target)) {
    target = undefined;
    if (npc.npc.temper === "aggressive" && !state.area.safe) {
      const players = state.onlinePlayers().filter((p) => valid(p) && isAwake(p, now));
      if (players.length && state.rng.die(20) >= cfg.combat.npcAggroRoll) target = state.rng.pick(players);
    }
  }
  if (!target) return out;
  if (npc.npc.temper === "passive") {
    out.room(`${capitalize(npc.name)} cowers.`);
    return out;
  }
  (npc.attrs ??= {}).lastAttackAt = realNow;
  const fresh = npc.attrs.target !== target.id && target.kind === "player";
  if (fresh) {
    // A warning before the first blow.
    npc.attrs.target = target.id;
    state.touch(npc);
    out.to(target.id, `${capitalize(npc.name)} turns on you, ready to attack!`);
    out.room(`${capitalize(npc.name)} turns on ${target.name}!`, target.id);
    return out;
  }
  return attack(state, npc, target, now);
}
