/**
 * More kinds of work: a market stall, a stable, a timber crew, a schoolroom, and a night or day on watch.
 * Rules: shifts.ts. Guide: docs/WORK.md. Written plainly: say what happens, and leave it there.
 */
import { task, way } from "./shift-kit";
import type { ShiftKind } from "./shifts";

export const MARKET: ShiftKind = {
  id: "market", name: "mind a stall", words: ["stall", "market", "selling", "shop", "counter"],
  areas: ["pdx_skidmore", "wa_olympia_market", "wa_pasco", "wa_clarkston", "id_moscow"],
  bosses: ["mk_greengrocer", "mk_old_clothes"], boss: "the stallholder",
  notice: "One of the stallholders is looking for somebody to ⟦cmd|mind a stall⟧ for a few hours.",
  start: "{boss} shows you the scale, the cash tin and the prices, and goes to see about a delivery.", room: "goes behind one of the stalls and starts serving",
  great: ["Two people who were only looking stay and buy something.", "The stall next door has been watching, and sends over a cup of tea.", "A customer says they'll be back, and asks what days you work."],
  end: "You count the tin out together. {boss} checks it against the stock, and it agrees.",
  pay: 0.95, goods: ["onion", "apple", "potato", "dried_apples"],
  tasks: [
    task("haggle", "A customer wants ten pounds of potatoes for the price of six, and has a friend along to agree with them.", [
      way("Offer them eight, and carry it to the cart", "bartering", 1, "They wanted to win something, and now they have. They pay for eight and thank you for the carrying.", "They take the eight, and then want the price of six for it. You've been talking so long that there's a line."),
      way("Ask what they need them for", "persuasion", 1, "It's for a wedding. You sell them potatoes, and onions, and tell them who has a big enough pot.", "They say it's none of your business, and the friend agrees with that too."),
      way("Say the price is the price", "coercion", 0, "They go round the whole market and come back. They pay it.", "They go round the whole market and don't come back."),
    ]),
    task("scale", "An older customer says the scale is wrong. They say it was wrong last week too.", [
      way("Test it with something you both know the weight of", "perception", 1, "A full quart jar reads two ounces light. You fix the scale, and give them the difference for last week.", "The jar reads right. They say the jar must be wrong as well."),
      way("Open it up and look at the spring", "mechanics", 1, "There's onion skin packed in under the pan. You clean it out and it reads true.", "You get it open. It takes you a good while to get it closed.", "pry"),
      way("Tell them nobody else has complained", "persuasion", -1, "They let it go. Two people behind them put their bags down and leave.", "\"I expect they haven't,\" they say, loudly, and now everybody is looking at the scale."),
    ]),
    task("thief", "A kid of about ten puts two apples up one sleeve. They've seen you see it.", [
      way("Ask them to unload a crate for two apples", "persuasion", 1, "They unload it, and stack the empties without being asked. They eat the first apple standing beside you.", "They're gone before you've finished the sentence, and so are the apples."),
      way("Take the apples back without a fuss", "sleight", 0, "You hold out your hand, and the apples go back in the bin. Nobody else noticed.", "You get hold of the sleeve. They yell, and the whole market turns round."),
      way("Shout for somebody to stop them", "coercion", -1, "A man catches them by the collar. You get the apples back. The kid doesn't look at you, and nor do some of the customers.", "Everybody looks at you, and nobody moves. The kid walks away."),
    ]),
    task("change", "Somebody in a hurry pays with a large bill, changes their mind, wants it back, and then wants change for something else.", [
      way("Stop, and start over from the beginning", "perception", 1, "You put everything back where it was and count it out slowly. They were about to walk off with twenty dollars. They may not have meant to.", "You start over, and lose count in the same place."),
      way("Keep one hand on the bill until it's settled", "sleight", 1, "Nothing leaves the counter until it's all added up. It comes out right.", "You keep hold of the bill. It turns out you gave them the change already."),
      way("Trust them to know what they're owed", "persuasion", -1, "They tell you, and it happens to be right.", "They tell you. When you count the tin later it's twenty dollars short."),
    ]),
    task("spoiled", "There's a crate at the back that's starting to turn. By tomorrow nobody will want it.", [
      way("Sort it, and sell the soft ones cheap for soup", "cooking", 1, "You put up a sign that says what they are and what they're good for. It's empty in an hour.", "You sort it. There's more soft than sound, and the sign doesn't help."),
      way("Trade it to somebody who keeps pigs", "bartering", 1, "They take the lot and leave a dozen eggs. Everyone is happy, and so are the pigs.", "They've already had three offers like yours today. They take it as a favor."),
      way("Put the good ones on top", "sleight", -1, "It sells. You don't much like the way it sells.", "The second customer digs down to the bottom and holds one up for everyone to see."),
    ]),
    task("neighbors", "The stall on your left has moved its table a foot onto your side. The stallholder says it's always been there.", [
      way("Find the old chalk mark", "perception", 1, "It's there, under the straw. They look at it, laugh, and move the table.", "There are about six chalk marks. You each have a favorite."),
      way("Ask them to share the awning in return", "bartering", 1, "They keep the foot, and you get shade until evening. Both stalls do better for it.", "They say yes, and then the awning turns out to have a hole in it."),
      way("Move it back while they're serving", "athletics", 0, "They don't notice until closing, and by then it isn't worth the argument.", "You move it with their best jug on the corner. You hear the jug go."),
    ]),
    task("awning", "The rain comes down hard all at once, and the awning is filling up over the dry goods.", [
      way("Push the water off from underneath", "athletics", 1, "You walk the bulge down to the edge with a broom handle and it goes off into the street.", "It goes off the edge, and down the back of somebody's neck."),
      way("Cut a small hole and put a bucket under it", "crafting", 0, "It drains into the bucket. You patch it in the evening, and nothing got wet.", "The small hole becomes a long one.", "blade"),
      way("Get the dry goods under the table first", "perception", 1, "You had the flour down and covered before the seam went. You lose some carrots, and they'll wash.", "You get the flour down, in a puddle."),
    ], "wet"),
  ],
};

export const STABLE: ShiftKind = {
  id: "stable", name: "work in the stables", words: ["stable", "stables", "horses", "horse", "mules", "barn", "tack"],
  areas: ["pdx_sauvie_stables", "or_enterprise", "wa_pomeroy", "or_lostine"],
  bosses: ["or_outfitter"], boss: "the head groom",
  notice: "There are more animals in the barn than people to look after them, and a day's pay for anyone who'll do some ⟦cmd|stable work⟧.",
  start: "{boss} hands you a fork and a bucket, and tells you which one of them bites.", room: "takes a fork and a bucket and goes in among the stalls",
  great: ["The one that bites puts its head over the door to see what you're doing.", "{boss} watches for a minute, then goes and does something else.", "The whole row is quiet, and eating."],
  end: "You hang the bucket up. {boss} looks over every animal before paying you, and finds nothing to say.",
  pay: 1, goods: ["leather_strip", "rope", "apple", "carrot"],
  tasks: [
    task("string", "A pack string has just come in off the mountain, eight mules, all still loaded and all wanting water.", [
      way("Loosen the cinches, then water them two at a time", "animals", 1, "They drink slowly and blow, and nobody gets kicked. The packer says you've done this before.", "You start at the wrong end. The lead mule was waiting to go first, and lets you know."),
      way("Get the loads off first", "athletics", 1, "Sixteen packs, stacked in the order they came off. The mules shake themselves and stand easy.", "You get four off, and then your back makes its own decision."),
      way("Let them all go to the trough", "animals", -1, "They sort it out among themselves, and it only costs you a bucket.", "All eight go at once. It takes an hour to untangle the lines."),
    ]),
    task("shoe", "A gelding is standing with one front foot tipped. The shoe is hanging by two nails.", [
      way("Pull it and dress the hoof", "animals", 1, "The shoe comes off clean. You rasp the edge smooth, and he puts his weight on it.", "He leans his whole weight on you for the length of the job, and you don't do it well.", "pry"),
      way("Nail it back on where it was", "crafting", 0, "The old holes still have some grip in them. It will last until the farrier comes.", "The third nail goes in at the wrong angle. He tells you so.", "hammer"),
      way("Wrap the foot, and mark him to stay in", "medicine", 1, "Sacking and tape, and a note on the door. He'll be sound in a week.", "He has eaten the note by the time you come back with the tape."),
    ]),
    task("colic", "A mare is pawing at her bedding and looking round at her own side. She hasn't touched her feed.", [
      way("Walk her, and keep walking her", "animals", 1, "It takes an hour and a half. Then there's a good deal of noise, and she asks for her hay.", "You walk her until your feet hurt. She's a little better. Somebody else takes over."),
      way("Listen to her gut, both sides", "medicine", 1, "The left is working and the right is quiet. You tell the head groom exactly that, and they know what to give her.", "You listen. You hear a horse."),
      way("Give her time to settle", "survival", -1, "She settles. You spend the whole hour wondering whether she would.", "She goes down, and it takes four people to get her up again."),
    ]),
    task("buyer", "A buyer is looking at a grey horse. It's a good horse, but it goes lame in cold weather, and nobody has said so.", [
      way("Tell the buyer", "persuasion", 1, "They ask how lame, and you tell them. They buy it anyway, for less, for a child who only rides in summer.", "They walk away. {boss} wants to know what you said, and you tell them that as well."),
      way("Tell {boss} they ought to hear it", "bartering", 1, "There's a long breath, and then the truth comes out, and a fair price after it.", "\"If they ask,\" you're told. They don't ask."),
      way("Keep brushing and say nothing", "sleight", 0, "The sale goes through. It's not your horse. You think about it a few times before evening.", "The buyer asks you straight out, and you take too long to answer."),
    ]),
    task("muck", "Twelve stalls to muck out, and a barrow with a bad wheel.", [
      way("Fix the wheel first", "mechanics", 1, "Ten minutes with some grease and a new pin. You finish earlier than if you'd started at once.", "You fix the wheel. Now it's the handle.", "repair"),
      way("Work down the row and don't stop", "athletics", 1, "Twelve clean stalls and fresh straw in all of them. Your arms will hurt tomorrow.", "You get nine done. The barrow tips over on the tenth, in the doorway."),
      way("Lay clean straw over the top", "stealth", -1, "It looks fine, from the door. Nobody goes in further than that today.", "It looks fine from the door. {boss} doesn't look from the door."),
    ]),
    task("young", "A two-year-old has never had a saddle on, and today is the day.", [
      way("Let her smell it, and take all the time she wants", "animals", 1, "By the end she's wearing it and chewing your sleeve. You've hardly moved.", "She smells it. She goes to the far side of the corral, and stays there."),
      way("Put a blanket on first, and leave it there", "survival", 1, "She forgets about the blanket in an hour. The saddle goes on over it, and she only looks round once.", "She takes the blanket off herself and stands on it."),
      way("Hold on and get it over with", "athletics", -1, "It's on. She'll remember how, though.", "You hold on for longer than you'd have thought. Then you're sitting on the ground."),
    ]),
    task("storm", "The thunder is getting close, and the whole barn has started to shift and blow.", [
      way("Go down the row and talk to each of them", "animals", 1, "It doesn't matter what you say. By the time it breaks overhead they're listening to you instead.", "You sound frightened. So they are too."),
      way("Shut the big doors and bar them", "building", 1, "With the flashes shut out, the noise is only noise. They settle.", "The wind has one of the doors, and it takes three of you to bring it in."),
      way("Move the two worst ones apart", "perception", 1, "You saw it coming between them. With a wall in the way they both go back to their hay.", "You pick the wrong two."),
    ], "wet"),
  ],
};

export const TIMBER: ShiftKind = {
  id: "timber", name: "work with the timber crew", words: ["timber", "logging", "wood", "woods", "crew", "saw", "lumber"],
  areas: ["wa_forks", "or_elsie", "wa_cougar", "or_tollgate"],
  bosses: ["wa_logger_boss"], boss: "the crew boss",
  notice: "A crew is cutting up the road, and there's a place on it for anyone who'll do some ⟦cmd|timber work⟧.",
  start: "{boss} finds you a hard hat, and tells you twice which way to run.", room: "puts on a hard hat and goes up with the timber crew",
  great: ["One of the crew stops to see how you do it.", "{boss} tells the others to do it that way.", "You get first go at the coffee."],
  end: "You walk down together with the tools. {boss} counts heads first, and then the money.",
  pay: 1.15, goods: ["firewood", "firewood", "rope"],
  tasks: [
    task("fell", "A fir, three feet through, that has to come down between two others without touching either.", [
      way("Look up for a good while before you cut", "perception", 1, "The top leans a little left of where the trunk does. You cut for the top, and it drops straight down the gap.", "You look up. You still miss the dead limb, and it lands a yard from you."),
      way("Cut a deep notch and drive wedges", "building", 1, "It stands there thinking until the third wedge. Then it goes exactly where it was told.", "The wedge spits out, and you have to start again on the other side.", "chop"),
      way("Cut fast and get clear", "athletics", -1, "It clips one of the others on the way, and everything stays standing that should.", "It hangs up in the other tree. It'll take the rest of the day to get it down safely."),
    ]),
    task("buck", "The log's on the ground, and wants cutting into lengths. There's a saw for two people, and you've been given the other end.", [
      way("Pull, and never push", "athletics", 1, "You find the rhythm in a minute or so. The sawdust comes out in long curls, and the log's in six pieces.", "You push. The saw bends, and the person on the other end says a word."),
      way("See which way it's pinched before you start", "perception", 1, "The weight's on the bottom, so you cut from underneath first. It opens up cleanly.", "You guess wrong, and the saw is stuck in the log, and there's only one saw."),
      way("Let the other person set the pace", "persuasion", 1, "They've been doing this for thirty years. You learn more in an hour than they say out loud.", "Their pace is a good deal faster than yours."),
    ]),
    task("choker", "The cable has to go round the log, and the log is lying across two others on a slope.", [
      way("Come at it from the uphill side", "survival", 1, "It shifts as you set the hook, and rolls away from you, which is why you were uphill.", "You're uphill, and so is another log. Somebody shouts in time."),
      way("Dig under it and pass the cable through", "building", 1, "It takes longer, and it doesn't slip once on the way down.", "You dig, and it settles into the hole."),
      way("Climb over the top and reach", "athletics", -1, "You do it in half the time. {boss} says not to do it again.", "It rolls. You get off it just soon enough, without one of your boots."),
    ]),
    task("old", "The next tree with a mark on it is very old, older than the town. {boss} says it's the straightest timber on the hill.", [
      way("Ask whose mark it is", "persuasion", 1, "Nobody is sure. {boss} walks round it once, looks up, and says they'll take the two behind it instead.", "It's {boss}'s mark. They tell you how many roofs are in it, and they're right about that too."),
      way("Sound the trunk with the back of an axe", "hearing", 1, "It's hollow for ten feet up. It wouldn't make one good board. The crew goes round it.", "It sounds solid. So it comes down, and it takes four of you all afternoon."),
      way("Cut it", "athletics", 0, "There are beams in it for a whole street. Nobody says much on the way to the next one.", "It splits as it lands, and half of it is only good for the fire."),
    ]),
    task("hurt", "Somebody down the line has put an axe into their own shin.", [
      way("Press hard on it and don't let go", "medicine", 1, "You hold it for twenty minutes by somebody's watch. When you lift your hand it's stopped.", "You keep letting up to look. It takes much longer than it should.", "medical"),
      way("Get them to lie down and keep them talking", "persuasion", 1, "They tell you all about a boat they're building. They're carried down still telling you.", "They don't want to lie down, and then they faint, standing up."),
      way("Make a stretcher from two poles and a coat", "crafting", 1, "It holds the whole way down, and the coat can be washed.", "A button goes, and then all of them."),
    ]),
    task("haul", "The team pulling the logs has stopped dead on the skid road, and won't go on.", [
      way("Look at what they're looking at", "animals", 1, "There's a soft place in the road ahead, with a skin of leaves on it. They'd have gone in to the belly.", "You don't see anything. They still do."),
      way("Lay branches across the bad ground", "building", 1, "An hour's cutting, and it's a road again. The team walks over it without looking down.", "You lay the branches, and the first log takes all of them along with it."),
      way("Shout at them", "coercion", -1, "They go, in the end. They don't like you, and the road holds, just.", "They sit down. You didn't know they could do that."),
    ]),
    task("icy", "Everything is under snow this morning, and the first person up the trail has already fallen twice.", [
      way("Cut steps, and sand them from the fire", "survival", 1, "It takes until ten o'clock. Nobody falls after that, even carrying.", "You cut the steps. They fill in behind you."),
      way("Wrap the boots in sacking", "crafting", 1, "It looks foolish, and it grips. By noon everyone has asked you for a pair.", "It grips well for about an hour, and then it's wet sacking."),
      way("Tell {boss} it isn't safe to cut today", "persuasion", 1, "There's some argument. Then a limb comes down by itself a few yards off, and there isn't any more.", "{boss} says it's never safe. You cut."),
    ], "lying"),
  ],
};

export const SCHOOL: ShiftKind = {
  id: "school", name: "help at the school", words: ["school", "teaching", "teach", "teacher", "lessons", "class", "children"],
  areas: ["or_flora", "wa_pullman", "long_road_pass", "pdx_chapman_school"],
  at: (a) => !a.outdoor && /^School library/.test(a.name),
  bosses: [], boss: "the teacher",
  notice: "There's a class on most days, and a note pinned up asking for anyone who can ⟦cmd|help at the school⟧.",
  start: "{boss} has a cold and nineteen children. You're handed the chalk.", room: "takes the chalk and starts helping with the lessons",
  great: ["Somebody at the back who never talks asks a question.", "{boss} looks over from the desk, and leaves you to it.", "You've got all of their attention, for a minute or two."],
  end: "You bang the chalk out of the erasers. {boss} pays you from a jar that the parents fill.",
  pay: 0.85, goods: ["paper", "carpenters_pencil", "dried_apples"],
  tasks: [
    task("reading", "A boy of fourteen has the youngest children's reading book inside the cover of a harder one. He hasn't noticed you've noticed.", [
      way("Ask him to read to the little ones", "persuasion", 1, "He reads them the whole book, slowly, and they don't mind slowly. He asks if he can do it again tomorrow.", "He goes red, and says he's busy."),
      way("Find him something short about engines", "perception", 1, "It's a manual for a tractor. He gets through four pages, because he wants to know what happens to the clutch.", "He isn't interested in engines. You guessed from his hands."),
      way("Ask him to read the harder one out loud", "coercion", -1, "He gets through a line of it. It's a long line. Nobody laughs, because you're looking at them.", "He gets up and leaves, and he doesn't come back that day."),
    ]),
    task("before", "\"What was it like before?\" somebody asks. Then they all stop writing, and wait.", [
      way("Tell them about something small", "persuasion", 1, "You tell them about ice cream trucks. They want to know who paid the driver, and what the song was. You find that you can still hum it.", "You start, and find it's harder than you thought. {boss} takes over."),
      way("Ask what they've been told already", "perception", 1, "Some of it is true. Some of it is better than true. You spend an hour sorting out which.", "They've been told a lot. Two of them start to argue, and one of them cries."),
      way("Tell them it doesn't matter now", "coercion", -1, "They go back to their sums. One of them keeps looking at you.", "\"Then why does everybody cry about it?\" somebody asks."),
    ]),
    task("sums", "Long division. Half of them have it, and the other half have stopped listening.", [
      way("Divide up something they can eat", "cooking", 1, "Thirty-one dried apple rings between nineteen people. They take the remainder very seriously.", "They eat the sum before you've finished it."),
      way("Put each one who has it with one who hasn't", "persuasion", 1, "They're better at it than you are. You walk round and nod.", "You put the two best friends together. Nobody divides anything."),
      way("Do another twenty on the board", "crafting", 0, "By the twentieth, most of them have it. So do you.", "By the twentieth, you've made a mistake in the fourth, and somebody found it an hour ago."),
    ]),
    task("fight", "Two of them are on the floor. One said the other's father is a raider. It may be true.", [
      way("Sit with each of them on their own", "persuasion", 1, "One of them is sorry. The other says it is true, and that he sends money. You tell them that they can come to school either way.", "Neither of them will tell you anything. They tell each other plenty afterwards."),
      way("Lift them apart and give them both a job", "athletics", 1, "They carry the wood in, one at each end of the basket. They aren't talking, but they're in step.", "You get an elbow in the eye from one of them, and you couldn't say which."),
      way("Make the one who said it apologize", "coercion", 0, "They say it. It's not the same as meaning it, but the other one goes back to their seat.", "\"But it's true,\" they say, and everyone hears that as well."),
    ]),
    task("asleep", "A girl in the second row is asleep with her head on her arm. She was asleep yesterday as well.", [
      way("Let her sleep, and ask later", "perception", 1, "She's up nights with a baby brother. {boss} knows somebody who could take a turn.", "You forget to ask, and she's gone as soon as the bell rings."),
      way("Give her some soup when she wakes", "cooking", 1, "She has two bowls and then does a whole page. You tell {boss} about the two bowls.", "She says she isn't hungry, and looks at it until it's cold."),
      way("Wake her up", "coercion", -1, "She says sorry and sits up straight for the rest of the hour. You wish you hadn't.", "She's halfway to the door before she knows where she is."),
    ]),
    task("stove", "The stove's smoking, and the room's filling up from the top down.", [
      way("Find out what's in the pipe", "mechanics", 1, "It's a nest, an old one. It comes out in one piece, and ends up on the nature shelf.", "You get your arm up it as far as the shoulder. It's soot all the way."),
      way("Have the lesson outside", "persuasion", 1, "They learn the names of six trees, and nobody coughs.", "You get fifteen of them back in at the end. The other four turn up by evening."),
      way("Open everything and keep going", "athletics", 0, "It clears slowly. They write with their coats on.", "It clears, and so does all the heat."),
    ]),
    task("harvest", "A parent is at the door. They need their eldest for the harvest, for three weeks, and they'd like you to say that's all right.", [
      way("Send the lessons home with them", "crafting", 1, "You write out three weeks of it on the backs of old forms. The parent folds it carefully and puts it inside their coat.", "You write it out. The parent looks at it for a while, and you understand that they can't read it."),
      way("Ask whether mornings would do", "bartering", 1, "They think about it. Mornings at school and afternoons in the field. It's not ideal for anyone, and it'll work.", "They say the field doesn't know what time it is."),
      way("Say it isn't all right", "coercion", 0, "They hear you out. They take the child all the same, but only for two weeks.", "\"Will you come and dig, then?\" they ask. You haven't got an answer."),
    ]),
  ],
};

export const WATCH: ShiftKind = {
  id: "watch", name: "stand a watch", words: ["watch", "guard", "gate", "lookout", "sentry", "patrol"],
  areas: ["redoubt_gate", "bc_surrey_camp", "or_government_camp", "long_road_pass", "or_halfway"],
  bosses: ["redoubt_rifle", "wa_can_soldier", "or_pass_warden"], boss: "the watch captain",
  notice: "They're short of people for the gate, and will pay anyone they don't mind having on it to ⟦cmd|stand a watch⟧.",
  start: "{boss} gives you a whistle, shows you how far you're meant to walk, and goes to sit down.", room: "takes a whistle and goes on watch",
  great: ["The next one along raises a hand to you.", "{boss} writes it down in the book, with your name.", "You find you've stopped being cold."],
  end: "Your relief is on time. {boss} asks if there was anything, and writes down what you say.",
  pay: 0.95, goods: ["dried_apples", "canned_soup"],
  tasks: [
    task("family", "A family of five with a handcart wants to come in. The rule today is nobody without a name on the list. They aren't on the list.", [
      way("Send for somebody who can change the rule", "persuasion", 1, "It takes an hour. You bring them water while they wait. Then somebody comes down and lets them in.", "It takes an hour, and the answer is no. You have to be the one to say it."),
      way("Ask who they know inside", "perception", 1, "There's a cousin. It takes some finding, but there is one, and the cousin comes down running.", "They give you a name. Nobody has heard of it."),
      way("Let them in and say nothing", "stealth", 0, "They go in quickly, with their heads down. Nobody asks you about it.", "{boss} counts the people in the yard, and gets five more than the book does."),
      way("Turn them back", "coercion", 0, "They go without arguing. It's what you were asked to do. You watch the cart as far as the bend.", "The father argues, and then begs. It's what you were asked to do."),
    ]),
    task("lights", "Two lights, a long way down the road, moving and then not moving.", [
      way("Watch to one side of them", "perception", 1, "You see it better that way. It's two people with lanterns, mending a wheel. You send somebody down with a jack.", "You watch to one side for ten minutes, and then there aren't any lights."),
      way("Listen", "hearing", 1, "There's a hammer, and somebody swearing at a wheel. Nobody swears like that on the way to a raid.", "You hear your own collar."),
      way("Blow the whistle", "coercion", -1, "Everybody turns out with their boots undone. It's a cart with a broken wheel. They say better safe than sorry, mostly.", "Everybody turns out. It's nothing. You'll be hearing about it for a while."),
    ], "night"),
    task("parcel", "A carter is in a hurry and doesn't want the third crate opened. There's a folded bill under the paper they hand you.", [
      way("Give it back, and open the crate", "persuasion", 1, "It's liquor, for a wedding. You write down liquor. They look so relieved that you check the other two as well, and they're fine.", "They turn the cart round rather than let you. You never find out."),
      way("Feel along the crate while they talk", "sleight", 1, "It's heavy at one end, and it smells of gun oil. You tell {boss}, quietly, and they take it from there.", "They stop talking, and watch you do it."),
      way("Keep it, and wave them through", "sleight", -1, "It's twenty dollars. Nothing comes of it that you ever hear about.", "{boss} was watching from the window. They don't say anything. They hold out a hand for it."),
    ]),
    task("partner", "The other person on the watch hasn't slept in two days, and is going to sleep now, on their feet.", [
      way("Tell them to sit, and do both halves", "athletics", 1, "You walk twice as far. They wake up after an hour and don't know how to thank you, so they don't.", "You do both halves badly. There's a good long stretch that nobody was looking at."),
      way("Keep them talking", "persuasion", 1, "It comes out a bit at a time. Their sister went out on Tuesday and isn't back. They'd rather be up here, where they can see the road.", "They answer you for a while, and then they're answering somebody else."),
      way("Report them", "coercion", -1, "They're relieved, and sent to bed. It probably is for the best. They don't see it that way.", "{boss} says that everyone's tired, and looks at you for a while."),
    ]),
    task("wire", "Something's been at the fence in the night. The wire's down for a yard or so, and there's hair on it.", [
      way("Read the ground on both sides", "survival", 1, "Elk, a whole family of them, in and out again. You put the wire back higher up, with a rag tied on it where they'll see it.", "You find plenty of tracks. Most of them turn out to be yours."),
      way("Mend it so it's stronger than it was", "building", 1, "You twist in a second strand, and set the post again. It sings when you hit it.", "You mend it. The next length along comes down while you're doing it.", "repair"),
      way("Lay some tins along the bottom", "crafting", 1, "Whatever comes next will have to do it in a great deal of noise.", "The wind gets up, and the whole camp finds out about the tins."),
    ]),
    task("stranger", "Someone is standing at the edge of the trees. They've been there an hour. They aren't hiding, and they aren't coming any closer.", [
      way("Walk halfway, and wait there", "persuasion", 1, "They walk the other half. They only wanted to know if a certain person was living here. You say you'll ask. They say not to, and go.", "You walk halfway. They take the same number of steps back."),
      way("Have a good look at them first", "perception", 1, "No pack, no gun, and one hand held against their side. You send for the medic before you go out to them.", "The light's behind them. You could be looking at anyone."),
      way("Put a shot over their head", "marksmanship", -1, "They go. You'll never know what they wanted.", "They drop flat, and it's a long time before they get up and go. You can hear them crying from here."),
    ]),
    task("bored", "Nothing has happened for two hours. Nothing is going to. That's usually when it does.", [
      way("Count things, and start over", "meditation", 1, "Posts, then birds, then posts. When something does change, a door that was shut, you have it at once. It's only the cook.", "You count posts until they run together. You may have been asleep."),
      way("Walk the line the other way round", "perception", 1, "It's a different fence from that side. There's a loose board that you'd walked past eleven times.", "You meet the other watch coming, and you both nearly shout."),
      way("Sit down for a minute", "survival", -1, "You sit for exactly one minute, and it does help.", "It isn't one minute."),
    ]),
    task("cold", "It's cold enough to hurt, and there are hours of it left.", [
      way("Keep moving, and eat something every hour", "survival", 1, "You come off it stiff, and with all your fingers.", "You run out of things to eat in the first hour."),
      way("Get a fire going where it won't show", "crafting", 1, "It's down in a drum with the holes on the inside. Everyone on the watch finds a reason to walk past.", "It shows. {boss} comes and puts it out."),
      way("Trade hats with the one who's got a better hat", "bartering", 0, "They were too hot anyway, they say. They must be made of something else.", "You've now got a worse hat."),
    ], "cold"),
  ],
};
