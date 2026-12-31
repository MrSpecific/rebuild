// Shorter jobs: one thing to find out, and something to decide about it.

import { npc } from "../factions/people";
import { clue, find, learn, outcome, type Mission } from "./kit";

const CUP = "ms_one_tin", GOAT = "ms_beatrice_at_large", GUEST = "ms_still_signed_in", TRACKS = "ms_five_toes", SCALE = "ms_the_spring_slipped", LAMP = "ms_a_lamp_for_the_road";
const shows = (mission: string, ending: string, desc: string) => ({ when: `flag:${outcome(mission)}=${ending}`, desc });

export const ERRAND_MISSIONS: Mission[] = [
  {
    id: CUP, title: "One Tin", giver: "who_constance_ibarra", back: "Constance Ibarra is in Sellwood Antique Row.",
    ask: "Is there anything I could take back to somebody?",
    pitch: '"A cup." Constance Ibarra takes it down from the shelf behind her. "Silver, for a christening. IMOGEN, round the rim. A girl brought it in, the first winter, and I gave her one tin for it. I had a shed full of tins. She\'d be about twenty now. Somebody told me there\'s a Imogen mending shoes on Hawthorne. I\'ve got as far as the bridge three times. Would you?"',
    yes: "I'll take it to her.", offer: '"Don\'t make a speech for me. Just see that she has it."', status: '"Hawthorne Boulevard. She mends shoes, they say."',
    steps: [[learn(CUP, "met", "pdx_hawthorne_blvd", "Take the cup to Imogen on Hawthorne Boulevard"), '"She mends shoes on Hawthorne. If it isn\'t her, bring it back. If it is her, don\'t."']],
    people: [{ id: "who_imogen_oakes", at: "pdx_hawthorne_blvd", where: "at the shoe bench on Hawthorne Boulevard", name: "Imogen Oakes", words: ["cobbler", "shoemaker", "imogen"],
      desc: "A young woman on a low stool with a boot upside down between her knees and a row of tacks in her mouth. She looks at your shoes first, and then at you.", stats: [13, 11, 13, 12, 13], services: ["repair"],
      persona: { version: 1, speech: "terse", likes: ["repairing", "coffee"], dislikes: ["pressure"], values: ["honesty"], history: [] },
      idle: ["taps a heel on, four tacks, no wasted ones", "holds a boot up to the light and looks through it", "lines up odd shoes to see if any of them make a pair"],
      day: [[7, 12, "stripping the soles off a pair of boots"], [12, 18, "tapping tacks into a heel"], [18, 22, "sorting odd shoes by size"], [22, 7, "waxing thread by a candle"]],
      voice: "Short, level, not unkind. Says a hard thing the way she'd tell you the time. She/her.",
      summary: "Mends shoes on Hawthorne. Sold her christening cup for a tin of soup, the first winter.",
      past: ["Was fifteen when the power went, and looking after two small cousins.", "Learned shoes from a man on Belmont who paid her in lunches.", "Has never thrown away an odd shoe."],
      wants: ["good leather"], fears: ["owing anybody"],
      hello: ['"Sit. Which one\'s leaking?"', '"Don\'t take it off yet, let me see you walk."'], warm: '"You again. Good. Give me the left one."', cold: '"I\'m busy," she says, through the tacks.',
      story: ["How did you learn to do this?", '"Ours wore out. I took one apart to see how it went. Then somebody saw me do it and gave me theirs."'],
      secret: ["Do you ever think about the first winter?", '"I think about how good I was at it. I was fifteen, and I could tell you what anything was worth in tins. I\'m glad I\'ve forgotten."', 4],
      chat: [["Is there much work?", '"Everyone walks now."'], ["What are the odd ones for?", '"People with one foot. And people with two who lost one shoe. You\'d be surprised."']],
      topics: [[["cup", "imogen"], '"It was my grandmother\'s name first. She paid for the engraving."'], [["leather", "soles"], '"Tires are better than leather. Don\'t tell anyone, I charge the same."']] }],
    words: [{ who: "who_imogen_oakes", ask: "I think this cup is yours.", clue: "met", says: 'She takes the tacks out of her mouth, one at a time, before she touches it. "One tin. Cream of celery. It did the three of us two days." She turns it over. "I hated her for about a year. Then I had things to trade, and somebody came to me with a ring, and I heard myself offer." She gives you the cup back. "I don\'t want it. Tell her that. Or don\'t. You\'ve seen her, I haven\'t."',
      replies: [
        ["She thinks about it every day.", 1, '"Good," says Imogen Oakes. She puts a tack back between her lips, and takes it out again. "No. That isn\'t what I mean. Tell her she can stop."'],
        ["Are you sure?", 0, '"I drink out of a jar. It holds more." She has already picked up the hammer.'],
      ] }],
    ends: [
      { text: "She doesn't want it. She said the tin did three of them two days.", answer: '"Two days," says Constance Ibarra. "Three people." She does the sum, you can see her do it. "I\'d had nine that week. I threw one out because it was dented."', complete: "She puts the cup in the window with a tag on it: IMOGEN. NOT MINE TO KEEP. Then she goes out to the shed, and comes back with something for you, and won't say what she paid for it.",
        rewards: { xp: 100, scrap: 15, items: ["iron_skillet"], deed: "tried to give a christening cup back", later: { hours: 40, from: "Constance Ibarra, in Sellwood", text: "I took her a pair of boots to mend. I didn't say who I was. She said, 'You're the cup,' and charged me double. I have never been so pleased to be cheated." } } },
      { ending: "kept", text: "She has it. She was glad to get it back.", answer: '"Was she?" Constance Ibarra\'s hand goes to the empty place on the shelf, and stays there. "Well. Good. Eighty to go."', complete: "You've still got the cup in your bag. You leave it on the counter at the bakery on the corner, where somebody can use it. Constance crosses a line out of her ledger and hums for the rest of the day.",
        rewards: { xp: 80, scrap: 15, items: ["iron_skillet"], deed: "", later: { hours: 40, from: "Constance Ibarra, in Sellwood", text: "I stopped for tea at the bakery on the corner, and I was given a cup I knew. You might have told me. I'd have done the same, darling, that's what worries me." } } },
      { ending: "boots", who: "who_imogen_oakes", text: "Then let her pay what it was worth. What do you need?", answer: "Imogen Oakes thinks about it properly. \"Leather. She's got saddles in there she'll never sell.\" She looks at the cup again. \"Not as a sorry. As a price. Tell her it was a bad trade, and this is the rest of it.\"", complete: "Two saddles go up to Hawthorne on a handcart. A ledger line in Sellwood gets a second entry, in a different pen: PAID. Imogen drinks her coffee out of the cup, because it's a cup.",
        rewards: { xp: 110, scrap: 10, items: ["leather_strip", "leather_strip", "leather_work_boots"], deed: "settled an old bad trade", later: { hours: 40, from: "Imogen Oakes, on Hawthorne", text: "She sent the saddles with a note that went on for two pages. I read the first line. It's good leather. If yours leak, come by. You don't owe me for it." } } },
    ],
  },
  {
    id: GOAT, title: "Beatrice at Large", giver: "who_casimir_bright", back: "Casimir Bright is at the market at Jamison Square, NW 10th and Johnson.",
    ask: "Where's Beatrice today?",
    pitch: '"Ah. Lot one, a goat, brown and white, of independent views." Casimir Bright lowers his voice. "She\'s been gone since Sunday. She goes out, but she comes back. Try Kearney, she had an understanding with a hedge there. If you find her, she\'ll walk with you, if you don\'t hurry her. There\'s a fee. She\'s worth a Rothko, that\'s a matter of record."',
    yes: "I'll look for her.", offer: '"Going, going," says Casimir. "Bring her back before I have to say the rest."', status: '"Up Kearney, around Thirteenth. Listen for chewing."',
    steps: [
      [learn(GOAT, "found", "pdx_x_w_13th_kearney", "Look for Beatrice up on Kearney"), '"Kearney, around Thirteenth. She\'s fond of the vines."'],
      [{ type: "escort", who: "ms_goat", to: "pdx_x_w_10th_johnson", label: "Walk Beatrice back to Jamison Square", arrive: "Beatrice walks into the market as if she'd called the meeting, and eats a price tag." }, '"Bring her home. Don\'t hurry her."'],
    ],
    lost: "Beatrice is dead. Casimir will have to be told.",
    walkers: { ms_goat: npc("Beatrice", ["beatrice", "goat"], "A brown and white goat with one bent horn and yellow eyes, wearing a brass lot number on a ribbon.", { hp: 12, maxHp: 12, str: 9, agi: 14, end: 12, wits: 11 }, { temper: "passive", role: "livestock", threatResponse: "flee" }, { attrs: { weight: 55 } }) },
    things: { pdx_x_w_13th_kearney: [{ name: "the stable yard", keywords: ["stable yard", "yard", "goat pen"], desc: "Behind the loft building there's a yard with a pen made of bed frames. There's fresh straw in it.",
      states: [shows(GOAT, "lend", "Behind the loft building there's a pen made of bed frames, and a sign in crayon: BEATRICE, MORNINGS ONLY."), shows(GOAT, "plain", "Behind the loft building there's an empty pen made of bed frames, and a clean pail turned upside down.")],
      actions: [
        find(GOAT, "found", { verbs: ["search"], label: "Look in the stable yard", text: "Beatrice is in the pen, looking comfortable. A girl of about ten is milking her into a pail, and a woman is standing at the back door with a baby. \"She just walked in,\" the woman says. \"On Sunday. We thought somebody'd come. I kept saying, one more day.\" The baby's cheeks are pinker than hers are. \"She's got a number on. She's somebody's, isn't she?\"", repeatText: "Beatrice is in the pen. The girl has the pail behind her back." }),
        { verbs: ["fetch"], label: "Lead Beatrice out of the pen", when: `job:${GOAT},flag:${clue(GOAT, "found")}`, joins: GOAT, text: "The girl opens the pen herself. She takes the ribbon off, brushes it, and ties it back on. Beatrice comes along as though it had been her idea." },
      ] }] },
    ends: [
      { text: "Sold, to the gentleman with the hedge.", answer: '"Sold!" says Casimir Bright, and has to turn away and do something to a saucepan. "Not a mark on her. Somebody\'s brushed her. Who brushed you, madam?"', complete: "He pays up without haggling, which worries you both. Beatrice looks east, toward Kearney, for most of the afternoon.",
        rewards: { xp: 90, scrap: 30, items: ["tillamook_cheese"], deed: "brought Casimir Bright's goat home", world: { key: outcome(GOAT), value: "plain", rooms: ["pdx_x_w_13th_kearney"] }, later: { hours: 30, from: "Casimir Bright, at Jamison Square", text: "Lot one has gone again. I followed her. You might have mentioned the baby. I've bought a bucket." } } },
      { ending: "lend", text: "There's a baby on Kearney who's been living on her milk. Lend her out, mornings.", answer: 'Casimir Bright opens his mouth, and no adjectives come out. "Lend," he says. "I\'ve never lent a thing in my life. What does one charge?" He looks at the goat. "Nothing. I see. How very uncomfortable."', complete: "From then on Beatrice walks to Kearney every morning by herself, and is back by noon. Casimir has it announced at the market as an 'exclusive arrangement'.",
        rewards: { xp: 110, scrap: 10, items: ["tillamook_cheese", "tillamook_cheese"], standing: { commons: 3 }, deed: "got a goat lent to a family that needed the milk", world: { key: outcome(GOAT), value: "lend", rooms: ["pdx_x_w_13th_kearney"] }, later: { hours: 30, from: "Casimir Bright, at Jamison Square", text: "They sent me a cheese. It's dreadful. I've told everybody it's the finest north of Burnside and I sold a slice for a lamp. I gave them the lamp. I don't know what's happening to me." } } },
    ],
  },
  {
    id: GUEST, title: "Still Signed In", giver: "who_bartholomew_crane", back: "Bartholomew Crane is on the door at Big Pink.",
    ask: "Is there anyone still signed in?",
    pitch: '"One guest, friend. Miss Osterberg, thirtieth floor, accounts." Bartholomew Crane doesn\'t need to look in the book. "I carried eleven people down that night. I took the nearest first. When I went up for her, she had already died. I\'ve never been able to go through her desk. The stair past twenty-eight isn\'t safe now, so I had her desk brought down that far, and stopped. If there\'s something there that ought to go to somebody, I\'d be obliged if you\'d bring it down."',
    yes: "I'll go up.", offer: '"Count out loud, if you would. I\'ll be listening."', status: '"The twenty-eighth floor. Her desk is by the window."',
    steps: [[learn(GUEST, "desk", "pdx_big_pink_f28", "Look through Miss Osterberg's desk on the 28th floor"), '"Twenty-eight. By the window. Take your time on the stairs."']],
    things: { pdx_big_pink_f28: [{ name: "Miss Osterberg's desk", keywords: ["osterberg", "desk", "miss osterberg's desk"], desc: "A plain desk by the window, out of place among the dark wood. Somebody has put a dust sheet over it, and folded the corners.",
      actions: [find(GUEST, "desk", { verbs: ["search", "open"], label: "Look through Miss Osterberg's desk", text: "Pencils, a plant that has died very neatly, and a tin of coffee with B. CRANE, LOBBY on the lid. Under the blotter there's a note, dated that night. \"To whoever comes. I have a bad heart and thirty flights is out of the question, so I told Mr. Crane there was a man on thirty-one who was hurt. There isn't. It will take him past the others, and he won't stop to argue with me. Please don't tell him. He'd mind.\"", repeatText: "A tin of coffee, and a note that asks you not to tell him." })] }] },
    ends: [
      { text: "She left this. She sent you to the others on purpose. She asked us not to tell you.", answer: 'Bartholomew Crane reads it standing up. "I looked for that man," he says, after some time. "On thirty-one. I called out. I thought I\'d failed two of them."', complete: "He opens the book, finds the line, and writes the time in the last column. His hand is quite steady. Then he holds the door for nobody at all, and lets it close. \"Good night, Miss Osterberg,\" he says.",
        rewards: { xp: 110, scrap: 15, items: ["pdx_coffee", "headlamp"], deed: "", later: { hours: 40, from: "Bartholomew Crane, at Big Pink", text: "I have been angry with her for three days, friend, which is not a thing one expects. She decided it for me, you see, and never asked. I'd have carried her. I believe I'd have died of it on the nineteenth floor. She was very good at sums." } } },
      { ending: "coffee", text: "There was a tin of coffee with your name on it. That's all.", answer: 'He takes the tin in both hands. "She brought me one every morning," says Bartholomew Crane. "I never knew she\'d bought it specially."', complete: "He makes two cups, and leaves one on the desk by the book. She's still signed in. You put the note back under the blotter the next time you go by, because it did say please.",
        rewards: { xp: 100, scrap: 15, items: ["pdx_coffee", "headlamp"], deed: "", later: { hours: 40, from: "Bartholomew Crane, at Big Pink", text: "I shall make the tin last the winter. I wonder, friend, whether that was all there was. You came down very quietly, and you'd counted out loud all the way up. You needn't answer. I expect she had her reasons, and you have yours." } } },
    ],
  },
  {
    id: TRACKS, title: "Five Toes", giver: "who_duncan_abernathy", back: "Duncan Abernathy is by the duck pond in Laurelhurst Park.",
    ask: "Do you want somebody to look into those tracks?",
    pitch: '"Would you? I\'m, ah, not good at night." Duncan Abernathy opens the ledger. "Something comes to the pond after dark. Five toes. But the count hasn\'t gone down. It\'s gone up. By one, on three separate occasions. I can\'t have that. If I can\'t explain a duck, I can\'t explain any of them."',
    yes: "I'll find out what it is.", offer: '"Thank you. If it\'s dangerous, please don\'t be brave. There\'s no column for it."', status: '"They start by the mud at the bandstand. Five toes. I\'ve measured one."',
    steps: [
      [learn(TRACKS, "prints", "pdx_laurelhurst", "Look at the tracks by the duck pond"), '"By the bandstand, in the mud."'],
      [learn(TRACKS, "box", "pdx_laurelhurst", "See what's under the bandstand"), '"Under the bandstand? I\'ve, ah, never looked under it."'],
    ],
    things: { pdx_laurelhurst: [
      { name: "the tracks", keywords: ["tracks in the mud", "prints", "footprints", "mud"], desc: "There's a line of prints in the mud between the pond and the bandstand. Whatever it is comes and goes the same way every night.",
        actions: [find(TRACKS, "prints", { verbs: ["search"], label: "Look closely at the prints", text: "Five toes, and a heel, and no claws. They're about as long as your hand. It's a child, with no shoes on. The prints go down to the water carrying something, because they're deep, and come back light. They stop at a loose board under the bandstand.", repeatText: "A child's bare feet, going to and from the bandstand." })] },
      { name: "the loose board", keywords: ["loose board", "board"], desc: "One of the boards round the foot of the bandstand has been taken off and put back many times.",
        actions: [find(TRACKS, "box", { after: "prints", verbs: ["pry", "open"], label: "Look behind the loose board", text: "There's a nest of blankets, a jar with a candle in it, and four duck eggs wrapped in a sock. A boy of eleven or so is sitting next to them, with his arms round his knees. \"I ate one,\" he says. \"The first winter. It was under my coat and he saw me and he put down 'fox'. So I'm doing five. I hatch them and I put them in. I've done three.\" He looks at your hands. \"It's one for the one, and four because he didn't tell.\"", repeatText: "Four duck eggs, in a sock. \"I've done three,\" the boy says." })] },
    ] },
    ends: [
      { text: "It's Mrs. Doyle's boy. He's been hatching ducks to pay you back for the one.", answer: 'Duncan Abernathy takes off his glasses, and cleans them, and puts them on again, and they\'re no better. "I put, ah, \'fox\'," he says. "I thought that would be the end of it for him. I didn\'t think he\'d go on carrying it."', complete: "He turns back to the soft page and crosses out 'fox'. He writes, 'One, to T. Doyle. Repaid, with interest.' Then he goes and stands by the bandstand, and says, rather loudly, that he could use an assistant, and that there'd be boots.",
        rewards: { xp: 100, scrap: 12, items: ["pdx_hazelnuts", "school_bag"], deed: "", later: { hours: 40, from: "Duncan Abernathy, at Laurelhurst Park", text: "He started on Monday. He has found two errors, both mine. The count is one hundred and eighteen. He sleeps at our place now, on the, ah, understanding that it's for the ducks." } } },
      { ending: "fox", text: "It's a fox. It's bringing them back.", answer: '"A fox," says Duncan Abernathy. He looks at you, and at the bandstand, and picks up his pen. "I see. Yes. I\'ve had, ah, dealings with that fox."', complete: "He writes it down: 'Fox. Plus one.' Then he goes to his lunch bag and takes out half a sandwich, and puts it on the bandstand steps, and tells you, quite firmly, that foxes like cheese.",
        rewards: { xp: 100, scrap: 12, items: ["pdx_hazelnuts"], deed: "", later: { hours: 40, from: "Duncan Abernathy, at Laurelhurst Park", text: "The fox has now returned five. The sandwiches are being eaten. This morning there was a note on the step, and it said 'even'. I've left out a pair of boots. I have entered them under feed." } } },
    ],
  },
  {
    id: SCALE, title: "The Spring Slipped", giver: "who_rogelio_mendez", back: "Rogelio Méndez is at the market in Pasco.",
    ask: "Does anybody check the scales?",
    pitch: '"You\'re the first one to ask." Rogelio Méndez looks round to see who\'s near. "Last season I found the scale was reading short. A pound in every ten. I fixed it at night, and I told everyone the spring had slipped. It hadn\'t. I know who did it. This week the crates look light to me again, and I don\'t trust my own eyes, because he\'s my friend. Weigh one for me. You don\'t know anybody here."',
    yes: "I'll weigh one.", offer: '"Take a crate off the asparagus line. Use the store scale, and then find something you know the weight of."', status: '"The crew\'s scale, under the market roof. Check it against something honest."',
    steps: [
      [learn(SCALE, "weighed", "wa_pasco", "Check the crew's scale in the Pasco market"), '"The scale\'s under the roof, at the end. Check it against something honest."'],
      [learn(SCALE, "chuy", "wa_pasco", "Find out who has been at the scale, and why"), '"Then somebody\'s been at it. Watch who comes to look at it."'],
    ],
    things: { wa_pasco: [{ name: "the crew's scale", keywords: ["scale", "scales", "crew's scale"], desc: "A big hanging scale at the end of the market, where every picker's crates get weighed. What it says is what they're paid. Somebody has painted THE SCALE IS THE BOSS on the beam.",
      states: [shows(SCALE, "plain", "A big hanging scale at the end of the market. There's a second, smaller scale beside it now, and a sign: CHECK IT YOURSELF."), shows(SCALE, "quiet", "A big hanging scale at the end of the market, with a brand new spring in it.")],
      actions: [
        find(SCALE, "weighed", { verbs: ["use", "search"], label: "Check the scale against a full water jug", text: "A gallon of water weighs a bit over eight pounds, wherever you are. The scale says seven and a half. You turn the hook over. A sliver of lead has been pushed up inside the housing, where it leans on the spring. It's been filed smooth, by somebody who took trouble over it.", repeatText: "There's a sliver of lead in the scale." }),
        find(SCALE, "chuy", { after: "weighed", verbs: ["watch"], label: "Wait and see who comes to look at the scale", text: "Toward evening a heavy man with a bad knee comes and puts his hand up inside the housing. When he sees you he doesn't run. \"Chuy,\" he says. \"The clerk.\" He takes the lead out and shows it to you. \"There's nine who can't pick anymore. Backs, and lungs, from the spray. The vote was a share if you pick, and nothing if you don't. Six hours we voted. So I take a little off everybody, and I carry it round to the nine at night. I never kept a stalk of it.\" He thinks. \"Rogelio never asked me why. He just fixed the spring.\"", repeatText: "Chuy takes a little from everyone, for the nine who can't pick." }),
      ] }] },
    ends: [
      { text: "It's Chuy. He's feeding the nine who can't pick anymore. Put it to the vote again.", answer: '"The nine." Rogelio Méndez sits down on a crate, which he\'s told everybody not to do. "I never asked him why. I thought I knew why." He gets up again. "Six hours, last time. All right. Somebody had better cook."', complete: "It takes eight hours. Chuy is called a thief, and called worse, and then an old woman with a cough stands up and says what he brought her, and when. The nine get a share, by eleven votes. Chuy doesn't get to be the clerk.",
        rewards: { xp: 120, scrap: 15, items: ["onion", "potato", "potato"], standing: { council: 5 }, deed: "found out why Pasco's scale was short", world: { key: outcome(SCALE), value: "plain", rooms: ["wa_pasco"] }, later: { hours: 40, from: "Rogelio Méndez, in Pasco", text: "Two crews have left to work somewhere the share's bigger. The rest of us are fine. Chuy picks now. He's terrible at it, with that knee. I take the row next to his. We don't talk about it, but we talk." } } },
      { ending: "quiet", text: "The spring slipped again. You might want to put in a new one.", answer: '"Again," says Rogelio Méndez. He looks at you for longer than he needs to. "And if I ask you what made it slip?" You can see him decide not to. "A new spring, then."', complete: "The new spring goes in, and the scale tells the truth. A week later there's a box by the market gate that says FOR WHOEVER. It's never full, and it's never empty. Chuy limps past it every night with a sack.",
        rewards: { xp: 100, scrap: 20, items: ["onion", "potato"], deed: "", world: { key: outcome(SCALE), value: "quiet", rooms: ["wa_pasco"] }, later: { hours: 40, from: "Rogelio Méndez, in Pasco", text: "One of the old ones died on Sunday. I went to the house, and there was a sack of our onions in it, and I counted back. I know what you found. I ought to have asked you. I ought to have asked him." } } },
    ],
  },
  {
    id: LAMP, title: "A Lamp for the Road", giver: "who_ephraim_stone", back: "Ephraim Stone is in the Vista House at Crown Point.",
    ask: "Does anybody still come up by your lamp?",
    pitch: '"Two or three a week. They see it from the turn below, and they make for it." Ephraim Stone has stopped smiling. "Only, on Thursday somebody saw it and didn\'t arrive. And there was one the week before. I heard them call out, folks, and I went down with a lantern, and there was nobody there. Would you go out to the wall and see what you can see? I\'ve only ever looked at this from the inside."',
    yes: "I'll go and look.", offer: '"Mind the wind. It\'s stronger than it looks, and it looks strong."', status: '"The stone wall, outside. You can see the turn from there."',
    steps: [[learn(LAMP, "blind", "gorge_crown_point", "Look for signs of trouble at the turn below Crown Point"), '"It\'s right outside. Look down at the turn."']],
    things: { gorge_crown_point: [{ name: "the turn in the road", keywords: ["turn", "bend", "road below"], desc: "Below the wall the old highway makes its last turn before the Vista House. It's where you'd first see the lamp, coming up from the west.",
      states: [shows(LAMP, "plain", "Below the wall the old highway makes its last turn. There's a lantern hanging there now, on a post, and a bench, and somebody usually sitting on it."), shows(LAMP, "dark", "Below the wall the old highway makes its last turn. At night you can't see anything from it at all.")],
      actions: [find(LAMP, "blind", { verbs: ["search", "climb"], label: "Climb down to the turn in the road", text: "Behind the rock at the turn there's a flattened place, with cherry pits and a pair of cut straps in it, and a good view of anybody who stops to look up. Everybody stops. You do it yourself. The light's so welcome that you'd have to be told to look anywhere else. Whoever sits here has worked that out. They haven't been here long, and they'll be back.", repeatText: "Somebody lies in wait here, for people who stop to look at the lamp." })] }] },
    ends: [
      { text: "Somebody's waiting at the turn, for people who stop to look. Put a watch down there.", answer: '"At my turn." Ephraim Stone puts his hat on. "Sixteen summers I told people to stop right there and look up." He\'s already getting a lantern down. "Then that\'s where the tour starts, from now on."', complete: "There are nine people sleeping in the basement, and four of them get up. By dark there's a post at the turn with a lantern on it, and somebody under it with a stick, stamping their feet. It's a cold place to stand. They do it in twos.",
        rewards: { xp: 110, scrap: 15, items: ["lamp_oil", "trail_mix"], deed: "made the road up to the Vista House safer", world: { key: outcome(LAMP), value: "plain", rooms: ["gorge_crown_point"] }, later: { hours: 40, from: "Ephraim Stone, at the Vista House", text: "They came back on Tuesday, folks, and we rushed them, and it was two brothers from Bridal Veil with one knife. They cried. One of them had been here before, to sleep. I gave them soup and sent them off. I don't know if I'll be sorry." } } },
      { ending: "dark", text: "Somebody's using your lamp to rob people. You'd be doing them a favor to put it out.", answer: 'Ephraim Stone looks at the lamp for a while. "I put it out once before," he says. "I found the tracks in the morning. They\'d come up as far as the turn, and gone back down."', complete: "He turns it down himself, until it's only a red thread, and then nothing. The Gorge is very big, all of a sudden. Nobody will be robbed at the turn, because nobody will stop there.",
        rewards: { xp: 100, scrap: 20, items: ["lamp_oil", "lamp_oil"], deed: "", world: { key: outcome(LAMP), value: "dark", rooms: ["gorge_crown_point"] }, later: { hours: 40, from: "Ephraim Stone, at the Vista House", text: "Nobody robbed this week, and nobody arrived. I sit with the lamp and I don't light it. If you're ever coming by after dark, folks, whistle, and I will." } } },
    ],
  },
];
