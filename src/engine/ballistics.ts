/** Ammunition-specific game balance, not real-world wound or penetration estimates. */
import { parseDice } from "./rng";
import type { Weapon } from "./types";

interface FirearmBalance {
  damageBonus: number;
  /** Bypasses ordinary armor soak; dedicated ballistic resistance still applies. */
  armorPen: number;
  bleedChance: number;
  bleedPerMinute: number;
}

export const FIREARM_BALANCE: Record<string, FirearmBalance> = {
  ammo_22lr:  { damageBonus: 10, armorPen: 1, bleedChance: 0.45, bleedPerMinute: 0.5 },
  ammo_9mm:   { damageBonus: 10, armorPen: 2, bleedChance: 0.65, bleedPerMinute: 0.75 },
  ammo_45acp: { damageBonus: 12, armorPen: 2, bleedChance: 0.65, bleedPerMinute: 0.75 },
  ammo_357:   { damageBonus: 14, armorPen: 3, bleedChance: 0.7, bleedPerMinute: 0.85 },
  ammo_12g:   { damageBonus: 16, armorPen: 2, bleedChance: 0.8, bleedPerMinute: 1 },
  ammo_3030:  { damageBonus: 16, armorPen: 3, bleedChance: 0.8, bleedPerMinute: 0.9 },
  ammo_308:   { damageBonus: 20, armorPen: 4, bleedChance: 0.85, bleedPerMinute: 1 },
  ammo_556:   { damageBonus: 16, armorPen: 3, bleedChance: 0.75, bleedPerMinute: 0.9 },
  ammo_380:   { damageBonus: 9, armorPen: 1, bleedChance: 0.55, bleedPerMinute: 0.65 },
  ammo_38special: { damageBonus: 10, armorPen: 2, bleedChance: 0.6, bleedPerMinute: 0.7 },
  ammo_10mm:  { damageBonus: 13, armorPen: 2, bleedChance: 0.7, bleedPerMinute: 0.8 },
  ammo_44mag: { damageBonus: 15, armorPen: 3, bleedChance: 0.75, bleedPerMinute: 0.85 },
  ammo_20g:   { damageBonus: 13, armorPen: 2, bleedChance: 0.7, bleedPerMinute: 0.85 },
  ammo_3006:  { damageBonus: 20, armorPen: 4, bleedChance: 0.85, bleedPerMinute: 1 },
  ammo_76239: { damageBonus: 16, armorPen: 3, bleedChance: 0.75, bleedPerMinute: 0.9 },
};

export function firearmBalance(w: Weapon): FirearmBalance | undefined {
  return w.ranged && w.ammo ? FIREARM_BALANCE[w.ammo] : undefined;
}

/** Shared by combat and displays. Base dice retain grades/mods, including on saved guns. */
export function weaponDamage(w: Weapon): string {
  const gun = firearmBalance(w);
  if (!gun) return w.damage;
  const d = parseDice(w.damage);
  const bonus = d.bonus + gun.damageBonus;
  return d.count ? `${d.count}d${d.sides}${bonus ? `${bonus > 0 ? "+" : ""}${bonus}` : ""}` : String(bonus);
}
