// Four more stories, each about one faction having to find out what it means by what it says. The
// Redoubt and forty people at its gate; the Commons and the boy who burned its kitchen; the shipyard
// and its first train; the Canadians and the first order they've had in four years.
//
// Rules for writing these are at the top of storylines.ts here and in src/world/portland/. Several
// stories can be under way in one room, so their tracks and the names of their props are all different.

import type { PlotDef } from "../../engine/quests";
import { work } from "./storylines";

const DAY = 24;
const days = (n: number) => ({ type: "time" as const, hours: n * DAY });
const effort = (track: string, need: number) => ({ type: "aid" as const, track, need });

// ---------------- The Redoubt: Thirty-Two ----------------

const cabins = {
  name: "the half-built cabins", keywords: ["half-built cabins", "cabins", "cabin", "ridgepole"],
  desc: "Four log cabins, fifty paces down from the gate, a stove in each and a rope strung round the lot. Near enough to throw a loaf to. Too far to cough on.",
  actions: [work("shelter", {
    verbs: ["build", "raise", "notch", "chink", "work"], label: "Work on the cabins",
    text: "You hold a log while somebody from the camp notches it. After a bit there's somebody from the wall on the other end. Nobody remarks on it. They keep the length of the log between them, and they get the roof on.",
    room: "{name} takes an end of a log.",
    repeatText: "You've splinters in your splinters. Somebody's made a tea out of pine needles. It's horrible. You have two.",
  }, 12)],
};
const wire = {
  name: "the new wire", keywords: ["new wire", "coils", "stakes"],
  desc: "Coils of it, still tarred from the box, and a heap of stakes. It's to go across the slope below the wall, where people have been putting their blankets.",
  actions: [work("wall", {
    verbs: ["string", "stake", "stretch", "drive", "hammer"], label: "String wire across the slope",
    text: "You drive stakes and somebody follows you with the coil. Down the hill, people pick up their blankets and move them back a yard at a time, as if it was the tide. \"Thirty-one,\" says the one with the coil, every so often, to nobody.",
    room: "{name} drives a stake into the slope.",
    repeatText: "Your gloves are in ribbons. So's the hill.",
  }, 12)],
};
const sickbeds = {
  name: "the sickbeds", keywords: ["sickbeds", "sickbed", "basin", "cloths"],
  desc: "Straw ticks in a row, a basin, a pile of cloths, a kettle that mustn't go off the boil. There's a slate with everyone's name and how many breaths they took in a minute.",
  actions: [work("nurse", {
    verbs: ["nurse", "sit", "tend", "sponge", "wash"], label: "Sit up with the sick",
    text: "You count breaths, wring out cloths, and lie to an old man about the time. Towards morning somebody's forehead goes from hot to only warm. You keep your hand there longer than you need to.",
    room: "{name} sits down by the first bed and picks up a cloth.",
    repeatText: "You've started counting your own breaths. Somebody walks you to a chair and stands there until you're in it.",
  }, 8, 8)],
};
const search = {
  name: "the search party", keywords: ["search party", "lamps", "chalk"],
  desc: "Six people with lamps and a piece of chalk. A cross on the door means the house is clean. They're starting with the people nobody liked anyway.",
  actions: [work("hardline", {
    verbs: ["join", "search", "chalk"], label: "Go round the houses with them",
    text: "You look under a bed. There's a bowl, and it isn't one of theirs. The woman whose bed it is doesn't say a word. She only looks at the row of crosses, through the window, and you see that she's thought about it as much as anybody has.",
    room: "{name} takes a lamp and follows the search party.",
    repeatText: "They've done every door twice. Someone says they'd better start again from the top.",
  })],
};

// ---------------- The Commons: The Long Meeting ----------------

const burntRoom = {
  name: "the burnt room", keywords: ["burnt room", "burnt", "beams", "trowel"],
  desc: "The second kitchen, on the river side of the yard. It was a kitchen till last winter. Now it's four black walls, a stack of new beams, and somebody seventeen years old with a trowel, who doesn't stop when it gets dark.",
  actions: [work("amends", {
    verbs: ["rebuild", "lay", "mix", "scrape"], label: "Lay bricks beside Wick",
    text: "Wick lays a brick, taps it, looks at it, takes it out and lays it again. \"It went up so quick,\" he tells the wall. After that you pass bricks for an hour, and neither of you says a thing.",
    room: "{name} picks up a hod and goes over to where Wick's working.",
    repeatText: "Out of mortar. Wick's scraping soot off the bricks that are left, one by one, with a spoon.",
  }, 12)],
};
const jars = {
  name: "the two jars", keywords: ["two jars", "pebbles", "pebble"],
  desc: "One says STAY and one says GO, and there's a bucket of pebbles. Nobody's to be made to vote. Nobody's to be looked at while they do. People take a pebble, and then walk about with it for days.",
  actions: [work("pebbles", {
    verbs: ["carry", "vote", "pass"], label: "Take the jars round, for GO",
    text: "You take the jars to people who can't stand to be in the room. One of them's got a scar from her wrist to her neck. \"I don't want him hurt,\" she says. \"I only want to eat my dinner without him bringing it.\" Her pebble's warm from being held.",
    room: "{name} picks up the two jars and takes them out to the benches.",
    repeatText: "Everybody who's ready has done it. The rest have gone out to look at the river.",
  }, 6)],
};
const doorway = {
  name: "the open doorway", keywords: ["open doorway", "doorway", "threshold"],
  desc: "There's no door in it. They took it off themselves, on principle, and it's got a bowl of apples on it now. The Rust Gang is on the far side of the street, waiting to see who'll stand in the hole.",
  actions: [work("door", {
    verbs: ["stand", "hold", "block"], label: "Stand in the doorway",
    text: "You stand in it. So does Biscuit, which fills most of it. Across the road somebody revs an engine. \"You could put the door back,\" you say. \"We could,\" says Biscuit, who doesn't move, \"but then we'd have a door.\"",
    room: "{name} goes and stands in the doorway.",
    repeatText: "Somebody taps you on the shoulder and takes your place. There's a queue for it, you notice.",
  })],
};
const washing = {
  name: "the stack of dishes", keywords: ["stack of dishes", "dishes", "plates", "suds"],
  desc: "Two kitchens' worth, in one yard, and only the one tap. Whoever's washing for one lot is standing elbow to elbow with whoever's drying for the other, not speaking, and passing the plates.",
  actions: [work("spoons", {
    verbs: ["wash", "dry", "scrub", "rinse"], label: "Wash up for both sides",
    text: "You wash. Someone from the north table dries, and hands the plate to someone from the south. \"That's one of yours,\" says one. \"It's a plate,\" says the other. There's a noise that might've been the start of a laugh. You keep your eyes on the suds.",
    room: "{name} rolls up their sleeves and starts on both piles.",
    repeatText: "Your hands have gone like prunes. A stack's been left for you at each end, exactly the same height.",
  }, 8)],
};

// ---------------- The Workers' Council: The Six O'Clock Train ----------------

const rails = {
  name: "the new rail", keywords: ["new rail", "rail", "sleepers", "spikes", "ballast"],
  desc: "It goes out through the shipyard gates and turns east, forty feet a shift. Next to the last length there's a heap of spikes, a row of hammers, and a flag that gets moved along every night.",
  actions: [work("rail", {
    verbs: ["lay", "spike", "drive", "haul", "hammer"], label: "Lay a length of rail",
    text: "Eight of you pick up a rail. It isn't possible, and then somebody sings and it is. You set it down on the word, four people hit four spikes, and there's forty feet more railway in the world than there was this morning.",
    room: "{name} takes a place at the rail. \"Lift,\" says somebody, and it goes up.",
    repeatText: "Your arms hang off you like wet rope. The next gang steps over your legs, politely.",
  }, 14)],
};
const rota = {
  name: "the shift rota", keywords: ["shift rota", "rota", "props", "timbers"],
  desc: "Fourteen hours, it says, and then in pencil, 'volunteers.' Next to it a few people have put up a rota of their own. SIX HOURS. PROP THE CUTTING. CHECK THE HOOKS. Under that's a stack of timbers no one's been given time to use.",
  actions: [work("brake", {
    verbs: ["prop", "shore", "check", "brace", "inspect"], label: "Prop the cutting and check the tackle",
    text: "It's slow. You wedge a timber, tap it, wedge the next. You run a rag down forty yards of cable, feeling for the wire that catches. It catches twice. \"That'd be an arm,\" says the one holding the lamp, and writes down the number.",
    room: "{name} shoulders a timber and heads for the cutting.",
    repeatText: "Every prop's been thumped and every hook looked at. For once somebody's told you to go home on time.",
  })],
};
const hearing = {
  name: "the hearing", keywords: ["hearing", "testimony", "witnesses", "four chairs"],
  desc: "Benches in a square, and four chairs in the middle with nobody on them. There's a cap on one. Anyone who was on that shift can say what they saw, but it's been two days, and people have started to say 'as far as I know'.",
  actions: [work("truth", {
    verbs: ["record", "listen", "testify"], label: "Write down what people saw",
    text: "He says the hook was sound. She says she'd reported that hook. He says who to. There's a long quiet. \"All of us,\" she says. \"I said it at the meeting. It was item nine. We ran out of time at eight.\" You write that down just as she said it.",
    room: "{name} sits down on the front bench with a pencil.",
    repeatText: "Nobody's got any more to say today. They've got as far as looking at each other.",
  }, 6, 8)],
};

// ---------------- The Canadians: Nine O'Clock ----------------

const rowboat = {
  name: "the rowing boat", keywords: ["rowing boat", "rowboat", "oars", "sacking"],
  desc: "It doesn't belong to the ship. Nobody knows whose it is, and three different sailors have told you so without being asked. The oars have been wrapped in sacking.",
  actions: [work("ferry", {
    verbs: ["row", "ferry", "take", "oar"], label: "Row somebody over the river",
    text: "He's nineteen, and he's got a Continuity haircut growing out. Halfway across he takes something off his neck and holds it over the side for a while, and then puts it back on. On the far bank there's a lantern, and somebody's aunt.",
    room: "{name} gets into a boat nobody can see, with somebody who isn't there.",
    repeatText: "It's getting light. The oars are drying on a rock, and a sailor's whistling at the sky.",
  }, 12, 8)],
};
const stretchers = {
  name: "the discharge papers", keywords: ["discharge papers", "discharge", "stretchers", "ice chest"],
  desc: "Eleven forms, filled in except for the last line. On the far side of the tent is a chest full of ice, empty and scrubbed out, waiting for what the Continuity says it'll send back in exchange.",
  actions: [work("handover", {
    verbs: ["sign", "fill", "pack", "carry", "prepare"], label: "Help get the eleven ready to go",
    text: "You fold somebody's blanket, and find their boots. \"They'll only make me dig,\" she tells you, doing up the wrong button. \"It's not as if they'll shoot me.\" Three cots down a small boy's covered in spots. She's been reading to him. She looks over there, and does the button up again.",
    room: "{name} sits down with the discharge papers.",
    repeatText: "The surgeon's taken the pen away and thrown it in the sea.",
  }, 6)],
};
const codebook = {
  name: "the old code book", keywords: ["old code book", "code book", "groups", "headphones"],
  desc: "Lead covers, so that it'd sink. Four years of nothing on the left-hand page, and on the right, the order, copied out in groups of five. Somebody has begun to go through it letter by letter.",
  actions: [work("proof", {
    verbs: ["decode", "check", "listen", "work", "copy"], label: "Work through the order again",
    text: "Group by group, with a ruler. It's the right code. It's the right code for a February. You sit up with the headphones on, in case they send it again, and hear what the ship's been hearing since the start. It's a bit like the sea.",
    room: "{name} puts on the headphones and pulls the code book over.",
    repeatText: "The fives have begun to look like sixes. Osei puts a mug where the book was.",
  }, 6)],
};

const COMFORTS = { wool_blanket: 3, tarp: 2, plank: 2, firewood: 1, nails: 1, sleeping_bag: 3, canned_soup: 2 };
const SHOT = { ammo_308: 2, ammo_3030: 2, ammo_12g: 2, wire: 2, nails: 1, road_flare: 2 };
const PHYSIC = { bandage: 2, acetaminophen: 3, ibuprofen: 2, aspirin: 2, medicinal_herbs: 2, first_aid_kit: 5, pdx_elderberry_syrup: 3 };
const IRON = { metal_plate: 3, fasteners: 2, nails: 1, pipe: 2, crowbar: 2, scrap: 1, oil_can: 2 };

export const ARCS: Record<string, PlotDef> = {
  fac_thirty_two: {
    id: "fac_thirty_two", title: "Thirty-Two", start: "watch", region: "pacific_northwest",
    sides: {
      shelter: { redoubt: 0.6, commons: 0.4, canada: 0.4 },
      wall: { redoubt: 0.7, commons: -0.6, canada: -0.6 },
      nurse: { redoubt: 0.7, canada: 0.6 },
      hardline: { redoubt: 0.5, canada: -1, commons: -1 },
    },
    stages: {
      watch: { id: "watch", text: "", next: [{ to: "knocking", when: days(9) }] },
      knocking: {
        id: "knocking",
        text: "Forty people from a burnt-out river camp have walked up to the Redoubt, and some of them are coughing. The last time the Redoubt opened that gate it buried thirty-one. Some of its people are building cabins outside the wall. Others are stringing wire.",
        measure: { track: "shelter", lines: ["The cabins are four squares of string on the ground.", "There are walls up, and one roof.", "There's smoke coming out of a chimney."] },
        announce: "Forty people have gone up the hill past Stevenson with everything they own on their backs. You can see their fires from the river, right up against the Redoubt's wall.",
        signs: {
          redoubt_gate: "Forty people are camped on the slope below the wall. When one of them coughs, every head on the wall turns.",
          redoubt_green: "Everybody's standing about in twos and threes, with their arms folded, on opposite sides of the grass.",
          gorge_stevenson: "People have been leaving blankets at the bottom of the hill road. They're gone by morning.",
        },
        props: { redoubt_gate: [cabins, wire] },
        asks: {
          redoubt_marshal: ["\"Forty,\" says the marshal. \"I taught two of them. I know what I'd say if it were only me. That's the trouble. It wasn't only me the last time.\""],
          redoubt_pike: ["\"Look at them,\" says Pike. \"They've got faces, haven't they? Mine had faces.\""],
          redoubt_cal: ["\"There's one with a baby. I'm not supposed to have noticed.\" Cal looks at the bowl in their hand as though somebody else had put it there."],
          redoubt_grandmother: ["\"More of us!\" says Nan. \"I'd started to take it personally.\""],
          redoubt_storekeeper: ["\"Forty mouths brings the date in by five months. I did it on the wall, and then I rubbed it out. I can still see it.\""],
          gorge_lodge_keeper: ["\"I've beds for nine, love, and there's fourteen in them.\""],
        },
        talk: ["You can hear them coughing from the boat ramp, if the wind's right.", "I hate those people up there. I took them some wool, though. For the cabins. It was only going to the moths.", "What would you do? No, really. If you'd dug the graves?"],
        takes: [
          { to: ["redoubt_cal", "redoubt_grandmother"], track: "shelter", thanks: "carries it down to the cabins at a run.", items: COMFORTS },
          { to: ["redoubt_pike", "redoubt_rifle"], track: "wall", thanks: "nods, and passes it up the ladder.", items: SHOT },
        ],
        next: [
          { to: "cabins", when: effort("shelter", 14) },
          { to: "shut", when: effort("wall", 14) },
          { to: "shut", when: days(8) },
        ],
      },
      cabins: {
        id: "cabins",
        text: "The forty are in the cabins below the Redoubt, and nobody comes in or out for forty days. It's fever, the bad sort. Food goes down on a rope. What they haven't got is anyone to sit up with them.",
        measure: { track: "nurse", lines: ["The slate's full of names, and the numbers by them are going up.", "Three were sitting up today.", "Someone was heard complaining about the food."] },
        announce: "There's smoke from four new chimneys under the Redoubt's wall, and a rope round them, and a bucket going up and down.",
        signs: {
          redoubt_gate: "The four cabins are finished. A bucket's going down to them on a rope, with a cloth over it, and somebody up on the wall is reading aloud from a cowboy story.",
          redoubt_green: "The bell hasn't been rung for supper all week. People say it might wake somebody.",
        },
        props: { redoubt_gate: [sickbeds] },
        asks: {
          redoubt_marshal: ["\"I go down at night,\" says the marshal, \"and stand at the rope. They tell me how they're doing. One of them asked how I was doing. I couldn't think what to say.\""],
          redoubt_pike: ["\"Day nineteen. You want to know what I remember? Day nineteen we thought it was over.\""],
          redoubt_cal: ["\"I read to them. It's the only book I've got, and I've run out. I'm making it up now. The sheriff's got a dragon.\""],
          redoubt_grandmother: ["\"I've had it, dear, so I'm no use for anything but this,\" says Nan. She's got her good sleeves rolled up to the shoulder."],
        },
        talk: ["Day twenty-two, they said. You'd think it was a ball game, the way folk ask.", "The Canadians offered to come. Tate said yes. Tate! To foreigners! There'll be a statue.", "They lost an old fellow on Sunday. They took their hats off, on the wall. I saw it."],
        takes: [{ to: ["redoubt_cal", "redoubt_grandmother"], track: "nurse", thanks: "has it in the bucket and going down before you've let go.", items: PHYSIC }],
        next: [
          { to: "opened", when: effort("nurse", 14) },
          { to: "shut", when: days(9) },
        ],
      },
      shut: {
        id: "shut",
        text: "The camp below the Redoubt has gone. Nobody saw where. A week later the fever turned up inside the wall. Somebody must have been down there with food, and Harlan Pike wants to know who.",
        measure: { track: "nurse", lines: ["They've stopped ringing the bell, because of the headaches.", "The school's full of beds, and somebody's in with them.", "Two of them ate an egg today."] },
        announce: "The slope under the Redoubt's wall is empty: some blankets, some tins, a pram. Inside the wall, a lamp's been burning all night in the school.",
        flags: { "price:acetaminophen": 1.4 },
        signs: {
          redoubt_gate: "There's nobody on the slope now. Thirty or forty flat places in the grass are still the shape of the people who slept there.",
          redoubt_green: "The school's windows are lit and its door's shut. There's a chalk cross on some of the houses, and not on others.",
          gorge_stevenson: "Someone's taken in the pram. It's on a porch with a blanket in it, in case.",
        },
        props: { redoubt_green: [sickbeds, search], redoubt_gate: [{ ...sickbeds, name: "the sickroom by the gate", keywords: ["sickroom", "ticks"], desc: "They've put the worst ones in the gatehouse, where there's air. Straw ticks on the floor, a basin, and a kettle that mustn't go off the boil." }] },
        asks: {
          redoubt_marshal: ["\"We kept it out, and it was already in,\" says the marshal. \"I'd like that carved on something.\""],
          redoubt_pike: ["\"I don't want anybody's blood. I want them to stand up and say, 'It was me.' My wife died not knowing where she'd got it.\" Pike's very quiet. \"She thought it was off me.\""],
          redoubt_cal: ["Cal's washing a bowl that's already clean. \"If a person did a thing,\" they say, \"and it was right, and it did that. What's that called?\""],
          redoubt_storekeeper: ["\"I found an egg cup in with the jars. Not one of ours. I put it at the back. First in, last out.\""],
        },
        talk: ["They shut that gate and got it anyway. I'm not laughing. I'm really not.", "Pike's going house to house. I've known that man for twenty years, and I crossed over.", "One lad up there's been sick with worry, they say. I bet he has."],
        takes: [{ to: ["redoubt_cal", "redoubt_marshal", "redoubt_grandmother"], track: "nurse", thanks: "takes it straight to the sickroom.", items: PHYSIC }],
        next: [
          { to: "opened", when: effort("nurse", 16) },
          { to: "pike", when: effort("hardline", 14) },
          { to: "pike", when: days(8) },
        ],
      },
      opened: {
        id: "opened",
        text: "The fever's over at the Redoubt, and there are thirty-four crosses. The gate stands open on Sundays, sunrise to dusk. Anyone who's done forty days in a cabin can come in and stay. The date on the cellar wall has been moved nearer, and initialled by everybody.",
        announce: "The Redoubt's gate is open. Only on Sundays. People have walked up from Stevenson just to look at it.",
        flags: { "price:canned_peaches": 0.7 },
        credit: {
          track: "nurse", from: "Marshal Tate", xp: 90, deed: "sat up with the sick at the Redoubt",
          line: "The marshal has written it himself, in a teacher's round hand. 'You sat with them. We've a chair on the porch that nobody's to use but you. I had to be quite sharp with somebody about it on Tuesday.'", items: ["canned_peaches", "wool_blanket"],
        },
        signs: {
          redoubt_gate: "The gate's wedged open with a Bible and a brick. Whoever's meant to be guarding it is showing somebody how to whittle.",
          redoubt_green: "There are three new crosses behind the white fence. Two of the names aren't from here, and the grass round them has been cut with scissors as well.",
          redoubt_cellar: "The date on the wall's been crossed out again and moved five months nearer. Fifty people have signed it.",
        },
        asks: {
          redoubt_marshal: ["\"Thirty-four.\" The marshal looks at the fence. \"I thought it'd be the end of us. It's three. God forgive me, I keep thinking, it's only three.\""],
          redoubt_pike: ["\"I still say it was wrong,\" says Pike. There's a small girl sitting on his boot. He's stopped trying to get her off."],
          redoubt_cal: ["\"The baby's called Sheriff,\" says Cal. \"I didn't ask them to.\""],
          redoubt_storekeeper: ["\"Somebody's opened the baby food.\" They sound as if they might cry, or sing. \"I've had that nine years. I'd kept it turned.\""],
        },
        talk: ["I went up on Sunday. They gave me a peach. I'd brought a peach to give them.", "One of them called my husband 'sir'. He's never been called that by anybody he didn't owe money.", "They've still got those flags up. It isn't Heaven. But the gate's open."],
        next: [{ to: "watch", when: days(18) }],
      },
      pike: {
        id: "pike",
        text: "There was a vote, and Harlan Pike's marshal. Three families have been put out of the gate for breaking the forty days, with a week's food each, weighed fairly. The hill road's very safe now, for anyone the Redoubt knows.",
        announce: "The bell at the Redoubt has been rung three times. In the morning there's a new name painted over the marshal's door.",
        flags: { "spawn:raider": 0.8, "price:canned_peaches": 1.5 },
        credit: {
          track: "hardline", from: "Harlan Pike", xp: 70, deed: "searched the houses at the Redoubt",
          line: "'It had to be done, and you didn't look away,' Pike's note says. 'I did, once or twice.' That part has been crossed out, but not very hard.", items: ["ammo_308", "jerky"],
        },
        signs: {
          redoubt_gate: "The gate's been barred with a second log. Three families are sitting on the wrong side of it with their bags, facing the wall, as if they were waiting for it to finish a sentence.",
          redoubt_green: "Nobody's out. A curtain moves. The grass round the crosses needs doing, and people seem to have noticed that at the same moment, and gone indoors.",
        },
        asks: {
          redoubt_marshal: ["\"Not marshal at present,\" says Tate, splitting kindling. \"They'll want me back in the spring. They always do. I just wish it didn't have to be cold first.\""],
          redoubt_pike: ["\"Nobody's coughed in eleven days.\" Pike hasn't shaved. \"I listen for it. I got what I wanted. I lie there and listen.\""],
          redoubt_cal: ["\"It should've been me out there,\" says Cal. \"I stood up. I did stand up. They thought I was going to the bathroom.\""],
          redoubt_grandmother: ["\"I've moved over,\" says Nan, and pats the log beside her. \"There's always room outside.\""],
        },
        talk: ["Never been safer on that road. Never been so glad to get off it.", "They weighed the food out for them. To the ounce! What kind of person throws you out and weighs it fair?", "My cousin's one of the ones they put out. She made the curtains for that hall."],
        next: [{ to: "watch", when: days(14) }],
      },
    },
  },

  fac_long_meeting: {
    id: "fac_long_meeting", title: "The Long Meeting", start: "simmer", region: "pacific_northwest",
    sides: {
      amends: { commons: 1, rust_gang: 0.3 },
      pebbles: { commons: 0.4, council: 0.6 },
      door: { commons: 1, rust_gang: -0.6 },
      spoons: { commons: 1 },
    },
    stages: {
      simmer: { id: "simmer", text: "", next: [{ to: "wick", when: days(13) }] },
      wick: {
        id: "wick",
        text: "Last winter the Rust Gang burned the Commons' second kitchen. Now the one who lit it has walked in and asked for soup. Wick's seventeen. He got the soup. Whether he can stay is being discussed, and has been since Tuesday.",
        measure: { track: "amends", lines: ["Wick's scraping soot, and nobody's gone near.", "There's a wall up to your waist, and two trowels.", "Someone left Wick a pair of gloves."] },
        announce: "There's a light on in the Commons, day and night, and a noise like the sea. It's a meeting. It's about one person, and it's on its third day.",
        signs: {
          pdx_commons_yard: "On the river side of the yard, in the burnt shell of a kitchen, somebody thin is cleaning bricks. People walk the long way round.",
          pdx_commons_kitchen: "All the benches have been pulled into a ring. A spoon's being passed round it, and whoever's got the spoon can talk. It's been round nineteen times.",
        },
        props: { pdx_commons_yard: [burntRoom], pdx_commons_kitchen: [jars] },
        asks: {
          commons_cook: ["\"I've said we feed anyone,\" says Biscuit. \"Anyone. I've got it on a tea towel. Then he held out his bowl, and I saw his hands, and I had to go and stand in the larder.\""],
          commons_wick: ["\"They said there was nobody in there,\" says Wick. \"There was somebody in there. She got out. I didn't know that till I came here. I thought she hadn't, for a year.\""],
          commons_printer: ["\"I've been asked to print the arguments. For, against, and 'it's not that simple'. I'm out of paper on the third one.\""],
          council_chair: ["\"We've got a procedure for this,\" says Quill. \"It takes an afternoon, and it's horrible. Theirs takes a month, and it's horrible. I've stopped saying which I'd rather have.\""],
        },
        talk: ["No boss, no jail, no locks. All right. So what do you do with him? I've been thinking about it all week, and I haven't slept.", "He's just a kid. So was my nephew.", "They've been talking for four days. Somebody's had a birthday in there."],
        takes: [{ to: ["commons_wick"], track: "amends", thanks: "looks at it, and at you, and gets back to the wall with it.", items: { nails: 1, plank: 2, fasteners: 2, claw_hammer: 3, work_gloves: 3, hand_trowel: 3, metal_plate: 2 } }],
        next: [
          { to: "wanted", when: effort("amends", 14) },
          { to: "gone", when: effort("pebbles", 14) },
          { to: "split", when: days(9) },
        ],
      },
      wanted: {
        id: "wanted",
        text: "Wick's staying at the Commons. The Rust Gang would like him back. They've parked across the road, and they've sent word: hand Wick over, or it'll be the other kitchen this time. There's no door on the Commons to shut.",
        measure: { track: "door", lines: ["There's Biscuit in the doorway, and a cat.", "There are ten in the doorway, and somebody's brought a flask.", "You couldn't get a sheet of paper through that doorway."] },
        announce: "Engines on Water Avenue. The Rust Gang has parked up opposite the Commons and is just sitting there.",
        flags: { "spawn:raider": 1.2 },
        signs: {
          pdx_commons_yard: "Six bikes and a flatbed are drawn up outside the arch, engines ticking. Somebody's sweeping the cobbles between them and the kitchen, very slowly, over and over.",
          pdx_commons_kitchen: "Buckets of water stand along every wall. The soup's still on.",
          pdx_eastside_industrial: "There's a fresh gang mark on the corner, with an arrow under it.",
        },
        props: { pdx_commons_kitchen: [doorway] },
        asks: {
          commons_cook: ["\"They want one of ours back.\" Biscuit hears it, and stops. \"One of ours,\" they say again, trying it out."],
          commons_wick: ["\"I'll go,\" says Wick. \"It's easy. I just walk over there. Why won't anybody let me walk over there?\""],
          commons_printer: ["\"I voted for GO. I want that known.\" The printer's holding a bucket. \"I'm not having THEM decide it.\""],
        },
        talk: ["They took him in too, you know. The gang. When nobody else would. I expect they're hurt.", "I put a pebble in the GO jar. I'm going down there now to stand in the door. Don't ask me.", "Six bikes. I counted. Then I counted who we've got, and I went and got my mother."],
        takes: [{ to: ["commons_cook", "commons_hand"], track: "door", thanks: "puts it by the doorway with the rest.", items: { rain_barrel: 3, water_bottle: 1, bandage: 2, smoke_canister: 2, pepper_spray: 2, noise_trap: 2, canned_soup: 2, firecrackers: 1 } }],
        next: [
          { to: "held", when: effort("door", 14) },
          { to: "burned", when: days(7) },
        ],
      },
      held: {
        id: "held",
        text: "The Rust Gang sat outside the Commons for a week, and people stood in the doorway for a week, and on the eighth day it rained. Somebody took the soup out to them. Four of the bikes have gone. Two of them haven't, and their riders are washing up.",
        announce: "It's gone quiet on Water Avenue. If you go and look there are four people in Rust Gang leathers sitting on the kerb in the rain, with bowls.",
        flags: { "spawn:raider": 0.6 },
        credit: {
          track: "door", from: "the Commons", xp: 90, deed: "stood in the doorway at the Commons",
          line: "There was a vote on how to thank you, and it's still going on. Meanwhile here's a hat. Everyone's done a row. You can tell which was Biscuit's.", items: ["patchwork_hood", "bean_stew"],
        },
        signs: {
          pdx_commons_yard: "The second kitchen has a roof on. Over the lintel, in wet mortar, somebody's written the date it burned and the date it didn't.",
          pdx_commons_kitchen: "The doorway's been swept. A row of flasks, scarves and one hot-water bottle is waiting for whoever left them.",
        },
        asks: {
          commons_cook: ["\"They were just cold,\" says Biscuit. \"I don't mean that it's all right. I mean they were cold as well.\""],
          commons_wick: ["\"There's a hook,\" says Wick. He shows you. It says WICK. \"I keep going to check.\""],
          pdx_rust_boss: ["\"Lost two good riders to a bowl of soup,\" says the boss. \"I ought to burn something. I can't think what it'd help.\""],
        },
        talk: ["Two of them stayed. One's got a lovely singing voice. He robbed me in March.", "I stood next to a man in that door for five nights. I never got his name. I'd know his elbow anywhere.", "No door! They still haven't got a door!"],
        next: [{ to: "simmer", when: days(15) }],
      },
      burned: {
        id: "burned",
        text: "The Rust Gang came over the back wall on the seventh night, and the kitchen they'd just rebuilt is burnt again. Nobody died. They didn't get Wick, who went back in twice for the cat. There are four walls, some buckets, and a lot of people with trowels.",
        measure: { track: "amends", lines: ["It's still warm underneath.", "They've saved about half the bricks. Again.", "The new roof's going on, and it's an ugly one, and it's tin."] },
        announce: "There was a red light over the warehouses in the night, and this morning there's ash on the washing all the way up to Belmont.",
        flags: { "spawn:raider": 1.3, "price:canned_soup": 1.2 },
        signs: {
          pdx_commons_yard: "The river side of the yard is black again. The beans on that wall have cooked where they hung, and somebody's picking them.",
          pdx_commons_kitchen: "Everyone's in here. There's somebody asleep under every table, and a cat, singed, on the best chair.",
        },
        props: { pdx_commons_yard: [burntRoom] },
        asks: {
          commons_cook: ["\"I keep thinking, a door. One door.\" Biscuit rubs their eyes. \"Then I think, he'd have been on the other side of it.\""],
          commons_wick: ["\"I know how to do it now. It's quicker, the second time.\" Wick has a bandage up to the elbow. He's holding the trowel in the other hand."],
          commons_printer: ["\"I've printed one more. 'It's not that simple.' I'm just going to leave it up.\""],
        },
        talk: ["It was the woman with the scar who got there first with a bucket. Her!", "I said so. I said they'd burn it. I'd like to have been wrong. I'm carrying bricks tomorrow.", "Funny thing. Nobody's said GO since."],
        takes: [{ to: ["commons_wick"], track: "amends", thanks: "takes it one-handed, and nods, and goes back up the ladder.", items: { nails: 1, plank: 2, fasteners: 2, claw_hammer: 3, work_gloves: 3, hand_trowel: 3, metal_plate: 2 } }],
        next: [
          { to: "rebuilt", when: effort("amends", 14) },
          { to: "simmer", when: days(14) },
        ],
      },
      rebuilt: {
        id: "rebuilt",
        text: "The Commons' second kitchen is open for the third time. The roof's tin and the walls are two colours. Everyone who laid a brick has scratched something on it, and the pots don't match, and there's a queue.",
        announce: "Smoke from two chimneys at the Commons, the right sort. You can smell it at the bridge.",
        flags: { "price:canned_soup": 0.8 },
        credit: {
          track: "amends", from: "Wick", xp: 80, deed: "rebuilt the burnt kitchen beside Wick",
          line: "It's a brick. It has your name scratched on one side. On the other side it says, 'Spare. In case.'", items: ["bean_stew", "work_gloves"],
        },
        signs: {
          pdx_commons_yard: "Both kitchens are going. The new one has a tin roof, and when it rains nobody inside can hear anybody else, which has done wonders for the meetings.",
        },
        asks: {
          commons_cook: ["\"I don't do the cooking in that one,\" says Biscuit. \"She does. The one with the scar. She asked for him to carry the pots.\""],
          commons_wick: ["\"She doesn't talk to me,\" says Wick. \"She just says 'left a bit.' It's all right. It's really all right.\""],
        },
        talk: ["Two sorts of soup now. We'll be getting ideas.", "There's a brick in there with my mum's name on it. She never saw the place. I just thought.", "Third time! You'd have to burn the people. I shouldn't say that out loud."],
        next: [{ to: "simmer", when: days(14) }],
      },
      gone: {
        id: "gone",
        text: "The pebbles were counted at the Commons, and Wick was gone before anyone could read it out. He left the bowl washed. The Rust Gang has him back, and now knows where the larder is, and that there isn't a door on it.",
        announce: "The meeting at the Commons is over. People are coming out with their coats on, not looking at each other.",
        flags: { "spawn:raider": 1.25 },
        credit: {
          track: "pebbles", from: "the Commons", xp: 60, deed: "took the jars round at the Commons",
          line: "'You asked the ones who hadn't been asked,' says the note. 'I ate at the table on Friday, first time in a year. I'd like to be glad about it. I'll let you know.'", items: ["bean_stew"],
        },
        signs: {
          pdx_commons_yard: "There's half a brick wall on the river side of the yard, very straight, and a trowel stuck in a bucket of mortar that's set hard round it.",
          pdx_commons_kitchen: "One hook on the wall has nothing over it, only a smear of chalk where something was rubbed out.",
        },
        asks: {
          commons_cook: ["\"Everyone was heard,\" says Biscuit. \"We did it properly. I've never felt worse about doing a thing properly.\""],
          commons_wick: ["Wick's by the arch, hood up, only passing. \"I wasn't going to stop,\" he says. \"I just wanted to see if anyone'd finished the wall.\""],
        },
        talk: ["Somebody hit the larder on Thursday. Took flour. Left the salt, though. He knew we were low on salt.", "I put mine in GO. I'd do it again. I wish people would stop telling me it's fine.", "They talked for nine days so that no one person would've done it. I suppose that's what it's for."],
        next: [{ to: "simmer", when: days(12) }],
      },
      split: {
        id: "split",
        text: "Nobody at the Commons could agree about Wick, so now there are two Commonses, one each side of the yard. The north one feeds everybody but him. The south one is him, eleven others, and one pot. They share a tap.",
        measure: { track: "spoons", lines: ["They're passing the plates and not a word.", "Someone laughed. It was put down to a cough.", "They've run out of ways not to say good morning."] },
        announce: "There's a chalk line across the cobbles at the Commons, and soup on both sides of it.",
        flags: { "price:canned_soup": 1.15 },
        signs: {
          pdx_commons_yard: "A chalk line runs down the middle of the cobbles. The cat's lying on it.",
          pdx_commons_kitchen: "Half the hooks are empty. The soup's the same, but there's too much of it, and people take more than they want, so as not to leave any.",
        },
        props: { pdx_commons_yard: [washing] },
        asks: {
          commons_cook: ["\"They've got my good ladle over there. I'm not going to ask. I know they know.\""],
          commons_wick: ["\"I didn't want this,\" says Wick. \"I wanted soup.\""],
          commons_printer: ["\"I do both their notices. I've started putting the same ones up on both sides. Nobody's spotted it.\""],
        },
        talk: ["Two kitchens, one tap. My grandparents were like that. Forty years.", "I eat on the north side Mondays. Don't tell the south.", "The cat's putting weight on."],
        next: [
          { to: "wanted", when: effort("spoons", 12) },
          { to: "simmer", when: days(12) },
        ],
      },
    },
  },

  fac_first_train: {
    id: "fac_first_train", title: "The Six O'Clock Train", start: "shifts", region: "pacific_northwest",
    sides: {
      rail: { council: 1, continuity: -0.2, rust_gang: -0.2 },
      brake: { council: 0.7, commons: 0.4 },
      truth: { council: 0.7, commons: 0.3, canada: 0.2 },
    },
    stages: {
      shifts: { id: "shifts", text: "", next: [{ to: "laying", when: days(17) }] },
      laying: {
        id: "laying",
        text: "The shipyard's laying track, east from Swan Island, and there's a train to go on it. If it runs by the first frost there'll be apples in Portland and medicine in the Gorge this winter. So the shifts are fourteen hours, and the cutting's not propped, and people are saying it out loud.",
        measure: { track: "rail", lines: ["You can still see the end of it from the shipyard gates.", "It's past the bluff. People walk out on Sunday to look.", "You can hear hammers at the river bend."] },
        announce: "Hammers, all day and most of the night, from Swan Island. They've started laying the railway.",
        signs: {
          pdx_swan_island: "A new railway line comes out between the sheds, so bright it looks wet, and goes off east with people swarming over the end of it.",
          pdx_shipyard_hall: "TO TROUTDALE BY FIRST FROST, says the blackboard. There's a drawing of a train under it, by somebody about six, and nobody's been allowed to rub it out.",
          pdx_overlook: "Down on the flat, a line of lamps is creeping away from the shipyard.",
        },
        props: { pdx_swan_island: [rails], pdx_shipyard_hall: [rota] },
        asks: {
          council_chair: ["\"We voted for fourteen hours,\" says Quill. \"I've spent fifty years against anybody who'd ask it. It's different when you ask it of yourself. That's what I said, and it carried.\""],
          council_driver: ["\"I can do nine hours up there and be safe,\" says Ines. \"After that I'm just somebody in a box with four tons on a string.\""],
          council_storekeeper: ["\"They're falling asleep in it. I had to take a face out of the porridge.\""],
          gorge_orchardist: ["\"A train? Here?\" The orchard keeper looks round at the trees. \"I've got forty bins rotting. Tell them to hurry. No. Tell them not to hurry. You know what I mean.\""],
          commons_cook: ["\"Fourteen hours,\" says Biscuit. \"Nobody made them. That's what frightens me.\""],
        },
        talk: ["There'll be a train! I'm going to get on it and just go somewhere and come back.", "They're all asleep on their feet. My sister put a spike through her own boot, and thanked it.", "If it's not through by the frost, that's another winter of what we've got. You can count what that costs, too."],
        takes: [
          { to: ["council_picket", "council_chair"], track: "rail", thanks: "sends it down the line on a handcart.", items: IRON },
          { to: ["council_driver"], track: "brake", thanks: "puts it with the timbers, and gets the lamp.", items: { rope: 2, plank: 2, work_gloves: 2, whetstone: 1, led_flashlight: 3, headlamp: 3, repair_kit: 3, bolt_cutters: 2 } },
        ],
        next: [
          { to: "train", when: effort("rail", 18) },
          { to: "slow", when: effort("brake", 14) },
          { to: "accident", when: days(9) },
        ],
      },
      accident: {
        id: "accident",
        text: "A crane hook let go at ten at night, on the thirteenth hour of a shift. Four people are dead. The shipyard has stopped work to hold a hearing, and it would be a great deal easier for everyone if it was the driver's fault.",
        measure: { track: "truth", lines: ["It's all 'as far as I know'.", "Somebody's brought in the minutes.", "They've stopped looking at the driver, and started looking at their hands."] },
        announce: "The hammers have stopped. It's the middle of a shift. All along the bluff people have come out of their doors to listen to them not hammering.",
        signs: {
          pdx_swan_island: "The line stops in the middle of a length. Four helmets hang on four upright spikes, and somebody's lit a lamp under them.",
          pdx_shipyard_hall: "No shifts are written up. There's only the drawing of the train, and four names, and under those, in Quill's writing, 'Item one.'",
          pdx_shipyard_mess: "Four tokens hang by themselves on the end nail. Nobody's sat at the second table.",
        },
        props: { pdx_shipyard_hall: [hearing] },
        asks: {
          council_chair: ["\"I put it to the vote. I put my own hand up.\" Quill's gavel is in a drawer. \"I'd give anything for it to have been somebody's fault.\""],
          council_driver: ["\"I let go,\" says Ines. \"The hook went, but I let go of the stick first. I think I was asleep. I think I was asleep with my eyes open. Would you tell them that? I can't seem to.\""],
          council_storekeeper: ["\"I've still got their four plates on the rack. I know how it sounds.\""],
        },
        talk: ["That driver ought to be ashamed. Well, somebody ought.", "They're reading the minutes out loud. All of them. You can hear the pages turn.", "I voted for the fourteen hours. I live on the bluff. I can't stop looking at that lamp."],
        takes: [{ to: ["council_chair"], track: "truth", thanks: "has it entered in evidence.", items: { paper: 2, marker: 2, book: 1, black_tea: 2, coffee_beans: 2 } }],
        next: [
          { to: "slow", when: effort("truth", 14) },
          { to: "blamed", when: days(7) },
        ],
      },
      blamed: {
        id: "blamed",
        text: "The hearing found that the driver was to blame. Ines didn't argue. The line's moving again, fourteen hours a shift, and it'll be done by the frost. Somebody keeps writing ITEM NINE on the side of the crane, and somebody else keeps painting over it.",
        announce: "The hammers have started again on Swan Island. They sound the same.",
        flags: { "economy:prices": 0.95 },
        signs: {
          pdx_swan_island: "The rails run on out of sight. One crane has a fresh square of red paint on its leg, a shade too bright.",
          pdx_shipyard_mess: "There's one place laid by itself, at the end by the wall. The same food's on it as on everybody's.",
          pdx_shipyard_hall: "CARRIED, the blackboard says. There isn't a count beside it.",
        },
        asks: {
          council_chair: ["\"It's done, and it's minuted, and we'll have our train.\" Quill doesn't quite look at you. \"I asked for it to be noted that the chair felt ill.\""],
          council_driver: ["\"It's better, in a way,\" says Ines. \"Everybody knows what to do with me.\""],
        },
        talk: ["Well, somebody had to be responsible. That's what being responsible is. Isn't it?", "She still turns up at six. They won't let her near the crane. She sweeps.", "What's item nine? I keep seeing it. Nobody'll tell me."],
        next: [{ to: "train", when: days(8) }],
      },
      slow: {
        id: "slow",
        text: "Six-hour shifts, the cutting propped, and every hook looked at by two people. The railway's going about as fast as a garden. The frost will be here before it is. There'll be people in the Gorge without medicine this winter who might've had it, and there are ninety people on the line who'll all be alive.",
        measure: { track: "rail", lines: ["They did thirty feet today, and all went home.", "They're at the river bend. Somebody's knitted a scarf for the buffers.", "You can see Troutdale from the end of it, if you stand on a box."] },
        announce: "New shifts on Swan Island: six hours, and home. You can hear them stop. You can hear them singing on the way up the bluff.",
        flags: { "price:apple": 1.2 },
        credit: {
          track: "truth", from: "Dolores Quill", xp: 90, deed: "wrote down what the shipyard didn't want to hear",
          line: "It's a page of minutes, copied out by hand. Item nine: that the hooks be checked. Moved by the four of them, wherever they are. Carried. 'You wrote it as it was said,' Quill's put underneath. 'I'll never forgive you, and I'd like you to come to supper.'", items: ["pdx_coffee", "wool_sweater"],
        },
        signs: {
          pdx_swan_island: "Track goes off to the east, in no hurry. Every few yards there's a prop with two sets of initials on it.",
          pdx_shipyard_hall: "BY FIRST FROST has been wiped off the blackboard, and under it now it says WHEN IT'S DONE.",
        },
        props: { pdx_swan_island: [rails] },
        asks: {
          council_chair: ["\"Six hours,\" says Quill. \"I was home before dark. I'd no idea what to do. I looked at a bird.\""],
          council_driver: ["\"Somebody else checks it, and then I check it, and then I go up,\" says Ines. \"It takes an hour. It's the best hour of the day.\""],
          gorge_orchardist: ["\"I've made cider out of the most of it,\" says the orchard keeper. \"It'll keep. I'd rather have the train. I'd rather have them, though.\""],
          can_surgeon: ["\"There's a girl in Hood River who needs what I've got in that box. It'd be three hours by rail. I'm not saying a word. I'm just telling you it's what I think about.\""],
        },
        talk: ["It'll get there. My nan used to say that about Christmas.", "They sent us a note, from the shipyard, to say sorry it'd be late. Who does that?", "Somebody's going to die of it being slow, you know. You just won't be able to hang a helmet on them."],
        takes: [{ to: ["council_picket", "council_chair"], track: "rail", thanks: "checks it over, hands it to somebody else to check, and sends it down the line.", items: IRON }],
        next: [
          { to: "train", when: effort("rail", 16) },
          { to: "train", when: days(14) },
        ],
      },
      train: {
        id: "train",
        text: "There's a train. It leaves Swan Island at six in the morning, behind an engine made out of three other engines, and it's free. It brings apples and hay and people's cousins. It doesn't go very fast. People run beside it, for the pleasure of keeping up.",
        announce: "A whistle, at six in the morning, all the way up the river. An actual whistle. People are standing in the road in their nightclothes, crying, and looking for somebody to tell.",
        flags: { "economy:prices": 0.8, "price:apple": 0.4 },
        credit: {
          track: "rail", from: "the Workers' Council", xp: 100, deed: "laid track for the six o'clock train",
          line: "Ticket number 0007. It's stamped tin, and good for ever. On the back they've punched how many feet of it are yours. Somebody measured.", items: ["dried_apples", "pdx_hard_cider"],
        },
        signs: {
          pdx_swan_island: "A train stands between the sheds, steaming and very pleased with itself. Someone's painted IT'S YOURS along the side in letters four feet high.",
          pdx_shipyard_hall: "The drawing of the train has been framed. Beside it is a proper timetable, with one line on it.",
          pdx_overlook: "At six every morning there's a row of people along the bluff with mugs, waiting to wave.",
          pdx_guard_gate: "Someone in uniform is standing with a stopwatch, listening for the whistle, and writing it down.",
        },
        asks: {
          council_chair: ["\"Anybody can get on,\" says Quill. \"I've had to say it to them over and over. They keep asking who they pay.\" And then: \"Four of them aren't on it. I say good morning to the crane.\""],
          council_driver: ["\"They let me do the whistle,\" says Ines."],
          cont_administrator: ["\"A working railway,\" says Voss. \"I have eleven memoranda recommending one.\" They tap the window ledge. \"One could move a battalion on that. I wish I hadn't thought so. It was such a nice whistle.\""],
          gorge_orchardist: ["\"It stopped. For my apples! It just stopped, and somebody leaned out, and said, 'Morning.'\""],
          commons_cook: ["\"I got on without asking,\" says Biscuit, \"on principle. Nobody minded. It quite spoiled it.\""],
        },
        talk: ["I went to Troutdale and back. There's nothing in Troutdale. I'm going again tomorrow.", "Nobody asked me for a ticket. I showed them one anyway. I'd made it.", "It'll carry whoever gets on it, that's all I'm saying. It doesn't look at their boots."],
        next: [{ to: "shifts", when: days(20) }],
      },
    },
  },

  fac_nine_oclock: {
    id: "fac_nine_oclock", title: "Nine O'Clock", start: "sending", region: "pacific_northwest",
    sides: {
      ferry: { canada: 0.6, commons: 0.6, council: 0.4, continuity: -1 },
      handover: { continuity: 1, commons: -0.8, council: -0.6, canada: 0.2 },
      proof: { canada: 1 },
    },
    stages: {
      sending: { id: "sending", text: "", next: [{ to: "answer", when: days(21) }] },
      answer: {
        id: "answer",
        text: "Every night for four years the Nanoose has sent its numbers out at nine, and on Thursday somebody answered. It's an order. The Canadians are to hand over the eleven Continuity deserters in their hospital tent, and in return there'll be measles vaccine for the ward. Lieutenant-Commander Osei hasn't slept.",
        measure: { track: "proof", lines: ["It's the right code. That's as far as they've got.", "It's the right code for a February.", "Someone has asked for a very old almanac."] },
        announce: "At nine o'clock last night the ship off Kelley Point sent its numbers, the way it always does, and then every light on board went on at once.",
        signs: {
          pdx_nanoose_wardroom: "The log's open on the table. There's a line of writing in the column for replies. It's been blotted three times.",
          pdx_kelley_hospital: "At the far end of the tent, eleven cots have had a sheet hung round them. It's a thin sheet. You can see that they're all sitting up.",
          pdx_kelley_landing: "A Continuity truck's parked at the top of the beach with its engine off. The driver's got a cushion, as if they'd been told it might take a while.",
          pdx_guard_hangar: "The cold stores have been unlocked, and a box stands ready by the door. There's a label on it, KELLEY POINT, in very neat capitals.",
        },
        props: { pdx_kelley_landing: [rowboat], pdx_kelley_hospital: [stretchers], pdx_nanoose_wardroom: [codebook] },
        asks: {
          can_commander: ["\"I've asked for orders every night for four years,\" says Osei. \"I'd like you to imagine getting them.\""],
          can_surgeon: ["\"Eleven in those beds,\" says the surgeon. \"Thirty-one with spots. I did the sum. Then I was sick in a bucket, and I went and did my rounds.\""],
          can_lowell: ["\"Nobody'll look at me,\" says Lowell. \"They were all right yesterday. That one had taught me cribbage.\""],
          cont_quartermaster: ["\"It's packed,\" says the quartermaster. \"I packed it before they'd said yes. I want it on record that I'd have sent it anyway. I want it on record that I didn't.\""],
          cont_administrator: ["\"I made an offer through the proper channels,\" says Voss, \"and I was told that it had been accepted. By whom, I couldn't say.\" They look tired. \"I had rather hoped you knew.\""],
          pdx_radio_operator: ["\"I heard it,\" says the operator. \"Nine-oh-four. Strong, clean signal. That's what I don't like. Nothing that's come that far is clean. Over.\""],
        },
        talk: ["Eleven soldiers for two hundred kids. Don't look at me. I've got two of the kids.", "They deserted because they wouldn't drag people into trucks. And now we'd put them in a truck.", "Somebody answered! After all that! You'd think they'd have said hello."],
        takes: [
          { to: ["can_commander"], track: "proof", thanks: "clears a space for it beside the code book.", items: { radio_battery: 3, battery_cells: 2, pdx_vacuum_tube: 4, book: 1, wire: 1, copper_coil: 2 } },
          { to: ["can_sailor"], track: "ferry", thanks: "didn't see you, and puts it in a boat that isn't there.", items: { rope: 2, tarp: 2, rag: 1, dark_rum: 2, wool_beanie: 2, flannel_shirt: 3, denim_jacket: 3, canvas_coat: 3 } },
        ],
        next: [
          { to: "false", when: effort("proof", 14) },
          { to: "empty", when: effort("ferry", 14) },
          { to: "exchange", when: effort("handover", 14) },
          { to: "duckboards", when: days(8) },
        ],
      },
      duckboards: {
        id: "duckboards",
        text: "Osei couldn't sign it, and couldn't refuse it, and now the Continuity's trucks have come down onto the sand. There's a white tent, a row of soldiers, and between them a path of duckboards three feet wide. The orders don't say what to do if anyone's standing on it.",
        measure: { track: "ferry", lines: ["There are eleven behind the sheet.", "There are seven behind the sheet, and four pillows.", "The surgeon's reading aloud to an empty bed."] },
        announce: "Trucks on the beach at Kelley Point. They've stopped a yard short of the duckboards.",
        flags: { "economy:prices": 1.05 },
        signs: {
          pdx_kelley_landing: "Five trucks stand on the sand. The soldiers have been asked to leave their rifles on the pegs, and are looking at the pegs.",
          pdx_kelley_hospital: "The queue hasn't moved. Everybody in it has turned round to face the door.",
          pdx_nanoose_deck: "The cover's off the gun. The wren's sitting on the end of it. Nobody's giving any orders to either.",
        },
        props: { pdx_kelley_landing: [rowboat], pdx_kelley_hospital: [stretchers] },
        asks: {
          can_commander: ["\"I had the cover taken off,\" says Osei. \"I wanted to know if I would. I still don't. Please don't tell them that.\""],
          can_surgeon: ["\"I've told them it's typhoid,\" says the surgeon. \"I've told them it's all typhoid. It's bought me till Thursday.\""],
          can_lowell: ["\"That's my sergeant out there,\" says Lowell. \"He taught me to shave. He keeps waving. He doesn't know what else to do.\""],
        },
        talk: ["They've been standing there for two days, soldiers on one side and nurses on the other. Someone's started a football game.", "If anybody so much as sneezes.", "My little one's in that tent. With the spots. I don't know which of them I want to win."],
        takes: [{ to: ["can_sailor"], track: "ferry", thanks: "didn't see you, and puts it in a boat that isn't there.", items: { rope: 2, tarp: 2, rag: 1, dark_rum: 2, wool_beanie: 2, flannel_shirt: 3, denim_jacket: 3, canvas_coat: 3 } }],
        next: [
          { to: "empty", when: effort("ferry", 12) },
          { to: "exchange", when: effort("handover", 12) },
          { to: "exchange", when: days(6) },
        ],
      },
      exchange: {
        id: "exchange",
        text: "The eleven walked out to the trucks by themselves. One of them held the tent flap for the soldier carrying the box in. There are two hundred doses on the ward at Kelley Point, the spots are fading, and Osei has asked for the ship's flag to be taken down and washed.",
        announce: "The trucks have gone from Kelley Point. The tent's lit up all night, and there's a line of people outside it with children on their shoulders.",
        flags: { "price:acetaminophen": 0.8 },
        credit: {
          track: "handover", from: "the quartermaster", xp: 80, deed: "helped trade eleven deserters for two hundred doses",
          line: "It's a page from a ledger. IN: eleven. OUT: two hundred. WHO: and then a list of small first names that goes over onto the back. At the bottom, 'Ten days' labour each. I'll see that they're fed.'", items: ["first_aid_kit"],
        },
        signs: {
          pdx_kelley_hospital: "The sheet's gone from the far end. Eleven cots are made up, corners squared, a soldier's way. Somebody's chalked a hopscotch on the boards down there, because there's room.",
          pdx_nanoose_deck: "There's no flag at the stern. It's pegged on the rail by the socks, dripping.",
          pdx_guard_yard: "Eleven people in odd clothes are filling in a hole by the fence. Someone's put a bucket of drinking water by them, and a tin mug, and gone off without a word.",
        },
        asks: {
          can_commander: ["\"I obeyed an order,\" says Osei. \"It's what I'd been hoping for. I've been trying to remember why.\""],
          can_surgeon: ["\"Not one lost,\" says the surgeon. \"Not one, out of thirty-one.\" They're washing their hands. They've been washing them for some time."],
          can_lowell: ["\"They let me come back Sundays,\" says Lowell, who has blisters. \"To finish the game. I was ahead.\""],
          cont_quartermaster: ["\"I've put 'on loan'. Against their names. It's not a category. I made it up.\""],
        },
        talk: ["She slept right through. First time in a week. I went out and thanked the soldier, and he couldn't look at me.", "They went so quietly. I'd have found it easier if they'd shouted.", "What'd you have done? Go on. Say it to my daughter."],
        next: [{ to: "sending", when: days(15) }],
      },
      empty: {
        id: "empty",
        text: "When the soldiers looked behind the sheet there were eleven pillows. Nobody at Kelley Point can account for it. The Continuity has taken its vaccine home again, and there's measles on both banks of the river.",
        announce: "They've drawn back the curtain at Kelley Point, and there's nobody behind it. The trucks have turned round. They've still got the box.",
        flags: { "price:acetaminophen": 1.5 },
        credit: {
          track: "ferry", from: "eleven people", xp: 90, deed: "rowed deserters over the river by night",
          line: "Somebody pushes it into your hand in a crowd and doesn't stop. A bootlace, with eleven knots in it. Nobody's there when you look round.", items: ["canvas_coat", "dark_rum"],
        },
        signs: {
          pdx_kelley_hospital: "The far end of the tent is full now. The cots have been pushed together in pairs, and the light's been kept low, for their eyes.",
          pdx_kelley_landing: "There's a groove in the sand where a boat's been pulled up, night after night, and a sailor raking it smooth.",
          pdx_guard_hangar: "The box is back in the cage. The label's still on. Nobody's been able to bring themselves to take it off.",
        },
        asks: {
          can_commander: ["\"I've written 'whereabouts unknown' eleven times,\" says Osei. \"It's the first lie I've put in that log. My handwriting's never looked better.\""],
          can_surgeon: ["\"Cold cloths and dark and wait,\" says the surgeon. \"That's what there is. I'd do it again. Ask me again at four in the morning.\""],
          can_lowell: ["Someone in a borrowed hat is mopping. \"Never heard of him,\" says Lowell."],
          cont_quartermaster: ["\"It isn't a punishment. I had it on the truck. There was an order to bring it back, and I looked at who'd signed it, and I drove slower. That's all I did. I drove slower.\""],
        },
        talk: ["Eleven pillows! I laughed until I remembered what was in the box.", "Mine's got it. She's strong. I keep telling people she's strong.", "One of them's fixing roofs in Vancouver, I heard. Nice hands. I didn't hear it from me."],
        next: [{ to: "sending", when: days(14) }],
      },
      false: {
        id: "false",
        text: "It's the right code, for a February eleven years ago. Whoever sent that order found an old book, not a government. Osei read the finding out on deck. Then at nine o'clock the ship sent its numbers anyway, and this time it sent a question after them.",
        announce: "Nine o'clock, and the ship's sent its numbers. Then something new, in plain speech, on an open channel. 'This is Nanoose. We're still here. Who are you, really?'",
        flags: { "economy:prices": 0.95 },
        credit: {
          track: "proof", from: "Lieutenant-Commander Osei", xp: 90, deed: "proved the Canadians' order was a forgery",
          line: "'You found that nobody had answered us,' Osei has written, 'and I want to thank you for it, which I didn't expect. I've been waiting to be told what we're here for. The surgeon says she could have told me for nothing.'", items: ["pdx_coffee", "binoculars"],
        },
        signs: {
          pdx_nanoose_wardroom: "The order's been framed and hung next to the king. In the log, under REPLIES, there's a new column, and it's headed ANYBODY.",
          pdx_kelley_hospital: "The sheet's down. Eleven people with growing-out haircuts are doing the bedpans, and complaining.",
          pdx_control_tower: "The operator's got a second chair pulled up to the set. It has a cushion on it.",
        },
        asks: {
          can_commander: ["\"There's nobody there,\" says Osei. \"There may never have been anybody there. I had a very bad night, and then I got up and there was a queue.\""],
          can_surgeon: ["\"The Continuity sent the box. No note. It had been left on the duckboards. I've had to sit down.\""],
          can_lowell: ["\"I'm on bedpans,\" says Lowell, beaming."],
          pdx_radio_operator: ["\"I answered,\" says the operator. \"I just said, 'Good evening, Nanoose.' They made me say it four times. Someone was crying. It might have been me. Over.\""],
          cont_administrator: ["\"Then it wasn't yours either,\" says Voss slowly. They sit down. \"Somebody out there has a transmitter and an old book, and wishes to be obeyed. I find that I know exactly how they feel.\""],
        },
        talk: ["So who sent it? That's what I want to know. Who's sitting up at night, sending that?", "They leave the channel open now. I said hello. I said I liked their tomatoes.", "Four years they waited for someone to tell them what to do. And then they looked, and they'd been doing it."],
        next: [{ to: "sending", when: days(18) }],
      },
    },
  },
};
