// Two stories about who gets to decide. "The Count", in the Northwest: the Continuity sets out to
// write everybody down, and then to call them up. "The Column", in the Heartland: forty Mexican army
// trucks, a hungry road, and a depot full of fuel being kept for somebody who isn't coming.
//
// Rules for writing these are at the top of src/world/portland/storylines.ts. Two more here: every
// way it can go helps somebody and costs somebody, and helping on a track is taking a side (`sides`).

import type { PlotDef } from "../../engine/quests";
import type { SceneryAction } from "../../engine/types";

const DAY = 24;

type Work = Pick<SceneryAction, "verbs" | "label" | "text" | "room" | "repeatText">;
/** A turn of work anyone can do every few hours toward one side. */
export const work = (track: string, w: Work, energy = 10, xp = 6): SceneryAction => ({ ...w, energy, once: "player", every: 5, xp, aid: { track, points: 1 } });

const FOOD = { canned_food: 2, canned_soup: 2, canned_lentils: 2, canned_chickpeas: 2, grain: 3, potato: 1, corn: 1, fish: 1, ration_pack: 2 };
const PAPER = { paper: 2, marker: 2, book: 1, battery_cells: 2, ration_pack: 2 };

const press = {
  name: "the blank cards", keywords: ["blank cards", "blank", "stack", "guillotine"],
  desc: "Sheets of grey and cream, sixteen eagles to a sheet, and a guillotine to turn them into dinner. Somebody has to ink, somebody has to pull and somebody has to keep watch.",
  actions: [work("blank", {
    verbs: ["print", "ink", "pull", "cut", "work"], label: "Pull a run of cards",
    text: "Ink, lay, pull, lift. Sixteen people eat tomorrow. The printer looks at your eagle through the loupe and says, \"Bit smug,\" but pegs it up.",
    room: "{name} leans on the press, and sixteen eagles come up wet.",
    repeatText: "Your fingers are leaving their own signature on everything. The printer steers you to the soap.",
  })],
};

const picket = {
  name: "the picket line", keywords: ["picket line", "placards", "placard", "brazier"],
  desc: "A rota, a stack of placards and a brazier on a hand truck. NOT ONE HOUR, say the placards. The one underneath says NOT ONE HOUR (WITHOUT A CONTRACT), and it's been outvoted.",
  actions: [work("strike", {
    verbs: ["join", "walk", "picket", "stand", "carry"], label: "Take a turn on the picket",
    text: "Two hours up and down in front of the trucks with your arms linked. A soldier about nineteen years old stares over your head the whole time. At the end he says, without moving his mouth, \"My mom's in your line.\"",
    room: "{name} takes a placard and goes out to the line.",
    repeatText: "\"You've done your turn,\" says the rota, more or less. \"Sit. Eat. Somebody else's feet.\"",
  })],
};

const chairs = {
  name: "the long table", keywords: ["long table", "trestle", "minutes", "place cards", "coffee", "words"],
  desc: "A trestle in the sand between the tent and the water, on nobody's ground. Four sides, so nobody's at the head of it. The place cards have been moved so many times they've gone soft.",
  actions: [work("table", {
    verbs: ["sit", "carry", "row", "help", "fetch"], label: "Carry words up and down the table",
    text: "Quill says no. Voss's clerk says no. You walk from one to the other with a jug of coffee and say what each of them meant. By the fourth trip one no has got an 'unless' on the end.",
    room: "{name} goes round the long table with a jug of coffee and a message.",
    repeatText: "Everyone's gone for a walk along the beach, in different directions. It'll keep a few hours.",
  }, 8)],
};

const sacks = {
  name: "the relief sacks", keywords: ["relief sacks", "flour", "tailboard"],
  desc: "Flour, a scoop and a set of scales on a tailboard. A soldier calls the names, somebody has to fill the bags, and everybody in the queue is watching the needle.",
  actions: [work("order", {
    verbs: ["fill", "weigh", "scoop", "help", "hand"], label: "Weigh out flour for the queue",
    text: "Four pounds a head, for ten days' work. You tip the scoop back till the needle sits dead on, every time, and by the end people have stopped watching it. One of them thanks you. One of them can't look at you.",
    room: "{name} weighs out flour at the tailboard, name by name.",
    repeatText: "The scales have been put away. There's a line of flour on the ground, and somebody's sweeping it into a cup.",
  })],
};

export const NORTHWEST_PLOTS: Record<string, PlotDef> = {
  fac_the_count: {
    id: "fac_the_count", title: "The Count", start: "quiet", region: "pacific_northwest",
    sides: {
      count: { continuity: 1, commons: -1, council: -0.5, redoubt: -0.5 },
      blank: { commons: 1, continuity: -1 },
      strike: { council: 1, commons: 0.4, continuity: -1 },
      table: { canada: 1, council: 0.3, commons: 0.3, continuity: 0.3 },
      order: { continuity: 1, council: -1, commons: -1, redoubt: -0.3 },
    },
    stages: {
      quiet: { id: "quiet", text: "", next: [{ to: "tables", when: { type: "time", hours: 6 * DAY } }] },
      tables: {
        id: "tables",
        text: "The Continuity has put folding tables out at the crossroads. Give your name, take a card, and the card's a hot meal every day. People are queuing. People are also asking what the names are for.",
        measure: { track: "count", lines: ["Most of the forms are still in their boxes.", "The queue goes round the block by eight.", "They've sent out for more pencils."] },
        announce: "Green trucks have been through in the night. There are folding tables at the crossroads this morning, with a flag on each, and a smell of hot food.",
        signs: {
          pdx_guard_gate: "The queue starts here before it's light. Somebody has chalked a hopscotch along it.",
          pdx_pioneer_square: "A folding table stands on the bricks with a flag on it and a soldier behind it, being very polite.",
          pdx_commons_yard: "A slate by the arch says TAKE THE SOUP. TAKE THEIR SOUP TOO. KEEP YOUR NAME.",
          redoubt_gate: "A registration form has been nailed to the gate. There's a neat group of five holes in it.",
        },
        props: {
          pdx_guard_yard: [{
            name: "the pencil boxes", keywords: ["pencil boxes", "pencils", "boxes of forms", "forms"],
            desc: "Boxes of forms, boxes of pencils, and an empty chair. There are far more people than there are people to write them down.",
            actions: [work("count", {
              verbs: ["write", "help", "sit", "register", "fill"], label: "Sit down and take names",
              text: "Name, trade, next of kin. A man asks if he should put his wife, and then tells you why he's asking. You write her down. The registrar sees you do it, and doesn't say a word.",
              room: "{name} takes the empty chair and picks up a pencil.",
              repeatText: "Your hand's gone into a claw. The registrar takes the pencil out of it, gently.",
            }, 6)],
          }],
          pdx_commons_loft: [press],
        },
        asks: {
          cont_clerk: ["\"Nine hundred on Monday.\" The registrar can't quite hide it. \"There was a lady who said it was nice to be asked.\""],
          commons_cook: ["\"It's good soup they've got,\" says Biscuit. \"I went and tried it. That's what worries me.\""],
          council_chair: ["\"A list with trades on it,\" says Quill. \"Nobody asks what you can do unless they've got something they want done.\""],
          redoubt_marshal: ["\"They want our names. They're carved on the crosses. They can come and read those.\""],
          can_commander: ["\"It is a sort of census. We'd have done one.\" Osei turns a pencil over. \"I keep saying that to myself.\""],
        },
        talk: ["I signed. It was cold and there was stew. I'd have signed anything.", "My neighbour says it's how they find you. I said, I'd quite like to be found.", "They asked me my trade. I said poet. They put down 'general labour'."],
        takes: [
          { to: ["cont_clerk"], track: "count", thanks: "initials it, and puts it with the forms.", items: PAPER },
          { to: ["commons_printer"], track: "blank", thanks: "holds it to the light, and is nearly pleased.", items: { ...PAPER, spray_paint: 1 } },
        ],
        next: [
          { to: "papered", when: { type: "aid", track: "blank", need: 14 } },
          { to: "levy", when: { type: "aid", track: "count", need: 14 } },
          { to: "levy", when: { type: "time", hours: 8 * DAY } },
        ],
      },
      papered: {
        id: "papered",
        text: "There are nine hundred people on the Continuity's list, and four thousand cards. Everybody ate for a week. Then the soup ran out, for the ones with real cards too, and the tables have been folded up.",
        announce: "Somebody has been very generous with a printing press. The Continuity's tables are folding, and there's an eagle in every pocket in the city.",
        flags: { "economy:prices": 1.05 },
        credit: {
          track: "blank", from: "the Commons", xp: 80, deed: "helped print the cards that broke the count",
          line: "Somebody's framed one of your eagles. It's over the pots. There's a kid here who had nine dinners in one day, and was sick, and says to tell you it was worth it.", items: ["bean_stew"],
        },
        signs: {
          pdx_guard_yard: "The tables are stacked against the wall. Ration cards blow about the yard like leaves.",
          pdx_guard_hangar: "Supper's at four now instead of six, because it's smaller, and people are less likely to say so in daylight.",
          pdx_commons_kitchen: "Every table leg that was short has been levelled with a folded eagle.",
        },
        asks: {
          cont_clerk: ["\"There were eleven of me,\" says the registrar. \"I looked. Eleven of me, all with different birthdays.\""],
          cont_quartermaster: ["\"Three thousand meals in five days. You want to know what that was? That was February.\""],
          commons_printer: ["\"It was a joke that went well,\" says the printer. They haven't cleaned the press. \"The clinic went by card number, did you know that? I didn't know that.\""],
        },
        talk: ["I was Millard Fillmore on Tuesday. They gave him an extra roll.", "I had a real one. My daughter's needle was on it. They've stopped doing the needles.", "It was the best week. It was like Christmas, and like Christmas, there's now nothing in the house."],
        next: [{ to: "quiet", when: { type: "time", hours: 12 * DAY } }],
      },
      levy: {
        id: "levy",
        text: "The names were for work. One from every household, ten days in the month, to mend the runways and the road. There's flour for whoever goes, and a truck for whoever doesn't. The shipyard says nobody's going.",
        announce: "Lists have gone up under every flag in the city: one name from each household, ten days' labour. The trucks come at six.",
        flags: { "economy:prices": 1.1 },
        signs: {
          pdx_guard_gate: "The queue goes the other way now. People are coming in with bedrolls.",
          pdx_pioneer_square: "Typed names are pasted to a lamp post, a column to a street. A few have been scratched out with a key, by somebody short.",
          pdx_shipyard_hall: "Across the blackboard, over all the shifts, somebody has written NOT ONE HOUR.",
          pdx_kelley_landing: "Someone has carried a trestle table down onto the sand and gone away again to fetch chairs.",
          redoubt_gate: "Two families with bedrolls have come up from the river overnight. The gate hasn't opened. A stove's been handed over the top of it.",
        },
        props: { pdx_shipyard_hall: [picket], pdx_kelley_landing: [chairs], pdx_guard_gate: [sacks] },
        asks: {
          council_chair: ["\"Ten days. For flour we milled.\" Quill puts the gavel down, very softly. \"I'm not asking anyone to be brave. I'm asking them to be late for work.\""],
          can_commander: ["\"Everyone's told me they won't sit down with the others. They've each told me at some length. I think they'd like to be asked again.\""],
          cont_administrator: ["\"The runway's for the vaccine planes,\" says Voss. \"If there are planes. There won't be if there's no runway. I would rather be resented for a road than thanked for a queue.\""],
          cont_quartermaster: ["\"Four pounds a head. It's more than my own lot get. Weigh it straight, that's all I ask. If it's weighed straight they'll bear it.\""],
          commons_cook: ["\"There's thirty sleeping upstairs who aren't here,\" says Biscuit. \"If you see what I mean. I haven't.\""],
          redoubt_marshal: ["\"First they write you down. Then they come up the road for you. I had pamphlets about this.\" The marshal takes no pleasure in it at all."],
          can_surgeon: ["\"Blisters,\" says the surgeon. \"Forty pairs of hands that never held a shovel. And a lad of fifteen who'd said he was twenty, so that his mum wouldn't have to.\""],
        },
        talk: ["My husband went. He says it's all right. It's filling holes. He says it to the wall.", "They came for next door at six. They knocked. They wiped their feet. I don't know why that's worse.", "You can walk that road now without breaking an ankle. I'll say it quietly."],
        takes: [
          { to: ["council_chair", "council_storekeeper"], track: "strike", thanks: "has it entered under STRIKE FUND, with your initials.", items: FOOD },
          { to: ["can_commander", "can_surgeon"], track: "table", thanks: "says it will do for the table, and thanks you as if it were silver.", items: { pdx_coffee: 3, coffee_beans: 2, black_tea: 2, paper: 1, marker: 1, pdx_smoked_salmon: 3, book: 1 } },
          { to: ["cont_quartermaster"], track: "order", thanks: "weighs it, enters it, and puts it on the tailboard.", items: FOOD },
        ],
        next: [
          { to: "charter", when: { type: "aid", track: "table", need: 16 } },
          { to: "walkout", when: { type: "aid", track: "strike", need: 16 } },
          { to: "order", when: { type: "aid", track: "order", need: 16 } },
          { to: "order", when: { type: "time", hours: 9 * DAY } },
        ],
      },
      order: {
        id: "order",
        text: "The levy has gone through. The road's mended from the airport to the river, bread has one price, and there are soldiers at the crossings. It's quiet. You can hear how quiet it is. The shipyard is still collecting for a strike.",
        measure: { track: "strike", lines: ["The strike fund is a biscuit tin.", "People are leaving things at the shipyard gate after dark.", "The trucks went out half empty this morning."] },
        announce: "The road from the airport to the river is open, and swept. There's a soldier at every crossing, and bread is one price for everyone.",
        flags: { "spawn:raider": 0.5, "economy:prices": 0.85 },
        credit: {
          track: "order", from: "the Administrator", xp: 80, deed: "helped the Continuity bring in its levy",
          line: "'The Government of the United States records its thanks,' it begins, in very good type. Underneath in pen it says, 'It was weighed straight. People noticed. So did I. V.'", items: ["ration_pack", "military_rucksack"],
        },
        signs: {
          pdx_guard_gate: "Trucks go out at six and come back at six. You could set a watch by them, and people do.",
          pdx_airport: "One runway has been cleared from end to end, and its edges painted white. Nothing has landed on it.",
          pdx_pioneer_square: "The bricks have been swept. A soldier stands at each corner of the square, and conversations stop a little before they reach them.",
          pdx_commons_yard: "Two of the tables have gone back to being doors.",
        },
        props: { pdx_shipyard_hall: [picket] },
        asks: {
          cont_administrator: ["\"Not one robbery on that road in nine days. I had it checked.\" Voss straightens the blotter. \"Nobody sang on it either. I had that checked as well.\""],
          council_chair: ["\"It's a good road,\" says Quill. \"I'd have been proud of it, if anybody'd asked me.\""],
          commons_cook: ["\"Quieter in here. They've got jobs.\" Biscuit stirs a pot that doesn't need it. \"I hate that they're eating better.\""],
          pdx_steward: ["\"I slept through the night,\" says the steward. \"I'm not going to tell you I didn't.\""],
        },
        talk: ["Bread's the same price at both ends of town. I'd forgotten that was a thing that could happen.", "My brother's tenth day was Friday. He's not back. They say Monday.", "I like it. There, I said it. Don't tell my son I said it, he's on the roof with a slingshot."],
        takes: [{ to: ["council_chair", "council_storekeeper"], track: "strike", thanks: "has it entered under STRIKE FUND, with no name.", items: FOOD }],
        next: [
          { to: "walkout", when: { type: "aid", track: "strike", need: 20 } },
          { to: "quiet", when: { type: "time", hours: 15 * DAY } },
        ],
      },
      walkout: {
        id: "walkout",
        text: "At six in the morning the trucks came, and nobody got in. Not at the shipyard, not on the square, not on one street in the city. The levy's finished. So is the flour, and the road crew, and the soldiers at the crossings.",
        announce: "Six o'clock, and the trucks are standing at the crossroads with their engines running and nobody in them. All over the city, people have sat down.",
        flags: { "spawn:raider": 1.25, "economy:prices": 1.1 },
        credit: {
          track: "strike", from: "Dolores Quill", xp: 90, deed: "stood on the shipyard's picket line",
          line: "You're in the minutes. Item one, carried, nobody against. I've been in the movement fifty-one years, and I've never once seen item one carried with nobody against. I went and had a sit down.", items: ["canvas_coat", "oat_biscuits"],
        },
        signs: {
          pdx_shipyard_hall: "The blackboard's been wiped clean, and there's one word on it. It says THURSDAY? Even this is being argued over.",
          pdx_guard_gate: "The trucks are parked nose to tail. A soldier's sitting on the bumper of one with his helmet off, eating somebody else's sandwich.",
          pdx_guard_hangar: "A good many of the cots are stripped. The soldiers who are left are doing the washing up.",
          pdx_airport: "The white lines run halfway down the runway and stop, and there's a brush lying where they stop.",
        },
        asks: {
          council_chair: ["\"Now they've stopped being afraid of the Continuity, they'll want to know about the bread. By Thursday.\" Quill rubs their eyes. \"I liked it better when we were only right.\""],
          cont_administrator: ["\"Forty deserted. I signed them all as leave.\" Voss looks at the pen. \"They'll want something to come back to.\""],
          commons_cook: ["\"Best party I've ever been to,\" says Biscuit. \"There were soldiers. They did the dishes. I cried in the larder.\""],
        },
        talk: ["Nobody got in the trucks! Nobody! I've never been so proud of doing nothing.", "The road's bad again out past the slough. My cousin was held up on it. She says she still wouldn't get in the truck.", "What do we eat, though? I'm only asking."],
        next: [{ to: "quiet", when: { type: "time", hours: 14 * DAY } }],
      },
      charter: {
        id: "charter",
        text: "They signed it on the beach at Kelley Point: the Continuity, the shipyard, and a page of crosses, doodles and thumbprints for the Commons. The count stands, the levy doesn't, and the cold stores open two days a week to anyone. Nobody got what they wanted.",
        announce: "A paper has been signed on the beach at Kelley Point. No levy. The clinic doors open to anybody, Tuesdays and Fridays. All sides say they were robbed.",
        flags: { "spawn:raider": 0.75, "economy:prices": 0.95 },
        credit: {
          track: "table", from: "Lieutenant-Commander Osei", xp: 100, deed: "carried the words at Kelley Point",
          line: "I've put your name in the log. It's the first entry in four years that isn't a list of what we didn't do. I read it out at nine o'clock with the numbers. I'm afraid I read it out twice.", items: ["pdx_coffee", "wool_sweater"],
        },
        signs: {
          pdx_kelley_landing: "The long table's still on the sand, with a ring on it from every mug. The tide has been round its legs, and nobody's moved it.",
          pdx_guard_hangar: "The cage stands open. The WHO column on the sheet says 'whoever', in the quartermaster's handwriting, underlined.",
          pdx_commons_kitchen: "There's a copy of the paper over the pots, and someone has corrected the grammar.",
          redoubt_gate: "A copy of the paper's been slid under the gate. It has come back out with NOT US written on it, and then, smaller, 'but good luck'.",
        },
        asks: {
          can_commander: ["\"I moved some place cards.\" Osei can't stop smiling, and is trying to. \"I'm not permitted to have an opinion. I'm having it in my cabin.\""],
          cont_quartermaster: ["\"I'd like you to see something.\" They show you the sheet. \"Everybody else. I've been ruling that column for four years.\""],
          council_chair: ["\"It's a rotten compromise,\" says Quill, fondly. \"I've got it by heart.\""],
          commons_printer: ["\"I set it. Eleven point, on decent stock. I used the eagle. Nobody noticed.\""],
          cont_administrator: ["\"I signed for the United States.\" Voss sounds surprised. \"For once I believe that's what it would've wanted.\""],
        },
        talk: ["My two had their needles, and we're not even on the list. The soldier gave them a sticker.", "I hear the Redoubt wouldn't sign. I hear they sent a ham.", "It won't last. I know it won't. I've put the paper in with my wedding things anyway."],
        next: [{ to: "quiet", when: { type: "time", hours: 18 * DAY } }],
      },
    },
  },
};

const turnBack = {
  name: "the roadblock", keywords: ["roadblock", "concrete blocks", "wire coils"],
  desc: "Concrete blocks, wire, and a hand-lettered board: ROAD CLOSED TO FOREIGN MILITARY VEHICLES. The paint has run. The soldiers setting it up are doing it slowly, and not catching each other's eye.",
  actions: [work("roadblock", {
    verbs: ["build", "help", "shift", "drag", "stack"], label: "Help close the road",
    text: "You take the other end of a block. \"If they get the tanks we've nothing for winter,\" the soldier says, walking backwards. \"There's a town on that generator. There's a kid on oxygen.\" You set it down. \"I hope they don't bring their kids up here to ask.\"",
    room: "{name} takes the other end of a concrete block.",
    repeatText: "Your back's done for the day. So's the soldier's. You sit on the block and look at the road.",
  }, 12)],
};
const parley = {
  name: "the parley chairs", keywords: ["parley chairs", "parley", "white tablecloth", "tablecloth", "offer"],
  desc: "Two orange plastic chairs in the middle of the empty road, halfway between the wire and the trucks, and a white tablecloth tied to a broom.",
  actions: [work("talk", {
    verbs: ["carry", "sit", "talk", "parley", "walk"], label: "Carry an offer down the road",
    text: "It's three hundred steps with a tablecloth over your shoulder. \"Tell them a third,\" says one end. \"Tell them half, and we take their sick south with us,\" says the other. You notice that both ends have asked you if the other lot are eating.",
    room: "{name} sets off up the middle of the road under a white tablecloth.",
    repeatText: "Both ends want to sleep on it. That's better than what they wanted yesterday.",
  }, 8)],
};

export const HEARTLAND_PLOTS: Record<string, PlotDef> = {
  fac_the_column: {
    id: "fac_the_column", title: "The Column", start: "dust", region: "heartland",
    sides: {
      bread: { mexico: 1, continuity: -0.3 },
      roadblock: { continuity: 1, mexico: -1 },
      talk: { mexico: 0.8, continuity: 0.5 },
    },
    stages: {
      dust: { id: "dust", text: "", next: [{ to: "arrived", when: { type: "time", hours: 5 * DAY } }] },
      arrived: {
        id: "arrived",
        text: "The rest of the Mexican column has come in off the high plain and parked at the Riverside off-ramp. They're feeding everyone who walks up. They're also nearly out of fuel, and Depot Nine has twenty thousand gallons and a sign.",
        measure: { track: "bread", lines: ["The kitchen's cooking for six hundred on what it brought.", "There are sacks coming up the ramp on people's shoulders.", "There's a bean pot going in every town on the road."] },
        announce: "A line of green relief trucks turns off the Interstate. Drivers park along the shoulder while the kitchen crew begins setting up a serving area.",
        flags: { "price:canned_food": 0.85 },
        signs: {
          i_column: "New trucks have come in, and the two lines are four. Two small girls who've never met are already fighting over the swing.",
          i_offramp: "Tyre tracks, dozens wide, turn up the shoulder. Somebody's painted a plate on a car door and propped it up, with an arrow.",
          camp_square: "A pot stands on the cookfires with DN-III-E stencilled on the side, and nobody's washed it, because nobody wants to give it back.",
          i_depot_gate: "Somebody in slippers is standing behind the wire with binoculars, looking north.",
        },
        props: {
          i_column_kitchen: [{
            name: "the sacks of corn", keywords: ["sacks of corn", "sacks", "corn", "grinder"],
            desc: "Dry corn to be rubbed off the cob, rinsed, boiled and ground, and a pile of cobs as high as your chest. There's a bucket to sit on.",
            actions: [work("bread", {
              verbs: ["shell", "grind", "rub", "help", "peel"], label: "Shell corn for the kitchen",
              text: "A kitchen volunteer shows you how to sort and shell the corn. You work through a bucket together, then carry it over for the next stage of preparation. Chela records the batch and thanks you for the shift.",
              room: "{name} takes a bucket and starts on the corn.",
              repeatText: "Chela checks the work already recorded beside your name. \"That batch is done. Take a break while we catch up.\"",
            })],
          }],
          i_depot_gate: [turnBack],
        },
        asks: {
          mex_captain: ["\"Every extra stop uses fuel reserved for the return journey,\" says Reyes. \"The need here is real. So is the promise we made to our passengers.\"", "\"I need current figures from the kitchen and the drivers before I can set a departure date.\""],
          mex_cook: ["\"We can take more volunteers,\" says Chela. \"Ask before starting so I can put you with someone who knows the job.\"", "\"Corn helps, but we also need people for washing and storage. A delivery isn't finished when it reaches the awning.\""],
          cont_warrant: ["\"It's a foreign army on a federal highway.\" The warrant officer lowers the binoculars. \"With a swing,\" they add."],
          old_tom: ["\"They asked which households couldn't get up to the camp,\" says Tom. \"I helped them make a delivery list.\""],
        },
        talk: ["They gave my dad a plate, and then they gave him another plate. He didn't know what to do. He saluted.", "It's soldiers, though, isn't it? You feed people, and then one day you've got people.", "One of them's got a photo of an apple picker. She's asking everybody. I wish I'd seen her."],
        takes: [{ to: ["mex_cook", "mex_captain"], track: "bread", thanks: "records the delivery and thanks you for bringing it.", items: FOOD }],
        next: [
          { to: "fed", when: { type: "aid", track: "bread", need: 14 } },
          { to: "standoff", when: { type: "aid", track: "roadblock", need: 12 } },
          { to: "standoff", when: { type: "time", hours: 8 * DAY } },
        ],
      },
      standoff: {
        id: "standoff",
        text: "The column asked the depot for diesel. The depot closed the road. There are four hundred families on one side of the wire and a town's winter on the other, and two chairs in the middle.",
        measure: { track: "talk", lines: ["Nobody's sat in the chairs.", "They've got as far as shouting politely.", "They're arguing about the wording, which is a good sign."] },
        announce: "The Interstate is shut. Wire at one end, trucks at the other, and nobody on it but a dog.",
        flags: { "economy:prices": 1.15 },
        signs: {
          i_depot_gate: "Concrete blocks have been dragged across the road. Every gun behind them is pointing slightly to one side.",
          i_column: "Since this morning the awnings have been coming down, one by one, and the families are getting into the trucks and sitting there with their bags on their knees.",
          i_onramp: "The road north is empty and very clean, like a street on the morning of a parade.",
          i_rest_stop: "Truckers have parked up three deep. They're running a book on it, and nobody wants to win.",
        },
        props: { i_depot_gate: [turnBack], i_column: [parley] },
        asks: {
          mex_captain: ["\"An armed confrontation would put the passengers and depot staff at risk,\" says Reyes. \"We need a fuel agreement both sides can keep.\"", "\"The depot has other obligations. I need them to put those figures on the table with ours.\""],
          cont_warrant: ["\"I've rung for orders,\" says the warrant officer. \"It says to hold.\" They look at the telephone. \"It always says to hold.\""],
          mex_cook: ["\"Their shift still needs meals,\" says Chela. \"We've kept the serving line open while the officers talk.\"", "\"I want a decision soon. Waiting uses the supplies we're arguing over.\""],
        },
        talk: ["Somebody's going to cough at the wrong moment. That's how these things start.", "There's oxygen runs off that depot. My sister's boy. So don't tell me it's simple.", "Two chairs, and nobody will sit down first. My parents had a kitchen like that."],
        next: [
          { to: "leaving", when: { type: "aid", track: "talk", need: 14 } },
          { to: "turned", when: { type: "aid", track: "roadblock", need: 14 } },
          { to: "turned", when: { type: "time", hours: 6 * DAY } },
        ],
      },
      fed: {
        id: "fed",
        text: "The column stayed to cook. There are kitchens in Old Town, Riverside and down in the marsh, corn planted along the median, and food is cheap. The trucks haven't moved in a while. The list on the tailgate is still four hundred and six.",
        measure: { track: "talk", lines: ["Nobody has asked Depot Nine again.", "The depot staff have agreed to another meeting.", "Both sides are checking a proposed fuel allocation."] },
        announce: "Field kitchens are serving along the Interstate tonight. Local volunteers and column crews are sharing the work.",
        flags: { "economy:prices": 0.85, "price:canned_food": 0.6, "price:grain": 0.7 },
        credit: {
          track: "bread", from: "Doña Chela", xp: 80, deed: "worked in the Mexican column's kitchen",
          line: "You helped us keep the kitchen running. There's a clean apron here if you want another shift. Either way, these supplies are yours, with our thanks.", items: ["bean_stew", "tequila"],
        },
        signs: {
          i_column: "Seedlings stand in ration tins along every bumper. The grass is growing up through the wheels.",
          camp_square: "A griddle's going beside the cookfires, with a soldier behind it and a queue in front.",
          i_offramp: "Corn has been planted right down the median, in rows you could check a rifle by.",
        },
        props: { i_column: [parley] },
        asks: {
          mex_captain: ["\"There's an old man in truck nine,\" says Reyes. \"Every morning he asks me if it's today. He's stopped asking. I liked it better when he asked.\""],
          mex_cook: ["\"Three thousand meals,\" says Chela, checking the totals. \"The local crews did a lot of that. Now we need enough stores for their next week and our journey.\"", "\"I'd like to know when we're leaving. People are making plans around this kitchen. They deserve some notice.\""],
          cont_warrant: ["\"They sent me lunch.\" The warrant officer has a napkin tucked in their collar. \"I've written to ask if that's allowed.\""],
        },
        talk: ["I take the washing shift on Tuesdays. They're teaching us the stock records too.", "They ought to be able to go home. We need to work out how to keep this running when they do.", "The kitchen volunteers asked what supplies we can get locally. First time someone asked us before making a plan."],
        next: [
          { to: "leaving", when: { type: "aid", track: "talk", need: 12 } },
          { to: "leaving", when: { type: "time", hours: 14 * DAY } },
        ],
      },
      turned: {
        id: "turned",
        text: "The column's gone from the road. Most of it went in the night, on foot, along the railway, with the children on handcarts. A rearguard has stayed with the kitchen and the trucks that won't run. The road's open. The depot's still full.",
        announce: "The wire's been pulled aside, and the Interstate is open. There's a line of green trucks on the shoulder with nobody in them, and one kitchen, with its light on.",
        flags: { "economy:prices": 1.05, "price:canned_food": 1.2 },
        credit: {
          track: "roadblock", from: "the warrant officer", xp: 80, deed: "held the road at Depot Nine",
          line: "'Fuel held: 21,400 gallons,' says the note. 'You did what was needed. The oxygen's on. I counted them as they went by. I thought somebody ought to. Come and play chess.'", items: ["fuel_can", "ration_pack"],
        },
        signs: {
          i_column: "Two thirds of the trucks are empty. On one dashboard there's a goldfish bowl, with a note asking you to feed him.",
          rail_yard: "Hundreds of footprints go south along the ties, and in between them, the wheels of a pram.",
          i_depot_gate: "Somebody has left a pair of child's shoes on the wire, not as a threat. They'd been found, and somebody might come back.",
        },
        asks: {
          mex_captain: ["\"I stayed with the trucks,\" says Reyes. \"It's the rule. My lieutenant has the list. She's twenty-four. She'll get them there.\" They count the trucks again."],
          cont_warrant: ["\"Nobody fired. I've put that in the book. It's true, nobody fired.\" The game on the board hasn't been touched."],
          mex_cook: ["\"I've reduced the next batch,\" says Chela. \"We need to pack what will keep for the people walking south.\"", "\"Some of the crew went with the passengers. Those of us staying need to sort out the next shift.\""],
        },
        talk: ["Road's open. I should be pleased. I drove past them walking.", "We've lights on tonight. You try not to do the sum.", "One of them had left a pot on our step. Clean. With a receipt in it."],
        next: [{ to: "dust", when: { type: "time", hours: 12 * DAY } }],
      },
      leaving: {
        id: "leaving",
        text: "The column's going home. Depot Nine has written off nine thousand gallons to 'evaporation', and three hundred and ninety people have got into the trucks. Sixteen of them have got out again, and stayed. The kitchen's been left with a rearguard and a good deal of corn.",
        announce: "Horns, all along the Interstate, truck after truck. The column's going south. People have come out to the bridges to throw things: apples, mostly, and hats.",
        flags: { "price:canned_food": 0.9 },
        credit: {
          track: "talk", from: "Captain Reyes", xp: 100, deed: "talked the road open for the Mexican column",
          line: "'Received with thanks,' it says at the top. 'One road.' The rest of the page is signatures. Some of them are in crayon.", items: ["bean_stew", "canteen"],
        },
        signs: {
          i_column: "Half the trucks have gone. The list on the tailgate has a tick by nearly every name, and somebody's drawn a house at the bottom.",
          i_depot_gate: "The plastic chairs are out in the road, still facing each other. There's a chessboard on a drum between them, with a game left half played.",
          overpass: "Someone has painted BUEN VIAJE on the overpass, over the Rust Gang's mark, and the Rust Gang has let it be.",
        },
        asks: {
          mex_captain: ["\"I see them off, and I come back up with the next lot of empty trucks. There are more farms.\" Reyes touches their hatband. \"Truck nine left first. He'd been sitting in it since four.\""],
          cont_warrant: ["\"Evaporation,\" says the warrant officer firmly. \"It's been a very hot winter.\""],
          mex_cook: ["\"I'm staying through the handover,\" says Chela. \"The volunteers can run the kitchen. I want to be here for their first supply delivery.\"", "\"It's strange seeing the trucks leave. I'm glad they're moving, but I'll miss working with that crew.\""],
        },
        talk: ["I waved till my arm hurt. After all those shifts together, it felt odd just watching them go.", "One of the passengers from truck four stayed. He has family here. They helped him carry his bags down.", "We copied the kitchen's stock list before they left. Tomorrow we do the count ourselves."],
        next: [{ to: "dust", when: { type: "time", hours: 10 * DAY } }],
      },
    },
  },
};
