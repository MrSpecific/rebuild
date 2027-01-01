// Missions: jobs in steps, with more than one way to end them. How to write one: docs/MISSIONS.md.

import type { AreaDef } from "../../engine/types";
import { EAST_MISSIONS } from "./east";
import { ERRAND_MISSIONS } from "./errands";
import { register, withMissions as place, type Mission } from "./kit";
import { PLATEAU_MISSIONS } from "./plateau";
import { RIVER_MISSIONS } from "./rivers";
import { SHORE_MISSIONS } from "./shores";

export const MISSIONS: Mission[] = [...PLATEAU_MISSIONS, ...RIVER_MISSIONS, ...ERRAND_MISSIONS, ...EAST_MISSIONS, ...SHORE_MISSIONS];

/** After everybody they mention is in the catalogs. */
export const registerMissions = () => register(MISSIONS);
/** After everybody has been put in their rooms. */
export const withMissions = (areas: Map<string, AreaDef>) => place(MISSIONS, areas);
