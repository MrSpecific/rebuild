// Portland's world plots: stories everyone shares, that go somewhere whether or not anybody
// steps in. How stages, tracks and helpers work: src/engine/quests.ts and src/engine/story.ts.
//
// Writing one: every stage needs a way on by itself (a time), so nothing waits forever for
// players who aren't there. A stage worth stopping should be stoppable by one determined person,
// and much quicker with company. Good and bad endings both leave the city different for a while.
// People say what they need in `asks`; nothing spells out commands.

import type { PlotDef, PlotStage, QuestDef } from "../../engine/quests";

const DAY = 24;

/** The gang after its boss: added to the Rust Gang plot in quests.ts. */
export const RUST_GANG_STAGES: Record<string, PlotStage> = {
  leaderless: {
    id: "leaderless",
    text: "Kingpin Rook is dead and the Rust Gang has no boss. Some of them want out. Road Captain Vee wants the crown.",
    measure: {
      track: "amnesty",
      lines: ["A few deserters sit at the edge of the Square, and nobody will sit near them.", "More of them come in each night, and they're being fed.", "Most of the gang's camps are empty now."],
    },
    announce: "Kingpin Rook is dead. All over the city, Rust Gang fires burn with nobody giving orders around them.",
    flags: { "spawn:raider": 0.75, "spawn:pdx_rust_boss": 0 },
    credit: {
      track: "fight", from: "The Square", xp: 60, deed: "fought the Rust Gang until its king fell",
      line: "Somebody has chalked a crown on the bricks of the Square, upside down, with names around it. Yours is one of them.",
    },
    signs: { pdx_pioneer_square: "Four thin figures in cut-off rust-red jackets sit on the lowest steps, hands where everyone can see them." },
    asks: {
      pdx_steward: ["\"Rook's people are walking in with their hands up. They're hungry, and half my list wants them hanged. If somebody fed them, at least they'd have a reason to stay on this side of it.\""],
    },
    talk: ["They say Vee's already measuring that crown.", "One of the gang asked me for bread yesterday. Asked. I didn't know what to do with my face."],
    takes: [{
      to: ["pdx_steward"], track: "amnesty", thanks: "walks it over to the steps, and the figures there eat without looking up.",
      items: { canned_food: 2, cooked_meat: 2, fish: 1, pdx_smoked_salmon: 2, potato: 1, egg: 1, pdx_cart_noodles: 2, pdx_marionberries: 1, pdx_hazelnuts: 1 },
    }],
    next: [
      { to: "amnesty", when: { type: "aid", track: "amnesty", need: 14 } },
      { to: "vee", when: { type: "time", hours: 5 * DAY } },
    ],
  },
  amnesty: {
    id: "amnesty",
    text: "The Square took in the Rust Gang's deserters. They're fixing the roads they used to rob.",
    announce: "The Square has opened its list to the Rust Gang's deserters. There's hardly any gang left to go back to.",
    flags: { "spawn:raider": 0.25, "spawn:pdx_rust_boss": 0, "economy:prices": 0.9 },
    credit: {
      track: "amnesty", from: "The Square's steward", xp: 80, deed: "fed the enemy and ended a war",
      line: "One of the deserters finds you, holds out a hand, thinks better of it, and leaves something at your feet instead.", items: ["pdx_road_sign_plate"],
    },
    signs: {
      pdx_pioneer_square: "A crew in rust-red jackets with the sleeves dyed blue is relaying the bricks.",
      pdx_steel_bridge: "Fresh planks cover the holes in the deck, and someone has painted SORRY on the first one.",
    },
    talk: ["The one who robbed me last winter fixed my roof on Tuesday. I still count the spoons."],
    next: [{ to: "rising", when: { type: "time", hours: 14 * DAY } }],
  },
  vee: {
    id: "vee",
    text: "Road Captain Vee has the Rust Gang now, and Vee likes to move fast.",
    announce: "Engines at night. Road Captain Vee has taken Rook's crown, and the Rust Gang rides again.",
    flags: { "spawn:raider": 1.75, "spawn:pdx_rust_boss": 0, "spawn:pdx_rust_gunner": 2 },
    signs: { pdx_raceway: "A crown of welded bolts hangs from the start gantry, turning in the wind." },
    talk: ["You hear them before you see them now. That's Vee all over.", "Rook wanted your money. Vee wants to win."],
    next: [
      { to: "scattered", when: { type: "count", event: "death", template: "pdx_road_captain", count: 1 } },
      { to: "rising", when: { type: "time", hours: 10 * DAY } },
    ],
  },
};

export const PORTLAND_PLOTS: Record<string, PlotDef> = {
  the_cough: {
    id: "the_cough", title: "The Long Cough", start: "spreading",
    stages: {
      spreading: {
        id: "spreading",
        text: "A cough is going round Portland, tent to tent. The street clinic is short of everything that helps.",
        measure: { track: "medicine", lines: ["The clinic's shelves are bare.", "There's something on the clinic's shelves again.", "The clinic is nearly keeping up."] },
        announce: "The cough is back in Portland. It starts in the tents, the way it always does.",
        flags: { "price:medicinal_herbs": 1.4, "price:pdx_salve": 1.3 },
        signs: {
          pdx_nw_clinic: "Every chair is taken, and the people in them are all coughing.",
          pdx_old_town: "From the upper windows comes the sound of coughing, first one, then another answering.",
        },
        asks: {
          pdx_medic: [
            "\"Hear that? That's nine of them since Sunday. Herbs, honey, syrup, whatever you can put in my hands. If I get ahead of it now it stays a cough.\"",
            "\"I've seen this one before. It's slow, and then it isn't. I need medicine before it isn't.\"",
          ],
          pdx_grotto_keeper: ["\"I send the medic what syrup I can. Leave remedies with me if I'm nearer, I'll see they get there.\""],
        },
        talk: ["Half the tents were coughing last night. I slept outside.", "The medic's boiling weeds. That's how bad it's getting."],
        takes: [{
          to: ["pdx_medic", "pdx_grotto_keeper"], track: "medicine", thanks: "sets it aside for the sick.",
          items: { medicinal_herbs: 1, pdx_honey: 2, pdx_salve: 2, pdx_elderberry_syrup: 3 },
        }],
        next: [
          { to: "contained", when: { type: "aid", track: "medicine", need: 12 } },
          { to: "outbreak", when: { type: "time", hours: 7 * DAY } },
        ],
      },
      contained: {
        id: "contained",
        text: "The cough was stopped before it got into people's chests. The clinic has empty chairs.",
        announce: "The clinic has empty chairs tonight. Portland's cough has been stopped early.",
        flags: { "price:medicinal_herbs": 0.8 },
        credit: {
          track: "medicine", from: "The street medic", xp: 60, deed: "stopped the cough before it spread",
          line: "The medic has pinned a list to the clinic door, headed PEOPLE WHO DIDN'T DIE. Under it is a shorter one, headed WHY. You're on that one.", items: ["pdx_salve"],
        },
        signs: { pdx_nw_clinic: "Two lists are pinned inside the door, a long one and a short one." },
        talk: ["My sister's breathing easy again. I don't know who to thank, so I'm thanking everybody."],
        next: [{ to: "spreading", when: { type: "time", hours: 21 * DAY } }],
      },
      outbreak: {
        id: "outbreak",
        text: "The cough has turned into fever. The Square is roped off in quarters and the clinic is laying people in the hall.",
        measure: { track: "medicine", lines: ["It's still getting worse.", "The worst wards are holding.", "Fewer new ones each day."] },
        announce: "The cough has turned. There's fever in Portland, and the markets are thinning out.",
        flags: { "price:medicinal_herbs": 1.8, "price:pdx_salve": 1.6, "price:pdx_honey": 1.5, "spawn:survivor": 0.5 },
        signs: {
          pdx_nw_clinic: "Makeshift beds run the length of the hall, and there's a path between them one person wide.",
          pdx_pioneer_square: "Rope divides the tents into quarters, and each quarter keeps its own fire.",
          pdx_skidmore: "Half the stalls are shuttered.",
        },
        asks: {
          pdx_medic: ["The medic is asleep on their feet. \"What have you got? Anything. Give it here.\""],
          pdx_steward: ["\"I'm crossing names off faster than I'm writing them. The medic's up on 23rd with nothing on the shelves. If you can carry, carry.\""],
          pdx_grotto_keeper: ["\"I've stopped ringing the bell. There were too many. Remedies, if you have them, please.\""],
        },
        talk: ["Don't shake hands. Don't even wave close.", "They're digging at Lone Fir. I didn't ask how many."],
        takes: [{
          to: ["pdx_medic", "pdx_grotto_keeper"], track: "medicine", thanks: "is already walking it down the row of beds.",
          items: { medicinal_herbs: 1, pdx_honey: 2, pdx_salve: 2, pdx_elderberry_syrup: 3 },
        }],
        next: [
          { to: "broken", when: { type: "aid", track: "medicine", need: 24 } },
          { to: "aftermath", when: { type: "time", hours: 12 * DAY } },
        ],
      },
      broken: {
        id: "broken",
        text: "The fever broke. Portland is thin and tired, and still here.",
        announce: "The fever has broken. In the Square they're taking down the ropes.",
        credit: {
          track: "medicine", from: "The street medic", xp: 120, deed: "carried medicine through the fever",
          line: "The medic doesn't say anything. They just hold on to your sleeve for a while.", items: ["pdx_elderberry_syrup", "bandage"],
        },
        signs: { pdx_pioneer_square: "The quarantine ropes have been taken down and strung with washing." },
        talk: ["I'd forgotten what a quiet night sounds like."],
        next: [{ to: "spreading", when: { type: "time", hours: 24 * DAY } }],
      },
      aftermath: {
        id: "aftermath",
        text: "The fever burned itself out. There are new rows at Lone Fir, and a lot of empty tents.",
        announce: "The fever is over, because it ran out of people. The caretaker at Lone Fir has asked for help with the names.",
        flags: { "spawn:survivor": 0.5, "economy:prices": 1.1 },
        signs: {
          pdx_lone_fir: "Along the east fence are three new rows, the earth still dark, each marked with a painted brick.",
          pdx_pioneer_square: "Gaps show between the tents, squares of clean brick where somebody used to live.",
        },
        asks: { pdx_medic: ["\"I had the beds. I had the hands. I didn't have the medicine.\" The medic goes back to scrubbing the floor."] },
        talk: ["There's a tent by ours nobody's taken down. Nobody wants to be the one."],
        next: [{ to: "spreading", when: { type: "time", hours: 24 * DAY } }],
      },
    },
  },

  the_levee: {
    id: "the_levee", title: "The River", start: "dry",
    stages: {
      dry: {
        id: "dry", text: "",
        next: [{ to: "rising", when: { type: "time", hours: 6 * DAY } }],
      },
      rising: {
        id: "rising",
        text: "The Columbia is up, and the old Vanport levee is weeping. Nobody has looked after it since the end.",
        measure: { track: "levee", lines: ["It won't hold as it is.", "The low places are being built up.", "It might actually hold."] },
        announce: "The Columbia is rising. At Vanport, water is coming through the foot of the levee.",
        signs: {
          pdx_vanport: "Brown water stands in the low ground, and a wet line runs along the foot of the levee.",
          pdx_houseboats: "The rafts ride so high on their pilings that the walkways slope up to them.",
          pdx_columbia_slough: "The channel has swallowed the trail in places, and a culvert under the levee is roaring.",
        },
        props: {
          pdx_vanport: [{
            name: "the sandbags", keywords: ["sandbags", "sandbag", "bags", "seep"],
            desc: "A heap of empty feed sacks, a hill of sand and one shovel, next to the place where the levee is weeping. The wall of filled ones is knee high.",
            actions: [{
              verbs: ["fill", "stack", "shovel", "use", "repair"], label: "Fill and stack sandbags", energy: 12, once: "player", every: 5, xp: 6,
              text: "Shovel, tie, carry, drop, again. When your arms quit, the wall is a course higher than it was.",
              room: "{name} shovels sand and stacks bags against the seep.",
              repeatText: "Your back won't do another round yet.", aid: { track: "levee", points: 1 },
            }],
          }],
          pdx_columbia_slough: [{
            name: "the culvert", keywords: ["culvert", "drain", "grate"],
            desc: "A concrete pipe under the levee, its flap gate jammed open with branches. The river is coming through it the wrong way.",
            actions: [{
              verbs: ["clear", "pull", "push", "repair", "open"], label: "Clear the flap gate", energy: 12, once: "player", every: 5, xp: 6,
              check: { stat: "str", dc: 9, fail: "You haul at the branches and the river hauls back." },
              text: "The jam gives all at once. The flap claps shut, and the roar drops to a mutter.",
              room: "{name} drags branches out of the culvert.",
              repeatText: "The river will bring more branches. For now the gate is moving freely.", aid: { track: "levee", points: 1 },
            }],
          }],
          pdx_houseboats: [{
            name: "the mooring lines", keywords: ["mooring", "lines", "moorings", "pilings"],
            desc: "The lines were tied for a lower river. They hum.",
            actions: [{
              verbs: ["tie", "loosen", "secure", "repair", "pull"], label: "Re-tie the moorings", energy: 10, once: "player", every: 5, xp: 6,
              text: "House by house you ease the lines and tie them again higher up. A child counts the houses for you, loudly, and gets it wrong.",
              room: "{name} works along the rafts, re-tying lines.",
              repeatText: "They're as good as you can make them for now.", aid: { track: "levee", points: 1 },
            }],
          }],
        },
        asks: {
          pdx_skipper: [
            "\"Two fingers since breakfast. If Vanport goes, that water comes round behind us. There's sand and sacks up at the levee, and not enough backs. And bring me tarps, rope, anything that'll hold.\"",
            "\"She took this place in '48, in one afternoon. I'd like to be out of her way or ready for her, and we can't get out of her way.\"",
          ],
          pdx_smith: ["\"River's up. If the levee goes, my forge is a pond.\""],
        },
        talk: ["Water in the cellar this morning. There's never water in the cellar.", "Anyone who can lift a shovel ought to be at Vanport."],
        takes: [{ to: ["pdx_skipper"], track: "levee", thanks: "throws it onto the pile bound for the levee.", items: { tarp: 2, rope: 2, duct_tape: 1, pipe: 1 } }],
        next: [
          { to: "held", when: { type: "aid", track: "levee", need: 14 } },
          { to: "flooded", when: { type: "time", hours: 7 * DAY } },
        ],
      },
      held: {
        id: "held",
        text: "The levee held. The river went by with an inch to spare, and left the fishing better than anyone remembers.",
        announce: "The river has crested, and the Vanport levee held. They're ringing pots and pans on the floating homes.",
        flags: { "price:fish": 0.7, "spawn:pdx_otter": 1.5, "spawn:beaver": 1.5 },
        credit: {
          track: "levee", from: "The moorage skipper", xp: 90, deed: "held the Vanport levee",
          line: "The skipper has cut a notch in the wheelhouse door for how high the water came, and your name beside it.", items: ["pdx_smoked_salmon", "pdx_smoked_salmon"],
        },
        signs: {
          pdx_vanport: "A long wall of sandbags follows the levee, already sprouting grass.",
          pdx_houseboats: "Silt marks on the pilings show how high the river came.",
        },
        talk: ["An inch. I measured. One inch."],
        next: [{ to: "dry", when: { type: "time", hours: 14 * DAY } }],
      },
      flooded: {
        id: "flooded",
        text: "The Vanport levee broke. The plain is a lake, the rats have moved uphill, and the moorage lost four houses.",
        measure: { track: "cleanup", lines: ["Nobody knows where to start.", "The breach is being closed.", "The water's going down."] },
        announce: "The Vanport levee has gone. For the second time in its life, the plain is a lake.",
        flags: { "price:fish": 1.3, "spawn:deer": 0.5, "spawn:rabbit": 0.5, "spawn:rat_swarm": 1.5 },
        signs: {
          pdx_vanport: "Most of it is under water. The track crosses on what's left of the levee, past a gap where the river comes and goes as it likes.",
          pdx_houseboats: "Four rafts are gone from the end of the row, and their ropes trail in the current.",
          pdx_raceway: "A foot of brown water covers the back straight.",
          pdx_kenton: "Families from the low ground are camped around the statue's boots.",
        },
        props: {
          pdx_vanport: [{
            name: "the breach", keywords: ["breach", "gap", "break", "hole"],
            desc: "A bite out of the levee as wide as a house. People have started throwing in rubble from both sides.",
            actions: [{
              verbs: ["fill", "close", "block", "repair", "use"], label: "Haul rubble into the breach", energy: 14, once: "player", every: 5, xp: 6,
              text: "You roll a slab of old racetrack to the edge and let it go. The splash is enormous. The gap is very slightly smaller.",
              room: "{name} heaves rubble into the breach.",
              repeatText: "You've moved all the stone you can for now.", aid: { track: "cleanup", points: 1 },
            }],
          }],
        },
        spawns: { pdx_vanport: [{ template: "rat_swarm", max: 1, respawnMinutes: 90 }], pdx_kenton: [{ template: "rat_swarm", max: 1, respawnMinutes: 120 }] },
        asks: {
          pdx_skipper: ["\"Four houses. I could hear them going.\" The skipper clears their throat. \"There's a hole to stop up at Vanport. I'll send whatever tarp and rope you bring me.\""],
          pdx_smith: ["\"My doorstep's a beach. Pipe, rope, bring it to the skipper. And somebody shift some rock into that hole.\""],
        },
        talk: ["The rats came up the hill in a line, like they'd planned it.", "We all saw it coming. That's the part I can't get past."],
        takes: [{ to: ["pdx_skipper"], track: "cleanup", thanks: "ties it down on the skiff bound for the breach.", items: { tarp: 2, rope: 2, duct_tape: 1, pipe: 1 } }],
        next: [
          { to: "drained", when: { type: "aid", track: "cleanup", need: 12 } },
          { to: "drained", when: { type: "time", hours: 15 * DAY } },
        ],
      },
      drained: {
        id: "drained",
        text: "The flood has drained off Vanport and left it black, flat and soft. Everything is coming up green.",
        announce: "The water is off Vanport at last. Under it the ground is black as coffee.",
        flags: { "price:potato": 0.7, "price:grain": 0.7, "price:wild_greens": 0.7 },
        credit: {
          track: "cleanup", from: "The moorage skipper", xp: 70, deed: "closed the breach at Vanport",
          line: "They've planted willows where the levee broke, one for everyone who hauled stone. Yours is third from the end.",
        },
        signs: { pdx_vanport: "A row of willow whips marks where the levee was mended, and the silt is thick with seedlings." },
        talk: ["Best soil I ever put a hand in. Hell of a way to get it."],
        next: [{ to: "dry", when: { type: "time", hours: 14 * DAY } }],
      },
    },
  },

  the_bridge: {
    id: "the_bridge", title: "The Wall on the Bridge", start: "shut",
    stages: {
      shut: {
        id: "shut",
        text: "The Washington militia keeps the Interstate Bridge shut and won't say why. Some want to feed them. Some want to be ready for them.",
        measure: { track: "bread", lines: ["Nobody has crossed the wall with so much as a loaf.", "Food has been seen going over the wall.", "The sentries have started saying good morning."] },
        announce: "The militia has chained the door in the bridge wall again. No trade day this month.",
        signs: { pdx_interstate_bridge: "No smoke rises from the sentries' fire, and there's no smell of food on the wind." },
        asks: {
          pdx_militia: [
            "The sentry looks at your pack a moment too long. \"You carrying food? No. Forget I asked.\"",
            "\"We're fine. Everybody's fine over there.\" The sentry's belt has three new holes in it.",
          ],
          pdx_steward: ["\"Forty rifles on that bridge and no trade day. I'm not saying they're coming. I'm saying I'd like more than clipboards if they do. Anything with an edge or a trigger, and I'll see it's shared out.\""],
          pdx_skipper: ["\"They used to haggle. Now they pay whatever I ask, for fish heads. You think about what that means.\""],
        },
        talk: ["You ever see a militia sentry eat? No. Nor me, lately.", "The steward's handing out spears in the Square. Can't be for the pigeons."],
        takes: [
          {
            to: ["pdx_militia"], track: "bread", thanks: "looks both ways, and passes it through the gap in the wall to somebody small.",
            items: { canned_food: 2, cooked_meat: 2, fish: 1, pdx_smoked_salmon: 2, potato: 1, grain: 2, egg: 1, pdx_marionberry_jam: 2, pdx_hazelnuts: 1, raw_meat: 1 },
          },
          {
            to: ["pdx_steward"], track: "arms", thanks: "ticks a box and has it carried off to the courthouse.",
            items: { pdx_machete: 3, pdx_rebar_spear: 2, pdx_hatchet: 2, pdx_fire_axe: 3, pdx_compound_bow: 4, pdx_crossbow: 4, pistol: 5, riot_vest: 4, crowbar: 2, knife: 1, pipe: 1 },
          },
        ],
        next: [
          { to: "open", when: { type: "aid", track: "bread", need: 16 } },
          { to: "standoff", when: { type: "aid", track: "arms", need: 16 } },
          { to: "standoff", when: { type: "time", hours: 16 * DAY } },
        ],
      },
      open: {
        id: "open",
        text: "The door in the bridge wall is open. Vancouver was starving behind it, and wouldn't say so. Now there's a market in the middle of the river.",
        announce: "The chain is off the door on the Interstate Bridge. People are walking out of Vancouver, blinking, with things to trade.",
        flags: { "economy:prices": 0.85, "spawn:pdx_militia": 0.5, pdx_bridge_open: true },
        credit: {
          track: "bread", from: "Vancouver, Washington", xp: 100, deed: "fed Vancouver through the wall",
          line: "A drawing has come across the bridge for you, in crayon. It's you, handing a fish to a very tall wall.", items: ["pdx_rain_shell"],
        },
        signs: {
          pdx_interstate_bridge: "The door stands open, and blankets of goods line both sides of the deck between the towers.",
          pdx_houseboats: "Strangers with Vancouver accents are buying fish off the dock, and overpaying cheerfully.",
        },
        spawns: { pdx_interstate_bridge: [{ template: "scavenger", max: 1, respawnMinutes: 60 }, { template: "survivor", max: 2, respawnMinutes: 60 }] },
        asks: { pdx_militia: ["\"My daughter had two breakfasts today,\" the sentry says, to nobody in particular."] },
        talk: ["Met a woman from Vancouver. Turns out she went to school with my cousin.", "There's a market on the bridge. On the bridge!"],
        next: [{ to: "shut", when: { type: "time", hours: 21 * DAY } }],
      },
      standoff: {
        id: "standoff",
        text: "The militia saw Portland arming, or Portland saw the militia starving, and now both ends of the bridge are barricaded.",
        measure: { track: "bread", lines: ["One bad night would do it.", "Somebody keeps leaving food in the middle of the bridge.", "They're talking, shouting distance apart."] },
        announce: "Rifles on both ends of the Interstate Bridge. Nobody has fired yet.",
        flags: { "economy:prices": 1.15, "spawn:pdx_militia": 2, "spawn:raider": 1 },
        credit: {
          track: "arms", from: "The Square's steward", xp: 60, deed: "armed the Square",
          line: "The steward salutes you with the clipboard. They don't look as pleased about it as you'd expect.", items: ["bandage", "bandage"],
        },
        signs: {
          pdx_interstate_bridge: "Portland has built a wall of its own here, thirty yards from the other one, and the deck between them is very clean.",
          pdx_pioneer_square: "A drill line is forming on the bricks, broom handles and spears in no particular order.",
        },
        asks: {
          pdx_militia: ["\"That's close enough.\" The rifle isn't steady. \"Is that... have you got food in there?\""],
          pdx_steward: ["\"I wanted us ready. I didn't want this. If you know anybody over there who'll listen, take them something and start with that.\""],
        },
        talk: ["Everybody's got a spear and nobody's got a plan.", "My brother's on that wall. The other one."],
        takes: [{
          to: ["pdx_militia"], track: "bread", thanks: "takes it, and after a while lowers the rifle to eat.",
          items: { canned_food: 2, cooked_meat: 2, fish: 1, pdx_smoked_salmon: 2, potato: 1, grain: 2, egg: 1, pdx_marionberry_jam: 2, pdx_hazelnuts: 1, raw_meat: 1 },
        }],
        next: [
          { to: "open", when: { type: "aid", track: "bread", need: 20 } },
          { to: "skirmish", when: { type: "count", event: "death", template: "pdx_militia", count: 6 } },
          { to: "shut", when: { type: "time", hours: 16 * DAY } },
        ],
      },
      skirmish: {
        id: "skirmish",
        text: "There was shooting on the bridge. Both sides carried people home, and the wall is higher than before.",
        announce: "Gunfire on the Interstate Bridge, for most of an hour. Then nothing.",
        flags: { "economy:prices": 1.25, "spawn:pdx_militia": 1.5 },
        signs: { pdx_interstate_bridge: "The deck is pocked and stained, and somebody has laid flowers at the foot of both walls." },
        asks: {
          pdx_militia: ["The sentry doesn't look at you. \"Go home. Please.\""],
          pdx_skipper: ["\"I sold fish to those kids. Both sides.\" The skipper won't say more."],
        },
        talk: ["Nobody will tell me who won. I've stopped asking."],
        next: [{ to: "shut", when: { type: "time", hours: 14 * DAY } }],
      },
    },
  },
};

/** Jobs that only make sense while a plot is where it is. They come round again with it. */
export const STORY_QUESTS: Record<string, QuestDef> = {
  pdx_house_calls: {
    id: "pdx_house_calls", title: "House Calls", giver: "pdx_medic",
    returnTo: "Talk to the medic at the Street Clinic.",
    during: { plot: "the_cough", stages: ["spreading", "outbreak"], over: ["contained", "broken", "aftermath"], lapse: "It's over, one way or the other. Nobody's waiting on those doors now." },
    offer: "\"I can't leave these beds. I need somebody to look in on Old Town, the market at Skidmore Fountain, and the carts on Mississippi. Count who's coughing. Count who isn't. Come back and tell me.\"",
    reminder: "\"Old Town, Skidmore, Mississippi. I need numbers, not guesses.\"",
    complete: "The medic writes your numbers on the wall, looks at them for a long moment, and starts moving beds. \"Now I know where to send what I've got.\"",
    objectives: [
      { type: "visit", area: "pdx_old_town", label: "Look in on Old Town" },
      { type: "visit", area: "pdx_skidmore", label: "Look in on the Skidmore Fountain market" },
      { type: "visit", area: "pdx_mississippi", label: "Look in on Mississippi Avenue" },
    ],
    rewards: { xp: 90, items: ["pdx_salve", "bandage"], aid: { track: "medicine", points: 4 } },
  },
  pdx_reading_the_river: {
    id: "pdx_reading_the_river", title: "Reading the River", giver: "pdx_skipper",
    returnTo: "Talk to the skipper at the Floating Homes.",
    during: { plot: "the_levee", stages: ["rising"], over: ["held", "flooded", "drained", "dry"], lapse: "The river has made up its mind. The marks don't matter now." },
    offer: "\"There's a paint mark on the piling at Kelley Point and another out along the slough. Go and see how far under they are. If I know how fast she's coming, I know where to put the sand.\"",
    reminder: "\"Kelley Point, and the slough. Look for the paint.\"",
    complete: "The skipper does sums on the back of a hand. \"Then it's the low corner first. Good. Good! We might be all right.\"",
    objectives: [
      { type: "visit", area: "pdx_kelley_point", label: "Read the mark at Kelley Point" },
      { type: "visit", area: "pdx_columbia_slough", label: "Read the mark on the Columbia Slough" },
    ],
    rewards: { xp: 80, items: ["pdx_smoked_salmon"], aid: { track: "levee", points: 4 } },
  },
  pdx_empty_chairs: {
    id: "pdx_empty_chairs", title: "Empty Chairs", giver: "pdx_steward",
    returnTo: "Talk to the steward at Pioneer Courthouse Square.",
    during: { plot: "rust_gang", stages: ["leaderless"], over: ["amnesty", "vee", "rising", "scattered", "tolls", "regrouping"], lapse: "They've all picked a side by now." },
    offer: "\"There are more of Rook's people who'd come in if somebody told them they could. Go to the Rose Quarter and the Steel Bridge. Say it out loud, that there's room. And bring a couple of cans back with you, because then there'd better be.\"",
    reminder: "\"The Rose Quarter and the Steel Bridge. And two cans of food for when they get here.\"",
    complete: "By the time you've put the cans down, two people are standing at the edge of the bricks, not quite on them. The steward turns to a clean page. \"Names?\"",
    objectives: [
      { type: "visit", area: "pdx_rose_quarter", label: "Carry the word to the Rose Quarter" },
      { type: "visit", area: "pdx_steel_bridge", label: "Carry the word to the Steel Bridge" },
      { type: "collect", template: "canned_food", count: 2, label: "Bring two cans of food to the Square" },
    ],
    rewards: { xp: 90, scrap: 7, items: ["pdx_coffee"], aid: { track: "amnesty", points: 5 } },
  },
};
