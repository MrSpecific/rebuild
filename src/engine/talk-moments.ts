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
    "I sleep in pieces. This is between two of them.", "It's the best time to think and the worst time to be thinking.", "I haven't felt like sleeping yet. It's good to have some company.",
    "I could ask you the same. I'd rather not, though.", "I like it when everyone else has stopped.", "I was asleep. I was dreaming I was standing here.", "I'm awake for a while yet. What's on your mind?", "I'd like to get some sleep soon. There's still time to talk."] },
  { id: "moon", when: "moon out", ask: ["Bright out tonight.", "Look at that moon."], says: [
    "You could read by it. You could be seen by it, too.", "It's the one thing that looks exactly the same.", "We never used to look. Funny. It was up there the whole time.", "Good light for walking. Good light for being followed."] },
  { id: "pitch", when: "dark night", ask: ["How can you see anything in this?", "Dark, isn't it?"], says: [
    "I can't. I'm being very brave about it.", "You stop looking and start listening. It takes about a minute.", "Badly. That's what shins are for.", "I counted the steps while it was light."] },
  { id: "dawn", when: "dawn", ask: ["You're up early.", "Did you sleep?"], says: [
    "Best hour there is. Nothing's gone wrong yet.", "I wanted a little time before the day's work starts.", "Up early, up late. It's got so they meet in the middle.", "I woke early and decided to stay up.", "Everything's quiet, and I've still got plans. Give it an hour.", "I slept a little. I'm taking a moment before I get started.", "It's easier to begin when I can see where I'm going."] },
  { id: "morning", when: "day !hard", ask: ["What's the day look like?", "Busy today?"], says: [
    "A few things to finish, then I'll see what else needs doing.", "Water, then wood, then whatever's broken.", "I had a plan. Then I met people.", "Long. But it's light, and that's half of it.", "I have more planned than I'll probably finish.", "I've left some time free in case anything comes up.", "Nothing urgent just now. How about you?"] },
  { id: "dusk", when: "dusk", ask: ["Where do you go when it gets dark?", "It'll be dark soon."], says: [
    "Somewhere with one way in. I don't tell people which.", "I'll be looking for somewhere sheltered before long.", "I start looking early. The good corners go first.", "It always is. You'd think I'd be used to it.", "Finish what you're doing and get behind something. That's the whole of my evening.", "I've done what I can for today. The rest can wait.", "I should check where I'm staying before the light goes."] },
  { id: "rain", when: "drizzle|rain out", ask: ["Does it ever stop raining?", "Lovely weather."], says: [
    "It stopped once. We all stood around looking up, like idiots.", "I've put out every bucket I own. So you're welcome.", "It's washing something off. I couldn't tell you what.", "You get to where you only notice the gaps.", "It keeps the bad ones indoors. It keeps the good ones damp.", "I was hoping it would ease before I moved on.", "I'll have some drying to do after this."] },
  { id: "rainin", when: "drizzle|rain in", ask: ["Good to be out of the rain.", "Hear that rain."], says: [
    "Best sound in the world, from this side of it.", "Give it an hour. It'll find a way in.", "I like it. It's like being talked to by someone who doesn't want anything.", "Stay till it eases off. Nobody'll mind.", "I'm glad we can talk inside for a change.", "I'd rather wait a little than walk straight back into that."] },
  { id: "storm", when: "storm", ask: ["Will this get worse?", "Some storm."], says: [
    "It'll get worse, and then it'll get boring, and then it'll be over.", "If you see me run, don't ask. Run.", "I count between the flash and the bang. I've stopped liking the numbers.", "Stay away from anything tall. That goes for people, too."] },
  { id: "snow", when: "snow|lying", ask: ["Are you warm enough?", "How do you manage in the snow?"], says: [
    "No. But I've stopped being surprised.", "Newspaper, under the shirt. You crackle, but you live.", "Everything shows in it. Every step you took. I hate that part.", "It's harder to tell what's underfoot once the snow covers it.", "Keep moving. When you feel warm for no reason, that's when to worry."] },
  { id: "cold", when: "cold !snow !lying", ask: ["Cold enough for you?", "Is it always this cold?"], says: [
    "My water froze. I was holding it.", "It's the damp in it. Dry cold I can reason with.", "Two pairs of socks and a bad temper. That's my heating.", "It'll be worse before it's better. That's just what cold does."] },
  { id: "heat", when: "heatwave", ask: ["How do you stand this heat?", "Hot, isn't it?"], says: [
    "Slowly. Everything slowly, and in the shade.", "Drink before you want to. By the time you want to, it's late.", "I've been thinking about a cold drink since sunrise. It's got a little umbrella in it now.", "Things are going bad fast in this. Eat what you've got."] },
  { id: "fog", when: "fog", ask: ["What's out there in the fog?", "I can't see ten feet."], says: [
    "Whatever was there yesterday. I hope. In the same places.", "Nobody can see you, either. I try to look at it like that.", "Keep a hand on something. A wall. A rail. Me, if you must.", "I wouldn't go far without checking the route. It's easy to miss a turning in this.", "I can make out the nearest shapes. Beyond that, I'd be guessing.", "I'm taking my time. I'd rather arrive late than take the wrong way."] },
  { id: "wind", when: "windy out", ask: ["This wind always blow like this?", "Hold on to your hat."], says: [
    "It took my tarp. It took it over a building. I waved.", "It's looking for something. It goes through everybody's things.", "Can't hear anyone coming, that's what I don't like.", "You lean on it long enough and you fall over when it stops.", "Say that again? The wind caught the end of it.", "I'm keeping a hand on anything loose."] },
  { id: "fine", when: "bright day mild !heatwave", ask: ["Nice day, for once.", "At least the sun's out."], says: [
    "Don't say it so loud. It'll hear you.", "I'm enjoying a little time outside. Go ahead, I'm listening.", "Everyone's nicer. Have you noticed? It's just the sun, and everyone's nicer.", "I washed a shirt. It's the most hopeful thing I've done in weeks.", "It makes a change to be comfortable standing around talking.", "I'm trying to enjoy it while it's here."] },
  { id: "dry", when: "parched", ask: ["When did it last rain?", "Everything's so dry."], says: [
    "Long enough that I've stopped looking up.", "One spark. That's all I think about. One spark.", "The barrels are down to the part with the leaves in it.", "I never thought I'd miss being damp."] },
  { id: "under", when: "in seen !glazed", ask: ["Doesn't it get to you, no windows?"], says: [
    "Nothing can look in. I've come to like that in a wall.", "I go out and look at the sky once a day. Like taking a pill.", "You forget what time it is. Then you forget to mind."] },
  { id: "water", when: "water out", ask: ["Do you get much company by the water?", "Pretty spot, by the water."], says: [
    "Everything comes down to drink sooner or later. Then you find out who else was waiting.", "It never says anything twice. I like that.", "Sit still long enough and something swims by. It isn't always a fish.", "Pretty till it's in your boots."] },
  { id: "roof", when: "roof", ask: ["You like it up here?", "Quite a view."], says: [
    "People don't look up. Even now. It's the best secret there is.", "You can see it all from here, and none of it can reach you. For a minute.", "From up here it only looks untidy."] },
];

/** How somebody opens a conversation, when the moment gives them something to say. */
export const OPENERS: { when: string; says: string[] }[] = [
  { when: "night", says: ["You walk loud, for this hour.", "Step where I can see you. There. Good.", "Everyone sensible's asleep. So, what's your excuse?", "Keep your voice down. It carries."] },
  { when: "dawn", says: ["Morning. If you want to call it that.", "You're the first face I've seen today. Could be worse.", "Mind, I'm not awake yet. I'm only standing up."] },
  { when: "dusk", says: ["Make it quick. I want to be indoors by dark.", "That's the light going. You got somewhere to be?", "Another one done. We got through it, look."] },
  { when: "day", says: ["You look like you've got a question.", "Watch the step. Everyone trips on it once.", "I was just talking to myself. You're an improvement.", "Hello. Did you want to ask me something?"] },
  { when: "drizzle|rain|storm out", says: ["You're dripping. So am I. Let's not mention it.", "Come under here a bit. It isn't dry, but it's less wet.", "Not much chance of staying dry out here. What did you need?"] },
  { when: "drizzle|rain|storm in", says: ["Shake that off outside, would you? Too late. Never mind.", "Come in out of it.", "Is it still coming down? Course it is."] },
  { when: "snow|lying", says: ["Stamp your feet. Go on. It helps, and it's polite.", "I saw your tracks before I saw you.", "You've got snow on your eyebrows. It suits you."] },
  { when: "cold", says: ["Stand closer. I'm not friendly, I'm cold.", "Can't feel my face. Is it doing anything?"] },
  { when: "heatwave", says: ["Get in the shade before you fall down.", "Too hot for manners. What is it?"] },
  { when: "fog", says: ["Lord. You came out of nowhere.", "I heard you a good minute before I saw you."] },
  { when: "windy out", says: ["You'll have to speak up!", "Hang on. Let me get my back to it. Now, what?"] },
  { when: "bright day mild", says: ["Sun's out. I don't trust it, but I'm enjoying it.", "I'm glad to have a bit of sun today."] },
];

/** What they notice about whoever's in front of them. */
export const NOTICES: Record<"hurt" | "hungry" | "thirsty" | "tired" | "party" | "beast", string[]> = {
  hurt: ["You look hurt. Do you need a moment before we talk?", "That wants looking at. I'm not joking.", "Whoever did that to you, are they still following?", "Would it help to stop for a moment? You look hurt."],
  hungry: ["Have you managed to get a meal today?", "If you need to find food first, we can talk later."],
  thirsty: ["Do you need to find drinking water before we talk?", "Take a moment for a drink if you need one."],
  tired: ["You seem exhausted. We don't have to settle everything now.", "How long since you lay down? Longer than that, I'd bet."],
  party: ["There's a lot of you. Which one do I talk to?", "Traveling together? Good. It's the ones by themselves I worry about."],
  beast: ["Does that bite? Do you?", "I'll be honest, I'm mostly talking to the animal."],
};

/** Only for people who like you. `authored`: fine for written characters too. */
export const FRIENDLY: Moment[] = [
  { id: "really", when: "", ask: ["How are you, really?", "And how are you, honestly?"], says: [
    "Tired. Nobody asks twice, so I always say fine. I'm tired.", "Better than I was in the spring. I'd not say that to everyone.", "Scared, mostly, and good at it. Thanks for asking.", "All right. It surprised me, too, when I noticed.", "I had a bad night. It's passing. You being here helps it along.", "I could use a quiet afternoon. Nothing dramatic, just some time to myself.", "Better now that I have someone to talk to."] },
  { id: "forme", when: "", ask: ["What would you do, if you were me?", "Any advice for me?"], says: [
    "Eat more. Trust fewer. Come back alive.", "You go at everything head on. Now and then, let it come to you.", "Find somewhere you'd be sad to leave. Then act accordingly.", "Less. You're doing a lot. Do a bit less, and do it slower.", "Give yourself time to rest. You don't have to finish everything today.", "Decide what actually needs doing today. Give yourself permission to leave the rest.", "Ask for help before you've worn yourself out. People can't always tell you need it."] },
  { id: "trouble", when: "", ask: ["Is anyone giving you trouble?", "You'd tell me if something was wrong?"], says: [
    "Only the usual. But I like that you asked, and I like how you asked it.", "Nothing I can't outwait.", "If there is, you'll hear me. I'm not proud.", "Only me. I'm the worst of it, most days."] },
  { id: "secret", when: "", ask: ["Tell me something you've never told anyone.", "What's something nobody knows about you?"], says: [
    "I ate the last of somebody's birthday cake once and let the dog take the blame. That dog was so good about it.", "I can read music. I've never said, because somebody would ask me to sing.", "The first person I met, after, I hid from. They called out for a while. I still hear it.", "I practice conversations. I practiced this one. You're doing very well.", "I had a way out, early on. A seat. I gave it to somebody, and I've never once been sure I was being kind.", "I don't hate it. All this. I'm not supposed to say that."] },
  { id: "leave", when: "", ask: ["Do you ever think of leaving?", "Would you ever move on?"], says: [
    "Every spring. Then something flowers and I'm stuck till the next one.", "I've got a bag packed. I use it as a pillow.", "I did leave. This is where I got to.", "With the right company. Don't let that go to your head.", "Sometimes. I'd want to know where I was going before I made promises here.", "I'm staying for now. There's still work here I want to finish."] },
  { id: "joke", when: "", ask: ["Tell me a joke.", "Know any good jokes?"], says: [
    "How many raiders to change a light bulb? Doesn't matter. They'd steal it first.", "Man walks into a bar. That was it. That was the joke. There used to be bars.", "I had one about a can opener, but I can't get into it.", "What's brown and sticky? A stick. I've had that one longer than I've had this coat.", "I told my last one to somebody, and they died. Not of it. But it's put me off."] },
];

/** When they've gone cool on you: civil, and no more. */
export const COOL: Moment[] = [
  { id: "wrong", when: "", ask: ["Have I done something to upset you?", "You don't like me much, do you?"], says: [] },
  { id: "startover", when: "", ask: ["Can we start again?", "I'd like to put things right."], says: [
    "We can start. I'll tell you if it's again.", "Try it with your hands first. Words are the cheap part.", "People say that. Now and then one of them means it. Go on, then."] },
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
  /** The first two also suit people whose name you can see. */
  who: ["Who are you?", "I don't think we've met.", "What do I call you?", "Have you got a name?"],
  story: ["What did you do, before?", "What were you, before all this?", "You weren't always out here, were you?", "What was your line of work?"],
  want: ["What are you after, these days?", "What do you want out of all this?", "What would you do, if you could do anything?", "What are you hoping for?"],
  loss: ["What happened to you?", "How did you end up here?", "What was it like for you, at the start?"],
  fear: ["What are you afraid of?", "What keeps you up at night?", "Does anything scare you?"],
  need: ["Do you need anything?", "Can I help with anything?", "Is there anything you're short of?", "Anything I could bring you?"],
  needfriend: ["What can I do for you?", "What do you need? Name it.", "You're short of something. I can tell."],
  news: ["Heard any news?", "What's been going on?", "What are people talking about?", "Anything new?"],
  doing: ["What are you up to?", "What's that you're doing?", "Am I interrupting?"],
  me: ["What do people say about me?", "Have you heard of me?"],
  other: ["What do you make of {who}?", "How well do you know {who}?", "Is {who} all right?"],
  faction: ["What do you make of {who}?", "Do you have any dealings with {who}?", "What should I know about {who}?"],
  own: ["So you're with {who}?", "What are {who} really like?", "Tell me about {who}."],
  sells: ["Let's trade.", "Want to trade?", "What have you got to trade?", "Can we trade?"],
  services: ["What work do you do?"],
};
