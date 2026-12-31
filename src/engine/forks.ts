/**
 * Forks: junctions part-way along a long road (src/world/forks.ts). The road is still one way and one
 * journey, and carrying on is what happens if you do nothing. You can turn off at the junction as you
 * come to it, or set out only as far as it: "south to Harrisburg Turning".
 *
 * An exit lists its forks. `forkExit` is the same way out cut short at one of them, so everything that
 * reads an exit (energy, time, guards, rides, routes) needs to know nothing about forks.
 */
import type { Exit, RoadFork } from "./types";

const quarter = (h: number) => Math.max(0.25, Math.round(h * 4) / 4);

/** The way as far as a fork on it. */
export function forkExit(x: Exit, f: RoadFork): Exit {
  const { forks: _, ...road } = x;
  return { ...road, to: f.to, desc: `as far as ${f.name}`, overland: { hours: quarter((x.overland?.hours ?? 0) * f.at) }, fork: true };
}

/** These ways, and the way to every fork along them. */
export function withForks(exits: Exit[]): Exit[] {
  return exits.some((x) => x.forks?.length) ? exits.flatMap((x) => [x, ...(x.forks ?? []).map((f) => forkExit(x, f))]) : exits;
}

/** The way as far as the fork with this id, if it's on this road. */
export function viaFork(x: Exit | undefined, id: string): Exit | undefined {
  const f = x?.forks?.find((o) => o.to === id);
  return f && forkExit(x!, f);
}

/** The fork somebody means by its id, its name, or where it's signed for. */
export function findFork(x: Exit, text: string): RoadFork | undefined {
  const want = text.toLowerCase().replace(/^the\s+/, "").trim(), words = want.split(/\s+/).filter(Boolean);
  if (!words.length) return undefined;
  const all = x.forks ?? [];
  return all.find((f) => f.to === want || f.name.toLowerCase() === want)
    ?? all.find((f) => { const n = `${f.name} ${f.sign}`.toLowerCase().split(/[^a-z0-9']+/); return words.every((w) => n.includes(w)); });
}

/** What to type to take this way: "south", or "south to Harrisburg Turning". */
export const goWords = (from: { exits: Exit[] } | undefined, x: Exit): string => {
  const f = x.fork && from?.exits.find((e) => e.dir === x.dir)?.forks?.find((o) => o.to === x.to);
  return f ? `${x.dir} to ${f.name}` : x.dir;
};
