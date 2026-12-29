/** Everyday errands. Weights keep water and firewood common without crowding out other needs. */
export interface NpcNeed {
  template: string;
  weight: number;
  why: readonly [string, ...string[]];
}

export const NPC_NEEDS: readonly NpcNeed[] = [
  { template: "firewood", weight: 12, why: ["I'd like enough dry wood for a fire tonight.", "A dry armful would make it easier to get a cooking fire going."] },
  { template: "water_bottle", weight: 12, why: ["I'd like some clean water to take with me tomorrow.", "I'd feel better with a drink put aside."] },
  { template: "rag", weight: 2, why: ["I'd like some cloth for cleaning things.", "A spare rag would be useful for wiping things down."] },
  { template: "rope", weight: 2, why: ["I'd like some rope for tying down loads.", "I'd rather have a length of rope before I need it."] },
  { template: "duct_tape", weight: 2, why: ["I'd like some tape for small repairs.", "Tape can hold a patch until there's time to mend it properly."] },
  { template: "matches", weight: 2, why: ["I'd like a dry box of matches for starting fires.", "I'd feel better with matches put aside for an emergency."] },
  { template: "bandage", weight: 2, why: ["I'd like a clean dressing to keep in reserve.", "A spare bandage would be useful."] },

  // Food, ingredients and a few small comforts.
  { template: "canned_food", weight: 1, why: ["I'd like to put a meal aside for a day when I can't get out.", "I'm trying to keep a little food in reserve."] },
  { template: "grain", weight: 1, why: ["I'd like some grain for porridge.", "Grain keeps well. I'd like to put some aside for meals."] },
  { template: "dried_apples", weight: 1, why: ["I'd like some fruit that will keep.", "Dried apples would be a welcome treat."] },
  { template: "ground_coffee", weight: 1, why: ["I'd like a cup of coffee in the morning.", "I'd like some coffee to share when a friend comes by."] },
  { template: "black_tea", weight: 1, why: ["I could use a quiet cup of tea at the end of the day.", "I'd like to keep some tea on hand for visitors."] },
  { template: "herbal_tea", weight: 1, why: ["I'd like something warm to drink without keeping myself awake.", "Mint tea would be nice, if you come across any."] },
  { template: "honey", weight: 1, why: ["I'd like some honey for sweetening porridge.", "A little honey makes a plain cup of tea more inviting."] },
  { template: "book", weight: 1, why: ["I'd like something to read when things are quiet.", "A book would help pass the time while waiting out bad weather."] },

  // Repairs and shelter.
  { template: "nails", weight: 1, why: ["I'd like some nails for small repairs.", "Nails are useful to put aside. There will always be something to fix."] },
  { template: "wire", weight: 1, why: ["I'd like a little wire for repairs.", "I'd like some spare wire for electrical work."] },
  { template: "sewing_thread", weight: 1, why: ["I'd like some thread for mending clothes.", "Thread would be handy when a seam gives out."] },
  { template: "fabric_patch", weight: 1, why: ["I'd like some strong cloth for patches.", "A little fabric would be useful for mending worn clothing."] },
  { template: "leather_strip", weight: 1, why: ["I'd like some leather for replacing straps.", "A strip of leather is handy for repairing fastenings."] },
  { template: "whetstone", weight: 1, why: ["I'd like a stone for sharpening cutting tools.", "A whetstone would be useful for keeping an edge in good shape."] },
  { template: "work_gloves", weight: 1, why: ["I'd like gloves for handling scrap safely.", "A pair of work gloves would help with rough jobs."] },
  { template: "tarp", weight: 1, why: ["I'd like a tarp to keep supplies dry.", "I'd feel better having a tarp if I need to shelter outside."] },
  { template: "wool_blanket", weight: 1, why: ["I'd like a warm blanket for cold nights.", "A spare blanket would be useful if someone needs to stay over."] },

  // Health, water storage and lighting.
  { template: "purification_tablets", weight: 1, why: ["I'd like a way to treat water when I can't stop to boil it.", "I'd like some water treatment to take on walks."] },
  { template: "ibuprofen", weight: 1, why: ["I'd like to keep some pain relief on hand.", "Painkillers would be useful to have in reserve."] },
  { template: "empty_plastic_bottle", weight: 1, why: ["I'd like a bottle that seals, so I can carry an extra drink.", "A bottle would let me put a drink aside for later."] },
  { template: "radio_battery", weight: 1, why: ["I'd like a spare radio battery.", "A battery would be useful if I need to get a radio working."] },
  { template: "lamp_oil", weight: 1, why: ["I'd like some lamp oil for lighting after dark.", "I'd like to put aside fuel for an oil lamp."] },
  { template: "lamp_wick", weight: 1, why: ["I'd like a wick for repairing oil lamps.", "A spare wick is small enough to keep for when it's needed."] },

  // Growing and gathering food.
  { template: "tomato_seeds", weight: 1, why: ["I'd like to try growing tomatoes.", "I'd like to set some tomato seeds aside for planting."] },
  { template: "potato_seeds", weight: 1, why: ["I'd like something suitable for planting potatoes.", "I'd like to grow a little food of my own, starting with potatoes."] },
  { template: "fishing_line", weight: 1, why: ["I'd like some line so I can try fishing.", "I'd like to put together fishing gear, starting with the line."] },
  { template: "fish_hook", weight: 1, why: ["I'd like a hook for fishing.", "A fishing hook would be useful if I get a chance to fish."] },
];

/** Also used when recognizing supplies brought to make good on an older promise. */
export const COMMON_NEEDS = NPC_NEEDS.map(need => need.template);
