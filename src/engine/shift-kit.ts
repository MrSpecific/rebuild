/** How a task and the ways of doing it are written down (shift-catalog.ts, shift-trades.ts). */
import type { ShiftTask, Way } from "./shifts";
import type { Skill } from "./types";

export const way = (label: string, skill: Skill, fit: Way["fit"], good: string, bad: string, tool?: string): Way =>
  ({ id: label.toLowerCase().replace(/[^a-z]+/g, "_"), label, skill, fit, good, bad, ...(tool ? { tool } : {}) });
export const task = (id: string, say: string, ways: Way[], when?: string): ShiftTask => ({ id, say, ways, ...(when ? { when } : {}) });
