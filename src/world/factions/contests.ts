// Places two groups both want, and the people nearby who have to live with whoever gets them.
//
// Each is a world plot (PlotDef.contest) built by contest(): nobody has it, one side has it, or one
// side has it so firmly that things around it change. Players push it either way with work, gifts and
// jobs, together or against each other, and what a group holds is most of what makes it strong
// (`holds`, src/engine/power.ts). Left alone it goes to whoever would move in first, and then slips.
//
// Writing these: both sides have a good reason and a real cost. Say what changed for people who live
// there, plainly. Nobody's speech should sound like a slogan. The people are in delegates.ts.

import type { PlotDef, PlotStage, PlotTake, PlotTrigger } from "../../engine/quests";
import type { Scenery, Spawner } from "../../engine/types";
import { work } from "./storylines";

const DAY = 24;

/** Points it takes: to win an open place, to loosen the other side's hold, to dig in, and to shift somebody who has. */
const NEED = { win: 12, loosen: 10, firm: 16, shift: 14 };
/** Game days before a place slips away from whoever isn't looking after it. */
const LASTS = { open: 14, held: 20, firm: 24 };
/** What holding a place is worth to a group's strength. */
const WORTH = { held: 12, firm: 20 };

type Dress = Pick<PlotStage, "text" | "announce" | "signs" | "spawns" | "talk" | "asks" | "flags">;

interface Side {
  faction: string;
  /** Mid-sentence: "the Commons". */
  name: string;
  track: string;
  /** What helping them does to your name with others, per point. */
  sides: Record<string, number>;
  /** Something to do for them there. */
  work: Scenery;
  /** Who collects for them, and what. */
  gifts: Omit<PlotTake, "track">;
  held: Dress;
  firm: Dress;
  thanks: Omit<NonNullable<PlotStage["credit"]>, "track">;
  /** A letter to those who won it, when it's lost. */
  loss: { from: string; line: string };
}

interface Contest {
  id: string;
  title: string;
  region: string;
  zones: string[];
  at: string;
  open: Dress;
  a: Side;
  b: Side;
  /** Who gets it if nobody lifts a finger. */
  drift: "a" | "b";
}

const lead = (us: Side, them: Side, need: number): PlotTrigger => ({ type: "aid", track: us.track, over: them.track, need });
const after = (n: number): PlotTrigger => ({ type: "time", hours: n * DAY });

/** Stage ids: open, <faction>, <faction>_firm. */
function contest(c: Contest): PlotDef {
  const props = { [c.at]: [c.a.work, c.b.work] };
  const takes = [c.a, c.b].map((s) => ({ ...s.gifts, track: s.track }));
  const held = (us: Side, them: Side): Record<string, PlotStage> => ({
    [us.faction]: {
      id: us.faction, ...us.held, props, takes, holds: { [us.faction]: WORTH.held },
      credit: { track: us.track, ...us.thanks },
      next: [
        { to: `${us.faction}_firm`, when: lead(us, them, NEED.firm) },
        { to: "open", when: lead(them, us, NEED.loosen), loss: { track: us.track, ...us.loss } },
        { to: "open", when: after(LASTS.held), loss: { track: us.track, ...us.loss } },
      ],
    },
    [`${us.faction}_firm`]: {
      id: `${us.faction}_firm`, ...us.firm, props, takes, holds: { [us.faction]: WORTH.firm },
      credit: { track: us.track, ...us.thanks },
      next: [
        { to: us.faction, when: lead(them, us, NEED.shift), quiet: true },
        { to: us.faction, when: after(LASTS.firm), quiet: true },
      ],
    },
  });
  return {
    id: c.id, title: c.title, start: "open", region: c.region, zones: c.zones,
    sides: { [c.a.track]: c.a.sides, [c.b.track]: c.b.sides },
    contest: [c.a, c.b].map(({ track, name }) => ({ track, name })),
    stages: {
      open: {
        id: "open", ...c.open, props, takes,
        next: [
          { to: c.a.faction, when: lead(c.a, c.b, NEED.win) },
          { to: c.b.faction, when: lead(c.b, c.a, NEED.win) },
          { to: c[c.drift].faction, when: after(LASTS.open) },
        ],
      },
      ...held(c.a, c.b), ...held(c.b, c.a),
    },
  };
}

const people = (template: string, max = 1): Spawner => ({ template, max, respawnMinutes: 240 });

const LIST: Contest[] = [
  // ---------------- Clean water ----------------
  {
    id: "ct_water", title: "The Water on Mount Tabor", region: "pacific_northwest", at: "pdx_mt_tabor",
    zones: ["pdx_eastside", "pdx_southeast", "pdx_northeast", "pdx_downtown"], drift: "b",
    open: {
      text: "The Mount Tabor reservoirs could supply half the east side. The Commons wants to run free pipes down the hill. The Continuity wants to treat the water and issue it by card.",
      signs: { pdx_mt_tabor: "Two sets of surveyor's flags run down the slope, black ones and white ones, and they cross in several places." },
      talk: ["Two different people have asked if they can dig up my garden for a water pipe. Different pipes.", "I'd like clean water. I'd prefer not to need a card for it. If I have to choose, I honestly don't know."],
      asks: {
        del_varela: ["\"The gatehouse valves still turn,\" says Varela. \"That's the good news. The bad news is three miles of pipe with holes in it.\""],
        del_pell: ["\"There's a dead raccoon in the lower basin,\" says Pell. \"I'd like somebody to be responsible for that. It doesn't have to be us. So far nobody else has offered.\""],
      },
    },
    a: {
      faction: "commons", name: "the Commons", track: "tabor_pipes", sides: { commons: 1.2, council: 0.2, continuity: -0.6 },
      work: {
        name: "the open trench", keywords: ["open trench", "trench", "pipe run"],
        desc: "Knee deep, heading downhill toward Hawthorne. Lengths of old pipe lie along the edge with their leaks circled in chalk.",
        actions: [work("tabor_pipes", {
          verbs: ["dig", "lay", "patch", "join"], label: "Lay pipe down the hill",
          text: "You dig until the trench reaches the next flag, then hold two lengths of pipe together while somebody tightens the clamp. It drips. You do it again and it doesn't.",
          room: "{name} climbs into the trench and starts digging.",
          repeatText: "The joints need time to set before anyone puts weight on them. Come back later.",
        }, 12)],
      },
      gifts: { to: ["del_varela"], thanks: "carries it over to the trench and finds a use for it.", items: { pipe: 3, rubber_sheet: 2, duct_tape: 2, wire: 1, adjustable_wrench: 3, shovel: 3, plank: 1 } },
      held: {
        text: "The Commons has the Mount Tabor water. It runs free from standpipes as far as Hawthorne. Everyone's been told to boil it, and not everyone does.",
        announce: "Water is running down from Mount Tabor. The Commons has opened standpipes along Hawthorne, and there's no charge.",
        signs: {
          pdx_mt_tabor: "A black pipe runs out of the gatehouse and away down the hill. The padlock that used to be on the door is hanging on a nail beside it, with a note: IN CASE ANYONE WANTS IT.",
          pdx_hawthorne_blvd: "A standpipe drips into a bathtub at the corner, with a line of buckets waiting.",
        },
        spawns: { pdx_mt_tabor: [people("commons_hand")] }, flags: { "price:water_bottle": 0.7 },
        talk: ["I filled every pot I own on the first day. Then I realised it would still be there tomorrow.", "My neighbour was ill after drinking from the standpipe. She hadn't boiled it. There's a sign, but it's a small sign."],
        asks: {
          del_varela: ["\"Six standpipes. I keep walking down to look at them.\" Varela sounds a little embarrassed. \"I need to get someone testing it every week. I know that. Pell's already told me twice.\""],
          del_pell: ["\"Eleven people sick since they opened the pipes. I'm not pleased to be right.\" Pell has the names written down. \"I sent my chlorine tablets over. Please don't mention it at the base.\""],
        },
      },
      firm: {
        text: "Commons water reaches most of the east side now. People have started wash houses and gardens along the pipe, and there's a rota for testing it.",
        announce: "Commons pipes now carry Mount Tabor's water right across the east side. People are planting gardens along the line.",
        signs: {
          pdx_mt_tabor: "A black pipe runs out of the gatehouse. Beside the open door hangs a testing rota with a name against every day of the week.",
          pdx_hawthorne_blvd: "Raised beds line the street where cars used to park, each with its own tap.",
          pdx_pioneer_square: "Somebody has run a hose all the way from the river crossing, and there's a tap on the end of it with a queue of two.",
        },
        spawns: { pdx_mt_tabor: [people("commons_hand", 2)], pdx_hawthorne_blvd: [people("st_commons_runner")] },
        flags: { "price:water_bottle": 0.4, "price:wild_greens": 0.7, "price:potato": 0.8 },
        talk: ["There's a wash house on our street. I'd forgotten what it's like to be properly clean.", "I'm down for testing on Thursdays. You hold the strip up to a chart. I like having a day."],
        asks: {
          del_varela: ["\"People fix the leaks before I hear about them,\" says Varela. \"I don't really know what to do with myself.\""],
          del_pell: ["\"It's a better system than ours would have been,\" says Pell. \"I'm still going to check the numbers.\""],
        },
      },
      thanks: { from: "Marisol Varela", line: "Water's running from Mount Tabor, and a lot of people know you helped to get it there.", deed: "helped bring the water down from Mount Tabor", xp: 60, items: ["canteen"] },
      loss: { from: "Marisol Varela", line: "Our pipes on Mount Tabor have been shut off at the gatehouse. The trench is still there. If you can spare a day, I'd like to try again." },
    },
    b: {
      faction: "continuity", name: "the Continuity", track: "tabor_works", sides: { continuity: 1.2, commons: -0.6 },
      work: {
        name: "the filter beds", keywords: ["filter beds", "filter bed", "gravel", "chlorine"],
        desc: "Four plank boxes of sand, gravel and charcoal below the upper basin. The water goes in green at one end and comes out clear at the other, slowly.",
        actions: [work("tabor_works", {
          verbs: ["shovel", "rake", "sieve", "fill"], label: "Rebuild the filter beds",
          text: "You shovel out the fouled sand, rake the gravel level and carry fresh charcoal up from the truck. Pell fills a jar at the outlet, holds it to the light, and writes down the time.",
          room: "{name} picks up a shovel and starts on the filter beds.",
          repeatText: "The beds have to run for a few hours before anyone can say whether they've worked.",
        }, 12)],
      },
      gifts: { to: ["del_pell"], thanks: "signs for it and has it taken up to the filter beds.", items: { charcoal: 2, charcoal_tablets: 2, purification_tablets: 3, filter_cartridge: 5, padlock: 2, paper: 1, plank: 1 } },
      held: {
        text: "The Continuity has the Mount Tabor water. It's filtered and safe, and it's four gallons a day for anyone with a card.",
        announce: "The Continuity has taken over the Mount Tabor reservoirs. The water's clean, and there's a table at the gate where you sign for it.",
        signs: {
          pdx_mt_tabor: "The iron fence has been mended. There's a table by the gatehouse with a ledger on it, and a queue of people holding cans and cards.",
          pdx_hawthorne_blvd: "Somebody has stencilled a wall with the hours for collecting water on the hill, and what to bring to be registered.",
        },
        spawns: { pdx_mt_tabor: [people("cont_regular", 2)] }, flags: { "price:water_bottle": 0.85, "price:purification_tablets": 0.7 },
        talk: ["The water's good. I signed for it. My husband won't, so he drinks mine, and I'm thirsty.", "Nobody's been sick since they put the filters in. I don't like the queue, but I do like that."],
        asks: {
          del_pell: ["\"No new cases in nine days,\" says Pell. \"I had a woman without a card this morning. I filled her can. I wrote it down as spillage.\""],
          del_varela: ["\"I can hear it running,\" says Varela. \"It's forty feet away and I've got a customer with a baby and no card.\""],
        },
      },
      firm: {
        text: "The Continuity runs clean water across the east side, one tap to a block, and keeps a list of every household on each tap. Hardly anybody gets ill. Hardly anybody isn't on the list.",
        announce: "The Continuity has a clean tap on every block of the east side. To use it, you have to be on the block's list.",
        signs: {
          pdx_mt_tabor: "The basins have been drained, scrubbed and filled again. Soldiers check cards by the gatehouse, and a small brass plate says WATER DISTRICT ONE.",
          pdx_hawthorne_blvd: "A grey tap stands at the corner behind a wire cage. The households on it are posted alongside, and three names have been ruled out.",
          pdx_pioneer_square: "A soldier is measuring the paving for a tap, and another is asking people how many there are in their household.",
        },
        spawns: { pdx_mt_tabor: [people("cont_regular", 3)], pdx_hawthorne_blvd: [people("cont_regular")] },
        flags: { "price:water_bottle": 0.6, "spawn:raider": 0.9, "price:canned_food": 1.1 },
        talk: ["They ruled out the Hendersons for sharing. So now we all share, and keep quiet about it.", "I can turn on a tap. My daughter had never seen one work. I'm not going to pretend that's nothing."],
        asks: {
          del_pell: ["\"I built it to keep people well,\" says Pell. \"Somebody at the base asked me for the household lists. I said they weren't finished.\""],
          del_varela: ["\"It's good work. I looked at the joints.\" Varela folds their arms. \"I'd have done it without the cage.\""],
        },
      },
      thanks: { from: "Sergeant Pell", line: "The filters on Mount Tabor are working, and you're one of the reasons. Nobody has been ill this week. Thank you.", deed: "helped the Continuity clean up the city's water", xp: 60, items: ["purification_tablets", "ration_pack"] },
      loss: { from: "Sergeant Pell", line: "We've been moved off the reservoirs, and the filter beds are standing dry. I'd hoped to have the winter. If you're still willing to help, so am I." },
    },
  },

  // ---------------- The railway ----------------
  {
    id: "ct_station", title: "Union Station", region: "pacific_northwest", at: "pdx_union_station",
    zones: ["pdx_downtown", "pdx_pearl", "pdx_northwest", "pdx_eastside", "pdx_north"], drift: "b",
    open: {
      text: "Everything that crosses the river by rail has to pass Union Station. The Workers' Council wants it for freight. The Rust Gang wants a cut of whatever comes through.",
      signs: { pdx_union_station: "Somebody has painted COUNCIL FREIGHT on a boxcar, and somebody else has painted a rusted gear over it. The paint is wet on both." },
      talk: ["The people living in the carriages at the station have been told to move by two different groups. They're staying put so far.", "If the Council gets that station we'd have freight again. If the gang does, we'd have freight and a fee."],
      asks: {
        del_duda: ["\"Four tracks, and I can use two of them,\" says Duda. \"I've got people living on the other two. I'm not going to throw them out, so I need to be clever.\""],
        del_boone: ["\"Somebody's going to charge for this,\" says Boone. \"I'd rather it was people I eat with.\""],
      },
    },
    a: {
      faction: "council", name: "the Workers' Council", track: "station_freight", sides: { council: 1.2, commons: 0.2, rust_gang: -0.6 },
      work: {
        name: "the seized switch", keywords: ["seized switch", "switch", "points"],
        desc: "A set of points rusted solid, with a boxcar stuck on the far side of them. There's a pry bar, a can of oil and a great deal of old gravel.",
        actions: [work("station_freight", {
          verbs: ["free", "clear", "oil", "pry"], label: "Free the switch",
          text: "You clear gravel from between the rails by hand, work oil into the joint and lean on the bar. It moves an inch. Duda marks the inch with chalk. It moves another.",
          room: "{name} kneels down by the switch and starts clearing gravel.",
          repeatText: "The oil needs to soak in before it's worth pushing again.",
        }, 12)],
      },
      gifts: { to: ["del_duda"], thanks: "adds it to the pile by the switch and makes a note of it.", items: { oil_can: 3, fasteners: 2, metal_plate: 3, crowbar: 3, nails: 1, plank: 1, scrap: 0.5, work_gloves: 2 } },
      held: {
        text: "The Workers' Council is running freight through Union Station: one short train a day, pushed by hand as far as the bridge. Prices downtown are easing.",
        announce: "The Workers' Council has the switches working at Union Station. The first boxcar went over the Steel Bridge this morning, with forty people pushing.",
        signs: {
          pdx_union_station: "A boxcar stands at platform two with its doors open and a queue of people passing freight out of it. The carriages where people live have been shunted onto the quiet side, curtains and all.",
          pdx_steel_bridge: "The rails on the lower deck have been scraped bright.",
        },
        spawns: { pdx_union_station: [people("council_picket", 2)] }, flags: { "economy:prices": 0.95, "price:nails": 0.8, "price:grain": 0.85 },
        talk: ["There were onions downtown yesterday. They came on the train. I stood and looked at them.", "They want everyone who unloads to be on the shift list. I unloaded. I'm still not sure if I joined something."],
        asks: {
          del_duda: ["\"It's one car a day, and it's late,\" says Duda. \"I know exactly how late. I've got a notebook. It's wonderful.\""],
          del_boone: ["\"I'll give them this, they work,\" says Boone. \"I've got nine people who used to get a meal off that platform. Ask them how the freight's going.\""],
        },
      },
      firm: {
        text: "Trains run through Union Station to the yards twice a day, and the Workers' Council sets the freight rates by vote. There's work for anyone who turns up, and not much of a welcome for anyone who doesn't.",
        announce: "The Workers' Council is running two trains a day through Union Station. They've lit the sign on the tower to mark it.",
        signs: {
          pdx_union_station: "The clock on the south face is right. Two flatcars are being loaded, and a blackboard lists the day's trains, who loaded them, and how many minutes late they left.",
          pdx_steel_bridge: "A flagman's hut stands at the west end, with a kettle on.",
          pdx_old_town: "Handcarts go by from the station, loaded with grain.",
        },
        spawns: { pdx_union_station: [people("council_picket", 2)], pdx_steel_bridge: [people("council_picket")] },
        flags: { "economy:prices": 0.88, "price:nails": 0.6, "price:grain": 0.7, "price:metal_plate": 0.7 },
        talk: ["I work mornings at the station. It's heavy, and I sleep properly now.", "My brother's back is bad and he can't load. They've found him desk work, after some discussion. He heard the discussion."],
        asks: {
          del_duda: ["\"I had a complaint that the ten o'clock was noisy,\" says Duda. \"Someone's annoyed by a train. I nearly hugged them.\""],
          del_boone: ["\"Two of mine are loading for them now. Eating well, too.\" Boone shrugs. \"I'm not going to shout at anybody for eating.\""],
        },
      },
      thanks: { from: "Marek Duda", line: "The trains are moving, and your name is on the board at Union Station with the people who made that happen.", deed: "helped get trains running through Union Station", xp: 60, items: ["work_gloves", "oat_biscuits"] },
      loss: { from: "Marek Duda", line: "We've lost the use of the switches at Union Station. The rails are all still there, and so am I. Come and see me if you can." },
    },
    b: {
      faction: "rust_gang", name: "the Rust Gang", track: "station_toll", sides: { rust_gang: 1.2, council: -0.6, vancouver: -0.2 },
      work: {
        name: "the chained barrier", keywords: ["chained barrier", "barrier", "shopping carts", "carts"],
        desc: "Shopping carts and a sofa, chained across the track. It's half built. The sofa is for whoever's on watch.",
        actions: [work("station_toll", {
          verbs: ["build", "stack", "chain", "drag"], label: "Build up the barrier",
          text: "You drag two more carts into line and pass the chain through. A boy of about twelve shows you how to lock it so it can't be lifted. He was sleeping in the street a month ago, he says. He's got his own blanket now.",
          room: "{name} drags a shopping cart over to the barrier.",
          repeatText: "They're out of chain. Somebody's gone to find some, and it's best not to ask where.",
        }, 12)],
      },
      gifts: { to: ["del_boone"], thanks: "looks it over and tosses it to somebody behind the barrier.", items: { wire: 1, padlock: 3, metal_plate: 2, ammo_12g: 2, canned_food: 2, car_tire: 2, lager: 1, bourbon: 2 } },
      held: {
        text: "The Rust Gang holds Union Station and takes a share of anything that crosses the tracks. They leave the people in the carriages alone, and they feed whoever stands watch.",
        announce: "The Rust Gang has chained off the tracks at Union Station. If you want to move goods across, you pay.",
        signs: {
          pdx_union_station: "A chained line of shopping carts blocks the tracks. The prices are painted on a car door, and at the bottom it says ASK IF YOU CAN'T PAY.",
          pdx_steel_bridge: "A rusted gear has been painted on both towers, still running at the edges.",
        },
        spawns: { pdx_union_station: [people("st_rust_collector")] }, flags: { "economy:prices": 1.08 },
        talk: ["They took a third of my load. Then one of them helped me carry the rest up the steps. I don't know what to make of it.", "Ask if you can't pay, it says. I asked. They wanted to know who I could keep an eye on."],
        asks: {
          del_boone: ["\"I've got fourteen kids eating off that toll,\" says Boone. \"Some of them were turned away from the shipyard for being too small to work. So.\""],
          del_duda: ["\"They charged me to look at my own switch,\" says Duda. \"I paid. I needed to see if the oil had taken.\""],
        },
      },
      firm: {
        text: "Nothing crosses the river downtown without the Rust Gang's say-so. Prices are up everywhere. So are the numbers at the gang's supper, and nobody there is asked what they did before.",
        announce: "The Rust Gang has dug in at Union Station, and there are tolls on both ends of the Steel Bridge.",
        signs: {
          pdx_union_station: "The barrier has a way through it now, and a lamp, and a stove with a pot on. People you'd have called homeless last month are standing about with armbands on.",
          pdx_steel_bridge: "A car hood hangs across the roadway on chains, and has to be winched up for anyone who's paid.",
          pdx_old_town: "Doors have gears chalked on them. A gear with a line under it means they've paid this month.",
        },
        spawns: { pdx_union_station: [people("st_rust_collector", 2)], pdx_steel_bridge: [people("st_rust_collector")] },
        flags: { "economy:prices": 1.18, "spawn:raider": 1.25 },
        talk: ["I pay by the month now. It works out cheaper, and I hate that I know that.", "My nephew's joined them. He says it's the first place that didn't ask what he could do. I'm frightened for him."],
        asks: {
          del_boone: ["\"Rook wants to double it,\" says Boone. \"I said people will stop coming. He said then we'll go to them. I didn't care for that.\""],
          del_duda: ["\"I've drawn a line that goes round,\" says Duda. \"It would take nine years.\""],
        },
      },
      thanks: { from: "Tally Boone", line: "The station's ours, and you did your bit. You'll cross free, and there's a plate for you whenever you want one.", deed: "helped the Rust Gang take Union Station", xp: 60, items: ["bourbon", "ammo_9mm"] },
      loss: { from: "Tally Boone", line: "We're off the station. The kids are all right, before you ask. We'll be wanting it back, if you're not busy." },
    },
  },

  // ---------------- The hospital ----------------
  {
    id: "ct_hospital", title: "The Hospital on the Hill", region: "pacific_northwest", at: "pdx_ohsu",
    zones: ["pdx_eastside", "pdx_hills", "pdx_southwest", "pdx_downtown", "pdx_north"], drift: "b",
    open: {
      text: "Marquam Hill still has operating rooms, cold stores and a generator that might run. The Canadians want to open it to anyone who's sick. The Continuity wants to make vaccine there, under guard.",
      signs: { pdx_ohsu: "One corridor has been swept and mopped. The next one has too, by somebody else, as far as a strip of tape across the floor." },
      talk: ["They've had lights on up at the hospital. I haven't seen that window lit in years.", "One lot would treat you today. The other lot say they could stop you getting ill next year. I've got a sick kid now, so you know what I'd pick."],
      asks: {
        del_pelletier: ["\"I have a tent and forty cots,\" says Pelletier. \"Up here there are doors I can close between one infection and the next. You can't imagine how much I want those doors.\""],
        del_roark: ["\"There's a clean room on nine that could make measles vaccine,\" says Roark. \"Not much. Two hundred doses a month. I need it quiet, cold and locked, and a ward full of patients is none of those.\""],
      },
    },
    a: {
      faction: "canada", name: "the Canadians", track: "hill_ward", sides: { canada: 1.2, commons: 0.3, council: 0.2, continuity: -0.5 },
      work: {
        name: "the empty ward", keywords: ["empty ward", "ward", "mattresses", "mops"],
        desc: "Twenty bed frames, some mattresses, a stack of mops and a smell that will take several goes to get rid of. The windows open, which matters more than it sounds.",
        actions: [work("hill_ward", {
          verbs: ["scrub", "mop", "clean", "make"], label: "Get the ward ready",
          text: "You mop the length of the ward and back, change the water and start again. Pelletier makes up the first bed. A man who followed you up the hill asks if it's taken, and she says it is now.",
          room: "{name} fills a bucket and starts on the ward floor.",
          repeatText: "The floor's still wet, and somebody has finally fallen asleep in the end bed. Leave it a few hours.",
        }, 10, 8)],
      },
      gifts: { to: ["del_pelletier"], thanks: "puts it straight onto a trolley and wheels it down the ward.", items: { bandage: 2, gauze_roll: 2, field_dressing: 2, first_aid_kit: 5, acetaminophen: 3, ibuprofen: 2, aspirin: 2, wool_blanket: 2, medical_roll: 4, medicinal_herbs: 1 } },
      held: {
        text: "The Canadians have opened a ward on Marquam Hill. Anyone can walk in. Staff and medicine are both short, and people are sleeping on the stairs to keep their place.",
        announce: "There's a hospital open on Marquam Hill. The Canadians say anyone can come, and to bring a blanket if you've got one.",
        signs: {
          pdx_ohsu: "Beds line the first corridor, all of them full. Families sit along the wall with bags of food, and somebody has drawn a queue on the floor in chalk.",
          pdx_south_waterfront: "People are helping one another up the long stair to the hospital, resting on every landing.",
        },
        spawns: { pdx_ohsu: [people("st_shore_medic"), people("can_sailor")] }, flags: { "price:bandage": 0.75, "price:acetaminophen": 0.8, "price:medicinal_herbs": 0.85 },
        talk: ["They set my arm and wouldn't take anything for it. I went back and washed sheets for a day. It seemed right.", "They're running out of things. A nurse asked me if I had any clean cloth at home."],
        asks: {
          del_pelletier: ["\"We're full. We were full on the first day,\" says Pelletier. \"I've got a surgeon who hasn't slept and a sailor who's learning to take blood. She's rather good.\""],
          del_roark: ["\"They've put the fever cases under my clean room,\" says Roark. \"I'd have done it too, with those stairs. It still means no vaccine this year.\""],
        },
      },
      firm: {
        text: "Marquam Hill is a working hospital again. The Canadians are training local nurses to run it, and fewer people are dying of ordinary things.",
        announce: "The hospital on Marquam Hill has three wards open, and the first local nurses have finished their training.",
        signs: {
          pdx_ohsu: "Three wards are open. A blackboard by the door lists who's on, and half the names on it are local. The barricade in the cafeteria has been turned back into tables.",
          pdx_south_waterfront: "The stair to the hospital has a handrail, lamps, and a chair on every landing.",
          pdx_nw_clinic: "A box marked FROM THE HILL holds clean dressings, rolled and tied.",
        },
        spawns: { pdx_ohsu: [people("st_shore_medic", 2), people("can_sailor")], pdx_south_waterfront: [people("st_shore_medic")] },
        flags: { "price:bandage": 0.5, "price:acetaminophen": 0.6, "price:medicinal_herbs": 0.7, "price:first_aid_kit": 0.7, "spawn:survivor": 1.2 },
        talk: ["My sister's training up there. She came home and told me to wash my hands. She's insufferable. I'm so proud.", "People used to say 'if I get ill' like it was the end of the sentence."],
        asks: {
          del_pelletier: ["\"I taught someone to do an appendix, and yesterday she did one without me,\" says Pelletier. \"I stood outside. I ate a whole packet of biscuits.\""],
          del_roark: ["\"I asked if I could have one bench on nine,\" says Roark. \"Pelletier said yes, if I'd see patients in the morning. I haven't seen a patient in five years. I was quite nervous.\""],
        },
      },
      thanks: { from: "Dr. Anouk Pelletier", line: "The ward on the hill is open and every bed is full. I wanted you to know that you helped to do that.", deed: "helped open the hospital on Marquam Hill", xp: 60, items: ["medical_roll"] },
      loss: { from: "Dr. Anouk Pelletier", line: "We've had to bring the patients down from the hill. Everyone got to the tent safely. I haven't given up on that building, if you haven't." },
    },
    b: {
      faction: "continuity", name: "the Continuity", track: "hill_lab", sides: { continuity: 1.2, canada: -0.5, commons: -0.4 },
      work: {
        name: "the dead generator", keywords: ["dead generator", "generator", "cooling pipes"],
        desc: "As big as a van, in a room of its own. Someone's laid the parts out on a sheet in the order they came off. Cooling pipes run up through the ceiling to the cold rooms.",
        actions: [work("hill_lab", {
          verbs: ["repair", "wire", "clean", "turn"], label: "Work on the generator",
          text: "You clean each part, hand it over and hold the lamp. When it's together again Roark turns the crank. It coughs and stops. \"That's further than yesterday,\" they say, and you can tell they mean it.",
          room: "{name} rolls up their sleeves and starts cleaning generator parts.",
          repeatText: "The seals have to dry. Starting it now would undo the whole day's work.",
        }, 10, 8)],
      },
      gifts: { to: ["del_roark"], thanks: "logs it, labels it and locks it in the cage.", items: { copper_coil: 3, battery_cells: 2, fuel_can: 3, glass_jar: 2, respirator: 3, wire: 1, oil_can: 2, car_battery: 4 } },
      held: {
        text: "The Continuity has Marquam Hill under guard and is trying to make measles vaccine there. The sick are being turned back at the bottom of the stairs.",
        announce: "The Continuity has put a guard on Marquam Hill. They say it's for making vaccine, and they aren't taking patients.",
        signs: {
          pdx_ohsu: "The generator hums through the floor. There are soldiers at the lifts, and a red line painted across the corridor that you're asked not to cross.",
          pdx_south_waterfront: "A soldier at the foot of the stair is giving a family directions to the Canadian tent. It's a long walk, and he's drawing it for them on the back of his hand.",
        },
        spawns: { pdx_ohsu: [people("cont_regular", 2)] }, flags: { "price:acetaminophen": 1.2, "price:bandage": 1.1 },
        talk: ["I carried my father up there and they sent us away. Politely. I'd have preferred it if they'd shouted.", "If they can really make vaccine, that's hundreds of children. I keep telling myself that."],
        asks: {
          del_roark: ["\"First batch failed. The second one might not have,\" says Roark. \"I can hear people at the bottom of the stairs, if the wind's right. I've moved my desk.\""],
          del_pelletier: ["\"I've read Roark's notes. The work is sound,\" says Pelletier. \"I had a child with measles in my arms while I read them.\""],
        },
      },
      firm: {
        text: "The Continuity is making vaccine on Marquam Hill. Children on its rolls get it first. Measles is getting rarer, even among people who were never offered a dose.",
        announce: "The Continuity's laboratory on Marquam Hill has made its first good batch of vaccine. Registered families can bring their children to the Guard base.",
        signs: {
          pdx_ohsu: "Trays of tiny bottles go past on a trolley, each with a number. A chart on the wall has a line on it that goes down and keeps going.",
          pdx_south_waterfront: "There's a hut at the foot of the stair now, and a truck with an ice box in the back.",
          pdx_guard_yard: "One of the tables has a queue in front of it that comes up to about your waist. Everyone in it is holding out an arm.",
        },
        spawns: { pdx_ohsu: [people("cont_regular", 2)], pdx_south_waterfront: [people("cont_regular")] },
        flags: { "price:acetaminophen": 0.8, "price:bandage": 1.1, "spawn:survivor": 1.1 },
        talk: ["I registered so my boy could have the needle. I'd have signed anything. I think they know that.", "There hasn't been a case on our street since spring, and none of us are on their list. So it works for us too, I suppose."],
        asks: {
          del_roark: ["\"A hundred and eighty children this month,\" says Roark. \"I asked if we could stop checking cards. It's been passed upward. I don't think there's anybody up there.\""],
          del_pelletier: ["\"Roark sent me forty doses in a biscuit tin,\" says Pelletier. \"There was no note. I'm going to keep the tin.\""],
        },
      },
      thanks: { from: "Captain Ellis Roark", line: "The laboratory on the hill is running. There are children who won't get measles because of work you did. I thought somebody should tell you so.", deed: "helped the Continuity set up its laboratory", xp: 60, items: ["first_aid_kit"] },
      loss: { from: "Captain Ellis Roark", line: "We've lost the use of the hill, and the cultures with it. I have my notes. If there's a chance to start again, I'd be glad of your help." },
    },
  },

  // ---------------- The way over the river ----------------
  {
    id: "ct_bridge", title: "The Bridge of the Gods", region: "pacific_northwest", at: "gorge_bridge_of_gods",
    zones: ["gorge_east", "gorge_west"], drift: "a",
    open: {
      text: "The toll crew on the Bridge of the Gods is tired, and says it will work with whoever can keep the bridge standing. The Redoubt wants to guard it. The Commons wants it open to everyone.",
      signs: { gorge_bridge_of_gods: "A plank table has been set up beside the toll booth. Two people sit at it, on the same side because of the wind, waiting for the crew to make up its mind." },
      talk: ["That bridge needs steelwork before it needs politics. I do realise I'm the only one saying so.", "The Redoubt would keep raiders off it. They'd keep my cousins off it as well."],
      asks: {
        del_amsel: ["\"Raiders came over that bridge in March,\" says Amsel. \"I helped bury four people. I'm not asking for much. I'm asking who's coming, before they've come.\""],
        del_castillo: ["\"I walked here from Bend with two kids,\" says Castillo. \"The toll was a coat. It was November. I'd like it if nobody else has to do that sum.\""],
      },
    },
    a: {
      faction: "redoubt", name: "the Redoubt", track: "span_guard", sides: { redoubt: 1.2, vancouver: 0.3, commons: -0.6 },
      work: {
        name: "the guard post", keywords: ["guard post", "sandbags", "watch post"],
        desc: "Sandbags at the middle of the span, waist high, with a gap to walk through. There's a bell, and a book for writing down who came by.",
        actions: [work("span_guard", {
          verbs: ["watch", "fill", "stack", "keep"], label: "Take a watch on the bridge",
          text: "You fill bags for an hour and then stand behind them for three. Eleven people cross. You write down their names. One of them asks what it's for, and you find that you have to think about it.",
          room: "{name} takes over the watch at the middle of the span.",
          repeatText: "Somebody else has the watch now. They've brought a chair.",
        }, 10)],
      },
      gifts: { to: ["del_amsel"], thanks: "checks it, nods and takes it out to the post.", items: { ammo_308: 2, ammo_3030: 2, ammo_12g: 2, binoculars: 4, road_flare: 2, wire: 1, plank: 1, jerky: 1 } },
      held: {
        text: "The Redoubt is guarding the Bridge of the Gods. Raiders have stopped trying it. Strangers are asked who'll vouch for them, and plenty of people have no one.",
        announce: "The Redoubt has put riflemen on the Bridge of the Gods. They say honest people have nothing to worry about.",
        signs: {
          gorge_bridge_of_gods: "Riflemen stand at the middle of the span. A book lies open on the sandbags, with a column headed WHO SPEAKS FOR YOU.",
          gorge_cascade_locks: "A few families are camped at the foot of the bridge, waiting for somebody to vouch for them.",
        },
        spawns: { gorge_bridge_of_gods: [people("redoubt_rifle", 2)] }, flags: { "spawn:raider": 0.85, "price:jerky": 0.85 },
        talk: ["I sleep better with them on the bridge. I vouched for a stranger yesterday, though, and I'm not sure I should've had to.", "They turned back a man with a fiddle. What did they think he was going to do?"],
        asks: {
          del_amsel: ["\"Nobody's been hurt on it since we took it over,\" says Amsel. \"I turned nine people round this week. Eight of them were probably all right. I think about that.\""],
          del_castillo: ["\"I've vouched for thirty-one people,\" says Castillo. \"I'd met two of them. Amsel knows. She just writes it down.\""],
        },
      },
      firm: {
        text: "The Redoubt patrols both ends of the Bridge of the Gods and the road between. Trade through the Gorge is safe and steady, for people who are on the list.",
        announce: "The Redoubt now patrols the Gorge road from the Bridge of the Gods. Traders are calling it the safest road in the Northwest. You do have to be known.",
        signs: {
          gorge_bridge_of_gods: "The post has a roof now, and a stove. Wagons go over in convoys, and the riflemen touch their hats to people they know.",
          gorge_cascade_locks: "The convoy times are chalked up outside the café. Underneath, somebody has started writing the names of people waiting to be allowed to join one.",
          gorge_stevenson: "New log houses are going up on the slope, with rifles stacked by the doors.",
        },
        spawns: { gorge_bridge_of_gods: [people("redoubt_rifle", 3)], gorge_cascade_locks: [people("redoubt_rifle")] },
        flags: { "spawn:raider": 0.6, "price:jerky": 0.7, "price:canned_peaches": 0.7, "price:ammo_308": 0.8 },
        talk: ["I took a cart to Hood River on my own. On my own! My mother would've had a fit.", "They're decent to us. We're on the list. I've stopped asking what happens to people who aren't."],
        asks: {
          del_amsel: ["\"Some of our people want to charge for it now,\" says Amsel. \"I told them that isn't what we said we were for. I'm not certain I'll win.\""],
          del_castillo: ["\"I take people over in a rowing boat,\" says Castillo. \"At night. It's not a secret, exactly. One of the riflemen holds the rope.\""],
        },
      },
      thanks: { from: "Leah Amsel", line: "The bridge is guarded, and nobody's been robbed on it since. You stood watches for that. We remember who did.", deed: "helped the Redoubt guard the Bridge of the Gods", xp: 60, items: ["jerky", "ammo_308"] },
      loss: { from: "Leah Amsel", line: "We've been asked to leave the bridge, and we've left it. The bell's still there. If there's trouble, somebody please ring it." },
    },
    b: {
      faction: "commons", name: "the Commons", track: "span_open", sides: { commons: 1.2, council: 0.2, redoubt: -0.6 },
      work: {
        name: "the rotten decking", keywords: ["rotten decking", "decking", "gap"],
        desc: "A stretch of roadway where the steel has gone and you can see the river between your boots. People have been stepping over it for years. There's a pile of planks beside it, and a volunteer holding the nails.",
        actions: [work("span_open", {
          verbs: ["nail", "plank", "mend", "board"], label: "Mend the decking",
          text: "You lie on your front and nail planks across the gap, trying to look at the nail and not the river. When it's done a woman pushes a pram across it, and then pushes it back again just to feel it go.",
          room: "{name} lies down on the deck and starts nailing planks over the gap.",
          repeatText: "They've run out of straight nails. Two people are sitting on the kerb hammering out the bent ones.",
        }, 10)],
      },
      gifts: { to: ["del_castillo"], thanks: "adds it to the pile by the decking and tells everyone who brought it.", items: { plank: 2, nails: 2, rope: 2, firewood: 1, canned_soup: 2, wool_blanket: 2, claw_hammer: 3, metal_plate: 2 } },
      held: {
        text: "The Commons has the Bridge of the Gods open, with no toll and no list. More people are crossing than in years. So are a few that nobody's happy about.",
        announce: "The toll's gone from the Bridge of the Gods. The Commons says anyone can cross, any time, and to mind the third plank.",
        signs: {
          gorge_bridge_of_gods: "The barrier of cars has been pushed to one side, and the toll booth has soup in it. New planks cover the worst of the deck.",
          gorge_cascade_locks: "The main street is busy with people who've just come over the bridge, looking about them.",
        },
        spawns: { gorge_bridge_of_gods: [people("commons_hand", 2)] }, flags: { "economy:prices": 0.95, "spawn:raider": 1.1 },
        talk: ["My cousins came over on Sunday. First time in four years. We talked until it got light.", "Somebody walked over that bridge and off with my hens. I'm not saying close it. I'm saying I miss my hens."],
        asks: {
          del_castillo: ["\"Two hundred and six people yesterday,\" says Castillo. \"I said we wouldn't count. I'm not writing it down. I just happen to know.\""],
          del_amsel: ["\"There was a robbery at Dodson, and they'd come over this bridge,\" says Amsel. \"I told Castillo. She went very quiet. She isn't stupid.\""],
        },
      },
      firm: {
        text: "Both ends of the Bridge of the Gods have a kitchen and a bunkhouse, and people are settling along the Gorge again. When there's trouble, whoever's nearest turns out. So far that has been enough.",
        announce: "There's a bunkhouse at each end of the Bridge of the Gods now, and people are moving back into the Gorge.",
        signs: {
          gorge_bridge_of_gods: "Lanterns hang the length of the span, and there's always somebody leaning on the rail talking. The toll booth has become a kitchen with a door at each end.",
          gorge_cascade_locks: "Two of the old motels have curtains up, and BEDS. ASK ANYONE. painted across both doors.",
          gorge_stevenson: "A market has started by the waterfront for people coming over the bridge.",
        },
        spawns: { gorge_bridge_of_gods: [people("commons_hand", 2)], gorge_cascade_locks: [people("commons_hand"), people("survivor")], gorge_stevenson: [people("scavenger")] },
        flags: { "economy:prices": 0.88, "price:apple": 0.6, "price:fish": 0.8, "spawn:survivor": 1.2 },
        talk: ["We've got a dentist! He walked over the bridge with a bag of pliers and asked if anyone minded.", "There was a fight at the bunkhouse, and forty people came out to stop it. I was one of them. In my socks."],
        asks: {
          del_castillo: ["\"A woman gave me a coat today,\" says Castillo. \"She said someone had taken it off her here, for the toll. She'd got it back. She thought I might know who needed one.\""],
          del_amsel: ["\"It shouldn't work,\" says Amsel. \"I come down every week to see if it's stopped. I've started bringing bread.\""],
        },
      },
      thanks: { from: "Fern Castillo", line: "The bridge is open and nobody pays with their coat any more. You helped to do that, and people here say your name.", deed: "helped open the Bridge of the Gods to everybody", xp: 60, items: ["wool_blanket", "canned_soup"] },
      loss: { from: "Fern Castillo", line: "The barrier's back on the bridge. Our planks are still in it, anyway. I'm going to stay nearby. Come and find me if you want to try again." },
    },
  },

  // ---------------- Beds for the road ----------------
  {
    id: "ct_motel", title: "The Starlite Motel", region: "heartland", at: "i_motel",
    zones: ["interstate", "riverside", "oldtown", "cedar_vale", "marsh"], drift: "b",
    open: {
      text: "The Starlite Motel has sixty rooms on the only road through. The relief column wants it as a rest house for families travelling south. The Continuity wants a checkpoint that knows who's on the road.",
      signs: { i_motel: "Half the room doors have a paper sun taped to them. The other half have a number stencilled in green." },
      talk: ["I'd stop at the motel if somebody would just tell me who's running it.", "The army and the other army are both being very nice about that motel. I don't trust nice."],
      asks: {
        del_cruz: ["\"We have grandparents sleeping in truck beds,\" says Cruz. \"There are sixty rooms here with doors that shut. I've cleaned four. I'm not leaving them now.\""],
        del_hatch: ["\"People go missing on this road and nobody knows until spring,\" says Hatch. \"If they'd signed in here, we'd know where to start looking. That's all I want it for.\""],
      },
    },
    a: {
      faction: "mexico", name: "the relief column", track: "motel_beds", sides: { mexico: 1.2, continuity: -0.5 },
      work: {
        name: "the stripped rooms", keywords: ["stripped rooms", "rooms", "laundry cart", "bed frames"],
        desc: "Bare frames, bad carpets and a laundry cart with one good wheel. Someone's been going room to room with a bucket, and has left a paper sun on each door that's finished.",
        actions: [work("motel_beds", {
          verbs: ["clean", "scrub", "fix", "make"], label: "Get a room ready",
          text: "You haul out the carpet, scrub the floor and mend a bed frame with wire. Cruz checks the window locks. A girl of about six tapes a paper sun to the door, takes a step back and straightens it.",
          room: "{name} takes a bucket from the laundry cart and picks a room.",
          repeatText: "The floors are drying. There's nowhere to stand until they have.",
        }, 10)],
      },
      gifts: { to: ["del_cruz"], thanks: "thanks you by name and carries it off to one of the rooms.", items: { wool_blanket: 3, sleeping_bag: 3, canned_food: 2, canned_soup: 2, water_bottle: 1, firewood: 1, tarp: 1, wire: 1 } },
      held: {
        text: "The relief column has made the Starlite Motel into a rest house. Travellers get a bed for the night, whichever way they're going, and the column gets later and later in leaving.",
        announce: "The Starlite Motel has beds again. The Mexican relief column is running it, and nobody's asked to pay.",
        signs: {
          i_motel: "Washing hangs along both balconies. Most of the doors have a paper sun on them, and the free rooms are chalked up by the ice machine.",
          i_rest_stop: "A paper sun is taped to the motel sign, with an arrow.",
        },
        spawns: { i_motel: [people("mex_soldier"), people("survivor")] }, flags: { "price:canned_food": 0.85, "price:wool_blanket": 0.8 },
        talk: ["I slept in a bed. With a pillow. I'd forgotten which side I like.", "They were meant to have gone home by now. Every time they fill a truck, somebody else turns up on foot."],
        asks: {
          del_cruz: ["\"Forty rooms ready,\" says Cruz. \"The captain wants a date for leaving. Every bed I make is another day. We both know it.\""],
          del_hatch: ["\"They don't keep a register,\" says Hatch. \"A man came by yesterday looking for his wife. She might have slept here. Nobody could tell him.\""],
        },
      },
      firm: {
        text: "The Starlite is the best stop on the Interstate. The relief column has handed the running of it to people who live nearby, and buses of families leave for the south every week.",
        announce: "The Starlite Motel is running itself now, with local people in charge, and the relief column has started a weekly truck to the south.",
        signs: {
          i_motel: "The neon is lit: STARL TE. Somebody small runs along the upstairs balcony, shrieking, with somebody smaller after them. On the desk there's a book where people can leave their names, if they'd like to be found.",
          i_rest_stop: "Trucks with paper suns in their windscreens are parked in a row, and people are saying goodbye to each other beside them.",
          i_offramp: "Somebody has cleared the shoulder and painted BEDS 1 MILE on the barrier.",
        },
        spawns: { i_motel: [people("mex_soldier"), people("survivor", 2)], i_rest_stop: [people("mex_soldier")] },
        flags: { "economy:prices": 0.92, "price:canned_food": 0.7, "price:wool_blanket": 0.6, "price:corn": 0.6 },
        talk: ["I work the desk three nights. You meet everyone. Yesterday two brothers met each other.", "My aunt went south with them on Tuesday. She sent a note back from two hundred miles down the road. A note!"],
        asks: {
          del_cruz: ["\"I handed over the keys on Monday,\" says Cruz. \"I've been told twice since that I'm folding the towels wrong. It's going to be fine.\""],
          del_hatch: ["\"They keep a book now, for people who want to be found,\" says Hatch. \"It's all I ever wanted it for. I signed it myself.\""],
        },
      },
      thanks: { from: "Sergeant Nayeli Cruz", line: "There are families asleep in real beds at the Starlite tonight. You helped to make those rooms. Thank you.", deed: "helped make the Starlite Motel a rest house", xp: 60, items: ["wool_blanket", "bean_stew"] },
      loss: { from: "Sergeant Nayeli Cruz", line: "We've had to move everyone out of the Starlite and back to the trucks. We're all well. I left the paper suns up. I intend to come back for them." },
    },
    b: {
      faction: "continuity", name: "the Continuity", track: "motel_register", sides: { continuity: 1.2, mexico: -0.5 },
      work: {
        name: "the front desk", keywords: ["front desk", "desk", "register", "key rack"],
        desc: "The old check-in desk, dusted, with a new register on it and the key rack mended. The last entry before the new ones is eight years old, and says ONE NIGHT, MAYBE TWO.",
        actions: [work("motel_register", {
          verbs: ["sign", "file", "copy", "sort"], label: "Take a turn at the desk",
          text: "You write down names, where from and where to. Most people don't mind. One man gives a name that's plainly made up, and looks at you while you write it. Hatch says to put down whatever people tell you.",
          room: "{name} sits down behind the front desk and opens the register.",
          repeatText: "There's nobody waiting. Hatch is copying the day's page out again, neatly.",
        }, 8)],
      },
      gifts: { to: ["del_hatch"], thanks: "writes you a receipt, tears it off and puts the rest behind the desk.", items: { paper: 2, note: 1, carpenters_pencil: 2, battery_cells: 2, led_flashlight: 3, wire: 1, padlock: 2, ration_pack: 2, road_flare: 2 } },
      held: {
        text: "The Continuity has a checkpoint at the Starlite Motel. Travellers sign in and out. Three missing people have been found because of it, and several others have started going round by the marsh.",
        announce: "The Continuity has opened a checkpoint at the Starlite Motel. Everybody using the road is asked to sign the register.",
        signs: {
          i_motel: "A soldier at the old front desk is asking somebody where they've come from. There's a rack of keys, and a row of photographs of the people the register has helped to find.",
          i_rest_stop: "A sign points travellers to the motel, TO REGISTER, and somebody has turned it to face the ditch.",
        },
        spawns: { i_motel: [people("cont_regular", 2)] }, flags: { "spawn:highway_bandit": 0.5, "economy:prices": 1.04 },
        talk: ["They found my neighbour's boy from that register. He'd been in a ditch with a broken leg, a mile past the last place he signed.", "I go by the marsh now. It takes a day longer. I haven't done anything. I just don't want to be written down."],
        asks: {
          del_hatch: ["\"Three people found,\" says Hatch. \"The base sent me a list of names to look out for. It isn't missing persons. I've put it under the telephone.\""],
          del_cruz: ["\"They searched two of our trucks,\" says Cruz. \"They were courteous about it. One of the grandmothers hasn't spoken since.\""],
        },
      },
      firm: {
        text: "The Continuity controls the Interstate from the Starlite Motel. Bandits have gone, trucks run on time, and people on the wrong list are taken off the road at night.",
        announce: "The Continuity is patrolling the Interstate from the Starlite Motel. The road's safe to drive after dark. Carry your papers.",
        signs: {
          i_motel: "The car park is full of green trucks. Upstairs, three of the rooms have had their door handles turned round, so that they lock from the outside.",
          i_rest_stop: "Soldiers are checking papers at the pumps. It's quick and polite, and nobody is talking.",
          i_truck_wreck: "The wreck has been dragged to the shoulder, and a clean lane goes past it.",
        },
        spawns: { i_motel: [people("cont_regular", 3)], i_rest_stop: [people("cont_regular", 2)] },
        flags: { "spawn:highway_bandit": 0, "spawn:road_marauder": 0.3, "economy:prices": 0.95, "spawn:st_deserter": 0.5 },
        talk: ["I drove at night with the lamps on. Nothing happened. I'd like to be happier about it.", "There was a couple in the room next to ours. In the morning there wasn't, and nobody would say."],
        asks: {
          del_hatch: ["\"I asked for a register, and I got a jail with sixty rooms,\" says Hatch. \"I'm the one with the keys. So some nights I'm careless.\""],
          del_cruz: ["\"Eleven of our passengers are up there,\" says Cruz. \"The captain writes to them every day. The corporal delivers the letters himself.\""],
        },
      },
      thanks: { from: "Corporal Dean Hatch", line: "The register at the Starlite is up and running. We found somebody's boy with it last week, alive. You had a part in that.", deed: "helped the Continuity set up its checkpoint on the Interstate", xp: 60, items: ["ration_pack", "led_flashlight"] },
      loss: { from: "Corporal Dean Hatch", line: "We've been moved off the Starlite. I brought the register with me. I'd like to go back and do it properly, if you'd lend a hand." },
    },
  },

  // ---------------- Two friends and one machine ----------------
  {
    id: "ct_turbine", title: "The Turbine Hall", region: "pacific_northwest", at: "pdx_omsi",
    zones: ["pdx_eastside", "pdx_southeast", "pdx_north", "pdx_downtown"], drift: "a",
    open: {
      text: "The old turbine at OMSI could make power again, and there will only be enough for one big thing. The Workers' Council wants it for machine tools. The Commons wants lights and cold rooms for the neighbourhood. They're friends, and it's getting awkward.",
      signs: { pdx_omsi: "There are two sets of plans pinned up beside the old turbine, and a plate of biscuits that both sides have been leaving for each other." },
      talk: ["The shipyard and the kitchen are having a disagreement about a turbine. They've been so polite about it that I'm worried.", "You could make ploughs with that power. Or you could keep milk cold for the whole east side. I change my mind every time somebody talks to me."],
      asks: {
        del_krol: ["\"With power I can cut gears,\" says Krol. \"With gears I can build pumps, mills, another turbine. Give me two winters. I know that's a lot to ask of someone who's cold.\""],
        del_adeyemi: ["\"We lost nine people last August because we couldn't keep insulin cold,\" says Adeyemi. \"Bettina knows that. She came to the funerals. She's still right about the gears, which is maddening.\""],
      },
    },
    a: {
      faction: "council", name: "the Workers' Council", track: "turbine_tools", sides: { council: 1.2, commons: -0.2 },
      work: {
        name: "the big lathe", keywords: ["big lathe", "lathe", "drive belts"],
        desc: "Eleven feet long, dragged here from a school workshop. It's bolted to the floor and waiting to be connected. Belts hang from the shaft overhead.",
        actions: [work("turbine_tools", {
          verbs: ["align", "bolt", "level", "grease"], label: "Set up the lathe",
          text: "You slide shims under one foot of the lathe, check the level and take one out again. Krol spins the chuck by hand and listens. \"There,\" she says. You can't hear any difference. She plainly can.",
          room: "{name} gets down on the floor with a level and a handful of shims.",
          repeatText: "Krol wants to check your work before anyone does any more. She'll be a while. She's enjoying it.",
        }, 10, 8)],
      },
      gifts: { to: ["del_krol"], thanks: "turns it over in her hands and finds the right drawer for it.", items: { metal_plate: 3, fan_belt: 3, drive_chain: 3, fasteners: 2, oil_can: 2, steel_file: 2, socket_set: 3, copper_coil: 2 } },
      held: {
        text: "The Workers' Council has the Turbine Hall's power, and is cutting gears and pump parts with it. Tools are getting cheaper. The neighbourhood's still dark.",
        announce: "The turbine at OMSI is turning. The Workers' Council is running machine tools with it, and the first pump parts are finished.",
        signs: {
          pdx_omsi: "The big lathe is running. Someone brushes the curls of steel into a bucket, and finished gears hang on the wall in order of size.",
          pdx_commons_yard: "There's a new well head in the yard with a tag on it: FROM THE SHIPYARD. SORRY ABOUT THE LIGHTS.",
        },
        spawns: { pdx_omsi: [people("council_picket")] }, flags: { "price:metal_plate": 0.8, "price:fasteners": 0.7, "price:claw_hammer": 0.75, "price:multitool": 0.8 },
        talk: ["They made me a hinge. It fits! I've been opening the door just to watch it.", "They've got power down there and I'm reading by a candle. I know the reasons. I've heard all the reasons."],
        asks: {
          del_krol: ["\"Four pumps finished,\" says Krol. \"I'm giving the first one to the Commons. Joss said thank you, and then went for a walk.\""],
          del_adeyemi: ["\"It's a very good pump,\" says Adeyemi. \"I've got a fridge in the yard with nothing to plug it into. I sit on it to have my lunch.\""],
        },
      },
      firm: {
        text: "The Turbine Hall is a proper factory. It turns out pumps, stoves and rails, and the Workers' Council is teaching anyone who'll put in the hours. Work starts at six, and they do notice if you're late.",
        announce: "The workshop at OMSI is making stoves and pumps by the dozen, and it's taking on anyone who wants to learn.",
        signs: {
          pdx_omsi: "Every bench is in use. Apprentices bend over vices, and an hourly count is chalked up by the door. Somebody's asleep on a stack of stove doors with their gloves still on.",
          pdx_esplanade: "Barges are tied up at the bank, being loaded with stoves.",
          pdx_commons_yard: "The yard has six new pumps and a long letter from the shipyard pinned to the wall. People have written answers in the margins.",
        },
        spawns: { pdx_omsi: [people("council_picket"), people("st_council_organizer")] },
        flags: { "price:metal_plate": 0.6, "price:fasteners": 0.5, "price:claw_hammer": 0.5, "price:multitool": 0.6, "price:crowbar": 0.6, "price:camp_stove": 0.6 },
        talk: ["I can cut a thread now. I showed my mother. She said it was very nice, and what was it.", "I was late twice, and it went up on the board. My name, and the minutes. I do see why. I still minded."],
        asks: {
          del_krol: ["\"There's enough for a second turbine,\" says Krol. \"The parts, I mean. I've told Joss it's his. I'd like to see his face. He's gone to tell everyone else.\""],
          del_adeyemi: ["\"We lost two more in the hot spell,\" says Adeyemi. \"Bettina's stopped sleeping. She's building me a generator at night. I'm bringing her soup. What else can you do?\""],
        },
      },
      thanks: { from: "Bettina Krol", line: "The lathe's running, and it's level because of you. I've put something by for you. Thank you.", deed: "helped the Workers' Council start its workshop", xp: 60, items: ["multitool"] },
      loss: { from: "Bettina Krol", line: "The workshop at OMSI has lost its power, so the lathe is under a sheet. I'm not angry with anyone. I would like it back, though." },
    },
    b: {
      faction: "commons", name: "the Commons", track: "turbine_lights", sides: { commons: 1.2, council: -0.2 },
      work: {
        name: "the cable drum", keywords: ["cable drum", "drum", "cable"],
        desc: "A wooden drum as tall as you are, with half a mile of cable on it that used to belong to a tram. It's going out of the window, over the railway and down to the houses, a few feet at a time.",
        actions: [work("turbine_lights", {
          verbs: ["roll", "string", "unwind", "splice"], label: "Run cable out to the houses",
          text: "You unwind, somebody on a ladder ties off, and the whole line moves up a house. At the last one an old man holds the end of the cable in both hands and asks whether it's on yet. It isn't. He holds it anyway.",
          room: "{name} puts a shoulder to the cable drum and starts it rolling.",
          repeatText: "The people on the ladders need a rest, and so does the drum.",
        }, 10, 8)],
      },
      gifts: { to: ["del_adeyemi"], thanks: "holds it up so the others can see, and it's in use within a minute.", items: { wire: 2, copper_coil: 3, led_module: 3, duct_tape: 2, battery_cells: 2, rubber_sheet: 2, electric_lantern: 3, glass_jar: 1 } },
      held: {
        text: "The Commons is lighting the streets round OMSI, and has a cold room for medicine and milk. The machine tools are standing idle, and the shipyard is trying to be nice about it.",
        announce: "There are lights on along the east bank tonight. The Commons has wired up the houses round OMSI.",
        signs: {
          pdx_omsi: "Cables run out through a window. The old planetarium has been turned into a cold room, with people's names on the shelves and a jar of insulin on every one that needs it.",
          pdx_esplanade: "A string of bulbs runs along the path by the river, and people have come out just to walk under it.",
        },
        spawns: { pdx_omsi: [people("commons_hand")] }, flags: { "price:battery_cells": 0.75, "price:powdered_milk": 0.7, "price:lamp_oil": 0.8 },
        talk: ["My street's got a light. We all stood under it. Nobody had anything to say, we just stood there.", "The shipyard lost the power for its tools. They came to the lighting-up anyway, and brought a cake. It was a bit sad."],
        asks: {
          del_adeyemi: ["\"Everyone who needs insulin has got it, and it's cold,\" says Adeyemi. \"I went round and checked. Then I went round again, because I liked it.\""],
          del_krol: ["\"I can't argue with a fridge,\" says Krol. \"But that turbine's old. When it breaks I'll need a gear for it, and I'll have nothing to cut one with.\""],
        },
      },
      firm: {
        text: "The east bank has lights, cold rooms and a cinema on Fridays. The Commons shares the power out by argument, and it goes off most afternoons while they do. People are moving in to be near it.",
        announce: "The east side has power most of the day now, and the Commons is showing a film at OMSI on Friday. Bring a cushion.",
        signs: {
          pdx_omsi: "The hall is full of people with things to plug in. A blackboard shares out the day by the hour, and has been corrected in six different hands.",
          pdx_esplanade: "Lit windows stretch along the bank, more than you can count. Somebody's playing records with the window open.",
          pdx_eastside_industrial: "Warehouses that were empty have washing lines and lamps in them now.",
        },
        spawns: { pdx_omsi: [people("commons_hand"), people("survivor", 2)], pdx_esplanade: [people("st_commons_runner")] },
        flags: { "price:battery_cells": 0.5, "price:powdered_milk": 0.5, "price:lamp_oil": 0.6, "spawn:survivor": 1.2, "spawn:raider": 0.9 },
        talk: ["I saw a film. It was about a shark. Everybody screamed. It was the best night I've had in years.", "The power went off in the middle of my wash, because of a vote. I voted. I voted for it to go off. I'd forgotten about my wash."],
        asks: {
          del_adeyemi: ["\"The bearing's making a noise,\" says Adeyemi. \"I've asked Bettina to come and listen. She said, 'I could have made you a new one.' She didn't say it meanly.\""],
          del_krol: ["\"I go to the films,\" says Krol. \"I sit where I can hear the turbine. It has perhaps a year left. Don't tell people on a Friday.\""],
        },
      },
      thanks: { from: "Joss Adeyemi", line: "The lights are on, and there's insulin in the cold room. Some of that cable went through your hands. Thank you.", deed: "helped put the lights on along the east bank", xp: 60, items: ["electric_lantern"] },
      loss: { from: "Joss Adeyemi", line: "The lights are off along the bank. We got the medicine out to the Commons cellar in time. I'd like to have another go, if you would." },
    },
  },
];

export const CONTESTS: Record<string, PlotDef> = Object.fromEntries(LIST.map((c) => [c.id, contest(c)]));
