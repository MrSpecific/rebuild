// Seedable RNG and tabletop dice. Tests pass a fixed seed; hosts seed from time.

export interface Rng {
  /** Float in [0, 1). */
  next(): number;
  /** Integer in [1, sides]. */
  die(sides: number): number;
  pick<T>(items: readonly T[]): T | undefined;
}

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    die: (sides) => 1 + Math.floor(next() * sides),
    pick: (items) => (items.length ? items[Math.floor(next() * items.length)] : undefined),
  };
}

/** A scripted RNG for tests: returns the given d20/die results in order, then repeats the last. */
export function scripted(rolls: number[]): Rng {
  let i = 0;
  const take = () => rolls[Math.min(i++, rolls.length - 1)] ?? 1;
  return {
    next: () => (take() - 1) / 20,
    die: (sides) => Math.max(1, Math.min(sides, take())),
    pick: (items) => items[0],
  };
}

const DICE = /^\s*(\d*)d(\d+)\s*([+-]\s*\d+)?\s*$/i;

export function parseDice(expr: string): { count: number; sides: number; bonus: number } {
  const m = DICE.exec(expr);
  if (!m) {
    const flat = Number(expr);
    if (Number.isFinite(flat)) return { count: 0, sides: 0, bonus: flat };
    throw new Error(`Bad dice expression: ${expr}`);
  }
  return {
    count: m[1] ? Number(m[1]) : 1,
    sides: Number(m[2]),
    bonus: m[3] ? Number(m[3].replace(/\s+/g, "")) : 0,
  };
}

export function roll(rng: Rng, expr: string): number {
  const { count, sides, bonus } = parseDice(expr);
  let total = bonus;
  for (let i = 0; i < count; i++) total += rng.die(sides);
  return total;
}

/** Tabletop ability modifier: 10-11 → 0, 12-13 → +1, 8-9 → -1. */
export function mod(score: number): number {
  return Math.floor((score - 10) / 2);
}
