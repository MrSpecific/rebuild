/** Changing gear you already have. */
import type { StatKey } from "./freecraft";
import type { AreaState, Out } from "./state";
import type { Entity } from "./types";

/**
 * The game master's way in, for a modification no built-in one covers. Every id must be
 * something the player has; what's in `uses` is spent. Returns why not, or undefined when done.
 * Anything blank or missing in `fx` is simply left as it was.
 */
export function modifyItem(_s: AreaState, _me: Entity, _fx: { item: string; name?: string; desc?: string; uses?: string[]; steps?: Partial<Record<StatKey, number>> }, _now: number, _out: Out): string | undefined {
  return "that can't be done yet";
}
