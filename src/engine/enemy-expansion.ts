import { DEFAULT_CONFIG } from "./config";
import type { Template } from "./content";
import type { EncounterHabitat } from "./npc-expansion";
import { ENEMY_PACKS } from "./npc-inventory";
import type { Skill } from "./types";

const stats = (hp: number, str: number, agi: number, end: number, wits: number) => ({ hp, maxHp: hp, str, agi, end, wits });
const skills = (levels: Partial<Record<Skill, number>>): Template["skills"] => Object.fromEntries(
  Object.entries(levels).map(([skill, level]) => [skill, { xp: DEFAULT_CONFIG.progression.skillXpStep * level * (level + 1) / 2 }]),
);

export const ENEMY_NPCS: Record<string, Template> = {
  warehouse_stripper: {
    kind: "npc", name: "a warehouse stripper", keywords: ["warehouse stripper", "stripper", "scrap thief"],
    desc: "Metal shavings cling to a torn work coat. They drag a sack of fittings behind them, keeping a heavy hammer free in the other hand.",
    stats: stats(25, 16, 9, 15, 11), skills: skills({ melee: 4, crafting: 5, athletics: 2 }),
    npc: { role: "raider", temper: "aggressive", moralCode: "ruthless", threatResponse: "lethal", roams: false,
      personality: { bravery: 0.8, aggression: 0.8, greed: 0.75, sociability: 0.2 },
      talk: ['"Put the bag down. I want to see what you took."', '"I spent all morning getting that door open. You don\'t get to walk in and help yourself."', '"My crew gets first pick. Go find another building."'],
      idle: ["knocks a bent nail out of a board", "tightens the cord around a sack of fittings", "sets a boot against a shelf and pulls it loose"],
      loot: ["fasteners", "metal_plate", "rubber_sheet", "work_gloves", "elbow_pads", "repair_kit"] },
    wield: "claw_hammer", wear: "scrap_armor", inventory: ["scrap"], randomInventory: ENEMY_PACKS.salvage,
    attrs: { faction: "rust_gang", backstory: { summary: "A former warehouse fitter stripping buildings for the Rust Gang.", past: ["I installed these shelves when the warehouse was still taking deliveries.", "The crew offered me a share if I showed them which doors were worth opening."], wants: ["I want enough parts to fix the truck and get out of here."], fears: ["Someone taking my share while I am carrying theirs."] } },
  },
  roadside_cutpurse: {
    kind: "npc", name: "a roadside cutpurse", keywords: ["roadside cutpurse", "cutpurse", "bag thief"],
    desc: "A short knife sits almost hidden against their sleeve. They keep edging toward the side of the path, glancing at loose straps and open pockets.",
    stats: stats(12, 8, 17, 10, 13), skills: skills({ stealth: 6, athletics: 5, melee: 2 }),
    npc: { role: "raider", temper: "aggressive", moralCode: "pragmatic", threatResponse: "flee", roams: false,
      personality: { bravery: 0.15, aggression: 0.5, greed: 0.9, sociability: 0.35 },
      talk: ['"Just the pouch. Come on, I don\'t want a fight."', '"Don\'t reach for that. I saw it."', '"All right, keep the coat. Empty the pockets."'],
      idle: ["tucks a loose sleeve above the wrist", "checks the gap beside a parked wreck", "turns a cut strap over in one hand"],
      loot: ["belt_pouch", "lockpick", "sewing_kit", "peanut_granola_bar", "wool_beanie"] },
    wield: "knife", wear: "denim_jacket", inventory: ["dollars"], randomInventory: ENEMY_PACKS.traveler,
    attrs: { faction: "road_thieves", backstory: { summary: "A former delivery runner who steals from travelers and runs at the first sign of trouble.", past: ["I used to deliver meals on a bicycle. I still know all the alleys.", "Someone stole the bike. I kept doing deliveries on foot until the work stopped."], wants: ["I'd like to sleep somewhere I don't have to keep my shoes on."], fears: ["Getting caught somewhere I can't run."] } },
  },
  supply_raider: {
    kind: "npc", name: "a supply raider", keywords: ["supply raider", "raider", "food thief"],
    desc: "Labels from torn food cartons cling to an overstuffed bag. They have tied the handles together and keep one arm hooked through them, even with a weapon drawn.",
    stats: stats(20, 13, 11, 14, 12), skills: skills({ melee: 3, survival: 4, cooking: 3 }),
    npc: { role: "raider", temper: "aggressive", moralCode: "pragmatic", threatResponse: "retaliate", roams: false,
      personality: { bravery: 0.55, aggression: 0.65, greed: 0.8, sociability: 0.4 },
      talk: ['"Leave the food. You can take the rest with you."', '"I counted those tins. Don\'t tell me you didn\'t take one."', '"I\'ve got people waiting for this. Step away from the bag."'],
      idle: ["pushes a loose carton back into a bag", "counts cans under their breath", "checks a bottle for a cracked seal"],
      loot: ["granola_bar", "canned_soup", "bottled_sweet_tea", "green_tea", "vanilla_protein_drink", "honey"] },
    wield: "pipe", wear: "leather_jacket", randomInventory: ENEMY_PACKS.provisions,
    attrs: { faction: "road_thieves", backstory: { summary: "A former grocery stocker taking supplies by force.", past: ["I worked nights filling shelves. I could tell you which boxes were coming apart without looking.", "We tried sharing what was left. Then someone drove off with most of it."], wants: ["I want a full cupboard again. Just once."], fears: ["Coming back empty-handed."] } },
  },
  medicine_thief: {
    kind: "npc", name: "a medicine thief", keywords: ["medicine thief", "thief", "pill thief"],
    desc: "A canvas bag bulges with boxed dressings and loose packets. They stop rummaging as you approach and slide a short blade out from under the bag.",
    stats: stats(15, 9, 14, 11, 15), skills: skills({ medicine: 4, stealth: 4, melee: 2 }),
    npc: { role: "raider", temper: "aggressive", moralCode: "pragmatic", threatResponse: "flee", roams: false,
      personality: { bravery: 0.25, aggression: 0.5, greed: 0.7, sociability: 0.3 },
      talk: ['"Back up. I\'m still sorting this."', '"These aren\'t for sale. And you\'re too close."', '"I know what the labels say. Leave them alone."'],
      idle: ["puts a damp packet aside", "reads the small print on a carton", "pulls the flap of the bag closed"],
      loot: ["gauze_roll", "bandage", "ibuprofen", "medicinal_herbs", "mending_salve", "clearing_draught"] },
    wield: "shiv", inventory: ["empty_plastic_bottle"], randomInventory: ENEMY_PACKS.medical,
    attrs: { faction: "independent", backstory: { summary: "A former clinic porter hoarding and stealing medical supplies.", past: ["I moved supplies between wards. I knew where everything was kept.", "The last clinic turned me away when I asked for work. They were closing that afternoon."], wants: ["I want enough to trade for a room with a door that locks."], fears: ["Getting hurt where nobody will find me."] } },
  },
  river_bootlegger: {
    kind: "npc", name: "a river bootlegger", keywords: ["river bootlegger", "bootlegger", "bottle smuggler"],
    desc: "Bottles wrapped in strips of cloth fill a wooden carrier. An iron pipe rests across it, and their attention keeps returning to the path behind you.",
    stats: stats(22, 14, 10, 14, 13), skills: skills({ cooking: 5, melee: 3, survival: 3 }),
    npc: { role: "raider", temper: "aggressive", moralCode: "pragmatic", threatResponse: "retaliate", roams: false,
      personality: { bravery: 0.6, aggression: 0.65, greed: 0.85, sociability: 0.5 },
      talk: ['"Who sent you? No, stay there while you answer."', '"You walked straight past the warning. Now put your pack down."', '"I\'m short two bottles already. Nobody leaves with anything else."'],
      idle: ["adjusts the cloth between two bottles", "sniffs at a loose bottle cap", "lifts the carrier to check its handle"],
      loot: ["empty_plastic_bottle", "brewer_culture", "malt", "honey_mead", "bourbon", "ground_coffee"] },
    wield: "pipe", wear: "leather_jacket", randomInventory: ENEMY_PACKS.brewing,
    attrs: { faction: "marsh_raiders", backstory: { summary: "A former bar worker guarding a stolen supply of drink and brewing ingredients.", past: ["I used to open the bar at six. The delivery driver always showed up at five.", "I started moving bottles by boat when the road became too expensive."], wants: ["I'd like to keep one batch long enough to sell it myself."], fears: ["Breaking a load on the last stretch home."] } },
  },
  relay_ambusher: {
    kind: "npc", name: "a relay ambusher", keywords: ["relay ambusher", "ambusher", "radio thief"],
    desc: "A coil of cable is tied across a faded jacket. They watch the approach with a small rifle held steady against a support, a bag of electrical parts at their feet.",
    stats: stats(17, 10, 13, 11, 16), skills: skills({ marksmanship: 4, perception: 5, crafting: 4 }),
    npc: { role: "raider", temper: "aggressive", moralCode: "pragmatic", threatResponse: "flee", roams: false,
      personality: { bravery: 0.3, aggression: 0.6, greed: 0.75, sociability: 0.2 },
      talk: ['"Set the radio down and walk back the way you came."', '"Stop there. I can hear your boots."', '"Keep your hands up. I need a better look at you."'],
      idle: ["moves a cable away from the rifle stock", "listens to a receiver through one earpiece", "checks the path through a gap in the supports"],
      loot: ["wire", "battery_cells", "radio_battery", "led_module", "gun_oil", "frs_radio"] },
    wield: "ruger_1022", wear: "denim_jacket", inventory: ["ammo_22lr", "ammo_22lr", "ammo_22lr", "knife"], randomInventory: ENEMY_PACKS.electronics,
    attrs: { faction: "road_thieves", backstory: { summary: "A former cable installer robbing anyone carrying radio equipment.", past: ["I spent years pulling cable through buildings. Most of the work was finding where the last person had run it.", "I kept a receiver going after the crew left. Eventually there was nobody answering."], wants: ["I want a working set and someone worth calling."], fears: ["Hearing footsteps behind me while I'm listening to static."] } },
  },
};

export const ENEMY_HOMES: Record<string, { area: string; habitats: EncounterHabitat[]; respawnMinutes: number }> = {
  warehouse_stripper: { area: "pdx_eastside_industrial", habitats: ["industrial"], respawnMinutes: 300 },
  roadside_cutpurse: { area: "i_motel_roof", habitats: ["road", "ruins"], respawnMinutes: 240 },
  supply_raider: { area: "warehouse", habitats: ["road", "ruins"], respawnMinutes: 300 },
  medicine_thief: { area: "pharmacy", habitats: ["ruins"], respawnMinutes: 300 },
  river_bootlegger: { area: "pdx_brewery_blocks", habitats: ["water", "industrial"], respawnMinutes: 300 },
  relay_ambusher: { area: "pdx_relay_shack", habitats: ["industrial"], respawnMinutes: 360 },
};
