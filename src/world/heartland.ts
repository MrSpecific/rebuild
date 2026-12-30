// The plateau's people and stories (once the Heartland): Echo, Umatilla, I-84, the marsh and Cedar
// Vale. How plots work: src/engine/quests.ts and src/engine/story.ts; how to write one: the notes
// at the top of src/world/portland/storylines.ts. The people here are registered into the shared
// catalogs when the world loads, and put in their rooms by withHeartlandPeople().

import { CHARACTERS } from "../engine/characters";
import { TEMPLATES, type Template } from "../engine/content";
import { PLOTS, QUESTS, type PlotDef, type QuestDef } from "../engine/quests";
import type { AreaDef } from "../engine/types";
import { person, questBranch, type Person } from "./portland/characters";

const DAY = 24;
const stats = (hp: number, str = 10, agi = 10, end = 10, wits = 10) => ({ hp, maxHp: hp, str, agi, end, wits });

const TEMPLATES_HERE: Record<string, Template> = {
  hl_ruth: {
    kind: "npc", name: "Ruth of the stilts", keywords: ["ruth", "elder", "netkeeper"],
    desc: "Broad-shouldered and sunburnt, with a deputy's badge sewn to a fishing vest as a joke nobody here gets. She checks every rope bridge in the village before breakfast.",
    stats: stats(16, 13, 11, 13, 13),
    npc: {
      temper: "defensive", role: "guard", moralCode: "honorable", baseOpinion: 15, roams: false, attack: { damage: "1d6", verb: "swings a boathook at", styles: ["bash"] },
      talk: ["\"Mind the third plank. We all know about the third plank.\"", "\"We're not hiding out here. We're just hard to get to.\""],
    },
    attrs: { quests: ["hl_find_the_leak"] },
  },
  hl_jonah: {
    kind: "npc", name: "Jonah", keywords: ["jonah", "ropemaker", "mender"],
    desc: "A lean man with a bad left leg and good hands, splicing rope without looking at it. He watches the river path instead.",
    stats: stats(13, 11, 10, 12, 12),
    npc: {
      temper: "passive", role: "survivor", moralCode: "honorable", baseOpinion: 5, roams: false,
      talk: ["\"Rope's honest. It holds or it doesn't.\"", "\"You came by the levee? Anybody behind you?\""],
    },
  },
  hl_pilar: {
    kind: "npc", name: "Pilar the dispatcher", keywords: ["pilar", "dispatcher"],
    desc: "A small woman in a road crew's jacket, a pencil behind each ear and a map of the interstate inked up one forearm.",
    stats: stats(14, 10, 12, 12, 15),
    npc: {
      temper: "defensive", role: "survivor", moralCode: "pragmatic", baseOpinion: 5, roams: false, attack: { damage: "1d6", verb: "swings a tyre iron at", styles: ["bash"] },
      talk: ["\"A road's only a road if something moves on it.\"", "\"Twenty-five miles, Echo to the river. We used to do it with one hand, eating a sandwich.\""],
    },
    attrs: { quests: ["hl_the_route"] },
  },
  hl_odile: {
    kind: "npc", name: "Odile the millwright", keywords: ["odile", "millwright"],
    desc: "Grey plaits, sawdust to the elbows and two fingers short of a set. She listens to machines the way other people listen to children.",
    stats: stats(15, 12, 10, 13, 14),
    npc: {
      temper: "defensive", role: "survivor", moralCode: "honorable", baseOpinion: 10, roams: false, attack: { damage: "1d6", verb: "swings a mallet at", styles: ["bash"] },
      talk: ["\"Every plank in this valley's been through my hands. Count the fingers, you'll see.\"", "\"Wood wants two things. To stand up, and to burn. I'm on one side of that.\""],
    },
    attrs: { quests: ["hl_under_the_floor"] },
  },
  hl_jonah_letter: {
    kind: "item", name: "a letter sealed with tar", keywords: ["letter", "sealed letter"],
    desc: "A page folded small and sealed with a thumbprint of net tar. MARA is written on the front, and under it, smaller: 'the engine still owes me a sandwich'.",
    item: { weight: 0.1, value: 0 },
    attrs: { tags: ["flammable"] },
  },
};

/** Who lives where. Added after a room's own people, whose saved places in the list must not move. */
const HOMES: Record<string, string[]> = {
  stilt_village: ["hl_ruth", "hl_jonah"], i_rest_stop: ["hl_pilar"], cv_hall: ["hl_odile"],
};
export function withHeartlandPeople(a: AreaDef): AreaDef {
  const home = HOMES[a.id];
  return home ? { ...a, spawns: [...(a.spawns ?? []), ...home.map((template) => ({ template, max: 1, respawnMinutes: 30 }))] } : a;
}

const PEOPLE: Person[] = [
  {
    id: "hl_ruth", name: "Ruth", templates: ["hl_ruth"],
    voice: "Steady, teasing, unhurried. Old Tom's daughter, and she has his way of not answering.",
    backstory: {
      summary: "Runs the Stilt Village. Old Tom's daughter.",
      past: ["Fished with her father every summer before the Collapse.", "Walked into the marsh with eleven people and built the first platform out of mall doors."],
      wants: ["clean water under the houses", "her father to visit, just once", "a bridge with no third plank"],
      fears: ["the marsh going bad", "having to lead people out again"],
      secrets: [{ text: "\"I stopped sending word to Dad on purpose. If he thought we were in trouble he'd come, on that hip, by the levee path. So I let him think we were rude.\"", trust: 3 }],
      ties: [{ who: "Old Tom", how: "his daughter, and as stubborn", id: "old_tom", kin: "father" }, { who: "Jonah", how: "keeps his secret" }],
    },
    hello: ["\"You made it over the bridges dry. That's half the interview.\"", "Ruth ties off a line and looks you over. \"Well? Who's chasing you?\""],
    warm: "\"There's a hammock with your name on it. Not really. But there could be.\"",
    cold: "\"Say it from there.\"",
    pastAsk: "Who built all this?",
    past: "\"Twelve of us, and a drowned shopping mall. The floor you're standing on was the front of a shoe store.\"",
    secretAsk: "Your father thinks you've gone quiet.", secretTrust: 3,
    chat: [
      ["Is Old Tom your father?", "\"Did he spit? Then yes.\" She smiles at the water. \"Tell him the roof doesn't leak. It does, but tell him.\""],
      ["What do you live on out here?", "\"Duck, carp, whatever the tyre gardens feel like. And spite, in February.\""],
    ],
    quests: [
      ["hl_find_the_leak", {
        ask: "Where's the oil coming from?",
        pitch: "\"The mall. It has to be. There's a service passage off the atrium that's been shut since before us, and the water by it smells like a garage.\"",
        status: "\"The atrium, and whatever's below it. I need to know what we're fighting.\"",
        ready: "Ruth smells your sleeve and doesn't need telling. \"You found it.\"",
        handIn: "I've been under the mall.",
      }],
    ],
    topics: [
      { keywords: ["tom", "father"], says: ["\"Thirty years a deputy and he still can't say 'I miss you' without spitting first.\""] },
      { keywords: ["marsh", "water", "oil"], says: ["\"The marsh cleans itself, if you give it time. It's the time that worries me.\""] },
      { keywords: ["jonah"], says: ["\"He mends rope. That's all anybody's told me, and it's all I've told anybody.\""] },
    ],
  },
  {
    id: "hl_jonah", name: "Jonah", templates: ["hl_jonah"],
    voice: "Quiet, wary, dry when he forgets to be careful. Mara's brother.",
    backstory: {
      summary: "Mara's brother, believed dead since the bridge convoy. Mends rope in the Stilt Village.",
      past: ["Found the fire engine that kept Mara's pump alive.", "Went into the river when the Rust Gang hit the convoy, and came out a mile down with a broken leg."],
      wants: ["Mara safe", "to stop watching the path"],
      fears: ["the Rust Gang following somebody to him", "Mara's face when she finds out he let her grieve"],
      secrets: [{ text: "\"The gang didn't find that convoy. They were told. I saw who told them, and he saw me see. As long as I'm dead, he's got no reason to go near Mara.\"", trust: 3 }],
      ties: [{ who: "Mara", how: "his sister" }],
    },
    hello: ["\"If it's rope you want, coil's a day's wait.\"", "Jonah looks past you at the bridge before he looks at you. \"Morning.\""],
    warm: "\"Sit. The stool's sound, I made it.\"",
    cold: "\"I've got work.\"",
    pastAsk: "How did you hurt the leg?",
    past: "\"Fell off a bridge.\" He pulls a splice tight. \"There was more to it. There usually is.\"",
    secretAsk: "What really happened on that bridge?", secretTrust: 3,
    chat: [["Do you ever leave the village?", "\"I go as far as the jetty. Then I remember something I left on the stove.\""]],
    quests: [],
    topics: [
      { keywords: ["mara", "sister"], says: ["His hands stop. \"I don't know anybody called Mara,\" he says, much too late."] },
      { keywords: ["bridge", "convoy", "river"], says: ["\"Cold,\" he says. \"That's what I remember.\""] },
    ],
  },
  {
    id: "hl_pilar", name: "Pilar", templates: ["hl_pilar"],
    voice: "Fast, precise, all times and distances. Swears by lists.",
    backstory: {
      summary: "Dispatched trucks for a grocery chain. Means to run a convoy down the interstate again.",
      past: ["Moved lettuce across four states by telephone.", "Talked nineteen drivers in to the rest stop by radio the night the lights went out. Sixteen made it."],
      wants: ["three trucks moving", "a timetable, on paper, that comes true"],
      fears: ["sending drivers out and hearing the radio go quiet"],
      secrets: [{ text: "\"Three of my drivers never answered that night. I still call their handles, Sundays, when nobody's about. It's a good radio. You never know.\"", trust: 3 }],
      ties: [{ who: "the cook", how: "owes him for a great many eggs" }],
    },
    hello: ["\"Talk while I write.\"", "Pilar holds up one finger, finishes a sum, and lowers it. \"Go.\""],
    warm: "\"You're early! Nobody's ever early. Sit down.\"",
    cold: "\"I've got you down as 'unreliable'. Want to change that?\"",
    pastAsk: "What did you do before?",
    past: "\"Lettuce. Eleven hundred pallets a week. You've never seen anything move until you've seen lettuce with a deadline.\"",
    secretAsk: "Who do you talk to on the radio?", secretTrust: 3,
    chat: [["Do any of these trucks run?", "\"Three would like to. The rest are houses now, and people get upset if you start them.\""]],
    quests: [
      ["hl_the_route", {
        ask: "What do you need to know about the road?",
        pitch: "\"Whether there is one. I've a map from before, and the before is the trouble with it. Walk it for me, end to end.\"",
        status: "\"The overpass, the on-ramp, the off-ramp. If a truck can't get by, I need to know which side.\"",
        ready: "Pilar has the pencil ready before you've sat down.",
        handIn: "I've walked your route.",
      }],
    ],
    topics: [
      { keywords: ["convoy", "trucks", "truck"], says: ["\"One convoy is worth forty people with backpacks. It's arithmetic.\""] },
      { keywords: ["road", "route", "interstate"], says: ["\"South to Echo, north to the river. Twenty-five miles, most of it parked on.\""] },
    ],
  },
  {
    id: "hl_odile", name: "Odile", templates: ["hl_odile"],
    voice: "Blunt, warm, patient with wood and impatient with speeches.",
    backstory: {
      summary: "Cedar Vale's millwright. Bringing the saw hall back one machine at a time.",
      past: ["Third generation at the mill, and the last to be paid by it.", "Kept the valley's young people busy through two winters by teaching them joinery."],
      wants: ["the big saw turning", "roofs for whoever comes up that lane"],
      fears: ["fire", "the young ones listening to somebody who tells them it's all their fault"],
      secrets: [{ text: "\"The preacher under St. Brigid's was my apprentice. Best hands I ever taught. Lost a boy the first winter, and I said something stupid about time healing. I'd give the other eight fingers to have that back.\"", trust: 3 }],
      ties: [{ who: "the Ash Circle", how: "taught one of them, once" }],
    },
    hello: ["\"Wipe your feet. No, that's a joke, it's all sawdust.\"", "Odile taps the table with a knuckle, listening to it. \"Hm. Sound. What can I do for you?\""],
    warm: "\"There they are. Have you eaten? Sit where I can see you.\"",
    cold: "\"I've a mill to mend.\"",
    pastAsk: "How long have you been at the mill?",
    past: "\"My grandmother swept that hall. My mother ran the big saw. I fix what they wore out.\"",
    secretAsk: "Do you know who the Ash Circle are?", secretTrust: 3,
    chat: [["What happened to your fingers?", "\"The planer has one. The other I lost in an argument with a mule.\""]],
    quests: [
      ["hl_under_the_floor", {
        ask: "What is the Ash Circle keeping, and where?",
        pitch: "\"Oil, I think. They carry lamps in and never carry them out. There's a crypt under the chapel in Echo, and I don't like how my own cellar smells either.\"",
        status: "\"The crypt at St. Brigid's, and the cellar under my saw hall. Look. Don't argue with anyone.\"",
        ready: "Odile reads your face. \"That much?\"",
        handIn: "I've seen what they're storing.",
      }],
    ],
    topics: [
      { keywords: ["mill", "saw", "machines"], says: ["\"She'll turn again. Bearings, belts and stubbornness, and I've got plenty of one of those.\""] },
      { keywords: ["ash", "circle", "preacher"], says: ["\"They say everything we had made us wicked, so burn it. Easy to say in somebody else's shed.\""] },
    ],
  },
];

const QUESTS_HERE: Record<string, QuestDef> = {
  hl_man_with_a_limp: {
    id: "hl_man_with_a_limp", title: "The Man with the Limp", giver: "mara",
    returnTo: "Talk to Mara at the Pump House Yard.",
    offer: "Mara puts the wrench down, which you've never seen her do. \"He'd have gone where there's water and nobody asks questions. South, down the river. The marsh, maybe. If it's him, don't bring him. Just bring me something so I know.\"",
    reminder: "\"The marsh,\" says Mara. \"A man with a limp. That's all I've got.\"",
    complete: "Mara reads it standing up. Then she reads it again sitting on the pump house step. \"He never did get that sandwich,\" she says, and laughs, and has to stop. \"Thank you. Thank you, friend.\"",
    objectives: [
      { type: "visit", area: "stilt_village", label: "Look for Jonah in the marshes" },
      { type: "collect", template: "hl_jonah_letter", count: 1, label: "Bring Mara proof that he's alive" },
    ],
    rewards: { xp: 120, items: ["canteen", "wool_blanket"], flags: ["hl_jonah_home"] },
  },
  hl_find_the_leak: {
    id: "hl_find_the_leak", title: "Under the Mall", giver: "hl_ruth",
    returnTo: "Talk to Ruth in the Stilt Village.",
    during: { plot: "hl_black_water", stages: ["slick", "black"], over: ["cleared", "left", "clear"], lapse: "Whatever's under the mall has done what it was going to do." },
    offer: "\"Go into the atrium, and get that service passage open if you can. Somebody's fuel is down there. I don't care whose. I care how much.\"",
    reminder: "\"The mall. The atrium, then down.\"",
    complete: "\"Drums,\" says Ruth. \"All this time, drums.\" She's already pointing people at boats. \"Then we stop it there, not here.\"",
    objectives: [
      { type: "visit", area: "mall_atrium", label: "Search the mall atrium" },
      { type: "visit", area: "mall_service_alcove", label: "Get into the service passage below it" },
    ],
    rewards: { xp: 90, items: ["fishing_line", "cooked_fish", "cooked_fish"], aid: { track: "marsh", points: 5 } },
  },
  hl_the_route: {
    id: "hl_the_route", title: "End to End", giver: "hl_pilar",
    returnTo: "Talk to Pilar at the Stanfield truck stop.",
    during: { plot: "hl_long_haul", stages: ["parked", "stripped"], over: ["rolling", "ambush", "home", "burnt"], lapse: "The convoy has its answer about the road by now." },
    offer: "\"The overpass at Echo, the on-ramp above it, and the off-ramp down to the river. Tell me what's blocking what. Don't tell me it's fine. Nothing's fine. Tell me how wide.\"",
    reminder: "\"Overpass, on-ramp, off-ramp. In widths, please.\"",
    complete: "Pilar inks three gaps onto her forearm, between the wrist and the elbow. \"Eleven feet, nine, and 'tight'. I can work with 'tight'.\"",
    objectives: [
      { type: "visit", area: "overpass", label: "Measure the overpass" },
      { type: "visit", area: "i_onramp", label: "Measure the on-ramp" },
      { type: "visit", area: "i_offramp", label: "Measure the Plymouth off-ramp" },
    ],
    rewards: { xp: 90, items: ["work_gloves", "canned_coffee"], aid: { track: "trucks", points: 4 } },
  },
  hl_under_the_floor: {
    id: "hl_under_the_floor", title: "Under the Floor", giver: "hl_odile",
    returnTo: "Talk to Odile in the Millworkers' Hall.",
    during: { plot: "hl_the_ash", stages: ["preaching"], over: ["doubters", "fire", "saved", "burnt", "raised", "embers"], lapse: "There's nothing left down there to find." },
    offer: "\"Look in the crypt under St. Brigid's, and in the cellar below my own saw hall. Count what's there. If I know where it'll start, I know where to stand.\"",
    reminder: "\"The crypt, and my cellar.\"",
    complete: "\"Under my own floor,\" says Odile. She puts on her coat. \"Right. Buckets by the hatch, then, and somebody I trust sat on it.\"",
    objectives: [
      { type: "visit", area: "crypt", label: "Look in St. Brigid's crypt" },
      { type: "visit", area: "cv_cellar", label: "Look in the mill's cellar" },
    ],
    rewards: { xp: 90, items: ["hatchet"], aid: { track: "buckets", points: 4 } },
  },
};

const MARSH_GIFTS = { water_bottle: 1, rag: 1, rope: 2, tarp: 2, charcoal: 2 };
const TRUCK_GIFTS = { fuel_can: 3, oil_can: 2, battery_cells: 2, rubber_sheet: 2, wire: 1, duct_tape: 1, pipe: 1 };
const HEARTH_GIFTS = { canned_food: 2, cooked_meat: 2, cooked_fish: 2, baked_potato: 2, bean_stew: 3, camp_hash: 3, apple_porridge: 3, potato: 1, grain: 1, apple: 1, corn: 1, egg: 1 };
const FIRE_GIFTS = { rope: 1, tarp: 2, wool_blanket: 2, shovel: 3, cooking_pot: 2, rain_barrel: 5 };

const PLOTS_HERE: Record<string, PlotDef> = {
  hl_black_water: {
    id: "hl_black_water", title: "Black Water", start: "clear", zones: ["marsh", "riverside"],
    stages: {
      clear: {
        id: "clear", text: "",
        next: [{ to: "slick", when: { type: "time", hours: 4 * DAY } }],
      },
      slick: {
        id: "slick",
        text: "There's oil on the marsh. It comes from somewhere under the drowned mall, and the ducks have started leaving.",
        measure: { track: "marsh", lines: ["Nobody has got in front of it.", "Booms are going up along the channels.", "The water by the jetty is nearly clear."] },
        announce: "The marsh is wearing rainbows. Something under the drowned mall is leaking.",
        signs: {
          drowned_mall: "A rainbow skin lies over the water, and it moves when nothing else does.",
          marsh_jetty: "Every piling wears a black ring at the waterline.",
          stilt_village: "The rainwater is under lids now, and somebody sits beside them.",
        },
        props: {
          marsh_jetty: [{
            name: "the straw booms", keywords: ["booms", "boom", "straw"],
            desc: "Net tubes stuffed with straw and dead reed, half of them made. Floated across a channel, they drink oil and let the water by.",
            actions: [{
              verbs: ["stuff", "make", "fill", "tie", "use", "float"], label: "Stuff and float a boom", energy: 12, once: "player", every: 5, xp: 6,
              text: "You pack straw into net until your hands are black, then wade it out across the channel. On the far side of it, the water is only brown.",
              room: "{name} wades a straw boom out across the channel.",
              repeatText: "You're out of straw and out of arms. They'll cut more.", aid: { track: "marsh", points: 1 },
            }],
          }],
          reeds: [{
            name: "the oiled birds", keywords: ["birds", "bird", "duck", "ducks"],
            desc: "A dozen ducks sit in the cut reeds, feathers stuck together, too tired to be afraid of you.",
            actions: [{
              verbs: ["clean", "wash", "help", "catch", "rescue"], label: "Clean a bird", energy: 8, once: "player", every: 5, xp: 6,
              text: "It bites you twice and then gives up and lets you work. When you set it down it stands there, astonished, and walks into the water.",
              room: "{name} sits in the reeds, washing a furious duck.",
              repeatText: "The rest won't let you near them again today.", aid: { track: "marsh", points: 1 },
            }],
          }],
        },
        asks: {
          hl_ruth: [
            "\"See that shine on the water? That's not sunset. If it gets under the houses, we're done here. I need rope, tarps, rags, charcoal, and anybody who doesn't mind getting filthy.\"",
            "\"We can drink rain for a week. Then I have to think about what I say to people.\"",
          ],
          hl_jonah: ["\"I've stopped making rope to sell. It's all going to the booms.\""],
        },
        talk: ["Caught a carp this morning that smelled like a truck.", "They say it's coming up out of the old mall.", "The ducks have gone. Ducks know."],
        takes: [{ to: ["hl_ruth"], track: "marsh", thanks: "has it in a boat before you've let go of it.", items: MARSH_GIFTS }],
        next: [
          { to: "cleared", when: { type: "aid", track: "marsh", need: 14 } },
          { to: "black", when: { type: "time", hours: 7 * DAY } },
        ],
      },
      black: {
        id: "black",
        text: "The marsh has gone black. The Stilt Village is living on carried water, and families are taking the ferry north.",
        measure: { track: "marsh", lines: ["The children have been sent across already.", "The leak has slowed.", "You can see the bottom again, in places."] },
        announce: "The marsh has gone black, and the first families are leaving the Stilt Village.",
        flags: { "price:fish": 1.4, "price:water_bottle": 1.3, "spawn:rabbit": 0.6 },
        signs: {
          stilt_village: "Half the stovepipes are cold. The tyre gardens have been pulled up out of the water and hung from the rails to drip.",
          marsh_jetty: "Bundles and a birdcage wait on the planks for the next ferry.",
          reeds: "The stalks are black to the height of your knee, all to the same line.",
          barge_hall: "Families from the marsh have hung blankets between the hammocks to make rooms.",
        },
        props: {
          marsh_jetty: [{
            name: "the drinking water", keywords: ["jugs", "drinking water", "carboys"],
            desc: "Forty empty jugs, a hand cart with a flat wheel, and a clean spring a mile up the levee.",
            actions: [{
              verbs: ["carry", "haul", "fill", "fetch"], label: "Haul drinking water", energy: 14, once: "player", every: 5, xp: 6,
              text: "A mile there, light. A mile back, not. An old man takes the first cup and drinks it without saying anything, looking at you over the rim.",
              room: "{name} comes back along the levee with a cart of full jugs.",
              repeatText: "Your shoulders are finished for now.", aid: { track: "marsh", points: 1 },
            }],
          }],
          drowned_mall: [{
            name: "the oil", keywords: ["oil", "slick", "skimmer"],
            desc: "Thick as gravy against the mall doors. Somebody has left a skimmer made from a baking tray, and drums to tip it into.",
            actions: [{
              verbs: ["skim", "scoop", "clean", "clear", "use"], label: "Skim oil off the water", energy: 14, once: "player", every: 5, xp: 6,
              text: "Tray, drum, tray, drum. You fill one to the brim and can see a shoe-shop floor where the oil used to be.",
              room: "{name} skims oil into a drum, tray by tray.",
              repeatText: "The fumes have got into your head. Leave it a while.", aid: { track: "marsh", points: 1 },
            }],
          }],
        },
        asks: {
          hl_ruth: ["Ruth is taking down a rope bridge. She stops when she sees you. \"I can leave it up another week, if there's a reason to. Bring me one. Rope, charcoal, tarps, clean water.\""],
          hl_jonah: ["\"They're asking me if I'll go north with them. I can't go north.\" He doesn't say why."],
        },
        talk: ["There's a family from the marsh in my cousin's boathouse. Nobody's sleeping much.", "Ruth hasn't packed. As long as Ruth hasn't packed, I'm not packing."],
        takes: [{ to: ["hl_ruth"], track: "marsh", thanks: "nods, and hands it straight down to the boat below.", items: MARSH_GIFTS }],
        next: [
          { to: "cleared", when: { type: "aid", track: "marsh", need: 22 } },
          { to: "left", when: { type: "time", hours: 10 * DAY } },
        ],
      },
      cleared: {
        id: "cleared",
        text: "The marsh is running clean, and the ducks are back and loud about it.",
        announce: "The ducks are back in the marsh. All of them, by the sound of it.",
        flags: { "price:fish": 0.75, "spawn:rabbit": 1.3 },
        credit: {
          track: "marsh", from: "Ruth, at the Stilt Village", xp: 100, deed: "cleaned the marsh",
          line: "The Stilt Village has replaced the third plank at last. Your name is burned into the underside, where only the ducks can read it.", items: ["cooked_fish", "cooked_fish"],
        },
        signs: {
          stilt_village: "Every stovepipe is smoking, and there's a new plank in the first bridge, pale as bread.",
          marsh_jetty: "A black line on the pilings shows where the oil was. Below it, minnows.",
        },
        asks: { hl_ruth: ["\"I was going to say something to you, with everybody there. I practised it. Anyway.\" She shakes your hand for a long time."] },
        talk: ["Had to throw a pillow at a duck this morning. Best morning I've had all year."],
        next: [{ to: "clear", when: { type: "time", hours: 18 * DAY } }],
      },
      left: {
        id: "left",
        text: "The Stilt Village has all but emptied. A few people stayed to keep the stoves in and wait for the water to turn.",
        announce: "The last big boat has left the Stilt Village. A few stayed behind, to keep a light on.",
        flags: { "price:fish": 1.4, "spawn:rabbit": 0.6 },
        signs: {
          stilt_village: "Most of the doors are tied shut, each with a different knot, so their owners will know if anyone has been in.",
          river_landing: "New barges have been lashed on at the downstream end, with marsh gardens on their roofs.",
          barge_hall: "There isn't a free hammock. Somebody's grandmother is teaching the bargemen to cook eel.",
        },
        asks: { hl_ruth: ["\"Somebody has to be here when it comes back,\" says Ruth. There are four plates on the table. She only needs the one."] },
        talk: ["You can tell the marsh people. They still step over the third plank, and there isn't one."],
        next: [{ to: "clear", when: { type: "time", hours: 12 * DAY } }],
      },
    },
  },

  hl_long_haul: {
    id: "hl_long_haul", title: "The Long Haul", start: "parked", zones: ["interstate", "oldtown", "riverside"],
    stages: {
      parked: {
        id: "parked",
        text: "Pilar, at Stanfield, says three of the trucks would run again if people would stop living in the parts.",
        measure: { track: "trucks", lines: ["So far it's a list.", "One of them has coughed.", "Two engines turn over, and the third is thinking about it."] },
        signs: { i_rest_stop: "Three of the semis have their hoods up, and a hand-lettered timetable is taped to the nearest, with no times on it." },
        props: {
          i_rest_stop: [{
            name: "the lead truck", keywords: ["lead truck", "truck", "hood"],
            desc: "A blue cab with the hood tipped forward and its insides laid out on a bedsheet, each piece numbered in pencil.",
            actions: [{
              verbs: ["repair", "fix", "work", "clean", "assemble"], label: "Work on the lead truck", energy: 12, once: "player", every: 5, xp: 6,
              text: "You take piece forty-one off the sheet, clean it, and find where it goes. Then forty-two.",
              room: "{name} disappears into an engine up to the waist.",
              repeatText: "Pilar takes the spanner out of your hand. \"Later. You're starting to improvise.\"", aid: { track: "trucks", points: 1 },
            }],
          }],
          i_onramp: [{
            name: "the dead cars", keywords: ["dead cars", "cars", "traffic", "wrecks"],
            desc: "Three lanes of them, bumper to bumper. Somebody has chalked an arrow on the road: A TRUCK'S WIDTH, PLEASE.",
            actions: [{
              verbs: ["push", "move", "clear", "roll"], label: "Push cars out of the lane", energy: 14, once: "player", every: 5, xp: 6,
              text: "Handbrake, neutral, shoulder. A hatchback rolls away down the bank with great dignity. The lane is one car longer.",
              room: "{name} shoulders a dead car off the road.",
              repeatText: "The next one's a van. You look at it, and it looks at you.", aid: { track: "trucks", points: 1 },
            }],
          }],
        },
        asks: {
          hl_pilar: [
            "\"Fuel, belts, wire, tape, anything with a charge in it. I've got drivers. I've got a road, sort of. What I haven't got is a truck in one piece.\"",
            "\"I've written the timetable. I've left the times off. I'm not a dreamer.\"",
          ],
          old_tom: ["\"Woman up at Stanfield wants to drive trucks to my gate.\" Tom spits. \"I've swept it twice.\""],
        },
        talk: ["They're mending trucks up at Stanfield. I'll believe it when one runs me over.", "Imagine it. Oranges."],
        takes: [{ to: ["hl_pilar"], track: "trucks", thanks: "crosses a line off the list, hard enough to tear it.", items: TRUCK_GIFTS }],
        next: [
          { to: "rolling", when: { type: "aid", track: "trucks", need: 16 } },
          { to: "stripped", when: { type: "time", hours: 10 * DAY } },
        ],
      },
      stripped: {
        id: "stripped",
        text: "Somebody stripped Pilar's trucks in the night, down to the wing mirrors. She has started again from the list.",
        measure: { track: "trucks", lines: ["The list is longer than it was.", "Some of the parts have come back, with no explanations.", "She's sleeping in the cab now, with a tyre iron."] },
        announce: "The trucks at Stanfield were stripped in the night. Pilar has sharpened a pencil and started again.",
        signs: { i_rest_stop: "Three semis stand on blocks with their hoods up and nothing underneath." },
        asks: { hl_pilar: ["\"They left the timetable. That's what gets me. They read it, and they left it.\" She holds out a fresh list."] },
        talk: ["If anybody tries to sell you a fan belt, ask where they got it.", "Whoever did it, they're wearing somebody's Christmas on their feet."],
        takes: [{ to: ["hl_pilar"], track: "trucks", thanks: "locks it in the cab, and checks the lock.", items: TRUCK_GIFTS }],
        next: [
          { to: "rolling", when: { type: "aid", track: "trucks", need: 18 } },
          { to: "parked", when: { type: "time", hours: 12 * DAY } },
        ],
      },
      rolling: {
        id: "rolling",
        text: "The convoy is running between Echo and the river. Three trucks, one timetable, and it's only ever a day late.",
        announce: "Engines on the interstate, and for once people are running towards them. The convoy is rolling.",
        flags: { "economy:prices": 0.85 },
        credit: {
          track: "trucks", from: "Pilar, at Stanfield", xp: 90, deed: "got the convoy moving",
          line: "There's a new line inked on Pilar's forearm, right at the crook of the elbow. It has your name on it, and a time. You're expected for dinner.", items: ["orange_juice", "ground_coffee"],
        },
        signs: {
          camp_square: "A blue truck stands inside the gate with its tailgate down, and half the camp is queuing up to work the horn.",
          i_rest_stop: "The timetable on the wall has times on it.",
          rail_yard: "Fresh tyre tracks cross the yard, three trucks wide.",
        },
        spawns: { camp_square: [{ template: "caravan_guard", max: 1, respawnMinutes: 90 }] },
        asks: { hl_pilar: ["\"Eleven minutes late out of Echo. ELEVEN.\" She has never looked happier."] },
        talk: ["I had an orange. I cried like a baby.", "Set my watch by it. Well. My calendar."],
        next: [{ to: "ambush", when: { type: "time", hours: 8 * DAY } }],
      },
      ambush: {
        id: "ambush",
        text: "Marauders have the convoy boxed in at the Plymouth off-ramp. The drivers have locked their doors and are waiting for somebody.",
        announce: "The convoy didn't arrive. It's boxed in at the Plymouth off-ramp, and the drivers are leaning on their horns.",
        flags: { "economy:prices": 1.1 },
        signs: { i_offramp: "Three trucks stand nose to tail between two rows of burning tyres, their horns going, on and off, like cattle." },
        spawns: { i_offramp: [{ template: "road_marauder", max: 3, respawnMinutes: 20 }] },
        asks: { hl_pilar: ["Pilar has the radio in both hands. \"They're at the off-ramp. They've got water for three days. I sent them. I sent them out there.\""] },
        talk: ["You can hear the horns from the bridge, if the wind's right.", "Nobody goes alone, they say. So nobody goes."],
        next: [
          { to: "home", when: { type: "count", event: "death", template: "road_marauder", count: 5 } },
          { to: "burnt", when: { type: "time", hours: 5 * DAY } },
        ],
      },
      home: {
        id: "home",
        text: "The convoy fought its way home. People ride along with it now, on the roofs, for the company.",
        announce: "The convoy is through! All three trucks, all the drivers, and somebody's dog.",
        flags: { "economy:prices": 0.8, "spawn:road_marauder": 0.4 },
        credit: {
          track: "fight", from: "Pilar, at Stanfield", xp: 110, deed: "broke the ambush on the convoy",
          line: "All three drivers have written to you, on the back of one timetable. The handwriting is terrible. You can make out 'thank' and 'dog'.", items: ["first_aid_kit"],
        },
        signs: {
          i_offramp: "Two rows of melted tyre mark the road, and someone has driven neatly down the middle of them.",
          i_rest_stop: "The three trucks are parked in a row, dented all down one side and very clean.",
        },
        asks: { hl_pilar: ["\"All of them answered,\" says Pilar. \"I called, and all of them answered.\""] },
        talk: ["My kid wants to be a truck when she grows up. Not a driver. A truck."],
        next: [{ to: "parked", when: { type: "time", hours: 16 * DAY } }],
      },
      burnt: {
        id: "burnt",
        text: "The marauders burned the convoy. The drivers walked home along the river, and the shelves are thin again.",
        announce: "There's a column of black smoke over the Plymouth off-ramp. The horns have stopped.",
        flags: { "economy:prices": 1.2 },
        signs: { i_offramp: "Three burnt-out trucks block the ramp. A dog's lead is tied to one door handle, cut through." },
        asks: { hl_pilar: ["\"They all walked back,\" says Pilar. \"Every one. Trucks are trucks.\" She is looking at the arm with the map on it. \"Give me a week.\""] },
        talk: ["No oranges, then.", "The drivers came in at dawn, singing. I think so they wouldn't do the other thing."],
        next: [{ to: "parked", when: { type: "time", hours: 10 * DAY } }],
      },
    },
  },

  hl_the_ash: {
    id: "hl_the_ash", title: "The Ash Circle", start: "embers", zones: ["cedar_vale", "oldtown"],
    stages: {
      embers: {
        id: "embers", text: "",
        next: [{ to: "preaching", when: { type: "time", hours: 5 * DAY } }],
      },
      preaching: {
        id: "preaching",
        text: "The Ash Circle is preaching in Cedar Vale. They say the mill has to burn. Some of the young ones have started to nod.",
        measure: { track: "buckets", lines: ["Nobody has filled so much as a bucket.", "There's a line of buckets from the canal to the yard.", "The mill's as ready as wood can be."] },
        announce: "There are ash circles on the doors in Cedar Vale this morning, one to a house, very neatly drawn.",
        signs: {
          cv_square: "A ring of ash has been drawn around the brick oven, and a few of the young ones stand about it and don't look up.",
          cv_mill_yard: "Sawdust lies in drifts against every wall, dry as flour.",
          church: "Somebody has been tracking ash up the crypt steps and across the flagstones.",
        },
        props: {
          cv_canal: [{
            name: "the bucket line", keywords: ["bucket line", "buckets", "bucket"],
            desc: "Pails, pans and a baby's bath, set out along the towpath toward the mill. Most of them are empty.",
            actions: [{
              verbs: ["fill", "carry", "haul", "use"], label: "Fill the buckets", energy: 12, once: "player", every: 5, xp: 6,
              text: "Dip, lift, walk, set down. By the end you've stopped spilling, and there are thirty yards of water standing ready.",
              room: "{name} works along the towpath, filling buckets.",
              repeatText: "Your hands won't close on another handle yet.", aid: { track: "buckets", points: 1 },
            }],
          }],
          cv_mill_yard: [{
            name: "the sawdust", keywords: ["sawdust", "drifts", "dust"],
            desc: "Years of it. One spark in there and the whole yard would go up with a sort of cough.",
            actions: [{
              verbs: ["shovel", "clear", "sweep", "wet", "move"], label: "Clear the sawdust", energy: 12, once: "player", every: 5, xp: 6,
              text: "You barrow it down to the pond and tip it in, load after load, until the boards show through along one whole wall.",
              room: "{name} barrows sawdust down to the pond.",
              repeatText: "You're sneezing sawdust. Give it a rest.", aid: { track: "buckets", points: 1 },
            }],
          }],
        },
        asks: {
          hl_odile: [
            "\"There's two ways to stop a fire. You can stand there with a bucket, and I'll take blankets, tarps, shovels, whatever holds water. Or you can ask why somebody wants one. Half those kids haven't had a hot meal since harvest. Put something on my table and I'll see they sit down to it.\"",
            "\"I don't hate them. I'd like that understood. I just won't have it burned.\"",
          ],
          mara: ["\"Ash on the chapel steps again. I scrub it off, and it's back. If they come for my pump I'll drown them in it.\""],
        },
        talk: ["He talks very quietly, that preacher. You have to lean in. That's the trick of it.", "My boy came home with ash on his forehead and wouldn't eat with us."],
        takes: [
          { to: ["hl_odile"], track: "hearth", thanks: "sets it on the long table, by the window, where people passing can smell it.", items: HEARTH_GIFTS },
          { to: ["hl_odile"], track: "buckets", thanks: "sends it down to the yard with the next pair of hands.", items: FIRE_GIFTS },
        ],
        next: [
          { to: "doubters", when: { type: "aid", track: "hearth", need: 18 } },
          { to: "saved", when: { type: "aid", track: "buckets", need: 18 } },
          { to: "fire", when: { type: "time", hours: 8 * DAY } },
        ],
      },
      doubters: {
        id: "doubters",
        text: "The Ash Circle came to Cedar Vale to preach and stayed for supper. Most of them have washed their faces.",
        announce: "The long table in Cedar Vale was full last night, and half the people at it had ash behind their ears.",
        flags: { "spawn:ash_zealot": 0.4, "spawn:ash_preacher": 0.4 },
        credit: {
          track: "hearth", from: "Odile, at Cedar Vale", xp: 100, deed: "fed the Ash Circle until it forgot why it was angry",
          line: "Odile has made you a stool for the long table. It has a small circle carved in the seat, and a smile cut into the circle.", items: ["bean_stew"],
        },
        signs: {
          cv_square: "The ash ring around the oven has been swept up and dug into the herb bed.",
          cv_hall: "There aren't enough chairs. People are eating standing up, and nobody seems to mind.",
        },
        asks: { hl_odile: ["\"One of them asked me to teach him dovetails. I had to go and stand outside for a bit.\""] },
        talk: ["Turns out the quiet one can play the spoons."],
        next: [{ to: "embers", when: { type: "time", hours: 20 * DAY } }],
      },
      fire: {
        id: "fire",
        text: "The mill at Cedar Vale is on fire. It isn't lost yet.",
        measure: { track: "buckets", lines: ["It's climbing.", "They're holding it at the yard.", "It's more steam than smoke."] },
        announce: "Fire at Cedar Vale! The timber yard is burning, and they're ringing every pan in the valley.",
        signs: {
          cv_mill_yard: "The timber stacks are burning from the inside, orange between the boards, and the heat pushes you back a step.",
          cv_saw_hall: "Smoke hangs from the rafters down to the height of your chin.",
          cv_square: "Everybody who can carry is running south with something that holds water.",
          cv_lane: "A tall leaning column of smoke stands to the south.",
        },
        props: {
          cv_mill_yard: [{
            name: "the burning stacks", keywords: ["burning stacks", "stacks", "fire", "flames", "blaze"],
            desc: "The near ones are gone. The far ones, by the hall doors, have only started to smoke.",
            actions: [{
              verbs: ["fight", "douse", "extinguish", "drench", "pull"], label: "Fight the fire", energy: 14, once: "player", every: 2, xp: 8,
              text: "Someone hands you a bucket and you pass it, and there's another. Then a stack shifts, and six of you put hooks in it and haul it clear of the doors.",
              room: "{name} takes a place in the line, face to the fire.",
              repeatText: "You're pulled out of the line and made to breathe. Not yet.", aid: { track: "buckets", points: 2 },
            }],
          }],
        },
        asks: { hl_odile: ["\"Blankets! Wet them! Anything, a tarp, a shovel!\" Odile's plaits are smoking."] },
        talk: ["Don't stand there!"],
        takes: [{ to: ["hl_odile"], track: "buckets", thanks: "throws it to the next pair of hands without looking.", items: FIRE_GIFTS }],
        next: [
          { to: "saved", when: { type: "aid", track: "buckets", need: 14 } },
          { to: "burnt", when: { type: "time", hours: 3 * DAY } },
        ],
      },
      saved: {
        id: "saved",
        text: "The Ash Circle lit its fire at the Cedar Vale mill, and Cedar Vale put it out. The big saw is turning.",
        announce: "They tried to burn the mill at Cedar Vale. This morning the big saw is turning, and you can hear it from the fields.",
        flags: { "price:plank": 0.6, "spawn:ash_zealot": 0.7 },
        credit: {
          track: "buckets", from: "Odile, at Cedar Vale", xp: 100, deed: "saved the mill at Cedar Vale",
          line: "The first board off the big saw has gone up over the hall door. It has names burned into it, and yours is spelled right.", items: ["claw_hammer", "nails"],
        },
        signs: {
          cv_saw_hall: "The big saw is running, and the whole floor hums with it.",
          cv_mill_yard: "One corner of the yard is black. The rest is stacked with new yellow timber.",
        },
        asks: { hl_odile: ["\"Hear that?\" says Odile, over the noise. \"That's my mother's saw.\""] },
        talk: ["Fresh sawdust. I'd forgotten that was a good smell."],
        next: [{ to: "embers", when: { type: "time", hours: 20 * DAY } }],
      },
      burnt: {
        id: "burnt",
        text: "The Cedar Vale mill yard burned. The hall is standing, without much of a roof, and Odile has started drawing a new one.",
        measure: { track: "raising", lines: ["It's a drawing, so far.", "The frame's going up.", "They're nailing the ridge."] },
        announce: "The fire at Cedar Vale is out. There's nothing left in the yard for it to eat.",
        flags: { "price:plank": 1.5, "price:firewood": 1.3 },
        signs: {
          cv_mill_yard: "Everything here is black, and it crunches.",
          cv_saw_hall: "There's sky where the roof was, and rain on the saw beds.",
        },
        props: {
          cv_saw_hall: [{
            name: "the new frame", keywords: ["new frame", "frame", "rafters", "roof"],
            desc: "Raw poles, pegged and lashed, and Odile's drawing nailed to the first of them.",
            actions: [{
              verbs: ["raise", "build", "lift", "nail", "repair"], label: "Raise a rafter", energy: 14, once: "player", every: 5, xp: 6,
              text: "On three. It goes up, sways, thinks about your head, and drops into its notch. There's one more line drawn on the sky.",
              room: "{name} helps walk a rafter upright.",
              repeatText: "Odile sends you down the ladder. \"Tired people fall.\"", aid: { track: "raising", points: 1 },
            }],
          }],
        },
        asks: { hl_odile: ["\"Trees grow,\" says Odile. \"I've got the drawing. Planks, nails, rope, if you see any. And hands.\""] },
        talk: ["One of the Circle's come to help with the roof. Nobody knows what to say, so nobody's said it."],
        takes: [{ to: ["hl_odile"], track: "raising", thanks: "turns it over, approves of it, and adds it to the pile.", items: { plank: 2, nails: 1, rope: 1, tarp: 2, claw_hammer: 3 } }],
        next: [
          { to: "raised", when: { type: "aid", track: "raising", need: 14 } },
          { to: "embers", when: { type: "time", hours: 14 * DAY } },
        ],
      },
      raised: {
        id: "raised",
        text: "Cedar Vale has put a new roof on the saw hall, and it's straighter than the old one.",
        announce: "They topped out the new saw hall at Cedar Vale today, and tied a green branch to the ridge.",
        flags: { "price:plank": 0.8 },
        credit: {
          track: "raising", from: "Odile, at Cedar Vale", xp: 80, deed: "raised the new roof at Cedar Vale",
          line: "There's a peg in the new roof with your initials on it. Odile says it's load-bearing. She says it twice.", items: ["work_gloves"],
        },
        signs: { cv_saw_hall: "The new roof is the colour of honey, and a dry green branch hangs from the ridge." },
        talk: ["You could dance in there. They did."],
        next: [{ to: "embers", when: { type: "time", hours: 16 * DAY } }],
      },
    },
  },
};

/** Add the Heartland's people, jobs and plots to the shared catalogs (idempotent). */
export function registerHeartland(): void {
  if (PLOTS.hl_black_water) return;
  Object.assign(TEMPLATES, TEMPLATES_HERE);
  Object.assign(QUESTS, QUESTS_HERE);
  for (const p of Object.values(PLOTS_HERE)) PLOTS[p.id] = { ...p, region: "heartland" };
  for (const p of PEOPLE) CHARACTERS[p.id] = person(p);

  // Jonah gives up his letter once you say who sent you, and again if it's lost before it's delivered.
  const jonah = CHARACTERS.hl_jonah!;
  jonah.nodes.hello!.options.unshift(
    { text: "Mara sent me.", to: "mara", when: { quest_incomplete: "hl_man_with_a_limp" } },
    { text: "She laughed about the sandwich.", to: "sandwich", when: { quest_done: "hl_man_with_a_limp" } },
  );
  jonah.nodes.mara = {
    says: ["The rope runs out of his hands and into the water, and he lets it. \"Is she all right?\" And then, quietly: \"Does she still talk to that pump?\""],
    options: [
      { text: "She's all right. She wants to know you are.", to: "letter", do: [{ give: "hl_jonah_letter" }, { trust: 2 }, { mood: 15 }] },
      { text: "I'll come back.", to: "hello" },
    ],
  };
  jonah.nodes.letter = {
    says: ["He writes it on his knee, without stopping, as if it had been ready for years. \"Give it to nobody else. And don't let anybody walk behind you.\""],
    options: [{ text: "I'll see she gets it.", to: "hello" }],
  };
  jonah.nodes.sandwich = {
    says: ["He puts his sleeve over his eyes for a moment. \"Good,\" he says. \"Good. That's good.\""],
    options: [{ text: "She'll wait for you.", to: "hello", do: [{ trust: 1 }] }],
  };

  // Mara will only ask someone who has already heard he might be out there.
  const mara = CHARACTERS.mara!;
  const search = questBranch("hl_man_with_a_limp", {
    ask: "I could go and look for Jonah.",
    pitch: "She looks at you for a long time. \"People say that,\" she says. \"Do you mean it?\"",
    status: "\"Anything?\" She sees your face. \"No. All right. Keep your ears open.\"",
    ready: "She sees the letter before you've said a word, and wipes her hands, and wipes them again.",
    handIn: "Mara. I found him.",
  });
  const [ask, ...rest] = search.options;
  mara.nodes.hello!.options.push(
    { ...ask!, when: { ...ask!.when, flag: "jonah_secret" } },
    { ...ask!, text: "The ferryman pulled a man with a limp out of the river.", when: { ...ask!.when, flag: "jonah_found", not_flag: "jonah_secret" } },
    ...rest,
  );
  Object.assign(mara.nodes, search.nodes);
}
