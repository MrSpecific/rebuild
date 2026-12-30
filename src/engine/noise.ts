/**
 * Noise from next door. A gunshot (or a car alarm) carries: players hear which way it came from, animals bolt,
 * and some of the people who go looking for trouble go and look.
 */
import { inBattle } from "./battles";
import { disturb } from "./meditation";
import { around, t as mk } from "./markup";
import { waiting } from "./deals";
import { exitsFor, fleeThreat, moveNpc, profileOf } from "./minds";
import { moralsOf } from "./relationships";
import { AreaState, Out, isAlive, isAwake } from "./state";
import type { AreaId } from "./types";

export const NOISE = {
  /** Chance an aggressive person here heads toward a gunshot next door. */
  investigateChance: 0.35,
  /** Chance a decent person with some nerve goes to see who's calling for help. */
  helpChance: 0.35,
  /** Chance a prey animal or livestock here bolts. */
  boltChance: 0.6,
};

const ANIMALS = ["prey", "predator", "livestock"];

const HEARD = {
  gunshot: ["A gunshot cracks", "gunfire"], crash: ["Something breaks with a crash", "noise"],
  alarm: ["A car alarm starts whooping", "alarm"], horn: ["A car horn blares", "horn"],
  engine: ["An engine growls", "engine"],
  birds: ["A cloud of birds goes up", "commotion"],
  battle: ["Shouting breaks out, a lot of people at once, and then what might be shots,", "shouting"],
  cry: ["Somebody shouts for help", "shouting"],
  collapse: ["A building comes down with a long, rolling roar", "smoke"],
} as const;

export function hearGunshot(s: AreaState, from: AreaId, now: number): Out { return hearNoise(s, from, now, "gunshot"); }

export function hearNoise(s: AreaState, from: AreaId, now: number, kind: keyof typeof HEARD): Out {
  const out = new Out();
  if (kind !== "birds") disturb(s, now);
  const exit = s.area.exits.find((x) => x.to === from);
  const where = exit ? (exit.dir === "up" || exit.dir === "down" ? `${exit.dir === "up" ? "above" : "below"} you` : `to the ${exit.hidden ? exit.dir : mk("dir", exit.dir)}`) : "not far off";
  out.room(around("warn", `${HEARD[kind][0]} somewhere ${where}.`));
  for (const npc of s.here()) {
    if (!npc.npc || inBattle(npc) || npc.kind !== "npc" || !isAlive(npc) || !isAwake(npc, now) || npc.conditions?.bound || npc.npc.owner) continue;
    const role = npc.npc.role ?? "";
    if (role === "prey" || role === "livestock") {
      if (s.rng.next() < NOISE.boltChance) {
        // Away from the noise if there's another way out.
        const away = exitsFor(s, npc).filter((x) => x.to !== from);
        const pick = s.rng.pick(away);
        out.merge(pick ? moveNpc(s, npc, pick, now, "bolts") : fleeThreat(s, npc, now, now));
      }
      continue;
    }
    if (ANIMALS.includes(role) || kind === "battle" || npc.attrs?.target || npc.npc.roams === false) continue;
    const helps = kind === "cry" && moralsOf(npc) === "honorable" && role !== "trader" && profileOf(npc).roams && profileOf(npc).personality.bravery >= 0.5 && !waiting(npc, now);
    if (npc.npc.temper !== "aggressive" && !helps) continue;
    const toward = exitsFor(s, npc).find((x) => x.to === from);
    if (toward && s.rng.next() < (helps ? NOISE.helpChance : NOISE.investigateChance)) out.merge(moveNpc(s, npc, toward, now, `heads off toward the ${HEARD[kind][1]},`));
  }
  return out;
}
