import { freshCorpse } from "./corpse-weather";
import { protectedPickup } from "./loot";
/** Species behavior and bounded, persistent evidence. Wildlife never spawns from food or tracks. */
import { roofed } from "./shelter";
import { barrierOn, mayPass } from "./building";
import { attack, npcTurn } from "./combat";
import { HOUR, MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { dayCycle } from "./daylight";
import { lightHere } from "./interact";
import { ensureMind, exitsFor, fleeThreat, moveNpc, updateDrives } from "./minds";
import { t as mk } from "./markup";
import { ambientAction } from "./narration";
import { consumePortions, portionCount } from "./portions";
import { practice, skillPower } from "./progression";
import { attitudeOf, refusingGifts } from "./relationships";
import { canSee, concealed, detect } from "./stealth";
import { Out, capitalize, isAlive, isAwake, matchTier, type AreaState } from "./state";
import type { Direction, Entity } from "./types";

interface Species {
  prints: string;
  diet: "grazer" | "meat" | "mixed" | "fish";
  active: "day" | "night" | "twilight" | "any";
  herd?: boolean;
  territorial: number;
  warning: string;
  forage?: string[];
  rest?: string[];
}
/** Authored game behavior, rather than a biological simulation. */
export const WILDLIFE: Record<string, Species> = {
  rattlesnake: {
    prints: "a narrow winding trail through dust", diet: "meat", active: "day", territorial: 0.05,
    warning: "coils and rattles its tail",
    forage: ["flicks its tongue near a small burrow", "slides quietly along the edge of cover"],
    rest: ["lies coiled beneath a sheltered ledge", "rests motionless beside a stone"],
  },
  muskrat: {
    prints: "small webbed hind prints crossed by a narrow tail drag", diet: "grazer", active: "twilight", territorial: 0, warning: "slips toward cover with its whiskers forward",
    forage: ["turns a green stem between its forepaws", "noses among the reed roots", "nibbles quietly, pausing at each movement"],
    rest: ["curls into a sheltered hollow beside the roots", "grooms its face with both forepaws", "rests with its tail tucked along its flank"],
  },
  belted_kingfisher: {
    prints: "tiny bird prints beneath a low waterside perch", diet: "fish", active: "day", territorial: 0, warning: "raises its crest and flits away from the approach",
    forage: ["leans forward to watch the shallows", "tilts its bill toward a flicker beneath the surface", "shifts along a branch, never taking its eyes off the water"],
    rest: ["fluffs its feathers and settles on a sheltered perch", "tucks its bill briefly beneath a wing", "rests with its crest lowered"],
  },
  rabbit: { prints: "paired small pawprints", diet: "grazer", active: "twilight", territorial: 0, warning: "freezes with its ears raised" },
  deer: { prints: "narrow split hoofprints", diet: "grazer", active: "twilight", herd: true, territorial: 0, warning: "stamps and snorts" },
  elk: { prints: "large split hoofprints", diet: "grazer", active: "twilight", herd: true, territorial: 0.15, warning: "stamps hard and lowers its head" },
  ride_horse: { prints: "round hoofprints, some of them shod", diet: "grazer", active: "day", territorial: 0, warning: "throws its head up and snorts" },
  ms_goat: { prints: "small split hoofprints, with a ribbon trailed beside them", diet: "grazer", active: "day", herd: false, territorial: 0, warning: "lowers the bent horn" },
  feral_chicken: { prints: "three-toed scratches", diet: "grazer", active: "day", herd: true, territorial: 0, warning: "flaps and gives an alarm call" },
  feral_dog: { prints: "blunt-clawed pawprints", diet: "meat", active: "any", territorial: 0.4, warning: "stiffens and bares its teeth with a low growl" },
  coyote: { prints: "small, narrow canine prints", diet: "meat", active: "twilight", territorial: 0.25, warning: "raises its hackles and gives a sharp warning bark" },
  red_fox: { prints: "tiny pawprints in a straight line", diet: "mixed", active: "night", territorial: 0, warning: "backs away with its ears flattened" },
  raccoon: { prints: "small hand-shaped prints", diet: "mixed", active: "night", territorial: 0.1, warning: "hisses and draws itself up" },
  wild_boar: { prints: "broad hoofprints beside churned earth", diet: "mixed", active: "twilight", herd: true, territorial: 0.35, warning: "scrapes the ground and clacks its tusks" },
  rat_swarm: { prints: "tiny prints crossed by tail marks", diet: "mixed", active: "night", territorial: 0, warning: "squeals and scatters" },
  or_sea_lion: { prints: "broad flipper drags and a smooth belly trail in the sand", diet: "fish", active: "any", herd: true, territorial: 0.3, warning: "rears up, roaring, and swings its heavy neck" },
  beaver: {
    prints: "webbed hind footprints with a broad tail drag", diet: "grazer", active: "twilight", territorial: 0, warning: "slaps its tail and backs away",
    forage: ["turns a twig in its forepaws and strips the bark", "sniffs along the ground for a suitable branch", "gnaws steadily, pausing to listen"],
    rest: ["curls up with its broad tail tucked close", "grooms its thick coat with both forepaws", "rests with its nose tucked into its fur"],
  },
  black_bear: {
    prints: "broad five-toed prints with claw marks", diet: "mixed", active: "twilight", territorial: 0.2, warning: "huffs, lowers its head, and paws the ground",
    forage: ["turns over a fallen branch with one heavy paw", "lifts its muzzle and tests the breeze", "noses through leaf litter, stopping at every new scent"],
    rest: ["settles its heavy body into a sheltered hollow", "rests with one ear turned toward the approaches", "scratches its shoulder, then lies still"],
  },
  heron: {
    prints: "long, widely spread bird toes", diet: "fish", active: "day", territorial: 0, warning: "spreads its wings and draws its head back",
    forage: ["stands motionless, watching for a flicker of movement", "takes one deliberate step and waits", "tilts its long bill toward a small movement nearby"],
    rest: ["folds its neck and settles on one leg", "works its bill carefully through its wing feathers", "rests with its head tucked back"],
  },
  pdx_otter: {
    prints: "rounded webbed pawprints beside a belly slide", diet: "fish", active: "twilight", territorial: 0, warning: "snorts and retreats with its whiskers forward",
    forage: ["sniffs the ground with twitching whiskers", "turns a small stone between its forepaws", "raises its head to watch, then resumes searching"],
    rest: ["rolls onto its side and grooms its sleek coat", "rests nose to tail in a sheltered spot", "rubs its whiskered face with both paws"],
  },
  crow: {
    prints: "three forward toes and a narrow rear claw", diet: "mixed", active: "day", herd: true, territorial: 0, warning: "raises its feathers and gives a harsh alarm call",
    forage: ["flips a loose scrap with its beak and peers beneath it", "hops sideways to inspect something with one bright eye", "pins a morsel under one foot and picks at it"],
    rest: ["tucks its beak into its shoulder feathers", "shuffles its feet and settles its wings", "watches quietly with its feathers fluffed"],
  },
  gray_squirrel: {
    prints: "paired hind prints ahead of tiny forepaw marks", diet: "grazer", active: "day", territorial: 0, warning: "flicks its tail and chatters",
    forage: ["digs briefly, sniffs the hollow, and pats it closed", "sits upright to nibble with both forepaws", "searches the ground with its tail curved over its back"],
    rest: ["curls beneath its bushy tail", "rests in cover with one eye on the approaches", "grooms its face, then settles out of the way"],
  },
  canada_goose: {
    prints: "broad three-toed webbed bird tracks", diet: "grazer", active: "day", herd: true, territorial: 0.15, warning: "stretches its neck, hisses, and spreads its wings",
    forage: ["crops a patch of short grass, then looks up", "tugs at a tough stem with its bill", "takes a few waddling steps and searches for seeds"],
    rest: ["tucks its black neck beneath one wing", "settles low with its feet hidden under its feathers", "rests with one eye open"],
  },
  great_horned_owl: {
    prints: "deep talon punctures around small feather impressions", diet: "meat", active: "night", territorial: 0, warning: "snaps its bill and flares its wings",
    forage: ["turns its head toward a faint rustle", "holds utterly still, eyes fixed on the ground", "shifts its talons and scans the shadows"],
    rest: ["closes its eyes to narrow slits beneath raised ear tufts", "settles its mottled feathers and remains still", "preens a wing, then folds it tightly"],
  },
};
export const WILDLIFE_RULES = { thinkMs: 8_000, warningMs: 10_000, feedingMinutes: 10, alertMinutes: 20, trackMinutes: 5, maxSigns: 24, signHours: 8 };
export interface WildlifeSign { species: string; at: number; kind: "prints" | "feeding" | "leaving" | "arriving"; direction?: Direction }
interface AnimalState {
  actedAt?: number;
  feedingUntil?: number;
  alertUntil?: number;
  warning?: { target: string; area: string; readyAt: number };
  approaching?: string;
  activity?: "resting" | "feeding" | "watching";
}
const memory = (e: Entity): AnimalState => ((e.attrs ??= {}).wildlife ??= {}) as AnimalState;
export const wildlifeProfile = (e: Entity) => e.npc && WILDLIFE[e.template ?? ""];
const ready = (e: Entity, now: number) => isAlive(e) && (e.stats?.hp ?? 1) > 0 && isAwake(e, now) && !e.conditions?.bound && e.conditions?.resting !== "sleep" && (e.conditions?.stunnedUntil ?? 0) <= now;

/** Hunting must count hidden and away animals against the same cap as normal respawns. */
export function wildlifeSlots(s: AreaState, index: number, now: number): number {
  const spawner = s.area.spawns?.[index];
  if (!spawner?.wildlife) return 0;
  const key = `${s.area.id}:${index}`;
  const cap = Math.min(Math.round(spawner.max * Number(s.worldFlags[`spawn:${spawner.template}`] ?? 1)), Math.floor(s.populations[index] ?? spawner.wildlife.capacity));
  const here = [...s.entities.values()].filter(e => e.npc?.spawnedBy === key && !e.npc.owner && isAlive(e)).length;
  const away = Object.values(s.away).filter(a => a.key === key && now - a.at <= s.config.minds.awayForgetHours * HOUR).length;
  return Math.max(0, cap - here - away);
}

function signHours(s: AreaState): number {
  const weather = roofed(s) ? undefined : s.weather?.condition;
  return weather === "storm" ? 0.5 : weather === "rain" ? 1 : weather === "snow" ? 2
    // Tracks in lying snow or mud last, until the next fall or shower.
    : !roofed(s) && ((s.ground?.snowCm ?? 0) >= 2 || (s.ground?.wetMm ?? 0) >= 4) ? WILDLIFE_RULES.signHours * 3 : WILDLIFE_RULES.signHours;
}
export function pruneWildlifeSigns(s: AreaState, now: number): void {
  s.wildlifeSigns = s.wildlifeSigns.filter(sign => now - sign.at <= signHours(s) * HOUR && sign.at <= now).slice(-WILDLIFE_RULES.maxSigns);
}
export function wildlifeTrackOptions(s: AreaState, now: number): { label: string; fill: string }[] {
  if (!lightHere(s, now)) return [];
  const species = new Set([...s.wildlifeSigns.filter(sign => now - sign.at <= signHours(s) * HOUR && sign.at <= now).map(sign => sign.species),
    ...s.here().filter(e => wildlifeProfile(e) && !e.npc?.owner && ready(e, now)).map(e => e.template!)]);
  return [...species].filter(id => WILDLIFE[id]).map(id => ({ label: `Signs of ${TEMPLATES[id]!.name}`, fill: TEMPLATES[id]!.keywords[0]! }));
}
export function recordWildlifeSign(s: AreaState, animal: Entity, now: number, kind: WildlifeSign["kind"] = "prints", direction?: Direction): void {
  if (!wildlifeProfile(animal) || animal.npc?.owner) return;
  pruneWildlifeSigns(s, now);
  s.wildlifeSigns = s.wildlifeSigns.filter(sign => !(sign.species === animal.template && sign.kind === kind && sign.direction === direction));
  s.wildlifeSigns.push({ species: animal.template!, at: now, kind, ...(direction ? { direction } : {}) });
  s.wildlifeSigns = s.wildlifeSigns.slice(-WILDLIFE_RULES.maxSigns);
}

const PLANTS = new Set(["grain", "potato", "baked_potato", "dried_apples", "watercress"]);
const MEAT = new Set(["raw_meat", "cooked_meat", "fish", "cooked_fish", "jerky", "egg", "reed_smoked_fish"]);
const FISH = new Set(["fish", "cooked_fish", "reed_smoked_fish"]);
/** Only accessible food: never packaged cans, medicine, drinks, bags, or someone else's inventory. */
function edible(item: Entity, species: Species): boolean {
  return item.kind === "item" && !item.fixed && !item.container && !item.medicine && !item.food?.drink && portionCount(item) > 0
    && (species.diet === "fish" ? FISH.has(item.template ?? "")
      : species.diet !== "meat" && PLANTS.has(item.template ?? "") || species.diet !== "grazer" && MEAT.has(item.template ?? ""));
}
function meal(s: AreaState, animal: Entity, species: Species, now: number): { item: Entity; carcass: boolean } | undefined {
  const food = [...s.here(), ...s.contents(animal.id)].find(i => edible(i, species) && !protectedPickup(s, i, now));
  if (food) return { item: food, carcass: false };
  if (species.diet === "grazer" || species.diet === "fish") return;
  const corpse = s.here().find(i => i.attrs?.was && WILDLIFE[String(i.attrs.was)] && !i.fixed && i.decay
    && freshCorpse(s, i, now) && Number((i.attrs.yields as Record<string, number> | undefined)?.raw_meat ?? 0) > 0);
  return corpse ? { item: corpse, carcass: true } : undefined;
}
function clearWarning(s: AreaState, animal: Entity, state: AnimalState): void {
  if (state.warning && animal.attrs?.target === state.warning.target) delete animal.attrs.target;
  delete state.warning; s.touch(animal);
}

/** A startle can spread through a real herd, through one legal exit, without creating animals. */
export function scatterWildlife(s: AreaState, animal: Entity, now: number, realNow: number, source?: Entity): Out {
  const out = new Out(), profile = wildlifeProfile(animal);
  const group = profile?.herd ? s.here().filter(e => e.template === animal.template && !e.npc?.owner && ready(e, now)
    && (!source || attitudeOf(e, source) !== "friendly")) : [animal];
  const exit = s.rng.pick(exitsFor(s, animal).filter(x => { const b = barrierOn(s, x); return !b || mayPass(s, animal, b.b); }));
  for (const member of group) {
    if (out.transfers.some(t => t.entity === member.id)) continue;
    const state = memory(member);
    state.alertUntil = now + WILDLIFE_RULES.alertMinutes * MINUTE; state.actedAt = realNow;
    clearWarning(s, member, state);
    ensureMind(s, member, now).fear = Math.max(50, member.npc!.mind!.fear);
    if (member.attrs) delete member.attrs.target;
    out.merge(exit ? moveNpc(s, member, exit, now, member === animal ? "flees" : "follows the startled herd") : fleeThreat(s, member, now, realNow));
  }
  return out;
}

/** Handles untamed authored wildlife; owned animals and imposed goals retain the ordinary mind system. */
export function wildlifeTurn(s: AreaState, animal: Entity, now: number, realNow: number): Out | undefined {
  const profile = wildlifeProfile(animal);
  if (!profile || animal.npc?.owner || !s.config.minds.enabled) return;
  const mind = ensureMind(s, animal, now);
  if (mind.goal?.by && mind.goal.until && mind.goal.until > now) return;
  const out = new Out();
  if (!ready(animal, now) || concealed(s, animal, now)) return out;
  const state = memory(animal);
  updateDrives(s, animal, now);
  // Retaliation belongs to existing combat rules. Dropping food cannot erase an assault.
  const opponent = (typeof animal.attrs?.target === "string" ? s.get(animal.attrs.target) : undefined)
    ?? s.here().find(e => e.id !== animal.id && ready(e, now) && (e.kind !== "player" || e.player?.online)
      && canSee(s, animal, e, now) && animal.npc?.mind?.relationships?.[e.id]?.lastAttackedAt !== undefined && refusingGifts(animal, e, now));
  if (opponent && refusingGifts(animal, opponent, now) && (!state.warning || state.warning.target !== opponent.id
    || animal.npc?.mind?.relationships?.[opponent.id]?.lastAttackedAt !== undefined)) {
    delete state.warning;
    animal.attrs!.target = opponent.id; s.touch(animal);
    return;
  }
  if (state.actedAt !== undefined && realNow - state.actedAt < WILDLIFE_RULES.thinkMs) return out;
  state.actedAt = realNow; s.touch(animal);
  recordWildlifeSign(s, animal, now);
  const food = meal(s, animal, profile, now);
  if ((state.feedingUntil ?? 0) > now) return out;
  if (food && (mind.hunger >= 35 || food.item.loc.area && (mind.hunger > 10 || state.warning) || state.approaching)) {
    if (state.approaching !== food.item.id && food.item.loc.area) {
      state.approaching = food.item.id;
      clearWarning(s, animal, state);
      out.room(`${capitalize(animal.name)} catches the scent of ${food.item.name} and turns toward it.`);
      return out;
    }
    delete state.approaching; clearWarning(s, animal, state);
    if (food.carcass) { const yields = food.item.attrs!.yields as Record<string, number>; yields.raw_meat = yields.raw_meat! - 1; s.touch(food.item); }
    else consumePortions(s, food.item);
    mind.hunger = Math.max(0, mind.hunger - 50);
    state.feedingUntil = now + WILDLIFE_RULES.feedingMinutes * MINUTE; state.activity = "feeding";
    recordWildlifeSign(s, animal, now, "feeding"); s.touch(animal);
    return out.room(`${capitalize(animal.name)} ${food.carcass ? "scavenges a mouthful from" : "eats a portion of"} ${food.item.name}.`)
      .event({ type: "eat", at: now, actor: animal.id, target: food.item.id, text: `${animal.name} fed`, data: { wildlife: true, carcass: food.carcass } });
  }
  delete state.approaching;
  if (state.warning) {
    const target = s.get(state.warning.target);
    if (s.area.safe || state.warning.area !== s.area.id || !target || target.loc.area !== s.area.id || !target.player?.online
      || !ready(target, now) || attitudeOf(animal, target) === "friendly" || !canSee(s, animal, target, now)) {
      clearWarning(s, animal, state); state.alertUntil = now + WILDLIFE_RULES.alertMinutes * MINUTE;
      return out;
    }
    if (realNow < state.warning.readyAt) return out;
    return out.merge(npcTurn(s, animal, now, realNow));
  }
  const phase = dayCycle(now).phase;
  const active = profile.active === "any" || profile.active === phase || profile.active === "twilight" && (phase === "dawn" || phase === "dusk");
  const players = s.onlinePlayers().filter(p => ready(p, now) && attitudeOf(animal, p) !== "friendly"
    && (canSee(s, animal, p, now) || detect(s, animal, p, now, out, "hearing")));
  if (!s.area.safe && players.length && profile.territorial && (state.alertUntil ?? 0) <= now
    && s.rng.next() < profile.territorial * (active ? 1 : 0.5)) {
    const target = s.rng.pick(players)!;
    state.warning = { target: target.id, area: s.area.id, readyAt: realNow + Math.max(WILDLIFE_RULES.warningMs, s.config.combat.npcAttackCooldownMs) };
    state.activity = "watching";
    animal.attrs!.target = target.id; animal.attrs!.lastAttackAt = realNow;
    out.to(target.id, `${capitalize(animal.name)} ${profile.warning}. It's warning you away. Leave, hide, or drop suitable food before it charges.`);
    out.room(`${capitalize(animal.name)} warns ${target.name} away.`, target.id);
    return out;
  }
  if ((state.alertUntil ?? 0) > now) {
    state.activity = "watching"; return out;
  }
  // Hungry predators still hunt actual small prey, never owned livestock or invisible animals.
  if (active && profile.diet === "meat" && mind.hunger >= 60 && !s.area.safe) {
    const prey = s.here().find(e => e.id !== animal.id && e.template !== animal.template && e.npc?.role === "prey" && !e.npc.owner && ready(e, now) && canSee(s, animal, e, now)
      && (e.stats?.maxHp ?? Infinity) <= (animal.stats?.maxHp ?? 1) && attitudeOf(animal, e) !== "friendly");
    if (prey) return out.merge(attack(s, animal, prey, now));
  }
  const lines = active ? profile.forage ?? (profile.diet === "grazer" && s.area.outdoor
    ? ["grazes briefly, then lifts its head to listen", "nibbles at low growth while watching the approaches", "searches the ground for tender shoots"]
    : ["tests the air for food", "investigates a scent along the ground", "pauses to listen before moving again"])
    : profile.rest ?? ["settles in shelter, alert to nearby sounds", "rests in a quiet patch of cover", "stays still and watches the surroundings"];
  state.activity = active ? "watching" : "resting";
  if (active && profile.diet === "grazer" && s.area.outdoor && mind.hunger > 40) {
    mind.hunger = Math.max(0, mind.hunger - 30); state.activity = "feeding";
    state.feedingUntil = now + WILDLIFE_RULES.feedingMinutes * MINUTE;
    recordWildlifeSign(s, animal, now, "feeding");
  }
  if (s.rng.next() < s.config.minds.idleChatter) {
    const line = ambientAction(s, animal, lines, realNow); if (line) out.room(line);
  }
  return out;
}

export function wildlifeDetails(animal: Entity, now: number): string {
  const profile = wildlifeProfile(animal);
  if (!profile) return "";
  const state = animal.attrs?.wildlife as AnimalState | undefined;
  const activity = { any: "active throughout the day", day: "most active during daylight", night: "most active at night", twilight: "most active around dawn and dusk" }[profile.active];
  return `Wildlife: ${activity}; ${profile.diet === "grazer" ? "eats loose plant food" : profile.diet === "fish" ? "eats loose fish" : profile.diet === "meat" ? "eats loose meat or fish" : "eats loose plant food, meat, or fish"}.${profile.herd ? " Startles can spread through its herd." : ""}${state?.warning ? " It is warning someone away." : (state?.feedingUntil ?? 0) > now ? " It is occupied with feeding." : state?.activity === "resting" ? " It is resting in cover." : ""}`;
}

/** Tracking reads evidence without attacking, moving, revealing a hidden animal, or spawning replacements. */
export function trackWildlife(s: AreaState, me: Entity, query: string, now: number): Out {
  const out = new Out();
  if (!lightHere(s, now)) return out.to(me.id, "It's too dark to read tracks. Bring a light or wait for daylight.");
  if (now - Number(me.attrs?.trackedWildlifeAt ?? -Infinity) < WILDLIFE_RULES.trackMinutes * MINUTE) return out.to(me.id, "You have already examined the tracks. Give the surroundings a little time.");
  if ((me.needs?.energy ?? 100) < 1) return out.to(me.id, "You're too tired to study tracks. Rest first.");
  pruneWildlifeSigns(s, now);
  const signs = [...s.wildlifeSigns];
  for (const animal of s.here().filter(e => wildlifeProfile(e) && !e.npc?.owner && ready(e, now))) {
    if (!signs.some(sign => sign.species === animal.template && now - sign.at < MINUTE)) signs.push({ species: animal.template!, at: now, kind: "prints" });
  }
  const q = query.trim();
  const matching = signs.filter(sign => WILDLIFE[sign.species] && (!q || q === "all" || matchTier(TEMPLATES[sign.species]!, q) >= 3));
  (me.attrs ??= {}).trackedWildlifeAt = now;
  if (me.needs) me.needs.energy = Math.max(0, (me.needs.energy ?? 100) - 1);
  s.touch(me);
  if (!matching.length) return out.to(me.id, q ? `You find no readable ${q} tracks here.` : "You find no readable wildlife tracks here.");
  const level = skillPower(s, me, "survival");
  const lines = matching.slice(-8).reverse().map(sign => {
    const p = WILDLIFE[sign.species]!, fresh = now - sign.at < HOUR;
    return `${fresh ? "Fresh" : "Older"} ${p.prints}${level >= 2 ? ` (${TEMPLATES[sign.species]!.keywords[0]})` : ""}${sign.kind === "feeding" ? ", with signs of feeding" : ""}${sign.direction && level >= 3 ? ` ${sign.kind === "arriving" ? "coming from" : "heading"} ${mk("dir", sign.direction)}` : ""}.`;
  });
  practice(s, me, "survival", now, out);
  return out.to(me.id, lines.join("\n"));
}
