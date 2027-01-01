/**
 * What people say because of now: the hour, the weather, the place, and how they feel about whoever
 * is asking. `when` uses the words of moment() in scenes.ts ("night clear", "wet|snow out", "!in").
 *
 * Any of these can be said by anyone, including people with a written character of their own, so
 * they stay plain: no accents, no history, nothing about who's speaking.
 */
export interface Moment { id: string; when: string; ask: string[]; says: string[] }

export const MOMENTS: Moment[] = [
  { id: "night", when: "night", ask: ["Can't sleep?", "You're up late."], says: [
    "I woke a while ago. I'll try again soon.", "Not sleepy yet. I don't mind a little company.", "I sleep better some nights than others. This hasn't been one of the good ones.", "I've been turning a few things over in my head.", "Just awake for a bit. How about you?", "I'll be ready to turn in soon.", "I couldn't settle, so I got up for a while.", "I'm taking a little time to myself before I try to sleep.", "Apparently not.", "No. You?", "I was nearly asleep, and then I started thinking about something I said to somebody years ago. So that was that."] },
  { id: "moon", when: "moon out", ask: ["Bright out tonight.", "Look at that moon."], says: [
    "It makes the path easier to see.", "I keep stopping to look at it.", "I don't always stop to look. I'm glad I did tonight.", "Bright enough to see the shapes of things. I still watch my footing.", "It's something, isn't it?", "Don't. I've been standing here like an idiot for ten minutes looking at it."] },
  { id: "pitch", when: "dark night", ask: ["How can you see anything in this?", "Dark, isn't it?"], says: [
    "Not much beyond what's close to me.", "I've been listening more than looking.", "I'm moving slowly. I can't make out the ground very well.", "I'd rather have a light before going any farther.", "I can't.", "Badly. I walked into something a minute ago, and I'd rather not know what it was."] },
  { id: "dawn", when: "dawn", ask: ["You're up early.", "Did you sleep?"], says: [
    "A little. Once I was awake, I decided to get started.", "Enough to manage. I like having a quiet start.", "Not as much as I'd hoped. I'll take it easy for a while.", "I woke early and didn't feel like lying there.", "I slept all right. How about you?", "A few hours. I'm still waking up.", "I was up before the light. It's good to see it coming now.", "Barely.", "Not by choice.", "I slept, and then I didn't, and after that there didn't seem much point lying there waiting for it to get light."] },
  { id: "morning", when: "day !hard", ask: ["What's the day look like?", "Busy today?"], says: [
    "A few things to finish, then I'll see what else needs doing.", "Mostly the usual chores. I'd like to get them out of the way.", "I had a slow start. I'm catching up now.", "Nothing urgent. I'm glad of that.", "I've probably planned more than I can finish.", "I've left some time free in case anything comes up.", "A little busy. I can stop and talk, though.", "Long.", "Same as yesterday.", "Don't ask. I made a list, and I've already lost the list."] },
  { id: "dusk", when: "dusk", ask: ["Ready to stop for the day?", "It'll be dark soon."], says: [
    "Nearly. I don't want to start anything else now.", "I'm just finishing up.", "I'd like to settle down before the light goes.", "The day went quickly. I haven't done everything I meant to.", "I'm ready for a meal and a rest.", "I've done what I can for today. The rest can wait.", "Yes. I should check where I'm staying.", "Past ready.", "Nearly.", "I've been ready since about noon, to tell you the truth. I just didn't want to be the first one to stop."] },
  { id: "rain", when: "drizzle|rain out", ask: ["Does it ever stop raining?", "Lovely weather."], says: [
    "I was hoping it would ease by now.", "I've had enough of it for today.", "It hasn't let up much, has it?", "I don't mind a shower. It's being damp all day that wears on me.", "A dry afternoon would be welcome.", "I'll be glad to get out of this.", "I'll have some drying to do later.", "No.", "Doesn't seem to.", "I've stopped noticing. I think I've just been slightly wet for about three years now."] },
  { id: "rainin", when: "drizzle|rain in", ask: ["Good to be out of the rain.", "Hear that rain."], says: [
    "Much better hearing it from in here.", "I'm glad I don't have to go straight back out.", "It's coming down steadily. I might wait a while.", "I'd almost stopped noticing it until you said that.", "It's easier to talk when we're not trying to keep dry.", "I hope it eases before the next stretch.", "Isn't it?", "I like it, from in here.", "Listen to it. I had to walk in that earlier. I was soaked through to my socks, and it's only just stopped bothering me."] },
  { id: "storm", when: "storm", ask: ["Will this get worse?", "Some storm."], says: [
    "Hard to tell. I wouldn't count on it passing quickly.", "I'm leaving anything that can wait until it's over.", "That last burst was close. I'd rather stay sheltered.", "I keep hoping for a break in it.", "Probably.", "I don't know. I keep counting after the flash, and then I lose count and have to start again."] },
  { id: "snow", when: "snow|lying out", ask: ["How are you managing with the snow?", "Coping with the cold?"], says: [
    "I'm managing, but I'd be glad of some warmth.", "I've been taking more breaks than usual.", "It makes every trip take longer.", "It's harder to tell what's underfoot once the snow covers it.", "All right so far. I'm trying to keep my things dry.", "Slowly.", "I can't feel my toes.", "I loved it when I was little. I keep trying to remember that, every time some goes down my boot."] },
  { id: "cold", when: "cold !snow !lying", ask: ["Feeling the cold?", "Cold today, isn't it?"], says: [
    "Yes. My hands haven't warmed up properly.", "It's the damp that gets into everything.", "I've been thinking about a warm drink.", "I'd be happy to sit somewhere warmer for a bit.", "Freezing.", "Can't you tell?", "I've got on everything I own. If you see me walking funny, that's why."] },
  { id: "heat", when: "heatwave", ask: ["How do you stand this heat?", "Hot, isn't it?"], says: [
    "I'm doing things more slowly today.", "I've been stopping for water whenever I can.", "A cold drink would be very welcome.", "I'm leaving the heavier work until it's cooler.", "I don't.", "Shade.", "I'm not doing anything. That's how. I've got a whole day of things to do, and I've decided I'm not doing any of them until the sun goes in."] },
  { id: "fog", when: "fog out", ask: ["What's out there in the fog?", "I can't see ten feet."], says: [
    "I can't make much out either.", "I'd rather wait for a clearer view before moving on.", "It makes familiar places look strange.", "It's easy to miss a turning in this.", "Beyond the nearest shapes, I'd be guessing.", "I'm taking my time. I don't want to lose the route.", "No idea.", "More fog.", "I thought you were somebody else for a second there. I nearly said hello to you like we were old friends."] },
  { id: "wind", when: "windy out", ask: ["Some wind today.", "Hard to hear over this wind."], says: [
    "I've been checking that nothing's coming loose.", "It hasn't given us much of a break.", "That's what bothers me. I can't hear anyone approaching.", "I'm getting tired of bracing against it.", "Sorry, I missed the end of that.", "I'm keeping a hand on anything loose.", "What?", "Tell me about it.", "I've been chasing things all day. I'd just get something put down, and off it would go again."] },
  { id: "fine", when: "bright day mild !heatwave out", ask: ["Nice day, for once.", "At least the sun's out."], says: [
    "Yes. I'm glad to have a little time outside.", "I've been looking forward to weather like this.", "It makes the day's work a bit easier.", "Good weather for getting things dry.", "It's pleasant to stand and talk without getting cold.", "I'm enjoying it while it's here.", "About time.", "I know. Finally.", "I've got things I should be doing, and I've been standing here with my face up like a cat. I don't even feel bad about it."] },
  { id: "dry", when: "parched", ask: ["When did it last rain?", "Everything's so dry."], says: [
    "It's been a while. I haven't kept track of the days.", "Long enough that a bit of rain would be welcome.", "I keep looking for clouds, but that hasn't helped much.", "I never thought I'd miss being damp.", "Can't remember.", "Too long ago.", "Ages. I heard something on the roof last night and I got all excited, and it was a squirrel."] },
  { id: "under", when: "in seen !glazed", ask: ["How do you find it in here?"], says: [
    "It can feel a bit closed in. I step outside when I can.", "Quiet enough. I don't mind that.", "I lose track of the time when I stay in too long.", "It's all right.", "You get used to it. I did bang my head on the same spot every day for about a week, though."] },
  { id: "water", when: "water out", ask: ["Do you like being near the water?", "What do you make of this spot?"], says: [
    "I like having something to watch while I take a break.", "It's a good place to stop for a little while.", "I usually find myself looking at the water rather than getting on with things.", "I like it. I still keep my belongings well back from the edge.", "I do.", "I could stand here all day. I do have things to be getting on with, but I could."] },
  { id: "roof", when: "roof out", ask: ["Do you like it up here?", "How is it up here?"], says: [
    "Usually. The wind can make it less pleasant.", "I like having a little distance from everything below.", "I come up when I want a bit of space.", "It's quiet.", "I like it, as long as I don't go too near the edge. I do keep wanting to, though. Do you get that?"] },
];

/** Starts a conversation without assuming a step, shelter, or seat exists here. */
export const OPENERS: { when: string; says: string[] }[] = [
  { when: "night", says: ["You're up late.", "Oh. You made me jump. I thought everybody was asleep.", "Evening. Still up?", "Hello. I didn't see you there at first.", "Can't sleep either?", "I'm awake for a while yet. What did you need?"] },
  { when: "dawn", says: ["Morning.", "Morning. Sorry, I'm no good to anybody until I've been up for an hour.", "Morning. Getting an early start?", "Hello. How are you this morning?", "Morning. Give me a moment to wake up properly."] },
  { when: "dusk", says: ["Evening.", "Evening. Is it me, or is it getting dark earlier?", "Evening. How did the day go?", "Losing the light now. Did you need something?", "Hello. I'm just finishing up for the day."] },
  { when: "day", says: ["Hi.", "Yes?", "Hello. You look like you're about to ask me something.", "Hello. Something on your mind?", "Good to see someone. How are you getting on?", "I've got a moment if you want to talk.", "Hello. Did you want to ask me something?"] },
  { when: "drizzle|rain|storm out", says: ["Wet enough for you?", "Look at us, standing out here in this. What is it?", "Hello. I'll be glad when this eases.", "Not much chance of staying dry out here. What did you need?", "Have you been out in this long?"] },
  { when: "drizzle|rain|storm in", says: ["You're dripping.", "Come in, come in. You're letting the rain in.", "Hello. Good to be inside today.", "I'm glad to be out of that rain.", "Come to wait out the weather?"] },
  { when: "snow|lying out", says: ["Cold.", "Hello. Stamp your feet, it helps. I don't know if it helps, but everybody does it.", "Hello. How are you managing with the snow?", "Cold going today. What did you need?", "I'm ready for some warmer weather. How about you?"] },
  { when: "cold", says: ["Cold, isn't it?", "Hello. Excuse the hands, I'm trying to get some feeling back in them.", "Hello. Keeping warm enough?", "Cold today. Did you want to talk?"] },
  { when: "heatwave", says: ["Too hot.", "Hello. Stand over here, there's a bit of shade if you stay close.", "Hello. I'm taking things slowly in this heat.", "It's a hot one. What can I help with?"] },
  { when: "fog out", says: ["Who's that?", "Oh, it's a person. Good. I've been saying hello to a post.", "Hello. I could barely make you out.", "I heard someone, but couldn't tell who it was."] },
  { when: "windy out", says: ["Say again?", "Hello! I said, hello! No, never mind, come closer.", "You'll have to speak up a little.", "Give me a moment to turn out of this wind. There, go ahead."] },
  { when: "bright day mild out", says: ["Nice out.", "Look at that sky. I don't even want to do anything, I just want to look at it.", "Good day to be outside, isn't it?", "I'm glad to have a bit of sun today."] },
];

/** What they notice about whoever's in front of them. */
export const NOTICES: Record<"hurt" | "hungry" | "thirsty" | "tired" | "party" | "beast", string[]> = {
  hurt: ["You're bleeding.", "What happened to you?", "You look hurt. Do you need a moment before we talk?", "That looks painful. Have you had anyone look at it?", "Are you all right to keep talking?", "We can stop for a moment if you need to."],
  hungry: ["When did you last eat?", "Have you managed to get a meal today?", "If you need to find food first, we can talk later."],
  thirsty: ["You sound dry. Have you had anything to drink today?", "Do you need to find drinking water before we talk?", "Take a moment for a drink if you need one."],
  tired: ["You look worn out. When did you last sleep?", "You seem exhausted. This can wait if you need to rest.", "Have you had a chance to get some sleep?"],
  party: ["Are you all traveling together?", "Good to have some company on the road."],
  beast: ["Is that animal traveling with you?", "How long has your animal been with you?"],
};

/** Only for people who like you. Also suitable for authored characters. */
export const FRIENDLY: Moment[] = [
  { id: "really", when: "", ask: ["How are you, really?", "And how are you, honestly?"], says: [
    "Tired. I've been saying I'm fine because I didn't want to get into it.", "Better than I was for a while. It's good to be able to say that.", "Worried about a few things. Talking helps.", "All right, actually. I've had some time to catch my breath.", "I had a bad night. I'm feeling a little better now.", "I could use some time to myself. Just a quiet afternoon.", "It's good to have someone I can talk to plainly.", "Tired.", "Not great. Thanks for asking, though.", "I don't know. I say fine to everybody, and then you ask me like that, and I don't actually know what the answer is."] },
  { id: "forme", when: "", ask: ["What would you do, if you were me?", "Any advice for me?"], says: [
    "I'd make sure I had enough for the trip back before setting out.", "I'd leave a little room in the day for things going wrong.", "It helps to have somewhere you can stop without starting over each time.", "I'd pick one thing to get done first.", "Give yourself time to rest. You don't have to finish everything today.", "If something can wait, let it wait.", "Ask for help if you need it. People don't always know.", "Sleep more.", "Eat when you can.", "Oh, don't ask me. I can't tell you how many things I've got wrong. But I'd say, don't go anywhere you can't get back from before dark."] },
  { id: "trouble", when: "", ask: ["Is anyone giving you trouble?", "You'd tell me if something was wrong?"], says: [
    "Nothing I need help with just now. Thank you for asking.", "Not at the moment. I'd tell you if that changed.", "I would. I know I don't always ask soon enough.", "We're all right for now. I'd rather keep it that way.", "No. I'm all right.", "You'd be the first to know.", "No, it's nothing like that. I go quiet sometimes, and people think something's happened. I'm just thinking."] },
  { id: "secret", when: "", ask: ["Is there anything you'd like to tell me?", "Anything you don't usually talk about?"], says: [
    "I sometimes think about the small arguments I had before all this. Things that seemed so important then.", "I get nervous before meeting people. Even when I already know them.", "Sometimes I want company and still find it hard to ask someone to stay.", "I go over conversations afterward and think of what I meant to say.", "I worry more than I let on. I don't always want to explain what's on my mind.", "I've had some good days here. For a long time I felt guilty admitting it.", "No. Nice try.", "I talk to myself. A lot.", "I'll tell you, but you can't laugh. I still lay out my clothes for the next day. I've only got the one set."] },
  { id: "leave", when: "", ask: ["Do you ever think of leaving?", "Would you ever move on?"], says: [
    "Sometimes. I usually find another reason to stay a little longer.", "I've thought about it, but I haven't decided where I'd go.", "I'd like to stay long enough to feel settled.", "I'd be more willing with someone I knew along.", "I'd want a plan before I gave up what I have here.", "I'm staying for now. There's still work here I want to finish.", "Every day.", "Not today.", "I do, and I've even packed once. And then it was raining, and somebody asked me to help with something, and here I am."] },
  { id: "joke", when: "", ask: ["Tell me a joke.", "Know any good jokes?"], says: [
    "How many raiders does it take to change a light bulb? None. They take yours.", "I only remember the endings. It makes for a very short performance.", "I had one about a can opener, but I can't get into it.", "What's brown and sticky? A stick. Yes, I know. It's an old one.", "I can never remember a good one when someone asks. It'll come to me after you've gone."] },
];

/** When they've gone cool on you: civil, and no more. */
export const COOL: Moment[] = [
  { id: "wrong", when: "", ask: ["Have I done something to upset you?", "You don't like me much, do you?"], says: [] },
  { id: "startover", when: "", ask: ["Can we start again?", "I'd like to put things right."], says: [
    "We can try. It'll take a little time.", "I'd like that. I need to see that you mean it.", "All right. I'm willing to hear you out."] },
];

/** Which subjects of local knowledge to ask about, in how many ways. Ids match SUBJECTS in gossip.ts. */
export const ASK_ABOUT: [topic: string, asks: string[]][] = [
  ["danger", ["Anywhere I should stay away from?", "Where wouldn't you go?", "What's the worst place round here?"]],
  ["salvage", ["Where's good for salvage?", "Anywhere worth picking over?", "Where would you go looking for parts?"]],
  ["trade", ["Is there anyone trading near here?", "Who's buying, round here?"]],
  ["shelter", ["Is there anywhere safe to sleep?", "Where do people bed down round here?"]],
  ["hunting", ["Any game around here?", "Seen anything worth hunting?"]],
  ["water", ["Where do you get your water?", "Is there clean water nearby?"]],
  ["food", ["Where do people eat round here?", "Is there any food to be had nearby?"]],
  ["medicine", ["Where would I go if I got hurt?", "Any medicine left round here?"]],
  ["places", ["What's around here?", "Which way would you go from here?"]],
];

/** The questions everybody gets asked, in the player's words: which one, depends on who's being asked. */
export const CORE_ASKS: Record<"who" | "story" | "want" | "loss" | "fear" | "need" | "needfriend" | "news" | "doing" | "me" | "other" | "faction" | "own" | "sells" | "services", string[]> = {
  /** The first four also suit people whose name you can see. */
  who: ["Who are you?", "I don't think we've met.", "I'm {who}. Who are you?", "I'm {who}. I don't think we've met.", "What do I call you?", "Could I ask your name?"],
  story: ["What did you do, before?", "What did you do before all this?", "What was life like for you before?", "What was your line of work?", "Who were you, before all this?", "What did you do for a living?"],
  want: ["What are you after, these days?", "What do you want out of all this?", "What would you do, if you could do anything?", "What are you hoping for?", "So what's the plan?", "If you could have one thing, what would it be?"],
  loss: ["What happened to you?", "How did you end up here?", "What was it like for you, at the start?", "How did you get through the first years?"],
  fear: ["What are you afraid of?", "What keeps you up at night?", "Does anything scare you?", "What do you worry about?"],
  need: ["Do you need anything?", "Can I help with anything?", "Is there anything you're short of?", "Anything I could bring you?", "What are you looking for?", "Are you all right for supplies?"],
  needfriend: ["What can I do for you?", "Anything you could use?", "Is there anything I can bring next time?"],
  news: ["Heard any news?", "What's been going on?", "What are people talking about?", "Anything new?", "What have I missed?", "Hear anything interesting lately?"],
  doing: ["What are you up to?", "What's that you're doing?", "Am I interrupting?"],
  me: ["What do people say about me?", "Have you heard of me?"],
  other: ["What do you make of {who}?", "How well do you know {who}?", "Is {who} all right?"],
  faction: ["What do you make of {who}?", "Do you have any dealings with {who}?", "What should I know about {who}?"],
  own: ["So you're with {who}?", "What's it like, being with {who}?", "Tell me about {who}."],
  sells: ["Let's trade.", "Want to trade?", "What have you got to trade?", "Can we trade?"],
  services: ["What work do you do?"],
};
