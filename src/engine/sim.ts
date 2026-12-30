import { weatherMarks } from "./scenes";
import { corpseAgeHours } from "./corpse-weather";
import { advanceCold, coldInjury, weatherExposure } from "./weather-exposure";
import { advanceBleeding } from "./bleeding";
import { advanceLocalOpportunities } from "./local-opportunities";
import { FACTION_POSTS } from "./territory";
import { chooseEncounter, encounterLevel, enemyExtraSlots, enemyTier, ENCOUNTER_SCALING, scalableEnemy } from "./encounter-scaling";
import { encounterPool } from "./npc-encounters";
import { TEMPLATES } from "./content";
import { advanceHygiene, hygieneHealing } from "./hygiene";
import { noticeUrination } from "./urination";
import { updateNeedPressure } from "./need-pressure";
// Lazy, time-based simulation. Nothing runs while an area is empty: when the
// area wakes up (a player arrives, or an alarm fires) the host calls
// advance(state, now), which works out everything that would have happened
// since each entity's `updatedAt` in closed form. A bound NPC left alone for a
// week is resolved in one step: hunger climbs, starvation sets in, it dies,
// its corpse rots to bones.

import { advanceRides } from "./transport";
import { settleRuin } from "./ruins";
import { dayCycle, wildHere } from "./daylight";
import { HOUR, MINUTE } from "./config";
import { kill, makeCorpse } from "./combat";
import { isBody, isAwake, AreaState, Out, addHp, capitalize, isAlive } from "./state";
import type { Entity, Spawner } from "./types";
import { addStatus, advanceStatuses, hasStatus, healingStopped } from "./statuses";
import { advanceFire, restingFireHours, restingFireIntervals } from "./fire";
import { placeOf } from "./shelter";
import { lightHere } from "./interact";
import { advanceStructures } from "./building";
import { advanceGear } from "./gear-uses";
import { advanceLamp } from "./portable-gear";
import { blame } from "./captives";
import { advanceAway, idleNeed, idleSince, passiveEnergySince } from "./idle";
import { tripOf } from "./trips";
import { carryOff } from "./rescue";

/** Advance one entity's needs, health, consciousness and decay to `now`. */
export function advanceEntity(state: AreaState, e: Entity, now: number, out: Out, fires = restingFireIntervals(state)): void {
  const cfg = state.config;
  const hours = (now - e.updatedAt) / HOUR;
  if (hours <= 0) return;
  // Offline players are safe in their bedroll: they rest, and nothing else happens to them.
  const travelling = !!tripOf(state, e)?.progress;
  if (e.kind === "player" && !e.player?.online && cfg.needs.pauseWhileOffline && !travelling) return advanceAway(state, e, now);
  const start = e.updatedAt;
  const beforeNeeds = e.needs && { ...e.needs };
  if (e.decay && isBody(e)) {
    e.decay.agedHours = corpseAgeHours(state, e, now);
    e.decay.agedAt = now;
  }
  e.updatedAt = now;
  state.touch(e);

  // ----- Decay (corpses, spoiled things) -----
  if (e.decay) {
    advanceDecay(state, e, now, out);
    return;
  }

  if (!isAlive(e)) return;
  const climate = e.stats ? weatherExposure(state, e, now, travelling) : { energyDrain: 0, coldDamage: 0, hungerMult: 1, thirstMult: 1 };
  const coldHurt = !!e.player && coldInjury(state, e, hours, climate.coldDamage);

  // ----- Needs -----
  // Most NPCs look after themselves and have no needs of their own, until someone ties them up.
  if (e.kind === "npc" && e.conditions?.bound) e.needs ??= { hunger: 20, thirst: 20 };
  if (e.needs && e.stats && !travelling) {
    let hungerRate = cfg.needs.hungerPerHour;
    let thirstRate = cfg.needs.thirstPerHour;
    if (e.kind === "npc") {
      // Free NPCs forage for themselves; bound ones can't.
      const scale = e.conditions?.bound ? cfg.needs.npcHungerScale : 0;
      hungerRate *= scale;
      thirstRate *= scale;
    }
    hungerRate *= climate.hungerMult;
    thirstRate *= climate.thirstMult;
    const before = { ...e.needs };
    // Time spent idle comes at the end of the stretch, and is easier on the body.
    const idleFrom = e.kind === "player" ? idleSince(state, e, now) : undefined;
    const idleHours = idleFrom === undefined ? 0 : (now - Math.max(start, idleFrom)) / HOUR;
    const activeHours = hours - idleHours;
    advanceHygiene(state, e, activeHours);
    e.needs.hunger = idleNeed(state, Math.min(100, before.hunger + hungerRate * activeHours), hungerRate, idleHours);
    e.needs.thirst = idleNeed(state, Math.min(100, before.thirst + thirstRate * activeHours), thirstRate, idleHours);

    // Hours spent at 100 in either need.
    const starvingHours = Math.max(
      hungerRate > 0 && e.needs.hunger >= 100 ? hours - (100 - before.hunger) / hungerRate : 0,
      thirstRate > 0 && e.needs.thirst >= 100 ? hours - (100 - before.thirst) / thirstRate : 0,
      0,
    );
    const dmgRate = e.kind === "player" ? cfg.needs.playerStarveDamagePerHour : cfg.needs.npcStarveDamagePerHour;
    const regenHours = hours - starvingHours;
    if (regenHours > 0 && e.stats.hp > 0 && !healingStopped(e, start) && !coldHurt) {
      addHp(e, cfg.health.regenPerHour * regenHours * hygieneHealing(e));
    }
    if (starvingHours > 0 && dmgRate > 0) {
      const hpBefore = e.stats.hp + (e.stats.hpCarry ?? 0);
      addHp(e, -dmgRate * starvingHours);
      if (e.stats.hp <= 0) {
        // Work out when it died, so the corpse has been rotting since then.
        const diedAt = Math.round(now - (starvingHours - hpBefore / dmgRate) * HOUR);
        e.updatedAt = diedAt;
        state.touch(e);
        if (e.kind === "npc") {
          const o = kill(state, e, Math.max(start, diedAt), undefined, "starved");
          for (const ev of o.events) ev.type = ev.type === "death" ? "starve" : ev.type;
          out.merge(o);
          const corpse = state.get(`c${e.id}`);
          if (corpse) blame(state, e, corpse);
          if (corpse) advanceDecay(state, corpse, now, out);
        } else {
          e.stats.hp = 1; // Players are never starved to death by default config; clamp.
        }
        return;
      }
    } else if (starvingHours > 0 && e.stats.hp > 0) {
      // Players at 100 hunger don't regenerate, but don't die either.
    }
    // Energy: drains while active, recovers while resting or sleeping.
    if (e.kind === "player") {
      const ec = cfg.energy;
      const mode = e.conditions?.resting;
      // Shelter is continuous; a fire only helps for the part of this interval it burned.
      const dry = placeOf(state, e).cover !== "open" || !!state.area.safe;
      // Bedding or a warm cloak helps a little, most of all sleeping rough.
      const warmth = mode ? Math.min(3, Math.max(0, ...state.held(e.id).map((i) => typeof i.attrs?.warmth === "number" ? i.attrs.warmth : 0))) : 0;
      const restRate = (byFire: boolean) => {
        const sheltered = dry || byFire, bedding = 1 + warmth * (sheltered ? 0.05 : 0.1);
        return !mode ? -ec.drainPerHour : (mode === "sleep" ? ec.sleepPerHour : ec.restPerHour) * (sheltered ? ec.shelterMult : 1) * bedding
          + (byFire ? ec.fireRestPerHour : 0);
      };
      const rate = restRate(false), fireRate = restRate(true);
      const enBefore = e.needs.energy ?? 100;
      const recoveryFrom = passiveEnergySince(state, e, now);
      const recoveryHours = recoveryFrom === undefined ? 0 : Math.max(0, (now - Math.max(start, recoveryFrom)) / HOUR);
      const passiveFrom = now - recoveryHours * HOUR;
      const active = Math.max(0, Math.min(100, enBefore + (rate - climate.energyDrain) * (hours - recoveryHours)
        + (fireRate - rate) * restingFireHours(fires, start, passiveFrom)));
      e.needs.energy = Math.max(0, Math.min(100, active + (Math.max(rate, cfg.idle.energyPerHour) - climate.energyDrain) * recoveryHours
        + (Math.max(fireRate, cfg.idle.energyPerHour) - Math.max(rate, cfg.idle.energyPerHour)) * restingFireHours(fires, passiveFrom, now)));
      if (mode === "sleep" && e.stats.hp > 0 && starvingHours < hours && !healingStopped(e, start) && !coldHurt) {
        addHp(e, ec.sleepHealPerHour * (hours - starvingHours) * hygieneHealing(e));
      }
      if (mode === "sleep" && enBefore < 100 && e.needs.energy >= 100) addStatus(state, e, "rested", now, out);
      if (e.player?.online && mode && enBefore < 100 && e.needs.energy >= 100) {
        out.to(e.id, mode === "sleep" ? "You feel fully rested." : "You feel rested.");
      }
    }
  } else if (e.stats && e.stats.hp > 0 && e.stats.hp < e.stats.maxHp && !healingStopped(e, start) && !coldHurt) {
    addHp(e, cfg.health.regenPerHour * hours);
  }

  // ----- Buffs, debuffs and statuses -----
  advanceStatuses(state, e, start, now, out);
  advanceCold(state, e, now, hours, out, travelling);
  updateNeedPressure(state, e, now, out, start, beforeNeeds);

  // Wounds keep progressing after combat, at persisted clot-check intervals.
  advanceBleeding(state, e, start, now, out);

  // ----- Waking up -----
  const until = e.conditions?.unconsciousUntil;
  // Offline, it waits until they're back. With nobody about, they don't come round here at all.
  if (until !== undefined && until <= now && !(e.kind === "player" && (!e.player?.online || carryOff(state, e, now, out)))) {
    delete e.conditions!.unconsciousUntil;
    if (e.stats && e.stats.hp <= 0) {
      e.stats.hp = e.kind === "player" ? cfg.knockout.playerWakeHp : 1;
      e.stats.hpCarry = 0;
    }
    for (const k of ["downAlone", "mateNear", "rescue"]) delete e.attrs?.[k];
    if (e.kind === "player") out.to(e.id, "You groan and push yourself up off the ground.");
    out.room(
      e.conditions?.bound
        ? `${capitalize(e.name)} comes to and struggles against the ropes.`
        : `${capitalize(e.name)} stirs and gets back up.`,
      e.id,
    );
    out.event({ type: "wake", at: Math.min(now, until), target: e.id, text: `${e.name} woke up` });
  }

  // ----- Livestock -----
  const prod = e.npc?.produces;
  if (prod && e.npc?.owner) {
    const last = prod.lastAt ?? start;
    const n = Math.floor((now - last) / (prod.everyHours * HOUR));
    if (n > 0) {
      prod.lastAt = last + n * prod.everyHours * HOUR;
      const area = state.rootArea(e) ?? state.area.id;
      const lying = state.here().filter((x) => x.template === prod.template).length;
      const make = Math.max(0, Math.min(n, prod.max - lying));
      for (let i = 0; i < make; i++) state.spawn(prod.template, { area }, now);
      if (make) out.room(`${capitalize(e.name)} clucks proudly.`);
    }
  }
}

function advanceDecay(state: AreaState, e: Entity, now: number, out: Out): void {
  const d = e.decay!;
  const ageAt = d.agedHours === undefined ? now : d.startedAt + d.agedHours * HOUR;
  let t = d.startedAt;
  for (const [idx, stage] of d.stages.entries()) {
    t += stage.hours * HOUR;
    if (ageAt < t) {
      if (idx > 0 && e.attrs?.fire) {
        delete e.attrs.fire; // a campfire burned down
        state.touch(e);
      }
      if (e.name !== stage.name) {
        e.name = stage.name;
        e.desc = stage.desc;
        state.touch(e);
        out.event({ type: "decay", at: now, target: e.id, text: `${stage.name} decays` });
      }
      return;
    }
  }
  // Past the last stage: belongings stay where the body was, the body is gone.
  const where = e.loc;
  for (const c of state.contents(e.id)) {
    c.loc = where.area ? { area: where.area } : { in: where.in! };
    state.touch(c);
  }
  out.event({ type: "despawn", at: now, target: e.id, text: `${e.name} crumbled away` });
  state.remove(e.id);
}

/** Wildlife regrows logistically, with a trickle of migration so empty areas recover. */
export function advanceWildlife(state: AreaState, now: number): void {
  const spawns = state.area.spawns ?? [];
  const last = state.wildlifeAt ?? now;
  const days = Math.max(0, (now - last) / (24 * HOUR));
  state.wildlifeAt = now;
  const { growthPerDay, migrationPerDay } = state.config.wildlife;
  spawns.forEach((s, i) => {
    if (!s.wildlife) return;
    const K = s.wildlife.capacity;
    let P = state.populations[i] ?? K;
    // Integrate in small steps so long absences stay accurate.
    let left = days;
    while (left > 0) {
      const dt = Math.min(1, left);
      P += (growthPerDay * P * (1 - P / K) + migrationPerDay) * dt;
      left -= dt;
    }
    state.populations[i] = Math.min(K, P);
  });
}

/** Living spawned NPCs from spawner `i`. */
function spawnedFrom(state: AreaState, key: string): Entity[] {
  return [...state.entities.values()].filter((e) => e.npc?.spawnedBy === key && isAlive(e) && !e.npc.owner);
}

/** Whoever a story brought here goes when that part of it is over, unless they're in the middle of something. */
function sendHome(state: AreaState, keys: Set<string>, now: number, out: Out): void {
  for (const e of [...state.entities.values()]) {
    const key = e.npc?.spawnedBy;
    if (!key?.startsWith(`${state.area.id}:`) || keys.has(key) || !/^[^:]*:(?:\d+$|[^:]*\/)/.test(key)) continue;
    if (!isAlive(e) || !isAwake(e, now) || e.npc!.owner || e.conditions?.bound || e.attrs?.target || e.attrs?.following || e.loc.area !== state.area.id) continue;
    if (state.onlinePlayers().some((p) => (p.attrs?.dialog as { with?: string } | undefined)?.with === e.id)) continue;
    out.room(`${capitalize(e.name)} gathers their things and leaves.`);
    out.event({ type: "despawn", at: now, target: e.id, text: `${e.name} moved on` });
    state.remove(e.id);
  }
}

export function respawn(state: AreaState, now: number, out: Out): void {
  if (state.fire) return; // nobody walks into that
  const spawns = state.area.spawns ?? [];
  const keyOf = (s: Spawner, i: number) => `${state.area.id}:${s.story ? `${s.story}:${s.template}` : i}`;
  const level = encounterLevel(state);
  sendHome(state, new Set(spawns.map(keyOf)), now, out);
  spawns.forEach((s, i) => {
    const key = keyOf(s, i);
    // A cleared position stays empty long enough for a real deployment to contest the vacuum.
    const role = TEMPLATES[s.template]?.npc?.role;
    const post = FACTION_POSTS[state.area.id];
    if (role === "raider" || role === "guard" || post?.templates.includes(s.template)) {
      if (post && state.territory?.vacantUntil && state.territory.controller !== post.faction) { state.spawnClock[i] = now; return; }
      if (state.territory?.vacantUntil && state.territory.vacantUntil > now) { state.spawnClock[i] = now; return; }
      const faction = TEMPLATES[s.template]?.attrs?.faction;
      if (state.territory?.controller && faction && state.territory.controller !== faction) { state.spawnClock[i] = now; return; }
    }
    const mult = Number(state.worldFlags[`spawn:${s.template}`] ?? 1);
    let cap = Math.round(s.max * mult);
    const baseCap = cap;
    const scaling = !state.area.safe && !s.wildlife && !s.story && !post && scalableEnemy(s.template) && cap > 0 && level > 1;
    if (scaling) cap += enemyExtraSlots(s.template, level);
    if (s.wildlife) cap = Math.min(cap, Math.floor(state.populations[i] ?? s.wildlife.capacity));
    const forget = state.config.minds.awayForgetHours * HOUR;
    for (const [id, a] of Object.entries(state.away)) if (now - a.at > forget) delete state.away[id];
    const alive = spawnedFrom(state, key).length + Object.values(state.away).filter((a) => a.key === key).length;
    if (alive >= cap) {
      state.spawnClock[i] = now;
      return;
    }
    const last = state.spawnClock[i];
    const due = last === undefined ? cap - alive : Math.floor((now - last) / (s.respawnMinutes * MINUTE));
    const n = Math.min(cap - alive, due);
    if (n <= 0) return;
    const faction = TEMPLATES[s.template]?.attrs?.faction;
    const candidates = scaling ? [...new Set([s.template, ...encounterPool(state, true), ...(faction === "rust_gang" ? ["rust_enforcer"] : [])])]
      .filter(id => scalableEnemy(id) && TEMPLATES[id]?.attrs?.faction === faction && Number(state.worldFlags[`spawn:${id}`] ?? 1) > 0
        && enemyTier(id) >= enemyTier(s.template)) : [s.template];
    for (let k = 0; k < n; k++) {
      if (scaling && alive + k >= baseCap && [...state.entities.values()].filter(e => e.npc && !e.npc.owner && isAlive(e) && scalableEnemy(e.template ?? "")).length
        + Object.values(state.away).length >= ENCOUNTER_SCALING.maxLocalEnemies) break;
      // Tougher replacements use ordinary slots; extra bodies are deliberately the weaker opponents.
      const choices = scaling && alive + k >= baseCap ? candidates.filter(id => enemyTier(id) <= 2) : candidates;
      const template = scaling ? chooseEncounter(choices, level, state.rng) : s.template;
      if (!template) break;
      const e = state.spawn(template, { area: state.area.id }, now);
      e.npc!.spawnedBy = key;
      if (last !== undefined) out.room(`${capitalize(e.name)} appears.`);
      out.event({ type: "spawn", at: now, target: e.id, text: `${e.name} appeared`, data: { template } });
    }
    state.spawnClock[i] = now;
  });
}

/** Called when a wildlife animal is killed: the area's population drops. */
export function onWildlifeKilled(state: AreaState, spawnedBy: string | undefined): void {
  if (!spawnedBy) return;
  const [areaId, idx] = spawnedBy.split(":");
  if (areaId !== state.area.id) return;
  const i = Number(idx);
  const s = state.area.spawns?.[i];
  if (!s?.wildlife) return;
  state.populations[i] = Math.max(0, (state.populations[i] ?? s.wildlife.capacity) - 1);
}

/** Bring the whole area up to `now`. */
export function advance(state: AreaState, now: number): Out {
  const out = new Out();
  state.now = now;
  advanceLocalOpportunities(state, now);
  const cycle = dayCycle(now);
  if (state.dayPhase && state.dayPhase !== cycle.phase && state.area.outdoor && state.onlinePlayers().length) out.room(dayCycle(now, wildHere(state.area, state.zones)).text);
  // Indoors nobody sees the sun go down, only that they can't see.
  else if (state.dayPhase && state.dayPhase !== cycle.phase && cycle.dark && !state.area.outdoor && !state.area.dark && state.onlinePlayers().length && !lightHere(state, now)) out.room("The last of the light goes, and the room goes with it.");
  state.dayPhase = cycle.phase;
  weatherMarks(state, now);
  advanceWildlife(state, now);
  const fires = restingFireIntervals(state);
  // Top-level and nested entities alike (corpses inside nothing, items in corpses).
  for (const e of [...state.entities.values()]) {
    if (!state.entities.has(e.id)) continue; // removed by an earlier step (decayed away)
    if (e.lamp) advanceLamp(state, e, now, out);
    // Reminders should not wait for the coarser needs-simulation interval.
    noticeUrination(state, e, now, out);
    if (now - e.updatedAt < MINUTE && !e.decay) continue;
    advanceEntity(state, e, now, out, fires);
  }
  advanceFire(state, now, out);
  settleRuin(state, now, out);
  advanceStructures(state, now, out);
  advanceGear(state, now, out);
  respawn(state, now, out);
  advanceRides(state, now, out);
  return out;
}

export { makeCorpse };
