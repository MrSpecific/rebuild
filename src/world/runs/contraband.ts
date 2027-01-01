// What people would rather nobody looked at: guns, drink, drugs, forged papers, and a list of names.
// Everybody here has a reason, and it's usually a good one. That's what's the matter with it.

import type { Template } from "../../engine/content";
import { load, runs } from "./kit";

export const CONTRABAND_TEMPLATES: Record<string, Template> = {
  run_tool_crate: load("a long crate of farm tools", ["crate", "tools", "farm tools"], 34, "Nailed, roped, and stencilled HOES & RAKES in fresh paint. It's a good weight for hoes. When you set it down, nothing in it rattles, and hoes would."),
  run_piano_crate: load("a crate marked PIANO, UPRIGHT (PARTS)", ["crate", "piano"], 32, "It's four feet long and one foot deep. There's a union seal on the lid. If you knock on it, it doesn't sound musical."),
  run_vinegar: load("a cask of vinegar", ["cask", "vinegar"], 26, "VINEGAR, it says, and under that, VERY STRONG VINEGAR, and under that somebody has drawn a face. It sloshes in a cheerful way."),
  run_tincture: load("a case of brown bottles", ["case", "bottles", "tincture"], 8, "Two dozen, packed in straw, with rose petals pressed on the labels. ROSE HIP SYRUP. They're very well made labels.", "medicine"),
  run_pills: load("a coffee tin, taped shut", ["tin", "coffee tin"], 3, "It says FOLGERS. It rattles, but not like coffee does. The tape's been put on by somebody who does it a lot."),
  run_cards: load("a hymn book that doesn't open", ["hymn book", "book", "hymnal"], 2, "The pages have been glued round the edge, and very neatly. It's the wrong weight for hymns.", "reading"),
  run_envelope: load("a sealed grey envelope", ["envelope", "inventory"], 1, "INVENTORY, it says, typed, with a form number, and an eagle pressed into the wax. The registrar's thumbprint is on the back in ink. They tried to rub it off.", "reading"),
  run_vaccine: load("a lunchbox, very cold", ["lunchbox", "lunch box"], 4, "It's got a cartoon dog on it. It's so cold that it sticks to your fingers. You've been asked to look as if you were on your way to work.", "medicine"),
  run_whisky: load("a crate of maple syrup", ["crate", "syrup", "maple syrup"], 24, "Twelve bottles, sworn on the side to be Grade A Amber. It's the right color, you'll give them that."),
  run_blankets: load("a bale the army lost", ["bale", "blankets"], 27, "Shrink-wrapped, twenty-four to the bale. The stamp's been cut out of the plastic with nail scissors, so there's now an eagle-shaped hole."),
  run_fish_box: load("a box of smoked fish that clinks", ["box", "fish", "fish box"], 30, "Alder smoke, brown paper, a good tight lid. It's certainly fish on the top. Fish don't clink, as a rule."),
};

export const CONTRABAND_RUNS = runs(
  {
    id: "run_tools", title: "Hoes and Rakes", from: "pdx_smith", cargo: "run_tool_crate", hours: 216, road: 14, proven: 1,
    to: "redoubt_pike", toName: "Harlan Pike", at: "redoubt_green", where: "on the green, inside the Redoubt", label: "Take the farm tools to Harlan Pike at the Redoubt",
    ask: "Got anything needs moving that you'd rather not talk about?",
    offer: "The smith looks at you, and then at the door, and then hooks a crate out from under the bench with one boot. \"Farm tools. Redoubt, up past Stevenson. Man called Pike. Pays on the nail.\" That's as much as you've ever heard them say at once. \"Bridge sentries'll want a look. I'd sooner they didn't. They don't know tools.\"",
    what: "\"Says on the lid.\" The smith hits something that didn't need it. \"Folk have got a right to dig.\"", hand: "Farm tools, from Kenton.",
    complete: "Pike has the lid up an inch, and lets it down again. \"Hoes,\" he says. He's got hold of the tin cars. \"People think I want to use them. I had a gate with nobody on it, once. I'd just like there to be somebody on it.\" He counts your money out on the crate, all in twenties, every one facing the same way. Behind him Cal's watching, with great interest, to see how long the shortest hoe is.",
    inside: { text: "Eight rifles, oiled, in a blanket. They've been put together out of about thirty other rifles, by somebody who can really do it. On each stock, small, where your cheek would go, there's a burned-in letter K. There's one that's been cut down short, for somebody short.", items: { ruger_american: 2, winchester_94: 1, ammo_308: 10 } },
    wanted: ["vancouver", "continuity"],
    others: {
      marshal: {
        who: "redoubt_marshal", hand: "These aren't farm tools, and Pike didn't tell you. I thought you should see.", opened: true,
        complete: "Tate has the lid off and doesn't touch what's in it. The wind goes about on the green for a while. \"There's one been cut down,\" they say. \"That'd be for Cal.\" They put the lid back and sit down on it, the way you'd sit on a trap. \"He's thinking about who might come through that gate. I'm thinking about who's stood at it.\" They pay you out of their own pocket. It's mostly coins.",
        pays: { xp: 120, usd: 120, standing: { redoubt: 8, commons: 4, canada: 4 }, deed: "kept a crate of rifles off the Redoubt's gate" },
      },
    },
    after: {
      "": { hours: 96, from: "Harlan Pike", text: "\"Rust Gang came up the road Tuesday, nine of them, with a saw for the gate. They saw what was on the wall and went home. Nobody fired. I'm telling you because people will tell you the other thing. The other thing's true too. Cal asked me what the short one was for.\"" },
      marshal: { hours: 96, from: "Marshal Tate", text: "\"They came Tuesday, nine of them, with a saw. We hadn't the guns to show, so we had to talk, and it took till dark. We lost six sacks of seed potatoes and a dog. I've been asked who to thank for that. I said me.\"" },
    },
    pays: { xp: 120, usd: 240, standing: { redoubt: 14, vancouver: -5, commons: -5, canada: -4 }, deed: "", misdeed: { text: "ran rifles up to the Redoubt", delta: -8 } },
  },
  {
    id: "run_piano", title: "Piano, Upright (Parts)", from: "council_chair", cargo: "run_piano_crate", hours: 96, road: 0, proven: 1,
    to: "commons_printer", toName: "the printer", at: "pdx_commons_loft", where: "in the print loft at the Commons", label: "Take the piano parts to the printer at the Commons",
    ask: "Is there any other business?",
    offer: "\"There is an item,\" says Quill, \"which isn't on the agenda, and that's its title.\" The gavel's used to push a crate three inches toward you. \"Our friends over the river have had their kitchen burned twice. They've had a meeting about defending it. They've had eleven meetings. The motion before this chair is that somebody lends them a piano. All those in favour.\" Quill looks round the empty room. \"Carried.\"",
    what: "\"A musical instrument. For accompanying a point of order.\"", hand: "I've got a piano for you. Parts of one.",
    complete: "The printer signs for it with a flourish, as Franz Liszt. \"I can do you a gun license to go with each of these,\" they say, lifting one out by two fingers, \"with an eagle on. I don't think I can do the other part.\" There's a row going on downstairs in the kitchen, about whether to defend it. It's a good row. You can smell onions. The printer listens at the top of the stairs until it's over, and then puts the crate under the bed.",
    inside: { text: "Six shotguns, packed in the minutes of the last nine meetings. The minutes are quite heated.", items: { remington_870: 1, mossberg_500: 1, ammo_12g: 12 } },
    wanted: ["continuity"],
    others: {
      drowned: {
        who: "who_juniper_vale", hand: "It says piano. It's shotguns. I thought somebody ought to say so out loud.", opened: true,
        complete: "Juniper counts them, and says a word, and sits down on the floor with the toaster in their lap. \"See, if you ask the meeting, the meeting says no. So somebody didn't ask the meeting.\" It takes them until dark to decide, and they do it by themself, and you can see how much they hate that. The two of you carry the crate down to the river. It floats for a bit. \"I'm going to have to tell them I did that,\" says Juniper. \"God. I'm going to be so in charge.\"",
        pays: { xp: 110, items: ["wire", "scrap"], standing: { commons: 6, council: -8 }, deed: "put six shotguns in the river" },
      },
    },
    after: {
      "": { hours: 72, from: "the printer at the Commons", text: "\"They came back on Thursday, with petrol. Somebody played them the piano. One of theirs is dead. He was seventeen, and we've got a kitchen. I've been asked to do the notice for him. I've set it in the good type.\"" },
      drowned: { hours: 72, from: "Juniper Vale", text: "\"So they came back Thursday, with petrol. We stood in front of the kitchen, all of us, holding hands like idiots. They burned it anyway. Nobody's dead. I keep telling people nobody's dead. We're cooking in the yard. Come and eat, it's mostly smoke.\"" },
    },
    pays: { xp: 110, usd: 170, standing: { commons: 10, council: 10, continuity: -4, rust_gang: -8 }, deed: "", misdeed: { text: "ran guns to the Commons", delta: -5 } },
  },
  {
    id: "run_hooch", title: "Very Strong Vinegar", from: "pdx_brewer", cargo: "run_vinegar", hours: 72, road: 0,
    to: "council_driver", toName: "Ines Bautista", at: "pdx_shipyard_mess", where: "in the shipyard mess on Swan Island", label: "Get the vinegar to Ines Bautista in the shipyard mess",
    ask: "Do you do deliveries?",
    offer: "\"Do I do deliveries!\" The brewer looks over both shoulders, enjoying every bit of it. \"There's a shipyard up the river, two hundred thirsty souls, and it's dry. They voted it dry! Three times! And there's a lady there with a birthday coming, and she drives a crane, and she'd like one drink that isn't soup. It's vinegar, if anyone asks. It's very strong vinegar.\"",
    what: "\"Apple brandy. Forty-five percent and smooth as a bishop. But you didn't hear that, because it's vinegar.\"", hand: "I've brought your vinegar.",
    complete: "Ines sets the cask down on the exact middle of the table, without a sound. \"It's eleven gallons,\" she says. \"I can tell by how you're standing.\" She draws one glass, holds it up, and looks at the lamp through it. \"I'm forty on Sunday,\" she says. \"My mother drove till she was seventy, and she never had a birthday off, and she never dropped so much as a bolt.\" She puts the bung back in very firmly. Then she taps it, to be sure.",
    inside: { text: "It isn't vinegar. It makes your eyes water from a foot away, and then it makes you feel that everything will probably be all right.", items: { orchard_spirit: 4 } },
    wanted: ["council"],
    others: {
      chair: {
        who: "council_chair", hand: "This was going into your mess. It's marked vinegar.",
        complete: "Quill draws a thimbleful, noses it, and drinks it standing up. \"That's very good,\" they say, sadly. \"That's the trouble. Do you know why we're dry? We had a rigger called Tom Ashby. He was the funniest man I ever met.\" They have you help carry it to the drain. They don't ask who it was for. They look up, though, at the number two crane, for a good while.",
        pays: { xp: 60, usd: 40, standing: { council: 12 }, deed: "", misdeed: { text: "told on a crane driver who wanted a drink on her birthday", delta: -3 } },
      },
    },
    after: {
      "": { hours: 60, from: "Ines Bautista", text: "\"It was a lovely party. We were up on the gantry, eleven of us, and somebody sang. On Tuesday Pauly dropped a plate. A steel one, four tons. Nobody was under it. There's usually somebody under it. I'm not blaming anybody. I'm a very exact person and I've been going over and over the weights.\"" },
      chair: { hours: 60, from: "Dolores Quill", text: "\"Item. The number two crane had a birthday, and it went unobserved, and the chair regrets that. The chair baked something. It was not good. Please don't tell anybody the chair can't bake.\"" },
    },
    pays: { xp: 65, usd: 110, standing: { council: -2 }, deed: "" },
  },
  {
    id: "run_syrup", title: "Rose Hip Syrup", from: "pdx_rosarian", cargo: "run_tincture", every: 192, hours: 96, road: 0,
    to: "who_priya_raman", toName: "Priya Raman", at: "pdx_ohsu", where: "in the hospital on the hill, if she lets you find her", label: "Take the syrup to Priya Raman, in the hospital on the hill",
    ask: "What's under the glass, at the back?",
    offer: "\"Papaver somniferum,\" says the Rosarian, after thinking about whether to. \"They came up by themselves the second spring, and we let them. There's a doctor in the hospital on the hill who has nothing else to give people, at the end. We make her two dozen when we can. Some of us don't care for it. I sat up with my sister with nothing, so I do the bottling.\"",
    what: "\"Poppy, and honey, and a little brandy. A spoonful is a kindness. The bottle's something else.\"", hand: "It's from the garden. Two dozen.",
    complete: "You don't find her. You're stood in a corridor in the dark, and there's a whisper at about the height of your elbow. \"Is it the garden?\" says Priya Raman. She's already got a bottle up against her torch. \"One spoon. They always put that. As if I'd ever had enough of it to need telling.\" She takes them away down the corridor two at a time, so that they won't clink. Somewhere further in, somebody who's been making a noise all this while stops making it.",
    inside: { text: "Brown, and bitter under the honey. There's a slip in each bottle in a gardener's round hand: ONE SPOON. THEN WAIT. PLEASE.", items: { calming_draught: 4 } },
    wanted: ["continuity", "rust_gang"],
    others: {
      sold: {
        who: "pdx_fence", hand: "It isn't syrup. I think you know people who'd want it.",
        complete: "The lamp-keeper takes the cork out of one, puts it back, and lines all twenty-four up along the counter by the lamps, so that they glow. \"I know exactly who'd want it,\" they say. \"I could tell you their names. I could tell you what they sold me first, and what they sold me last.\" They pay you. They leave the slips of paper in. \"Somebody took trouble over those.\"",
        pays: { xp: 40, usd: 380, deed: "", misdeed: { text: "sold poppy to the cellars under Echo", delta: -16 } },
      },
    },
    after: {
      "": { hours: 72, from: "Priya Raman", text: "\"Eleven people slept. Two of them won't wake up, and weren't going to, and it was quiet, and somebody was holding on to them. I used to have a whole department for that. Tell the garden thank you. Whisper it.\"" },
      sold: { hours: 96, from: "nobody", text: "It isn't signed. \"MY BROTHER SAYS IT WAS YOU THAT BROUGHT THE BROWN BOTTLES. HE WAS OFF IT SINCE MARCH. I JUST WANTED YOU TO KNOW HE HAD A NAME ITS RICKY.\"" },
    },
    pays: { xp: 70, usd: 80, items: ["pdx_honey"], deed: "carried something for the pain up to the hospital" },
  },
  {
    id: "run_pills", title: "Good to the Last Drop", from: "pdx_fence", cargo: "run_pills", every: 168, hours: 288, road: 72, proven: 2,
    to: "wa_logger_boss", toName: "the logging boss", at: "wa_forks", where: "at Forks, out on the Olympic Peninsula", label: "Take the coffee tin to the logging boss at Forks",
    ask: "Is there anything that needs to be a long way from here?",
    offer: "\"That does.\" The lamp-keeper nods at a coffee tin on the end of a shelf, by itself, like a child who's been sent out of the room. \"It belonged to a trucking firm. It's for a gentleman in the timber trade, who has a great deal of forest and not very many people. I don't care for it. I'd care for it less if it stayed here. It pays well. Things you don't care for do.\"",
    what: "\"It keeps you awake. It's extremely good at that. It isn't good at anything else.\"", hand: "I've got your coffee.",
    complete: "\"COFFEE!\" roars the boss, and shakes the tin by their ear, and the crew all look round, a bit too quickly. Then the boss shuts the hut door, and it turns out that they can talk quietly after all. \"We've got a hospital roof to cut before the rains. I've got nineteen people where I want sixty. I take them too, so you know. I don't give them anything I don't take.\" Close to, you can see that's true.",
    inside: { text: "White tablets, hundreds, each with a little cross on it. They don't smell of anything. You find you've counted them, which is a bit much, considering you haven't had one.", usd: 160 },
    wanted: ["council", "continuity", "rust_gang"],
    after: {
      "": { hours: 96, from: "the logging boss, at Forks", text: "\"WE'RE CUTTING EIGHTEEN HOURS. HOSPITAL ROOF AT PORT ANGELES IS ON AND IT'S A BEAUTY. LOST A FINGER, NOT MINE. HE SAYS HE DIDN'T FEEL IT TILL SUNDAY. SAME AGAIN IN A MONTH.\" Then, smaller: \"TELL ME IF YOU THINK I SHOULDN'T.\"" },
    },
    pays: { xp: 110, usd: 420, deed: "", misdeed: { text: "ran pills out to the logging camps", delta: -8 } },
  },
  {
    id: "run_cards", title: "Hymns, Ancient and Modern", from: "commons_printer", cargo: "run_cards", hours: 72, road: 0, proven: 1,
    to: "pdx_steward", toName: "the Square's steward", at: "pdx_pioneer_square", where: "on Pioneer Courthouse Square", label: "Take the hymn book to the steward of Pioneer Courthouse Square",
    ask: "Is this one finished?",
    offer: "\"It's finished when I say so.\" The printer squints at a hymn book, blows on the spine, and says so. \"There are thirty-one people on the Square who can't get into the clinic queue at the airport without a card, and can't get a card without saying where they came from. So. They like hymns now. Try not to be searched. I'd hate for some corporal to have it. He wouldn't know what he was looking at.\"",
    what: "\"Ration cards. Thirty-one, and I'd put any of them next to a real one. The real ones are slightly worse.\"", hand: "I was told you wanted some hymns.",
    complete: "The steward opens it at a hymn that isn't there, and shuts it again. \"Oh, they'll sing,\" they say. That evening you see them going from tent to tent with the clipboard, stopping a minute at each. At one a man takes the card, and reads it, and reads it again, and asks what it says. \"It says you're Raymond,\" says the steward. \"Can you be Raymond?\" He thinks he could.",
    inside: { text: "The middle's been cut out of every page, from Advent to Harvest. Thirty-one ration cards, with thirty-one names. The eagles all look faintly amused.", sealed: true, usd: 190 },
    wanted: ["continuity"],
    others: {
      reported: {
        who: "cont_clerk", hand: "I think you should see these. They're not yours.", opened: true,
        complete: "The registrar lays one beside one of their own, and looks from one to the other with both pairs of glasses. \"This is beautiful,\" they say. \"Of course I'll have to report it.\" They put them in a drawer, one at a time. They read each name as it goes in, not quite under their breath, and you can see it going into the count. \"Thirty-one,\" says the registrar. \"I hadn't got any of these.\"",
        pays: { xp: 60, usd: 150, items: ["ration_pack", "ration_pack"], standing: { continuity: 14, commons: -14 }, deed: "", misdeed: { text: "handed thirty-one people's names to the Continuity", delta: -16 } },
      },
    },
    after: {
      "": { hours: 60, from: "the Square's steward", text: "\"Thirty-one in the queue, thirty-one jabbed. One was asked to say the pledge, and sang 'Abide With Me'. They clapped. You should know the store ran out at number four hundred, and there were people behind with real cards. I'm not sure what I think about that. I thought you might like to not be sure too.\"" },
      reported: { hours: 60, from: "the registrar", text: "\"I'm told I'm to be commended. Twenty-two of them were found and have been given work and a bed, of course. I went to see. It's a warm room. One of them asked me how I'd known her name. Of course I said I couldn't say.\"" },
    },
    pays: { xp: 90, usd: 100, standing: { commons: 10, continuity: -5 }, deed: "got thirty-one people on the Square their cards" },
  },
  {
    id: "run_inventory", title: "Inventory", from: "cont_clerk", cargo: "run_envelope", hours: 240, road: 36,
    to: "wa_garrison_sergeant", toName: "Sergeant First Class Lindqvist", at: "wa_jblm_garrison", where: "in the garrison at Lewis-McChord", label: "Take the envelope to Sergeant Lindqvist at Lewis-McChord",
    ask: "You look as if you've something you don't want to send.",
    offer: "\"Of course not. It's only an inventory.\" The registrar squares the envelope to the edge of the table, and then does it again. \"It has to be at the garrison at Lewis-McChord by the end of next week, and the truck's gone in for its brakes, and one doesn't like to use the radio for, for inventories.\" They take one of the pairs of glasses off. \"You won't need to open it. Of course you won't. I only mention it.\"",
    what: "\"Quantities,\" says the registrar. \"Of course, one does get attached to them.\"", hand: "This is from the registrar in Portland. It's an inventory.",
    complete: "Lindqvist slits it, reads down it once, and initials the bottom. \"Fourteen,\" they say, in the office voice. They look at the second page rather longer. \"There's a child on this.\" They get out a pen, look at the door, and make some small alteration, and blow on it. \"Thirteen. Clerical error. You'll take a receipt for thirteen.\"",
    inside: { text: "It's an inventory of people. Fourteen names, with addresses, and beside each one, in type, COLLECT. A welder. Two nurses. A family in the Commons. The registrar has numbered them in ink, by hand, and beside number nine it says, very small, \"makes jam\".", sealed: true },
    others: {
      warned: {
        who: "commons_printer", hand: "It's a list. They're coming for these people. Some of them are yours.", opened: true,
        complete: "The printer reads it through the loupe, for the type, because that's easier. Then they read it again without. \"That's Dee,\" they say. \"That's Dee and the girls.\" You've never seen them run before. By midnight there are fourteen empty beds in Portland, and on the press there's an envelope, a very good one, with fourteen quite different things in it. \"Tents,\" says the printer. \"Cots. Kettles. Let them collect a kettle.\"",
        pays: { xp: 130, usd: 110, standing: { commons: 16, continuity: -12, council: 5 }, deed: "warned fourteen people that the Continuity was coming" },
      },
    },
    after: {
      "": { hours: 96, from: "the registrar", text: "\"Receipted, with thanks. Thirteen, it says. I've counted again, and it was fourteen when it left me, so I must have made an error, and I've never been so pleased to. They've been very well housed, the thirteen. Of course I went to look at the jam. It's just on a shelf. Somebody will have to eat it.\"" },
      warned: { hours: 96, from: "the registrar", text: "\"I'm to be asked some questions about an envelope. Of course I'll say it was sealed. I did want to tell you that somebody has left a jar of jam on my table, in the yard, in broad daylight, with no card. It's plum.\"" },
    },

    pays: { xp: 80, usd: 175, items: ["ration_pack"], standing: { continuity: 16, commons: -8 }, deed: "", misdeed: { text: "carried the Continuity's list of people to collect", delta: -12 } },
  },
  {
    id: "run_vaccine", title: "A Lunchbox", from: "cont_quartermaster", cargo: "run_vaccine", hours: 48, road: 3, proven: 1,
    to: "who_noemi_castellano", toName: "Noemi Castellano", at: "pdx_crystal_springs", where: "by the water at Crystal Springs", label: "Get the lunchbox to Noemi Castellano at Crystal Springs, while it's cold",
    ask: "How many are you short today?",
    offer: "\"I'm not short. I'm twelve over.\" The quartermaster looks at the figure as if it had been rude. \"Twelve doses, measles. They came up when I counted, and they came up again. If I write them down, they go in the reserve, and the reserve's for the reserve. There's a midwife down at Crystal Springs. She has eleven under one, and I expect she'd have a use for the other.\" They push a lunchbox across with a knuckle. \"I've subtracted it. It's a relief, honestly. I've been doing nothing but.\"",
    what: "\"Twelve doses. Two days, at that temperature. If you're stopped it's your sandwiches, and I've never met you, and I'd be shot. That isn't a figure of speech, it's in the binder.\"", hand: "Don't ask me who. There's twelve, and they've been kept cold.",
    complete: "Noemi opens it, and shuts it, and holds it against her chest with both arms. \"Get the bike,\" she shouts at nobody, and then gets it herself. You do the holding. It turns out to be mostly what's needed, somebody to hold a foot. They all scream, all eleven, one after another, all the way down Bybee. \"Listen to that,\" says Noemi. \"That's the sound of somebody being sixty one day.\" She gives you the twelfth.",
    inside: { text: "Twelve little bottles with grey caps, and a cheese sandwich, for cover. Somebody's cut the crusts off.", usd: 300 },
    wanted: ["continuity"],
    others: {
      returned: {
        who: "cont_administrator", hand: "Your quartermaster's giving these away. I thought you'd want to know.",
        complete: "Voss lifts out the sandwich, and looks at the crusts. \"Yes,\" they say. \"That would be how they'd do it.\" They write a line, and blot it. \"You'll think I'm going to have somebody shot. There are eleven people who can run that store, and ten of them would steal. I'll have to be told this was an audit, I think. You've just done an audit. Thank you.\" The twelve go back in the reserve. You see them log it. It's a very full reserve.",
        pays: { xp: 60, usd: 200, standing: { continuity: 16 }, deed: "", misdeed: { text: "took twelve children's vaccine back to the Continuity", delta: -16 } },
      },
    },
    after: {
      "": { hours: 72, from: "a quartermaster who's never met you", text: "\"Stock check today. Everything came out exactly right, which in this job is the most frightening thing there is. I had cheese for lunch. I don't know why I'm telling you that. Eleven, was it? And one over. Good. Good. That comes out.\"" },
      returned: { hours: 96, from: "Noemi Castellano", text: "\"There's measles on Bybee. Four of mine. I'm not asking you anything, love. I was told somebody had set off with something, and I've been stood at the gate a good bit, that's all.\"" },
      kept: { hours: 96, from: "Noemi Castellano", text: "\"There's measles on Bybee. Four of mine. I was told somebody had set off with something. If you've still got it, bring it, and I won't say a word about when.\"" },
    },
    pays: { xp: 130, usd: 45, standing: { continuity: -2 }, deed: "got a dozen babies their jabs" },
  },
  {
    id: "run_whisky", title: "Grade A Amber", from: "bc_gastown_trader", cargo: "run_whisky", every: 192, hours: 192, road: 60,
    to: "wa_innkeeper", toName: "the innkeeper", at: "wa_leavenworth", where: "at the inn in Leavenworth", label: "Take the maple syrup over the Line to the innkeeper at Leavenworth",
    ask: "What sells best over the Line?",
    offer: "\"Funny you should ask. Syrup!\" The trader pats a crate. \"Very big, syrup, down in the mountains. There's an inn there can't get enough. Now, the lads on the Line, lovely lads, they've got a rule about drink going south, since the thing at Sumas, with the ambulance. Not a problem for you. You've got syrup. If one of them wants to put it on a pancake, though, I'd discourage that.\"",
    what: "\"Rye. Eight years old. It's older than some of the soldiers.\"", hand: "Your maple syrup's here, all the way from Gastown.",
    complete: "\"Ach! Ze zyrup!\" roars the innkeeper, and pulls a cork with their teeth, and then goes a bit quiet, and for a moment hasn't any accent at all. \"My dad drank this,\" they say. \"Spokane. Friday nights.\" Then there's a fist on a table and half the town comes in. They dance till the lamps go out. You do too. It's the rule.",
    inside: { text: "Rye whisky. It isn't even trying to be syrup, once you've got the lid off.", items: { rye_whiskey: 5 } },
    wanted: ["canada", "rust_gang"],
    pays: { xp: 90, usd: 370, items: ["camp_ale"], standing: { canada: -2 }, deed: "" },
  },
  // ---------- The heartland ----------
  {
    id: "run_blankets", title: "Shrinkage", from: "cont_warrant", cargo: "run_blankets", hours: 96, road: 0,
    to: "who_agnes_merrow", toName: "Agnes Merrow", at: "church", where: "at St. Brigid's, in Echo", label: "Take the lost bale to Agnes Merrow at St. Brigid's",
    ask: "Do you ever lose anything out of here?",
    offer: "\"Lose.\" The warrant officer moves a pawn, and looks at it. \"No. It's two years, and I've never lost a teaspoon. I'm told that in a depot this size you'd expect a bale a year, though. Shrinkage. There's a column for it. It's been empty, and it looks odd.\" They get up, in their slippers, and stand next to a bale of blankets with their back to it. \"There's a lady keeps a church, I believe, and it's got a cold floor. I'm going to look at this wall for a bit.\"",
    what: "\"I couldn't say. I'm looking at the wall.\"", hand: "I found some blankets. Nobody's lost them.",
    inside: { text: "Twenty-four wool blankets, never unfolded. There's a chess problem tucked in the middle one. White to move, and mate in three.", items: { wool_blanket: 2 }, usd: 90 },
    wanted: ["continuity", "rust_gang"],
    complete: "Agnes Merrow runs her finger round the edge of the hole in the plastic. \"An eagle,\" she observes. \"How careless of somebody.\" She has them out along the pews by dark, with a corner turned down on each, like a hotel. The slip of paper she keeps. She frowns at it all through the evening, and you hear her say, \"Oh, you old devil. The bishop.\"",
    after: { "": { hours: 72, from: "the warrant officer at Depot Nine", text: "\"A card came. No name on it. It said, 'Bishop takes, check. King moves. Knight, and good night. Is that really the best you can do?' I've put twenty-four down under shrinkage. I've been thinking that for two years I'd expect it to be forty-eight.\"" } },
    pays: { xp: 65, usd: 45, standing: { continuity: -3 }, deed: "brought blankets to St. Brigid's" },
  },
  {
    id: "run_fish", title: "Fish Don't Clink", from: "who_solomon_reed", cargo: "run_fish_box", hours: 96, road: 5,
    to: "hl_pilar", toName: "Pilar the dispatcher", at: "i_rest_stop", where: "at the rest stop on the interstate", label: "Take the box of fish to Pilar at the rest stop",
    ask: "What are you wrapping so carefully?",
    offer: "\"A recipe,\" says Solomon, laying a trout over something wrapped in oilcloth. \"You take a road with bad men on it. You take a woman who means to put trucks down that road, with folk in them, and she's got a list of every one. You add this. You cover it over with fish, and you let it sit.\" He looks at you through the smoke. \"I was a deacon. I've thought about it a good deal. I'd be obliged if you'd carry it before I think any more.\"",
    what: "\"Trout, on the top. Under the trout is what the trout's there for.\"", hand: "There's fish for you, from Solomon. You'll want to look under the fish.",
    inside: { text: "Two layers of trout. Under the trout, in oilcloth, five revolvers and a sock full of rounds. Everything's going to smell of alder for years.", items: { sw_686: 1, reed_smoked_fish: 3 } },
    wanted: ["continuity", "rust_gang"],
    complete: "Pilar has them out, checked, tagged and against five names before you've got the lid down. \"One a truck. Front seat, passenger side, and never the driver.\" Then she stops, with the last one in her hand, and it seems to get heavier. \"I dispatched groceries,\" she says. \"Eleven years. The worst thing that ever happened to anyone was a yogurt.\" She writes it on the list, between the water and the spare tire.",
    others: {
      surrendered: {
        who: "cont_warrant", hand: "There's guns under this fish. I don't want to be the one who brings them.",
        complete: "The warrant officer lifts a trout by the tail, and lays it to one side, and then another. \"Oh dear,\" they say. The guns go in a locker with a tag on. It's the first thing they've taken in for two years, and they fill in the form with something like pleasure. Then they look at the road, where the trucks will be. \"They'll go anyway, won't they,\" they say. \"She's got a list.\" They cook you the fish.",
        pays: { xp: 60, usd: 60, items: ["reed_smoked_fish", "reed_smoked_fish"], standing: { continuity: 10 }, deed: "handed in five guns at Depot Nine" },
      },
    },
    after: {
      "": { hours: 96, from: "Pilar the dispatcher", text: "\"Truck two was stopped at mile 14, 06:40, by three with bats. The passenger held it up like we'd practised, and they stepped back. 06:42, moving. Two minutes. Then I got a report at 19:00, truck four, passenger seat, a lad cleaning it. He's lost the hearing on that side. So it's one each way. I don't know what column that goes in.\"" },
      surrendered: { hours: 96, from: "Pilar the dispatcher", text: "\"Truck two was stopped at mile 14, 06:40, by three with bats. They took the load, and the boots off everyone. 09:15, walked in. Nobody hurt, not to speak of. I'd been told to expect some fish.\"" },
    },
    pays: { xp: 85, usd: 90, deed: "", misdeed: { text: "carried guns under a box of fish", delta: -3 } },
  },
);
