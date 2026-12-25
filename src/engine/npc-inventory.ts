import type { Rng } from "./rng";

/** One pocket or bundle: at most one choice, rolled once when its owner spawns. */
export interface InventoryRoll {
  chance?: number;
  items: readonly { template: string; weight?: number; qty?: readonly [number, number] }[];
}

export function rollInventory(slots: readonly InventoryRoll[], rng: Rng): { template: string; qty: number }[] {
  const result: { template: string; qty: number }[] = [];
  for (const slot of slots) {
    const chance = slot.chance ?? 1;
    if (chance <= 0 || (chance < 1 && rng.next() >= chance)) continue;
    const total = slot.items.reduce((sum, item) => sum + (item.weight ?? 1), 0);
    let roll = rng.next() * total;
    for (const item of slot.items) {
      roll -= item.weight ?? 1;
      if (roll >= 0) continue;
      const [lo, hi] = item.qty ?? [1, 1];
      result.push({ template: item.template, qty: lo === hi ? lo : lo + Math.floor(rng.next() * (hi - lo + 1)) });
      break;
    }
  }
  return result;
}

const pocket = (chance: number, common: string[], uncommon: string[], rare: string[] = []): InventoryRoll => ({
  chance,
  items: [
    ...common.map(template => ({ template, weight: 6 })),
    ...uncommon.map(template => ({ template, weight: 2 })),
    ...rare.map(template => ({ template, weight: 1 })),
  ],
});

/** Modest supplies, rather than another guaranteed weapon or a pile of ammunition. */
export const ENEMY_PACKS = {
  traveler: [
    pocket(1, ["granola_bar", "trail_mix", "empty_plastic_bottle", "jerky"], ["bottled_green_tea", "peanut_granola_bar", "canned_coffee"]),
    pocket(0.45, ["fabric_patch", "bandage", "paracord"], ["wool_beanie", "belt_pouch", "sewing_kit"], ["knee_pads"]),
  ],
  salvage: [
    pocket(1, ["fasteners", "wire", "metal_plate", "scrap"], ["rubber_sheet", "duct_tape", "copper_coil"]),
    pocket(0.55, ["fabric_patch", "sewing_thread", "oil_can"], ["repair_kit", "screwdriver_set", "work_gloves"], ["elbow_pads", "knee_pads"]),
  ],
  provisions: [
    pocket(1, ["canned_food", "granola_bar", "berry_granola_bar", "trail_mix"], ["ground_coffee", "black_tea", "honey"]),
    pocket(0.7, ["water_bottle", "bottled_sweet_tea", "cola"], ["energy_drink", "chocolate_protein_drink", "bottled_peach_tea"]),
    pocket(0.25, ["sewing_thread", "fabric_patch"], ["wool_gloves", "wool_scarf"], ["satchel"]),
  ],
  medical: [
    pocket(1, ["bandage", "gauze_roll", "acetaminophen", "ibuprofen"], ["medicinal_herbs", "loratadine", "calcium_carbonate"]),
    pocket(0.4, ["bandage", "gauze_roll"], ["mending_salve", "cooling_salve"], ["clearing_draught", "recovery_tonic"]),
  ],
  brewing: [
    pocket(1, ["empty_plastic_bottle", "malt", "brewer_culture"], ["honey", "black_tea", "ground_coffee"]),
    pocket(0.6, ["lager", "water_bottle"], ["bourbon", "honey_mead", "bottled_sweet_tea"]),
  ],
  electronics: [
    pocket(1, ["wire", "battery_cells", "fasteners"], ["copper_coil", "led_module", "radio_battery"]),
    pocket(0.35, ["duct_tape", "fabric_patch"], ["led_flashlight", "frs_radio", "screwdriver_set"], ["headlamp", "weather_radio"]),
  ],
} satisfies Record<string, readonly InventoryRoll[]>;
