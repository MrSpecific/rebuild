// The twelve people who want the six places in contests.ts, two to a place, and a job from each.
//
// None of them is the villain. Most of them know and rather like the person on the other side. Every
// job can be handed to that other person instead, which helps the other side: the choice is the
// player's, and both of them say something true about it.

import type { Template } from "../../engine/content";
import type { CharacterDef } from "../../engine/dialog";
import type { QuestDef } from "../../engine/quests";
import type { Spawner } from "../../engine/types";
import type { Person } from "../portland/characters";
import { cast, instead, lines, npc } from "./people";

const stats = (hp: number, str = 10, agi = 10, end = 10, wits = 10) => ({ hp, maxHp: hp, str, agi, end, wits });
const BUTT = { damage: "1d8", verb: "drives a rifle butt into", styles: ["bash" as const] };
/** Keeps to their post, won't start anything. */
const civil = { temper: "passive" as const, role: "survivor" as const, moralCode: "honorable" as const, roams: false };
const armed = { temper: "defensive" as const, role: "guard" as const, moralCode: "honorable" as const, roams: false, attack: BUTT };

export const DELEGATE_TEMPLATES: Record<string, Template> = {
  // ---------------- The water ----------------
  del_varela: npc("Marisol Varela", ["varela", "marisol", "plumber"],
    "A broad-shouldered plumber in rubber boots, with a pipe wrench through their belt and a pencil behind each ear. There's a map of the old water mains folded in their shirt pocket, going soft at the creases.",
    stats(14, 13, 10, 12, 12),
    { ...civil, talk: ["\"The main under Hawthorne is cast iron, from about 1910. It's in better shape than I am.\"", "\"I used to charge ninety dollars to come out and look at a tap. I think about that sometimes.\"", "\"If you hear water running at night, tell me where. It's probably a leak, and I'd like to know.\"", "\"Pell and I had lunch. He brought a chart. I brought sandwiches. We're not getting anywhere, but it was a nice lunch.\""] },
    { attrs: { faction: "commons", quests: ["del_bad_joint"], weight: 80 } }),
  del_pell: npc("Sergeant Pell", ["pell", "sergeant", "engineer"],
    "A thin man in a pressed uniform with wet cuffs. He carries a rack of glass tubes in his breast pocket, where other soldiers keep cigarettes, and he looks at every puddle.",
    stats(15, 11, 11, 12, 15),
    { ...armed, talk: ["\"Please don't drink out of the lower basin. I know it looks all right.\"", "\"I did water treatment for the county for eleven years. Nobody ever asked me about it at parties.\"", "\"Cholera takes about a day. I've seen it once. That's really why I'm here.\"", "\"Varela's pipework is very good. I've told them so. I wish they'd let me put something in it.\""] },
    { attrs: { faction: "continuity", quests: ["del_three_taps"], weight: 68 } }),

  // ---------------- The railway ----------------
  del_duda: npc("Marek Duda", ["duda", "marek", "yardmaster"],
    "Sixty or so, with a flat cap, an oil can and a pocket watch that he checks against the stopped clocks on the tower. His notebook has a train on every line and a time next to it, and most of the times are crossed out.",
    stats(13, 12, 9, 12, 14),
    { ...civil, talk: ["\"I started here as a cleaner. I've had this station all to myself for years, and it turns out I don't like it.\"", "\"A boxcar on good rail, you can move it with ten people. On the road you'd need sixty horses.\"", "\"The family in the end carriage named their baby Amtrak. I tried to talk them out of it.\"", "\"Mind the third rail. It isn't live. I just painted it.\""] },
    { attrs: { faction: "council", quests: ["del_walk_the_line"], weight: 77 } }),
  del_boone: npc("Tally Boone", ["boone", "tally"],
    "A tall woman in a leather coat with a rusted gear sewn to the shoulder. She's got a clipboard under one arm and somebody's toddler under the other, and she doesn't seem to think either one is unusual.",
    stats(17, 13, 12, 12, 13),
    { ...civil, moralCode: "pragmatic", talk: ["\"We're thieves. I'm not going to dress it up. We're thieves who eat together.\"", "\"I had a daycare in Gresham. It's the same job. More knives.\"", "\"If anybody in a gear jacket has been rough with you, give me a description. I don't promise anything. I like to know.\"", "\"Duda's all right. He lets the little ones pull the whistle.\""] },
    { attrs: { faction: "rust_gang", quests: ["del_fourteen_plates"], weight: 74 } }),

  // ---------------- The hospital ----------------
  del_pelletier: npc("Dr. Anouk Pelletier", ["pelletier", "anouk", "doctor"],
    "A small woman in a navy jacket with the sleeves pushed up. Her hands are cracked from washing. She has a way of looking at how you're standing before she looks at your face.",
    stats(12, 9, 12, 11, 16),
    { ...civil, moralCode: "peaceful", talk: ["\"You're favouring that knee. No? All right. Come back when you are.\"", "\"In Halifax I had a waiting list and I complained about it every day. I'd like to apologise to someone.\"", "\"Boil it, dry it in the sun, fold it with clean hands. That's most of medicine at the moment.\"", "\"Captain Roark was a good doctor. Is a good doctor. They'd be a better one with somebody to look after.\""] },
    { attrs: { faction: "canada", quests: ["del_clean_linen"], weight: 58 } }),
  del_roark: npc("Captain Ellis Roark", ["roark", "ellis", "captain"],
    "A tired officer in a lab coat over fatigues, with a thermometer clipped where the medals would go. They hold very still when they're listening. A photograph of a primary-school class is taped inside their notebook.",
    stats(14, 10, 11, 11, 16),
    { ...armed, moralCode: "pragmatic", talk: ["\"It has to stay between two and eight degrees. I dream about that. Two and eight.\"", "\"Measles killed more people the second winter than the cold did. Nobody remembers that. They remember the cold.\"", "\"I'm not hiding anything up here. I'm hiding everything from dust.\"", "\"Dr. Pelletier thinks I've stopped seeing people. I see about four hundred, every time I look at the figures.\""] },
    { attrs: { faction: "continuity", quests: ["del_glass"], weight: 70 } }),

  // ---------------- The bridge ----------------
  del_amsel: npc("Leah Amsel", ["amsel", "leah"],
    "A woman of about forty in a canvas coat, with a hunting rifle on her shoulder and reading glasses on a string. She stands where she can see both ends of the bridge. There's a bell on a rope by her elbow.",
    stats(17, 12, 12, 13, 14),
    { ...armed, attack: { damage: "1d8", verb: "clubs with a rifle stock at", styles: ["bash"] },
      talk: ["\"I ring the bell twice for strangers and keep ringing for trouble. If I keep ringing, get down.\"", "\"I taught high-school civics. You can laugh. I do.\"", "\"Some of the people I live with want this bridge for the wrong reasons. I'd still rather it was us than nobody.\"", "\"Fern Castillo's kids wave at me every morning. I wave back. It's a bridge, not a war.\""] },
    { sidearm: { chance: 1, guns: ["ruger_american"], rounds: [8, 14] as [number, number] }, attrs: { faction: "redoubt", quests: ["del_ring_twice"], weight: 72 } }),
  del_castillo: npc("Fern Castillo", ["castillo", "fern"],
    "A wiry woman with a sunburned nose and a carpenter's apron full of bent nails. Two kids are doing sums in chalk on the deck behind her, and she's checking them over her shoulder.",
    stats(13, 11, 13, 13, 12),
    { ...civil, talk: ["\"Careful of the third plank. I put it in myself, and I'd had a long day.\"", "\"Bend to here is a hundred and sixty miles. My youngest walked all of it and she still tells people I carried her.\"", "\"I don't think Leah's a bad person. I think she's counting the wrong thing.\"", "\"We could use anybody who isn't scared of heights. Or anybody who is, and would hold my legs.\""] },
    { attrs: { faction: "commons", quests: ["del_tell_them"], weight: 59 } }),

  // ---------------- The motel ----------------
  del_cruz: npc("Sergeant Nayeli Cruz", ["cruz", "nayeli", "sergeant"],
    "A stocky soldier with her sleeves rolled up, a bucket in one hand and a ring of motel keys on her belt. A strip of yellow paper is stuck to her elbow, left over from cutting out suns.",
    stats(17, 13, 11, 13, 13),
    { ...armed, moralCode: "peaceful", talk: ["\"Rooms four, five, nine and eleven are ready. Twelve has a raccoon. I'm negotiating.\"", "\"I joined to see other countries. I've seen the inside of a lot of motel bathrooms in one of them.\"", "\"There's a man in truck three who's ninety-one. He sleeps sitting up because he thinks he's taking someone's space.\"", "\"The corporal carries water up for me when he thinks I'm not looking. I don't say anything. It would embarrass him.\""] },
    { attrs: { faction: "mexico", quests: ["del_warm_beds"], weight: 73 } }),
  del_hatch: npc("Corporal Dean Hatch", ["hatch", "dean", "corporal"],
    "Twenty-four, with a neat haircut that he's plainly done himself in a mirror. He has a register under one arm and a stack of photographs held together with a rubber band. The top one is a young woman laughing at a dog.",
    stats(16, 12, 11, 12, 12),
    { ...armed, talk: ["\"Would you look at these for me? You don't have to know them. Just see if you've passed anybody.\"", "\"People think it's to keep an eye on them. I guess it is. Somebody ought to.\"", "\"My sister drove out this way four years ago. I sort of ended up asking about everyone else's.\"", "\"The sergeant's got a much better broom than me. I've thought about asking.\""] },
    { attrs: { faction: "continuity", quests: ["del_last_page"], weight: 76 } }),

  // ---------------- The turbine ----------------
  del_krol: npc("Bettina Krol", ["krol", "bettina", "machinist"],
    "A heavy, careful woman in a shop apron, with safety glasses pushed up into grey hair. She's missing the tip of one finger. She uses the short one to point at things, on purpose, when she's explaining about guards.",
    stats(14, 13, 10, 12, 14),
    { ...civil, talk: ["\"If it squeals, stop. If it stops squealing by itself, run.\"", "\"I can make you nearly anything smaller than a door, if you bring me the steel and don't stand in my light.\"", "\"Joss's uncle taught me to weld. We've been arguing since before he was born, his family and me. It's how we say hello.\"", "\"People think a factory is a building. It's one good lathe and somebody who's allowed to use it.\""] },
    { attrs: { faction: "council", quests: ["del_first_gear"], weight: 82 } }),
  del_adeyemi: npc("Joss Adeyemi", ["adeyemi", "joss"],
    "A lanky man of about thirty with a coil of flex over his shoulder and a list written up the inside of his arm. It says FRIDGE, FRIDGE, MRS. OYELARAN'S FRIDGE, LAMPS.",
    stats(12, 10, 12, 11, 13),
    { ...civil, talk: ["\"I've counted. There are forty-one people within a mile of here who need something kept cold to stay alive.\"", "\"I'd like a street light. One. I'd like to see somebody read under it.\"", "\"Bettina says I think with my stomach. I said somebody's stomach has to.\"", "\"I can wire a house. I can't make wire. That's more or less the whole problem.\""] },
    { attrs: { faction: "commons", quests: ["del_cold_box"], weight: 70 } }),
};

/** Offered until this side has dug in; carried on with until then, whoever has the place. */
const until = (plot: string, mine: string, theirs: string, lapse: string): QuestDef["during"] =>
  ({ plot, stages: ["open", mine, theirs, `${theirs}_firm`], over: [`${mine}_firm`], lapse, keeps: true });
const POINTS = 5;

export const DELEGATE_QUESTS: Record<string, QuestDef> = {
  del_bad_joint: {
    id: "del_bad_joint", title: "Three Miles of Holes", giver: "del_varela", returnTo: "Marisol Varela is by the trench on Mount Tabor.",
    offer: "\"I need three good lengths of pipe,\" says Varela. \"There's plenty about in empty houses. Just knock first. You'd be surprised how often they aren't empty.\"",
    reminder: "\"Three lengths. Look under sinks and behind water heaters. If it's green, that's fine. If it's furry, leave it.\"",
    complete: "Varela sights down each length like a rifle and nods. By the evening the water has got as far as the bottom of the hill. An old man comes out in his slippers to see what the noise is. He puts his hand in it. He doesn't say anything, he goes back in, and then he comes out again with every saucepan he owns.",
    objectives: [{ type: "collect", template: "pipe", count: 3, label: "Find three lengths of pipe" }],
    during: until("ct_water", "commons", "continuity", "The pipes reach right across the east side now, and Varela has all the pipe they need."),
    rewards: { xp: 80, items: ["adjustable_wrench"], standing: { commons: 8, continuity: -3 }, aid: { track: "tabor_pipes", points: POINTS }, deed: "found pipe for the Commons' water" },
    endings: { works: {
      complete: "\"For the outlet? These are perfect.\" Pell turns a length over and stops. \"These were for Varela, weren't they.\" He looks across at the trench. \"I'll tell them I had them off you. I wouldn't want you to have to.\" The new outlet runs clear by dark. Forty feet away, somebody is wrapping an old joint in tape.",
      rewards: { xp: 80, items: ["purification_tablets", "ration_pack"], standing: { continuity: 9, commons: -5 }, aid: { track: "tabor_works", points: POINTS }, deed: "" },
    } },
  },
  del_three_taps: {
    id: "del_three_taps", title: "A Clean Glass", giver: "del_pell", returnTo: "Sergeant Pell is by the filter beds on Mount Tabor.",
    offer: "\"I need to know what people are drinking now,\" says Pell. He gives you two little bottles with corks in. \"One from Hawthorne, one from Laurelhurst. Don't rinse them out, please. Everybody rinses them out.\"",
    reminder: "\"Hawthorne and Laurelhurst. Wherever people are actually filling their cans. Not the nicest-looking water. The real water.\"",
    complete: "Pell adds two drops to each bottle, and they turn the colour of weak tea. He writes it down and looks at the page for a while. \"That's a school's worth of people in Laurelhurst,\" he says. That night two soldiers carry a barrel of clean water down there and leave it on a corner, with a cup on a string. There isn't a table, and nobody asks for a card. Pell has put it down as a test.",
    objectives: [{ type: "visit", area: "pdx_hawthorne_blvd", label: "Take a sample on Hawthorne" }, { type: "visit", area: "pdx_laurelhurst", label: "Take a sample in Laurelhurst" }],
    during: until("ct_water", "continuity", "commons", "The Continuity's taps are on every block now, and Pell has people to test them."),
    rewards: { xp: 80, items: ["filter_cartridge"], standing: { continuity: 8, commons: -2 }, aid: { track: "tabor_works", points: POINTS }, deed: "tested the water on the east side" },
    endings: { neighbours: {
      complete: "Varela holds the brown bottles up to the light and says a word you don't often hear from them. \"Did Pell say what to do about it?\" You tell them what he told you, about boiling, and how long. They write it on a plank in letters a foot high and carry it down to Laurelhurst themself. \"He should have just told us,\" they say. \"Actually, I think he did. I think that's what you are.\"",
      rewards: { xp: 80, items: ["canteen", "canned_soup"], standing: { commons: 9, continuity: -4 }, aid: { track: "tabor_pipes", points: POINTS }, deed: "warned Laurelhurst about its water" },
    } },
  },

  del_walk_the_line: {
    id: "del_walk_the_line", title: "Walk the Line", giver: "del_duda", returnTo: "Marek Duda is by the switch at Union Station.",
    offer: "\"I know what I've got here. I don't know what's left of the rest,\" says Duda. \"Walk it for me. The Steel Bridge, and then up as far as Mississippi. Count the gaps. If you find a train, I'd like to hear about that too, but I'm not getting my hopes up.\"",
    reminder: "\"The Steel Bridge and Mississippi. You're looking at the rails, not the view. I know. It's a nice view.\"",
    complete: "Duda draws it as you tell it, tie by tie, and where you say there's a gap he leaves a gap. When you've finished there are only four. He counts them again. \"Four,\" he says. \"I had it down as hundreds. I've been sitting here for years thinking it was hundreds.\" He has to take his cap off for a minute.",
    objectives: [{ type: "visit", area: "pdx_steel_bridge", label: "Check the rails on the Steel Bridge" }, { type: "visit", area: "pdx_mississippi", label: "Follow the line up to Mississippi" }],
    during: until("ct_station", "council", "rust_gang", "The trains are running twice a day, and Duda has walked the line himself, both ways, whistling."),
    rewards: { xp: 80, scrap: 10, items: ["oat_biscuits"], standing: { council: 8, rust_gang: -3 }, aid: { track: "station_freight", points: POINTS }, deed: "walked the railway for the Council" },
    endings: { toll: {
      complete: "\"Four gaps,\" says Boone. \"So nothing gets by without stopping four times.\" She doesn't write it down. She gives you a box of shells, and then she says, \"Did he feed you? He usually feeds people.\" She thinks for a bit. \"I'll tell them not to hurt anybody at the gaps. I'll say it's bad for trade. That's the kind of thing they listen to.\"",
      rewards: { xp: 80, items: ["ammo_9mm", "bourbon"], standing: { rust_gang: 10, council: -8 }, aid: { track: "station_toll", points: POINTS }, deed: "" },
    } },
  },
  del_fourteen_plates: {
    id: "del_fourteen_plates", title: "Fourteen Plates", giver: "del_boone", returnTo: "Tally Boone is by the barrier at Union Station.",
    offer: "\"There's fourteen kids here, and Rook's sent supper for nine,\" says Boone. \"He says the other five aren't earning. The youngest of them is four. I need five cans of food, and I need nobody to make a speech about it.\"",
    reminder: "\"Five cans. I'm not fussy. They're not fussy. One of them eats candles.\"",
    complete: "The kids sit along the sofa in order of size and eat out of the cans, and it's quiet for the first time since you got here. \"That's five more who'll stay,\" says Boone. She doesn't sound sure that it's good news. \"When they're twelve he'll put them on the road. I've got the oldest one until spring.\" She wipes somebody's face. \"I'll think of something. I thought of you.\"",
    objectives: [{ type: "collect", template: "canned_food", count: 5, label: "Bring five cans of food" }],
    during: until("ct_station", "rust_gang", "council", "The gang has the station to itself, and its suppers are the best attended in the city. Boone has plates for everyone."),
    rewards: { xp: 85, items: ["ammo_12g", "bourbon"], standing: { rust_gang: 9 }, aid: { track: "station_toll", points: POINTS }, deed: "fed the Rust Gang's children" },
    endings: { carriages: {
      complete: "Duda reads the labels and puts the kettle on. \"We feed them here, then,\" he says. \"In the dining car. Nobody has to join anything.\" That evening there are fourteen kids at the tables and one tall woman out on the platform, watching through the window. She doesn't come in. When Duda takes a plate out to her she says she's only counting them. She eats it, though.",
      rewards: { xp: 85, items: ["work_gloves", "oat_biscuits"], standing: { council: 9, commons: 3, rust_gang: -4 }, aid: { track: "station_freight", points: POINTS }, deed: "got the Rust Gang's children a seat in the dining car" },
    } },
  },

  del_clean_linen: {
    id: "del_clean_linen", title: "Clean Linen", giver: "del_pelletier", returnTo: "Dr. Pelletier is on the ward at Marquam Hill.",
    offer: "\"I've run out of bandages, and I've started on my own shirts,\" says Pelletier. \"I need four. Clean ones, if there's such a thing. If they aren't, bring them anyway and I'll boil them.\"",
    reminder: "\"Four bandages. Clean cloth, rolled, is fine. Please don't cut up anything your grandmother made. People keep doing that, and I can't bear it.\"",
    complete: "Pelletier uses the first one before you've put the others down. It's for a boy who fell on the stairs, on his way up to be seen about something else. \"That's rather typical,\" she tells him. He asks if he can stay until his mother comes. She's in the next bed, asleep. Pelletier pulls the two beds together, and goes to find out who's next.",
    objectives: [{ type: "collect", template: "bandage", count: 4, label: "Bring four bandages" }],
    during: until("ct_hospital", "canada", "continuity", "The hospital has its own laundry now, and a cupboard full of clean dressings that Pelletier shows to visitors."),
    rewards: { xp: 85, usd: 100, items: ["medical_roll"], standing: { canada: 9, continuity: -2 }, aid: { track: "hill_ward", points: POINTS }, deed: "kept the ward on Marquam Hill in bandages" },
    endings: { filters: {
      complete: "\"Gauze,\" says Roark. \"I've been straining cultures through a sock.\" They fold each one into eight and fit it over the neck of a flask. \"She asked you for these, I expect.\" It isn't quite a question. \"There's a boy down there with a cut head, and she'll be tearing up a sheet. I can hear it.\" They go on folding. \"If this batch takes, it's two hundred children. I say that to myself quite a lot.\"",
      rewards: { xp: 85, items: ["first_aid_kit"], standing: { continuity: 10, canada: -8 }, aid: { track: "hill_lab", points: POINTS }, deed: "" },
    } },
  },
  del_glass: {
    id: "del_glass", title: "Between Two and Eight", giver: "del_roark", returnTo: "Captain Roark is by the cold rooms at Marquam Hill.",
    offer: "\"Three glass jars, with lids that seal,\" says Roark. \"I had a hundred proper bottles. Someone needed the crate.\" They hold up a jam jar with a paper label on it. \"I'm making vaccine in this. It works. Please don't tell anyone I said so, it isn't very reassuring.\"",
    reminder: "\"Three jars. Any size, as long as they seal. Kitchens are good. People throw out the jar and keep the jam, I've never understood it.\"",
    complete: "Roark boils the jars for twenty minutes by the clock, and holds each one up to the lamp. A week later there's a clean ring in the bottom of all three. They look at it for some time. Then they take out the photograph of the school class, and prop it against the jars, facing in, as though the children might like to see.",
    objectives: [{ type: "collect", template: "glass_jar", count: 3, label: "Bring three glass jars" }],
    during: until("ct_hospital", "continuity", "canada", "The laboratory's blowing its own glass now. Roark has kept one of the jam jars on the desk."),
    rewards: { xp: 85, items: ["first_aid_kit"], standing: { continuity: 9, canada: -2 }, aid: { track: "hill_lab", points: POINTS }, deed: "helped Captain Roark make vaccine" },
    endings: { drips: {
      complete: "\"Jars! Now I can hang a drip.\" Pelletier has salt, sugar and boiled water ready in a bucket, as if she'd been waiting for something to put them in. By evening all three are upside down over beds. \"These were for Ellis, weren't they?\" she says. \"I'll go up and tell them. I'll take some soup. They'll be furious, and then they'll ask me what concentration I used.\"",
      rewards: { xp: 85, items: ["medical_roll"], standing: { canada: 9, commons: 2, continuity: -6 }, aid: { track: "hill_ward", points: POINTS }, deed: "brought the ward on Marquam Hill its first drips" },
    } },
  },

  del_ring_twice: {
    id: "del_ring_twice", title: "Ring Twice", giver: "del_amsel", returnTo: "Leah Amsel is at the guard post on the Bridge of the Gods.",
    offer: "\"There's raiders working the Gorge road, and they've started looking at this bridge,\" says Amsel. \"I'd like there to be two fewer of them. If they'll run, let them run. I'm not after a count.\" She thinks about it. \"That isn't true. I'm a bit after a count.\"",
    reminder: "\"Two of them, anywhere along the road. You'll know them by the gears. If it's more than you can manage, come back here and I'll ring the bell.\"",
    complete: "Amsel writes the date in her book, and nothing next to it. \"In March there were four crosses to put up,\" she says. \"One of them was a girl I'd given a B-minus. I've been meaning to change it.\" That night the bell rings twice, for a family with a handcart. Nobody has to get down.",
    objectives: [{ type: "kill", template: "raider", count: 2, label: "Deal with two raiders" }],
    during: until("ct_bridge", "redoubt", "commons", "The Redoubt has riflemen at both ends of the Bridge of the Gods now, and the road's quiet. Amsel doesn't need you for this."),
    rewards: { xp: 100, scrap: 5, items: ["ammo_308", "jerky"], standing: { redoubt: 9, rust_gang: -5 }, aid: { track: "span_guard", points: POINTS }, deed: "cleared raiders off the road to the Bridge of the Gods" },
    endings: { open: {
      complete: "\"So it's safe to cross?\" says Castillo. \"Without the sandbags?\" She goes out to the middle of the span and shouts it down to the people camped at the end, and they start to pack up. \"Leah asked you to do that so that she could stay,\" she says when she gets back. \"And I'm using it to say she can go home. I know. I'll save her some soup.\"",
      rewards: { xp: 100, items: ["canned_soup", "wool_blanket"], standing: { commons: 9, redoubt: -5, rust_gang: -5 }, aid: { track: "span_open", points: POINTS }, deed: "made the Bridge of the Gods safe to cross" },
    } },
  },
  del_tell_them: {
    id: "del_tell_them", title: "Tell Them It's Open", giver: "del_castillo", returnTo: "Fern Castillo is by the rotten decking on the Bridge of the Gods.",
    offer: "\"There are people who've been waiting to cross for so long that they've stopped asking,\" says Castillo. \"Go and tell them they can. Stevenson, and Dodson. Don't make it sound easy. Just say there's somebody here who'll walk over with them.\"",
    reminder: "\"Stevenson and Dodson. If they ask who's in charge, say it's nobody. If that worries them, say it's me.\"",
    complete: "Six people come over by nightfall. One's a woman of seventy, who walks with her eyes shut and her hand on Castillo's shoulder. She has a sister in Cascade Locks. She's been able to see the smoke from her chimney for four years. Castillo's kids chalk a big 6 on the deck, and then they argue about whether the dog counts.",
    objectives: [{ type: "visit", area: "gorge_stevenson", label: "Spread the word in Stevenson" }, { type: "visit", area: "gorge_dodson", label: "Spread the word in Dodson" }],
    during: until("ct_bridge", "commons", "redoubt", "People cross the Bridge of the Gods all day long now. Nobody needs telling."),
    rewards: { xp: 85, items: ["wool_blanket", "canned_soup"], standing: { commons: 8, redoubt: -3 }, aid: { track: "span_open", points: POINTS }, deed: "told the Gorge that the bridge was open" },
    endings: { names: {
      complete: "Amsel asks who they are, how many, and whether they're carrying anything. She writes it all down in a clear round hand. \"I'll pass these ones,\" she says. \"I'd have passed them anyway, probably. I just want to have been told.\" In the morning all six get across. They're asked their names in the middle, in the wind, and the woman of seventy goes home again and doesn't try a second time.",
      rewards: { xp: 85, items: ["ammo_3030", "jerky"], standing: { redoubt: 9, commons: -7 }, aid: { track: "span_guard", points: POINTS }, deed: "" },
    } },
  },

  del_warm_beds: {
    id: "del_warm_beds", title: "Room Nine", giver: "del_cruz", returnTo: "Sergeant Cruz is getting rooms ready at the Starlite Motel.",
    offer: "\"I can clean a room. I can't make a blanket,\" says Cruz. \"I need two. Wool, if you find it. There's a man in truck three who is ninety-one, and I've told him he has a reservation.\"",
    reminder: "\"Two wool blankets. For room nine. He asks me every evening if it's still booked.\"",
    complete: "The old man comes up the walkway in a tie. Cruz hands him the key, and asks him to sign, and wishes him a pleasant stay. She keeps her face perfectly straight. He looks round the door at the bed and asks what time breakfast is. When he's gone in she stays where she is, with her forehead against the ice machine. \"Seven,\" she says. \"I said seven. I have to find some eggs.\"",
    objectives: [{ type: "collect", template: "wool_blanket", count: 2, label: "Bring two wool blankets" }],
    during: until("ct_motel", "mexico", "continuity", "Every bed at the Starlite is made, and there's a shelf of spare blankets. Room nine has a brass plate on it."),
    rewards: { xp: 85, usd: 65, items: ["bean_stew", "canteen"], standing: { mexico: 9, continuity: -2 }, aid: { track: "motel_beds", points: POINTS }, deed: "made up a bed for an old man at the Starlite" },
    endings: { desk: {
      complete: "\"People do stay longer if it's warm,\" says Hatch. He puts the blankets on the bench by the desk, where people wait to sign in. An old man in a tie sits down there, that evening, and won't give his name. He's told he can stay on the bench as long as he likes. \"I thought he'd be pleased,\" says Hatch. \"He asked me if this was room nine.\"",
      rewards: { xp: 85, items: ["ration_pack", "led_flashlight"], standing: { continuity: 9, mexico: -6 }, aid: { track: "motel_register", points: POINTS }, deed: "" },
    } },
  },
  del_last_page: {
    id: "del_last_page", title: "The Last Page", giver: "del_hatch", returnTo: "Corporal Hatch is at the front desk of the Starlite Motel.",
    offer: "Hatch slides a photograph across the desk: a boy of about fifteen in a football shirt. \"Danny Osgood. His mother comes by on Sundays. He'd have been walking, so try the rest stop, and the wreck past it. I'm only asking you to look. Most of the time that's all it is.\"",
    reminder: "\"The rest stop, and then the truck wreck. He had a blue bag. If you find just the bag, bring me that. It's still something.\"",
    complete: "He'd scratched his name on the pump at the rest stop, and again on the cab of the wreck, with an arrow, and a date only twelve days old. Hatch writes it in the register, and then he writes it again on a separate sheet in his best hand, for Sunday. \"South,\" he says. \"He's going south, and he's all right, and he can spell.\" He turns to the back of the photographs, where there's one of a young woman with a dog. He looks at it and puts it back on the top.",
    objectives: [{ type: "visit", area: "i_rest_stop", label: "Look for the boy at the rest stop" }, { type: "visit", area: "i_truck_wreck", label: "Look for him at the truck wreck" }],
    during: until("ct_motel", "continuity", "mexico", "There are patrols all along I-84 now, and they carry copies of Hatch's photographs."),
    rewards: { xp: 85, items: ["led_flashlight", "ration_pack"], standing: { continuity: 8, mexico: 1 }, aid: { track: "motel_register", points: POINTS }, deed: "found out where Danny Osgood went" },
    endings: { trucks: {
      complete: "Cruz looks at the boy's photograph and shouts something across the car park. A thin kid in a football shirt climbs down from truck two, chewing. \"He told us he had nobody,\" she says. \"They all say that. They think we'll send them back.\" Danny looks at the picture for a long time. \"She kept that?\" he says. Cruz drives him home on Sunday herself, and is back by dark with a cake.",
      rewards: { xp: 95, items: ["bean_stew", "wool_blanket"], standing: { mexico: 9, commons: 2, continuity: -1 }, aid: { track: "motel_beds", points: POINTS }, deed: "brought Danny Osgood home" },
    } },
  },

  del_first_gear: {
    id: "del_first_gear", title: "The First Gear", giver: "del_krol", returnTo: "Bettina Krol is at the big lathe in OMSI.",
    offer: "\"Two pieces of plate,\" says Krol. \"Steel, flat, as thick as you can carry. I want to cut one gear, one time, so people can hold it. I've explained it to them for a year. I'm tired of explaining.\"",
    reminder: "\"Two metal plates. If you can bend it, it's not what I want.\"",
    complete: "It takes her nine hours. When she takes it out of the chuck it's the size of a dinner plate, and warm. She passes it round, and everybody at OMSI holds it, even Joss. He has it longest. \"It's beautiful,\" he says. \"I hate that. Look at it.\" Krol lets him keep it until morning. She tells you that she's never let anybody do that.",
    objectives: [{ type: "collect", template: "metal_plate", count: 2, label: "Bring two metal plates" }],
    during: until("ct_turbine", "council", "commons", "Krol's lathes are turning out thirty gears a day. The first one's hanging over the door."),
    rewards: { xp: 80, scrap: 10, items: ["multitool"], standing: { council: 8 }, aid: { track: "turbine_tools", points: POINTS }, deed: "brought the steel for the first new gear in Portland" },
    endings: { brackets: {
      complete: "\"Lamp brackets,\" says Joss. \"I could get eleven out of these.\" He's already marking them up. By the end of the week there's a row of brackets down Water Avenue, with nothing on them yet. People keep stopping to look up. Bettina walks the length of it with a level in her hand. She straightens the fourth one and goes back in without saying anything.",
      rewards: { xp: 80, items: ["canned_soup", "led_flashlight"], standing: { commons: 8, council: -4 }, aid: { track: "turbine_lights", points: POINTS }, deed: "put up the first lamp brackets on Water Avenue" },
    } },
  },
  del_cold_box: {
    id: "del_cold_box", title: "Mrs. Oyelaran's Fridge", giver: "del_adeyemi", returnTo: "Joss Adeyemi is in the turbine hall at OMSI.",
    offer: "\"Mrs. Oyelaran's fridge needs a new coil,\" says Joss. \"She doesn't keep food in it. She keeps everyone's insulin in it, on wet towels, and she gets up every two hours to change the towels. She's seventy-four. I need one copper coil.\"",
    reminder: "\"A copper coil. Any old motor's got one. She's done the towels nine times since yesterday. I asked.\"",
    complete: "Joss gets the fridge going at ten at night. It shudders, and it hums, and everyone in the kitchen stops talking to listen to it. Mrs. Oyelaran sits down in front of it on a chair, to keep an eye on it. She's asleep in about a minute. It's the first whole night she's had since June. Nobody wants to be the one to move her, so they put a coat over her and turn down the lamp.",
    objectives: [{ type: "collect", template: "copper_coil", count: 1, label: "Bring a copper coil" }],
    during: until("ct_turbine", "commons", "council", "There's a cold room on every other street now. Mrs. Oyelaran uses the fridge for food, and says it's quite handy."),
    rewards: { xp: 80, scrap: 3, items: ["canned_soup", "medicinal_herbs"], standing: { commons: 8, council: -1 }, aid: { track: "turbine_lights", points: POINTS }, deed: "got Mrs. Oyelaran's fridge working" },
    endings: { motor: {
      complete: "\"That'll drive the second lathe,\" says Krol. She weighs the coil in her hand, and then she asks you who wanted it. You tell her. She goes on standing there. \"With two lathes I can wind my own coils,\" she says. \"By spring. A hundred of them.\" She fits it, and it runs. Afterwards she walks over to Mrs. Oyelaran's with a stack of towels, and she does the two o'clock and the four o'clock.",
      rewards: { xp: 80, scrap: 15, items: ["socket_set"], standing: { council: 9, commons: -5 }, aid: { track: "turbine_tools", points: POINTS }, deed: "" },
    } },
  },
};

const who = (p: Person, ...others: Parameters<typeof instead>[]): CharacterDef => cast(p, others.map((x) => instead(...x)));

const CAST: CharacterDef[] = [
  who({
    id: "del_varela", name: "Marisol Varela", templates: ["del_varela"],
    voice: "Warm, practical, a little shy of being thanked. Talks about pipes as if they were neighbours. Plain sentences.",
    backstory: {
      summary: "A plumber laying free water pipe down from Mount Tabor for the Commons.",
      past: ["Had a van, two apprentices and a jingle on local radio.", "Dug the first Commons well, which went bad, and buried two people who drank from it."],
      wants: ["free water on every street", "somebody reliable to test it"], fears: ["making people ill again"],
      secrets: [{ text: "\"The first well we dug was too close to a latrine. That was me. I picked the spot. Two people died, and everyone told me it was nobody's fault, because that's how we talk. I'd have liked somebody to shout at me.\"", trust: 3 }],
      ties: [{ who: "Sergeant Pell", how: "respects his work and argues with his table" }],
    },
    hello: ["\"Hi. Watch your feet, that bit isn't a puddle, it's a hole.\"", "Varela looks up from a joint. \"Hello. You're not here to tell me it's leaking, are you? I know it's leaking.\""],
    warm: "\"There you are. Come and see how far it's got.\"", cold: "\"I've got a lot to do,\" says Varela, and carries on doing it.",
    pastAsk: "Were you always a plumber?", past: "\"Twenty-two years. My dad was one too. He used to say nobody thinks about you until it's coming through the ceiling.\" They wipe their hands. \"People think about me a lot now. I'm still getting used to it.\"",
    secretAsk: "Is this the first time you've done this?", secretTrust: 3,
    chat: [["Why shouldn't people sign for it?", "\"Because some of them can't. There's people hiding from that list, and there's people who can't write, and people who've just had enough of being asked. They still get thirsty.\" Varela shrugs. \"I'm not against lists. I've got a list. It's a list of leaks.\""],
      ["What if the water isn't clean?", "\"Then you boil it, and I keep telling people to boil it, and somebody doesn't.\" They take a moment. \"That's Pell's argument. It's a good one. I haven't got an answer yet. I'm hoping to get the pipe finished before I need one.\""]],
    quests: [["del_bad_joint", lines("What do you need for the pipe?", "\"More pipe, mainly,\" says Varela.", "\"Any luck? You can cut it out, I don't mind a ragged end.\"", "Varela sees what you're carrying, and puts the wrench down.", "Three lengths. Here you go.")]],
    topics: [{ keywords: ["pell", "sergeant"], says: ["\"He sent me his spare chlorine and asked me not to mention it. So I'm not mentioning it.\""] }],
  }, ["del_three_taps", "neighbours", "Pell had me test the water in Laurelhurst. You should see this.", "You hand Varela the two little bottles."]),
  who({
    id: "del_pell", name: "Sergeant Pell", templates: ["del_pell"],
    voice: "Precise, mild, apologetic about being right. Counts things. Gets quietly fierce about germs and nothing else.",
    backstory: {
      summary: "A water engineer who wants Mount Tabor's reservoirs filtered, tested and run by the Continuity.",
      past: ["Ran a county treatment plant.", "Kept it going for nine days on his own, until the chlorine ran out. Saw what happened on day twelve."],
      wants: ["clean water for the whole city", "to stop writing names in the book"], fears: ["cholera", "what the base does with a good list"],
      secrets: [{ text: "\"The base asked for the household lists. Who's sharing, who's got somebody staying. I've told them there was a flood in the office. There wasn't. I tipped a bucket over them.\" He looks rather proud and rather ill. \"I can't have a flood every month.\"", trust: 3 }],
      ties: [{ who: "Marisol Varela", how: "thinks they're the best plumber he's ever met" }],
    },
    hello: ["\"Good morning. Have you had anything to drink today? Where from?\"", "Pell finishes writing down a number before he looks at you. \"Sorry. Hello. If I stop halfway I have to start again.\""],
    warm: "\"Hello! Nobody's been sick since Tuesday. I wanted to tell somebody.\"", cold: "\"The queue starts at the gate,\" says Pell, politely.",
    pastAsk: "How did you end up in uniform?", past: "\"They came to the plant with a truck of chlorine and asked who could use it. I'd been on my own for a while by then. I'd have put on a clown suit.\"",
    secretAsk: "What do they do with the names?", secretTrust: 3,
    chat: [["Why does it have to be a card?", "\"Somebody has to be able to turn a tap off when it goes bad, and find everyone who's drunk from it. If I don't know who you are, I can't come and warn you.\" He pauses. \"That's my reason. I can't promise you it's everybody's.\""],
      ["Would you work with Varela?", "\"Tomorrow. I asked. Neither of us could say yes. They'd have to ask two hundred people, and I'd have to ask one.\""]],
    quests: [["del_three_taps", lines("Is the water down there safe?", "\"I don't know, and that's what keeps me up,\" says Pell.", "\"Two samples, and then we'll know. I'd rather know.\"", "Pell has the dropper out before you've got the bottles out of your pocket.", "I've got your two samples.")]],
    topics: [{ keywords: ["varela", "marisol", "commons"], says: ["\"If they'd let me put one tablet in every barrel I'd go home. I would. I'd leave them the keys.\""] }],
  }, ["del_bad_joint", "works", "I've got some good pipe here. Could you use it?", "Pell looks at the pipe the way other people look at cake."]),
  who({
    id: "del_duda", name: "Marek Duda", templates: ["del_duda"],
    voice: "Gentle, fussy, dry. In love with trains and slightly ashamed of it. Gives exact times for everything.",
    backstory: {
      summary: "Yardmaster at Union Station, trying to get freight moving for the Workers' Council.",
      past: ["Cleaner, porter, dispatcher, over thirty-eight years.", "Stayed on after the last train, because nobody had told him his shift was over."],
      wants: ["one train a day, on time", "the people in the carriages left in peace"], fears: ["the Council deciding the carriages are needed"],
      secrets: [{ text: "\"There was a last train. Everybody asks. It left at 6:42 with three hundred people standing, and I waved it off, and I held the doors shut on about as many again.\" He looks at his watch. \"I've never found out where it got to. That's why I want to walk the line. Don't tell the Council, it isn't freight.\"", trust: 3 }],
      ties: [{ who: "Tally Boone", how: "lets her children blow the whistle" }],
    },
    hello: ["\"Good afternoon. You're on platform two, if you were wondering. People usually are.\"", "Duda checks his watch, and then you. \"Hello. Nothing's due. I just like to look.\""],
    warm: "\"You've come on a good day. I moved a boxcar eleven feet.\"", cold: "\"The waiting room's through there,\" says Duda.",
    pastAsk: "How long have you been here?", past: "\"Thirty-eight years. I've been the only employee for some of that. I gave myself a raise.\" He nods at the clock tower. \"I can fix the clocks. I've been putting it off. If I fix them, then everything's late.\"",
    secretAsk: "What was the last train?", secretTrust: 3,
    chat: [["What about the people living in the carriages?", "\"They stay. I've said so at the meeting, and I've had it minuted twice. I can get by with two tracks. If anybody tells you a railway needs all its tracks, they've never been short of anything.\""],
      ["Can't you just work round the gang?", "\"There's one bridge that'll take the weight, and it's that one.\" He sighs. \"I offered Boone a job. She said was I offering fourteen. I said I'd have to raise it. I did raise it. It was a long meeting.\""]],
    quests: [["del_walk_the_line", lines("Could a train really run again?", "\"Ask me something easier,\" says Duda, but he's already got the notebook out.", "\"You're counting gaps. I'd bring a pencil.\"", "Duda has a clean page ready, with a line ruled across it.", "I've walked it. Get your pencil.")]],
    topics: [{ keywords: ["boone", "tally", "gang"], says: ["\"She stopped them burning the end carriage for firewood. She'd never tell you. The people in it told me.\""] }],
  }, ["del_fourteen_plates", "carriages", "Boone's children need feeding. I thought you might do it without them having to join.", "You put the cans down on the bench beside the switch."]),
  who({
    id: "del_boone", name: "Tally Boone", templates: ["del_boone"],
    voice: "Easy, tired, funny without trying. Honest about what the gang is. Interrupts herself to speak to children.",
    backstory: {
      summary: "Runs the Rust Gang's kitchen and its youngest members, and wants Union Station for them.",
      past: ["Ran a daycare.", "Walked into the gang's camp with six children who weren't hers, after two settlements said they'd take only her."],
      wants: ["the kids kept off the road", "a roof that Rook can't take away"], fears: ["the spring, when the oldest turns twelve"],
      secrets: [{ text: "\"I've been putting food by. Under the floor, in the end carriage. If I had enough for a week, and somewhere that'd take fifteen of us, I'd be gone in the night. I've been saying 'if' for two years.\" She shifts the toddler to her other hip. \"You could sell me for that, you know. I'd rather you didn't.\"", trust: 4 }],
      ties: [{ who: "Kingpin Rook", how: "he needs her, and it makes him cross" }, { who: "Marek Duda", how: "likes him, robs him" }],
    },
    hello: ["\"Hi. If you're here to pay, it's on the car door. If you're not, sit down, you look worn out.\"", "Boone hands you a cup without asking. \"Hold that. Not you, sweetheart. Them. Hello.\""],
    warm: "\"Oh good, it's you. Tell this lot what a giraffe is. They think I'm lying.\"", cold: "\"I've got my hands full,\" says Boone, and she has.",
    pastAsk: "How does somebody like you end up here?", past: "\"I had six kids whose parents never came to pick them up. I knocked on doors for nine days. Everybody had room for one more, if it was me.\" She wipes the toddler's nose with her sleeve. \"Rook said, how many plates? That's all he said. I know what he is. He said how many plates.\"",
    secretAsk: "Would you ever leave?", secretTrust: 4,
    chat: [["You rob people.", "\"Yes. I'd like to say we're careful about who. We're not, much.\" She doesn't look away. \"I count what comes in and I don't ask where it was yesterday. I'm not proud of it. I'm full, though, and so are they.\""],
      ["Wouldn't the Council feed them?", "\"By the hour worked. I asked how many hours a four-year-old does.\" She smiles a little. \"Duda went red. They're not bad people. They'd sort it out in the end. I just haven't got an end, I've got supper.\""]],
    quests: [["del_fourteen_plates", lines("How are the children doing?", "\"Hungry,\" says Boone. \"They're always hungry, but this is the other kind.\"", "\"Five cans. I've told them it's a surprise. I've told them that about four times.\"", "Several small faces have come up over the back of the sofa.", "Five cans. No speech.")]],
    topics: [{ keywords: ["rook", "kingpin", "boss"], says: ["\"He's good to you while you're useful. I try to be very useful.\""] }],
  }, ["del_walk_the_line", "toll", "I've walked the railway. I can tell you where they'd have to stop.", "Boone sends the children off to look for the cat."]),
  who({
    id: "del_pelletier", name: "Dr. Anouk Pelletier", templates: ["del_pelletier"],
    voice: "Brisk, kind, direct. Slightly formal English. Makes small dry remarks when she's most tired.",
    backstory: {
      summary: "A Canadian navy doctor opening a public ward at the hospital on Marquam Hill.",
      past: ["Ran an emergency department in Halifax.", "Spent the first winter turning boats round at the border, on orders."],
      wants: ["walls, beds and a door that shuts", "to train people who'll still be here when she isn't"], fears: ["the ship being called home"],
      secrets: [{ text: "\"We've had an order to go home. It came five weeks ago. The commander and I read it together, and we agreed that the reception was very poor that night.\" She folds a towel. \"One day it will be better reception. I need the nurses trained before then.\"", trust: 4 }],
      ties: [{ who: "Captain Roark", how: "read their papers years ago, and admired them" }],
    },
    hello: ["\"Hello. Are you ill, or are you useful? Either is fine.\"", "\"Come in, wash your hands. Now, hello.\""],
    warm: "\"Ah, good. You look better than you did. Sit, tell me, I have four minutes.\"", cold: "\"If it's an emergency, I'll see you,\" says Pelletier. \"If it isn't, there are nine people first.\"",
    pastAsk: "What brought you here?", past: "\"A ship. I was told three months.\" She rinses a basin. \"The first winter we were at the border, sending people back. I'm a doctor, and I stood on a dock with a clipboard. So when they said go south and treat them, I was packed before he'd finished.\"",
    secretAsk: "How long can you stay?", secretTrust: 4,
    chat: [["Couldn't you share the building?", "\"I'd share it this afternoon. Roark needs clean air and silence. I have forty people coughing.\" She holds up her hands. \"It's not politics. It's the ventilation. I wish it was politics.\""],
      ["Isn't the vaccine more important?", "\"Yes, perhaps. Next year.\" She's rolling a bandage and she doesn't stop. \"There's a woman downstairs whose appendix is this year. I'm no good at next year. That's Roark's gift. Mine is whoever's in front of me.\""]],
    quests: [["del_clean_linen", lines("What are you short of?", "\"Do you want it alphabetically?\" says Pelletier.", "\"Four bandages. I'm down to one sleeve.\"", "Pelletier dries her hands and holds them out.", "Four bandages, as clean as I could get them.")]],
    topics: [{ keywords: ["roark", "ellis", "vaccine"], says: ["\"I take them soup. They eat it standing up, and tell me about temperature. I think it's the only conversation they have.\""] }],
  }, ["del_glass", "drips", "Roark wanted these jars. I thought you might need them more.", "Pelletier takes one, turns it upside down and smiles."]),
  who({
    id: "del_roark", name: "Captain Ellis Roark", templates: ["del_roark"],
    voice: "Quiet, exact, courteous. Speaks in numbers when they're upset. Notices beauty in small technical things.",
    backstory: {
      summary: "A Continuity medical officer trying to make measles vaccine at Marquam Hill.",
      past: ["Was a children's doctor.", "Vaccinated a school in the first autumn with the last of the stock, and had to choose which classes."],
      wants: ["two hundred good doses a month"], fears: ["the generator stopping at night", "having been wrong about which classes"],
      secrets: [{ text: "\"I had enough for four classes. There were seven. I did it by the alphabet, by teacher's name, so that it wouldn't be me choosing.\" They open the notebook at the photograph. \"This is Ms. Zimmerman's.\"", trust: 4 }],
      ties: [{ who: "Dr. Pelletier", how: "listens for her on the stairs, and pretends not to" }],
    },
    hello: ["\"One moment.\" Roark reads a thermometer, writes it down, and only then breathes out. \"Good. Hello.\"", "\"Would you mind standing on the mat? It's the dust. It isn't you.\""],
    warm: "\"Hello. Look at this. No, don't touch it. It's perfectly clear. Isn't that lovely?\"", cold: "\"I can't have visitors up here,\" says Roark. \"I'm sorry.\"",
    pastAsk: "Did you always work in a lab?", past: "\"I was a paediatrician. I had a jar of stickers.\" They nearly smile. \"I still have the stickers, actually. I put one on each batch that works. There are four.\"",
    secretAsk: "Who are the children in the photograph?", secretTrust: 4,
    chat: [["There are sick people downstairs.", "\"Eleven, at the moment. I count them from the window.\" Roark straightens a row of jars. \"If I go down, I'll be useful to eleven people, and I won't come back up. I know myself. So I don't go down.\""],
      ["Would everybody get the vaccine?", "\"It's an odd thing about measles. If enough people have it, it protects the ones who don't. So I can give it to the children on the list, and still be helping the ones who aren't.\" They look at you. \"I've never pointed that out to the base.\""]],
    quests: [["del_glass", lines("Is there something you're missing?", "\"Glass,\" says Roark, straight away. \"It's embarrassing.\"", "\"Three jars, with lids. I've drunk everything out of the ones I had.\"", "Roark tilts their head at the clink from your pack.", "Three jars. They all seal.")]],
    topics: [{ keywords: ["pelletier", "canadians", "ward"], says: ["\"She's a much better doctor than I am. I'd be obliged if you didn't say so in front of the soldiers.\""] }],
  }, ["del_clean_linen", "filters", "I've got clean gauze here, if it's any good to you.", "Roark takes one between two fingers and looks at the weave."]),
  who({
    id: "del_amsel", name: "Leah Amsel", templates: ["del_amsel"],
    voice: "Level, thoughtful, a teacher's patience. Argues against herself out loud. Uncomfortable with some of her own side and says so.",
    backstory: {
      summary: "Keeps watch on the Bridge of the Gods for the Redoubt.",
      past: ["Taught civics in Stevenson.", "Moved up to the Redoubt with her father, who'd been right about everything and wouldn't let it go.", "Buried four people after the raid in March."],
      wants: ["to know who's coming", "the Redoubt to be better than some of its members"], fears: ["getting used to turning people round"],
      secrets: [{ text: "\"In March I saw the lanterns coming across. I thought, it's probably just a family. I didn't ring. I counted to sixty, in case I was being unkind.\" She lays a hand on the bell. \"So now I ring it for everybody.\"", trust: 3 }],
      ties: [{ who: "Fern Castillo", how: "likes her a great deal, and it doesn't help" }, { who: "Marshal Tate", how: "trusts them. Watches who's standing behind them" }],
    },
    hello: ["\"Hello. Would you mind telling me your name? You can say no. I'll just remember your hat.\"", "Amsel takes her hand off the bell. \"All right. Come on up. What's the road like?\""],
    warm: "\"I didn't ring for you,\" says Amsel. \"I hope you noticed.\"", cold: "\"That's close enough,\" says Amsel. She sounds sorry about it.",
    pastAsk: "You were a teacher?", past: "\"Civics. Checks and balances. I had a poster.\" She looks along the bridge. \"I used to ask the class, who decides who's allowed in? I thought it was a discussion question.\"",
    secretAsk: "What happened in March?", secretTrust: 3,
    chat: [["Do you agree with everything the Redoubt says?", "\"No. There's a table at supper I don't sit at.\" She pushes her glasses up. \"I stay because they listen to me about one time in three, and if I left it would be none. I've heard how that sounds.\""],
      ["Would you really shoot somebody?", "\"I have done.\" She lets you have some time with that. \"I'd rather ring a bell. That's what I'm trying to set up here, you see. Somewhere you ring a bell first.\""]],
    quests: [["del_ring_twice", lines("Expecting trouble?", "\"I'm always expecting it,\" says Amsel. \"This time I've got a reason.\"", "\"Two of them. Take your time, and take somebody with you if you can.\"", "Amsel looks you over for holes before she looks at your face.", "That's two raiders who won't be crossing.")]],
    topics: [{ keywords: ["castillo", "fern", "commons"], says: ["\"She thinks I'm frightened. She's right. I just think it's a reasonable thing to be.\""] }],
  }, ["del_tell_them", "names", "There are people coming over from Stevenson and Dodson. I can tell you who.", "Amsel opens the book, and then waits, as if she was giving you time to change your mind."]),
  who({
    id: "del_castillo", name: "Fern Castillo", templates: ["del_castillo"],
    voice: "Quick, warm, stubborn. Breaks off to deal with her children. Doesn't pretend the other side has no point.",
    backstory: {
      summary: "Wants the Bridge of the Gods open to everybody, on behalf of the Commons.",
      past: ["Framed houses in Bend.", "Walked here with two daughters, and paid for the crossing with a coat."],
      wants: ["no more tolls", "a school for the girls, eventually"], fears: ["being wrong about somebody she's let across"],
      secrets: [{ text: "\"It wasn't my coat. It was my eldest's. Mine wasn't worth enough. She told me she wasn't cold.\" Castillo looks round to see if the girls can hear. \"She was nine, and she lied to make me feel better, and she coughed until March.\"", trust: 3 }],
      ties: [{ who: "Leah Amsel", how: "her girls are learning to spell from Amsel's logbook" }],
    },
    hello: ["\"Hi! Which way are you going? Either's fine. I'm only being nosy.\"", "\"Seven eights,\" says Castillo over her shoulder, and then, to you, \"Hello. Sorry. It's a school day.\""],
    warm: "\"Hey! Come and see, we've got railings. Some railings.\"", cold: "\"You can cross,\" says Castillo. \"Anyone can cross. That's sort of the point.\"",
    pastAsk: "Where did you come from?", past: "\"Bend. I built houses there. I'd just finished ours.\" She takes a nail out of her mouth. \"I had it for eleven days. The girls had picked the paint. I don't really miss the house. I miss the paint.\"",
    secretAsk: "They took your coat?", secretTrust: 3,
    chat: [["What about the raiders?", "\"They come over as well. I'm not going to tell you they don't.\" She hammers a nail flat. \"But there's forty of us here at night now, and there used to be two men and a rope. I think people are what makes it safe. I hope so. I've got my kids here.\""],
      ["Could you and Amsel work together?", "\"We do, sort of. She rings the bell and I go and see who it is.\" She laughs. \"If her lot would let her put the book away, I'd give her half the bridge. I'd give her the good half.\""]],
    quests: [["del_tell_them", lines("Do people know they can cross?", "\"That's the thing,\" says Castillo. \"No.\"", "\"Stevenson and Dodson. Just say it's open, and say somebody'll meet them.\"", "Castillo's looking past you to see if you've brought anybody back with you.", "I've told them. Some of them are on their way.")]],
    topics: [{ keywords: ["amsel", "leah", "redoubt"], says: ["\"She found my youngest asleep in the guard post last week, and she'd put her own coat over her. So don't let anybody tell you what she is.\""] }],
  }, ["del_ring_twice", "open", "The road's clear of raiders. You can tell people it's safe.", "Castillo puts the hammer down and makes you say it again."]),
  who({
    id: "del_cruz", name: "Sergeant Nayeli Cruz", templates: ["del_cruz"],
    voice: "Dry, energetic, tender in a roundabout way. Talks about rooms when she means people. Fluent, lightly formal English.",
    backstory: {
      summary: "Turning the Starlite Motel into a rest house for the relief column's passengers.",
      past: ["Grew up in her parents' hotel in Puebla, and joined the army to get away from the laundry."],
      wants: ["a real bed for everyone in the trucks", "to be told off by her mother for the corners"], fears: ["leaving somebody behind", "the captain setting a date"],
      secrets: [{ text: "\"There's fuel for one journey, and we've already used some of it to heat the rooms. I signed it out as truck maintenance.\" She wrings out the cloth. \"The captain countersigned it. They'd read it. They're not stupid. We've decided not to discuss it.\"", trust: 3 }],
      ties: [{ who: "Captain Reyes", how: "argues with them about dates" }, { who: "Corporal Hatch", how: "borrowed his ladder. Kept it" }],
    },
    hello: ["\"Welcome to the Starlite. We have no television and one towel.\"", "Cruz puts down the bucket. \"Hello. Do you need a room, or do you want a job? The job includes a room.\""],
    warm: "\"I have saved you a good one. The window opens and everything.\"", cold: "\"We're quite full,\" says Cruz.",
    pastAsk: "You've done this before, haven't you?", past: "\"My parents had a hotel. Fourteen rooms. I ran away from it to join the army.\" She looks at the mop. \"My mother would laugh until she had to sit down. I hope so. I hope she's somewhere she can sit down.\"",
    secretAsk: "How are you keeping the rooms warm?", secretTrust: 3,
    chat: [["When are you going home?", "\"When the last one's rested enough to travel. And then another one comes up the road.\" She squeezes out the cloth. \"The captain is right, we have to go. I agree with them every evening. In the mornings I clean another room.\""],
      ["Why not let Hatch keep his register?", "\"I would, if it was his. He'd use it to find people's sons. But it goes to the base on Fridays.\" She shakes her head. \"Some of our people are here without papers. They've been on lists before. They know what the second list is for.\""]],
    quests: [["del_warm_beds", lines("Can I help with the rooms?", "\"You can carry, you can scrub, or you can find me something I can't buy,\" says Cruz.", "\"Two blankets. He has asked if there will be a mint on the pillow. I'm looking into it.\"", "Cruz feels the wool between her finger and thumb, and nods.", "Two wool blankets, for room nine.")]],
    topics: [{ keywords: ["hatch", "corporal"], says: ["\"He's a nice boy with a terrible job. I was a nice girl with one, so I recognise it.\""] }],
  }, ["del_last_page", "trucks", "I've been looking for this boy. Has he come through here?", "You show Cruz the photograph Hatch gave you."]),
  who({
    id: "del_hatch", name: "Corporal Dean Hatch", templates: ["del_hatch"],
    voice: "Earnest, polite, a bit lonely. Speaks carefully so as not to get people's hopes up. Admits when he doesn't know.",
    backstory: {
      summary: "Runs the Continuity's checkpoint at the Starlite, mostly to look for missing people.",
      past: ["Enlisted at twenty because the recruiter said they kept lists of survivors.", "Has found nineteen people, eleven of them alive."],
      wants: ["to find his sister Carrie", "a register that's only a register"], fears: ["the other list"],
      secrets: [{ text: "\"They send me names to stop. I looked one up. She'd run a school without a permit. She'd signed in the night before. Room six.\" He squares off the photographs. \"I told them the page had got wet. Then I went and knocked, and said she might want to leave early.\"", trust: 3 }],
      ties: [{ who: "his sister, Carrie", how: "missing for four years. She had a dog called Biscuits" }, { who: "Sergeant Cruz", how: "would like to ask her how she does it" }],
    },
    hello: ["\"Hi. Would you mind signing in? You can put anything. Most people put something.\"", "Hatch stands up behind the desk. \"Evening. Have you come far? See anybody?\""],
    warm: "\"You're back! I've got you down from last time. That's good, that's how it's meant to work.\"", cold: "\"Sign here, please,\" says Hatch, and turns the book round.",
    pastAsk: "Who are you looking for?", past: "\"My sister. Carrie. She drove out this way to pick me up from college.\" He taps the top photograph. \"I'd got a lift with somebody else. I left her a message. I don't know if she got it. That's really the whole story.\"",
    secretAsk: "Do they ever ask you for names?", secretTrust: 3,
    chat: [["People don't like being written down.", "\"I know. I wouldn't either, with some of what I've heard.\" He straightens the pen. \"But there was a man in a ditch in April, for six days, a mile from here. Nobody knew to look. I think about it from his end.\""],
      ["Why not just help Cruz?", "\"I do, a bit. I carry the water up.\" He goes pink. \"I couldn't do it properly. I'd be a deserter. And then who'd have the register? Somebody would. It wouldn't be somebody who tips tea on it.\""]],
    quests: [["del_last_page", lines("Who's in the photographs?", "\"Everybody somebody's asked me about,\" says Hatch. \"There's one I think you could help with.\"", "\"The rest stop and the wreck. Take the picture with you.\"", "Hatch stands up when he sees your face, trying to work out which way it's gone.", "He's alive. He left his name, and an arrow.")]],
    topics: [{ keywords: ["carrie", "sister"], says: ["\"She'd be twenty-nine. She laughs at everything. If you ever hear somebody laughing where they shouldn't be, would you ask?\""] }],
  }, ["del_warm_beds", "desk", "I've got two blankets, if they'd be any use to you.", "Hatch looks over your shoulder at the lit window of room nine."]),
  who({
    id: "del_krol", name: "Bettina Krol", templates: ["del_krol"],
    voice: "Blunt, slow, fond. Hates waste and hurry. Explains by handing you something heavy.",
    backstory: {
      summary: "A machinist who wants OMSI's turbine to run the Workers' Council's tools.",
      past: ["Made ship parts for thirty years.", "Kept a lathe hidden under a tarp in a flooded shop for two winters, and greased it every Sunday."],
      wants: ["tools that make tools", "somebody young to leave them to"], fears: ["dying with it all still in her hands"],
      secrets: [{ text: "\"My eyes are going. I cut by the sound now, mostly. I've got two years, maybe, that I can teach somebody.\" She pulls the glasses down. \"So when I say two winters, I'm not being stubborn. Well. I'm not only being stubborn.\"", trust: 3 }],
      ties: [{ who: "Joss Adeyemi", how: "has known him since he was a bump" }],
    },
    hello: ["\"Tie your sleeves back,\" says Krol. \"Now. Hello.\"", "Krol puts something oily into your hand. \"Hold that. Feel that? That's four thousandths out. What do you want?\""],
    warm: "\"Come here, I want to show you a surface.\"", cold: "\"You're in my light,\" says Krol.",
    pastAsk: "How did you lose the finger?", past: "\"Talking. I was nineteen, and I was telling a joke.\" She holds it up. \"It was a good joke, too. I've never finished it for anyone since. It seems like bad luck.\"",
    secretAsk: "Why does it have to be now?", secretTrust: 3,
    chat: [["People need light now, don't they?", "\"Yes. And in five years, when the bulbs have gone, they'll need somebody who can make a bulb.\" She wipes down the bed of the lathe. \"I went to those funerals. All nine. Don't think I can't count.\""],
      ["Can't the turbine do both?", "\"Half the power is no use to a lathe. It just stops. Joss's fridges are the same. We've done the sums together, twice, with him being very careful not to look at me.\""]],
    quests: [["del_first_gear", lines("What would you make first?", "\"A gear,\" says Krol. \"You can't make anything until you can make a gear.\"", "\"Two plates. Knock on it. If it rings, bring it.\"", "Krol raps the plate with her knuckles and listens to it.", "Two plates. They ring.")]],
    topics: [{ keywords: ["joss", "adeyemi"], says: ["\"I held him at his christening. He was sick on me. We've gone on from there.\""] }],
  }, ["del_cold_box", "motor", "I've got a copper coil. Is it any use for the lathe?", "Krol's hand comes out before she's finished turning round."]),
  who({
    id: "del_adeyemi", name: "Joss Adeyemi", templates: ["del_adeyemi"],
    voice: "Quick, funny, anxious. Lists people by name. Gets quieter as he gets angrier.",
    backstory: {
      summary: "Wants OMSI's turbine to run lights and cold rooms for the Commons' neighbours.",
      past: ["Was an electrician's apprentice under his uncle.", "Carried the insulin round by bicycle last August, until it was too warm to be worth carrying."],
      wants: ["one street light", "no more funerals in August"], fears: ["Bettina being right"],
      secrets: [{ text: "\"One of the nine was my mum.\" He starts winding up the flex. \"I don't bring it up in the meetings. It isn't an argument. Bettina knows. She looks at me sometimes when she's winning, and she stops, and I wish she wouldn't.\"", trust: 3 }],
      ties: [{ who: "Bettina Krol", how: "she taught him to file straight. He still can't" }],
    },
    hello: ["\"Hi. Do you know anything about compressors? No? Nor do I, really. Hi.\"", "Joss looks up from the list on his arm. \"Hello! Don't lean on that one. That one's sort of live.\""],
    warm: "\"Hey, come and stand here. If I'm right this'll light up. If I'm not, you'll want to be over there.\"", cold: "\"I'm in the middle of something,\" says Joss.",
    pastAsk: "Where did you learn this?", past: "\"My uncle Femi. He wired half of Water Avenue. He'd write a little joke inside every junction box, for whoever opened it next.\" He grins. \"I open one about once a week. They're awful. I leave them where they are.\"",
    secretAsk: "Who did you lose last August?", secretTrust: 3,
    chat: [["Isn't Krol right about the long run?", "\"Probably! She's always right about the long run. She's been right about it since I was six.\" He rubs his eyes. \"Mrs. Oyelaran's seventy-four. She hasn't got a long run. She's got tonight, and it's warm out.\""],
      ["Why don't you two just decide?", "\"Because whoever wins has to look at the other one at breakfast.\" He looks across at the lathe. \"She saves me the end of the loaf. We've been having this argument for a year and she still saves me the end of the loaf.\""]],
    quests: [["del_cold_box", lines("What are the fridges for?", "\"People, mostly,\" says Joss.", "\"One copper coil. It'll be in the back of something that used to hum.\"", "Joss has already got the screwdriver out.", "One copper coil, for Mrs. Oyelaran.")]],
    topics: [{ keywords: ["krol", "bettina"], says: ["\"She came to the funerals and she cut the names on the plates herself. Nine of them. So I can't even be properly angry with her.\""] }],
  }, ["del_first_gear", "brackets", "I've got two steel plates. Would they make lamp brackets?", "Joss holds one up over his head and squints at it."]),
];

export const DELEGATE_CHARACTERS: Record<string, CharacterDef> = Object.fromEntries(CAST.map((c) => [c.id, c]));

export const DELEGATE_HOMES: Record<string, Spawner[]> = Object.fromEntries((
  [["pdx_mt_tabor", "del_varela", "del_pell"], ["pdx_union_station", "del_duda", "del_boone"], ["pdx_ohsu", "del_pelletier", "del_roark"],
    ["gorge_bridge_of_gods", "del_amsel", "del_castillo"], ["i_motel", "del_cruz", "del_hatch"], ["pdx_omsi", "del_krol", "del_adeyemi"]] as const
).map(([room, ...ids]) => [room, ids.map((template) => ({ template, max: 1, respawnMinutes: 240 }))]));
