/** Fictional post-Collapse inhabitants of the new travel corridors. */
import { DEFAULT_CONFIG } from "./config";
import type { Template } from "./content";
import type { Backstory } from "./dialog";
import type { EncounterHabitat } from "./npc-expansion";
import { ENEMY_PACKS } from "./npc-inventory";
import type { Skill } from "./types";

const stats = (hp: number, str: number, agi: number, end: number, wits: number) => ({ hp, maxHp: hp, str, agi, end, wits });
const skills = (levels: Partial<Record<Skill, number>>): Template["skills"] => Object.fromEntries(
  Object.entries(levels).map(([skill, level]) => [skill, { xp: DEFAULT_CONFIG.progression.skillXpStep * level * (level + 1) / 2 }]),
);
const story = (summary: string, occupation: string, past: string[], wants: string[], fears: string[]): Backstory => ({ summary, occupation, past, wants, fears });

export const ROADSIDE_ADVERSARIES: Record<string, Template> = {
  pass_ambusher: {
    kind: "npc", name: "a pass ambusher", keywords: ["pass ambusher", "ambusher", "shotgun robber"],
    desc: "A padded vest sits beneath a coat repaired at both elbows. {Subject} {verb:keeps|keep} a shotgun close and watches for the moment a traveler sets down a pack.",
    stats: stats(29, 15, 11, 15, 13), skills: skills({ marksmanship: 5, melee: 3, perception: 5, survival: 4 }),
    npc: { role: "raider", temper: "aggressive", moralCode: "pragmatic", threatResponse: "retaliate", roams: false,
      personality: { bravery: 0.75, aggression: 0.75, greed: 0.8, sociability: 0.2 },
      talk: ['"Stay where I can see your hands. We can settle this without anybody getting hurt."', '"You can keep walking once we have an arrangement. Until then, stay there."', '"I heard you coming. Take your time deciding what to do next."'],
      idle: ["shifts to keep the approach in view", "stretches a stiff neck without looking away", "takes a slow breath and listens"],
      loot: ["gun_oil", "bandage", "wool_gloves", "jerky"] },
    wield: "remington_870", wear: "padded_vest", inventory: ["ammo_12g", "ammo_12g", "ammo_12g", "knife"], randomInventory: ENEMY_PACKS.traveler,
    attrs: { faction: "road_thieves", backstory: story("A former roadside recovery driver who now robs travelers at isolated stopping places.",
      "I used to recover broken-down vehicles. These days I stop travelers and take a cut. I know what that makes me.",
      ["I drove a recovery truck. People were usually relieved to see me. I miss that more than the driving.", "The last time the truck broke down, I waited beside it for two days. Nobody stopped. I walked away with the tools I could carry."],
      ["I'd like to get a vehicle running again. Something I can earn a living with that doesn't start with raising a gun."],
      ["Someone calling my bluff. I keep telling myself I won't have to shoot."]) },
  },
  verge_cutpurse: {
    kind: "npc", name: "a verge cutpurse", keywords: ["verge cutpurse", "cutpurse", "strap thief"],
    desc: "{Their} sleeves are tied back clear of {their} wrists. {Subject} {verb:keeps|keep} changing position, studying straps and hands more closely than faces.",
    stats: stats(11, 8, 16, 9, 12), skills: skills({ stealth: 5, athletics: 5, melee: 1, sleight: 3 }),
    npc: { role: "raider", temper: "aggressive", moralCode: "pragmatic", threatResponse: "flee", roams: false,
      personality: { bravery: 0.12, aggression: 0.45, greed: 0.85, sociability: 0.3 },
      talk: ['"Just put something down and go. I don\'t want to follow you."', '"Keep your hands where they are. I\'m trying to make this simple."', '"Don\'t come any closer. I mean it."'],
      idle: ["glances toward the way out", "flexes {their} fingers, then holds them still", "turns side-on as someone approaches"],
      loot: ["sewing_thread", "belt_pouch", "crackers", "fabric_patch"] },
    wield: "shiv", inventory: ["dollars", "dollars", "rag_satchel"], randomInventory: ENEMY_PACKS.traveler,
    attrs: { faction: "road_thieves", backstory: story("A former upholstery apprentice surviving by stealing from tired walkers.",
      "I used to mend seats and bags. Now I look for the seams someone forgot to reinforce.",
      ["My first paid job was a bus seat. I put the seam where everyone would sit on it. Had to do the whole thing again.", "I tried taking repair work on the road. People would ask for a patch, then leave while I was finding the thread. Eventually I started taking payment first. Then I stopped offering the patch."],
      ["I'd like one place to sleep where nobody expects me to keep moving."],
      ["Getting cornered. I can think clearly until there's nowhere left to go."]) },
  },
  bank_forcer: {
    kind: "npc", name: "a riverbank raider", keywords: ["riverbank raider", "bank raider", "river robber"],
    desc: "A short spear rests in the crook of one arm. {Their} stance leaves a deliberate obstacle between travelers and an easy place to put down supplies.",
    stats: stats(23, 14, 12, 13, 12), skills: skills({ melee: 4, survival: 5, athletics: 3, perception: 3 }),
    npc: { role: "raider", temper: "aggressive", moralCode: "pragmatic", threatResponse: "retaliate", roams: false,
      personality: { bravery: 0.6, aggression: 0.7, greed: 0.8, sociability: 0.4 },
      talk: ['"If you want to stop here, we need to talk first."', '"You can leave, or we can agree a price. I\'m not moving aside for free."', '"That\'s close enough. Say what you came to say."'],
      idle: ["checks the ground behind {object}", "rolls one shoulder and settles again", "watches a newcomer without returning the greeting"],
      loot: ["fishing_line", "fish_hook", "paracord", "water_bottle"] },
    wield: "spear", wear: "denim_jacket", inventory: ["fishing_rod", "knife"], randomInventory: ENEMY_PACKS.provisions,
    attrs: { faction: "road_thieves", backstory: story("A former fishing guide demanding payment from people stopping beside the river.",
      "I guided fishing trips once. Now I charge people for stopping. No, nobody appointed me.",
      ["I spent most trips untangling other people's line. They'd apologize and do it again ten minutes later. I didn't mind as much as I pretended.", "For a while I traded fish for meals and repairs. When catches were poor, I started demanding the trade anyway."],
      ["I'd like enough food stored that one bad day doesn't feel like the end of everything."],
      ["Being hungry with a whole day of water in front of me and nothing biting."]) },
  },
  camp_plunderer: {
    kind: "npc", name: "a camp plunderer", keywords: ["camp plunderer", "plunderer", "camp thief"],
    desc: "A hatchet hangs low at {their} side. {Subject} {verb:has|have} the habit of looking over a camp as though already deciding what to carry away.",
    stats: stats(21, 13, 13, 12, 14), skills: skills({ melee: 3, survival: 4, stealth: 4, crafting: 3 }),
    npc: { role: "raider", temper: "aggressive", moralCode: "pragmatic", threatResponse: "flee", roams: false,
      personality: { bravery: 0.35, aggression: 0.6, greed: 0.9, sociability: 0.25 },
      talk: ['"Leave your supplies and keep going. You don\'t have to stay for this."', '"Don\'t start shouting. We can sort it out between ourselves."', '"I\'m not interested in your story. What can you spare?"'],
      idle: ["looks from the approach to the way out", "works a cramped hand open and closed", "listens for footsteps before moving again"],
      loot: ["matches", "paracord", "fabric_patch", "cooking_fat"] },
    wield: "hatchet", wear: "leather_jacket", inventory: ["firewood", "raw_meat"], randomInventory: ENEMY_PACKS.provisions,
    attrs: { faction: "road_thieves", backstory: story("A former campground caretaker robbing campers for supplies.",
      "I used to look after campsites. Lost tents, blocked drains, people who couldn't get a fire going. I knew how to make a stay easier. I still do; that isn't what I'm doing now.",
      ["A family once sent me a photograph of the tent I'd helped them put up. It was still leaning. They'd written thank you on the back.", "I started taking things from empty pitches. Then I began deciding a pitch was empty before the people had actually left."],
      ["I'd like to stop checking whether every person I meet recognizes me."],
      ["Finding that someone I robbed has been waiting for me to come back."]) },
  },
};

export const ROADSIDE_ADVERSARY_HOMES: Record<string, { area: string; habitats: EncounterHabitat[]; respawnMinutes: number }> = {
  pass_ambusher: { area: "wa_satus_pass", habitats: ["road"], respawnMinutes: 480 },
  verge_cutpurse: { area: "wa_sappho", habitats: ["road", "ruins"], respawnMinutes: 300 },
  bank_forcer: { area: "wa_roza", habitats: ["water"], respawnMinutes: 360 },
  camp_plunderer: { area: "or_orchard_point", habitats: ["wild", "water"], respawnMinutes: 360 },
};
