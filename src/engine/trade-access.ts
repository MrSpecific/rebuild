import { shuns } from "./factions";
import { hiding } from "./bystanders";
import { profileOf } from "./minds";
import { heldAgainst, moralsOf, opinionOf, refusingGifts } from "./relationships";
import { isAlive, isAwake } from "./state";
import type { AreaState } from "./state";
import { accepted } from "./currencies";
import { personalStock, personalFunds } from "./personal-supplies";
import { purseOf } from "./trader-tastes";
import { restockRate, stockOf } from "./economy";
import { HOUR } from "./config";
import { shelfOf } from "./trader-stock";
import type { Entity } from "./types";

export const isShopkeeper = (npc: Entity): boolean => npc.npc?.role === "trader" && Array.isArray(npc.attrs?.sells);

/** Conversation, autocomplete and command entry share the same read-only availability check. */
export function canTrade(s: AreaState, npc: Entity, player: Entity, now: number): boolean {
  if (!willTrade(npc, player, now)) return false;
  if (isShopkeeper(npc)) {
    const hours = Math.max(0, now - Number(npc.attrs!.stockAt ?? now)) / HOUR;
    return purseOf(s, npc, now) > 0 || (npc.attrs!.sells as string[]).some(id => {
      const had = stockOf(s, npc, id), { usual } = shelfOf(s, npc, id, now);
      return had >= 1 || Math.min(usual, had + hours * restockRate(s, usual)) >= 1;
    });
  }
  return personalStock(s, npc, player, now).length > 0 || accepted(s, npc).some(([id]) => personalFunds(s, npc, player, id, now) > 0);
}

/** A stable inclination, not a new dice roll every time the conversation opens. */
export function willTrade(npc: Entity, player: Entity, now: number): boolean {
  if (!npc.npc || !isAlive(npc) || !isAwake(npc, now) || npc.conditions?.bound || hiding(npc)
    || refusingGifts(npc, player, now) || heldAgainst(npc, player, now) !== undefined || shuns(npc, player, now)) return false;
  if (isShopkeeper(npc)) return true;
  if (npc.attrs?.personalTrade === false || npc.attrs?.target || moralsOf(npc) === "feral"
    || !["survivor", "guard", "raider", "trader"].includes(npc.npc.role ?? "")) return false;
  const opinion = opinionOf(npc, player, now);
  if (opinion <= -15 || npc.npc.temper === "aggressive" && opinion < 20) return false;
  if (npc.attrs?.personalTrade === true) return true;
  let seed = 2166136261;
  for (const ch of `${npc.id}:${player.id}:trade`) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  const sociability = profileOf(npc).personality.sociability;
  const chance = Math.min(95, Math.max(10, 50 + sociability * 20 + opinion * 1.5));
  return (seed >>> 0) % 100 < chance;
}
