// The Gorge's storyline: a cracked gate in Bonneville Dam, and two honest answers to it. The Gorge
// can shore the gate up and keep its lights, or let the lake down and be safe in the dark. Rules for
// writing these are at the top of src/world/portland/storylines.ts.
//
// The lie of the land: Dodson, the falls and Portland are below the dam. Cascade Locks, the
// sternwheeler and Hood River are on the lake above it.

import type { PlotDef, QuestDef } from "../../engine/quests";

const DAY = 24;
const GATE_GIFTS = { plank: 2, pipe: 2, rope: 1, duct_tape: 1, rubber_sheet: 3, oil_can: 2, copper_coil: 2, wire: 1 };

const windlass = {
  name: "the windlass", keywords: ["windlass", "crank", "handwheel"],
  desc: "A handwheel as wide as a cart, geared down so far that a person can move forty tons with it, an inch at a time. It lets the lake out. Chalk on the housing: ONLY IF YOU MEAN IT.",
  actions: [{
    verbs: ["turn", "wind", "crank", "work", "use"], label: "Wind the lake down", energy: 14, once: "player" as const, every: 5, xp: 6,
    text: "You lean until something gives. Somewhere under your boots a valve the size of a door moves an inch, and the note of the river drops.",
    room: "{name} leans into the great handwheel, and the river changes its note.",
    repeatText: "Your arms have stopped taking orders. The water's still going out without you.", aid: { track: "lake", points: 1 },
  }],
};

export const GORGE_PLOTS: Record<string, PlotDef> = {
  gorge_cracked_gate: {
    id: "gorge_cracked_gate", title: "The Ninth Gate", start: "humming", zones: ["gorge_west", "gorge_east"], region: "pacific_northwest",
    stages: {
      humming: {
        id: "humming", text: "",
        next: [{ to: "weeping", when: { type: "time", hours: 6 * DAY } }],
      },
      weeping: {
        id: "weeping",
        text: "The ninth gate at Bonneville is weeping. The keeper wants timber and steel to brace it. Some people in the Gorge would sooner let the lake down and be done with it.",
        measure: { track: "gate", lines: ["The braces are a drawing on the back of a tide table.", "The first timbers are in.", "It's down to a drip."] },
        announce: "There's a crack in the ninth gate at Bonneville Dam, and a line of water coming through it that wasn't there last week.",
        signs: {
          gorge_bonneville: "From one of the shut gates, a thin white fan of water stands straight out into the air.",
          gorge_powerhouse: "Somebody has drawn a pencil line on the wall beside a wet patch, and dated it. There are four lines above it.",
          gorge_cascade_cafe: "Two sheets of paper are tacked by the door, headed KEEP HER and LET HER DOWN, with names under both.",
        },
        props: {
          gorge_bonneville: [{
            name: "the braces", keywords: ["braces", "brace", "timbers"],
            desc: "Railway ties and bridge steel, hauled up along the walkway behind the ninth gate. Wedges, a sledge, a bucket of grease.",
            actions: [{
              verbs: ["set", "wedge", "drive", "fit", "hammer", "work"], label: "Set a brace", energy: 14, once: "player", every: 5, xp: 6,
              text: "You drive a wedge until it stops ringing and starts thudding. The keeper lays a palm on the gate the way you'd check a child for fever.",
              room: "{name} drives a wedge in behind the ninth gate.",
              repeatText: "You're hitting your own thumb more than the wedge. Later.", aid: { track: "gate", points: 1 },
            }],
          }],
          gorge_navigation_lock: [windlass],
        },
        asks: {
          gorge_dam_keeper: [
            "\"Number nine. I've known for a year.\" The keeper wipes a gauge that's already clean. \"Timber, pipe, rubber, rope. I can brace her. I can't do it with what's in the shop.\"",
            "\"They want to let the lake down. Then she's a wall with a river going past. No lights. No line to the Locks.\"",
          ],
          gorge_captain: ["\"Let the lake down and I'm captain of a very large shed. But I've a cousin in Dodson, so don't ask me to vote.\""],
          gorge_lodge_keeper: ["\"I'm below that dam, love. I've started sleeping in my boots.\""],
          gorge_toll_boss: ["\"If she goes, everything downriver goes. If she stops, everything upriver goes dark. Somebody ought to look at it who isn't in love with it.\""],
        },
        talk: ["You can hear it at night, if the wind drops. A sort of whistle.", "My sister signed one sheet and I signed the other. Dinner was quiet.", "No lights, or no Dodson. I know which I'd miss. I'm not proud of it."],
        takes: [{ to: ["gorge_dam_keeper"], track: "gate", thanks: "is already measuring where it goes.", items: GATE_GIFTS }],
        next: [
          { to: "held", when: { type: "aid", track: "gate", need: 14 } },
          { to: "lowered", when: { type: "aid", track: "lake", need: 10 } },
          { to: "straining", when: { type: "time", hours: 7 * DAY } },
        ],
      },
      straining: {
        id: "straining",
        text: "The crack has reached the top of the ninth gate. The whole dam hums a note it never used to, and people below it are carrying their beds uphill.",
        measure: { track: "gate", lines: ["The keeper hasn't slept.", "The braces groan, and hold.", "The note is dropping."] },
        announce: "The crack in the ninth gate has reached the top. Below Bonneville, people are carrying their beds uphill.",
        flags: { "economy:prices": 1.1 },
        signs: {
          gorge_bonneville: "The ninth gate bows, very slightly. Once you've seen it you can't look at anything else.",
          gorge_powerhouse: "Every loose thing in the hall is buzzing: the thermos, the glass, your teeth.",
          gorge_multnomah_lodge: "Mattresses go past the windows, uphill, on people's heads.",
        },
        props: {
          gorge_bonneville: [{
            name: "the braces", keywords: ["braces", "brace", "timbers"],
            desc: "The timbers behind the ninth gate are creaking like a ship. Two have split. There are more, and there's a sledge.",
            actions: [{
              verbs: ["set", "wedge", "drive", "fit", "hammer", "work"], label: "Set a brace", energy: 14, once: "player", every: 5, xp: 8,
              text: "Spray in your eyes, a timber on your shoulder, somebody shouting numbers. It goes in. The creaking moves along to the next one.",
              room: "{name} goes in under the spray with a timber.",
              repeatText: "Somebody pulls you back by the collar. \"Breathe first.\"", aid: { track: "gate", points: 1 },
            }],
          }],
          gorge_navigation_lock: [windlass],
        },
        asks: {
          gorge_dam_keeper: ["\"I should have told somebody a year ago.\" The keeper holds out a hand for whatever you've brought, without looking. \"Well. I'm telling you.\""],
          gorge_lodge_keeper: ["\"Everybody's uphill but me. Somebody has to mind the stew.\""],
          gorge_toll_boss: ["\"No toll today. Anybody heading away from that thing walks free.\""],
        },
        talk: ["Do you feel that? In your teeth?", "I've packed twice and unpacked once.", "Let the lake down. Just let it down. What's a light bulb worth?"],
        takes: [{ to: ["gorge_dam_keeper"], track: "gate", thanks: "takes it at a run.", items: GATE_GIFTS }],
        next: [
          { to: "held", when: { type: "aid", track: "gate", need: 18 } },
          { to: "lowered", when: { type: "aid", track: "lake", need: 10 } },
          { to: "broken", when: { type: "time", hours: 5 * DAY } },
        ],
      },
      held: {
        id: "held",
        text: "The ninth gate is braced and dry, and there's power to spare. The keeper has run a line all the way along the main street at Cascade Locks.",
        announce: "The ninth gate is holding. Tonight there are street lamps in Cascade Locks.",
        flags: { "economy:prices": 0.9, "price:battery_cells": 0.6 },
        credit: {
          track: "gate", from: "the dam keeper", xp: 90, deed: "braced the ninth gate at Bonneville",
          line: "The keeper has stencilled the braces, the way the builders stencilled the gates. Number four has your name on it. It's holding up its share of the river.", items: ["electric_lantern"],
        },
        signs: {
          gorge_bonneville: "Behind the ninth gate stands a forest of timber and steel, with names stencilled on it.",
          gorge_cascade_locks: "Electric bulbs hang all down the main street, and moths have come from miles away to see.",
        },
        asks: {
          gorge_dam_keeper: ["\"Slept nine hours.\" The keeper sounds suspicious about it. \"Nothing happened.\""],
          gorge_captain: ["\"Lights on the shore! I can see what I'm about to hit.\""],
        },
        talk: ["We sat under the street lamp and played cards till two. Just because we could.", "I signed the other sheet. I went up and said sorry to the keeper. Got a cup of tea."],
        next: [{ to: "humming", when: { type: "time", hours: 20 * DAY } }],
      },
      lowered: {
        id: "lowered",
        text: "The lake has been let down behind Bonneville. Nobody below it need be afraid of it, and nobody above it has a light. Salmon are stranded in the dry steps of the ladder.",
        measure: { track: "salmon", lines: ["The pools are shrinking.", "People are coming with buckets.", "There's hardly a fish left to carry."] },
        announce: "The turbines at Bonneville have stopped. It's so quiet in the Gorge that people have come outside to listen.",
        flags: { "price:battery_cells": 1.5, "price:fish": 0.8 },
        credit: {
          track: "lake", from: "the lodge keeper", xp: 90, deed: "let the lake down at Bonneville",
          line: "Forty people below the dam slept in their own beds on Tuesday, love, and most of them haven't the least idea why. I do. There's stew on, whenever you're passing.", items: ["wool_blanket"],
        },
        signs: {
          gorge_bonneville: "All the gates stand open and the river walks through. No windows are lit.",
          gorge_powerhouse: "Nothing turns. A tap drips somewhere, and it takes a long time for the sound to come back.",
          gorge_marine_park: "The river has gone out and left a field of mud, a hundred bottles, and somebody's piano.",
          gorge_sternwheeler: "She sits on the mud, leaning a little, and all the cups have slid to one side.",
        },
        props: {
          gorge_fish_ladder: [{
            name: "the stranded salmon", keywords: ["stranded salmon", "stranded", "buckets", "bucket"],
            desc: "Backs out of the water, going round and round in a pool the size of a bathtub. Someone has left buckets.",
            actions: [{
              verbs: ["carry", "rescue", "save", "help", "catch", "fill"], label: "Carry salmon up to the river", energy: 10, once: "player", every: 5, xp: 6,
              text: "It's as long as your arm and all of it is muscle. You run. At the top it goes off your hands like something fired, and is gone upriver.",
              room: "{name} runs up the ladder with a bucket that's fighting back.",
              repeatText: "You're soaked and shaking. Someone takes the bucket and points you at a fire.", aid: { track: "salmon", points: 1 },
            }],
          }],
        },
        asks: {
          gorge_dam_keeper: ["The keeper is sitting on a dead generator. \"It was right,\" they say after a while. \"I'd have done it myself, if I'd been anybody else.\""],
          gorge_captain: ["\"Mind the slope. I've taken to calling it a hillside residence.\""],
          gorge_lodge_keeper: ["\"First night's sleep in a month. I burned the porridge, I was that rested.\""],
        },
        talk: ["It's the dark I can't get used to. We'd only just got used to the light.", "There's a whole town under that lake, you know. You can see the chimneys now.", "The fish are stuck in the ladder. Somebody ought to do something. I suppose I'm somebody."],
        next: [
          { to: "filling", when: { type: "aid", track: "salmon", need: 10 } },
          { to: "filling", when: { type: "time", hours: 14 * DAY } },
        ],
      },
      filling: {
        id: "filling",
        text: "With the lake down, the keeper could get at the ninth gate at last. There's a new plate on it, and the water is coming back up an inch at a time.",
        announce: "The water is coming back up behind Bonneville, an inch at a time, against a mended gate.",
        credit: {
          track: "salmon", from: "the dam keeper", xp: 50, deed: "carried the salmon up the ladder",
          line: "I count them at the window. Always have. This year there's a second column on the sheet, headed CARRIED. I thought you'd like to know it's the longer one.", items: ["pdx_smoked_salmon"],
        },
        signs: {
          gorge_bonneville: "A new steel plate is riveted across the ninth gate, brighter than anything round it.",
          gorge_marine_park: "The mud is going under again. Somebody rescued the piano.",
        },
        asks: { gorge_dam_keeper: ["\"Couldn't have reached that crack with the lake up. So.\" It's as near as the keeper will come to saying it."] },
        talk: ["One turbine's back. The bulb in the café went on and everybody clapped, then pretended they hadn't."],
        next: [{ to: "humming", when: { type: "time", hours: 14 * DAY } }],
      },
      broken: {
        id: "broken",
        text: "The ninth gate let go in the night. Below the dam the river took the low road and everything on it. Above, the lake is mud.",
        announce: "In the night, a sound like a train that doesn't pass. The ninth gate at Bonneville has gone.",
        flags: { "economy:prices": 1.3, "price:battery_cells": 1.5, "price:canned_food": 1.3 },
        measure: { track: "digging", lines: ["The lodge is taking everybody.", "There's a path through the mud now.", "Most of the doors open again."] },
        signs: {
          gorge_bonneville: "Where the ninth gate was there's a gap, and the whole river is leaning into it.",
          gorge_dodson: "The flood has shoved the jam into a heap, trucks on trucks, with a tree through the middle.",
          gorge_multnomah: "Mud lies to the lodge's windowsills, and there's a line of blankets drying on the bridge.",
          gorge_marine_park: "The river has gone out and left a field of mud.",
          gorge_powerhouse: "Nothing turns. The far end of the hall is open to the sky.",
        },
        props: {
          gorge_multnomah: [{
            name: "the mud", keywords: ["mud", "silt", "shovels"],
            desc: "Waist-deep against the lodge wall, with a chair leg sticking out of it. There's a row of shovels, and a row of people.",
            actions: [{
              verbs: ["dig", "shovel", "clear", "move", "work"], label: "Dig out the lodge", energy: 14, once: "player", every: 5, xp: 8,
              text: "You dig down to a doorstep, and then a doormat. WELCOME, it says. The lodge keeper laughs until they have to sit down.",
              room: "{name} takes a shovel from the row and starts on the mud.",
              repeatText: "Your hands won't close on the handle. There's stew.", aid: { track: "digging", points: 1 },
            }],
          }],
        },
        asks: {
          gorge_dam_keeper: ["The keeper is standing where you can see the gap. \"Two people at Dodson,\" they say. \"I asked their names.\""],
          gorge_lodge_keeper: ["\"Forty-one for supper, and mud in the flour. Bring food if you've got it, and a shovel if you haven't.\""],
          gorge_toll_boss: ["\"Two dollars. It's going to the lodge. You want to argue about it?\""],
        },
        talk: ["We all knew. That's what gets me. There was a sheet of paper on the wall.", "I found my boat. It's in a tree. It's a nice tree."],
        takes: [{ to: ["gorge_lodge_keeper"], track: "digging", thanks: "calls it over their shoulder into the kitchen, and somebody cheers.", items: { canned_food: 2, wool_blanket: 2, shovel: 3, water_bottle: 1, bean_stew: 3, potato: 1, apple: 1, firewood: 1 } }],
        next: [
          { to: "dug_out", when: { type: "aid", track: "digging", need: 16 } },
          { to: "dug_out", when: { type: "time", hours: 18 * DAY } },
        ],
      },
      dug_out: {
        id: "dug_out",
        text: "The Gorge has dug itself out. At Bonneville a crew from both ends of the river is hanging a new ninth gate, cut from the deck of a barge.",
        announce: "They're hanging a new gate at Bonneville, cut from the deck of a barge. Both ends of the river have come to pull.",
        credit: {
          track: "digging", from: "the lodge keeper", xp: 70, deed: "dug out Multnomah Lodge",
          line: "I've kept the doormat, love, mud and all. It's over the fireplace. Whoever asks, I tell them who found it.", items: ["wool_blanket", "pdx_hard_cider"],
        },
        signs: {
          gorge_bonneville: "A gate cut from a barge hangs in the ninth bay, half a ship's name still painted on it.",
          gorge_multnomah: "There's a brown line on the lodge wall, higher than your head, with a date cut into the stone beside it.",
        },
        asks: { gorge_dam_keeper: ["\"There's four of us now. On the dam.\" The keeper seems unsure what to do with the information. \"They bring sandwiches.\""] },
        talk: ["If that gate weeps, there's a bell now. Everybody's got a rope to it."],
        next: [{ to: "humming", when: { type: "time", hours: 20 * DAY } }],
      },
    },
  },
};

export const GORGE_STORY_QUESTS: Record<string, QuestDef> = {
  gorge_second_opinion: {
    id: "gorge_second_opinion", title: "A Second Opinion", giver: "gorge_toll_boss",
    returnTo: "Talk to the toll boss at the Bridge of the Gods.",
    during: { plot: "gorge_cracked_gate", stages: ["weeping", "straining"], over: ["held", "lowered", "filling", "broken", "dug_out"], lapse: "The gate has given its own opinion." },
    offer: "\"The keeper says it's fine. The keeper would say it's fine with fish going past the window. Go and stand in the powerhouse. Then the lock, then the ladder. Count the wet places. Then tell me, not them.\"",
    reminder: "\"Powerhouse, lock, ladder. Count the wet places.\"",
    complete: "The toll boss listens, looks at the cash box, and lifts out the whole tray. \"There's bridge steel under a tarp behind the booth. It'll be on the walkway by dark. You didn't see who sent it.\"",
    objectives: [
      { type: "visit", area: "gorge_powerhouse", label: "Look over the powerhouse" },
      { type: "visit", area: "gorge_navigation_lock", label: "Look over the navigation lock" },
      { type: "visit", area: "gorge_fish_ladder", label: "Look over the fish ladder" },
    ],
    rewards: { xp: 90, items: ["duct_tape", "pipe"], aid: { track: "gate", points: 4 } },
  },
};
