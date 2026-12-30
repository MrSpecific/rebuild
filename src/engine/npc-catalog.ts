import { ENEMY_PACKS } from "./npc-inventory";
/** Distinct encounters, with equipment, principles and personal responses to danger. */
import { RANKED_ENEMIES } from "./enemy-ranks";
import { NEW_NPCS } from "./npc-expansion";
import type { Template } from "./content";
const stats = (hp: number, str: number, agi: number, end: number, wits: number) => ({ hp, maxHp: hp, str, agi, end, wits });

/** Nobody finds these standing about: they come when there's a reason (kin.ts, scores.ts). */
export const NPC_CALLERS: Record<string, Template> = {
  /** Only ever placed by scores.ts: whoever has the thing somebody wants back. */
  keepsake_holder: {
    kind: "npc", name: "a weathered drifter", keywords: ["drifter", "stranger"],
    desc: "Everything {subject} {verb:owns|own} is on {their} back or within reach of {their} hand, and {subject} {verb:watches|watch} the road as though it might bring somebody.",
    stats: stats(12, 10, 11, 11, 10),
    npc: { role: "survivor", temper: "defensive", moralCode: "pragmatic", threatResponse: "retaliate", roams: false, personality: { bravery: 0.5, aggression: 0.4, greed: 0.5, sociability: 0.4 }, attack: { damage: "1d4", verb: "swings at", styles: ["bash"] },
      talk: ['"I\'m not stopping long."', '"You can sit, if you want. I don\'t own the ground."', '"I had a house with a blue door. I think about the door more than the house."'], idle: ["looks up at every noise"] },
    inventory: ["water_bottle", "jerky"],
  },
  /** Only ever placed by kin.ts: somebody from a family the player wronged. */
  avenger: {
    kind: "npc", name: "a hard-eyed traveler", keywords: ["traveler", "stranger", "avenger"],
    desc: "Dust to the knees, and a pack with very little in it. {Subject} {verb:has|have} come a long way on foot, and {verb:doesn't|don't} look as though {subject} thought about the way back.",
    stats: stats(17, 12, 12, 13, 10),
    npc: { role: "survivor", temper: "defensive", moralCode: "honorable", threatResponse: "retaliate", roams: false, personality: { bravery: 0.9, aggression: 0.6, greed: 0.1, sociability: 0.3 }, attack: { damage: "1d5", verb: "swings at", styles: ["bash"] },
      talk: ['"I don\'t have anything else to say to you."', '"I should have stayed at home."'], idle: ["looks back along the road"] },
    wield: "hatchet", inventory: ["water_bottle", "trail_mix"],
  },
};

export const NPC_CATALOG: Record<string, Template> = {
  ...NEW_NPCS,
  ...RANKED_ENEMIES,
  highway_bandit: {
    randomInventory: ENEMY_PACKS.traveler,
    kind: "npc", name: "a highway bandit", keywords: ["bandit", "highway bandit", "robber", "highwayman"],
    desc: "A road thief in a patched jacket, watching both your pack and the nearest escape route. Easy pickings interest {object} more than a fair fight.",
    stats: stats(16, 11, 14, 10, 12),
    npc: { role: "raider", temper: "aggressive", moralCode: "pragmatic", threatResponse: "flee", personality: { bravery: 0.25, greed: 0.9 },
      talk: ['"Stop there. Leave something for us, and you can pass."', '"Keep your hands where I can see them. What have you got in the bag?"', '"You can argue, or you can get back on the road. Your choice."'], idle: ["measures the distance to the nearest exit", "rubs a thumb along a knife handle"],
      loot: ["lockpick", "cola", "trail_mix", "belt_pouch", "knife", "frs_radio", "paracord", "cargo_trousers", "wool_beanie", "caltrops", "glock_19", "ammo_9mm"] },
    wield: "knife", wear: "leather_jacket", inventory: ["dollars", "trail_mix"], attrs: { faction: "road_thieves" },
    sidearm: { chance: 0.25, guns: ["glock_19", "ruger_mark_iv", "sw_686"], rounds: [3, 8] },
  },
  rust_enforcer: {
    randomInventory: ENEMY_PACKS.salvage,
    kind: "npc", name: "a Rust Gang enforcer", keywords: ["enforcer", "rust enforcer", "rust", "gang"],
    desc: "Riot plates wired over a work coat, a heavy pipe, and the patience of someone used to collecting debts by force.",
    stats: stats(28, 16, 9, 15, 10),
    npc: { role: "raider", temper: "aggressive", moralCode: "ruthless", threatResponse: "lethal", personality: { bravery: 0.95, aggression: 0.95, sociability: 0.2 },
      talk: ['"The gang wants its share. Put it down."', '"I was told to wait here. I can wait all day."', '"No. You can explain it after you empty the bag."'], idle: ["tests a dent in their armor", "taps a pipe against one boot"],
      loot: ["riot_vest", "crowbar", "bourbon", "bandage", "military_rucksack", "gmrs_radio", "scrap_armor", "metal_plate", "mossberg_500", "ammo_12g", "gun_oil"] },
    wield: "pipe", wear: "riot_vest", inventory: ["scrap", "scrap", "ration_pack"], attrs: { faction: "rust_gang", weight: 95 },
    sidearm: { chance: 0.35, guns: ["mossberg_500", "colt_1911"], rounds: [4, 8] },
  },
  ash_zealot: {
    randomInventory: ENEMY_PACKS.brewing,
    kind: "npc", name: "an Ash Circle zealot", keywords: ["zealot", "ash zealot", "ash circle", "cultist"],
    desc: "Ash circles mark a weatherproof cloak. {Subject} {verb:calls|call} the old world a mistake and {verb:treats|treat} anyone crossing {their} claimed ground as an enemy.",
    stats: stats(20, 12, 13, 12, 10),
    npc: { role: "raider", temper: "aggressive", moralCode: "ruthless", threatResponse: "lethal", personality: { bravery: 1, greed: 0.1, sociability: 0.1 },
      talk: ['"Stay outside the marks. I won\'t ask again."', '"We cleared this ground. You don\'t get to claim it."', '"You can keep your money. Turn around."'], idle: ["renews an ash circle on the floor", "murmurs a private vow"],
      loot: ["lighter", "rag", "canned_coffee", "spear", "zippo_lighter", "lighter_fluid"] },
    wield: "spear", inventory: ["lighter", "water_bottle"], attrs: { faction: "ash_circle" },
  },
  rogue_sentry: {
    randomInventory: ENEMY_PACKS.medical,
    kind: "npc", name: "a rogue checkpoint sentry", keywords: ["sentry", "checkpoint sentry", "rogue sentry", "soldier"],
    desc: "A faded armband claims authority nobody recognizes. {Subject} {verb:enforces|enforce} {their} checkpoint with force, but {verb:refuses|refuse} to finish a helpless opponent.",
    stats: stats(22, 13, 12, 14, 13),
    npc: { role: "guard", temper: "aggressive", moralCode: "honorable", threatResponse: "retaliate", roams: false, personality: { bravery: 0.85 },
      talk: ['"Stop at the marker. Nobody said you could cross."', '"Back up. Slowly. Keep your hands in sight."', '"This road is closed. You need to find another way."'], idle: ["checks a boundary marker", "adjusts a faded checkpoint armband"],
      loot: ["bandage", "ration_pack", "flashlight", "riot_vest", "ham_handheld", "radio_battery", "ballistic_vest", "led_flashlight", "battery_cells", "gun_cleaning_kit", "sig_p226", "ruger_mini14", "ammo_9mm", "ammo_556"] },
    wield: "pipe", wear: "riot_vest", inventory: ["ration_pack", "bandage"], attrs: { faction: "checkpoint_deserters" },
    sidearm: { chance: 0.6, guns: ["sig_p226", "ruger_mini14", "beretta_92fs"], rounds: [6, 14] },
  },
  wild_boar: {
    kind: "npc", name: "a wild boar", keywords: ["boar", "wild boar", "pig", "tusks"],
    desc: "A bristling boar roots through the reeds. It watches its territory with small, angry eyes and lowers its tusks when approached.",
    stats: stats(20, 15, 10, 14, 5),
    npc: { role: "predator", temper: "aggressive", moralCode: "feral", personality: { bravery: 0.8, wanderlust: 0.1 },
      attack: { damage: "1d6", verb: "gores", styles: ["stab"] }, idle: ["rakes the ground with its tusks", "snorts and shakes its bristled mane"] },
    attrs: { yields: { raw_meat: 4, hide: 2, bone: 2 }, weight: 100 },
  },
  field_medic: {
    kind: "npc", name: "a field medic", keywords: ["medic", "field medic", "healer"],
    desc: "A white cloth marks a worn medical satchel. {Subject} {verb:keeps|keep} a stout stick for parrying, but will not use it to hurt another person.",
    stats: stats(22, 10, 15, 12, 16),
    npc: { role: "survivor", temper: "defensive", moralCode: "peaceful", threatResponse: "guard", baseOpinion: 25, roams: false,
      personality: { bravery: 0.8, sociability: 0.85, aggression: 0 },
      talk: [
        '"Hello. Do you need treatment, or did you want to talk?"',
        '"I can always use clean dressings. Keeping enough in the bag takes some doing."',
        '"I check the satchel before I put it away. It saves searching for things when someone needs help."',
        '"Some people come back just to tell me they are feeling better. I appreciate that."',
      ],
      idle: ["folds a clean dressing", "checks the clasps on a medical satchel"] },
    wield: "pipe", inventory: ["bandage", "bandage", "acetaminophen", "water_bottle"], attrs: { catalogTalk: true, services: ["treat"] },
  },
  drifter: {
    kind: "npc", name: "a wary drifter", keywords: ["drifter", "traveller", "wanderer"],
    desc: "A traveller with a carefully repaired pack. {Subject} {verb:keeps|keep} {their} distance until {subject} {verb:knows|know} whether a stranger means trouble.",
    stats: stats(14, 9, 14, 11, 12),
    npc: { role: "survivor", temper: "passive", moralCode: "pragmatic", threatResponse: "flee", personality: { bravery: 0.15, sociability: 0.55 },
      talk: ["\"Hello. I'm keeping a little distance, if you don't mind.\"", "\"I'm happy to talk for a while. It's been a quiet walk.\"", "\"I check the pack before every trip. There always seems to be another seam to mend.\""], idle: ["checks the straps of a repaired pack", "studies the roads out"] },
    inventory: ["backpack", "dried_apples"],
    attrs: { catalogTalk: true },
  },
  freelance_mercenary: {
    kind: "npc", name: "a freelance mercenary", keywords: ["mercenary", "freelance mercenary", "contractor"],
    desc: "A former escort guard between contracts. {Subject} {verb:keeps|keep} {their} word and {their} weapon close, and {verb:prefers|prefer} a bruised attacker to another corpse.",
    stats: stats(24, 14, 13, 13, 12),
    npc: { role: "guard", temper: "defensive", moralCode: "honorable", threatResponse: "retaliate", roams: true, personality: { bravery: 0.85, greed: 0.55, sociability: 0.6 },
      talk: ["\"I used to escort caravans. I'm between jobs at the moment.\"", "\"I like to know what's expected before I agree to anything. Saves arguments later.\"", "\"A quiet trip is a good trip, as far as I'm concerned.\""],
      idle: ["checks an old escort badge", "counts the exits before settling down"] },
    wield: "pipe", wear: "leather_jacket", inventory: ["bandage", "ration_pack"],
    sidearm: { chance: 0.5, guns: ["beretta_92fs", "sw_686", "winchester_94"], rounds: [5, 12] },
    attrs: { catalogTalk: true },
  },
};
