/** Small world interactions: animal contact, noise, and patient observation. */
import { barrierOn } from "./building";
import { npcTurn } from "./combat";
import { HOUR, MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { exitOpen, lightHere } from "./interact";
import { offerLoot } from "./loot";
import { ensureMind, fleeThreat, profileOf } from "./minds";
import { varyLine } from "./narration";
import { encounterPool } from "./npc-encounters";
import { chooseEncounter, encounterParty, encounterLevel } from "./encounter-scaling";
import { scatterWildlife, wildlifeProfile } from "./wildlife";
import { practice, skillBonus, skillPower } from "./progression";
import { attitudeOf, refusingGifts, rememberPet } from "./relationships";
import { mod } from "./rng";
import { spotFind } from "./scavenge";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { canSee, concealed, detect, reveal } from "./stealth";
import type { Entity } from "./types";

export const WORLD_ACTIONS = {
  petInterval: 5 * MINUTE, observeInterval: 5 * MINUTE,
  noiseInterval: 10 * MINUTE, encounterInterval: 30 * MINUTE,
  observeEnergy: 2, maxNearbyNpcs: 8,
};
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
export function isAnimal(e: Entity): boolean { return ["prey", "predator", "livestock"].includes(e.npc?.role ?? ""); }
const responsive = (e: Entity, now: number) => isAlive(e) && isAwake(e, now) && !e.conditions?.bound && e.conditions?.resting !== "sleep";
const cooling = (last: unknown, now: number, duration: number) => typeof last === "number" && now - last < duration;

function alarm(s: AreaState, npc: Entity, me: Entity, now: number, realNow: number, out: Out, sound = "shout"): void {
  if (s.area.safe || npc.attrs?.target || attitudeOf(npc, me) === "friendly") return;
  (npc.attrs ??= {}).target = me.id;
  npc.attrs.lastAttackAt = realNow; // The warning gives the player a normal attack interval to react.
  ensureMind(s, npc, now).goal = undefined;
  reveal(s, npc);
  s.touch(npc);
  out.room(`${capitalize(npc.name)} turns toward ${sound === "shout" ? `${me.name}'s shout` : `the ${sound}`} and starts closing in.`);
}

export function petAnimal(s: AreaState, me: Entity, animal: Entity, now: number, realNow: number): Out {
  const out = new Out();
  if (!isAnimal(animal) || animal.template === "rat_swarm") return out.to(me.id, "That isn't an animal you can pet.");
  if (!responsive(animal, now)) return out.to(me.id, `${capitalize(animal.name)} isn't in a state to be petted. Give it space.`);
  if (cooling(animal.attrs?.pettedAt, now, WORLD_ACTIONS.petInterval)) {
    return out.to(me.id, attitudeOf(animal, me) === "friendly"
      ? varyLine(s, me, "pet:again", ["It stays close, comfortable with your presence.", "It accepts another gentle touch, then settles back down.", "It seems content. Give it a little space for now."])
      : "Give it a little space before trying to pet it again.");
  }
  if ((me.needs?.energy ?? 100) < 1) return out.to(me.id, "You're too exhausted to approach it carefully. Rest first.");
  (animal.attrs ??= {}).pettedAt = now;
  if (me.needs) me.needs.energy = Math.max(0, (me.needs.energy ?? 100) - 1);
  s.touch(me); s.touch(animal);
  reveal(s, me);
  const mind = ensureMind(s, animal, now), personality = profileOf(animal).personality;
  const friendly = attitudeOf(animal, me) === "friendly";
  const angry = refusingGifts(animal, me, now) || !!animal.attrs.target;
  const chance = clamp(0.4 + skillBonus(s, me, "animals") * 0.05 + personality.sociability * 0.25
    + mind.mood / 400 - mind.fear / 200 - (animal.npc!.temper === "aggressive" ? 0.2 : 0), 0.08, 0.9);
  const accepts = !angry && (friendly || s.rng.next() < chance);
  rememberPet(s, animal, me, now, accepts);
  if (!friendly) practice(s, me, "animals", now, out, accepts);
  if (accepts) {
    mind.fear = Math.max(0, mind.fear - 15);
    const response = varyLine(s, me, "pet:accepted", ["relaxes under your hand", "leans into the gentle touch", "sniffs your hand and lets you stroke it"]);
    out.to(me.id, `You approach slowly. ${capitalize(animal.name)} ${response}.${!friendly && attitudeOf(animal, me) === "friendly" ? " It now trusts you." : ""}`);
    out.room(`${me.name} gently pets ${animal.name}.`, me.id);
  } else if (!s.area.safe && (angry || s.rng.next() < personality.bravery * 0.7 + personality.aggression * 0.2)) {
    animal.attrs.target = me.id;
    out.to(me.id, `${capitalize(animal.name)} recoils from your hand and lunges at you!`);
    out.merge(npcTurn(s, animal, now, realNow));
  } else {
    mind.fear = Math.min(100, mind.fear + 35);
    out.to(me.id, `${capitalize(animal.name)} shies away from your hand and tries to run.`);
    out.merge(wildlifeProfile(animal) ? scatterWildlife(s, animal, now, realNow, me) : fleeThreat(s, animal, now, realNow));
  }
  out.event({ type: "emote", at: now, actor: me.id, target: animal.id, text: `${me.name} tried to pet ${animal.name}`, data: { interaction: "pet", accepted: accepts } });
  return out;
}

/** At most one incidental group from this area, including members currently wandering elsewhere. */
function encounter(s: AreaState, me: Entity, now: number, realNow: number, noisy: boolean, sound = "shout"): Out {
  const out = new Out();
  if ((noisy && s.area.safe) || cooling(s.interactionClock.encounter, now, WORLD_ACTIONS.encounterInterval)) return out;
  const key = `${s.area.id}:encounter`;
  const living = s.here().filter(e => e.npc && isAlive(e));
  for (const [id, away] of Object.entries(s.away)) {
    if (away.key === key && now - away.at > s.config.minds.awayForgetHours * HOUR) delete s.away[id];
  }
  if (living.length >= WORLD_ACTIONS.maxNearbyNpcs || living.some(e => e.npc!.spawnedBy === key)
    || Object.values(s.away).some(a => a.key === key)) return out;
  const paths = s.area.exits.filter(x => !x.hidden && !x.requires && !x.fare && !x.needsPeople && !x.overland
    && exitOpen(s, x, me) && !barrierOn(s, x));
  if (!paths.length) return out;
  s.interactionClock.encounter = now;
  if (s.rng.next() >= (noisy ? 0.3 : 0.2)) return out;
  const candidates = encounterPool(s, noisy);
  const level = encounterLevel(s);
  const template = chooseEncounter(candidates, level, s.rng);
  if (!template) return out;
  const hostile = TEMPLATES[template]!.npc!.temper === "aggressive";
  const route = s.rng.pick(paths.filter(x => !hostile || !s.neighbourSafe[x.to]));
  if (!route) return out;
  const party = encounterParty(template, level, s.rng, { room: WORLD_ACTIONS.maxNearbyNpcs - living.length, people: s.onlinePlayers().length,
    allowed: id => Number(s.worldFlags[`spawn:${id}`] ?? 1) > 0 });
  const count = party.length;
  for (const [i, id] of party.entries()) {
    const npc = s.spawn(id, { area: s.area.id }, now);
    npc.npc!.spawnedBy = key;
    const mind = ensureMind(s, npc, now); mind.home = s.area.id; mind.movedAt = now;
    s.touch(npc);
    if (i === 0) out.room(`${count > 1 ? `A group of ${count}` : capitalize(npc.name)} approaches from the ${route.dir}${noisy ? `, drawn by the ${sound === "shout" ? "shouting" : sound}` : " while you watch the surroundings"}.`);
    if (noisy) alarm(s, npc, me, now, realNow, out, sound);
    out.event({ type: "spawn", at: now, target: npc.id, text: `${npc.name} approached`, data: { template: id, interaction: noisy ? "shout" : "observe" } });
  }
  return out;
}

export function reactToShout(s: AreaState, me: Entity, now: number, realNow: number): Out {
  return reactToNoise(s, me, now, realNow, "shout");
}

/** Animals bolt, trouble turns its head, and someone may come to see what the noise was. */
export function reactToNoise(s: AreaState, me: Entity, now: number, realNow: number, sound: string): Out {
  const out = new Out();
  if (!isAlive(me) || !isAwake(me, now) || cooling(s.interactionClock.noise, now, WORLD_ACTIONS.noiseInterval)) return out;
  s.interactionClock.noise = now;
  for (const npc of s.here().filter(e => e.npc && responsive(e, now))) {
    if (out.transfers.some(t => t.entity === npc.id)) continue;
    if (isAnimal(npc)) {
      if (attitudeOf(npc, me) === "friendly" || npc.npc!.owner) continue;
      const mind = ensureMind(s, npc, now), personality = profileOf(npc).personality;
      const scare = clamp(0.65 + mod(me.stats?.str ?? 10) * 0.04 + skillBonus(s, me, "survival") * 0.03
        + mind.fear / 200 - personality.bravery * 0.5, 0.1, 0.9);
      if (s.rng.next() < scare) {
        mind.fear = Math.min(100, mind.fear + 35); s.touch(npc);
        out.to(me.id, `${capitalize(npc.name)} startles at ${sound === "shout" ? "your shout" : `the ${sound}`}.`);
        out.merge(wildlifeProfile(npc) ? scatterWildlife(s, npc, now, realNow, me) : fleeThreat(s, npc, now, realNow));
      } else if (attitudeOf(npc, me) === "hostile") alarm(s, npc, me, now, realNow, out, sound);
    } else if (attitudeOf(npc, me) === "hostile") {
      const hearing = 0.25 + skillPower(s, npc, "hearing") * 0.06 + profileOf(npc).personality.aggression * 0.3;
      if (s.rng.next() < Math.min(0.95, hearing)) alarm(s, npc, me, now, realNow, out, sound);
    }
  }
  out.merge(encounter(s, me, now, realNow, true, sound));
  return out;
}

export function observeArea(s: AreaState, me: Entity, now: number, realNow: number): Out {
  const out = new Out();
  if (cooling(me.attrs?.observedAt, now, WORLD_ACTIONS.observeInterval)) return out.to(me.id, "You haven't noticed anything new yet. Give the surroundings a little time, or try 'search'.");
  if ((me.needs?.energy ?? 100) < WORLD_ACTIONS.observeEnergy) return out.to(me.id, "You're too tired to focus on the surroundings. Rest first.");
  if (s.wildlifeSigns.length || s.here().some(e => wildlifeProfile(e))) out.to(me.id, "There may be animal signs here. 'tracks' examines them without attacking.");
  (me.attrs ??= {}).observedAt = now;
  if (me.needs) me.needs.energy = Math.max(0, (me.needs.energy ?? 100) - WORLD_ACTIONS.observeEnergy);
  s.touch(me);
  const hidden = s.here().filter(e => e.id !== me.id && !!e.stats && isAlive(e) && concealed(s, e, now)
    && !canSee(s, me, e, now) && (e.kind !== "player" || e.player?.online));
  const found = hidden.filter(e => detect(s, me, e, now, out, "perception"));
  if (found.length) out.to(me.id, `Watching carefully, you spot ${found.map(e => e.name).join(", ")}.`);
  const chance = Math.min(0.5, 0.18 + skillBonus(s, me, "perception") * 0.04);
  const item = lightHere(s, now) && s.rng.next() < chance ? spotFind(s, me, now) : undefined;
  practice(s, me, "perception", now, out, !!item || found.length > 0);
  if (item) {
    out.to(me.id, `Something catches your eye: ${item.name}, partly hidden nearby. You haven't picked it up yet.`);
    offerLoot(s, me, [item], out);
    out.event({ type: "emote", at: now, actor: me.id, target: item.id, text: `${me.name} spotted ${item.name}`, data: { interaction: "observe", discovered: item.template } });
  } else {
    const arrived = encounter(s, me, now, realNow, false); out.merge(arrived);
    if (!found.length && !arrived.events.length) out.to(me.id, lightHere(s, now)
      ? varyLine(s, me, "observe:quiet", ["You watch the approaches for a while. Nothing new catches your eye.", "You study the surroundings, but nothing unusual stirs.", "You pause and watch carefully. For now, the scene stays quiet."])
      : "You watch the shadows, but it's too dark to pick out small details. A light would help.");
  }
  return out;
}
