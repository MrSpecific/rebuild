/** Everyday errands. Weights keep water and firewood common without crowding out other needs. */
export interface NpcNeed {
  template: string;
  weight: number;
  why: readonly [string, ...string[]];
}

export const NPC_NEEDS: readonly NpcNeed[] = [
  { template: "firewood", weight: 12, why: ["I'm nearly out of dry wood for the fire.", "I'd like enough wood to keep the stove going tonight.", "The wood I brought in is still wet. A dry armful would help."] },
  { template: "water_bottle", weight: 12, why: ["I'm running low on drinking water.", "I'd like some clean water to take with me tomorrow.", "I used the last of my filtered water for cooking."] },
  { template: "rag", weight: 2, why: ["I need some cloth to clean my tools.", "I've used up the cloth I keep for wiping things down."] },
  { template: "rope", weight: 2, why: ["I need to tie down a load before I can move it.", "The rope on my shelter is fraying. I'd rather replace it before it gives way."] },
  { template: "duct_tape", weight: 2, why: ["My pack has a split seam. Tape would hold it until I can sew it.", "There's a crack in my bucket that needs patching."] },
  { template: "matches", weight: 2, why: ["I'm down to my last few matches.", "My matches got wet. I need a dry box before tonight."] },
  { template: "bandage", weight: 2, why: ["I used my last clean dressing and want to replace it.", "I'd like a spare bandage to keep in my pack."] },

  // Food, ingredients and a few small comforts.
  { template: "canned_food", weight: 1, why: ["I'd like to put a meal aside for a day when I can't get out.", "I'm trying to keep a little food in reserve."] },
  { template: "grain", weight: 1, why: ["I'm short of grain for tomorrow's porridge.", "A little grain would help stretch what I have for meals."] },
  { template: "dried_apples", weight: 1, why: ["I'd like some fruit that will keep in my pack.", "I've been eating the same meals all week. Dried apples would make a welcome change."] },
  { template: "ground_coffee", weight: 1, why: ["I've run out of coffee. I miss having a cup in the morning.", "I'd like some coffee to share when a friend comes by."] },
  { template: "black_tea", weight: 1, why: ["I'm out of tea, and I could use a quiet cup at the end of the day.", "I'd like to keep some tea on hand for visitors."] },
  { template: "herbal_tea", weight: 1, why: ["I'd like something warm to drink in the evening without keeping myself awake.", "I used the last of my mint tea yesterday."] },
  { template: "honey", weight: 1, why: ["A little honey would improve the porridge I've been making.", "I'd like something to sweeten my tea."] },
  { template: "book", weight: 1, why: ["I've read the same book several times. I'd like something different.", "I'd like something to read while I'm waiting out the weather."] },

  // Repairs and shelter.
  { template: "nails", weight: 1, why: ["There's a loose board I need to fasten down.", "I'm putting a shelf back together and have run out of nails."] },
  { template: "wire", weight: 1, why: ["I'm repairing a loose electrical connection and need a little wire.", "The lead on my light has broken. I need wire to replace it."] },
  { template: "sewing_thread", weight: 1, why: ["I've got a needle, but almost no thread left.", "A seam in my coat has opened up. I want to mend it before it gets worse."] },
  { template: "fabric_patch", weight: 1, why: ["The knees of my trousers need patching.", "My bag has worn through at one corner. I need cloth strong enough to patch it."] },
  { template: "leather_strip", weight: 1, why: ["A strap on my bag has snapped. A strip of leather would let me replace it.", "I need to repair the fastening on a tool sheath."] },
  { template: "whetstone", weight: 1, why: ["My knife is getting dull, and I've nothing suitable to sharpen it with.", "I'd like to keep my cutting tools in better shape."] },
  { template: "work_gloves", weight: 1, why: ["My gloves have worn through. I'd like another pair before I handle more scrap.", "I've been clearing broken boards, and my old gloves aren't much use anymore."] },
  { template: "tarp", weight: 1, why: ["I need to keep rain off the supplies I've stacked outside.", "Water is getting into my sleeping spot. A tarp would help keep it dry."] },
  { template: "wool_blanket", weight: 1, why: ["I've been waking up cold. Another blanket would help.", "I'd like a spare blanket for anyone who needs to stay the night."] },

  // Health, water storage and lighting.
  { template: "purification_tablets", weight: 1, why: ["I'd like a way to treat water when I can't stop to boil it.", "I'm putting together supplies for a walk and have no water treatment left."] },
  { template: "ibuprofen", weight: 1, why: ["My joints have been bothering me after work, and I'm out of pain relief.", "I'd like to replace the painkillers I used from my supplies."] },
  { template: "empty_plastic_bottle", weight: 1, why: ["I need a bottle with a cap that still seals, so I can carry an extra drink.", "I'd like to save some of the tea I brew instead of drinking it all at once."] },
  { template: "radio_battery", weight: 1, why: ["My radio is almost out of power. I'd like a spare battery.", "I don't want to miss a call because I have no battery left."] },
  { template: "lamp_oil", weight: 1, why: ["I'm low on oil for the lamp.", "I'd like enough lamp oil to do a little work after dark."] },
  { template: "lamp_wick", weight: 1, why: ["The wick in my lamp is nearly gone.", "I've got fuel for the lamp, but the wick needs replacing."] },

  // Growing and gathering food.
  { template: "tomato_seeds", weight: 1, why: ["I've found a place for a small planter. I'd like to try growing tomatoes.", "I'd like to set some tomato seeds aside for planting."] },
  { template: "potato_seeds", weight: 1, why: ["I have a patch ready for potatoes, but nothing suitable to plant.", "I'd like to grow a little food of my own, starting with potatoes."] },
  { template: "fishing_line", weight: 1, why: ["My fishing line snapped, and it was the last I had.", "I'd like to try fishing again. I still need a line."] },
  { template: "fish_hook", weight: 1, why: ["I lost my last hook on a snag.", "I've got line, but I need a hook before I can fish."] },
];

/** Also used when recognizing supplies brought to make good on an older promise. */
export const COMMON_NEEDS = NPC_NEEDS.map(need => need.template);
