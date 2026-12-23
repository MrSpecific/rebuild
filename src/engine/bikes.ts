/**
 * Bicycles. One is an ordinary item: if you have it with you, you're on it (or pushing it).
 * Along streets it saves your legs; it won't go up stairs or through a doorway, so it's left
 * outside, where anybody can ride off on it. Tyres go flat, sooner on broken glass, and a flat
 * bike is just something heavy until someone fits a new inner tube.
 */
import { flooded } from "./ground";
import type { AreaState, Out } from "./state";
import type { Entity, Exit } from "./types";

export const BIKES = {
  /** Share of a walk's effort (and of the hours on a long road) a sound bike costs. */
  effort: 1 / 3, hours: 1 / 2,
  fleeBonus: 4, punctureChance: 0.015, glassChance: 0.2,
  /** Dollars for a sound one at a bike shop, and how long before a shop has another. */
  price: 30, restockDays: 6,
};

export function bikeOf(s: AreaState, p: Entity): Entity | undefined {
  return s.contents(p.id).find((e) => e.template === "bicycle");
}
export const isFlat = (bike: Entity) => !!bike.attrs?.flat;

/** A bike this player can actually ride right now. */
export function soundBike(s: AreaState, p: Entity): Entity | undefined {
  const b = bikeOf(s, p);
  return b && !isFlat(b) ? b : undefined;
}

export function bikeGoes(x: Exit): boolean {
  return !["in", "up", "down"].includes(x.dir) && x.kind !== "climb" && x.kind !== "door" && !(x.requires === "climb");
}

/** Rides this way: a sound bike, a way it can go, and out of doors. */
export function ridesTo(s: AreaState, p: Entity, x: Exit): boolean {
  // Nobody rides through deep snow, or a river.
  if ((s.ground?.snowCm ?? 0) >= s.config.ground.deepSnowCm || flooded(s, x)) return false;
  return s.area.outdoor && bikeGoes(x) && !!soundBike(s, p);
}

export function setFlat(s: AreaState, bike: Entity, flat: boolean): void {
  if (flat) (bike.attrs ??= {}).flat = true;
  else delete bike.attrs?.flat;
  bike.name = flat ? "a bicycle with a flat tyre" : "a bicycle";
  s.touch(bike);
}

/** After a step is settled, before the player leaves: the bike stays behind, or takes its chances. */
export function bikeStep(s: AreaState, p: Entity, x: Exit, now: number, out: Out): void {
  const bike = bikeOf(s, p);
  if (!bike) return;
  if (!bikeGoes(x)) {
    s.unequipIfNeeded(p.id, bike.id);
    bike.loc = { area: s.area.id };
    bike.updatedAt = now;
    s.touch(bike);
    out.to(p.id, "You leave the bike behind, leaning by the way in.");
    return;
  }
  if (isFlat(bike) || !s.area.outdoor) return;
  const glass = Object.entries(s.traces).some(([k, t]) => k.endsWith(":smashed") && t.until > now);
  if (s.rng.next() >= (glass ? BIKES.glassChance : BIKES.punctureChance)) return;
  setFlat(s, bike, true);
  out.to(p.id, glass ? "Glass crunches under your tyres. Then a hiss." : "Something in the road. A hiss, and the back wheel goes soft.");
}
