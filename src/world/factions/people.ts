// The factions' people, what they carry, and the jobs they give. Several of these jobs can be
// finished more than one way (QuestDef.endings): the reply that hands it in says which. Nobody
// here is lying about why they want it, and somebody always pays.

import type { Template } from "../../engine/content";
import type { CharacterDef, DialogNode, DialogOption } from "../../engine/dialog";
import type { QuestDef } from "../../engine/quests";
import { person, questBranch, type Person, type QuestLines } from "../portland/characters";

const stats = (hp: number, str = 10, agi = 10, end = 10, wits = 10) => ({ hp, maxHp: hp, str, agi, end, wits });
const RIFLES = { chance: 0.75, guns: ["ruger_mini14", "ruger_american"], rounds: [5, 12] as [number, number] };

type Npc = NonNullable<Template["npc"]>;
export const npc = (name: string, keywords: string[], desc: string, st: ReturnType<typeof stats>, is: Npc, more: Partial<Template> = {}): Template =>
  ({ kind: "npc", name, keywords, desc, stats: st, npc: is, ...more });

export const FACTION_TEMPLATES: Record<string, Template> = {
  // ---------------- Things ----------------
  cont_cold_box: {
    kind: "item", name: "a humming cold box", keywords: ["cold box", "box", "vaccine", "medicine"],
    desc: "White plastic, frosted at the seams, with a green light on the lid and a battery that says 61%. The label reads KEEP BELOW 8 C, 200 DOSES, and under that, in ballpoint, 'measles, please hurry'.",
    item: { weight: 4, value: 0 }, attrs: { tags: ["medical"] },
  },
  cont_orders: {
    kind: "item", name: "a strip of teletype orders", keywords: ["orders", "strip", "teletype"],
    desc: "Nine orders from a mountain a thousand miles away. Hold the airfield. Extend registration. Every name on the roll is to be told that they are not forgotten. The capital R sits a little high in all of them, the way it does on the typewriter in the Administrator's office.",
    item: { weight: 0.1, value: 0 }, attrs: { tags: ["flammable"] },
  },

  // ---------------- The Continuity ----------------
  cont_regular: npc("a Continuity soldier", ["continuity", "soldier", "regular", "guard"],
    "A pressed uniform, three sizes of mend in it, and boots you could shave in. A name tape, a flag, and a face that hasn't been asked a question in a long time.",
    stats(18, 13, 11, 13, 10),
    { temper: "defensive", role: "guard", moralCode: "honorable", attack: { damage: "1d8", verb: "drives a rifle butt into", styles: ["bash"] },
      talk: ["\"Card? No? Then it's sunrise to noon, same as everybody.\"", "\"My oath hasn't got an end date on it. I looked.\"", "\"Two meals and a cot, and my kids learn to read. You tell me where else.\"", "\"We don't take anybody who won't be better off. That's what they tell us.\""],
      loot: ["ration_pack", "bandage"] },
    { wear: "ballistic_vest", sidearm: RIFLES, inventory: ["ration_pack"], attrs: { faction: "continuity", weight: 80 } }),
  cont_family: npc("a soldier's family", ["family", "families", "parent", "kids"],
    "A tired parent with a child on one hip and another holding on behind. They have clean collars. They look at the hangar door each time it opens.",
    stats(8, 9, 10, 9, 11),
    { temper: "passive", role: "survivor", moralCode: "peaceful", threatResponse: "flee",
      talk: ["\"We're not supposed to say it's cold. So I'll say it's bracing.\"", "\"He writes the letters. For the ones who don't come back. He asks me if they sound real.\"", "\"Out there my eldest had a cough for a year. In here it was gone in a week. I don't ask about the fence.\""] },
    { attrs: { faction: "continuity", weight: 60 } }),
  cont_clerk: npc("the registrar", ["registrar", "clerk"],
    "Sleeve garters, two pairs of glasses, and ink to the second knuckle. They look up at every person as if this might be the one who fills it in properly.",
    stats(9, 8, 10, 9, 14),
    { temper: "passive", role: "survivor", moralCode: "honorable", roams: false,
      talk: ["\"Name, date of birth, trade, next of kin. Leave the last one if you need to. People do.\"", "\"Forty-one thousand, two hundred and six. That's everyone I've written down who was alive when I did it.\""] },
    { attrs: { faction: "continuity", quests: ["fac_blank_cards"], weight: 65 } }),
  cont_quartermaster: npc("the quartermaster", ["quartermaster", "stores"],
    "Shirtsleeves, reading glasses on a cord, a ring of keys and a pencil worn to a stub. They have the permanent wince of somebody doing subtraction.",
    stats(13, 11, 9, 11, 14),
    { temper: "defensive", role: "trader", moralCode: "honorable", roams: false,
      talk: ["\"I can tell you what's in there to the gram. I can tell you who isn't getting it, too, by name. That's the job.\"", "\"Everything's for somebody. That's what a store is.\""] },
    { attrs: { faction: "continuity", quests: ["fac_cold_box"], weight: 75, sells: ["ration_pack", "canned_soup", "water_bottle", "bandage", "first_aid_kit", "wool_blanket", "sleeping_bag", "canteen", "battery_cells", "led_flashlight", "ammo_556", "ammo_9mm", "military_rucksack", "ballistic_vest"] } }),
  cont_administrator: npc("Administrator Voss", ["administrator", "voss"],
    "A small neat person in a suit that's been turned at the cuffs. A flag pin. The hand that isn't writing is holding on to the edge of the desk.",
    stats(11, 8, 9, 10, 16),
    { temper: "passive", role: "survivor", moralCode: "honorable", roams: false,
      talk: ["\"History will be very hard on me. I'm trying to make sure there's somebody left to write it.\"", "\"I was fourth deputy for grants. There were nineteen people ahead of me. I kept waiting for one of them to come in.\""] },
    { attrs: { faction: "continuity", weight: 62 } }),
  cont_warrant: npc("the warrant officer", ["warrant officer", "warrant", "officer"],
    "Grey crew cut, slippers with a uniform, a mug that says WORLD'S OKAYEST GRANDPARENT. They've been in charge of Depot Nine for two years, and have beaten themselves at chess about six hundred times.",
    stats(15, 12, 9, 12, 14),
    { temper: "defensive", role: "guard", moralCode: "honorable", roams: false, attack: { damage: "1d6", verb: "swings a ledger at", styles: ["bash"] },
      talk: ["\"Convoy Four's a bit behind.\" They move a bishop. \"Traffic, probably.\"", "\"If I give it to one, I have to say why I didn't give it to the last one. She had a baby with her.\""] },
    { attrs: { faction: "continuity", weight: 85 } }),

  // ---------------- The Canadians ----------------
  can_sailor: npc("a Canadian sailor", ["canadian", "sailor", "guard"],
    "Blue coveralls, a red leaf at the shoulder, a wool hat somebody knitted, and a rifle slung so far round the back it'd take a week to reach.",
    stats(16, 12, 12, 12, 11),
    { temper: "defensive", role: "guard", moralCode: "peaceful", attack: { damage: "1d6", verb: "shoves a rifle stock at", styles: ["bash"] },
      talk: ["\"If you've got a weapon, could you pop it on a peg? Thanks. It's not you. It's everybody.\"", "\"We can't get involved. I say it in my sleep. My bunkmate's asked me to stop.\"", "\"Two years, seven months. It was meant to be six weeks. My cat'll have a new family.\""] },
    { sidearm: { chance: 0.6, guns: ["ruger_american"], rounds: [5, 10] as [number, number] }, attrs: { faction: "canada", weight: 75 } }),
  can_surgeon: npc("the ship's surgeon", ["surgeon", "doctor", "medic"],
    "Rolled sleeves, a paper hat, clogs. They're holding a clipboard in their teeth so as to have both hands for somebody else's elbow.",
    stats(12, 10, 13, 11, 16),
    { temper: "passive", role: "survivor", moralCode: "peaceful", roams: false,
      talk: ["\"Sit. Not there, he's infectious. Not there either. There.\"", "\"I've got needles, hands and two hundred cots' worth of patience. What I haven't got is anything to put in the needles.\""] },
    { attrs: { faction: "canada", weight: 65 } }),
  can_commander: npc("Lieutenant-Commander Osei", ["commander", "osei", "lieutenant"],
    "A navy sweater out at the elbows and a very straight back. They listen with their whole face, and write down what you say as if somebody were going to read it.",
    stats(15, 11, 11, 12, 15),
    { temper: "defensive", role: "guard", moralCode: "peaceful", roams: false, attack: { damage: "1d4", verb: "shoves" },
      talk: ["\"I'm permitted to observe, to treat, and to regret. I'm getting very good at the third one.\"", "\"Every side has asked me to pick theirs. They're usually right, too. That's what's so tiring.\""] },
    { attrs: { faction: "canada", quests: ["fac_quiet_river"], weight: 72 } }),

  // ---------------- The Workers' Council ----------------
  council_picket: npc("a shipyard picket", ["picket", "shipyard", "docker", "guard"],
    "A donkey jacket, a red armband, a pipe wrench carried like an umbrella. Arms from forty years of lifting things that other people owned.",
    stats(17, 14, 10, 14, 11),
    { temper: "defensive", role: "guard", moralCode: "honorable", attack: { damage: "1d8", verb: "swings a pipe wrench at", styles: ["bash"] },
      talk: ["\"You looking for work? You don't look like you're looking for work.\"", "\"I had the night shift, then a meeting, then a meeting about the meeting. Morning.\"", "\"Nobody's hungry here. You know what that took? Arithmetic. Nobody writes songs about arithmetic. Well. One.\""], loot: ["bent_bar", "bandage"] },
    { wield: "pipe", wear: "canvas_coat", attrs: { faction: "council", weight: 88 } }),
  council_chair: npc("Dolores Quill", ["quill", "dolores", "chair"],
    "Seventy if they're a day, five feet tall, a welder's burns up both forearms and a gavel made from a bollard pin. Whoever's chair this week, it always seems to be Quill.",
    stats(12, 11, 9, 13, 16),
    { temper: "defensive", role: "guard", moralCode: "honorable", roams: false, attack: { damage: "1d6", verb: "brings a gavel down on", styles: ["bash"] },
      talk: ["\"Through the chair, please. I'm the chair. Go on.\"", "\"They call us communists. I've been called worse by better. I've been called worse by my sister.\""] },
    { attrs: { faction: "council", quests: ["fac_night_shift_flour"], weight: 58 } }),
  council_storekeeper: npc("the mess steward", ["mess steward", "steward"],
    "An apron with a slide rule in the pocket. They fill every plate to the same line without looking, and have been known to stop a queue over a bean.",
    stats(14, 12, 10, 12, 14),
    { temper: "defensive", role: "trader", moralCode: "honorable", roams: false,
      talk: ["\"One plate, one shift. If you're short, there's the jar. I never see who uses the jar. I've got a very bad neck.\"", "\"Tools, work clothes, welding gear. Fair price. We voted on it. It took a week.\""] },
    { attrs: { faction: "council", weight: 80, sells: ["claw_hammer", "hatchet", "bolt_cutters", "multitool", "crowbar", "repair_kit", "fasteners", "metal_plate", "nails", "work_gloves", "hiking_boots", "pdx_welding_leathers", "pdx_rivet_hammer", "rope", "canned_lentils", "oat_biscuits"] } }),

  // ---------------- The Commons ----------------
  commons_hand: npc("somebody from the Commons", ["commons", "volunteer", "sweeper"],
    "Patched black jeans, an apron, a broom held at the balance point. It could be for sweeping. It has been, mostly.",
    stats(14, 11, 13, 12, 12),
    { temper: "defensive", role: "guard", moralCode: "peaceful", attack: { damage: "1d6", verb: "swings a broom handle at", styles: ["bash"] },
      talk: ["\"I'm not on the door. There's nobody on the door. I just happen to be standing by it.\"", "\"Eat first. Then you can tell us what's wrong with us.\"", "\"We don't have a leader. We've got a rota, and nobody follows that either.\""] },
    { wield: "makeshift_club", attrs: { faction: "commons", weight: 68 } }),
  commons_cook: npc("Biscuit", ["biscuit", "cook"],
    "Huge, unhurried, a tattoo of a whisk on one forearm and NO GODS on the other, with a line through something underneath. They taste, frown, and put the salt further away from everybody.",
    stats(17, 14, 9, 13, 13),
    { temper: "defensive", role: "survivor", moralCode: "peaceful", roams: false, attack: { damage: "1d6", verb: "swings a skillet at", styles: ["bash"] },
      talk: ["\"Nobody's in charge of this kitchen. Put that spoon down.\"", "\"Four hundred bowls yesterday. I don't count them. I just happened to notice.\""] },
    { attrs: { faction: "commons", weight: 110 } }),
  commons_printer: npc("the printer", ["printer", "forger"],
    "Thin, inky, a jeweller's loupe pushed up into their hair. They look at your face the way other people look at a banknote.",
    stats(10, 9, 14, 9, 15),
    { temper: "passive", role: "survivor", moralCode: "pragmatic", roams: false,
      talk: ["\"I used to do wedding invitations. It's much the same. You're helping people get through a door.\"", "\"The eagle took me a month. I've got quite fond of it.\""] },
    { attrs: { faction: "commons", weight: 58 } }),

  // ---------------- The Redoubt ----------------
  redoubt_rifle: npc("a Redoubt rifle", ["redoubt", "rifle", "guard", "sentry"],
    "Hand-loomed camouflage, a good scope, a bad cough. They've got you placed, measured and allowed for the wind before you've said hello.",
    stats(16, 12, 12, 13, 12),
    { temper: "defensive", role: "guard", moralCode: "honorable", attack: { damage: "1d8", verb: "clubs with a rifle stock at", styles: ["bash"] },
      talk: ["\"Salt, seed, shot, tools. Anything else, we're not home.\"", "\"You people laughed. Fine. I'm not laughing. I'm just saying, you did.\"", "\"I've turned away folk I'd have had to supper. You think I like it? Keep walking.\""], loot: ["jerky", "ammo_308"] },
    { sidearm: { chance: 0.9, guns: ["winchester_94", "ruger_american"], rounds: [6, 14] as [number, number] }, inventory: ["jerky"], attrs: { faction: "redoubt", weight: 78 } }),
  redoubt_marshal: npc("Marshal Tate", ["marshal", "tate"],
    "Long, grey, slow to sit down and slower to speak. A Bible in one coat pocket and seed packets in the other. They're looking past you, at the white fence.",
    stats(18, 13, 11, 14, 14),
    { temper: "defensive", role: "guard", moralCode: "honorable", roams: false, attack: { damage: "1d8", verb: "clubs with a rifle stock at", styles: ["bash"] },
      talk: ["\"I'm not a cruel person. I've been a kind one, and I've got the row of crosses to show for it.\"", "\"Some of them say things about who belongs here. I let them. A man'll dig a better ditch if he's angry. I'm not proud of that.\""] },
    { sidearm: { chance: 1, guns: ["winchester_94"], rounds: [8, 14] as [number, number] }, attrs: { faction: "redoubt", quests: ["fac_thin_the_road"], weight: 82 } }),
  redoubt_storekeeper: npc("the keeper of the cellar", ["cellar keeper", "storekeeper", "keeper"],
    "Cardigan, fingerless gloves, a lamp on a headband. They touch the shelves in passing, the way you'd touch a horse.",
    stats(11, 9, 10, 11, 15),
    { temper: "defensive", role: "trader", moralCode: "honorable", roams: false,
      talk: ["\"First in, first out. Label facing you. That's religion, that is.\"", "\"I can sell what's over the line on the wall. Not a jar under it. Not to my own mother, and she's asked.\""] },
    { attrs: { faction: "redoubt", weight: 66, sells: ["canned_peaches", "canned_food", "jerky", "grain", "tomato_seeds", "corn_seeds", "potato_seeds", "nails", "oil_lantern", "lamp_oil", "ammo_308", "ammo_3030", "ammo_12g", "winchester_94", "insulated_boots", "wool_sweater", "snare_kit", "fish_trap", "cooking_pot"] } }),
  redoubt_grandmother: npc("Nan Okafor", ["nan", "okafor", "grandmother"],
    "An old woman on a suitcase, very upright, with a small boy asleep against her and his sister drawing in the dirt with a stick. She's wearing her good coat. She put it on to be turned away in.",
    stats(8, 7, 8, 9, 14),
    { temper: "passive", role: "survivor", moralCode: "peaceful", threatResponse: "flee", roams: false,
      talk: ["\"Nine days. They bring us soup, you know. The young one at the gate. He puts it down and runs away.\"", "\"The Lord said knock. He didn't say how long.\""] },
    { attrs: { quests: ["fac_sponsor"], weight: 55 } }),

  // ---------------- The Mexican column ----------------
  mex_soldier: npc("a Mexican soldier", ["mexican", "soldier", "sentry", "guard"],
    "A soldier in a worn green uniform and a relief-duty armband. A folded shift roster protrudes from a breast pocket; their attention moves between the road and the waiting vehicles.",
    stats(17, 12, 12, 13, 11),
    { temper: "defensive", role: "guard", moralCode: "peaceful", attack: { damage: "1d8", verb: "drives a rifle butt into", styles: ["bash"] },
      talk: ["\"The kitchen is under the awning. If you're looking for a passenger, ask at the list by the trucks.\"", "\"Please leave this lane clear. We need room to turn the vehicles.\"", "\"If you've come from the south, the scouts would like to hear about the road.\"", "\"I'm waiting for the next shift. There's a book in my pack I'd like to finish.\"", "\"We check the passenger names at every stop. People change trucks to sit with friends, then forget to tell us.\"", "\"I can answer a few questions. The departure schedule has to come from Captain Reyes.\""], loot: ["corn", "bandage"] },
    { sidearm: { chance: 0.6, guns: ["ruger_mini14"], rounds: [5, 10] as [number, number] }, attrs: { faction: "mexico", catalogTalk: true, weight: 74 } }),
  mex_captain: npc("Captain Reyes", ["captain", "reyes"],
    "Dust in the creases, a map case, a child's drawing of a truck folded into their hatband. They talk to you and count the trucks at the same time.",
    stats(18, 12, 12, 14, 15),
    { temper: "defensive", role: "guard", moralCode: "peaceful", roams: false, attack: { damage: "1d8", verb: "drives a rifle butt into", styles: ["bash"] },
      talk: ["\"Our assignment is to arrange transport home. Each stop has brought people who need help here, too.\"", "\"A signed receipt doesn't replace someone's fuel. I have to answer for what we've taken.\"", "\"Ask the passengers what they need before making plans for them. They've had enough decisions made on their behalf.\"", "\"I need a route we can verify and enough fuel to finish it. An optimistic estimate isn't enough.\"", "\"We keep copies of the names we've checked. Someone may come looking after we've left.\"" ] },
    { attrs: { faction: "mexico", quests: ["fac_receipts"], weight: 78 } }),
  mex_cook: npc("Doña Chela", ["chela", "cook"],
    "Sergeant Chela checks a delivery against her kitchen ledger. Her apron is patched at the pocket, and she pauses to answer a volunteer's question before returning to the count.",
    stats(14, 13, 10, 13, 14),
    { temper: "defensive", role: "trader", moralCode: "peaceful", roams: false, attack: { damage: "1d6", verb: "swings a ladle at", styles: ["bash"] },
      talk: ["\"There's a place in the line if you need a meal. Ask before helping; I need to know who's doing which job.\"", "\"Tell us about food you can't eat. We can't always make another dish, but I can tell you what's in this one.\"", "\"We write the stock down after every shift. The next crew shouldn't have to guess.\"", "\"I'm training local cooks to take over when we leave. They know the supplies around here better than I do.\"", "\"I used to keep a notebook of recipes. These days half the pages are delivery times. I'd like to change that.\"" ] },
    { attrs: { faction: "mexico", weight: 84, sells: ["corn", "canned_corn", "canned_tomatoes", "canned_chickpeas", "corn_seeds", "tomato_seeds", "tequila", "coffee_beans", "cooking_pot", "canteen", "water_bottle", "wool_blanket", "sun_hat", "bean_stew"] } }),
};

export const FACTION_QUESTS: Record<string, QuestDef> = {
  fac_cold_box: {
    id: "fac_cold_box", title: "Two Hundred Doses", giver: "cont_quartermaster", returnTo: "The quartermaster is in Hangar One, by the cage.",
    offer: "\"There's a box. It hums. It went into the slough with a truck and two people I knew.\" The quartermaster takes off their glasses. \"Two hundred doses. I've got two hundred and eleven children on the roll. Please don't do that sum in front of anybody.\"",
    reminder: "\"The slough, west of the airport. It'll still be cold. They're good boxes.\"",
    complete: "The quartermaster puts an ear to the lid, then signs for it, then signs again because the first one's smudged. Behind the blankets, somebody has already started calling out names in alphabetical order. They stop at S.",
    objectives: [{ type: "collect", template: "cont_cold_box", count: 1, label: "Find the cold box that went into the Columbia Slough" }],
    rewards: { xp: 110, items: ["first_aid_kit", "ration_pack"], standing: { continuity: 16, canada: -4, commons: -5 }, deed: "brought the Continuity its vaccine" },
    endings: {
      ship: {
        complete: "The surgeon has the lid off and a needle out before you've finished the sentence. \"No list,\" they call down the tent. \"Smallest first.\" By dark it's all gone, and there are children asleep on the benches with a sticker on their sleeve, and some of them have Continuity haircuts.",
        rewards: { xp: 110, items: ["medical_roll", "acetaminophen"], standing: { canada: 16, continuity: -12, commons: 4, council: 3 }, deed: "took the Continuity's vaccine to the hospital tent" },
      },
      kitchen: {
        complete: "Biscuit bangs a pot, once, and the whole room goes quiet. \"Anyone under ten. Anyone who's got one. Go and knock.\" They come in their pyjamas. A hundred and forty get done before the light on the lid turns red. Biscuit stands looking at the sixty that are left. \"We should've had ice,\" they say. \"Why didn't one of us think of ice?\"",
        rewards: { xp: 110, items: ["bean_stew", "pdx_honey"], standing: { commons: 16, continuity: -14, canada: 2 }, deed: "gave the Continuity's vaccine to whoever knocked" },
      },
    },
  },
  fac_blank_cards: {
    id: "fac_blank_cards", title: "A Very Good Eagle", giver: "cont_clerk", returnTo: "The registrar sits at the tables in the Registration Yard.",
    offer: "The registrar lays two ration cards side by side. \"One of these is mine. The other one's better.\" They sound a little hurt. \"Every false one is a meal off somebody's real one. I only want to know where the press is. I haven't asked what happens after. I should think about why I haven't.\"",
    reminder: "\"Good paper, good ink, and somewhere warm to dry them. Somebody has a loft.\"",
    complete: "The registrar writes down the address and blots it. They don't look up. \"Thank you. You'll have a card, of course. A real one.\" In the morning there are two trucks in the warehouse district. The kitchen's serving again by noon, with three fewer to serve it.",
    objectives: [{ type: "visit", area: "pdx_commons_loft", label: "Find where the false cards are printed" }],
    rewards: { xp: 80, items: ["ration_pack", "ration_pack", "canned_soup"], flags: ["cont_card"], standing: { continuity: 18, commons: -35, council: -10, canada: -5 }, deed: "" },
    endings: {
      lie: {
        complete: "\"Across the river,\" the registrar repeats, writing. \"Vancouver.\" They look at the card again, at the ink, which is still a little damp and smells of onions. \"Well. That would be out of our district.\" They close the folder with great care, and put a paperweight on it.",
        rewards: { xp: 80, items: ["ration_pack"], standing: { commons: 8, continuity: 2 }, deed: "" },
      },
      warn: {
        complete: "The printer is already unscrewing the bed of the press. \"Under the floor by four. Loaves on top by five.\" They stop, and find something in a drawer, and hold it out. \"I'd done you one. For if you ever needed it. The eagle came out especially well.\"",
        rewards: { xp: 80, items: ["paper", "marker"], flags: ["cont_card"], standing: { commons: 18, continuity: -8, council: 5 }, deed: "warned the Commons that the trucks were coming" },
      },
    },
  },
  fac_last_orders: {
    id: "fac_last_orders", title: "Nobody on the Line", giver: "pdx_radio_operator", givenBy: "pdx_radio_operator", returnTo: "The radio operator is up in the airport's control tower.",
    offer: "The operator pushes a logbook across. \"The base next door gets orders every day, from command. They tell everyone so. Copy? I've listened on every band there is for four years. Nobody's sending.\" They lower their voice, though there's only you. \"There's a teletype in the Administrator's office. I'd like to know what's printing.\"",
    reminder: "\"The office is up the stair in the yard. Say again if you need it. Over.\"",
    complete: "The operator reads all nine, and then pulls the big microphone across and reads them again, out loud, on every band there is, with the capital R's. When it's done the tower is very quiet. Down on the base one light goes on, and then another. \"They had a right to know,\" the operator says. And after a minute: \"Didn't they? Over.\"",
    objectives: [{ type: "collect", template: "cont_orders", count: 1, label: "Get a look at the orders in the Administrator's office" }],
    rewards: { xp: 150, items: ["ham_handheld", "radio_battery"], standing: { continuity: -30, commons: 14, council: 14, redoubt: 14, canada: -3, vancouver: 6 }, deed: "let everyone know there's nobody giving the Continuity its orders" },
    endings: {
      silence: {
        complete: "The Administrator takes the strip from you, squares the edges, and sits down as if somebody had cut a string. \"The line went dead on a Tuesday. There were three hundred people outside that door, waiting for me to tell them what to do.\" They put the strip in a drawer. \"They get up in the morning because it says to. If you've a better reason to give them, I'd be glad of it. I'd sign it.\"",
        rewards: { xp: 150, items: ["plate_carrier"], flags: ["cont_card"], standing: { continuity: 30, redoubt: -4 }, deed: "" },
      },
    },
  },
  fac_quiet_river: {
    id: "fac_quiet_river", title: "Observers", giver: "can_commander", returnTo: "Osei is in the wardroom of the Nanoose, off Kelley Point.",
    offer: "\"I'm to report on conditions ashore,\" says Osei, \"and I'm not to go ashore. You'll see the difficulty.\" They turn a chart round to face you. \"The base. The kitchens. The shipyard. Just tell me how people are. Not what they say. How they are.\"",
    reminder: "\"The Guard base, the Commons, the shipyard. In any order. And eat something, you look like my ensign.\"",
    complete: "Osei writes for a long time. \"Frightened, tired and stubborn,\" they read back. \"All three of them.\" They blot the page. \"It'll go out at nine. I don't know that anybody reads it. But it'll have been written down that somebody asked.\"",
    objectives: [
      { type: "visit", area: "pdx_guard_yard", label: "See how people are at the Guard base" },
      { type: "visit", area: "pdx_commons_kitchen", label: "See how people are at the Commons" },
      { type: "visit", area: "pdx_shipyard_mess", label: "See how people are at the shipyard" },
    ],
    rewards: { xp: 100, items: ["wool_beanie", "pdx_coffee", "binoculars"], standing: { canada: 14 }, deed: "carried news to the Canadian ship" },
  },
  fac_night_shift_flour: {
    id: "fac_night_shift_flour", title: "Night Shift Flour", giver: "council_chair", returnTo: "Dolores Quill is in the Union Hall on Swan Island.",
    offer: "\"Item four.\" Quill doesn't need the paper. \"The oven eats three sacks of grain a week and we've got none. I've ninety people on nights, pouring rail so there can be a train. They'll do it hungry. That's why I don't want them to. All in favour?\" They look at you until your hand goes up.",
    reminder: "\"Three sacks. Item four's still open. It's keeping item five awake.\"",
    complete: "Quill has the sacks weighed, in front of you, and read into the minutes to the ounce. At four in the morning a tin plate gets banged on a rail, and then ninety of them. \"That's thank you,\" says Quill. \"We don't do speeches on nights.\"",
    objectives: [{ type: "collect", template: "grain", count: 3, label: "Bring three sacks of grain for the shipyard's oven" }],
    rewards: { xp: 90, scrap: 12, items: ["multitool", "work_gloves"], standing: { council: 15, continuity: -2 }, deed: "fed the night shift at the shipyard" },
    endings: {
      kitchen: {
        complete: "Biscuit gets an arm round all three sacks at once. \"There's forty kids came in off the Gorge road on Sunday. I'd been putting sawdust in it. I'd been telling them it was rye.\" They stop. \"These have got the shipyard's chalk on them, love. Does Dolores know?\" They look at the forty kids. They open the first sack anyway.",
        rewards: { xp: 90, items: ["bean_stew", "bean_stew", "wool_scarf"], standing: { commons: 15, council: -12 }, deed: "gave the shipyard's flour to the Commons" },
      },
    },
  },
  fac_sponsor: {
    id: "fac_sponsor", title: "A Full Larder", giver: "redoubt_grandmother", returnTo: "Nan Okafor is sitting outside the Redoubt's gate.",
    offer: "\"They've a rule.\" Nan smooths the little boy's hair. \"Somebody has to stand for you, and bring your winter with them: food, and something warm. I've been through my bag twice. It's photographs.\" She laughs, and then has to stop and look at the trees for a bit.",
    reminder: "\"Four tins, they said, and two blankets. The girl's been drawing you one in case you couldn't find it.\"",
    complete: "The marshal counts the tins, and counts the family, and says it to the ground. \"The children. And you, ma'am. We've beds for that.\" Then they look at the boy's chest, and listen to it, and there's a long wait. \"He sleeps in the end house till that's gone. By himself. That's how we lost the others.\" Nan goes in holding two hands. A minute later one of them's taken off her, gently, by somebody wearing gloves.",
    objectives: [
      { type: "collect", template: "canned_food", count: 4, label: "Bring four cans of food" },
      { type: "collect", template: "wool_blanket", count: 2, label: "Bring two wool blankets" },
    ],
    rewards: { xp: 110, usd: 195, items: ["canned_peaches", "canned_peaches", "jerky"], flags: ["redoubt_known"], standing: { redoubt: 16, commons: -2 }, deed: "stood sponsor for a family at the Redoubt" },
    endings: {
      falls: {
        complete: "Nan looks at the gate for a while longer, to be polite about it. Then she stands up, and folds the blankets over her arm. \"Is it far?\" The young one on the gate comes running after you down the hill with a jar of peaches, and pushes it at the girl, and runs back, and nobody up there says one word about it. The lodge keeper puts all three of them in one bed by the stove and says, \"Well, you took your time, love.\"",
        rewards: { xp: 110, usd: 65, items: ["canned_peaches", "wool_scarf"], standing: { commons: 10, canada: 6, redoubt: 2 }, deed: "found a family beds at Multnomah Falls" },
      },
    },
  },
  fac_thin_the_road: {
    id: "fac_thin_the_road", title: "Thin the Road", giver: "redoubt_marshal", returnTo: "Marshal Tate is on the green, inside the Redoubt.",
    offer: "\"Rust Gang's working the road. They got Will Henry's boy, bringing salt.\" The marshal looks at the white fence, at the end of it, where there's room. \"I can send three rifles down there and be three rifles short up here. Or I can ask you. I'm asking.\"",
    reminder: "\"Three of them. I don't need to see anything. I'll take your word. That's worth more up here than you'd think.\"",
    complete: "The marshal nods, and takes their hat off, and puts it on again. \"Half of that gang knocked at this gate once. I keep a count of that, too.\" They reach into a coat pocket. \"Here. It was the boy's. It ought to go on being used.\"",
    objectives: [{ type: "kill", template: "raider", count: 3, label: "Deal with three Rust Gang raiders" }],
    rewards: { xp: 120, items: ["winchester_94", "ammo_3030", "ammo_3030"], flags: ["redoubt_known"], standing: { redoubt: 16, rust_gang: -8, vancouver: 3 }, deed: "cleared raiders off the Gorge road" },
  },
  fac_receipts: {
    id: "fac_receipts", title: "Received with Thanks", giver: "mex_captain", returnTo: "Captain Reyes is with the trucks, up the shoulder from the off-ramp.",
    offer: "\"We have four hundred and six passengers and fuel to move about half of them,\" says Reyes. \"Depot Nine is by the Echo ramp. They've delayed answering our request. I need to know what they actually have.\" They close the map case. \"Check the inventory. Don't take anything or threaten anyone. Bring the figures to me.\"",
    reminder: "\"The fuel ledger is inside Depot Nine, by the Echo ramp. I need the amount recorded there.\"",
    complete: "\"Twenty-one thousand gallons.\" Reyes writes down your report. That night they authorize four trucks to collect fuel without the depot's consent. A depot attendant is restrained and later released; no shots are fired. Reyes signs the inventory of what was taken. \"This gets our passengers moving. It also leaves someone else short. My name goes on the order.\"",
    objectives: [{ type: "visit", area: "i_depot_store", label: "Find out how much fuel Depot Nine is holding" }],
    rewards: { xp: 110, items: ["canteen", "bean_stew", "bean_stew"], standing: { mexico: 18, continuity: -16, council: 3 }, deed: "found the Mexican column its fuel" },
    endings: {
      warn: {
        complete: "The warrant officer listens, and turns down the lamp, and rings somebody. By dark there's a second row of wire and a machine gun nobody knows how to load. \"You did right,\" they tell you. They look at the chessboard. \"How many children, did you say? In the trucks?\" You hadn't. They don't make a move for the rest of the evening.",
        rewards: { xp: 110, items: ["fuel_can", "ration_pack", "ammo_556"], flags: ["cont_card"], standing: { continuity: 18, mexico: -25 }, deed: "" },
      },
    },
  },
};

export const lines = (ask: string, pitch: string, status: string, ready: string, handIn: string): QuestLines => ({ ask, pitch, status, ready, handIn });

/** A person, with more to say than person() allows for. */
export function cast(p: Person, options: DialogOption[] = [], nodes: Record<string, DialogNode> = {}): CharacterDef {
  const c = person(p);
  c.nodes.hello!.options.unshift(...options);
  Object.assign(c.nodes, nodes);
  return c;
}

/** The same job, finished here instead, or finished differently. */
export const instead = (quest: string, ending: string, text: string, answer: string): DialogOption =>
  ({ text, answer, to: "hello", when: { quest_ready: quest }, do: [{ turn_in: quest, ending }, { trust: 2 }, { mood: 15 }] });

const CAST: CharacterDef[] = [
  cast({
    id: "cont_clerk", name: "the registrar", templates: ["cont_clerk"],
    voice: "Precise, apologetic, fond of forms because forms don't shout. Says 'of course' when they mean 'I'm sorry'.",
    backstory: {
      summary: "Writes down everybody who comes to the Continuity's tables.",
      past: ["Kept the register of births for the county.", "Carried the register out of the building under a coat, and nothing else.", "Has never missed a morning."],
      wants: ["everyone written down", "to add a birth to the book"], fears: ["what the list gets used for", "a fire near paper"],
      secrets: [{ text: "\"When they ask me for the able-bodied, I leave some off. Six so far. Bad handwriting. I've the best handwriting in the state.\"", trust: 4 }],
      ties: [{ who: "the Administrator", how: "admires them, and has stopped bringing them the figures" }, { who: "the quartermaster", how: "they share a pencil sharpener" }],
    },
    hello: ["\"Name?\" The registrar's pen is already moving.", "\"Next, please. Oh. You're not in the queue, are you? Nobody minds. They mind, but they won't say.\""],
    warm: "\"There you are. I've a good pen today. Look at that. No blots.\"", cold: "\"Of course.\" The registrar puts the cap on the pen.",
    pastAsk: "What did you do before this?", past: "\"Births. Forty years of births. People come to that window very happy, you know. I thought if I had the book, then when it all got going again I'd be able to tell everyone when their birthdays were.\"",
    secretAsk: "What happens to the names?", secretTrust: 4,
    chat: [["What's the card for?", "\"A meal a day, a needle if you need one, and we know to look for you if you stop turning up. And we know where to look.\" A small pause. \"That's two things, isn't it? I always say it as one.\""]],
    quests: [["fac_blank_cards", lines("Is something the matter with those cards?", "\"Nothing's the matter with that one. That's the matter.\"", "\"A loft, I'd have said. Somewhere with a stove under it.\"", "The registrar uncaps the pen, and waits, and doesn't seem to want you to start.", "I know who's printing them. I'll give you the address.")]],
    topics: [{ keywords: ["cards", "card", "list", "register"], says: ["\"Everyone goes in the same book. The ones who sleep in the hangar and the ones who throw things at the trucks. It's alphabetical. It's the only fair thing we've got.\""] }],
  }, [
    instead("fac_blank_cards", "lie", "They're coming from over the river. Vancouver, I'd say.", "The registrar listens with their head on one side."),
    { text: "Put me down for a card.", to: "form", when: { not_flag: "cont_card", standing: { continuity: -15 } } },
  ], {
    form: {
      says: ["\"Name, trade, next of kin.\" The registrar turns the form round for you. There's a line at the bottom in small type: THE BEARER AGREES TO BE CALLED UPON. They put a finger next to it, just for a moment, so that you'll read it."],
      options: [
        { text: "Sign it.", answer: "The stamp comes down with a noise like a door.", when: { not_flag: "cont_card" }, do: [{ flag: "cont_card" }, { give: "ration_pack" }, { standing: { continuity: 10, commons: -5, council: -3, redoubt: -5 } }] },
        { text: "Leave it.", answer: "\"Of course.\" They look, if anything, relieved." },
      ],
    },
  }),
  cast({
    id: "cont_quartermaster", name: "the quartermaster", templates: ["cont_quartermaster"],
    voice: "Dry, numerical, dog-tired. Uses numbers to keep from saying other things.",
    backstory: {
      summary: "Keeps the Continuity's stores, and decides how far they go.",
      past: ["Ran a hospital's purchasing office.", "Closed the cold-store door on a crowd once, on orders. Remembers which faces were at the front."],
      wants: ["another two hundred doses", "to be wrong about March"], fears: ["the fridges stopping", "being asked who's next"],
      secrets: [{ text: "\"I moved two hundred to six hundred, in the ledger. If the Administrator knew how little there was, they'd order me to stop giving it to the hangar children and keep it for the soldiers. So on paper we're rich.\"", trust: 4 }],
      ties: [{ who: "the Administrator", how: "obeys them, and rounds up" }],
    },
    hello: ["\"If it's a request, there's a form. If it's a complaint, it's the same form.\"", "The quartermaster holds up one finger, finishes a column, and writes the answer very small. \"Yes?\""],
    warm: "\"You. Good. Hold this end of the tape measure.\"", cold: "\"Behind the line, please. The line's there. That's the line.\"",
    pastAsk: "How do you decide who gets it?", past: "\"Children on the roll, then soldiers, then workers on the roll, then everybody else. There's never been an everybody else. I keep the column in. I rule it every month.\"",
    secretAsk: "How much is really in those fridges?", secretTrust: 4,
    chat: [["Why not give it away?", "\"To whom? No, I'm asking. Give me the names in order. I've done it for four years, and I'd love somebody else to have a go.\""]],
    quests: [["fac_cold_box", lines("You look like you've lost something.", "\"A box. This by this.\" They show you with their hands, and don't put them down again straight away.", "\"It's still cold. I'd know. I don't know how, but I'd know.\"", "The quartermaster hears it humming before they see it.", "Two hundred doses. For the roll.")]],
    topics: [{ keywords: ["medicine", "vaccine", "fridges", "doses"], says: ["\"In, out, and who. If I ever leave that last column blank, you can come and take the keys off me.\""] }],
  }),
  cast({
    id: "cont_administrator", name: "Administrator Voss", templates: ["cont_administrator"],
    voice: "Formal, exact, exhausted. Speaks as though a stenographer were in the room. The jokes are very dry and quite sad.",
    backstory: {
      summary: "Runs the Continuity in Portland, on orders from a command nobody else has spoken to.",
      past: ["Was fourth deputy for grants in a regional office.", "Opened an envelope marked IN THE EVENT OF, because everybody senior to them was on a plane.", "Signed the order that shut the hospital gates the first winter."],
      wants: ["to hand it over to somebody", "a signature that isn't their own"], fears: ["the day somebody asks to speak to command", "having been wrong the whole time"],
      secrets: [{ text: "\"I have not spoken to a superior in two years, one month and nine days. I'd be obliged if you didn't put that in a report. There's nobody to send it to. I've checked.\"", trust: 6 }],
      ties: [{ who: "the quartermaster", how: "suspects the ledger, and is grateful for it" }, { who: "Lieutenant-Commander Osei", how: "they exchange stiff notes, and once, at New Year, a cake" }],
    },
    hello: ["\"Sit down. The chair with the good leg.\"", "Voss finishes signing something, and looks at the signature a moment too long. \"What can the government do for you?\""],
    warm: "\"Come in. Shut the door. Would you like a biscuit? They're an asset of the United States, but I can write one off.\"", cold: "\"You have a file. I'd hoped it would be thinner by now.\"",
    pastAsk: "Who put you in charge?", past: "\"Attrition.\" Voss straightens a pen. \"I was reviewing an application for a swimming pool. In the morning I was the United States as far as the Idaho line. It was a good application. I've still got it.\"",
    secretAsk: "When did you last talk to command?", secretTrust: 6,
    chat: [["People are afraid of you.", "\"Yes. It's cheaper than bullets, and nobody has to be buried. I'd rather be loved. I looked at what that costs per head.\""], ["Why shut the hospital gates?", "\"There were nine hundred outside with it, and two hundred inside without. I went down and looked, first. I thought somebody signing that ought to have to look.\""]],
    quests: [],
    topics: [{ keywords: ["orders", "command", "teletype"], says: ["\"They come in overnight.\" Voss doesn't turn towards the machine. \"I'm always very glad to see them.\""] }],
  }, [instead("fac_last_orders", "silence", "I think these are yours. Nobody else has seen them.", "You put the strip of paper on the desk. The R's sit a little high.")]),
  cast({
    id: "cont_warrant", name: "the warrant officer", templates: ["cont_warrant"],
    voice: "Slow, mild, military. Talks around things. Has been alone with a chessboard.",
    backstory: {
      summary: "Holds Depot Nine for a relief convoy that's two years late.",
      past: ["Was a month from retiring.", "Wrote nine letters asking permission to hand out the blankets.", "Sent one crowd away. Knows how many there were."],
      wants: ["Convoy Four", "or an order to stop waiting for it"], fears: ["the crowd coming back", "opening the gate and finding there was no reason not to"],
      secrets: [{ text: "\"I leave a pallet by the back fence, some Fridays. Things go missing. I put it down to mice.\" They consider the board. \"Mice with a wheelbarrow.\"", trust: 4 }],
      ties: [{ who: "the Administrator", how: "has never met them. Knows the signature" }],
    },
    hello: ["\"Mind the board. White's thinking.\"", "\"You're not Convoy Four.\" They don't seem very surprised."],
    warm: "\"Pull up a cot. Do you play?\"", cold: "\"Claims are Thursday.\"",
    pastAsk: "How long have you been here?", past: "\"Six-week posting. I packed for six weeks. I've read the one book nineteen times. It's about a man on an island. You'd think he'd learn to talk to people.\"",
    secretAsk: "Do you ever let anybody have any of it?", secretTrust: 4,
    chat: [["It's just sitting here.", "\"It is. And when they come, and it's all here, every blanket, somebody'll be saved who'd have died. That's what I've got to believe. You see how I'm fixed.\""]],
    quests: [], topics: [{ keywords: ["convoy", "fuel", "tanks"], says: ["\"Twenty-one thousand, four hundred. I dip it every morning. It's nice when something stays the same.\""] }],
  }, [instead("fac_receipts", "warn", "There's an army captain counting your tanks. I thought you should know.", "The warrant officer's hand stops over a pawn.")]),

  cast({
    id: "can_surgeon", name: "the ship's surgeon", templates: ["can_surgeon"],
    voice: "Rapid, cheerful, filthy sense of humour, never finishes a cup of tea.",
    backstory: {
      summary: "Runs the Canadian hospital tent at Kelley Point.",
      past: ["Was on exchange, and due home in time for a sister's wedding.", "Has delivered a hundred and nine babies on that beach. Three are named after the ship."],
      wants: ["something to put in the needles", "eight hours' sleep"], fears: ["the order to pack up", "choosing"],
      secrets: [{ text: "\"There was an order. To pack up. It came last spring. The commander read it, and went for a walk, and dropped it in the river. We've never spoken of it. I baked them a cake.\"", trust: 5 }],
      ties: [{ who: "Lieutenant-Commander Osei", how: "would follow them anywhere, and says so rudely" }],
    },
    hello: ["\"Are you bleeding? No? Hold this for someone who is.\"", "\"Name, where it hurts, and who you've annoyed. In that order.\""],
    warm: "\"My favourite idiot! Sit down. No, properly.\"", cold: "\"I'll sew you up. I won't chat.\"",
    pastAsk: "Why did you stay?", past: "\"Nobody's asked me to leave. Nobody I could hear, anyway. I've got terrible hearing where that's concerned.\"",
    secretAsk: "Has anyone ever ordered you home?", secretTrust: 5,
    chat: [["Who do you treat?", "\"Anyone who's horizontal. I had a Rust Gang lad next to a Vancouver sentry. They'd shot each other. By Friday they were cheating at cards against the man with the gout.\""]],
    quests: [], topics: [{ keywords: ["medicine", "vaccine", "measles"], says: ["\"It's measles that keeps me up. It isn't clever. It's just quick. And there's a fridge full of the answer eight miles upriver, with a padlock on it, and I do see why, and I could scream.\""] }],
  }, [instead("fac_cold_box", "ship", "Two hundred doses. Don't ask who they belong to.", "The surgeon stops talking, which you haven't seen before.")]),
  cast({
    id: "can_commander", name: "Lieutenant-Commander Osei", templates: ["can_commander"],
    voice: "Courteous, careful, precise. Long pauses. Kindness that has been through a lot of paperwork.",
    backstory: {
      summary: "Commands HMCS Nanoose, and may not take sides.",
      past: ["Was the navigator. The hook with the ribbon was the captain's.", "Watched a landing get burned from the rail of the ship, because of the orders. Has the date by heart."],
      wants: ["a paper everybody on this river would sign", "an answer at nine o'clock"], fears: ["that neutrality is only a word for watching", "a shot fired by one of their own"],
      secrets: [{ text: "\"I had an order to go home. I'm fairly sure I had. The light was poor, and it was quite windy, and it's in the river. If I'm ever court-martialled I'll be so pleased to see them.\"", trust: 5 }],
      ties: [{ who: "the Administrator", how: "writes to them monthly, and is always answered" }, { who: "Dolores Quill", how: "lost four games of cribbage to Quill, and a coat" }],
    },
    hello: ["\"Welcome aboard. Mind your head. Everyone says they will.\"", "Osei gets up, which is hard to do at that table. \"How are things ashore? Honestly.\""],
    warm: "\"I hoped it'd be you. Coffee? It's real. I've been saving it for someone who'd notice.\"", cold: "\"You're a guest on this ship. I'd like us both to remember that.\"",
    pastAsk: "Why won't you take a side?", past: "\"Because the day I do, that tent's a target. I've been over it, and over it. There are people who'd be alive if I'd been a worse officer. I know what they were wearing.\"",
    secretAsk: "What were your last orders?", secretTrust: 5,
    chat: [["What's the ribbon for?", "\"Captain Leclair. The first winter. She took hers black.\" Osei looks at the hook. \"We've had visitors reach for it. It's all right. You weren't to know.\""]],
    quests: [["fac_quiet_river", lines("Is there anything you can't do yourself?", "\"Almost everything. It's in writing.\"", "\"Take your time. I'd rather have it true than quick.\"", "Osei finds a clean page.", "I've seen all three. I can tell you how they are.")]],
    topics: [{ keywords: ["astoria", "signal", "numbers"], says: ["\"That's us, relayed off the coast. Nine o'clock. I'm told somebody in the airport tower listens, and doesn't like to answer. If you see them, would you say hello from me?\""] }],
  }),

  cast({
    id: "council_chair", name: "Dolores Quill", templates: ["council_chair"],
    voice: "Dry, quick, procedural. Uses the rules of order as a comic instrument, and means every word.",
    backstory: {
      summary: "Usually chairs the Workers' Council at the Swan Island shipyard.",
      past: ["First woman in the yard to hold a master welder's ticket.", "Fed a strike for eleven weeks in 1987. Kept the recipe.", "Lost a son to a Rust Gang toll."],
      wants: ["a train that runs", "somebody else to stand for chair"], fears: ["getting used to it", "the vote that goes wrong"],
      secrets: [{ text: "\"We voted to put a family out, the second winter. Wouldn't work. Couldn't, it turned out. She'd been hiding how ill he was. It's in the minutes. I read it out every January. They've asked me to stop.\"", trust: 5 }],
      ties: [{ who: "Biscuit", how: "they've argued since before the collapse. It was over a parade permit" }, { who: "Lieutenant-Commander Osei", how: "owns their coat" }],
    },
    hello: ["\"Any other business? That's you.\"", "Quill looks at you over the gavel. \"Can you weld?\""],
    warm: "\"The chair recognises a friend. Sit down before somebody moves an amendment.\"", cold: "\"There was a motion about you. You'll want to hear how I voted. I abstained. That was me being nice.\"",
    pastAsk: "How did this start?", past: "\"With a list. Who's got food, who's got hands. We'd done it before, for strikes. Turns out the end of the world's just a long one, with no management to settle with.\"",
    secretAsk: "Have you ever been wrong?", secretTrust: 5,
    chat: [["What if somebody won't work?", "\"Then they don't eat, says the rule. And then there's the jar. I moved the jar myself. Rules are for the ninety. Jars are for the ten.\""], ["And the Continuity?", "\"I don't hate them. They think they can own the crane. I've known a lot of people who thought that. They all end up needing somebody who can work it.\""]],
    quests: [["fac_night_shift_flour", lines("What's item one?", "\"Bread. It's always bread. This week it's got as far as item four, because of the fight.\"", "\"Three sacks of grain. It's minuted.\"", "Quill says \"through the chair,\" but they're already up out of it.", "Three sacks. Item four can close.")]],
    topics: [{ keywords: ["anarchists", "biscuit", "commons"], says: ["\"Lovely people. Couldn't run a bath. I'd die for any of them, and I'd want it minuted that I was annoyed.\""] }],
  }),
  cast({
    id: "commons_cook", name: "Biscuit", templates: ["commons_cook"],
    voice: "Slow, warm, enormous. Swears by omission. Denies being in charge, constantly, while running everything.",
    backstory: {
      summary: "Isn't in charge of the Commons kitchen.",
      past: ["Cooked in a diner, then in a jail, then under a bridge.", "Took the first lock off the first warehouse. The owner's name was Pritchard, and he ate here till he died."],
      wants: ["forty more bowls", "for people to stop asking them things"], fears: ["running out in front of a child", "being right too often"],
      secrets: [{ text: "\"That warehouse. We were so sure of ourselves. It was his whole winter, and his sister's. She was up in St. Johns, waiting on it. Nobody asked him if there was a sister. I ask now. It's the only rule I've got.\"", trust: 4 }],
      ties: [{ who: "Dolores Quill", how: "won the argument about the parade permit" }, { who: "the printer", how: "thinks the cards are dangerous. Feeds them anyway" }],
    },
    hello: ["\"Bowl's there. Spoon's there. Talk after.\"", "\"Don't ask me. I only work here. Nobody works here. You know what I mean.\""],
    warm: "\"There's my favourite. I kept you the crusty bit.\"", cold: "Biscuit fills you a bowl. They put it down a little way off.",
    pastAsk: "How did you end up here?", past: "\"There was a pot, and a lot of people, and nobody stirring. That's how anybody ends up anywhere.\"",
    secretAsk: "Was it all right, taking that warehouse?", secretTrust: 4,
    chat: [["Who's in charge?", "\"Nobody.\" Three people come and ask Biscuit something. Biscuit answers all three. \"Nobody,\" they say again, with an edge to it."]],
    quests: [], topics: [{ keywords: ["council", "quill", "dolores", "shipyard"], says: ["\"They'd have a committee on breathing. And I'll tell you what, everyone'd breathe. I do see it. I just couldn't live there.\""] }],
  }, [
    instead("fac_cold_box", "kitchen", "Two hundred doses. For anybody who's got a kid.", "Biscuit looks at the box, and then at the clock, and then at the box."),
    instead("fac_night_shift_flour", "kitchen", "Three sacks of grain. You need them worse.", "You put them down by the range. Every small head in the room turns round."),
  ]),
  cast({
    id: "commons_printer", name: "the printer", templates: ["commons_printer"],
    voice: "Exact, vain about the work, sardonic. Notices type.",
    backstory: {
      summary: "Prints what the Commons needs printed, including things it shouldn't.",
      past: ["Did wedding invitations, and once, for a bet, a parking permit.", "Had a real card for a year. Got called up for ten days' labour, and came back after seventy."],
      wants: ["better paper", "to do one honest poster"], fears: ["trucks at night", "a mistake in the eagle"],
      secrets: [{ text: "\"Every card I print, somebody real gets a smaller scoop. I worked it out once. I'd fed four hundred people about nine-tenths of a dinner, and taken a tenth off two thousand. I went on printing. I just don't do sums up here any more.\"", trust: 4 }],
      ties: [{ who: "the registrar", how: "has never met them. Admires the kerning" }],
    },
    hello: ["\"Don't lean on that. It's wet. Don't lean on that either.\"", "The printer flips the loupe down and has a look at you. \"Hm. Genuine.\""],
    warm: "\"Good, you've clean hands. Peg these up.\"", cold: "The printer turns a sheet face down.",
    pastAsk: "What were the seventy days like?", past: "\"Filling in runways. They weren't cruel. Somebody apologised to me every single morning. I found that I minded that the most.\"",
    secretAsk: "Does it hurt anybody, printing these?", secretTrust: 4,
    chat: [["That's a good eagle.", "\"It is, isn't it? Theirs has a squint. I've had to put the squint in.\""]],
    quests: [], topics: [{ keywords: ["cards", "press", "eagle"], says: ["\"Paper gets you through a gate. That's all paper's ever done.\""] }],
  }, [instead("fac_blank_cards", "warn", "The base is looking for this press. They know about the cards.", "The printer doesn't waste any time on asking who told you.")]),

  cast({
    id: "redoubt_marshal", name: "Marshal Tate", templates: ["redoubt_marshal"],
    voice: "Sparse, formal, rural. Long silences. Never raises their voice, and never quite apologises.",
    backstory: {
      summary: "Elected marshal of the Redoubt, four times, without standing.",
      past: ["Taught shop at the high school in Stevenson.", "Opened the gate the first winter. It was their vote that did it.", "Dug most of the row behind the white fence."],
      wants: ["the thirty-one to have been the last", "salt"], fears: ["the next person at the gate being somebody they taught", "what some of their own people are getting to enjoy"],
      secrets: [{ text: "\"I voted to open it, that winter. It was tied, and I'd the casting vote. Folk here tell it as though it was forced on us. I let them. I think they let me.\"", trust: 5 }],
      ties: [{ who: "Nan Okafor", how: "taught her grandson's father to use a lathe. Hasn't gone out to say so" }],
    },
    hello: ["The marshal lets you get all the way there before they look round. \"Well.\"", "\"Say it plain. I'll do the same.\""],
    warm: "\"Come and sit. Mind the hen.\"", cold: "\"I've been told about you. I'd sooner have been told by you.\"",
    pastAsk: "Why keep people out?", past: "\"We let two hundred in, and they'd a fever with them. Nobody's fault. By spring I'd run out of wood for crosses, and took the doors off the school.\"",
    secretAsk: "Who opened the gate, that first winter?", secretTrust: 5,
    chat: [["Some of your people say ugly things.", "\"They do. They said it before, too, only there was more to do in the evenings.\" The marshal turns their hat round by the brim. \"I ought to stop it. I need forty rifles. You see how a person gets to be ashamed, an inch at a time.\""]],
    quests: [["fac_thin_the_road", lines("Something wrong on the road?", "\"There's a chair empty at Will Henry's.\"", "\"Three. When you can.\"", "The marshal waits. They're good at it.", "It's done. Three of them.")]],
    topics: [{ keywords: ["government", "continuity", "feds"], says: ["\"They came up here for the cellar, the second fall. With a form.\" The marshal nearly smiles. \"They left without the cellar. We kept the form.\""] }],
  }),
  cast({
    id: "redoubt_grandmother", name: "Nan Okafor", templates: ["redoubt_grandmother"],
    voice: "Upright, humorous, devout. Too proud to ask twice, and makes a joke of it.",
    backstory: {
      summary: "Has been waiting nine days outside the Redoubt's gate with two grandchildren.",
      past: ["Played the organ in a church in Hood River.", "Walked here because her son once mended that gate, and they'd liked him."],
      wants: ["a bed for the children", "a doctor to listen to the boy's chest"], fears: ["the boy's cough", "having walked them all this way to the wrong door"],
      secrets: [{ text: "\"There's a place for the children, if I'd leave them. They told me on the second day. I said I hadn't heard.\"", trust: 3 }],
    },
    hello: ["\"Sit down, there's plenty of ground.\"", "\"Shh. He's only just gone off.\""],
    warm: "\"Here's our friend. Say hello. Say it properly.\"", cold: "Nan moves the children to her other side.",
    pastAsk: "Why here?", past: "\"My son hung that gate. He said they were hard people, and they'd paid him the same day, and sent him home with a pie. I thought, well. A pie.\"",
    secretAsk: "Haven't they offered you anything?", secretTrust: 3,
    chat: [["Aren't you angry with them?", "\"I was, Tuesday. Then I counted the crosses, through the gap there.\" She shakes her head. \"I'm too old to have only one feeling at a time.\""]],
    quests: [["fac_sponsor", lines("Why won't they let you in?", "\"Oh, they'd let us in. It's only that we'd have to be somebody else.\"", "\"No hurry.\" It's quite a cold day.", "Nan sees the blankets, and gets to her feet, and brushes down her good coat.", "I've got your winter. Let's go and knock.")]],
    topics: [],
  }, [instead("fac_sponsor", "falls", "I've got your winter. But come down to the falls with me. Nobody there counts heads.", "The girl stops drawing.")]),

  cast({
    id: "mex_captain", name: "Captain Reyes", templates: ["mex_captain"],
    voice: "Courteous and direct. Gives specific answers, admits uncertainty, and takes responsibility for decisions. Occasional dry humor; does not turn every difficult subject into a joke.",
    backstory: {
      summary: "Leads the Mexican relief column up I-84, to bring people home.",
      past: ["Coordinated transport and supply deliveries during flood relief in Tabasco.", "Left with forty trucks and orders for ninety days.", "Has a sister who packed apples somewhere up here. Still asks at every farm."],
      wants: ["fuel for the road south", "their sister"], fears: ["arriving with fewer than they left with", "the day the soldiers have to use the rifles for bread"],
      secrets: [{ text: "\"I found the farm. In the spring. There's a cross, and it has her handwriting on it, because she'd made it for somebody else.\" Reyes looks at the trucks. \"So she was alive, to make it. So I keep asking.\"", trust: 5 }],
      ties: [{ who: "Doña Chela", how: "relies on her supply estimates, though they disagree about how long to stay" }, { who: "Itzel Morales", how: "consults her before committing the vehicles to a route" }],
    },
    hello: ["\"Captain Reyes. Are you looking for someone, or do you have news from the road?\"", "Reyes closes the vehicle roster. \"I have a few minutes. What do you need?\"", "\"If it's about transport, we'll check with the passenger clerk. Otherwise, I can hear you here.\""],
    warm: "\"Good to see you again. How did things go after we last spoke?\"", cold: "\"I'll hear what you have to say. After that, stay in the public part of the camp.\"",
    pastAsk: "Why come so far?", past: "\"Families were asking about relatives here after the phones stopped working. We came to find them and offer transport south. Some had been working the harvest; others had lived here for years. Not everyone wants to leave. We need to respect that.\"",
    secretAsk: "Did you find your sister?", secretTrust: 5,
    chat: [
      ["You're a foreign army on American soil.", "\"Yes. People are entitled to be concerned. We're here to locate passengers and take them south, not to govern this town. You can still question what we do. A relief assignment doesn't settle every argument.\""],
      ["Who decides when you leave?", "\"I authorize the move after the route, vehicles, and fuel are checked. The passengers decide whether they're coming. They deserve enough notice to make that choice.\""],
      ["Do the people here agree with you?", "\"Some want us to stay. Others have been ready to leave for weeks. I listen to both, but the final delay is my responsibility.\""],
      ["What would you do with a day off?", "\"Find somewhere to sit without the roster. Read a book I don't have to make notes in. I'd probably fall asleep halfway through.\""],
    ],
    quests: [["fac_receipts", lines("What would get you moving again?", "\"Diesel, and a reliable account of what Depot Nine can spare. Can you check their inventory?\"", "\"Bring back the figures. I'll take responsibility for what we do with them.\"", "Reyes gets out a pencil.", "It's full. Twenty-one thousand gallons, and nobody using it.")]],
    topics: [
      { keywords: ["fuel", "diesel", "depot"], says: ["\"The depot supplies other people too. We need to establish what they can release and what they have to keep.\"", "\"I won't send half the convoy south and promise the rest we'll somehow find more fuel.\""] },
      { keywords: ["passengers", "list", "families"], says: ["\"Please check with people before adding their names. Asking about a journey isn't the same as agreeing to take it.\"", "\"If someone has moved on, we record where they said they were going. Sometimes that's the only lead a family gets.\""] },
    ],
  }),
  cast({
    id: "mex_cook", name: "Doña Chela", templates: ["mex_cook"],
    voice: "Experienced supply sergeant. Clear, patient instructions and a dry sense of humor about kitchen work. Warm with familiar people; respects their choices and does not comment on their bodies.",
    backstory: {
      summary: "Sergeant responsible for the field kitchen's staff, supplies, and handover to local volunteers.",
      past: ["Managed kitchen shifts during earthquake and hurricane relief.", "Used to teach new recruits how to plan meals from a changing inventory.", "Keeps recipes from colleagues in a notebook, with their names beside each one."],
      wants: ["reliable deliveries", "a local crew ready to run the kitchen", "an afternoon to write to her sister"], fears: ["promising meals the stores cannot support", "exhausted volunteers making mistakes"],
      secrets: [{ text: "\"My last estimate was too generous. I counted a delivery that never arrived. I've corrected the ledger, but I still need to tell Reyes what it means for the departure stores.\"", trust: 4 }],
    },
    hello: ["\"Hello. Are you here for a meal, supplies, or a conversation?\"", "Chela finishes a line in her ledger. \"Go ahead. I can listen while I check this.\"", "\"If you'd like to help, ask me before starting. Otherwise, there's room to sit over there.\""],
    warm: "\"I'm glad you came back. I have time to talk, if you do.\"", cold: "\"You can collect a meal. Speak to me before going near the stores.\"",
    pastAsk: "Do you feed everybody?", past: "\"Anyone who comes through the line. If someone has caused trouble, the guards deal with that separately. My staff shouldn't have to decide who deserves lunch.\"",
    secretAsk: "How long will the corn last?", secretTrust: 4,
    chat: [
      ["Who's Lupita?", "\"Our tortilla machine. The crew named it before I joined them. It saves hours of work, provided someone cleans it properly at the end of the shift.\""],
      ["How did you learn this work?", "\"Cooking was the easy part. I had to learn deliveries, storage, and how to leave clear instructions for a tired crew. An older sergeant made me plan a week of meals and then crossed out half the supplies. Useful lesson. Miserable afternoon.\""],
      ["What happens when the column leaves?", "\"The local volunteers are learning the stock records and equipment. They'll decide what meals to make from what they can get here. I want to leave them something they can actually run.\""],
      ["Do you ever get time away from the kitchen?", "\"I trade shifts when I can. My sister and I used to exchange recipes by letter. Now I owe her a letter about anything except work.\""],
    ],
    quests: [], topics: [
      { keywords: ["help", "volunteer", "shift"], says: ["\"Tell me how much time you have. Washing up matters as much as cooking, and every shift needs both.\"", "\"Ask the person taking over what they need to know. A good handover saves a lot of spoiled work.\""] },
      { keywords: ["food", "menu", "corn"], says: ["\"We cook from what's available and keep the ingredient list where people can ask about it.\"", "\"A familiar meal helps. So does asking people what they actually want instead of deciding for them.\""] },
    ],
  }),
];

export const FACTION_CHARACTERS: Record<string, CharacterDef> = Object.fromEntries(CAST.map((c) => [c.id, c]));

/** Jobs from people who were already here. */
export function moreFromOldFriends(characters: Record<string, CharacterDef>): void {
  const tower = characters.pdx_radio_operator;
  if (tower && !tower.nodes.fac_last_orders_offer) {
    const b = questBranch("fac_last_orders", lines("Who's the base talking to?", "\"That's what I'd like to know. They say command. I say, on what frequency?\"", "\"Nine orders a week, they say. I'd like to hold one. Over.\"", "The operator takes both headphones off.", "Here they are. Read them the way you'd read anything."));
    tower.nodes.hello!.options.unshift(...b.options);
    Object.assign(tower.nodes, b.nodes);
  }
}
