/**
 * Horses, boats and vehicles. A ride is one thing in one place: it's lying in the room like anything
 * else, and it stays wherever the last person left it until somebody else finds it and moves it.
 * (A bicycle is just something you carry: bikes.ts.)
 *
 * - Whoever's aboard has `attrs.riding`. The first to take the reins is the driver, and everybody
 *   else aboard goes where they go. Anyone aboard can take over when the driver gets off.
 * - Motors need fuel, parts and a road; horses need feeding and will take a trail; boats go from
 *   landing to landing (AreaDef.water), rowed by everyone in them. Where a ride can't go, it waits.
 * - Leaving doesn't reserve it. The one thing that stops you is somebody standing next to it.
 * - Rooms that keep a ride (AreaDef.rides) get another a good while after theirs has gone, others
 *   turn up now and then where they plausibly would, and ones nobody wants rust away. Nothing here
 *   is lost for good, and nothing piles up.
 */
import { affordanceTools, type Hooks } from "./affordances";
import { lookupArea } from "./bookmarks";
import { HOUR } from "./config";
import { environmentOf } from "./environment";
import { flooded } from "./ground";
import { sceneKey, toolsFor } from "./interact";
import { t as mk } from "./markup";
import { varyLine } from "./narration";
import { practice, skillBonus, skillEdge } from "./progression";
import { recordDeed } from "./reputation";
import { HORSE_FEED, PART_NAMES, RIDES, RIDE_PARTS, TANK_FUEL, rideTemplate, type RideKind } from "./ride-catalog";
import { mod } from "./rng";
import { AreaState, Out, capitalize, isAlive, isAwake, matchTier } from "./state";
import type { AreaDef, Entity, Exit, Rideable, RideSpot } from "./types";
import { cleanText } from "./writing";

export const TRANSPORT = {
  /** Chance a step breaks something, and each hour the road would have taken on foot. Boats and good mechanics do better. */
  breakStep: 0.006, breakHour: 0.006,
  /** What a horse gets back in an hour of standing about. */
  graze: 10,
  /** Game days before a room that keeps a ride has another, and before one nobody uses is gone. */
  refillDays: 16, forgottenDays: 60,
  /** Every so many game days, the chance that something has turned up in a room that would suit it. */
  turnUpDays: 12, turnUp: { water: 0.12, road: 0.02, open: 0.03 },
  /** One old wreck in this many can be made to go again. */
  wrecks: 4, wreckDays: 40,
  /** How far you'll walk the last of a journey from where the road ran out, in rooms. */
  lastSteps: 4,
  /** Trees too thick to drive between. */
  thick: 0.6,
  feedDc: 13,
};

const DAY_MS = 24 * HOUR;
function agoText(ms: number): string {
  const h = ms / HOUR, d = Math.round(h / 24);
  return h < 1 ? "not an hour ago" : h < 24 ? "earlier" : d <= 1 ? "yesterday" : `${d} days ago`;
}

// ---------- What it is, and who's on it ----------

export const isRide = (e: Entity | undefined): boolean => !!e?.attrs?.ride && e.attrs.ride as string in RIDES;
export const kindOfRide = (r: Entity): RideKind => RIDES[r.attrs!.ride as Rideable];
const isHorse = (r: Entity) => r.attrs?.ride === "horse";
const afloat = (r: Entity) => kindOfRide(r).on === "water";

export const ridesHere = (s: AreaState): Entity[] => s.here().filter((e) => isRide(e) && (e.kind !== "npc" || isAlive(e)));

/** What this person (or this trussed-up raider) is in or on. */
export function rideOf(s: AreaState, p: Entity | undefined): Entity | undefined {
  const r = s.get(p?.attrs?.riding as string | undefined);
  return r && isRide(r) && r.loc.area === s.area.id && p!.loc.area === s.area.id && (r.kind !== "npc" || isAlive(r)) ? r : undefined;
}
export function ridersOf(s: AreaState, r: Entity): Entity[] {
  return s.here().filter((e) => e.attrs?.riding === r.id && (e.kind !== "player" || e.player?.online));
}
export function driverOf(s: AreaState, r: Entity): Entity | undefined {
  return ridersOf(s, r).find((p) => p.id === r.attrs!.driver && isAwake(p, s.now));
}

/** Headlights: anybody driving after dark has them on. */
export const headlights = (s: AreaState): boolean => ridesHere(s).some((r) => {
  const k = kindOfRide(r);
  return k.on === "land" && k.power === "fuel" && Number(r.attrs!.tank) > 0 && !missing(r).includes("car_battery") && !!driverOf(s, r);
});

const missing = (r: Entity): string[] => (r.attrs?.missing as string[] | undefined) ?? [];
/** "the pickup", or the name somebody gave it. */
export const the = (r: Entity): string => (r.attrs?.named ? r.name : `the ${kindOfRide(r).noun}`);
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const partNames = (ids: string[]) => list(ids.map((x) => PART_NAMES[x] ?? x));

/** What's left in it. A horse gets its wind back standing about. */
export function tankOf(s: AreaState, r: Entity): number {
  const left = Number(r.attrs?.tank ?? 0);
  if (kindOfRide(r).power !== "stamina") return left;
  return Math.min(100, left + Math.max(0, s.now - Number(r.attrs?.tankAt ?? s.now)) / HOUR * TRANSPORT.graze);
}
function setTank(s: AreaState, r: Entity, to: number): void {
  Object.assign(r.attrs!, { tank: Math.max(0, Math.min(100, to)), tankAt: s.now });
  s.touch(r);
}

/** A skiff with nothing in the tank still has oars in the bottom. */
const underPower = (s: AreaState, r: Entity) => kindOfRide(r).power === "fuel" && tankOf(s, r) > 0 && !missing(r).length;
/** Horses carry their rider; drivers and everyone sharing the oars need their hands. */
export function ridingWork(s: AreaState, r: Entity, p: Entity, driver: string): "riding" | "steering" {
  const kind = kindOfRide(r);
  if (kind.power === "stamina") return "riding";
  if (kind.power === "arms" || kind.on === "water" && !underPower(s, r)) return "steering";
  return p.id === driver ? "steering" : "riding";
}
export function pace(s: AreaState, r: Entity): { hours: number; effort: number } {
  const k = kindOfRide(r);
  if (k.on === "water" && !underPower(s, r)) return { hours: 1, effort: 1 / 3 / Math.max(1, ridersOf(s, r).filter((p) => isAwake(p, s.now) && !p.conditions?.bound).length) };
  return k;
}

// ---------- Where it goes ----------

/** Whether this kind of thing can take this way at all, whatever the weather. */
export function passable(ride: Rideable, from: AreaDef, x: Exit, to: AreaDef | undefined): boolean {
  const k = RIDES[ride];
  if (k.on === "water") return !!x.afloat;
  if (x.afloat || x.requires || x.needsPeople || x.kind === "door" || x.kind === "climb" || x.kind === "boat") return false;
  if (!from.outdoor || (to && !to.outdoor)) return false;
  if (x.hidden && ride !== "horse") return false;
  const made = x.kind === "road" || x.kind === "trail" || x.kind === "overland" || !!x.overland;
  if (["up", "down", "in", "out"].includes(x.dir) && !made) return false;
  if (k.trails) return true;
  if (x.kind === "trail") return false;
  // In under the edge of the trees is as far as wheels get.
  return !!x.kind || !to || Math.min(environmentOf(from).treeCover, environmentOf(to).treeCover) <= TRANSPORT.thick;
}

export function goesThere(s: AreaState, r: Entity, x: Exit): boolean {
  return passable(r.attrs!.ride as Rideable, s.area, x, lookupArea(x.to)) && !(x.water && !x.afloat && flooded(s, x));
}

const drain = (r: Entity, x: Exit) => kindOfRide(r).step + kindOfRide(r).hour * (x.overland?.hours ?? 0);

/** Why it isn't going anywhere just now, if it isn't. */
function stuck(s: AreaState, r: Entity, cost: number): string | undefined {
  const k = kindOfRide(r), tank = tankOf(s, r);
  if (k.power === "stamina") return tank < cost || tank <= 0 ? `${capitalize(the(r))} plants all four feet. It's done for now: it wants feed, or a long stand in the grass.` : undefined;
  if (k.on === "water") return missing(r).includes("duct_tape") ? `${capitalize(the(r))} is taking on water faster than you could bail. It wants ${partNames(["duct_tape"])}.` : undefined;
  if (missing(r).length) return `${capitalize(the(r))} isn't going anywhere without ${partNames(missing(r))}.`;
  if (tank <= 0) return "The starter turns and turns. The tank's dry.";
  if (tank < cost) return "There isn't enough in the tank to get that far.";
  if (!isHorse(r) && (s.ground?.snowCm ?? 0) >= s.config.ground.deepSnowCm) return "The wheels spin and dig themselves two neat holes in the snow.";
  return undefined;
}

/** Ways by water, for somebody in a boat; then whatever the bank offers, on foot. */
export function boatWays(s: AreaState, me: Entity): Exit[] {
  const r = rideOf(s, me);
  return r && afloat(r) ? s.area.water ?? [] : [];
}

// ---------- Going ----------

export interface Going {
  /** They can't, and why. */
  no?: string;
  /** What they're taking with them. */
  ride?: Entity;
}

/** Someone aboard something wants to go this way. */
export function setOffWith(s: AreaState, me: Entity, x: Exit, sneaking = false): Going {
  const r = rideOf(s, me);
  if (!r) return {};
  const driver = driverOf(s, r);
  if (driver && driver !== me) return { no: `${driver.name} is ${kindOfRide(r).lead}. You're only along for the ride.` };
  if (!goesThere(s, r, x)) return {};
  if (sneaking && kindOfRide(r).power !== "arms") return { no: `There's no sneaking anywhere ${kindOfRide(r).at} ${the(r)}.` };
  const no = stuck(s, r, drain(r, x));
  if (no) return { no };
  return { ride: r };
}

/** Everyone going, by what they're going in: whoever's aboard, and followers who find a seat or have a ride of their own. */
export function convoy(s: AreaState, me: Entity, lead: Entity | undefined, x: Exit, followers: Entity[], out: Out): { rides: Entity[]; behind: Set<string> } {
  const rides = lead ? [lead] : [], behind = new Set<string>();
  if (lead) lead.attrs!.driver = me.id;
  for (const p of followers) {
    const own = rideOf(s, p);
    if (isRide(p)) { if (!goesThere(s, p, x)) { behind.add(p.id); out.to(me.id, `${capitalize(the(p))} stops, and waits where it is.`); } continue; }
    if (p.kind !== "player") continue;
    if (own && !rides.includes(own)) {
      const driver = driverOf(s, own);
      if (driver && driver !== p) { if (!followers.includes(driver)) behind.add(p.id); continue; }
      const go = setOffWith(s, p, x);
      if (go.no) { behind.add(p.id); out.to(p.id, go.no); } else if (go.ride) { go.ride.attrs!.driver = p.id; rides.push(go.ride); }
      continue;
    }
    if (own || !lead) continue;
    if (ridersOf(s, lead).length < kindOfRide(lead).seats) {
      seat(s, p, lead);
      out.to(p.id, `You climb ${kindOfRide(lead).at === "in" ? "in with" : "up behind"} ${me.name}.`);
    } else if (kindOfRide(lead).power === "fuel" || afloat(lead)) {
      behind.add(p.id);
      out.to(p.id, `There's no room for you in ${the(lead)}, and no keeping up with it.`).to(me.id, `There's no room for ${p.name}.`);
    }
  }
  return { rides, behind };
}

/** Send one ride on its way with everyone aboard. Riders' own transfers must come after this one. */
export function rollOut(s: AreaState, r: Entity, x: Exit, now: number, out: Out): void {
  const k = kindOfRide(r), driver = driverOf(s, r), aboard = ridersOf(s, r).filter((p) => p !== driver);
  const wasPowered = underPower(s, r), hours = x.overland?.hours ?? 0;
  if (k.power !== "arms") setTank(s, r, tankOf(s, r) - (k.on === "water" && !wasPowered ? 0 : drain(r, x)));
  r.attrs!.aboard = aboard.map((p) => p.name);
  mark(s, r, driver, now);
  delete r.attrs!.price;
  if (driver) {
    const how = k.on === "water" && k.power === "fuel" && !wasPowered ? ["row", "rows"] : k.go;
    const desc = x.desc && !x.desc.startsWith(x.dir) ? `, ${x.desc}` : "";
    out.to(driver.id, `You ${how[0]} ${x.dir}${desc}.`);
    if (aboard.length) out.to(aboard.map((p) => p.id), `${driver.name} ${how[1]} ${x.dir}, with you ${k.on === "water" || k.at === "in" ? "aboard" : "holding on behind"}.`);
    out.room(`${driver.name} ${how[1]} off ${x.dir} ${k.at} ${the(r)}${aboard.length ? `, with ${list(aboard.map((p) => p.name))} ${k.at === "in" ? "aboard" : "up behind"}` : ""}.`, driver.id, ...aboard.map((p) => p.id));
    practice(s, driver, isHorse(r) ? "animals" : k.on === "water" ? "athletics" : "mechanics", now, out);
  }
  wearOut(s, r, driver, hours, wasPowered, aboard, out);
  if (wasPowered && s.rng.next() < k.noise) {
    const areas = [...new Set(s.area.exits.map((e) => e.to))].filter((id) => id !== x.to);
    if (areas.length) out.host.push({ type: "noise", kind: "engine", from: s.area.id, areas });
  }
  out.transfers.push({ entity: r.id, to: x.to, dir: x.dir, how: "ridden" });
  // Anyone who can't walk off by themselves goes where they were put.
  for (const p of aboard) if (p.kind === "npc") out.transfers.push({ entity: p.id, to: x.to, dir: x.dir, how: "ridden" });
}

const BROKE: Record<string, string> = {
  duct_tape: "Something under the waterline goes *tick*, and your feet are wet.",
  pdx_spark_plugs: "The engine coughs, coughs again, and stops.",
  drive_chain: "The chain lets go and lies down in the road like a snake.",
  car_tire: "A bang, a lurch, and a slapping noise that gets slower.",
  car_battery: "The lights go brown, and then they go out.",
  fan_belt: "A squeal, a smell of hot rubber, and steam.",
};

function wearOut(s: AreaState, r: Entity, driver: Entity | undefined, hours: number, powered: boolean, aboard: Entity[], out: Out): void {
  const k = kindOfRide(r), parts = k.parts.filter((x) => !missing(r).includes(x) && (powered || x === "duct_tape"));
  if (!parts.length) return;
  const care = 1 + (driver ? skillEdge(s, driver, "mechanics") : 0) * 0.15;
  if (s.rng.next() >= (TRANSPORT.breakStep + TRANSPORT.breakHour * hours) * (k.on === "water" ? 0.4 : 1) / care) return;
  const broke = s.rng.pick(parts)!;
  r.attrs!.missing = [...missing(r), broke];
  out.to([driver, ...aboard].filter((p) => p?.kind === "player").map((p) => p!.id), mk("warn", `${BROKE[broke]} You get where you were going, just.`));
}

/** Remember who had it last, and where they'll think it is. */
function mark(s: AreaState, r: Entity, by: Entity | undefined, now: number): void {
  if (by) r.attrs!.last = { id: by.id, by: by.name, at: now };
  if (by && isHorse(r) && r.npc) r.npc.owner = by.name;
  s.touch(r);
}
function noteLeft(s: AreaState, p: Entity, r: Entity, now: number, area = s.area.id): void {
  if (!p.player) return;
  const was = ((p.attrs ??= {}).rides as { id: string }[] | undefined) ?? [];
  p.attrs.rides = [{ id: r.id, name: the(r), ride: r.attrs!.ride, area, at: now }, ...was.filter((x) => x.id !== r.id)].slice(0, 6);
  s.touch(p);
}

function seat(s: AreaState, p: Entity, r: Entity): void {
  (p.attrs ??= {}).riding = r.id;
  if (p.conditions?.resting) delete p.conditions.resting;
  s.touch(p);
}
/** Off it, wherever it is. */
export function dismount(s: AreaState, p: Entity, now: number): Entity | undefined {
  const r = rideOf(s, p);
  if (p.attrs?.riding) { delete p.attrs.riding; s.touch(p); }
  if (!r) return undefined;
  if (r.attrs!.driver === p.id) { delete r.attrs!.driver; mark(s, r, p, now); noteLeft(s, p, r, now); }
  s.touch(r);
  return r;
}

/** They're walking on where it can't follow. */
export function leaveBehind(s: AreaState, p: Entity, now: number, out: Out): void {
  const r = dismount(s, p, now);
  if (!r) return;
  const how = isHorse(r) ? `You loop ${the(r)}'s rope over something that won't move, and go on foot.` : afloat(r) ? `You pull ${the(r)} up the bank and go on foot.` : `You leave ${the(r)} where it is and go on foot.`;
  out.to(p.id, how);
}

/** Someone's just come in: how it looked, or nothing if whoever brought them says it. Undefined when they walked. */
export function ridesIn(s: AreaState, p: Entity, from: string): string | undefined {
  const r = rideOf(s, p);
  if (!r) { if (p.attrs?.riding) { delete p.attrs.riding; s.touch(p); } return undefined; }
  if (r.attrs!.driver !== p.id) return "";
  noteLeft(s, p, r, s.now);
  const k = kindOfRide(r), others = (r.attrs!.aboard as string[] | undefined) ?? [];
  return `${p.name} ${k.go[1]} ${k.on === "water" ? "up" : "in"}${from} ${k.at} ${r.name}${others.length ? `, with ${list(others)}` : ""}.`;
}

// ---------- Long journeys ----------

/** Every room it can get to from here. */
function reach(s: AreaState, r: Entity): Set<string> {
  const ride = r.attrs!.ride as Rideable, seen = new Set([s.area.id]);
  for (const id of seen) {
    const a = id === s.area.id ? s.area : lookupArea(id);
    for (const x of (kindOfRide(r).on === "water" ? a?.water : a?.exits) ?? []) {
      if (!seen.has(x.to) && !x.opensWhen && !x.guarded && lookupArea(x.to) && passable(ride, a!, x, lookupArea(x.to))) seen.add(x.to);
    }
  }
  return seen;
}

export interface Trek { ride: Entity; to: string; near: boolean; effort: number; wait: number }

/** Whether what they're on can carry them on a long journey, and how near it gets them. */
export function trekWith(s: AreaState, me: Entity, to: string): { trek?: Trek; no?: string } {
  const r = rideOf(s, me);
  if (!r) return {};
  const driver = driverOf(s, r), k = kindOfRide(r);
  if (driver && driver !== me) return { no: `${driver.name} is ${k.lead}. You're only along for the ride.` };
  const no = stuck(s, r, k.trek);
  if (no) return { no };
  const can = reach(s, r);
  let ring = [to];
  const seen = new Set(ring);
  for (let i = 0; i <= TRANSPORT.lastSteps && ring.length; i++) {
    const at = ring.find((id) => can.has(id) && id !== s.area.id);
    if (at) return { trek: { ride: r, to: at, near: at === to, effort: k.power === "arms" ? 0.7 : Math.max(0.15, k.effort), wait: k.wait } };
    ring = ring.flatMap((id) => lookupArea(id)?.exits.map((x) => x.to) ?? []).filter((id) => !seen.has(id) && !!seen.add(id));
  }
  return {};
}

/** Off they go, and everyone aboard with them. */
export function setOffTrek(s: AreaState, me: Entity, trek: Trek, to: string, toward: string, now: number, out: Out): void {
  const r = trek.ride, k = kindOfRide(r), aboard = ridersOf(s, r).filter((p) => p !== me);
  r.attrs!.driver = me.id;
  if (k.power !== "arms") setTank(s, r, tankOf(s, r) - k.trek);
  mark(s, r, me, now);
  delete r.attrs!.price;
  r.attrs!.aboard = aboard.map((p) => p.name);
  const place = lookupArea(trek.to)?.name ?? "the end of the road";
  out.to(me.id, `You ${k.go[0]} for ${toward}. ${k.power === "fuel" ? "The road goes by faster than you remember roads going." : k.on === "water" ? "The bank slides past, mile after mile of it." : "The hours go by at the pace of hooves."}${trek.near ? "" : ` You leave ${the(r)} at ${place} and walk the rest.`}`);
  const riders = aboard.filter((p) => p.kind === "player");
  if (riders.length) out.to(riders.map((p) => p.id), `${me.name} ${k.go[1]} for ${toward}, with you aboard.`);
  wearOut(s, r, me, 6, underPower(s, r), aboard, out);
  out.transfers.push({ entity: r.id, to: trek.to, how: "ridden" });
  noteLeft(s, me, r, now, trek.to);
  for (const p of aboard) {
    if (!trek.near && p.attrs) delete p.attrs.riding;
    // Cargo that can't walk stays with the ride; everyone else comes the whole way.
    out.transfers.push({ entity: p.id, to: p.kind === "npc" ? trek.to : to, ...(p.kind === "npc" ? { how: "ridden" as const } : {}) });
  }
  if (!trek.near) { delete me.attrs!.riding; delete r.attrs!.driver; }
}

// ---------- What you see ----------

const parked = (r: Entity) => (isHorse(r) ? (r.npc?.owner || r.attrs?.price ? "is tied up here" : "is grazing here") : afloat(r) ? "is pulled up here" : "is parked here");

/** Rides in the room, and who's on them. */
export function rideLines(s: AreaState, me: Entity, rides = ridesHere(s)): string[] {
  return rides.map((r) => {
    const k = kindOfRide(r), on = ridersOf(s, r).filter((p) => p !== me), driver = driverOf(s, r);
    const name = mk(isHorse(r) ? "npc" : "item", capitalize(r.name)) + (r.attrs?.named ? `, ${r.attrs.was},` : "");
    const who = [driver && driver !== me ? `${mk("player", driver.name)} ${k.lead}` : "", ...on.filter((p) => p !== driver).map((p) => (p.kind === "player" ? mk("player", p.name) : p.name))].filter(Boolean);
    if (rideOf(s, me) === r) return `You're ${driver === me || !driver ? `${k.lead} of ${r.attrs?.named ? r.name : r.name.replace(/^an? /, "the ")}` : `${k.at} ${the(r)}, ${driver.name} ${k.lead}`}${(driver === me || !driver) && who.length ? `, with ${list(who)}` : ""}.`;
    if (who.length) return `${name} is here, ${list(who)}.`;
    return `${name} ${parked(r)}${r.attrs?.price ? `, with $${r.attrs.price} chalked on ${isHorse(r) ? "the fence" : "it"}` : ""}.`;
  });
}

const fuelWords = (n: number) => (n <= 0 ? "The tank's dry." : n < 15 ? "The needle's lying on the E." : n < 40 ? "About a quarter of a tank." : n < 65 ? "About half a tank." : n < 90 ? "Most of a tank." : "A full tank.");
const horseWords = (n: number) => (n < 20 ? "It's blown, head down and dark with sweat." : n < 50 ? "It's tired, and lets you know." : n < 80 ? "It has a good few miles left in it." : "It's fresh, and wants to be somewhere.");

/** Closer to: what's in the tank, what it lacks, who had it last. */
export function rideDetails(s: AreaState, me: Entity, r: Entity): string[] {
  const k = kindOfRide(r), last = r.attrs?.last as { id: string; by: string; at: number } | undefined;
  const lines = [k.power === "fuel" ? fuelWords(tankOf(s, r)) : k.power === "stamina" ? horseWords(tankOf(s, r)) : ""];
  if (missing(r).length) lines.push(k.on === "water" && missing(r).includes("duct_tape") ? "There's a split in the hull you could put a finger through. Tape would do it." : `It won't run without ${partNames(missing(r))}.`);
  if (isHorse(r) && !r.npc?.owner && !r.attrs?.price) lines.push("Nobody has ridden it in a long time, if anybody ever did.");
  if (r.attrs?.price) lines.push(`Somebody wants $${r.attrs.price} for it.`);
  else if (last) lines.push(`${last.id === me.id ? "You" : last.by} had it last, ${agoText(s.now - last.at)}.`);
  const load = s.contents(r.id).filter((e) => e.kind === "item");
  if (load.length) lines.push(`${isHorse(r) ? "In the saddlebags" : "In it"}: ${load.map((e) => (e.item?.qty && e.item.qty > 1 ? `${e.item.qty} ${e.name}` : e.name)).join(", ")}.`);
  return lines.filter(Boolean);
}

/** For the status bar. */
export function rideChip(s: AreaState, me: Entity): { id: string; name: string; note: string } | undefined {
  const r = rideOf(s, me);
  if (!r) return undefined;
  const k = kindOfRide(r), n = Math.round(tankOf(s, r));
  return { id: "riding", name: k.power === "arms" ? k.noun : `${k.noun} ${n}%`, note: [`${capitalize(k.at)} ${the(r)}.`, ...rideDetails(s, me, r).slice(0, 2)].join(" ") };
}

// ---------- Words ----------

interface Try { s: AreaState; me: Entity; now: number; realNow: number; hooks: Hooks; l: string; line: string }
const say = (t: Try, text: string) => new Out().to(t.me.id, text);
const busy = (t: Try) => { const no = t.hooks.blocked() ?? (t.hooks.fighting() ? "Not now!" : undefined); return no ? say(t, no) : undefined; };
const log = (t: Try, out: Out, text: string, r?: Entity) => out.event({ type: "use", at: t.now, actor: t.me.id, target: r?.id, text: `${t.me.name} ${text}`, data: { ride: r?.attrs?.ride } }) ?? out;

const ANY = /^(?:it|ride|vehicle|wheels|tank|gas tank|fuel tank|engine|motor)$/;
/** Which ride they mean. Only a real match counts: other things here answer to "car" too. */
function pick(t: Try, q: string | undefined, pool = ridesHere(t.s)): Entity | undefined {
  const mine = rideOf(t.s, t.me), what = (q ?? "").trim().replace(/^(?:the|a|an|my|that|this|your)\s+/, "");
  if (!what || ANY.test(what)) return mine && pool.includes(mine) ? mine : pool.length === 1 ? pool[0] : undefined;
  if (mine && pool.includes(mine) && matchTier(mine, what) >= 3) return mine;
  const e = t.s.find(what, pool);
  return e && matchTier(e, what) >= 3 ? e : undefined;
}

const DIR = /^(?:n|s|e|w|ne|nw|se|sw|u|d|north|south|east|west|northeast|northwest|southeast|southwest|up|down|in|out|back)$/;
const MOUNT = /^(?:(?:get|climb|hop|jump|go)\s+(?:back\s+|up\s+)?(?:into|in to|in|onto|on to|on|aboard)(?=\s|$)|swing up (?:onto|on)|ride|drive|board|mount|row|paddle|sail|steer|use|take|get|steal|hotwire|borrow|untie|launch)(?:\s+(.+))?$/;
const LEAVE = /^(?:dismount|disembark|get (?:out|off|down)|hop (?:out|off)|climb (?:out|off|down)|step (?:out|off)|jump (?:out|off)|(?:park|moor|beach|hitch|tether|leave|exit|ditch)(?=\s|$))(?:\s+(?:of\s+)?(.+?))?(?:\s+here)?$/;

/** Everything people type about rides. Undefined: it's about something else. */
export function transport(s: AreaState, me: Entity, line: string, now: number, realNow: number, hooks: Hooks): Out | undefined {
  const l = line.trim().toLowerCase().replace(/[.!?]+$/, "").replace(/\s+/g, " ");
  const t: Try = { s, me, now, realNow, hooks, l, line: line.trim() };
  for (const go of [whereabouts, loadUp, refuel, siphon, feed, mend, strip, buy, christen, honk, leave, mount]) {
    const out = go(t);
    if (out) return out;
  }
  return undefined;
}

function mount(t: Try): Out | undefined {
  const { s, me } = t, m = MOUNT.exec(t.l);
  if (!m) return undefined;
  const mine = rideOf(s, me), verb = t.l.split(" ")[0]!;
  let q = (m[1] ?? "").replace(/^with\s+/, "with ");
  const travels = /^(?:ride|drive|row|paddle|sail|steer|take)$/.test(verb);
  // "drive north", "ride to Vancouver", "take the truck north".
  let toward: string | undefined;
  if (travels) {
    const way = /^(?:(.+?)\s+)?(?:to\s+(?:the\s+)?(.+)|(\S+))$/.exec(q);
    const dir = way?.[3] && DIR.test(way[3]) ? way[3] : undefined;
    if (way && (dir || way[2])) { toward = dir ?? `travel ${way[2]}`; q = way[1] ?? ""; }
  }
  const beside = /^with (\S+)$/.exec(q);
  const friend = beside && s.playerByName(beside[1]!);
  const r = beside ? friend && rideOf(s, friend) : pick(t, q);
  if (!r && /^(?:drive|row|paddle|sail)(?:\s+(?:n|s|e|w|ne|nw|se|sw|north|south|east|west|northeast|northwest|southeast|southwest|to\s.+|(?:the |a |my )?(?:car|truck|pickup|van|boat|canoe|rowboat|skiff)))?$/.test(t.l)) return say(t, `There's nothing here to ${verb}.`);
  if (!r || (!q && !toward && !mine && !["ride", "drive", "row", "paddle", "board", "mount"].includes(verb) && !/ (?:in|on|aboard)$/.test(t.l))) return undefined;
  // A bicycle's what most people mean by a bike.
  if (/\bbike$/.test(q) && !/motor/.test(q)) return undefined;
  if (mine === r) return toward ? t.hooks.run(toward) : say(t, `You're already ${kindOfRide(r).at} it.`);
  const no = busy(t) ?? refuse(t, r);
  if (no) return no;
  const k = kindOfRide(r), driver = driverOf(s, r);
  if (ridersOf(s, r).length >= k.seats) return say(t, `There's no room left ${k.at} ${the(r)}.`);
  const out = new Out();
  if (isHorse(r) && !r.npc?.owner && !r.attrs?.price) return say(t, `${capitalize(the(r))} lets you get exactly one hand on its neck, and then it's six feet away. It doesn't know you.`);
  if (mine) dismount(s, me, t.now);
  taken(t, r, out);
  seat(s, me, r);
  if (!driver) { r.attrs!.driver = me.id; mark(s, r, me, t.now); noteLeft(s, me, r, t.now); }
  if (r.npc?.mind?.goal?.kind === "follow") delete r.npc.mind.goal;
  s.touch(r);
  if (driver) out.to(me.id, `You climb ${k.at === "in" ? "in beside" : "up behind"} ${driver.name}.`).room(`${me.name} climbs ${k.at === "in" ? "into" : "onto"} ${the(r)}.`, me.id);
  else out.to(me.id, [boarding(t, r), ...rideDetails(s, me, r).slice(0, missing(r).length ? 2 : 1).filter(() => k.power !== "arms" || !!missing(r).length)].join(" ")).room(`${me.name} ${isHorse(r) ? "swings up onto" : k.at === "in" ? "climbs into" : "climbs onto"} ${r.name}.`, me.id);
  log(t, out, `got ${k.at} ${r.name}`, r);
  return toward ? out.merge(t.hooks.run(toward)) : out;
}

function boarding(t: Try, r: Entity): string {
  const k = kindOfRide(r);
  if (isHorse(r)) return varyLine(t.s, t.me, "ride:horse", ["You get a foot up, then the rest of you.", "It sidesteps, you hop, and between you it gets done.", "Up. The ground is further off than it looked."]);
  if (afloat(r)) return varyLine(t.s, t.me, "ride:boat", [`You shove ${the(r)} off the mud and fall into it more or less on purpose.`, "It rocks, settles, and floats.", "One foot in, one push, and the bank lets go."]);
  return k.at === "on" ? "You throw a leg over it." : varyLine(t.s, t.me, "ride:motor", ["You pull the door shut behind you. It takes two goes.", "The seat has the shape of somebody else in it.", "It smells of dust, old coffee, and somebody's dog."]);
}

/** The words for getting on, and what each is said of. */
export const RIDE_VERBS = {
  drive: (r: Entity) => kindOfRide(r).on === "land" && kindOfRide(r).power === "fuel",
  row: (r: Entity) => afloat(r) && kindOfRide(r).power === "arms",
  ride: (r: Entity) => kindOfRide(r).at === "on",
  board: (r: Entity) => kindOfRide(r).at === "in",
};
/** Whether they could get on or in, as things stand. */
export function canBoard(s: AreaState, me: Entity, r: Entity): boolean {
  return ridersOf(s, r).length < kindOfRide(r).seats && !(isHorse(r) && !r.npc?.owner && !r.attrs?.price) && !refuse({ s, me }, r);
}

/** Somebody's standing right there, or it's for sale in front of witnesses. */
function refuse(t: Pick<Try, "s" | "me">, r: Entity): Out | undefined {
  const { s, me } = t, last = r.attrs?.last as { id: string } | undefined;
  if (driverOf(s, r)) return undefined;
  if (r.attrs?.price && s.area.safe) return new Out().to(me.id, `Somebody wants $${r.attrs.price} for ${the(r)}, and too many people here know whose it is.`);
  const whose = last && last.id !== me.id ? s.onlinePlayers().find((p) => p.id === last.id) : undefined;
  if (whose && !(whose.player?.group && whose.player.group === me.player?.group) && !ridersOf(s, r).length) return new Out().to(me.id, `${capitalize(the(r))} is ${whose.name}'s, and ${whose.name} is standing right there.`);
  return undefined;
}

/** Priced, and nobody paid. */
function taken(t: Try, r: Entity, out: Out): void {
  if (!r.attrs?.price) return;
  delete r.attrs.price;
  if (affordanceTools.minded(t.s, t.me, out, `take ${r.name}`, t.now)) recordDeed(t.s, t.me, "theft", `made off with ${r.name}`, -10, t.now);
  practice(t.s, t.me, "sleight", t.now, out);
}

function leave(t: Try): Out | undefined {
  const { s, me } = t, m = LEAVE.exec(t.l), r = rideOf(s, me);
  if (!m || !r) return undefined;
  if (m[1] && pick(t, m[1]) !== r) return undefined;
  dismount(s, me, t.now);
  const k = kindOfRide(r);
  return new Out().to(me.id, isHorse(r) ? `You slide down and loop the rope over something that won't move.` : afloat(r) ? `You step out and pull ${the(r)} up out of the water.` : k.at === "on" ? "You kick the stand down and climb off." : "You climb out and let the door bang.")
    .room(`${me.name} gets ${k.at === "in" ? "out of" : "off"} ${the(r)}.`, me.id);
}

/** 'load ben into truck': people who can't climb in by themselves. */
function loadUp(t: Try): Out | undefined {
  const { s, me } = t, m = /^(?:load|put|lift|lay|haul|heave|bundle|throw)\s+(.+?)\s+(?:in|into|on|onto|aboard|in the back of|across)\s+(.+)$/.exec(t.l);
  const r = m && pick(t, m[2]);
  if (!r) return undefined;
  const who = s.find(m![1]!, s.here().filter((e) => e !== me && !isRide(e) && (e.kind === "player" || e.kind === "npc") && isAlive(e)));
  if (!who || matchTier(who, m![1]!) < 3) return undefined;
  const no = busy(t);
  if (no) return no;
  if (isAwake(who, t.now) && !who.conditions?.bound) return say(t, `${capitalize(who.name)} can get in without your help, or not get in.`);
  if (rideOf(s, who) === r) return say(t, "Already done.");
  if (ridersOf(s, r).length >= kindOfRide(r).seats) return say(t, `There's no room left ${kindOfRide(r).at} ${the(r)}.`);
  seat(s, who, r);
  const where = kindOfRide(r).at === "in" ? "into" : "across";
  return log(t, new Out().to(me.id, `You get your arms under ${who.name} and heave them ${where} ${the(r)}.`).to(who.id, `Somebody lifts you ${where} ${the(r)}.`).room(`${me.name} heaves ${who.name} ${where} ${the(r)}.`, me.id, who.id), `loaded ${who.name}`, r);
}

function refuel(t: Try): Out | undefined {
  const { s, me } = t;
  const m = /^(?:refuel|fuel up|fuel|fill up|fill|gas up|top up|refill)(?:\s+(.+?))?(?:\s+(?:with|from)\s+(.+))?$/.exec(t.l);
  const pour = m ? undefined : /^(?:pour|put|empty|use|tip)\s+(.+?)\s+(?:in|into|on|in to)\s+(.+)$/.exec(t.l);
  if (!m && !pour) return undefined;
  const motors = ridesHere(s).filter((e) => kindOfRide(e).power === "fuel");
  const r = pick(t, (m ? m[1] : pour![2])?.replace(/'s (?:gas |fuel )?tank$/, ""), motors);
  if (!r) return undefined;
  const cans = s.held(me.id).filter((e) => TANK_FUEL[e.template ?? ""]);
  const want = m ? m[2] : pour![1];
  const can = want && !/^(?:fuel|gas|petrol|diesel)$/.test(want) ? s.find(want, cans) : cans.sort((a, b) => TANK_FUEL[b.template!]! - TANK_FUEL[a.template!]!)[0];
  if (!can) return pour ? undefined : say(t, "You've nothing to put in it. It takes fuel, or in a pinch, something you'd regret drinking.");
  const no = busy(t);
  if (no) return no;
  const had = tankOf(s, r);
  if (had >= 95) return say(t, "It's full to the neck.");
  s.consume(me.id, can.template!, 1);
  setTank(s, r, had + TANK_FUEL[can.template!]!);
  return log(t, new Out().to(me.id, `You empty ${can.name} into ${the(r)}. ${fuelWords(tankOf(s, r))}`).room(`${me.name} fills up ${the(r)}.`, me.id), "refuelled", r);
}

function siphon(t: Try): Out | undefined {
  const { s, me } = t, m = /^(?:siphon|drain)(?:\s+(?:the\s+)?(?:fuel|gas|petrol|diesel|tank)(?:\s+(?:from|out of|of)\s+(.+))?|\s+(.+))$/.exec(t.l);
  const r = m && pick(t, m[1] ?? m[2], ridesHere(s).filter((e) => kindOfRide(e).power === "fuel"));
  if (!r) return undefined;
  const no = busy(t) ?? refuse(t, r);
  if (no) return no;
  if (!["pdx_bike_tube", "rubber_sheet"].some((x) => s.countOf(me.id, x))) return say(t, "You'd need a length of something hollow and bendy.");
  if (tankOf(s, r) < 45) return say(t, "There isn't enough in there to fill a can.");
  setTank(s, r, tankOf(s, r) - 45);
  s.give(me, "fuel_can", t.now);
  return log(t, new Out().to(me.id, "A long pull, a cough, and it runs. You fill a can.").room(`${me.name} siphons fuel out of ${the(r)}.`, me.id), "siphoned", r);
}

function feed(t: Try): Out | undefined {
  const { s, me } = t, horses = ridesHere(s).filter(isHorse);
  if (!horses.length) return undefined;
  const a = /^(?:feed|tame|befriend|water)\s+(.+?)(?:\s+(?:with|some|an?)\s+(.+))?$/.exec(t.l), b = /^(?:give|feed|offer)\s+(.+?)\s+to\s+(.+)$/.exec(t.l);
  const r = b ? pick(t, b[2], horses) : a ? pick(t, a[1], horses) : undefined;
  if (!r) return undefined;
  const food = s.held(me.id).filter((e) => HORSE_FEED[e.template ?? ""]), want = b ? b[1] : a![2];
  const it = want ? s.find(want, food) : food.sort((x, y) => HORSE_FEED[x.template!]! - HORSE_FEED[y.template!]!)[0];
  if (want && !it) return s.find(want, s.held(me.id)) ? say(t, `${capitalize(the(r))} breathes on it, politely, and leaves it where it is.`) : undefined;
  if (!it) return say(t, `${capitalize(the(r))} noses your pockets and finds nothing in them it would call food.`);
  const no = busy(t);
  if (no) return no;
  const name = it.name;
  s.consume(me.id, it.template!, 1);
  const out = new Out();
  setTank(s, r, tankOf(s, r) + HORSE_FEED[it.template!]!);
  if (r.npc!.owner || r.attrs!.price) return log(t, out.to(me.id, `${capitalize(the(r))} takes ${name} off your palm, all whiskers. ${horseWords(tankOf(s, r))}`).room(`${me.name} feeds ${the(r)}.`, me.id), "fed a horse", r);
  const fed = Number(r.attrs!.fed ?? 0);
  r.attrs!.fed = fed + 1;
  const won = s.rng.die(20) + mod(me.stats?.wits ?? 10) + skillBonus(s, me, "animals") + fed * 4 >= TRANSPORT.feedDc;
  practice(s, me, "animals", t.now, out, won);
  if (!won) return out.to(me.id, varyLine(s, me, "ride:shy", [`${capitalize(the(r))} takes ${name}, and three steps back. It's still looking at you, though.`, `It eats ${name} at the full stretch of its neck, with its feet already leaving.`]));
  mark(s, r, me, t.now);
  noteLeft(s, me, r, t.now);
  return log(t, out.to(me.id, `${capitalize(the(r))} takes ${name}, thinks about it, and puts its whole head against your chest. That seems to be that.`).room(`${me.name} makes friends with ${r.name}.`, me.id), `won over ${r.name}`, r);
}

function mend(t: Try): Out | undefined {
  const { s, me } = t, m = /^(?:fix|repair|mend|patch|patch up|work on|restore|start)\s+(?:up\s+)?(.+?)(?:\s+with\s+.+)?$/.exec(t.l);
  if (!m) return undefined;
  const r = pick(t, m[1], ridesHere(s).filter((e) => !isHorse(e))) ?? salvage(t, m[1]!);
  if (!r) return undefined;
  if (r instanceof Out) return r;
  if (t.l.startsWith("start ")) return undefined;
  if (!missing(r).length) return say(t, tankOf(s, r) <= 0 && kindOfRide(r).power === "fuel" ? "Nothing wrong with it but an empty tank." : "Nothing wrong with it that you can find.");
  const no = busy(t);
  if (no) return no;
  const got = missing(r).filter((x) => s.countOf(me.id, x));
  if (!got.length) return say(t, `It wants ${partNames(missing(r))}, and you haven't got ${missing(r).length > 1 ? "any of it" : "that"}.`);
  if ((me.needs?.energy ?? 100) < 6) return say(t, "You haven't the strength for that right now.");
  if (me.needs) me.needs.energy = (me.needs.energy ?? 100) - 6;
  const out = new Out(), done: string[] = [];
  for (const id of got) {
    // Somebody to hold the torch helps. A bad go costs time, not the part.
    const ok = s.rng.die(20) + mod(me.stats?.wits ?? 10) + skillBonus(s, me, "mechanics") + 2 * s.groupmatesHere(me).length >= 9;
    practice(s, me, "mechanics", t.now, out, ok);
    if (!ok) { out.to(me.id, `You get ${partNames([id])} on, take it off, and look at it. It goes the other way round.`); break; }
    s.consume(me.id, id, 1);
    r.attrs!.missing = missing(r).filter((x) => x !== id);
    done.push(id);
  }
  s.touch(r);
  if (!done.length) return out;
  const left = missing(r);
  out.to(me.id, `You fit ${partNames(done)}. ${left.length ? `It still wants ${partNames(left)}.` : afloat(r) ? "It's dry inside, and it stays that way." : tankOf(s, r) > 0 ? "It catches on the third try, and then it runs." : "That ought to do it. All it wants now is something in the tank."}`)
    .room(`${me.name} works on ${the(r)}${left.length ? "" : ", and gets it going"}.`, me.id);
  return log(t, out, `worked on ${r.name}`, r);
}

/** An ordinary wreck by the road, looked at by somebody who means it. */
function salvage(t: Try, q: string): Entity | Out | undefined {
  const { s, me } = t, sc = affordanceTools.bestScenery(s, me, q.replace(/^(?:the|a|an|that|this)\s+/, ""));
  if (!sc || !affordanceTools.kinds(sc, q).includes("vehicle") || sc.actions?.length || sc.entrance || !s.area.outdoor) return undefined;
  const no = busy(t);
  if (no) return no;
  const key = `wreck:${sceneKey(sc)}`, was = s.interactionClock[key];
  if (was !== undefined && t.now - was < TRANSPORT.wreckDays * DAY_MS) return say(t, "You've had the one that was worth having.");
  const h = affordanceTools.hash(`${s.area.id}:${key}`);
  if (h % TRANSPORT.wrecks) return say(t, ["The block's cracked right through. That one's a planter now.", "Somebody has had the engine out of it already.", "It's rusted to its own wheels, and the wheels to the road."][h % 3]!);
  s.interactionClock[key] = t.now;
  const text = `${sc.name} ${sc.keywords.join(" ")}`;
  const kind: Rideable = /\bvan|bus\b/.test(text) ? "van" : /\btruck|pickup|semi/.test(text) ? "pickup" : "car";
  const r = spawnRide(s, { ride: kind, needs: RIDES[kind].parts.filter((_, i) => i !== h % 7 % 4) }, t.now, 0);
  mark(s, r, me, t.now);
  practice(s, me, "mechanics", t.now, new Out());
  return log(t, new Out().to(me.id, `Under the hood it isn't as bad as it ought to be. You drag ${r.name} out of the rest of it. It wants ${partNames(missing(r))}, and then it might go.`).room(`${me.name} drags ${r.name} clear of the wreckage.`, me.id), `pulled ${r.name} out of a wreck`, r);
}

/** For parts. There's no putting it back. */
function strip(t: Try): Out | undefined {
  const { s, me } = t, m = /^(?:strip|scrap|dismantle|break up|break down|chop up|chop|cannibalize)\s+(.+?)(?:\s+(?:for|into) (?:parts|scrap|wood))?$/.exec(t.l);
  const r = m && pick(t, m[1], ridesHere(s).filter((e) => !isHorse(e)));
  if (!r) return undefined;
  const no = busy(t) ?? refuse(t, r);
  if (no) return no;
  if (ridersOf(s, r).some((p) => p !== me)) return say(t, "Not with people in it.");
  if (s.area.safe) return say(t, "People look after this place. You'd have to explain yourself to all of them.");
  if (r.container?.closed || r.attrs?.stash) return say(t, "Somebody has things locked in it.");
  if (!toolsFor(s, me, "pry").length && !toolsFor(s, me, "hammer").length) return say(t, "You'd want something to pry with, or something to hit it with.");
  if ((me.needs?.energy ?? 100) < 15) return say(t, "You haven't the strength for that right now.");
  if (me.needs) me.needs.energy = (me.needs.energy ?? 100) - 15;
  const k = kindOfRide(r), out = new Out(), wood = r.attrs!.ride === "rowboat";
  const got = k.parts.filter((x) => RIDE_PARTS[x] || x === "pdx_spark_plugs").filter((x) => !missing(r).includes(x) && s.rng.next() < 0.6);
  if (r.attrs!.driver === me.id || me.attrs?.riding === r.id) dismount(s, me, t.now);
  wreck(s, r, t.now, [...got, ...(wood ? ["plank", "plank", "plank"] : k.on === "water" ? ["scrap", "scrap"] : ["scrap", "scrap", "scrap", "wire"])]);
  practice(s, me, "mechanics", t.now, out);
  return log(t, out.to(me.id, `It takes a good while, and by the end ${the(r)} is a pile of things that used to be ${the(r)}.`).room(`${me.name} breaks up ${the(r)}.`, me.id), `broke up ${r.name}`);
}

/** Gone, and what was in it is lying about. */
function wreck(s: AreaState, r: Entity, now: number, leaves: string[]): void {
  for (const e of s.contents(r.id)) { e.loc = { area: s.area.id }; e.updatedAt = now; s.touch(e); }
  for (const p of s.here()) if (p.attrs?.riding === r.id) { delete p.attrs.riding; s.touch(p); }
  s.remove(r.id);
  for (const id of new Set(leaves)) {
    const n = leaves.filter((x) => x === id).length, first = s.spawn(id, { area: s.area.id }, now);
    if (first.item?.qty !== undefined) first.item.qty = n;
    else for (let i = 1; i < n; i++) s.spawn(id, { area: s.area.id }, now);
  }
}

function buy(t: Try): Out | undefined {
  const { s, me } = t, m = /^(?:buy|pay for|purchase)\s+(.+)$/.exec(t.l);
  const r = m && pick(t, m[1], ridesHere(s).filter((e) => e.attrs?.price));
  if (!r) return undefined;
  const no = busy(t);
  if (no) return no;
  const price = Number(r.attrs!.price);
  if (!s.consume(me.id, "dollars", price)) return say(t, `It's $${price}. You haven't got it.`);
  delete r.attrs!.price;
  mark(s, r, me, t.now);
  noteLeft(s, me, r, t.now);
  return log(t, new Out().to(me.id, `You count out $${price}, and somebody rubs out the chalk. ${capitalize(the(r))} is yours, for as long as you keep an eye on it.`).room(`${me.name} buys ${r.name}.`, me.id), `bought ${r.name}`, r);
}

function christen(t: Try): Out | undefined {
  const m = /^(?:name|call|christen|rename)\s+(?:(?:the|my|this|that)\s+)?(\S+)\s+(.+)$/i.exec(t.line);
  const r = m && pick(t, m[1]!.toLowerCase());
  if (!r) return undefined;
  const last = r.attrs?.last as { id: string } | undefined;
  if (last?.id !== t.me.id) return say(t, "It isn't yours to name.");
  const name = cleanText(m![2]!, 40).replace(/[^\p{L}\p{N}' -]/gu, "").trim().slice(0, 24);
  if (!name) return say(t, "It'll need more of a name than that.");
  r.attrs!.was ??= r.name;
  r.attrs!.named = true;
  r.name = capitalize(name);
  r.keywords = [...new Set([...kindOfRide(r).words, ...name.toLowerCase().split(/\s+/)])];
  t.s.touch(r);
  noteLeft(t.s, t.me, r, t.now);
  return new Out().to(t.me.id, `${r.name} it is.`).room(`${t.me.name} names ${r.attrs!.was as string} ${r.name}.`, t.me.id);
}

function honk(t: Try): Out | undefined {
  const r = rideOf(t.s, t.me);
  if (!r || !/^(?:honk|beep|toot|sound)(?:\s+(?:the\s+)?horn)?$/.test(t.l) || kindOfRide(r).on === "water" || isHorse(r)) return undefined;
  const out = new Out().to(t.me.id, "It has a much bigger voice than you expected.").room(`${t.me.name} leans on ${the(r)}'s horn.`, t.me.id);
  const areas = [...new Set(t.s.area.exits.map((x) => x.to))];
  if (areas.length && t.now - (t.s.interactionClock.din ?? 0) >= HOUR / 60) { t.s.interactionClock.din = t.now; out.host.push({ type: "noise", kind: "horn", from: t.s.area.id, areas }); }
  return out;
}

/** "where's my truck": where you left it. Somebody may have had other ideas since. */
function whereabouts(t: Try): Out | undefined {
  const m = /^(?:where(?:'s| is| are| did i (?:leave|park|put))|find|locate)\s+my\s+(.+)$/.exec(t.l);
  const mine = m && ((t.me.attrs?.rides as { id: string; name: string; ride: Rideable; area: string; at: number }[] | undefined) ?? []);
  if (!mine) return undefined;
  const q = m![1]!;
  const hits = mine.filter((x) => /^(?:rides?|vehicles?|wheels)$/.test(q) || x.name.toLowerCase().replace(/^the /, "") === q || RIDES[x.ride]?.words.includes(q));
  if (!hits.length) return undefined;
  return say(t, hits.map((x) => {
    if (x.area === t.s.area.id) return t.s.get(x.id)?.loc.area === x.area ? `${capitalize(x.name)} is right here.` : `You left ${x.name} here. It isn't here now.`;
    const place = lookupArea(x.area)?.name ?? "somewhere";
    return `You left ${x.name} at ${mk("item", place)}, ${agoText(t.now - x.at)}.`;
  }).join("\n"));
}

// ---------- Coming and going without anyone's help ----------

export function spawnRide(s: AreaState, spot: RideSpot, now: number, tank?: number): Entity {
  const k = RIDES[spot.ride], h = affordanceTools.hash(`${s.area.id}:${spot.ride}:${now}`), look = k.looks[h % k.looks.length]!;
  const r = s.spawn(rideTemplate(spot.ride), { area: s.area.id }, now, { name: look[0], desc: look[1] });
  Object.assign((r.attrs ??= {}), {
    tank: tank ?? (k.power === "stamina" ? 100 : k.power === "fuel" ? (spot.price ? 60 : h % 45) : 0), tankAt: now, since: now,
    ...(spot.price ? { price: spot.price } : {}), ...(spot.needs?.length ? { missing: [...spot.needs] } : {}),
  });
  return r;
}

/** What might turn up in a room like this, if anything might. */
function suits(s: AreaState): { ride: Rideable[]; chance: number } | undefined {
  const a = s.area, up = TRANSPORT.turnUp;
  if (!a.outdoor || a.safe) return undefined;
  const can = (ride: Rideable) => a.exits.some((x) => passable(ride, a, x, lookupArea(x.to)));
  if (a.water?.length) return { ride: ["canoe", "canoe", "rowboat", "rowboat", "skiff"], chance: up.water };
  const wild = environmentOf(a).buildingDensity < 0.1 && !!a.tags?.includes("wild");
  if (wild && can("horse")) return { ride: ["horse"], chance: up.open };
  if (can("car")) return { ride: ["car", "car", "motorbike", "pickup", "van"], chance: up.road };
  return undefined;
}

/** Called whenever the room moves on. Nothing appears or goes while anybody's watching. */
export function advanceRides(s: AreaState, now: number, out: Out): void {
  const fire = s.fire;
  if (fire && fire.level >= 2 && now - fire.at > HOUR / 2) {
    for (const r of ridesHere(s)) if (!isHorse(r)) {
      out.room(mk("warn", `${capitalize(the(r))} catches, and goes up with a thump you feel in your teeth.`));
      wreck(s, r, now, ["scrap", "scrap"]);
    }
  }
  if (fire || s.onlinePlayers().length && s.interactionClock["rides"] !== undefined) return;
  const first = s.interactionClock["rides"] === undefined, day = Math.floor(now / DAY_MS);
  if (!first && s.interactionClock["rides"] === day) return; // once a day will do
  s.interactionClock["rides"] = day;
  const here = ridesHere(s);
  for (const r of here) {
    const at = Number((r.attrs!.last as { at: number } | undefined)?.at ?? r.attrs!.since ?? now);
    if (!String(r.attrs!.seed).startsWith(`${s.area.id}:`) && now - at > TRANSPORT.forgottenDays * DAY_MS && !s.contents(r.id).length && !s.here().some((p) => p.attrs?.riding === r.id)) s.remove(r.id);
  }
  (s.area.rides ?? []).forEach((spot, i) => {
    const key = `ride:${i}`, seed = `${s.area.id}:${i}`, seen = s.interactionClock[key];
    if (here.some((r) => r.attrs!.seed === seed)) { s.interactionClock[key] = now; return; }
    if (seen !== undefined && now - seen < TRANSPORT.refillDays * DAY_MS) return;
    spawnRide(s, spot, now).attrs!.seed = seed;
    s.interactionClock[key] = now;
  });
  const period = Math.floor(now / (TRANSPORT.turnUpDays * DAY_MS));
  if (s.interactionClock["ride:up"] === period) return;
  s.interactionClock["ride:up"] = period;
  const fit = ridesHere(s).length ? undefined : suits(s);
  if (!fit) return;
  const h = affordanceTools.hash(`${s.area.id}:ride:${period}`);
  if ((h % 10_000) / 10_000 >= fit.chance) return;
  const ride = fit.ride[Math.floor(h / 10_000) % fit.ride.length]!, parts = RIDES[ride].parts;
  // Found things have usually been left for a reason.
  const needs = RIDES[ride].on === "water" ? (h % 3 ? [] : ["duct_tape"]) : parts.filter((_, i) => (h >> (i + 3)) % 2 === 0).slice(0, 3);
  spawnRide(s, { ride, needs: needs.length || !parts.length || RIDES[ride].on === "water" ? needs : [parts[h % parts.length]!] }, now);
}

/** A way for the exits list: how long by what they're on. */
export const rideHours = (s: AreaState, me: Entity, x: Exit): { hours: number; noun: string } | undefined => {
  const r = rideOf(s, me);
  return r && x.overland && goesThere(s, r, x) ? { hours: x.overland.hours * pace(s, r).hours, noun: kindOfRide(r).noun } : undefined;
};
