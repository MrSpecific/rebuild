import type { Template } from "./content";
import type { EncounterHabitat } from "./npc-expansion";
import type { Backstory } from "./dialog";
import { DEFAULT_CONFIG } from "./config";
import { ORCHARD_FRUIT, ORCHARD_MEALS, ORCHARD_PRESERVES } from "./orchard-catalog";

const skills = (skill: string, level: number) => ({ [skill]: { xp: DEFAULT_CONFIG.progression.skillXpStep * level * (level + 1) / 2 } });
const history = (summary: string, past: string, want: string, fear: string): Backstory => ({ summary, past: [past], wants: [want], fears: [fear] });

export const ORCHARD_NPCS: Record<string, Template> = {
  orchard_keeper: {
    kind: "npc", name: "an orchard keeper", keywords: ["orchard keeper", "keeper", "fruit seller"],
    desc: "Fruit stains their fingertips, and a small notebook records every tree that survived the hard winter. They trade the harvest without promising more than the orchard can spare.",
    stats: { hp: 18, maxHp: 18, str: 11, agi: 12, end: 13, wits: 15 }, skills: skills("survival", 6),
    npc: { role: "trader", temper: "passive", moralCode: "peaceful", threatResponse: "flee", roams: false, baseOpinion: 20,
      personality: { bravery: 0.3, greed: 0.2, sociability: 0.85 },
      talk: ['"Have a look at the fruit. If you want something that\'ll travel, ask the kitchen."', '"Bramble Lane goes southeast to the Stanfield truck stop. The towpath follows the old freight line north to the river."', '"Take the windfalls from the collection basket. Leave the green fruit on the branches."'],
      idle: ["turns a bruised apple over in one hand", "checks a tree number in a pocket notebook", "reties a folded paper fruit bag"] },
    inventory: ["pruning_knife", "orchard_apron", "orchard_apple"],
    attrs: { catalogTalk: true, faction: "independent", sells: [...Object.keys(ORCHARD_FRUIT), "gathering_basket", "pruning_knife", "honey"],
      backstory: history("A former orchard hand keeping a shared harvest honest.", "I knew these rows when the fruit went away in refrigerated trucks. Now I know the people who eat it.", "I want enough trees established that one bad spring cannot empty our stores.", "A late frost after the blossoms open. There is no bargaining with that.") },
  },
  preserves_cook: {
    kind: "npc", name: "a preserves cook", keywords: ["preserves cook", "preserver", "cook"],
    desc: "A clean apron, a long wooden spoon, and a habit of counting empty jars before starting work. The communal kitchen is their place to make a little fruit feed more people.",
    stats: { hp: 19, maxHp: 19, str: 11, agi: 12, end: 12, wits: 14 }, skills: skills("cooking", 7),
    npc: { role: "trader", temper: "defensive", moralCode: "honorable", threatResponse: "guard", roams: false, baseOpinion: 20,
      personality: { bravery: 0.6, greed: 0.2, sociability: 0.9 },
      talk: ['"One of those jars does four people. Or one person four times. I don\'t judge."', '"Bring me what you\'ve got and I\'ll cook it. Or there\'s the range, if you\'d rather do it yourself."', '"There are beds upstairs if you\'re stopping. If you\'re not, the lane west goes to Cedar Vale."'],
      idle: ["counts clean jars along a shelf", "scrapes a wooden spoon against the pot rim", "folds a cloth around a cooling jar"] },
    inventory: ["orchard_apron", "cooking_pot", "apple_butter"],
    attrs: { catalogTalk: true, services: ["cook"], faction: "independent", sells: [...Object.keys(ORCHARD_PRESERVES), ...Object.keys(ORCHARD_MEALS), "glass_jar", "grain", "honey", "water_bottle", "egg", "oat_biscuits", "cooking_fat", "roasted_peanuts"],
      backstory: history("A school kitchen worker rebuilding the rhythm of shared meals.", "I cooked for a school before the kitchens closed. I still count portions in rows of desks.", "I want a shelf full enough that everyone stops asking whether supper will happen.", "Finding that I have promised one more meal than I can make.") },
  },
  orchard_cooper: {
    kind: "npc", name: "an orchard cooper", keywords: ["orchard cooper", "cooper", "barrel maker"],
    desc: "A patient craftsperson working among shaped staves and circles of salvaged metal. They sell containers and tools, and mend equipment between batches of orchard work.",
    stats: { hp: 23, maxHp: 23, str: 14, agi: 10, end: 14, wits: 13 }, skills: skills("crafting", 7),
    npc: { role: "trader", temper: "defensive", moralCode: "pragmatic", threatResponse: "retaliate", roams: false, baseOpinion: 10,
      personality: { bravery: 0.65, greed: 0.4, sociability: 0.5 },
      talk: ['"I sell barrels, baskets and tools, and I\'ll mend what you\'ve already got."', '"You could make your own basket, you know. Willow rods from the creek, some cloth, thread, something sharp."', '"The sorting frame\'s broken, down in the packing shed. A plank and a couple of packets of fasteners would do it. I keep meaning to."'],
      idle: ["tests a hoop with a light hammer tap", "sights along the edge of a stave", "shaves a curl from a scrap of wood"] },
    wield: "pruning_knife", inventory: ["claw_hammer", "fasteners", "repair_kit"],
    attrs: { catalogTalk: true, services: ["repair"], faction: "independent", sells: ["willow_rods", "gathering_basket", "pruning_knife", "orchard_apron", "waxed_cape", "fermentation_crock", "camp_still", "glass_jar", "claw_hammer", "fasteners", "plank", "sewing_thread", "rag"],
      backstory: history("A furniture repairer who learned to build the containers a settlement needs.", "I used to repair chairs. The first barrel I made leaked onto my boots for a week.", "I want an apprentice who notices a crooked joint before I point at it.", "Wood that looks sound until someone puts their weight on it.") },
  },
  cellar_brewer: {
    kind: "npc", name: "a cellar brewer", keywords: ["cellar brewer", "brewer"],
    desc: "Chalk marks cover a slate beside their bench. Every batch has a date, a fruit, and a circle that remains open until collection day.",
    stats: { hp: 18, maxHp: 18, str: 10, agi: 12, end: 12, wits: 16 }, skills: skills("cooking", 6),
    npc: { role: "trader", temper: "passive", moralCode: "peaceful", threatResponse: "flee", roams: false, baseOpinion: 15,
      personality: { bravery: 0.25, greed: 0.35, sociability: 0.7 },
      talk: ['"Pear perry or plum wine. One batch to a crock, and then you leave it alone. That\'s the hard part."', '"You can make spirit from the perry, if you\'ve got a fire going under the still. It takes four servings, so be sure."', '"Take the crock with you if you like. It\'ll be ready when it\'s ready. Everybody comes back too early."'],
      idle: ["adds a careful date to the batch slate", "checks an empty crock for cracks", "counts bottles without moving their lips"] },
    inventory: ["brewer_culture", "pear_perry", "water_bottle"],
    attrs: { catalogTalk: true, faction: "independent", sells: ["orchard_pear", "orchard_plums", "brewer_culture", "malt", "honey", "water_bottle", "fermentation_crock", "camp_still", "pear_perry", "plum_wine", "pear_spirit"],
      backstory: history("A former lab assistant keeping the settlement's batches organized.", "I kept samples and notebooks in a laboratory. Most of the notebooks are useful for starting fires now, but I still label everything.", "I want the next person at this bench to understand what I left them.", "A missing label and someone too proud to admit they cannot remember.") },
  },
};
export const ORCHARD_HOMES: Record<string, { area: string; habitats: EncounterHabitat[] }> = {
  orchard_keeper: { area: "bh_market", habitats: ["settlement", "wild"] },
  preserves_cook: { area: "bh_kitchen", habitats: ["settlement"] },
  orchard_cooper: { area: "bh_cooperage", habitats: ["settlement", "industrial"] },
  cellar_brewer: { area: "bh_brewhouse", habitats: ["settlement"] },
};
