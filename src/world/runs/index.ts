// Everything there is to carry for people, and the things themselves. The rules are in engine/runs.ts.

import { TEMPLATES } from "../../engine/content";
import { QUESTS } from "../../engine/quests";
import { CONTRABAND_RUNS, CONTRABAND_TEMPLATES } from "./contraband";
import { HAUL_RUNS, HAUL_TEMPLATES } from "./hauls";
import { POST_RUNS, POST_TEMPLATES } from "./post";
import { SUPPLY_RUNS, SUPPLY_TEMPLATES } from "./supplies";

export const RUN_QUESTS = { ...SUPPLY_RUNS, ...CONTRABAND_RUNS, ...HAUL_RUNS, ...POST_RUNS };
export const RUN_TEMPLATES = { ...SUPPLY_TEMPLATES, ...CONTRABAND_TEMPLATES, ...HAUL_TEMPLATES, ...POST_TEMPLATES };

export function registerRuns(): void {
  for (const [id, t] of Object.entries(RUN_TEMPLATES)) TEMPLATES[id] ??= t;
  for (const [id, q] of Object.entries(RUN_QUESTS)) QUESTS[id] ??= q;
}
