/**
 * The big marketplaces: which stalls stand in each (stall-keepers.ts). A room here is tagged "market", so everybody
 * in it carries more than they would by the roadside (trader-stock.ts).
 *
 * New stalls go at the end of a list: a saved world remembers who's due back by their place among the room's spawns.
 */
import { TEMPLATES } from "../engine/content";
import { registerStalls } from "../engine/stall-keepers";
import type { AreaDef } from "../engine/types";

registerStalls(TEMPLATES);

export const MARKETS: Record<string, string[]> = {
  pdx_skidmore: ["mk_fishmonger", "mk_greengrocer", "mk_old_clothes", "mk_arms"],
  wa_pike_place: ["mk_fishmonger", "mk_greengrocer", "mk_dry_goods", "mk_bottles", "mk_curios"],
  fish_market: ["mk_fishmonger", "mk_hardware"],
  bh_market: ["mk_dry_goods", "mk_old_clothes"],
  or_eugene: ["mk_greengrocer", "mk_remedies", "mk_old_clothes", "mk_curios"],
  or_salem_capitol: ["mk_greengrocer", "mk_dry_goods", "mk_hardware"],
  or_astoria_waterfront: ["mk_fishmonger", "mk_hardware"],
  or_pendleton_main: ["mk_old_clothes", "mk_arms"],
  wa_walla_walla_main: ["mk_greengrocer", "mk_bottles"],
  bc_gastown: ["mk_dry_goods", "mk_hardware", "mk_lamps", "mk_remedies"],
};

/** Put the stalls up, after everybody else is in their place. Returns markets whose room has gone. */
export function withMarkets(areas: Map<string, AreaDef>): string[] {
  const lost: string[] = [];
  for (const [id, stalls] of Object.entries(MARKETS)) {
    const a = areas.get(id);
    if (!a) { lost.push(id); continue; }
    areas.set(id, { ...a, tags: [...new Set([...(a.tags ?? []), "market"])], spawns: [...(a.spawns ?? []), ...stalls.map((template) => ({ template, max: 1, respawnMinutes: 120 }))] });
  }
  return lost;
}
