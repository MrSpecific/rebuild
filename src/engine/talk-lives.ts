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
    ["Could you still drive one?", "I think so. I'd want time to check it over first. It's been a while, but I knew that bus well."],
  ],
  "a nurse": [
    ["Do you still look after people?", "I tell them I've stopped. Then somebody holds out an arm, and I'm already looking for clean water."],
    ["What was a good night?", "When everyone was settled by the end of the shift and I could give the next nurse an easy handover."],
  ],
  "a schoolteacher": [
    ["Did you ever see any of them again?", "One former student, years later. Taller than me by then. We talked for a while, but neither of us knew where the others had gone."],
    ["What would you teach now?", "Reading and arithmetic, to start. I'd like the children to have books they could choose for themselves, too."],
  ],
  "a line cook": [
    ["What did you cook best?", "Eggs. I worked a lot of breakfasts. I liked getting a whole table's orders ready at the same time."],
    ["Do you still cook?", "When I can. I miss having ingredients to choose from, but I still like making a meal for people."],
  ],
  "a roofer": [
    ["What goes first on a roof?", "I'd check the flashing around the edges and openings. Water can travel quite a way before it drips through."],
    ["Aren't you afraid of heights?", "Sometimes. Knowing the work helped, but I never got casual about being up there."],
  ],
  "a bank teller": [
    ["What happened to the bank?", "The last day, we opened on time. Nine o'clock. Four of us behind the glass and nobody came in. I balanced my drawer."],
    ["Did you take any of it?", "One roll of quarters. For the laundry. That's how sure I was it would all be over by the weekend."],
  ],
  "a college student": [
    ["What were you studying?", "Marketing. I liked the research part, finding out why people chose one thing over another."],
    ["Would you ever finish?", "I'd like to keep studying, even if there's no degree at the end of it. I still look for textbooks."],
  ],
  "a long-haul trucker": [
    ["What was the best stretch of road?", "The high desert before dawn. I'd stop for coffee and watch the light come up. I liked having that time to myself."],
    ["What were you hauling, at the end?", "Garden supplies. Eleven pallets, and I'd already called ahead about the delivery. I never made it to the warehouse."],
  ],
  "a vet tech": [
    ["What did animals teach you?", "To slow down. I got better at noticing when an animal was frightened before I tried to do anything."],
    ["Did you have any of your own?", "Three cats nobody else would take. I left the window open for them. That's what I tell people. I left it open."],
  ],
  "an electrician": [
    ["Do you miss the lights?", "I miss the hum. You never noticed it. Then it stopped, all over town, and dogs started barking."],
    ["Can you get anything running?", "Small things, sometimes. It depends on what parts are left and how badly they're damaged."],
  ],
  "a preacher's kid": [
    ["Do you still pray?", "I complain. My father always said that counted."],
    ["What would your father say about all this?", "That the roof fund was finally somebody else's problem. He was funnier than people knew."],
  ],
  "a mall security guard": [
    ["What was the worst thing you ever stopped?", "A fight in the food court. Mostly I remember trying to get everyone else out of the way until help came."],
    ["What happened to the mall?", "Folks lived in it a while. Somebody took the shoe store, somebody took the pretzel stand. I still did my rounds. They seemed to like it."],
  ],
  "a farmhand": [
    ["What should I know about growing things?", "Get to know the ground you're planting in. We spent a lot of time preparing beds before anything went into them."],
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
    ["Does the forest look different now?", "The paths are growing over. Some clearings I used to know are hard to find now. I miss seeing people out enjoying them."],
  ],
  "a seamstress": [
    ["What was the last thing you made?", "A wedding dress, for a wedding on a Saturday. They came for it anyway. Got married in my shop, with the lights out."],
    ["Do you still sew?", "Every coat you see on me is four other coats. Look at the seams. Go on, I'm proud of them."],
  ],
  "a water plant operator": [
    ["Is any of the old water safe?", "I wouldn't trust it just because it looks clear. Without knowing the source or what's happened to the pipes, I couldn't tell you."],
    ["How long did you keep it going?", "Nineteen days past when they told us to go home. I counted, because every morning I wrote the date on the pressure log."],
  ],
  "a night janitor": [
    ["What did you find, cleaning up?", "Love letters. Uneaten sandwiches. A resignation letter, every few months, balled up in the same trash can. That person never did quit."],
    ["Did you like the quiet?", "I used to. You could hear the building settle, like it was glad to be rid of them. Now it's all like that."],
  ],
  "a bicycle mechanic": [
    ["What kills a bike?", "Neglect, usually. A small problem gets left until it wears out something else. I saw plenty of bikes that only needed attention sooner."],
    ["Do you still ride?", "When I have one in working order. I don't mind walking it up a steep hill anymore."],
  ],
  "a debt collector": [["Did anyone ever thank you?", "One. Paid me off, shook my hand, and asked if I was eating all right. I think about that more than I'd like."]],
  "a bouncer": [["How do you tell who's trouble?", "You can't always tell. I watched how people treated the staff and tried to speak to them before things got heated."]],
  "a prison guard": [["What did you do with the keys?", "Opened every door and went and sat in my car. Then I drove off. Then I drove back, in case one stuck."]],
  "a car thief": [["What was the best one?", "A little yellow car with very comfortable seats. There was a child's coat in the back. I remember that more clearly than the car now."]],
  "a soldier who stopped taking orders": [["What was the order?", "I'd rather not describe it. Leaving was the only part of it I felt sure about."]],
  "nobody in particular": [["Everybody was somebody.", "I suppose. I had a job, an apartment, a few people I nodded to. I didn't feel very close to anyone."]],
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
    ["What made you leave the cabin?", "I'd started thinking about leaving every morning. Eventually I packed enough for a few days and went looking for people."],
    ["How did you manage on your own?", "I kept to a routine. Chores, meals, a walk if the weather allowed. Some days I found the quiet very hard."],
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
    ["What was in the soup?", "Whatever people could spare. Beans, potatoes, a little salt. An onion made a real difference when we had one."],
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
  "enough scrap to buy a rifle": [["Do you know how to use one?", "Not well enough. I'd need someone to teach me before I could rely on it."]],
  "to see the sea again": [["What's stopping you?", "Honestly? If I get there and it's only water, I won't have anything left to walk toward."]],
  "a real bed": [["What's the worst place you've slept?", "A bathtub in a house with part of the roof gone. It started raining in the night. I didn't get much rest."]],
  "to rebuild a radio and hear another voice": [["What would you say to them?", "I'd ask what the weather's doing. I've practiced. Everyone thinks it'll be something grand, and it'll be the weather."]],
  "revenge on the Rust Gang": [["And after that?", "People keep asking me that. I've started to hate how good a question it is."]],
  "to be left alone": [["Should I go?", "No. You asked. That puts you ahead of most."]],
  "to plant an orchard": [["Why trees?", "I'd like to stay somewhere long enough to see them bear fruit. I'm tired of leaving things unfinished."]],
  "to open a repair shop": [["What would you fix first?", "My workbench. One leg needs replacing. After that, I'd start with whatever people needed most."]],
  "to carry a letter to an old friend": [["What does it say?", "Mostly sorry. It's four pages, and three and a half of them are the weather."]],
  "to teach someone their trade": [["Any takers?", "A kid followed me round for a week once, asking why. I've never been so tired. I'd give a lot for another week."]],
  "a bigger share": [["Bigger than whose?", "Bigger than what I've been getting. I carry as much as the others and come back with less."]],
  "to be the one giving orders": [["What would you order?", "I'd want a say in where we go and what risks we take. I'm tired of hearing the plan when it's already too late to object."]],
  "to get out before it gets them": [["What's keeping you?", "I don't know where I'd be welcome. People remember who I traveled with, and I can't blame them."]],
  "fuel, guns and a fast car": [["Where would you go?", "I haven't picked a place. Somewhere far enough away that I could stop looking over my shoulder."]],
};

/** After they've admitted what frightens them. Keys match FEARS. */
export const FEAR_TALK: Record<string, QA[]> = {
  dogs: [["Did one get you?", "On the calf. It was somebody's pet, with a tag still on its collar. I hadn't thought to keep my distance."]],
  "the dark": [["Does a light help?", "Helps me see. Helps everything see me. I've never decided which of those I'm more afraid of."]],
  "being alone": [["You've got company now.", "Thank you. It does help having someone here for a while."]],
  fever: [["Have you had it?", "Twice. The second time I was too weak to get up for a while. I was lucky someone stayed with me."]],
  "deep water": [["Can you swim?", "Not well. I had a bad scare in a river once, and I've stayed out of deep water since."]],
  "the Rust Gang": [["Have they come after you?", "They took what they wanted from the place where I was staying. I kept out of sight. I still worry they'll recognize me."]],
  "going hungry again": [["How bad did it get?", "Bad enough that I stopped thinking beyond the next meal. I still check my supplies more often than I need to."]],
  "strangers who smile too much": [["I'll try not to smile.", "That was nearly one. I saw that."]],
  "smoke on the horizon": [["What do you do when you see it?", "Count to a hundred. If it's thicker at a hundred, I'm already walking."]],
  "forgetting familiar faces": [["Tell me about one.", "My uncle had a scar through his eyebrow, like a road through a field. There. That's one more day I've kept it."]],
  "having to leave in a hurry": [["What's in the bag?", "Socks, knife, water, matches, one stupid thing. You need one stupid thing. Mine's a harmonica. I can't play."]],
  "bridges that creak": [["How do you cross one?", "Sometimes I don't. I stop and look for another crossing. I'd rather take longer than force myself onto one I don't trust."]],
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
    ["What sells best?", "Socks and soap go quickly. People are usually glad to find either.", "Batteries most days. Tarps when the rain sets in."],
    ["What would you never sell?", "The tools I use every day. I'd have a hard time replacing them.", "A few things I keep for myself. They don't go out with the stock."],
    ["What's difficult about trading?", "People remember what things used to cost. I do too, but getting hold of them is harder now.", "Turning someone away when they need something and we can't agree on a trade. I don't like that part."],
  ],
  guard: [
    ["Quiet shift?", "So far. I've had time to talk, at least.", "Nothing much to report. I'd be happy if it stayed that way."],
    ["What does the work involve?", "Watching who comes and goes, mostly. Checking whether they need help or have business here.", "Keeping an eye out, then passing on what I've seen. The next person needs to know what to expect."],
    ["What would you be doing instead?", "Having a proper rest, without listening for someone calling me.", "Fishing, if I could find a quiet spot and a few hours to spare."],
  ],
  survivor: [
    ["What keeps you going?", "Having something useful to do each day. Even a small job helps.", "The people I get to know. It helps when someone remembers me."],
    ["What's a normal day?", "Finding water, sorting out food, checking my things. It takes up more time than you'd think.", "It depends on where I am. I try to get the necessary things done before I let myself rest."],
  ],
  raider: [
    ["How did you end up doing this?", "I needed food, and they offered me a place. I stayed after I understood what they expected.", "They took my supplies. Then they offered to let me come along. I didn't have much left to lose.", "I started stealing when things got bad. After a while it was how I lived."],
    ["Do you ever think about stopping?", "Sometimes. I don't have a plan for what comes after.", "I'd need somewhere to go and a way to support myself. I haven't worked that out.", "Yes. I don't talk about it much with the others."],
    ["What's the worst part?", "Never being sure who'll stand by you when things go wrong.", "When people thank me for not hurting them. I remember those conversations.", "Trying to sleep while I'm wondering whether my things will still be there in the morning."],
    ["What would you do if I robbed you?", "Try to get my things back. I'd rather we didn't find out.", "That depends what you took. I'm not looking for a fight just because you asked."],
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
  { id: "miss", qa: ["What do you miss most?", "Hot showers. Being able to get clean without making a whole job of it.", "A Sunday with nothing I needed to do.", "Ice in a glass. I still remember the sound.", "Putting on a record while I made dinner.", "Having my own front door to close at night.", "The bus. I complained about it, but it usually got me where I needed to go.", "The smell of a bakery early in the morning.", "Walking through a crowd without being noticed.", "Oranges. Fresh ones, with the peel still on.", "My neighbors. We got on each other's nerves, but I knew them."] },
  { id: "keep", qa: ["What do you still carry from before?", "My old house key. I know I don't need it anymore.", "A library card. The edges are nearly worn through.", "My grandfather's watch. It doesn't run, but I like having it.", "A bus ticket I found in my coat. I'd forgotten the trip until I saw it.", "A recipe in my mother's handwriting. A corner is missing; I remember that part.", "A photograph of a dog. It was tucked into a book I picked up.", "An old pen. I haven't found the right refill yet.", "One earring. The other fell out somewhere along the way."] },
  { id: "good", qa: ["What was the last good thing that happened?", "Someone shared an orange with me. We took our time eating it.", "I slept right through until morning.", "A child waved to me as I passed. I was still smiling a little way down the road.", "I found a pair of socks that were still dry.", "A small bird perched on my pack while I was resting. It stayed longer than I expected.", "I had a good laugh with someone. I don't remember what started it.", "I caught some rainwater before it stopped.", "I finished a repair I'd been putting off. It was a relief to have it done."] },
  { id: "learned", qa: ["What have you learned out here?", "I get impatient when I haven't eaten. It helps to notice before I snap at someone.", "To keep track of my pack, even when I stop to talk.", "To take a rest when I have the chance.", "To knock before going in. People still need some privacy.", "To give people time to show me what they're like.", "To check the route before trying a shortcut.", "I can cut hair well enough. Better than I expected.", "To ask how someone fixed something. I've learned a lot that way."] },
  { id: "laugh", qa: ["What makes you laugh?", "Geese arguing over a scrap of food. They take it so seriously.", "Finding an old sign with rules nobody follows anymore.", "People telling a story and laughing before they get to the end.", "My cooking, sometimes. It doesn't always look the way I planned.", "I saw someone try to shoo a goose off a bench. The goose kept the bench.", "I tripped over my own pack the other day. Nothing hurt but my pride."] },
  { id: "song", qa: ["Do you know any songs?", "A few, though I tend to lose the words after the first verse.", "Old radio jingles keep coming back to me.", "A couple I used to sing with friends. They sound different on my own.", "Some my mother sang. I remember the tunes better than the words.", "I used to play a little clarinet. It's been years.", "I hum when I walk. Usually the same few tunes."] },
  { id: "after", qa: ["Do you think things will get better?", "I think they can. I don't expect everything to be the way it was.", "Some things already have, here and there. It's slow.", "I hope so. I'd like to be able to plan farther ahead.", "I used to put a date on it. I've stopped doing that.", "I don't know how long it'll take, but I haven't given up.", "I hope we keep some of what we've learned about looking after each other."] },
  { id: "first", qa: ["Where were you when it happened?", "Waiting in a queue. At first, I thought it was just another delay.", "At home, asleep. Someone woke me to tell me what was happening.", "On the phone to my sister. We were arguing about something small.", "I didn't realize how bad it was all at once. The news kept changing.", "At work. We finished the shift because none of us knew what else to do.", "Getting a haircut. The shop closed before they finished."] },
  { id: "trust", qa: ["How do you decide who to trust?", "I watch how they treat people who can't offer them anything.", "I see whether the small things they tell me turn out to be true.", "I usually notice I've started to relax around them before I make a decision about it.", "It takes me a while. I've been wrong before.", "It helps when someone can admit they made a mistake.", "I start with something small and see how it goes."] },
  { id: "skill", qa: ["What are you good at?", "Waiting without getting too restless. It comes in handy.", "Tying knots. I learned quite a few and kept practicing.", "Moving quietly when I need to.", "Remembering a route after I've walked it once or twice.", "Finding a steady place to set things down. You notice after spilling enough meals.", "Mending small tears before they get bigger."] },
  { id: "dream", qa: ["What did you dream last night?", "That I was late for an appointment. I woke up trying to remember where it was.", "A supermarket with all the shelves full. I couldn't decide what to buy.", "Nothing I can remember clearly.", "My old kitchen. For a moment after waking, I thought I was still there.", "I don't remember much lately. I wake up and it's gone.", "That I'd found a glove I lost. I checked my bag when I woke up."] },
  { id: "advice", qa: ["Any advice for someone starting out?", "Keep a dry change of socks if you can.", "Get to know people along the routes you use. It helps to have a familiar face to ask.", "Check what you've found before eating it.", "Leave yourself time to rest on the way back.", "Ask what's ahead before you set off.", "Tell someone where you're going, if you have someone you trust.", "Keep something in reserve for a trip that takes longer than you expected."] },
  { id: "luck", qa: ["Are you superstitious?", "I say good morning to magpies. It's a habit now.", "I don't whistle after dark. I couldn't tell you why.", "I used to carry a lucky coin. I ended up spending it on something I needed.", "I touch the door frame when I leave. My mother did it, too.", "Not really. Though I still say touch wood."] },
  { id: "animal", qa: ["Did you have a pet?", "A fish. I kept the tank beside the kitchen window.", "A cat that liked to sleep on anything I was trying to read.", "A parrot. It learned my mother's laugh almost perfectly.", "No. I was allergic, so I made do with visiting other people's dogs.", "A tortoise. Very patient company.", "Pet rats. They used to fall asleep in my sleeve."] },
  { id: "change", qa: ["Has all this changed you?", "I'm less particular about things that used to bother me.", "I ask for help sooner than I used to.", "Kindness catches me off guard sometimes. More than I expect.", "I wish I could ask someone who knew me before.", "I can manage things I used to be afraid of. I'd rather not have needed to learn.", "I talk to strangers more. I used to keep to myself."] },
  { id: "rule", qa: ["Have you got any rules you try to live by?", "Check I have everything before I set off.", "Don't take the last of something without asking.", "Keep my sleeping things dry, even when the rest of the pack gets wet.", "Leave a place a little better than I found it, if I can.", "Say when I can't do something instead of promising anyway.", "Say goodbye properly. I don't like leaving things unsaid."] },
];
