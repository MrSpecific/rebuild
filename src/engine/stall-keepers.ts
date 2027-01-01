/**
 * The people who keep stalls in the big marketplaces, each with one line of goods. Where they stand is in
 * src/world/markets.ts; how much of their line is out on a given day is trader-stock.ts.
 *
 * `attrs.stall` is what the stall is called when there are several to choose from.
 */
import type { Template } from "./content";
import { DEFAULT_CONFIG } from "./config";
import { wareKind, type WareKind } from "./listing";
import type { Skill } from "./types";
import { VARIETY } from "./variety";

interface Stall {
  name: string; keywords: string[]; desc: string; stall: string;
  /** What's sold: whole kinds of thing, anything whose id matches, and never what `not` matches. */
  kinds?: WareKind[]; ids?: RegExp; not?: RegExp;
  skill: [Skill, number]; bravery: number; sociability: number; greed: number;
  talk: string[]; idle: string[]; carries: string[];
  /** What they're never without. */
  basics?: string[];
}

const STALLS: Record<string, Stall> = {
  mk_fishmonger: {
    name: "a fishmonger", keywords: ["fishmonger", "fish seller"], stall: "Fish",
    desc: "Rubber apron, red hands, and a knife worn thin with sharpening. {Subject} {verb:keeps|keep} the day's catch under wet sacking and the smoked fish on a rack above it.",
    ids: /^fish$|^smoked_fish|^canned_(?:sardines|tuna|mackerel)$|reed_smoked|chowder|smoked_fish_pot|barley_fish|fish_barley|tuna_cakes|preserving_salt|fishing_|fish_hook|fish_trap|^fish_spear$|^fly_rod$|^cane_pole$|^worms$|^cut_bait$|^cured_roe$|^spinner_lure$|^(?:dry|streamer)_fly$|cork_float|bank_handline|net_mending|oilskin/,
    skill: ["survival", 5], bravery: 0.6, sociability: 0.8, greed: 0.5,
    talk: ["\"If it's under the sacking it came in this morning. If it's on the rack it'll keep a month.\"", "\"Smell it first. I'd think less of you if you didn't.\"", "\"No boats yesterday, so that's all there is. Ask me again tomorrow.\"", "\"I sell hooks as well. Doesn't do me any good if you catch your own, but there it is.\""],
    idle: ["wets down a piece of sacking", "guts a fish without looking at it", "shoos a gull off the rack"], carries: ["knife", "oilskin_smock"], basics: ["fish", "reed_smoked_fish"],
  },
  mk_greengrocer: {
    name: "a greengrocer", keywords: ["greengrocer", "grocer", "vegetable seller"], stall: "Greens and fruit",
    desc: "Soil under the nails and a pencil behind one ear. The boxes are stacked so the best of everything faces out, and {subject} {verb:turns|turn} the bruised ones over when somebody looks away.",
    ids: /^(?:orchard_apple|orchard_pear|orchard_plums|blackberries|carrot|beet|onion|cabbage|garden_peas|winter_squash|radish|turnip|leek|kale|potato|watercress|cultivated_mushrooms|egg|honey|dawnleaf)$|_seeds$|gathering_basket/,
    skill: ["survival", 5], bravery: 0.4, sociability: 0.9, greed: 0.4,
    talk: ["\"Whatever's in front is what's coming out of the ground this week. I don't choose it.\"", "\"The ugly ones taste the same. I'd let you have those for less, if you ask nicely.\"", "\"Take seeds as well. I'd sooner have neighbors who grow things.\"", "\"Everybody wants tomatoes. Everybody can want them till August.\""],
    idle: ["turns a bruised apple to face the back", "sprinkles water over a box of greens", "chalks a price, rubs it out and chalks it again"], carries: ["orchard_apple", "gathering_basket"], basics: ["onion", "carrot", "cabbage"],
  },
  mk_dry_goods: {
    name: "a dry-goods seller", keywords: ["dry-goods seller", "dry goods", "grain seller"], stall: "Dry goods",
    desc: "A set of brass scales, a row of lidded buckets, and flour to the elbows. {Subject} {verb:weighs|weigh} everything twice, once for {reflexive} and once where you can see it.",
    ids: /^grain$|(?:^|_)crackers$|buckwheat$|millet$|^red_lentils|split_peas|barley_grits|couscous$|^dried_|^canned_|ration_pack|powdered_milk|paprika|cumin|kernels|peanut|trail_mix|^oat_b|granola|coffee|_tea$|vinegar|salt$|cand(?:y|ies)|chocolate_bar|energy_bar/,
    not: /canned_(?:coffee|latte)|bottled_/,
    skill: ["bartering", 5], bravery: 0.45, sociability: 0.7, greed: 0.6,
    talk: ["\"Bring your own bag if you've got one. If you haven't, that's a trade as well.\"", "\"Watch the needle, not me. That's what it's there for.\"", "\"No weevils. I sieve it. If you find one, it followed you in.\"", "\"The tins are whatever comes through. I don't get asked.\""],
    idle: ["levels off a scoop with one finger", "taps the scales until the needle settles", "brushes flour from a sleeve, and spreads it"], carries: ["grain", "canned_food"], basics: ["grain", "crackers"],
  },
  mk_old_clothes: {
    name: "an old-clothes seller", keywords: ["old-clothes seller", "clothes seller", "clothier"], stall: "Old clothes",
    desc: "{Subject} {verb:wears|wear} three coats, all of them for sale. Behind {object} there's a rail of shirts, a heap of boots tied in pairs, and a mirror with a crack across it.",
    kinds: ["clothing"], ids: /satchel|belt_pouch|daypack|courier_bag|canvas_duffel|denim_jacket|motorcycle_jacket|padded_mittens|work_trousers|wool_blanket|sewing_kit|sewing_thread|fabric_patch|bath_towel/, not: /ghillie|respirator/,
    skill: ["crafting", 4], bravery: 0.35, sociability: 0.95, greed: 0.5,
    talk: ["\"Try it on. There's a mirror. Stand to the left of the crack.\"", "\"I wash everything. I don't ask where it's been, and I'd suggest you don't either.\"", "\"Boots go first, coats go second. Come back in June and I'll be selling you hats.\"", "\"That one had a good owner. You can tell by the elbows.\""],
    idle: ["holds a coat up to the light, looking for holes", "matches a boot with another boot", "takes off a coat, and puts on a different one"], carries: ["sewing_kit", "wool_scarf"],
  },
  mk_hardware: {
    name: "a hardware seller", keywords: ["hardware seller", "ironmonger", "tool seller"], stall: "Hardware",
    desc: "Everything on the blanket is laid out by size and squared to the edge. {Subject} {verb:straightens|straighten} a wrench you didn't touch, and {verb:nods|nod} at you to go ahead.",
    kinds: ["tools"], ids: /hammer|hatchet|splitting_axe|mallet|sledge|metal_plate|fasteners|rubber_sheet|padlock|brass_rivets|steel_buckle|copper_coil|glass_jar|cork_sheet|_paint$|tool_belt|makers_roll|canvas_tool_roll|carpenters_pencil|work_gloves/, not: /silencer|scope|sight|apothecary|still$|crock|binoculars|bowstring|gun_/,
    skill: ["crafting", 6], bravery: 0.55, sociability: 0.5, greed: 0.5,
    talk: ["\"Pick it up. Swing it. Mind who's behind you.\"", "\"I sell the ones I'd use. The others I melt, or give to my brother-in-law.\"", "\"Fasteners by the handful. I'm not counting them, and neither should you.\"", "\"Put it back where it was, please. No. Where it was.\""],
    idle: ["squares a wrench to the edge of the blanket", "oils a hinge that isn't attached to anything", "sorts bolts by eye into two tins"], carries: ["claw_hammer", "fasteners"], basics: ["fasteners"],
  },
  mk_arms: {
    name: "an arms dealer", keywords: ["arms dealer", "gun seller", "weapons dealer"], stall: "Arms",
    desc: "The guns are chained to the table and the ammunition is on the other side of it. {Subject} {verb:watches|watch} your hands the whole time, and {verb:is|are} perfectly pleasant about it.",
    kinds: ["weapons", "ammo"], ids: /gun_oil|gun_cleaning|holster|whetstone|bowstring|silencer|ballistic_vest|kevlar|combat_helmet|padded_vest|red_dot|rifle_scope/, not: /pruning|mallet|claw_hammer|sledge|_maul|splitting/,
    skill: ["marksmanship", 6], bravery: 0.85, sociability: 0.45, greed: 0.65,
    talk: ["\"It's not loaded. You'd treat it like it was anyway, wouldn't you? Good.\"", "\"I've got rounds for some of these. Buy the gun that fits the rounds, not the other way round.\"", "\"No, you can't try it here. Everybody asks.\"", "\"I don't sell to people who are shouting. Come back when you're not.\""],
    idle: ["checks a chain without looking down", "wipes a fingerprint off a slide", "counts a row of cartridges with one finger"], carries: ["gun_oil", "bandage"], basics: ["ammo_9mm", "ammo_12g", "knife"],
  },
  mk_remedies: {
    name: "a remedy seller", keywords: ["remedy seller", "chemist", "druggist"], stall: "Remedies",
    desc: "A folding table, a clean cloth, and rows of small brown bottles with handwritten labels. A card says what each one's for. A smaller card says what it isn't.",
    kinds: ["medicine"], ids: /medicinal_herbs|yarrow|dawnleaf|duskroot|silvermoss|herbal_essence|herbal_tea|washing_soap|medical_roll|medical_haversack|glass_jar/,
    skill: ["medicine", 6], bravery: 0.4, sociability: 0.75, greed: 0.35,
    talk: ["\"Tell me what hurts, and I'll tell you if I've got anything for it. Sometimes I haven't.\"", "\"The dates on the packets are a suggestion. I've crossed out the ones that weren't.\"", "\"If you're bleeding, that isn't a remedy, that's a bandage. End of the table.\"", "\"I won't sell you two of those at once. You can come back tomorrow and be annoyed with me again.\""],
    idle: ["rewrites a label in smaller letters", "holds a bottle up to the light and shakes it", "counts tablets into a twist of paper"], carries: ["bandage", "herbal_tea"], basics: ["bandage"],
  },
  mk_bottles: {
    name: "a bottle seller", keywords: ["bottle seller", "wine seller", "drinks seller"], stall: "Bottles",
    desc: "Crates with straw in them, and glass necks sticking up out of the straw. {Subject} {verb:has|have} a corkscrew on a string, three small cups, and a good deal of patience.",
    kinds: ["alcohol", "drinks"], not: /canteen|protein/,
    skill: ["bartering", 5], bravery: 0.5, sociability: 0.95, greed: 0.55,
    talk: ["\"There's a cup out if you want to taste. A taste is the size of the cup. I've had to explain that.\"", "\"Empties back, please. I pay for them. Not much.\"", "\"Half of this survived because nobody liked it. I've come round to some of them.\"", "\"The labels are right. The years on the labels, I couldn't swear to.\""],
    idle: ["tucks straw around a bottle", "rinses three small cups, and lines them up again", "reads a label at arm's length"], carries: ["glass_jar", "lager"], basics: ["lager"],
  },
  mk_lamps: {
    name: "a lamp and radio seller", keywords: ["lamp seller", "radio seller", "electrician"], stall: "Lamps and radios",
    desc: "Wires hang off everything. One radio's on, very low, turned to a voice reading out numbers, and {subject} {verb:tilts|tilt} {their} head at it now and then while {subject} {verb:talks|talk}.",
    kinds: ["lights", "radios"], ids: /battery|copper_coil|led_module|solar_charger|laptop|data_stick|screwdriver_set|lighter|road_flare|jar_lamp/,
    skill: ["crafting", 6], bravery: 0.4, sociability: 0.6, greed: 0.5,
    talk: ["\"It works. I'll switch it on for you. I won't leave it on for you.\"", "\"Batteries are dear because everyone who sells me one tells me it's full.\"", "\"The numbers? I don't know. They've been reading them for three years. I find it restful.\"", "\"Oil if you're staying put, batteries if you aren't. That's all there is to it, really.\""],
    idle: ["touches two wires together and looks pleased", "turns a radio down by a hair", "trims a wick with nail scissors"], carries: ["battery_cells", "screwdriver_set"], basics: ["battery_cells", "lamp_oil"],
  },
  mk_curios: {
    name: "a curio seller", keywords: ["curio seller", "junk seller", "bric-a-brac seller"], stall: "Odds and ends",
    desc: "A rug covered in things that used to matter to somebody. {Subject} {verb:knows|know} a story about each of them and {verb:doesn't|don't} mind which one you believe.",
    kinds: ["other", "reading"], ids: /_dye$|binoculars|zippo|harmonica|tin_whistle|grooming|camp_kettle|iron_skillet|round_buckler|game_call|chalk|woven_coverlet|waxed_cape|patchwork_hood|firecrackers|candies|lemon_drops|caramel|wicker_pack/,
    skill: ["persuasion", 6], bravery: 0.4, sociability: 1, greed: 0.45,
    talk: ["\"That belonged to a sea captain. Or a dentist. One of them had the other's coat on.\"", "\"You don't need it. Nobody ever needed it. That's what's nice about it.\"", "\"It plays, if you can. I can't, so it's been very quiet.\"", "\"I'll buy most things. I've got a weakness. I've also got a rug to fill.\""],
    idle: ["polishes something with no obvious purpose", "winds up a toy and lets it walk off the rug", "swaps two things round, and looks at them again"], carries: ["harmonica", "data_stick"],
  },
};

const NAMES = ["Agnes", "Barney", "Corrie", "Dot", "Elio", "Fern", "Gil", "Hattie", "Ines", "Jonas", "Kaz", "Lou", "Maeve", "Ned", "Oona", "Percy", "Ros", "Silas", "Thea", "Vic", "Winnie", "Yusuf"];

const skills = ([skill, level]: [Skill, number]) => ({ [skill]: { xp: DEFAULT_CONFIG.progression.skillXpStep * level * (level + 1) / 2 } });

/** After everybody else's wares are known: each stall takes its line from all that's sold anywhere by ordinary traders. */
export function registerStalls(templates: Record<string, Template>): void {
  const all = [...new Set([...["scavenger", "camp_cook", "herbalist", "toolsmith", "river_outfitter", "seed_keeper", "itinerant_tailor"]
    .flatMap((id) => (templates[id]?.attrs?.sells as string[] | undefined) ?? []), "fish", "egg"])].filter((id) => templates[id]?.item);
  for (const [id, x] of Object.entries(STALLS)) {
    const sells = all.filter((ware) => (x.kinds?.includes(wareKind(ware)) || x.ids?.test(ware)) && !x.not?.test(ware));
    // Looks and usually a name, so the fishmonger in Astoria isn't the one in Seattle, and neither is the fish.
    VARIETY[id] = { noun: x.name.replace(/^an? /, ""), names: NAMES, namedChance: 0.75,
      looks: [["tall", "stocky", "wiry", "slight", "broad"], ["weathered", "freckled", "grey-haired", "sunburnt", "bearded", "sharp-eyed"]] };
    templates[id] = {
      kind: "npc", name: x.name, keywords: x.keywords, desc: x.desc,
      stats: { hp: 17, maxHp: 17, str: 11, agi: 11, end: 12, wits: 14 }, skills: skills(x.skill),
      npc: { role: "trader", temper: x.bravery > 0.7 ? "defensive" : "passive", moralCode: "pragmatic", threatResponse: x.bravery > 0.7 ? "guard" : "flee", roams: false, baseOpinion: 5,
        personality: { bravery: x.bravery, sociability: x.sociability, greed: x.greed }, talk: x.talk, idle: x.idle },
      inventory: x.carries.filter((ware) => templates[ware]),
      // Beer goes on every food stall otherwise (economy.ts), and these keep to their line.
      attrs: { catalogTalk: true, faction: "independent", stall: x.stall, ...(x.basics ? { basics: x.basics } : {}), sells, beerSelectionV1: true },
    };
  }
}
