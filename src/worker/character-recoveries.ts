import before from "./recoveries/2026-12-30-mrspecific.json";
import type { ProgressRecovery } from "../engine/character-recovery";

/** Approved recovery from a read-only Vashon snapshot taken immediately before the reset.
 * No credentials, inventory copies, combat timers, or travel state are included.
 * The entity marker travels with the player and makes this safe across every wake/deployment.
 */
export const CHARACTER_RECOVERIES: ProgressRecovery[] = [{
  id: "mrspecific-2026-12-30-travel-reset",
  resetAt: 7194749664520,
  resetHome: "wa_west_seattle_bridge",
  // JSON imports widen literal unions and tuples; this is the reviewed, persisted Entity shape.
  before: before as unknown as ProgressRecovery["before"],
}];
