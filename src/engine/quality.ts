/** Persistent item grades and the shared discovery curve. No loot is rerolled on pickup. */
import { firearmBalance, weaponDamage } from "./ballistics";
import { SLOT_NAMES } from "./carry";
import type { GameConfig } from "./config";
import { levelFor } from "./progression";
import { parseDice, type Rng } from "./rng";
import { STATUSES } from "./statuses";
import { consumableEnergy } from "./nutrition";
import { wholesomeNote } from "./diet";
import type { AreaState } from "./state";
import { isGear } from "./item-names";
import type { Entity } from "./types";

export type QualityTier = NonNullable<Entity["quality"]>["tier"];
export const QUALITY = {
  common: { rank: 0, label: "Common", scale: 1, value: 1 },
  fine: { rank: 1, label: "Fine", scale: 1.1, value: 1.3 },
  superior: { rank: 2, label: "Superior", scale: 1.25, value: 1.7 },
  exceptional: { rank: 3, label: "Exceptional", scale: 1.5, value: 2.2 },
  superb: { rank: 4, label: "Superb", scale: 1.75, value: 3.2 },
  legendary: { rank: 5, label: "Legendary", scale: 2, value: 5 },
} as const;

export function qualityRank(e: Entity): number { return QUALITY[e.quality?.tier ?? "common"].rank; }
export function playerLevel(s: AreaState, e: Entity): number { return levelFor(s, e.player?.xp ?? 0); }
export function lootProgress(level: number, cfg: GameConfig["loot"]): number {
  return Math.max(0, Math.min(1, (level - 1) / Math.max(1, cfg.levelCap - 1)));
}
export function qualityChances(level: number, cfg: GameConfig["loot"]): Record<QualityTier, number> {
  const progress = lootProgress(level, cfg);
  const fine = cfg.start.fine + (cfg.end.fine - cfg.start.fine) * progress;
  const superior = cfg.start.superior + (cfg.end.superior - cfg.start.superior) * progress;
  const exceptional = cfg.start.exceptional + (cfg.end.exceptional - cfg.start.exceptional) * progress;
  const superb = cfg.start.superb + (cfg.end.superb - cfg.start.superb) * progress;
  const legendary = cfg.start.legendary + (cfg.end.legendary - cfg.start.legendary) * progress;
  return { common: 1 - fine - superior - exceptional - superb - legendary, fine, superior, exceptional, superb, legendary };
}
export function rollQuality(rng: Rng, level: number, cfg: GameConfig["loot"]): QualityTier {
  const chances = qualityChances(level, cfg);
  let roll = rng.next();
  for (const tier of ["legendary", "superb", "exceptional", "superior", "fine"] as const) {
    if (roll < chances[tier]) return tier;
    roll -= chances[tier];
  }
  return "common";
}

/** Currency, ammunition, materials and fixed scenery keep their ordinary stack semantics. */
export function canGrade(e: Entity): boolean {
  return e.kind === "item" && !e.fixed && !e.medicine && !e.food?.alcohol && e.item?.qty === undefined &&
    !!(e.weapon || e.armor || e.food || e.attrs?.heals || e.durability || e.wearable || e.lamp || e.radio?.maxPowerW);
}
export function addToDice(expr: string, extra: number): string {
  const d = parseDice(expr);
  const bonus = d.bonus + extra;
  return d.count ? `${d.count}d${d.sides}${bonus ? `${bonus > 0 ? "+" : ""}${bonus}` : ""}` : String(bonus);
}
export function averageRoll(expr: string): number {
  const d = parseDice(expr);
  return d.count * (d.sides + 1) / 2 + d.bonus;
}

/** Applies once to this instance, never its template. Component stats remain ordinary engine data. */
export function applyQuality(e: Entity, tier: QualityTier, level: number, source: NonNullable<Entity["quality"]>["source"]): void {
  if (e.quality || !canGrade(e)) return;
  e.quality = { tier, level, source };
  const grade = QUALITY[tier];
  if (!grade.rank) return;
  const adjective = tier;
  // Gear shows its grade beside its name (item-names.ts).
  if (!isGear(e)) e.name = `${tier === "exceptional" ? "an" : "a"} ${adjective} ${e.name.replace(/^(a|an|the|some) /, "")}`;
  e.keywords = [...e.keywords, adjective];
  if (e.weapon) e.weapon.damage = addToDice(e.weapon.damage, grade.rank);
  if (e.armor) e.armor.soak += grade.rank;
  if (e.food) {
    e.food.nutrition = Math.round(e.food.nutrition * grade.scale);
    if (e.food.water > 0) e.food.water = Math.round(e.food.water * grade.scale);
    if (e.food.energy) e.food.energy = Math.round(e.food.energy * grade.scale);
    if (e.food.healing) e.food.healing = Math.round(e.food.healing * grade.scale);
  }
  if (e.attrs?.heals) e.attrs.heals = addToDice(String(e.attrs.heals), grade.rank * 2);
  if (e.durability) e.durability = Math.ceil(e.durability * grade.scale);
  if (e.radio) e.radio.rangePerWattKm *= grade.scale;
  if (e.wearable) {
    e.wearable.carry = Math.ceil(e.wearable.carry * grade.scale);
    if (e.container) e.container.capacity = Math.ceil(e.container.capacity * grade.scale);
  }
  if (e.lamp) e.lamp.hours = Math.round(e.lamp.hours * grade.scale * 10) / 10;
  if (typeof e.attrs?.insulation === "number") e.attrs.insulation = Math.round(e.attrs.insulation * grade.scale * 10) / 10;
  if (e.item) e.item.value = Math.round(e.item.value * grade.value * 100) / 100;
  if (Array.isArray(e.attrs?.effects)) {
    e.attrs.effects = (e.attrs.effects as { status: string; chance?: number }[]).map((fx) => {
      const kind = STATUSES[fx.status]?.kind;
      const factor = kind === "debuff" ? 1 - grade.rank * 0.15 : kind === "buff" ? grade.scale : 1;
      return { ...fx, chance: Math.min(1, Math.max(0, (fx.chance ?? 1) * factor)) };
    });
  }
}

/**
 * One grade up, by somebody's own work: the same steps a found item of that grade would have had.
 * What it fetches goes up only by what went into it and a little for the work, or fine guns would
 * be made of scrap and sold back at a profit.
 */
export function raiseQuality(e: Entity, level: number, parts = 0): void {
  if (!canGrade(e)) return;
  const tiers = Object.keys(QUALITY) as QualityTier[];
  const from = e.quality?.tier ?? "common", to = tiers[QUALITY[from].rank + 1];
  if (!to) return;
  const value = Math.round(((e.item?.value ?? 0) * 1.1 + parts) * 100) / 100;
  if (from === "common") {
    delete e.quality;
    applyQuality(e, to, level, "crafting");
    if (e.item) e.item.value = value;
    return;
  }
  const by = QUALITY[to].scale / QUALITY[from].scale;
  e.quality = { tier: to, level, source: "crafting" };
  e.name = e.name.replace(new RegExp(`^(?:an?|the|some) (?:pair of )?${from} `, "i"), (m) => m.replace(from, to).replace(/^an? /i, to === "exceptional" ? "an " : "a "));
  e.keywords = e.keywords.map((k) => (k === from ? to : k));
  if (e.weapon) e.weapon.damage = addToDice(e.weapon.damage, 1);
  if (e.armor) e.armor.soak += 1;
  if (e.durability) e.durability = Math.ceil(e.durability * by);
  if (e.radio) e.radio.rangePerWattKm *= by;
  if (e.wearable) {
    e.wearable.carry = Math.ceil(e.wearable.carry * by);
    if (e.container) e.container.capacity = Math.ceil(e.container.capacity * by);
  }
  if (e.lamp) e.lamp.hours = Math.round(e.lamp.hours * by * 10) / 10;
  if (typeof e.attrs?.insulation === "number") e.attrs.insulation = Math.round(e.attrs.insulation * by * 10) / 10;
  if (e.item) e.item.value = value;
}

export function gradeDiscovery(s: AreaState, e: Entity, level: number, source: "search" | "enemy"): void {
  if (!canGrade(e) || e.quality) return;
  applyQuality(e, rollQuality(s.rng, level, s.config.loot), level, source);
  s.touch(e);
}

/** Comparable dimensions, rather than a single score that equates a meal with a weapon. */
export function itemRatings(e: Entity) {
  return {
    tier: e.quality?.tier ?? "common", rank: qualityRank(e),
    damage: e.weapon ? averageRoll(weaponDamage(e.weapon)) : 0,
    protection: e.armor?.soak ?? 0,
    healing: e.attrs?.heals ? averageRoll(String(e.attrs.heals)) : e.food?.healing ?? 0,
    nutrition: e.food?.nutrition ?? 0, hydration: e.food?.water ?? 0, energy: consumableEnergy(e),
    durability: e.durability, value: e.item?.value ?? 0,
    effects: ((e.attrs?.effects ?? []) as { status: string; chance?: number }[]).map((fx) => ({
      status: fx.status, name: STATUSES[fx.status]?.name ?? fx.status,
      kind: STATUSES[fx.status]?.kind ?? "status", chance: fx.chance ?? 1,
    })),
  };
}

export function qualityDetails(e: Entity): string[] {
  const r = itemRatings(e);
  const lines = [`Quality: ${QUALITY[r.tier].label} (grade ${r.rank + 1}/${Object.keys(QUALITY).length}).`];
  if (e.wearable && e.container) {
    lines.push(`Carrying gear: worn ${SLOT_NAMES[e.wearable.slot]}; +${e.wearable.carry} carrying capacity while worn; ${e.container.capacity} weight units of storage. Empty weight: ${e.item?.weight ?? 0}.`);
    if (e.wearable.holds?.length) lines.push(`Only takes ${e.wearable.holdsLabel ?? e.wearable.holds.join(" or ")}.`);
    if (e.wearable.quick) lines.push("Quick to reach during a fight.");
  }
  if (e.weapon) lines.push(`Average base damage: ${r.damage} (before combat modifiers).`);
  const firearm = e.weapon && firearmBalance(e.weapon);
  if (firearm) lines.push(`Gunshot: bypasses ${firearm.armorPen} ordinary armor soak; ballistic protection still applies. ${Math.round(firearm.bleedChance * 100)}% bleeding chance before armor, losing ${firearm.bleedPerMinute} HP per minute until treated or clotted.`);
  if (e.attrs?.heals) lines.push(`Healing: ${e.attrs.heals} HP (average ${r.healing}).`);
  if (e.food) lines.push(`Food: restores ${r.nutrition} hunger; ${r.hydration < 0 ? `adds ${-r.hydration} thirst` : `restores ${r.hydration} thirst`}.`);
  if (r.energy) lines.push(`Energy: restores ${r.energy} per serving.`);
  const good = wholesomeNote(e);
  if (good) lines.push(good);
  if (e.food?.healing) lines.push(`Healing: restores ${e.food.healing} HP per serving.`);
  if (e.food?.caffeine) lines.push("Caffeinated: a temporary search bonus; repeated caffeine can cause jitters.");
  if (e.food?.alcohol) lines.push(`Alcohol: ${e.food.alcohol} impairment stacks per serving (maximum 3).`);
  if (e.medicine) lines.push(`Medicine: ${STATUSES[e.medicine.effect]?.note ?? e.medicine.effect}${e.medicine.sideEffect ? ` Also causes ${STATUSES[e.medicine.sideEffect]?.name ?? e.medicine.sideEffect}.` : ""}`);
  if (r.effects.length) lines.push(`Effects: ${r.effects.map((fx) => `${fx.name} (${Math.round(fx.chance * 100)}% chance, ${fx.kind})`).join(", ")}.`);
  return lines;
}
