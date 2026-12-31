/**
 * Fire: torches, burning things, campfires, and fires that sweep through a whole area.
 *
 * - A torch is lit from a lighter, matches, flint or any fire here. It lights dark places and
 *   lights other things, and gutters out after a couple of hours (faster in the rain), leaving charcoal.
 * - 'burn <thing>' feeds a campfire (fuel makes it last longer) or burns the thing up.
 * - 'burn area' sets the place itself alight (after a warning). A burning area is lit, smoky
 *   and hot: anyone in it takes burns (players never die of it; it stops at 1 HP), animals and
 *   people flee, loose things that burn go up, and a fierce fire can jump to the area next door.
 *   Rain shortens it. When it burns out, the area is scorched and can't burn again for a while.
 * - 'douse' puts out a torch or a campfire, or knocks back a burning area if there's water to hand.
 * - 'warm up' at a campfire (or rest by one) leaves you warm: the cold doesn't bite.
 *
 * - Indoors, an open fire on the floor, a dropped torch or something set alight can catch the room.
 *   Fire in a building grows and spreads until it's put out, and can bring it down (ruins.ts).
 *
 * Everything is lazy: elapsed game time is worked out when the area next runs (see sim.advance).
 */
import { witnessesOf } from "./witnesses";
import { burnCorpse } from "./corpse-disposal";
import { breakInProblem } from "./bases";
import { HOUR, MINUTE } from "./config";
import { fireHere, sceneryCookingHere, needText, shortName, toolsFor, wear } from "./interact";
import { t } from "./markup";
import { destroyBarricade, isStructure, shelterHere } from "./building";
import { AreaState, Out, addHp, capitalize, isAlive, isAwake, isBody } from "./state";
import { addStatus, removeStatus } from "./statuses";
import type { Entity } from "./types";
import { roofed } from "./shelter";
import { tooWetToBurn } from "./ground";
import { leaveTrace } from "./traces";
import { recordDeed } from "./reputation";
import { buildingHere, burnedOut, isGutted, owned, ruinOf, takeHold, tinder } from "./ruins";

const WET = new Set(["drizzle", "rain", "storm", "snow"]);

function tags(e: Entity): string[] {
  return (e.attrs?.tags as string[] | undefined) ?? [];
}
export function flammable(e: Entity): boolean {
  return tags(e).some((x) => x === "flammable" || x.startsWith("fuel")) || !!e.attrs?.torch || (!!e.decay && !!e.attrs?.yields);
}
function fuelOf(e: Entity): number {
  const tag = tags(e).find((x) => x.startsWith("fuel"));
  return tag ? Number(tag.split(":")[1] ?? 1) || 1 : 0;
}
export function wetHere(s: AreaState): boolean {
  return !roofed(s) && !!s.weather && WET.has(s.weather.condition) && !shelterHere(s);
}
/** A burning campfire here, if any. */
export function campfireHere(s: AreaState): Entity | undefined {
  return s.here().find((e) => e.template === "campfire" && e.attrs?.fire);
}

/** Capture controlled heat before lazy decay removes a fire. Overlapping fires never stack. */
export function restingFireIntervals(s: AreaState): [number, number][] {
  if (areaBurning(s, s.now)) return [];
  if (s.area.tags?.includes("fire") || sceneryCookingHere(s)) return [[-Infinity, Infinity]];
  const spans: [number, number][] = s.here().filter(e => e.attrs?.fire).map(e => [
    typeof e.attrs?.litAt === "number" ? e.attrs.litAt : -Infinity,
    e.decay ? e.decay.startedAt + (e.decay.stages[0]?.hours ?? 0) * HOUR : Infinity,
  ]);
  const merged: [number, number][] = [];
  for (const span of spans.sort((a, b) => a[0] - b[0])) {
    const last = merged.at(-1);
    if (last && span[0] <= last[1]) last[1] = Math.max(last[1], span[1]);
    else merged.push(span);
  }
  return merged;
}

export const restingFireHours = (spans: [number, number][], from: number, to: number): number =>
  spans.reduce((hours, [start, end]) => hours + Math.max(0, Math.min(to, end) - Math.max(from, start)) / HOUR, 0);

/** The same finite-lived cooking fire, whether assembled by a player or an NPC. */
export function createCampfire(s: AreaState, now: number): Entity {
  const fire = s.spawn("campfire", { area: s.area.id }, now);
  // Fuel shifts decay.startedAt forward; the time it was actually lit must stay put.
  fire.attrs!.litAt = now;
  fire.decay = { startedAt: now, stages: [
    { name: fire.name, desc: fire.desc, hours: s.config.cooking.campfireHours },
    { name: "a heap of smouldering ashes", desc: "The fire has burned down to ashes.", hours: 2 },
  ] };
  return fire;
}

/** Remaining space for fuel, in game hours. Static hearths do not need consumable fuel. */
export function fireFuelRoom(s: AreaState, fire: Entity, now: number): number {
  if (!fire.attrs?.fire || !fire.decay) return 0;
  const duration = (fire.decay.stages[0]?.hours ?? 0) * HOUR;
  if (now >= fire.decay.startedAt + duration) return 0;
  return Math.max(0, (now + duration - fire.decay.startedAt) / HOUR);
}

/** Fuel extends the existing fire, including its ash stage, and persists with the entity. */
export function feedCampfire(s: AreaState, fire: Entity, hours: number, now: number): boolean {
  if (hours <= 0 || hours > fireFuelRoom(s, fire, now) + 1e-6) return false;
  fire.decay!.startedAt += hours * HOUR;
  s.touch(fire);
  return true;
}
export function areaBurning(s: AreaState, now: number): boolean {
  return !!s.fire && now < s.fire.until;
}

/** How readily the place itself burns: 0 (won't), up to 3 (dry brush and timber). */
export function flammability(s: AreaState, now: number): number {
  const a = s.area;
  if (s.burntAt !== undefined && now - s.burntAt < s.config.fire.burntDays * 24 * HOUR) return 0;
  const tg = new Set(a.tags ?? []);
  const b = buildingHere(s);
  if (b && (ruinOf(s.worldFlags, b) || isGutted(s.worldFlags, a.id, now))) return 0;
  let n = tg.has("wild") ? 3 : !a.outdoor || tg.has("shelter") || [...tg].some((x) => x.startsWith("loot:")) ? 2 : 1;
  if (tg.has("water")) n -= 1;
  if (a.safe) n = 0;
  return Math.max(0, Math.min(3, n));
}

/** Something to light with: a lighter, matches, flint, a lit torch, or a fire right here. */
export function igniter(s: AreaState, me: Entity, not?: Entity): Entity | "fire" | undefined {
  const tool = toolsFor(s, me, "ignite").find((x) => x !== not);
  if (tool) return tool;
  return fireHere(s) ? "fire" : undefined;
}

// ---------- Torches ----------

export function lightTorch(s: AreaState, me: Entity, torch: Entity, now: number): Out {
  const out = new Out();
  if (torch.attrs?.lit) return out.to(me.id, `${capitalize(shortName(torch))} is already burning.`);
  const src = igniter(s, me, torch);
  if (!src) return out.to(me.id, needText(s, me, "ignite", "light it"));
  if (wetHere(s) && s.rng.next() < 0.3) {
    if (src !== "fire") wear(s, me, src, out);
    return out.to(me.id, "The rain hisses on the rag and it won't catch. Try again, or get under cover.");
  }
  const a = (torch.attrs ??= {});
  a.lit = true;
  a.litAt = now - ((a.burnt as number | undefined) ?? 0);
  delete a.burnt;
  torch.name = "a burning torch";
  s.touch(torch);
  if (src !== "fire") wear(s, me, src, out);
  const how = src === "fire" ? "from the fire" : `with ${shortName(src)}`;
  return out.to(me.id, `You light the torch ${how}. It flares up, throwing light all around. (It'll burn for a couple of hours.)`)
    .room(`${me.name} lights a torch.`, me.id);
}

function snuffTorch(s: AreaState, torch: Entity, now: number): void {
  const a = (torch.attrs ??= {});
  // Keep what's left of it: a half-burnt torch burns a shorter time next time.
  a.burnt = a.litAt !== undefined ? now - (a.litAt as number) : 0;
  delete a.lit;
  delete a.litAt;
  torch.name = "a makeshift torch";
  s.touch(torch);
}

/** The player or area a thing ultimately sits in. */
function holderOf(s: AreaState, e: Entity): Entity | undefined {
  let cur: Entity | undefined = e;
  for (let i = 0; cur && i < 10; i++) {
    const up: Entity | undefined = cur.loc.in ? s.get(cur.loc.in) : undefined;
    if (!up) return cur === e ? undefined : cur;
    if (up.kind === "player" || up.kind === "npc") return up;
    cur = up;
  }
  return undefined;
}

// ---------- Burning things ----------

/** 'burn plank': feed a campfire, or burn the thing up. */
export function burnItem(s: AreaState, me: Entity, it: Entity, now: number): Out {
  if (it.excavation) return new Out().to(me.id, "Dig up the burial site before handling its contents.");
  if (it.disposal) return new Out().to(me.id, "The funeral pyre is already burning down.");
  if (isBody(it)) return burnCorpse(s, me, it, now);
  const out = new Out(), after = new Out();
  if (it.kind !== "item") return out.to(me.id, "You can't burn that.");
  if (it.attrs?.torch) return lightTorch(s, me, it, now);
  if (!flammable(it)) return out.to(me.id, `${capitalize(shortName(it))} won't burn.`);
  const shut = breakInProblem(s, me, it);
  if (shut) return out.to(me.id, shut);
  const fire = campfireHere(s);
  if (fire && fuelOf(it) > 0) {
    const hours = fuelOf(it) * s.config.fire.fuelHours * 1;
    if (!feedCampfire(s, fire, hours, now)) return out.to(me.id, "The fire doesn't need that much fuel yet. Let it burn down a little first.");
    useUp(s, it);
    return out.to(me.id, `You feed ${shortName(it)} to the fire. It crackles up, good for about ${hours} more hour${hours === 1 ? "" : "s"}.`)
      .room(`${me.name} feeds the fire.`, me.id);
  }
  const src = igniter(s, me, it);
  if (!src) return out.to(me.id, needText(s, me, "ignite", `set ${shortName(it)} alight`));
  if (src !== "fire") wear(s, me, src, out);
  // Whatever was inside falls out first.
  for (const inner of s.contents(it.id)) {
    inner.loc = { area: s.area.id };
    s.touch(inner);
  }
  const name = shortName(it);
  const big = !!(it.decay && it.attrs?.yields);
  useUp(s, it);
  const b = s.config.fire.building;
  strike(s, now, big ? b.bigBurnSpark : b.burnSpark, "It doesn't stop at that. The floor has caught.", me.name, after);
  if (big) s.spawn("charcoal", { area: s.area.id }, now);
  return out.to(me.id, `You set ${name} alight. It burns down to ash${big ? " and a few lumps of charcoal" : ""}.`)
    .room(`${me.name} burns ${name}.`, me.id).merge(after);
}

function useUp(s: AreaState, it: Entity): void {
  if ((it.item?.qty ?? 1) > 1) {
    it.item!.qty! -= 1;
    s.touch(it);
  } else s.remove(it.id);
}

// ---------- Area fires ----------

/** 'burn area': set the place alight. The first try only warns. */
export function burnArea(s: AreaState, me: Entity, now: number, realNow: number): Out {
  const out = new Out();
  if (s.area.safe) return out.to(me.id, "Not here. People live here; they'd stop you long before it caught.");
  if (areaBurning(s, now)) return out.to(me.id, "It's already burning!");
  const n = flammability(s, now);
  if (!n) return out.to(me.id, s.burntAt !== undefined ? "There's nothing left here to burn." : "There's nothing here that would catch.");
  if (wetHere(s) || tooWetToBurn(s)) return out.to(me.id, "Everything's soaked. It won't catch in this weather.");
  const src = igniter(s, me);
  if (!src) return out.to(me.id, needText(s, me, "ignite", "start a fire"));
  const warned = me.attrs?.burnWarned as { area: string; at: number } | undefined;
  if (!warned || warned.area !== s.area.id || realNow - warned.at > 2 * MINUTE) {
    (me.attrs ??= {}).burnWarned = { area: s.area.id, at: realNow };
    s.touch(me);
    return out.to(me.id, t("warn", `This sets the whole place on fire. Anyone here gets burned, things on the ground go up, and it could spread next door. Type 'burn area' again to do it.`));
  }
  delete me.attrs!.burnWarned;
  if (src !== "fire") wear(s, me, src, out);
  out.to(me.id, t("bad", "You touch the flame to dry tinder. It catches, and runs."));
  out.merge(startAreaFire(s, now, n, me.name));
  out.event({ type: "fire", at: now, actor: me.id, text: `${me.name} set ${s.area.name} on fire` });
  const b = buildingHere(s);
  if (b) recordDeed(s, me, "violence", `set fire to ${b.name}`, s.config.fire.building.arsonDeed, now, !witnessesOf(s, me, now).length);
  return out;
}

/** Light the area itself (a player did it, or it spread from next door). */
export function startAreaFire(s: AreaState, now: number, level: number, by?: string, hops?: number): Out {
  const out = new Out();
  const lv = Math.max(1, Math.min(3, Math.min(level, flammability(s, now))));
  if (!flammability(s, now) || areaBurning(s, now) || wetHere(s) || tooWetToBurn(s)) return out;
  s.fire = { until: now + s.config.fire.areaHours[lv]! * HOUR, level: lv, at: now, by, spread: 0, peak: lv, hops };
  out.room(t("bad", lv >= 3 ? "Flames roar up all around! The whole place is on fire!" : lv === 2 ? "Fire spreads through the place, smoke rolling everywhere!" : "Small fires flicker up here and there, smoke curling."));
  const near = (s.area.exits ?? []).map((x) => x.to);
  if (near.length) out.host.push({ type: "fire", areas: near, level: 0, from: s.area.name });
  return out;
}

/** A stray flame indoors, and maybe the building goes with it. Returns whether it caught. */
export function strike(s: AreaState, at: number, chance: number, line: string, by: string | undefined, out: Out): boolean {
  if (s.area.outdoor || !buildingHere(s) || !flammability(s, at) || areaBurning(s, at) || s.rng.next() >= chance * tinder(s)) return false;
  out.room(t("bad", line));
  const lit = startAreaFire(s, at, 1, by);
  out.host.push(...lit.host);
  out.event({ type: "fire", at, text: `${s.area.name} caught fire${by ? ` (${by})` : ""}` });
  return true;
}

/** Smoke from next door: people here smell it, and it hangs about for anyone who comes by after. */
export function smokeFrom(s: AreaState, from: string, now: number): Out {
  leaveTrace(s, "smoke", from, { at: now, until: now + 1.5 * HOUR, note: `Smoke is coming from ${from.replace(/^(The|A|An) /, (x) => x.toLowerCase())}.` });
  return new Out().room(`You smell smoke. Something is burning over toward ${from}.`);
}

/** 'douse': a torch, a campfire, or a burning area (with water). */
export function douse(s: AreaState, me: Entity, args: string, now: number): Out {
  const out = new Out();
  const q = args.trim().toLowerCase().replace(/^(?:the|my|a)\s+/, "");
  const torch = s.held(me.id).find((e) => e.attrs?.lit && (!q || e.keywords.some((k) => q.includes(k))));
  if (torch && (!q || /torch|brand/.test(q))) {
    snuffTorch(s, torch, now);
    return out.to(me.id, "You snuff out the torch. You can light it again later.");
  }
  if (areaBurning(s, now) && (!q || /fire|flames|blaze|area|place|it/.test(q))) {
    const water = s.held(me.id).find((e) => /water/.test(e.template ?? ""));
    const source = water ? shortName(water) : s.area.tags?.includes("water") ? "water from nearby" : (s.ground?.snowCm ?? 0) >= 3 ? "armfuls of snow" : undefined;
    if (!source && s.fire!.level === 1 && buildingHere(s)) {
      if (s.rng.next() >= s.config.fire.building.beatOutChance) return out.to(me.id, "You stamp and beat at it. It goes down in one place and comes up in another.").room(`${me.name} beats at the flames.`, me.id);
      out.merge(endAreaFire(s, now, true));
      return out.to(me.id, "You beat the last of it out with your coat. Your hands smart.").room(`${me.name} beats the fire out.`, me.id);
    }
    if (!source) return out.to(me.id, "You beat at the flames, but it's too big for that. You need water: a bottle, or somewhere with water nearby.");
    if (water) useUp(s, water);
    s.fire!.level -= 1;
    if (s.fire!.level <= 0) {
      out.merge(endAreaFire(s, now, true));
      return out.to(me.id, `You throw ${source} on the last of the flames. The fire's out.`).room(`${me.name} puts out the last of the fire.`, me.id);
    }
    s.fire!.until = Math.min(s.fire!.until, now + s.config.fire.areaHours[s.fire!.level]! * HOUR);
    return out.to(me.id, `You throw ${source} on the flames. They die back, hissing. (Keep going!)`).room(`${me.name} fights the fire with ${source}.`, me.id);
  }
  const pyre = q ? s.find(q, s.here().filter(e => e.disposal && e.attrs?.fire)) : undefined;
  if (pyre) {
    delete pyre.attrs!.fire;
    pyre.name = "the charred remains of a funeral pyre";
    pyre.desc = "Damp earth covers blackened remains and partly burned wood.";
    pyre.decay = { startedAt: now, stages: [{ name: pyre.name, desc: pyre.desc, hours: 48 }] };
    s.touch(pyre);
    return out.to(me.id, "You cover the funeral pyre with earth until the last flames go out.").room(`${me.name} puts out the funeral pyre.`, me.id);
  }
  const camp = campfireHere(s);
  if (camp && (!q || /fire|campfire|flames/.test(q))) {
    delete camp.attrs!.fire;
    camp.name = "a heap of wet ashes";
    camp.desc = "A ring of stones around wet ashes.";
    if (camp.decay) camp.decay.startedAt = now - s.config.cooking.campfireHours * HOUR;
    s.touch(camp);
    return out.to(me.id, "You kick dirt over the fire until it's out.").room(`${me.name} puts out the fire.`, me.id);
  }
  return out.to(me.id, "There's nothing burning here to put out.");
}

/** 'warm up' at a fire. */
export function warmUp(s: AreaState, me: Entity, now: number): Out {
  const out = new Out();
  if (areaBurning(s, now)) return out.to(me.id, "Warm? You're about to be cooked. Get out!");
  if (!fireHere(s) && !s.held(me.id).some((e) => e.attrs?.lit)) return out.to(me.id, "There's no fire here to warm up at. ('build fire' with two armfuls of firewood.)");
  addStatus(s, me, "warm", now, out);
  removeStatus(s, me, "wet", out);
  removeStatus(s, me, "chilled", out);
  return out.room(`${me.name} holds their hands out to the fire.`, me.id);
}

function endAreaFire(s: AreaState, now: number, putOut = false): Out {
  const out = new Out();
  const f = s.fire;
  s.fire = undefined;
  s.burntAt = now;
  s.spawn("charcoal", { area: s.area.id }, now).item!.qty = 2;
  out.room(putOut ? "Steam and smoke hang over the blackened ground." : "The fire burns itself out, leaving blackened, smoking ruins.");
  if (!putOut && (f?.peak ?? 0) >= 3) burnedOut(s, now, f?.by, out);
  return out;
}

/** One line for the room description, if fire has touched this place. */
export function fireNote(s: AreaState, now: number): string | undefined {
  if (areaBurning(s, now)) {
    const lv = s.fire!.level;
    return t("bad", lv >= 3 ? "The whole place is ablaze! Heat and smoke everywhere. Get out!" : lv === 2 ? "Fire is burning through here. Smoke stings your eyes." : "Small fires smoulder here and there, and smoke hangs in the air.");
  }
  if (s.burntAt !== undefined && now - s.burntAt < s.config.fire.burntDays * 24 * HOUR && !s.ruined && !isGutted(s.worldFlags, s.area.id, now)) return "Everything here is scorched black from a recent fire.";
  return undefined;
}

// ---------- Time passing ----------

/** Torches burn down, area fires hurt, spread and burn out, people by a fire warm up. */
export function advanceFire(s: AreaState, now: number, out: Out): void {
  const cfg = s.config.fire;
  // Torches.
  for (const e of [...s.entities.values()]) {
    if (!e.attrs?.lit || e.attrs.litAt === undefined) continue;
    const holder = holderOf(s, e);
    const rate = wetHere(s) ? cfg.rainBurnMult : 1;
    const elapsed = (now - (e.attrs.litAt as number)) * rate;
    if (elapsed < cfg.torchHours * HOUR) continue;
    const where = e.loc;
    s.remove(e.id);
    s.spawn("charcoal", where, now);
    if (holder?.kind === "player") out.to(holder.id, "Your torch gutters and goes out, leaving a charred stick of charcoal.");
    else if (where.area === s.area.id) {
      out.room("A dropped torch burns out.");
      strike(s, now, cfg.building.torchSpark, "It wasn't quite out. The floor around it is burning.", undefined, out);
    }
  }
  // People resting by a campfire warm up.
  if (campfireHere(s)) {
    for (const p of s.onlinePlayers()) if (p.conditions?.resting && !p.statuses?.warm) addStatus(s, p, "warm", now, out);
  }
  openFires(s, now, out);
  // The area itself. In a building it's played through a quarter hour at a time, since it grows.
  const step = buildingHere(s) && !s.area.outdoor ? 15 * MINUTE : Infinity;
  while (s.fire) {
    const f = s.fire, from = f.at;
    burnFor(s, f, from, Math.min(now, f.until, from + step), out);
    if (f.at > from && step !== Infinity) takeHold(s, f.at, f.at - from, out);
    if (f.at >= f.until) out.merge(endAreaFire(s, f.until));
    else if (f.at >= now || f.at <= from) return;
  }
}

/** Campfires on somebody's floor. A proper hearth is what hearths are for. */
function openFires(s: AreaState, now: number, out: Out): void {
  if (s.area.outdoor) return;
  const fire = s.here().find((e) => e.template === "campfire" && e.attrs?.fire && !/^a fire in /.test(e.name));
  if (!fire) return;
  const a = fire.attrs!, since = (a.sparkAt as number | undefined) ?? now;
  if (a.sparkAt !== undefined && now - since < MINUTE) return;
  a.sparkAt = now;
  s.touch(fire);
  const watched = s.onlinePlayers().some((p) => isAwake(p, now) && !p.conditions?.resting);
  const cfg = s.config.fire.building;
  const p = watched ? cfg.sparkPerHour : cfg.sparkUnwatchedPerHour;
  strike(s, now, 1 - (1 - p) ** ((now - since) / HOUR), "A spark from the fire has got into the floorboards. The room is catching.", undefined, out);
}

function burnFor(s: AreaState, f: NonNullable<AreaState["fire"]>, from: number, to: number, out: Out): void {
  const cfg = s.config.fire, now = to;
  if (to > from) {
    const hours = (to - from) / HOUR;
    if (wetHere(s)) f.until -= (to - from) * (cfg.rainBurnMult - 1);
    const dmg = cfg.damagePerHour[f.level]! * hours;
    for (const e of s.here()) {
      if (e.kind === "item") {
        if (!owned(e) && (!e.fixed || isStructure(e)) && e.template !== "campfire" && flammable(e) && s.rng.next() < 1 - (1 - cfg.itemBurnChancePerHour) ** hours) {
          out.room(`${capitalize(e.name)} goes up in flames.`);
          if (e.template === "barricade") { destroyBarricade(s, e, out); continue; }
          for (const inner of s.contents(e.id)) { inner.loc = { area: s.area.id }; s.touch(inner); }
          s.remove(e.id);
        }
        continue;
      }
      if (!isAlive(e) || !e.stats) continue;
      if (e.kind === "player" && !e.player?.online) continue;
      addStatus(s, e, "smoke", now, out, { quiet: !!e.statuses?.smoke });
      if (e.kind === "npc" && !e.npc?.owner && isAwake(e, now) && !e.conditions?.bound) {
        out.room(`${capitalize(e.name)} flees the flames.`);
        out.event({ type: "despawn", at: now, target: e.id, text: `${e.name} fled a fire` });
        s.remove(e.id);
        continue;
      }
      if (dmg <= 0) continue;
      // Fire never kills on its own: it stops at 1 HP.
      const before = e.stats.hp;
      addHp(e, -Math.min(dmg, Math.max(0, e.stats.hp - 1)));
      s.touch(e);
      if (e.kind === "player" && before - e.stats.hp >= 1) {
        out.to(e.id, t("bad", `The fire scorches you (-${before - e.stats.hp} HP)! Get out of here!`));
        if (!e.statuses?.burned || s.rng.next() < 0.3) addStatus(s, e, "burned", now, out);
      }
    }
    // Spread next door.
    const b = buildingHere(s);
    if (f.level >= 2 && !(b && f.hops) && (f.spread ?? 0) < cfg.maxSpreads && !wetHere(s)) {
      const p = 1 - (1 - cfg.spreadChancePerHour) ** hours;
      const exits = (s.area.exits ?? []).filter((x) => !x.hidden && !b?.burns.includes(x.to) && (b || !x.water));
      if (exits.length && s.rng.next() < p) {
        const x = s.rng.pick(exits)!;
        f.spread = (f.spread ?? 0) + 1;
        out.room(t("warn", `Sparks and burning debris blow ${x.dir}. The fire is spreading!`));
        out.host.push({ type: "fire", areas: [x.to], level: f.level - 1, from: s.area.name, by: f.by, hops: (f.hops ?? 0) + (b ? 1 : 0) });
      }
    }
    f.at = to;
  }
}

