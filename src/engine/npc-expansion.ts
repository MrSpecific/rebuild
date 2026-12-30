import { ENEMY_PACKS } from "./npc-inventory";
import { ENEMY_HOMES, ENEMY_NPCS } from "./enemy-expansion";
import { REEDBANK_NPCS, REEDBANK_HOMES } from "./reedbank-npcs";
import { ORCHARD_NPCS, ORCHARD_HOMES } from "./orchard-npcs";
import { RANKED_ENEMIES } from "./enemy-ranks";
import { ROADSIDE_ADVERSARIES, ROADSIDE_ADVERSARY_HOMES } from "./roadside-adversaries";
/** Authored encounter types. Game statistics and skills are deliberately varied by role. */
import type { Template } from "./content";
import { DEFAULT_CONFIG } from "./config";
import { FRONTIER_HOMES, FRONTIER_NPCS } from "./npc-frontier";
import type { Skill, Spawner } from "./types";
import type { VarietyTable } from "./variety";

const stats = (hp: number, str: number, agi: number, end: number, wits: number) => ({ hp, maxHp: hp, str, agi, end, wits });
const skills = (levels: Partial<Record<Skill, number>>): Template["skills"] => Object.fromEntries(
  Object.entries(levels).map(([skill, level]) => [skill, { xp: DEFAULT_CONFIG.progression.skillXpStep * level * (level + 1) / 2 }]),
);

export const NEW_NPCS: Record<string, Template> = {
  rattlesnake: {
    kind: "npc", name: "a rattlesnake", keywords: ["rattlesnake", "snake", "venomous snake"],
    desc: "A mottled snake coils beside a patch of cover, its tail giving a dry warning rattle. A bite can poison you; giving it space is easier than fighting it.",
    stats: stats(7, 8, 15, 9, 8),
    npc: { role: "predator", temper: "defensive", moralCode: "feral", threatResponse: "retaliate", roams: false,
      personality: { bravery: 0.3, aggression: 0.1, sociability: 0, wanderlust: 0 },
      attack: { damage: "1d3", verb: "bites", styles: ["stab"], poisonChance: 0.65 },
      idle: ["rests in a loose coil", "slips partway beneath a stone", "lifts its head at a passing vibration"] },
    attrs: { yields: { raw_meat: 1, bone: 1 }, weight: 1 },
  },
  salvage_mechanic: {
    kind: "npc", name: "a salvage mechanic", keywords: ["salvage mechanic", "mechanic", "repairer"],
    desc: "Grease-blackened cuffs, a carefully organized tool roll, and a habit of listening to machinery before touching it. {Subject} {verb:trades|trade} parts and repair supplies.",
    stats: stats(21, 13, 10, 13, 15), skills: skills({ crafting: 7, perception: 3, melee: 2 }),
    npc: { role: "trader", temper: "defensive", moralCode: "pragmatic", threatResponse: "retaliate", roams: false, personality: { bravery: 0.65, greed: 0.5, sociability: 0.6 },
      talk: ["\"Hello. Looking for parts, or have you got something that needs repair?\"", "\"I've got repair kits and spare fittings. You're welcome to look through the stock.\"", "\"I used to throw these little fittings away. Now I spend half my time sorting them.\"", "\"A repair's easier before the damage spreads. I can have a look if you need me to.\""], idle: ["sorts fittings into labeled tins", "checks the teeth of a battered wrench", "wipes oil from a tool roll"] },
    wield: "pipe", wear: "denim_jacket", inventory: ["repair_kit", "fasteners", "scrap"],
    attrs: { catalogTalk: true, services: ["repair"], faction: "independent", sells: ["repair_kit", "fasteners", "metal_plate", "rubber_sheet", "duct_tape", "crowbar", "gun_oil", "whetstone", "silencer"] },
  },
  itinerant_tailor: {
    kind: "npc", name: "an itinerant tailor", keywords: ["itinerant tailor", "tailor", "clothier"],
    desc: "A pincushion is strapped over one wrist. {Their} bundles contain warm clothing, spare fabric, and thread sorted by color.",
    stats: stats(15, 9, 14, 10, 14), skills: skills({ crafting: 6, perception: 3, hearing: 3 }),
    npc: { role: "trader", temper: "passive", moralCode: "peaceful", threatResponse: "flee", roams: false, baseOpinion: 10, personality: { bravery: 0.2, sociability: 0.8, aggression: 0 },
      talk: ["\"Hello. I have warm clothes, and I can help with repairs.\"", "\"I've got thread and patches if you'd rather mend it yourself.\"", "\"I keep the small offcuts. There's usually a cuff or a pocket that needs one.\"", "\"It's nice seeing something I mended still being worn. Makes the work feel worthwhile.\""], idle: ["sorts thread by the window", "mends a cuff with small, even stitches", "shakes dust from a folded scarf"] },
    inventory: ["sewing_kit", "sewing_thread", "fabric_patch", "wool_scarf"],
    attrs: { catalogTalk: true, services: ["repair", "reinforce"], serviceRepairs: "apparel", faction: "independent", sells: ["sewing_kit", "sewing_thread", "fabric_patch", "leather_strip", "wool_scarf", "wool_beanie", "wool_sweater", "wool_gloves", "winter_parka", "padded_vest"] },
  },
  camp_cook: {
    kind: "npc", name: "a caravan cook", keywords: ["caravan cook", "cook", "chef"],
    desc: "A soot-dark apron hangs over a patched coat. {Subject} {verb:keeps|keep} portions covered, knives clean, and a strict count of the camp's remaining food.",
    stats: stats(20, 12, 11, 13, 13), skills: skills({ cooking: 7, survival: 4, melee: 2 }),
    npc: { role: "trader", temper: "defensive", moralCode: "honorable", threatResponse: "guard", roams: false, baseOpinion: 25, personality: { bravery: 0.6, sociability: 0.9, greed: 0.3 },
      talk: ["\"Looking for a meal? I've got food to trade, and ingredients if you're doing your own cooking.\"", "\"I count the portions before I pack up. It's easier than discovering I'm short at the next stop.\"", "\"Beans and potatoes keep me busy enough. I like having a little seasoning when I can find it.\"", "\"I don't mind cooking for a crowd. It's the washing up afterward that takes all evening.\""], idle: ["counts covered food portions", "scrapes the bottom of a cooking pot", "checks a pouch of dried herbs"] },
    wield: "pipe", inventory: ["knife", "bean_stew", "water_bottle"],
    attrs: { catalogTalk: true, services: ["cook"], faction: "caravan_cooperative", sells: ["bean_stew", "camp_hash", "canned_soup", "potato", "canned_food", "cooking_fat", "ground_coffee", "water_bottle"] },
  },
  herbalist: {
    kind: "npc", name: "a traveling herbalist", keywords: ["traveling herbalist", "herbalist", "apothecary"],
    desc: "Paper packets fill a weatherproof satchel. Labels distinguish familiar medicines from dried plants; the seller watches every hand that reaches toward them.",
    stats: stats(17, 9, 12, 11, 16), skills: skills({ medicine: 6, survival: 6, perception: 4 }),
    npc: { role: "trader", temper: "defensive", moralCode: "peaceful", threatResponse: "guard", roams: false, baseOpinion: 20, personality: { bravery: 0.55, aggression: 0, sociability: 0.75 },
      talk: ["\"Hello. I have dressings and medicines to trade. What are you looking for?\"", "\"Take your time reading the labels. The packets can look alike.\"", "\"I check these wrappers whenever I stop. Damp gets into the satchel more often than I'd like.\"", "\"I keep the dried plants separate from the other medicines. It makes everything easier to find.\""], idle: ["checks a packet's faded label", "replaces a damp paper wrapper", "ties a bundle of dried plants"] },
    wield: "pipe", inventory: ["bandage", "medicinal_herbs", "water_bottle"],
    attrs: { catalogTalk: true, services: ["treat"], faction: "independent", sells: ["bandage", "medicinal_herbs", "acetaminophen", "ibuprofen", "loratadine", "calcium_carbonate", "herbal_tea", "water_bottle"] },
  },
  radio_tinker: {
    kind: "npc", name: "a radio tinker", keywords: ["radio tinker", "tinker", "technician"],
    desc: "A collection of salvaged receivers hangs from {their} pack. {Subject} {verb:trades|trade} working lights, radio parts, and batteries, and {verb:keeps|keep} a personal-channel radio switched on.",
    stats: stats(16, 9, 12, 10, 17), skills: skills({ crafting: 7, hearing: 6, perception: 4 }),
    npc: { role: "trader", temper: "passive", moralCode: "pragmatic", threatResponse: "flee", roams: false, personality: { bravery: 0.25, sociability: 0.75, wanderlust: 0.9 },
      talk: ["\"Hello. I trade radios, lights, and batteries. Have a look if you need anything.\"", "\"Higher power uses more charge. I try to keep a spare battery with me.\"", "\"I'm usually listening on personal channel one. It's worth trying if you need to reach me.\"", "\"I like hearing a clear voice after working on a set. That's the part I don't get tired of.\""], idle: ["listens to a brief burst of static", "turns an empty battery pack over in {their} hands", "checks a receiver against a handwritten list"] },
    inventory: ["gmrs_radio", "radio_battery", "led_flashlight", "copper_coil"],
    attrs: { catalogTalk: true, services: ["recharge"], faction: "independent", radioOperator: true, sells: ["frs_radio", "gmrs_radio", "ham_handheld", "weather_radio", "radio_battery", "battery_cells", "led_flashlight", "headlamp", "led_module", "copper_coil"] },
  },
  caravan_guard: {
    kind: "npc", name: "a caravan guard", keywords: ["caravan guard", "escort guard", "escort"],
    desc: "An old convoy badge is stitched to a protective jacket. {Subject} {verb:watches|watch} the approaches while everyone else counts supplies.",
    stats: stats(25, 14, 12, 14, 13), skills: skills({ melee: 5, marksmanship: 4, perception: 6, hearing: 4 }),
    npc: { role: "guard", temper: "defensive", moralCode: "honorable", threatResponse: "retaliate", roams: false, baseOpinion: 20, personality: { bravery: 0.85, sociability: 0.6 },
      talk: ["\"Hello. Are you traveling with anyone?\"", "\"I watch the approaches while the others sort the supplies. We take turns when we can.\"", "\"Please keep your weapon lowered while we're talking.\"", "\"I like seeing a group arrive together. There's less to worry about when everyone's accounted for.\""], idle: ["checks the road beyond the camp", "counts arrivals against an escort list", "adjusts a scuffed convoy badge"] },
    wield: "pipe", wear: "motorcycle_jacket", inventory: ["bandage", "ration_pack", "gmrs_radio"],
    sidearm: { chance: 0.35, guns: ["beretta_92fs", "colt_1911"], rounds: [4, 8] }, attrs: { catalogTalk: true, faction: "caravan_cooperative", radioOperator: true },
  },
  trail_ranger: {
    kind: "npc", name: "a trail ranger", keywords: ["trail ranger", "ranger", "warden"],
    desc: "A faded trail-service patch survives on a carefully mended coat. {Subject} {verb:notices|notice} tracks, broken branches, and people trying too hard to be quiet.",
    stats: stats(23, 12, 14, 13, 16), skills: skills({ survival: 7, perception: 7, hearing: 5, stealth: 4, marksmanship: 3 }),
    npc: { role: "guard", temper: "defensive", moralCode: "honorable", threatResponse: "retaliate", roams: false, baseOpinion: 20, personality: { bravery: 0.8, wanderlust: 0.8, sociability: 0.5 },
      talk: ["\"Hello. How was the trail coming in?\"", "\"I try to keep track of which paths people are using. They change more often than you'd think.\"", "\"I still stop to look at tracks. Sometimes I forget what I was on my way to do.\"", "\"I'm glad when people leave a patch of berries for whoever comes next.\""], idle: ["studies a fresh track", "tests the wind with a lifted hand", "watches a distant gap in the grass"] },
    wield: "spear", wear: "leather_jacket", inventory: ["bandage", "water_bottle", "paracord"], attrs: { catalogTalk: true, faction: "trail_wardens" },
  },
  traveling_courier: {
    kind: "npc", name: "a traveling courier", keywords: ["traveling courier", "courier", "runner"],
    desc: "Sealed pouches are tied close to a light pack. Their boots are worn unevenly, and they never sit with their back to the road.",
    stats: stats(15, 9, 16, 12, 13), skills: skills({ athletics: 7, stealth: 5, perception: 4, hearing: 4 }),
    npc: { role: "survivor", temper: "passive", moralCode: "honorable", threatResponse: "flee", roams: true, personality: { bravery: 0.25, wanderlust: 0.9, sociability: 0.7 },
      talk: ["\"Hello. I'm taking a short break before the next stretch.\"", "\"Most of what I carry is letters. I check the seals whenever I stop.\"", "\"I like delivering a letter someone wasn't expecting. The journey feels a little easier afterward.\"", "\"I wear through bootlaces faster than anything else. I always try to carry a spare.\""], idle: ["checks the seals on a pouch", "reties a worn bootlace", "counts the exits without turning their head"] },
    inventory: ["satchel", "trail_mix", "water_bottle", "hiking_boots"], attrs: { catalogTalk: true, faction: "independent" },
  },
  homesteader: {
    kind: "npc", name: "a displaced homesteader", keywords: ["displaced homesteader", "homesteader", "farmer"],
    desc: "Seed packets and a dented water bottle share space in a patched bag. They have lost one home and are quietly planning the next.",
    stats: stats(20, 13, 10, 14, 12), skills: skills({ survival: 5, crafting: 3, cooking: 3 }),
    npc: { role: "survivor", temper: "defensive", moralCode: "peaceful", threatResponse: "guard", roams: false, baseOpinion: 15, personality: { bravery: 0.6, sociability: 0.8, aggression: 0 },
      talk: ["\"Hello. I'm still looking for somewhere to settle.\"", "\"I've kept these seeds dry so far. I'd like a chance to plant them.\"", "\"I miss knowing where everything belongs. Even having a shelf of my own would help.\"", "\"I'm trying to work out what I'd need for another place. Water first, then somewhere to sleep.\""], idle: ["sorts seeds into folded paper", "repairs a split bag seam", "looks for a patch of workable soil"] },
    wield: "shovel", inventory: ["grain", "potato", "water_bottle", "paracord"], attrs: { catalogTalk: true, faction: "independent" },
  },
  scrap_prospector: {
    kind: "npc", name: "a scrap prospector", keywords: ["scrap prospector", "prospector", "salvager"],
    desc: "A magnet, a pry bar, and a sack of carefully sorted fittings hang from a scarred frame pack. They judge ruins by what can still be carried out.",
    stats: stats(21, 14, 11, 13, 13), skills: skills({ crafting: 5, perception: 5, survival: 3, melee: 3 }),
    npc: { role: "survivor", temper: "defensive", moralCode: "pragmatic", threatResponse: "retaliate", roams: true, personality: { bravery: 0.65, greed: 0.8, wanderlust: 0.8 },
      talk: ["\"Hello. Been finding much worth carrying?\"", "\"I look for fittings people pass over. Small pieces add up without filling the whole pack.\"", "\"Please leave the pack where it is. I've only just finished sorting it.\"", "\"I try not to bring back more than I can carry comfortably. I don't always get that right.\""], idle: ["sorts metal by the sound it makes", "weighs a fitting in one palm", "examines a promising crack in the debris"] },
    wield: "crowbar", wear: "denim_jacket", inventory: ["metal_plate", "fasteners", "scrap", "repair_kit"], attrs: { catalogTalk: true, faction: "independent" },
  },
  rust_scout: {
    randomInventory: ENEMY_PACKS.salvage,
    kind: "npc", name: "a Rust Gang scout", keywords: ["rust scout", "rust gang scout", "scout"],
    desc: "A strip of rust-colored cloth marks a light pack. They watch the road from cover, looking for someone slower and more heavily loaded.",
    stats: stats(16, 10, 16, 10, 14), skills: skills({ stealth: 6, perception: 5, hearing: 4, melee: 2 }),
    npc: { role: "raider", temper: "aggressive", moralCode: "ruthless", threatResponse: "flee", personality: { bravery: 0.25, aggression: 0.6, wanderlust: 0.8 },
      talk: ['"Nice pack. Shame about the road ahead."', '"I only count travelers. Someone else collects."', '"Nothing personal. Rust Gang likes to know who is coming."'], idle: ["peers around a broken sign", "checks the route behind them", "tightens a rust-colored wrist wrap"], loot: ["noise_trap", "caltrops", "trail_mix", "headlamp", "battery_cells"] },
    wield: "knife", wear: "denim_jacket", inventory: ["scrap", "crackers"], attrs: { faction: "rust_gang" },
  },
  road_marauder: {
    randomInventory: ENEMY_PACKS.traveler,
    kind: "npc", name: "a road marauder", keywords: ["road marauder", "marauder", "road thug"],
    desc: "A patched riding jacket and a heavy club announce someone who expects every encounter to end with another person's supplies.",
    stats: stats(25, 16, 10, 14, 9), skills: skills({ melee: 5, athletics: 3, perception: 2 }),
    npc: { role: "raider", temper: "aggressive", moralCode: "ruthless", threatResponse: "lethal", personality: { bravery: 0.9, aggression: 0.95, greed: 0.9 },
      talk: ['"Leave the bag. Keep walking."', '"The road belongs to whoever can hold it."', '"You should have taken the long way."'], idle: ["drags a club across the concrete", "paces between abandoned cars", "tests a repaired shoulder pad"], loot: ["motorcycle_jacket", "lager", "canned_food", "gun_oil"] },
    wield: "nail_bat", wear: "leather_jacket", inventory: ["scrap", "water_bottle"],
    sidearm: { chance: 0.2, guns: ["colt_1911"], rounds: [3, 6] }, attrs: { faction: "road_thieves" },
  },
  bridge_extortionist: {
    randomInventory: ENEMY_PACKS.provisions,
    kind: "npc", name: "a bridge extortionist", keywords: ["bridge extortionist", "extortionist", "toll taker"],
    desc: "A homemade checkpoint badge is pinned to a padded vest. Their demands change whenever they spot something valuable in a traveler's pack.",
    stats: stats(20, 13, 12, 12, 13), skills: skills({ melee: 3, perception: 5, hearing: 3 }),
    npc: { role: "raider", temper: "aggressive", moralCode: "pragmatic", threatResponse: "retaliate", roams: false, personality: { bravery: 0.65, greed: 1, sociability: 0.4 },
      talk: ['"Inspection fee. Road fee. Call it what you like."', '"Plenty of room to turn around."', '"I am not interested in a corpse. I am interested in your pack."'], idle: ["taps a homemade checkpoint badge", "studies a traveler's pockets", "blocks the driest path with one boot"], loot: ["belt_pouch", "padded_vest", "cola", "fasteners"] },
    wield: "pipe", wear: "padded_vest", inventory: ["dollars", "scrap", "crackers"], attrs: { faction: "bridge_racket" },
  },
  outlaw_hunter: {
    randomInventory: ENEMY_PACKS.traveler,
    kind: "npc", name: "an outlaw hunter", keywords: ["outlaw hunter", "hunter", "poacher"],
    desc: "A scavenged rifle rests beside a bundle of traps. They watch people with the same patience they bring to waiting for game.",
    stats: stats(19, 11, 14, 12, 15), skills: skills({ marksmanship: 5, survival: 6, stealth: 5, perception: 6 }),
    npc: { role: "raider", temper: "aggressive", moralCode: "ruthless", threatResponse: "lethal", roams: false, personality: { bravery: 0.75, aggression: 0.7, sociability: 0.1 },
      talk: ['"These are my runs. Find another patch of ground."', '"People leave tracks too."', '"You have already made enough noise."'], idle: ["studies the far edge of the ruins", "checks a bundle of snares", "holds still until the wind changes"], loot: ["snare_kit", "winter_parka", "ammo_22lr", "jerky"] },
    wield: "ruger_1022", wear: "leather_jacket", inventory: ["knife", "ammo_22lr", "ammo_22lr", "ammo_22lr", "ammo_22lr", "snare_kit"], attrs: { faction: "outlaw_hunters" },
  },
  depot_looter: {
    randomInventory: ENEMY_PACKS.electronics,
    kind: "npc", name: "a depot looter", keywords: ["depot looter", "looter", "warehouse thief"],
    desc: "A hurried scavenger with a bulging sack and a sharp piece of glass. They attack easy competition and run from anyone who fights back.",
    stats: stats(13, 9, 15, 9, 12), skills: skills({ stealth: 4, athletics: 5, perception: 3 }),
    npc: { role: "raider", temper: "aggressive", moralCode: "pragmatic", threatResponse: "flee", personality: { bravery: 0.1, greed: 0.9, aggression: 0.5 },
      talk: ['"Found it first. All of it."', '"There is nothing left here. Move along."', '"We do not have to make this expensive."'], idle: ["checks a sack for tears", "glances toward the nearest open door", "tests the wrapped grip of a glass blade"], loot: ["fabric_patch", "fasteners", "canned_soup", "battery_cells", "leather_strip"] },
    wield: "shiv", inventory: ["rag_satchel", "scrap", "canned_food"], attrs: { faction: "independent" },
  },
  pickpocket: {
    randomInventory: ENEMY_PACKS.traveler,
    kind: "npc", name: "a chatty traveller", keywords: ["chatty traveller", "traveller", "traveler", "pickpocket", "thief"],
    desc: "Good boots, a quick smile, and a coat with a great many pockets. They ask where you're headed, and their eyes go to your bag before you've answered.",
    stats: stats(12, 9, 15, 10, 13), skills: skills({ sleight: 3, perception: 3, stealth: 3, athletics: 4 }),
    npc: { role: "survivor", temper: "passive", moralCode: "pragmatic", threatResponse: "flee", personality: { bravery: 0.2, greed: 0.8, wanderlust: 0.5, sociability: 0.6 },
      talk: ['"Long road, isn\'t it? Longer with a heavy pack."', '"I never stay anywhere. People get attached to their things."', '"You\'ve a kind face. I notice faces. And hands."'], idle: ["flexes their fingers against the cold", "counts something inside a coat pocket", "falls into step with a passer-by, then out of it"], loot: ["lockpick", "matches", "paper", "belt_pouch", "marker"] },
    inventory: ["dollars", "dollars", "crackers"], attrs: { faction: "independent", thief: true },
  },
  ash_preacher: {
    randomInventory: ENEMY_PACKS.medical,
    kind: "npc", name: "an Ash Circle preacher", keywords: ["ash preacher", "ash circle preacher", "preacher"],
    desc: "Ash-marked cloth hangs over a padded vest. They speak softly about purification and grip a staff hard enough to whiten the knuckles.",
    stats: stats(22, 12, 11, 14, 15), skills: skills({ melee: 4, perception: 4, hearing: 5 }),
    npc: { role: "raider", temper: "aggressive", moralCode: "ruthless", threatResponse: "lethal", roams: false, personality: { bravery: 0.95, aggression: 0.75, sociability: 0.7 },
      talk: ['"The old world taught you to hoard. Leave its gifts behind."', '"Every ruin is a lesson. You are standing in ours."', '"We have waited longer than you have been afraid."'], idle: ["draws an ash circle around a boot", "murmurs a memorized litany", "folds an ash-marked scrap of cloth"], loot: ["lamp_oil", "oil_lantern", "wool_scarf", "medicinal_herbs"] },
    wield: "pipe", wear: "padded_vest", inventory: ["matches", "water_bottle"], attrs: { faction: "ash_circle" },
  },
  coyote: {
    kind: "npc", name: "a coyote", keywords: ["coyote", "wild canine"], desc: "A narrow-faced coyote circles the edge of the ruins, ears turning at every small sound.",
    stats: stats(13, 10, 16, 10, 7), skills: skills({ hearing: 7, perception: 4, stealth: 5, athletics: 5 }),
    npc: { role: "predator", temper: "aggressive", moralCode: "feral", threatResponse: "flee", personality: { bravery: 0.3, aggression: 0.6, sociability: 0.1 }, attack: { damage: "1d4+1", verb: "bites", styles: ["stab"] }, idle: ["tests the air with its nose", "pauses with one forepaw raised", "gives a short, questioning yip"] },
    attrs: { yields: { raw_meat: 2, hide: 1, bone: 1 }, weight: 18 },
  },
  red_fox: {
    kind: "npc", name: "a red fox", keywords: ["red fox", "fox"], desc: "A red fox picks its way through the grass, watching the ground for the slightest movement.",
    stats: stats(8, 6, 17, 8, 7), skills: skills({ hearing: 7, stealth: 6, perception: 4 }),
    npc: { role: "prey", temper: "passive", moralCode: "feral", threatResponse: "flee", skittish: true, personality: { bravery: 0.1, wanderlust: 0.8, sociability: 0.1 }, attack: { damage: "1d3", verb: "nips", styles: ["stab"] }, idle: ["listens with ears cocked", "vanishes briefly behind a tuft of grass", "sniffs an abandoned track"] },
    attrs: { yields: { raw_meat: 1, hide: 1, bone: 1 }, weight: 6 },
  },
  raccoon: {
    kind: "npc", name: "a scavenging raccoon", keywords: ["raccoon", "masked scavenger"], desc: "A masked face peers over nimble paws. It seems especially interested in anything that might once have held food.",
    stats: stats(10, 8, 14, 10, 8), skills: skills({ hearing: 5, perception: 4, stealth: 4 }),
    npc: { role: "prey", temper: "defensive", moralCode: "feral", threatResponse: "flee", skittish: true, personality: { bravery: 0.25, wanderlust: 0.95, greed: 0.8 }, attack: { damage: "1d3", verb: "bites", styles: ["stab"] }, idle: ["turns a discarded lid over in its paws", "rummages beneath a loose panel", "freezes with a scrap of food halfway to its mouth"] },
    attrs: { yields: { raw_meat: 1, hide: 1, bone: 1 }, weight: 9 },
  },
  elk: {
    kind: "npc", name: "an elk", keywords: ["elk", "wapiti"], desc: "A large elk stands among the young trees. It raises its head at the sound of footsteps and leaves plenty of space between itself and the ruins.",
    stats: stats(34, 17, 12, 16, 6), skills: skills({ hearing: 6, perception: 5, athletics: 4 }),
    npc: { role: "prey", temper: "passive", moralCode: "feral", threatResponse: "flee", skittish: true, personality: { bravery: 0.3, sociability: 0.2 }, attack: { damage: "1d8", verb: "kicks", styles: ["bash"] }, idle: ["turns one ear toward a distant sound", "strips leaves from a low branch", "stamps once and watches the treeline"] },
    attrs: { yields: { raw_meat: 7, hide: 3, bone: 3 }, weight: 230 },
  },
  crow: {
    kind: "npc", name: "a crow", keywords: ["crow", "crows", "black bird"],
    desc: "A glossy black crow studies the ground, then you, as though comparing the chances of finding a meal.",
    stats: stats(3, 3, 16, 6, 9), skills: skills({ perception: 5, hearing: 4 }),
    npc: { role: "prey", temper: "passive", moralCode: "feral", threatResponse: "flee", skittish: true,
      personality: { bravery: 0.15, sociability: 0.7 }, attack: { damage: "1d2", verb: "pecks", styles: ["stab"] },
      idle: ["tilts its head to study a loose scrap", "hops twice and spreads its wings", "wipes its beak against the ground"] },
    attrs: { yields: { raw_meat: 1, feather: 2 }, weight: 0.5 },
  },
  gray_squirrel: {
    kind: "npc", name: "a gray squirrel", keywords: ["squirrel", "gray squirrel", "grey squirrel"],
    desc: "A gray squirrel with a ragged, extravagant tail pauses over a half-dug cache. Its front paws are dusted with earth.",
    stats: stats(2, 2, 18, 5, 5), skills: skills({ stealth: 5, athletics: 5, hearing: 4 }),
    npc: { role: "prey", temper: "passive", moralCode: "feral", threatResponse: "flee", skittish: true,
      personality: { bravery: 0.05 }, attack: { damage: "1d2", verb: "nips", styles: ["stab"] },
      idle: ["flicks its tail and freezes", "tests the ground with its nose", "rubs its forepaws across its whiskers"] },
    attrs: { yields: { raw_meat: 1, hide: 1 }, weight: 0.5 },
  },
  canada_goose: {
    kind: "npc", name: "a Canada goose", keywords: ["goose", "geese", "canada goose"],
    desc: "A broad brown goose with a black neck and white chin strap. It watches the path with the confidence of something that considers it private property.",
    stats: stats(7, 7, 11, 9, 4), skills: skills({ perception: 3, hearing: 3 }),
    npc: { role: "prey", temper: "defensive", moralCode: "feral", threatResponse: "retaliate", skittish: true,
      personality: { bravery: 0.45, sociability: 0.8 }, attack: { damage: "1d3", verb: "buffets", styles: ["bash"] },
      idle: ["pulls at a tuft of grass", "stretches one wing and folds it", "watches the path with its neck held high"] },
    attrs: { yields: { raw_meat: 2, feather: 3 }, weight: 5 },
  },
  great_horned_owl: {
    kind: "npc", name: "a great horned owl", keywords: ["owl", "great horned owl", "horned owl"],
    desc: "A heavy mottled owl with raised ear tufts and yellow eyes. Even its smallest movement seems carefully measured.",
    stats: stats(5, 6, 17, 7, 7), skills: skills({ hearing: 7, perception: 6, stealth: 6 }),
    npc: { role: "predator", temper: "defensive", moralCode: "feral", threatResponse: "flee", skittish: true,
      personality: { bravery: 0.2, sociability: 0.1 }, attack: { damage: "1d3", verb: "rakes with its talons", styles: ["slash"] },
      idle: ["turns its head toward a distant rustle", "draws its feathers tight", "opens its yellow eyes and watches"] },
    attrs: { yields: { raw_meat: 1, feather: 3 }, weight: 2 },
  },
  ...FRONTIER_NPCS,
  ...ORCHARD_NPCS,
  ...REEDBANK_NPCS,
  ...ENEMY_NPCS,
  ...ROADSIDE_ADVERSARIES,
};

export type EncounterHabitat = "settlement" | "road" | "industrial" | "water" | "wild" | "ruins";
export const NPC_HOMES: Record<string, { area: string; habitats: EncounterHabitat[]; wildlife?: number; respawnMinutes?: number }> = {
  salvage_mechanic: { area: "main_street", habitats: ["industrial", "road"] },
  itinerant_tailor: { area: "school_yard", habitats: ["settlement", "road"] },
  camp_cook: { area: "barge_hall", habitats: ["settlement", "water"] },
  herbalist: { area: "church", habitats: ["settlement", "wild"] },
  radio_tinker: { area: "signal_box", habitats: ["industrial", "road"] },
  caravan_guard: { area: "i_rest_stop", habitats: ["settlement", "road"] },
  trail_ranger: { area: "fields", habitats: ["wild"] },
  traveling_courier: { area: "i_motel", habitats: ["settlement", "road", "water"] },
  homesteader: { area: "pump_yard", habitats: ["settlement", "wild", "water"] },
  scrap_prospector: { area: "siding", habitats: ["industrial", "ruins"] },
  rust_scout: { area: "i_offramp", habitats: ["road", "industrial"] },
  road_marauder: { area: "i_onramp", habitats: ["road"] },
  bridge_extortionist: { area: "under_bridge", habitats: ["water", "road"] },
  outlaw_hunter: { area: "mall_roof", habitats: ["wild", "ruins"] },
  depot_looter: { area: "rail_yard", habitats: ["industrial", "ruins"] },
  pickpocket: { area: "main_street", habitats: ["road", "ruins"] },
  ash_preacher: { area: "crypt", habitats: ["ruins"] },
  coyote: { area: "drowned_mall", habitats: ["wild", "ruins"], wildlife: 3 },
  red_fox: { area: "water_tower", habitats: ["wild"], wildlife: 3 },
  raccoon: { area: "school_roof", habitats: ["ruins", "water"], wildlife: 4 },
  elk: { area: "fields", habitats: ["wild"], wildlife: 2 },
  crow: { area: "school_yard", habitats: ["ruins", "wild"], wildlife: 5 },
  gray_squirrel: { area: "ditch_orchard", habitats: ["wild"], wildlife: 5 },
  canada_goose: { area: "reeds", habitats: ["water"], wildlife: 4 },
  great_horned_owl: { area: "water_tower", habitats: ["wild", "ruins"], wildlife: 2 },
  ...FRONTIER_HOMES,
  ...ORCHARD_HOMES,
  ...REEDBANK_HOMES,
  rattlesnake: { area: "water_tower", habitats: ["wild", "ruins"], wildlife: 1, respawnMinutes: 720 },
  ...ENEMY_HOMES,
  ...ROADSIDE_ADVERSARY_HOMES,
};

const NPCS_BY_AREA = new Map<string, string[]>();
for (const [template, home] of Object.entries(NPC_HOMES)) {
  const residents = NPCS_BY_AREA.get(home.area) ?? [];
  residents.push(template); NPCS_BY_AREA.set(home.area, residents);
}

/** Append these after existing spawners: saved population/cooldown keys use their indices. */
export function additionalNpcSpawns(area: string): Spawner[] {
  return (NPCS_BY_AREA.get(area) ?? []).map(template => {
    const home = NPC_HOMES[template]!;
    return {
      template, max: 1, respawnMinutes: home.respawnMinutes ?? (home.wildlife ? 120 : NEW_NPCS[template]!.npc!.temper === "aggressive" ? 150 : 240),
      ...(home.wildlife ? { wildlife: { capacity: home.wildlife } } : {}),
    };
  });
}
const NAMES = ["Ada", "Bex", "Cleo", "Dara", "Emil", "Finch", "Gus", "Hollis", "Idris", "Joss", "Kit", "Len", "Mina", "Nell", "Orin", "Petra", "Reed", "Sana", "Teo", "Vale"];
export const NPC_VARIETY: Record<string, VarietyTable> = Object.fromEntries(Object.entries({ ...NEW_NPCS, ...RANKED_ENEMIES }).map(([id, npc]) => [id, {
  noun: npc.name.replace(/^(a|an) /, ""),
  looks: NPC_HOMES[id]?.wildlife ? [["young", "watchful", "lean", "mud-streaked", "wary"]] : [["tall", "stocky", "wiry", "slight"], ["weathered", "freckled", "grey-haired", "sunburnt"]],
  ...(NPC_HOMES[id]?.wildlife ? {} : { namedChance: 0.65, names: NAMES }),
}]));
