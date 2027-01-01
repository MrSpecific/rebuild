// The long hauls: loads that go right across the map, mostly between the Palouse and the coast.
// They take days and days, and they pay for it: engine/pay.ts says how much a road and a weight are worth.

import type { Template } from "../../engine/content";
import { fairPay, fairXp } from "../../engine/pay";
import { load, runs } from "./kit";

export const HAUL_TEMPLATES: Record<string, Template> = {
  run_seedwheat: load("a case of seed wheat", ["case", "seed wheat", "wheat"], 12, "A gray steel case with a rubber seal and a stenciled number. There's a tag wired to the handle: KEEP DRY. KEEP COOL. IF FOUND, PLEASE PLANT."),
  run_bell: load("a bronze bell", ["bell"], 34, "It comes up to your knee, and it's wrapped in a horse blanket with the clapper tied. Round the rim it says COME IN, in raised letters, a little crooked."),
  run_valve: load("a valve wheel", ["valve wheel", "wheel", "valve"], 14, "A steel wheel as wide as your shoulders, painted yellow once. LOWER GRANITE is stamped into one spoke."),
  run_ballots: load("a box of ballots", ["ballots", "ballot box", "box"], 8, "An apple box with a lid nailed on, and sealing wax on the nails. PALOUSE, it says on the side, and a date.", "reading"),
  run_wool: load("a bale of wool", ["bale", "wool"], 30, "Washed, combed and roped up tight. It smells of sheep however you carry it, and after an hour so do you."),
  run_lentils: load("a sack of lentils", ["sack", "lentils"], 36, "Thirty-six pounds of Palouse lentils in a double sack. Somebody's drawn a smiling face on it, in chalk."),
  run_discharges: load("a hymn book", ["hymn book", "book"], 1, "A hymn book with a cracked spine. It's a little too thick at the back.", "reading"),
};

const far = (hours: number, weight: number, risky = false) => ({ xp: fairXp(hours), usd: fairPay({ hours, weight, risky }) });

export const HAUL_RUNS = runs(
  {
    id: "run_seedwheat", title: "If Found, Please Plant", from: "wa_seed_keeper", cargo: "run_seedwheat", hours: 720, road: 129,
    to: "or_agronomist", toName: "the agronomist", at: "or_corvallis", where: "at the university in Corvallis", label: "Take the seed wheat to the agronomist at Corvallis",
    ask: "Is that case going anywhere?",
    offer: `"To Corvallis, if I can find anybody who'd walk that far," says the seed keeper. "We've got one vault and they've got one vault. If either of them burns, that's the end of whatever's in it. So we swap. It's the best part of three weeks, and I can't pretend it isn't. I've been putting money by for it since last harvest."`,
    what: `"Wheat. Forty-one kinds. Some of them, there's nobody else who has any. I looked after them for six years, and I'd like them to be somewhere that I'm not."`, hand: "This is seed wheat, from the vault at Pullman.",
    complete: `The agronomist reads the list of names out loud, all forty-one. At the ninth one they stop, and go and get a tin from the back of a shelf, and it's the same name on the tin. "I thought this was the last of it," they say. "I've been afraid to open it." They give you supper and a bed, and they're still reading the list when you go to sleep.`,
    inside: { text: "Forty-one cloth bags, each with a name in very small writing. All together it might make ten loaves.", items: { grain: 6 }, sealed: true },
    after: {
      "": { hours: 96, from: "the seed keeper, at Pullman", text: `"They wrote to say that it came. All forty-one. I read the letter to the students, and one of them asked who carried it, and I was ashamed that I hadn't put it in the register. It's in now. It's on the first page."` },
      kept: { hours: 96, from: "the seed keeper, at Pullman", text: `"It didn't arrive. If it was lost, then it was lost. If you ate it, I would like to know which one it was, because I'd like to know if it was any good."` },
    },
    pays: { ...far(129, 12), items: ["bean_stew", "pdx_seed_packet"], deed: "carried seed wheat from Pullman to Corvallis" },
  },
  {
    id: "run_bell", title: "A Bell for St. Brigid's", from: "who_floyd_trask", cargo: "run_bell", hours: 336, road: 48,
    to: "who_agnes_merrow", toName: "Agnes Merrow", at: "church", where: "at St. Brigid's, in Echo", label: "Take the bell to Agnes Merrow at St. Brigid's, in Echo",
    ask: "Who's that bell for?",
    offer: `"A church at Echo. She wrote to me. She sent a drawing, with measurements, and she'd done them twice." Floyd Trask knocks on it, and it hums. "It's thirty-four pounds. It's over the Blue Mountains. I've had three people say yes, and pick it up, and put it down again. I'm paying for the road, I know what it's like."`,
    what: `"It's a bell. What you see is what it is. There's a flaw in the crown, I'll tell you that now. It won't crack. I just like to say."`, hand: "I've got your bell.",
    complete: `Agnes Merrow unties the clapper herself. She looks at the letters round the rim. "I asked for 'Gloria'," she says. She reads it again. "No. He's quite right." It takes four people and a ladder. When it rings, somebody across the street comes out with soap on his face and stands there. That bell tower had been empty for nine years.`,
    wanted: ["rust_gang"],
    after: { "": { hours: 72, from: "Agnes Merrow, in Echo", text: `"I ring it at six, and at noon, and whenever somebody's lost in fog. People have begun setting their days by it. A man has complained. I was so pleased to have somebody complain about the bell that I gave him a cake."` } },
    pays: { ...far(48, 34), deed: "carried a bell over the Blue Mountains to Echo" },
  },
  {
    id: "run_valve", title: "The Yellow Wheel", from: "id_river_pilot", cargo: "run_valve", hours: 264, road: 43,
    to: "who_gil_ferreira", toName: "Gil Ferreira", at: "rb_watch", where: "on the viewing platform above Reedbank", label: "Take the valve wheel to Gil Ferreira, at McNary",
    ask: "What's the wheel off?",
    offer: `"Lower Granite. First lock down from here." The pilot rolls it along the dock and back. "There's a lockkeeper at McNary who hasn't got one that fits. They've been turning theirs with a pipe wrench. I want that lock working when I get there, so I'm sending mine on ahead. I know how that sounds. I've got a pipe wrench too."`,
    what: `"It's a wheel. It opens a valve, and that lets the water out, and then the boat goes down. You'd be surprised how much hangs on it."`, hand: "This is off the lock at Lower Granite. The pilot says it'll fit.",
    complete: `Gil Ferreira puts it on the shaft, and it slides home as though it had been made there. They turn it a quarter, and somewhere a long way under your feet something gives a groan. "That's the first time in four years that it hasn't fought me," says Gil. They turn it back again, and then forward, just to feel it.`,
    after: { "": { hours: 72, from: "the river pilot, at Lewiston", text: `"One lock down and seven to go! Only now I can't open the one right in front of me, and the crew wants to know whose idea that was. Tell Gil I'm coming. Tell Gil to keep it greased."` } },
    pays: { ...far(43, 14), items: ["cooked_fish"], deed: "got McNary's lock a wheel that fits" },
  },
  {
    id: "run_ballots", title: "Counted Twice", from: "who_corinne_bexley", cargo: "run_ballots", hours: 720, road: 122,
    to: "or_valley_speaker", toName: "the Speaker", at: "or_salem_capitol", where: "at the capitol in Salem", label: "Take the ballots to the Speaker, at the capitol in Salem",
    ask: "What's in the apple box?",
    offer: `"A vote," says Corinne Bexley. "Whether the Palouse goes in with the Valley. We'd send them wheat, and they'd send us salt and doctors, and we'd both have to ask before doing anything stupid. Every town's had its say. It only counts if it's opened at Salem, in front of people. It's a dreadfully long way. They've sent money for whoever brings it, and I've kept it in a boot."`,
    what: `"Eight hundred and twenty-one bits of paper. I don't know how it's gone. I do know how I voted, and I'm not telling you that either."`, hand: "This is the vote, from the Palouse.",
    complete: `They open it on the steps and count it out loud, and it takes until dark. Four hundred and twelve for, and four hundred and nine against. Somebody cheers, and then looks round and stops. "Three," says the Speaker. "I've won by less." They shake your hand for a long time. They ask you, quietly, whether you think that it will hold.`,
    inside: { text: "Seven bundles of paper, one for each town. Six of them are in every kind of handwriting there is. The seventh has sixty votes in it, all of them FOR, and they're all in the same neat hand.", sealed: true },
    others: {
      checked: {
        who: "who_norma_dietz", hand: "This is a vote. One of these bundles is all in the same handwriting, and you'd know.", opened: true,
        complete: `Norma Dietz goes through them under a glass. "One person," she says. "With a good pen, and a cold." She sits back. "That town had the fever, last month. I expect they couldn't get to the hall. I expect that somebody knew how they'd all have voted, and did it for them. They may have been right." She ties up the other six and writes the count on a card. Without the sixty, it's lost. She sends it on to Salem by somebody she trusts, and pays you for the distance you came.`,
        pays: { xp: 120, usd: 290, deed: "found sixty false votes in the Palouse ballot" },
      },
    },
    after: {
      "": { hours: 120, from: "Corinne Bexley, in Moscow", text: `"So we're in. A doctor has come, with a trunk. Half of Pomeroy isn't speaking to the other half. I keep hearing that there was something the matter with one of the bundles, and then whoever's telling me looks at the floor. You carried it. Was there?"` },
      checked: { hours: 120, from: "Corinne Bexley, in Moscow", text: `"Well, it's no. Six hundred people are very pleased with themselves. It was the schoolteacher at Garfield who wrote them all out, and she says she went round to every bedside and asked. I believe her. There's no doctor at Garfield. I thought that if anyone ought to know, it was you."` },
      kept: { hours: 120, from: "Corinne Bexley, in Moscow", text: `"It never got there. We're to do it all over again, and this time there are people saying that they won't bother."` },
    },
    pays: { ...far(122, 8), deed: "carried the Palouse's vote to Salem" },
  },
  {
    id: "run_wool", title: "Thirty Pounds of Sheep", from: "or_outfitter", cargo: "run_wool", every: 192, hours: 264, road: 39,
    to: "who_vic_amato", toName: "Vic Amato", at: "or_pendleton_underground", where: "at the bunks in the Pendleton Underground", label: "Take the wool to Vic Amato in the Pendleton Underground",
    ask: "Anything that wants taking over the mountains?",
    offer: `"Wool." The outfitter puts a boot on the bale. "Pendleton's got the looms and we've got the sheep, and there's a pass in between. Vic Amato trades it on for blankets, and the blankets go on the bunks. My mules are all up at the lakes. You don't eat as much as a mule. I'll pay you the same as one."`,
    what: `"Sheep, without the sheep. Keep it dry. If it gets wet you'll be carrying two of them."`, hand: "This is wool, from Enterprise.",
    complete: `Vic gets both arms round it, and his voice comes out from behind it somewhere. "That's twelve blankets! That's twelve people who don't have to share!" He pays you out of a tin marked WOOL, NOT FOR ANYTHING ELSE. Then he finds you something for the smell.`,
    inside: { text: "Wool. You can sell it, or you could sleep on it.", items: { wool_blanket: 1 } },
    pays: { ...far(39, 30), deed: "brought wool over the mountains to Pendleton" },
  },
  {
    id: "run_lentils", title: "A Long Way for Lentils", from: "who_corinne_bexley", cargo: "run_lentils", every: 336, hours: 600, road: 104,
    to: "pdx_steward", toName: "the Square's steward", at: "pdx_pioneer_square", where: "on Pioneer Courthouse Square", label: "Take the lentils to the steward of Pioneer Courthouse Square, in Portland",
    ask: "What's the longest line on the board?",
    offer: `"That one. It's been up since spring." Corinne Bexley points, with the chalk. PORTLAND. FOUR HUNDRED PEOPLE IN TENTS. WILL PAY THE ROAD. "We've more lentils than we can eat, dear, and they've more people than they can feed, and there are a hundred hours of walking in between. Somebody gave a sack. They've sent the money. What we haven't had is you."`,
    what: `"Lentils. They're very good. You'll be sick of the sight of them, and then you'll get there, and you'll see."`, hand: "These are lentils. They're from Idaho.",
    complete: `"From where?" says the steward. They make you say it again, and then they make you say it to the cook. It does four hundred people one good supper, and some of the sack is left over. A man comes and finds you afterward to tell you that he was born in Troy, Idaho, and that they tasted exactly the same as they always had.`,
    inside: { text: "Lentils. The face on the sack watches you do it.", items: { grain: 10 } }, wanted: ["rust_gang"],
    pays: { ...far(104, 36), deed: "carried lentils from Idaho to the tents in Portland" },
  },
  {
    id: "run_discharges", title: "Honorably Discharged", from: "commons_printer", cargo: "run_discharges", requires: ["run_cards"], hours: 600, road: 104, proven: 2,
    to: "or_outfitter", toName: "the outfitter", at: "or_enterprise", where: "in Enterprise, under the Wallowas", label: "Take the hymn book to the outfitter in Enterprise",
    ask: "Have you got anything going a really long way?",
    offer: `"Enterprise," says the printer. "It's so far east that I had to look it up. There are forty deserters living in a canyon past there, and they can't come down to trade, because anybody with a radio can ask for their papers. So these are papers. Forty honorable discharges. I've signed them as a general. I'd do it for nothing, but I wouldn't ask you to. We passed a hat round, and then we passed it round again."`,
    what: `"Forty people's lives, and some quite good hymns. If it's the Continuity who find it, eat the back half."`, hand: "I've brought you some hymns. They're from Portland.",
    complete: `The outfitter turns to the back and runs a thumb down the edge. "Huh," they say. "I've been packing beans down to those people for two years, and I never knew half the names." They saddle a mule that night. About a week later there are men with fresh haircuts on the sidewalk in Enterprise, standing and looking in the store windows as if they'd never seen a shovel.`,
    inside: { text: "Forty discharge papers, signed by a general with beautiful handwriting. There's a slip in with one of them, from somebody else. \"This man was at Umatilla when they fired on the line. I've put him in, because I was asked to. I wanted someone to know.\"", sealed: true },
    wanted: ["continuity"],
    others: {
      clerk: {
        who: "cont_clerk", hand: "These are discharge papers. They're forged, and there's forty of them.", opened: true,
        complete: `The clerk checks the numbers against a list, moving a ruler down it. It takes a long time. "These are all ours," they say. "I typed some of these people's orders. I know how this one takes his tea." They go to shut the door. "There'll be a party sent out. I'll put that it's a low priority. I'll put that twice." They count your money into an envelope without looking at you.`,
        pays: { xp: 60, usd: 300, standing: { continuity: 14, commons: -10 }, deed: "", misdeed: { text: "gave forty deserters' names to the Continuity", delta: -16 } },
      },
    },
    after: {
      "": { hours: 96, from: "the outfitter, in Enterprise", text: `"They come in on Saturdays now. They pay for things. There's one who stands outside the store, and won't go in until the others are done. Somebody told me what he did at Umatilla. Somebody else told me he's been digging our well. I've sold him a shovel. I don't know what you do with that."` },
      clerk: { hours: 120, from: "the clerk, at the Continuity", text: `"They brought in eleven. The canyon was empty otherwise. One of the eleven was the man from Umatilla. He said that he was glad somebody had come. The other ten hadn't done anything except leave. I'm writing to you because there isn't anyone here I can say that to."` },
    },
    pays: { ...far(104, 1, true), standing: { commons: 10, continuity: -6 }, deed: "" },
  },
);

/** Which of them you'd be searched for: paid at contraband rates. */
export const RISKY_HAULS = ["run_discharges"];
