// What a job ought to pay, by its size: the road, the weight, what it asks for and who'd rather you didn't.
// Written pay can be more than this. test/pay.test.ts holds every job in the game to at least this much, and
// docs/MISSIONS.md says how to use it. Everything here is in dollars, and goods count at their shop price.

import type { QuestDef } from "./quests";

export const PAY = {
  /** For turning up: something to carry, a job near home, and a job in steps (this much more for each). */
  carry: 20,
  job: 30,
  step: 12,
  /** Each hour on the road, there and back if it's a job that ends where it started. */
  hour: 4,
  /** Each pound carried for somebody, and each pound for each hour. */
  pound: 0.5,
  poundHour: 0.03,
  /** Somebody to fight, each. */
  fight: 12,
  /** Contraband: what people take for the risk of being searched. */
  risk: 1.3,
  /** Another ending than the usual one pays at least this share of it, unless not being paid is the point. */
  other: 0.5,
  /** Practice, at the least: for any job, and for each hour on the road. */
  xp: 25,
  xpHour: 1,
} as const;

export interface JobSize {
  /** Hours on the road altogether. */
  hours: number;
  /** Carrying something for somebody, and how heavy it is. */
  weight?: number;
  /** What they ask you to bring, in dollars. */
  goods?: number;
  fights?: number;
  steps?: number;
  risky?: boolean;
}

/** The least a job of this size should come to, in dollars, to the nearest five. */
export function fairPay(x: JobSize): number {
  const base = x.weight !== undefined ? PAY.carry + x.weight * (PAY.pound + PAY.poundHour * x.hours) : PAY.job + PAY.step * (x.steps ?? 0);
  const all = (base + PAY.hour * x.hours + PAY.fight * (x.fights ?? 0)) * (x.risky ? PAY.risk : 1) + (x.goods ?? 0);
  return 5 * Math.round(all / 5);
}

export const fairXp = (hours: number): number => Math.round(PAY.xp + PAY.xpHour * hours);

/** What a reward comes to in dollars. `worth`: an item's value units (currencies.ts: a dollar is a fifth of one). */
export function payOf(r: QuestDef["rewards"], worth: (template: string) => number): number {
  return Math.round((r.usd ?? 0) + 5 * ((r.scrap ?? 0) * worth("scrap") + (r.items ?? []).reduce((n, t) => n + worth(t), 0)));
}
