/**
 * What people have to say about their own lives: follow-up questions to the history every generated
 * person carries (the tables in dialog.ts), questions about the work they do, and the small things
 * everyone has an answer to. talk.ts picks which of these come up, with whom, and when.
 *
 * Each entry is [question, answer, ...other answers]. An answer has to be true of anyone it could be
 * said by: no real places, no promises, nothing the game would then have to know about.
 */
export type QA = [ask: string, says: string, ...more: string[]];

/** After they've said what they did before. Keys match ORIGINS and RAIDER_ORIGINS. */
export const ORIGIN_TALK: Record<string, QA[]> = {
  "a bus driver": [
    ["Who do you remember from the bus?", "Woman at the hospital stop, every night, ten past eleven. Never sat down. I'd wait for her if she was late. I don't think she ever knew."],
    ["Could you still drive one?", "Air brakes, forty feet, blind on the right side. In my sleep. Find me one with a battery and I'll prove it."],
  ],
  "a nurse": [
    ["Do you still look after people?", "I tell them I've stopped. Then somebody holds out an arm, and I'm already looking for clean water."],
    ["What was a good night?", "One where nobody learned my name. If they knew my name, it had been a long night."],
  ],
  "a schoolteacher": [
    ["Did you ever see any of them again?", "One. Taller than me, with a rifle. Still couldn't look me in the eye about a book report."],
    ["What would you teach now?", "Long division. Everyone laughs. Then they try to split nine cans between seven people for a month."],
  ],
  "a line cook": [
    ["What did you cook best?", "Eggs. Anyone can do a steak. Eggs tell on you."],
    ["Do you still cook?", "I heat things. There's a difference, and I feel it every time."],
  ],
  "a roofer": [
    ["What goes first on a roof?", "The flashing. It's always the flashing. People look at the big hole and the water's coming in a yard away."],
    ["Aren't you afraid of heights?", "I'm afraid of whoever was up there before me. Heights are honest."],
  ],
  "a bank teller": [
    ["What happened to the bank?", "The last day, we opened on time. Nine o'clock. Four of us behind the glass and nobody came in. I balanced my drawer."],
    ["Did you take any of it?", "One roll of quarters. For the laundry. That's how sure I was it would all be over by the weekend."],
  ],
  "a college student": [
    ["What were you studying?", "Marketing. I know. I could still tell you what color to paint the end of the world."],
    ["Would you ever finish?", "I kept the student card. If anyone opens a library, I'm asking for the discount."],
  ],
  "a long-haul trucker": [
    ["What was the best stretch of road?", "High desert, four in the morning, nothing on the radio. You could see the curve of the thing. I used to turn the lights off for a second, just to look."],
    ["What were you hauling, at the end?", "Garden gnomes. Eleven pallets. They're still sitting in a lot somewhere, all of them smiling."],
  ],
  "a vet tech": [
    ["What did animals teach you?", "Watch the ears, not the teeth. Works on people too, near enough."],
    ["Did you have any of your own?", "Three cats nobody else would take. I left the window open for them. That's what I tell people. I left it open."],
  ],
  "an electrician": [
    ["Do you miss the lights?", "I miss the hum. You never noticed it. Then it stopped, all over town, and dogs started barking."],
    ["Can you get anything running?", "Small things. Give me a panel, a battery that isn't swollen, and somebody who won't touch the ends."],
  ],
  "a preacher's kid": [
    ["Do you still pray?", "I complain. My father always said that counted."],
    ["What would your father say about all this?", "That the roof fund was finally somebody else's problem. He was funnier than people knew."],
  ],
  "a mall security guard": [
    ["What was the worst thing you ever stopped?", "Two grandmothers, one parking space. I've been shot at since. It's not the same."],
    ["What happened to the mall?", "Folks lived in it a while. Somebody took the shoe store, somebody took the pretzel stand. I still did my rounds. They seemed to like it."],
  ],
  "a farmhand": [
    ["What should I know about growing things?", "Start with the dirt. People start with the seed. Then they stand there in July looking hurt."],
    ["Do you miss it?", "My back doesn't. The rest of me goes and stands in empty fields."],
  ],
  "a librarian": [
    ["Which books did you save?", "First aid, boat building, a whole shelf of poetry. I had one cart and ten minutes. I'd take the poetry again."],
    ["Anything still overdue?", "Everything. I've stopped charging."],
  ],
  "a postal carrier": [
    ["Did you ever read one?", "Never. Not one, in fourteen years. After it all stopped I had a bag left. I still didn't. I delivered what I could."],
    ["What about the dogs?", "Biscuits, left pocket. One terrier held out for six years. The day it wagged its tail, I sat down on the curb."],
  ],
  "a park ranger": [
    ["What did people always get wrong?", "Shoes. They'd have a satellite phone and sandals."],
    ["Does the forest look different now?", "It looks relieved. I'd be offended if I didn't agree with it."],
  ],
  "a seamstress": [
    ["What was the last thing you made?", "A wedding dress, for a wedding on a Saturday. They came for it anyway. Got married in my shop, with the lights out."],
    ["Do you still sew?", "Every coat you see on me is four other coats. Look at the seams. Go on, I'm proud of them."],
  ],
  "a water plant operator": [
    ["Is any of the old water safe?", "If it's moving, boil it. If it's still, boil it. If it's in a sealed bottle, check the seal and boil it."],
    ["How long did you keep it going?", "Nineteen days past when they told us to go home. I counted, because every morning I wrote the date on the pressure log."],
  ],
  "a night janitor": [
    ["What did you find, cleaning up?", "Love letters. Uneaten sandwiches. A resignation letter, every few months, balled up in the same trash can. That person never did quit."],
    ["Did you like the quiet?", "I used to. You could hear the building settle, like it was glad to be rid of them. Now it's all like that."],
  ],
  "a bicycle mechanic": [
    ["What kills a bike?", "Rain and pride. Oil the chain, and don't carry your cousin on the handlebars."],
    ["Do you still ride?", "Downhill. Uphill I walk it and tell people I'm saving the tires."],
  ],
  "a debt collector": [["Did anyone ever thank you?", "One. Paid me off, shook my hand, and asked if I was eating all right. I think about that more than I'd like."]],
  "a bouncer": [["How do you tell who's trouble?", "The loud one's never the one. It's his friend who's taken off his watch."]],
  "a prison guard": [["What did you do with the keys?", "Opened every door and went and sat in my car. Then I drove off. Then I drove back, in case one stuck."]],
  "a car thief": [["What was the best one?", "A little yellow thing, seats like a hug. Had it for forty minutes. The owner had left a birthday cake in the back. I took it back. I kept the cake."]],
  "a soldier who stopped taking orders": [["What was the order?", "Nope. You get the part where I walked. That's the part I can say."]],
  "nobody in particular": [["Everybody was somebody.", "You'd think. I had a job, an apartment, and a plant. Nobody ever asked about me at all until I started taking things."]],
};

/** After they've told you what happened to them. Keys match LOSSES. */
export const LOSS_TALK: Record<string, QA[]> = {
  "lost their family in the first winter": [
    ["What were they like?", "Loud. All of them at once, always. I used to go sit in the car for some peace. I'd like to take that back."],
    ["How do you keep going?", "Badly, for a while. Then there was a morning I noticed the coffee was good. I was so angry about it."],
  ],
  "walked out of a burning city with nothing": [
    ["Whose coat was it?", "Never found out. There was a shopping list in the pocket. Milk, candles, something for Dad. I've still got it."],
    ["Would you ever go back?", "To see what, the shape of it? No. I dream it better than it is."],
  ],
  "spent two years alone in a cabin": [
    ["What made you come out?", "I laughed at something, out loud, and it frightened me. I was packed by noon."],
    ["Didn't you go mad?", "I named the axe. You tell me."],
  ],
  "was with a convoy that the Rust Gang took apart": [
    ["Did anyone else get away?", "A girl, eight or so. We walked two days without saying a word. She's with a family now. She doesn't wave, and I don't blame her."],
    ["What do you do when you see them now?", "I look at their boots. One of them's got my brother's boots."],
  ],
  "buried their partner by the river": [
    ["What was their name?", "I say it when I go there. If I say it other places it wears out. I hope you don't mind."],
    ["How did you meet?", "They backed into my car. Then they left a note, and the note had a joke in it. That was that."],
  ],
  "has never talked about the first year": [
    ["You don't have to tell me.", "No. I know. You're the first one to say so, though."],
    ["Does anyone know?", "One person. We don't talk either. We just sit on the same side of the fire."],
  ],
  "kept a neighborhood kitchen running through the shortages": [
    ["What was in the soup?", "Water, salt, optimism. On Sundays, an onion. People would come early for the onion."],
    ["Why did it stop?", "We ran out of block before we ran out of soup. People left, one door at a time. I locked up with a full pot."],
  ],
  "crossed the mountains with a broken bicycle": [
    ["What was in the bags?", "Photographs and a sewing machine. Eleven miles of snow with a sewing machine. I've never been so stupid or so proud."],
    ["What happened to the bike?", "Traded it for a pair of gloves. Best trade I ever made. I still look for it, though."],
  ],
  "spent a winter keeping watch at a makeshift clinic": [
    ["What were you watching for?", "Anybody who'd come for the medicine. In four months it was one man, and he only wanted to sit down somewhere warm."],
    ["Did you save many?", "I didn't save any. I boiled water and I stayed awake. The nurse said that was most of it. She was being kind, but I've kept it."],
  ],
  "lost their home to the spring floods": [
    ["What did you get out?", "The cat, and one drawer. I grabbed the wrong drawer. Batteries and takeout menus. I read them sometimes."],
    ["Do you hate the river?", "I tried. It isn't even a good listener. It just goes by."],
  ],
};

/** After they've told you what they're after. Keys match WANTS and RAIDER_WANTS. */
export const WANT_TALK: Record<string, QA[]> = {
  "a safe place to sleep": [["What would safe look like?", "A door that opens inward and somebody I know on the other side of it. I used to have a list. It's shorter now."]],
  "to find a sibling who went north": [["How will you know her?", "She whistles when she's scared. Same four notes. I listen for it more than I look."]],
  "enough scrap to buy a rifle": [["Do you know how to use one?", "I know which end complains. The rest I'll learn from not wanting to die."]],
  "to see the sea again": [["What's stopping you?", "Honestly? If I get there and it's only water, I won't have anything left to walk toward."]],
  "a real bed": [["What's the worst place you've slept?", "A bathtub, in a house with no roof. It rained. I'd like that sentence to be less funny than it is."]],
  "to rebuild a radio and hear another voice": [["What would you say to them?", "I'd ask what the weather's doing. I've practiced. Everyone thinks it'll be something grand, and it'll be the weather."]],
  "revenge on the Rust Gang": [["And after that?", "People keep asking me that. I've started to hate how good a question it is."]],
  "to be left alone": [["Should I go?", "No. You asked. That puts you ahead of most."]],
  "to plant an orchard": [["Why trees?", "You can't run from an apple tree. You plant it, and then you're somebody who lives somewhere."]],
  "to open a repair shop": [["What would you fix first?", "The bell over the door. You can't have a shop without a bell. Then a toaster. I miss burning toast."]],
  "to carry a letter to an old friend": [["What does it say?", "Mostly sorry. It's four pages, and three and a half of them are the weather."]],
  "to teach someone their trade": [["Any takers?", "A kid followed me round for a week once, asking why. I've never been so tired. I'd give a lot for another week."]],
  "a bigger share": [["Bigger than whose?", "Than the one I got. Doesn't matter what it is. That's how you know it's a sickness."]],
  "to be the one giving orders": [["What would you order?", "First? Everybody shut up. Then I hadn't really thought past that."]],
  "to get out before it gets them": [["What's keeping you?", "Who'd have me? You'd have me? No. See."]],
  "fuel, guns and a fast car": [["Where would you go?", "Away. Fast. I've got the soundtrack picked out and everything."]],
};

/** After they've admitted what frightens them. Keys match FEARS. */
export const FEAR_TALK: Record<string, QA[]> = {
  dogs: [["Did one get you?", "Calf. You can see it when I wear shorts, so nobody's seen it. It was somebody's pet. It had a little tag with a phone number."]],
  "the dark": [["Does a light help?", "Helps me see. Helps everything see me. I've never decided which of those I'm more afraid of."]],
  "being alone": [["You've got company now.", "I do. Look at that. Don't make a thing of it."]],
  fever: [["Have you had it?", "Twice. The second time I had a long talk with my grandmother. She was very sensible. She told me to drink something."]],
  "deep water": [["Can you swim?", "Like a toolbox. I've looked at the bottom of a river and I didn't care for it."]],
  "the Rust Gang": [["Have they come after you?", "They came through. Not after me. That's worse, somehow. I wasn't even on the list."]],
  "going hungry again": [["How bad did it get?", "I know what wallpaper paste tastes like. There's wheat in it. That's a thing I know now."]],
  "strangers who smile too much": [["I'll try not to smile.", "That was nearly one. I saw that."]],
  "smoke on the horizon": [["What do you do when you see it?", "Count to a hundred. If it's thicker at a hundred, I'm already walking."]],
  "forgetting familiar faces": [["Tell me about one.", "My uncle had a scar through his eyebrow, like a road through a field. There. That's one more day I've kept it."]],
  "having to leave in a hurry": [["What's in the bag?", "Socks, knife, water, matches, one stupid thing. You need one stupid thing. Mine's a harmonica. I can't play."]],
  "bridges that creak": [["How do you cross one?", "Looking at the far side and being rude under my breath. Works so far."]],
};

/** What people do for a living now. Keys are templates; the first few only make sense in that trade. */
export const TRADE_TALK: Record<string, QA[]> = {
  reedbank_chandler: [
    ["What do people forget to pack?", "Something to mend a small break. They remember the whole outfit and forget the cord that holds it together.", "Lamp oil. People buy a light for the first night and forget there may be a second.", "A way to carry what they catch. A creel leaves your hands free for the walk back."],
    ["How do you choose what to stock?", "I write down requests I couldn't fill. After a few days you can see what's actually missing.", "I watch what comes back worn out. That tells me more than what looks good on the counter.", "Small things first. A missing hook or fitting can stop a whole day's work."],
    ["What do you like about the quay?", "I get to see what people make with the things they buy. That was rare at the ferry stores.", "Someone usually knows where a delivery has got to. The difficult part is finding that person.", "The view changes while the work stays familiar. I like having both."],
  ],
  net_mender: [
    ["What makes a repair last?", "Find where the strain comes from before covering the hole. Otherwise the new seam is just the next thing to tear.", "Leave enough sound material around the patch. A neat little repair isn't useful if the edges pull away.", "Check the neighboring stitches. Wear rarely stops exactly where the hole does."],
    ["What do you enjoy making?", "A cap that fits properly. People stop adjusting it and forget it's there.", "A good shoulder strap. You can see the difference when someone lifts a full basket.", "Something with a plain, even seam. Not every job needs to be a rescue."],
    ["Would you teach someone?", "I'd start with a scrap, not their only coat. It helps to have room for mistakes.", "If they have time to practice. Watching once is useful, but their hands need a turn.", "I'd ask them to explain what they repaired. It's how I find out what I forgot to teach."],
  ],
  river_cook: [
    ["What goes into the meals here?", "Fish when we have it, dry peas and barley when we need to stretch a pot, and whatever greens came in that day.", "The chowder uses sweetcorn. The barley stew has watercress. Ask before ordering if there's something you don't eat.", "Mostly things that keep until the next delivery. Fresh ingredients get their turn as they arrive."],
    ["What changed when you left the boats?", "Nothing slides off this counter. I still leave a hand beside a bowl without thinking.", "I can plan around a garden now. On the boat I planned around the next landing.", "The people eating here stay long enough to tell me what they liked. Sometimes at considerable length."],
    ["Do you get tired of cooking?", "Of cooking, occasionally. Of cleaning the same pot, much more often.", "I like a meal someone else has made. I try very hard not to stand behind them while they make it.", "I take a walk when the shift ends. The kitchen feels smaller if I never leave it."],
  ],
  pump_keeper: [
    ["What do you check first?", "What changed since it last worked. A new sound, a loose fitting, a repair somebody forgot to mention.", "The simple things, even if I've checked them before. Especially if someone says it can't be the simple things.", "The record of the last repair. Guessing is expensive when there are few spare parts."],
    ["Why label everything?", "The next person may be tired, hurried, or unfamiliar with the station. A clear label saves them a guess.", "Because I don't remember as much as I think I do. The labels are partly for me.", "So a part can be returned to the right place without waiting for me to come back."],
    ["What do you do when everything works?", "Finish the notes I put off while it was broken. Then I try to leave at a sensible hour.", "Show someone else what to watch for. I would like to take a day away without the station missing me.", "Sit outside for a while. It takes a few minutes to stop listening for a fault."],
  ],
  orchard_keeper: [
    ["Which tree's your favorite?", "The crooked one at the end of the row. It fruits out of spite.", "The oldest. Half of it's dead, and the other half hasn't been told.", "Whichever one I've just stopped worrying about."],
    ["Do people steal the fruit?", "Birds do. People mostly ask, if you look like someone who can be asked.", "Some. I leave a low branch for them. It saves the high ones.", "Hungry isn't stealing. Selling it back to me, that was stealing."],
    ["How do you keep track of the trees?", "Each row has numbers. I note what needs attention before I forget which tree I meant.", "I keep the old notes beside the new ones. One poor harvest doesn't tell the whole story.", "A notebook and a slow walk. Mostly the slow walk."],
    ["What makes the work worthwhile?", "Seeing a tree we nearly gave up on carry fruit again.", "When someone comes back to tell me what they cooked. I spend so long looking at fruit that I forget where it goes.", "Teaching someone a row well enough that I can leave it in their care."],
  ],
  preserves_cook: [
    ["What's the trick to a good jar?", "Use the kitchen's preserve recipe and keep the batch labeled. I don't improvise the important steps.", "Clear instructions, clean equipment, and enough time to follow the recipe properly.", "Knowing what's in it and when it was made. A nice label should tell you something useful."],
    ["Do you ever get sick of fruit?", "I dream about gravy.", "By autumn I can't look at a plum. By February I'd marry one.", "I'm sick of peeling. Eating, I can manage."],
    ["How do you organize a busy kitchen?", "Give each person a clear job and somewhere to put the finished work. Otherwise everyone ends up carrying the same bowl.", "Leave time for washing up. People plan every part except the part that gets the kitchen ready for tomorrow.", "Keep the ingredient list with the batch. Nobody should have to guess what's in a meal."],
    ["What do you miss from the school kitchen?", "Knowing roughly how many people would arrive. Though roughly did a lot of work in that sentence.", "The notes children left with their trays. Some were complaints, but they were wonderfully specific.", "Working with the same crew. We could tell who needed a hand without a whole conversation."],
  ],
  orchard_cooper: [
    ["How do you stop a barrel leaking?", "You don't. You fill it with water and let the wood think it over.", "Patience, and then a mallet.", "Make the next one better. The first one's for nails."],
    ["Is it hard to learn?", "A week to learn it, and ten years to stop swearing.", "The hands get it before you do. Then you've to stop explaining it to them.", "Not if you like being wrong by a hair, all day long."],
    ["Do you still make furniture?", "When I can get the wood. A chair is a nice change from another container.", "Mostly repairs. People bring me a stool they won't part with and pretend it's just any stool.", "I keep the better offcuts for it. One day they'll become something instead of taking up a corner."],
    ["How do you decide what to repair?", "Ask what the owner needs it to do. A sound working repair matters more than making it look new.", "Check the part beside the break. I don't want them coming back tomorrow with the same problem farther along.", "Some things are worth keeping for their fittings. I explain that before taking anything apart."],
  ],
  cellar_brewer: [
    ["What's the worst batch you ever made?", "I got the label wrong and had to set the whole batch aside. A very expensive reminder to check my notes.", "I used too much of the wrong fruit. Nobody asked me to repeat it, which was merciful.", "One I forgot to record properly. Even if it had been good, I couldn't have made it again."],
    ["How do you know when it's ready?", "I check the batch status. A quiet room isn't a reliable clock.", "The batch record tells me when it's ready to collect. Waiting is part of the work.", "Each batch has its own time. Starting another doesn't hurry the first along."],
    ["What goes in the batch book?", "Ingredients, starting time, and anything I changed. Memory becomes very confident when it's wrong.", "Enough that someone else can follow the work. A note only I understand isn't much help.", "The failures too. Especially those. I don't need to make the same mistake twice to fill a page."],
    ["What did the laboratory teach you?", "Label things before setting them down. The bench will not remind you what was in your hand.", "Write what happened, not what you hoped would happen.", "Ask when you aren't sure. It's less embarrassing than explaining why you pretended to know."],
  ],
  survivor: [
    ["How do you get by out here?", "Little and often. Eat something, find something, hide from something. Then it's Tuesday again.", "I look where other people have already looked, only slower.", "I'm nice to people with fires. It's got me further than you'd think."],
    ["Is there a trick to finding food?", "Look low. Everybody clears the shelves at eye height and forgets they've got knees.", "Smell first, then open. In that order. Don't ask how I learned.", "Follow the birds, not too close. They know, and they don't like being followed."],
    ["What do you carry, and why?", "A tarp. It's a roof, a sled, a raincoat and a bathtub. I'd marry it.", "Less than last month. Every month I find out something else I don't need.", "String. You can't have enough string, and you can't explain it to people who don't know."],
  ],
  scavenger: [
    ["What's the best thing you ever found?", "A piano, in tune, in a house with no front. I couldn't carry it. I played the one song I know and left it there.", "A drawer full of birthday candles. I've sold them one at a time for two years.", "Forty pairs of left shoes. Don't laugh. There's a fellow with one foot who thinks I'm a saint."],
    ["How do you decide a price?", "I look at your shoes. Then I pretend I didn't.", "What it cost me to carry, plus what it'll cost me to miss it.", "I say a number and watch your eyebrows."],
    ["Isn't it dangerous, carrying all this?", "It's heavy. That's my security system. Nobody's ever robbed me twice.", "I give a little away on every road. People don't rob the one who gave them soap.", "Everybody needs somebody to sell to. Even the ones with knives. Especially them."],
  ],
  salvage_mechanic: [
    ["What breaks most?", "Whatever somebody already fixed with tape. The tape's fine. It's always what's under it.", "Hinges. Everyone thinks it's engines. The world's held up by hinges."],
    ["Can everything be fixed?", "Yes. That's not the same as should.", "No. But most of it's only dirty."],
    ["Who taught you?", "A tractor. It was very patient, and it only broke one of my fingers.", "My aunt. She'd hand me something in pieces and go have lunch."],
  ],
  itinerant_tailor: [
    ["What does my coat say about me?", "That you've slept in it, run in it, and never once hung it up. I'd reinforce the elbows.", "That somebody tried to grab you by the collar. The stitching never forgives."],
    ["Do people care how they look?", "More than ever. You'd be amazed what a straight hem does for somebody who's lost everything else.", "They say not. Then they ask if I've got it in blue."],
    ["What's the hardest thing to sew?", "Children's clothes. You can't measure anything that won't stop.", "A flag. Everybody has opinions."],
  ],
  camp_cook: [
    ["What's the secret?", "Salt, and not telling them what it is until they've finished.", "Feed the quiet ones first. The loud ones'll let you know."],
    ["What's the strangest thing you've cooked?", "Somebody brought me a peacock. I plucked it for two hours. It tasted like effort.", "Cattails. All of them, end to end. There's a whole meal in a ditch if you're polite to it."],
    ["What would you give for one more meal?", "Butter. I'd give you the whole wagon for a pound of butter and a quiet room.", "A lemon. One. I'd make it last till spring."],
  ],
  herbalist: [
    ["Do the plants really work?", "Some do. Some give you something to do while you get better. I won't sell you the second kind without saying so.", "Willow bark works. Hope works a bit. I keep them in separate jars."],
    ["How do you know what's safe?", "Somebody before me got it wrong and somebody else wrote it down. I carry the book, and I'm grateful to the first one.", "I taste a little, and wait a day. I've had some interesting days."],
    ["What do you grow yourself?", "Mint, in a bucket. Never let it out of the bucket. That's all the wisdom I have.", "Whatever's coming up through the sidewalk. I just put a fence round it and call it mine."],
  ],
  radio_tinker: [
    ["What do you hear out there?", "Mostly weather. Sometimes somebody reading numbers. Once, a whole song. I didn't dare breathe.", "A woman who says goodnight. Every night, no call sign, just goodnight. I say it back."],
    ["Is anyone answering?", "Somebody's always answering. They're just not always answering you.", "Less than last year. More than the year before."],
    ["How far does it reach?", "Farther at night. The sky comes down and gives you a hand.", "To the next hill, and then it's manners. You wait for somebody on the hill."],
  ],
  caravan_guard: [
    ["Ever lost anyone?", "One. I know the road, the day and what we were talking about. It wasn't anything. It was sandwiches.", "Yes. That's why I'm good now. I'd rather have been good then."],
    ["What do you watch for?", "Birds going up all at once. And anywhere I'd stop, if I were them.", "Whoever's watching us back. It's nearly always a goat."],
    ["Is it worth the pay?", "They feed me and nobody asks me to sing. I've had worse offers.", "It's worth getting there. You see their faces when the wagons come in."],
  ],
  trail_ranger: [
    ["What have you tracked lately?", "A dog, three days, for a kid who'd lost it. It was under the kid's own porch. I've told nobody but you.", "Somebody with a limp and a heavy bag. I hope they set it down."],
    ["What should I look for on a trail?", "What's missing. No birds, no bugs, no wind in one patch of grass. That's where something is.", "The edges of the print. Sharp means hurry up. Soft means put the kettle on."],
    ["Do you like people at all?", "In moderation. They're noisy, but they've got stoves.", "One at a time, outdoors. Like now. This is fine."],
  ],
  traveling_courier: [
    ["What's the oddest thing you've carried?", "A tooth, with a note. The note said, told you so.", "A key. No address, only a first name. I found her. She cried, and never said what it opened."],
    ["Do you ever look inside?", "Never. If I don't know, nobody can beat it out of me. Also I'd be terribly tempted.", "I shake them. Everyone shakes them."],
    ["What's the fastest way anywhere?", "Leave before you're ready. Walk slower than you want to. Don't sit down till it's behind you.", "Not getting robbed. You can lose a week that way."],
  ],
  homesteader: [
    ["What happened to your place?", "It's still there. It's got other people in it. They've painted it. It looks nice, damn them.", "The well went bad. You can argue with weather, and you can argue with neighbors. You can't argue with a well."],
    ["Will you build again?", "I've got the seeds and I've got the drawing. I keep adding a porch.", "As soon as I trust a piece of ground. It takes me about a year to trust anything."],
    ["What do you miss about it?", "Knowing which stair creaked.", "Having a place to be annoyed about. Gutters. I miss my gutters."],
  ],
  scrap_prospector: [
    ["How do you find the good stuff?", "Look for where somebody got scared off. A tool left lying is a map.", "Tap it. Copper's got a voice. You learn it, or you carry a lot of steel."],
    ["What's scrap even worth?", "Exactly what the next person needs to hold their door shut.", "It's worth what you'd pay not to go in there yourself."],
    ["Ever been trapped?", "Under a staircase, six hours. I sang. I got through every song I knew, and two that I made up. I've still got one of them.", "Once. A stranger pulled me out and then robbed me. I've never known how to feel about that."],
  ],
  pickpocket: [
    ["You meet a lot of people?", "Oh, I bump into them all the time.", "Everyone's somebody's cousin. You'd be surprised what they tell you when they're holding their own hat."],
    ["What do you do for a living?", "I travel. I tidy up. I notice when things are loose.", "This and that. More that than this."],
    ["Quick hands you've got.", "Cards. My grandfather. Never you mind.", "Cold ones, mostly. I have to keep them moving."],
  ],
  river_outfitter: [
    ["Is the fishing any good?", "It's good when you're not hungry. They know. I don't know how, but they know.", "Early, quiet, and don't stand up. That's the book, and I've just given it to you free."],
    ["Do you trust the river?", "I trust it to be a river. It's people on it I check twice.", "It's taken two boats and a brother-in-law. I'd still rather be on it than beside it."],
    ["What do beginners get wrong?", "They fight the fish. Let it get tired of you first. That works on most things.", "Boots. You go in wearing boots, you're staying in."],
  ],
  seed_keeper: [
    ["What's the oldest seed you have?", "A bean my great-grandmother carried in her hem. It's ugly, it's tough, and it comes up in anything. It's a family likeness.", "Squash, older than me. I plant one a year and hold my breath."],
    ["Why seeds?", "Because everybody was fighting over the cans, and nobody was looking at the packets.", "It's the only thing I know of that's worth more if you bury it."],
    ["Do you ever eat them?", "Once. The second winter. I ate a whole summer that never happened. I don't recommend it.", "I've thought about it. I've sat there with the jar in my lap. Then I've gone to bed."],
    ["What else can I grow?", "I've added radish, turnip, leek, and kale seeds. Each has a harvest you can eat or cook.", "Leeks go into the barley soup, and the turnips work with dried peas. Ask the cook for the recipes.", "Kale and radishes give you two different things to do with a small planter. Choose something you'll enjoy using."],
    ["Do you keep notes on the harvest?", "The planting, the tending, and what came back. Next season's advice ought to come from something I actually recorded.", "I ask people to tell me how their seeds did. A packet leaving the stall isn't the end of the story.", "I keep the labels with the notes. An excellent harvest of something unnamed is frustratingly hard to repeat."],
  ],
  toolsmith: [
    ["How do I look after a blade?", "Dry it. That's nearly all of it. Folks want a ceremony. Dry it.", "Little and often, same angle, and stop before you're proud of it."],
    ["What's the best thing you've made?", "A hinge. It's on a clinic door. It doesn't squeak. Nobody will ever know, and I think about it daily.", "Half a pair of scissors. The other half's my sister's, and she's up the road somewhere."],
    ["Do you make weapons?", "I make edges. I've stopped asking what they're for, and I don't sleep as well as I did.", "I make hammers. What you do with a hammer is between you and the nail."],
  ],
  stationer: [
    ["Who still buys paper?", "People with something to say and nobody to say it to. It's a bigger market than it was.", "Kids. They've never had a clean sheet before. You should see how small they write."],
    ["What do people write?", "Names, mostly. Lists of names. They come back for more paper.", "Apologies and recipes. Sometimes on the same sheet."],
    ["Do you keep a diary?", "I write one line a day. Yesterday's says, rain, sold two pencils, saw a fox.", "I started one. It got to be all weather and complaints. I'd read it, though."],
  ],
  bridge_engineer: [
    ["How do you know if one will hold?", "Listen before you look. A bridge that's quiet under load is thinking about something.", "Rust on the outside is a coat. Rust in the joint is a diagnosis."],
    ["Who are you doing it for?", "Whoever's next. I've never met them. I hope they're not heavy.", "There's a woman who crosses one of mine every week to see her mother. She's never once looked down. That's the review I want."],
    ["Did you ever get one wrong?", "Nobody was on it. I say that first. Then I lie awake anyway.", "Every one's wrong. You just try to be wrong in the safe direction."],
  ],
  schoolteacher: [
    ["What do the kids ask about?", "Whether everyone really had their own refrigerator. They think I'm making it up. I've started to wonder.", "Airplanes. They want to know who swept up there."],
    ["Is it hard to teach them?", "They learn fast. They've got reasons. I'd trade it for one bored child staring out of a window.", "Reading's easy. Sharing's hard. It was always that way round."],
    ["What's the lesson today?", "Maps. First you draw where you sleep. Then you draw where you'd run. Then we do rivers, to calm down.", "Fractions. I use a biscuit. Attendance is excellent."],
  ],
  night_watch: [
    ["What's it like, the night watch?", "Long, then very short, then long again.", "You find out what you think about. I'd advise against it."],
    ["How do you stay awake?", "I do the states and capitals. Then I do them again, with feeling.", "Cold feet and a guilty conscience. Never fails."],
    ["What have you seen, out there?", "A light, up high, that moved wrong. I wrote it down. Nobody's asked, so I'm glad you did.", "A whole herd of deer walking down the middle of the road like a parade. I nearly saluted."],
  ],
  marsh_guide: [
    ["How do you know where to step?", "Where the red grass is, you're all right. Where it's bright green, you're lunch.", "I don't lift my feet till the last one's happy."],
    ["Ever lost a customer?", "Misplaced. We found him. He'd made friends with a heron.", "Not one I liked."],
    ["Why live out here?", "Nobody marches into a marsh. They try it once.", "Listen. That's frogs. They stop if anyone comes. Best alarm in the world, and it sings."],
  ],
  field_medic: [
    ["What do you see most of?", "Feet. Everyone wants to talk about gunshots. It's feet.", "Teeth. If I had one wish I wouldn't even spend it on peace. Teeth."],
    ["How do you choose who's first?", "Whoever's quiet. If they can shout at me, they can wait.", "You look, you pick, and you don't look back till it's done. Then you go be sick behind something."],
    ["Do you treat raiders?", "I treat holes. The rest of them can explain itself to somebody else.", "Yes. I've had them cry on me, same as anyone. I charge them double in bandages."],
  ],
  drifter: [
    ["How long do you stay in one place?", "Till somebody learns how I take my coffee. Then it's time.", "Three nights. By four you've got opinions about the neighbors."],
    ["What are you walking away from?", "You've got that backwards. I'm just very bad at arriving.", "Nothing that's following me. I check."],
    ["Do you ever get lonely?", "I get quiet. It's near enough next door that I wave to it.", "Sundays. I don't even know when they are any more, and I still get them."],
  ],
  freelance_mercenary: [
    ["What won't you do?", "Kids, clinics, and anyone who's fed me. It's a short list. It's cost me more work than you'd think.", "Work for anyone who says it'll be easy."],
    ["Who pays best?", "Frightened people. I give them a discount. It's bad business.", "The ones who don't come along. Never work for somebody who won't come along."],
    ["Do you ever regret it?", "Third job. I'd been told they were raiders. I check now. I check every time.", "On Tuesdays. I've got it down to Tuesdays."],
  ],
  pdx_pit_fighter: [
    ["Why do you fight?", "It's the only place anyone rings a bell to make it stop.", "They feed you either way. Losing's just more expensive on the teeth."],
    ["What's the crowd like?", "Loud till somebody's really hurt. Then you hear them remember they're people.", "There's an old lady, front row, brings me a boiled egg. I've never lost with that egg in me."],
    ["Any advice for a fight?", "Breathe out. Everyone holds it. You'd be surprised how much of a fight is just remembering to breathe.", "Watch the hips. Faces lie. Hips have never told a lie in their lives."],
  ],
  gorge_toll_hand: [
    ["Do people ever just refuse?", "They stand there. I stand here. Then it rains. They pay.", "One told me it was a public road. I said I was the public."],
    ["What happens to the money?", "Boss counts it, we eat, somebody fixes the rope. You'd be amazed how much of evil is rope.", "Half goes to the boss and half to the pot. The third half's a mystery."],
    ["Do you like the work?", "I like the view. You see everyone on their way to something. Nobody ever tells you how it went.", "I like the boots it bought me."],
  ],
};

/** For whoever isn't in the table, by role. */
export const ROLE_TALK: Record<string, QA[]> = {
  trader: [
    ["What sells best?", "Socks. Soap. Anything that makes you feel like a person for five minutes.", "Batteries, till it rains. Then it's tarps, and everyone acts surprised."],
    ["What would you never sell?", "My ladle. Don't ask. People have asked.", "The good knife. Everyone's got a thing they'd starve beside."],
    ["Who's your worst customer?", "The one who tells me what it used to cost. I was there. I know what it used to cost.", "Anyone who says they're just looking, and then breathes on the glass."],
  ],
  guard: [
    ["Quiet shift?", "Don't say that. Never say that. Now we'll have a goat or a war.", "Quiet's the job. When it stops being quiet, the job's already gone wrong."],
    ["What are you guarding, really?", "Twenty people asleep. That's all it ever is, whatever they put on the sign.", "A door. You'd be amazed what people will do to a door they've been told not to open."],
    ["What would you be doing instead?", "Sitting down.", "Sleeping. Fishing. Sleeping while fishing."],
  ],
  survivor: [
    ["What keeps you here?", "I stopped to tie a lace, about a year ago.", "Somebody needed a hand, and then somebody else did. Now I've got a mug with my name on."],
    ["What's a normal day?", "Water, wood, worry. Then a bit of a sit.", "I keep waiting for one, so I can tell you."],
  ],
  raider: [
    ["How did you end up doing this?", "I was hungry, and they had soup. You want it to be more than that. Everybody does.", "I got robbed. By them. They said I took it well.", "One bad day, and then I was good at it. That's the part nobody warns you about."],
    ["Do you ever think about stopping?", "Every time it rains. Then it stops raining.", "And do what? Sell socks?", "I knew somebody who stopped. Nice funeral."],
    ["What's the worst part?", "The smell. Nobody washes. I've brought it up.", "When they thank you for not hurting them. I'd rather they swore.", "Sleeping. You lie there and work out which of your friends it'll be."],
    ["What would you do if I robbed you?", "Laugh. Then not laugh.", "Tell everyone it was six of you."],
  ],
};

/** What it's like to belong to one of the factions, asked of its own people. */
export const MEMBER_TALK: Record<string, QA[]> = {
  continuity: [
    ["Did you sign up, or were you signed up?", "I signed up in a parking lot, for a blanket. It was a good blanket. I've still got it, and they've still got me.", "There was a form. I'm told I was very keen."],
    ["Do you believe in it?", "I believe in breakfast at six. Everything after six is above my grade.", "I believe somebody has to have the list. I used to believe more than that."],
  ],
  canada: [
    ["Do you want to go home?", "Every day at about four in the afternoon. Then it's supper, and somebody's stitches need doing.", "My mum's got my room just how I left it. Which is a mess. She writes to complain."],
    ["Why not just take over?", "We're here to provide relief. Running somebody else's town isn't part of that assignment.", "People here already make decisions about their lives. Having a ship doesn't give us the right to make those decisions for them."],
  ],
  mexico: [
    ["Who are you taking home?", "People who asked for passage south. We check where they want to go and who they're traveling with. Nobody has to leave with us.", "Some passengers have relatives waiting. Others need help finding somewhere to go. That takes more work than putting a name on a list."],
    ["What do you miss most?", "Having an evening I could make plans for. Even something small, like meeting a friend after work.", "My brother sends descriptions of what he's fixing at home. I'd like to be there arguing about how to do it.", "My books. I brought one and know it much too well now."],
    ["What does a normal shift involve?", "A handover first. Who's away, which vehicles are ready, whether anyone needs help. After that it depends where I'm assigned.", "More waiting than people expect. We need someone available when a scout returns or a passenger has a problem."],
    ["Does everyone want to stay?", "No. Some want to keep the kitchens running; some have family waiting south. We talk about it, usually after the work is done.", "I'm ready to leave. I can say that and still do my job here."],
    ["How do you keep in touch with home?", "Letters travel with anyone heading the right way. I date mine carefully. An old letter arriving late can worry people.", "I ask at each radio stop. Sometimes there's a message. Most times there isn't, but I keep checking."],
    ["What helps when you're off duty?", "Someone here plays chess. We've been using the same board for weeks. I finally won yesterday.", "A walk without carrying a report. I still notice the roads, but I don't write anything down.", "We swap books. The person who owns mine keeps asking whether I've reached the good part."],
  ],
  redoubt: [
    ["What was it like, being ready?", "We were ready for a month. It's been a good deal more than a month.", "Lonely. You sit on forty barrels of wheat and you can hear the town."],
    ["Do you ever let anyone in?", "Used to. There's a row of small crosses up there that'll tell you how that went.", "We've let in some. They married in. That's about the only door that opens."],
  ],
  commons: [
    ["Who's in charge today?", "Whoever's holding the spoon. Ask me again in an hour.", "Nobody, and he's doing a terrible job."],
    ["What do you do with people who won't help?", "Feed them. Complain about them. Feed them again. It's nearly always grief, and it nearly always passes.", "We had a meeting about that. It was in the spring. It may still be going."],
  ],
  council: [
    ["What did you do today?", "Four hours on the crane, two on the drainage, one on a motion about the drainage.", "Seven hours. It's on the board. You can check. Everybody does."],
    ["Is it fair, working for your plate?", "It's fairer than it was when I worked for somebody else's.", "Ask me when I've got a bad back. Then ask the ones who voted I should eat anyway."],
  ],
  vancouver: [
    ["Why keep the bridge shut?", "Because the first time we opened it, we were counting heads for a week. The wrong way.", "Between us, I don't know what'd happen if we opened it. That's the reason. That's the whole reason."],
    ["What's it like on the other side?", "Hungry. Clean. Everyone's very polite about how hungry it is.", "Quiet. Too many of us are up here for it to be anything else."],
  ],
  rust_gang: [
    ["Do they look after you?", "They fed me the first night and never asked my name till morning. Show me who else did that.", "Till you're slow. Then they look after somebody faster."],
    ["What's Rook like?", "Remembers your name. That's worse than it sounds.", "Bigger up close. Quieter, too."],
  ],
  ash_circle: [
    ["What did you burn?", "My house. My letters. I kept my shoes. They say I'll get there.", "Everything with a name on it. You feel so light. Then it's cold. Nobody mentions the cold."],
    ["Are you happy?", "I'm not afraid. I've forgotten if there's a difference.", "It's quiet. I came for the quiet."],
  ],
};

/** Small things anybody has an answer to. Each person keeps a few of these, and one answer to each. */
export const SMALL_TALK: { id: string; qa: QA }[] = [
  { id: "miss", qa: ["What do you miss most?", "Hot showers. I'd fight you for one, and I like you.", "Being bored. Properly bored, on a Sunday, with nothing chasing me.", "Ice. In a glass. The noise it made.", "Music I didn't have to make myself.", "My own front door. The exact sound of it.", "Complaining about the bus.", "The smell of a bakery at five in the morning.", "Being nobody in a crowd.", "Oranges.", "My terrible neighbors. They were terrible. I'd have them back tomorrow."] },
  { id: "keep", qa: ["What do you still carry from before?", "A house key. No house.", "A library card. I like the picture.", "My grandfather's watch. It stopped the week he did, and it's right twice a day, which is more than he was.", "A bus ticket. I was going somewhere.", "A recipe in my mother's writing. Half of it's gone. I can still do the half.", "A photo of a dog. Not my dog. It's a good dog, though.", "A pen that ran out. I'll find ink one day, and then you'll all be sorry.", "One earring. I hope somebody out there's got the other."] },
  { id: "good", qa: ["What was the last good thing that happened?", "Somebody shared an orange with me. Segment by segment, like it was money.", "I slept till it was light. The whole way.", "A kid waved at me. For no reason. I've been going on that for a week.", "I found dry socks inside dry boots. I said thank you out loud.", "A bird landed on my pack and stayed. I didn't move for so long that my foot went numb.", "I laughed so hard I had to sit down. I can't even remember what it was.", "It rained on the day I had buckets out.", "I got a splinter out I'd had since spring."] },
  { id: "learned", qa: ["What have you learned out here?", "Everyone's nicer after they've eaten. Including me.", "Never put down your bag to be polite.", "You can sleep anywhere if you've been scared enough.", "Knock. Even now. Especially now.", "The one who says trust me has said it before.", "Go round. It's nearly always quicker.", "That I can cut hair. Who knew?", "If a thing looks easy, look up."] },
  { id: "laugh", qa: ["What makes you laugh?", "Geese. They've no idea anything's happened.", "People who still lock their cars.", "I saw a sign the other day. No parking, fines doubled. Nothing for a mile but weeds.", "My own cooking. After a while.", "A man tried to rob me with a stapler. I gave him some bread. Well, you'd have to.", "Me, running. I'm told it's something to see."] },
  { id: "song", qa: ["Do you know any songs?", "The first verse of about four hundred.", "Commercials, mostly. I can do you a mattress store.", "One. It's filthy. Buy me a drink.", "My mother's. I'd have to turn round to sing it.", "I used to play the clarinet. You're welcome that I don't have it.", "Only the one everybody knows. I hum it when I'm walking and I hate it."] },
  { id: "after", qa: ["Do you think it'll ever go back?", "Back? No. On, maybe.", "Bits of it. I hope they're choosy about which.", "Ask the blackberries. They think they've won.", "I used to say a year. Every year I said a year.", "It'll be something. It was always something.", "I hope not all of it. I had a terrible job."] },
  { id: "first", qa: ["Where were you when it happened?", "In line. I was so annoyed. I thought about that line for months.", "Asleep. I missed the beginning of the end. Typical.", "On the phone to my sister, arguing about nothing. I'd give a lot to finish that argument.", "Which part? There were about six. I noticed at the third.", "At work. We finished the shift. Isn't that stupid? We cleaned up and everything.", "Halfway through a haircut."] },
  { id: "trust", qa: ["How do you decide who to trust?", "I watch what they do with the last of something.", "Whether the dog likes them. When there's a dog.", "I don't decide. I just notice one day that I've turned my back on somebody and I'm all right.", "Slowly, and then stupidly, all at once.", "If they say sorry when they bump into a chair.", "Shoes. Don't laugh. Look at how people tie their shoes."] },
  { id: "skill", qa: ["What are you good at?", "Waiting. It's underrated.", "Knots. I've no use for most of them, but they're lovely.", "Going unnoticed. You only saw me because I let you. Well. That, and I was talking.", "Guessing the weather from my knee. It's right about as often as the radio was.", "Finding the one chair that doesn't wobble.", "Mending things for people who don't say thank you. Then I'm good at that, too."] },
  { id: "dream", qa: ["What did you dream last night?", "That I was late for something. I woke up so relieved.", "A supermarket. All lit up. I had a cart with a good wheel.", "Teeth again.", "My old kitchen, but the river was in it. We were all being very polite about the river.", "I don't, any more. I lie down and then it's cold and it's morning.", "That I'd found my other glove. Woke up. No glove."] },
  { id: "advice", qa: ["Any advice for somebody new to this?", "Dry feet. Everything else you can fix later.", "Learn one person's name everywhere you go. Then you've got somewhere to come back to.", "Don't eat it just because you found it.", "Sit down before you're tired.", "Be the second one through the door.", "If you hear nothing at all, leave.", "Lie about how much food you have. Both ways, depending."] },
  { id: "luck", qa: ["Are you superstitious?", "I say good morning to magpies. I'm not stopping now to find out.", "I never whistle after dark. I don't believe in it. I just don't do it.", "I had a lucky coin. Spent it. That was the luck, I think.", "I touch every door frame. It's got to where I notice the ones that have no door.", "No. Touch wood."] },
  { id: "animal", qa: ["Did you have a pet?", "A fish. It outlived two of my relationships.", "A cat, in the sense that a cat had me.", "A parrot. It's out there somewhere, swearing in my mother's voice.", "Allergic to everything. All those years. Now I'd let a dog sleep on my face.", "A tortoise. I like to think he hasn't noticed.", "Rats, on purpose. People edge away when I say so."] },
  { id: "change", qa: ["Has it changed you?", "I used to send food back. In restaurants. I think about that person, and I wish them well.", "I can whistle now. It's been a mixed bag.", "I cry at nice things and not at bad ones. It's inconvenient.", "Ask somebody who knew me. You can't, though, can you? There it is.", "I'm braver. I'd have been happy as a coward.", "I say good morning to people. I used to cross the street."] },
  { id: "rule", qa: ["Have you got any rules?", "Never go back for a hat.", "Three. I've broken two. The third one's about mushrooms.", "Eat with people. Sleep alone. Not the other way round, till you know them.", "Leave a place a bit better than I found it. Even if it's only shutting a gate.", "Nobody gets my left boot. There's a story there, and you can't have it either.", "Say goodbye properly. You get enough of the other kind."] },
];
