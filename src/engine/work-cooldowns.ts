import type { Entity } from "./types";

/** Real-time pacing shared by work commands and their progress display. */
export const WORK_INTERVAL_MS = { digging: 3000, building: 4000 };
export interface WorkCooldown { ms: number; total: number; why: "digging" | "building" }

export function workCooldown(e: Pick<Entity, "attrs">, realNow: number): WorkCooldown | undefined {
  let waiting: WorkCooldown | undefined;
  for (const [why, key] of [["digging", "dugAt"], ["building", "buildingWorkedAt"]] as const) {
    const at = e.attrs?.[key], total = WORK_INTERVAL_MS[why];
    if (typeof at !== "number" || !Number.isFinite(at)) continue;
    const ms = Math.max(0, at + total - realNow);
    if (ms > (waiting?.ms ?? 0)) waiting = { ms, total, why };
  }
  return waiting;
}
