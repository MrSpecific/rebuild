import { isAlive, isAwake } from "./state";
import { hasStatus } from "./statuses";
import type { Entity } from "./types";

/** Undefined keeps normal shortcuts; an array replaces them, including an empty one. */
export function recoveryActions(me: Entity, now: number): { label: string; cmd: string }[] | undefined {
  if (!isAlive(me)) return [];
  if (!isAwake(me, now)) return [{ label: "Wait to recover", cmd: "wait" }];
  if (me.conditions?.bound) return [];
  if (me.conditions?.resting === "sleep") return [{ label: "Wake up", cmd: "wake" }];
  if (me.conditions?.resting || hasStatus(me, "knocked_down", now)) return [{ label: "Get up", cmd: "stand" }];
  return undefined;
}
