import { dayCycle } from "./daylight";
import { glazingOf, lightNow } from "./light";
import { asItReads } from "./scenes";
import { placeOf, underground } from "./shelter";
import { isAwake, type AreaState, type Out } from "./state";
import { prosePick } from "./surfaces";
import { onJourney } from "./trips";

/** A shared storm flash, not a separate random event rolled for every person or command. */
export function advanceLightning(s: AreaState, now: number, out: Out): void {
  const clock = s.interactionClock;
  if (s.weather?.condition !== "storm") {
    delete clock["weather:flashUntil"];
    delete clock["weather:nextFlash"];
    return;
  }
  const next = clock["weather:nextFlash"];
  if (next !== undefined && now < next) return;
  clock["weather:nextFlash"] = now + prosePick(`${s.area.id}:${now}:lightning`, [90, 120, 180, 240]) * 1000 * s.config.time.scale;
  // First encounter with this storm schedules it; a long absence never replays missed flashes.
  if (next === undefined) return;
  const dark = lightNow(s, now).level === "dark";
  clock["weather:flashUntil"] = now + 3000 * s.config.time.scale;
  const glazing = glazingOf(s.area);
  for (const p of s.onlinePlayers()) {
    if (!isAwake(p, now) || onJourney(s, p) || underground(s.area)) continue;
    const spot = placeOf(s, p);
    if (spot.spot && spot.cover === "inside" || glazing === "none") {
      out.to(p.id, "Thunder rumbles beyond your shelter.");
    } else if (dark && dayCycle(now).dark) {
      const glimpse = asItReads(s, now).split(/(?<=[.!?])\s+/)[0];
      out.to(p.id, `Lightning briefly lights up the surroundings. ${glimpse ?? ""} A roll of thunder follows.`);
    } else {
      out.to(p.id, prosePick(`${s.area.id}:${now}:thunder`, [
        "Lightning flickers beyond the clouds, followed by a low roll of thunder.",
        "A white flash cuts through the storm. Thunder follows a moment later.",
        "Thunder rolls overhead as lightning flickers through the grey.",
      ]));
    }
  }
}
