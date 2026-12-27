// What each faction is like when it's hard up, strong, or at its height: one plot per faction, whose
// stages follow its strength (src/engine/power.ts). Everything done for or against it, anywhere, moves
// it. The rules for writing are the ones at the top of contests.ts: say what changed for people.

import { FACTIONS } from "../../engine/factions";
import type { PlotDef, PlotStage } from "../../engine/quests";
import type { Spawner } from "../../engine/types";

/** Where one stage gives way to the next, up and down. The gaps keep it from flickering. */
const AT = { weak: 15, recovered: 22, strong: 50, easing: 44, great: 75, slipping: 68 };

type Look = Pick<PlotStage, "text" | "announce" | "signs" | "spawns" | "talk" | "flags">;

interface Strength {
  faction: string;
  region?: string;
  title: string;
  weak: Look;
  /** For the journal of anyone who's been helping them: how they're getting on. */
  steady: string;
  strong: Look;
  great: Look;
  thanks: { from: string; line: string; deed: string };
}

const people = (template: string, max = 1): Spawner => ({ template, max, respawnMinutes: 240 });

const LIST: Strength[] = [
  {
    faction: "commons", region: "pacific_northwest", title: "How the Commons is doing",
    weak: {
      text: "The Commons is struggling. Some nights there isn't enough in the pots, and people who've eaten there for years are pretending they aren't hungry.",
      announce: "The Commons kitchen ran out of food before the end of supper last night. It's the first time anybody can remember.",
      signs: { pdx_commons_kitchen: "Only two of the six pots are lit. People are taking half bowls without being asked to." },
      flags: { "price:canned_soup": 1.2 },
      talk: ["I went to the Commons for supper and they'd run out. They gave me tea and apologised. I've never felt so bad about a cup of tea."],
    },
    steady: "The Commons is getting by. There's enough in the pots, most days, and usually somebody to wash them.",
    strong: {
      text: "The Commons is doing well. It has opened two more kitchens across the river, and its people are turning up wherever there's a roof to mend.",
      announce: "The Commons has opened a kitchen on Pioneer Square and another in Old Town. Nobody was asked for permission, and there's soup.",
      signs: {
        pdx_pioneer_square: "Three trestle tables and a pot stand at the edge of the bricks. There's a stack of bowls, and nobody guarding it.",
        pdx_old_town: "A shop doorway has been turned into a kitchen, with its door laid flat for a counter.",
      },
      spawns: { pdx_pioneer_square: [people("commons_hand")], pdx_old_town: [people("st_commons_runner")] },
      flags: { "price:canned_soup": 0.75, "price:bean_stew": 0.7 },
      talk: ["Four people I'd never met fixed my roof. I kept asking who'd sent them. They seemed to find that funny.", "There's a kitchen on the Square now. The steward was furious for a day, and then she had some."],
    },
    great: {
      text: "Half the city eats at a Commons table. Locks have become slightly embarrassing. People with something worth stealing are starting to worry about who'd stop it from being shared.",
      announce: "The Commons is feeding more than two thousand people a day across Portland. People have begun taking the locks off their own sheds.",
      signs: {
        pdx_pioneer_square: "A long table runs the length of the Square, with people of every sort along both sides of it.",
        pdx_old_town: "Every third doorway has lost its door. There are tables everywhere.",
        pdx_hawthorne_blvd: "The barricades at both ends of the street have been taken down and made into benches.",
      },
      spawns: { pdx_pioneer_square: [people("commons_hand", 2)], pdx_old_town: [people("st_commons_runner")], pdx_hawthorne_blvd: [people("commons_hand")] },
      flags: { "price:canned_soup": 0.5, "price:bean_stew": 0.5, "price:canned_food": 0.8, "spawn:raider": 0.8, "price:padlock": 0.4 },
      talk: ["I haven't cooked for myself in a month. I do miss choosing.", "Someone 'shared' my bicycle. I got it back. They'd fixed the brakes. I still didn't love it."],
    },
    thanks: { from: "Biscuit", line: "There are a lot more bowls going out than there used to be, and people here know that some of that is your doing. Come and eat.", deed: "helped the Commons find its feet" },
  },
  {
    faction: "council", region: "pacific_northwest", title: "How the Workers' Council is doing",
    weak: {
      text: "The Workers' Council is in trouble. Shifts are short, the yard has gone quiet, and the last two meetings didn't have enough people to vote.",
      announce: "The shipyard whistle didn't blow this morning. The Workers' Council says there weren't enough people for a shift.",
      signs: { pdx_shipyard_hall: "Most of the benches are empty. Yesterday's shifts are still up on the blackboard, and so are the day before's." },
      flags: { "price:nails": 1.25, "price:metal_plate": 1.25 },
      talk: ["You used to be able to set your watch by that shipyard whistle. I didn't realise I listened for it."],
    },
    steady: "The Workers' Council is holding steady. The shifts are full, more or less, and everybody eats.",
    strong: {
      text: "The Workers' Council is growing. Work gangs are out mending roads and roofs across the city, and new branches are asking for a charter.",
      announce: "The Workers' Council has work gangs out across Portland, repairing streets and taking on anybody who wants a shift and a meal.",
      signs: {
        pdx_pioneer_square: "A gang in red armbands is relaying the bricks at one corner of the Square, arguing about the pattern.",
        pdx_swan_island: "Two cranes are working at once, and there's a queue along the fence for the day shift.",
      },
      spawns: { pdx_pioneer_square: [people("st_council_organizer")], pdx_steel_bridge: [people("council_picket")] },
      flags: { "price:nails": 0.75, "price:metal_plate": 0.75, "price:fasteners": 0.8, "economy:prices": 0.96 },
      talk: ["They filled in the hole on our street. Somebody timed them doing it, which I thought was a bit much.", "I did a shift for them and got a hot dinner and a tin token. I've put it on the windowsill."],
    },
    great: {
      text: "The Workers' Council runs most of what's made in the Northwest. Nobody who works goes hungry. Meetings go on past midnight, and people who don't come to them are starting to be asked why.",
      announce: "Eleven workshops and two mills have voted to join the Workers' Council. The shipyard has never been so busy.",
      signs: {
        pdx_pioneer_square: "The bricks are level from one side to the other. A chalked-up wall lists the city's workshops, what each of them needs, and which ones are behind.",
        pdx_swan_island: "The slips are full, with sparks falling from three hulls at once.",
        pdx_steel_bridge: "The bridge has been painted. It's the only painted thing on the river.",
      },
      spawns: { pdx_pioneer_square: [people("st_council_organizer"), people("council_picket")], pdx_steel_bridge: [people("council_picket", 2)] },
      flags: { "price:nails": 0.5, "price:metal_plate": 0.55, "price:fasteners": 0.6, "price:multitool": 0.7, "economy:prices": 0.9, "spawn:raider": 0.8 },
      talk: ["I've got a job, a stove and a vote. I'd like one evening a week when nobody asks me to use the vote.", "Somebody came round to ask why I'd missed the meeting. They were nice about it. They'd written down that I'd missed it, though."],
    },
    thanks: { from: "Dolores Quill", line: "It's in the minutes that the Council is stronger than it was, and that you're one of the reasons. Carried without a vote. That doesn't happen here.", deed: "helped build up the Workers' Council" },
  },
  {
    faction: "continuity", title: "How the Continuity is doing",
    weak: {
      text: "The Continuity is falling apart. Soldiers are slipping away at night, and there's less medicine in the cold store than it's admitting to.",
      announce: "Another dozen soldiers have walked away from the Continuity. People have seen uniforms folded up on doorsteps, with the boots on top.",
      signs: { pdx_guard_gate: "There's one soldier on duty where there used to be two. The flag's been put up slightly crooked.", i_depot_gate: "The plastic chairs have been stacked. Nobody has come to put them out." },
      flags: { "spawn:cont_regular": 0.5, "spawn:st_deserter": 2, "price:acetaminophen": 1.15 },
      talk: ["A soldier knocked on my door and asked if I had any ordinary clothes. He was about twenty. I gave him my husband's.", "If the base goes under, what happens to the three hundred people living in that hangar?"],
    },
    steady: "The Continuity is holding on. The flag goes up in the morning, and most of the soldiers are still there to see it.",
    strong: {
      text: "The Continuity is spreading. Its patrols walk the city by day, and it's quicker to say yes to them than to explain why not. There are fewer robberies.",
      announce: "Continuity patrols are out in the city again. They're asking to see cards. They're also mending street lamps.",
      signs: {
        pdx_pioneer_square: "Two soldiers are standing under the Weather Machine with a clipboard. The hours for registration have been posted, and whoever did it used a spirit level.",
        pdx_burnside_bridge: "A folding table and a striped pole have been set across the bridge.",
        i_rest_stop: "A grey card taped up by the diesel generator asks travellers to have their cards ready.",
      },
      spawns: { pdx_pioneer_square: [people("cont_regular")], pdx_burnside_bridge: [people("cont_regular")], pdx_hawthorne_blvd: [people("st_census_taker")] },
      flags: { "spawn:raider": 0.8, "economy:prices": 1.04, "price:ration_pack": 0.7 },
      talk: ["I walked home after dark and wasn't afraid of anyone except them.", "They asked how many live here. I said two. There are five of us. I felt sick for an hour."],
    },
    great: {
      text: "The Continuity governs most of the city. The streets are safe, everyone has a number, and trucks come for people at five in the morning. Some of them come back with extra rations. Some don't come back.",
      announce: "The Administrator has declared the Portland district reconstituted. There's a curfew from ten until six. Work assignments will be delivered to your door.",
      signs: {
        pdx_pioneer_square: "The tents stand in straight numbered rows. A flag flies from the Weather Machine. People are lining up for the trucks, holding their cards out in front of them.",
        pdx_burnside_bridge: "The bridge has a proper checkpoint now, with a light on it. Everyone who crosses is written down twice.",
        pdx_commons_yard: "There's an official seal on the kitchen wall, where a door would be if there was one.",
        i_rest_stop: "A green truck is parked across the forecourt, and nobody has asked it to move.",
      },
      spawns: { pdx_pioneer_square: [people("cont_regular", 2)], pdx_burnside_bridge: [people("cont_regular", 2)], pdx_old_town: [people("cont_regular")], pdx_hawthorne_blvd: [people("cont_regular")] },
      flags: { "spawn:raider": 0.4, "economy:prices": 1.1, "price:ration_pack": 0.5, "spawn:st_commons_runner": 0.5 },
      talk: ["My daughter's in school. There's a doctor on Tuesdays. They took my brother on Monday. I don't know how to add that up.", "I got a letter thanking me for my cooperation. I couldn't think what I'd done."],
    },
    thanks: { from: "Administrator Voss", line: "There is more order in this district than there was, and your name has been recorded among those responsible. I wanted to say thank you. It isn't a form letter.", deed: "helped the Continuity get stronger" },
  },
  {
    faction: "canada", region: "pacific_northwest", title: "How the Canadians are doing",
    weak: {
      text: "The Canadians are nearly out of supplies. The hospital tent is turning people away for the first time, and there's talk of the ship going home.",
      announce: "The Canadian hospital tent has closed half its cots. The surgeon says they've run out of nearly everything.",
      signs: { pdx_kelley_hospital: "One row of cots has been stripped and folded. The surgeon is boiling used bandages in the tea urn." },
      flags: { "price:bandage": 1.3, "price:acetaminophen": 1.3 },
      talk: ["If that ship leaves, I don't know where we'd take the baby."],
    },
    steady: "The Canadians are managing. The tent's full, the kettle's on, and nobody's been turned away.",
    strong: {
      text: "The Canadians have what they need for once. Medics are going out to the neighbourhoods, and the riverboats have started carrying the sick for nothing.",
      announce: "Canadian medics are holding clinics around the city. Look for a white flag with a red leaf, and bring your own chair.",
      signs: {
        pdx_pioneer_square: "Someone in blue coveralls is looking down a child's throat, with a queue of parents behind them.",
        pdx_cathedral_park: "A launch with a red leaf on its bow is tied up under the bridge, waiting to take people downriver to the hospital.",
      },
      spawns: { pdx_pioneer_square: [people("st_shore_medic")], pdx_vanport: [people("st_shore_medic")] },
      flags: { "price:bandage": 0.75, "price:acetaminophen": 0.75, "price:medicinal_herbs": 0.85 },
      talk: ["A sailor looked at my foot and said I should've come in months ago. I said, come in where?", "They've started asking us what we need, before they do it. It's a small thing."],
    },
    great: {
      text: "The Canadians have a clinic within a day's walk of nearly everybody. They still say they aren't taking sides. It's getting harder to say, with this many people depending on them.",
      announce: "A second Canadian ship has been sighted off Astoria, carrying medicine. The first one has rung its bell for an hour.",
      signs: {
        pdx_pioneer_square: "A long white tent has gone up along one side of the Square, with a stove at each end.",
        pdx_cathedral_park: "Launches come and go under the bridge all day, with stretchers going one way and people walking off the other.",
        pdx_hawthorne_blvd: "The old hardware store has a red leaf painted on its window, and somebody inside is teaching bandaging.",
      },
      spawns: { pdx_pioneer_square: [people("st_shore_medic", 2)], pdx_vanport: [people("st_shore_medic")], pdx_hawthorne_blvd: [people("st_shore_medic")] },
      flags: { "price:bandage": 0.5, "price:acetaminophen": 0.5, "price:medicinal_herbs": 0.7, "price:first_aid_kit": 0.65, "spawn:survivor": 1.2 },
      talk: ["I asked one of them what happens when they go home. He said he'd been wondering who'd ask.", "I've had two teeth out and a cough looked at. I feel like a rich man."],
    },
    thanks: { from: "Lieutenant-Commander Osei", line: "Our report this month was a good one, and I had to explain why. I mentioned you. It's gone to Ottawa, for whatever that's worth.", deed: "helped keep the Canadian hospital going" },
  },
  {
    faction: "redoubt", region: "pacific_northwest", title: "How the Redoubt is doing",
    weak: {
      text: "The Redoubt has had a bad season. The cellar's down to its last wall, and people who swore they'd never ask for help have been seen asking.",
      announce: "Someone from the Redoubt came down to Stevenson yesterday and asked whether anybody had grain to spare. They took off their hat to do it.",
      signs: { redoubt_cellar: "Whole shelves are bare. The date on the wall has been rubbed out and rewritten several times, and each one is sooner." },
      flags: { "price:canned_peaches": 1.4, "price:ammo_308": 1.2 },
      talk: ["They turned my family away once. I still took them a sack of barley. Don't ask me why, I was cross the whole way up."],
    },
    steady: "The Redoubt is all right. The wall's sound, the cellar's full enough, and the gate is still shut.",
    strong: {
      text: "The Redoubt is thriving, and reaching down the hill. Its people have cleared the raiders off miles of road. They like to be thanked for it, and they like to be asked first.",
      announce: "The Redoubt has cleared the raiders from the Gorge road as far as Dodson. They've left a rifle and a coffee pot at every mile.",
      signs: {
        gorge_stevenson: "Two riflemen are sitting on the lodge steps with coffee, as if they'd always sat there.",
        gorge_hood_river: "A Redoubt stall is selling jars and seed, and buying news.",
      },
      spawns: { gorge_stevenson: [people("redoubt_rifle")], gorge_hood_river: [people("st_redoubt_trader")] },
      flags: { "spawn:raider": 0.85, "price:canned_peaches": 0.75, "price:ammo_308": 0.85, "price:jerky": 0.8 },
      talk: ["They walked my mother home. Then they told her she shouldn't have been out. She's still talking about it.", "I bought seed from them. Good seed. He asked where my people were from, and I didn't like how he asked."],
    },
    great: {
      text: "The Redoubt rules the Gorge in everything but name. It's safe, sober and well fed, and there are families who've lived there all their lives being told to find someone to vouch for them.",
      announce: "The towns of the Gorge have been invited to sign the Redoubt's compact: a rifle on every road, a share in the cellar, and a gate that only opens from the inside.",
      signs: {
        gorge_stevenson: "A log wall is going up across the end of the main street. Some people are helping to build it, and others are standing about watching.",
        gorge_hood_river: "A copy of the compact is nailed up by the docks. There are a good many signatures, and a few gaps where somebody has cut a name out with a knife.",
        gorge_cascade_locks: "Riflemen stand at both ends of the main street, and nod to people they know.",
      },
      spawns: { gorge_stevenson: [people("redoubt_rifle", 2)], gorge_hood_river: [people("redoubt_rifle"), people("st_redoubt_trader")], gorge_cascade_locks: [people("redoubt_rifle")] },
      flags: { "spawn:raider": 0.5, "price:canned_peaches": 0.5, "price:ammo_308": 0.7, "price:jerky": 0.6, "spawn:survivor": 0.8 },
      talk: ["We signed. We've three children and it was a hard winter. My wife's name isn't on it. They said it didn't need to be.", "I've never been so safe or so careful about what I say."],
    },
    thanks: { from: "Marshal Tate", line: "We're in better shape than we were a year ago, and I can count on my fingers the people outside the wall who had a hand in it. You're one. Come up and eat.", deed: "helped the Redoubt through" },
  },
  {
    faction: "mexico", region: "heartland", title: "How the relief column is doing",
    weak: {
      text: "The relief column is stranded. Half the trucks are up on blocks, the kitchen's serving once a day, and some of the passengers have started walking south.",
      announce: "The Mexican relief column has cut its kitchen to one meal a day, and parked half its trucks to save fuel.",
      signs: { i_column: "Half the trucks are up on blocks with their hoods open. A family is tying their bags to a handcart, and nobody is stopping them." },
      flags: { "price:canned_food": 1.2, "price:corn": 1.3 },
      talk: ["They fed us all last spring. I've got six jars of beans in the cellar and I can't stop thinking about it."],
    },
    steady: "The relief column is managing. There's food on the griddle, and the trucks start if you ask them nicely.",
    strong: {
      text: "The relief column is well supplied. It's feeding towns off the highway, mending the road as it goes, and sending somebody home nearly every week.",
      announce: "The Mexican relief column has set up a second kitchen in Old Town, and its engineers are mending the Interstate.",
      signs: {
        camp_square: "A green awning has been put up at the side of the square, and there's a smell of hot corn.",
        i_rest_stop: "Soldiers in shirtsleeves are filling potholes by the pumps, with a great deal of advice from the cook.",
      },
      spawns: { camp_square: [people("mex_soldier")], i_rest_stop: [people("st_column_scout")] },
      flags: { "price:canned_food": 0.8, "price:corn": 0.7, "economy:prices": 0.96 },
      talk: ["Two soldiers fixed the pump and then stayed for cards. They cheat. They're lovely.", "I didn't want a foreign army feeding me. I still don't, really. I went back for seconds."],
    },
    great: {
      text: "The relief column has made the heartland's roads work again. Some of its soldiers have married here. The captain keeps being asked to stay and run things, and keeps saying no.",
      announce: "The heartland towns have asked the Mexican relief column to stay for good. Captain Reyes has asked for time to think, and for somebody to take the kitchen off her hands.",
      signs: {
        camp_square: "The awning has become a building. A class is doing sums in two languages on the wall.",
        i_rest_stop: "The potholes are gone. A bus with a hand-painted SUR on the front is waiting for its last few passengers.",
        fish_market: "A green truck is unloading corn and loading fish, and both sides seem to think they've got the better deal.",
      },
      spawns: { camp_square: [people("mex_soldier", 2)], i_rest_stop: [people("st_column_scout"), people("mex_soldier")], fish_market: [people("mex_soldier")] },
      flags: { "price:canned_food": 0.6, "price:corn": 0.5, "price:grain": 0.7, "economy:prices": 0.88, "spawn:highway_bandit": 0.5 },
      talk: ["My sister's marrying one of them. He can cook! Nobody in our family's ever been able to cook.", "They voted on whether to ask the captain to be mayor. I said, has anyone asked the captain?"],
    },
    thanks: { from: "Captain Reyes", line: "We have fuel, food and a road we can trust, and I know who helped with that. There is a seat for you in the first truck, or a chair in the kitchen. Whichever you'd like.", deed: "helped the relief column get back on its feet" },
  },
  {
    faction: "rust_gang", title: "How the Rust Gang is doing",
    weak: {
      text: "The Rust Gang is coming apart. There are fewer of them on the roads, and a lot of hungry young people with nowhere to go back to.",
      announce: "The Rust Gang is breaking up. People have found gang jackets in the river, and children asleep in sheds.",
      signs: { pdx_rose_quarter: "Half the fires outside the Coliseum are out. Somebody has painted over a rusted gear, badly, and written SORRY." },
      flags: { "spawn:raider": 0.6, "spawn:st_rust_collector": 0.5 },
      talk: ["One of them asked me for work. He'd robbed me in the spring. We both pretended he hadn't.", "The roads are quieter. I keep finding kids in my barn."],
    },
    steady: "The Rust Gang is about where it's always been: on the road, wanting something.",
    strong: {
      text: "The Rust Gang is getting bigger. It collects on streets it never used to, and takes in anybody who's been turned away from somewhere else.",
      announce: "The Rust Gang has started collecting on new streets. They're saying anyone who's hungry can join, and people are.",
      signs: {
        pdx_old_town: "Rusted gears have been painted on every other wall, and some of them are fresh.",
        pdx_burnside_bridge: "There's a couch in the middle of the bridge, and three people on it, waiting for somebody to come along.",
        overpass: "A new tarp has been rigged under the overpass, with bedrolls for twenty.",
      },
      spawns: { pdx_old_town: [people("st_rust_collector")], pdx_burnside_bridge: [people("st_rust_collector")] },
      flags: { "spawn:raider": 1.2, "economy:prices": 1.06 },
      talk: ["My neighbour paid them. Then I had to, because my neighbour had.", "They were turned away from every gate in the city, and now they've got a gate."],
    },
    great: {
      text: "The Rust Gang runs the roads. Everyone pays, prices have jumped, and towns are being told to choose between tribute and trouble. Nobody in the gang goes hungry.",
      announce: "Kingpin Rook has told the city's settlements to send a tenth of what they've got. He says it's cheaper than the alternative, and he's probably right.",
      signs: {
        pdx_old_town: "Carts of tribute go by toward the river. The people pushing them don't look up.",
        pdx_burnside_bridge: "The couch has been joined by an awning, a stove and a chain across the whole roadway.",
        pdx_pioneer_square: "A heap of tribute sits by the steps with a gear painted on the tarp, waiting to be collected. Nobody goes near it.",
        overpass: "The road under the overpass is walled off with cars, and there's a slot to put things through.",
      },
      spawns: { pdx_old_town: [people("st_rust_collector", 2)], pdx_burnside_bridge: [people("st_rust_collector"), people("raider")] },
      flags: { "spawn:raider": 1.5, "economy:prices": 1.18 },
      talk: ["A tenth, he said. My girl worked out what a tenth of eleven potatoes was. She was so pleased with herself.", "My son's done well with them. He sends food home. I eat it."],
    },
    thanks: { from: "Tally Boone", line: "There's a lot of us now, and we've all eaten. Some of that's down to you. You'll never have to sleep outside. That's how it works here.", deed: "helped the Rust Gang grow" },
  },
];

const stage = (s: Strength, id: string, look: Look, level: number, next: PlotStage["next"], thanked = false): PlotStage => ({
  id, ...look, flags: { ...look.flags, [`power:${s.faction}`]: level }, next,
  ...(thanked ? { credit: { track: "power", xp: 75, ...s.thanks } } : {}),
});

/** "pow_<faction>", with stages weak, steady, strong and great. */
export const STRENGTHS: Record<string, PlotDef> = Object.fromEntries(LIST.map((s) => {
  if (!FACTIONS[s.faction]) throw new Error(`no faction ${s.faction}`);
  const id = `pow_${s.faction}`;
  return [id, {
    id, title: s.title, start: "steady", power: s.faction, ...(s.region ? { region: s.region } : {}),
    stages: {
      weak: stage(s, "weak", s.weak, 0, [{ to: "steady", when: { type: "power", atLeast: AT.recovered } }]),
      steady: { ...stage(s, "steady", { text: s.steady }, 1, [{ to: "strong", when: { type: "power", atLeast: AT.strong } }, { to: "weak", when: { type: "power", below: AT.weak } }]), quiet: true as const },
      strong: stage(s, "strong", s.strong, 2, [{ to: "great", when: { type: "power", atLeast: AT.great } }, { to: "steady", when: { type: "power", below: AT.easing }, quiet: true }], true),
      great: stage(s, "great", s.great, 3, [{ to: "strong", when: { type: "power", below: AT.slipping }, quiet: true }], true),
    },
  } satisfies PlotDef];
}));

/** What the older stories are worth to a group while they stand (PlotStage.holds), by plot and stage. */
export const BACKING: Record<string, Record<string, Record<string, number>>> = {
  rust_gang: { tolls: { rust_gang: 8 }, scattered: { rust_gang: -10 }, leaderless: { rust_gang: -8 }, amnesty: { rust_gang: -14 }, vee: { rust_gang: 8 } },
  the_cough: { outbreak: { canada: -5 } },
  fac_the_count: { papered: { commons: 6, continuity: -6 }, order: { continuity: 10 }, walkout: { council: 10, continuity: -8 }, charter: { canada: 5, commons: 4, council: 4 } },
  fac_the_column: { fed: { mexico: 10 }, standoff: { mexico: -4 }, turned: { mexico: -8, continuity: 5 }, leaving: { mexico: 4 } },
  fac_thirty_two: { opened: { redoubt: 5 }, pike: { redoubt: -5 } },
  fac_long_meeting: { held: { commons: 8 }, burned: { commons: -8 }, split: { commons: -5 }, rebuilt: { commons: 5 } },
  fac_first_train: { train: { council: 10 }, slow: { council: 4 }, accident: { council: -6 }, blamed: { council: -4 } },
};
