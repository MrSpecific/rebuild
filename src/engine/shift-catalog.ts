/**
 * The work there is, where it's done, and what comes up on a shift (rules: shifts.ts, guide: docs/WORK.md).
 *
 * To put work somewhere, add the room's id to `areas`. To add a kind, add an entry: it needs at least
 * as many tasks that can come up at any hour and in any weather as there are in a shift.
 */
import type { ShiftKind, ShiftTask, Way } from "./shifts";
import type { Skill } from "./types";

const way = (label: string, skill: Skill, fit: Way["fit"], good: string, bad: string, tool?: string): Way =>
  ({ id: label.toLowerCase().replace(/[^a-z]+/g, "_"), label, skill, fit, good, bad, ...(tool ? { tool } : {}) });
const task = (id: string, say: string, ways: Way[], when?: string): ShiftTask => ({ id, say, ways, ...(when ? { when } : {}) });

const BAR: ShiftKind = {
  id: "bar", name: "tend bar", words: ["bar", "bartending", "bartender", "drinks", "pub"],
  areas: ["pdx_music_hall", "or_lightship", "wa_cougar", "bh_brewhouse"],
  at: (a) => !a.outdoor && /^(?:The pub|The dragon bar)\b/.test(a.name),
  bosses: ["cellar_brewer"], boss: "the landlord", notice: "A spare apron hangs on a nail, for anyone who'll ⟦cmd|tend bar⟧.",
  start: "{boss} throws you an apron and a rag that was once a shirt.", room: "ties on an apron and gets behind the bar",
  great: [], end: "You hang up the apron. {boss} tips out the jar and counts it twice.",
  pay: 0.75, tips: { busy: "dusk|night" }, orders: true,
  tasks: [
    task("drunk", "The one at the end has had six, and slides the empty over for a seventh. It takes two goes to find the edge of the bar.", [
      way("Bring water, and ask about the family", "persuasion", 1, "There's a daughter in Astoria. There's a great deal about a daughter in Astoria. The water goes down without anybody mentioning it.", "\"I didn't ask for water.\" The whole room hears how much they didn't ask for water."),
      way("Say that's enough, and mean it", "coercion", 0, "You put your hand flat over the glass and wait. After a while they get their coat.", "They stand up to argue, and sit down again on the floor. It takes three people to sort out."),
      way("Pour the seventh", "sleight", -1, "You make it mostly water, and nobody's the wiser, least of all them.", "It's good money. Then they're asleep on the bar with their hand in the tip jar."),
    ]),
    task("water", "While the front's quiet you're handed a jug of water and a half-empty barrel. \"Just to stretch it. Nobody'll know.\"", [
      way("Say you'd rather not, and why", "persuasion", 1, "\"They'll know,\" you say. \"And then they'll go up the road.\" There's a long sigh, and the jug goes away.", "You're told whose name is over the door. The jug stays where it is, between you."),
      way("Stretch it, carefully", "cooking", 0, "You do it so well that somebody says it's better than last week. You don't enjoy that as much as you'd like.", "The first glass comes back over the bar. \"Did it rain in this?\""),
      way("Spill the jug", "sleight", 0, "Clumsy of you. You mop it up, very slowly, until everyone's forgotten.", "It goes over the floor, your feet, and somebody's dog."),
    ]),
    task("cards", "Two of the card players are on their feet. One has five cards in a four-card game.", [
      way("Get between them with a tray of drinks", "persuasion", 1, "It's hard to swing at somebody round a tray. By the time they've each got a glass, it's a story.", "You get between them. So does somebody's elbow. There goes the tray."),
      way("Take the cards off both of them", "sleight", 0, "You've got the whole deck in your apron before either of them has finished the sentence.", "You get half the deck. The other half goes up like pigeons."),
      way("Shout louder than they are", "coercion", 0, "It turns out you can be very loud. They sit. So does everyone else.", "Now there are three people shouting."),
    ]),
    task("tab", "Somebody in a wet coat finishes a bowl of soup, turns out both pockets, and puts what's in them on the bar: a button, and a bus ticket.", [
      way("Hand over a broom, and call it even", "persuasion", 1, "They do the whole floor, and the corners. They leave standing up straighter than they came in.", "They sweep about a yard of it, and then there's a draught where they were."),
      way("Pay for it out of your tips", "persuasion", 1, "\"Next time,\" you say. They look at the button for a moment, and leave it for you anyway.", "They won't have it, and then they will, and it's worse for both of you than the soup was worth."),
      way("Keep the coat until they've paid", "coercion", -1, "You get your money, from a friend of theirs, who counts it out without looking at you.", "\"In this weather?\" says somebody behind you, and a few people find they've finished their drinks."),
    ]),
    task("barrel", "The tap coughs twice and gives you foam. The next barrel's down a ladder, it weighs what you do, and there are nine people waiting.", [
      way("Walk it up on its rim, one rung at a time", "athletics", 1, "You come up out of the floor behind a barrel, to actual applause.", "It gets up the ladder in the end. So does your back, a bit after."),
      way("Rig a rope over the beam", "crafting", 1, "Two turns round the beam and it floats up like it's been wanting to.", "The knot holds. The beam has opinions.", "binding"),
      way("Tell a long story until somebody else goes", "persuasion", 0, "You're not even at the good part when two regulars get up and do it for you.", "It's a very long story. It doesn't help that it's about a barrel."),
    ]),
    task("song", "The room's gone flat. People are looking at their coats.", [
      way("Bang out a rhythm on the pans", "crafting", 1, "Somebody joins in with spoons. Somebody else, unfortunately, sings. Nobody goes home for an hour.", "You put a dent in the good pan. It clears the last of the conversation."),
      way("Light more candles and move people closer", "perception", 1, "Four tables become two. By the time the candles are down an inch, you can't hear yourself pour.", "You sit a couple down beside the person they came here to get away from."),
      way("Start a rumour", "persuasion", 0, "\"I'm not saying who,\" you say, to one person. You get to watch it go round the room.", "It gets back to you in four minutes, and it's about you now."),
    ]),
  ],
};

const FARM: ShiftKind = {
  id: "farm", name: "work on the farm", words: ["farm", "farming", "field", "fields", "farmhand", "harvest", "garden"],
  areas: ["pdx_sauvie_farms", "pdx_sauvie_stables", "school_courtyard", "cv_gardens", "bh_market", "gorge_corbett", "gorge_fruit_loop", "wa_woodland", "wa_vashon", "wa_puget_island",
    "wa_skagit_flats", "or_clatskanie", "or_banks", "or_tillamook", "or_independence", "or_parkdale", "or_mosier", "or_canby", "wa_sequim", "wa_monroe", "wa_wenatchee", "bc_abbotsford"],
  bosses: ["pdx_farmer", "orchard_keeper", "gorge_orchardist", "wa_orchardist", "herbalist"], boss: "the grower",
  notice: "There's a stack of empty crates and a row of borrowed gloves: anybody who'll do some ⟦cmd|farm work⟧ is welcome to a pair.",
  start: "{boss} hands you a pair of gloves, both left, and points you at the rows.", room: "pulls on a pair of gloves and goes to work in the rows",
  great: ["Somebody two rows over stops to watch how you did that.", "It's done before you've had time to resent it.", "You stand back and look at it. You're allowed to."],
  end: "You scrape your boots off at the gate. {boss} looks down the rows, and nods.",
  pay: 0.95, goods: ["potato", "egg", "apple", "carrot", "onion", "cabbage"],
  tasks: [
    task("dig", "A row of potatoes, end to end, before the light or the ground gets any worse.", [
      way("Go in from the side, well clear of the stems", "survival", 1, "They come up whole and pale, eight and nine to a plant, and you lay them along the row to dry.", "You put the fork through the first one, and the third one, and then you stop counting."),
      way("Go at it hard and fast", "athletics", 0, "You're done in half the time. Some of them are in halves too.", "You find out exactly how long the row is, about two thirds of the way along it."),
      way("Dig by hand", "perception", 0, "It's slow, but you don't miss one. You find a toy tractor as well.", "You're still on your knees at the first plant when somebody comes to see where you've got to."),
    ]),
    task("fence", "Something heavy has leaned on the fence, and the fence has given up. There's a goat looking at the gap.", [
      way("Splice the wire and brace the post", "building", 1, "You put a strut in on the downhill side. The goat tests it, and goes off to think.", "It'll hold until something looks at it.", "repair"),
      way("Move the goat first", "animals", 1, "You walk away with a turnip, as though you don't care, and there's a goat behind you. Then you do the fence in peace.", "You move the goat. The goat moves you."),
      way("Lash a pallet across it", "crafting", 0, "It isn't pretty. It isn't meant to be. It's shut.", "The goat stands on it, to see better."),
    ]),
    task("milking", "The cow's name is Senator. She's been waiting, and she'd like you to know it.", [
      way("Warm your hands and take it slowly", "animals", 1, "She lets her breath out, and then the milk. You lean your head on her side and nobody needs anything from you for ten minutes.", "Warm hands, wrong rhythm. She puts one foot carefully in the bucket."),
      way("Sing to her", "persuasion", 1, "She likes the slow ones. You get a full pail, and a request from the next stall.", "She's heard better. She's fairly sure she's trodden on better."),
      way("Tie her short and get on with it", "coercion", -1, "You get half a pail, and a look.", "The bucket goes one way and you go the other."),
    ]),
    task("prune", "Forty old fruit trees, all elbows. Every one of them wants something taken off.", [
      way("Take out the dead wood, then stop", "survival", 1, "You leave the shape the tree wanted. There's sky through the middle of it now.", "You stop, but not quite soon enough. The tree looks like a coat stand.", "blade"),
      way("Climb up and do the tops", "athletics", 0, "You can see the whole valley from up here. You do the tops, and then you just sit for a second.", "You take off one branch more than you should have. You were sitting on it."),
      way("Copy the tree next to it", "perception", 0, "Somebody good did that one, years ago. You follow them, cut for cut.", "It turns out nobody had done that one either."),
    ]),
    task("sort", "The harvest's in crates, and it has to be sorted: this week's, the winter's, and the pigs'.", [
      way("Turn every one over and press the ends", "perception", 1, "One soft one would have had the lot by January. You find four.", "By the third crate they've all got the same face."),
      way("Smell each crate", "survival", 1, "Sweet, sweet, sweet, sweet, no. It's at the bottom, and it's not on anybody's side.", "They all smell of crate."),
      way("Do it by size", "crafting", 0, "The crates look wonderful. It isn't what they asked for, but it stacks.", "The pigs get some beautiful big ones."),
    ]),
    task("seed", "Trays of seedlings, a thumb high, to be moved on into bigger pots. There are six hundred.", [
      way("Lift each one by a leaf, never the stem", "sleight", 1, "Lift, drop, firm, next. Somewhere in the third hundred your hands stop needing you.", "You're careful with the first fifty. After that some of them start to lean."),
      way("Set up a line, with everyone doing one thing", "persuasion", 1, "You put the talker in the middle. It's done by the end of the story.", "Everyone's got a better idea for the line. You end up with four lines and no pots."),
      way("Tip the tray out and work fast", "athletics", -1, "Most of them make it. Lettuce is more forgiving than people are.", "It's a heap of soil with some green in it."),
    ]),
    task("mare", "The mare's off her feed, and favouring a foot, and won't let anybody see it.", [
      way("Stand by her until she lifts it herself", "animals", 1, "A quarter of an hour, and then two hundred pounds of leg is in your lap. A stone, wedged in deep. She sighs like a door.", "You stand there a quarter of an hour. She stands there longer."),
      way("Feel down the leg for heat", "medicine", 1, "There: warm, just over the hoof. You poultice it, and she lets you, and rests her chin on your hat.", "You find the sore place. She lets you know at once."),
      way("Bribe her", "animals", 0, "Two apples and she'd sign anything. You get the stone out while she's chewing.", "She takes both the apples, and the foot stays where it is."),
    ]),
    task("ditch", "The rain's found the low corner, and the low corner has the onions in it.", [
      way("Cut a channel to the dike", "building", 1, "It takes a second to make up its mind, and then the whole pond goes down your ditch like it's late for something.", "You've moved the pond. It's round the cabbages now."),
      way("Get the onions up, now, wet or not", "athletics", 1, "You lay them out along the barn floor in the dry. They'll keep. You won't be dry till Thursday.", "You save about half, and one of your boots."),
      way("Bank it up with sacks", "crafting", 0, "It holds, more or less. More, on the left.", "The sacks were for the onions."),
    ], "wet"),
    task("frost", "It's dropping fast, and there's blossom, or seedlings, or something that can't take it.", [
      way("Light smudge pots down the rows", "survival", 1, "You walk up and down in the smoke all night, feeding little fires. In the morning everything's still green, and you smell like a ham.", "Half of them go out, and you can't tell which half until it's light."),
      way("Cover it with anything there is", "crafting", 1, "Sacks, sheets, a parachute, somebody's curtains. It looks like a ghost's washing day. It works.", "The wind gets under the first sheet, and then you're chasing all of it."),
      way("Sit up with it and hope", "perception", -1, "It stops just short. You did nothing, but you did it all night.", "You hope. It freezes."),
    ], "cold night"),
    task("fox", "The hens have all started shouting at once. Then they've all stopped.", [
      way("Get the lamp and go round behind", "stealth", 1, "Two green eyes, and then a brush going over the wall. You count the hens. You count them again. All there.", "You go round behind. So did it."),
      way("Make the worst noise you can", "coercion", 1, "You hit a bucket with a shovel and yell like the end of the world. Something leaves at speed.", "It's gone, and so are the hens, into every tree on the place."),
      way("Shut the coop and count", "perception", 0, "Twenty-two. There ought to be twenty-three. Then the last one walks past your foot, very casual.", "You count twenty-three. One of them, on reflection, had a tail."),
    ], "night"),
    task("hay", "The hay's cut and dry, and there's an anvil of cloud over the hills.", [
      way("Pitch it up as fast as the cart can take it", "athletics", 1, "The last forkful goes on, and the first drop lands on the back of your neck.", "You get most of it in. The rest gets washed."),
      way("Build the load, so it doesn't slide", "building", 1, "Corners first, then the middle to tie them. It goes down the lane like a house, and it doesn't lose a stalk.", "It slides. It slides very slowly, with you on top of it."),
      way("Cock it up in the field and thatch the tops", "survival", 0, "Forty little haystacks in hats. It'll shed whatever comes.", "They're the right shape for about a minute."),
    ], "day dry"),
  ],
};

const KITCHEN: ShiftKind = {
  id: "kitchen", name: "work in the kitchen", words: ["kitchen", "cooking", "cook", "dishes", "canteen", "mess"],
  areas: ["pdx_commons_kitchen", "pdx_shipyard_mess", "i_column_kitchen", "gorge_cascade_cafe", "bh_kitchen", "pdx_roller_rink", "i_rest_stop", "or_creamery", "bc_surrey_camp"],
  bosses: ["commons_cook", "council_storekeeper", "mex_cook", "preserves_cook", "or_cheesemaker"], boss: "the cook",
  notice: "They could always use another pair of hands for the ⟦cmd|kitchen work⟧.",
  start: "{boss} looks at your hands, sends you to wash them, and looks at them again.", room: "washes up to the elbows and gets to work in the kitchen",
  great: ["Somebody comes back with an empty bowl and just holds it out.", "The kitchen goes quiet, which is the best a kitchen can say.", "You catch the cook tasting it when they think you're not looking."],
  end: "The last pot goes up on its hook. {boss} hands you a towel, and then your money.",
  pay: 0.9, goods: ["bean_stew", "canned_soup", "dried_apples", "cooked_fish", "root_vegetable_stew"],
  tasks: [
    task("onions", "A sack of onions, a board, and a knife that's mostly handle.", [
      way("Put an edge on the knife first", "crafting", 1, "Ten strokes on the back of a plate. After that they fall open if you look at them.", "You take the last of the edge off it. You bruise the rest of the sack."),
      way("Find a rhythm and stay in it", "cooking", 1, "Half, half, down, across. You're through the sack, and you've only cried about the onions.", "You find a rhythm. Your thumb isn't in it."),
      way("Do it with your eyes shut", "sleight", -1, "It works. Don't tell anyone it worked.", "It doesn't work."),
    ]),
    task("salt", "Somebody's salted the big pot. Somebody else has salted it too. There are sixty people outside.", [
      way("Stretch it with potatoes and water", "cooking", 1, "Sixty becomes eighty, and it's good. There's an old lie about potatoes in there, but the water's real.", "Now there's twice as much of it."),
      way("Put something sour in", "cooking", 1, "A cup of vinegar and a stupid amount of cabbage. Someone asks what it's called.", "It's salty, and now it's angry."),
      way("Serve it with a lot of bread, and a straight face", "persuasion", 0, "\"Coast style,\" you say. They nod. They'd heard of it.", "Sixty people ask for water at once."),
    ]),
    task("dishes", "There isn't a clean bowl left in the building, and the queue's at the door.", [
      way("Boil the water, and do it properly", "survival", 1, "Steam to the ceiling. Your hands go the colour of ham, and nobody here gets sick this week.", "By the time it boils, they're eating out of their hats."),
      way("Get the front of the queue to help", "persuasion", 1, "\"You wash, you eat first.\" You've never seen people move like it.", "They help. You're four bowls down, and nobody saw anything."),
      way("Wipe them round and send them out", "sleight", -1, "Nobody's looked closely. You'd like to keep it that way.", "Somebody holds theirs up to the light, and says, \"That's my egg from Tuesday.\""),
    ]),
    task("short", "Twelve portions left. Twenty people. You've counted twice.", [
      way("Thin it, and say so", "persuasion", 1, "\"It's short tonight. Everyone gets the same.\" Two people at the front say they've eaten, and they're lying, and nobody says so.", "Everyone gets the same. Everyone's looked at everyone else's anyway."),
      way("Go through the shelves for anything at all", "perception", 1, "Half a sack of barley, behind the flour, dated the year you were twenty. It's fine. It's more than fine.", "One tin, no label. It's peaches. It's twenty people."),
      way("Serve the children first, and then see", "persuasion", 0, "Nobody argues. Afterwards there's a pan to scrape, and people stand round it together.", "There are more children than you'd thought, and one of them's got a beard."),
    ]),
    task("fire", "The fat's caught. It's a small fire, and it's thinking about it.", [
      way("Lid on, and wait", "cooking", 1, "It sulks, and goes out. You take the lid off a while later and there's a black ring, and no story to tell.", "You get the lid on. It's the wrong lid."),
      way("Carry it outside", "athletics", -1, "Nine steps, held out in front of you like a baby. You don't breathe till the tenth.", "You get as far as the door. The door will need painting."),
      way("Smother it with flour", "survival", -1, "It goes out, by luck. The cook explains to you about flour, at length.", "WHUMP. You're told about flour, afterwards, when you can hear."),
    ]),
    task("bread", "The dough's been in the warm since before dawn. It's looking at you over the edge of the bowl.", [
      way("Knock it back and shape it", "cooking", 1, "It sighs. You fold it over on itself and it holds, tight and round as a knee.", "You knock it back. It stays knocked."),
      way("Get the oven right before you touch it", "survival", 1, "You put your arm in and count to eight. Then the bread. It comes out singing, little cracks all over.", "You're so busy with the oven that the dough's climbed out."),
      way("Bake it as it is", "cooking", 0, "It's flat. You put rosemary on it and call it something.", "You could shoe a horse with it."),
    ]),
    task("supplier", "Somebody's at the back door with a side of meat under a sheet, at a very good price. They'd like to be paid now.", [
      way("Lift the sheet, and look at the feet", "survival", 1, "That's no sheep. You don't say so. You just look at them, till they put the sheet back.", "You look. It's got feet. You nod, as if that told you something."),
      way("Get the price down, and ask nothing", "bartering", 0, "It's half of a very good price. It's in the stew. You have the beans.", "They pack it up. \"Your loss,\" they say. You'll never know."),
      way("Ask which farm, by name", "persuasion", 1, "They name one. You know the people there. You watch them work out that you do.", "They've got a name ready, and a cousin, and a very long answer."),
    ]),
  ],
};

const DOCKS: ShiftKind = {
  id: "docks", name: "work on the docks", words: ["dock", "docks", "boats", "fishing", "nets", "fish", "deckhand"],
  areas: ["river_landing", "fish_market", "pdx_houseboats", "rb_quay", "or_astoria_waterfront", "or_astoria_cannery", "or_newport_bayfront", "or_garibaldi", "wa_ilwaco", "wa_westport_harbor",
    "wa_port_angeles", "wa_pike_place", "bc_steveston", "bc_inner_harbour"],
  bosses: ["pdx_skipper", "reedbank_chandler", "or_cannery_steward", "or_harbourmaster", "wa_market_master", "bc_harbour_master"], boss: "the dock boss",
  notice: "There's more to shift than there are people shifting it, and always ⟦cmd|dock work⟧ for anyone who asks.",
  start: "{boss} gives you an apron that can stand up by itself, and a hook.", room: "ties on a stiff apron and joins the hands on the dock",
  great: ["\"Done this before,\" somebody says. It isn't a question.", "A gull that's been watching you gives up and goes elsewhere.", "Somebody shifts over on the bench to make room for you."],
  end: "You hose yourself down off the edge. {boss} pays you at arm's length, on account of the smell.",
  pay: 1, goods: ["fish", "smoked_fish_pot", "reed_smoked_fish", "fish"],
  tasks: [
    task("unload", "Forty boxes, on ice, on a boat that's going up while the dock's going down.", [
      way("Wait for the top of the swell, and pass it over", "athletics", 1, "Up, and there, and it's in your arms and weighs nothing. Forty times.", "You're half a second late. You've got the box, and the box has got your fingers."),
      way("Rig a sling", "crafting", 1, "Four at a time, swinging over your heads. The skipper pretends they'd been about to do that.", "It swings very well. It swings out over the water, and has a rest there.", "binding"),
      way("Throw them", "marksmanship", -1, "You get a rhythm going, and an audience.", "Most of them get caught."),
    ]),
    task("nets", "A net the size of a church, with a hole in it the size of a seal.", [
      way("Cut the hole square, and knit it in", "crafting", 1, "You make the hole bigger so it can be mended, which is the whole secret. You couldn't find the place now.", "It's a very strong patch. It'd catch anything that came at it from the other side.", "blade"),
      way("Sit by the oldest hand here, and copy", "perception", 1, "They never look at you, and they slow down by exactly half. By the end you're nearly keeping up.", "They've been doing it for sixty years. You'd need about that long."),
      way("Pull it together and tie it", "sleight", 0, "It puckers, but it'll hold for a week, and the week's what's wanted.", "You've mended it to your sleeve."),
    ]),
    task("gut", "The catch is in, and it won't keep, and there's a knife at every place along the table.", [
      way("Keep the knife short and the strokes long", "survival", 1, "Vent to chin, thumb, flick. You stop seeing fish. It's only the next one.", "You leave a good deal of fish on the wrong side of the knife."),
      way("Go for speed", "sleight", 0, "You're not the fastest here. The fastest here is eleven. But you're second.", "You go for speed. You're bandaged by somebody who's eleven."),
      way("Start a song, to keep everyone in time", "persuasion", 1, "It's got forty verses, and the last ten can't be sung ashore. The table's clear by thirty-two.", "Nobody knows it. You sing it by yourself for a while."),
    ]),
    task("weigh", "The buyer has a thumb on the scale. It's a well-practised thumb.", [
      way("Put your own thumb on the other side", "sleight", 1, "You both look at the needle. You both look at each other. \"Call it even,\" says the buyer, with something like respect.", "They're better at it. You come out owing them a fish."),
      way("Read the weight out loud, twice", "coercion", 1, "Once with the thumb. Then you wait, and once without. Everyone on the dock hears the difference.", "You read it out. \"That's right,\" says the buyer, warmly."),
      way("Bargain them up to cover it", "bartering", 0, "If they want to pay for a thumb, that's fine. You charge them for a thumb.", "You bargain hard, and it turns out they'd another thumb."),
    ]),
    task("leak", "One of the boats is lower than it was at breakfast.", [
      way("Get in and find where it's coming from", "perception", 1, "There, by the garboard, a thread of cold no thicker than a pencil. You stuff it with a sock and tallow.", "You find some water. It's all the same water."),
      way("Bail", "athletics", 0, "You bail for an hour. You win, narrowly.", "You bail. The river has more people on its side."),
      way("Haul her up, and caulk her properly", "building", 1, "Oakum and tar and a mallet. She goes back in and sits up on the water like a duck.", "She's up. She's on her side. There's shouting."),
    ]),
    task("crate", "One of the crates isn't on the list. It's nailed down hard, and it's just moved.", [
      way("Put your ear to it", "hearing", 1, "Breathing. Quick, and small. You leave a cup of water by the slats, and go and look the other way for a while. When you come back it's empty.", "You put your ear to it. Something on the other side has done the same."),
      way("Tell whoever's in charge", "persuasion", 0, "They look at the list, and the crate, and you. \"Thank you,\" they say. You don't see it again. You wonder, a bit.", "\"What crate?\" they say. When you turn round, there isn't one."),
      way("Prise up a corner", "crafting", 0, "Forty hens, somebody's life savings. You nail it down again, and add a line to the list.", "It's geese. It's geese, and now it's everybody's problem.", "pry"),
    ]),
    task("fog", "You can't see the end of the dock, and there's a boat out there that can't see it either.", [
      way("Ring the bell, slow and even", "survival", 1, "Clang. Count ten. Clang. A long while, and then out of the white, very quiet, a bow.", "You lose count. They come in, eventually, by the sound of you apologizing to the bell."),
      way("Shout, and listen for the answer", "hearing", 1, "Someone shouts back. You talk each other in, two strangers, saying \"here\" at each other for ten minutes.", "Somebody answers from the wrong direction. Fog's like that."),
      way("Light everything that burns", "crafting", 0, "It makes a sort of orange place in the air. It's enough.", "Now the fog's orange."),
    ], "fog"),
  ],
};

const WORKSHOP: ShiftKind = {
  id: "workshop", name: "help in the workshop", words: ["workshop", "forge", "smithy", "shop", "mill", "repairs", "bench"],
  areas: ["pdx_kenton_forge", "cv_workshop", "cv_mill_yard", "bh_cooperage", "pdx_shipyard_hall", "pdx_omsi", "or_wheeler", "rb_netshop", "or_hangar_b"],
  bosses: ["pdx_smith", "salvage_mechanic", "toolsmith", "orchard_cooper", "net_mender", "pdx_curator"], boss: "the foreman",
  notice: "There's a rack of jobs waiting, each with a paper tag, and a place at the bench for anyone who'll do ⟦cmd|workshop work⟧.",
  start: "{boss} hands you goggles with one lens and says which eye to use.", room: "pulls down a pair of goggles and takes a place at the bench",
  great: ["It gets passed along the bench, hand to hand, without a word. That's a review.", "Somebody asks you to show them that again, slower.", "It goes on the shelf by the window, where customers can see it."],
  end: "You sweep your bit of the floor. {boss} pays you, and keeps the goggles.",
  pay: 1.1, goods: ["nails", "fasteners", "scrap", "wire"],
  tasks: [
    task("hot", "The bar's out of the fire, and it's orange, and it won't be for long.", [
      way("Fewer blows, and make them count", "crafting", 1, "Six. You put it back in the coals with the shape already in it.", "Six. Two of them on the anvil.", "hammer"),
      way("Hit it until it stops moving", "athletics", 0, "It's the right shape by sheer argument.", "It stops moving. It's cold, and it's a different wrong shape."),
      way("Hold it steady for somebody better", "perception", 1, "You turn it a quarter each time without being asked. It goes like a clock, you and them and the hammer.", "You flinch, once. Once is enough to put a kink in it."),
    ]),
    task("pump", "A hand pump in eleven pieces, and a note: STOPPED. There are twelve holes.", [
      way("Lay it all out in order first", "mechanics", 1, "You draw it on the bench in chalk, and there's the gap. You turn the missing piece out of a bolt.", "You lay it out in order. It's an order."),
      way("Follow where it's worn", "perception", 1, "Shiny goes against shiny. The pieces tell you where they lived. It coughs, and brings up water and a small frog.", "Everything on it's worn. It's a hundred years old. So are you, by the end.", "repair"),
      way("Put it together and see what's left over", "mechanics", 0, "Three things left over, and it works. You put them in your pocket and don't mention it.", "One thing left over. It was the handle."),
    ]),
    task("saw", "The big saw's screaming, and pulling to the left.", [
      way("Stop it, and look at the teeth", "mechanics", 1, "A nail, buried in the last log, forty years old. It's taken three teeth with it. You file the rest to match.", "You stop it. It doesn't want to start again, for reasons of its own."),
      way("Listen for where it catches", "hearing", 1, "Not the blade: under it. A bearing, dry as toast. You grease it, and the whole place goes quiet, and people look up.", "It catches everywhere. It's a saw."),
      way("Lean on it and carry on", "athletics", -1, "You lean right, it leans left, and between you there's a straight plank.", "It wins. The plank would do for a very gradual staircase."),
    ]),
    task("customer", "It's a music box. It was somebody's mother's. They've carried it a long way, wrapped in a jumper, and they'd like you to say it can be fixed.", [
      way("Open it up, and tell them the truth", "mechanics", 1, "\"It won't play all of it,\" you say. It plays all but four notes. They hum those.", "You tell them the truth. You'd have liked a different one."),
      way("Ask about their mother while you work", "persuasion", 1, "By the time they've got to the bit about the hats, you've found the bent tooth. They weren't watching. It just starts.", "You ask. It's a much longer, worse story than you were ready for, and you lose a screw."),
      way("Say yes, and work out how later", "sleight", 0, "You work out how later. It's one in the morning, but you do.", "Later comes. You learn a good deal about music boxes, and it's now a box."),
    ]),
    task("nails", "Straighten those, you're told. It's a bucket of bent nails. It's a big bucket.", [
      way("Roll each one as you tap it", "crafting", 1, "Tap, roll, tap. By the bottom of the bucket you can do it without looking, and you've thought of a song.", "You straighten nails and your thumb, in about equal numbers.", "hammer"),
      way("Make a jig out of two bars", "mechanics", 1, "In one side, out the other. People come over to have a go. You let them.", "It bends them beautifully. All the same way."),
      way("Sort out the hopeless ones first", "perception", 0, "It's a much smaller bucket now.", "You look at each nail for a long time. They're all hopeless. So's everything."),
    ]),
    task("beam", "There's a beam to go up, and it's about four people heavy, and there's three of you.", [
      way("Lever it up, on blocks, a bit at a time", "building", 1, "Up an inch, block, up an inch, block. It takes no strength at all, only patience, and then it's a roof.", "The third block's a bit smaller than the others. You all find out at once.", "pry"),
      way("Find a fourth person", "persuasion", 1, "You go out in the road and come back with a postman. Nobody ever finds out how.", "You find a fourth person, and they've got a bad back, and want to talk about it."),
      way("Lift", "athletics", -1, "You all say one, two, three, and mean it. Nobody can use their arms till tomorrow, but it's up.", "One of you goes on \"three\". One of you goes after \"three\"."),
    ]),
  ],
};

const CLINIC: ShiftKind = {
  id: "clinic", name: "help in the clinic", words: ["clinic", "hospital", "infirmary", "ward", "nurse", "nursing", "orderly"],
  areas: ["pdx_nw_clinic", "cv_infirmary", "wa_line_hospital", "pdx_kelley_hospital"],
  bosses: ["pdx_medic", "field_medic", "wa_can_major", "can_surgeon"], boss: "the medic on duty",
  notice: "The medic's been on since yesterday, by the look of it, and nobody would be turned away who offered to do some ⟦cmd|clinic work⟧.",
  start: "{boss} says, \"Can you stand blood?\" and is already walking.", room: "scrubs up and starts work on the ward",
  great: ["The medic reads your notes, and doesn't change them.", "Down the row, somebody's asleep who hadn't been.", "\"Where did you learn that?\" You say you're not sure. It's true."],
  end: "You're told to go home, and that it's an order. {boss} puts money in your hand and keeps hold of it a second.",
  pay: 1.05, goods: ["bandage", "rag", "bandage"],
  tasks: [
    task("stitch", "A long cut down a forearm, clean, and a patient who's gone the colour of candles.", [
      way("Clean it twice, then stitch from the middle", "medicine", 1, "Middle, then halves, then quarters, so the edges meet. It'll be a thin white line, and a dull story.", "It's closed. It isn't what you'd call straight.", "medical"),
      way("Get them talking first", "persuasion", 1, "They're telling you about a motorbike when you tie off the last one. \"Have you started?\"", "You get them talking. What they say is \"Ow.\""),
      way("Do it fast", "sleight", 0, "You're quick, and quick's a kind of kindness.", "You're quick. You do three of them again."),
    ]),
    task("fever", "The one in the end bed's burning up, and trying to go to work.", [
      way("Cool cloths, small sips, and stay", "medicine", 1, "Around the hundredth cloth the shaking stops. They look at you, and it's actually them.", "You stay. The fever stays too. It's down a little by the end, if you want it to be."),
      way("Tell them it's their day off", "persuasion", 1, "\"Is it?\" You tell them it's Sunday. They lie down at once. It's not even close to Sunday.", "\"Who are you?\" they say. \"Where's Frank?\" You go and look for Frank. There's no Frank."),
      way("Hold them down till it passes", "coercion", -1, "It passes. You've both got bruises, but it passes.", "They're a good deal stronger than they look, and so's the bed."),
    ]),
    task("beds", "Six beds. The boat brought nine.", [
      way("Go down the line, and say who's worst", "medicine", 1, "It isn't the one who's screaming. It's the one at the end who's gone quiet and polite. You get them in first.", "You pick. You'll go on thinking about it for a while."),
      way("Ask who can sit", "persuasion", 1, "Three people say they're fine. You find them chairs, and tea, and keep an eye on them, since nobody's fine.", "Nobody can sit. Then everybody can. You're back where you began."),
      way("Knock three more together", "building", 1, "Doors and crates. They creak, and they're off the floor.", "The third one's a bench. It's more of a shelf.", "hammer"),
    ]),
    task("inventory", "The cupboard and the list don't agree. There's a bottle short, and it's the strong stuff.", [
      way("Count it all again, slowly", "perception", 1, "It's behind the plaster, on its side. The list's right, and so is everyone who works here. You hadn't liked how much you'd wondered.", "You count it three times, and get four answers."),
      way("Ask, quietly, one at a time", "persuasion", 1, "The youngest orderly has it in their coat, for their dad. You both go and see the medic. It's better than it could have been.", "You ask quietly. It's all round the building by lunch that you've asked."),
      way("Change the list", "sleight", -1, "Now they agree. Nobody'll ever know. You do, though.", "\"This isn't my seven,\" says the medic."),
    ]),
    task("linen", "Everything that can be boiled needs boiling, and there's a hill of it.", [
      way("Keep three pots going at once", "cooking", 1, "Soak, boil, hang. By the end there are white flags all down the yard, though nobody's giving in.", "One pot boils dry, and one boils over, and one's soup. That was somebody's soup."),
      way("Set it up like a washing line, and use the wind", "survival", 1, "You find the corner where the wind lives. It's all dry by the time you've pegged up the last of it.", "The wind takes a pillowcase to Vancouver."),
      way("Cut the worst up for bandages", "crafting", 0, "Two sheets make sixty. You roll them while the kettle's on.", "That was the good sheet.", "blade"),
    ]),
    task("sit", "There's nothing to be done for the old one by the window except be there, and nobody's had the time.", [
      way("Sit down, and stay sat down", "persuasion", 1, "You hear about a dance hall, and a boat, and somebody called June. Some time later you realize you're still holding their hand, and it's all right to let go.", "You sit. You don't know what to say, and you say it anyway. It's still better than the chair being empty."),
      way("Read to them", "persuasion", 1, "It's a seed catalogue. It's what there is. \"Oh, the sweet peas,\" they say. You read the sweet peas again.", "You read them the wrong page. They're nice about it."),
      way("Straighten the bed, and check on them often", "medicine", 0, "You do it well. They thank you each time. They're always looking at the door.", "The third time you come by, you've come too late. Nobody blames you. That's not a help."),
    ]),
  ],
};

const CAMP: ShiftKind = {
  id: "odd", name: "do odd jobs", words: ["odd", "odd jobs", "jobs", "camp", "chores", "anything"],
  areas: ["i_rest_stop"], at: (a) => !!a.tags?.some((t) => t === "hub" || t === "jobs"),
  bosses: [], boss: "whoever's got the list today",
  start: "Somebody's got a list. Somebody's always got a list. You take the next thing on it.", room: "takes a job off the list",
  great: ["They cross it off the list twice, for the pleasure of it.", "An old hand looks it over, and only finds one thing to say.", "You get a mug of something hot, without asking."],
  end: "You hand the list on to the next person.",
  pay: 0.85, goods: ["canned_soup", "dried_apples", "potato", "rag"],
  tasks: [
    task("water", "WATER, it says, underlined. Two buckets, a yoke, and it's a long way from the pump.", [
      way("Fill them two-thirds, and don't stop", "athletics", 1, "It's the last third that slops down your boots. You do the trip nine times, and lose maybe a cup.", "You don't stop. You do tip."),
      way("Get a line of people going", "persuasion", 1, "Hand to hand to hand. It's faster, and somebody starts telling a joke at one end and it arrives at the other as a different joke.", "There's a gap in the line, and it's always where the bucket is."),
      way("Fill them to the top", "athletics", -1, "You're soaked, and you're proud, and it's five trips instead of nine.", "Two trips. Then you're just wet."),
    ]),
    task("roof", "There's a drip, and it's over somebody's bed, and it's moved twice this week.", [
      way("Go up and find where it really gets in", "perception", 1, "Ten feet uphill from where it comes out, under a slipped sheet. You push it back, and the drip stops mid-drip.", "You go up. It's a roof. It's all got a certain look.", "pry"),
      way("Patch everything that looks doubtful", "building", 0, "It's more patch than roof now, but it's dry.", "You put your foot through a bit that hadn't looked doubtful."),
      way("Move the bed", "athletics", 0, "It's what they'd have done in the end. You're thanked for it, sincerely.", "You move the bed. The drip comes with it."),
    ]),
    task("watch", "The gate needs somebody on it. It's a chair, a whistle, and a lot of road.", [
      way("Watch the birds, not the road", "perception", 1, "They go up off the ditch, all at once, and you've got the gate shut before there's a face to go with it. They were only lost. But still.", "You watch the birds. Somebody says \"Hello\", from about a yard behind you."),
      way("Stand where people can see you", "coercion", 1, "Two men come up the road, look at you, have a talk, and go back down it.", "People see you. One of them wants directions, and to tell you about their knee."),
      way("Shut your eyes and listen", "hearing", 0, "A long way off, a cart with a bad wheel. You've got the kettle on by the time it's here.", "You shut your eyes."),
    ]),
    task("row", "Two families, one stove, and a chalk line down the middle of the room.", [
      way("Hear the whole of both sides", "persuasion", 1, "It isn't about the stove. It's about a coat, from last winter. When the coat's been said out loud, there's nothing much holding up the chalk.", "You hear both sides. You're now on a third one."),
      way("Work out turns, and write them up", "crafting", 0, "Even days, odd days, and Sundays they cook together. It lasts longer than anyone bets on.", "You've forgotten there are thirty-one days in some months. They haven't."),
      way("Rub out the line", "coercion", -1, "They're so annoyed with you that they've forgotten to be annoyed with each other.", "Now there are two lines, and you're between them."),
    ]),
    task("firewood", "The woodpile's a woodpile the way three chairs are an audience.", [
      way("Read the grain, and let the axe do it", "survival", 1, "It wants to come apart. You just show it where. You've a wall of it by the end, and warm hands.", "You read the grain. It's in some other language.", "chop"),
      way("Hit it very hard", "athletics", 0, "It gets split. There's one with your axe in it that you'll come back to.", "The axe goes in and stays. You carry the log about on it for a while."),
      way("Pull apart the pallets behind the store", "crafting", 1, "Dry as biscuit, and the nails go in a jar for somebody. Two people with one stone.", "It turns out those were somebody's pallets.", "pry"),
    ]),
    task("children", "Eleven children, one afternoon, and the person who usually does this has gone to lie down.", [
      way("Teach them something useful", "survival", 1, "Knots. They're good at knots. You're released after an hour or so.", "You teach them to whistle through grass. You're sorry. Everyone's sorry."),
      way("Tell them a story with a monster in it", "persuasion", 1, "They want to know what the monster ate. They want to know if it was lonely. You've got it a job and a flat by teatime.", "Too much monster. Nobody in the place will get any sleep tonight."),
      way("Hide and seek", "stealth", 0, "You're extremely well hidden. It's the best twenty minutes you've had all month.", "You count to a hundred. It takes until dark to find the last one."),
    ]),
    task("snow", "It's come down all night, and nobody can get their door open.", [
      way("Dig from the middle out", "athletics", 1, "Doors open behind you one after another, each with a face in it, and then a shovel.", "You dig out four doors, and one that was a cupboard."),
      way("Clear the roofs before they go", "building", 1, "You hear one creak, and get to it first. A ton of snow goes past your boots with a sigh.", "The snow goes. So do you. It's a soft landing, anyhow."),
      way("Stamp a path, and get people to widen it", "persuasion", 0, "Everyone who walks on it makes it better. By noon it's a road.", "Everyone who walks on it makes it ice."),
    ], "lying"),
  ],
};

export const SHIFT_KINDS: ShiftKind[] = [BAR, FARM, KITCHEN, DOCKS, WORKSHOP, CLINIC, CAMP];
