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
    ["What's the best thing you ever found?", "A piano in a house with the front wall gone. It still played. I stayed a while, though I couldn't take it with me.", "A drawer full of birthday candles. People were pleased to have something for a celebration.", "A box of unused work boots. Most finds need cleaning or repair. Those were ready to wear."],
    ["How do you decide a price?", "I think about how hard it was to find and what I had to trade for it.", "The weight matters. Something cheap can cost me a lot of time to bring back.", "I compare what other traders ask when I get the chance. I don't always agree with them."],
    ["Isn't it dangerous, carrying all this?", "It can be. I try to travel with company when there's anyone going my way.", "I keep to routes I know, even when they're longer.", "Yes. I've had to leave things behind before. I don't like remembering what they cost me."],
  ],
  salvage_mechanic: [
    ["What breaks most?", "Hinges and fasteners come through often. People keep using them after they start to work loose.", "Old repairs, quite often. A temporary fix gets left until it causes another problem."],
    ["Can everything be fixed?", "No. Sometimes there isn't enough sound material left to work with.", "A lot can, but I have to think about the parts it would use. Someone may need them for something more important."],
    ["Who taught you?", "I learned a lot keeping an old tractor running. It was slow work at first.", "My aunt showed me the basics. She made me explain what I'd done before she'd let me call it finished."],
  ],
  itinerant_tailor: [
    ["What do you look for when checking a coat?", "The seams and the lining first. A tear on the outside isn't always the worst of the wear.", "I check how it fits across the shoulders. A repair won't last if the cloth is always being pulled tight."],
    ["Do people care how they look?", "They do. Having something that fits properly can mean a lot when everything else feels unsettled.", "Often. Someone will say any color is fine, then ask whether I have blue. I usually check."],
    ["What's the hardest thing to sew?", "Something that's been repaired too many times. It gets hard to find sound cloth for the stitches.", "Children's clothes take patience. By the time I've made one thing fit, they've nearly grown out of another."],
  ],
  camp_cook: [
    ["What helps when you're cooking for a camp?", "Knowing how many people I'm feeding before I start. Late arrivals make it harder to judge the portions.", "Getting things ready in order. I used to discover I'd forgotten something just as the pot needed all my attention."],
    ["What's the strangest thing you've cooked?", "Someone brought me a peacock once. Preparing it took most of the afternoon. I remember the feathers everywhere.", "A cake in a battered camp pot. It came out uneven, but everyone wanted a piece."],
    ["What ingredient do you miss most?", "Butter. I'd like to make a meal without saving the last bit for something else.", "Lemons. A little juice or peel used to make such a difference."],
  ],
  herbalist: [
    ["Do the plants really help?", "Some have uses, but I don't promise that a plant will treat every complaint. People deserve a clear answer about what they're buying.", "It depends on the plant and what someone needs. Sometimes I tell them to speak to a medic instead."],
    ["How do you decide what to stock?", "I stick to things I can identify and label properly. Anything I'm uncertain about stays out of the stock.", "I keep records of where things came from. If I lose the label, I don't just make a guess."],
    ["What do you grow yourself?", "Mint, when I have somewhere to keep a container. I like the smell when I'm working nearby.", "A few familiar herbs. I keep the planting small enough that I can look after it."],
  ],
  radio_tinker: [
    ["What do you hear out there?", "A lot of weather reports and people checking whether anyone can hear them. Occasionally someone stays to talk.", "There's someone who says goodnight over the radio. I don't know them, but I've started listening for it."],
    ["Is anyone answering?", "Sometimes. A reply from someone new still catches me by surprise.", "It varies. I can hear the same voices for days, then lose them for a while."],
    ["How far does it reach?", "It depends on the set, the ground around us, and where the other person is. I wouldn't promise a distance without trying it.", "The hills make a difference. Sometimes a message has to pass through someone who can hear both sides."],
  ],
  caravan_guard: [
    ["Have you lost people on the road?", "Yes. I remember the ordinary things we talked about before it happened. Those conversations stay with me.", "I have. It's difficult to talk about, even after all this time."],
    ["What do you watch for?", "Places where we can't see the road ahead. I want time to notice a problem before the whole group reaches it.", "Whether everyone is keeping up. Trouble isn't always someone waiting to attack us."],
    ["Is it worth the pay?", "The food and company help. I'd find the same journey harder on my own.", "Some days. I like seeing everyone arrive, especially after a difficult stretch."],
  ],
  trail_ranger: [
    ["What have you tracked lately?", "A lost dog. We searched for most of the day before it turned up near home.", "Someone with a heavy load had come through. I could see where they'd stopped to put the bag down."],
    ["What should I look for on a trail?", "Changes from the last time you used it. A fallen branch or a washed-out section can matter more than a set of tracks.", "I look at several signs together. One mark in the mud doesn't always tell me much."],
    ["Do you enjoy working alone?", "Usually, though I'm glad of a conversation when I get back.", "For a while. I like having someone along who doesn't mind a quiet walk."],
  ],
  traveling_courier: [
    ["What's the oddest thing you've carried?", "A child's drawing wrapped in more cloth than most parcels. They wanted it to arrive without a crease.", "A key, with only a first name and a description of the house. It took a while to find the right person."],
    ["Do you ever look inside?", "No. People need to trust me with what they've sent.", "Only if the sender asks me to check the packing. After that, I leave it alone."],
    ["How do you make good time?", "I plan where to stop before I leave. Looking for a place to rest can take longer than the rest itself.", "I try to keep a steady pace. Hurrying early doesn't help if I wear myself out."],
  ],
  homesteader: [
    ["What happened to your place?", "Other people moved in while I was away. I couldn't persuade them to leave, and I couldn't face a fight over it.", "The well went bad. We couldn't keep carrying enough water back, so we left."],
    ["Will you build again?", "I'd like to. I've kept the seeds and drawn a few plans. I still haven't settled on a place.", "When I find somewhere I think I can stay. I'm more cautious about that now."],
    ["What do you miss about it?", "Knowing where everything was, even in the dark.", "Watching things grow that I'd planted myself. I used to go out and check them before breakfast."],
  ],
  scrap_prospector: [
    ["How do you find useful salvage?", "I look at what a building used to be used for. It gives me an idea of what might still be there.", "I take time to sort what I find. A small fitting can be more useful than a whole sack of mixed metal."],
    ["What's scrap worth?", "It depends who needs it. A repairer may pay for a fitting another trader won't want.", "More when it's sorted and usable. Nobody likes paying to carry back a problem."],
    ["Ever been trapped?", "Under a staircase, for several hours. I kept calling until someone heard me. My voice was gone by the time I got out.", "Once. A stranger helped me out, then took my pack. I'm still grateful they stopped, though I wish they'd left me something."],
  ],
  pickpocket: [
    ["You meet a lot of people?", "Quite a few. I like places where people stop to trade news.", "Enough that I sometimes remember the face before I remember where we met."],
    ["What do you do for a living?", "Odd jobs, a little trading. I go where there's something to do.", "A bit of this and that. I haven't stayed with one kind of work for long."],
    ["You have quick hands.", "I used to play cards with my grandfather. He was quicker.", "Habit, I suppose. I don't like sitting with nothing to do."],
  ],
  river_outfitter: [
    ["Is the fishing any good?", "Some days are better than others. People bring back very different reports from the same stretch of water.", "I've had good mornings and whole afternoons with nothing. I try not to count on a catch before I have it."],
    ["Do you trust the river?", "I like being on it, but I don't assume it'll be the same as the last time I went out.", "I know parts of it well. That doesn't stop me checking the conditions before a trip."],
    ["What do beginners get wrong?", "They buy more tackle than they know what to do with. I'd start with a few things and get used to them.", "They forget the rest of the trip. Keeping their things dry and having a way back deserve some thought too."],
  ],
  seed_keeper: [
    ["How long have you kept these varieties?", "Some beans have been in my family for years. I grow them again and save seed from the harvest.", "I've kept a squash variety through several moves. I write the harvest year on every packet."],
    ["Why seeds?", "I knew how to look after them, and people were going to need something to plant.", "I like getting a packet back from someone who grew what I gave them. It means the variety has another chance."],
    ["Have you ever had to use the seed stock for food?", "During the second winter, I used some beans I'd put aside for planting. I knew it would leave less for spring.", "I've had to think about it. It's hard to keep something for next season when you're hungry now."],
    ["What else can I grow?", "I've added radish, turnip, leek, and kale seeds. Each has a harvest you can eat or cook.", "Leeks go into the barley soup, and the turnips work with dried peas. Ask the cook for the recipes.", "Kale and radishes give you two different things to do with a small planter. Choose something you'll enjoy using."],
    ["Do you keep notes on the harvest?", "The planting, the tending, and what came back. Next season's advice ought to come from something I actually recorded.", "I ask people to tell me how their seeds did. A packet leaving the stall isn't the end of the story.", "I keep the labels with the notes. An excellent harvest of something unnamed is frustratingly hard to repeat."],
  ],
  toolsmith: [
    ["How do you look after your tools?", "I clean them before putting them away. It's easier to notice damage when they're not covered in dirt.", "I check the handles and fittings as well as the working edge. Wear isn't always where you expect it."],
    ["What's the best thing you've made?", "A hinge for a clinic door. The old one kept sticking when people had their hands full.", "A pair of scissors I repaired with my sister. We each worked on one blade. I liked having a job together."],
    ["Do you make weapons?", "Sometimes. Most of the work is repairs, though. There are plenty of broken tools waiting.", "I have. I think more about where they'll end up than I used to."],
  ],
  stationer: [
    ["Who still buys paper?", "People keeping records, people writing letters, teachers. More than you might expect.", "Children like having a clean sheet to draw on. I try to keep a few uncreased ones aside."],
    ["What do people write?", "Lists of names and supplies. Letters when they have someone who can carry them.", "Recipes come up often. People want to keep something they know works."],
    ["Do you keep a diary?", "A line or two most days. What I sold, who stopped to talk, anything I want to remember.", "I started one. It was mostly weather and complaints, but I'm glad I kept those pages."],
  ],
  bridge_engineer: [
    ["How do you decide whether a crossing is safe?", "It takes a proper inspection. I can't tell someone a bridge is sound just because it looks all right from the bank.", "I compare measurements and look for changes. If I can't check something important, I say so in the report."],
    ["Who uses your reports?", "People planning repairs, and people deciding which route to take. I try to make the limits of what I know clear.", "Anyone responsible for the crossing after I leave. They need the measurements as well as my opinion."],
    ["Have you ever missed something?", "Yes. I went back over my notes afterward to work out what I should have checked differently.", "I have. It's why I want another person to check my work when that's possible."],
  ],
  schoolteacher: [
    ["What do the children ask about?", "How things worked before. Refrigerators, buses, all the ordinary things I never used to explain.", "Airplanes come up often. They want to know what it felt like to look down at the clouds."],
    ["Is it hard to teach them?", "Sometimes they're tired or worried, and it's hard to concentrate. I try to leave time to talk before we start.", "They don't all need the same lesson. Finding work that suits each of them takes time."],
    ["What have you been teaching lately?", "Maps. We start with places people know, then work out how to show the distances between them.", "Fractions. Sharing out a meal makes more sense to some people than a page of numbers."],
  ],
  night_watch: [
    ["What's it like on the night watch?", "Quiet for long stretches. I have to keep paying attention even when nothing has changed.", "I notice small sounds more. By the end of a shift I'm usually ready for someone else's company."],
    ["How do you stay awake?", "I move about when I can and keep notes. Sitting in one place too long makes it harder.", "Getting enough rest before my turn helps. I tell someone if I'm struggling to stay alert."],
    ["What have you seen out there?", "Lights moving between the buildings. Most turn out to be people finding their way, but I still note them down.", "A herd of deer came down the road once. I watched until they were out of sight."],
  ],
  marsh_guide: [
    ["How do you find a route through the marsh?", "I check routes I know instead of assuming they're unchanged. Water can cut off a path between one trip and the next.", "I keep track of the water and the landmarks. If I can't make them out, I may have to wait."],
    ["Has anyone got separated from you?", "Once. We found each other again, but it took most of the afternoon. I count people more often now.", "Someone went back for a dropped bag without telling me. We had a long conversation when they caught up."],
    ["What do you like about the marsh?", "The birds, mostly. I notice which ones are back before I notice the season changing.", "I know it well enough to see small changes. I like having that familiarity with a place."],
  ],
  field_medic: [
    ["What do you see most often?", "Trouble with people's feet. Long walks in poor boots take a toll.", "Old problems that people couldn't get help with sooner. They arrive worn out from managing on their own."],
    ["How do you decide who needs help first?", "I assess how urgent each person's condition is. How loudly they ask isn't enough to go on.", "I keep checking the people waiting. Someone who seemed able to wait may get worse."],
    ["Do you treat raiders?", "Yes. I still need everyone to put weapons away while I'm working.", "I do. Treating an injury doesn't mean I approve of what someone has done."],
  ],
  drifter: [
    ["How long do you stay in one place?", "It varies. If I can rest and find enough to eat, I may stay a few days.", "Until I start thinking more about the next place than the one I'm in."],
    ["What makes you keep traveling?", "I haven't found somewhere I want to stay. Sometimes I wonder whether I'd recognize it if I did.", "I like being able to move on when a place gets uncomfortable. Settling down would take some getting used to."],
    ["Do you ever get lonely?", "Yes. I miss having someone who already knows the beginning of a story.", "More in the evenings. I can keep busy walking, but stopping can be difficult."],
  ],
  freelance_mercenary: [
    ["What work would you refuse?", "Anything that means going after children or a clinic. I've turned down pay over that before.", "A job where they won't tell me who we're protecting or why they expect trouble."],
    ["What do you look for in an employer?", "Someone who explains the job clearly and pays what we agreed.", "I want to hear from people who've worked for them. A good offer isn't much use if they don't keep it."],
    ["Do you ever regret the work?", "One job in particular. I was told we were going after raiders. I should have asked more questions.", "Sometimes. I remember people I couldn't help more clearly than the uneventful trips."],
  ],
  pdx_pit_fighter: [
    ["Why do you fight?", "It's work I know how to do, and I get fed. I don't expect to keep doing it forever.", "I like having rules and someone there to stop it. That matters more than the crowd."],
    ["What's the crowd like?", "Loud, usually. I don't hear much of what they're saying once it starts.", "A few regulars always stop to talk afterward. It's nice when they remember something besides whether I won."],
    ["What helps you prepare?", "Enough rest beforehand. I don't like going in already worn out.", "Knowing what to expect and having time to settle my nerves. I still get nervous."],
  ],
  gorge_toll_hand: [
    ["Do people ever refuse to pay?", "Some do. They argue, or look for another route. I don't enjoy standing through those conversations.", "Yes. People ask who gave us the right to charge them. I know why they're angry."],
    ["Where does the money go?", "Food, repairs, and a share for the boss. I don't get to decide the amounts.", "Some goes toward keeping the crossing working. I can't account for everything that's collected."],
    ["Do you like the work?", "I like the view and seeing people come through. I could do without the arguments.", "It pays for what I need. I don't have much else to recommend it."],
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
    ["Why did you join?", "They offered food, a blanket, and a job I understood. At the time, that was enough for me.", "I thought keeping the government running was worth doing. I still do, though the work isn't what I expected."],
    ["Do you believe in what you're doing?", "I believe we need records and people responsible for them. I don't agree with every order that comes down.", "Some of it. The supplies and the clinics matter. I find other parts harder to defend."],
    ["What is the work like?", "A lot of checking names and waiting for decisions. People expect us to have answers sooner than we do.", "There's a routine, which I appreciate. I wish there were more room to change it when something isn't working."],
  ],
  canada: [
    ["Do you want to go home?", "Yes. I miss having an ordinary evening with people who know me. I also worry about who would take over here.", "I do. I keep thinking of small things I'd do first, like walking down a familiar street."],
    ["Why don't you take control here?", "We're here to provide relief. Running somebody else's town isn't part of that assignment.", "People here already make decisions about their lives. Having a ship doesn't give us the right to make those decisions for them."],
    ["What makes the work difficult?", "We can't meet every request. Having to explain that to someone who needs help is hard.", "Waiting for supplies while people need them now. I try to give an honest answer about what we can do."],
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
    ["Did your preparations help?", "Yes, especially at first. We planned for months, though, and we've had to make those supplies last much longer.", "We had food and equipment. We hadn't thought enough about how many other people would need help."],
    ["Do you ever let people join?", "There are exceptions, but they're few. After the first winter, people became very afraid of opening the gate again.", "Sometimes relatives are admitted. Even then, there are arguments about supplies and space."],
    ["Does everyone agree about the rules?", "No. Some of us want more contact outside. Others think we've already taken too many chances.", "We agree that we need to protect our people. We don't all agree about what that requires."],
  ],
  commons: [
    ["How do you decide who does what?", "People take on jobs, and we talk when something isn't getting done. The kitchen usually needs more hands.", "There isn't one person assigning everything. Some days that works well; some days we spend too long sorting it out."],
    ["What happens if someone won't help?", "They still eat. We try to find out whether something is wrong before treating it as a refusal.", "We ask what they can do. It can be frustrating when the same people keep taking on the extra work."],
    ["Do you ever get tired of the meetings?", "Of course. I want a say, but I also want to get home before I'm too tired to remember what we decided.", "Sometimes. It helps when we leave with someone responsible for the next step."],
  ],
  council: [
    ["What has the work been like lately?", "There's always maintenance waiting. We spend a lot of time deciding what we can put off.", "Busy. I keep track of my hours, then help check the record before it goes up."],
    ["Is it fair to tie rations to work?", "I think it was fairer than what we had before. I also think we need to look after people who can't work.", "It depends how we count the work. Caring for someone can take a whole day without anything to show on a workshop floor."],
    ["What happens when you disagree?", "I put my case at the meeting. Sometimes I lose the vote and have to work with the decision anyway.", "We argue, and then we still have to work together. It helps to remember that while we're talking."],
  ],
  vancouver: [
    ["Why keep the bridge closed?", "People are afraid of what might come across. After so long guarding it, opening it feels like a risk nobody wants to take responsibility for.", "The order is to keep trouble out. I worry about what happens when we keep supplies out too."],
    ["What's it like on the other side?", "Quiet in some places, crowded in others. Food is the worry I hear about most.", "People are trying to carry on. They're tired of wondering when the next delivery will come."],
    ["How did you come to be on watch?", "I live on that side. When people started taking turns at the bridge, I took one too.", "They needed people, and I was there. I didn't think I'd still be doing it this long afterward."],
  ],
  rust_gang: [
    ["Do they look after you?", "They fed me when I arrived. After that, I had to bring something back like everyone else.", "While you're useful. I've seen how quickly that can change."],
    ["What's Rook like?", "Pays attention. Remembers what you said you'd bring back and asks about it later.", "Quieter than you'd expect. I watch what the others do when Rook arrives."],
    ["Do you trust the others?", "A few of them. I don't leave all my supplies where anyone can reach them.", "Enough to travel together. That's different from telling them everything."],
  ],
  ash_circle: [
    ["What did you burn?", "Letters and things from my old house. I thought getting rid of them would make it easier to stop thinking about it.", "Most of what I'd kept from before. I still miss some of it, even though I chose to do it."],
    ["Are you happy here?", "I feel less alone. I don't know if happy is the word I'd use yet.", "Some days. I wanted a place where people understood what it was like to lose everything."],
    ["Does everyone want to burn what they have?", "No. Some people hesitate for a long time. We don't all arrive feeling the same way.", "Not at first. The others say holding on keeps you afraid. I'm still trying to decide whether I believe that about everything."],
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
